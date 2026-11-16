import { resolve } from 'node:path'

/** 用户通过图片拼谱导入的文件，允许 local-file:// 读取；仅当前会话有效。 */
const allowedImportPaths = new Set<string>()

function normalize(target: string): string {
  const absolute = resolve(target)
  return process.platform === 'win32' ? absolute.toLowerCase() : absolute
}

export function allowImportPath(filePath: string): void {
  allowedImportPaths.add(normalize(filePath))
}

export function isImportPathAllowed(filePath: string): boolean {
  return allowedImportPaths.has(normalize(filePath))
}
