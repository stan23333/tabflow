# AGENTS.md — TabFlow 开发说明（给 Agent 与新接手的自己）

> 本文件是**项目级约定**，每次在这个仓库里干活前先读一遍。
> 进度真相源在 OpenChamber 的「项目知识 → 计划」面板，文件存放在
> `%USERPROFILE%\.config\openchamber\projects\<projectId>\plans\`（**不在仓库内**）；
> 每完成一项就更新那里的计划勾选与项目待办。
> 最后更新：2026-11-16

---

## 0. 一分钟上手

| 项 | 值 |
|---|---|
| 项目根 | `E:\personal_project\tabflow`（**独立 git 仓库**，父目录不是仓库） |
| 当前阶段 | Phase 0 已完成并提交，Phase 1 待开工 |
| 运行 | `npm.cmd run dev` |
| 类型检查 | `npm.cmd run typecheck` |
| 构建 | `npm.cmd run build` |
| 打包 | `npm.cmd run build:win`（mac 需在 macOS 上执行 `build:mac`） |
| 分支 | `master`（Phase 0 已提交） |

> **Windows 必须用 `npm.cmd`**：本机 PowerShell 执行策略禁止运行 `npm.ps1`。
> 依赖安装脚本被 npm 策略拦截过，若 `node_modules/electron/dist` 缺失：
> `node node_modules/electron/install.js`（国内网络先设 `$env:ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"`）。

---

## 1. 技术栈与锁定版本（不要随意升级）

| 依赖 | 版本 | 备注 |
|---|---|---|
| electron | 45.3.x | 规范要求 33+，此处取稳定新版 |
| electron-vite | 6.x | 主进程 / preload 默认 CJS |
| vite | 7.3.x | **不要升到 8**，见下方 plugin-react 说明 |
| @vitejs/plugin-react | 5.2.x | 6.x 的 peer 要求 vite ^8，升 vite 前不能动它 |
| react / react-dom | 19.3.x | |
| typescript | 5.9.x | 不要用 TS 7 原生版 |
| tailwindcss | 4.3.x | 无 `tailwind.config`，设计 token 在 `src/index.css` 的 `@theme` |
| zustand | 5.x | 选择器不要返回新数组/新对象（会触发无限重渲染） |
| chordsheetjs | 18.x | 主进程解析元数据；渲染层后续也用它排版 |
| chokidar | **4.0.3**（Phase 1 引入） | v6 是纯 ESM，会和 CJS 主进程冲突 |
| uuid | **11.x**（Phase 1 引入） | v14 是纯 ESM |
| @tombatossals/chords-db | 0.5.1（Phase 3 引入） | **包内没有 index.js**，只能 `import .../lib/guitar.json` |
| svguitar | 2.11（Phase 3 引入） | 依赖 DOM，只能进 renderer |
| pdfjs-dist | 6.x（Phase 2 引入） | 纯 ESM，只能进 renderer，worker 用 `?url` 导入 |

---

## 2. 目录与职责

```
electron/
  main.ts                 窗口创建、local-file:// 协议、单实例锁、启动示例曲库扫描
  preload.ts              contextBridge 暴露 window.api（白名单方法）
  ipc/library.ipc.ts      绑定文件夹、扫描、读取文本
  ipc/system.ipc.ts       平台信息、在文件夹中显示、打开外链
  services/library.service.ts  目录递归扫描、ChordPro 元数据解析、路径白名单
src/
  types/song.ts           共享数据模型（主进程与渲染层共用，只允许 type 导入）
  types/api.ts            window.api 的契约
  types/electron.d.ts     全局 Window 声明
  store/useLibraryStore.ts  曲库状态、扫描结果、收藏、预览
  lib/                    纯函数：筛选、格式化、cn
  components/layout/      TitleBar / Sidebar / AppShell / StatusBar
  components/library/     曲目列表
  components/viewer/      ChordPro 预览、工作区
samples/                  内置示例曲库（随应用打包）
docs/                     预留文档目录（计划已迁至 OpenChamber，不在仓库内）
```

---

## 3. 架构红线（改代码前必读）

1. **渲染进程没有 Node 能力**：`contextIsolation: true`、`sandbox: true`、`nodeIntegration: false`。
   新增系统能力只能加到 `preload.ts` + `src/types/api.ts` + 对应 IPC handler，三处同步。
2. **文件访问必须过白名单**：任何读文件都走 IPC；`local-file://` 由 `isPathAllowed()` 校验，
   只允许已绑定根目录内的路径，路径比较在 Windows 下不区分大小写。
3. **主进程不要 import 渲染层实现**，只允许 `import type` 共享类型。
4. **外部链接只允许 http/https**，主窗口拒绝任意导航。
5. **UI 全中文**；快捷键同时支持 `Cmd`（mac）与 `Ctrl`（Windows），提示文案按平台切换。
6. **换行符**：所有文本文件保持 **CRLF + UTF-8 无 BOM**（`.gitattributes` 已约束）。
7. **不擅自提交**：不要执行 `git commit` / `git push`，除非用户明确要求。
8. **不做假按钮**：未接入的功能要显式标注阶段（如「Phase 2 接入」），不要留点击无反应的控件。

---

## 4. 数据与状态约定

- `Song.id` 当前是 `sha1(规范化绝对路径).slice(0,16)`，保证同一文件重复扫描 id 稳定。
  Phase 1 引入索引库后，id 仍按此规则生成，另存 `filePath`，避免升级后收藏/歌单丢失。
