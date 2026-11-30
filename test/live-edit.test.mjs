import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const source = await fs.readFile(path.join(here, '..', 'client.js'), 'utf8')
const start = source.indexOf('// ===== live edit helpers (start) =====')
const end = source.indexOf('// ===== live edit helpers (end) =====')
assert.ok(start > 0 && end > start, 'live edit helper markers must exist')
const block = source.slice(start, end)
const { splitLines, spliceLineRange, toggleTaskLine } =
  new Function(block + '\nreturn { splitLines, spliceLineRange, toggleTaskLine }')()

test('splitLines normalizes line endings', () => {
  assert.deepEqual(splitLines('a\r\nb\rc\n'), ['a', 'b', 'c', ''])
  assert.deepEqual(splitLines(''), [''])
  assert.deepEqual(splitLines(null), [''])
})

test('spliceLineRange replaces one block and keeps the tail', () => {
  const content = '# 标题\n\n第一段\n\n第二段\n'
  assert.equal(
    spliceLineRange(content, 2, 1, '替换后的段落\n换了一行'),
    '# 标题\n\n替换后的段落\n换了一行\n\n第二段\n',
  )
  assert.equal(spliceLineRange(content, 2, 1, ''), '# 标题\n\n\n\n第二段\n')
  assert.equal(spliceLineRange(content, 0, 1, '# 新标题'), '# 新标题\n\n第一段\n\n第二段\n')
})

test('spliceLineRange clamps out-of-range input', () => {
  assert.equal(spliceLineRange('a\nb', 99, 4, 'c'), 'a\nb\nc')
  assert.equal(spliceLineRange('a\nb', -3, 1, 'c'), 'c\nb')
  assert.equal(spliceLineRange('a\nb', 0, 99, 'c'), 'c')
})

test('cancel restores the original block after an edit', () => {
  const content = '头\n\n原段落\n\n尾'
  const original = '原段落'
  const draft = '临时改\n多了一行'
  const edited = spliceLineRange(content, 2, 1, draft)
  assert.equal(edited, '头\n\n临时改\n多了一行\n\n尾')
  const restored = spliceLineRange(edited, 2, splitLines(draft).length, original)
  assert.equal(restored, content)
})

test('toggleTaskLine flips a checkbox and ignores other lines', () => {
  const content = '任务\n\n- [ ] 未完成\n  - [x] 完成\n- 普通项'
  assert.equal(toggleTaskLine(content, 2), '任务\n\n- [x] 未完成\n  - [x] 完成\n- 普通项')
  assert.equal(toggleTaskLine(content, 3), '任务\n\n- [ ] 未完成\n  - [ ] 完成\n- 普通项')
  assert.equal(toggleTaskLine(content, 4), null)
  assert.equal(toggleTaskLine(content, 99), null)
  assert.equal(toggleTaskLine('* [X] 大写', 0), '* [ ] 大写')
})