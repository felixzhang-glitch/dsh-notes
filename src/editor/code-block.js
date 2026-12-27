/**
 * Node view for fenced code blocks in the rich editor.
 *
 * ProseMirror's default code block renders a bare `<pre><code>` that scrolls
 * horizontally. This node view adds a small header (language label + copy
 * button) above the block and keeps the text as the editable content, so the
 * Markdown source still round-trips through the `codeBlock` node unchanged.
 */

/** Fallback labels; the client passes localized strings in through the editor. */
export const DEFAULT_CODE_BLOCK_LABELS = { copy: '复制', copied: '已复制' }

const FEEDBACK_MS = 1500

function legacyCopy(text) {
  return new Promise((resolve, reject) => {
    try {
      const doc = typeof document === 'undefined' ? null : document
      if (!doc || !doc.body) {
        reject(new Error('copy failed'))
        return
      }
      const area = doc.createElement('textarea')
      area.value = text
      area.setAttribute('readonly', '')
      area.style.position = 'fixed'
      area.style.opacity = '0'
      doc.body.appendChild(area)
      area.select()
      const done = doc.execCommand('copy')
      doc.body.removeChild(area)
      done ? resolve() : reject(new Error('copy failed'))
    } catch (error) {
      reject(error)
    }
  })
}

function copyText(text) {
  const value = String(text == null ? '' : text)
  try {
    const clip = typeof navigator === 'undefined' ? null : navigator.clipboard
    if (clip && typeof clip.writeText === 'function') return clip.writeText(value).catch(() => legacyCopy(value))
  } catch {
    /* fall through to the textarea path */
  }
  return legacyCopy(value)
}

/**
 * Build the DOM for one code block.
 * @param {{ node: import('@tiptap/pm/model').Node, labels?: { copy?: string, copied?: string } }} options
 */
export function createCodeBlockNodeView({ node, labels }) {
  const text = { ...DEFAULT_CODE_BLOCK_LABELS, ...(labels || {}) }

  const dom = document.createElement('div')
  dom.className = 'nx-codeblock'

  const head = document.createElement('div')
  head.className = 'nx-codeblock-head'
  head.contentEditable = 'false'

  const lang = document.createElement('span')
  lang.className = 'nx-codeblock-lang'

  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'nx-codeblock-copy'
  button.textContent = text.copy

  head.append(lang, button)

  const pre = document.createElement('pre')
  pre.className = 'nx-codeblock-pre'
  const code = document.createElement('code')
  pre.append(code)

  dom.append(head, pre)

  let currentNode = node
  let timer = null

  function syncLanguage() {
    const language = String(currentNode?.attrs?.language || '').trim()
    lang.textContent = language || 'code'
    lang.title = language
  }

  function resetLabel() {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
    button.textContent = text.copy
    delete button.dataset.copied
  }

  function onCopy(event) {
    event.preventDefault()
    event.stopPropagation()
    copyText(currentNode?.textContent || '').then(() => {
      if (timer !== null) clearTimeout(timer)
      button.textContent = text.copied
      button.dataset.copied = 'true'
      timer = setTimeout(() => {
        timer = null
        button.textContent = text.copy
        delete button.dataset.copied
      }, FEEDBACK_MS)
    }, () => {})
  }

  // Pressing the header must not move the caret or drop the code selection.
  function onHeadMouseDown(event) {
    if (event.target === button || head.contains(event.target)) event.preventDefault()
  }

  button.addEventListener('click', onCopy)
  head.addEventListener('mousedown', onHeadMouseDown)
  syncLanguage()

  return {
    dom,
    contentDOM: code,
    update(next) {
      if (!next || next.type.name !== 'codeBlock') return false
      currentNode = next
      syncLanguage()
      return true
    },
    stopEvent(event) {
      return head.contains(event.target)
    },
    // Header chrome lives outside the editable content: without this the
    // clipboard label change reads as a document mutation and ProseMirror
    // rebuilds the whole block.
    ignoreMutation(mutation) {
      if (mutation.type === 'selection') return false
      return !code.contains(mutation.target)
    },
    destroy() {
      resetLabel()
      button.removeEventListener('click', onCopy)
      head.removeEventListener('mousedown', onHeadMouseDown)
    },
  }
}
