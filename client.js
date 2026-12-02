/**
 * dsh-notes — Client half.
 *
 * One main-area panel (`notes`) and its left-sidebar launcher, placed directly
 * below the yfinance board. Notion-like scratch notes: a user-ordered folder
 * tree, Markdown editing with a lazily loaded rich editor, in-place editing
 * of rendered blocks as a fallback, a collapsible page tree and outline,
 * autosave and export. Styling uses only --dsw-alias-* theme tokens.
 */
window.__ModuleLoader__.load({
  id: 'dsh-notes',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useMemo, useRef, useCallback } = React
    const Fragment = React.Fragment

    const NS = 'dshNotes'
    const PANEL_ID = 'notes'
    const API = 'api/dsh-notes'
    const MODES = ['edit', 'rich', 'preview']
    const LS = {
      mode: 'dsh-notes:mode',
      last: 'dsh-notes:last',
      collapsed: 'dsh-notes:collapsed',
      nav: 'dsh-notes:nav',
      outline: 'dsh-notes:outline',
      project: 'dsh-notes:project',
      dock: 'dsh-notes:dock',
    }

    // ===== dictionaries =====
    const zh = {
      panel: 'Notes',
      'app.name': 'Notes',
      'app.local': '本机 · 自动保存',
      'search.placeholder': '搜索笔记',
      'search.hint': '搜索标题和正文',
      'search.searching': '搜索中…',
      'search.empty': '没有匹配的笔记',
      'search.results': '搜索结果',
      'action.newPage': '新建页面',
      'action.newFolder': '新建目录',
      'action.rename': '重命名',
      'action.delete': '删除',
      'action.duplicate': '创建副本',
      'action.export': '导出 Markdown',
      'action.cancel': '取消',
      'action.confirmDelete': '删除',
      'action.retry': '重试',
      'action.close': '关闭',
      'action.more': '更多操作',
      'action.retrySave': '重试保存',
      'action.openMenu': '打开操作菜单',
      'action.sidebar': '打开目录',
      'action.collapseSidebar': '收起目录',
      'action.showOutline': '显示大纲',
      'action.hideOutline': '隐藏大纲',
      'editor.block': '就地编辑',
      'editor.blockHint': 'Markdown · Esc 取消 · Ctrl/Cmd + Enter 完成',
      'preview.editHint': '点击正文即可就地编辑',
      'action.newPageHere': '在此目录新建页面',
      'action.moveRoot': '移到根目录',
      'tree.pages': '页面',
      'tree.untitled': '无标题',
      'tree.untitledFolder': '未命名目录',
      'tree.empty': '还没有笔记',
      'tree.emptyHint': '点击「新建页面」开始记录',
      'tree.count': '{n} 篇',
      'tree.local': '本地自动保存',
      'tree.rootDrop': '拖到这里移到根目录',
      'tree.renameHint': '回车确认 · Esc 取消',
      'note.words': '{n} 字',
      'note.updated': '更新于 {time}',
      'note.folderRoot': '根目录',
      'note.placeholder': '开始记录，支持 Markdown…',
      'note.untitledPlaceholder': '无标题',
      'mode.edit': '编辑',
      'mode.rich': '富文本',
      'mode.preview': '预览',
      'rich.loading': '正在加载富文本编辑器…',
      'rich.loadFailed': '富文本编辑器加载失败',
      'rich.loadFailedBody': '已回到块编辑模式，可继续编辑或重试',
      'rich.protected': '此笔记包含富文本模式暂不支持的语法，已使用源码保护模式',
      'rich.protectedBody': '在源码模式下调整后可以重新尝试',
      'rich.reason.html': '内嵌 HTML',
      'rich.reason.footnote': '脚注',
      'rich.reason.heading': '多行标题',
      'rich.reason.size': '正文过大',
      'rich.reason.unstable': 'Markdown 往返不稳定',
      'rich.reason.parse': '解析失败',
      'rich.reason.token': '未知语法',
      'rich.reason.indented': '缩进代码块',
      'rich.reason.link': '不安全的链接',
      'rich.reason.image': '不安全的图片',
      'rich.serializeFailed': '富文本内容无法安全转回 Markdown，已暂停保存',
      'rich.serializeFailedBody': '请复制内容后切换到源码模式，或撤销最近一步',
      'rich.serializeLeave': '富文本内容尚未成功转回 Markdown，离开会丢失最近的修改。继续？',
      'rich.retry': '重试',
      'rich.toSource': '切换到源码',
      'rich.copyMarkdown': '复制 Markdown',
      'rich.copied': '已复制',
      'rich.hint': '直接编辑渲染内容，格式自动保存为 Markdown',
      'rich.linkPrompt': '链接地址',
      'rich.imagePrompt': '图片地址（http/https）',
      'rich.imageAltPrompt': '图片描述（可留空）',
      'error.link': '只支持 http(s) 链接',
      'error.image': '只支持 http(s) 图片',
      'toolbar.image': '插入图片',
      'toolbar.table': '插入表格',
      'save.saved': '已保存',
      'save.saving': '保存中…',
      'save.dirty': '未保存',
      'save.error': '保存失败',
      'save.retryHint': '点击重试',
      'toolbar.h1': '一级标题',
      'toolbar.h2': '二级标题',
      'toolbar.bold': '粗体',
      'toolbar.italic': '斜体',
      'toolbar.strike': '删除线',
      'toolbar.code': '行内代码',
      'toolbar.codeblock': '代码块',
      'toolbar.link': '链接',
      'toolbar.quote': '引用',
      'toolbar.ul': '无序列表',
      'toolbar.ol': '有序列表',
      'toolbar.task': '待办事项',
      'toolbar.linkText': '链接文字',
      'code.copy': '复制',
      'code.copied': '已复制',
      'outline.title': '大纲',
      'outline.empty': '添加标题后，这里会显示大纲',
      'empty.title': '选择或新建一篇笔记',
      'empty.body': '左侧目录里的内容保存在本机，随时可以删除或导出。',
      'empty.action': '新建页面',
      'empty.loading': '加载中…',
      'dialog.deleteNoteTitle': '删除这篇笔记？',
      'dialog.deleteNoteBody': '「{title}」及其 Markdown 文件会被永久删除，无法恢复。',
      'dialog.deleteFolderTitle': '删除这个目录？',
      'dialog.deleteFolderBody': '「{name}」及其中 {count} 篇笔记会被永久删除，无法恢复。',
      'error.loadTitle': '笔记加载失败',
      'error.loadBody': '请检查本地数据目录后重试。',
      'error.action': '操作失败',
      'error.saveToast': '保存失败：{error}',
      'error.search': '搜索失败：{error}',
      'error.unknown': '未知错误',
      'markdown.raw': 'Markdown',
      'project.switcher': '切换项目',
      'project.add': '添加项目',
      'project.manage': '管理项目',
      'project.addTitle': '添加项目',
      'project.editTitle': '重命名项目',
      'project.name': '名称',
      'project.namePlaceholder': '默认取目录名',
      'project.path': '目录路径',
      'project.pathPlaceholder': '绝对路径，如 /Users/you/skills',
      'project.browse': '浏览…',
      'project.browseTitle': '选择目录',
      'project.browseUnavailable': '目录浏览服务不可用',
      'project.home': '主目录',
      'project.showHidden': '显示隐藏目录',
      'project.truncated': '目录过多，仅显示部分',
      'project.editPath': '编辑路径',
      'project.go': '跳转',
      'project.select': '选择此目录',
      'project.added': '项目已添加',
      'project.removed': '项目已移除，本地文件保留',
      'project.empty': '还没有项目',
      'project.emptyHint': '添加一个本地目录，例如你的 skills 仓库',
      'project.deleteTitle': '移除这个项目？',
      'project.deleteBody': '只移除列表记录，「{name}」的本地文件不会被删除',
      'project.moveUp': '上移',
      'project.moveDown': '下移',
      'project.manageTitle': '管理项目',
      'project.done': '完成',
      'file.tree': '文件',
      'file.searchPlaceholder': '搜索文件内容',
      'file.empty': '空目录',
      'file.newFile': '新建文件',
      'file.newFolder': '新建目录',
      'file.copyPath': '复制路径',
      'file.copied': '已复制',
      'file.refresh': '刷新',
      'file.deleteFileTitle': '删除这个文件？',
      'file.deleteFileBody': '「{name}」将从磁盘永久删除，无法恢复',
      'file.deleteDirTitle': '删除这个目录？',
      'file.deleteDirBody': '仅允许删除空目录「{name}」',
      'file.emptyTitle': '选择文件开始编辑',
      'file.emptyBody': '左侧是「{name}」的文件树，代码高亮、自动保存',
      'file.external': '文件已被外部修改',
      'file.externalBody': '重新加载磁盘内容，或用当前内容覆盖保存',
      'file.reload': '重新加载',
      'file.overwrite': '覆盖保存',
      'file.preview': '预览',
      'file.edit': '编辑',
      'file.loading': '加载文件中…',
      'file.namePlaceholder': '文件名',
      'file.folderPlaceholder': '目录名',
      'file.searchEmpty': '没有匹配的文件',
      'file.root': '根目录',
      'file.loadFailed': '文件加载失败',
      'dock.open': '会话',
      'dock.close': '收起会话',
      'dock.new': '新会话',
      'dock.cancel': '停止',
      'dock.openNative': '在会话中打开',
      'dock.placeholder': '让 DSH 助手读改项目文件…',
      'dock.send': '发送',
      'dock.thinking': '正在处理…',
      'dock.approval': '等待确认',
      'dock.approvalBody': '会话正在等待审批（{tool}），请到原生会话处理',
      'dock.handle': '去处理',
      'dock.quote': '引用当前文件',
      'dock.unquote': '取消引用',
      'dock.empty': '这是绑定到项目的 DSH 会话，使用当前默认模型与完整工具',
      'dock.emptyHint': '可以直接让它读改项目里的文件',
      'dock.unavailable': '会话服务不可用',
      'dock.gone': '会话已失效，请新建',
      'dock.idle': '空闲',
      'dock.running': '运行中',
      'dock.newDone': '已新建会话',
      'dock.nativeUnavailable': '无法打开原生会话视图',
      'dock.sendFailed': '发送失败：{error}',
      'code.loading': '加载代码编辑器…',
      'code.loadFailed': '代码编辑器加载失败，已回退纯文本编辑',
    }

    const en = {
      panel: 'Notes',
      'app.name': 'Notes',
      'app.local': 'Local · autosaved',
      'search.placeholder': 'Search notes',
      'search.hint': 'Search titles and content',
      'search.searching': 'Searching…',
      'search.empty': 'No matching notes',
      'search.results': 'Results',
      'action.newPage': 'New page',
      'action.newFolder': 'New folder',
      'action.rename': 'Rename',
      'action.delete': 'Delete',
      'action.duplicate': 'Duplicate',
      'action.export': 'Export Markdown',
      'action.cancel': 'Cancel',
      'action.confirmDelete': 'Delete',
      'action.retry': 'Retry',
      'action.close': 'Close',
      'action.more': 'More actions',
      'action.retrySave': 'Retry save',
      'action.openMenu': 'Open actions',
      'action.sidebar': 'Open pages',
      'action.collapseSidebar': 'Collapse pages',
      'action.showOutline': 'Show outline',
      'action.hideOutline': 'Hide outline',
      'editor.block': 'Edit in place',
      'editor.blockHint': 'Markdown · Esc to cancel · Ctrl/Cmd + Enter to finish',
      'preview.editHint': 'Click the text to edit in place',
      'action.newPageHere': 'New page here',
      'action.moveRoot': 'Move to root',
      'tree.pages': 'Pages',
      'tree.untitled': 'Untitled',
      'tree.untitledFolder': 'Untitled folder',
      'tree.empty': 'No notes yet',
      'tree.emptyHint': 'Choose “New page” to start',
      'tree.count': '{n} notes',
      'tree.local': 'Saved on this machine',
      'tree.rootDrop': 'Drop here to move to root',
      'tree.renameHint': 'Enter to confirm · Esc to cancel',
      'note.words': '{n} chars',
      'note.updated': 'Updated {time}',
      'note.folderRoot': 'Root',
      'note.placeholder': 'Start writing. Markdown supported…',
      'note.untitledPlaceholder': 'Untitled',
      'mode.edit': 'Edit',
      'mode.rich': 'Rich',
      'mode.preview': 'Preview',
      'rich.loading': 'Loading rich editor…',
      'rich.loadFailed': 'Rich editor failed to load',
      'rich.loadFailedBody': 'The block editor is still available; retry or keep editing',
      'rich.protected': 'This note uses syntax the rich editor cannot round-trip safely',
      'rich.protectedBody': 'Adjust it in source mode and try again',
      'rich.reason.html': 'inline HTML',
      'rich.reason.footnote': 'footnotes',
      'rich.reason.heading': 'multi-line headings',
      'rich.reason.size': 'note size',
      'rich.reason.unstable': 'unstable Markdown round-trip',
      'rich.reason.parse': 'parse failure',
      'rich.reason.token': 'unknown syntax',
      'rich.reason.indented': 'indented code blocks',
      'rich.reason.link': 'unsafe links',
      'rich.reason.image': 'unsafe images',
      'rich.serializeFailed': 'The rich content cannot be converted back to Markdown safely; saving is paused',
      'rich.serializeFailedBody': 'Copy the content and switch to source mode, or undo the last change',
      'rich.serializeLeave': 'The rich content has not been converted back to Markdown; leaving loses the latest changes. Continue?',
      'rich.retry': 'Retry',
      'rich.toSource': 'Switch to source',
      'rich.copyMarkdown': 'Copy Markdown',
      'rich.copied': 'Copied',
      'rich.hint': 'Edit the rendered page; formatting is saved as Markdown',
      'rich.linkPrompt': 'Link URL',
      'rich.imagePrompt': 'Image URL (http/https)',
      'rich.imageAltPrompt': 'Image description (optional)',
      'error.link': 'Only http(s) links are supported',
      'error.image': 'Only http(s) images are supported',
      'toolbar.image': 'Insert image',
      'toolbar.table': 'Insert table',
      'save.saved': 'Saved',
      'save.saving': 'Saving…',
      'save.dirty': 'Unsaved',
      'save.error': 'Save failed',
      'save.retryHint': 'Click to retry',
      'toolbar.h1': 'Heading 1',
      'toolbar.h2': 'Heading 2',
      'toolbar.bold': 'Bold',
      'toolbar.italic': 'Italic',
      'toolbar.strike': 'Strikethrough',
      'toolbar.code': 'Inline code',
      'toolbar.codeblock': 'Code block',
      'toolbar.link': 'Link',
      'toolbar.quote': 'Quote',
      'toolbar.ul': 'Bulleted list',
      'toolbar.ol': 'Numbered list',
      'toolbar.task': 'To-do',
      'toolbar.linkText': 'link text',
      'code.copy': 'Copy',
      'code.copied': 'Copied',
      'outline.title': 'Outline',
      'outline.empty': 'Headings show up here',
      'empty.title': 'Select or create a note',
      'empty.body': 'Pages on the left are stored on this machine and can be deleted or exported at any time.',
      'empty.action': 'New page',
      'empty.loading': 'Loading…',
      'dialog.deleteNoteTitle': 'Delete this note?',
      'dialog.deleteNoteBody': '“{title}” and its Markdown file will be deleted permanently.',
      'dialog.deleteFolderTitle': 'Delete this folder?',
      'dialog.deleteFolderBody': '“{name}” and its {count} notes will be deleted permanently.',
      'error.loadTitle': 'Could not load notes',
      'error.loadBody': 'Check the local data directory and try again.',
      'error.action': 'Action failed',
      'error.saveToast': 'Save failed: {error}',
      'error.search': 'Search failed: {error}',
      'error.unknown': 'Unknown error',
      'markdown.raw': 'Markdown',
      'project.switcher': 'Switch project',
      'project.add': 'Add project',
      'project.manage': 'Manage projects',
      'project.addTitle': 'Add project',
      'project.editTitle': 'Rename project',
      'project.name': 'Name',
      'project.namePlaceholder': 'Defaults to the folder name',
      'project.path': 'Folder path',
      'project.pathPlaceholder': 'Absolute path, e.g. /Users/you/skills',
      'project.browse': 'Browse…',
      'project.browseTitle': 'Select folder',
      'project.browseUnavailable': 'Directory browsing is unavailable',
      'project.home': 'Home',
      'project.showHidden': 'Show hidden folders',
      'project.truncated': 'Too many folders; showing a subset',
      'project.editPath': 'Edit path',
      'project.go': 'Go',
      'project.select': 'Select this folder',
      'project.added': 'Project added',
      'project.removed': 'Project removed; local files kept',
      'project.empty': 'No projects yet',
      'project.emptyHint': 'Add a local folder, e.g. your skills repo',
      'project.deleteTitle': 'Remove this project?',
      'project.deleteBody': 'Only the list entry is removed; files in “{name}” stay on disk',
      'project.moveUp': 'Move up',
      'project.moveDown': 'Move down',
      'project.manageTitle': 'Manage projects',
      'project.done': 'Done',
      'file.tree': 'Files',
      'file.searchPlaceholder': 'Search file contents',
      'file.empty': 'Empty folder',
      'file.newFile': 'New file',
      'file.newFolder': 'New folder',
      'file.copyPath': 'Copy path',
      'file.copied': 'Copied',
      'file.refresh': 'Refresh',
      'file.deleteFileTitle': 'Delete this file?',
      'file.deleteFileBody': '“{name}” will be permanently deleted from disk',
      'file.deleteDirTitle': 'Delete this folder?',
      'file.deleteDirBody': 'Only empty folders can be deleted: “{name}”',
      'file.emptyTitle': 'Pick a file to edit',
      'file.emptyBody': 'The tree on the left is “{name}”; highlighting and autosave included',
      'file.external': 'File changed on disk',
      'file.externalBody': 'Reload from disk, or overwrite with your version',
      'file.reload': 'Reload',
      'file.overwrite': 'Overwrite',
      'file.preview': 'Preview',
      'file.edit': 'Edit',
      'file.loading': 'Loading file…',
      'file.namePlaceholder': 'File name',
      'file.folderPlaceholder': 'Folder name',
      'file.searchEmpty': 'No matching files',
      'file.root': 'Root',
      'file.loadFailed': 'Could not load the file',
      'dock.open': 'Session',
      'dock.close': 'Collapse session',
      'dock.new': 'New session',
      'dock.cancel': 'Stop',
      'dock.openNative': 'Open in session view',
      'dock.placeholder': 'Ask the DSH agent to work on this project…',
      'dock.send': 'Send',
      'dock.thinking': 'Working…',
      'dock.approval': 'Waiting for approval',
      'dock.approvalBody': 'The session is waiting for approval ({tool}); handle it in the native session view',
      'dock.handle': 'Handle',
      'dock.quote': 'Quote current file',
      'dock.unquote': 'Unquote',
      'dock.empty': 'A DSH session bound to this project, using the current default model and full tools',
      'dock.emptyHint': 'Ask it to read or edit files in the project',
      'dock.unavailable': 'Session service unavailable',
      'dock.gone': 'Session no longer available; start a new one',
      'dock.idle': 'Idle',
      'dock.running': 'Running',
      'dock.newDone': 'New session created',
      'dock.nativeUnavailable': 'Cannot open the native session view',
      'dock.sendFailed': 'Send failed: {error}',
      'code.loading': 'Loading code editor…',
      'code.loadFailed': 'Code editor failed to load; plain text fallback',
    }

    // ===== api =====
    function apiUrl(pathname, params) {
      const query = params ? '?' + new URLSearchParams(params).toString() : ''
      return new URL(API + pathname + query, document.baseURI)
    }

    async function apiRequest(pathname, options = {}, params) {
      const response = await fetch(apiUrl(pathname, params), {
        credentials: 'same-origin',
        ...options,
        headers: { accept: 'application/json', ...(options.headers || {}) },
      })
      let body = null
      try {
        body = await response.json()
      } catch {
        /* a non-JSON error page keeps the HTTP status */
      }
      if (!response.ok || !body || body.ok !== true) {
        const error = new Error((body && body.error) || 'HTTP ' + response.status)
        error.status = response.status
        throw error
      }
      return body
    }

    const api = {
      state: () => apiRequest('/state'),
      read: id => apiRequest('/note', {}, { id }),
      search: q => apiRequest('/search', {}, { q }),
      fsTree: (project, dir) => apiRequest('/fs/tree', {}, { project, ...(dir ? { dir } : {}) }),
      fsFile: (project, path) => apiRequest('/fs/file', {}, { project, path }),
      fsSearch: (project, q) => apiRequest('/fs/search', {}, { project, q }),
      sessionEvents: project => apiRequest('/session/events', {}, { project }),
      action: (action, payload = {}) => apiRequest('/action', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action, ...payload }),
      }),
    }

    // ===== rich editor chunk =====
    let richChunkPromise = null
    let richChunkModule = null
    let richChunkError = null

    function loadRichChunk() {
      if (richChunkModule) return Promise.resolve(richChunkModule)
      if (richChunkError) return Promise.reject(richChunkError)
      if (!richChunkPromise) {
        richChunkPromise = Promise.resolve()
          .then(() => {
            if (typeof require.async !== 'function') throw new Error('require.async is unavailable')
            return require.async('./client.editor.js')
          })
          .then(module => {
            if (!module || typeof module.createRichEditor !== 'function' || typeof module.inspectMarkdown !== 'function') {
              throw new Error('rich editor chunk is missing its exports')
            }
            richChunkModule = module
            return module
          })
          .catch(error => {
            richChunkError = error
            richChunkPromise = null
            throw error
          })
      }
      return richChunkPromise
    }

    function resetRichChunk() {
      richChunkPromise = null
      richChunkModule = null
      richChunkError = null
    }

    // ===== code editor chunk =====
    let codeChunkPromise = null
    let codeChunkModule = null
    let codeChunkError = null

    function loadCodeChunk() {
      if (codeChunkModule) return Promise.resolve(codeChunkModule)
      if (codeChunkError) return Promise.reject(codeChunkError)
      if (!codeChunkPromise) {
        codeChunkPromise = Promise.resolve()
          .then(() => {
            if (typeof require.async !== 'function') throw new Error('require.async is unavailable')
            return require.async('./client.code.js')
          })
          .then(module => {
            if (!module || typeof module.createCodeEditor !== 'function') {
              throw new Error('code editor chunk is missing its exports')
            }
            codeChunkModule = module
            return module
          })
          .catch(error => {
            codeChunkError = error
            codeChunkPromise = null
            throw error
          })
      }
      return codeChunkPromise
    }

    function resetCodeChunk() {
      codeChunkPromise = null
      codeChunkModule = null
      codeChunkError = null
    }

    // ===== small helpers =====
    function readStorage(key, fallback) {
      try {
        const value = window.localStorage.getItem(key)
        return value == null ? fallback : value
      } catch {
        return fallback
      }
    }

    function writeStorage(key, value) {
      try {
        window.localStorage.setItem(key, value)
      } catch {
        /* private mode may refuse storage */
      }
    }

    function readJsonStorage(key, fallback) {
      try {
        const parsed = JSON.parse(readStorage(key, ''))
        return parsed && typeof parsed === 'object' ? parsed : fallback
      } catch {
        return fallback
      }
    }

    function useIsNarrow() {
      const query = '(max-width: 760px)'
      const [narrow, setNarrow] = useState(() => {
        try {
          return window.matchMedia(query).matches
        } catch {
          return false
        }
      })
      useEffect(() => {
        let media = null
        try {
          media = window.matchMedia(query)
        } catch {
          return undefined
        }
        const onChange = () => setNarrow(media.matches)
        if (media.addEventListener) media.addEventListener('change', onChange)
        else if (media.addListener) media.addListener(onChange)
        return () => {
          if (media.removeEventListener) media.removeEventListener('change', onChange)
          else if (media.removeListener) media.removeListener(onChange)
        }
      }, [])
      return narrow
    }

    function formatTime(value) {
      const date = new Date(Number(value) || Date.now())
      try {
        return date.toLocaleString(undefined, {
          month: 'numeric',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      } catch {
        return ''
      }
    }

    function countChars(text) {
      return [...String(text || '').replace(/\s+/g, '')].length
    }

    function escapeRegExp(text) {
      return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    }

    // ===== markdown (start) =====
    function safeLinkUrl(raw) {
      const url = String(raw || '').trim()
      return /^(https?:\/\/|mailto:)/i.test(url) ? url : null
    }

    function safeImageUrl(raw) {
      const url = String(raw || '').trim()
      return /^https?:\/\//i.test(url) ? url : null
    }

    function legacyCopy(text) {
      return new Promise((resolve, reject) => {
        try {
          const area = document.createElement('textarea')
          area.value = text
          area.setAttribute('readonly', '')
          area.style.position = 'fixed'
          area.style.opacity = '0'
          document.body.appendChild(area)
          area.select()
          const done = document.execCommand('copy')
          document.body.removeChild(area)
          done ? resolve() : reject(new Error('copy failed'))
        } catch (error) {
          reject(error)
        }
      })
    }

    function copyText(text) {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          return navigator.clipboard.writeText(text).catch(() => legacyCopy(text))
        }
      } catch {
        /* fall through to the textarea path */
      }
      return legacyCopy(text)
    }

    function CodeBlock({ code, lang, t, lineStart }) {
      const [copied, setCopied] = React.useState(false)
      const timer = React.useRef(null)
      React.useEffect(() => () => {
        if (timer.current) clearTimeout(timer.current)
      }, [])
      const onCopy = () => {
        copyText(code).then(() => {
          setCopied(true)
          if (timer.current) clearTimeout(timer.current)
          timer.current = setTimeout(() => setCopied(false), 1500)
        }, () => {})
      }
      return h('div', { className: 'nx-code', 'data-b': lineStart },
        h('div', { className: 'nx-code-head' },
          h('span', { className: 'nx-code-lang' }, lang || 'code'),
          h('button', { type: 'button', className: 'nx-code-copy', onClick: onCopy },
            copied ? t('code.copied') : t('code.copy'))),
        h('pre', { className: 'nx-code-pre' }, h('code', null, code)))
    }

    function renderMarkdown(h, React, source, t) {
      if (typeof t !== 'function') t = key => key
      const headings = []
      let seed = 0
      const nextKey = () => `nx-md-${seed++}`

      function stripInline(text) {
        return String(text || '')
          .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
          .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
          .replace(/`([^`]+)`/g, '$1')
          .replace(/[*_~]/g, '')
          .replace(/\s+/g, ' ')
          .trim()
      }

      function decodeEntities(text) {
        return String(text).replace(/&(amp|lt|gt|quot|apos|nbsp|#39);|&#(\d{1,7});|&#x([0-9a-f]{1,6});/gi, (whole, name, dec, hex) => {
          if (dec !== undefined) return String.fromCodePoint(Math.min(0x10FFFF, Number(dec)))
          if (hex !== undefined) return String.fromCodePoint(Math.min(0x10FFFF, parseInt(hex, 16)))
          const map = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00A0', '#39': "'" }
          return map[String(name).toLowerCase()] ?? whole
        })
      }

      function protectEscapes(text) {
        const input = String(text == null ? '' : text)
        const store = []
        let out = ''
        let index = 0
        while (index < input.length) {
          const char = input[index]
          if (char === '`') {
            const close = input.indexOf('`', index + 1)
            const newline = input.indexOf('\n', index + 1)
            if (close > index + 1 && (newline === -1 || close < newline)) {
              out += input.slice(index, close + 1)
              index = close + 1
              continue
            }
          }
          if (char === '\\' && index + 1 < input.length && /[\\`*_{}\[\]()#+\-.!>~|=]/.test(input[index + 1])) {
            out += '\uE000' + store.length + '\uE001'
            store.push(input[index + 1])
            index += 2
            continue
          }
          out += char
          index += 1
        }
        return { text: out, store }
      }

      function restoreText(text, store) {
        return decodeEntities(String(text).replace(/\uE000(\d+)\uE001/g, (_, index) => store[Number(index)] ?? ''))
      }

      function parseInline(text) {
        const protectedText = protectEscapes(text)
        return parseInlineCore(protectedText.text, 0, protectedText.store)
      }

      function parseInlineCore(text, depth, store) {
        const input = String(text == null ? '' : text)
        if (depth > 6) return [restoreText(input, store)]
        const out = []
        let last = 0
        let match
        const re = /`([^`\n]+)`|\*\*([^*]+?)\*\*|__([^_]+?)__|~~([^~\n]+?)~~|\*([^*\n]+?)\*|(?<![A-Za-z0-9])_([^_\n]+?)_(?![A-Za-z0-9])|!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)|\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)|<(https?:\/\/[^>\s]+)>/g
        while ((match = re.exec(input)) !== null) {
          if (match.index > last) out.push(restoreText(input.slice(last, match.index), store))
          const key = nextKey()
          if (match[1] !== undefined) {
            out.push(h('code', { key, className: 'nx-inline-code' }, match[1]))
          } else if (match[2] !== undefined) {
            out.push(h('strong', { key }, parseInlineCore(match[2], depth + 1, store)))
          } else if (match[3] !== undefined) {
            out.push(h('strong', { key }, parseInlineCore(match[3], depth + 1, store)))
          } else if (match[4] !== undefined) {
            out.push(h('del', { key }, parseInlineCore(match[4], depth + 1, store)))
          } else if (match[5] !== undefined) {
            out.push(h('em', { key }, parseInlineCore(match[5], depth + 1, store)))
          } else if (match[6] !== undefined) {
            out.push(h('em', { key }, parseInlineCore(match[6], depth + 1, store)))
          } else if (match[7] !== undefined) {
            const url = safeImageUrl(decodeEntities(match[8]))
            if (url) {
              out.push(h('img', {
                key,
                src: url,
                alt: restoreText(match[7] || '', store),
                title: match[9] || undefined,
                loading: 'lazy',
                className: 'nx-img',
              }))
            } else if (match[7]) {
              out.push(match[7])
            }
          } else if (match[10] !== undefined) {
            const url = safeLinkUrl(decodeEntities(match[11]))
            const label = parseInlineCore(match[10], depth + 1, store)
            if (url) {
              out.push(h('a', { key, href: url, target: '_blank', rel: 'noreferrer noopener', title: match[12] || undefined }, label))
            } else {
              out.push(...label)
            }
          } else if (match[13] !== undefined) {
            const href = safeLinkUrl(decodeEntities(match[13]))
            if (href) out.push(h('a', { key, href, target: '_blank', rel: 'noreferrer noopener' }, href))
          }
          last = match.index + match[0].length
        }
        if (last < input.length) out.push(restoreText(input.slice(last), store))
        return out
      }

      function parseInlineLines(lines) {
        const out = []
        lines.forEach((line, index) => {
          if (index > 0) out.push(h('br', { key: nextKey() }))
          out.push(...parseInline(line))
        })
        return out
      }

      function splitRow(line) {
        return String(line).trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(cell => cell.trim())
      }

      function isTableSeparator(line) {
        if (!line || !line.includes('-')) return false
        const cells = splitRow(line)
        return cells.length > 0 && cells.every(cell => /^:?-{2,}:?$/.test(cell))
      }

      function startsBlock(line) {
        return /^\s*$/.test(line) ||
          /^\s*(```+|~~~+)/.test(line) ||
          /^\s{0,3}#{1,6}\s+/.test(line) ||
          /^\s{0,3}>/.test(line) ||
          /^\s*([-*+]|\d+[.)])\s+/.test(line) ||
          /^\s{0,3}((\*\s*){3,}|(-\s*){3,}|(_\s*){3,})$/.test(line)
      }

      function parseList(lines, start, attrs) {
        const first = String(lines[start]).match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/)
        if (!first) return null
        const baseIndent = first[1].replace(/\t/g, '  ').length
        const ordered = /^\d/.test(first[2])
        const startNumber = ordered ? parseInt(first[2], 10) || 1 : undefined
        const items = []
        let index = start
        while (index < lines.length) {
          const line = lines[index]
          if (/^\s*$/.test(line)) break
          const match = String(line).match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/)
          if (!match) break
          const indent = match[1].replace(/\t/g, '  ').length
          if (indent < baseIndent) break
          if (indent > baseIndent) {
            const nested = parseList(lines, index)
            if (!nested) break
            if (items.length) items[items.length - 1].children.push(nested.node)
            index = nested.next
            continue
          }
          if (ordered !== /^\d/.test(match[2])) break
          const itemLine = index
          let text = match[3]
          let task = null
          const taskMatch = text.match(/^\[([ xX])\]\s*(.*)$/)
          if (taskMatch) {
            task = taskMatch[1].toLowerCase() === 'x'
            text = taskMatch[2]
          }
          const paragraph = [text]
          index++
          while (index < lines.length) {
            const nextLine = lines[index]
            if (/^\s*$/.test(nextLine)) break
            if (/^(\s*)([-*+]|\d+[.)])\s+/.test(nextLine)) break
            if (!/^\s+/.test(nextLine)) break
            paragraph.push(nextLine.trim())
            index++
          }
          items.push({ text: paragraph, task, children: [], line: itemLine })
          if (index < lines.length && /^\s*$/.test(lines[index])) break
        }
        const ListTag = ordered ? 'ol' : 'ul'
        const hasTasks = items.some(item => item.task !== null)
        const node = h(ListTag, {
          key: nextKey(),
          className: hasTasks ? 'nx-list nx-tasks' : 'nx-list',
          start: ordered ? startNumber : undefined,
          ...(attrs || {}),
        }, items.map(item => h('li', {
          key: nextKey(),
          className: item.task !== null ? 'nx-task' : undefined,
        },
          item.task !== null ? h('input', {
            key: 'check',
            type: 'checkbox',
            checked: item.task,
            readOnly: true,
            tabIndex: -1,
            className: 'nx-check',
            'data-line': item.line,
          }) : null,
          h('span', { key: 'text', className: 'nx-li-text' }, parseInlineLines(item.text)),
          ...item.children)))
        return { node, next: Math.max(index, start + 1) }
      }

      function parseBlocks(lines, top) {
        const nodes = []
        const blocks = []
        const blockAttrs = start => (top ? { 'data-b': start } : null)
        let index = 0
        while (index < lines.length) {
          const line = lines[index]
          if (/^\s*$/.test(line)) {
            index++
            continue
          }
          const start = index

          const fence = String(line).match(/^\s*(`{3,}|~{3,})\s*([\w+#.-]*)\s*$/)
          if (fence) {
            const marker = fence[1][0]
            const size = fence[1].length
            const lang = fence[2] || ''
            const buffer = []
            index++
            while (index < lines.length) {
              const close = String(lines[index]).match(/^\s*(`{3,}|~{3,})\s*$/)
              if (close && close[1][0] === marker && close[1].length >= size) {
                index++
                break
              }
              buffer.push(lines[index])
              index++
            }
            const node = h(CodeBlock, {
              key: nextKey(),
              code: buffer.join('\n'),
              lang,
              t,
              lineStart: top ? start : undefined,
            })
            nodes.push(node)
            blocks.push({ start, end: index, node })
            continue
          }

          const heading = String(line).match(/^(#{1,6})\s+(.*)$/)
          if (heading) {
            const level = heading[1].length
            const text = heading[2].replace(/\s+#+\s*$/, '')
            const id = `nx-h-${headings.length}`
            headings.push({ level, text: stripInline(text), id })
            index++
            const node = h(`h${level}`, {
              key: nextKey(),
              id,
              'data-h': headings.length - 1,
              className: 'nx-md-h',
              ...(blockAttrs(start) || {}),
            }, parseInline(text))
            nodes.push(node)
            blocks.push({ start, end: index, node })
            continue
          }

          if (/^\s{0,3}((\*\s*){3,}|(-\s*){3,}|(_\s*){3,})$/.test(line)) {
            index++
            const node = h('hr', { key: nextKey(), ...(blockAttrs(start) || {}) })
            nodes.push(node)
            blocks.push({ start, end: index, node })
            continue
          }

          if (String(line).includes('|') && index + 1 < lines.length && isTableSeparator(lines[index + 1])) {
            const header = splitRow(line)
            const aligns = splitRow(lines[index + 1]).map(cell => {
              const left = cell.startsWith(':')
              const right = cell.endsWith(':')
              return left && right ? 'center' : right ? 'right' : left ? 'left' : undefined
            })
            index += 2
            const rows = []
            while (index < lines.length && String(lines[index]).includes('|') && !/^\s*$/.test(lines[index])) {
              rows.push(splitRow(lines[index]))
              index++
            }
            const node = h('div', { key: nextKey(), className: 'nx-tablewrap', ...(blockAttrs(start) || {}) },
              h('table', { className: 'nx-table' },
                h('thead', null, h('tr', null, header.map((cell, cellIndex) => h('th', {
                  key: nextKey(),
                  style: aligns[cellIndex] ? { textAlign: aligns[cellIndex] } : undefined,
                }, parseInline(cell))))),
                rows.length ? h('tbody', null, rows.map(row => h('tr', { key: nextKey() },
                  header.map((_, cellIndex) => h('td', {
                    key: nextKey(),
                    style: aligns[cellIndex] ? { textAlign: aligns[cellIndex] } : undefined,
                  }, parseInline(row[cellIndex] || '')))))) : null))
            nodes.push(node)
            blocks.push({ start, end: index, node })
            continue
          }

          if (/^\s{0,3}>/.test(line)) {
            const quote = []
            while (index < lines.length && /^\s{0,3}>/.test(lines[index])) {
              quote.push(String(lines[index]).replace(/^\s{0,3}>\s?/, ''))
              index++
            }
            const node = h('blockquote', { key: nextKey(), ...(blockAttrs(start) || {}) },
              ...parseBlocks(quote, false).nodes)
            nodes.push(node)
            blocks.push({ start, end: index, node })
            continue
          }

          if (/^\s*([-*+]|\d+[.)])\s+/.test(line)) {
            const list = parseList(lines, index, blockAttrs(start))
            if (list) {
              nodes.push(list.node)
              index = list.next
              blocks.push({ start, end: index, node: list.node })
              continue
            }
          }

          const paragraph = [line]
          index++
          let guard = 0
          while (index < lines.length && guard++ < 4000 && !startsBlock(lines[index])) {
            paragraph.push(lines[index])
            index++
          }
          const node = h('p', { key: nextKey(), ...(blockAttrs(start) || {}) }, parseInlineLines(paragraph))
          nodes.push(node)
          blocks.push({ start, end: index, node })
        }
        return { nodes, blocks }
      }

      const parsed = parseBlocks(String(source == null ? '' : source).replace(/\r\n?/g, '\n').split('\n'), true)
      return { nodes: parsed.nodes, headings, blocks: parsed.blocks }
    }
    // ===== markdown (end) =====

    // ===== live edit helpers (start) =====
    function splitLines(text) {
      return String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n')
    }

    function spliceLineRange(content, start, removeCount, insert) {
      const lines = splitLines(content)
      const from = Math.max(0, Math.min(Number(start) || 0, lines.length))
      const remove = Math.max(0, Math.min(Number(removeCount) || 0, lines.length - from))
      const inserted = splitLines(insert)
      return lines.slice(0, from).concat(inserted, lines.slice(from + remove)).join('\n')
    }

    function toggleTaskLine(content, lineIndex) {
      const lines = splitLines(content)
      const index = Number(lineIndex)
      if (!Number.isInteger(index) || index < 0 || index >= lines.length) return null
      const match = /^(\s*[-*+]\s+\[)([ xX])(\])/.exec(lines[index])
      if (!match) return null
      const mark = match[2].toLowerCase() === 'x' ? ' ' : 'x'
      lines[index] = match[1] + mark + match[3] + lines[index].slice(match[0].length)
      return lines.join('\n')
    }
    // ===== live edit helpers (end) =====

    // ===== icons =====
    function svg(props, ...children) {
      return h('svg', {
        viewBox: '0 0 24 24',
        width: props.size || 18,
        height: props.size || 18,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
        focusable: 'false',
        style: { display: 'block', flex: 'none' },
      }, ...children)
    }

    function IconPage({ size = 16 }) {
      return svg({ size }, h('path', { d: 'M6.5 3.5h7l4 4v13h-11z' }), h('path', { d: 'M13.5 3.5v4h4' }), h('path', { d: 'M9 12h6M9 15.5h6' }))
    }

    function IconFolder({ size = 16 }) {
      return svg({ size }, h('path', { d: 'M3.5 6.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z' }))
    }

    function IconChevron({ size = 14 }) {
      return svg({ size }, h('path', { d: 'M9 6l6 6-6 6' }))
    }

    function IconSearch({ size = 15 }) {
      return svg({ size }, h('circle', { cx: 11, cy: 11, r: 6.5 }), h('path', { d: 'M16 16l4 4' }))
    }

    function IconPlus({ size = 16 }) {
      return svg({ size }, h('path', { d: 'M12 5v14M5 12h14' }))
    }

    function IconFolderPlus({ size = 16 }) {
      return svg({ size }, h('path', { d: 'M3.5 6.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z' }), h('path', { d: 'M12 11v5M9.5 13.5h5' }))
    }

    function IconMore({ size = 16 }) {
      return svg({ size }, h('circle', { cx: 5.5, cy: 12, r: 1.2, fill: 'currentColor', stroke: 'none' }), h('circle', { cx: 12, cy: 12, r: 1.2, fill: 'currentColor', stroke: 'none' }), h('circle', { cx: 18.5, cy: 12, r: 1.2, fill: 'currentColor', stroke: 'none' }))
    }

    function IconEdit({ size = 14 }) {
      return svg({ size }, h('path', { d: 'M4 20h4l10-10-4-4L4 16z' }), h('path', { d: 'M13.5 5.5l5 5' }))
    }

    function IconEye({ size = 14 }) {
      return svg({ size }, h('path', { d: 'M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z' }), h('circle', { cx: 12, cy: 12, r: 2.6 }))
    }

    function NotesIcon({ size = 20, active }) {
      const dense = size >= 24
      const rules = dense ? 'M11.6 8.8h5M11.6 12.4h5M11.6 16h3.2' : 'M11.4 9.6h5M11.4 14.4h5'
      return svg({ size },
        h('rect', { x: 4.4, y: 3.2, width: 15.2, height: 17.6, rx: 3 }),
        h('path', { d: 'M8.4 3.2v17.6', strokeWidth: 2.2, opacity: active ? 1 : '.8' }),
        h('path', { d: rules }))
    }

    function IconPanelLeft({ size = 16 }) {
      return svg({ size }, h('rect', { x: 3.4, y: 4.4, width: 17.2, height: 15.2, rx: 2.4 }), h('path', { d: 'M9.4 4.4v15.2' }))
    }

    function IconOutline({ size = 16 }) {
      return svg({ size },
        h('path', { d: 'M4 6.6h16' }),
        h('path', { d: 'M7.2 12h12.8' }),
        h('path', { d: 'M10.4 17.4h9.6' }))
    }

    function IconRichText({ size = 14 }) {
      return svg({ size },
        h('path', { d: 'M5 6.4V5h14v1.4' }),
        h('path', { d: 'M12 5v14' }),
        h('path', { d: 'M9 19h6' }))
    }

    function IconImage({ size = 15 }) {
      return svg({ size },
        h('rect', { x: 3.5, y: 4.8, width: 17, height: 14.4, rx: 2.2 }),
        h('circle', { cx: 8.4, cy: 9.6, r: 1.5 }),
        h('path', { d: 'M4.5 17l4.6-4.6 3.4 3.4 2.6-2.4 4.4 4.2' }))
    }

    function IconTable({ size = 15 }) {
      return svg({ size },
        h('rect', { x: 3.5, y: 4.8, width: 17, height: 14.4, rx: 2.2 }),
        h('path', { d: 'M3.5 9.6h17M9.8 9.6v9.6M15.2 9.6v9.6' }))
    }

    function IconDownload({ size = 15 }) {
      return svg({ size }, h('path', { d: 'M12 3v11M7.5 10l4.5 4.5L16.5 10' }), h('path', { d: 'M4.5 19.5h15' }))
    }

    function IconTrash({ size = 15 }) {
      return svg({ size }, h('path', { d: 'M4.5 6.5h15M9 6.5V4.5h6v2M7 6.5l1 14h8l1-14' }), h('path', { d: 'M10 10.5v6M14 10.5v6' }))
    }

    // ===== overlays =====
    function FloatMenu({ x, y, items, onClose }) {
      const ref = useRef(null)
      useEffect(() => {
        const onPointer = event => {
          if (ref.current && ref.current.contains(event.target)) return
          onClose()
        }
        const onKey = event => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            onClose()
          }
        }
        document.addEventListener('mousedown', onPointer, true)
        document.addEventListener('keydown', onKey, true)
        return () => {
          document.removeEventListener('mousedown', onPointer, true)
          document.removeEventListener('keydown', onKey, true)
        }
      }, [onClose])
      const width = 196
      const height = items.length * 32 + 12
      const left = Math.max(8, Math.min(x, (window.innerWidth || 1024) - width - 8))
      const top = Math.max(8, Math.min(y, (window.innerHeight || 768) - height - 8))
      return h('div', { ref, className: 'nx-menu', role: 'menu', style: { left, top, minWidth: width } },
        items.filter(Boolean).map((item, index) => item.separator
          ? h('div', { key: 'sep-' + index, className: 'nx-menu-sep' })
          : h('button', {
            key: item.key || String(index),
            type: 'button',
            role: 'menuitem',
            className: 'nx-menu-item' + (item.danger ? ' is-danger' : ''),
            onClick: () => {
              onClose()
              item.onSelect()
            },
          }, item.icon || null, h('span', null, item.label))))
    }

    function ConfirmDialog({ t, title, body, onConfirm, onCancel, busy }) {
      const okRef = useRef(null)
      useEffect(() => {
        if (okRef.current) okRef.current.focus()
        const onKey = event => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            onCancel()
          }
        }
        document.addEventListener('keydown', onKey, true)
        return () => document.removeEventListener('keydown', onKey, true)
      }, [onCancel])
      return h('div', {
        className: 'nx-backdrop',
        onMouseDown: event => {
          if (event.target === event.currentTarget) onCancel()
        },
      }, h('div', { className: 'nx-dialog', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
        h('h3', { className: 'nx-dialog-title' }, title),
        h('p', { className: 'nx-dialog-body' }, body),
        h('div', { className: 'nx-dialog-actions' },
          h('button', { type: 'button', className: 'nx-btn', onClick: onCancel, disabled: busy }, t('action.cancel')),
          h('button', {
            ref: okRef,
            type: 'button',
            className: 'nx-btn is-danger',
            onClick: onConfirm,
            disabled: busy,
          }, busy ? t('save.saving') : t('action.confirmDelete')))))
    }

    function Highlight({ text, query }) {
      const value = String(text == null ? '' : text)
      if (!query) return value
      const parts = value.split(new RegExp('(' + escapeRegExp(query) + ')', 'ig'))
      return parts.map((part, index) => index % 2
        ? h('mark', { key: index, className: 'nx-mark' }, part)
        : part)
    }

    // ===== sidebar =====
    function Sidebar(props) {
      const {
        t, folders, notes, activeId, dataDir,
        query, onQueryChange, searching, results, onOpenResult,
        actions, searchInputRef, onClose, isNarrow, switcher,
      } = props
      const [collapsed, setCollapsed] = useState(() => readJsonStorage(LS.collapsed, {}))
      const [menu, setMenu] = useState(null)
      const [renaming, setRenaming] = useState(null)
      const [creatingFolder, setCreatingFolder] = useState(false)
      const [folderDraft, setFolderDraft] = useState('')
      const folderCommittedRef = useRef(false)
      const [drag, setDrag] = useState(null)
      const [overKey, setOverKey] = useState(null)
      const renameRef = useRef(null)
      const folderInputRef = useRef(null)
      const activeFolderId = (notes.find(note => note.id === activeId) || {}).folderId || null

      useEffect(() => {
        writeStorage(LS.collapsed, JSON.stringify(collapsed))
      }, [collapsed])

      useEffect(() => {
        if (!activeFolderId) return
        setCollapsed(prev => prev[activeFolderId] ? { ...prev, [activeFolderId]: false } : prev)
      }, [activeId, activeFolderId])

      useEffect(() => {
        if (renaming && renameRef.current) {
          renameRef.current.focus()
          renameRef.current.select()
        }
      }, [renaming && renaming.id, renaming && renaming.kind])

      useEffect(() => {
        if (creatingFolder && folderInputRef.current) folderInputRef.current.focus()
      }, [creatingFolder])

      const folderRows = folders.map(folder => ({ folder, children: notes.filter(note => note.folderId === folder.id) }))
      const rootNotes = notes.filter(note => !note.folderId)

      function toggleFolder(id) {
        setCollapsed(prev => ({ ...prev, [id]: !prev[id] }))
      }

      function beginRename(kind, item) {
        setMenu(null)
        setRenaming({
          kind,
          id: item.id,
          draft: kind === 'folder' ? (item.name || '') : (item.title || ''),
        })
      }

      function commitRename() {
        const current = renaming
        if (!current) return
        setRenaming(null)
        const draft = current.draft.trim()
        if (current.kind === 'folder') {
          if (!draft) return
          const folder = folders.find(item => item.id === current.id)
          if (folder && folder.name !== draft) actions.renameFolder(current.id, draft)
          return
        }
        const note = notes.find(item => item.id === current.id)
        if (note && (note.title || '') !== draft) actions.renameNote(current.id, draft)
      }

      function openMenu(event, kind, item) {
        event.preventDefault()
        event.stopPropagation()
        const rect = event.currentTarget.getBoundingClientRect()
        setMenu({ kind, item, x: rect.right - 196, y: rect.bottom + 4 })
      }

      function commitNewFolder() {
        if (folderCommittedRef.current) return
        folderCommittedRef.current = true
        const name = folderDraft.trim()
        setCreatingFolder(false)
        setFolderDraft('')
        if (name) actions.createFolder(name)
      }

      function onNoteDragStart(event, note) {
        setDrag({ kind: 'note', id: note.id })
        setMenu(null)
        event.dataTransfer.effectAllowed = 'move'
        try {
          event.dataTransfer.setData('text/plain', note.id)
        } catch {
          /* older browsers */
        }
      }

      function onFolderDragStart(event, folder) {
        setDrag({ kind: 'folder', id: folder.id })
        setMenu(null)
        event.dataTransfer.effectAllowed = 'move'
        try {
          event.dataTransfer.setData('text/plain', folder.id)
        } catch {
          /* older browsers */
        }
      }

      function stopDrag() {
        setDrag(null)
        setOverKey(null)
      }

      function dropOnFolder(event, folder) {
        event.preventDefault()
        event.stopPropagation()
        if (!drag) return
        if (drag.kind === 'note') {
          actions.moveNote(drag.id, folder.id, null)
        } else if (drag.kind === 'folder' && drag.id !== folder.id) {
          const ids = folders.map(item => item.id).filter(id => id !== drag.id)
          const index = ids.indexOf(folder.id)
          ids.splice(index < 0 ? ids.length : index, 0, drag.id)
          actions.reorderFolders(ids)
        }
        stopDrag()
      }

      function dropOnNote(event, target) {
        event.preventDefault()
        event.stopPropagation()
        if (!drag || drag.kind !== 'note' || drag.id === target.id) {
          stopDrag()
          return
        }
        actions.moveNote(drag.id, target.folderId, target.id)
        stopDrag()
      }

      function dropOnRoot(event) {
        event.preventDefault()
        event.stopPropagation()
        if (drag && drag.kind === 'note') actions.moveNote(drag.id, null, null)
        stopDrag()
      }

      function menuItems() {
        if (!menu) return []
        if (menu.kind === 'folder') {
          return [
            { key: 'new', label: t('action.newPageHere'), icon: h(IconPlus, { size: 14 }), onSelect: () => actions.createPage(menu.item.id) },
            { key: 'rename', label: t('action.rename'), onSelect: () => beginRename('folder', menu.item) },
            { separator: true },
            { key: 'delete', label: t('action.delete'), danger: true, icon: h(IconTrash, { size: 14 }), onSelect: () => actions.deleteFolder(menu.item.id) },
          ]
        }
        return [
          { key: 'rename', label: t('action.rename'), onSelect: () => beginRename('note', menu.item) },
          { key: 'duplicate', label: t('action.duplicate'), onSelect: () => actions.duplicateNote(menu.item.id) },
          menu.item.folderId
            ? { key: 'root', label: t('action.moveRoot'), onSelect: () => actions.moveNote(menu.item.id, null, null) }
            : null,
          { separator: true },
          { key: 'delete', label: t('action.delete'), danger: true, icon: h(IconTrash, { size: 14 }), onSelect: () => actions.deleteNote(menu.item.id) },
        ]
      }

      function renderRename() {
        return h('input', {
          ref: renameRef,
          className: 'nx-rename',
          value: renaming.draft,
          maxLength: renaming.kind === 'folder' ? 80 : 200,
          placeholder: renaming.kind === 'folder' ? t('tree.untitledFolder') : t('tree.untitled'),
          onClick: event => event.stopPropagation(),
          onChange: event => setRenaming(prev => prev ? { ...prev, draft: event.target.value } : prev),
          onBlur: commitRename,
          onKeyDown: event => {
            if (event.key === 'Enter') {
              event.preventDefault()
              commitRename()
            } else if (event.key === 'Escape') {
              event.preventDefault()
              event.stopPropagation()
              setRenaming(null)
            }
          },
        })
      }

      function noteRow(note) {
        const active = note.id === activeId
        const isRenaming = renaming && renaming.kind === 'note' && renaming.id === note.id
        return h('div', {
          key: note.id,
          className: 'nx-row nx-note-row' +
            (active ? ' is-active' : '') +
            (drag && drag.kind === 'note' && drag.id === note.id ? ' is-dragging' : '') +
            (overKey === 'n:' + note.id ? ' is-over' : ''),
          role: 'treeitem',
          'aria-selected': active,
          draggable: !isRenaming,
          onDragStart: event => onNoteDragStart(event, note),
          onDragEnd: stopDrag,
          onDragOver: event => {
            if (!drag || drag.kind !== 'note' || drag.id === note.id) return
            event.preventDefault()
            event.dataTransfer.dropEffect = 'move'
            setOverKey('n:' + note.id)
          },
          onDrop: event => dropOnNote(event, note),
          onClick: () => {
            if (isRenaming) return
            actions.select(note.id)
          },
          onContextMenu: event => openMenu(event, 'note', note),
        },
          h('span', { className: 'nx-row-icon' }, h(IconPage, { size: 14 })),
          isRenaming
            ? renderRename()
            : h('span', { className: 'nx-row-title' }, note.title || t('tree.untitled')),
          h('button', {
            type: 'button',
            className: 'nx-row-menu',
            title: t('action.openMenu'),
            'aria-label': t('action.openMenu'),
            onClick: event => openMenu(event, 'note', note),
          }, h(IconMore, { size: 14 })))
      }

      function folderBlock(entry) {
        const { folder, children } = entry
        const open = !collapsed[folder.id]
        const isRenaming = renaming && renaming.kind === 'folder' && renaming.id === folder.id
        return h('div', { key: folder.id, className: 'nx-folder' },
          h('div', {
            className: 'nx-row nx-folder-row' +
              (overKey === 'f:' + folder.id ? ' is-over' : '') +
              (drag && drag.kind === 'folder' && drag.id === folder.id ? ' is-dragging' : ''),
            role: 'treeitem',
            'aria-expanded': open,
            draggable: !isRenaming,
            onDragStart: event => onFolderDragStart(event, folder),
            onDragEnd: stopDrag,
            onDragOver: event => {
              if (!drag || drag.id === folder.id) return
              event.preventDefault()
              event.dataTransfer.dropEffect = 'move'
              setOverKey('f:' + folder.id)
            },
            onDrop: event => dropOnFolder(event, folder),
            onClick: () => {
              if (!isRenaming) toggleFolder(folder.id)
            },
            onContextMenu: event => openMenu(event, 'folder', folder),
          },
            h('span', { className: 'nx-chevron' + (open ? ' is-open' : '') }, h(IconChevron, { size: 13 })),
            h('span', { className: 'nx-row-icon' }, h(IconFolder, { size: 14 })),
            isRenaming
              ? renderRename()
              : h('span', { className: 'nx-row-title' }, folder.name || t('tree.untitledFolder')),
            h('span', { className: 'nx-row-count' }, children.length || ''),
            h('button', {
              type: 'button',
              className: 'nx-row-menu',
              title: t('action.openMenu'),
              'aria-label': t('action.openMenu'),
              onClick: event => openMenu(event, 'folder', folder),
            }, h(IconMore, { size: 14 }))),
          open && children.length > 0
            ? h('div', { className: 'nx-folder-children' }, children.map(noteRow))
            : null)
      }

      const showSearch = query.trim().length > 0
      let body
      if (showSearch) {
        body = h(Fragment, null,
          h('div', { className: 'nx-tree-head' },
            h('span', null, t('search.results')),
            searching ? h('span', { className: 'nx-tree-note' }, t('search.searching')) : null),
          results === null
            ? h('div', { className: 'nx-tree-empty' }, t('search.searching'))
            : results.length === 0
              ? h('div', { className: 'nx-tree-empty' }, t('search.empty'))
              : results.map(result => h('div', {
                key: result.id,
                className: 'nx-row nx-result-row',
                role: 'button',
                tabIndex: 0,
                onClick: () => onOpenResult(result.id),
                onKeyDown: event => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    onOpenResult(result.id)
                  }
                },
              },
                h('span', { className: 'nx-row-icon' }, h(IconPage, { size: 14 })),
                h('span', { className: 'nx-result-body' },
                  h('span', { className: 'nx-row-title' }, h(Highlight, { text: result.title || t('tree.untitled'), query })),
                  result.snippet ? h('span', { className: 'nx-result-snippet' }, h(Highlight, { text: result.snippet, query })) : null))))
      } else if (notes.length === 0 && folders.length === 0) {
        body = h('div', { className: 'nx-tree-empty' },
          h('div', { className: 'nx-empty-title' }, t('tree.empty')),
          h('div', { className: 'nx-empty-hint' }, t('tree.emptyHint')))
      } else {
        body = h(Fragment, null,
          h('div', { className: 'nx-tree-head' },
            h('span', null, t('tree.pages')),
            h('span', { className: 'nx-tree-note' }, t('tree.count', { n: notes.length }))),
          folderRows.map(folderBlock),
          rootNotes.length ? h('div', { className: 'nx-root-notes' }, rootNotes.map(noteRow)) : null,
          creatingFolder
            ? h('div', { className: 'nx-row nx-folder-row nx-folder-draft' },
              h('span', { className: 'nx-chevron' }, h(IconChevron, { size: 13 })),
              h('span', { className: 'nx-row-icon' }, h(IconFolder, { size: 14 })),
              h('input', {
                ref: folderInputRef,
                className: 'nx-rename',
                value: folderDraft,
                maxLength: 80,
                placeholder: t('tree.untitledFolder'),
                onChange: event => setFolderDraft(event.target.value),
                onBlur: commitNewFolder,
                onKeyDown: event => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    commitNewFolder()
                  } else if (event.key === 'Escape') {
                    event.preventDefault()
                    event.stopPropagation()
                    setCreatingFolder(false)
                    setFolderDraft('')
                  }
                },
              }))
            : null,
          h('div', {
            className: 'nx-root-drop' + (drag && drag.kind === 'note' ? ' is-visible' : '') + (overKey === 'root' ? ' is-over' : ''),
            onDragOver: event => {
              if (!drag || drag.kind !== 'note') return
              event.preventDefault()
              event.dataTransfer.dropEffect = 'move'
              setOverKey('root')
            },
            onDrop: dropOnRoot,
          }, t('tree.rootDrop')))
      }

      return h('aside', { className: 'nx-side', 'aria-label': t('tree.pages') },
        h('div', { className: 'nx-side-head' },
          h('div', { className: 'nx-brand' },
            h('span', { className: 'nx-brand-mark' }, h(NotesIcon, { size: 17 })),
            switcher || h('span', { className: 'nx-brand-text' },
              h('strong', null, t('app.name')),
              h('small', null, t('app.local')))),
          h('button', {
            type: 'button',
            className: 'nx-icon-btn nx-side-collapse',
            title: isNarrow ? t('action.close') : t('action.collapseSidebar'),
            'aria-label': isNarrow ? t('action.close') : t('action.collapseSidebar'),
            onClick: onClose,
          }, h(IconPanelLeft, { size: 17 }))),
        h('div', { className: 'nx-search' },
          h(IconSearch, { size: 14 }),
          h('input', {
            ref: searchInputRef,
            type: 'search',
            value: query,
            placeholder: t('search.placeholder'),
            'aria-label': t('search.hint'),
            onChange: event => onQueryChange(event.target.value),
            onKeyDown: event => {
              if (event.key === 'Escape') {
                onQueryChange('')
                event.currentTarget.blur()
              }
            },
          }),
          h('kbd', null, '⌘P')),
        h('div', { className: 'nx-newrow' },
          h('button', {
            type: 'button',
            className: 'nx-newpage',
            onClick: () => actions.createPage(),
          }, h(IconPlus, { size: 15 }), h('span', null, t('action.newPage'))),
          h('button', {
            type: 'button',
            className: 'nx-icon-btn',
            title: t('action.newFolder'),
            'aria-label': t('action.newFolder'),
            onClick: () => {
              folderCommittedRef.current = false
              setCreatingFolder(true)
              setFolderDraft('')
              onQueryChange('')
            },
          }, h(IconFolderPlus, { size: 16 }))),
        h('div', { className: 'nx-tree-scroll' }, body),
        h('div', { className: 'nx-side-foot', title: dataDir || '' },
          h('span', null, t('tree.count', { n: notes.length })),
          h('span', { className: 'nx-foot-divider' }, '·'),
          h('span', null, t('tree.local'))),
        menu ? h(FloatMenu, { x: menu.x, y: menu.y, items: menuItems(), onClose: () => setMenu(null) }) : null)
    }

    // ===== editor chrome =====
    function Toolbar({ t, onFormat, hint, rich }) {
      const buttons = [
        { action: 'h1', label: 'H1', title: 'toolbar.h1', className: 'is-text' },
        { action: 'h2', label: 'H2', title: 'toolbar.h2', className: 'is-text' },
        { separator: true },
        { action: 'bold', label: 'B', title: 'toolbar.bold', className: 'is-bold' },
        { action: 'italic', label: 'I', title: 'toolbar.italic', className: 'is-italic' },
        { action: 'strike', label: 'S', title: 'toolbar.strike', className: 'is-strike' },
        { action: 'code', label: '</>', title: 'toolbar.code', className: 'is-mono' },
        { action: 'link', label: '↗', title: 'toolbar.link', className: 'is-text' },
        { separator: true },
        { action: 'quote', label: '”', title: 'toolbar.quote', className: 'is-text' },
        { action: 'ul', label: '•', title: 'toolbar.ul', className: 'is-text' },
        { action: 'ol', label: '1.', title: 'toolbar.ol', className: 'is-text' },
        { action: 'task', label: '☑', title: 'toolbar.task', className: 'is-text' },
        { action: 'codeblock', label: '⌘', title: 'toolbar.codeblock', className: 'is-mono' },
        ...(rich ? [
          { separator: true },
          { action: 'image', icon: h(IconImage, { size: 15 }), title: 'toolbar.image', className: '' },
          { action: 'table', icon: h(IconTable, { size: 15 }), title: 'toolbar.table', className: '' },
        ] : []),
      ]
      return h('div', { className: 'nx-toolbar', role: 'toolbar' },
        buttons.map((button, index) => button.separator
          ? h('span', { key: 'sep-' + index, className: 'nx-toolbar-sep' })
          : h('button', {
            key: button.action,
            type: 'button',
            className: 'nx-tool-btn ' + button.className,
            title: t(button.title),
            'aria-label': t(button.title),
            onMouseDown: event => event.preventDefault(),
            onClick: () => onFormat(button.action),
          }, button.icon || button.label)),
        hint ? h('span', { className: 'nx-toolbar-hint' }, hint) : null)
    }

    function Outline({ t, headings, active, onJump, onHide }) {
      return h('aside', { className: 'nx-outline', 'aria-label': t('outline.title') },
        h('div', { className: 'nx-outline-head' },
          h('span', { className: 'nx-outline-title' }, t('outline.title')),
          h('button', {
            type: 'button',
            className: 'nx-outline-hide',
            title: t('action.hideOutline'),
            'aria-label': t('action.hideOutline'),
            onClick: onHide,
          }, h(IconChevron, { size: 13 }))),
        headings.length === 0
          ? h('div', { className: 'nx-outline-empty' }, t('outline.empty'))
          : h('div', { className: 'nx-outline-list' }, headings.map((heading, index) => h('button', {
            key: heading.id || 'outline-' + index,
            type: 'button',
            className: 'nx-outline-item' + (index === active ? ' is-active' : ''),
            style: { paddingLeft: 10 + Math.min(heading.level - 1, 4) * 12 },
            title: heading.text,
            onClick: () => onJump(index),
          }, heading.text))))
    }

    // ===== rich editor =====
    function RichNotice({ title, body, tone, actions }) {
      return h('div', { className: 'nx-rich-notice is-' + (tone || 'info'), role: 'status' },
        h('div', { className: 'nx-rich-notice-body' },
          h('strong', null, title),
          body ? h('span', null, body) : null),
        actions && actions.length
          ? h('div', { className: 'nx-rich-notice-actions' }, actions.map(action => h('button', {
            key: action.key || action.label,
            type: 'button',
            className: 'nx-btn' + (action.primary ? ' is-primary' : ''),
            onClick: action.onClick,
          }, action.label)))
          : null)
    }

    function RichEditor({
      t, chunk, hostRef, markdown, placeholder,
      onContentChange, onHeadings, onReady, onSerializeError,
    }) {
      const apiRef = useRef(null)
      const lastEmitRef = useRef(null)
      const handlersRef = useRef(null)
      handlersRef.current = { onContentChange, onHeadings, onReady, onSerializeError }
      const [createError, setCreateError] = useState(null)

      useEffect(() => {
        const host = hostRef.current
        if (!host || !chunk) return undefined
        let api = null
        try {
          api = chunk.createRichEditor({
            element: host,
            markdown,
            placeholder,
            onUpdate: value => {
              lastEmitRef.current = value
              handlersRef.current.onContentChange(value)
            },
            onHeadings: list => handlersRef.current.onHeadings(list),
            onSerializeError: detail => handlersRef.current.onSerializeError(detail),
          })
        } catch (error) {
          handlersRef.current.onSerializeError({ create: true, error })
          setCreateError(String(error && error.message ? error.message : error))
          return undefined
        }
        apiRef.current = api
        lastEmitRef.current = markdown
        handlersRef.current.onReady(api)
        handlersRef.current.onHeadings(api.getHeadings())
        return () => {
          if (apiRef.current === api) apiRef.current = null
          handlersRef.current.onReady(null)
          api.destroy()
        }
      }, [chunk])

      useEffect(() => {
        const api = apiRef.current
        if (!api) return
        if (markdown === lastEmitRef.current) return
        api.setMarkdown(markdown)
        lastEmitRef.current = markdown
      }, [markdown])

      function onHostClick(event) {
        if (event.target !== hostRef.current) return
        const api = apiRef.current
        if (api) api.focus('end')
      }

      if (createError) {
        return h('div', { className: 'nx-rich-loading' }, h('span', null, createError))
      }
      return h('div', {
        className: 'nx-rich',
        ref: hostRef,
        onClick: onHostClick,
        'aria-label': t('mode.rich'),
      })
    }

    // ===== page =====
    function NotesPage({ t, switcher }) {
      const [data, setData] = useState(null)
      const [loading, setLoading] = useState(true)
      const [bootError, setBootError] = useState(null)
      const [activeId, setActiveId] = useState(null)
      const [note, setNote] = useState(null)
      const [noteLoading, setNoteLoading] = useState(false)
      const [noteError, setNoteError] = useState(null)
      const [mode, setMode] = useState(() => {
        const saved = readStorage(LS.mode, 'rich')
        if (MODES.includes(saved)) return saved
        return 'rich'
      })
      const [saveStatus, setSaveStatus] = useState('saved')
      const [saveError, setSaveError] = useState(null)
      const [query, setQuery] = useState('')
      const [searching, setSearching] = useState(false)
      const [results, setResults] = useState(null)
      const [confirm, setConfirm] = useState(null)
      const [confirmBusy, setConfirmBusy] = useState(false)
      const [toast, setToast] = useState(null)
      const [sideOpen, setSideOpen] = useState(false)
      const [previewContent, setPreviewContent] = useState('')
      const [activeHeading, setActiveHeading] = useState(0)
      const [moreMenu, setMoreMenu] = useState(null)
      const [navCollapsed, setNavCollapsed] = useState(() => readStorage(LS.nav, 'open') === 'closed')
      const [outlineOpen, setOutlineOpen] = useState(() => readStorage(LS.outline, 'open') !== 'closed')
      const [blockEdit, setBlockEdit] = useState(null)
      const [richChunk, setRichChunk] = useState(null)
      const [richStatus, setRichStatus] = useState('idle')
      const [richError, setRichError] = useState(null)
      const [richInspection, setRichInspection] = useState(null)
      const [richHeadings, setRichHeadings] = useState([])
      const [richSerializeError, setRichSerializeError] = useState(null)
      const [richRetry, setRichRetry] = useState(0)
      const narrow = useIsNarrow()

      const editorRef = useRef(null)
      const noteRef = useRef(null)
      const richHostRef = useRef(null)
      const richApiRef = useRef(null)
      const richSeqRef = useRef(0)
      const richBackedUpRef = useRef(new Set())
      const previewRef = useRef(null)
      const titleRef = useRef(null)
      const searchRef = useRef(null)
      const pendingRef = useRef(null)
      const timerRef = useRef(null)
      const savingRef = useRef(null)
      const focusTitleRef = useRef(false)
      const searchSeqRef = useRef(0)
      const loadSeqRef = useRef(0)
      const toastSeqRef = useRef(0)
      const blockEditorRef = useRef(null)
      const editRef = useRef(null)

      const folders = data ? data.folders : []
      const notes = data ? data.notes : []

      const displayNotes = useMemo(() => {
        if (!note) return notes
        return notes.map(item => item.id === note.id
          ? { ...item, title: note.title, folderId: note.folderId, updatedAt: note.updatedAt || item.updatedAt }
          : item)
      }, [notes, note])

      const displayFolders = folders
      const activeFolder = note && note.folderId
        ? displayFolders.find(folder => folder.id === note.folderId)
        : null

      const renderSource = blockEdit && note ? note.content : previewContent
      const rendered = useMemo(() => renderMarkdown(h, React, renderSource, t), [renderSource, t])
      const richInspect = richInspection && note && richInspection.noteId === note.id ? richInspection : null
      const richLoading = mode === 'rich' && (
        richStatus === 'idle' ||
        richStatus === 'loading' ||
        (richStatus === 'ready' && richInspect === null)
      )
      const richActive = mode === 'rich' && richStatus === 'ready' && richInspect !== null && richInspect.compatible
      const richFallback = mode === 'rich' && !richLoading && !richActive
      const richProtected = richInspect !== null && !richInspect.compatible
      const blockEditable = mode === 'rich' && !richActive && !richLoading
      const outlineHeadings = richActive ? richHeadings : rendered.headings
      const outlineAvailable = mode !== 'edit' && outlineHeadings.length > 0
      const showOutline = outlineAvailable && outlineOpen

      function showToast(text) {
        toastSeqRef.current += 1
        setToast({ id: toastSeqRef.current, text })
      }

      function applyState(next) {
        if (!next) return
        setData(prev => ({
          folders: next.folders,
          notes: next.notes,
          dataDir: next.dataDir || (prev && prev.dataDir) || '',
        }))
      }

      async function loadState() {
        setLoading(true)
        setBootError(null)
        try {
          const payload = await api.state()
          setData({ folders: payload.folders, notes: payload.notes, dataDir: payload.dataDir || '' })
          setActiveId(prev => {
            if (prev && payload.notes.some(item => item.id === prev)) return prev
            const stored = readStorage(LS.last, '')
            if (stored && payload.notes.some(item => item.id === stored)) return stored
            return payload.notes.length ? payload.notes[0].id : null
          })
        } catch (error) {
          setBootError(String(error && error.message ? error.message : error))
        } finally {
          setLoading(false)
        }
      }

      useEffect(() => {
        void loadState()
      }, [])

      useEffect(() => {
        if (!activeId) {
          setNote(null)
          setNoteError(null)
          setNoteLoading(false)
          return
        }
        const seq = ++loadSeqRef.current
        setNote(null)
        setNoteLoading(true)
        setNoteError(null)
        api.read(activeId).then(payload => {
          if (seq !== loadSeqRef.current) return
          const next = { ...payload.note, content: payload.content }
          setNote(next)
          setPreviewContent(payload.content)
          setActiveHeading(0)
          setSaveStatus('saved')
          setSaveError(null)
          setNoteLoading(false)
          writeStorage(LS.last, activeId)
          if (focusTitleRef.current) {
            focusTitleRef.current = false
            setTimeout(() => {
              if (titleRef.current) {
                titleRef.current.focus()
                titleRef.current.select()
              }
            }, 30)
          }
        }, error => {
          if (seq !== loadSeqRef.current) return
          setNote(null)
          setNoteLoading(false)
          setNoteError(String(error && error.message ? error.message : error))
        })
      }, [activeId])

      useEffect(() => {
        if (!note) return
        const timer = setTimeout(() => setPreviewContent(note.content), 160)
        return () => clearTimeout(timer)
      }, [note && note.content, note && note.id])

      useEffect(() => {
        writeStorage(LS.mode, mode)
      }, [mode])

      useEffect(() => {
        if (mode !== 'rich' || !note) return undefined
        const seq = ++richSeqRef.current
        setRichStatus('loading')
        setRichError(null)
        setRichInspection(null)
        setRichHeadings([])
        setRichSerializeError(null)
        setPreviewContent(note.content)
        loadRichChunk()
          .then(chunk => {
            if (seq !== richSeqRef.current) return null
            const inspection = chunk.inspectMarkdown(note.content)
            if (seq !== richSeqRef.current) return null
            setRichChunk(chunk)
            setRichInspection({ ...inspection, noteId: note.id })
            setRichHeadings(inspection.compatible ? inspection.headings : [])
            setRichStatus('ready')
            return null
          })
          .catch(error => {
            if (seq !== richSeqRef.current) return
            setRichStatus('error')
            setRichError(String(error && error.message ? error.message : error))
          })
        return () => {
          richSeqRef.current += 1
        }
      }, [mode, note && note.id, richRetry])

      function retryRich() {
        resetRichChunk()
        setRichRetry(value => value + 1)
      }

      async function switchMode(next) {
        if (next === mode) return
        if (richSerializeError !== null) {
          const leave = typeof window.confirm !== 'function' || window.confirm(t('rich.serializeLeave'))
          if (!leave) return
        }
        let latestContent = noteRef.current ? noteRef.current.content : ''
        if (richActive && richApiRef.current) {
          latestContent = richApiRef.current.getMarkdown()
          richApiRef.current.flush()
          await flush()
        }
        setRichSerializeError(null)
        setActiveHeading(0)
        setPreviewContent(latestContent)
        setMode(next)
      }

      useEffect(() => {
        writeStorage(LS.outline, outlineOpen ? 'open' : 'closed')
      }, [outlineOpen])

      useEffect(() => {
        editRef.current = null
        setBlockEdit(null)
      }, [activeId])

      useEffect(() => {
        if (blockEditable) return
        editRef.current = null
        setBlockEdit(null)
      }, [blockEditable])

      useEffect(() => {
        if (!blockEdit) return
        const el = blockEditorRef.current
        if (!el) return
        el.focus()
        try {
          const end = el.value.length
          el.setSelectionRange(end, end)
        } catch {
          /* selection is best-effort */
        }
      }, [blockEdit && blockEdit.start])

      useEffect(() => {
        const el = blockEditorRef.current
        if (!el) return
        el.style.height = 'auto'
        el.style.height = el.scrollHeight + 'px'
      }, [blockEdit && blockEdit.draft])

      useEffect(() => {
        if (!narrow) setSideOpen(false)
      }, [narrow])

      function persistNav(open) {
        writeStorage(LS.nav, open ? 'open' : 'closed')
      }

      function openNav() {
        if (narrow) {
          setSideOpen(true)
          return
        }
        setNavCollapsed(false)
        persistNav(true)
      }

      function closeNav() {
        if (narrow) {
          setSideOpen(false)
          return
        }
        setNavCollapsed(true)
        persistNav(false)
      }

      function toggleNav() {
        if (narrow) {
          setSideOpen(value => !value)
          return
        }
        const next = !navCollapsed
        setNavCollapsed(next)
        persistNav(!next)
      }

      useEffect(() => {
        if (!toast) return
        const timer = setTimeout(() => setToast(null), 4200)
        return () => clearTimeout(timer)
      }, [toast])

      useEffect(() => {
        noteRef.current = note
      }, [note])

      useEffect(() => {
        const el = titleRef.current
        if (!el) return
        el.style.height = 'auto'
        el.style.height = Math.min(el.scrollHeight, 200) + 'px'
      }, [note && note.title, note && note.id])

      useEffect(() => {
        const q = query.trim()
        if (!q) {
          searchSeqRef.current += 1
          setResults(null)
          setSearching(false)
          return
        }
        const seq = ++searchSeqRef.current
        setSearching(true)
        const timer = setTimeout(() => {
          api.search(q).then(payload => {
            if (seq !== searchSeqRef.current) return
            setResults(payload.results)
            setSearching(false)
          }, error => {
            if (seq !== searchSeqRef.current) return
            setResults([])
            setSearching(false)
            showToast(t('error.search', { error: String(error && error.message ? error.message : error) }))
          })
        }, 180)
        return () => clearTimeout(timer)
      }, [query])

      useEffect(() => {
        if (mode === 'edit') return undefined
        const container = richActive ? richHostRef.current : previewRef.current
        if (!container) return undefined
        let frame = 0
        const update = () => {
          frame = 0
          if (richActive) {
            const api = richApiRef.current
            if (!api) return
            const index = api.getActiveHeadingIndex(container.getBoundingClientRect().top + 40)
            setActiveHeading(prev => prev === index ? prev : index)
            return
          }
          const nodes = container.querySelectorAll('[data-h]')
          if (!nodes.length) return
          const top = container.getBoundingClientRect().top + 40
          let current = 0
          for (const node of nodes) {
            if (node.getBoundingClientRect().top <= top) current = Number(node.dataset.h)
            else break
          }
          setActiveHeading(prev => prev === current ? prev : current)
        }
        const onScroll = () => {
          if (!frame) frame = requestAnimationFrame(update)
        }
        container.addEventListener('scroll', onScroll, { passive: true })
        update()
        return () => {
          container.removeEventListener('scroll', onScroll)
          if (frame) cancelAnimationFrame(frame)
        }
      }, [mode, richActive, previewContent, richHeadings.length])

      useEffect(() => {
        const onVisibility = () => {
          if (document.visibilityState !== 'hidden') return
          if (richActive && richApiRef.current) richApiRef.current.flush()
          if (pendingRef.current) void pump()
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
      }, [richActive])

      useEffect(() => () => {
        if (timerRef.current) clearTimeout(timerRef.current)
        if (richApiRef.current) richApiRef.current.flush()
        const snapshot = pendingRef.current
        if (!snapshot) return
        try {
          fetch(apiUrl('/action'), {
            method: 'POST',
            credentials: 'same-origin',
            keepalive: true,
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ action: 'saveNote', ...snapshot }),
          }).catch(() => {})
        } catch {
          /* unmount is best-effort */
        }
      }, [])

      function scheduleSave(nextNote, options = {}) {
        if (!nextNote) return
        pendingRef.current = {
          id: nextNote.id,
          title: nextNote.title,
          content: nextNote.content,
          ...(options.backup ? { backup: true } : {}),
        }
        setSaveStatus('dirty')
        if (timerRef.current) clearTimeout(timerRef.current)
        timerRef.current = setTimeout(() => {
          timerRef.current = null
          void pump()
        }, 550)
      }

      async function pump() {
        if (savingRef.current) return savingRef.current
        const run = (async () => {
          while (pendingRef.current) {
            const snapshot = pendingRef.current
            pendingRef.current = null
            setSaveStatus('saving')
            try {
              const payload = await api.action('saveNote', snapshot)
              setData(prev => prev ? {
                ...prev,
                notes: prev.notes.map(item => item.id === snapshot.id
                  ? {
                    ...item,
                    title: payload.note.title,
                    updatedAt: payload.note.updatedAt,
                  }
                  : item),
              } : prev)
              setNote(prev => prev && prev.id === snapshot.id
                ? { ...prev, updatedAt: payload.note.updatedAt }
                : prev)
              if (snapshot.backup) richBackedUpRef.current.add(snapshot.id)
              setSaveError(null)
            } catch (error) {
              pendingRef.current = pendingRef.current || snapshot
              const message = String(error && error.message ? error.message : error)
              setSaveStatus('error')
              setSaveError(message)
              showToast(t('error.saveToast', { error: message }))
              return
            }
          }
          setSaveStatus('saved')
        })()
        savingRef.current = run
        try {
          await run
        } finally {
          savingRef.current = null
          if (pendingRef.current) void pump()
        }
        return run
      }

      async function flush() {
        if (timerRef.current) {
          clearTimeout(timerRef.current)
          timerRef.current = null
        }
        if (pendingRef.current) await pump()
        else if (savingRef.current) await savingRef.current
      }

      function updateContent(content) {
        if (!note) return
        const next = { ...note, content }
        setNote(next)
        scheduleSave(next)
      }

      function updateRichContent(markdown) {
        if (!note) return
        setRichSerializeError(null)
        const next = { ...note, content: markdown }
        setNote(next)
        scheduleSave(next, { backup: !richBackedUpRef.current.has(note.id) })
      }

      function handleRichSerializeError(detail) {
        if (detail && detail.create) {
          setRichStatus('error')
          setRichError(String(detail.error && detail.error.message ? detail.error.message : detail.error || 'editor failed'))
          return
        }
        setRichSerializeError(detail && typeof detail.markdown === 'string' ? detail.markdown : '')
      }

      function updateTitle(title) {
        if (!note) return
        const next = { ...note, title }
        setNote(next)
        scheduleSave(next)
      }

      function beginBlockEdit(start) {
        if (!note) return
        const source = splitLines(note.content)
        const current = previewContent === note.content
          ? rendered
          : renderMarkdown(h, React, note.content, t)
        const block = current.blocks.find(item => item.start === start)
        if (!block) return
        const original = source.slice(block.start, block.end).join('\n')
        const edit = { start: block.start, end: block.end, draft: original, original, live: note.content }
        editRef.current = edit
        setBlockEdit(edit)
      }

      function updateBlockDraft(draft) {
        const edit = editRef.current
        if (!edit || !note) return
        const live = spliceLineRange(note.content, edit.start, splitLines(edit.draft).length, draft)
        const nextEdit = { ...edit, draft, live }
        editRef.current = nextEdit
        setBlockEdit(nextEdit)
        const next = { ...note, content: live }
        setNote(next)
        scheduleSave(next)
      }

      function endBlockEdit() {
        const edit = editRef.current
        if (!edit) return
        editRef.current = null
        setPreviewContent(edit.live)
        setBlockEdit(null)
      }

      function cancelBlockEdit() {
        const edit = editRef.current
        if (!edit || !note) return
        editRef.current = null
        const restored = spliceLineRange(note.content, edit.start, splitLines(edit.draft).length, edit.original)
        const next = { ...note, content: restored }
        setNote(next)
        scheduleSave(next)
        setPreviewContent(restored)
        setBlockEdit(null)
      }

      async function selectNote(id) {
        setSideOpen(false)
        if (!id || id === activeId) return
        await flush()
        setActiveId(id)
      }

      async function createPage(folderId) {
        const target = folderId === undefined ? (note && note.folderId ? note.folderId : null) : folderId
        setMoreMenu(null)
        setQuery('')
        await flush()
        try {
          const payload = await api.action('createNote', { folderId: target })
          applyState(payload.state)
          focusTitleRef.current = true
          setActiveId(payload.note.id)
          setSideOpen(false)
        } catch (error) {
          showToast(t('error.action') + '：' + String(error && error.message ? error.message : error))
        }
      }

      async function createFolder(name) {
        try {
          const payload = await api.action('createFolder', { name })
          applyState(payload.state)
        } catch (error) {
          showToast(t('error.action') + '：' + String(error && error.message ? error.message : error))
        }
      }

      async function renameNote(id, title) {
        await flush()
        try {
          const payload = await api.action('rename', { id, title })
          applyState(payload.state)
          setNote(prev => prev && prev.id === id ? { ...prev, title: payload.note.title } : prev)
        } catch (error) {
          showToast(t('error.action') + '：' + String(error && error.message ? error.message : error))
        }
      }

      async function renameFolder(id, name) {
        try {
          const payload = await api.action('rename', { id, title: name })
          applyState(payload.state)
        } catch (error) {
          showToast(t('error.action') + '：' + String(error && error.message ? error.message : error))
        }
      }

      function askDeleteNote(id) {
        const target = displayNotes.find(item => item.id === id)
        setMoreMenu(null)
        setConfirm({
          kind: 'note',
          id,
          title: (target && target.title) || t('tree.untitled'),
          count: 0,
        })
      }

      function askDeleteFolder(id) {
        const folder = folders.find(item => item.id === id)
        setConfirm({
          kind: 'folder',
          id,
          title: (folder && folder.name) || t('tree.untitledFolder'),
          count: notes.filter(item => item.folderId === id).length,
        })
      }

      async function runDelete() {
        if (!confirm || confirmBusy) return
        setConfirmBusy(true)
        await flush()
        try {
          const payload = await api.action(
            confirm.kind === 'folder' ? 'deleteFolder' : 'deleteNote',
            { id: confirm.id },
          )
          const removed = confirm.kind === 'folder'
            ? (payload.removedNotes || [])
            : [confirm.id]
          if (note && removed.includes(note.id)) {
            setNote(null)
            setActiveId(payload.state.notes.length ? payload.state.notes[0].id : null)
          }
          applyState(payload.state)
          setConfirm(null)
        } catch (error) {
          showToast(t('error.action') + '：' + String(error && error.message ? error.message : error))
        } finally {
          setConfirmBusy(false)
        }
      }

      async function duplicateNote(id) {
        await flush()
        try {
          const payload = await api.action('duplicateNote', { id })
          applyState(payload.state)
          setActiveId(payload.note.id)
        } catch (error) {
          showToast(t('error.action') + '：' + String(error && error.message ? error.message : error))
        }
      }

      async function moveNote(id, folderId, beforeId) {
        try {
          const payload = await api.action('moveNote', { id, folderId, beforeId: beforeId || null })
          applyState(payload.state)
          setNote(prev => prev && prev.id === id ? { ...prev, folderId } : prev)
        } catch (error) {
          showToast(t('error.action') + '：' + String(error && error.message ? error.message : error))
        }
      }

      async function reorderFolders(ids) {
        try {
          const payload = await api.action('reorderFolders', { ids })
          applyState(payload.state)
        } catch (error) {
          showToast(t('error.action') + '：' + String(error && error.message ? error.message : error))
        }
      }

      function exportNote() {
        if (!note) return
        setMoreMenu(null)
        const title = (note.title || t('tree.untitled')).replace(/[\\/:*?"<>|]+/g, '-').slice(0, 80)
        const body = note.content || ''
        const text = body.trimStart().startsWith('# ')
          ? body
          : `# ${note.title || t('tree.untitled')}\n\n${body}`
        const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' })
        const url = URL.createObjectURL(blob)
        const anchor = document.createElement('a')
        anchor.href = url
        anchor.download = `${title || 'note'}.md`
        document.body.appendChild(anchor)
        anchor.click()
        anchor.remove()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
      }

      function restoreSelection(start, end) {
        requestAnimationFrame(() => {
          const el = editorRef.current
          if (!el) return
          el.focus()
          try {
            el.setSelectionRange(start, end)
          } catch {
            /* textarea may be hidden */
          }
        })
      }

      function replaceContent(value, start, end) {
        if (!note) return
        const next = { ...note, content: value }
        setNote(next)
        scheduleSave(next)
        restoreSelection(start, end)
      }

      function formatTarget() {
        const blockEl = blockEditorRef.current
        if (blockEdit && blockEl && document.activeElement === blockEl) {
          return {
            value: blockEdit.draft,
            start: blockEl.selectionStart,
            end: blockEl.selectionEnd,
            apply: (next, rangeStart, rangeEnd) => {
              updateBlockDraft(next)
              requestAnimationFrame(() => {
                const node = blockEditorRef.current
                if (!node) return
                node.focus()
                try {
                  node.setSelectionRange(rangeStart, rangeEnd)
                } catch {
                  /* the block editor may have closed */
                }
              })
            },
          }
        }
        const el = editorRef.current
        if (!el || !note) return null
        return {
          value: note.content,
          start: el.selectionStart,
          end: el.selectionEnd,
          apply: (next, rangeStart, rangeEnd) => replaceContent(next, rangeStart, rangeEnd),
        }
      }

      function wrapSelection(before, after) {
        const target = formatTarget()
        if (!target) return
        const { start, end, value } = target
        const selected = value.slice(start, end)
        if (selected) {
          const next = value.slice(0, start) + before + selected + after + value.slice(end)
          target.apply(next, start + before.length, start + before.length + selected.length)
        } else {
          const next = value.slice(0, start) + before + after + value.slice(end)
          target.apply(next, start + before.length, start + before.length)
        }
      }

      function prefixSelection(kind) {
        const target = formatTarget()
        if (!target) return
        const { value, start, end } = target
        const from = value.lastIndexOf('\n', Math.max(0, start - 1)) + 1
        const lineEnd = value.indexOf('\n', end)
        const to = lineEnd < 0 ? value.length : lineEnd
        const block = value.slice(from, to)
        const lines = block.split('\n')
        const strip = /^\s*(?:#{1,6}\s+|>\s?|[-*+]\s+\[[ xX]\]\s+|[-*+]\s+|\d+[.)]\s+)/
        const patterns = {
          h1: /^#{1}\s+/,
          h2: /^#{2}\s+/,
          quote: /^>\s?/,
          ul: /^[-*+]\s+/,
          task: /^[-*+]\s+\[[ xX]\]\s+/,
          ol: /^\d+[.)]\s+/,
        }
        const filled = lines.filter(line => line.trim())
        const already = filled.length > 0 && filled.every(line => patterns[kind].test(line))
        const mapped = lines.map((line, index) => {
          if (already) return line.replace(patterns[kind], '')
          const text = line.replace(strip, '')
          if (kind === 'h1') return '# ' + text
          if (kind === 'h2') return '## ' + text
          if (kind === 'quote') return '> ' + text
          if (kind === 'ul') return '- ' + text
          if (kind === 'task') return '- [ ] ' + text
          return `${index + 1}. ${text}`
        })
        const nextBlock = mapped.join('\n')
        target.apply(value.slice(0, from) + nextBlock + value.slice(to), from, from + nextBlock.length)
      }

      function insertCodeBlock() {
        const target = formatTarget()
        if (!target) return
        const { start, end, value } = target
        const selected = value.slice(start, end)
        const prefix = (start === 0 || value[start - 1] === '\n') ? '' : '\n'
        const suffix = (end >= value.length || value[end] === '\n') ? '' : '\n'
        const block = prefix + '```\n' + selected + '\n```' + suffix
        const next = value.slice(0, start) + block + value.slice(end)
        const contentStart = start + prefix.length + 4
        target.apply(next, contentStart, contentStart + selected.length)
      }

      function insertLink() {
        const target = formatTarget()
        if (!target) return
        const { start, end, value } = target
        const label = value.slice(start, end) || t('toolbar.linkText')
        const inserted = `[${label}](https://)`
        const next = value.slice(0, start) + inserted + value.slice(end)
        const urlStart = start + label.length + 3
        target.apply(next, urlStart, urlStart + 8)
      }

      function richFormat(action) {
        const api = richApiRef.current
        if (!api) return
        if (action === 'link') {
          const current = api.getLinkHref()
          const value = window.prompt(t('rich.linkPrompt'), current || 'https://')
          if (value === null) return
          const url = String(value).trim()
          if (!url) {
            api.unsetLink()
            return
          }
          const safe = safeLinkUrl(url)
          if (!safe) {
            showToast(t('error.link'))
            return
          }
          api.setLink(safe)
          return
        }
        if (action === 'image') {
          const value = window.prompt(t('rich.imagePrompt'), 'https://')
          if (value === null) return
          const src = safeImageUrl(String(value).trim())
          if (!src) {
            showToast(t('error.image'))
            return
          }
          const alt = window.prompt(t('rich.imageAltPrompt'), '')
          api.insertImage(src, alt || '')
          return
        }
        if (action === 'table') {
          api.insertTable()
          return
        }
        api.format(action)
      }

      function onFormat(action) {
        if (richActive) {
          richFormat(action)
          return
        }
        if (action === 'bold') return wrapSelection('**', '**')
        if (action === 'italic') return wrapSelection('*', '*')
        if (action === 'strike') return wrapSelection('~~', '~~')
        if (action === 'code') return wrapSelection('`', '`')
        if (action === 'link') return insertLink()
        if (action === 'codeblock') return insertCodeBlock()
        if (action === 'h1' || action === 'h2' || action === 'quote' || action === 'ul' || action === 'ol' || action === 'task') {
          return prefixSelection(action)
        }
      }

      function onEditorKeyDown(event) {
        if (event.key === 'Tab') {
          event.preventDefault()
          const el = event.currentTarget
          const start = el.selectionStart
          const end = el.selectionEnd
          const value = note ? note.content : ''
          const next = value.slice(0, start) + '  ' + value.slice(end)
          replaceContent(next, start + 2, start + 2)
          return
        }
        const mod = event.metaKey || event.ctrlKey
        if (!mod) return
        const key = String(event.key || '').toLowerCase()
        if (key === 's') {
          event.preventDefault()
          void flush()
          return
        }
        if (event.altKey) return
        if (key === 'b') {
          event.preventDefault()
          onFormat('bold')
        } else if (key === 'i') {
          event.preventDefault()
          onFormat('italic')
        } else if (key === 'k') {
          event.preventDefault()
          onFormat('link')
        }
      }

      useEffect(() => {
        const onKey = event => {
          const mod = event.metaKey || event.ctrlKey
          if (!mod) return
          const key = String(event.key || '').toLowerCase()
          if (key === 's') {
            event.preventDefault()
            if (richActive && richApiRef.current) richApiRef.current.flush()
            void flush()
          } else if (key === 'p' && !event.altKey) {
            event.preventDefault()
            openNav()
            setTimeout(() => {
              if (searchRef.current) searchRef.current.focus()
            }, 60)
          } else if (key === '\\') {
            event.preventDefault()
            toggleNav()
          } else if (key === 'n' && event.altKey) {
            event.preventDefault()
            void createPage()
          } else if (key === 'k' && richActive) {
            event.preventDefault()
            richFormat('link')
          }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      })

      function jumpToHeading(index) {
        if (richActive) {
          if (richApiRef.current) richApiRef.current.scrollToHeading(index)
          setActiveHeading(index)
          return
        }
        const container = previewRef.current
        if (!container) return
        const node = container.querySelector(`[data-h="${index}"]`)
        if (node) node.scrollIntoView({ block: 'start', behavior: 'smooth' })
      }

      function onPreviewClick(event) {
        if (!blockEditable || !note) return
        const target = event.target
        if (!target || !target.closest) return
        const task = target.closest('input[data-line]')
        if (task) {
          event.preventDefault()
          if (previewContent !== note.content) {
            setPreviewContent(note.content)
            return
          }
          const next = toggleTaskLine(note.content, Number(task.dataset.line))
          if (next !== null) {
            updateContent(next)
            setPreviewContent(next)
          }
          return
        }
        if (target.closest('a,button,input,label,textarea,select')) return
        try {
          if (String(window.getSelection() || '')) return
        } catch {
          /* a denied selection must not block editing */
        }
        const blockEl = target.closest('[data-b]')
        if (!blockEl) return
        beginBlockEdit(Number(blockEl.dataset.b))
      }

      function renderBlockEditor() {
        if (!blockEdit) return null
        return h('div', { key: 'nx-blockedit', className: 'nx-blockedit' },
          h('textarea', {
            ref: blockEditorRef,
            className: 'nx-blockedit-area',
            value: blockEdit.draft,
            rows: Math.max(1, Math.min(40, splitLines(blockEdit.draft).length)),
            spellCheck: false,
            'aria-label': t('editor.block'),
            onChange: event => updateBlockDraft(event.target.value),
            onBlur: endBlockEdit,
            onKeyDown: event => {
              if (event.key === 'Escape') {
                event.preventDefault()
                event.stopPropagation()
                cancelBlockEdit()
                return
              }
              if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
                event.preventDefault()
                endBlockEdit()
                return
              }
              if (event.key === 'Tab') {
                event.preventDefault()
                const el = event.currentTarget
                const start = el.selectionStart
                const end = el.selectionEnd
                const next = blockEdit.draft.slice(0, start) + '  ' + blockEdit.draft.slice(end)
                updateBlockDraft(next)
                requestAnimationFrame(() => {
                  const node = blockEditorRef.current
                  if (!node) return
                  node.focus()
                  try {
                    node.setSelectionRange(start + 2, start + 2)
                  } catch {
                    /* the block editor may have closed */
                  }
                })
                return
              }
              const mod = event.metaKey || event.ctrlKey
              if (!mod || event.altKey) return
              const key = String(event.key || '').toLowerCase()
              if (key === 'b' || key === 'i' || key === 'k') {
                event.preventDefault()
                onFormat(key === 'b' ? 'bold' : key === 'i' ? 'italic' : 'link')
              }
            },
          }),
          h('div', { className: 'nx-blockedit-hint' }, t('editor.blockHint')))
      }

      function renderPreviewBody() {
        if (!blockEdit) {
          return rendered.nodes.length
            ? rendered.nodes
            : h('p', { className: 'nx-md-empty' }, t('note.placeholder'))
        }
        const start = blockEdit.start
        const end = start + splitLines(blockEdit.draft).length
        const out = []
        let placed = false
        rendered.blocks.forEach((block, index) => {
          if (block.start >= start && block.start < end) return
          if (!placed && block.start >= start) {
            out.push(renderBlockEditor())
            placed = true
          }
          out.push(rendered.nodes[index])
        })
        if (!placed) out.push(renderBlockEditor())
        return out
      }

      const saveText = saveStatus === 'saving'
        ? t('save.saving')
        : saveStatus === 'dirty'
          ? t('save.dirty')
          : saveStatus === 'error'
            ? t('save.error')
            : t('save.saved')

      const sidebarActions = {
        select: id => { void selectNote(id) },
        createPage: folderId => { void createPage(folderId) },
        createFolder: name => { void createFolder(name) },
        renameNote: (id, title) => { void renameNote(id, title) },
        renameFolder: (id, name) => { void renameFolder(id, name) },
        deleteNote: id => askDeleteNote(id),
        deleteFolder: id => askDeleteFolder(id),
        duplicateNote: id => { void duplicateNote(id) },
        moveNote: (id, folderId, beforeId) => { void moveNote(id, folderId, beforeId) },
        reorderFolders: ids => { void reorderFolders(ids) },
      }

      function renderTopbar() {
        const crumbTitle = note ? (note.title || t('tree.untitled')) : '…'
        return h('div', { className: 'nx-top' },
          h('button', {
            type: 'button',
            className: 'nx-icon-btn nx-side-toggle',
            title: t('action.sidebar'),
            'aria-label': t('action.sidebar'),
            onClick: openNav,
          }, h(IconPanelLeft, { size: 17 })),
          h('div', { className: 'nx-crumb' },
            activeFolder ? h('span', { className: 'nx-crumb-folder' }, activeFolder.name || t('tree.untitledFolder')) : null,
            activeFolder ? h('span', { className: 'nx-crumb-sep' }, '/') : null,
            h('span', { className: 'nx-crumb-title' }, crumbTitle)),
          h('div', { className: 'nx-top-actions' },
            note ? (saveStatus === 'error'
              ? h('button', {
                type: 'button',
                className: 'nx-save is-error',
                title: (saveError || '') + ' · ' + t('save.retryHint'),
                onClick: () => { void pump() },
              }, h('span', { className: 'nx-save-dot' }), h('span', { className: 'nx-save-text' }, saveText))
              : h('span', {
                className: 'nx-save is-' + saveStatus,
                title: saveText,
              }, h('span', { className: 'nx-save-dot' }), h('span', { className: 'nx-save-text' }, saveText))) : null,
            outlineAvailable ? h('button', {
              type: 'button',
              className: 'nx-icon-btn nx-outline-toggle' + (showOutline ? ' is-on' : ''),
              title: showOutline ? t('action.hideOutline') : t('action.showOutline'),
              'aria-label': showOutline ? t('action.hideOutline') : t('action.showOutline'),
              'aria-pressed': showOutline,
              onClick: () => setOutlineOpen(value => !value),
            }, h(IconOutline, { size: 16 })) : null,
            h('div', { className: 'nx-seg', role: 'group', 'aria-label': t('markdown.raw') },
              MODES.map(item => h('button', {
                key: item,
                type: 'button',
                className: 'nx-seg-btn',
                'aria-pressed': mode === item,
                title: t('mode.' + item),
                onClick: () => { void switchMode(item) },
              },
                item === 'edit'
                  ? h(IconEdit, { size: 14 })
                  : item === 'rich'
                    ? h(IconRichText, { size: 14 })
                    : h(IconEye, { size: 14 }),
                h('span', { className: 'nx-seg-label' }, t('mode.' + item))))),
            note ? h('button', {
              type: 'button',
              className: 'nx-icon-btn',
              title: t('action.more'),
              'aria-label': t('action.more'),
              onClick: event => {
                const rect = event.currentTarget.getBoundingClientRect()
                setMoreMenu({ x: rect.right - 196, y: rect.bottom + 6 })
              },
            }, h(IconMore, { size: 17 })) : null))
      }

      function renderEmpty() {
        if (loading) {
          return h('div', { className: 'nx-center' },
            h('div', { className: 'nx-spinner' }),
            h('span', null, t('empty.loading')))
        }
        if (bootError) {
          return h('div', { className: 'nx-center' },
            h('h2', { className: 'nx-center-title' }, t('error.loadTitle')),
            h('p', { className: 'nx-center-body' }, t('error.loadBody')),
            h('p', { className: 'nx-center-code' }, bootError),
            h('button', { type: 'button', className: 'nx-btn', onClick: () => { void loadState() } }, t('action.retry')))
        }
        if (noteError) {
          return h('div', { className: 'nx-center' },
            h('h2', { className: 'nx-center-title' }, t('error.loadTitle')),
            h('p', { className: 'nx-center-code' }, noteError),
            h('button', { type: 'button', className: 'nx-btn', onClick: () => setActiveId(null) }, t('action.close')))
        }
        if (activeId && noteLoading) {
          return h('div', { className: 'nx-center' },
            h('div', { className: 'nx-spinner' }),
            h('span', null, t('empty.loading')))
        }
        return h('div', { className: 'nx-center' },
          h('div', { className: 'nx-empty-art' }, h(NotesIcon, { size: 38 })),
          h('h2', { className: 'nx-center-title' }, t('empty.title')),
          h('p', { className: 'nx-center-body' }, t('empty.body')),
          h('button', {
            type: 'button',
            className: 'nx-btn is-primary',
            onClick: () => { void createPage(null) },
          }, t('empty.action')))
      }

      function reasonText(reason) {
        if (typeof reason !== 'string') return ''
        if (reason.indexOf('token:') === 0) return t('rich.reason.token') + '（' + reason.slice(6) + '）'
        return t('rich.reason.' + reason) || reason
      }

      function renderRichPane() {
        return h('div', { className: 'nx-pane nx-richpane' },
          richSerializeError !== null ? h(RichNotice, {
            tone: 'error',
            title: t('rich.serializeFailed'),
            body: t('rich.serializeFailedBody'),
            actions: [
              {
                key: 'copy',
                label: t('rich.copyMarkdown'),
                primary: true,
                onClick: () => {
                  void copyText(richSerializeError).then(() => showToast(t('rich.copied')), () => {})
                },
              },
              { key: 'source', label: t('rich.toSource'), onClick: () => { void switchMode('edit') } },
            ],
          }) : null,
          richActive ? h(RichEditor, {
            key: note.id,
            t,
            chunk: richChunk,
            hostRef: richHostRef,
            markdown: note.content,
            placeholder: t('note.placeholder'),
            onContentChange: updateRichContent,
            onHeadings: list => setRichHeadings(list),
            onReady: api => { richApiRef.current = api },
            onSerializeError: handleRichSerializeError,
          }) : richFallback ? renderRichFallback() : null)
      }

      function renderRichFallback() {
        if (richLoading) {
          return h('div', { className: 'nx-rich-loading' },
            h('div', { className: 'nx-spinner' }),
            h('span', null, t('rich.loading')))
        }
        let notice = null
        if (richStatus === 'error') {
          notice = h(RichNotice, {
            tone: 'error',
            title: t('rich.loadFailed'),
            body: richError || t('rich.loadFailedBody'),
            actions: [
              { key: 'retry', label: t('rich.retry'), primary: true, onClick: retryRich },
              { key: 'source', label: t('rich.toSource'), onClick: () => { void switchMode('edit') } },
            ],
          })
        } else if (richProtected) {
          notice = h(RichNotice, {
            tone: 'warn',
            title: t('rich.protected'),
            body: richInspect.reasons.map(reasonText).filter(Boolean).join('、') || t('rich.protectedBody'),
            actions: [{ key: 'source', label: t('rich.toSource'), primary: true, onClick: () => { void switchMode('edit') } }],
          })
        }
        return h(Fragment, null,
          notice,
          h('div', {
            className: 'nx-pane nx-previewpane nx-rich-fallbackpane is-editable',
            ref: previewRef,
            onClick: onPreviewClick,
            'aria-label': t('preview.editHint'),
          },
            h('article', { className: 'nx-markdown' }, renderPreviewBody())))
      }

      function renderDocument() {
        if (!note) return renderEmpty()
        return h('div', { className: 'nx-doc' },
          h('div', { className: 'nx-doc-head' },
            h('textarea', {
              ref: titleRef,
              className: 'nx-title',
              rows: 1,
              value: note.title,
              maxLength: 200,
              placeholder: t('note.untitledPlaceholder'),
              'aria-label': t('note.untitledPlaceholder'),
              onChange: event => updateTitle(event.target.value),
              onKeyDown: event => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  if (richActive && richApiRef.current) richApiRef.current.focus('end')
                  else if (editorRef.current) editorRef.current.focus()
                } else if (event.key === 'Escape') {
                  event.currentTarget.blur()
                }
              },
            }),
            h('div', { className: 'nx-meta' },
              h('span', null, activeFolder ? activeFolder.name : t('note.folderRoot')),
              h('span', { className: 'nx-meta-dot' }, '·'),
              h('span', null, t('note.updated', { time: formatTime(note.updatedAt) })),
              h('span', { className: 'nx-meta-dot' }, '·'),
              h('span', null, t('note.words', { n: countChars(note.content) })))),
          h('div', { className: 'nx-doc-body' },
            mode !== 'preview' ? h(Toolbar, {
              t,
              onFormat,
              rich: richActive,
              hint: richActive ? t('rich.hint') : mode === 'rich' ? t('preview.editHint') : null,
            }) : null,
            h('div', {
              className: 'nx-panes' +
                (mode === 'rich' ? ' is-rich' : '') +
                (showOutline ? ' has-outline' : '') +
                (mode === 'preview' ? ' is-preview-only' : ''),
            },
              mode === 'edit' ? h('div', { className: 'nx-pane nx-editorpane' },
                h('textarea', {
                  ref: editorRef,
                  className: 'nx-editor',
                  value: note.content,
                  placeholder: t('note.placeholder'),
                  spellCheck: false,
                  'aria-label': t('note.placeholder'),
                  onChange: event => updateContent(event.target.value),
                  onKeyDown: onEditorKeyDown,
                })) : null,
              mode === 'rich' ? renderRichPane() : null,
              mode === 'preview' ? h('div', {
                className: 'nx-pane nx-previewpane',
                ref: previewRef,
                'aria-label': t('outline.title'),
              },
                h('article', { className: 'nx-markdown' }, renderPreviewBody())) : null,
              showOutline ? h(Outline, {
                t,
                headings: outlineHeadings,
                active: activeHeading,
                onJump: jumpToHeading,
                onHide: () => setOutlineOpen(false),
              }) : null)))
      }

      return h('div', { className: 'nx-root' + (sideOpen ? ' is-side-open' : '') },
        h('style', null, CSS),
        h('div', { className: 'nx-shell' + (navCollapsed && !narrow ? ' is-nav-collapsed' : '') },
          h(Sidebar, {
            t,
            folders: displayFolders,
            notes: displayNotes,
            activeId,
            dataDir: data ? data.dataDir : '',
            query,
            onQueryChange: value => {
              setQuery(value)
              if (value.trim()) openNav()
            },
            searching,
            results,
            onOpenResult: id => {
              setQuery('')
              void selectNote(id)
            },
            actions: sidebarActions,
            searchInputRef: searchRef,
            isNarrow: narrow,
            onClose: closeNav,
            switcher,
          }),
          h('main', { className: 'nx-main' },
            renderTopbar(),
            renderDocument())),
        sideOpen ? h('div', { className: 'nx-scrim', onClick: () => setSideOpen(false) }) : null,
        moreMenu ? h(FloatMenu, {
          x: moreMenu.x,
          y: moreMenu.y,
          onClose: () => setMoreMenu(null),
          items: [
            { key: 'export', label: t('action.export'), icon: h(IconDownload, { size: 14 }), onSelect: exportNote },
            { separator: true },
            { key: 'delete', label: t('action.delete'), danger: true, icon: h(IconTrash, { size: 14 }), onSelect: () => askDeleteNote(note.id) },
          ],
        }) : null,
        confirm ? h(ConfirmDialog, {
          t,
          title: confirm.kind === 'folder' ? t('dialog.deleteFolderTitle') : t('dialog.deleteNoteTitle'),
          body: confirm.kind === 'folder'
            ? t('dialog.deleteFolderBody', { name: confirm.title, count: confirm.count })
            : t('dialog.deleteNoteBody', { title: confirm.title }),
          onCancel: () => {
            if (!confirmBusy) setConfirm(null)
          },
          onConfirm: () => { void runDelete() },
          busy: confirmBusy,
        }) : null,
        toast ? h('div', { className: 'nx-toast', role: 'status' }, toast.text) : null)
    }

    // ===== projects: icons =====
    function IconChat({ size = 15 }) {
      return svg({ size }, h('path', { d: 'M4 5.5h16v10.5H9l-5 4z' }))
    }

    function IconCheck({ size = 13 }) {
      return svg({ size }, h('path', { d: 'M4.5 12.5l5 5 10-11' }))
    }

    function IconRefresh({ size = 15 }) {
      return svg({ size }, h('path', { d: 'M20 12a8 8 0 1 1-2.34-5.66' }), h('path', { d: 'M20 4v4h-4' }))
    }

    function IconStop({ size = 13 }) {
      return svg({ size }, h('rect', { x: 6, y: 6, width: 12, height: 12, rx: 2 }))
    }

    function IconExternal({ size = 14 }) {
      return svg({ size }, h('path', { d: 'M14 4h6v6' }), h('path', { d: 'M20 4l-9 9' }), h('path', { d: 'M19 14v5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19V8a1.5 1.5 0 0 1 1.5-1.5H11' }))
    }

    function IconUp({ size = 13 }) {
      return svg({ size }, h('path', { d: 'M12 19V5M6 11l6-6 6 6' }))
    }

    function IconDown({ size = 13 }) {
      return svg({ size }, h('path', { d: 'M12 5v14M6 13l6 6 6-6' }))
    }

    function IconFilePlus({ size = 15 }) {
      return svg({ size }, h('path', { d: 'M6.5 3.5h7l4 4v13h-11z' }), h('path', { d: 'M13.5 3.5v4h4' }), h('path', { d: 'M12 11v6M9 14h6' }))
    }

    function baseName(p) {
      const parts = String(p || '').split('/').filter(Boolean)
      return parts.length ? parts[parts.length - 1] : String(p || '')
    }

    function joinProjectPath(root, rel) {
      return String(root || '').replace(/\/+$/, '') + '/' + rel
    }

    function parentRel(rel) {
      const index = String(rel).lastIndexOf('/')
      return index < 0 ? '' : rel.slice(0, index)
    }

    // ===== projects: switcher =====
    function ProjectSwitcher({ t, projects, activeId, onSwitch, onAdd, onManage }) {
      const [menu, setMenu] = useState(null)
      const activeProject = projects.find(item => item.id === activeId)
      const activeName = activeId === 'notes' ? t('app.name') : ((activeProject && activeProject.name) || t('app.name'))
      function open(event) {
        const rect = event.currentTarget.getBoundingClientRect()
        setMenu({ x: rect.left, y: rect.bottom + 4 })
      }
      const items = [
        { key: 'notes', label: t('app.name'), icon: activeId === 'notes' ? h(IconCheck, { size: 13 }) : h(NotesIcon, { size: 13 }), onSelect: () => onSwitch('notes') },
        ...projects.map(item => ({
          key: item.id,
          label: item.name,
          icon: activeId === item.id ? h(IconCheck, { size: 13 }) : h(IconFolder, { size: 13 }),
          onSelect: () => onSwitch(item.id),
        })),
        { separator: true },
        { key: 'add', label: t('project.add'), icon: h(IconPlus, { size: 13 }), onSelect: onAdd },
        { key: 'manage', label: t('project.manage'), icon: h(IconMore, { size: 13 }), onSelect: onManage },
      ]
      return h(Fragment, null,
        h('button', {
          type: 'button',
          className: 'nx-switcher',
          title: t('project.switcher'),
          'aria-label': t('project.switcher'),
          onClick: open,
        },
          h('span', { className: 'nx-switcher-name' }, activeName),
          h('span', { className: 'nx-switcher-chevron' }, h(IconChevron, { size: 12 }))),
        menu ? h(FloatMenu, { x: menu.x, y: menu.y, items, onClose: () => setMenu(null) }) : null)
    }

    // ===== projects: directory browser =====
    function DirectoryBrowser({ t, ctx, startPath, onPick, onClose }) {
      const [listing, setListing] = useState(null)
      const [loading, setLoading] = useState(true)
      const [error, setError] = useState(null)
      const [showHidden, setShowHidden] = useState(false)
      const [editingPath, setEditingPath] = useState(false)
      const [pathDraft, setPathDraft] = useState('')
      const seqRef = useRef(0)
      async function load(target) {
        const seq = ++seqRef.current
        setLoading(true)
        setError(null)
        try {
          const workspaces = ctx && ctx.workspaces
          if (!workspaces || typeof workspaces.listDirectory !== 'function') throw new Error(t('project.browseUnavailable'))
          const result = await workspaces.listDirectory(target || undefined)
          if (seq !== seqRef.current) return
          setListing(result)
          setPathDraft(result.path)
        } catch (err) {
          if (seq !== seqRef.current) return
          setError(String(err && err.message ? err.message : err))
        } finally {
          if (seq === seqRef.current) setLoading(false)
        }
      }
      useEffect(() => { void load(startPath) }, [])
      useEffect(() => {
        const onKey = event => {
          if (event.key === 'Escape') { event.stopPropagation(); onClose() }
        }
        document.addEventListener('keydown', onKey, true)
        return () => document.removeEventListener('keydown', onKey, true)
      }, [onClose])
      const entries = listing ? listing.entries.filter(entry => showHidden || !entry.hidden) : []
      return h('div', { className: 'nx-backdrop is-top', onMouseDown: event => { if (event.target === event.currentTarget) onClose() } },
        h('div', { className: 'nx-dialog nx-browser', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('project.browseTitle') },
          h('h3', { className: 'nx-dialog-title' }, t('project.browseTitle')),
          h('div', { className: 'nx-browser-crumbs' },
            listing ? listing.crumbs.map(crumb => h('button', {
              key: crumb.path,
              type: 'button',
              className: 'nx-crumb-btn',
              title: crumb.path,
              onClick: () => { void load(crumb.path) },
            }, crumb.name === '/' ? '/' : crumb.name)) : null,
            h('span', { style: { flex: 1 } }),
            h('button', { type: 'button', className: 'nx-btn nx-browser-path-btn', onClick: () => setEditingPath(value => !value) }, t('project.editPath'))),
          editingPath ? h('div', { className: 'nx-browser-pathrow' },
            h('input', {
              value: pathDraft,
              onChange: event => setPathDraft(event.target.value),
              onKeyDown: event => { if (event.key === 'Enter') { event.preventDefault(); void load(pathDraft.trim()) } },
            }),
            h('button', { type: 'button', className: 'nx-btn', onClick: () => { void load(pathDraft.trim()) } }, t('project.go'))) : null,
          h('div', { className: 'nx-browser-list' },
            loading ? h('div', { className: 'nx-center' }, h('div', { className: 'nx-spinner' }))
              : error ? h('div', { className: 'nx-tree-empty' }, error)
              : entries.length === 0 ? h('div', { className: 'nx-tree-empty' }, t('file.empty'))
              : entries.map(entry => h('button', {
                key: entry.path,
                type: 'button',
                className: 'nx-row nx-browser-row',
                onClick: () => { void load(entry.path) },
              },
                h('span', { className: 'nx-row-icon' }, h(IconFolder, { size: 14 })),
                h('span', { className: 'nx-row-title' }, entry.name),
                h('span', { className: 'nx-chevron' }, h(IconChevron, { size: 12 }))))),
          listing && listing.truncated ? h('p', { className: 'nx-browser-note' }, t('project.truncated')) : null,
          h('div', { className: 'nx-browser-foot' },
            h('label', { className: 'nx-browser-hidden' },
              h('input', { type: 'checkbox', checked: showHidden, onChange: event => setShowHidden(event.target.checked) }),
              h('span', null, t('project.showHidden'))),
            h('span', { style: { flex: 1 } }),
            h('button', { type: 'button', className: 'nx-btn', onClick: onClose }, t('action.cancel')),
            h('button', { type: 'button', className: 'nx-btn is-primary', disabled: !listing, onClick: () => listing && onPick(listing.path) }, t('project.select')))))
    }

    // ===== projects: add / rename dialog =====
    function ProjectFormDialog({ t, ctx, project, onSubmit, onClose }) {
      const [name, setName] = useState(project ? project.name : '')
      const [path, setPath] = useState(project ? project.path : '')
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState(null)
      const [browserOpen, setBrowserOpen] = useState(false)
      const inputRef = useRef(null)
      useEffect(() => { if (inputRef.current) inputRef.current.focus() }, [])
      async function browse() {
        try {
          const picked = await (ctx && ctx.workspaces && ctx.workspaces.pickDirectory ? ctx.workspaces.pickDirectory() : Promise.reject(new Error('unavailable')))
          if (picked) {
            setPath(picked)
            if (!name.trim()) setName(baseName(picked))
            return
          }
          if (picked === null) return
        } catch {
          /* native picker unavailable: fall back to the in-app browser */
        }
        setBrowserOpen(true)
      }
      async function submit(event) {
        event.preventDefault()
        if (busy) return
        setBusy(true)
        setError(null)
        try {
          await onSubmit(name.trim(), path.trim())
        } catch (err) {
          setError(String(err && err.message ? err.message : err))
        } finally {
          setBusy(false)
        }
      }
      return h(Fragment, null,
        h('div', { className: 'nx-backdrop', onMouseDown: event => { if (event.target === event.currentTarget && !browserOpen) onClose() } },
          h('form', { className: 'nx-dialog nx-form', onSubmit: submit, role: 'dialog', 'aria-modal': 'true' },
            h('h3', { className: 'nx-dialog-title' }, project ? t('project.editTitle') : t('project.addTitle')),
            h('label', { className: 'nx-field' },
              h('span', null, t('project.name')),
              h('input', { ref: inputRef, value: name, maxLength: 80, placeholder: t('project.namePlaceholder'), onChange: event => setName(event.target.value) })),
            project
              ? h('div', { className: 'nx-field' },
                h('span', null, t('project.path')),
                h('code', { className: 'nx-field-code' }, project.path))
              : h('label', { className: 'nx-field' },
                h('span', null, t('project.path')),
                h('div', { className: 'nx-pathrow' },
                  h('input', { value: path, required: true, placeholder: t('project.pathPlaceholder'), onChange: event => setPath(event.target.value) }),
                  h('button', { type: 'button', className: 'nx-btn', onClick: () => { void browse() } }, t('project.browse')))),
            error ? h('p', { className: 'nx-form-error' }, error) : null,
            h('div', { className: 'nx-dialog-actions' },
              h('button', { type: 'button', className: 'nx-btn', onClick: onClose, disabled: busy }, t('action.cancel')),
              h('button', { type: 'submit', className: 'nx-btn is-primary', disabled: busy }, busy ? t('save.saving') : (project ? t('action.rename') : t('project.add')))))),
        browserOpen ? h(DirectoryBrowser, {
          t, ctx,
          startPath: path || undefined,
          onPick: picked => {
            setPath(picked)
            if (!name.trim()) setName(baseName(picked))
            setBrowserOpen(false)
          },
          onClose: () => setBrowserOpen(false),
        }) : null)
    }

    // ===== projects: manage dialog =====
    function ProjectManageDialog({ t, projects, onRename, onRemove, onReorder, onClose }) {
      const [renaming, setRenaming] = useState(null)
      const [confirm, setConfirm] = useState(null)
      const [busy, setBusy] = useState(false)
      const renameRef = useRef(null)
      useEffect(() => {
        if (renaming && renameRef.current) { renameRef.current.focus(); renameRef.current.select() }
      }, [renaming && renaming.id])
      async function commitRename() {
        const current = renaming
        if (!current) return
        setRenaming(null)
        const draft = current.draft.trim()
        const item = projects.find(entry => entry.id === current.id)
        if (draft && item && item.name !== draft) await onRename(current.id, draft)
      }
      async function move(index, delta) {
        const ids = projects.map(item => item.id)
        const target = index + delta
        if (target < 0 || target >= ids.length) return
        const moved = ids.splice(index, 1)[0]
        ids.splice(target, 0, moved)
        await onReorder(ids)
      }
      async function runRemove() {
        if (!confirm || busy) return
        setBusy(true)
        try {
          await onRemove(confirm.id)
          setConfirm(null)
        } finally {
          setBusy(false)
        }
      }
      return h(Fragment, null,
        h('div', { className: 'nx-backdrop', onMouseDown: event => { if (event.target === event.currentTarget && !confirm) onClose() } },
          h('div', { className: 'nx-dialog nx-manage', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('project.manageTitle') },
            h('h3', { className: 'nx-dialog-title' }, t('project.manageTitle')),
            projects.length === 0
              ? h('div', { className: 'nx-tree-empty' },
                h('div', { className: 'nx-empty-title' }, t('project.empty')),
                h('div', { className: 'nx-empty-hint' }, t('project.emptyHint')))
              : h('div', { className: 'nx-manage-list' }, projects.map((item, index) => h('div', { key: item.id, className: 'nx-manage-row' },
                h('div', { className: 'nx-manage-main' },
                  renaming && renaming.id === item.id
                    ? h('input', {
                      ref: renameRef,
                      className: 'nx-rename',
                      value: renaming.draft,
                      maxLength: 80,
                      onChange: event => setRenaming(prev => prev ? { ...prev, draft: event.target.value } : prev),
                      onBlur: () => { void commitRename() },
                      onKeyDown: event => {
                        if (event.key === 'Enter') { event.preventDefault(); void commitRename() }
                        else if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setRenaming(null) }
                      },
                    })
                    : h('strong', null, item.name),
                  h('small', { title: item.path }, item.path)),
                h('div', { className: 'nx-manage-actions' },
                  h('button', { type: 'button', className: 'nx-icon-btn', title: t('project.moveUp'), 'aria-label': t('project.moveUp'), disabled: index === 0, onClick: () => { void move(index, -1) } }, h(IconUp, { size: 13 })),
                  h('button', { type: 'button', className: 'nx-icon-btn', title: t('project.moveDown'), 'aria-label': t('project.moveDown'), disabled: index === projects.length - 1, onClick: () => { void move(index, 1) } }, h(IconDown, { size: 13 })),
                  h('button', { type: 'button', className: 'nx-icon-btn', title: t('action.rename'), 'aria-label': t('action.rename'), onClick: () => setRenaming({ id: item.id, draft: item.name }) }, h(IconEdit, { size: 13 })),
                  h('button', { type: 'button', className: 'nx-icon-btn is-danger', title: t('action.delete'), 'aria-label': t('action.delete'), onClick: () => setConfirm(item) }, h(IconTrash, { size: 13 })))))),
            h('div', { className: 'nx-dialog-actions' },
              h('button', { type: 'button', className: 'nx-btn is-primary', onClick: onClose }, t('project.done'))))),
        confirm ? h(ConfirmDialog, {
          t,
          title: t('project.deleteTitle'),
          body: t('project.deleteBody', { name: confirm.name }),
          onConfirm: () => { void runRemove() },
          onCancel: () => { if (!busy) setConfirm(null) },
          busy,
        }) : null)
    }

    // ===== code pane (CodeMirror chunk wrapper) =====
    function CodePane({ chunk, hostRef, value, lang, onChange, onSave }) {
      const apiRef = useRef(null)
      const lastEmitRef = useRef(null)
      const handlersRef = useRef(null)
      handlersRef.current = { onChange, onSave }
      useEffect(() => {
        const host = hostRef.current
        if (!host || !chunk) return undefined
        let api = null
        try {
          api = chunk.createCodeEditor({
            element: host,
            value,
            lang,
            onChange: next => {
              lastEmitRef.current = next
              handlersRef.current.onChange(next)
            },
            onSave: () => handlersRef.current.onSave(),
          })
        } catch {
          return undefined
        }
        apiRef.current = api
        lastEmitRef.current = value
        return () => {
          apiRef.current = null
          api.destroy()
        }
      }, [chunk])
      useEffect(() => {
        const api = apiRef.current
        if (!api) return
        if (value === lastEmitRef.current) return
        api.setValue(value)
        lastEmitRef.current = value
      }, [value])
      useEffect(() => {
        const api = apiRef.current
        if (api) api.setLang(lang)
      }, [lang])
      return h('div', { className: 'nx-codepane', ref: hostRef })
    }

    // ===== project workspace =====
    function ProjectView({ t, ctx, project, switcher, onActiveFile }) {
      const [dirs, setDirs] = useState({})
      const [expanded, setExpanded] = useState({})
      const [active, setActive] = useState(null)
      const [fileLoading, setFileLoading] = useState(false)
      const [fileError, setFileError] = useState(null)
      const [saveStatus, setSaveStatus] = useState('saved')
      const [saveError, setSaveError] = useState(null)
      const [conflict, setConflict] = useState(null)
      const [preview, setPreview] = useState(false)
      const [query, setQuery] = useState('')
      const [results, setResults] = useState(null)
      const [searching, setSearching] = useState(false)
      const [menu, setMenu] = useState(null)
      const [renaming, setRenaming] = useState(null)
      const [creating, setCreating] = useState(null)
      const [confirm, setConfirm] = useState(null)
      const [confirmBusy, setConfirmBusy] = useState(false)
      const [toast, setToast] = useState(null)
      const [codeChunk, setCodeChunk] = useState(null)
      const [codeStatus, setCodeStatus] = useState('idle')
      const [sideOpen, setSideOpen] = useState(false)
      const [navCollapsed, setNavCollapsed] = useState(() => readStorage(LS.nav, 'open') === 'closed')
      const narrow = useIsNarrow()

      const activeRef = useRef(null)
      const pendingRef = useRef(null)
      const timerRef = useRef(null)
      const savingRef = useRef(null)
      const loadSeqRef = useRef(0)
      const searchSeqRef = useRef(0)
      const dirSeqRef = useRef({})
      const codeHostRef = useRef(null)
      const renameRef = useRef(null)
      const createInputRef = useRef(null)
      const createCommittedRef = useRef(false)
      const searchRef = useRef(null)

      useEffect(() => { activeRef.current = active }, [active])

      function showToast(text) { setToast({ id: Date.now(), text }) }
      useEffect(() => {
        if (!toast) return undefined
        const timer = setTimeout(() => setToast(null), 4200)
        return () => clearTimeout(timer)
      }, [toast])

      async function loadDir(rel, force) {
        const seq = (dirSeqRef.current[rel] || 0) + 1
        dirSeqRef.current[rel] = seq
        setDirs(prev => ({ ...prev, [rel]: { status: 'loading', entries: (prev[rel] && prev[rel].entries) || [] } }))
        try {
          const payload = await api.fsTree(project.id, rel)
          if (dirSeqRef.current[rel] !== seq) return
          setDirs(prev => ({ ...prev, [rel]: { status: 'ready', entries: payload.entries, truncated: payload.truncated } }))
        } catch (error) {
          if (dirSeqRef.current[rel] !== seq) return
          setDirs(prev => ({ ...prev, [rel]: { status: 'error', entries: [], error: String(error && error.message ? error.message : error) } }))
        }
      }

      useEffect(() => {
        setDirs({})
        setExpanded({})
        setActive(null)
        setFileError(null)
        setConflict(null)
        setQuery('')
        setResults(null)
        setPreview(false)
        pendingRef.current = null
        onActiveFile(null)
        void loadDir('')
      }, [project.id])

      function toggleDir(rel) {
        const willOpen = !expanded[rel]
        setExpanded(prev => ({ ...prev, [rel]: !prev[rel] }))
        if (willOpen && !dirs[rel]) void loadDir(rel)
      }

      async function flush() {
        if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null }
        if (pendingRef.current) await pump()
        else if (savingRef.current) await savingRef.current
      }

      function scheduleSave(next) {
        if (!next) return
        pendingRef.current = {
          project: project.id,
          path: next.rel,
          content: next.content,
          baseMtime: next.mtime,
        }
        setSaveStatus('dirty')
        if (timerRef.current) clearTimeout(timerRef.current)
        timerRef.current = setTimeout(() => { timerRef.current = null; void pump() }, 550)
      }

      async function pump() {
        if (savingRef.current) return savingRef.current
        const run = (async () => {
          while (pendingRef.current) {
            const snapshot = pendingRef.current
            pendingRef.current = null
            setSaveStatus('saving')
            try {
              const payload = await api.action('fsSave', snapshot)
              setActive(prev => prev && prev.rel === snapshot.path
                ? { ...prev, mtime: payload.mtime, size: payload.size }
                : prev)
              setSaveError(null)
              setConflict(null)
            } catch (error) {
              const message = String(error && error.message ? error.message : error)
              if (error && error.status === 409) {
                setConflict(snapshot.path)
                setSaveStatus('error')
                setSaveError(message)
                return
              }
              pendingRef.current = pendingRef.current || snapshot
              setSaveStatus('error')
              setSaveError(message)
              showToast(t('error.saveToast', { error: message }))
              return
            }
          }
          setSaveStatus('saved')
        })()
        savingRef.current = run
        try {
          await run
        } finally {
          savingRef.current = null
          if (pendingRef.current) void pump()
        }
        return run
      }

      async function openFile(rel) {
        setSideOpen(false)
        setMenu(null)
        await flush()
        const seq = ++loadSeqRef.current
        setFileLoading(true)
        setFileError(null)
        setConflict(null)
        try {
          const payload = await api.fsFile(project.id, rel)
          if (seq !== loadSeqRef.current) return
          setActive({ rel: payload.path, content: payload.content, mtime: payload.mtime, size: payload.size, lang: payload.lang })
          setPreview(false)
          setSaveStatus('saved')
          setSaveError(null)
          onActiveFile(joinProjectPath(project.path, payload.path))
          if (payload.lang === 'markdown' || payload.lang === 'plain') {
            // markdown still edits in the code pane; preview is a toggle
          }
          setCodeStatus(prev => prev === 'ready' ? prev : 'loading')
          loadCodeChunk().then(chunk => {
            if (seq !== loadSeqRef.current) return
            setCodeChunk(chunk)
            setCodeStatus('ready')
          }, () => {
            if (seq !== loadSeqRef.current) return
            setCodeStatus('error')
          })
        } catch (error) {
          if (seq !== loadSeqRef.current) return
          setActive(null)
          setFileError(String(error && error.message ? error.message : error))
          onActiveFile(null)
        } finally {
          if (seq === loadSeqRef.current) setFileLoading(false)
        }
      }

      function updateContent(value) {
        const current = activeRef.current
        if (!current) return
        const next = { ...current, content: value }
        setActive(next)
        scheduleSave(next)
      }

      async function reloadActive() {
        const current = activeRef.current
        if (!current) return
        pendingRef.current = null
        if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null }
        try {
          const payload = await api.fsFile(project.id, current.rel)
          setActive({ rel: payload.path, content: payload.content, mtime: payload.mtime, size: payload.size, lang: payload.lang })
          setConflict(null)
          setSaveStatus('saved')
          setSaveError(null)
        } catch (error) {
          showToast(t('error.action') + ': ' + String(error && error.message ? error.message : error))
        }
      }

      async function overwriteActive() {
        const current = activeRef.current
        if (!current) return
        pendingRef.current = null
        try {
          const payload = await api.action('fsSave', { project: project.id, path: current.rel, content: current.content })
          setActive(prev => prev ? { ...prev, mtime: payload.mtime, size: payload.size } : prev)
          setConflict(null)
          setSaveStatus('saved')
          setSaveError(null)
        } catch (error) {
          showToast(t('error.saveToast', { error: String(error && error.message ? error.message : error) }))
        }
      }

      // external-change watch: focus + slow poll while a file is open
      useEffect(() => {
        let stopped = false
        async function check() {
          const current = activeRef.current
          if (stopped || !current || document.hidden) return
          if (pendingRef.current || savingRef.current) return
          try {
            const payload = await api.fsFile(project.id, current.rel)
            if (stopped) return
            const latest = activeRef.current
            if (!latest || latest.rel !== current.rel) return
            if (payload.mtime === latest.mtime) return
            if (pendingRef.current || savingRef.current) { setConflict(latest.rel); return }
            setActive({ rel: payload.path, content: payload.content, mtime: payload.mtime, size: payload.size, lang: payload.lang })
          } catch {
            /* transient read errors: the next tick retries */
          }
        }
        const onFocus = () => { void check() }
        window.addEventListener('focus', onFocus)
        const interval = setInterval(() => { void check() }, 8000)
        return () => {
          stopped = true
          window.removeEventListener('focus', onFocus)
          clearInterval(interval)
        }
      }, [project.id])

      // search
      useEffect(() => {
        const q = query.trim()
        if (!q) {
          searchSeqRef.current += 1
          setResults(null)
          setSearching(false)
          return undefined
        }
        const seq = ++searchSeqRef.current
        setSearching(true)
        const timer = setTimeout(() => {
          api.fsSearch(project.id, q).then(payload => {
            if (seq !== searchSeqRef.current) return
            setResults(payload.results)
            setSearching(false)
          }, () => {
            if (seq !== searchSeqRef.current) return
            setResults([])
            setSearching(false)
          })
        }, 250)
        return () => clearTimeout(timer)
      }, [query, project.id])

      // create / rename / delete
      function beginCreate(dir, kind) {
        createCommittedRef.current = false
        setCreating({ dir, kind, draft: '' })
        setMenu(null)
        setQuery('')
        if (dir) {
          setExpanded(prev => ({ ...prev, [dir]: true }))
          if (!dirs[dir]) void loadDir(dir)
        }
      }

      async function commitCreate() {
        if (createCommittedRef.current) return
        createCommittedRef.current = true
        const current = creating
        setCreating(null)
        if (!current) return
        const name = current.draft.trim()
        if (!name || name.includes('/') || name === '.' || name === '..') return
        const rel = current.dir ? current.dir + '/' + name : name
        try {
          if (current.kind === 'dir') {
            await api.action('fsCreateFolder', { project: project.id, path: rel })
          } else {
            await api.action('fsCreateFile', { project: project.id, path: rel })
          }
          await loadDir(current.dir)
          if (current.kind === 'file') void openFile(rel)
        } catch (error) {
          showToast(t('error.action') + ': ' + String(error && error.message ? error.message : error))
        }
      }

      async function commitRename() {
        const current = renaming
        if (!current) return
        setRenaming(null)
        const draft = current.draft.trim()
        if (!draft || draft.includes('/') || draft === '.' || draft === '..') return
        if (draft === baseName(current.rel)) return
        try {
          const payload = await api.action('fsRename', { project: project.id, path: current.rel, to: draft })
          await loadDir(parentRel(current.rel))
          const latest = activeRef.current
          if (latest && latest.rel === current.rel) {
            setActive(prev => prev ? { ...prev, rel: payload.to } : prev)
            onActiveFile(joinProjectPath(project.path, payload.to))
          } else if (latest && latest.rel.startsWith(current.rel + '/')) {
            const remapped = payload.to + latest.rel.slice(current.rel.length)
            setActive(prev => prev ? { ...prev, rel: remapped } : prev)
            onActiveFile(joinProjectPath(project.path, remapped))
          }
          if (current.kind === 'dir') {
            setDirs(prev => {
              const next = { ...prev }
              delete next[current.rel]
              return next
            })
            if (expanded[current.rel]) void loadDir(payload.to)
          }
          setExpanded(prev => {
            if (!prev[current.rel]) return prev
            const next = { ...prev }
            delete next[current.rel]
            next[payload.to] = true
            return next
          })
        } catch (error) {
          showToast(t('error.action') + ': ' + String(error && error.message ? error.message : error))
        }
      }

      async function runDelete() {
        if (!confirm || confirmBusy) return
        setConfirmBusy(true)
        try {
          await flush()
          await api.action('fsDelete', { project: project.id, path: confirm.rel })
          await loadDir(parentRel(confirm.rel))
          const latest = activeRef.current
          if (latest && (latest.rel === confirm.rel || latest.rel.startsWith(confirm.rel + '/'))) {
            setActive(null)
            onActiveFile(null)
          }
          setConfirm(null)
        } catch (error) {
          showToast(t('error.action') + ': ' + String(error && error.message ? error.message : error))
        } finally {
          setConfirmBusy(false)
        }
      }

      function openMenu(event, kind, item) {
        event.preventDefault()
        event.stopPropagation()
        const rect = event.currentTarget.getBoundingClientRect()
        setMenu({ kind, item, x: rect.right - 196, y: rect.bottom + 4 })
      }

      function menuItems() {
        if (!menu) return []
        const item = menu.item
        if (menu.kind === 'dir') {
          return [
            { key: 'newfile', label: t('file.newFile'), icon: h(IconFilePlus, { size: 14 }), onSelect: () => beginCreate(item.rel, 'file') },
            { key: 'newdir', label: t('file.newFolder'), icon: h(IconFolderPlus, { size: 14 }), onSelect: () => beginCreate(item.rel, 'dir') },
            { key: 'rename', label: t('action.rename'), onSelect: () => { setMenu(null); setRenaming({ rel: item.rel, kind: 'dir', draft: item.name }) } },
            { separator: true },
            { key: 'delete', label: t('action.delete'), danger: true, icon: h(IconTrash, { size: 14 }), onSelect: () => setConfirm({ kind: 'dir', rel: item.rel, name: item.name }) },
          ]
        }
        return [
          { key: 'copy', label: t('file.copyPath'), icon: h(IconExternal, { size: 14 }), onSelect: () => { void copyText(joinProjectPath(project.path, item.rel)).then(() => showToast(t('file.copied')), () => {}) } },
          { key: 'rename', label: t('action.rename'), onSelect: () => { setMenu(null); setRenaming({ rel: item.rel, kind: 'file', draft: item.name }) } },
          { separator: true },
          { key: 'delete', label: t('action.delete'), danger: true, icon: h(IconTrash, { size: 14 }), onSelect: () => setConfirm({ kind: 'file', rel: item.rel, name: item.name }) },
        ]
      }

      // keyboard
      useEffect(() => {
        const onKey = event => {
          const mod = event.metaKey || event.ctrlKey
          if (!mod) return
          const key = String(event.key || '').toLowerCase()
          if (key === 's') {
            event.preventDefault()
            void flush()
          } else if (key === 'p' && !event.altKey) {
            event.preventDefault()
            if (narrow) setSideOpen(true)
            else setNavCollapsed(false)
            setTimeout(() => { if (searchRef.current) searchRef.current.focus() }, 60)
          } else if (key === '\\') {
            event.preventDefault()
            if (narrow) setSideOpen(value => !value)
            else setNavCollapsed(value => !value)
          }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      })

      useEffect(() => () => {
        if (timerRef.current) clearTimeout(timerRef.current)
        const snapshot = pendingRef.current
        if (!snapshot) return
        try {
          fetch(apiUrl('/action'), {
            method: 'POST',
            credentials: 'same-origin',
            keepalive: true,
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ action: 'fsSave', ...snapshot }),
          }).catch(() => {})
        } catch {
          /* unmount is best-effort */
        }
      }, [])

      useEffect(() => {
        if (renaming && renameRef.current) { renameRef.current.focus(); renameRef.current.select() }
      }, [renaming && renaming.rel])
      useEffect(() => {
        if (creating && createInputRef.current) createInputRef.current.focus()
      }, [creating && creating.dir, creating && creating.kind])

      const isMarkdown = active && active.lang === 'markdown'
      const renderedPreview = useMemo(() => {
        if (!active || !preview) return null
        return renderMarkdown(h, React, active.content, t)
      }, [active && active.content, preview, t])

      function renderRenameInput() {
        return h('input', {
          ref: renameRef,
          className: 'nx-rename',
          value: renaming.draft,
          maxLength: 200,
          onClick: event => event.stopPropagation(),
          onChange: event => setRenaming(prev => prev ? { ...prev, draft: event.target.value } : prev),
          onBlur: () => { void commitRename() },
          onKeyDown: event => {
            if (event.key === 'Enter') { event.preventDefault(); void commitRename() }
            else if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setRenaming(null) }
          },
        })
      }

      function renderCreateRow() {
        return h('div', { className: 'nx-row nx-create-row' },
          h('span', { className: 'nx-row-icon' }, creating.kind === 'dir' ? h(IconFolder, { size: 14 }) : h(IconPage, { size: 14 })),
          h('input', {
            ref: createInputRef,
            className: 'nx-rename',
            value: creating.draft,
            maxLength: 200,
            placeholder: creating.kind === 'dir' ? t('file.folderPlaceholder') : t('file.namePlaceholder'),
            onChange: event => setCreating(prev => prev ? { ...prev, draft: event.target.value } : prev),
            onBlur: () => { void commitCreate() },
            onKeyDown: event => {
              if (event.key === 'Enter') { event.preventDefault(); void commitCreate() }
              else if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setCreating(null) }
            },
          }))
      }

      function renderDir(rel) {
        const entry = dirs[rel]
        if (!entry || entry.status === 'loading') {
          return h('div', { className: 'nx-tree-empty', key: rel + ':loading' }, h('div', { className: 'nx-spinner' }))
        }
        if (entry.status === 'error') {
          return h('div', { className: 'nx-tree-empty', key: rel + ':error' },
            h('div', null, entry.error),
            h('button', { type: 'button', className: 'nx-btn', onClick: () => { void loadDir(rel) } }, t('action.retry')))
        }
        const rows = []
        entry.entries.forEach(item => {
          if (item.kind === 'dir') {
            const open = !!expanded[item.rel]
            const isRenaming = renaming && renaming.rel === item.rel
            rows.push(h('div', { key: item.rel, className: 'nx-folder' },
              h('div', {
                className: 'nx-row nx-folder-row',
                role: 'treeitem',
                'aria-expanded': open,
                onClick: () => { if (!isRenaming) toggleDir(item.rel) },
                onContextMenu: event => openMenu(event, 'dir', item),
              },
                h('span', { className: 'nx-chevron' + (open ? ' is-open' : '') }, h(IconChevron, { size: 13 })),
                h('span', { className: 'nx-row-icon' }, h(IconFolder, { size: 14 })),
                isRenaming ? renderRenameInput() : h('span', { className: 'nx-row-title' }, item.name),
                h('button', {
                  type: 'button',
                  className: 'nx-row-menu',
                  title: t('action.openMenu'),
                  'aria-label': t('action.openMenu'),
                  onClick: event => openMenu(event, 'dir', item),
                }, h(IconMore, { size: 14 }))),
              open ? h('div', { className: 'nx-folder-children' }, renderDir(item.rel)) : null))
          } else {
            const isActive = active && active.rel === item.rel
            const isRenaming = renaming && renaming.rel === item.rel
            rows.push(h('div', {
              key: item.rel,
              className: 'nx-row nx-note-row' + (isActive ? ' is-active' : ''),
              role: 'treeitem',
              'aria-selected': isActive,
              onClick: () => { if (!isRenaming) void openFile(item.rel) },
              onContextMenu: event => openMenu(event, 'file', item),
            },
              h('span', { className: 'nx-row-icon' }, h(IconPage, { size: 14 })),
              isRenaming ? renderRenameInput() : h('span', { className: 'nx-row-title' }, item.name),
              isActive && saveStatus !== 'saved' ? h('span', { className: 'nx-dirty-dot' }) : null,
              h('button', {
                type: 'button',
                className: 'nx-row-menu',
                title: t('action.openMenu'),
                'aria-label': t('action.openMenu'),
                onClick: event => openMenu(event, 'file', item),
              }, h(IconMore, { size: 14 }))))
          }
        })
        if (creating && creating.dir === rel) rows.push(h(Fragment, { key: ':create' }, renderCreateRow()))
        if (!entry.entries.length && !(creating && creating.dir === rel)) {
          rows.push(h('div', { className: 'nx-tree-empty', key: ':empty' }, t('file.empty')))
        }
        if (entry.truncated) rows.push(h('div', { className: 'nx-tree-empty', key: ':truncated' }, t('project.truncated')))
        return rows
      }

      const showSearch = query.trim().length > 0
      let treeBody
      if (showSearch) {
        treeBody = h(Fragment, null,
          h('div', { className: 'nx-tree-head' },
            h('span', null, t('search.results')),
            searching ? h('span', { className: 'nx-tree-note' }, t('search.searching')) : null),
          results === null
            ? h('div', { className: 'nx-tree-empty' }, t('search.searching'))
            : results.length === 0
              ? h('div', { className: 'nx-tree-empty' }, t('file.searchEmpty'))
              : results.map((result, index) => h('div', {
                key: result.rel + ':' + result.line + ':' + index,
                className: 'nx-row nx-result-row',
                role: 'button',
                tabIndex: 0,
                onClick: () => { void openFile(result.rel) },
                onKeyDown: event => { if (event.key === 'Enter') { event.preventDefault(); void openFile(result.rel) } },
              },
                h('span', { className: 'nx-row-icon' }, h(IconPage, { size: 14 })),
                h('span', { className: 'nx-result-body' },
                  h('span', { className: 'nx-row-title' }, result.rel + ':' + result.line),
                  h('span', { className: 'nx-result-snippet' }, h(Highlight, { text: result.snippet, query: query.trim() }))))))
      } else {
        treeBody = h(Fragment, null,
          h('div', { className: 'nx-tree-head' },
            h('span', null, t('file.tree')),
            h('span', { className: 'nx-tree-note' }, project.name)),
          renderDir(''))
      }

      const saveText = saveStatus === 'saving' ? t('save.saving')
        : saveStatus === 'dirty' ? t('save.dirty')
        : saveStatus === 'error' ? t('save.error')
        : t('save.saved')

      function renderTopbar() {
        return h('div', { className: 'nx-top' },
          h('button', {
            type: 'button',
            className: 'nx-icon-btn nx-side-toggle',
            title: t('action.sidebar'),
            'aria-label': t('action.sidebar'),
            onClick: () => { if (narrow) setSideOpen(true); else setNavCollapsed(false) },
          }, h(IconPanelLeft, { size: 17 })),
          h('div', { className: 'nx-crumb' },
            h('span', { className: 'nx-crumb-folder' }, project.name),
            active ? h('span', { className: 'nx-crumb-sep' }, '/') : null,
            active ? h('span', { className: 'nx-crumb-title', title: active.rel }, active.rel) : null),
          h('div', { className: 'nx-top-actions' },
            active ? (saveStatus === 'error'
              ? h('button', {
                type: 'button',
                className: 'nx-save is-error',
                title: (saveError || '') + ' · ' + t('save.retryHint'),
                onClick: () => { void pump() },
              }, h('span', { className: 'nx-save-dot' }), h('span', { className: 'nx-save-text' }, saveText))
              : h('span', { className: 'nx-save is-' + saveStatus, title: saveText },
                h('span', { className: 'nx-save-dot' }), h('span', { className: 'nx-save-text' }, saveText))) : null,
            active ? h('button', {
              type: 'button',
              className: 'nx-icon-btn',
              title: t('file.refresh'),
              'aria-label': t('file.refresh'),
              onClick: () => { void reloadActive() },
            }, h(IconRefresh, { size: 15 })) : null,
            isMarkdown ? h('div', { className: 'nx-seg', role: 'group' },
              h('button', {
                type: 'button',
                className: 'nx-seg-btn',
                'aria-pressed': !preview,
                onClick: () => setPreview(false),
              }, h(IconEdit, { size: 14 }), h('span', { className: 'nx-seg-label' }, t('file.edit'))),
              h('button', {
                type: 'button',
                className: 'nx-seg-btn',
                'aria-pressed': preview,
                onClick: () => setPreview(true),
              }, h(IconEye, { size: 14 }), h('span', { className: 'nx-seg-label' }, t('file.preview')))) : null,
            active ? h('button', {
              type: 'button',
              className: 'nx-icon-btn',
              title: t('action.more'),
              'aria-label': t('action.more'),
              onClick: event => {
                const rect = event.currentTarget.getBoundingClientRect()
                setMenu({ kind: 'file', item: { rel: active.rel, name: baseName(active.rel) }, x: rect.right - 196, y: rect.bottom + 6 })
              },
            }, h(IconMore, { size: 17 })) : null))
      }

      function renderDocument() {
        if (fileLoading) {
          return h('div', { className: 'nx-center' }, h('div', { className: 'nx-spinner' }), h('span', null, t('file.loading')))
        }
        if (fileError) {
          return h('div', { className: 'nx-center' },
            h('h2', { className: 'nx-center-title' }, t('file.loadFailed')),
            h('p', { className: 'nx-center-code' }, fileError),
            h('button', { type: 'button', className: 'nx-btn', onClick: () => setFileError(null) }, t('action.close')))
        }
        if (!active) {
          return h('div', { className: 'nx-center' },
            h('div', { className: 'nx-empty-art' }, h(IconFolder, { size: 34 })),
            h('h2', { className: 'nx-center-title' }, t('file.emptyTitle')),
            h('p', { className: 'nx-center-body' }, t('file.emptyBody', { name: project.name })),
            h('p', { className: 'nx-center-code' }, project.path))
        }
        return h('div', { className: 'nx-doc' },
          conflict ? h(RichNotice, {
            tone: 'warn',
            title: t('file.external'),
            body: t('file.externalBody'),
            actions: [
              { key: 'reload', label: t('file.reload'), primary: true, onClick: () => { void reloadActive() } },
              { key: 'overwrite', label: t('file.overwrite'), onClick: () => { void overwriteActive() } },
            ],
          }) : null,
          h('div', { className: 'nx-doc-body' },
            h('div', { className: 'nx-panes' },
              preview && isMarkdown
                ? h('div', { className: 'nx-pane nx-previewpane' },
                  h('article', { className: 'nx-markdown' }, renderedPreview ? renderedPreview.nodes : null))
                : codeStatus === 'ready' && codeChunk
                  ? h(CodePane, {
                    key: active.rel,
                    chunk: codeChunk,
                    hostRef: codeHostRef,
                    value: active.content,
                    lang: active.lang,
                    onChange: updateContent,
                    onSave: () => { void flush() },
                  })
                  : codeStatus === 'error'
                    ? h('div', { className: 'nx-pane nx-editorpane' },
                      h('textarea', {
                        className: 'nx-editor',
                        value: active.content,
                        spellCheck: false,
                        onChange: event => updateContent(event.target.value),
                        onKeyDown: event => {
                          if (event.key === 'Tab') {
                            event.preventDefault()
                            const el = event.currentTarget
                            const start = el.selectionStart
                            const end = el.selectionEnd
                            const next = active.content.slice(0, start) + '  ' + active.content.slice(end)
                            updateContent(next)
                            requestAnimationFrame(() => { try { el.setSelectionRange(start + 2, start + 2) } catch {} })
                          }
                        },
                      }))
                    : h('div', { className: 'nx-rich-loading' }, h('div', { className: 'nx-spinner' }), h('span', null, t('code.loading'))))))
      }

      return h('div', { className: 'nx-root' + (sideOpen ? ' is-side-open' : '') },
        h('div', { className: 'nx-shell' + (navCollapsed && !narrow ? ' is-nav-collapsed' : '') },
          h('aside', { className: 'nx-side', 'aria-label': t('file.tree') },
            h('div', { className: 'nx-side-head' },
              h('div', { className: 'nx-brand' },
                h('span', { className: 'nx-brand-mark' }, h(IconFolder, { size: 16 })),
                switcher),
              h('button', {
                type: 'button',
                className: 'nx-icon-btn nx-side-collapse',
                title: narrow ? t('action.close') : t('action.collapseSidebar'),
                'aria-label': narrow ? t('action.close') : t('action.collapseSidebar'),
                onClick: () => { if (narrow) setSideOpen(false); else setNavCollapsed(true) },
              }, h(IconPanelLeft, { size: 17 }))),
            h('div', { className: 'nx-search' },
              h(IconSearch, { size: 14 }),
              h('input', {
                ref: searchRef,
                type: 'search',
                value: query,
                placeholder: t('file.searchPlaceholder'),
                'aria-label': t('file.searchPlaceholder'),
                onChange: event => setQuery(event.target.value),
                onKeyDown: event => {
                  if (event.key === 'Escape') { setQuery(''); event.currentTarget.blur() }
                },
              }),
              h('kbd', null, '⌘P')),
            h('div', { className: 'nx-newrow' },
              h('button', { type: 'button', className: 'nx-newpage', onClick: () => beginCreate('', 'file') },
                h(IconFilePlus, { size: 15 }), h('span', null, t('file.newFile'))),
              h('button', {
                type: 'button',
                className: 'nx-icon-btn',
                title: t('file.newFolder'),
                'aria-label': t('file.newFolder'),
                onClick: () => beginCreate('', 'dir'),
              }, h(IconFolderPlus, { size: 16 }))),
            h('div', { className: 'nx-tree-scroll' }, treeBody),
            h('div', { className: 'nx-side-foot', title: project.path },
              h('span', { className: 'nx-foot-path' }, project.path))),
          h('main', { className: 'nx-main' },
            renderTopbar(),
            renderDocument())),
        sideOpen ? h('div', { className: 'nx-scrim', onClick: () => setSideOpen(false) }) : null,
        menu ? h(FloatMenu, { x: menu.x, y: menu.y, items: menuItems(), onClose: () => setMenu(null) }) : null,
        confirm ? h(ConfirmDialog, {
          t,
          title: confirm.kind === 'dir' ? t('file.deleteDirTitle') : t('file.deleteFileTitle'),
          body: confirm.kind === 'dir' ? t('file.deleteDirBody', { name: confirm.name }) : t('file.deleteFileBody', { name: confirm.name }),
          onConfirm: () => { void runDelete() },
          onCancel: () => { if (!confirmBusy) setConfirm(null) },
          busy: confirmBusy,
        }) : null,
        toast ? h('div', { className: 'nx-toast', role: 'status' }, toast.text) : null)
    }

    // ===== session dock =====
    function toolSummary(name, args) {
      let parsed = null
      try { parsed = JSON.parse(args) } catch { parsed = null }
      if (parsed && typeof parsed === 'object') {
        const keys = ['command', 'file_path', 'path', 'pattern', 'query', 'url', 'description', 'prompt']
        for (const key of keys) {
          if (typeof parsed[key] === 'string' && parsed[key]) {
            const value = parsed[key].replace(/\s+/g, ' ')
            return value.length > 90 ? value.slice(0, 90) + '…' : value
          }
        }
      }
      const flat = String(args || '').replace(/\s+/g, ' ')
      return flat.length > 90 ? flat.slice(0, 90) + '…' : flat
    }

    function DockAssistant({ text, t }) {
      const rendered = useMemo(() => renderMarkdown(h, React, text, t), [text, t])
      return h('article', { className: 'nx-markdown nx-dock-markdown' }, rendered.nodes)
    }

    function DockRow({ row, t, onHandle }) {
      if (row.kind === 'user') {
        return h('div', { className: 'nx-dock-msg is-user' }, row.text)
      }
      if (row.kind === 'assistant') {
        return h('div', { className: 'nx-dock-msg is-bot' }, h(DockAssistant, { text: row.text, t }))
      }
      if (row.kind === 'tool') {
        return h('details', { className: 'nx-dock-tool' + (row.failed ? ' is-failed' : '') },
          h('summary', null,
            h('span', { className: 'nx-dock-tool-name' }, row.name),
            h('span', { className: 'nx-dock-tool-summary' }, toolSummary(row.name, row.args)),
            h('span', { className: 'nx-dock-tool-state' }, row.executing ? '…' : row.failed ? '✕' : '✓')),
          row.args ? h('pre', { className: 'nx-dock-tool-pre' }, row.args) : null,
          row.result ? h('pre', { className: 'nx-dock-tool-pre' }, row.result) : null)
      }
      if (row.kind === 'error') {
        return h('div', { className: 'nx-dock-error' }, row.text)
      }
      if (row.kind === 'approval') {
        return h('div', { className: 'nx-dock-approval' },
          h('div', null,
            h('strong', null, t('dock.approval')),
            h('span', null, ' ' + t('dock.approvalBody', { tool: row.toolName || 'tool' }))),
          h('button', { type: 'button', className: 'nx-btn', onClick: onHandle }, t('dock.handle')))
      }
      return h('div', { className: 'nx-dock-notice' }, row.text)
    }

    function SessionDock({ t, ctx, project, currentFile, onClose }) {
      const [view, setView] = useState(null)
      const [error, setError] = useState(null)
      const [text, setText] = useState('')
      const [sending, setSending] = useState(false)
      const [quoteOn, setQuoteOn] = useState(false)
      const [toast, setToast] = useState(null)
      const scrollerRef = useRef(null)
      const inputRef = useRef(null)
      const sendingRef = useRef(false)
      const viewRef = useRef(null)
      useEffect(() => { viewRef.current = view }, [view])
      useEffect(() => { sendingRef.current = sending }, [sending])

      function showToast(message) { setToast({ id: Date.now(), text: message }) }
      useEffect(() => {
        if (!toast) return undefined
        const timer = setTimeout(() => setToast(null), 4200)
        return () => clearTimeout(timer)
      }, [toast])

      async function refresh() {
        const payload = await api.sessionEvents(project.id)
        setView(payload)
        setError(null)
        return payload
      }

      useEffect(() => {
        let stopped = false
        let timer = null
        setView(null)
        setError(null)
        setText('')
        setQuoteOn(false)
        async function tick() {
          if (stopped) return
          try {
            const payload = await api.sessionEvents(project.id)
            if (stopped) return
            setView(payload)
            setError(null)
            const fast = payload.phase === 'running' || payload.phase === 'approval' || sendingRef.current
            timer = setTimeout(tick, fast ? 900 : 4000)
          } catch (err) {
            if (stopped) return
            setError(String(err && err.message ? err.message : err))
            timer = setTimeout(tick, 6000)
          }
        }
        api.action('sessionOpen', { project: project.id }).then(payload => {
          if (stopped) return
          setView({ sessionId: payload.sessionId, phase: payload.phase, model: payload.model, rows: [] })
          void tick()
        }, err => {
          if (stopped) return
          setError(String(err && err.message ? err.message : err))
        })
        return () => {
          stopped = true
          if (timer) clearTimeout(timer)
        }
      }, [project.id])

      useEffect(() => {
        const el = scrollerRef.current
        if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
      }, [view && view.rows.length, view && view.phase])

      useEffect(() => {
        const el = inputRef.current
        if (!el) return
        el.style.height = 'auto'
        el.style.height = Math.min(el.scrollHeight, 140) + 'px'
      }, [text])

      async function send() {
        const message = text.trim()
        if (!message || sending) return
        const full = quoteOn && currentFile ? currentFile + '\n\n' + message : message
        setText('')
        setSending(true)
        setView(prev => prev ? {
          ...prev,
          phase: 'running',
          rows: [...prev.rows, { kind: 'user', seq: 'local-' + Date.now(), text: full }],
        } : prev)
        try {
          await api.action('sessionPrompt', { project: project.id, text: full })
          await refresh()
        } catch (err) {
          showToast(t('dock.sendFailed', { error: String(err && err.message ? err.message : err) }))
          try { await refresh() } catch { /* keep the error banner */ }
        } finally {
          setSending(false)
        }
      }

      async function cancel() {
        try {
          await api.action('sessionCancel', { project: project.id })
          await refresh()
        } catch (err) {
          showToast(String(err && err.message ? err.message : err))
        }
      }

      async function newSession() {
        try {
          const payload = await api.action('sessionNew', { project: project.id })
          setView({ sessionId: payload.sessionId, phase: 'idle', model: null, rows: [] })
          showToast(t('dock.newDone'))
          await refresh()
        } catch (err) {
          showToast(String(err && err.message ? err.message : err))
        }
      }

      function openNative() {
        const sessionId = view && view.sessionId
        const sessions = ctx && ctx.sessions
        if (!sessionId || !sessions || typeof sessions.open !== 'function') {
          showToast(t('dock.nativeUnavailable'))
          return
        }
        try {
          sessions.open(sessionId)
        } catch {
          showToast(t('dock.nativeUnavailable'))
        }
      }

      const phase = view ? view.phase : 'idle'
      const rows = view ? view.rows : []
      const phaseText = phase === 'running' ? t('dock.running') : phase === 'approval' ? t('dock.approval') : t('dock.idle')

      return h('aside', { className: 'nx-dock', 'aria-label': t('dock.open') },
        h('header', { className: 'nx-dock-head' },
          h('h2', null, project.name),
          h('span', { className: 'nx-dock-phase is-' + phase, title: phaseText }, h('i'), phaseText),
          view && view.model ? h('span', { className: 'nx-dock-model', title: view.model }, view.model) : null,
          h('span', { style: { flex: 1 } }),
          phase === 'running' ? h('button', {
            type: 'button',
            className: 'nx-icon-btn',
            title: t('dock.cancel'),
            'aria-label': t('dock.cancel'),
            onClick: () => { void cancel() },
          }, h(IconStop, { size: 13 })) : null,
          h('button', {
            type: 'button',
            className: 'nx-icon-btn',
            title: t('dock.new'),
            'aria-label': t('dock.new'),
            onClick: () => { void newSession() },
          }, h(IconPlus, { size: 15 })),
          h('button', {
            type: 'button',
            className: 'nx-icon-btn',
            title: t('dock.openNative'),
            'aria-label': t('dock.openNative'),
            onClick: openNative,
          }, h(IconExternal, { size: 14 })),
          h('button', {
            type: 'button',
            className: 'nx-icon-btn',
            title: t('dock.close'),
            'aria-label': t('dock.close'),
            onClick: onClose,
          }, h(IconChevron, { size: 14 }))),
        h('div', { className: 'nx-dock-scroll', ref: scrollerRef, 'aria-live': 'polite' },
          error && !view ? h('div', { className: 'nx-dock-error' },
            h('div', null, t('dock.unavailable')),
            h('div', { className: 'nx-dock-error-detail' }, error),
            h('button', { type: 'button', className: 'nx-btn', onClick: () => { void refresh() } }, t('action.retry')))
          : error ? h('div', { className: 'nx-dock-notice' }, error) : null,
          view && phase === 'gone' ? h('div', { className: 'nx-dock-error' },
            h('div', null, t('dock.gone')),
            h('button', { type: 'button', className: 'nx-btn', onClick: () => { void newSession() } }, t('dock.new'))) : null,
          rows.length === 0 && !error && phase !== 'gone' ? h('div', { className: 'nx-dock-intro' },
            h('h3', null, t('dock.empty')),
            h('p', null, t('dock.emptyHint'))) : null,
          rows.map(row => h(DockRow, { key: row.kind + ':' + row.seq, row, t, onHandle: openNative })),
          phase === 'running' ? h('div', { className: 'nx-dock-thinking' }, h('span', { className: 'nx-spinner' }), t('dock.thinking')) : null),
        currentFile ? h('div', { className: 'nx-dock-quote' },
          h('button', {
            type: 'button',
            className: 'nx-dock-quote-btn' + (quoteOn ? ' is-on' : ''),
            title: quoteOn ? t('dock.unquote') : t('dock.quote'),
            onClick: () => setQuoteOn(value => !value),
          },
            h(IconPage, { size: 12 }),
            h('span', null, baseName(currentFile)),
            quoteOn ? h(IconCheck, { size: 11 }) : null)) : null,
        h('form', {
          className: 'nx-dock-composer',
          onSubmit: event => { event.preventDefault(); void send() },
        },
          h('textarea', {
            ref: inputRef,
            rows: 1,
            value: text,
            placeholder: t('dock.placeholder'),
            'aria-label': t('dock.placeholder'),
            onChange: event => setText(event.target.value),
            onKeyDown: event => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault()
                void send()
              }
            },
          }),
          h('button', {
            type: 'submit',
            className: 'nx-dock-send',
            disabled: !text.trim() || sending,
            'aria-label': t('dock.send'),
            title: t('dock.send'),
          }, h(IconChat, { size: 15 }))),
        toast ? h('div', { className: 'nx-toast', role: 'status' }, toast.text) : null)
    }

    // ===== workbench root =====
    function Workbench({ t, ctx }) {
      const [projects, setProjects] = useState([])
      const [dataDir, setDataDir] = useState('')
      const [loaded, setLoaded] = useState(false)
      const [activeId, setActiveId] = useState(() => readStorage(LS.project, 'notes'))
      const [dockOpen, setDockOpen] = useState(() => readStorage(LS.dock, 'open') !== 'closed')
      const [dialog, setDialog] = useState(null)
      const [currentFile, setCurrentFile] = useState(null)
      const [toast, setToast] = useState(null)
      const narrow = useIsNarrow()

      function showToast(message) { setToast({ id: Date.now(), text: message }) }
      useEffect(() => {
        if (!toast) return undefined
        const timer = setTimeout(() => setToast(null), 4200)
        return () => clearTimeout(timer)
      }, [toast])

      useEffect(() => {
        let cancelled = false
        api.state().then(payload => {
          if (cancelled) return
          setProjects(payload.projects || [])
          setDataDir(payload.dataDir || '')
          setLoaded(true)
        }, () => {
          if (!cancelled) setLoaded(true)
        })
        return () => { cancelled = true }
      }, [])

      useEffect(() => { writeStorage(LS.project, activeId) }, [activeId])
      useEffect(() => { writeStorage(LS.dock, dockOpen ? 'open' : 'closed') }, [dockOpen])
      useEffect(() => { if (narrow) setDockOpen(false) }, [narrow])
      useEffect(() => {
        if (loaded && activeId !== 'notes' && !projects.some(item => item.id === activeId)) {
          setActiveId('notes')
        }
      }, [loaded, projects, activeId])
      useEffect(() => { setCurrentFile(null) }, [activeId])

      const activeProject = activeId === 'notes'
        ? (dataDir ? { id: 'notes', name: t('app.name'), path: dataDir } : null)
        : (projects.find(item => item.id === activeId) || null)

      const switcher = h(ProjectSwitcher, {
        t, projects, activeId,
        onSwitch: id => setActiveId(id),
        onAdd: () => setDialog({ kind: 'add' }),
        onManage: () => setDialog({ kind: 'manage' }),
      })

      async function addProject(name, path) {
        const payload = await api.action('addProject', { name, path })
        setProjects(payload.projects)
        setActiveId(payload.project.id)
        setDialog(null)
        showToast(t('project.added'))
      }

      async function renameProject(id, name) {
        const payload = await api.action('renameProject', { id, name })
        setProjects(payload.projects)
      }

      async function removeProject(id) {
        const payload = await api.action('removeProject', { id })
        setProjects(payload.projects)
        if (activeId === id) setActiveId('notes')
        showToast(t('project.removed'))
      }

      async function reorderProjects(ids) {
        const payload = await api.action('reorderProjects', { ids })
        setProjects(payload.projects)
      }

      return h('div', { className: 'nx-root nx-workbench-root' },
        h('style', null, CSS),
        h('div', { className: 'nx-workbench' },
          h('div', { className: 'nx-workbench-main' },
            activeId === 'notes'
              ? h(NotesPage, { t, switcher })
              : activeProject
                ? h(ProjectView, { key: activeProject.id, t, ctx, project: activeProject, switcher, onActiveFile: setCurrentFile })
                : h('div', { className: 'nx-center' }, h('div', { className: 'nx-spinner' }))),
          dockOpen && activeProject ? h(SessionDock, {
            t, ctx,
            project: activeProject,
            currentFile,
            onClose: () => setDockOpen(false),
          }) : null),
        !dockOpen ? h('button', {
          type: 'button',
          className: 'nx-btn nx-dock-open',
          onClick: () => setDockOpen(true),
        }, h(IconChat, { size: 14 }), t('dock.open')) : null,
        dialog && (dialog.kind === 'add' || dialog.kind === 'edit') ? h(ProjectFormDialog, {
          t, ctx,
          project: dialog.kind === 'edit' ? dialog.project : null,
          onSubmit: dialog.kind === 'edit'
            ? async name => { await renameProject(dialog.project.id, name); setDialog(null) }
            : addProject,
          onClose: () => setDialog(null),
        }) : null,
        dialog && dialog.kind === 'manage' ? h(ProjectManageDialog, {
          t, projects,
          onRename: renameProject,
          onRemove: removeProject,
          onReorder: reorderProjects,
          onClose: () => setDialog(null),
        }) : null,
        toast ? h('div', { className: 'nx-toast', role: 'status' }, toast.text) : null)
    }

    // ===== styles =====
    const CSS = `
.nx-root{position:relative;display:flex;height:100%;min-height:0;overflow:hidden;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:13px/1.5 var(--dsw-font-family)}
.nx-root *{box-sizing:border-box}
.nx-shell{display:flex;flex:1 1 auto;min-width:0;min-height:0;padding-top:calc(8px + var(--dsh-frame-top-clearance,0px))}
.nx-side{width:262px;flex:none;min-height:0;display:flex;flex-direction:column;background:var(--dsw-alias-bg-layer-1);border-right:.5px solid var(--dsw-alias-border-l1)}
.nx-side-head{flex:none;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 12px 8px}
.nx-brand{display:flex;align-items:center;gap:9px;min-width:0;flex:1}
.nx-brand-mark{width:26px;height:26px;flex:none;display:inline-flex;align-items:center;justify-content:center;border:.5px solid var(--dsw-alias-border-l1);border-radius:7px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary)}
.nx-brand-text{display:flex;flex-direction:column;min-width:0;line-height:1.25}
.nx-brand-text strong{font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.nx-brand-text small{font-size:10.5px;color:var(--dsw-alias-label-tertiary);white-space:nowrap}
.nx-icon-btn{appearance:none;flex:none;width:28px;height:28px;display:inline-flex;align-items:center;justify-content:center;padding:0;border:none;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;font:inherit}
.nx-icon-btn:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.nx-icon-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.nx-outline-toggle.is-on{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.nx-search{flex:none;display:flex;align-items:center;gap:6px;height:30px;margin:4px 10px 8px;padding:0 8px;border:.5px solid var(--dsw-alias-border-l1);border-radius:7px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-tertiary)}
.nx-search:focus-within{border-color:var(--dsw-alias-brand-primary)}
.nx-search input{flex:1;min-width:0;border:none;outline:none;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px}
.nx-search input::placeholder{color:var(--dsw-alias-label-tertiary)}
.nx-search input::-webkit-search-cancel-button{display:none}
.nx-search kbd{flex:none;font:11px/1.4 var(--dsw-font-family);color:var(--dsw-alias-label-tertiary);border:.5px solid var(--dsw-alias-border-l1);border-radius:4px;padding:1px 4px;background:var(--dsw-alias-bg-layer-1)}
.nx-newrow{flex:none;display:flex;align-items:center;gap:4px;margin:0 10px 6px}
.nx-newpage{appearance:none;flex:1;min-width:0;height:30px;display:flex;align-items:center;gap:7px;padding:0 8px;border:none;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12.5px;cursor:pointer}
.nx-newpage:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.nx-newpage:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.nx-tree-head{display:flex;align-items:baseline;justify-content:space-between;gap:8px;padding:8px 14px 4px;color:var(--dsw-alias-label-tertiary);font-size:10.5px;letter-spacing:.02em}
.nx-tree-note{color:var(--dsw-alias-label-tertiary);font-size:10.5px}
.nx-tree-scroll{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;padding:0 8px 14px;scrollbar-gutter:stable}
.nx-row{position:relative;display:flex;align-items:center;gap:7px;min-height:29px;padding:4px 8px;border-radius:6px;color:var(--dsw-alias-label-secondary);cursor:pointer;user-select:none}
.nx-row:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.nx-row.is-active{background:var(--dsw-alias-interactive-bg-hover-accent);color:var(--dsw-alias-label-primary);font-weight:500}
.nx-row.is-dragging{opacity:.45}
.nx-row.is-over{outline:1px dashed var(--dsw-alias-brand-primary);outline-offset:-1px;background:var(--dsw-alias-interactive-bg-hover-accent)}
.nx-row-icon{flex:none;display:inline-flex;align-items:center;color:var(--dsw-alias-label-tertiary)}
.nx-row.is-active .nx-row-icon{color:var(--dsw-alias-label-secondary)}
.nx-row-title{flex:1;min-width:0;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.nx-row-count{flex:none;font-size:10px;color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums}
.nx-row-menu{appearance:none;flex:none;width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center;padding:0;border:none;border-radius:4px;background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer;opacity:0}
.nx-row:hover .nx-row-menu,.nx-row.is-active .nx-row-menu,.nx-row-menu:focus-visible{opacity:1}
.nx-row-menu:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.nx-chevron{flex:none;width:14px;height:14px;display:inline-flex;align-items:center;justify-content:center;color:var(--dsw-alias-label-tertiary);transition:transform .14s ease}
.nx-chevron.is-open{transform:rotate(90deg)}
.nx-folder-children{margin-left:14px;padding-left:2px;border-left:.5px solid var(--dsw-alias-border-l1)}
.nx-root-notes{margin-top:2px}
.nx-rename{flex:1;min-width:0;height:22px;padding:0 5px;border:.5px solid var(--dsw-alias-brand-primary);border-radius:4px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;outline:none}
.nx-folder-draft .nx-rename{border-color:var(--dsw-alias-border-l2)}
.nx-root-drop{display:none;margin:8px 8px 0;padding:8px;border:1px dashed var(--dsw-alias-border-l2);border-radius:6px;color:var(--dsw-alias-label-tertiary);font-size:11px;text-align:center}
.nx-root-drop.is-visible{display:block}
.nx-root-drop.is-over{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary);background:var(--dsw-alias-interactive-bg-hover-accent)}
.nx-tree-empty{padding:18px 12px;text-align:center;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:1.6}
.nx-empty-title{font-size:12.5px;color:var(--dsw-alias-label-secondary);font-weight:500}
.nx-empty-hint{margin-top:2px;font-size:11px}
.nx-result-row{align-items:flex-start;padding-top:7px;padding-bottom:7px}
.nx-result-body{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}
.nx-result-row .nx-row-title{display:block;font-size:12.5px}
.nx-result-snippet{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:1.45;overflow-wrap:anywhere}
.nx-mark{padding:0 1px;border-radius:2px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 24%,transparent);color:inherit}
.nx-side-foot{flex:none;display:flex;align-items:center;gap:6px;padding:8px 14px;border-top:.5px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-tertiary);font-size:10.5px;white-space:nowrap;overflow:hidden}
.nx-foot-divider{opacity:.6}
.nx-main{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;background:var(--dsw-alias-bg-base)}
.nx-top{flex:none;display:flex;align-items:center;gap:10px;min-height:46px;padding:6px 14px 6px 18px;border-bottom:.5px solid var(--dsw-alias-border-l1)}
.nx-side-toggle{display:none}
.nx-crumb{flex:1;min-width:0;display:flex;align-items:center;gap:6px;font-size:12px;color:var(--dsw-alias-label-tertiary);white-space:nowrap;overflow:hidden}
.nx-crumb-folder{flex:none;max-width:40%;overflow:hidden;text-overflow:ellipsis;color:var(--dsw-alias-label-secondary)}
.nx-crumb-sep{flex:none;opacity:.55}
.nx-crumb-title{min-width:0;overflow:hidden;text-overflow:ellipsis;color:var(--dsw-alias-label-primary);font-weight:500}
.nx-top-actions{flex:none;display:flex;align-items:center;gap:8px}
.nx-save{appearance:none;display:inline-flex;align-items:center;gap:5px;padding:3px 6px;border:none;border-radius:5px;background:transparent;color:var(--dsw-alias-label-tertiary);font:inherit;font-size:11px;white-space:nowrap;cursor:default}
.nx-save.is-error{color:var(--dsw-alias-state-error-primary);cursor:pointer}
.nx-save.is-error:hover{background:var(--dsw-alias-interactive-bg-hover-danger)}
.nx-save-dot{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-state-success-primary);flex:none}
.nx-save.is-saving .nx-save-dot{background:var(--dsw-alias-brand-primary);animation:nx-pulse 1s ease-in-out infinite}
.nx-save.is-dirty .nx-save-dot{background:var(--dsw-alias-state-warn-primary)}
.nx-save.is-error .nx-save-dot{background:var(--dsw-alias-state-error-primary)}
@keyframes nx-pulse{50%{opacity:.35}}
.nx-seg{display:inline-flex;gap:1px;padding:2px;border:.5px solid var(--dsw-alias-border-l1);border-radius:7px;background:var(--dsw-alias-bg-layer-2)}
.nx-seg-btn{appearance:none;display:inline-flex;align-items:center;gap:4px;height:24px;padding:0 8px;border:none;border-radius:5px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11.5px;cursor:pointer;white-space:nowrap}
.nx-seg-btn:hover{color:var(--dsw-alias-label-primary)}
.nx-seg-btn[aria-pressed="true"]{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-weight:600;box-shadow:0 1px 2px rgba(0,0,0,.10)}
.nx-seg-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.nx-doc{--nx-pad:clamp(22px,5vw,60px);flex:1;min-height:0;display:flex;flex-direction:column}
.nx-doc-head{flex:none;padding:22px var(--nx-pad) 0}
.nx-title{display:block;width:100%;min-height:38px;max-height:200px;margin:0;padding:2px 0 0;border:none;outline:none;resize:none;overflow:hidden;background:transparent;color:var(--dsw-alias-label-primary);font-family:inherit;font-size:30px;font-weight:650;line-height:1.25;letter-spacing:-.02em}
.nx-title::placeholder{color:var(--dsw-alias-label-tertiary)}
.nx-meta{display:flex;align-items:center;flex-wrap:wrap;gap:6px;padding:7px 0 0;color:var(--dsw-alias-label-tertiary);font-size:11px;white-space:nowrap}
.nx-meta-dot{opacity:.5}
.nx-doc-body{flex:1;min-height:0;display:flex;flex-direction:column}
.nx-toolbar{flex:none;display:flex;align-items:center;flex-wrap:wrap;gap:1px;margin:12px var(--nx-pad) 0;padding-bottom:7px;border-bottom:.5px solid var(--dsw-alias-border-l1)}
.nx-tool-btn{appearance:none;min-width:25px;height:24px;display:inline-flex;align-items:center;justify-content:center;padding:0 5px;border:none;border-radius:5px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:1;cursor:pointer}
.nx-tool-btn:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.nx-tool-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.nx-tool-btn.is-bold{font-weight:700}
.nx-tool-btn.is-italic{font-style:italic}
.nx-tool-btn.is-strike{text-decoration:line-through}
.nx-tool-btn.is-mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10.5px}
.nx-toolbar-sep{width:1px;height:14px;margin:0 6px;background:var(--dsw-alias-border-l1)}
.nx-toolbar-hint{margin-left:auto;padding-left:10px;color:var(--dsw-alias-label-tertiary);font-size:11px;white-space:nowrap}
.nx-panes{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr)}
.nx-panes.has-outline{grid-template-columns:minmax(0,1fr) 200px}
.nx-pane{min-width:0;min-height:0}
.nx-editorpane{display:flex;overflow:hidden}
.nx-editor{flex:1;width:100%;height:100%;min-height:0;margin:0;padding:10px var(--nx-pad) 90px;border:none;outline:none;resize:none;background:transparent;color:var(--dsw-alias-label-primary);font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:13px;line-height:1.75;tab-size:2}
.nx-editor::placeholder{color:var(--dsw-alias-label-tertiary)}
.nx-previewpane{overflow-y:auto;overflow-x:hidden;scroll-behavior:auto}
.nx-previewpane.is-editable .nx-markdown [data-b]{cursor:text}
.nx-previewpane.is-editable .nx-markdown [data-b]:hover{outline:1px solid var(--dsw-alias-border-l2);outline-offset:4px;border-radius:4px}
.nx-previewpane.is-editable .nx-check{cursor:pointer}
.nx-blockedit{margin:0 0 14px}
.nx-blockedit-hint{padding:5px 2px 0;color:var(--dsw-alias-label-tertiary);font-size:10.5px;line-height:1.4}
.nx-blockedit-area{display:block;width:100%;min-height:34px;margin:0;padding:9px 12px;border:.5px solid var(--dsw-alias-brand-primary);border-radius:8px;outline:none;resize:none;overflow:hidden;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12.5px;line-height:1.7;tab-size:2;box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent)}
.nx-richpane{display:flex;flex-direction:column;min-height:0;overflow:hidden}
.nx-rich{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;scrollbar-gutter:stable}
.nx-rich .ProseMirror{position:relative;min-height:100%;outline:none;white-space:pre-wrap;word-wrap:break-word}
.nx-rich .ProseMirror:focus{outline:none}
.nx-rich .ProseMirror p.is-editor-empty:first-child::before{content:attr(data-placeholder);float:left;height:0;color:var(--dsw-alias-label-tertiary);pointer-events:none}
.nx-rich-fallbackpane{flex:1;min-height:0}
.nx-rich-loading{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;color:var(--dsw-alias-label-tertiary);font-size:12px}
.nx-rich-notice{flex:none;display:flex;align-items:flex-start;gap:10px;margin:12px var(--nx-pad) 0;padding:9px 12px;border:.5px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-size:11.5px;line-height:1.5}
.nx-rich-notice.is-warn{border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 45%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 8%,var(--dsw-alias-bg-layer-1))}
.nx-rich-notice.is-error{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 45%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 8%,var(--dsw-alias-bg-layer-1))}
.nx-rich-notice-body{display:flex;flex-direction:column;gap:2px;flex:1;min-width:0;overflow-wrap:anywhere}
.nx-rich-notice-body strong{font-size:12px;font-weight:600;color:var(--dsw-alias-label-primary)}
.nx-rich-notice-actions{flex:none;display:flex;gap:6px;padding-top:1px}
.nx-rich-notice-actions .nx-btn{padding:3px 9px;font-size:11px;border-radius:6px}
.nx-outline{min-width:0;overflow-y:auto;border-left:.5px solid var(--dsw-alias-border-l1);padding:18px 12px 40px}
.nx-outline-head{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:0 4px 7px 8px;color:var(--dsw-alias-label-tertiary);font-size:10.5px;letter-spacing:.03em}
.nx-outline-hide{appearance:none;width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center;padding:0;border:none;border-radius:4px;background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer}
.nx-outline-hide:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.nx-outline-list{display:flex;flex-direction:column;gap:1px}
.nx-outline-item{appearance:none;display:block;width:100%;padding:4px 8px;border:none;border-radius:4px;background:transparent;color:var(--dsw-alias-label-tertiary);font:inherit;font-size:11.5px;line-height:1.5;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}
.nx-outline-item:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.nx-outline-item.is-active{background:var(--dsw-alias-interactive-bg-hover-accent);color:var(--dsw-alias-label-primary);font-weight:600}
.nx-outline-empty{padding:4px 8px;color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:1.5}
.nx-center{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:32px;text-align:center}
.nx-center-title{margin:0;font-size:15px;font-weight:600;color:var(--dsw-alias-label-primary)}
.nx-center-body{max-width:380px;margin:0;font-size:12.5px;line-height:1.65;color:var(--dsw-alias-label-tertiary)}
.nx-center-code{max-width:560px;margin:0;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;line-height:1.5;color:var(--dsw-alias-state-error-primary);overflow-wrap:anywhere}
.nx-empty-art{width:68px;height:68px;display:flex;align-items:center;justify-content:center;margin-bottom:4px;border:.5px solid var(--dsw-alias-border-l1);border-radius:18px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-tertiary)}
.nx-spinner{width:18px;height:18px;border:2px solid var(--dsw-alias-border-l2);border-top-color:var(--dsw-alias-brand-primary);border-radius:50%;animation:nx-spin .8s linear infinite}
@keyframes nx-spin{to{transform:rotate(360deg)}}
.nx-btn{appearance:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:6px 14px;border:.5px solid var(--dsw-alias-border-l2);border-radius:7px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;cursor:pointer}
.nx-btn:hover{background:var(--dsw-alias-interactive-bg-hover)}
.nx-btn:disabled{opacity:.55;cursor:default}
.nx-btn.is-primary{border-color:transparent;background:var(--dsw-alias-button-primary-fill);color:var(--dsw-alias-label-primary-inverted)}
.nx-btn.is-primary:hover{background:var(--dsw-alias-button-primary-hover)}
.nx-btn.is-danger{border-color:transparent;background:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-label-primary-inverted)}
.nx-backdrop{position:fixed;inset:0;z-index:80;display:flex;align-items:center;justify-content:center;padding:20px;background:var(--dsw-alias-bg-mask-1)}
.nx-dialog{width:min(410px,calc(100vw - 32px));padding:18px;border:.5px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-overlay);box-shadow:0 18px 48px rgba(0,0,0,.24)}
.nx-dialog-title{margin:0 0 8px;font-size:15px;font-weight:600;color:var(--dsw-alias-label-primary)}
.nx-dialog-body{margin:0 0 18px;font-size:12.5px;line-height:1.65;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.nx-dialog-actions{display:flex;justify-content:flex-end;gap:8px}
.nx-menu{position:fixed;z-index:90;padding:4px;border:.5px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-overlay);box-shadow:0 12px 32px rgba(0,0,0,.20)}
.nx-menu-item{appearance:none;display:flex;align-items:center;gap:8px;width:100%;padding:6px 8px;border:none;border-radius:5px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;text-align:left;cursor:pointer;white-space:nowrap}
.nx-menu-item:hover{background:var(--dsw-alias-interactive-bg-hover)}
.nx-menu-item.is-danger{color:var(--dsw-alias-state-error-primary)}
.nx-menu-item.is-danger:hover{background:var(--dsw-alias-interactive-bg-hover-danger)}
.nx-menu-sep{height:1px;margin:4px 6px;background:var(--dsw-alias-border-l1)}
.nx-toast{position:fixed;left:50%;bottom:24px;z-index:95;transform:translateX(-50%);max-width:min(540px,90vw);padding:8px 14px;border:.5px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);font-size:12px;line-height:1.5;box-shadow:0 12px 32px rgba(0,0,0,.20);overflow-wrap:anywhere}
.nx-scrim{display:none}
.nx-markdown{padding:16px var(--nx-pad) 90px;max-width:860px;margin:0 auto;font-size:14px;line-height:1.72;color:var(--dsw-alias-label-primary);overflow-wrap:break-word}
.nx-markdown > :first-child{margin-top:0}
.nx-markdown p{margin:0 0 12px}
.nx-markdown h1,.nx-markdown h2,.nx-markdown h3,.nx-markdown h4,.nx-markdown h5,.nx-markdown h6{margin:26px 0 9px;font-weight:650;line-height:1.35;color:var(--dsw-alias-label-primary);scroll-margin-top:16px}
.nx-markdown h1{font-size:26px;letter-spacing:-.01em}
.nx-markdown h2{font-size:21px}
.nx-markdown h3{font-size:17px}
.nx-markdown h4{font-size:15px}
.nx-markdown h5,.nx-markdown h6{font-size:13.5px;color:var(--dsw-alias-label-secondary)}
.nx-markdown strong{font-weight:650}
.nx-markdown a{color:var(--dsw-alias-brand-primary);text-decoration:underline;text-decoration-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent);text-underline-offset:2px}
.nx-markdown a:hover{text-decoration-color:var(--dsw-alias-brand-primary)}
.nx-markdown ul,.nx-markdown ol{margin:0 0 12px;padding-left:22px}
.nx-markdown li{margin:2px 0}
.nx-markdown li.nx-task{display:flex;align-items:flex-start;gap:8px;list-style:none;margin-left:-20px}
.nx-check{flex:none;width:13px;height:13px;margin:4px 0 0;accent-color:var(--dsw-alias-brand-primary)}
.nx-li-text{min-width:0}
.nx-markdown blockquote{margin:0 0 14px;padding:2px 0 2px 15px;border-left:3px solid var(--dsw-alias-border-l3);color:var(--dsw-alias-label-secondary)}
.nx-markdown blockquote > :last-child{margin-bottom:0}
.nx-inline-code{padding:1px 5px;border:.5px solid var(--dsw-alias-border-l1);border-radius:4px;background:var(--dsw-alias-bg-layer-2);font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.88em}
.nx-code{margin:0 0 16px;border:.5px solid var(--dsw-alias-border-l1);border-radius:9px;overflow:hidden;background:var(--dsw-alias-bg-layer-1)}
.nx-code-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:5px 8px 5px 12px;border-bottom:.5px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-tertiary);font-size:10.5px}
.nx-code-lang{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.02em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.nx-code-copy{appearance:none;padding:2px 7px;border:none;border-radius:4px;background:transparent;color:var(--dsw-alias-label-tertiary);font:inherit;font-size:10.5px;cursor:pointer}
.nx-code-copy:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.nx-code-pre{margin:0;padding:12px 14px 14px;overflow:auto;background:transparent;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12.5px;line-height:1.65}
.nx-code-pre code{font:inherit}
.nx-tablewrap{margin:0 0 16px;overflow-x:auto;border:.5px solid var(--dsw-alias-border-l1);border-radius:8px}
.nx-table{width:100%;border-collapse:collapse;font-size:12.5px;line-height:1.55}
.nx-table th{padding:7px 10px;border-bottom:.5px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-weight:600;text-align:left;white-space:nowrap}
.nx-table td{padding:7px 10px;border-top:.5px solid var(--dsw-alias-border-l1);vertical-align:top}
.nx-table tbody tr:first-child td{border-top:none}
.nx-rich-content{overflow-wrap:break-word}
.nx-rich-content pre{margin:0 0 16px;padding:12px 14px;border:.5px solid var(--dsw-alias-border-l1);border-radius:9px;background:var(--dsw-alias-bg-layer-1);overflow:auto;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12.5px;line-height:1.65}
.nx-rich-content code{padding:1px 5px;border:.5px solid var(--dsw-alias-border-l1);border-radius:4px;background:var(--dsw-alias-bg-layer-2);font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.88em}
.nx-rich-content pre code{padding:0;border:none;background:transparent;font:inherit}
.nx-rich-content .tableWrapper{margin:0 0 16px;overflow-x:auto;border:.5px solid var(--dsw-alias-border-l1);border-radius:8px}
.nx-rich-content table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;line-height:1.55}
.nx-rich-content th,.nx-rich-content td{position:relative;min-width:60px;padding:7px 10px;border:.5px solid var(--dsw-alias-border-l1);vertical-align:top}
.nx-rich-content th{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-weight:600;text-align:left}
.nx-rich-content table p{margin:0}
.nx-rich-content ul[data-type="taskList"]{list-style:none;margin:0 0 12px;padding-left:0}
.nx-rich-content ul[data-type="taskList"] li{display:flex;align-items:flex-start;gap:8px;margin:2px 0;padding-left:2px}
.nx-rich-content ul[data-type="taskList"] li > label{flex:none;display:inline-flex;align-items:center;margin-top:4px;user-select:none}
.nx-rich-content ul[data-type="taskList"] li > div{flex:1;min-width:0}
.nx-rich-content ul[data-type="taskList"] li > div > p{margin:0}
.nx-rich-content ul[data-type="taskList"] input{margin:0;accent-color:var(--dsw-alias-brand-primary);cursor:pointer}
.nx-rich-content ul[data-type="taskList"] ul[data-type="taskList"]{margin:4px 0 0}
.nx-rich-content .ProseMirror-selectednode{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px;border-radius:4px}
.nx-markdown hr{margin:24px 0;border:none;border-top:.5px solid var(--dsw-alias-border-l2)}
.nx-markdown img{max-width:100%;border-radius:8px;vertical-align:middle}
.nx-markdown del{color:var(--dsw-alias-label-tertiary)}
.nx-md-empty{color:var(--dsw-alias-label-tertiary)}
.nx-markdown ::selection{background:color-mix(in srgb, var(--dsw-alias-brand-primary) 24%, transparent)}
.nx-tree-scroll::-webkit-scrollbar,.nx-previewpane::-webkit-scrollbar,.nx-outline::-webkit-scrollbar,.nx-editor::-webkit-scrollbar,.nx-rich::-webkit-scrollbar{width:10px;height:10px}
.nx-tree-scroll::-webkit-scrollbar-thumb,.nx-previewpane::-webkit-scrollbar-thumb,.nx-outline::-webkit-scrollbar-thumb,.nx-editor::-webkit-scrollbar-thumb,.nx-rich::-webkit-scrollbar-thumb{background:var(--dsw-alias-scrollbar-bg-l2);border-radius:5px;border:2px solid transparent;background-clip:content-box}
.nx-tree-scroll::-webkit-scrollbar-thumb:hover,.nx-previewpane::-webkit-scrollbar-thumb:hover,.nx-outline::-webkit-scrollbar-thumb:hover,.nx-editor::-webkit-scrollbar-thumb:hover,.nx-rich::-webkit-scrollbar-thumb:hover{background:var(--dsw-alias-scrollbar-hover-l2);background-clip:content-box}
.nx-tree-scroll::-webkit-scrollbar-track,.nx-previewpane::-webkit-scrollbar-track,.nx-outline::-webkit-scrollbar-track,.nx-editor::-webkit-scrollbar-track,.nx-rich::-webkit-scrollbar-track{background:transparent}
@media (max-width:1180px){
  .nx-outline-toggle{display:none}
  .nx-panes.has-outline{grid-template-columns:minmax(0,1fr)}
  .nx-outline{display:none}
}
@media (max-width:900px){
  .nx-seg-label{display:none}
  .nx-seg-btn{padding:0 7px}
  .nx-toolbar-hint{display:none}
}
@media (min-width:761px){
  .nx-shell.is-nav-collapsed .nx-side{display:none}
  .nx-shell.is-nav-collapsed .nx-side-toggle{display:inline-flex}
}
@media (max-width:760px){
  .nx-side{position:absolute;left:0;top:0;bottom:0;z-index:32;width:272px;transform:translateX(-101%);transition:transform .18s ease;box-shadow:0 0 32px rgba(0,0,0,.24)}
  .nx-root.is-side-open .nx-side{transform:none}
  .nx-side-toggle{display:inline-flex}
  .nx-scrim{display:block;position:absolute;inset:0;z-index:31;background:var(--dsw-alias-bg-mask-1)}
  .nx-top{padding-left:8px;padding-right:8px}
  .nx-crumb{font-size:11.5px}
  .nx-doc-head{padding-top:16px}
  .nx-title{font-size:26px}
  .nx-save-text{display:none}
  .nx-save{padding:3px}
  .nx-doc{--nx-pad:18px}
}
@media (max-width:560px){
  .nx-crumb-folder,.nx-crumb-sep{display:none}
  .nx-meta{font-size:10.5px}
}

/* ===== workbench layout ===== */
.nx-workbench{display:flex;flex:1 1 auto;min-width:0;min-height:0}
.nx-workbench-main{flex:1;min-width:0;min-height:0;display:flex;position:relative}
.nx-workbench-main > .nx-root{flex:1;min-width:0}
.nx-workbench-root{flex-direction:column}
/* ===== project switcher ===== */
.nx-switcher{appearance:none;display:flex;align-items:center;gap:6px;min-width:0;flex:1;height:28px;padding:0 8px;border:.5px solid var(--dsw-alias-border-l1);border-radius:7px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;font-weight:600;cursor:pointer}
.nx-switcher:hover{background:var(--dsw-alias-interactive-bg-hover)}
.nx-switcher:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.nx-switcher-name{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:left}
.nx-switcher-chevron{flex:none;display:inline-flex;color:var(--dsw-alias-label-tertiary);transform:rotate(90deg)}
/* ===== project dialogs ===== */
.nx-form{display:flex;flex-direction:column;gap:12px}
.nx-field{display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--dsw-alias-label-secondary)}
.nx-field input{height:32px;padding:0 10px;border:.5px solid var(--dsw-alias-border-l2);border-radius:7px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;outline:none}
.nx-field input:focus{border-color:var(--dsw-alias-brand-primary)}
.nx-field-code{padding:6px 10px;border:.5px solid var(--dsw-alias-border-l1);border-radius:7px;background:var(--dsw-alias-bg-layer-2);font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11.5px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.nx-pathrow{display:flex;gap:6px}
.nx-pathrow input{flex:1;min-width:0}
.nx-form-error{margin:0;font-size:12px;color:var(--dsw-alias-state-error-primary);overflow-wrap:anywhere}
.nx-dialog.nx-browser,.nx-dialog.nx-manage{width:min(520px,calc(100vw - 32px))}
.nx-backdrop.is-top{z-index:85}
.nx-browser-crumbs{display:flex;align-items:center;gap:2px;flex-wrap:wrap;margin-bottom:8px}
.nx-crumb-btn{appearance:none;padding:3px 7px;border:none;border-radius:5px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;cursor:pointer;max-width:160px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.nx-crumb-btn:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.nx-browser-path-btn{padding:3px 9px;font-size:11px}
.nx-browser-pathrow{display:flex;gap:6px;margin-bottom:8px}
.nx-browser-pathrow input{flex:1;min-width:0;height:30px;padding:0 10px;border:.5px solid var(--dsw-alias-border-l2);border-radius:7px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;outline:none}
.nx-browser-list{height:min(320px,44vh);overflow-y:auto;border:.5px solid var(--dsw-alias-border-l1);border-radius:8px;padding:4px;background:var(--dsw-alias-bg-base)}
.nx-browser-row{width:100%;border:none;background:transparent;font:inherit;text-align:left}
.nx-browser-note{margin:6px 0 0;font-size:11px;color:var(--dsw-alias-label-tertiary)}
.nx-browser-foot{display:flex;align-items:center;gap:8px;margin-top:12px}
.nx-browser-hidden{display:flex;align-items:center;gap:6px;font-size:11.5px;color:var(--dsw-alias-label-secondary);cursor:pointer}
.nx-browser-hidden input{accent-color:var(--dsw-alias-brand-primary)}
.nx-manage-list{display:flex;flex-direction:column;gap:4px;max-height:min(360px,50vh);overflow-y:auto;margin-bottom:14px}
.nx-manage-row{display:flex;align-items:center;gap:8px;padding:7px 9px;border:.5px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-base)}
.nx-manage-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.nx-manage-main strong{font-size:12.5px;color:var(--dsw-alias-label-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.nx-manage-main small{font-size:10.5px;color:var(--dsw-alias-label-tertiary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.nx-manage-actions{flex:none;display:flex;gap:2px}
.nx-icon-btn.is-danger:hover{background:var(--dsw-alias-interactive-bg-hover-danger);color:var(--dsw-alias-state-error-primary)}
.nx-icon-btn:disabled{opacity:.35;cursor:default}
/* ===== project file tree extras ===== */
.nx-dirty-dot{flex:none;width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-state-warn-primary)}
.nx-foot-path{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10px}
.nx-create-row{cursor:default}
/* ===== code pane ===== */
.nx-codepane{flex:1;min-width:0;min-height:0;overflow:hidden;display:flex}
.nx-codepane .cm-editor{flex:1;min-width:0}
.nx-codepane .cm-scroller{scrollbar-gutter:stable}
.nx-codepane .cm-scroller::-webkit-scrollbar{width:10px;height:10px}
.nx-codepane .cm-scroller::-webkit-scrollbar-thumb{background:var(--dsw-alias-scrollbar-bg-l2);border-radius:5px;border:2px solid transparent;background-clip:content-box}
.nx-codepane .cm-scroller::-webkit-scrollbar-thumb:hover{background:var(--dsw-alias-scrollbar-hover-l2);background-clip:content-box}
.nx-codepane .cm-scroller::-webkit-scrollbar-track{background:transparent}
/* ===== session dock ===== */
.nx-dock{width:360px;flex:none;min-height:0;display:flex;flex-direction:column;background:var(--dsw-alias-bg-layer-1);border-left:.5px solid var(--dsw-alias-border-l1);padding-top:calc(8px + var(--dsh-frame-top-clearance,0px))}
.nx-dock-head{flex:none;display:flex;align-items:center;gap:7px;padding:10px 12px;border-bottom:.5px solid var(--dsw-alias-border-l1)}
.nx-dock-head h2{margin:0;font-size:13px;font-weight:650;color:var(--dsw-alias-label-primary);max-width:120px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.nx-dock-phase{display:inline-flex;align-items:center;gap:5px;font-size:10.5px;color:var(--dsw-alias-label-tertiary);white-space:nowrap}
.nx-dock-phase i{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-state-success-primary)}
.nx-dock-phase.is-running i{background:var(--dsw-alias-brand-primary);animation:nx-pulse 1s ease-in-out infinite}
.nx-dock-phase.is-approval i{background:var(--dsw-alias-state-warn-primary)}
.nx-dock-phase.is-gone i{background:var(--dsw-alias-state-error-primary)}
.nx-dock-model{max-width:96px;font-size:10px;color:var(--dsw-alias-label-tertiary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.nx-dock-scroll{flex:1;min-height:0;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:9px;scrollbar-gutter:stable}
.nx-dock-intro{padding:16px 6px;color:var(--dsw-alias-label-tertiary)}
.nx-dock-intro h3{margin:0 0 6px;font-size:13px;font-weight:600;color:var(--dsw-alias-label-secondary);line-height:1.5}
.nx-dock-intro p{margin:0;font-size:11.5px;line-height:1.6}
.nx-dock-msg{font-size:12.5px;line-height:1.6;overflow-wrap:anywhere}
.nx-dock-msg.is-user{align-self:flex-end;max-width:92%;padding:7px 11px;border-radius:10px 10px 3px 10px;background:var(--dsw-alias-interactive-bg-hover-accent);color:var(--dsw-alias-label-primary);white-space:pre-wrap}
.nx-dock-msg.is-bot{align-self:stretch;max-width:100%;color:var(--dsw-alias-label-primary)}
.nx-dock-markdown{padding:0;max-width:none;font-size:12.5px;line-height:1.65}
.nx-dock-markdown h1{font-size:16px}
.nx-dock-markdown h2{font-size:14.5px}
.nx-dock-markdown h3{font-size:13px}
.nx-dock-markdown pre{font-size:11.5px}
.nx-dock-tool{border:.5px solid var(--dsw-alias-border-l1);border-radius:7px;background:var(--dsw-alias-bg-base);font-size:11px}
.nx-dock-tool summary{display:flex;align-items:center;gap:7px;padding:5px 9px;cursor:pointer;list-style:none;color:var(--dsw-alias-label-secondary)}
.nx-dock-tool summary::-webkit-details-marker{display:none}
.nx-dock-tool-name{flex:none;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10.5px;color:var(--dsw-alias-label-primary)}
.nx-dock-tool-summary{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--dsw-alias-label-tertiary)}
.nx-dock-tool-state{flex:none;font-size:10px;color:var(--dsw-alias-label-tertiary)}
.nx-dock-tool.is-failed .nx-dock-tool-state{color:var(--dsw-alias-state-error-primary)}
.nx-dock-tool-pre{margin:0;padding:7px 9px;border-top:.5px solid var(--dsw-alias-border-l1);overflow-x:auto;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10.5px;line-height:1.55;color:var(--dsw-alias-label-secondary);white-space:pre-wrap;overflow-wrap:anywhere;max-height:220px;overflow-y:auto}
.nx-dock-error{display:flex;flex-direction:column;gap:6px;padding:9px 11px;border:.5px solid color-mix(in srgb,var(--dsw-alias-state-error-primary) 45%,transparent);border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 8%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-state-error-primary);font-size:11.5px;line-height:1.55;overflow-wrap:anywhere}
.nx-dock-error-detail{color:var(--dsw-alias-label-tertiary);font-size:10.5px}
.nx-dock-error .nx-btn{align-self:flex-start;padding:3px 9px;font-size:11px}
.nx-dock-notice{padding:5px 9px;border-radius:6px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-tertiary);font-size:11px;text-align:center}
.nx-dock-approval{display:flex;flex-direction:column;gap:7px;padding:9px 11px;border:.5px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 45%,transparent);border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 8%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-label-secondary);font-size:11.5px;line-height:1.55}
.nx-dock-approval strong{color:var(--dsw-alias-label-primary)}
.nx-dock-approval .nx-btn{align-self:flex-start;padding:3px 9px;font-size:11px}
.nx-dock-thinking{display:flex;align-items:center;gap:8px;color:var(--dsw-alias-label-tertiary);font-size:11.5px;padding:2px 4px}
.nx-dock-thinking .nx-spinner{width:13px;height:13px}
.nx-dock-quote{flex:none;padding:6px 12px 0}
.nx-dock-quote-btn{appearance:none;display:inline-flex;align-items:center;gap:5px;max-width:100%;padding:3px 9px;border:.5px solid var(--dsw-alias-border-l1);border-radius:999px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-tertiary);font:inherit;font-size:10.5px;cursor:pointer}
.nx-dock-quote-btn span{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.nx-dock-quote-btn.is-on{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-interactive-bg-hover-accent)}
.nx-dock-composer{flex:none;display:flex;align-items:flex-end;gap:7px;padding:9px 12px 12px}
.nx-dock-composer textarea{flex:1;min-width:0;max-height:140px;padding:8px 11px;border:.5px solid var(--dsw-alias-border-l2);border-radius:9px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;line-height:1.55;resize:none;outline:none}
.nx-dock-composer textarea:focus{border-color:var(--dsw-alias-brand-primary)}
.nx-dock-send{appearance:none;flex:none;width:32px;height:32px;display:inline-flex;align-items:center;justify-content:center;border:none;border-radius:8px;background:var(--dsw-alias-button-primary-fill);color:var(--dsw-alias-label-primary-inverted);cursor:pointer}
.nx-dock-send:hover{background:var(--dsw-alias-button-primary-hover)}
.nx-dock-send:disabled{opacity:.45;cursor:default}
.nx-dock-open{position:absolute;right:16px;bottom:16px;z-index:24;box-shadow:0 8px 24px rgba(0,0,0,.18)}
.nx-dock-scroll::-webkit-scrollbar{width:10px}
.nx-dock-scroll::-webkit-scrollbar-thumb{background:var(--dsw-alias-scrollbar-bg-l2);border-radius:5px;border:2px solid transparent;background-clip:content-box}
.nx-dock-scroll::-webkit-scrollbar-thumb:hover{background:var(--dsw-alias-scrollbar-hover-l2);background-clip:content-box}
.nx-dock-scroll::-webkit-scrollbar-track{background:transparent}
@media (max-width:1100px){
  .nx-dock{width:320px}
}
@media (max-width:760px){
  .nx-dock{position:absolute;right:0;top:0;bottom:0;z-index:33;width:min(360px,94vw);box-shadow:0 0 32px rgba(0,0,0,.24)}
}
`

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-notes: dictionaries')
        const t = ctx.locale.bind(NS)
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
          inject: () => ({ t, ctx }),
        }, Workbench))
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 31,
          locale: NS,
          label: () => t('panel'),
        }, NotesIcon))
      },
    }
  },
})
