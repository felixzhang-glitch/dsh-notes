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

const { Editor } = await import('@tiptap/core')
const { buildExtensions } = await import('../../src/editor/extensions.js')
const { sanitizeMarkdown, sameDoc } = await import('../../src/editor/markdown.js')
const { createRichEditor } = await import('../../src/editor/editor.js')

function make(markdown) {
  return new Editor({
    element: document.createElement('div'),
    extensions: buildExtensions({ placeholder: '' }),
    content: markdown,
    contentType: 'markdown',
    injectCSS: false,
  })
}

function markdownOf(editor) {
  return sanitizeMarkdown(editor.getMarkdown())
}

test('supported Markdown survives an editor round-trip', () => {
  const samples = [
    '# 标题\n\n段落 **粗体** *斜体* ~~删除~~ `code` [链接](https://a)\n',
    '- 一\n  - 嵌套\n- 二\n',
    '1. 一\n2. 二\n',
    '- [ ] 待办\n- [x] 完成\n',
    '> 引用\n>\n> 第二段\n',
    '```js\nconst a = 1\n```\n',
    '| a | b |\n| :-- | --: |\n| 1 | 2 |\n',
    '---\n\n段落\n',
    '![图](https://a/x.png)\n',
    '第一行\n第二行\n',
    '##\n\n正文\n',
    '**a *b* c**\n',
    '>\n',
  ]
  for (const sample of samples) {
    const editor = make(sample)
    const out = markdownOf(editor)
    const parsed = editor.markdown.parse(out)
    assert.equal(sameDoc(editor.getJSON(), parsed), true, `unstable: ${JSON.stringify(sample)} -> ${JSON.stringify(out)}`)
    editor.destroy()
  }
})

test('plain text that looks like a block start is escaped', () => {
  const editor = make('')
  const cases = [
    ['# 不是标题', '\\# 不是标题'],
    ['- 不是列表', '\\- 不是列表'],
    ['1. 不是有序列表', '1\\. 不是有序列表'],
    ['> 不是引用', '&gt; 不是引用'],
    ['---', '\\---'],
    ['===' , '\\==='],
    ['[^1]: 备注', '\\[^1\\]: 备注'],
  ]
  for (const [text, expected] of cases) {
    editor.commands.setContent({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })
    assert.equal(markdownOf(editor), expected)
    const parsed = editor.markdown.parse(markdownOf(editor))
    assert.equal(sameDoc(editor.getJSON(), parsed), true)
  }
  editor.destroy()
})

test('code fences grow when the code contains backticks', () => {
  const editor = make('')
  editor.commands.setContent({
    type: 'doc',
    content: [{ type: 'codeBlock', attrs: { language: '' }, content: [{ type: 'text', text: '```' }] }],
  })
  const out = markdownOf(editor)
  assert.ok(out.startsWith('````'), out)
  const parsed = editor.markdown.parse(out)
  assert.equal(sameDoc(editor.getJSON(), parsed), true)
  editor.destroy()
})

test('formatting and tables update the Markdown output', () => {
  const editor = make('hello\n')
  editor.commands.setTextSelection({ from: 1, to: 6 })
  editor.commands.toggleBold()
  assert.equal(markdownOf(editor), '**hello**')

  editor.commands.setContent('# t\n\nx\n')
  editor.commands.insertTable({ rows: 2, cols: 2, withHeaderRow: true })
  const out = markdownOf(editor)
  assert.ok(out.includes('| --- |'), out)
  assert.equal(sameDoc(editor.getJSON(), editor.markdown.parse(out)), true)
  editor.destroy()
})

test('task items toggle checked state in Markdown', () => {
  const editor = make('- [ ] a\n- [x] b\n')
  let changed = false
  editor.state.doc.descendants((node, pos) => {
    if (changed || node.type.name !== 'taskItem') return
    editor.commands.command(({ tr }) => {
      tr.setNodeMarkup(pos, undefined, { ...node.attrs, checked: true })
      return true
    })
    changed = true
  })
  assert.equal(markdownOf(editor), '- [x] a\n- [x] b')
  editor.destroy()
})

test('the editor adapter emits verified Markdown and headings', async () => {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const updates = []
  const errors = []
  let headings = []
  const api = createRichEditor({
    element: host,
    markdown: '# 一\n\n正文\n\n- [ ] 待办\n',
    placeholder: '开始',
    onUpdate: value => updates.push(value),
    onHeadings: list => { headings = list },
    onSerializeError: detail => errors.push(detail),
  })
  assert.ok(host.querySelector('.ProseMirror'))
  assert.deepEqual(headings.map(heading => [heading.level, heading.text]), [[1, '一']])

  api.insertTable()
  await new Promise(resolve => setTimeout(resolve, 300))
  assert.deepEqual(errors, [])
  assert.equal(updates.length, 1)
  assert.ok(updates[0].includes('| --- |'), updates[0])

  api.setMarkdown('## 二\n\n新正文\n')
  assert.equal(api.getMarkdown(), '## 二\n\n新正文')
  assert.deepEqual(headings.map(heading => [heading.level, heading.text]), [[2, '二']])

  api.destroy()
  host.remove()
})

test('toolbar-created empty blocks serialize instead of blocking saves', () => {
  for (const action of ['quote', 'ul', 'ol', 'task', 'codeblock', 'h1', 'bold']) {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const errors = []
    const api = createRichEditor({
      element: host,
      markdown: '',
      placeholder: '开始',
      onUpdate: () => {},
      onHeadings: () => {},
      onSerializeError: detail => errors.push(detail),
    })
    api.format(action)
    api.flush()
    assert.deepEqual(errors, [], action + ' must keep saving')
    api.destroy()
    host.remove()
  }
})

test('a list still round-trips when its last item is empty', () => {
  const editor = make('1. a\n')
  editor.commands.setTextSelection(editor.state.doc.content.size - 1)
  editor.commands.splitListItem('listItem')
  const out = markdownOf(editor)
  assert.equal(out, '1. a')
  assert.equal(sameDoc(editor.getJSON(), editor.markdown.parse(out)), true)
  editor.destroy()
})

test('a task list still round-trips when its last item is empty', () => {
  const editor = make('- [x] a\n')
  editor.commands.setTextSelection(editor.state.doc.content.size - 1)
  editor.commands.splitListItem('taskItem')
  const out = markdownOf(editor)
  assert.equal(out, '- [x] a')
  assert.equal(sameDoc(editor.getJSON(), editor.markdown.parse(out)), true)
  editor.destroy()
})
