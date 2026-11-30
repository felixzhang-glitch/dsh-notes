import { MarkdownManager } from '@tiptap/markdown'
import { buildExtensions } from './extensions.js'
import { canonicalDoc, sanitizeMarkdown } from './markdown.js'

/** Above this size the rich editor stays off; the block editor handles the note. */
export const RICH_MAX_CHARS = 300_000

const SUPPORTED_TOKENS = new Set([
  'space', 'heading', 'paragraph', 'text', 'strong', 'em', 'del', 'codespan', 'br',
  'link', 'image', 'blockquote', 'list', 'list_item', 'taskList', 'taskItem',
  'code', 'hr', 'table', 'checkbox', 'escape',
])

let manager = null

function getManager() {
  if (manager === null) {
    manager = new MarkdownManager({
      indentation: { style: 'space', size: 2 },
      extensions: buildExtensions({ markdownExtension: false }),
    })
  }
  return manager
}

function walkTokens(tokens, reasons) {
  for (const token of tokens || []) {
    if (!token || typeof token.type !== 'string') continue
    if (token.type === 'html') reasons.add('html')
    else if (token.type === 'def') reasons.add('footnote')
    else if (token.type === 'code' && token.codeBlockStyle === 'indented') reasons.add('indented')
    else if (!SUPPORTED_TOKENS.has(token.type)) reasons.add(`token:${token.type}`)
    if (token.tokens) walkTokens(token.tokens, reasons)
    if (token.items) for (const item of token.items) walkTokens(item.tokens, reasons)
    if (token.header) for (const cell of token.header) walkTokens(cell.tokens, reasons)
    if (token.rows) for (const row of token.rows) for (const cell of row) walkTokens(cell.tokens, reasons)
  }
}

function collectHeadings(node, headings = []) {
  if (!node || typeof node !== 'object') return headings
  if (node.type === 'heading') {
    headings.push({
      level: Number(node.attrs?.level) || 1,
      text: (node.content || []).map(child => child.text || '').join('').trim(),
    })
  }
  for (const child of node.content || []) collectHeadings(child, headings)
  return headings
}

function headingReasons(node, reasons) {
  if (!node || typeof node !== 'object') return
  if (node.type === 'heading') {
    const content = Array.isArray(node.content) ? node.content : []
    for (const child of content) {
      if (child.type === 'hardBreak') reasons.add('heading')
      if (typeof child.text === 'string' && child.text.includes('\n')) reasons.add('heading')
    }
  }
  if (node.type === 'image') {
    const src = String(node.attrs?.src || '')
    if (!/^https?:/i.test(src)) reasons.add('image')
  }
  for (const mark of node.marks || []) {
    if (mark.type === 'link') {
      const href = String(mark.attrs?.href || '')
      if (!/^(https?:|mailto:)/i.test(href)) reasons.add('link')
    }
  }
  for (const child of node.content || []) headingReasons(child, reasons)
}

/**
 * Decide whether a note can be round-tripped through the rich editor without
 * losing or reshaping its Markdown.
 * @param {string} markdown - the note source.
 * @returns {{ compatible: boolean, reasons: string[], headings: { level: number, text: string }[], normalized: boolean }}
 */
export function inspectMarkdown(markdown) {
  const source = String(markdown == null ? '' : markdown)
  const reasons = new Set()
  if (source.length > RICH_MAX_CHARS) {
    return { compatible: false, reasons: ['size'], headings: [], normalized: false }
  }

  try {
    walkTokens(getManager().instance.lexer(source), reasons)
  } catch {
    reasons.add('parse')
  }
  if (reasons.size === 0) {
    try {
      const doc = getManager().parse(source)
      headingReasons(doc, reasons)
      const serialized = sanitizeMarkdown(getManager().serialize(doc))
      if (reasons.size === 0) {
        let parsed = null
        try {
          parsed = getManager().parse(serialized)
        } catch {
          reasons.add('unstable')
        }
        if (parsed && JSON.stringify(canonicalDoc(doc)) !== JSON.stringify(canonicalDoc(parsed))) {
          reasons.add('unstable')
        }
      }
      return {
        compatible: reasons.size === 0,
        reasons: [...reasons],
        headings: collectHeadings(doc),
        normalized: serialized !== source.replace(/\r\n?/g, '\n').replace(/\n+$/, ''),
      }
    } catch {
      reasons.add('parse')
    }
  }
  return { compatible: false, reasons: [...reasons], headings: [], normalized: false }
}
