/**
 * Session dock for dsh-notes — real DSH sessions bound to projects.
 *
 * Every project (including the built-in notes workspace) can own one live
 * DSH session whose cwd is the project directory. Creation/resume uses the
 * public AgentRegistry seams structurally (ctx.get), the same ones the host's
 * own api-proxy and dsh-better-sidebar use; no @deepseek-ai/* import is needed,
 * so the plugin keeps its zero-runtime-dependency shape.
 *
 * Bindings live in <root>/sessions.json {projectId: sessionId}. Transcripts
 * are projected from the session log's append-origin surface events; live
 * token streaming is intentionally out of scope (step-level polling).
 */
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'

const ROW_LIMIT = 400
const ARGS_LIMIT = 2000
const RESULT_LIMIT = 600
const TEXT_LIMIT = 20000

export class DockError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.name = 'DockError'
    this.status = status
  }
}

function textOf(content) {
  if (!Array.isArray(content)) return ''
  const parts = []
  for (const block of content) {
    if (block && block.type === 'text' && typeof block.text === 'string') parts.push(block.text)
  }
  return parts.join('\n\n').slice(0, TEXT_LIMIT)
}

function clip(value, limit) {
  const text = typeof value === 'string' ? value : ''
  return text.length > limit ? text.slice(0, limit) + '…' : text
}

/** Project a session log into compact dock rows (append-origin surface only). */
export function projectRows(events) {
  const rows = []
  const callRows = new Map()
  for (const event of Array.isArray(events) ? events : []) {
    const data = event && event.data && typeof event.data === 'object' ? event.data : {}
    switch (event && event.type) {
      case 'user/message': {
        if (event.surfaceOp !== undefined && event.surfaceOp !== 'append') break
        const source = data.source && typeof data.source === 'object' ? data.source : {}
        if (source.kind !== 'user') break
        const text = textOf(data.content)
        if (text) rows.push({ kind: 'user', seq: event.seq, text })
        break
      }
      case 'assistant/message': {
        if (event.surfaceOp !== undefined && event.surfaceOp !== 'append') break
        const message = data.message && typeof data.message === 'object' ? data.message : {}
        const text = textOf(message.content)
        if (text) rows.push({ kind: 'assistant', seq: event.seq, text })
        break
      }
      case 'tool/call': {
        const row = {
          kind: 'tool',
          seq: event.seq,
          name: typeof data.name === 'string' && data.name ? data.name : 'tool',
          args: clip(typeof data.arguments === 'string' ? data.arguments : '', ARGS_LIMIT),
          executing: true,
          failed: false,
        }
        if (typeof data.callId === 'string') callRows.set(data.callId, rows.length)
        rows.push(row)
        break
      }
      case 'tool/result': {
        const message = data.message && typeof data.message === 'object' ? data.message : {}
        const source = message.source && typeof message.source === 'object' ? message.source : {}
        const index = typeof source.callId === 'string' ? callRows.get(source.callId) : undefined
        if (index !== undefined) {
          rows[index].executing = false
          rows[index].failed = message.isError === true
          rows[index].result = clip(textOf(message.content), RESULT_LIMIT)
        }
        break
      }
      case 'turn/end': {
        const reason = data.reason && typeof data.reason === 'object' ? data.reason : {}
        if (reason.kind === 'error') {
          const failure = reason.error && typeof reason.error === 'object' ? reason.error : reason.failure
          const message = failure && typeof failure.message === 'string' && failure.message ? failure.message : '模型调用失败'
          rows.push({ kind: 'error', seq: event.seq, text: clip(message, 600) })
        } else if (reason.kind === 'aborted' || reason.kind === 'interrupted') {
          rows.push({ kind: 'notice', seq: event.seq, text: '已停止' })
        } else if (reason.kind === 'max-tokens') {
          rows.push({ kind: 'notice', seq: event.seq, text: '输出达到长度上限' })
        }
        break
      }
      case 'approval/asked': {
        rows.push({
          kind: 'approval',
          seq: event.seq,
          id: typeof data.id === 'string' ? data.id : '',
          toolName: typeof data.toolName === 'string' ? data.toolName : '',
          reason: clip(typeof data.reason === 'string' ? data.reason : '', 300),
        })
        break
      }
      default:
        break
    }
  }
  return rows.slice(-ROW_LIMIT)
}

