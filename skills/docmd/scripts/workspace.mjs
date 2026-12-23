// Host file access, staging and conditional publication. This module never starts a process.
import * as local from 'node:fs/promises'
import path from 'node:path'

const maxFile = 128 * 1024 * 1024
const maxTotal = 384 * 1024 * 1024
export const ext = (p, suffix) => p.slice(0, -path.extname(p).length) + suffix

export function relative(value, extensions) {
  if (
    typeof value !== 'string' ||
    !value ||
    value.length > 500 ||
    /[\x00-\x1f<>:"?*|]/.test(value) ||
    path.win32.isAbsolute(value)
  ) {
    throw new Error('路径必须是本地工作区内的相对路径。')
  }
  const parts = value.replaceAll('\\', '/').split('/')
  while (parts[0] === '.') parts.shift()
  if (
    parts.length < 1 ||
    parts.length > 32 ||
    parts.some(
      (part) =>
        !part ||
        /[. ]$/.test(part) ||
        /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\.|$)/i.test(part) ||
        /^(?:\.git|\.github|\.gitlab|\.dsh|\.codex|\.ssh|\.aws|\.agents|\.claude|\.vscode|\.cursor|\.gemini|node_modules)$/i.test(
          part
        )
    )
  ) {
    throw new Error('路径含上级目录、设备名、配置目录或无效文件名。')
  }
  if (extensions && !extensions.includes(path.extname(value).toLowerCase()))
    throw new Error('文件类型应为 ' + extensions.join(' 或 '))
  return parts.join('/')
}
export function workspace(ctx, execution, cwd, stage) {
  const fs = ctx.fs,
    signal = execution.signal
  let total = 0,
    count = 0
  const copied = new Map(),
    originals = new Map()
  const service = ctx.get?.('sandboxPolicy')
  const policy = service?.resolve({ session: execution.agent.session })
  if (fs.sandboxMode !== undefined && !policy) throw new Error('无法确认当前会话的文件策略。')
  const quota = (n) => {
    if (++count > 6000 || n > maxFile || (total += n) > maxTotal)
      throw new Error('本次任务超过文件数量或体积上限。')
  }
  async function target(input) {
    signal?.throwIfAborted()
    const rel = relative(input)
    let prefix = ''
    for (const part of rel.split('/')) {
      prefix = prefix ? prefix + '/' + part : part
      const entry = await fs.lstat(prefix, { cwd }, signal)
      if (entry && entry.type !== 'directory' && (prefix !== rel || entry.type !== 'file'))
        throw new Error('不支持目录链接或特殊文件。')
    }
    const t = await fs.resolve(rel, { cwd, signal })
    const canonical = fs.processPath(t)
    const fromRoot = path.relative(cwd, canonical)
    if (
      !fromRoot ||
      fromRoot === '..' ||
      fromRoot.startsWith('..' + path.sep) ||
      path.isAbsolute(fromRoot)
    )
      throw new Error('目标不在本次工作区内。')
    return t
  }
  async function read(input, optional = false) {
    const rel = relative(input)
    if (copied.has(rel)) return copied.get(rel)
    const t = await target(rel)
    const info = await fs.stat(t, signal)
    if (info === undefined && optional) return
    if (info?.type !== 'file') throw new Error('缺少工作区输入文件。')
    const bytes = await fs.readBytes(t, signal, maxFile)
    quota(bytes.byteLength)
    if ((await fs.stat(t, signal))?.version !== info.version)
      throw new Error('文件读取期间发生变化，请重试。')
    const dest = path.join(stage, rel)
    await local.mkdir(path.dirname(dest), { recursive: true })
    await local.writeFile(dest, bytes, { flag: 'wx' })
    copied.set(rel, bytes)
    originals.set(rel, info.version)
    return bytes
  }
  async function assets(dir, depth = 0) {
    if (depth > 12) throw new Error('附件目录层级过深。')
    const t = await target(dir)
    const info = await fs.stat(t, signal)
    if (!info) return
    if (info.type !== 'directory') throw new Error('附件目录无效。')
    const entries = await fs.listDir(t, signal)
    for (const entry of entries) {
      if (entry.name === '.docmd-generated.json') continue
      if (/[/\\]/.test(entry.name)) throw new Error('附件名称无效。')
      const name = relative(dir + '/' + entry.name)
      if (entry.type === 'directory') await assets(name, depth + 1)
      else if (entry.type === 'file') await read(name)
      else throw new Error('附件格式无效。')
    }
  }
  async function markdown(md, carrier) {
    if (carrier) {
      await read(carrier)
      await assets(ext(carrier, '.assets'))
    }
    const content = Buffer.from(await read(md)).toString('utf8')
    const visible = content
      .replace(/^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1[ \t]*$/gm, '')
      .replace(/`[^`\n]+`/g, '')
    for (const m of visible.matchAll(/!\[[^\]\n]*\]\(((?:[^()\n]|\([^()\n]*\))*)\)/g)) {
      const src = relative(m[1].trim(), [
        '.png',
        '.jpg',
        '.jpeg',
        '.gif',
        '.bmp',
        '.tif',
        '.tiff',
        '.emf',
        '.wmf',
        '.webp',
        '.svg',
        '.ico',
        '.wdp',
        '.jfif',
      ])
      if (carrier && copied.has(ext(carrier, '.assets') + '/' + path.posix.basename(src))) continue
      await read(path.posix.join(path.posix.dirname(md), src), true)
    }
  }
  async function recheck() {
    for (const [rel, version] of originals) {
      const stat = await fs.stat(await target(rel), signal)
      if (stat?.type !== 'file' || stat.version !== version)
        throw new Error('处理期间原文件已变化，请重新读取并核对。')
    }
  }
  async function unique(source) {
    for (let n = 1; n <= 999; n++) {
      const candidate = relative(ext(source, '-修订' + (n > 1 ? '-' + n : '') + '.docx'))
      if (!(await fs.stat(await target(candidate), signal))) return candidate
    }
    throw new Error('请用 output 指定新的文件名。')
  }
  async function vacant(rel) {
    if (await fs.stat(await target(rel), signal))
      throw new Error('目标已存在，请使用一个新的文件名。')
  }
  async function publish(output, sidecars) {
    const files = [],
      written = []
    async function collect(rel, depth = 0) {
      if (depth > 14) throw new Error('输出目录层级过深。')
      const location = path.join(stage, relative(rel))
      const stat = await local.lstat(location)
      if (stat.isDirectory()) {
        for (const name of await local.readdir(location)) await collect(rel + '/' + name, depth + 1)
      } else if (stat.isFile()) {
        quota(stat.size)
        await vacant(rel)
        files.push(rel)
      } else throw new Error('无法发布非常规文件。')
    }
    const resulting = [output]
    for (const name of sidecars) {
      try {
        await local.lstat(path.join(stage, name))
      } catch (e) {
        if (e.code === 'ENOENT' && !name.endsWith('.docmd')) continue
        throw e
      }
      await collect(name)
      resulting.push(name)
    }
    await collect(output)
    await recheck()
    try {
      for (const rel of files) {
        const to = await target(rel)
        const bytes = await local.readFile(path.join(stage, rel))
        const done = await fs.writeBytes(to, bytes, { kind: 'createIfAbsent' }, signal, policy)
        written.push([to, done.version])
      }
    } catch (error) {
      let partial = false
      for (const [t, version] of written.reverse()) {
        try {
          if (version === undefined) throw new Error()
          await fs.deleteFile(t, { version }, undefined, policy)
        } catch {
          partial = true
        }
      }
      if (partial) throw new Error('保存中断，部分新文件已保留，请检查输出目录。')
      throw error
    }
    return resulting
  }
  return { read, markdown, vacant, publish, unique, recheck }
}
