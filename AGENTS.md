# AGENTS.md — TabFlow 开发说明（给 Agent 与新接手的自己）

> 本文件是**项目级约定**，每次在这个仓库里干活前先读一遍。
> 进度真相源：OpenChamber「项目知识 → 计划 / 待办」。
> 仓库里的 `docs/PLAN.md` 与 `.openchamber/state/` 是**导出快照**，
> 每阶段结束运行 `npm.cmd run state:export` 刷新；迁移只依赖这些快照。
> 最后更新：2026-11-17

---

## 0. 一分钟上手

| 项 | 值 |
|---|---|
| 项目根 | `E:\personal_project\tabflow`（**独立 git 仓库**，父目录不是仓库） |
| 当前阶段 | Phase 0–8 完成；Phase 9 图标与打包进行中（图标已接入） |
| 运行 | `npm.cmd run dev` |
| 类型检查 | `npm.cmd run typecheck` |
| 构建 | `npm.cmd run build` |
| 打包 | 本地：`npm.cmd run build:win` / `build:mac`；云端：GitHub Actions `Build` workflow（Windows + Intel Mac，未签名） |
| 刷新进度快照 | `npm.cmd run state:export`（面板 → `docs/PLAN.md` + `.openchamber/state`） |
| 导出会话记录 | `npm.cmd run history:export` |
| 生成迁移包 | `npm.cmd run pack:migration`（输出到父目录的 zip） |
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
  services/library.service.ts  目录扫描、chokidar 监听、改名重联、元数据 / 歌单
  services/database.service.ts JSON 索引库（防抖 + 原子写 + .bak 备份）
  services/practice.service.ts SQLite 练习记录、心跳、统计
  services/theme.service.ts   主题偏好、nativeTheme、窗口底色与标题栏配色
src/
  types/song.ts           共享数据模型（主进程与渲染层共用，只允许 type 导入）
  types/api.ts            window.api 的契约
  types/theme.ts          主题偏好（system / light / dark）
  types/electron.d.ts     全局 Window 声明
  lib/pdf.ts              pdfjs worker / cmaps / local-file URL 配置
  lib/theme.ts            主题解析、localStorage、<html data-theme>
  lib/chordpro-engine.ts  移调 / 当前调
  lib/chordpro-new.ts     新建曲谱模板（按原调生成和弦进行）
  lib/chord-diagrams.ts   chords-db 查询、和弦名归一化、svguitar 渲染
  lib/image-utils.ts      canvas 旋转 / JPEG-PNG 编码
  store/useThemeStore.ts  主题状态与系统外观订阅
  store/useImg2PdfStore.ts  图片拼谱列表、标题、页面规格
  store/usePracticeStore.ts 练习计时、统计
  store/useLibraryStore.ts  曲库状态、扫描结果、收藏、预览
  lib/                    纯函数：筛选、格式化、cn
  components/layout/      TitleBar / Sidebar / AppShell / StatusBar
  components/library/     曲目列表、元数据抽屉、歌单弹窗
  components/viewer/      PdfViewer / AutoScroller / ChordProReader / 工作区
  components/chordpro/    ChordProStudio / SyntaxToolbar / ChordDiagramBar / PrintTemplate
  components/img2pdf/     ImageToPdfStudio / SortableImageCard / ExportPdfModal
  components/practice/    PracticeHeatmap（日/周/月/年 + 记录弹窗）
samples/                  内置示例曲库（随应用打包）
docs/                     进度快照（PLAN.md）、迁移指南、会话记录
scripts/                  项目知识快照导出/导入、会话导出
.openchamber/state/       项目知识快照（计划 / 待办 / 笔记）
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
   **字号基准**：正文比原始大 1px（13–14px），辅助 11–12px；和弦卡片保持大 2px（名字 13px、横按数字 52）。新增 UI 不要低于 11px。
6. **换行符**：所有文本文件保持 **CRLF + UTF-8 无 BOM**（`.gitattributes` 已约束）。
7. **不擅自提交**：不要执行 `git commit` / `git push`，除非用户明确要求。
8. **不做假按钮**：未接入的功能要显式标注阶段（如「Phase 2 接入」），不要留点击无反应的控件。
9. **打包永远最后**：图标与安装包排在所有功能、体验、性能之后；不要用打包验证中间改动。

---

## 4. 数据与状态约定

- `Song.id` 是 `sha1(规范化绝对路径).slice(0,16)`；改名时保留 id，只更新 `filePath`，歌单/收藏不会断。
- 索引库：`app.getPath('userData')/data/library.json`，300ms 防抖 + `tmp → rename` + `.bak` 备份。
- 收藏已入库；旧版 `localStorage('tabflow.favorites.v1')` 通过 `migrateFavorites` 一次性迁移，
  `pendingFavorites` 兜底扫描期间尚未出现的文件。
