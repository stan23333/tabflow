import { app, shell } from 'electron'
import { appendFile, mkdir, rename, stat } from 'node:fs/promises'
import { join } from 'node:path'

const MAX_LOG_BYTES = 1024 * 1024
const KEEP_FILES = 3

let logDirectory = ''
let initialized = false

export function getLogDirectory(): string {
  return logDirectory || join(app.getPath('userData'), 'logs')
}

/** 日志目录：userData/logs；1MB 轮转，保留 3 份。 */
export async function initLogger(): Promise<void> {
  if (initialized) return
  logDirectory = join(app.getPath('userData'), 'logs')
  await mkdir(logDirectory, { recursive: true }).catch(() => undefined)
  initialized = true
}

async function rotate(filePath: string): Promise<void> {
  try {
    const info = await stat(filePath)
    if (info.size < MAX_LOG_BYTES) return
  } catch {
    return
  }

  for (let index = KEEP_FILES - 1; index >= 1; index -= 1) {
    await rename(`${filePath}.${index}`, `${filePath}.${index + 1}`).catch(() => undefined)
  }
  await rename(filePath, `${filePath}.1`).catch(() => undefined)
}

export async function writeLog(
  level: 'info' | 'warn' | 'error',
  message: string,
  detail?: string
): Promise<void> {
  try {
    if (!initialized) await initLogger()
    const filePath = join(getLogDirectory(), 'main.log')
    await rotate(filePath)
    const timestamp = new Date().toISOString()
    const line = `[${timestamp}] [${level}] ${message}${detail ? `\n${detail}` : ''}\n`
    await appendFile(filePath, line, 'utf8')
  } catch {
    // 日志失败不能影响主流程。
  }
}

export function installMainLogging(): void {
  process.on('uncaughtException', (error) => {
    void writeLog('error', `uncaughtException: ${error?.message ?? String(error)}`, error?.stack)
  })
  process.on('unhandledRejection', (reason) => {
    void writeLog(
      'error',
      'unhandledRejection',
      reason instanceof Error ? (reason.stack ?? reason.message) : String(reason)
    )
  })
}

export async function openLogDirectory(): Promise<void> {
  await initLogger()
  await shell.openPath(getLogDirectory())
}
