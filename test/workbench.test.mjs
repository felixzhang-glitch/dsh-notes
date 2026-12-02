import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
globalThis.IS_REACT_ACT_ENVIRONMENT = true
const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
global.window = dom.window
global.document = dom.window.document
Object.defineProperty(global, 'navigator', { value: dom.window.navigator, configurable: true })
global.Element = dom.window.Element
global.Node = dom.window.Node
global.HTMLElement = dom.window.HTMLElement
global.MutationObserver = dom.window.MutationObserver
global.getSelection = dom.window.getSelection.bind(dom.window)
global.requestAnimationFrame = dom.window.requestAnimationFrame
dom.window.Element.prototype.scrollTo = function scrollTo() {}
dom.window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })

// ===== in-memory API fixture =====
const fixture = {
  projects: [],
  sessionRows: [{ kind: 'assistant', seq: 1, text: '你好，我是项目助手' }],
  sessionPhase: 'idle',
}
const noteMeta = { id: '11111111-1111-4111-8111-111111111111', title: '欢迎', folderId: null, order: 0, createdAt: 1, updatedAt: 1 }
function ok(payload) {
  return { ok: true, status: 200, json: async () => ({ ok: true, ...payload }) }
}
global.fetch = async (input, options = {}) => {
  const url = new URL(String(input), 'http://localhost/')
  const pathname = url.pathname
  const body = options.body ? JSON.parse(options.body) : {}
  if (pathname === '/api/dsh-notes/state') {
    return ok({ folders: [], notes: [noteMeta], dataDir: '/tmp/notes-data', projects: fixture.projects })
  }
  if (pathname === '/api/dsh-notes/note') return ok({ note: noteMeta, content: '# 欢迎\n\n笔记正文' })
  if (pathname === '/api/dsh-notes/search') return ok({ results: [] })
  if (pathname === '/api/dsh-notes/fs/tree') {
    return ok({ project: url.searchParams.get('project'), dir: '', entries: [{ name: 'SKILL.md', rel: 'SKILL.md', kind: 'file', size: 9, mtime: 100 }] })
  }
  if (pathname === '/api/dsh-notes/fs/file') {
    return ok({ project: url.searchParams.get('project'), path: 'SKILL.md', content: '# skill\n', mtime: 100, size: 9, lang: 'markdown' })
  }
  if (pathname === '/api/dsh-notes/fs/search') return ok({ results: [] })
  if (pathname === '/api/dsh-notes/session/events') {
    return ok({ sessionId: 'session-test', phase: fixture.sessionPhase, rows: fixture.sessionRows, model: 'test-model' })
  }
  if (pathname === '/api/dsh-notes/action') {
    switch (body.action) {
      case 'addProject': {
        const project = { id: '22222222-2222-4222-8222-222222222222', name: body.name || 'skills', path: body.path, sessionId: null, order: 0, createdAt: 1, updatedAt: 1 }
        fixture.projects = [...fixture.projects, project]
        return ok({ project, projects: fixture.projects })
      }
      case 'sessionOpen': return ok({ sessionId: 'session-test', phase: 'idle', model: 'test-model' })
      case 'sessionPrompt': {
        fixture.sessionRows = [...fixture.sessionRows, { kind: 'user', seq: fixture.sessionRows.length + 1, text: body.text }]
        fixture.sessionPhase = 'running'
        return ok({ sessionId: 'session-test' })
      }
      case 'sessionCancel': fixture.sessionPhase = 'idle'; return ok({ sessionId: 'session-test' })
      case 'sessionNew': fixture.sessionRows = []; return ok({ sessionId: 'session-new' })
      case 'saveNote': return ok({ note: { ...noteMeta, title: body.title ?? noteMeta.title, updatedAt: 2 }, state: { folders: [], notes: [noteMeta], dataDir: '/tmp/notes-data' } })
      case 'fsSave': return ok({ project: body.project, path: body.path, mtime: 200, size: String(body.content || '').length })
      default: return ok({})
    }
  }
  return { ok: false, status: 404, json: async () => ({ ok: false, error: 'not found' }) }
}

// ===== load the client module =====
let definition = null
dom.window.__ModuleLoader__ = { load(value) { definition = value } }
await import(pathToFileURL(path.join(here, '..', 'client.js')).href + '?workbench-test')
const React = (await import('react')).default
const { createRoot } = await import('react-dom/client')
const { act } = await import('react')
const requireShim = name => {
  if (name === 'react') return React
  throw new Error('unexpected require: ' + name)
}
requireShim.async = () => Promise.reject(new Error('chunks unavailable in test'))
const mod = definition.factory(requireShim)