- 文件监听 300ms 合并事件；删除保留孤儿 30 天；改名按「大小 + 前 128KB 哈希」重联。
- 缺失文件仍在索引库里（`missing`），UI 默认过滤，状态栏显示数量。
- PDF 阅读位置存在 `settings.readingPositions[songId]`（page / ratio / scale / mode），
  由 `library:getReadingPosition` / `library:saveReadingPosition` 读写。
- 工坊保存：`library:writeText` 保留源文件 CRLF/BOM；另存为统一 CRLF、无 BOM，
  目标在曲库内时由 watcher 自动入库。
- 重命名：曲目走 `library:renameSong`（Song.id 不变，只更新 title / filePath / fileName），
  文件夹走 `library:renameRoot`（目录改名后重写所有子路径并重启 watcher）；不要在渲染层直接改路径。
- 图片拼谱：导入的图片路径加入会话级 allowlist（`local-file://` 可读）；
  旋转/编码在渲染层完成，主进程只接收页面字节并用 pdf-lib 合成。
- 练习记录：SQLite `userData/data/practice.db`，表 `practice_segment`
  （day / started_at / ended_at / duration_sec）；30s 心跳 + 退出前 flush，
  跨午夜按本地日期拆段。
- 主题：偏好存在 `localStorage('tabflow.theme')`（system / light / dark），
  主进程另存 `userData/theme.json` 用于开窗前的窗口底色；`nativeTheme.themeSource`
  是唯一真源，渲染层通过 `prefers-color-scheme` 解析，主进程在系统外观变化时推送
  `system:themeChanged`。
- 配色一律用 `src/index.css` 的 `--color-*` token；亮色覆盖在
  `:root[data-theme='light']`，不要在组件里写死十六进制。
- 扫描结果里的 `isSample` 用来区分内置示例目录，UI 上不要把它当成用户曲库。
- 曲库根目录只在用户主动「绑定文件夹」或扫描示例库时加入白名单，不要提供任意路径读取接口。

---

## 5. 已知坑

- **端口**：renderer dev server 固定 `5174` + `strictPort`，被占用会直接启动失败，不要随便改端口。
- **electron-vite 产物**：`out/main/index.js`、`out/preload/index.js`、`out/renderer/`；
  `package.json` 的 `main` 指向 `out/main/index.js`，不要改成 `src/`。
- **图标**：打包图标固定为 `build/icon.ico` / `build/icon.icns`（electron-builder 已显式配置），
  标题栏使用 `src/assets/app-icon.png`（256 源图，Vite 打包）；换图标时三处一起替换。
- **CSP**：`index.html` 的 CSP 已允许 `local-file:` 与 dev 的 ws；新增协议/资源类型要同步 CSP。
- **主题**：切换后要同时更新 `nativeTheme.themeSource`、窗口 `backgroundColor` 和
  Windows `setTitleBarOverlay`（`electron/services/theme.service.ts` 已封装）；
  `prefers-color-scheme` 的 change 事件在 Electron 下不总是触发，系统外观变化以主进程
  `nativeTheme: updated` 推送为准。新增颜色只用 token，否则亮色模式会露出深色块。
- **React 19 + zustand**：`useLibraryStore((s) => ({...}))` 这种返回新对象的写法必须配 `useShallow`，
  否则会不断触发 `getSnapshot` 变化；当前代码用「基本字段分开取 + useMemo」规避。
- **chordsheetjs 18**：`new ChordProParser().parse(src)`，元数据用 `metadata.getSingleMetadataValue('title')`；
  解析失败要按单文件降级，不要中断整次扫描。
- **@tombatossals/chords-db**：包名 import 会直接报模块找不到，必须走 `lib/guitar.json`；
  结构为 `chords[根音][suffix].positions[]`（`frets`/`fingers`/`baseFret`/`barres`）。
- **svguitar**：UMD 自包含，无 svgdom 运行时依赖，但必须有 DOM，只能在 renderer 用。
- **和弦图尺寸**：没有空弦 / 闷弦标记的横按和弦会少顶部一行（viewBox 400×318），已统一补到 400×369.2；横按条需裁到弦中心，否则会戳出网格。
- **pdfjs-dist 6**：纯 ESM；worker 用 `import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'`。
- **PDF 资源**：cmaps / standard_fonts 由 `vite-plugin-static-copy` 复制到 `out/renderer/pdfjs/`；
  生产端用 `app://tabflow/` 加载 renderer，`local-file://` 负责用户 PDF（已开 CORS）。
- **PDF 渲染**：同一个 canvas 不能并发 `render()`；缩放或可见性变化要等旧 `RenderTask` 结束再开新任务。
- **阅读位置**：恢复时 `scrollHeight` 可能还没算好，直接写会存成 0；用重试 + 页码兜底。
- **chords-db**：只能导入 `lib/guitar.json`；`chords[根音]` 是**数组**，按 `suffix` 查找；
  `frets` 是相对 `baseFret` 的品格，`-1` 表示闷音。
