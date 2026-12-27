import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
global.window = dom.window
global.document = dom.window.document
Object.defineProperty(global, 'navigator', { value: dom.window.navigator, configurable: true })
global.Element = dom.window.Element
global.Node = dom.window.Node
global.MutationObserver = dom.window.MutationObserver
global.getSelection = dom.window.getSelection.bind(dom.window)
global.requestAnimationFrame = dom.window.requestAnimationFrame
global.getComputedStyle = dom.window.getComputedStyle.bind(dom.window)

const FENCE = '`'.repeat(3)
const copied = []
Object.defineProperty(dom.window.navigator, 'clipboard', {
  configurable: true,
  value: { writeText: text => { copied.push(text); return Promise.resolve() } },
})

const { createRichEditor } = await import('../../src/editor/editor.js')

function fence(lang, code) {
  return [FENCE + lang, code, FENCE, ''].join('\n')
}

function mount(markdown, labels) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const api = createRichEditor({
    element: host,
    markdown,
    codeLabels: labels,
    onUpdate: () => {},
    onHeadings: () => {},
    onSerializeError: () => {},
  })
  return { host, api }
}

test('rich code blocks expose a language label and a copy button', () => {
  const { host, api } = mount(fence('js', 'const a = 1'))
  const block = host.querySelector('.nx-codeblock')
  assert.ok(block, 'code block node view must render')
  assert.equal(block.querySelector('.nx-codeblock-lang').textContent, 'js')
  assert.equal(block.querySelector('.nx-codeblock-copy').textContent, '复制')
  assert.ok(block.querySelector('.nx-codeblock-pre code').textContent.includes('const a = 1'))
  api.destroy()
  host.remove()
})

test('the copy button writes the block text to the clipboard', async () => {
  const { host, api } = mount(fence('sh', 'echo hi'), { copy: 'Copy', copied: 'Copied' })
  const button = host.querySelector('.nx-codeblock-copy')
  assert.equal(button.textContent, 'Copy')
  button.click()
  await new Promise(resolve => setTimeout(resolve, 20))
  assert.equal(copied.at(-1), 'echo hi')
  assert.equal(button.textContent, 'Copied')
  assert.equal(button.dataset.copied, 'true')
  api.destroy()
  host.remove()
})

test('an empty fence still renders a copyable block', () => {
  const { host, api } = mount(fence('', ''))
  const block = host.querySelector('.nx-codeblock')
  assert.ok(block)
  assert.equal(block.querySelector('.nx-codeblock-lang').textContent, 'code')
  api.destroy()
  host.remove()
})
