import type { JSX, ReactNode } from 'react'
import {
  FileImage,
  FilePlus2,
  FileText,
  FolderOpen,
  Layers,
  ListMusic,
  ListPlus,
  Loader2,
  Music2,
  PenLine,
  Pencil,
  Play,
  Sparkles,
  Square
} from 'lucide-react'
import { ChordProReader } from '@/components/viewer/ChordProReader'
import { PdfViewer } from '@/components/viewer/PdfViewer'
import { cn } from '@/lib/cn'
import { formatBytes, formatDate, typeLabel } from '@/lib/format'
import { formatClock } from '@/lib/practice-format'
import { useLibraryStore } from '@/store/useLibraryStore'
import { usePracticeStore } from '@/store/usePracticeStore'
import type { Song } from '@/types/song'

function Meta({ label, value, mono }: { label: string; value: string; mono?: boolean }): JSX.Element {
  return (
    <span className="inline-flex items-baseline gap-1">
      <span className="text-[10.5px] uppercase tracking-[0.1em] text-fg-mute">{label}</span>
      <span className={cn('text-[12px] text-fg-dim', mono && 'font-mono')}>{value}</span>
    </span>
  )
}

function FeatureCard({
  icon,
  title,
  description,
  phase
}: {
  icon: ReactNode
  title: string
  description: string
  phase: string
}): JSX.Element {
  return (
    <div className="rounded-xl border border-line bg-panel/70 p-3.5 transition-colors hover:border-line-strong">
      <div className="flex items-center gap-2 text-fg-dim">
        <span className="grid h-7 w-7 place-items-center rounded-lg border border-line bg-panel-2 text-accent">
          {icon}
        </span>
        <span className="text-[13px] font-medium text-fg">{title}</span>
        <span className="ml-auto rounded border border-line px-1.5 py-px text-[10px] text-fg-mute">{phase}</span>
      </div>
      <p className="mt-2 text-[11.5px] leading-relaxed text-fg-mute">{description}</p>
    </div>
  )
}

function WelcomePane(): JSX.Element {
  const bindFolder = useLibraryStore((state) => state.bindFolder)
  const openNewSong = useLibraryStore((state) => state.openNewSong)
  const scanning = useLibraryStore((state) => state.scanning)
  const songs = useLibraryStore((state) => state.songs)

  return (
    <div className="workspace-glow h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-[760px] px-10 py-10">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent-soft/60 px-2 py-0.5 text-[11px] text-accent">
          <Sparkles size={10} />
          Phase 6 · 打磨
        </span>

        <h1 className="mt-4 text-[33px] font-semibold leading-[1.22] tracking-[-0.02em] text-fg">
          把吉他谱放回硬盘，
          <br />
          把排版交还给 TabFlow。
        </h1>

        <p className="mt-3 max-w-[600px] text-[13.5px] leading-relaxed text-fg-dim">
          曲谱管理工作台：扫描你自己的文件夹，读 ChordPro 与 PDF，实时移调、和弦指法图、图片拼谱与练习统计。
          当前已完成索引、阅读器、工坊、拼谱与练习热力图。
        </p>

        <div className="mt-6 flex items-center gap-2">
          <button
            type="button"
            onClick={() => void bindFolder()}
            disabled={scanning}
            className="flex items-center gap-1.5 rounded-lg border border-accent/35 bg-accent/90 px-3 py-2 text-[13px] font-medium text-accent-ink transition-colors hover:bg-accent-strong disabled:opacity-60"
          >
            {scanning ? <Loader2 size={13} className="animate-spin" /> : <FolderOpen size={13} />}
            {scanning ? '正在扫描…' : '添加曲谱文件夹'}
          </button>
          <button
            type="button"
            onClick={openNewSong}
            className="flex items-center gap-1.5 rounded-lg border border-line bg-panel-2 px-3 py-2 text-[13px] text-fg-dim transition-colors hover:border-line-strong hover:text-fg"
          >
            <FilePlus2 size={13} />
            新建曲谱
          </button>
          <span className="text-[11.5px] text-fg-mute">
            {songs.length > 0 ? `当前曲库已有 ${songs.length} 首曲谱` : '也可以直接浏览左侧示例曲库'}
          </span>
        </div>

        <div className="mt-9 grid grid-cols-2 gap-2.5">
          <FeatureCard
            icon={<Music2 size={13} />}
            title="ChordPro 工坊"
            description="分屏编辑器 + 实时预览、和弦指法图多把位、移调与 A4 PDF 导出。"
            phase="已完成"
          />
          <FeatureCard
            icon={<FileText size={13} />}
            title="PDF 阅读器"
            description="pdf.js 渲染、单双页切换、50–400% 缩放、自动滚屏与阅读位置记忆。"
            phase="已完成"
          />
          <FeatureCard
            icon={<FileImage size={13} />}
            title="图片拼谱"
            description="拖拽排序、旋转校正、A4 合成与质量选择，导出后自动入库。"
            phase="已完成"
          />
          <FeatureCard
            icon={<ListMusic size={13} />}
            title="歌单与练习"
            description="歌单拖拽、最近练习、计时与 GitHub 风格热力图。"
            phase="已完成"
          />
        </div>

        <div className="mt-8 flex items-start gap-2.5 rounded-xl border border-line bg-panel/60 p-3.5">
          <Layers size={13} className="mt-0.5 shrink-0 text-fg-mute" />
          <p className="text-[11.5px] leading-relaxed text-fg-mute">
            已实现：常驻索引与文件监听、元数据 / 歌单、PDF 阅读器、ChordPro 工坊与 A4 导出、
            图片拼谱、练习计时与日 / 周 / 月 / 年热力图。
          </p>
        </div>
      </div>
    </div>
  )
}

