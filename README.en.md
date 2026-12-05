# TabFlow

**A local-first guitar sheet library and ChordPro typesetting workbench** — built with Electron, React and TypeScript.

[中文](README.md) · [Features](#features) · [Screenshots](#screenshots) · [Download](#download--install) · [Development](#development)

![TabFlow main window](docs/screenshots/01-library.png)

TabFlow gathers the guitar sheets scattered across your disk into one library: read ChordPro and PDF files, transpose in real time, browse chord diagrams, typeset for A4, stitch photos into sheets, and track practice time. Everything stays on your machine — no account, no server, no upload.

## Features

**Library**
- Recursive scan of `.pro` `.cho` `.chordpro` `.chopro` `.crd` text sheets, plus PDF and image sheets
- Persistent index with file watching: add / edit / delete / rename apply instantly, and renaming keeps favorites and setlists
- Metadata parsing (title / artist / key / capo / BPM / tags), favorites, drag-and-drop setlists
- Multiple library folders, batch delete to the system trash, song and folder renaming, missing-file hints

**Reading and transposition**
- ChordPro preview with section comments, inline chord highlighting, and chord diagrams (2 or 3 columns)
- Transpose ±11 semitones with current/original key display; detects plain-text `Key:` lines and mid-song key changes
- One-click A4 layout for printing and export

**ChordPro studio**
- Split editor with 200 ms live preview and syntax shortcuts (title / artist / key / capo / BPM / tags / sections / chords)
- Chord diagrams follow the editor, with alternative voicings
- Save back to the source file (preserving CRLF / BOM), save as, or export an A4 PDF with Chinese lyrics and inline diagrams

**PDF and images**
- PDF reader: single / dual page, continuous scrolling, virtualized rendering, 50–400% zoom, auto-scroll (10 levels), remembered reading position
- Image sheets: multi-select / drag import, rotation, reordering, A4 with margins / full bleed / original size, JPEG / PNG quality

**Practice**
- Start / stop practice with 30-second heartbeats and flush on exit; segments split at local midnight
- Day / week / month / year heatmap with five levels, daily breakdown and streaks

**General**
- Light / dark / follow-system themes driven by design tokens
- Adaptive title bar: macOS `hiddenInset`, Windows `titleBarOverlay`
- ⌘K / Ctrl+K search, ↑↓ to change song, space to toggle auto-scroll
- Renderer runs with `contextIsolation` + `sandbox`; file access is limited to folders you explicitly bind

## Screenshots

### Transpose: chords and diagrams follow

Opening "我什么都没有" and pressing + twice shifts the key from A to B, moves the mid-song key change to D, and redraws the diagrams.

![Transpose](docs/screenshots/02-transpose.png)

### A4 layout

A print-ready view with chord diagrams inline above the lyrics.

![A4 layout](docs/screenshots/03-a4.png)

### ChordPro studio

Write ChordPro on the left, preview live on the right, with an exportable diagram strip on top.

![ChordPro studio](docs/screenshots/05-studio.png)

### PDF reader

Single / dual page, zoom, auto-scroll, and a remembered reading position.

![PDF reader](docs/screenshots/06-pdf.png)

### Dark theme

![Dark theme](docs/screenshots/04-dark.png)

### Practice heatmap

Practice time per day, with day / week / month / year views.

<img src="docs/screenshots/07-heatmap.png" width="360" alt="Practice heatmap" />

## Download & install

| Platform | Artifacts |
|---|---|
| macOS (Intel / Apple Silicon) | `.dmg` / `.zip` |
| Windows x64 | NSIS `.exe` installer |

Installers are built by GitHub Actions — download the platform package from the latest **Actions → Build** run.

> Builds are **unsigned**. On macOS, right-click → Open if Gatekeeper complains, or run
> `xattr -dr com.apple.quarantine /Applications/TabFlow.app`; on Windows, choose "Run anyway" in SmartScreen.

## Keyboard shortcuts

| Action | Shortcut |
|---|---|
| Search songs | ⌘K / Ctrl+K |
| Previous / next song | ↑ / ↓ |
| Toggle auto-scroll | Space |

## Tech stack

| Layer | Choice |
|---|---|
| Desktop | Electron 45, electron-vite 6 |
| UI | React 19, TypeScript 5.9, Tailwind CSS 4, zustand 5 |
| Sheets | chordsheetjs 18, @tombatossals/chords-db, svguitar |
| Documents | pdfjs-dist 6, pdf-lib |
| Local storage | JSON index (debounced, atomic write, `.bak`), `node:sqlite` for practice records |
| Watching | chokidar 4 |

## Project layout

```
electron/        main process, preload, IPC, scan / index / practice / theme services
src/             renderer (React + zustand)
src/components/  layout / library / viewer / chordpro / img2pdf / practice
docs/screenshots screenshots used by the READMEs
build/           app icons and signing configuration
```

## Privacy

- The library index lives in `userData/data/library.json` and practice records in `userData/data/practice.db` — both local only
- No sheets or usage data are collected or uploaded; there is no account system
- File access goes through a main-process whitelist; the renderer has no Node access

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

## License

MIT
