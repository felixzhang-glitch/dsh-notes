import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const source = await fs.readFile(path.join(here, '..', 'client.js'), 'utf8')
const start = source.indexOf('// ===== markdown (start) =====')
const end = source.indexOf('// ===== markdown (end) =====')
assert.ok(start > 0 && end > start, 'markdown block markers must exist')
const block = source.slice(start, end)

function h(type, props, ...children) {
  return { type, props: props || {}, children: children.flat(Infinity) }
}

const React = {}
const t = key => key
const renderMarkdown = new Function('h', 'React', 't', block + '\nreturn renderMarkdown')(h, React, t)

function render(markdown) {
  return renderMarkdown(h, React, markdown, t)
}

function text(node) {
  if (node == null || node === false || node === true) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(text).join('')
  if (node.type === 'br') return '\n'
  if (node.type === 'input') return ''
  return (node.children || []).map(text).join('')
}

function find(node, predicate) {
  if (!node || typeof node !== 'object') return null
  if (Array.isArray(node)) {
    for (const item of node) {
      const hit = find(item, predicate)
      if (hit) return hit
    }
    return null
  }
  if (predicate(node)) return node
  for (const child of node.children || []) {
    const hit = find(child, predicate)
    if (hit) return hit
  }
  return null
}

test('headings are collected for the outline', () => {
  const { nodes, headings } = render('# 标题\n\n正文\n\n## 二级 **粗**\n\n### 三级\n')
  assert.equal(headings.length, 3)
  assert.deepEqual(headings.map(item => item.level), [1, 2, 3])
  assert.equal(headings[1].text, '二级 粗')
  assert.equal(nodes[0].type, 'h1')
  assert.equal(nodes[0].props['data-h'], 0)
})

test('inline formatting and safe links', () => {
  const { nodes } = render('Hello **bold** and *italic* and `code` and ~~gone~~\n\n[site](https://example.com) <https://example.org>\n')
  const paragraph = nodes[0]
  assert.ok(find(paragraph, node => node.type === 'strong'))
  assert.ok(find(paragraph, node => node.type === 'em'))
  assert.ok(find(paragraph, node => node.type === 'del'))
  assert.ok(find(paragraph, node => node.type === 'code'))
  const anchors = []
  const walk = node => {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) { node.forEach(walk); return }
    if (node.type === 'a') anchors.push(node)
    ;(node.children || []).forEach(walk)
  }
  walk(nodes)
  assert.equal(anchors.length, 2)
  assert.equal(anchors[0].props.href, 'https://example.com')
  assert.equal(anchors[0].props.rel, 'noreferrer noopener')
  assert.equal(anchors[1].props.href, 'https://example.org')
})

test('escaped punctuation and entities stay literal', () => {
  const blockStarts = render('\\# 不是标题\n\n\\- 不是列表\n\n\\> 不是引用\n').nodes
  assert.equal(text(blockStarts).includes('# 不是标题'), true)
  assert.equal(text(blockStarts).includes('- 不是列表'), true)
  assert.equal(text(blockStarts).includes('> 不是引用'), true)

  const emphasis = render('a \\* b \\* c\n').nodes
  assert.equal(text(emphasis), 'a * b * c')
  assert.equal(find(emphasis, node => node.type === 'em'), null)

  const nested = render('**a \\* b**\n').nodes
  const strong = find(nested, node => node.type === 'strong')
  assert.equal(text(strong), 'a * b')

  const entities = render('&amp; &lt; &gt; &#39;\n').nodes
  assert.equal(text(entities), "& < > '")

  const code = find(render('`a &amp; \\* b`\n').nodes, node => node.type === 'code')
  assert.equal(text(code), 'a &amp; \\* b')
})

test('unsafe protocols and raw html never become active nodes', () => {
  const { nodes } = render('[click](javascript:alert(1))\n\n<script>alert(1)</script>\n')
  assert.equal(find(nodes, node => node.type === 'a'), null)
  assert.equal(find(nodes, node => node.type === 'script'), null)
  assert.match(text(nodes), /click/)
  assert.match(text(nodes), /<script>/)
})

test('fenced code keeps language and content', () => {
  const { nodes } = render('```js\nconst a = 1\nconsole.log(a)\n```\n')
  const code = find(nodes, node => typeof node.type === 'function' && node.props)
  assert.ok(code, 'a code block component should render')
  assert.equal(code.props.lang, 'js')
  assert.equal(code.props.code, 'const a = 1\nconsole.log(a)')
})

test('tables, task lists and blockquotes render', () => {
  const markdown = [
    '| 名称 | 数量 |',
    '| --- | ---: |',
    '| A | 2 |',
    '',
    '- [x] 完成',
    '- [ ] 未完成',
    '',
    '> 引用 **重点**',
  ].join('\n')
  const { nodes } = render(markdown)
  const table = find(nodes, node => node.type === 'table')
  assert.ok(table)
  assert.equal(find(table, node => node.type === 'th').children.length, 1)
  const ths = table.children
  assert.ok(ths)
  const boxes = []
  const walk = node => {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) { node.forEach(walk); return }
    if (node.type === 'input') boxes.push(node)
    ;(node.children || []).forEach(walk)
  }
  walk(nodes)
  assert.deepEqual(boxes.map(box => box.props.checked), [true, false])
  assert.ok(find(nodes, node => node.type === 'blockquote'))
  assert.match(text(find(nodes, node => node.type === 'blockquote')), /重点/)
})

test('nested lists keep their structure', () => {
  const { nodes } = render('- 一\n  - 一.1\n  - 一.2\n- 二\n')
  const list = find(nodes, node => node.type === 'ul')
  assert.ok(list)
  assert.equal(list.children.length, 2)
  const nested = find(list.children[0], node => node.type === 'ul')
  assert.ok(nested)
  assert.equal(nested.children.length, 2)
})

test('top-level blocks expose their source line range', () => {
  const markdown = ['# 标题', '', '正文一', '', '- a', '- b', '', '> 引用', ''].join('\n')
  const { nodes, blocks } = render(markdown)
  assert.equal(blocks.length, nodes.length)
  assert.deepEqual(blocks.map(block => [block.start, block.end]), [[0, 1], [2, 3], [4, 6], [7, 8]])
  assert.deepEqual(nodes.map(node => node.props['data-b']), [0, 2, 4, 7])
  assert.equal(find(blocks[3].node, node => node.type === 'p').props['data-b'], undefined)
})

test('fenced code blocks carry the block offset and no nested offsets', () => {
  const { blocks } = render('引言\n\n```js\nconst a = 1\n```\n')
  assert.deepEqual(blocks.map(block => [block.start, block.end]), [[0, 1], [2, 5]])
  assert.equal(blocks[1].node.props.lineStart, 2)

  const quoted = render('> ```\n> code\n> ````\n').blocks
  assert.deepEqual(quoted.map(block => [block.start, block.end]), [[0, 3]])
  assert.equal(find(quoted[0].node, node => typeof node.type === 'function').props.lineStart, undefined)
})

test('task checkboxes remember their source line', () => {
  const markdown = ['前置', '', '- [x] 完成', '- [ ] 未完成'].join('\n')
  const { nodes } = render(markdown)
  const boxes = []
  const walk = node => {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) { node.forEach(walk); return }
    if (node.type === 'input') boxes.push(node)
    ;(node.children || []).forEach(walk)
  }
  walk(nodes)
  assert.deepEqual(boxes.map(box => box.props['data-line']), [2, 3])
})
