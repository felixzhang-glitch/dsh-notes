/**
 * Local note storage for dsh-notes.
 *
 * One JSON index (folders + note metadata) beside one Markdown file per note:
 *   <root>/index.json
 *   <root>/notes/<uuid>.md
 *
 * All mutations run through one promise queue, every write is atomic, and ids
 * are validated before they are joined into a path. Corrupt indexes are backed
 * up and rebuilt from the Markdown files instead of losing notes.
 */
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

const INDEX_VERSION = 1
const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const TITLE_MAX = 200
const FOLDER_NAME_MAX = 80
const CONTENT_MAX_BYTES = 2 * 1024 * 1024
const BACKUP_KEEP = 5
const MAX_NOTES = 800
const MAX_FOLDERS = 200
const MAX_SEARCH_RESULTS = 30
const MAX_SEARCH_BYTES = 32 * 1024 * 1024
const MAX_QUERY_LENGTH = 100

const DEFAULT_ROOT = path.join(os.homedir(), '.dsh', 'dsh-notes')

/** Error carrying the HTTP status the API route should answer with. */
export class StoreError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.name = 'StoreError'
    this.status = status
  }
}

function now() {
  return Date.now()
}

function newId() {
  return crypto.randomUUID()
}

function isId(value) {
  return typeof value === 'string' && ID_RE.test(value)
}

function asText(value, limit) {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  return limit > 0 ? [...trimmed].slice(0, limit).join('') : trimmed
}

function asContent(value) {
  if (typeof value !== 'string') throw new StoreError('正文必须是字符串')
  if (Buffer.byteLength(value, 'utf8') > CONTENT_MAX_BYTES) {
    throw new StoreError('单篇笔记不能超过 2 MB', 413)
  }
  return value
}

function asTimestamp(value) {
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : now()
}

function orderValue(value, fallback) {
  return Number.isFinite(value) ? value : fallback
}

/** Readable text for a title recovered from a Markdown file. */
function titleFromMarkdown(text, fallback) {
  for (const line of String(text).split('\n')) {
    const match = line.match(/^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/)
    if (match) {
      const title = plainText(match[1]).slice(0, TITLE_MAX)
      if (title) return title
    }
    if (line.trim()) break
  }
  return fallback
}

