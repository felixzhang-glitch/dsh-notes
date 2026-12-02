/**
 * dsh-notes code editor chunk source (CodeMirror 6).
 *
 * Bundled by scripts/build-code.mjs into the self-contained client.code.js
 * chunk; the main client lazy-loads it with require.async when a project file
 * is first opened. Theming rides the --dsw-alias-* tokens so light/dark both
 * work without a rebuild.
 */
import { EditorState, Compartment } from '@codemirror/state'
import {
  EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter,
  drawSelection, rectangularSelection,
} from '@codemirror/view'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import {
  syntaxHighlighting, HighlightStyle, indentUnit, bracketMatching, foldGutter, foldKeymap,
  StreamLanguage,
} from '@codemirror/language'
import { searchKeymap, highlightSelectionMatches } from '@codemirror/search'
import { tags } from '@lezer/highlight'
import { markdown } from '@codemirror/lang-markdown'
import { javascript } from '@codemirror/lang-javascript'
import { json } from '@codemirror/lang-json'
import { yaml } from '@codemirror/lang-yaml'
import { python } from '@codemirror/lang-python'
import { html } from '@codemirror/lang-html'
import { css } from '@codemirror/lang-css'
import { xml } from '@codemirror/lang-xml'
import { sql } from '@codemirror/lang-sql'
import { cpp } from '@codemirror/lang-cpp'
import { rust } from '@codemirror/lang-rust'
import { go } from '@codemirror/lang-go'
import { java } from '@codemirror/lang-java'
import { php } from '@codemirror/lang-php'
import { shell } from '@codemirror/legacy-modes/mode/shell'
import { toml } from '@codemirror/legacy-modes/mode/toml'
import { properties } from '@codemirror/legacy-modes/mode/properties'
import { dockerFile } from '@codemirror/legacy-modes/mode/dockerfile'
import { ruby } from '@codemirror/legacy-modes/mode/ruby'

const MONO = 'ui-monospace,SFMono-Regular,Menlo,Consolas,monospace'

function languageSupport(lang) {
  switch (lang) {
    case 'markdown': return markdown()
    case 'javascript': return javascript({ jsx: true })
    case 'typescript': return javascript({ jsx: true, typescript: true })
    case 'json': return json()
    case 'yaml': return yaml()
    case 'python': return python()
    case 'html': return html()
    case 'css': return css()
    case 'xml': return xml()
    case 'sql': return sql()
    case 'cpp': return cpp()
    case 'rust': return rust()
    case 'go': return go()
    case 'java': return java()
    case 'php': return php()
    case 'shell': return StreamLanguage.define(shell)
    case 'toml': return StreamLanguage.define(toml)
    case 'ini': return StreamLanguage.define(properties)
    case 'dockerfile': return StreamLanguage.define(dockerFile)
    case 'ruby': return StreamLanguage.define(ruby)
    default: return []
  }
}

const highlight = HighlightStyle.define([
  { tag: tags.keyword, color: 'var(--dsw-alias-brand-primary)' },
  { tag: [tags.controlKeyword, tags.moduleKeyword], color: 'var(--dsw-alias-brand-primary)', fontWeight: '600' },
  { tag: [tags.string, tags.special(tags.string)], color: 'var(--dsw-alias-state-success-primary)' },
  { tag: [tags.number, tags.bool, tags.atom], color: 'var(--dsw-alias-state-warn-primary)' },
  { tag: tags.comment, color: 'var(--dsw-alias-label-tertiary)', fontStyle: 'italic' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: 'var(--dsw-alias-label-primary)' },
  { tag: [tags.typeName, tags.className, tags.tagName], color: 'var(--dsw-alias-state-warn-primary)' },
  { tag: [tags.propertyName, tags.attributeName], color: 'var(--dsw-alias-label-secondary)' },
  { tag: tags.operator, color: 'var(--dsw-alias-label-secondary)' },
  { tag: tags.punctuation, color: 'var(--dsw-alias-label-tertiary)' },
  { tag: tags.heading, color: 'var(--dsw-alias-brand-primary)', fontWeight: '700' },
  { tag: tags.strong, fontWeight: '700' },
  { tag: tags.emphasis, fontStyle: 'italic' },
  { tag: tags.strikethrough, textDecoration: 'line-through' },
  { tag: tags.link, color: 'var(--dsw-alias-brand-primary)', textDecoration: 'underline' },
  { tag: tags.url, color: 'var(--dsw-alias-brand-primary)' },
  { tag: [tags.meta, tags.processingInstruction], color: 'var(--dsw-alias-label-tertiary)' },
  { tag: tags.invalid, color: 'var(--dsw-alias-state-error-primary)' },
])

