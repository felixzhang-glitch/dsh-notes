/**
 * dsh-notes — Host half.
 *
 * Authenticated exact fetch routes on the shared /api channel:
 *   GET  /api/dsh-notes/state          folder + note metadata + projects
 *   GET  /api/dsh-notes/note           one note with Markdown content
 *   GET  /api/dsh-notes/search         title/content search
 *   GET  /api/dsh-notes/fs/tree        one project directory level
 *   GET  /api/dsh-notes/fs/file        one project file with content
 *   GET  /api/dsh-notes/fs/search      project text search
 *   GET  /api/dsh-notes/session/events dock transcript + phase
 *   POST /api/dsh-notes/action         every mutation
 *
 * Notes live under ~/.dsh/dsh-notes as one Markdown file per note plus a JSON
 * index (lib/store.js). Projects are user-named local directories registered
 * in projects.json with scoped file access (lib/projects.js). The session dock
 * binds one real DSH session per project (lib/session-dock.js). No other tool,
 * network call, or automation is added.
 */
import { createStore, StoreError } from './lib/store.js'
import { createProjectStore, ProjectError } from './lib/projects.js'
import { createSessionDock, DockError } from './lib/session-dock.js'

const API_BASE = '/api/dsh-notes'

export const inject = ['connection']

function json(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}

function failure(error) {
  const known = error instanceof StoreError || error instanceof ProjectError || error instanceof DockError
  const status = known ? error.status : 500
  const message = status === 500 ? '笔记服务出错，请稍后重试' : error.message
  return json({ ok: false, error: message }, status)
}

/** Same-origin guard for writes; the carrier has already authenticated. */
function originAllowed(request) {
  const origin = request.headers.get('origin')
  if (!origin) return true
  const host = request.headers.get('host')
  if (!host) return true
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}

const ACTIONS = {
  createNote: (s, input) => s.store.createNote(input),
  createFolder: (s, input) => s.store.createFolder(input),
  saveNote: (s, input) => s.store.saveNote(input),
  rename: (s, input) => s.store.rename(input),
  deleteNote: (s, input) => s.store.deleteNote(input),
  deleteFolder: (s, input) => s.store.deleteFolder(input),
  duplicateNote: (s, input) => s.store.duplicateNote(input),
  moveNote: (s, input) => s.store.moveNote(input),
  reorderNotes: (s, input) => s.store.reorderNotes(input),
  reorderFolders: (s, input) => s.store.reorderFolders(input),
  addProject: (s, input) => s.projects.addProject(input),
  renameProject: (s, input) => s.projects.renameProject(input),
  removeProject: (s, input) => s.projects.removeProject(input),
  reorderProjects: (s, input) => s.projects.reorderProjects(input),
  fsSave: (s, input) => s.projects.saveFile(input),
  fsCreateFile: (s, input) => s.projects.createFile(input),
  fsCreateFolder: (s, input) => s.projects.createFolder(input),
  fsRename: (s, input) => s.projects.rename(input),
  fsDelete: (s, input) => s.projects.delete(input),
  sessionOpen: async (s, input) => s.dock.open(await s.resolveProject(input.project)),
  sessionPrompt: async (s, input) => s.dock.prompt(await s.resolveProject(input.project), input.text),
  sessionCancel: async (s, input) => s.dock.cancel(await s.resolveProject(input.project)),
  sessionNew: async (s, input) => s.dock.newSession(await s.resolveProject(input.project)),
}

