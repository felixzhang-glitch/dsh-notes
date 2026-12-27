# dsh-notes

[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 的笔记 + 本地项目工作台插件：内置 Notion 风格笔记（目录树、代码 / 实时可编辑预览双模式），也可添加任意本地目录作为项目，浏览文件树、高亮编辑代码与文本，右侧会话坞绑定真实 DSH 会话读改项目文件。存储仍是本机文件，即开即用，无账号、无云同步

## 特性

- **页面树**：目录与页面自由组织，新建、重命名、创建副本、删除，拖动归类与排序
- **双模式（参考 Winc）**：只保留 **代码** 与 **预览**。代码模式编辑原始 Markdown；预览模式实时渲染并支持点击任意块就地编辑 Markdown，随时切回代码
- **实时预览编辑**：预览直接以最新源码渲染；正在编辑的块显示 Markdown 原文，失焦或 `Ctrl/Cmd + Enter` 后立即渲染并同步大纲；支持标题、粗体 / 斜体 / 删除线、行内代码、链接、引用、列表、待办、代码块工具栏与代码块一键复制
- **本地优先**：每篇笔记一个 `.md` 文件，原子写入，逐字保留原 Markdown，不做富文本往返改写
- **自动保存**：停止输入约 0.5 秒落盘，切换页面、隐藏窗口或离开时补存，失败可点击重试
- **全文搜索**：按标题和正文搜索，结果带命中片段
- **大纲导航**：从正文标题自动生成，滚动高亮当前章节，点击跳转
- **导出**：单篇笔记导出为 `.md`
- **多项目工作台**：左侧切换器添加 / 重命名 / 排序多个本地目录项目，名称自定义；内置「笔记」工作区保持不变
- **文件树与代码编辑**：懒加载目录树、新建 / 重命名 / 删除、内容搜索；CodeMirror 6 语法高亮（Markdown / JS / TS / JSON / YAML / Python / Shell 等），Markdown 可切换预览；自动保存、外部修改检测与冲突处理
- **会话坞**：每个项目绑定一个真实 DSH 会话（cwd = 项目目录，当前默认模型 + 完整工具），右侧坞内对话、停止、新建，可一键跳回原生会话视图；审批等待时提示跳转处理
- **零运行时依赖**：Tiptap 与 CodeMirror 各自打成自包含 chunk，首次进入对应视图才懒加载

## 安装

需要一个运行中的 DeepSeek Harness 实例

```bash
git clone https://github.com/felixzhang-glitch/dsh-notes.git
```

在 DSH 的 **Plugins → Add plugin** 中选择克隆下来的目录，插件行 id 与包名均为 `dsh-notes`。首次安装会写入一篇可删除的《使用说明》

## 使用

- 顶栏切换 **代码 / 预览**（默认预览）；预览模式点击任意段落、标题、代码块或表格即可就地编辑对应 Markdown，工具栏覆盖常用格式，待办复选框可直接勾选
- 页面行悬停或右键可重命名、创建副本、删除、移到根目录；目录行可在目录内直接新建页面
- 拖动页面到目录标题即可归类，拖到另一条页面之前可调整顺序，目录之间也可拖动排序
- `Ctrl/Cmd + \` 收起目录进入纯正文视图；大纲可一键隐藏，两者状态都会记住
- 右上角菜单可导出当前笔记或删除它

### 项目工作台

- 左侧顶部切换器选择「笔记」或已添加的项目；「添加项目」填写名称与绝对路径（支持浏览选择），「管理项目」可重命名、排序、移除（不删本地文件）
- 项目内懒加载文件树：目录展开、新建文件 / 目录、重命名、删除（仅空目录）、复制路径；搜索框按文件内容搜索
- 打开文件进入代码编辑：语法高亮、行号、折叠、搜索；Markdown 可切换预览；停止输入约 0.5 秒自动保存，`Ctrl/Cmd + S` 立即保存
- 文件被外部修改（例如会话里的 agent 改了它）时自动重载或提示冲突，可重新加载 / 覆盖保存
- 右侧会话坞绑定当前项目的 DSH 会话：直接发消息让 agent 读改项目文件；「引用当前文件」把打开的文件路径并入消息；支持停止、新建会话、跳回原生会话视图；审批等待时提示去原生会话处理

## 快捷键

| 快捷键 | 作用 |
| --- | --- |
| `Ctrl/Cmd + S` | 立即保存 |
| `Ctrl/Cmd + P` | 聚焦搜索 |
| `Ctrl/Cmd + \` | 收起 / 展开目录 |
| `Ctrl/Cmd + Alt + N` | 新建页面 |
| `Ctrl/Cmd + B / I / K` | 粗体 / 斜体 / 链接 |
| `Esc` | 取消预览中的块编辑并还原该块 |
| `Ctrl/Cmd + Enter` | 完成预览中的块编辑并立即渲染 |
| `Tab` | 在代码或块编辑器中插入两个空格 |

## 数据安全

Markdown 是唯一存储，代码与预览都直接读写原文件：

- **不改写原文**：预览模式只在源码行范围内替换正在编辑的块，不做富文本 parse/serialize 往返；HTML、脚注、缩进代码块、Setext 标题等原样保留，也不会弹出源码保护横幅
- **渲染安全**：原始 HTML 不执行、按文本展示；链接只放行 `http(s)` 和 `mailto`，图片只放行 `http(s)`

## 数据存储

```
~/.dsh/dsh-notes/
  index.json                   目录与页面元数据
  notes/<uuid>.md              每篇笔记一个 Markdown 文件
  backups/<uuid>.<时间>.md      历史备份（存储层 backup 接口保留）
  projects.json                项目列表（名称、路径、顺序）
  sessions.json                项目 → DSH 会话绑定
```

项目文件本身留在原目录，插件只做受限读写：相对路径、拒绝 `..` 与符号链接逃逸、单文件 2 MB 上限、二进制拒绝编辑、保存带 mtime 冲突检测

写入是原子的；索引损坏时会备份为 `index.corrupt-<time>.json` 并从 `notes/*.md` 重建。删除目录会连同其中的笔记一起永久删除，没有回收站

## 架构

| 模块 | 职责 |
| --- | --- |
| `index.js` | Host：在 `/api/dsh-notes` 下注册需要认证的精确路由（`state` / `note` / `search` / `fs/tree` / `fs/file` / `fs/search` / `session/events` / `action`），写操作校验同源，卸载时释放路由 |
| `lib/store.js` | 笔记存储层：串行化所有变更，校验 id / 标题 / 正文大小，原子写、索引恢复、全文搜索、保存前备份 |
| `lib/projects.js` | 项目注册表 + 受限文件访问：路径安全、懒加载树、内容搜索、原子保存与 mtime 冲突检测 |
| `lib/session-dock.js` | 会话坞：结构化访问 DSH `agents` / `agentPresets` / `sessionPersistence` 服务，创建 / 恢复项目会话，`followup` 收消息，日志投影为紧凑转录 |
| `client.js` | 主面板：Workbench 根（项目切换 + 会话坞）、笔记双模式（代码 / 实时可编辑预览）、项目文件树与代码编辑、自动保存 |
| `src/editor/` → `client.editor.js` | 早期 Tiptap 富文本 chunk（保留构建与测试，笔记主界面已不再加载） |
| `src/code/` → `client.code.js` | CodeMirror 6 代码编辑 chunk（多语言高亮、主题适配），esbuild 自包含打包，按需加载 |

运行时没有 npm 依赖，Tiptap 与 CodeMirror 只存在于构建产物中；DSH 服务全部结构化访问，不 import host 包

## 开发

```bash
npm install
npm run build        # src/editor -> client.editor.js、src/code -> client.code.js，并 touch client.js 触发 DSH 热更新
npm test             # Host 与核心工具测试（无额外依赖）
npm run test:editor  # 编辑器、序列化、兼容性闸门测试
npm run check        # 语法检查
```

`client.editor.js` 与 `client.code.js` 是提交进仓库的构建产物，改动 `src/editor` / `src/code` 后必须重新 `npm run build`。DSH 通过客户端文件的修订号给 chunk 做版本，因此构建脚本会顺带 touch `client.js`，让运行中的页面换到新 chunk

## 限制

- 单机单用户，没有账号、同步或回收站
- 单篇正文上限 2 MB；预览渲染覆盖常用 Markdown 子集，内嵌 HTML 等按纯文本展示，编辑时显示原始 Markdown
- 预览编辑以块为单位修改 Markdown 源码，没有所见即所得光标、斜杠命令或跨块拖拽手柄
- 拖拽依赖 HTML5 Drag and Drop，触屏设备请用行菜单里的「移到根目录」等操作
- 项目文件编辑上限 2 MB，二进制与符号链接不支持；删除目录仅限空目录
- 会话坞按步骤轮询转录，不做 token 级流式；审批与提问在原生会话视图处理；不支持图片附件
- 项目会话使用创建时的默认模型；换模型请到原生会话视图

---

[![](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)
