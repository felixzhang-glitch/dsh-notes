import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { createSessionDock, projectRows, phaseOf, DockError } from '../lib/session-dock.js'
import { createProjectStore } from '../lib/projects.js'

function fakeAgent(sessionId, events = [], options = {}) {
  const log = [...events]
  return {
    session: {
      id: sessionId,
      snapshotEvents: () => log,
      append(event) { log.push(event) },
    },
    options,
    followup(message) {
      log.push({ type: 'user/message', seq: log.length, time: Date.now(), data: { ...message }, surfaceOp: 'append' })
    },
    cancel() {
      log.push({ type: 'turn/end', seq: log.length, time: Date.now(), data: { reason: { kind: 'aborted' } } })
    },
  }
}

function fakeCtx({ live = new Map(), stored = new Map(), presets = true } = {}) {
  const created = []
  const resumed = []
  const services = {
    agents: {
      get: id => live.get(id),
      create: async options => {
        created.push(options)
        const agent = fakeAgent(options.sessionId, [], options.agentOptions)
        live.set(options.sessionId, agent)
        return { agent, dispose: async () => {} }
      },
      resume: async options => {
        resumed.push(options)
        const events = stored.get(options.resumeSessionId)
        if (!events) throw new Error('not stored')
        const agent = fakeAgent(options.resumeSessionId, events, options.agentOptions)
        live.set(options.resumeSessionId, agent)
        return { agent, dispose: async () => {} }
      },
    },
    agentDefaultModel: { currentSelection: () => ({ provider: 'p', model: 'm-default' }) },
    sessionTitle: { rename() {} },
    sessionPersistence: {
      inspect: async id => {
        const events = stored.get(id)
        if (!events) throw new Error('missing')
        return { meta: { agentPreset: 'default' }, events }
      },
    },
  }
  if (presets) {
    services.agentPresets = {
      resolve: async id => ({ id: id || 'default' }),
      mount: async () => {},
    }
  }
  return {
    ctx: { get: name => services[name] },
    created,
    resumed,
    live,
    stored,
  }
}

async function fixture() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-notes-dock-'))
  const projects = createProjectStore({ dir })
  await projects.init()
  return { dir, projects }
}

const project = { id: 'notes', name: '笔记', path: '/tmp/notes' }