- **svguitar**：`fingers` 的弦号 **1 = 高音 E（最右）**，6 = 低音 E（最左）；chords-db 的 `frets` 数组相反（0 = 低音 E），传参时必须翻转，否则整张图左右镜像。横按条从 `fromString` 向右画，`fromString` 取低音侧（弦号大）。
- **printToPDF**：工坊导出走主进程隐藏窗口 + 临时 HTML，字体用系统中文栈；
  `preferCSSPageSize` 让 A4 由 CSS `@page` 控制。
- **图片拖拽**：真实文件用 `webUtils.getPathForFile`；合成 File 取不到路径时退回 blob URL。
  CSP 的 `img-src` 必须包含 `blob:`，否则卡片缩略图空白。
- **pdf-lib 页面**：图片先在前端旋转成最终像素尺寸，主进程只做缩放/居中；
  `original` 规格按 96 DPI 换算 pt。
- **node:sqlite**：Electron 45 自带 Node 24.22，可直接 `import { DatabaseSync } from 'node:sqlite'`；
  不需要 native rebuild。日期统计按**本地时区**存 `YYYY-MM-DD`，不要用 UTC。
- **练习库**：`practice.db` 独立于 `library.json`；删除它只清练习记录，不动曲库。
- **示例曲库路径**：`app.getAppPath()/samples`，打包时由 `electron-builder.yml` 的 `files` 带进去。
- **索引库位置**：`app.getPath('userData')/data/library.json`；本地清空索引直接删这个文件（不要做 UI 清库入口）。
- **chokidar 4**：主进程用命名导入 `import { watch } from 'chokidar'`，不要升到纯 ESM 的 v6。
- **监听时序**：`awaitWriteFinish` 400ms + 300ms 批处理；改名识别靠「大小 + 前 128KB 哈希」，测试时等约 1s 再断言。
- **性能观测**：扫描结束主进程会打印「曲库扫描完成 … 用时 Xms」，回归时看这一行。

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

## 7. 迁移到另一台机器（只压 tabflow）

完整步骤见 [`docs/MIGRATION.md`](docs/MIGRATION.md)，这里只列约束：

- 压缩包只包含 `tabflow`，**排除** `node_modules/`、`out/`、`release/`。
- 进度、待办、计划正文、会话记录都已快照进仓库：
  - `docs/PLAN.md` —— 计划正文快照（只读，不要手改）
  - `.openchamber/state/context.json` + `plans/` —— 笔记 / 待办 / 计划元数据
  - `docs/history/*.md` —— 会话记录
- 新机器恢复顺序（**Intel Mac**）：
  1. `npm install`（必要时 `node node_modules/electron/install.js`）
  2. `node scripts/project-state.mjs import`（按新路径重算 projectId）
  3. 在 OpenChamber 把当前文件夹添加为项目 → 检查「项目知识」
  4. 需要旧练习数据时：退出应用后把 `migration-data/practice.db` 复制到 `~/Library/Application Support/tabflow/data/`
  5. `npm run dev`
- `.git` 不含账号密码，换 git 账号不影响历史；
  推送时设置新的 `user.name` / `user.email` 与 remote 即可。
- 出发前刷新快照：`npm.cmd run state:export` + `npm.cmd run history:export`。

### 7.1 哪些东西不在仓库里

| 数据 | 位置 | 处理 |
|---|---|---|
| API 密钥 / 应用设置 | `%USERPROFILE%\.config\openchamber\settings.json`、`auth.json`、`jwt-secret` | 新机器重新登录；**禁止入库** |
| 实时会话库 | `%USERPROFILE%\.local\share\opencode\opencode.db`（数百 MB） | 不迁移；用 `docs/history` 代替 |
| 导读（Walkthrough）缓存 | `%USERPROFILE%\.config\openchamber\walkthroughs\` | 不迁移，需要时重新生成 |
| 项目知识的本机副本 | `%USERPROFILE%\.config\openchamber\projects\<projectId>\` | 由 `project-state.mjs import` 生成 |
| 练习记录 | `%APPDATA%\tabflow\data\practice.db` | **已随迁移包提供**：`migration-data/practice.db`，按 MIGRATION 第 5 节恢复 |
| 曲库索引 | `%APPDATA%\tabflow\data\library.json` | 路径绑定旧机器，不迁移；新机器重新绑定曲库目录 |

- `projectId = 'path_' + base64url(项目绝对路径，正斜杠，盘符大写)`；
  路径变化必须重算，脚本已内置。
- 导读（Walkthrough）是对某次改动的 AI 引导式阅读，**不是进度记录**；
  进度以项目知识面板与 `docs/PLAN.md` 快照为准。

---

## 8. 下一步

按 OpenChamber「项目知识 → 计划」里的 Phase 9 执行：
macOS dmg 实测、Windows NSIS（GitHub Actions 云端出包）、README 截图与最终快照。
交接目标是 **Intel Mac**；功能与稳定性已收口，不要再改功能。
用户明确同意开始前不要动 Phase 9 之外的任何重构。
