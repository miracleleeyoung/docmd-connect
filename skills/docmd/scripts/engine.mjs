// Only the client environment may select a DocMD executable.
import { existsSync } from 'node:fs'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const exec = promisify(execFile)

export function command(env = process.env) {
  const root = env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Programs')
  const standalone = root && path.join(root, 'DocMD-Engine', '1.1.0', 'DocMD.Cli.exe')
  const desktop = root && path.join(root, 'DocMD', 'DocMD.Cli.exe')
  const exe = env.DOCMD_CLI || (standalone && existsSync(standalone) ? standalone : desktop || '')
  if (
    !path.isAbsolute(exe) ||
    /^[\\\/]{2}/.test(exe) ||
    path.basename(exe).toLowerCase() !== 'docmd.cli.exe'
  )
    throw new Error(
      '请配置本地 DocMD Engine 1.1，或将 DOCMD_CLI 指向可信 DocMD.Cli.exe 的完整路径。'
    )
  return exe
}
export async function invoke(args, cwd, signal) {
  signal?.throwIfAborted()
  let stdout,
    failed = false
  try {
    const child = await exec(command(), args, {
      cwd,
      windowsHide: true,
      shell: false,
      encoding: 'utf8',
      signal,
      timeout: 365000,
      maxBuffer: 1024 * 1024,
    })
    stdout = child.stdout
  } catch (e) {
    signal?.throwIfAborted()
    if (e.code === 'ENOENT')
      throw new Error('找不到 DocMD.Cli.exe。本仓库不附带引擎。已有引擎时请配置 DOCMD_CLI。')
    if (!e.stdout) throw new Error('本地 DocMD 未完成，请检查安装、超时或文件大小。')
    failed = true
    stdout = e.stdout
  }
  return parseResponse(args[0], stdout, failed)
}

export function parseResponse(operation, stdout, processFailed = false) {
  let result
  try {
    result = JSON.parse(stdout.replace(/^\uFEFF/, ''))
  } catch {
    throw new Error('无效的 DocMD 协议响应。')
  }
  if (typeof result?.ok !== 'boolean') throw new Error('无效的 DocMD 协议响应。')
  if (!result.ok) {
    if (result.code === 'EditError') throw new Error(result.error)
    if (['read', 'edit'].includes(operation) && result.error?.startsWith('DocMD 1.0.'))
      throw new Error('该操作需要 DocMD Engine 1.1。请先更新引擎，或用 export 和 apply。')
    const failed = result.checks
      ?.filter((c) => !c.ok)
      .map((c) => c.name)
      .join('、')
    const message = failed || result.code || 'ConversionError'
    throw new Error('DocMD 未通过。' + message + '。请核对正文、附件和表格。')
  }
  if (processFailed) throw new Error('引擎异常退出，未保存结果。')
  return result
}
