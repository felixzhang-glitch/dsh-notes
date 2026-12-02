/**
 * Local project registry + scoped file access for dsh-notes.
 *
 * Projects are plain local directories the user names and picks. The registry
 * lives beside the notes index:
 *   <root>/projects.json   {version, projects:[{id,name,path,sessionId?,...}]}
 *
 * Every filesystem operation is confined to the project root: relative paths
 * only, no '..' segments, symlinked targets rejected, and the resolved parent
 * must stay inside the realpath'd root. Mutations run through one promise
 * queue and writes are atomic, mirroring lib/store.js.
 */
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

const PROJECTS_VERSION = 1
const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const NAME_MAX = 80
const MAX_PROJECTS = 20
const FILE_MAX_BYTES = 2 * 1024 * 1024
const TREE_MAX_ENTRIES = 2000
const SEARCH_MAX_FILES = 300
const SEARCH_MAX_BYTES = 16 * 1024 * 1024
const SEARCH_MAX_RESULTS = 30
const SEARCH_QUERY_MAX = 100
const REL_MAX = 1024
const HIDDEN_DIRS = new Set(['.git', 'node_modules'])
const HIDDEN_FILES = new Set(['.DS_Store'])

const DEFAULT_ROOT = path.join(os.homedir(), '.dsh', 'dsh-notes')

export class ProjectError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.name = 'ProjectError'
    this.status = status
  }
}

function isId(value) {
  return typeof value === 'string' && ID_RE.test(value)
}

function asName(value, fallback = '') {
  const text = typeof value === 'string' ? value.trim() : ''
  const name = [...(text || fallback)].slice(0, NAME_MAX).join('')
  if (!name) throw new ProjectError('名称不能为空')
  return name
}

function now() {
  return Date.now()
}

/** Extension → editor language id (shared vocabulary with the code chunk). */
export function languageOf(rel) {
  const ext = path.extname(String(rel)).toLowerCase().slice(1)
  const base = path.basename(String(rel)).toLowerCase()
  if (base === 'dockerfile') return 'dockerfile'
  if (base === 'makefile') return 'shell'
  const map = {
    md: 'markdown', markdown: 'markdown', mdx: 'markdown',
    js: 'javascript', mjs: 'javascript', cjs: 'javascript', jsx: 'javascript',
    ts: 'typescript', tsx: 'typescript', mts: 'typescript', cts: 'typescript',
    json: 'json', jsonc: 'json', json5: 'json',
    yml: 'yaml', yaml: 'yaml',
    py: 'python', pyi: 'python',
    html: 'html', htm: 'html', vue: 'html', svelte: 'html',
    css: 'css', scss: 'css', less: 'css',
    xml: 'xml', svg: 'xml',
    sql: 'sql',
    sh: 'shell', bash: 'shell', zsh: 'shell',
    toml: 'toml', ini: 'ini', conf: 'ini', cfg: 'ini', env: 'ini',
    go: 'go', rs: 'rust', java: 'java', kt: 'java',
    c: 'cpp', h: 'cpp', cc: 'cpp', cpp: 'cpp', hpp: 'cpp',
    php: 'php', rb: 'ruby',
  }
  return map[ext] || 'plain'
}

function normalizeProject(raw, index) {
  if (!raw || typeof raw !== 'object' || !isId(raw.id)) return null
  if (typeof raw.path !== 'string' || !raw.path || !path.isAbsolute(raw.path)) return null
  return {
    id: raw.id,
    name: asName(raw.name, path.basename(raw.path)),
    path: raw.path,
    sessionId: typeof raw.sessionId === 'string' && raw.sessionId ? raw.sessionId : null,
    order: Number.isFinite(raw.order) ? raw.order : index,
    createdAt: Number.isFinite(raw.createdAt) && raw.createdAt > 0 ? Math.floor(raw.createdAt) : now(),
    updatedAt: Number.isFinite(raw.updatedAt) && raw.updatedAt > 0 ? Math.floor(raw.updatedAt) : now(),
  }
}

function normalizeRegistry(raw) {
  if (!raw || typeof raw !== 'object' || raw.version !== PROJECTS_VERSION) return null
  if (!Array.isArray(raw.projects)) return null
  const seen = new Set()
  const projects = []
  raw.projects.forEach((item, index) => {
    const project = normalizeProject(item, index)
    if (!project || seen.has(project.id)) return
    seen.add(project.id)
    projects.push(project)
  })
  projects.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt)
  return { version: PROJECTS_VERSION, projects }
}

