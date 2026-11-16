import { ChordProParser, HtmlDivFormatter } from 'chordsheetjs'

export interface PrintDiagram {
  display: string
  svg: string
}

export interface PrintTemplateInput {
  source: string
  transpose: number
  diagrams: PrintDiagram[]
  fallbackTitle: string
  fallbackArtist: string
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function readMeta(
  parsed: ReturnType<ChordProParser['parse']>,
  name: string
): string {
  const value = parsed.metadata.getSingleMetadataValue(name)
  return typeof value === 'string' ? value.trim() : ''
}

/**
 * 生成 A4 打印 HTML。和弦谱由 chordsheetjs 输出，和弦图是内联 SVG。
 * 不依赖外部资源，printToPDF 时只需要系统字体。
 */
export function buildPrintHtml({
  source,
  transpose,
  diagrams,
  fallbackTitle,
  fallbackArtist
}: PrintTemplateInput): string {
  let sheetHtml = ''
  let title = fallbackTitle
  let artist = fallbackArtist
  let key = ''
  let capo = ''
  let bpm = ''

  try {
    const parsed = new ChordProParser().parse(source)
    const transposed = transpose === 0 ? parsed : parsed.transpose(transpose)

    title = readMeta(parsed, 'title') || fallbackTitle
    artist = readMeta(parsed, 'artist') || fallbackArtist
    key = readMeta(transposed, 'key') || readMeta(parsed, 'key')
    capo = readMeta(parsed, 'capo')
    bpm = readMeta(parsed, 'tempo')

    sheetHtml = new HtmlDivFormatter().format(transposed)
    // 标题与歌手由本模板 header 统一渲染，去掉 formatter 自带的重复标题。
    sheetHtml = sheetHtml
      .replace(/<h1 class="title">[\s\S]*?<\/h1>/, '')
      .replace(/<h2 class="subtitle">[\s\S]*?<\/h2>/, '')
  } catch {
    sheetHtml = `<pre class="fallback">${escapeHtml(source)}</pre>`
  }

  const metaParts = [
    key ? `<span>调：<strong>${escapeHtml(key)}</strong></span>` : '',
    capo ? `<span>Capo：<strong>${escapeHtml(capo)}</strong></span>` : '',
    bpm ? `<span>BPM：<strong>${escapeHtml(bpm)}</strong></span>` : ''
  ]
    .filter(Boolean)
    .join('')

  const diagramHtml = diagrams.length
    ? `<section class="diagrams">${diagrams
        .map(
          (diagram) => `<figure class="diagram">
            <div class="diagram-svg">${diagram.svg}</div>
            <figcaption>${escapeHtml(diagram.display)}</figcaption>
          </figure>`
        )
        .join('')}</section>`
    : ''

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)} - TabFlow</title>
<style>
  @page { size: A4; margin: 14mm 14mm 16mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  html, body { margin: 0; padding: 0; background: #fff; color: #14161a; }
  body {
    font-family: "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", "Segoe UI", Arial, sans-serif;
    font-size: 10.5pt;
    line-height: 1.5;
  }
  header { margin-bottom: 5mm; }
  h1, h2, h3 { margin: 0; }
  h1.title { font-size: 21pt; letter-spacing: -0.2pt; }
  h2.subtitle { margin-top: 1.5mm; font-size: 10.5pt; font-weight: 400; color: #5b616b; }
  .meta {
    display: flex;
    gap: 7mm;
    margin-top: 3mm;
    padding: 2mm 0;
    border-top: 0.6pt solid #d9dde3;
    border-bottom: 0.6pt solid #d9dde3;
    color: #4b515b;
    font-size: 9pt;
  }
  .diagrams {
    display: flex;
    flex-wrap: wrap;
    gap: 3mm 4mm;
    margin: 0 0 5mm;
    padding: 0;
  }
  .diagram {
    width: 27mm;
    margin: 0;
    text-align: center;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .diagram-svg { width: 27mm; height: 33mm; display: flex; align-items: center; justify-content: center; }
  .diagram-svg svg { width: 27mm; height: auto; max-height: 33mm; }
  .diagram figcaption { margin-top: 0.6mm; font-size: 8pt; font-weight: 600; color: #b45309; }
  .chord-sheet { margin-top: 1mm; }
  .chord-sheet .paragraph {
    margin: 0 0 3.2mm;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .chord-sheet .paragraph:empty { display: none; }
  .chord-sheet .row { display: flex; flex-wrap: wrap; align-items: flex-end; }
  .chord-sheet .column {
    display: flex;
    flex-direction: column;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .chord-sheet .chord {
    min-height: 4.4mm;
    padding-right: 1mm;
    color: #b45309;
    font-family: "Cascadia Mono", Consolas, "Courier New", monospace;
    font-size: 9pt;
    font-weight: 700;
    white-space: pre;
  }
  .chord-sheet .lyrics {
    padding-right: 1mm;
    font-size: 11pt;
    white-space: pre;
  }
  .chord-sheet .comment {
    margin: 2.8mm 0 1.2mm;
    color: #b45309;
    font-size: 9pt;
    font-weight: 700;
    break-inside: avoid;
  }
  .chord-sheet .chorus .lyrics { font-style: italic; }
  .fallback {
    font-family: "Cascadia Mono", Consolas, monospace;
    font-size: 9pt;
    white-space: pre-wrap;
  }
  footer {
    margin-top: 6mm;
    padding-top: 2mm;
    border-top: 0.6pt solid #e5e7eb;
    color: #9aa0aa;
    font-size: 8pt;
  }
</style>
</head>
<body>
  <header>
    <h1 class="title">${escapeHtml(title)}</h1>
    <h2 class="subtitle">${escapeHtml(artist)}</h2>
    ${metaParts ? `<div class="meta">${metaParts}</div>` : ''}
  </header>
  ${diagramHtml}
  <main class="chord-sheet">${sheetHtml}</main>
  <footer>TabFlow · ${new Date().toLocaleString('zh-CN', { hour12: false })}</footer>
</body>
</html>`
}