/** Strip common Markdown syntax for titles and search snippets. */
export function plainText(text) {
  return String(text ?? '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/`{1,3}([^`]+)`{1,3}/g, '$1')
    .replace(/[*_~#>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function normalizeFolder(raw, index) {
  if (!raw || typeof raw !== 'object' || !isId(raw.id)) return null
  return {
    id: raw.id,
    name: asText(raw.name, FOLDER_NAME_MAX),
    order: orderValue(raw.order, index),
    createdAt: asTimestamp(raw.createdAt),
    updatedAt: asTimestamp(raw.updatedAt),
  }
}

function normalizeNote(raw, index) {
  if (!raw || typeof raw !== 'object' || !isId(raw.id)) return null
  return {
    id: raw.id,
    title: asText(raw.title, TITLE_MAX),
    folderId: isId(raw.folderId) ? raw.folderId : null,
    order: orderValue(raw.order, index),
    createdAt: asTimestamp(raw.createdAt),
    updatedAt: asTimestamp(raw.updatedAt),
  }
}

function byOrder(a, b) {
  return a.order - b.order || a.createdAt - b.createdAt
}

/** Validate an index object; unknown shapes and duplicate ids are dropped. */
function normalizeIndex(raw) {
  if (!raw || typeof raw !== 'object' || raw.version !== INDEX_VERSION) return null
  if (!Array.isArray(raw.folders) || !Array.isArray(raw.notes)) return null
  const seenFolders = new Set()
  const folders = []
  raw.folders.forEach((item, index) => {
    const folder = normalizeFolder(item, index)
    if (!folder || seenFolders.has(folder.id)) return
    seenFolders.add(folder.id)
    folders.push(folder)
  })
  const seenNotes = new Set()
  const notes = []
  raw.notes.forEach((item, index) => {
    const note = normalizeNote(item, index)
    if (!note || seenNotes.has(note.id)) return
    if (note.folderId && !seenFolders.has(note.folderId)) note.folderId = null
    seenNotes.add(note.id)
    notes.push(note)
  })
  folders.sort(byOrder)
  notes.sort(byOrder)
  return { version: INDEX_VERSION, folders, notes }
}

function welcomeNote() {
  const stamp = now()
  const content = [
    '这是你的临时工作台：随手记录、贴代码、列清单，内容自动保存在本机。',
    '',
    '## 可以这样用',
    '',
    '- 左侧「新建页面」开一篇新笔记，或点「新建目录」整理你的页面树',
    '- 顶部切换 **代码 / 预览**，预览模式下点击任意段落即可就地编辑 Markdown 并实时渲染，`Ctrl/Cmd + S` 立即保存',
    '- 把页面拖到目录上即可移动，拖到另一页上可调整顺序',
    '- 每篇笔记是一个独立的 Markdown 文件，随时可导出',
    '',
    '## Markdown 示例',
    '',
    '```js',
    'const note = "把想法先记下来，再慢慢变好"',
    '```',
    '',
    '> 目录、页面、内容都保存在 `~/.dsh/dsh-notes`，不经过网络。',
    '',
    '### 待办',
    '',
    '- [x] 打开这篇说明',
    '- [ ] 写下第一条真正的笔记',
    '- [ ] 把不再需要的页面删掉',
    '',
    '| 快捷键 | 作用 |',
    '| --- | --- |',
    '| Ctrl/Cmd + S | 立即保存 |',
    '| Ctrl/Cmd + B | 粗体 |',
    '| Ctrl/Cmd + P | 搜索笔记 |',
    '| Ctrl/Cmd + Alt + N | 新建页面 |',
    '',
  ].join('\n')
  return {
    version: INDEX_VERSION,
    folders: [],
    notes: [
      {
        id: newId(),
        title: '使用说明',
        folderId: null,
        order: 0,
        createdAt: stamp,
        updatedAt: stamp,
      },
    ],
    _seedContent: content,
  }
}

/**
 * Create a store bound to one data directory.
 * @param {{dir?: string}} [options]
 */
export function createStore(options = {}) {
  const root = path.resolve(options.dir || DEFAULT_ROOT)
  const indexFile = path.join(root, 'index.json')
  const notesDir = path.join(root, 'notes')

  /** Serialize mutations so two saves cannot read-modify-write the same index. */
  let tail = Promise.resolve()
  function run(task) {
    const next = tail.then(task, task)
    tail = next.then(() => undefined, () => undefined)
    return next
  }

  function noteFile(id) {
    if (!isId(id)) throw new StoreError('无效的笔记 id')
    return path.join(notesDir, `${id}.md`)
  }

  async function writeAtomic(file, text) {
    const tmp = path.join(path.dirname(file), `.${path.basename(file)}.${process.pid}.${Date.now()}.tmp`)
    await fs.writeFile(tmp, text, { mode: 0o600 })
    await fs.rename(tmp, file)
  }

  async function writeIndex(index) {
    const payload = { version: INDEX_VERSION, folders: index.folders, notes: index.notes }
    await writeAtomic(indexFile, JSON.stringify(payload, null, 2) + '\n')
  }

  async function ensureDirs() {
    await fs.mkdir(root, { recursive: true, mode: 0o700 })
    await fs.mkdir(notesDir, { recursive: true, mode: 0o700 })
  }

  async function readIndexFile() {
    let raw
    try {
      raw = await fs.readFile(indexFile, 'utf8')
    } catch (error) {
      if (error && error.code === 'ENOENT') return null
      throw error
    }
    let parsed
    try {
      parsed = JSON.parse(raw)
    } catch {
      return { corrupt: true }
    }
    const index = normalizeIndex(parsed)
    if (!index) return { corrupt: true }
    return { index }
  }

  async function recoverFromFiles() {
    let names = []
    try {
      names = await fs.readdir(notesDir)
    } catch {
      return { version: INDEX_VERSION, folders: [], notes: [] }
    }
    const notes = []
    for (const name of names) {
      const id = name.endsWith('.md') ? name.slice(0, -3) : ''
      if (!isId(id)) continue
      const file = path.join(notesDir, name)
      let stat
      try {
        stat = await fs.stat(file)
      } catch {
        continue
      }
      let text = ''
      try {
        const handle = await fs.open(file, 'r')
        try {
          const buffer = Buffer.alloc(4096)
          const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0)
          text = buffer.subarray(0, bytesRead).toString('utf8')
        } finally {
          await handle.close()
        }
      } catch {
        /* an unreadable file still keeps its metadata */
      }
      notes.push({
        id,
        title: titleFromMarkdown(text, '恢复的笔记'),
        folderId: null,
        order: notes.length,
        createdAt: Math.floor(stat.birthtimeMs || stat.ctimeMs || Date.now()),
        updatedAt: Math.floor(stat.mtimeMs || Date.now()),
      })
    }
    notes.sort(byOrder)
    return { version: INDEX_VERSION, folders: [], notes }
  }

  async function backupCorruptIndex() {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    try {
      await fs.rename(indexFile, path.join(root, `index.corrupt-${stamp}.json`))
    } catch {
      /* a missing file needs no backup */
    }
  }

  async function initTask() {
    await ensureDirs()
    const loaded = await readIndexFile()
    if (loaded && loaded.index) {
      await writeIndex(loaded.index)
      return
    }
    if (loaded && loaded.corrupt) {
      await backupCorruptIndex()
      const recovered = await recoverFromFiles()
      await writeIndex(recovered)
      return
    }
    // First run: one deletable note that explains the interface.
    const seeded = welcomeNote()
    const seedContent = seeded._seedContent
    delete seeded._seedContent
    await writeAtomic(noteFile(seeded.notes[0].id), seedContent)
    await writeIndex(seeded)
  }

  async function readIndexForWrite() {
    const loaded = await readIndexFile()
    if (!loaded) return { version: INDEX_VERSION, folders: [], notes: [] }
    if (loaded.corrupt) throw new StoreError('索引文件损坏，请重启服务以自动恢复', 500)
    return loaded.index
  }

  async function stateTask() {
    const index = await readIndexForWrite()
    return {
      folders: index.folders,
      notes: index.notes,
      dataDir: root,
    }
  }

  async function readTask(id) {
    if (!isId(id)) throw new StoreError('无效的笔记 id')
    const index = await readIndexForWrite()
    const note = index.notes.find(item => item.id === id)
    if (!note) throw new StoreError('笔记不存在', 404)
    let content = ''
    try {
      content = await fs.readFile(noteFile(id), 'utf8')
    } catch (error) {
      if (!error || error.code !== 'ENOENT') throw error
    }
    return { note, content }
  }

  async function writeState(index) {
    await writeIndex(index)
    index.folders.sort(byOrder)
    index.notes.sort(byOrder)
    return { folders: index.folders, notes: index.notes, dataDir: root }
  }

  async function createNoteTask(input) {
    const title = asText(input.title, TITLE_MAX)
    const folderId = input.folderId == null ? null : String(input.folderId)
    if (folderId !== null && !isId(folderId)) throw new StoreError('无效的目录 id')
    const index = await readIndexForWrite()
    if (index.notes.length >= MAX_NOTES) throw new StoreError('笔记数量已达上限', 409)
    if (folderId && !index.folders.some(folder => folder.id === folderId)) {
      throw new StoreError('目录不存在', 404)
    }
    const siblings = index.notes.filter(note => note.folderId === folderId)
    const stamp = now()
    const note = {
      id: newId(),
      title,
      folderId,
      order: siblings.length ? Math.max(...siblings.map(item => item.order)) + 1 : 0,
      createdAt: stamp,
      updatedAt: stamp,
    }
    await writeAtomic(noteFile(note.id), '')
    index.notes.push(note)
    return { note, content: '', state: await writeState(index) }
  }

  async function createFolderTask(input) {
    const name = asText(input.name, FOLDER_NAME_MAX)
    const index = await readIndexForWrite()
    if (index.folders.length >= MAX_FOLDERS) throw new StoreError('目录数量已达上限', 409)
    const stamp = now()
    const folder = {
      id: newId(),
      name,
      order: index.folders.length ? Math.max(...index.folders.map(item => item.order)) + 1 : 0,
      createdAt: stamp,
      updatedAt: stamp,
    }
    index.folders.push(folder)
    return { folder, state: await writeState(index) }
  }

  /**
   * Keep a bounded copy of a note before a rich-editor save rewrites it.
   * Backups live outside notes/ so index recovery never picks them up.
   */
  async function backupNoteFile(id) {
    const source = noteFile(id)
    let content
    try {
      content = await fs.readFile(source, 'utf8')
    } catch (error) {
      if (error && error.code === 'ENOENT') return null
      throw error
    }
    const dir = path.join(root, 'backups')
    await fs.mkdir(dir, { recursive: true, mode: 0o700 })
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    const file = path.join(dir, `${id}.${stamp}.md`)
    await writeAtomic(file, content)
    const names = (await fs.readdir(dir))
      .filter(name => name.startsWith(`${id}.`) && name.endsWith('.md'))
      .sort()
    for (const name of names.slice(0, Math.max(0, names.length - BACKUP_KEEP))) {
      await fs.unlink(path.join(dir, name)).catch(() => {})
    }
    return file
  }

  async function removeBackups(id) {
    const dir = path.join(root, 'backups')
    let names
    try {
      names = await fs.readdir(dir)
    } catch (error) {
      if (error && error.code === 'ENOENT') return
      throw error
    }
    await Promise.all(names
      .filter(name => name.startsWith(`${id}.`) && name.endsWith('.md'))
      .map(name => fs.unlink(path.join(dir, name)).catch(() => {})))
  }

  async function saveNoteTask(input) {
    const id = String(input.id ?? '')
    if (!isId(id)) throw new StoreError('无效的笔记 id')
    const content = asContent(input.content)
    const index = await readIndexForWrite()
    const note = index.notes.find(item => item.id === id)
    if (!note) throw new StoreError('笔记不存在', 404)
    if (input.title !== undefined) note.title = asText(input.title, TITLE_MAX)
    note.updatedAt = now()
    if (input.backup === true) await backupNoteFile(id)
    await writeAtomic(noteFile(id), content)
    return { note, state: await writeState(index) }
  }

  async function renameTask(input) {
    const id = String(input.id ?? '')
    if (!isId(id)) throw new StoreError('无效的 id')
    const index = await readIndexForWrite()
    const note = index.notes.find(item => item.id === id)
    if (note) {
      note.title = asText(input.title, TITLE_MAX)
      note.updatedAt = now()
      return { note, state: await writeState(index) }
    }
    const folder = index.folders.find(item => item.id === id)
    if (!folder) throw new StoreError('笔记或目录不存在', 404)
    folder.name = asText(input.title, FOLDER_NAME_MAX)
    folder.updatedAt = now()
    return { folder, state: await writeState(index) }
  }

  async function deleteNoteTask(input) {
    const id = String(input.id ?? '')
    if (!isId(id)) throw new StoreError('无效的笔记 id')
    const index = await readIndexForWrite()
    const before = index.notes.length
    index.notes = index.notes.filter(note => note.id !== id)
    if (index.notes.length === before) throw new StoreError('笔记不存在', 404)
    try {
      await fs.unlink(noteFile(id))
    } catch (error) {
      if (!error || error.code !== 'ENOENT') throw error
    }
    await removeBackups(id)
    return { state: await writeState(index) }
  }

  async function deleteFolderTask(input) {
    const id = String(input.id ?? '')
    if (!isId(id)) throw new StoreError('无效的目录 id')
    const index = await readIndexForWrite()
    if (!index.folders.some(folder => folder.id === id)) throw new StoreError('目录不存在', 404)
    const removed = index.notes.filter(note => note.folderId === id)
    index.folders = index.folders.filter(folder => folder.id !== id)
    index.notes = index.notes.filter(note => note.folderId !== id)
    for (const note of removed) {
      try {
        await fs.unlink(noteFile(note.id))
      } catch (error) {
        if (!error || error.code !== 'ENOENT') throw error
      }
      await removeBackups(note.id)
    }
    return { removedNotes: removed.map(note => note.id), state: await writeState(index) }
  }

  async function duplicateNoteTask(input) {
    const id = String(input.id ?? '')
    if (!isId(id)) throw new StoreError('无效的笔记 id')
    const { note: source, content } = await readTask(id)
    const index = await readIndexForWrite()
    if (index.notes.length >= MAX_NOTES) throw new StoreError('笔记数量已达上限', 409)
    const siblings = index.notes.filter(note => note.folderId === source.folderId)
    const stamp = now()
    const title = [...`${source.title || '无标题'} 副本`].slice(0, TITLE_MAX).join('')
    const note = {
      id: newId(),
      title,
      folderId: source.folderId,
      order: siblings.length ? Math.max(...siblings.map(item => item.order)) + 1 : 0,
      createdAt: stamp,
      updatedAt: stamp,
    }
    await writeAtomic(noteFile(note.id), content)
    index.notes.push(note)
    return { note, state: await writeState(index) }
  }

  async function moveNoteTask(input) {
    const id = String(input.id ?? '')
    if (!isId(id)) throw new StoreError('无效的笔记 id')
    const folderId = input.folderId == null ? null : String(input.folderId)
    if (folderId !== null && !isId(folderId)) throw new StoreError('无效的目录 id')
    const beforeId = input.beforeId == null ? null : String(input.beforeId)
    if (beforeId !== null && !isId(beforeId)) throw new StoreError('无效的目标 id')
    const index = await readIndexForWrite()
    const note = index.notes.find(item => item.id === id)
    if (!note) throw new StoreError('笔记不存在', 404)
    if (folderId && !index.folders.some(folder => folder.id === folderId)) {
      throw new StoreError('目录不存在', 404)
    }
    if (beforeId === id) throw new StoreError('不能移动到自身之前')
    const before = beforeId ? index.notes.find(item => item.id === beforeId) : null
    if (beforeId && (!before || before.folderId !== folderId)) throw new StoreError('目标位置无效')

    const sourceSiblings = index.notes.filter(item => item.folderId === note.folderId && item.id !== id)
    sourceSiblings.sort(byOrder).forEach((item, position) => { item.order = position })
    const targetSiblings = index.notes.filter(item => item.folderId === folderId && item.id !== id)
    targetSiblings.sort(byOrder)
    const insertAt = before ? targetSiblings.findIndex(item => item.id === before.id) : targetSiblings.length
    targetSiblings.splice(insertAt < 0 ? targetSiblings.length : insertAt, 0, note)
    targetSiblings.forEach((item, position) => { item.order = position })
    note.folderId = folderId
    return { note, state: await writeState(index) }
  }

  async function reorderNotesTask(input) {
    const folderId = input.folderId == null ? null : String(input.folderId)
    if (folderId !== null && !isId(folderId)) throw new StoreError('无效的目录 id')
    if (!Array.isArray(input.ids)) throw new StoreError('ids 数组必填')
    const ids = input.ids.map(String)
    if (new Set(ids).size !== ids.length) throw new StoreError('ids 含重复项')
    const index = await readIndexForWrite()
    const siblings = index.notes.filter(note => note.folderId === folderId)
    if (ids.length !== siblings.length || siblings.some(note => !ids.includes(note.id))) {
      throw new StoreError('排序列表与目录内容不一致', 409)
    }
    ids.forEach((id, position) => {
      const note = siblings.find(item => item.id === id)
      note.order = position
    })
    return { state: await writeState(index) }
  }

  async function reorderFoldersTask(input) {
    if (!Array.isArray(input.ids)) throw new StoreError('ids 数组必填')
    const ids = input.ids.map(String)
    if (new Set(ids).size !== ids.length) throw new StoreError('ids 含重复项')
    const index = await readIndexForWrite()
    if (ids.length !== index.folders.length || index.folders.some(folder => !ids.includes(folder.id))) {
      throw new StoreError('排序列表与目录列表不一致', 409)
    }
    ids.forEach((id, position) => {
      const folder = index.folders.find(item => item.id === id)
      folder.order = position
    })
    return { state: await writeState(index) }
  }

  async function searchTask(query) {
    const needle = String(query ?? '').trim().slice(0, MAX_QUERY_LENGTH)
    if (!needle) return { results: [] }
    const lower = needle.toLowerCase()
    const index = await readIndexForWrite()
    const ordered = [...index.notes].sort((a, b) => b.updatedAt - a.updatedAt)
    const results = []
    let scanned = 0
    for (const note of ordered) {
      if (results.length >= MAX_SEARCH_RESULTS || scanned >= MAX_SEARCH_BYTES) break
      let content = ''
      try {
        const buffer = await fs.readFile(noteFile(note.id))
        scanned += buffer.length
        content = buffer.toString('utf8')
      } catch {
        /* metadata-only titles still match */
      }
      const titleHit = note.title.toLowerCase().includes(lower)
      const flat = content.replace(/\s+/g, ' ')
      const hit = flat.toLowerCase().indexOf(lower)
      if (!titleHit && hit < 0) continue
      results.push({
        id: note.id,
        title: note.title,
        folderId: note.folderId,
        updatedAt: note.updatedAt,
        snippet: snippetOf(flat, hit, needle, titleHit),
      })
    }
    return { results }
  }

  function snippetOf(flat, index, needle, titleHit) {
    if (index < 0) {
      return plainText(flat).slice(0, 120)
    }
    const from = Math.max(0, index - 50)
    const to = Math.min(flat.length, index + needle.length + 80)
    const prefix = from > 0 ? '…' : ''
    const suffix = to < flat.length ? '…' : ''
    const raw = flat.slice(from, to)
    if (titleHit && !raw) return ''
    return prefix + raw + suffix
  }

  return {
    root,
    async init() {
      await run(initTask)
    },
    state() {
      return run(stateTask)
    },
    read(id) {
      return run(() => readTask(id))
    },
    search(query) {
      return run(() => searchTask(query))
    },
    createNote(input = {}) {
      return run(() => createNoteTask(input))
    },
    createFolder(input = {}) {
      return run(() => createFolderTask(input))
    },
    saveNote(input = {}) {
      return run(() => saveNoteTask(input))
    },
    rename(input = {}) {
      return run(() => renameTask(input))
    },
    deleteNote(input = {}) {
      return run(() => deleteNoteTask(input))
    },
    deleteFolder(input = {}) {
      return run(() => deleteFolderTask(input))
    },
    duplicateNote(input = {}) {
      return run(() => duplicateNoteTask(input))
    },
    moveNote(input = {}) {
      return run(() => moveNoteTask(input))
    },
    reorderNotes(input = {}) {
      return run(() => reorderNotesTask(input))
    },
    reorderFolders(input = {}) {
      return run(() => reorderFoldersTask(input))
    },
  }
}