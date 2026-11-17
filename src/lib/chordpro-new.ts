export type NewSongTemplate = 'song' | 'fingerstyle' | 'blank'

export interface NewSongInput {
  title: string
  artist: string
  key: string
  template: NewSongTemplate
}

export const TEMPLATE_OPTIONS: Array<{
  value: NewSongTemplate
  label: string
  description: string
}> = [
  { value: 'song', label: '歌词与和弦', description: '主歌 / 副歌各四句，直接替换歌词即可' },
  { value: 'fingerstyle', label: '指弹练习', description: '只排和弦行，按前奏 / 主题 / 尾奏分段' },
  { value: 'blank', label: '空白曲谱', description: '只有元数据，从第一行开始手写' }
]

const PROGRESSIONS: Record<string, string[]> = {
  C: ['C', 'G', 'Am', 'F'],
  G: ['G', 'D', 'Em', 'C'],
  D: ['D', 'A', 'Bm', 'G'],
  A: ['A', 'E', 'F#m', 'D'],
  E: ['E', 'B', 'C#m', 'A'],
  F: ['F', 'C', 'Dm', 'Bb'],
  Am: ['Am', 'F', 'C', 'G'],
  Em: ['Em', 'C', 'G', 'D'],
  Dm: ['Dm', 'Bb', 'F', 'C'],
  Bm: ['Bm', 'G', 'D', 'A']
}

/** 按原调取一组顺耳的四和弦进行，让新建模板不再是「C 调通用示例」。 */
export function progressionFor(key: string): string[] {
  return PROGRESSIONS[key] ?? PROGRESSIONS.C
}

export function buildChordProSource(input: NewSongInput): string {
  const title = input.title.trim() || '未命名曲谱'
  const artist = input.artist.trim() || '未知歌手'
  const key = input.key.trim() || 'C'
  const chords = progressionFor(key)

  const header = [
    `{title: ${title}}`,
    `{artist: ${artist}}`,
    `{key: ${key}}`,
    '{capo: 0}',
    '{tempo: 80}'
  ]

  if (input.template === 'blank') {
    return `${header.join('\n')}\n\n{comment: 在这里开始写}\n`
  }

  if (input.template === 'fingerstyle') {
    const row = (items: string[]): string => items.map((chord) => `[${chord}]`).join('   ')
    return [
      [...header, '{tags: 指弹}'].join('\n'),
      '',
      '{comment: 前奏}',
      row(chords),
      '',
      '{comment: 主题}',
      row(chords),
      '',
      '{comment: 变奏 · 速度放慢}',
      row([...chords.slice(0, 3), chords[1]]),
      '',
      '{comment: 尾奏}',
      row([chords[0], chords[1], chords[0]]),
      ''
    ].join('\n')
  }

  return [
    [...header, '{tags: }'].join('\n'),
    '',
    '{comment: 主歌}',
    `[${chords[0]}]第一句歌词`,
    `[${chords[1]}]第二句歌词`,
    `[${chords[2]}]第三句歌词`,
    `[${chords[3]}]第四句歌词`,
    '',
    '{comment: 副歌}',
    `[${chords[0]}]副歌第一句`,
    `[${chords[1]}]副歌第二句`,
    `[${chords[2]}]副歌第三句`,
    `[${chords[3]}]副歌第四句`,
    ''
  ].join('\n')
}
