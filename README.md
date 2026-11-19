# TabFlow

吉他谱管理与 ChordPro 排版工作台（Electron + React + TypeScript）。
当前处于 **Phase 9（图标与打包）**：功能与稳定性已收口，图标已接入，待出 Windows 安装包。

## 运行

```bash
npm install
npm run dev
```

> Windows 上如果 PowerShell 报 `npm.ps1 无法加载`，请使用 `npm.cmd`。
>
> 如果启动时报 `Electron failed to install correctly`，说明 npm 的依赖安装脚本被策略拦截，
> 手动执行一次 `node node_modules/electron/install.js` 即可（国内网络可先设置
> `$env:ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"`）。

## 构建

```bash
npm run build        # 类型检查 + 三端产物（out/）
npm run build:win    # Windows NSIS 安装包（release/）
npm run build:mac    # macOS dmg + zip（arm64 / x64，建议在 macOS 上执行）
npx electron-builder --mac --x64   # 只要 Intel Mac 产物
```

Windows 与 Intel Mac 安装包也可以交给 GitHub Actions：
Actions → **Build** → Run workflow，选择 `windows` / `mac-intel` / `both`，
产物在该次运行的 Artifacts 里下载（未签名，SmartScreen / Gatekeeper 会提示）。

## 已实现

- Electron 45 + electron-vite 6 + React 19 + TypeScript 5.9 + Tailwind CSS 4
- 主进程 / preload / 渲染进程三端分离，`contextIsolation` + `sandbox` 开启
- `local-file://` 自定义协议，仅允许读取已绑定曲库目录内的文件（防目录穿越）
- 目录递归扫描：`.pro` `.cho` `.chordpro` `.chopro` `.crd` 文本谱与 PDF / 图片
- 用 chordsheetjs 解析 `{title}` `{artist}` `{key}` `{capo}` `{tempo}` `{tags}`
- 本地 JSON 索引库（防抖、原子写、`.bak` 备份），启动先展示旧索引再后台补扫
- chokidar 增量监听：新增 / 修改 / 删除 / 改名即时更新，改名保留收藏与歌单
- 元数据抽屉：标题 / 歌手 / 原调 / Capo / BPM / 标签 / 收藏
- 歌单：新建 / 重命名 / 删除、加入曲目、dnd-kit 拖拽排序
- 最近练习：打开曲目自动记录时间与次数，可按练习排序
- PDF 阅读器：单页 / 双页并排、连续滚动、可视页虚拟渲染、50–400% 缩放
- 自动滚屏：0–10 档（0 = 关闭）、空格播放/暂停、滚轮临时接管
- 阅读位置记忆：页码 + 滚动比例 + 缩放 + 单双页，重启后恢复
- ChordPro 实时移调（±11 半音）与当前调显示，不改源文件
- ChordPro 工坊：行号编辑器 + 200ms 实时预览、语法快捷插入
- 和弦指法图：chords-db + svguitar，支持多把位切换与未知和弦降级
- A4 PDF 导出：中文歌词、内联指法图、分页控制，保存对话框
- 保存回源文件（保留 CRLF/BOM）与另存为
- 图片拼谱：多选 / 拖拽导入、旋转、拖拽排序、大图预览
- PDF 合成：A4 留边 / A4 满版 / 原图尺寸，JPEG / PNG 质量，导出自动入库
- 练习计时：开始 / 结束、状态栏实时计时、30s 心跳与退出补写
- 练习热力图：日 / 周 / 月 / 年视图，周一起始，5 档颜色、当日明细与连续天数
- 搜索（⌘/Ctrl + K）、类型筛选、排序、↑↓ 键盘切换、缺失文件提示
- 主题：浅色 / 深色 / 跟随系统；`nativeTheme` 同步 Windows 标题栏按钮与 macOS 原生控件
- 阅读器头部压缩为单行，PDF 默认「适应页面」，打开即见整页
- ChordPro 阅读预览（和弦行内高亮、段落注释）
- 紧凑阅读：右侧 2 / 3 列指法图，无内部滚动条
- macOS `hiddenInset` 与 Windows `titleBarOverlay` 自适应顶栏
- 多曲库文件夹、批量删除到系统回收站、曲目 / 文件夹重命名
- 错误边界与错误日志（`userData/logs`），异常不白屏
- 中文 UI、明暗主题 token、应用图标（ico / icns）

## 尚未接入

- Phase 9：Windows NSIS 安装包、macOS 配置审阅、README 截图（图标已就绪）

## 进度与迁移

- Phase 0–8 已完成；Phase 9（图标与打包）进行中：图标已接入，待出包。
- 进度在 OpenChamber 右侧栏「项目知识 → 计划 / 待办」维护；
  仓库内的 `docs/PLAN.md` 与 `.openchamber/state/` 是导出快照，
  阶段结束时执行 `npm.cmd run state:export` 刷新。
- **迁移只需压缩本文件夹**：解压 → `npm install` → `node scripts/project-state.mjs import`。
  下一台机器是 **Intel Mac**，完整步骤（含练习记录恢复、云端出包）见
  [`docs/MIGRATION.md`](docs/MIGRATION.md)。
- 会话记录见 `docs/history/`；给 Agent 的约定、踩坑与阶段闸门见 [`AGENTS.md`](AGENTS.md)。

## 目录

```
electron/              主进程、preload、IPC、扫描服务
src/                   渲染层（React + zustand）
src/components/chordpro/  ChordPro 工坊、指法图、A4 打印模板
src/components/img2pdf/   图片拼谱、排序卡片、导出弹窗
src/components/practice/  练习热力图与当日记录
samples/               内置示例曲谱（随应用打包）
docs/PLAN.md           进度快照（由项目知识面板导出）
docs/MIGRATION.md      换机器 / 交接步骤
docs/history/          会话记录（Markdown）
scripts/               项目知识快照与会话导出脚本
.openchamber/state/    项目知识快照（计划 / 待办 / 笔记）
AGENTS.md              给 Agent 的项目约定与踩坑记录
```

## 安全约定

- 渲染进程无 Node 能力，只能通过 `window.api` 暴露的白名单方法访问系统
- 文件读取只允许已绑定根目录，路径比较在 Windows 下不区分大小写
- 外部链接只允许 `http/https`，主窗口拒绝任意导航
