import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { JSX, RefObject } from 'react'
import { ChevronLeft, ChevronRight, Loader2, Minus, Plus, RotateCcw, TriangleAlert } from 'lucide-react'
import { createPdfLoadingTask } from '@/lib/pdf'
import type { PDFDocumentProxy, RenderTask } from '@/lib/pdf'
import { cn } from '@/lib/cn'
import { AutoScroller } from '@/components/viewer/AutoScroller'
import type { ReadingPosition, Song } from '@/types/song'

const PAGE_GAP = 16
const CONTENT_PADDING = 24
const RENDER_MARGIN = '800px 0px'

interface PageSize {
  width: number
  height: number
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

async function collectPageSizes(document: PDFDocumentProxy): Promise<PageSize[]> {
  const sizes: PageSize[] = new Array(document.numPages)
  let nextPage = 1

  const worker = async (): Promise<void> => {
    while (nextPage <= document.numPages) {
      const pageNumber = nextPage
      nextPage += 1
      const page = await document.getPage(pageNumber)
      const viewport = page.getViewport({ scale: 1 })
      sizes[pageNumber - 1] = { width: viewport.width, height: viewport.height }
    }
  }

  await Promise.all(Array.from({ length: Math.min(6, document.numPages) }, () => worker()))
  return sizes
}

function PdfPage({
  pdf,
  pageNumber,
  width,
  height,
  scale,
  scrollRef,
  register
}: {
  pdf: PDFDocumentProxy
  pageNumber: number
  width: number
  height: number
  scale: number
  scrollRef: RefObject<HTMLDivElement | null>
  register: (page: number, element: HTMLDivElement | null) => void
}): JSX.Element {
  const wrapperRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const activeTaskRef = useRef<RenderTask | null>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const wrapper = wrapperRef.current
    if (!wrapper) return

    const observer = new IntersectionObserver(
      (entries) => setVisible(entries[0]?.isIntersecting ?? false),
      { root: scrollRef.current, rootMargin: RENDER_MARGIN, threshold: 0.01 }
    )

    observer.observe(wrapper)
    return () => observer.disconnect()
  }, [scrollRef])

  useEffect(() => {
    const wrapper = wrapperRef.current
    if (!wrapper) return
    register(pageNumber, wrapper)
    return () => register(pageNumber, null)
  }, [pageNumber, register])

  useEffect(() => {
    if (!visible) return

    let cancelled = false

    const render = async (): Promise<void> => {
      // 缩放/可见性变化会重建任务；先等旧任务彻底结束，pdfjs 不允许同一 canvas 并发渲染。
      const previous = activeTaskRef.current
      if (previous) {
        previous.cancel()
        try {
          await previous.promise
        } catch {
          // 取消是正常路径。
        }
      }
      if (cancelled) return

      const page = await pdf.getPage(pageNumber)
      if (cancelled) return

      const viewport = page.getViewport({ scale })
      const ratio = Math.min(2.5, window.devicePixelRatio || 1)
      const canvas = canvasRef.current
      if (!canvas) return

      canvas.width = Math.max(1, Math.floor(viewport.width * ratio))
      canvas.height = Math.max(1, Math.floor(viewport.height * ratio))

      const task = page.render({
        canvas,
        viewport,
        background: '#ffffff',
        transform: ratio === 1 ? undefined : [ratio, 0, 0, ratio, 0, 0]
      })
      activeTaskRef.current = task

      try {
        await task.promise
      } catch (error) {
        const name = (error as { name?: string } | null)?.name
        if (name !== 'RenderingCancelledException') {
          console.error('[tabflow] PDF 页面渲染失败', error)
        }
      } finally {
        if (activeTaskRef.current === task) activeTaskRef.current = null
      }
    }

    void render()

    return () => {
      cancelled = true
      activeTaskRef.current?.cancel()
    }
  }, [visible, pdf, pageNumber, scale])

  useEffect(() => {
    if (visible) return
    const canvas = canvasRef.current
    if (canvas) {
      canvas.width = 1
      canvas.height = 1
    }
  }, [visible])

  return (
    <div
      ref={wrapperRef}
      data-page={pageNumber}
      style={{ width, height }}
      className="relative shrink-0 overflow-hidden rounded-md border border-line bg-white shadow-[0_18px_40px_-26px_var(--shadow-strong)]"
    >
      {visible ? (
        <canvas ref={canvasRef} className="block h-full w-full" />
      ) : (
        <div className="h-full w-full animate-pulse bg-panel-2/60" />
      )}
      <span className="pointer-events-none absolute bottom-2 right-2 rounded bg-black/55 px-1.5 py-0.5 text-[10px] text-white/80">
        {pageNumber}
      </span>
    </div>
  )
}

