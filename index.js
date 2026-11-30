/**
 * dsh-notes — Host half.
 *
 * Four authenticated exact fetch routes on the shared /api channel:
 *   GET  /api/dsh-notes/state   folder + note metadata
 *   GET  /api/dsh-notes/note    one note with Markdown content
 *   GET  /api/dsh-notes/search  title/content search
 *   POST /api/dsh-notes/action  every mutation
 *
 * Notes live under ~/.dsh/dsh-notes as one Markdown file per note plus a JSON
 * index; see lib/store.js. No other tool, network call, or automation is added.
 */
import { createStore, StoreError } from './lib/store.js'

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
  const status = error instanceof StoreError ? error.status : 500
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
  createNote: (store, input) => store.createNote(input),
  createFolder: (store, input) => store.createFolder(input),
  saveNote: (store, input) => store.saveNote(input),
  rename: (store, input) => store.rename(input),
  deleteNote: (store, input) => store.deleteNote(input),
  deleteFolder: (store, input) => store.deleteFolder(input),
  duplicateNote: (store, input) => store.duplicateNote(input),
  moveNote: (store, input) => store.moveNote(input),
  reorderNotes: (store, input) => store.reorderNotes(input),
  reorderFolders: (store, input) => store.reorderFolders(input),
}

export function apply(ctx) {
  const store = createStore()
  const ready = store.init().catch(error => {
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
          return json({ ok: true, ...(await store.state()) })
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
          const result = await handler(store, body)
          return json({ ok: true, ...result })
        } catch (error) {
          if (!(error instanceof StoreError)) {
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