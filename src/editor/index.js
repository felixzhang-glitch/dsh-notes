/**
 * Rich editor chunk for dsh-notes.
 *
 * Lazily loaded by the core client as `client.editor.js`; the chunk owns the
 * editor library, Markdown parsing/serialization and the compatibility check,
 * so the core bundle stays small.
 */
export { createRichEditor } from './editor.js'
export { inspectMarkdown, RICH_MAX_CHARS } from './inspect.js'
export { sanitizeMarkdown, escapeBlockStarts } from './markdown.js'

export const version = '1.2.0'
