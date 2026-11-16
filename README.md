# TabFlow

本地优先的吉他谱管理与 ChordPro 排版工作台（Electron + React + TypeScript）。
当前为 **Phase 0 可运行 Demo**：真实桌面窗口、本地目录扫描、ChordPro 元数据解析与阅读预览。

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
npm run build:mac    # 仅建议在 macOS 上执行
```

## 已实现（Demo）

- Electron 45 + electron-vite 6 + React 19 + TypeScript 5.9 + Tailwind CSS 4
- 主进程 / preload / 渲染进程三端分离，`contextIsolation` + `sandbox` 开启
- `local-file://` 自定义协议，仅允许读取已绑定曲库目录内的文件（防目录穿越）
- 目录递归扫描：`.pro` `.cho` `.chordpro` `.chopro` `.crd` 文本谱与 PDF / 图片
- 用 chordsheetjs 解析 `{title}` `{artist}` `{key}` `{capo}` `{tempo}` `{tags}`
- 启动时自动载入 `samples/` 示例曲库；可随时绑定自己的文件夹
- 搜索（⌘/Ctrl + K）、类型筛选、排序、收藏（本地持久化）、↑↓ 键盘切换
- ChordPro 阅读预览（和弦行内高亮、段落注释）
- macOS `hiddenInset` 与 Windows `titleBarOverlay` 自适应顶栏
- 中文 UI、深浅统一的暗色设计 token

## 尚未接入

- Phase 1：文件监听（chokidar）、JSON 索引库、元数据编辑、歌单拖拽排序
- Phase 2：pdf.js 阅读器、双页 / 缩放 / 自动滚屏、实时移调
- Phase 3：ChordPro 工坊（编辑器 + 实时预览 + 和弦指法图 + printToPDF）
- Phase 4：图片拼谱（旋转 / 排序 / pdf-lib 合成）
- Phase 5：打包图标、错误边界、性能打磨

## 进度

- Phase 0（可运行骨架）已完成并提交；Phase 1（曲库引擎）待开工。
- 计划与待办在 OpenChamber 右侧栏「项目知识 → 计划 / 待办」中维护，
  数据存放在 `%USERPROFILE%\.config\openchamber\projects\<projectId>\`，
  **不随本仓库压缩包迁移**，迁移方式见 [`AGENTS.md`](AGENTS.md) §7。
- 给 Agent 的约定、踩坑与阶段闸门见 [`AGENTS.md`](AGENTS.md)。

## 目录

```
electron/            主进程、preload、IPC、扫描服务
src/components/      布局、曲库列表、阅读预览
src/store/           zustand 状态
src/types/           共享数据模型与 window.api 契约
samples/             内置示例曲谱（随应用打包）
AGENTS.md            给 Agent 的项目约定与踩坑记录
```

## 安全约定

- 渲染进程无 Node 能力，只能通过 `window.api` 暴露的白名单方法访问系统
- 文件读取只允许已绑定根目录，路径比较在 Windows 下不区分大小写
- 外部链接只允许 `http/https`，主窗口拒绝任意导航
