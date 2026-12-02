import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { createProjectStore, ProjectError, languageOf } from '../lib/projects.js'

async function fixture() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-notes-projects-'))
  const root = path.join(dir, 'data')
  const projectDir = path.join(dir, 'skills')
  await fs.mkdir(projectDir, { recursive: true })
  await fs.mkdir(path.join(projectDir, 'demo'), { recursive: true })
  await fs.writeFile(path.join(projectDir, 'SKILL.md'), '# Demo skill\n\n一些说明\n')
  await fs.writeFile(path.join(projectDir, 'demo', 'run.sh'), 'echo hi\n')
  const store = createProjectStore({ dir: root })
  await store.init()
  return { dir, root, projectDir, store }
}

test('project registry add/rename/remove/reorder', async () => {
  const { dir, store, projectDir } = await fixture()
  try {
    const added = await store.addProject({ path: projectDir, name: 'Skills' })
    assert.equal(added.project.name, 'Skills')
    assert.equal(added.projects.length, 1)

    const renamed = await store.renameProject({ id: added.project.id, name: '技能库' })
    assert.equal(renamed.project.name, '技能库')

    const second = await store.addProject({ path: path.join(dir, 'data') })
    assert.equal(second.project.name, 'data')

    const reordered = await store.reorderProjects({ ids: [second.project.id, added.project.id] })
    assert.equal(reordered.projects[0].id, second.project.id)

    const removed = await store.removeProject({ id: added.project.id })
    assert.equal(removed.projects.length, 1)
    // removing the registry entry never touches the directory
    assert.ok(await fs.stat(projectDir))
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('addProject validates path, kind and duplicates', async () => {
  const { dir, store, projectDir } = await fixture()
  try {
    await assert.rejects(() => store.addProject({ path: 'relative/path' }), ProjectError)
    await assert.rejects(() => store.addProject({ path: path.join(dir, 'missing') }), ProjectError)
    const file = path.join(dir, 'a.txt')
    await fs.writeFile(file, 'x')
    await assert.rejects(() => store.addProject({ path: file }), ProjectError)
    await store.addProject({ path: projectDir })
    await assert.rejects(() => store.addProject({ path: projectDir }), ProjectError)
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('tree lists levels lazily and hides .git/node_modules', async () => {
  const { dir, store, projectDir } = await fixture()
  try {
    await fs.mkdir(path.join(projectDir, '.git'), { recursive: true })
    await fs.mkdir(path.join(projectDir, 'node_modules'), { recursive: true })
    await fs.writeFile(path.join(projectDir, '.DS_Store'), Buffer.from([0, 1, 2]))
    const { project } = await store.addProject({ path: projectDir })
    const top = await store.tree({ project: project.id })
    const names = top.entries.map(entry => entry.name)
    assert.deepEqual(names, ['demo', 'SKILL.md'])
    assert.equal(top.entries[0].kind, 'dir')
    const sub = await store.tree({ project: project.id, dir: 'demo' })
    assert.equal(sub.entries[0].rel, 'demo/run.sh')
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('read/save round-trip with conflict detection', async () => {
  const { dir, store, projectDir } = await fixture()
  try {
    const { project } = await store.addProject({ path: projectDir })
    const read = await store.readFile({ project: project.id, path: 'SKILL.md' })
    assert.match(read.content, /Demo skill/)
    assert.equal(read.lang, 'markdown')

    const saved = await store.saveFile({ project: project.id, path: 'SKILL.md', content: '# 改过的\n', baseMtime: read.mtime })
    assert.ok(saved.mtime >= read.mtime)
    const again = await store.readFile({ project: project.id, path: 'SKILL.md' })
    assert.equal(again.content, '# 改过的\n')

    // external modification between read and save → 409
    await fs.writeFile(path.join(projectDir, 'SKILL.md'), '# 外部修改\n')
    await assert.rejects(
      () => store.saveFile({ project: project.id, path: 'SKILL.md', content: 'x', baseMtime: again.mtime }),
      error => error instanceof ProjectError && error.status === 409,
    )
    // forced overwrite without baseMtime succeeds
    const forced = await store.saveFile({ project: project.id, path: 'SKILL.md', content: '# 覆盖\n' })
    assert.ok(forced.mtime > 0)
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('path traversal and symlink escapes are refused', async () => {
  const { dir, store, projectDir } = await fixture()
  try {
    const { project } = await store.addProject({ path: projectDir })
    const outside = path.join(dir, 'outside.txt')
    await fs.writeFile(outside, 'secret')
    await assert.rejects(() => store.readFile({ project: project.id, path: '../outside.txt' }), ProjectError)
    await assert.rejects(() => store.readFile({ project: project.id, path: outside }), ProjectError)
    await assert.rejects(() => store.readFile({ project: project.id, path: 'demo/../../outside.txt' }), ProjectError)
    await fs.symlink(outside, path.join(projectDir, 'link.txt'))
    await assert.rejects(() => store.readFile({ project: project.id, path: 'link.txt' }), ProjectError)
    await fs.symlink(dir, path.join(projectDir, 'linkdir'))
    await assert.rejects(() => store.tree({ project: project.id, dir: 'linkdir' }), ProjectError)
    await assert.rejects(() => store.saveFile({ project: project.id, path: '../outside.txt', content: 'x' }), ProjectError)
    await assert.rejects(() => store.delete({ project: project.id, path: '../outside.txt' }), ProjectError)
    assert.equal(await fs.readFile(outside, 'utf8'), 'secret')
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('binary and oversized files are refused for editing', async () => {
  const { dir, store, projectDir } = await fixture()
  try {
    const { project } = await store.addProject({ path: projectDir })
    await fs.writeFile(path.join(projectDir, 'bin.dat'), Buffer.from([0x89, 0x50, 0x00, 0x01]))
    await assert.rejects(
      () => store.readFile({ project: project.id, path: 'bin.dat' }),
      error => error instanceof ProjectError && error.status === 415,
    )
    await fs.writeFile(path.join(projectDir, 'big.md'), 'x'.repeat(2 * 1024 * 1024 + 1))
    await assert.rejects(
      () => store.readFile({ project: project.id, path: 'big.md' }),
      error => error instanceof ProjectError && error.status === 413,
    )
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('file CRUD: create, rename, delete; non-empty dirs refused', async () => {
  const { dir, store, projectDir } = await fixture()
  try {
    const { project } = await store.addProject({ path: projectDir })
    await store.createFolder({ project: project.id, path: 'new-dir' })
    await store.createFile({ project: project.id, path: 'new-dir/a.md', content: 'hello' })
    await assert.rejects(() => store.createFile({ project: project.id, path: 'new-dir/a.md' }), ProjectError)
    await store.rename({ project: project.id, path: 'new-dir/a.md', to: 'b.md' })
    const read = await store.readFile({ project: project.id, path: 'new-dir/b.md' })
    assert.equal(read.content, 'hello')
    await assert.rejects(() => store.delete({ project: project.id, path: 'new-dir' }), ProjectError)
    await store.delete({ project: project.id, path: 'new-dir/b.md' })
    await store.delete({ project: project.id, path: 'new-dir' })
    assert.equal(await fs.readdir(path.join(projectDir, 'new-dir')).catch(() => null), null)
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('search finds text lines with snippets', async () => {
  const { dir, store, projectDir } = await fixture()
  try {
    const { project } = await store.addProject({ path: projectDir })
    const { results } = await store.search({ project: project.id, q: 'echo' })
    assert.equal(results.length, 1)
    assert.equal(results[0].rel, 'demo/run.sh')
    assert.equal(results[0].line, 1)
    assert.match(results[0].snippet, /echo hi/)
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('missing project directory is a readable 404', async () => {
  const { dir, store, projectDir } = await fixture()
  try {
    const { project } = await store.addProject({ path: projectDir })
    await fs.rm(projectDir, { recursive: true, force: true })
    await assert.rejects(
      () => store.tree({ project: project.id }),
      error => error instanceof ProjectError && error.status === 404,
    )
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('languageOf maps common extensions', () => {
  assert.equal(languageOf('SKILL.md'), 'markdown')
  assert.equal(languageOf('a.ts'), 'typescript')
  assert.equal(languageOf('a.yaml'), 'yaml')
  assert.equal(languageOf('Dockerfile'), 'dockerfile')
  assert.equal(languageOf('a.unknown'), 'plain')
})
