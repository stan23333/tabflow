import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const outputPath = join(repoRoot, 'samples', '示例-PDF谱.pdf')

const doc = await PDFDocument.create()
doc.setTitle('TabFlow PDF Sample')
doc.setAuthor('TabFlow')
doc.setSubject('Sample chord sheet for the PDF viewer')

const font = await doc.embedFont(StandardFonts.Helvetica)
const bold = await doc.embedFont(StandardFonts.HelveticaBold)
const mono = await doc.embedFont(StandardFonts.Courier)

const ink = rgb(0.08, 0.09, 0.11)
const muted = rgb(0.42, 0.45, 0.5)
const accent = rgb(0.78, 0.5, 0.2)

const pageWidth = 595.28
const pageHeight = 841.89
const margin = 56

const chords = [
  ['G', 'D', 'Em', 'C'],
  ['Am', 'F', 'C', 'G'],
  ['C', 'G/B', 'Am', 'Em/G'],
  ['F', 'C/E', 'Dm7', 'G7']
]

const lyrics = [
  'Spring wind slips through the old window frame',
  'I write my thoughts into the strings',
  'One lamp lights half of the sky',
  'Your name settles on my fingertips',
  'The trees at the corner turn green again',
  'The words from last year still ring',
  'If time could slow down a little',
  'I would stay inside this spring'
]

// 封面
const cover = doc.addPage([pageWidth, pageHeight])
cover.drawRectangle({ x: 0, y: 0, width: pageWidth, height: pageHeight, color: rgb(0.97, 0.95, 0.91) })
cover.drawText('TabFlow', { x: margin, y: pageHeight - 120, size: 42, font: bold, color: ink })
cover.drawText('PDF Sample', { x: margin, y: pageHeight - 166, size: 20, font, color: muted })
cover.drawLine({
  start: { x: margin, y: pageHeight - 196 },
  end: { x: pageWidth - margin, y: pageHeight - 196 },
  thickness: 1,
  color: rgb(0.82, 0.78, 0.7)
})
cover.drawText('8 pages · portrait A4 · for the Phase 2 viewer', {
  x: margin,
  y: pageHeight - 224,
  size: 11,
  font,
  color: muted
})

// 封面和弦图
const diagramX = margin
const diagramY = 430
const strings = 6
const frets = 5
const diagramWidth = 86
const diagramHeight = 100
chords[0].forEach((chord, index) => {
  const x = diagramX + index * (diagramWidth + 30)
  cover.drawText(chord, { x: x + 24, y: diagramY + diagramHeight + 18, size: 14, font: bold, color: ink })
  for (let stringIndex = 0; stringIndex <= strings; stringIndex += 1) {
    const lineX = x + (stringIndex * diagramWidth) / strings
    cover.drawLine({
      start: { x: lineX, y: diagramY },
      end: { x: lineX, y: diagramY + diagramHeight },
      thickness: 0.8,
      color: rgb(0.3, 0.3, 0.3)
    })
  }
  for (let fretIndex = 0; fretIndex <= frets; fretIndex += 1) {
    const lineY = diagramY + (fretIndex * diagramHeight) / frets
    cover.drawLine({
      start: { x, y: lineY },
      end: { x: x + diagramWidth, y: lineY },
      thickness: fretIndex === 0 ? 2 : 0.8,
      color: rgb(0.3, 0.3, 0.3)
    })
  }
  const dots = [
    { string: 1, fret: 2 },
    { string: 2, fret: 2 },
    { string: 4, fret: 1 }
  ]
  dots.forEach((dot) => {
    const dotX = x + (dot.string * diagramWidth) / strings
    const dotY = diagramY + diagramHeight - (dot.fret - 0.5) * (diagramHeight / frets)
    cover.drawCircle({ x: dotX, y: dotY, size: 4.5, color: accent })
  })
})

cover.drawText('Practice with the auto-scroll bar, switch to dual page, and zoom freely.', {
  x: margin,
  y: 150,
  size: 10,
  font,
  color: muted
})
cover.drawText('Page 1 / 8', { x: margin, y: 70, size: 9, font, color: muted })

// 7 页谱面
for (let pageIndex = 2; pageIndex <= 8; pageIndex += 1) {
  const page = doc.addPage([pageWidth, pageHeight])
  page.drawText('Spring Wind', {
    x: margin,
    y: pageHeight - 70,
    size: 18,
    font: bold,
    color: ink
  })
  page.drawText('Sample Artist · Key G · Capo 2 · 84 BPM', {
    x: margin,
    y: pageHeight - 92,
    size: 10,
    font,
    color: muted
  })
  page.drawLine({
    start: { x: margin, y: pageHeight - 108 },
    end: { x: pageWidth - margin, y: pageHeight - 108 },
    thickness: 0.8,
    color: rgb(0.85, 0.85, 0.85)
  })

  let y = pageHeight - 150
  for (let lineIndex = 0; lineIndex < 8; lineIndex += 1) {
    const chord = chords[(pageIndex + lineIndex) % chords.length]
    const lyric = lyrics[(pageIndex + lineIndex) % lyrics.length]

    page.drawText(`${chord[0]}          ${chord[1]}          ${chord[2]}          ${chord[3]}`, {
      x: margin,
      y,
      size: 11,
      font: mono,
      color: accent
    })
    page.drawText(lyric, {
      x: margin,
      y: y - 17,
      size: 12,
      font,
      color: ink
    })

    if (lineIndex % 4 === 3) {
      page.drawText('Verse', {
        x: margin,
        y: y - 42,
        size: 9,
        font: bold,
        color: muted
      })
      y -= 64
    } else {
      y -= 54
    }
  }

  page.drawText(`Page ${pageIndex} / 8`, {
    x: margin,
    y: 50,
    size: 9,
    font,
    color: muted
  })
}

const bytes = await doc.save()
mkdirSync(dirname(outputPath), { recursive: true })
writeFileSync(outputPath, bytes)
console.log(`wrote ${outputPath} (${bytes.byteLength} bytes)`)
