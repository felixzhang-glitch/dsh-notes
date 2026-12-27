import StarterKit from '@tiptap/starter-kit'
import { Paragraph } from '@tiptap/extension-paragraph'
import { CodeBlock } from '@tiptap/extension-code-block'
import { Blockquote } from '@tiptap/extension-blockquote'
import { Heading } from '@tiptap/extension-heading'
import { Markdown } from '@tiptap/markdown'
import { Image } from '@tiptap/extension-image'
import { TableKit } from '@tiptap/extension-table'
import { TaskList } from '@tiptap/extension-task-list'
import { TaskItem } from '@tiptap/extension-task-item'
import { Placeholder } from '@tiptap/extension-placeholder'
import { escapeBlockStarts, fenceFor } from './markdown.js'
import { createCodeBlockNodeView, DEFAULT_CODE_BLOCK_LABELS } from './code-block.js'

const EMPTY_PARAGRAPH_MARKDOWN = '&nbsp;'

const ParagraphWithEscapes = Paragraph.extend({
  renderMarkdown(node, h, ctx) {
    if (!node) return ''
    const content = Array.isArray(node.content) ? node.content : []
    if (content.length === 0) {
      const previous = ctx?.previousNode
      const previousContent = Array.isArray(previous?.content) ? previous.content : []
      return previous?.type === 'paragraph' && previousContent.length === 0 ? EMPTY_PARAGRAPH_MARKDOWN : ''
    }
    const rendered = h.renderChildren(content)
    return String(rendered).split('\n').map((line, index) => escapeBlockStarts(line, index === 0)).join('\n')
  },
})

const HeadingWithSafeOutput = Heading.extend({
  renderMarkdown(node, h) {
    const level = node?.attrs?.level ? Math.min(6, Math.max(1, parseInt(node.attrs.level, 10))) : 1
    const hashes = '#'.repeat(level)
    const content = Array.isArray(node?.content) && node.content.length ? h.renderChildren(node.content) : ''
    const text = String(content).replace(/\n+/g, ' ').trim()
    return text ? `${hashes} ${text}` : hashes
  },
})

const BlockquoteWithEmpty = Blockquote.extend({
  renderMarkdown(node, h) {
    const content = Array.isArray(node?.content) ? node.content : []
    if (content.length === 0) return '>'
    const prefix = '>'
    const result = []
    content.forEach((child, index) => {
      const rendered = h.renderChild ? h.renderChild(child, index) : h.renderChildren([child])
      const lines = String(rendered == null ? '' : rendered).split('\n').map(line => (line.trim() === '' ? prefix : `${prefix} ${line}`))
      result.push(lines.join('\n'))
    })
    const output = result.join(`\n${prefix}\n`)
    return output.trim() === '' ? '>' : output
  },
})

const CodeBlockWithFence = CodeBlock.extend({
  addOptions() {
    return { ...(this.parent?.() ?? {}), labels: { ...DEFAULT_CODE_BLOCK_LABELS } }
  },
  addNodeView() {
    const labels = { ...DEFAULT_CODE_BLOCK_LABELS, ...(this.options?.labels || {}) }
    return ({ node }) => createCodeBlockNodeView({ node, labels })
  },
  renderMarkdown(node, h) {
    if (!node) return ''
    const language = node.attrs?.language || ''
    const content = node.content ? h.renderChildren(node.content) : ''
    const fence = fenceFor(content)
    if (!content) return `${fence}${language}\n\n${fence}`
    return `${fence}${language}\n${content}\n${fence}`
  },
})

/**
 * The editor extension set. The Markdown extension is only needed on a real
 * editor; the inspection manager builds the same schema without it.
 */
export function buildExtensions({ placeholder = '', markdownExtension = true, codeLabels = null } = {}) {
  const extensions = [
    StarterKit.configure({
      paragraph: false,
      codeBlock: false,
      heading: false,
      blockquote: false,
      underline: false,
      trailingNode: false,
      link: {
        openOnClick: false,
        autolink: true,
        linkOnPaste: true,
        protocols: ['http', 'https', 'mailto'],
      },
    }),
    ParagraphWithEscapes,
    HeadingWithSafeOutput,
    BlockquoteWithEmpty,
    codeLabels ? CodeBlockWithFence.configure({ labels: codeLabels }) : CodeBlockWithFence,
    Image.configure({ inline: false, allowBase64: false }),
    TableKit.configure({ table: { resizable: false } }),
    TaskList,
    TaskItem.configure({ nested: true }),
  ]
  if (markdownExtension) extensions.push(Markdown.configure({ indentation: { style: 'space', size: 2 } }))
  if (placeholder) extensions.push(Placeholder.configure({ placeholder, showOnlyWhenEditable: true }))
  return extensions
}
