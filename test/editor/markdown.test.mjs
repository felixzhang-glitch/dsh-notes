import test from 'node:test'
import assert from 'node:assert/strict'
import {
  canonicalDoc,
  escapeBlockStarts,
  fenceFor,
  sameDoc,
  sanitizeMarkdown,
} from '../../src/editor/markdown.js'

test('block-start text is escaped for the Markdown parser', () => {
  assert.equal(escapeBlockStarts('# 标题'), '\\# 标题')
  assert.equal(escapeBlockStarts('- 列表'), '\\- 列表')
  assert.equal(escapeBlockStarts('1. 有序'), '1\\. 有序')
  assert.equal(escapeBlockStarts('2) 有序'), '2\\) 有序')
  assert.equal(escapeBlockStarts('> 引用'), '\\> 引用')
  assert.equal(escapeBlockStarts('---'), '\\---')
  assert.equal(escapeBlockStarts('- - -'), '\\- - -')
  assert.equal(escapeBlockStarts('```js'), '\\```js')
  assert.equal(escapeBlockStarts('==='), '\\===')
  assert.equal(escapeBlockStarts('[^1]: 定义'), '\\[^1]: 定义')
  assert.equal(escapeBlockStarts('正常文本'), '正常文本')
  assert.equal(escapeBlockStarts('##标题'), '##标题')
  assert.equal(escapeBlockStarts('    '), '    ')
})

test('only the first paragraph line escapes leading indentation', () => {
  assert.equal(escapeBlockStarts('    四个空格', true), '&#32;&#32;&#32;&#32;四个空格')
  assert.equal(escapeBlockStarts('\t制表符', true), '&#9;制表符')
  assert.equal(escapeBlockStarts('    续行', false), '    续行')
})

test('code fences outgrow the longest backtick run', () => {
  assert.equal(fenceFor('plain'), '```')
  assert.equal(fenceFor('```'), '````')
  assert.equal(fenceFor('a\n`````\nb'), '``````')
  assert.equal(fenceFor(''), '```')
})

test('document whitespace is trimmed without touching inner blank lines', () => {
  assert.equal(sanitizeMarkdown('\n\n# 标题\n\n\n正文\n\n'), '# 标题\n\n\n正文')
  assert.equal(sanitizeMarkdown('a\r\nb\r\n'), 'a\nb')
  assert.equal(sanitizeMarkdown(null), '')
})

test('canonical docs ignore empty content arrays and default table attrs', () => {
  const left = {
    type: 'doc',
    content: [
      { type: 'paragraph' },
      { type: 'table', content: [{ type: 'tableRow', content: [{ type: 'tableCell', attrs: { colspan: 1, rowspan: 1 }, content: [{ type: 'paragraph' }] }] }] },
      { type: 'paragraph', content: [] },
    ],
  }
  const right = {
    type: 'doc',
    content: [
      { type: 'paragraph', content: [] },
      { type: 'table', content: [{ type: 'tableRow', content: [{ type: 'tableCell', content: [{ type: 'paragraph' }] }] }] },
    ],
  }
  assert.equal(JSON.stringify(canonicalDoc(left)), JSON.stringify(canonicalDoc(right)))
  assert.equal(sameDoc(left, right), true)

  const span = {
    type: 'doc',
    content: [{ type: 'table', content: [{ type: 'tableRow', content: [{ type: 'tableCell', attrs: { colspan: 2 }, content: [{ type: 'paragraph' }] }] }] }],
  }
  assert.equal(sameDoc(left, span), false)
})

test('canonical docs keep Markdown-relevant marks and attrs', () => {
  const doc = {
    type: 'doc',
    content: [{
      type: 'paragraph',
      content: [
        { type: 'text', text: 'a', marks: [{ type: 'link', attrs: { href: 'https://a', target: '_blank' } }] },
        { type: 'text', text: '' },
      ],
    }, { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'h' }] }],
  }
  const canonical = canonicalDoc(doc)
  assert.deepEqual(canonical.content[0].content[0].marks, [{ type: 'link', href: 'https://a' }])
  assert.equal(canonical.content[1].attrs.level, 2)
})

test('empty list markers are dropped from serialized Markdown', () => {
  assert.equal(sanitizeMarkdown('- a\n-\n- b'), '- a\n- b')
  assert.equal(sanitizeMarkdown('1. a\n2.'), '1. a')
  assert.equal(sanitizeMarkdown('- [x] a\n- [ ]'), '- [x] a')
  assert.equal(sanitizeMarkdown('-\n1.\n- [ ]'), '')
  assert.equal(sanitizeMarkdown('- a\n  - &nbsp;'), '- a')
  assert.equal(sanitizeMarkdown('- [ ] &nbsp;'), '')
  assert.equal(sanitizeMarkdown('```\n-\n1.\n- [ ]\n```'), '```\n-\n1.\n- [ ]\n```')
  assert.equal(sanitizeMarkdown('> a\n>\n> b'), '> a\n>\n> b')
})

test('empty containers do not count as a document difference', () => {
  const paragraph = { type: 'paragraph' }
  const item = { type: 'listItem', content: [paragraph] }
  const task = { type: 'taskItem', attrs: { checked: false }, content: [paragraph] }
  const cases = [
    { type: 'doc', content: [{ type: 'blockquote', content: [paragraph] }] },
    { type: 'doc', content: [{ type: 'orderedList', attrs: { start: 1 }, content: [item] }] },
    { type: 'doc', content: [{ type: 'bulletList', content: [item] }] },
    { type: 'doc', content: [{ type: 'taskList', content: [task] }] },
    { type: 'doc', content: [{ type: 'blockquote' }] },
  ]
  for (const doc of cases) assert.deepEqual(canonicalDoc(doc), { type: 'doc' })

  const tail = {
    type: 'doc',
    content: [{
      type: 'orderedList',
      attrs: { start: 1 },
      content: [
        { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'a' }] }] },
        item,
      ],
    }],
  }
  assert.deepEqual(canonicalDoc(tail), {
    type: 'doc',
    content: [{
      type: 'orderedList',
      content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'a' }] }] }],
    }],
  })
})
