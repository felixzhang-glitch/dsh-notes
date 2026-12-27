import { Editor } from '@tiptap/core'
import { buildExtensions } from './extensions.js'
import { sameDoc, sanitizeMarkdown } from './markdown.js'

const EMIT_DELAY_MS = 120

function collectHeadings(editor) {
  const headings = []
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name !== 'heading') return
    headings.push({
      level: Number(node.attrs?.level) || 1,
      text: node.textContent || '',
      pos,
    })
  })
  return headings
}

/**
 * Mount the rich editor and expose the small surface the panel needs.
 * @param {object} options
 * @param {HTMLElement} options.element - host element, also the scroll container.
 * @param {string} options.markdown - initial Markdown source.
 * @param {boolean} [options.editable]
 * @param {string} [options.placeholder]
 * @param {{ copy?: string, copied?: string }} [options.codeLabels] - copy button labels
 * @param {(markdown: string) => void} [options.onUpdate]
 * @param {(headings: { level: number, text: string, pos: number }[]) => void} [options.onHeadings]
 * @param {(detail: { markdown: string }) => void} [options.onSerializeError]
 */
export function createRichEditor(options) {
  const host = options.element
  const onUpdate = options.onUpdate || (() => {})
  const onHeadings = options.onHeadings || (() => {})
  const onSerializeError = options.onSerializeError || (() => {})
  const initial = String(options.markdown == null ? '' : options.markdown)

  let destroyed = false
  let timer = null
  let lastEmitted = initial
  let headings = []

  const editor = new Editor({
    element: host,
    editable: options.editable !== false,
    extensions: buildExtensions({ placeholder: options.placeholder || '', codeLabels: options.codeLabels || null }),
    content: initial,
    contentType: 'markdown',
    injectCSS: false,
    editorProps: {
      attributes: {
        class: 'nx-markdown nx-rich-content',
        spellcheck: 'false',
        autocapitalize: 'off',
      },
    },
    onUpdate: () => schedule(),
  })

  function updateHeadings() {
    headings = collectHeadings(editor)
    onHeadings(headings)
  }

  function clearTimer() {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
  }

  function emit() {
    timer = null
    if (destroyed) return
    const markdown = sanitizeMarkdown(editor.getMarkdown())
    let parsed = null
    try {
      parsed = editor.markdown ? editor.markdown.parse(markdown) : null
    } catch {
      parsed = null
    }
    updateHeadings()
    if (!parsed || !sameDoc(editor.getJSON(), parsed)) {
      onSerializeError({ markdown })
      return
    }
    lastEmitted = markdown
    onUpdate(markdown)
  }

  function schedule() {
    if (destroyed) return
    clearTimer()
    timer = setTimeout(emit, EMIT_DELAY_MS)
  }

  function flush() {
    if (timer === null) return
    clearTimer()
    emit()
  }

  function setMarkdown(markdown) {
    const source = String(markdown == null ? '' : markdown)
    lastEmitted = source
    const top = host.scrollTop
    editor.commands.setContent(source, { contentType: 'markdown', emitUpdate: false })
    updateHeadings()
    host.scrollTop = top
  }

  updateHeadings()

  return {
    flush,
    setMarkdown,
    getMarkdown: () => sanitizeMarkdown(editor.getMarkdown()),
    getHeadings: () => headings.map(heading => ({ ...heading })),
    getActiveHeadingIndex(top) {
      let current = 0
      for (let index = 0; index < headings.length; index += 1) {
        const dom = editor.view.nodeDOM(headings[index].pos)
        if (dom && dom.getBoundingClientRect().top <= top) current = index
      }
      return current
    },
    scrollToHeading(index) {
      const heading = headings[index]
      if (!heading) return
      const dom = editor.view.nodeDOM(heading.pos)
      if (dom && typeof dom.scrollIntoView === 'function') {
        dom.scrollIntoView({ block: 'start', behavior: 'smooth' })
      }
    },
    focus(position) {
      if (position === 'end') {
        editor.commands.focus('end')
      } else if (typeof position === 'number') {
        editor.chain().focus().setTextSelection(position).run()
      } else {
        editor.commands.focus()
      }
    },
    isEmpty: () => editor.isEmpty,
    format(action) {
      const chain = editor.chain().focus()
      if (action === 'h1' || action === 'h2' || action === 'h3') return chain.toggleHeading({ level: Number(action.slice(1)) }).run()
      if (action === 'bold') return chain.toggleBold().run()
      if (action === 'italic') return chain.toggleItalic().run()
      if (action === 'strike') return chain.toggleStrike().run()
      if (action === 'code') return chain.toggleCode().run()
      if (action === 'quote') return chain.toggleBlockquote().run()
      if (action === 'ul') return chain.toggleBulletList().run()
      if (action === 'ol') return chain.toggleOrderedList().run()
      if (action === 'task') return chain.toggleTaskList().run()
      if (action === 'codeblock') return chain.toggleCodeBlock().run()
      return false
    },
    getLinkHref() {
      return editor.getAttributes('link')?.href || ''
    },
    setLink(href) {
      return editor.chain().focus().extendMarkRange('link').setLink({ href }).run()
    },
    unsetLink() {
      return editor.chain().focus().extendMarkRange('link').unsetLink().run()
    },
    insertImage(src, alt) {
      return editor.chain().focus().setImage({ src, alt: alt || '' }).run()
    },
    insertTable() {
      return editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
    },
    destroy() {
      if (destroyed) return
      flush()
      destroyed = true
      editor.destroy()
    },
  }
}
