import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
globalThis.IS_REACT_ACT_ENVIRONMENT = true
const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  url: 'http://localhost/',
  pretendToBeVisual: true,
})
global.window = dom.window
global.document = dom.window.document
Object.defineProperty(global, 'navigator', { value: dom.window.navigator, configurable: true })
global.Element = dom.window.Element
global.Node = dom.window.Node
global.HTMLElement = dom.window.HTMLElement
global.MutationObserver = dom.window.MutationObserver
global.getSelection = dom.window.getSelection.bind(dom.window)
global.requestAnimationFrame = dom.window.requestAnimationFrame
global.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window)
dom.window.Element.prototype.scrollTo = function scrollTo() {}
dom.window.Element.prototype.scrollIntoView = function scrollIntoView() {}
dom.window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })

const noteMeta = { id: '11111111-1111-4111-8111-111111111111', title: '双模式测试', folderId: null, order: 0, createdAt: 1, updatedAt: 1 }
let noteContent = ''
const savedPayloads = []
function ok(payload) {
  return { ok: true, status: 200, json: async () => ({ ok: true, ...payload }) }
}
global.fetch = async (input, options = {}) => {
  const url = new URL(String(input), 'http://localhost/')
  const body = options.body ? JSON.parse(options.body) : {}
  if (url.pathname === '/api/dsh-notes/state') return ok({ folders: [], notes: [noteMeta], dataDir: '/tmp/notes-data', projects: [] })
  if (url.pathname === '/api/dsh-notes/note') return ok({ note: { ...noteMeta }, content: noteContent })
  if (url.pathname === '/api/dsh-notes/search') return ok({ results: [] })
  if (url.pathname === '/api/dsh-notes/session/events') return ok({ sessionId: null, phase: 'idle', rows: [], model: null })
  if (url.pathname === '/api/dsh-notes/action') {
    if (body.action === 'saveNote') {
      savedPayloads.push(body)
      noteContent = body.content
      return ok({ note: { ...noteMeta, title: body.title ?? noteMeta.title, updatedAt: 2 } })
    }
    return ok({})
  }
  return { ok: false, status: 404, json: async () => ({ ok: false, error: 'not found' }) }
}

let definition = null
dom.window.__ModuleLoader__ = { load(value) { definition = value } }
await import(pathToFileURL(path.join(here, '..', 'client.js')).href + '?two-modes-test')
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
mod.apply({
  effect: fn => fn(),
  locale: {
    register(ns, dict) { dictionaries[ns] = dict; return () => {} },
    bind(ns) {
      return (key, vars) => {
        let value = dictionaries[ns].zh[key] ?? dictionaries[ns].en[key] ?? key
        if (vars) for (const [name, replacement] of Object.entries(vars)) value = value.replaceAll('{' + name + '}', String(replacement))
        return value
      }
    },
  },
  slots: {
    inject(owner, callback) { callback() },
    register(options, component) { registrations.push({ ...options, component }); return () => {} },
  },
})
const main = registrations.find(item => item.name === 'main')
const props = main.inject()

function setInput(el, value) {
  const desc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')
  desc.set.call(el, value)
  el.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
}
function click(el) {
  el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true }))
}
const tick = () => new Promise(resolve => setTimeout(resolve, 30))

async function mountNotes(initialMode) {
  if (initialMode === undefined) window.localStorage.removeItem('dsh-notes:mode')
  else window.localStorage.setItem('dsh-notes:mode', initialMode)
  const container = document.getElementById('root')
  const root = createRoot(container)
  await act(async () => { root.render(React.createElement(main.component, props)) })
  await act(async () => { await tick() })
  return {
    container,
    unmount: async () => {
      await act(async () => { root.unmount() })
      await act(async () => { await tick() })
    },
  }
}

test('notes topbar only offers code and preview, and legacy rich preference falls back to preview', async () => {
  noteContent = '第一段\n\n    SELECT 1\n\n<div>原始 HTML</div>\n\n- [ ] 任务\n'
  const view = await mountNotes('rich')
  try {
    const { container } = view
    const buttons = [...container.querySelectorAll('.nx-top .nx-seg-btn')]
    assert.deepEqual(buttons.map(el => el.textContent), ['代码', '预览'])
    assert.deepEqual(buttons.map(el => el.getAttribute('aria-pressed')), ['false', 'true'])
    assert.equal(container.querySelector('.nx-editor'), null)
    assert.equal(container.querySelector('.nx-rich'), null)
    assert.equal(container.textContent.includes('源码保护'), false)
    assert.equal(container.textContent.includes('富文本'), false)
    assert.match(container.querySelector('.nx-previewpane').textContent, /SELECT 1/)
    assert.match(container.querySelector('.nx-previewpane').textContent, /<div>原始 HTML<\/div>/)
  } finally {
    await view.unmount()
  }
})

test('preview edits Markdown in place, updates live state and renders after finishing the block', async () => {
  noteContent = '第一段\n\n    SELECT 1\n\n- [ ] 任务\n'
  savedPayloads.length = 0
  const view = await mountNotes(undefined)
  try {
    const { container } = view
    const buttons = [...container.querySelectorAll('.nx-top .nx-seg-btn')]
    assert.equal(buttons[1].getAttribute('aria-pressed'), 'true')

    await act(async () => { click(container.querySelector('.nx-previewpane p[data-b="0"]')) })
    const area = container.querySelector('.nx-blockedit-area')
    assert.ok(area, 'clicking a preview block opens its Markdown source')
    assert.equal(area.value, '第一段')

    await act(async () => { setInput(area, '改写后的段落\n\n## 实时新增标题') })
    assert.equal(area.value, '改写后的段落\n\n## 实时新增标题')
    assert.match(container.querySelector('.nx-save')?.textContent || '', /未保存|保存中/)

    await act(async () => {
      area.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true }))
    })
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 650)) })
    assert.match(noteContent, /改写后的段落\n\n## 实时新增标题/)
    assert.ok(savedPayloads.some(item => item.content.includes('实时新增标题')))
    assert.equal(container.querySelector('.nx-blockedit-area'), null)
    const preview = container.querySelector('.nx-previewpane')
    assert.match(preview.textContent, /改写后的段落/)
    assert.match(preview.querySelector('h2')?.textContent || '', /实时新增标题/)
    assert.match(container.querySelector('.nx-outline')?.textContent || '', /实时新增标题/)

    const checkbox = preview.querySelector('input[data-line]')
    assert.ok(checkbox, 'task checkbox still rendered below the edited block')
    await act(async () => { click(checkbox) })
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 650)) })
    assert.match(noteContent, /- \[x\] 任务/)
    assert.equal(container.querySelector('.nx-previewpane input[data-line]')?.checked, true)
  } finally {
    await view.unmount()
  }
})

test('code mode edits source and switching to preview renders the latest content immediately', async () => {
  noteContent = '# 初始标题\n'
  const view = await mountNotes('edit')
  try {
    const { container } = view
    const source = container.querySelector('.nx-editor')
    assert.ok(source, 'saved edit mode still opens the code editor')
    await act(async () => { setInput(source, '# 代码模式修改\n\n新增正文\n') })
    const buttons = [...container.querySelectorAll('.nx-top .nx-seg-btn')]
    await act(async () => { click(buttons[1]) })
    assert.match(container.querySelector('.nx-previewpane h1')?.textContent || '', /代码模式修改/)
    assert.match(container.querySelector('.nx-previewpane').textContent, /新增正文/)
  } finally {
    await view.unmount()
  }
})
