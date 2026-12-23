import * as fs from 'node:fs/promises'
import path from 'node:path'
import { run } from './bridge.mjs'
import { relative } from './workspace.mjs'

const type = (s) =>
  s.isSymbolicLink() ? 'link' : s.isFile() ? 'file' : s.isDirectory() ? 'directory' : 'other'
const version = (s) => [s.dev, s.ino, s.size, s.mtimeNs, s.ctimeNs].join(':')
const info = (s) => ({ type: type(s), version: version(s) })
async function lookup(p) {
  try {
    return info(await fs.lstat(p, { bigint: true }))
  } catch (e) {
    if (e.code !== 'ENOENT') throw e
  }
}

export function publicError(e) {
  if (e.name === 'AbortError') return '任务已取消。'
  if (e.code === 'EEXIST') return '目标已存在，请使用一个新的文件名。'
  if (e.code === 'ENOENT') return '找不到文件或目录，请检查工作区和相对路径。'
  if (e.code === 'EACCES' || e.code === 'EPERM' || e.code === 'EBUSY')
    return '没有读写权限或文件正在使用。'
  if (e.path || e.syscall) return '文件操作失败，请检查路径、权限和空间。'
  return String(e.message || 'DocMD 执行失败。').slice(0, 600)
}

export async function localClient(folder) {
  if (!folder || /^[\\/]{2}/.test(folder)) throw new Error('请选择一个本机工作目录。')
  const root = await fs.realpath(path.resolve(folder))
  if (
    (await lookup(root))?.type !== 'directory' ||
    /^[\\/]{2}/.test(root) ||
    root === path.parse(root).root
  )
    throw new Error('工作区必须是本机的一个具体子目录。')
  async function check(target, create = false) {
    const rel = relative(path.relative(root, target))
    let current = root
    for (const part of rel.split('/').slice(0, -1)) {
      current = path.join(current, part)
      if (create) {
        try {
          await fs.mkdir(current)
        } catch (e) {
          if (e.code !== 'EEXIST') throw e
        }
      }
      const parent = await lookup(current)
      if (parent && parent.type !== 'directory') throw new Error('不支持链接或特殊路径。')
    }
    const result = await lookup(target)
    if (result && !['file', 'directory'].includes(result.type))
      throw new Error('不支持链接或特殊文件。')
    return result
  }
  const provider = {
    processPathFromHostPath: (p) => p,
    processPath: (p) => p,
    resolve: (p) => path.resolve(root, relative(p)),
    lstat: (p) => check(path.resolve(root, relative(p))),
    stat: (p) => check(p),
    async listDir(p, signal) {
      signal?.throwIfAborted()
      if ((await check(p))?.type !== 'directory') throw new Error('附件目录不存在。')
      return (await fs.readdir(p, { withFileTypes: true })).map((s) => ({
        name: s.name,
        type: type(s),
      }))
    },
    async readBytes(p, signal, limit) {
      const item = await check(p)
      if (item?.type !== 'file') throw new Error('缺少工作区输入文件。')
      const handle = await fs.open(p, 'r')
      try {
        const s = await handle.stat({ bigint: true })
        if (version(s) !== item.version || !s.isFile()) throw new Error('文件已变化，请重试。')
        if (s.size > BigInt(limit)) throw new Error('输入文件超过体积上限。')
        const bytes = Buffer.alloc(Number(s.size))
        let at = 0
        while (at < bytes.length) {
          signal?.throwIfAborted()
          const { bytesRead } = await handle.read(bytes, at, bytes.length - at, at)
          if (!bytesRead) throw new Error('文件读取中断。')
          at += bytesRead
        }
        return bytes
      } finally {
        await handle.close()
      }
    },
    async writeBytes(p, bytes, condition, signal) {
      signal?.throwIfAborted()
      if (condition.kind !== 'createIfAbsent' || (await check(p, true)))
        throw new Error('目标已存在，请使用新的文件名。')
      const handle = await fs.open(p, 'wx')
      const original = await handle.stat({ bigint: true })
      try {
        try {
          await handle.writeFile(bytes, { signal })
          await handle.sync()
        } finally {
          await handle.close()
        }
        const saved = await fs.lstat(p, { bigint: true })
        if (
          saved.dev !== original.dev ||
          saved.ino !== original.ino ||
          saved.size !== BigInt(bytes.length)
        )
          throw new Error('保存时文件发生变化，请检查目标位置。')
        return info(saved)
      } catch (e) {
        const now = await fs.lstat(p, { bigint: true }).catch(() => null)
        if (
          now?.dev === original.dev &&
          now.ino === original.ino &&
          now.size < BigInt(bytes.length)
        )
          await fs.unlink(p)
        throw e
      }
    },
    async deleteFile(p, condition) {
      const s = await check(p)
      if (!s || s.version !== condition.version || s.type !== 'file')
        throw new Error('新文件已变化，停止回滚。')
      await fs.unlink(p)
    },
  }
  const ctx = { fs: provider, workingDirectory: { ensure: async () => root } }
  return {
    async call(name, args = {}, signal) {
      if (typeof name !== 'string' || !name.startsWith('docmd_'))
        throw new Error('未知 DocMD 工具。')
      return run(ctx, { signal, agent: { session: {} } }, name.slice(6), args)
    },
    async request(file, signal) {
      const p = provider.resolve(relative(file, ['.json']))
      const bytes = await provider.readBytes(p, signal, 2 * 1024 * 1024)
      return parseRequest(bytes.toString('utf8'))
    },
  }
}

export function parseRequest(s) {
  try {
    const req = JSON.parse(s.replace(/^\uFEFF/, ''))
    if (
      !req ||
      typeof req.name !== 'string' ||
      Object.keys(req).some((k) => !['name', 'arguments'].includes(k))
    )
      throw new Error()
    return req
  } catch {
    throw new Error('请提供 UTF-8 JSON 对象，包含 name 和 arguments。')
  }
}
