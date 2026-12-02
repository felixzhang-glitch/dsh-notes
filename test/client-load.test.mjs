import test from 'node:test'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))

let definition = null
globalThis.window = {
  __ModuleLoader__: {
    load(value) {
      definition = value
    },
  },
}

await import(pathToFileURL(path.join(here, '..', 'client.js')).href + '?load-test')

const React = {
  createElement: () => null,
  Fragment: Symbol('Fragment'),
  useState: () => [null, () => {}],
  useEffect: () => {},
  useMemo: fn => fn(),
  useRef: () => ({ current: null }),
  useCallback: fn => fn,
}

test('client registers the notes panel under yfinance', () => {
  assert.ok(definition, 'ModuleLoader.load must be called')
  assert.equal(definition.id, 'dsh-notes')
  const mod = definition.factory(name => {
    assert.equal(name, 'react')
    return React
  })

  const dictionaries = {}
  const registrations = []
  const ctx = {
    effect(fn) {
      return fn()
    },
    locale: {
      register(ns, dict) {
        dictionaries[ns] = dict
        return () => {}
      },
      bind(ns) {
        return (key, vars) => {
          let value = dictionaries[ns].zh[key] ?? dictionaries[ns].en[key] ?? key
          if (vars) {
            for (const [name, replacement] of Object.entries(vars)) {
              value = value.replaceAll(`{${name}}`, String(replacement))
            }
          }
          return value
        }
      },
    },
    slots: {
      inject(owner, callback) {
        callback()
      },
      register(options, component) {
        registrations.push({ ...options, component })
        return () => {}
      },
    },
  }

  mod.apply(ctx)
  assert.deepEqual(mod.inject, ['slots', 'locale'])
  const main = registrations.find(item => item.name === 'main')
  const sidebar = registrations.find(item => item.name === 'sidebar.panellist')
  assert.ok(main)
  assert.equal(main.key, 'notes')
  assert.equal(typeof main.component, 'function')
  assert.equal(main.component.name, 'Workbench')
  const injected = main.inject()
  assert.equal(typeof injected.t, 'function')
  assert.ok('ctx' in injected)
  assert.ok(sidebar)
  assert.equal(sidebar.id, 'notes')
  assert.equal(sidebar.order, 31)
  assert.equal(sidebar.label(), 'Notes')
  assert.equal(dictionaries.dshNotes.zh['panel'], 'Notes')
  assert.equal(dictionaries.dshNotes.en['panel'], 'Notes')
  assert.equal(dictionaries.dshNotes.zh['app.name'], 'Notes')
  assert.equal(dictionaries.dshNotes.zh['action.collapseSidebar'], '收起目录')
  assert.equal(dictionaries.dshNotes.zh['editor.block'], '就地编辑')
  assert.equal(dictionaries.dshNotes.zh['project.add'], '添加项目')
  assert.equal(dictionaries.dshNotes.en['dock.open'], 'Session')
  assert.equal(dictionaries.dshNotes.zh['file.external'], '文件已被外部修改')
})
