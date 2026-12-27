/**
 * Markdown output helpers for the rich editor.
 *
 * The editor edits a ProseMirror document, but the note file stays plain
 * Markdown. These helpers keep the serialized output unambiguous: plain text
 * that happens to start with block syntax is escaped, code fences grow past
 * the longest backtick run, and the document-level whitespace is trimmed.
 */

/** Escape a paragraph output line that would otherwise open a block. */
export function escapeBlockStarts(line, first = false) {
  let out = String(line == null ? '' : line)
  if (!out) return out
  if (first && /^(\s{4,}|\t)/.test(out)) {
    out = out.replace(/^[ \t]+/, lead => lead.replace(/ /g, '&#32;').replace(/\t/g, '&#9;'))
  }
  if (/^\s{0,3}#{1,6}(\s|$)/.test(out)) out = out.replace(/^(\s{0,3})#/, '$1\\#')
  if (/^\s{0,3}>/.test(out)) out = out.replace(/^(\s{0,3})>/, '$1\\>')
  if (/^\s{0,3}[-+*](\s|$)/.test(out)) out = out.replace(/^(\s{0,3})([-+*])/, '$1\\$2')
  if (/^\s{0,3}\d{1,9}[.)](\s|$)/.test(out)) out = out.replace(/^(\s{0,3}\d{1,9})([.)])/, '$1\\$2')
  if (/^\s{0,3}(-\s*){3,}$/.test(out) || /^\s{0,3}(\*\s*){3,}$/.test(out) || /^\s{0,3}(_\s*){3,}$/.test(out)) {
    out = out.replace(/^(\s{0,3})([-*_])/, '$1\\$2')
  }
  if (/^\s{0,3}(`{3,}|~{3,})/.test(out)) out = out.replace(/^(\s{0,3})(`|~)/, '$1\\$2')
  if (/^\s{0,3}=+\s*$/.test(out)) out = out.replace(/^(\s{0,3})=/, '$1\\=')
  if (/^\s{0,3}\[\^/.test(out)) out = out.replace(/^(\s{0,3})\[/, '$1\\[')
  return out
}

/** A fence that the given code body cannot terminate. */
export function fenceFor(text) {
  const runs = String(text == null ? '' : text).match(/`+/g) || []
  const longest = runs.reduce((max, run) => Math.max(max, run.length), 2)
  return '`'.repeat(Math.max(3, longest + 1))
}

/** A line that only carries an empty list marker or an empty task checkbox. */
function isEmptyListItemLine(line) {
  // Nested empty items are padded with a "&nbsp;" placeholder by the serializer.
  if (/^[ \t]*[-*+][ \t]+\[[ xX]\][ \t]*(?:&nbsp;)?[ \t]*$/.test(line)) return true
  return /^[ \t]*(?:[-*+]|\d{1,9}[.)])[ \t]*(?:&nbsp;)?[ \t]*$/.test(line)
}

/**
 * Drop empty list markers from serialized Markdown.
 *
 * A bare ordered marker ("1.") reads back as a paragraph, and an empty task
 * item ("- [ ]") reads back as a bullet with literal "[ ]" text, so an item the
 * user has not typed into yet would block saving.
 * Empty items carry no content, so the marker line goes away; a list that only
 * consists of such items serializes to an empty string.
 */
export function stripEmptyListMarkers(markdown) {
  const text = String(markdown == null ? '' : markdown)
  if (!text) return text
  const lines = text.split('\n')
  const out = []
  let fence = null
  for (const line of lines) {
    const fenceMatch = /^[ \t]*(`{3,}|~{3,})/.exec(line)
    if (fenceMatch) {
      const marker = fenceMatch[1][0]
      if (fence === null) fence = marker
      else if (fence === marker) fence = null
      out.push(line)
      continue
    }
    if (fence !== null) {
      out.push(line)
      continue
    }
    if (isEmptyListItemLine(line)) continue
    out.push(line)
  }
  return out.join('\n')
}

/** Normalize the whole document without touching meaningful inner whitespace. */
export function sanitizeMarkdown(markdown) {
  const normalized = String(markdown == null ? '' : markdown)
    .replace(/\r\n?/g, '\n')
    .replace(/^\n+/, '')
    .replace(/[ \t]+$/, '')
    .replace(/\n+$/, '')
  if (!normalized) return ''
  return stripEmptyListMarkers(normalized)
    .replace(/^\n+/, '')
    .replace(/\n+$/, '')
}

const NODE_ATTRS = {
  heading: ['level'],
  codeBlock: ['language'],
  taskItem: ['checked'],
  image: ['src', 'alt', 'title'],
}

const MARK_ATTRS = {
  link: ['href'],
}

function clean(value) {
  return value === undefined || value === null || value === '' ? undefined : value
}

const LIST_TYPES = new Set(['bulletList', 'orderedList', 'taskList'])
const LIST_ITEM_TYPES = new Set(['listItem', 'taskItem'])
/** Blocks that a reader can see even when they hold no text. */
const KEPT_EMPTY_TYPES = new Set(['image', 'horizontalRule', 'codeBlock'])

/** Whether a canonical node still holds something worth writing to Markdown. */
function hasVisibleContent(node) {
  if (!node || typeof node !== 'object') return false
  if (typeof node.text === 'string' && node.text.trim().length > 0) return true
  if (KEPT_EMPTY_TYPES.has(node.type)) return true
  return Array.isArray(node.content) ? node.content.some(hasVisibleContent) : false
}

/** Keep only the attributes that change Markdown meaning. */
export function canonicalDoc(node) {
  if (!node || typeof node !== 'object') return null
  const out = { type: node.type }
  if (typeof node.text === 'string') out.text = node.text
  const attrs = {}
  for (const key of NODE_ATTRS[node.type] || []) {
    const value = clean(node.attrs?.[key])
    if (value !== undefined) attrs[key] = value
  }
  if (node.type === 'orderedList') {
    const start = Number(node.attrs?.start)
    if (Number.isFinite(start) && start !== 1) attrs.start = start
  }
  if (node.type === 'tableCell' || node.type === 'tableHeader') {
    for (const key of ['colspan', 'rowspan']) {
      const value = Number(node.attrs?.[key])
      if (Number.isFinite(value) && value > 1) attrs[key] = value
    }
    const align = node.attrs?.textAlign || node.attrs?.align
    if (align && align !== 'left') attrs.align = align
  }
  if (Object.keys(attrs).length) out.attrs = attrs
  if (Array.isArray(node.marks) && node.marks.length) {
    out.marks = node.marks.map(mark => {
      const entry = { type: mark.type }
      for (const key of MARK_ATTRS[mark.type] || []) {
        const value = clean(mark.attrs?.[key])
        if (value !== undefined) entry[key] = value
      }
      return entry
    }).sort((left, right) => {
      const byType = String(left.type).localeCompare(String(right.type))
      if (byType !== 0) return byType
      return String(left.href || '').localeCompare(String(right.href || ''))
    })
  }
  const content = Array.isArray(node.content) ? node.content.map(canonicalDoc).filter(Boolean) : []
  // Empty containers have no Markdown form: "1." reads back as a paragraph and
  // "- [ ]" as a bullet with literal text, so they never survive the round-trip
  // and must not count as a difference.
  if (LIST_ITEM_TYPES.has(node.type) && !content.some(hasVisibleContent)) return null
  if (LIST_TYPES.has(node.type) && content.length === 0) return null
  if (node.type === 'blockquote' && !content.some(hasVisibleContent)) return null
  if (node.type === 'doc') {
    while (content.length) {
      const last = content[content.length - 1]
      if (last?.type === 'paragraph' && (!last.content || last.content.length === 0)) content.pop()
      else break
    }
  }
  if (content.length) out.content = content
  return out
}

/** Compare two ProseMirror documents for Markdown-relevant equality. */
export function sameDoc(left, right) {
  return JSON.stringify(canonicalDoc(left)) === JSON.stringify(canonicalDoc(right))
}