const theme = EditorView.theme({
  '&': {
    height: '100%',
    backgroundColor: 'transparent',
    color: 'var(--dsw-alias-label-primary)',
    fontSize: '13px',
  },
  '.cm-scroller': { overflow: 'auto', lineHeight: '1.75', fontFamily: MONO },
  '.cm-content': { caretColor: 'var(--dsw-alias-label-primary)', padding: '10px 0 90px' },
  '.cm-line': { padding: '0 16px 0 8px' },
  '&.cm-focused': { outline: 'none' },
  '.cm-gutters': {
    backgroundColor: 'transparent',
    color: 'var(--dsw-alias-label-tertiary)',
    border: 'none',
    borderRight: '.5px solid var(--dsw-alias-border-l1)',
    fontSize: '11px',
  },
  '.cm-activeLine': { backgroundColor: 'color-mix(in srgb, var(--dsw-alias-interactive-bg-hover) 55%, transparent)' },
  '.cm-activeLineGutter': { backgroundColor: 'transparent', color: 'var(--dsw-alias-label-secondary)' },
  '.cm-selectionBackground': { backgroundColor: 'color-mix(in srgb, var(--dsw-alias-brand-primary) 24%, transparent) !important' },
  '&.cm-focused .cm-selectionBackground': { backgroundColor: 'color-mix(in srgb, var(--dsw-alias-brand-primary) 24%, transparent) !important' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--dsw-alias-label-primary)' },
  '.cm-foldPlaceholder': {
    backgroundColor: 'var(--dsw-alias-bg-layer-2)',
    border: '.5px solid var(--dsw-alias-border-l1)',
    color: 'var(--dsw-alias-label-tertiary)',
  },
  '.cm-tooltip': {
    backgroundColor: 'var(--dsw-alias-bg-overlay)',
    border: '.5px solid var(--dsw-alias-border-l1)',
    color: 'var(--dsw-alias-label-primary)',
  },
  '.cm-searchMatch': { backgroundColor: 'color-mix(in srgb, var(--dsw-alias-brand-primary) 24%, transparent)' },
  '.cm-searchMatch.cm-searchMatch-selected': { backgroundColor: 'color-mix(in srgb, var(--dsw-alias-brand-primary) 40%, transparent)' },
  '.cm-panels': { backgroundColor: 'var(--dsw-alias-bg-layer-1)', color: 'var(--dsw-alias-label-primary)' },
})

/**
 * Mount one code editor.
 * @param {{element: HTMLElement, value?: string, lang?: string, readOnly?: boolean,
 *          onChange?: (value: string) => void, onSave?: () => void}} options
 * @returns {{getValue(): string, setValue(value: string): void, setLang(lang: string): void,
 *            focus(): void, destroy(): void}}
 */
export function createCodeEditor(options) {
  const { element, value = '', lang = 'plain', readOnly = false, onChange, onSave } = options
  const language = new Compartment()
  let suppress = false
  const state = EditorState.create({
    doc: String(value),
    extensions: [
      lineNumbers(),
      highlightActiveLine(),
      highlightActiveLineGutter(),
      drawSelection(),
      rectangularSelection(),
      history(),
      bracketMatching(),
      foldGutter(),
      highlightSelectionMatches(),
      indentUnit.of('  '),
      EditorState.tabSize.of(2),
      EditorState.readOnly.of(readOnly),
      EditorView.lineWrapping,
      keymap.of([
        { key: 'Mod-s', preventDefault: true, run: () => { onSave?.(); return true } },
        ...defaultKeymap,
        ...historyKeymap,
        ...searchKeymap,
        ...foldKeymap,
        indentWithTab,
      ]),
      language.of(languageSupport(lang)),
      syntaxHighlighting(highlight),
      theme,
      EditorView.updateListener.of(update => {
        if (update.docChanged && !suppress) onChange?.(update.state.doc.toString())
      }),
    ],
  })
  const view = new EditorView({ state, parent: element })
  return {
    getValue: () => view.state.doc.toString(),
    setValue(next) {
      suppress = true
      try {
        view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: String(next) } })
      } finally {
        suppress = false
      }
    },
    setLang(next) {
      view.dispatch({ effects: language.reconfigure(languageSupport(next)) })
    },
    focus() {
      view.focus()
    },
    destroy() {
      view.destroy()
    },
  }
}