export function PdfViewer({ song }: { song: Song }): JSX.Element {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null)
  const [pageSizes, setPageSizes] = useState<PageSize[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadToken, setReloadToken] = useState(0)
  const [mode, setMode] = useState<'single' | 'dual'>('single')
  const [fit, setFit] = useState<'width' | 'page' | 'custom'>('page')
  const [customScale, setCustomScale] = useState(1)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageInput, setPageInput] = useState('1')
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 })
  const [savedPosition, setSavedPosition] = useState<ReadingPosition | null>(null)
  const [positionLoaded, setPositionLoaded] = useState(false)

  const scrollRef = useRef<HTMLDivElement>(null)
  const pageRefs = useRef(new Map<number, HTMLDivElement>())
  const restoredRef = useRef(false)
  const currentPageRef = useRef(1)
  const pendingPageRef = useRef<number | null>(null)
  const anchorTokenRef = useRef(0)

  currentPageRef.current = currentPage

  useEffect(() => {
    let cancelled = false
    let task: ReturnType<typeof createPdfLoadingTask> | null = null

    setLoading(true)
    setError(null)
    setPdf(null)
    setPageSizes([])
    setCurrentPage(1)
    setPageInput('1')
    restoredRef.current = false

    const load = async (): Promise<void> => {
      try {
        task = createPdfLoadingTask(song.filePath)
        const document = await task.promise
        const sizes = await collectPageSizes(document)
        if (cancelled) {
          return
        }
        setPdf(document)
        setPageSizes(sizes)
        setLoading(false)
      } catch (loadError) {
        if (cancelled) return
        setError(loadError instanceof Error ? loadError.message : 'PDF 加载失败')
        setLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
      void task?.destroy()
    }
  }, [song.id, reloadToken])

  useEffect(() => {
    let cancelled = false
    setPositionLoaded(false)
    setSavedPosition(null)
    restoredRef.current = false

    void window.api.library
      .getReadingPosition(song.id)
      .then((position) => {
        if (cancelled) return
        if (position) {
          setMode(position.mode)
          const savedFit = position.fit ?? 'page'
          setFit(savedFit)
          if (savedFit === 'custom') setCustomScale(position.scale)
          setSavedPosition(position)
          setCurrentPage(position.page)
          setPageInput(String(position.page))
        }
        setPositionLoaded(true)
      })
      .catch(() => {
        if (!cancelled) setPositionLoaded(true)
      })

    return () => {
      cancelled = true
    }
  }, [song.id])

  useEffect(() => {
    const element = scrollRef.current
    if (!element) return

    const update = (): void => {
      setContainerSize({ width: element.clientWidth, height: element.clientHeight })
    }

    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const baseSize = pageSizes[0] ?? { width: 595, height: 842 }
  const contentWidth = Math.max(240, containerSize.width - CONTENT_PADDING * 2)
  const perPageWidth = mode === 'dual' ? Math.max(160, (contentWidth - PAGE_GAP) / 2) : contentWidth
  const widthScale = perPageWidth / baseSize.width
  const heightScale = (containerSize.height - CONTENT_PADDING * 2) / baseSize.height

  const effectiveScale = useMemo(() => {
    if (containerSize.width <= 0) return 1
    const raw = fit === 'custom' ? customScale : fit === 'page' ? Math.min(widthScale, heightScale) : widthScale
    return clamp(raw, 0.5, 4)
  }, [fit, customScale, widthScale, heightScale, containerSize.width])

  const groups = useMemo(() => {
    if (mode === 'single' || pageSizes.length === 0) {
      return pageSizes.map((_, index) => [index + 1])
    }

    const result: number[][] = [[1]]
    for (let page = 2; page <= pageSizes.length; page += 2) {
      result.push(page + 1 <= pageSizes.length ? [page, page + 1] : [page])
    }
    return result
  }, [mode, pageSizes.length])

  const registerPage = useCallback((page: number, element: HTMLDivElement | null): void => {
    if (element) {
      pageRefs.current.set(page, element)
    } else {
      pageRefs.current.delete(page)
    }
  }, [])

  const goToPage = useCallback(
    (page: number): void => {
      if (pageSizes.length === 0) return
      anchorTokenRef.current += 1
      pendingPageRef.current = null
      const target = clamp(Math.round(page), 1, pageSizes.length)
      const element = pageRefs.current.get(target)
      const container = scrollRef.current

      if (element && container) {
        const top =
          element.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop - 16
        container.scrollTo({ top, behavior: 'auto' })
      }

      setCurrentPage(target)
      setPageInput(String(target))
    },
    [pageSizes.length]
  )

  useEffect(() => {
    if (!positionLoaded || pageSizes.length === 0 || restoredRef.current) return

    const container = scrollRef.current
    if (!container) return

    let cancelled = false
    let attempts = 0

    const apply = (): void => {
      if (cancelled || restoredRef.current) return
      const max = Math.max(0, container.scrollHeight - container.clientHeight)
      if (max <= 0 && attempts < 12) {
        attempts += 1
        window.setTimeout(apply, 80)
        return
      }

      const page = clamp(savedPosition?.page ?? 1, 1, pageSizes.length)
      const ratio = clamp(savedPosition?.ratio ?? 0, 0, 1)
      let targetTop = ratio * max

      // 旧数据可能出现 ratio=0 但页码>1 的情况，用页码兜底。
      if (targetTop <= 1 && page > 1) {
        const element = pageRefs.current.get(page)
        if (element) {
          targetTop =
            element.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop - 16
        }
      }

      container.scrollTop = targetTop
      setCurrentPage(page)
      setPageInput(String(page))
      restoredRef.current = true
    }

    const frame = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(apply)
    })

    return () => {
      cancelled = true
      window.cancelAnimationFrame(frame)
    }
  }, [positionLoaded, savedPosition, pageSizes.length, effectiveScale])

  useEffect(() => {
    const container = scrollRef.current
    if (!container || pageSizes.length === 0) return

    let frame = 0
    let saveTimer: number | null = null

    const persist = (): void => {
      if (!restoredRef.current) return
      const max = Math.max(0, container.scrollHeight - container.clientHeight)
      const ratio = max > 0 ? container.scrollTop / max : 0
      void window.api.library
        .saveReadingPosition(song.id, {
          page: currentPageRef.current,
          ratio,
          scale: effectiveScale,
          mode,
          fit
        })
        .catch(() => undefined)
    }

    const update = (): void => {
      frame = 0
      const containerRect = container.getBoundingClientRect()
      let best = currentPageRef.current
      let bestDistance = Number.POSITIVE_INFINITY

      for (const [page, element] of pageRefs.current) {
        const rect = element.getBoundingClientRect()
        if (rect.bottom < containerRect.top + 40 || rect.top > containerRect.bottom - 40) continue
        const distance = Math.abs(rect.top - containerRect.top - 72)
        if (distance < bestDistance) {
          bestDistance = distance
          best = page
        }
      }

      setCurrentPage(best)
      setPageInput(String(best))

      if (saveTimer !== null) window.clearTimeout(saveTimer)
      saveTimer = window.setTimeout(() => {
        saveTimer = null
        persist()
      }, 700)
    }

    const handleScroll = (): void => {
      if (frame) return
      frame = window.requestAnimationFrame(update)
    }

    container.addEventListener('scroll', handleScroll, { passive: true })
    update()

    return () => {
      container.removeEventListener('scroll', handleScroll)
      if (frame) window.cancelAnimationFrame(frame)
      if (saveTimer !== null) {
        window.clearTimeout(saveTimer)
        persist()
      }
    }
  }, [song.id, pageSizes.length, effectiveScale, mode, fit])

  const changeMode = (next: 'single' | 'dual'): void => {
    if (next === mode) return
    pendingPageRef.current = currentPageRef.current
    // 双页时如果当前是自定义缩放，先回到适宽，避免两页横着撑出容器。
    if (next === 'dual' && fit === 'custom') setFit('width')
    setMode(next)
  }

  const setZoom = (value: number): void => {
    pendingPageRef.current = currentPageRef.current
    setFit('custom')
    setCustomScale(clamp(value, 0.5, 4))
  }

  const changeFit = (next: 'width' | 'page'): void => {
    pendingPageRef.current = currentPageRef.current
    setFit(next)
  }

  // 单双页 / 缩放会改变布局，等 React 提交并完成一轮布局后再把当前页对齐。
  useEffect(() => {
    const page = pendingPageRef.current
    if (page === null) return

    const token = anchorTokenRef.current
    let first = 0
    let second = 0
    first = window.requestAnimationFrame(() => {
      second = window.requestAnimationFrame(() => {
        if (anchorTokenRef.current !== token) return
        pendingPageRef.current = null
        goToPage(page)
      })
    })

    return () => {
      window.cancelAnimationFrame(first)
      window.cancelAnimationFrame(second)
    }
  }, [mode, effectiveScale, goToPage])

  useEffect(() => {
    const handleKey = (event: KeyboardEvent): void => {
      const target = event.target as HTMLElement | null
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable === true
      ) {
        return
      }
      if (document.querySelector('.fixed.inset-0')) return

      const modified = event.metaKey || event.ctrlKey
      if (modified && (event.key === '=' || event.key === '+')) {
        event.preventDefault()
        setZoom(effectiveScale + 0.15)
        return
      }
      if (modified && event.key === '-') {
        event.preventDefault()
        setZoom(effectiveScale - 0.15)
        return
      }
      if (modified && event.key === '0') {
        event.preventDefault()
        changeFit('width')
        return
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        goToPage(currentPageRef.current - 1)
        return
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        goToPage(currentPageRef.current + 1)
      }
    }

    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [effectiveScale, goToPage])

  const toolbarButton =
    'flex h-7 items-center justify-center rounded-md border border-line bg-panel-2 px-2 text-[11px] text-fg-dim transition-colors hover:border-line-strong hover:text-fg disabled:cursor-not-allowed disabled:opacity-35'

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-11 shrink-0 items-center gap-2 border-b border-line px-4">
        <div className="flex rounded-lg border border-line bg-panel-2 p-0.5">
          <button
            type="button"
            onClick={() => changeMode('single')}
            className={cn(
              'rounded-md px-2 py-[3px] text-[11px] transition-colors',
              mode === 'single' ? 'bg-panel-3 text-fg' : 'text-fg-mute hover:text-fg-dim'
            )}
          >
            单页
          </button>
          <button
            type="button"
            onClick={() => changeMode('dual')}
            className={cn(
              'rounded-md px-2 py-[3px] text-[11px] transition-colors',
              mode === 'dual' ? 'bg-panel-3 text-fg' : 'text-fg-mute hover:text-fg-dim'
            )}
          >
            双页
          </button>
        </div>

        <div className="mx-1 h-4 w-px bg-line" />

        <button
          type="button"
          aria-label="上一页"
          onClick={() => goToPage(currentPageRef.current - 1)}
          disabled={!pageSizes.length}
          className="grid h-7 w-7 place-items-center rounded-md border border-line bg-panel-2 text-fg-dim transition-colors hover:text-fg disabled:opacity-35"
        >
          <ChevronLeft size={13} />
        </button>

        <input
          value={pageInput}
          onChange={(event) => setPageInput(event.target.value.replace(/[^\d]/g, ''))}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              goToPage(Number(pageInput) || currentPageRef.current)
              event.currentTarget.blur()
            }
          }}
          onBlur={() => goToPage(Number(pageInput) || currentPageRef.current)}
          aria-label="页码"
          className="h-7 w-10 rounded-md border border-line bg-panel-2 text-center text-[11px] text-fg focus:border-line-strong focus:outline-none"
        />
        <span className="text-[10px] tabular-nums text-fg-mute">/ {pageSizes.length || '—'}</span>

        <button
          type="button"
          aria-label="下一页"
          onClick={() => goToPage(currentPageRef.current + 1)}
          disabled={!pageSizes.length}
          className="grid h-7 w-7 place-items-center rounded-md border border-line bg-panel-2 text-fg-dim transition-colors hover:text-fg disabled:opacity-35"
        >
          <ChevronRight size={13} />
        </button>

        <div className="ml-auto flex items-center gap-1.5">
          <button type="button" aria-label="缩小" onClick={() => setZoom(effectiveScale - 0.15)} className={toolbarButton}>
            <Minus size={12} />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            title="重置为 100%"
            className="w-11 text-center text-[10px] tabular-nums text-fg-dim hover:text-fg"
          >
            {Math.round(effectiveScale * 100)}%
          </button>
          <button type="button" aria-label="放大" onClick={() => setZoom(effectiveScale + 0.15)} className={toolbarButton}>
            <Plus size={12} />
          </button>

          <button
            type="button"
            onClick={() => changeFit('width')}
            className={cn(toolbarButton, fit === 'width' && 'border-accent/35 bg-accent-soft/60 text-accent')}
          >
            适宽
          </button>
          <button
            type="button"
            onClick={() => changeFit('page')}
            className={cn(toolbarButton, fit === 'page' && 'border-accent/35 bg-accent-soft/60 text-accent')}
          >
            适页
          </button>
          <button
            type="button"
            aria-label="重新加载 PDF"
            onClick={() => setReloadToken((token) => token + 1)}
            className={toolbarButton}
          >
            <RotateCcw size={12} />
          </button>
        </div>
      </div>

      <div className="relative min-h-0 flex-1">
        <div ref={scrollRef} data-pdf-scroll className="h-full overflow-auto bg-workspace">
          {loading && (
            <div className="flex h-full items-center justify-center gap-2 text-[11px] text-fg-mute">
              <Loader2 size={14} className="animate-spin text-accent" />
              正在加载 PDF…
            </div>
          )}

          {!loading && error && (
            <div className="flex h-full items-center justify-center px-8">
              <div className="w-full max-w-[420px] rounded-xl border border-line bg-panel/80 p-5 text-center">
                <TriangleAlert size={18} className="mx-auto text-danger" />
                <p className="mt-2 text-[12.5px] text-fg">PDF 加载失败</p>
                <p className="mt-1 break-all text-[10.5px] leading-relaxed text-fg-mute">{error}</p>
                <button
                  type="button"
                  onClick={() => setReloadToken((token) => token + 1)}
                  className="mt-3 rounded-lg border border-accent/30 bg-accent-soft/70 px-3 py-1.5 text-[11px] text-accent hover:bg-accent-soft"
                >
                  重试
                </button>
              </div>
            </div>
          )}

          {!loading && !error && pdf && (
            <div className="mx-auto flex w-fit flex-col items-center gap-4 px-6 py-6">
              {groups.map((group) => (
                <div
                  key={group.join('-')}
                  className={cn('flex items-start justify-center', mode === 'dual' && 'gap-4')}
                >
                  {group.map((pageNumber) => {
                    const size = pageSizes[pageNumber - 1] ?? baseSize
                    return (
                      <PdfPage
                        key={pageNumber}
                        pdf={pdf}
                        pageNumber={pageNumber}
                        width={Math.floor(size.width * effectiveScale)}
                        height={Math.floor(size.height * effectiveScale)}
                        scale={effectiveScale}
                        scrollRef={scrollRef}
                        register={registerPage}
                      />
                    )
                  })}
                </div>
              ))}
            </div>
          )}
        </div>

        {!loading && !error && <AutoScroller scrollRef={scrollRef} />}
      </div>
    </div>
  )
}