/**
 * Create a project store bound to the notes data directory.
 * @param {{dir?: string}} [options]
 */
export function createProjectStore(options = {}) {
  const root = path.resolve(options.dir || DEFAULT_ROOT)
  const registryFile = path.join(root, 'projects.json')

  let tail = Promise.resolve()
  function run(task) {
    const next = tail.then(task, task)
    tail = next.then(() => undefined, () => undefined)
    return next
  }

  async function writeAtomic(file, text, mode = 0o600) {
    const tmp = path.join(path.dirname(file), `.${path.basename(file)}.${process.pid}.${Date.now()}.tmp`)
    await fs.writeFile(tmp, text, { mode })
    await fs.rename(tmp, file)
  }

  async function readRegistry() {
    let raw
    try {
      raw = await fs.readFile(registryFile, 'utf8')
    } catch (error) {
      if (error && error.code === 'ENOENT') return { version: PROJECTS_VERSION, projects: [] }
      throw error
    }
    let parsed
    try {
      parsed = JSON.parse(raw)
    } catch {
      parsed = null
    }
    const registry = normalizeRegistry(parsed)
    if (registry) return registry
    // Corrupt registry: keep a backup, start empty (projects are re-addable;
    // no files are touched).
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    await fs.rename(registryFile, path.join(root, `projects.corrupt-${stamp}.json`)).catch(() => {})
    return { version: PROJECTS_VERSION, projects: [] }
  }

  async function writeRegistry(registry) {
    registry.projects.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt)
    await writeAtomic(registryFile, JSON.stringify({ version: PROJECTS_VERSION, projects: registry.projects }, null, 2) + '\n')
    return { projects: registry.projects }
  }

  async function initTask() {
    await fs.mkdir(root, { recursive: true, mode: 0o700 })
    const registry = await readRegistry()
    await writeRegistry(registry)
  }

  async function findProject(registry, id) {
    const project = registry.projects.find(item => item.id === id)
    if (!project) throw new ProjectError('项目不存在', 404)
    return project
  }

  /** Realpath'd project root; a moved/deleted directory is a readable 404. */
  async function projectRoot(project) {
    let real
    try {
      real = await fs.realpath(project.path)
    } catch {
      throw new ProjectError(`项目目录不可访问：${project.path}`, 404)
    }
    let stat
    try {
      stat = await fs.stat(real)
    } catch {
      throw new ProjectError(`项目目录不可访问：${project.path}`, 404)
    }
    if (!stat.isDirectory()) throw new ProjectError('项目路径不是目录', 400)
    return real
  }

  /**
   * Resolve a relative path inside the root. Rejects absolute inputs, '..'
   * segments, symlinked targets, and parents that realpath outside the root.
   * @param {string} rootReal - realpath'd project root
   * @param {string} rel - caller-supplied relative path
   * @param {{mustExist?: boolean}} [opts]
   */
  async function resolveInside(rootReal, rel, opts = {}) {
    if (typeof rel !== 'string' || !rel || rel.length > REL_MAX) throw new ProjectError('无效的文件路径')
    const normalized = rel.replace(/\\\\/g, '/')
    if (normalized.startsWith('/') || /^[A-Za-z]:/.test(normalized)) throw new ProjectError('只接受项目内的相对路径')
    const segments = normalized.split('/').filter(part => part !== '' && part !== '.')
    if (segments.length === 0) {
      if (opts.mustExist) return rootReal
      throw new ProjectError('无效的文件路径')
    }
    if (segments.includes('..')) throw new ProjectError('路径不能包含 ..')
    const target = path.resolve(rootReal, ...segments)
    // The target itself must not be a symlink (reads or writes).
    let targetStat = null
    try {
      targetStat = await fs.lstat(target)
    } catch (error) {
      if (!error || error.code !== 'ENOENT') throw error
    }
    if (targetStat && targetStat.isSymbolicLink()) throw new ProjectError('不支持符号链接', 400)
    if (opts.mustExist && !targetStat) throw new ProjectError('文件不存在', 404)
    // The deepest existing ancestor must realpath inside the root.
    let ancestor = path.dirname(target)
    for (;;) {
      let real
      try {
        real = await fs.realpath(ancestor)
        break
      } catch (error) {
        if (error && error.code === 'ENOENT' && ancestor !== path.dirname(ancestor)) {
          ancestor = path.dirname(ancestor)
          continue
        }
        throw new ProjectError('路径不可访问', 400)
      }
    }
    const realAncestor = await fs.realpath(ancestor)
    if (realAncestor !== rootReal && !realAncestor.startsWith(rootReal + path.sep)) {
      throw new ProjectError('路径超出项目目录', 403)
    }
    if (targetStat) {
      const realTarget = await fs.realpath(target)
      if (realTarget !== rootReal && !realTarget.startsWith(rootReal + path.sep)) {
        throw new ProjectError('路径超出项目目录', 403)
      }
    }
    return target
  }

  function relOf(rootReal, target) {
    return path.relative(rootReal, target).split(path.sep).join('/')
  }

  // ===== registry mutations =====

  async function addProjectTask(input) {
    const rawPath = typeof input.path === 'string' ? input.path.trim() : ''
    if (!rawPath || !path.isAbsolute(rawPath)) throw new ProjectError('请填写绝对路径')
    let real
    try {
      real = await fs.realpath(rawPath)
    } catch {
      throw new ProjectError('目录不存在或不可访问', 404)
    }
    const stat = await fs.stat(real).catch(() => null)
    if (!stat || !stat.isDirectory()) throw new ProjectError('路径不是目录', 400)
    const registry = await readRegistry()
    if (registry.projects.length >= MAX_PROJECTS) throw new ProjectError('项目数量已达上限', 409)
    if (registry.projects.some(item => item.path === real)) throw new ProjectError('该目录已添加', 409)
    const stamp = now()
    const project = {
      id: crypto.randomUUID(),
      name: asName(input.name, path.basename(real) || real),
      path: real,
      sessionId: null,
      order: registry.projects.length ? Math.max(...registry.projects.map(item => item.order)) + 1 : 0,
      createdAt: stamp,
      updatedAt: stamp,
    }
    registry.projects.push(project)
    return { project, ...(await writeRegistry(registry)) }
  }

  async function renameProjectTask(input) {
    const registry = await readRegistry()
    const project = await findProject(registry, String(input.id ?? ''))
    project.name = asName(input.name, project.name)
    project.updatedAt = now()
    return { project, ...(await writeRegistry(registry)) }
  }

  async function removeProjectTask(input) {
    const registry = await readRegistry()
    const project = await findProject(registry, String(input.id ?? ''))
    registry.projects = registry.projects.filter(item => item.id !== project.id)
    return { removed: project.id, ...(await writeRegistry(registry)) }
  }

  async function reorderProjectsTask(input) {
    if (!Array.isArray(input.ids)) throw new ProjectError('ids 数组必填')
    const ids = input.ids.map(String)
    if (new Set(ids).size !== ids.length) throw new ProjectError('ids 含重复项')
    const registry = await readRegistry()
    if (ids.length !== registry.projects.length || registry.projects.some(item => !ids.includes(item.id))) {
      throw new ProjectError('排序列表与项目列表不一致', 409)
    }
    ids.forEach((id, position) => {
      registry.projects.find(item => item.id === id).order = position
    })
    return writeRegistry(registry)
  }

  async function setSessionIdTask(id, sessionId) {
    const registry = await readRegistry()
    const project = await findProject(registry, id)
    project.sessionId = sessionId
    project.updatedAt = now()
    return writeRegistry(registry)
  }

  // ===== filesystem reads =====

  async function treeTask(input) {
    const registry = await readRegistry()
    const project = await findProject(registry, String(input.project ?? ''))
    const rootReal = await projectRoot(project)
    const dirRel = typeof input.dir === 'string' && input.dir ? input.dir : ''
    const dirTarget = dirRel ? await resolveInside(rootReal, dirRel, { mustExist: true }) : rootReal
    const dirStat = await fs.stat(dirTarget).catch(() => null)
    if (!dirStat || !dirStat.isDirectory()) throw new ProjectError('目录不存在', 404)
    const names = await fs.readdir(dirTarget)
    const entries = []
    let truncated = false
    for (const name of names) {
      if (HIDDEN_DIRS.has(name) || HIDDEN_FILES.has(name)) continue
      if (entries.length >= TREE_MAX_ENTRIES) { truncated = true; break }
      const target = path.join(dirTarget, name)
      let stat
      try {
        stat = await fs.lstat(target)
      } catch {
        continue
      }
      if (stat.isSymbolicLink()) continue
      const kind = stat.isDirectory() ? 'dir' : 'file'
      entries.push({
        name,
        rel: relOf(rootReal, target),
        kind,
        size: kind === 'file' ? stat.size : 0,
        mtime: Math.floor(stat.mtimeMs),
      })
    }
    entries.sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === 'dir' ? -1 : 1))
    return { project: project.id, dir: dirRel, entries, truncated }
  }

  async function readFileTask(input) {
    const registry = await readRegistry()
    const project = await findProject(registry, String(input.project ?? ''))
    const rootReal = await projectRoot(project)
    const rel = String(input.path ?? '')
    const target = await resolveInside(rootReal, rel, { mustExist: true })
    const stat = await fs.stat(target)
    if (stat.isDirectory()) throw new ProjectError('这是目录，不是文件', 400)
    if (stat.size > FILE_MAX_BYTES) throw new ProjectError('文件超过 2 MB，暂不支持编辑', 413)
    const buffer = await fs.readFile(target)
    const probe = buffer.subarray(0, Math.min(buffer.length, 8192))
    if (probe.includes(0)) throw new ProjectError('二进制文件暂不支持编辑', 415)
    return {
      project: project.id,
      path: relOf(rootReal, target),
      content: buffer.toString('utf8'),
      size: stat.size,
      mtime: stat.mtimeMs,
      lang: languageOf(rel),
    }
  }

  async function searchTask(input) {
    const registry = await readRegistry()
    const project = await findProject(registry, String(input.project ?? ''))
    const rootReal = await projectRoot(project)
    const needle = String(input.q ?? '').trim().slice(0, SEARCH_QUERY_MAX)
    if (!needle) return { results: [] }
    const lower = needle.toLowerCase()
    const results = []
    let scannedFiles = 0
    let scannedBytes = 0
    const queue = [rootReal]
    while (queue.length && results.length < SEARCH_MAX_RESULTS && scannedFiles < SEARCH_MAX_FILES && scannedBytes < SEARCH_MAX_BYTES) {
      const dir = queue.shift()
      let names
      try {
        names = await fs.readdir(dir)
      } catch {
        continue
      }
      for (const name of names) {
        if (results.length >= SEARCH_MAX_RESULTS || scannedFiles >= SEARCH_MAX_FILES || scannedBytes >= SEARCH_MAX_BYTES) break
        if (HIDDEN_DIRS.has(name) || HIDDEN_FILES.has(name)) continue
        const target = path.join(dir, name)
        let stat
        try {
          stat = await fs.lstat(target)
        } catch {
          continue
        }
        if (stat.isSymbolicLink()) continue
        if (stat.isDirectory()) {
          queue.push(target)
          continue
        }
        if (!stat.isFile() || stat.size > FILE_MAX_BYTES) continue
        scannedFiles += 1
        let buffer
        try {
          buffer = await fs.readFile(target)
        } catch {
          continue
        }
        scannedBytes += buffer.length
        if (buffer.subarray(0, Math.min(buffer.length, 8192)).includes(0)) continue
        const text = buffer.toString('utf8')
        const lines = text.split('\n')
        for (let i = 0; i < lines.length; i += 1) {
          const hit = lines[i].toLowerCase().indexOf(lower)
          if (hit < 0) continue
          const from = Math.max(0, hit - 40)
          const to = Math.min(lines[i].length, hit + needle.length + 80)
          results.push({
            rel: relOf(rootReal, target),
            line: i + 1,
            snippet: (from > 0 ? '…' : '') + lines[i].slice(from, to).trim() + (to < lines[i].length ? '…' : ''),
          })
          if (results.length >= SEARCH_MAX_RESULTS) break
        }
      }
    }
    return { results }
  }

  // ===== filesystem mutations =====

  async function saveFileTask(input) {
    const registry = await readRegistry()
    const project = await findProject(registry, String(input.project ?? ''))
    const rootReal = await projectRoot(project)
    const target = await resolveInside(rootReal, String(input.path ?? ''), { mustExist: true })
    const stat = await fs.stat(target)
    if (stat.isDirectory()) throw new ProjectError('这是目录，不是文件', 400)
    const content = input.content
    if (typeof content !== 'string') throw new ProjectError('正文必须是字符串')
    if (Buffer.byteLength(content, 'utf8') > FILE_MAX_BYTES) throw new ProjectError('文件不能超过 2 MB', 413)
    const baseMtime = Number(input.baseMtime)
    if (Number.isFinite(baseMtime) && baseMtime > 0 && stat.mtimeMs !== baseMtime) {
      throw new ProjectError('文件已被外部修改，请重新加载或覆盖保存', 409)
    }
    await writeAtomic(target, content, stat.mode & 0o777)
    const next = await fs.stat(target)
    return { project: project.id, path: relOf(rootReal, target), mtime: next.mtimeMs, size: next.size }
  }

  async function createFileTask(input) {
    const registry = await readRegistry()
    const project = await findProject(registry, String(input.project ?? ''))
    const rootReal = await projectRoot(project)
    const target = await resolveInside(rootReal, String(input.path ?? ''))
    if (await fs.lstat(target).catch(() => null)) throw new ProjectError('同名文件已存在', 409)
    const parent = path.dirname(target)
    if (!(await fs.stat(parent).catch(() => null))) throw new ProjectError('上级目录不存在', 404)
    const content = typeof input.content === 'string' ? input.content : ''
    if (Buffer.byteLength(content, 'utf8') > FILE_MAX_BYTES) throw new ProjectError('文件不能超过 2 MB', 413)
    await writeAtomic(target, content)
    const stat = await fs.stat(target)
    return { project: project.id, path: relOf(rootReal, target), mtime: stat.mtimeMs, size: stat.size }
  }

  async function createFolderTask(input) {
    const registry = await readRegistry()
    const project = await findProject(registry, String(input.project ?? ''))
    const rootReal = await projectRoot(project)
    const target = await resolveInside(rootReal, String(input.path ?? ''))
    if (await fs.lstat(target).catch(() => null)) throw new ProjectError('同名目录已存在', 409)
    const parent = path.dirname(target)
    if (!(await fs.stat(parent).catch(() => null))) throw new ProjectError('上级目录不存在', 404)
    await fs.mkdir(target)
    return { project: project.id, path: relOf(rootReal, target) }
  }

  async function renameTask(input) {
    const registry = await readRegistry()
    const project = await findProject(registry, String(input.project ?? ''))
    const rootReal = await projectRoot(project)
    const target = await resolveInside(rootReal, String(input.path ?? ''), { mustExist: true })
    const toInput = String(input.to ?? '')
    // 'to' is a sibling name or a relative path inside the same project.
    const toRel = toInput.includes('/') ? toInput : path.join(path.dirname(relOf(rootReal, target)), toInput).split(path.sep).join('/')
    const destination = await resolveInside(rootReal, toRel)
    if (await fs.lstat(destination).catch(() => null)) throw new ProjectError('目标名称已存在', 409)
    await fs.rename(target, destination)
    return { project: project.id, path: relOf(rootReal, target), to: relOf(rootReal, destination) }
  }

  async function deleteTask(input) {
    const registry = await readRegistry()
    const project = await findProject(registry, String(input.project ?? ''))
    const rootReal = await projectRoot(project)
    const target = await resolveInside(rootReal, String(input.path ?? ''), { mustExist: true })
    if (target === rootReal) throw new ProjectError('不能删除项目根目录', 400)
    const stat = await fs.lstat(target)
    if (stat.isDirectory()) {
      const names = await fs.readdir(target)
      if (names.length > 0) throw new ProjectError('目录非空，请先清空', 409)
      await fs.rmdir(target)
    } else {
      await fs.unlink(target)
    }
    return { project: project.id, path: relOf(rootReal, target) }
  }

  return {
    root,
    init() { return run(initTask) },
    state() { return run(async () => ({ projects: (await readRegistry()).projects })) },
    get(id) { return run(async () => findProject(await readRegistry(), String(id ?? ''))) },
    addProject(input = {}) { return run(() => addProjectTask(input)) },
    renameProject(input = {}) { return run(() => renameProjectTask(input)) },
    removeProject(input = {}) { return run(() => removeProjectTask(input)) },
    reorderProjects(input = {}) { return run(() => reorderProjectsTask(input)) },
    setSessionId(id, sessionId) { return run(() => setSessionIdTask(id, sessionId)) },
    tree(input = {}) { return run(() => treeTask(input)) },
    readFile(input = {}) { return run(() => readFileTask(input)) },
    search(input = {}) { return run(() => searchTask(input)) },
    saveFile(input = {}) { return run(() => saveFileTask(input)) },
    createFile(input = {}) { return run(() => createFileTask(input)) },
    createFolder(input = {}) { return run(() => createFolderTask(input)) },
    rename(input = {}) { return run(() => renameTask(input)) },
    delete(input = {}) { return run(() => deleteTask(input)) },
  }
}
