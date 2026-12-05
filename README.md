<h1><img src="src/assets/app-icon.png" width="40" height="40" alt="TabFlow" align="absmiddle"> TabFlow</h1>

![platform](https://img.shields.io/badge/platform-macOS%20%7C%20Windows-111?style=flat-square)
![electron](https://img.shields.io/badge/Electron-45-47848F?style=flat-square&logo=electron&logoColor=white)
![react](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=0b0b0c)
![license](https://img.shields.io/badge/license-MIT-2ea44f?style=flat-square)

**本地优先的吉他谱管理与 ChordPro 排版工作台。**
曲库、移调、指法图、A4 导出、图片拼谱、练习热力图，全部在一台机器上完成。

[English](README.en.md) · [截图](#截图) · [下载](#下载与安装) · [开发](#开发)

<img src="docs/screenshots/01-library.png" alt="TabFlow 主界面" />

## 功能

**曲库** — 递归扫描 `.pro` `.cho` `.chordpro` `.chopro` `.crd`、PDF 与图片谱；常驻索引与文件监听，改名不丢收藏和歌单；多曲库文件夹、批量删除到回收站、缺失文件提示。

**阅读与移调** — ChordPro 段落注释、行内和弦高亮、2 / 3 列和弦指法图；±11 半音实时移调，当前调与原调同时显示，识别纯文本 `Key:` 行和段落内转调；一键 A4 版式。

**ChordPro 工坊** — 分屏编辑器配 200ms 实时预览，语法快捷插入，指法图跟随光标；保存回源文件（保留 CRLF / BOM）、另存为、导出带中文歌词的 A4 PDF。

**PDF 与图片** — 单页 / 双页、连续滚动、50–400% 缩放、自动滚屏、阅读位置记忆；图片多选导入、旋转排序，合成 A4 或原尺寸 PDF。

**练习** — 一键计时，30 秒心跳与退出补写，跨午夜拆段；日 / 周 / 月 / 年热力图，5 档颜色、当日明细与连续天数。

**通用** — 浅色 / 深色 / 跟随系统；macOS `hiddenInset` 与 Windows `titleBarOverlay` 自适应标题栏；⌘K 搜索、↑↓ 切歌、空格自动滚屏。

## 截图

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/02-transpose.png" alt="移调" /><br /><sub>移调 +2：当前调 A→B，和弦与指法图同步</sub></td>
    <td width="50%"><img src="docs/screenshots/05-studio.png" alt="ChordPro 工坊" /><br /><sub>ChordPro 工坊：分屏编辑 + 实时预览</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/06-pdf.png" alt="PDF 阅读器" /><br /><sub>PDF 阅读器：单 / 双页、缩放、自动滚屏</sub></td>
    <td width="50%"><img src="docs/screenshots/07-heatmap.png" alt="练习热力图" /><br /><sub>练习热力图：日 / 周 / 月 / 年</sub></td>
  </tr>
</table>

## 下载与安装

| 平台 | 产物 |
|---|---|
| macOS（Intel / Apple Silicon） | `.dmg` / `.zip` |
| Windows x64 | NSIS `.exe` 安装包 |

安装包由 GitHub Actions 构建，在 **Actions → Build** 的最新运行里下载对应平台的 Artifacts。

> 产物**未签名**。macOS 若提示"无法验证开发者"，在 Finder 里右键 → 打开，或执行
> `xattr -dr com.apple.quarantine /Applications/TabFlow.app`；Windows 的 SmartScreen 选"仍要运行"。

## 快捷键

| 操作 | 快捷键 |
|---|---|
| 搜索曲目 | ⌘K / Ctrl+K |
| 上 / 下一首 | ↑ / ↓ |
| 自动滚屏 | 空格 |

## 技术栈

Electron 45 · electron-vite 6 · React 19 · TypeScript 5.9 · Tailwind CSS 4 · zustand 5 · chordsheetjs 18 · svguitar · pdfjs-dist 6 · pdf-lib · `node:sqlite`

## 开发

```bash
npm install
npm run dev          # 开发模式
npm run typecheck    # 类型检查
npm run build        # 类型检查 + 三端产物（out/）
npm run build:mac    # macOS 安装包（release/）
npm run build:win    # Windows 安装包（release/）
```

推送 `master` 或打 `v*` 标签会触发 Actions 自动构建 Windows 与 macOS（Intel / Apple Silicon）产物。

## 隐私

曲库索引与练习记录只存在本机（`userData/data`），不采集、不上传，没有账号体系；文件读取经主进程白名单校验，渲染层没有 Node 能力。

## License

MIT