const dictionaries = {}
const registrations = []
const ctx = {
  effect(fn) { return fn() },
  locale: {
    register(ns, dict) { dictionaries[ns] = dict; return () => {} },
    bind(ns) {
      return (key, vars) => {
        let value = (dictionaries[ns].zh[key] ?? dictionaries[ns].en[key] ?? key)
        if (vars) for (const [name, replacement] of Object.entries(vars)) value = value.replaceAll('{' + name + '}', String(replacement))
        return value
      }
    },
  },
  slots: {
    inject(owner, callback) { callback() },
    register(options, component) { registrations.push({ ...options, component }); return () => {} },
  },
  sessions: { open(id) { ctx.openedSession = id } },
  workspaces: {
    async listDirectory() { return { path: '/tmp', home: '/tmp', crumbs: [], entries: [], truncated: false } },
    async pickDirectory() { throw new Error('native unavailable') },
  },
}
mod.apply(ctx)
const main = registrations.find(item => item.name === 'main')
const props = main.inject()

function setInput(el, value) {
  let proto = Object.getPrototypeOf(el)
  let desc = Object.getOwnPropertyDescriptor(proto, 'value')
  while (!desc && proto) {
    proto = Object.getPrototypeOf(proto)
    desc = proto && Object.getOwnPropertyDescriptor(proto, 'value')
  }
  desc.set.call(el, value)
  el.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
}
function click(el) {
  el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true }))
}
const tick = () => new Promise(resolve => setTimeout(resolve, 30))

test('workbench renders notes, switcher and session dock', async () => {
  const container = document.getElementById('root')
  const root = createRoot(container)
  try {
  await act(async () => { root.render(React.createElement(main.component, props)) })
  await act(async () => { await tick() })
  assert.ok(container.querySelector('.nx-switcher'), 'project switcher must render')
  assert.ok(container.querySelector('.nx-dock'), 'session dock must render')
  assert.match(container.textContent, /欢迎/)
  assert.match(container.textContent, /你好，我是项目助手/)
  assert.match(container.textContent, /test-model/)
  } finally {
    await act(async () => { root.unmount() })
  }
})

test('add project switches to file tree and dock follows', async () => {
  const container = document.getElementById('root')
  const root = createRoot(container)
  try {
  await act(async () => { root.render(React.createElement(main.component, props)) })
  await act(async () => { await tick() })
  // open the switcher menu
  await act(async () => { click(container.querySelector('.nx-switcher')) })
  const addItem = [...container.querySelectorAll('.nx-menu-item')].find(el => el.textContent.includes('添加项目'))
  assert.ok(addItem, 'add-project menu item')
  await act(async () => { click(addItem) })
  const form = container.querySelector('.nx-form')
  assert.ok(form, 'add dialog must open')
  const inputs = form.querySelectorAll('input')
  await act(async () => {
    setInput(inputs[0], '技能库')
    setInput(inputs[1], '/tmp/skills')
  })
  await act(async () => {
    form.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }))
    await tick()
  })
  assert.match(container.textContent, /技能库/)
  assert.match(container.textContent, /SKILL.md/)
  // dock header follows the active project
  const dockHead = container.querySelector('.nx-dock-head h2')
  assert.equal(dockHead.textContent, '技能库')
  // open the file
  const fileRow = [...container.querySelectorAll('.nx-note-row')].find(el => el.textContent.includes('SKILL.md'))
  await act(async () => { click(fileRow); await tick() })
  assert.match(container.textContent, /skill/)
  // send a dock message
  const composer = container.querySelector('.nx-dock-composer textarea')
  await act(async () => { setInput(composer, '帮我看看这个 skill') })
  await act(async () => {
    container.querySelector('.nx-dock-composer').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }))
    await tick()
  })
  assert.match(container.textContent, /帮我看看这个 skill/)
  // open native session
  const nativeBtn = container.querySelector('.nx-dock-head button[title="在会话中打开"]')
  await act(async () => { click(nativeBtn) })
  assert.equal(ctx.openedSession, 'session-test')
  } finally {
    await act(async () => { root.unmount() })
  }
})

test.after(() => { dom.window.close() })