test('open creates a session with cwd and default model, binds it', async () => {
  const { dir, projects } = await fixture()
  const fake = fakeCtx()
  try {
    const dock = createSessionDock(fake.ctx, projects)
    const opened = await dock.open(project)
    assert.match(opened.sessionId, /^session-/)
    assert.equal(fake.created.length, 1)
    assert.equal(fake.created[0].meta.cwd, '/tmp/notes')
    assert.deepEqual(fake.created[0].agentOptions, { provider: 'p', model: 'm-default' })
    // second open reuses the live agent
    const again = await dock.open(project)
    assert.equal(again.sessionId, opened.sessionId)
    assert.equal(fake.created.length, 1)
    // binding persisted
    const bindings = JSON.parse(await fs.readFile(path.join(dir, 'sessions.json'), 'utf8'))
    assert.equal(bindings.notes, opened.sessionId)
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('cold session is resumed; unusable binding creates a fresh one', async () => {
  const { dir, projects } = await fixture()
  const fake = fakeCtx()
  fake.stored.set('session-old', [{ type: 'turn/start', seq: 0, time: 1, data: {} }])
  await fs.writeFile(path.join(dir, 'sessions.json'), JSON.stringify({ notes: 'session-old' }))
  try {
    const dock = createSessionDock(fake.ctx, projects)
    const opened = await dock.open(project)
    assert.equal(opened.sessionId, 'session-old')
    assert.equal(fake.resumed.length, 1)

    // a binding that is neither live nor stored falls back to creation
    await fs.writeFile(path.join(dir, 'sessions.json'), JSON.stringify({ notes: 'session-gone' }))
    const fresh = await dock.open(project)
    assert.match(fresh.sessionId, /^session-/)
    assert.notEqual(fresh.sessionId, 'session-gone')
    assert.equal(fake.created.length, 1)
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('prompt admits a user message; events project the transcript', async () => {
  const { dir, projects } = await fixture()
  const fake = fakeCtx()
  try {
    const dock = createSessionDock(fake.ctx, projects)
    await dock.prompt(project, '帮我改一下 SKILL.md')
    const agent = [...fake.live.values()][0]
    agent.session.append({
      type: 'assistant/message', seq: 5, time: 2, surfaceOp: 'append',
      data: { message: { content: [{ type: 'text', text: '好的，已经修改' }] } },
    })
    const view = await dock.events(project)
    assert.equal(view.rows.length, 2)
    assert.equal(view.rows[0].kind, 'user')
    assert.equal(view.rows[0].text, '帮我改一下 SKILL.md')
    assert.equal(view.rows[1].kind, 'assistant')
    assert.equal(view.rows[1].text, '好的，已经修改')
    await assert.rejects(() => dock.prompt(project, '   '), DockError)
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('newSession unbinds and creates; cancel stops the live turn', async () => {
  const { dir, projects } = await fixture()
  const fake = fakeCtx()
  try {
    const dock = createSessionDock(fake.ctx, projects)
    const first = await dock.open(project)
    const second = await dock.newSession(project)
    assert.notEqual(first.sessionId, second.sessionId)
    assert.equal(fake.created.length, 2)
    const agent = fake.live.get(second.sessionId)
    agent.session.append({ type: 'turn/start', seq: 1, time: 1, data: {} })
    assert.equal((await dock.events(project)).phase, 'running')
    await dock.cancel(project)
    assert.equal((await dock.events(project)).phase, 'idle')
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('missing agents service degrades to 503', async () => {
  const { dir, projects } = await fixture()
  try {
    const dock = createSessionDock({ get: () => undefined }, projects)
    await assert.rejects(
      () => dock.open(project),
      error => error instanceof DockError && error.status === 503,
    )
    const view = await dock.events(project)
    assert.equal(view.sessionId, null)
    assert.equal(view.phase, 'idle')
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('projectRows maps tools, errors and approvals; skips replacement copies', () => {
  const events = [
    { type: 'user/message', seq: 0, surfaceOp: 'append', data: { content: [{ type: 'text', text: '问题' }], source: { kind: 'user' } } },
    { type: 'tool/call', seq: 1, data: { callId: 'c1', name: 'edit', arguments: '{"file_path":"a.md"}' } },
    { type: 'tool/result', seq: 2, surfaceOp: 'append', data: { message: { source: { kind: 'tool', callId: 'c1' }, isError: false, content: [{ type: 'text', text: 'ok' }] } } },
    { type: 'assistant/message', seq: 3, surfaceOp: 'append', data: { message: { content: [{ type: 'text', text: '回答' }] } } },
    { type: 'user/message', seq: 4, surfaceOp: { op: 'replace', start: 0, end: 3 }, data: { content: [{ type: 'text', text: '压缩摘要' }], source: { kind: 'compact-checkpoint' } } },
    { type: 'turn/end', seq: 5, data: { reason: { kind: 'error', error: { message: ' boom' } } } },
    { type: 'approval/asked', seq: 6, data: { id: 'a1', toolName: 'bash' } },
  ]
  const rows = projectRows(events)
  assert.deepEqual(rows.map(row => row.kind), ['user', 'tool', 'assistant', 'error', 'approval'])
  assert.equal(rows[1].name, 'edit')
  assert.equal(rows[1].executing, false)
  assert.equal(rows[1].failed, false)
  assert.equal(rows[3].text, ' boom')
  const { phase } = phaseOf(events)
  assert.equal(phase, 'approval')
})

test('phaseOf tracks open turns and decided approvals', () => {
  assert.equal(phaseOf([{ type: 'turn/start', data: {} }]).phase, 'running')
  assert.equal(phaseOf([{ type: 'turn/start', data: {} }, { type: 'turn/end', data: { reason: { kind: 'stop' } } }]).phase, 'idle')
  assert.equal(phaseOf([
    { type: 'approval/asked', data: { id: 'a' } },
    { type: 'approval/decided', data: { id: 'a' } },
  ]).phase, 'idle')
})