export function apply(ctx) {
  const store = createStore()
  const projects = createProjectStore()
  const dock = createSessionDock(ctx, projects)
  const services = {
    store,
    projects,
    dock,
    async resolveProject(id) {
      if (id === 'notes') return { id: 'notes', name: '笔记', path: store.root }
      return projects.get(id)
    },
  }
  const ready = Promise.all([store.init(), projects.init()]).catch(error => {
    ctx.logger?.error?.(`dsh-notes: failed to initialize ${store.root}: ${error?.message ?? error}`)
    throw error
  })
  // Avoid an unhandled rejection before the first request observes it.
  ready.catch(() => {})

  ctx.effect(() => {
    const routes = []

    routes.push(ctx.connection.fetch.register({
      path: `${API_BASE}/state`,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: async () => {
        try {
          await ready
          const [state, projectState] = await Promise.all([store.state(), projects.state()])
          return json({ ok: true, ...state, projects: projectState.projects })
        } catch (error) {
          return failure(error)
        }
      },
    }))

    routes.push(ctx.connection.fetch.register({
      path: `${API_BASE}/note`,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: async request => {
        try {
          await ready
          const id = new URL(request.url).searchParams.get('id') ?? ''
          const { note, content } = await store.read(id)
          return json({ ok: true, note, content })
        } catch (error) {
          return failure(error)
        }
      },
    }))

    routes.push(ctx.connection.fetch.register({
      path: `${API_BASE}/search`,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: async request => {
        try {
          await ready
          const query = new URL(request.url).searchParams.get('q') ?? ''
          const { results } = await store.search(query)
          return json({ ok: true, results })
        } catch (error) {
          return failure(error)
        }
      },
    }))

    routes.push(ctx.connection.fetch.register({
      path: `${API_BASE}/fs/tree`,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: async request => {
        try {
          await ready
          const params = new URL(request.url).searchParams
          const result = await projects.tree({ project: params.get('project') ?? '', dir: params.get('dir') ?? '' })
          return json({ ok: true, ...result })
        } catch (error) {
          return failure(error)
        }
      },
    }))

    routes.push(ctx.connection.fetch.register({
      path: `${API_BASE}/fs/file`,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: async request => {
        try {
          await ready
          const params = new URL(request.url).searchParams
          const result = await projects.readFile({ project: params.get('project') ?? '', path: params.get('path') ?? '' })
          return json({ ok: true, ...result })
        } catch (error) {
          return failure(error)
        }
      },
    }))

    routes.push(ctx.connection.fetch.register({
      path: `${API_BASE}/fs/search`,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: async request => {
        try {
          await ready
          const params = new URL(request.url).searchParams
          const { results } = await projects.search({ project: params.get('project') ?? '', q: params.get('q') ?? '' })
          return json({ ok: true, results })
        } catch (error) {
          return failure(error)
        }
      },
    }))

    routes.push(ctx.connection.fetch.register({
      path: `${API_BASE}/session/events`,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: async request => {
        try {
          await ready
          const params = new URL(request.url).searchParams
          const project = await services.resolveProject(params.get('project') ?? '')
          const result = await dock.events(project)
          return json({ ok: true, ...result })
        } catch (error) {
          return failure(error)
        }
      },
    }))

    routes.push(ctx.connection.fetch.register({
      path: `${API_BASE}/action`,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async request => {
        try {
          if (!originAllowed(request)) return json({ ok: false, error: '拒绝跨站写入' }, 403)
          await ready
          let body
          try {
            body = await request.json()
          } catch {
            return json({ ok: false, error: '请求体不是合法 JSON' }, 400)
          }
          if (!body || typeof body !== 'object' || typeof body.action !== 'string') {
            return json({ ok: false, error: '缺少 action' }, 400)
          }
          const handler = Object.prototype.hasOwnProperty.call(ACTIONS, body.action)
            ? ACTIONS[body.action]
            : null
          if (!handler) return json({ ok: false, error: '未知操作' }, 400)
          const result = await handler(services, body)
          return json({ ok: true, ...result })
        } catch (error) {
          const known = error instanceof StoreError || error instanceof ProjectError || error instanceof DockError
          if (!known) {
            ctx.logger?.error?.(`dsh-notes: ${String(error?.stack ?? error)}`)
          }
          return failure(error)
        }
      },
    }))

    return async () => {
      for (const off of routes) {
        try {
          await off()
        } catch {
          /* route already removed */
        }
      }
    }
  }, 'dsh-notes: api routes')
}
