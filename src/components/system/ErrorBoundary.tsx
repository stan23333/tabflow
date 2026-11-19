import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { Check, Copy, FolderOpen, RefreshCw, TriangleAlert } from 'lucide-react'

interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
  copied: boolean
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, copied: false }

  static getDerivedStateFromError(error: Error): State {
    return { error, copied: false }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    try {
      window.api.system.logError(
        error.message,
        `${error.stack ?? ''}\n\n组件栈：\n${info.componentStack ?? ''}`
      )
    } catch {
      // 记录日志失败时只保留界面兜底。
    }
  }

  private copyError = async (): Promise<void> => {
    const { error } = this.state
    if (!error) return
    try {
      await navigator.clipboard.writeText(`${error.message}\n${error.stack ?? ''}`)
      this.setState({ copied: true })
    } catch {
      this.setState({ copied: false })
    }
  }

  render(): ReactNode {
    const { error, copied } = this.state
    if (!error) return this.props.children

    return (
      <div className="flex h-screen flex-col items-center justify-center gap-5 bg-ink px-8 text-fg">
        <div className="w-full max-w-[520px] rounded-2xl border border-danger/25 bg-panel p-6 shadow-2xl">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-danger/30 bg-danger/10 text-danger">
              <TriangleAlert size={17} />
            </span>
            <div className="min-w-0">
              <h1 className="text-[16px] font-semibold text-fg">界面出现异常</h1>
              <p className="mt-1 text-[12px] leading-relaxed text-fg-mute">
                当前界面无法继续渲染。可以重新加载，或把错误详情发给我定位问题。
              </p>
            </div>
          </div>

          <pre className="mt-4 max-h-[160px] overflow-auto rounded-lg border border-line bg-panel-2/60 px-3 py-2 font-mono text-[11px] leading-relaxed text-danger/90">
            {error.message}
          </pre>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="flex items-center gap-1.5 rounded-lg border border-accent/35 bg-accent/90 px-3 py-1.5 text-[12px] font-medium text-accent-ink hover:bg-accent-strong"
            >
              <RefreshCw size={12} />
              重新加载
            </button>
            <button
              type="button"
              onClick={() => void window.api.system.openLogs()}
              className="flex items-center gap-1.5 rounded-lg border border-line bg-panel-2 px-3 py-1.5 text-[12px] text-fg-dim hover:text-fg"
            >
              <FolderOpen size={12} />
              打开日志文件夹
            </button>
            <button
              type="button"
              onClick={() => void this.copyError()}
              className="flex items-center gap-1.5 rounded-lg border border-line bg-panel-2 px-3 py-1.5 text-[12px] text-fg-dim hover:text-fg"
            >
              {copied ? <Check size={12} className="text-ok" /> : <Copy size={12} />}
              {copied ? '已复制' : '复制错误'}
            </button>
          </div>
        </div>
      </div>
    )
  }
}