/** Phase + pending approvals derived from the lifecycle events. */
export function phaseOf(events) {
  let openTurn = false
  const asked = new Set()
  let model = null
  for (const event of Array.isArray(events) ? events : []) {
    const data = event && event.data && typeof event.data === 'object' ? event.data : {}
    switch (event && event.type) {
      case 'turn/start': openTurn = true; break
      case 'turn/end': openTurn = false; break
      case 'approval/asked': if (typeof data.id === 'string') asked.add(data.id); break
      case 'approval/decided': if (typeof data.id === 'string') asked.delete(data.id); break
      case 'model/selection':
        if (typeof data.provider === 'string' && typeof data.model === 'string') model = { provider: data.provider, model: data.model }
        break
      default: break
    }
  }
  return { phase: asked.size > 0 ? 'approval' : openTurn ? 'running' : 'idle', model }
}

/**
 * Create the dock bound to one notes data directory.
 * @param {object} ctx - cordis host context (structural service access)
 * @param {{root: string}} projectStore - provides the data directory
 */
export function createSessionDock(ctx, projectStore) {
  const root = projectStore.root
  const bindingsFile = path.join(root, 'sessions.json')

  let tail = Promise.resolve()
  function run(task) {
    const next = tail.then(task, task)
    tail = next.then(() => undefined, () => undefined)
    return next
  }

  function service(name) {
    try {
      return ctx.get(name)
    } catch {
      return undefined
    }
  }

  async function writeAtomic(file, text) {
    const tmp = path.join(path.dirname(file), `.${path.basename(file)}.${process.pid}.${Date.now()}.tmp`)
    await fs.writeFile(tmp, text, { mode: 0o600 })
    await fs.rename(tmp, file)
  }

  async function readBindings() {
    try {
      const parsed = JSON.parse(await fs.readFile(bindingsFile, 'utf8'))
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const out = {}
        for (const [key, value] of Object.entries(parsed)) {
          if (typeof value === 'string' && value) out[key] = value
        }
        return out
      }
    } catch {
      /* missing or corrupt: start empty */
    }
    return {}
  }

  async function writeBindings(bindings) {
    await fs.mkdir(root, { recursive: true, mode: 0o700 })
    await writeAtomic(bindingsFile, JSON.stringify(bindings, null, 2) + '\n')
  }

  function defaultOptions() {
    try {
      const selection = service('agentDefaultModel')?.currentSelection?.()
      if (selection && selection.provider && selection.model) {
        return { provider: selection.provider, model: selection.model }
      }
    } catch {
      /* fall back to the deployment default */
    }
    return {}
  }

  async function composeSetup(presetId) {
    const presets = service('agentPresets')
    if (!presets || typeof presets.resolve !== 'function' || typeof presets.mount !== 'function') {
      return { setup: async () => {} }
    }
    const resolved = await presets.resolve(presetId)
    return {
      agentPreset: resolved.id,
      setup: async agentCtx => {
        await presets.mount(agentCtx, resolved.id)
      },
    }
  }

  function registry() {
    const agents = service('agents')
    if (!agents || typeof agents.create !== 'function') {
      throw new DockError('会话服务不可用', 503)
    }
    return agents
  }

  /** Resolve the project's live agent, resuming or creating as needed. */
  async function ensureAgent(project, bindings) {
    const agents = registry()
    const bound = bindings[project.id]
    if (bound) {
      const live = typeof agents.get === 'function' ? agents.get(bound) : undefined
      if (live) return live
      try {
        let presetId
        const persistence = service('sessionPersistence')
        if (persistence && typeof persistence.inspect === 'function') {
          try {
            const inspected = await persistence.inspect(bound)
            presetId = inspected && inspected.meta ? inspected.meta.agentPreset : undefined
          } catch {
            presetId = undefined
          }
        }
        const { setup } = await composeSetup(presetId)
        const handle = await agents.resume({
          resumeSessionId: bound,
          agentOptions: defaultOptions(),
          setup,
        })
        return handle.agent
      } catch {
        /* the stored session is gone or unusable: create a fresh one below */
      }
    }
    const sessionId = 'session-' + crypto.randomUUID()
    const { agentPreset, setup } = await composeSetup(undefined)
    const handle = await agents.create({
      sessionId,
      meta: {
        cwd: project.path,
        ...(agentPreset === undefined ? {} : { agentPreset }),
      },
      agentOptions: defaultOptions(),
      setup,
    })
    bindings[project.id] = sessionId
    await writeBindings(bindings)
    try {
      service('sessionTitle')?.rename?.(handle.agent.session, `Notes · ${project.name}`)
    } catch {
      /* keep the auto title */
    }
    return handle.agent
  }

  async function readEvents(sessionId) {
    const agents = service('agents')
    const live = agents && typeof agents.get === 'function' ? agents.get(sessionId) : undefined
    if (live) {
      return { events: live.session.snapshotEvents(), agent: live }
    }
    const persistence = service('sessionPersistence')
    if (!persistence || typeof persistence.inspect !== 'function') return { events: [], agent: undefined }
    try {
      const inspected = await persistence.inspect(sessionId)
      return { events: inspected && Array.isArray(inspected.events) ? inspected.events : [], agent: undefined }
    } catch {
      return { events: [], agent: undefined, gone: true }
    }
  }

  async function openTask(project) {
    const bindings = await readBindings()
    const agent = await ensureAgent(project, bindings)
    const { phase, model } = phaseOf(agent.session.snapshotEvents())
    const options = agent.options || {}
    return {
      sessionId: agent.session.id,
      phase,
      model: (model && model.model) || options.model || null,
    }
  }

  async function promptTask(project, text) {
    const message = typeof text === 'string' ? text.trim() : ''
    if (!message) throw new DockError('消息不能为空')
    if (message.length > 32000) throw new DockError('消息过长', 413)
    const bindings = await readBindings()
    const agent = await ensureAgent(project, bindings)
    agent.followup({
      id: crypto.randomUUID(),
      role: 'user',
      content: [{ type: 'text', text: message }],
      source: { kind: 'user' },
    })
    return { sessionId: agent.session.id }
  }

  async function eventsTask(project) {
    const bindings = await readBindings()
    const sessionId = bindings[project.id]
    if (!sessionId) return { sessionId: null, phase: 'idle', rows: [], model: null }
    const { events, agent, gone } = await readEvents(sessionId)
    if (gone && events.length === 0) return { sessionId, phase: 'gone', rows: [], model: null }
    const { phase, model } = phaseOf(events)
    const options = agent ? agent.options || {} : {}
    return {
      sessionId,
      phase,
      rows: projectRows(events),
      model: (model && model.model) || options.model || null,
    }
  }

  async function cancelTask(project) {
    const bindings = await readBindings()
    const sessionId = bindings[project.id]
    const agents = service('agents')
    const live = sessionId && agents && typeof agents.get === 'function' ? agents.get(sessionId) : undefined
    if (live && typeof live.cancel === 'function') {
      live.cancel({ kind: 'user' }, { keepInbox: true })
    }
    return { sessionId: sessionId || null }
  }

  async function newTask(project) {
    const bindings = await readBindings()
    delete bindings[project.id]
    await writeBindings(bindings)
    const agent = await ensureAgent(project, bindings)
    return { sessionId: agent.session.id }
  }

  return {
    open(project) { return run(() => openTask(project)) },
    prompt(project, text) { return run(() => promptTask(project, text)) },
    events(project) { return run(() => eventsTask(project)) },
    cancel(project) { return run(() => cancelTask(project)) },
    newSession(project) { return run(() => newTask(project)) },
  }
}
