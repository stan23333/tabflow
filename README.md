# TabFlow

**本地优先的吉他谱管理与 ChordPro 排版工作台** —— Electron + React + TypeScript。

[English](README.en.md) · [功能](#功能) · [截图](#截图) · [下载](#下载与安装) · [开发](#开发)

![TabFlow 主界面](docs/screenshots/01-library.png)

TabFlow 把散落在硬盘里的吉他谱收进一个统一的曲库：ChordPro 文本谱和 PDF 直接读、实时移调、和弦指法图、A4 排版导出、图片拼谱，以及练习计时与热力图。所有数据都留在本机，不联网、不注册、不上传。

## 功能

**曲库**
- 递归扫描 `.pro` `.cho` `.chordpro` `.chopro` `.crd` 文本谱，以及 PDF 与图片谱
- 常驻索引 + 文件监听，新增 / 修改 / 删除 / 改名即时生效，改名不丢收藏与歌单
- 元数据解析（标题 / 歌手 / 原调 / Capo / BPM / 标签）、收藏、歌单拖拽排序
- 多曲库文件夹、批量删除到系统回收站、曲目与文件夹重命名、缺失文件提示

**阅读与移调**
- ChordPro 阅读预览：段落注释、行内和弦高亮、按原调生成的和弦指法图（2 / 3 列）
- 移调 ±11 半音，显示当前调与原调，识别纯文本 `Key:` 行与段落内转调
- A4 版式一键切换，适合打印与导出

**ChordPro 工坊**
- 分屏编辑器 + 200ms 实时预览、语法快捷插入（标题 / 歌手 / 原调 / Capo / BPM / 标签 / 段落 / 和弦）
- 和弦指法图实时跟随，多把位切换
- 保存回源文件（保留 CRLF / BOM）、另存为、导出带中文歌词与指法图的 A4 PDF

**PDF 与图片**
- PDF 阅读器：单页 / 双页并排、连续滚动、可视页虚拟渲染、50–400% 缩放、自动滚屏（0–10 档）、阅读位置记忆
- 图片拼谱：多选 / 拖拽导入、旋转校正、拖拽排序、A4 留边 / 满版 / 原图尺寸合成、JPEG / PNG 质量选择

**练习**
- 一键开始 / 结束练习，30 秒心跳与退出补写，跨午夜按本地日期拆段
- 日 / 周 / 月 / 年热力图，5 档颜色、当日明细与连续天数

**通用**
- 浅色 / 深色 / 跟随系统，配色全部走设计 token
- macOS `hiddenInset` 与 Windows `titleBarOverlay` 自适应标题栏
- 原生 ⌘K / Ctrl+K 搜索、↑↓ 切歌、空格控制自动滚屏
- 渲染进程开启 `contextIsolation` + `sandbox`，文件读取只允许已绑定的曲库目录

## 截图

### 移调：和弦与指法图同步变化

选中《我什么都没有》，点两下升半音：当前调从 A 变成 B，段落转调点同步到 D，右侧指法图也随之重画。

![移调](docs/screenshots/02-transpose.png)

### A4 版式

为打印和导出准备的排版视图，和弦图内联在歌词上方。

![A4 版式](docs/screenshots/03-a4.png)

### ChordPro 工坊

左边写 ChordPro，右边实时预览，顶部是可导出的指法图带。

![ChordPro 工坊](docs/screenshots/05-studio.png)

### PDF 阅读器

单页 / 双页、缩放、自动滚屏，阅读位置会记住。

![PDF 阅读器](docs/screenshots/06-pdf.png)

### 深色主题

![深色主题](docs/screenshots/04-dark.png)

### 练习热力图

按天记录练习时长，支持日 / 周 / 月 / 年视图。

<img src="docs/screenshots/07-heatmap.png" width="360" alt="练习热力图" />

## 下载与安装

| 平台 | 产物 |
|---|---|
| macOS（Intel / Apple Silicon） | `.dmg` / `.zip` |
| Windows x64 | NSIS `.exe` 安装包 |

安装包由 GitHub Actions 构建，在 **Actions → Build** 的最新一次运行里下载对应平台的 Artifacts。

> 构建产物**未签名**。macOS 首次打开若提示"无法验证开发者"，在 Finder 里右键 → 打开，或执行
> `xattr -dr com.apple.quarantine /Applications/TabFlow.app`；Windows 的 SmartScreen 选择"仍要运行"即可。

## 快捷键

| 操作 | 快捷键 |
|---|---|
| 搜索曲目 | ⌘K / Ctrl+K |
| 上 / 下一首 | ↑ / ↓ |
| 自动滚屏播放 / 暂停 | 空格 |

## 技术栈

| 层 | 选型 |
|---|---|
| 桌面 | Electron 45、electron-vite 6 |
| 界面 | React 19、TypeScript 5.9、Tailwind CSS 4、zustand 5 |
| 曲谱 | chordsheetjs 18、@tombatossals/chords-db、svguitar |
| 文档 | pdfjs-dist 6、pdf-lib |
| 本地存储 | JSON 索引库（防抖 + 原子写 + `.bak`）、`node:sqlite` 练习记录 |
| 监听 | chokidar 4 |

## 目录结构

```
electron/        主进程、preload、IPC、扫描 / 索引 / 练习 / 主题服务
src/             渲染层（React + zustand）
src/components/  layout / library / viewer / chordpro / img2pdf / practice
docs/screenshots README 用截图
build/           应用图标与签名配置
```

## 隐私

- 曲库索引在 `userData/data/library.json`，练习记录在 `userData/data/practice.db`，都只存在本机
- 不采集、不上传任何曲谱或使用数据，没有账号体系
- 文件读取经主进程白名单校验，渲染层没有 Node 能力

## 开发

```bash
npm install
npm run dev          # 开发模式
npm run typecheck    # 类型检查
npm run build        # 类型检查 + 三端产物（out/）
npm run build:mac    # macOS 安装包（release/）
npm run build:win    # Windows 安装包（release/）
```

推送 `master` 或打 `v*` 标签时，GitHub Actions 会自动构建 Windows 与 macOS（Intel / Apple Silicon）产物。

## License

MIT
