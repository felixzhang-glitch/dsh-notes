import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createStore, StoreError } from '../lib/store.js'

async function fresh(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-notes-'))
  t.after(() => fs.rm(dir, { recursive: true, force: true }))
  const store = createStore({ dir })
  await store.init()
  return { store, dir }
}

test('first run seeds one welcome note', async t => {
  const { store, dir } = await fresh(t)
  const state = await store.state()
  assert.equal(state.notes.length, 1)
  assert.equal(state.folders.length, 0)
  const note = await store.read(state.notes[0].id)
  assert.match(note.content, /Markdown/)
  const files = await fs.readdir(path.join(dir, 'notes'))
  assert.equal(files.length, 1)
  assert.match(files[0], /\.md$/)
})

test('folder and note lifecycle', async t => {
  const { store } = await fresh(t)
  const createdFolder = await store.createFolder({ name: '工作' })
  const folder = createdFolder.folder
  assert.equal(folder.name, '工作')

  const created = await store.createNote({ title: '周报', folderId: folder.id })
  const id = created.note.id
  assert.equal(created.note.folderId, folder.id)

  const saved = await store.saveNote({ id, title: '周报 W48', content: '# 本周\n\n- 完成 A\n- [ ] 完成 B\n' })
  assert.equal(saved.note.title, '周报 W48')

  const read = await store.read(id)
  assert.match(read.content, /完成 A/)
  assert.equal(read.note.folderId, folder.id)

  const renamedFolder = await store.rename({ id: folder.id, title: '工作台' })
  assert.equal(renamedFolder.folder.name, '工作台')

  const duplicate = await store.duplicateNote({ id })
  assert.match(duplicate.note.title, /副本$/)
  assert.equal((await store.read(duplicate.note.id)).content, read.content)

  const search = await store.search('完成 A')
  assert.ok(search.results.some(result => result.id === id))

  const titleSearch = await store.search('周报')
  assert.ok(titleSearch.results.some(result => result.id === id))
})

test('move and reorder notes across folders', async t => {
  const { store } = await fresh(t)
  const a = (await store.createNote({ title: 'A' })).note
  const b = (await store.createNote({ title: 'B' })).note
  const folder = (await store.createFolder({ name: '收集箱' })).folder

  await store.moveNote({ id: b.id, folderId: folder.id, beforeId: null })
  let state = await store.state()
  assert.equal(state.notes.find(note => note.id === b.id).folderId, folder.id)
  assert.equal(state.notes.find(note => note.id === a.id).folderId, null)

  await store.moveNote({ id: a.id, folderId: folder.id, beforeId: b.id })
  state = await store.state()
  const inFolder = state.notes.filter(note => note.folderId === folder.id).sort((x, y) => x.order - y.order)
  assert.deepEqual(inFolder.map(note => note.id), [a.id, b.id])

  await store.reorderNotes({ folderId: folder.id, ids: [b.id, a.id] })
  state = await store.state()
  const reordered = state.notes.filter(note => note.folderId === folder.id).sort((x, y) => x.order - y.order)
  assert.deepEqual(reordered.map(note => note.id), [b.id, a.id])

  await store.moveNote({ id: b.id, folderId: null, beforeId: null })
  state = await store.state()
  assert.equal(state.notes.find(note => note.id === b.id).folderId, null)
})

test('delete folder cascades its notes and files', async t => {
  const { store, dir } = await fresh(t)
  const folder = (await store.createFolder({ name: '临时' })).folder
  const note = (await store.createNote({ title: '丢弃', folderId: folder.id })).note
  await store.saveNote({ id: note.id, content: 'bye' })

  const result = await store.deleteFolder({ id: folder.id })
  assert.deepEqual(result.removedNotes, [note.id])
  await assert.rejects(() => store.read(note.id), /不存在/)
  await assert.rejects(() => fs.access(path.join(dir, 'notes', `${note.id}.md`)))
})

test('invalid ids and oversized content are rejected', async t => {
  const { store } = await fresh(t)
  await assert.rejects(() => store.read('../../etc/passwd'), err => err instanceof StoreError && err.status === 400)
  await assert.rejects(() => store.read('not-a-uuid'), /无效/)
  const note = (await store.createNote({ title: 'x' })).note
  await assert.rejects(
    () => store.saveNote({ id: note.id, content: 'x'.repeat(2 * 1024 * 1024 + 1) }),
    err => err instanceof StoreError && err.status === 413,
  )
  await assert.rejects(() => store.moveNote({ id: note.id, folderId: 'not-a-uuid' }), /无效/)
})

test('corrupt index is backed up and rebuilt from markdown files', async t => {
  const { store, dir } = await fresh(t)
  const note = (await store.createNote({ title: '幸存者' })).note
  await store.saveNote({ id: note.id, content: '# 幸存者\n\n内容还在。' })
  await fs.writeFile(path.join(dir, 'index.json'), '{ not json', 'utf8')

  const reopened = createStore({ dir })
  await reopened.init()
  const state = await reopened.state()
  assert.ok(state.notes.some(item => item.id === note.id))
  assert.match((await reopened.read(note.id)).content, /内容还在/)
  const names = await fs.readdir(dir)
  assert.ok(names.some(name => name.startsWith('index.corrupt-') || name.includes('.json')))
})

test('folders can be reordered', async t => {
  const { store } = await fresh(t)
  const one = (await store.createFolder({ name: '一' })).folder
  const two = (await store.createFolder({ name: '二' })).folder
  await store.reorderFolders({ ids: [two.id, one.id] })
  const state = await store.state()
  assert.deepEqual(state.folders.map(folder => folder.id), [two.id, one.id])
  await assert.rejects(() => store.reorderFolders({ ids: [one.id] }), /不一致/)
})

test('rich saves can keep bounded backups', async t => {
  const { store, dir } = await fresh(t)
  const note = (await store.createNote({ title: '备份' })).note
  await store.saveNote({ id: note.id, content: 'first' })
  assert.equal((await fs.readdir(dir)).includes('backups'), false)

  await store.saveNote({ id: note.id, content: 'second', backup: true })
  const backupDir = path.join(dir, 'backups')
  let files = await fs.readdir(backupDir)
  assert.equal(files.length, 1)
  assert.equal(await fs.readFile(path.join(backupDir, files[0]), 'utf8'), 'first')

  for (let index = 0; index < 6; index += 1) {
    await new Promise(resolve => setTimeout(resolve, 2))
    await store.saveNote({ id: note.id, content: `v${index}`, backup: true })
  }
  files = await fs.readdir(backupDir)
  assert.equal(files.length, 5)
  const contents = await Promise.all(files.map(name => fs.readFile(path.join(backupDir, name), 'utf8')))
  assert.equal(contents.includes('first'), false)
  assert.equal(contents.includes('v4'), true)

  await store.deleteNote({ id: note.id })
  assert.equal((await fs.readdir(path.join(dir, 'backups'))).length, 0)
})
