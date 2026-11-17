import type { JSX } from 'react'
import { Braces, Hash, ListMusic, Tag, TextCursorInput } from 'lucide-react'

interface Snippet {
  label: string
  before: string
  after?: string
  icon: typeof Hash
}

const SNIPPETS: Snippet[] = [
  { label: '标题', before: '{title: ', after: '}', icon: TextCursorInput },
  { label: '歌手', before: '{artist: ', after: '}', icon: TextCursorInput },
  { label: '原调', before: '{key: ', after: '}', icon: Hash },
  { label: 'Capo', before: '{capo: ', after: '}', icon: Hash },
  { label: 'BPM', before: '{tempo: ', after: '}', icon: Hash },
  { label: '标签', before: '{tags: ', after: '}', icon: Tag },
  { label: '段落', before: '{comment: ', after: '}', icon: ListMusic },
  { label: '和弦', before: '[', after: ']', icon: Braces }
]

export function SyntaxToolbar({
  onInsert
}: {
  onInsert: (before: string, after: string) => void
}): JSX.Element {
  return (
    <div className="flex flex-wrap items-center gap-1 border-b border-line px-3 py-1.5">
      <span className="mr-1 text-[10px] uppercase tracking-[0.12em] text-fg-mute">插入</span>
      {SNIPPETS.map((snippet) => (
        <button
          key={snippet.label}
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onInsert(snippet.before, snippet.after ?? '')}
          className="flex items-center gap-1 rounded-md border border-line bg-panel-2 px-1.5 py-[3px] text-[10.5px] text-fg-dim transition-colors hover:border-line-strong hover:text-fg"
        >
          <snippet.icon size={10} className="text-fg-mute" />
          {snippet.label}
        </button>
      ))}
    </div>
  )
}
