function report(message: string, detail?: string): void {
  try {
    window.api.system.logError(message, detail)
  } catch {
    // preload 尚未就绪时忽略。
  }
}

/** 把渲染层的全局错误也写进主进程日志，方便排查白屏。 */
export function installRendererErrorLogging(): void {
  window.addEventListener('error', (event) => {
    const error = event.error instanceof Error ? event.error : null
    report(
      event.message || 'renderer error',
      `${event.filename ?? ''}:${event.lineno ?? 0}:${event.colno ?? 0}\n${error?.stack ?? ''}`
    )
  })

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason
    report(
      reason instanceof Error ? reason.message : 'unhandledrejection',
      reason instanceof Error ? (reason.stack ?? '') : String(reason)
    )
  })
}