function ContentPlaceholder({ song }: { song: Song }): JSX.Element {
  const isPdf = song.sourceType === 'pdf'

  return (
    <div className="flex h-full items-center justify-center px-8">
      <div className="w-full max-w-[480px] rounded-xl border border-line bg-panel/70 p-6 text-center">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-xl border border-line bg-panel-2 text-fg-mute">
          {isPdf ? <FileText size={20} /> : <FileImage size={20} />}
        </div>
        <p className="mt-3 text-[14px] font-medium text-fg">
          {isPdf ? 'PDF 阅读器将在 Phase 2 接入' : '图片谱阅览将在 Phase 4 接入'}
        </p>
        <p className="mt-1.5 text-[12px] leading-relaxed text-fg-mute">
          当前 demo 已完成文件索引与安全读取通道。下一步会用 pdf.js 渲染页面，并支持双页、缩放与自动滚屏。
        </p>
        <p className="mt-3 truncate font-mono text-[11px] text-fg-mute" title={song.filePath}>
          {song.fileName}
        </p>
      </div>
    </div>
  )
}

function SongDetail({ song }: { song: Song }): JSX.Element {
  const previewText = useLibraryStore((state) => state.previewText)
  const previewLoading = useLibraryStore((state) => state.previewLoading)
  const previewError = useLibraryStore((state) => state.previewError)
  const openMetadata = useLibraryStore((state) => state.openMetadata)
  const openSetlist = useLibraryStore((state) => state.openSetlist)
  const openStudio = useLibraryStore((state) => state.openStudio)
  const activePractice = usePracticeStore((state) => state.active)
  const practiceNow = usePracticeStore((state) => state.now)
  const startPractice = usePracticeStore((state) => state.start)
  const stopPractice = usePracticeStore((state) => state.stop)

  const practiceActive = activePractice?.songId === song.id
  const practiceSeconds =
    practiceActive && activePractice
      ? Math.max(0, Math.floor((practiceNow - activePractice.startedAt) / 1000))
      : 0

  const reveal = (): void => {
    void window.api.system.reveal(song.filePath)
  }

  const actionClass =
    'flex h-7 shrink-0 items-center gap-1 rounded-md border border-line bg-panel-2 px-2 text-[11.5px] text-fg-dim transition-colors hover:border-line-strong hover:text-fg'
  const iconActionClass =
    'grid h-7 w-7 shrink-0 place-items-center rounded-md border border-line bg-panel-2 text-fg-mute transition-colors hover:border-line-strong hover:text-fg'

  return (
    <div className="flex h-full flex-col">
      <div className="shrink-0 border-b border-line px-5 pb-2 pt-3">
        <div className="flex items-center gap-3">
          <div className="flex min-w-0 flex-1 items-baseline gap-2">
            <span className="shrink-0 self-center rounded border border-line bg-panel-2 px-1.5 py-px text-[11px] text-fg-dim">
              {typeLabel(song.sourceType)}
            </span>
            <h1 className="min-w-0 truncate text-[18px] font-semibold leading-7 tracking-[-0.01em] text-fg">
              {song.title}
            </h1>
            <span className="hidden shrink-0 truncate text-[12px] text-fg-dim sm:inline" style={{ maxWidth: 180 }}>
              {song.artist}
            </span>
            <span
              className="hidden min-w-0 truncate font-mono text-[11px] text-fg-mute xl:inline"
              title={song.fileName}
            >
              {song.fileName}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => (practiceActive ? void stopPractice() : void startPractice(song.id))}
              title={
                !practiceActive && activePractice
                  ? `开始练习（会结束《${activePractice.songTitle}》）`
                  : undefined
              }
              className={cn(
                'flex h-7 shrink-0 items-center gap-1 rounded-md border px-2 text-[11.5px] transition-colors',
                practiceActive
                  ? 'border-accent/40 bg-accent/15 text-accent'
                  : 'border-line bg-panel-2 text-fg-dim hover:border-accent/30 hover:text-accent'
              )}
            >
              {practiceActive ? <Square size={10} fill="currentColor" /> : <Play size={10} />}
              {practiceActive ? `结束 ${formatClock(practiceSeconds)}` : '开始练习'}
            </button>
            <button
              type="button"
              onClick={() => openSetlist({ mode: 'add', songId: song.id })}
              className={actionClass}
            >
              <ListPlus size={11} />
              歌单
            </button>
            {song.sourceType === 'chordpro' && (
              <button type="button" onClick={() => openStudio(song.id)} className={actionClass}>
                <PenLine size={11} />
                工坊
              </button>
            )}
            <button
              type="button"
              aria-label="编辑曲目信息"
              title="编辑曲目信息"
              onClick={() => openMetadata(song.id)}
              className={iconActionClass}
            >
              <Pencil size={11} />
            </button>
            <button
              type="button"
              aria-label="在文件夹中显示"
              title="在文件夹中显示"
              onClick={reveal}
              className={iconActionClass}
            >
              <FolderOpen size={11} />
            </button>
          </div>
        </div>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1">
          <Meta label="原调" value={song.key || '—'} mono />
          <Meta label="Capo" value={song.capo > 0 ? String(song.capo) : '—'} />
          <Meta label="BPM" value={song.bpm ? String(song.bpm) : '—'} />
          <Meta label="练习" value={song.practiceCount > 0 ? `${song.practiceCount} 次` : '—'} />
          <Meta label="最近练习" value={song.lastOpenedAt ? formatDate(song.lastOpenedAt) : '—'} />
          <Meta label="大小" value={formatBytes(song.fileSize)} />
          <Meta label="更新" value={formatDate(song.updatedAt)} />
          {song.isSample && <span className="text-[11px] text-accent/80">示例曲库</span>}
          {song.tags.slice(0, 4).map((tag) => (
            <span
              key={tag}
              className="rounded-full border border-line bg-panel-2 px-1.5 py-px text-[10.5px] text-fg-dim"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden">
        {song.sourceType === 'chordpro' ? (
          <ChordProReader
            song={song}
            source={previewText}
            loading={previewLoading}
            error={previewError}
          />
        ) : song.sourceType === 'pdf' ? (
          <PdfViewer song={song} />
        ) : (
          <ContentPlaceholder song={song} />
        )}
      </div>
    </div>
  )
}

export function WorkspacePane(): JSX.Element {
  const songs = useLibraryStore((state) => state.songs)
  const selectedId = useLibraryStore((state) => state.selectedId)

  const song = songs.find((item) => item.id === selectedId)
  if (!song) return <WelcomePane />

  return <SongDetail key={song.id} song={song} />
}
