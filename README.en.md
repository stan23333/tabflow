<h1><img src="src/assets/app-icon.png" width="40" height="40" alt="TabFlow" align="absmiddle"> TabFlow</h1>

![platform](https://img.shields.io/badge/platform-macOS%20%7C%20Windows-111?style=flat-square)
![electron](https://img.shields.io/badge/Electron-45-47848F?style=flat-square&logo=electron&logoColor=white)
![react](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=0b0b0c)
![license](https://img.shields.io/badge/license-MIT-2ea44f?style=flat-square)

**A local-first guitar sheet library and ChordPro typesetting workbench.**
Library, transposition, chord diagrams, A4 export, photo-to-sheet stitching and a practice heatmap — all on your own machine.

[中文](README.md) · [Screenshots](#screenshots) · [Download](#download--install) · [Development](#development)

<img src="docs/screenshots/01-library.png" alt="TabFlow main window" />

## Features

**Library** — Recursively scan `.pro` `.cho` `.chordpro` `.chopro` `.crd`, PDF and image sheets; persistent index and file watching, with favorites and setlists surviving renames; multiple library folders, batch delete to trash, missing-file hints.

**Reading and transposition** — ChordPro section comments, inline chord highlighting, 2 / 3-column chord diagrams; ±11 semitone transposition with current and original keys, plain-text `Key:` lines and mid-song key changes; one-click A4 layout.

**ChordPro studio** — Split editor with a 200 ms live preview, syntax shortcuts and diagrams that follow the cursor; save back to the source (keeping CRLF / BOM), save as, or export an A4 PDF with Chinese lyrics.

**PDF and images** — Single / dual page, continuous scrolling, 50–400% zoom, auto-scroll, remembered position; multi-select image import with rotation and reordering, stitched into A4 or original-size PDFs.

**Practice** — One-click timing with 30-second heartbeats and flush on exit, segments split at midnight; day / week / month / year heatmap with five levels, daily breakdown and streaks.

**General** — Light / dark / follow-system themes; adaptive title bar for macOS `hiddenInset` and Windows `titleBarOverlay`; ⌘K search, ↑↓ to change song, space for auto-scroll.

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/02-transpose.png" alt="Transpose" /><br /><sub>Transpose +2: key A→B, chords and diagrams follow</sub></td>
    <td width="50%"><img src="docs/screenshots/05-studio.png" alt="ChordPro studio" /><br /><sub>ChordPro studio: split editor with live preview</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/06-pdf.png" alt="PDF reader" /><br /><sub>PDF reader: single / dual page, zoom, auto-scroll</sub></td>
    <td width="50%"><img src="docs/screenshots/07-heatmap.png" alt="Practice heatmap" /><br /><sub>Practice heatmap: day / week / month / year</sub></td>
  </tr>
</table>

## Download & install

| Platform | Artifacts |
|---|---|
| macOS (Intel / Apple Silicon) | `.dmg` / `.zip` |
| Windows x64 | NSIS `.exe` installer |

Installers are built by GitHub Actions — grab your platform from the latest **Actions → Build** run.

> Builds are **unsigned**. On macOS, right-click → Open if Gatekeeper complains, or run
> `xattr -dr com.apple.quarantine /Applications/TabFlow.app`; on Windows choose "Run anyway" in SmartScreen.

## Keyboard shortcuts

| Action | Shortcut |
|---|---|
| Search songs | ⌘K / Ctrl+K |
| Previous / next song | ↑ / ↓ |
| Toggle auto-scroll | Space |

## Tech stack

Electron 45 · electron-vite 6 · React 19 · TypeScript 5.9 · Tailwind CSS 4 · zustand 5 · chordsheetjs 18 · svguitar · pdfjs-dist 6 · pdf-lib · `node:sqlite`

## Development

```bash
npm install
npm run dev          # development
npm run typecheck    # type check
npm run build        # type check + all bundles (out/)
npm run build:mac    # macOS installers (release/)
npm run build:win    # Windows installer (release/)
```

Pushing `master` or a `v*` tag triggers GitHub Actions to build Windows and macOS (Intel / Apple Silicon) artifacts.

## Privacy

The library index and practice records live only on your machine (`userData/data`); nothing is collected or uploaded and there is no account system. File access goes through a main-process whitelist, and the renderer has no Node access.

## License

MIT
