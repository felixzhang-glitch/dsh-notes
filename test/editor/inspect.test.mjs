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

const { inspectMarkdown, RICH_MAX_CHARS } = await import('../../src/editor/inspect.js')

test('supported Markdown is rich-compatible', () => {
  const markdown = [
    '# 标题',
    '',
    '段落 **粗体** *斜体* ~~删除~~ `code` [链接](https://example.com)',
    '',
    '> 引用',
    '',
    '- 一',
    '  - 嵌套',
    '1. 有序',
    '',
    '- [ ] 待办',
    '- [x] 完成',
    '',
    '| 名称 | 数量 |',
    '| --- | ---: |',
    '| A | 2 |',
    '',
    '```js',
    'const a = 1',
    '```',
    '',
    '---',
    '',
    '![图](https://example.com/a.png)',
  ].join('\n')
  const result = inspectMarkdown(markdown)
  assert.equal(result.compatible, true)
  assert.deepEqual(result.reasons, [])
  assert.deepEqual(result.headings.map(heading => heading.text), ['标题'])
})

test('inline HTML and footnotes are rejected', () => {
  const html = inspectMarkdown('前 <span>x</span> 后\n')
  assert.equal(html.compatible, false)
  assert.deepEqual(html.reasons, ['html'])

  const footnote = inspectMarkdown('尾注[^1]\n\n[^1]: 定义\n')
  assert.equal(footnote.compatible, false)
  assert.ok(footnote.reasons.includes('footnote'))
})

test('indented code blocks are rejected', () => {
  const result = inspectMarkdown('    四个空格\n')
  assert.equal(result.compatible, false)
  assert.ok(result.reasons.includes('indented'))
})

test('unsafe link and image URLs are rejected', () => {
  const link = inspectMarkdown('[点我](javascript:alert(1))\n')
  assert.equal(link.compatible, false)
  assert.ok(link.reasons.includes('link'))

  const image = inspectMarkdown('![x](data:image/svg+xml;base64,AAAA)\n')
  assert.equal(image.compatible, false)
  assert.ok(image.reasons.includes('image'))
})

test('multi-line Setext headings are rejected', () => {
  const result = inspectMarkdown('第一行\n第二行\n---\n')
  assert.equal(result.compatible, false)
  assert.ok(result.reasons.includes('heading'))
})

test('oversized notes stay in source mode', () => {
  const result = inspectMarkdown('x'.repeat(RICH_MAX_CHARS + 1))
  assert.equal(result.compatible, false)
  assert.deepEqual(result.reasons, ['size'])
  assert.deepEqual(result.headings, [])
})

test('escaped punctuation and empty headings round-trip', () => {
  const escaped = inspectMarkdown('\\# 不是标题\n\n正常\n')
  assert.equal(escaped.compatible, true)

  const emptyHeading = inspectMarkdown('##\n\n正文\n')
  assert.equal(emptyHeading.compatible, true)
})

test('tables and task lists keep their headings', () => {
  const result = inspectMarkdown('## A\n\n- [ ] x\n\n| a | b |\n| --- | --- |\n| 1 | 2 |\n')
  assert.equal(result.compatible, true)
  assert.deepEqual(result.headings, [{ level: 2, text: 'A' }])
})

test('nested emphasis and empty blockquotes round-trip', () => {
  assert.equal(inspectMarkdown('**a *b* c**\n').compatible, true)
  assert.equal(inspectMarkdown('>\n').compatible, true)
})

test('a note with no content is compatible', () => {
  const result = inspectMarkdown('')
  assert.equal(result.compatible, true)
  assert.deepEqual(result.headings, [])
})