- `favorite` 目前存在 `localStorage('tabflow.favorites.v1')`，**仅 Demo 行为**；
  Phase 1 要合并进索引库，并做一次性迁移（localStorage → DB）。
- 扫描结果里的 `isSample` 用来区分内置示例目录，UI 上不要把它当成用户曲库。
- 曲库根目录只在用户主动「绑定文件夹」或扫描示例库时加入白名单，不要提供任意路径读取接口。

---

## 5. 已知坑

- **端口**：renderer dev server 固定 `5174` + `strictPort`，被占用会直接启动失败，不要随便改端口。
- **electron-vite 产物**：`out/main/index.js`、`out/preload/index.js`、`out/renderer/`；
  `package.json` 的 `main` 指向 `out/main/index.js`，不要改成 `src/`。
- **CSP**：`index.html` 的 CSP 已允许 `local-file:` 与 dev 的 ws；新增协议/资源类型要同步 CSP。
- **React 19 + zustand**：`useLibraryStore((s) => ({...}))` 这种返回新对象的写法必须配 `useShallow`，
  否则会不断触发 `getSnapshot` 变化；当前代码用「基本字段分开取 + useMemo」规避。
- **chordsheetjs 18**：`new ChordProParser().parse(src)`，元数据用 `metadata.getSingleMetadataValue('title')`；
  解析失败要按单文件降级，不要中断整次扫描。
- **@tombatossals/chords-db**：包名 import 会直接报模块找不到，必须走 `lib/guitar.json`；
  结构为 `chords[根音][suffix].positions[]`（`frets`/`fingers`/`baseFret`/`barres`）。
- **svguitar**：UMD 自包含，无 svgdom 运行时依赖，但必须有 DOM，只能在 renderer 用。
- **pdfjs-dist 6**：纯 ESM；worker 用 `import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'`。
- **示例曲库路径**：`app.getAppPath()/samples`，打包时由 `electron-builder.yml` 的 `files` 带进去。

---

## 6. 每阶段验收方式

1. `npm.cmd run typecheck` 零错误。
2. `npm.cmd run build` 三端产物通过。
3. 启动应用人工冒烟：窗口、扫描、搜索、选中、预览、快捷键。
4. 需要看真实渲染时可用 CDP（临时手段，不写进产品代码）：
   ```powershell
   node_modules\electron\dist\electron.exe . --remote-debugging-port=9222
   ```
   然后通过 `http://127.0.0.1:9222/json` 拿页面，用 Node 内置 `WebSocket` 调
   `Page.captureScreenshot` 截图核对。
5. 每阶段结束**停下来等用户验收**，通过后才进入下一阶段。

---

## 7. 迁移到另一台机器

- `node_modules/`、`out/`、`release/` 都在 `.gitignore` 里，**不要**打进压缩包；
  它们含平台相关二进制，跨系统迁移会坏。
- 迁移后执行：`npm.cmd install` → 必要时 `node node_modules/electron/install.js` → `npm.cmd run dev`。
- `.git` 里没有账号密码，换 git 账号不影响本地文件与历史；
  推送到新账号时只需 `git remote set-url` 并用新账号的 `user.name` / `user.email` 提交。
- 打包命令（保留 `.git` 历史、排除依赖与产物）：
  ```powershell
  cd E:\personal_project
  robocopy tabflow tabflow-migrate /E /XD node_modules out release
  Compress-Archive -Path tabflow-migrate -DestinationPath tabflow-migrate.zip
  Remove-Item -Recurse -Force tabflow-migrate
  ```

### 7.1 OpenChamber 自身的数据（不在仓库里）

| 数据 | 位置 | 随仓库压缩包迁移 |
|---|---|---|
| 笔记 / 待办 / 计划索引 | `%USERPROFILE%\.config\openchamber\projects\<projectId>\context.json` | ❌ 需单独拷贝 |
| 计划正文（项目知识） | `%USERPROFILE%\.config\openchamber\projects\<projectId>\plans\*.md` | ❌ 需单独拷贝 |
| 会话与消息 | `%USERPROFILE%\.local\share\opencode\opencode.db`（+ WAL） | ❌ 体积大，可选 |
| 导读（Walkthrough）缓存 | `%USERPROFILE%\.config\openchamber\walkthroughs\{entries,pointers}` | ❌ 缓存，可重新生成 |
| 应用设置 / 凭据 | `%USERPROFILE%\.config\openchamber\settings.json`、`auth.json`、`jwt-secret` | ❌ 含凭据，禁止入库 |

- `projectId = 'path_' + base64url(项目绝对路径，正斜杠)`，例如
  `E:/personal_project` → `path_RTovcGVyc29uYWxfcHJvamVjdA`。
  换机器后路径变了，必须按新路径重算 id，并把 `context.json` 放进新 id 目录。
- 项目知识面板：右侧栏「项目知识」→ 笔记 / 待办 / 计划；当前项目（`E:/personal_project`）已写入 Phase 1 待办与计划。
- 导读（Walkthrough）是对某次改动的 AI 引导式阅读，**不是进度记录**；
  进度仍然只认 OpenChamber 计划与待办的勾选。

---

## 8. 下一步

按 OpenChamber「项目知识 → 计划」里的 Phase 1 执行（对应待办已建）：
chokidar 监听 + JSON 索引库 + 元数据抽屉 + 歌单拖拽排序。
用户明确同意开始前不要动 Phase 1 之外的任何重构。
