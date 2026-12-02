import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

const home = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-notes-home-'))
process.env.HOME = home

const { apply } = await import('../index.js')

const routes = new Map()
const cleaned = []
const ctx = {
  connection: {
    fetch: {
      register(route) {
        routes.set(route.path, route)
        return async () => { cleaned.push(route.path) }
      },
    },
  },
  effect(fn) {
    return fn()
  },
  logger: { warn() {}, error() {} },
}

apply(ctx)

test.after(async () => {
  await fs.rm(home, { recursive: true, force: true })
})

function route(pathname) {
  const entry = routes.get(pathname)
  assert.ok(entry, `route ${pathname} must be registered`)
  return entry
}

async function get(pathname, query = '') {
  const response = await route(pathname).fetch(new Request(`http://localhost${pathname}${query}`))
  return { status: response.status, body: await response.json() }
}

async function post(payload) {
  const response = await route('/api/dsh-notes/action').fetch(new Request('http://localhost/api/dsh-notes/action', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'http://localhost' },
    body: JSON.stringify(payload),
  }))
  return { status: response.status, body: await response.json() }
}

test('state seeds the welcome note', async () => {
  const { status, body } = await get('/api/dsh-notes/state')
  assert.equal(status, 200)
  assert.equal(body.ok, true)
  assert.equal(body.notes.length, 1)
  assert.match(body.dataDir, /\.dsh\/dsh-notes$/)
})

test('create, save, read and search through the routes', async () => {
  const created = await post({ action: 'createNote', title: '路由测试' })
  assert.equal(created.status, 200)
  const id = created.body.note.id
  assert.equal(created.body.state.notes.length, 2)

  const saved = await post({
    action: 'saveNote',
    id,
    title: '路由测试',
    content: '# 标题\n\n持久化的正文',
  })
  assert.equal(saved.status, 200)
  assert.equal(saved.body.note.title, '路由测试')

  const read = await get('/api/dsh-notes/note', `?id=${encodeURIComponent(id)}`)
  assert.equal(read.status, 200)
  assert.match(read.body.content, /持久化的正文/)

  const search = await get('/api/dsh-notes/search', '?q=' + encodeURIComponent('持久化'))
  assert.equal(search.status, 200)
  assert.ok(search.body.results.some(result => result.id === id))
})

test('invalid requests are refused with useful statuses', async () => {
  const unknown = await post({ action: 'dropDatabase' })
  assert.equal(unknown.status, 400)
  assert.equal(unknown.body.ok, false)

  const badId = await get('/api/dsh-notes/note', '?id=not-a-uuid')
  assert.equal(badId.status, 400)

  const missing = await get('/api/dsh-notes/note', '?id=00000000-0000-4000-8000-000000000000')
  assert.equal(missing.status, 404)

  const noAction = await post({})
  assert.equal(noAction.status, 400)
})

test('project registry and scoped file routes', async () => {
  const projectDir = path.join(home, 'my-skills')
  await fs.mkdir(projectDir, { recursive: true })
  await fs.writeFile(path.join(projectDir, 'SKILL.md'), '# 技能\n\n说明文字\n')

  const added = await post({ action: 'addProject', path: projectDir, name: '技能' })
  assert.equal(added.status, 200)
  const projectId = added.body.project.id

  const state = await get('/api/dsh-notes/state')
  assert.ok(state.body.projects.some(item => item.id === projectId))

  const tree = await get('/api/dsh-notes/fs/tree', `?project=${projectId}`)
  assert.equal(tree.status, 200)
  assert.equal(tree.body.entries[0].name, 'SKILL.md')

  const file = await get('/api/dsh-notes/fs/file', `?project=${projectId}&path=SKILL.md`)
  assert.equal(file.status, 200)
  assert.match(file.body.content, /技能/)
  assert.equal(file.body.lang, 'markdown')

  const saved = await post({ action: 'fsSave', project: projectId, path: 'SKILL.md', content: '# 改过\n', baseMtime: file.body.mtime })
  assert.equal(saved.status, 200)

  const conflict = await post({ action: 'fsSave', project: projectId, path: 'SKILL.md', content: 'x', baseMtime: file.body.mtime })
  assert.equal(conflict.status, 409)

  const search = await get('/api/dsh-notes/fs/search', `?project=${projectId}&q=${encodeURIComponent('改过')}`)
  assert.equal(search.status, 200)
  assert.equal(search.body.results[0].rel, 'SKILL.md')

  const escape = await get('/api/dsh-notes/fs/file', `?project=${projectId}&path=../outside`)
  assert.equal(escape.status, 400)

  const renamed = await post({ action: 'renameProject', id: projectId, name: 'Skills' })
  assert.equal(renamed.status, 200)
  const removed = await post({ action: 'removeProject', id: projectId })
  assert.equal(removed.status, 200)
  assert.ok(await fs.stat(projectDir))
})

test('session routes degrade without the agents service', async () => {
  const opened = await post({ action: 'sessionOpen', project: 'notes' })
  assert.equal(opened.status, 503)
  const events = await get('/api/dsh-notes/session/events', '?project=notes')
  assert.equal(events.status, 200)
  assert.equal(events.body.sessionId, null)
  assert.equal(events.body.phase, 'idle')
})

