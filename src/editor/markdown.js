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

/** Normalize the whole document without touching meaningful inner whitespace. */
export function sanitizeMarkdown(markdown) {
  return String(markdown == null ? '' : markdown)
    .replace(/\r\n?/g, '\n')
    .replace(/^\n+/, '')
    .replace(/[ \t]+$/, '')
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
  if (Array.isArray(node.content)) {
    const content = node.content.map(canonicalDoc)
    if (node.type === 'doc') {
      while (content.length) {
        const last = content[content.length - 1]
        if (last?.type === 'paragraph' && (!last.content || last.content.length === 0)) content.pop()
        else break
      }
    }
    if (content.length) out.content = content
  }
  return out
}

/** Compare two ProseMirror documents for Markdown-relevant equality. */
export function sameDoc(left, right) {
  return JSON.stringify(canonicalDoc(left)) === JSON.stringify(canonicalDoc(right))
}
