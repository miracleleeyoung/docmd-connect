// One call stages a private copy, talks to the engine and publishes new files only.
import { createHash, randomUUID } from 'node:crypto'
import * as local from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { invoke } from './engine.mjs'
import { validateArgs } from './schema.mjs'
import { workspace, relative, ext } from './workspace.mjs'

const md = (value) => relative(value, ['.md', '.markdown'])
const doc = (value) => relative(value, ['.docx'])

export function verifiedEdits(result, request) {
  if (!Array.isArray(result.checks)) throw new Error('引擎未返回核验结果。')
  const checks = result.checks.map((c) => ({
    name: typeof c?.name === 'string' ? c.name.trim() : '',
    pass: c?.ok === true,
  }))
  const names = new Set(checks.map((c) => c.name))
  if (names.size < 5 || names.size !== checks.length || checks.some((c) => !c.pass || !c.name))
    throw new Error('精确改稿没有通过全部核验。')
  if (
    result.changes !== (request.changes?.length || 0) ||
    result.cells !== (request.cells?.length || 0)
  )
    throw new Error('引擎报告的改动数量与请求不符，未写入。')
  return checks
}

async function precise(fs, stage, signal, op, args) {
  const { source: input, output: dest, revision: expected, preview = false, ...params } = args
  const source = doc(input)
  const bytes = await fs.read(source)
  const revision = createHash('sha256').update(bytes).digest('hex')
  if (expected && expected.toLowerCase() !== revision)
    throw new Error('原稿已变化，请重新读取并核实修改。')
  const request = 'docmd-request-' + randomUUID() + '.json'
  await local.writeFile(path.join(stage, request), JSON.stringify(params), { flag: 'wx' })
  if (op === 'read') {
    const v = await invoke(['read', source, request], stage, signal)
    await fs.recheck()
    return {
      ok: true,
      revision,
      text: v.text,
      total: v.total,
      offset: v.offset,
      nextOffset: v.nextOffset,
      matchOffset: v.matchOffset,
      nextMatchOffset: v.nextMatchOffset,
    }
  }
  const output = dest === undefined ? await fs.unique(source) : doc(dest)
  await fs.vacant(output)
  await local.mkdir(path.dirname(path.join(stage, output)), { recursive: true })
  const result = await invoke(['edit', source, request, output], stage, signal)
  signal?.throwIfAborted()
  const checks = verifiedEdits(result, params)
  if (preview) await fs.recheck()
  const paths = preview ? [] : await fs.publish(output, [])
  return {
    ok: true,
    preview,
    paths,
    revision,
    changes: result.changes,
    cells: result.cells,
    changedNodes: result.changedNodes,
    unchangedParts: result.otherParts,
    checks,
    warnings: result.warnings?.length || 0,
  }
}

export async function run(ctx, execution, op, args) {
  validateArgs('docmd_' + op, args)
  const signal = execution.signal
  signal?.throwIfAborted()
  if (op === 'status') {
    const v = await invoke(['version'], tmpdir(), signal)
    if (v.protocol !== 1) throw new Error('请使用 DocMD 协议 v1。')
    return {
      ok: true,
      version: v.version,
      protocol: v.protocol,
      local: true,
      precise: v.precise === 1,
    }
  }
  if (!execution.agent || execution.host !== undefined) throw new Error('仅支持本机 DSH 工作区。')
  const cwd = await ctx.workingDirectory.ensure(execution.agent, signal)
  const localCwd = ctx.fs.processPathFromHostPath(cwd)
  if (
    !path.isAbsolute(cwd) ||
    /^[\\\/]{2}/.test(cwd) ||
    !localCwd ||
    path.relative(cwd, localCwd) !== ''
  )
    throw new Error('只接受本机工作区。')
  const stage = await local.mkdtemp(path.join(path.resolve(tmpdir()), 'docmd-bridge-'))
  try {
    const fs = workspace(ctx, execution, cwd, stage)
    if (op === 'read' || op === 'edit') return await precise(fs, stage, signal, op, args)
    const argv = [op]
    let output,
      sidecars = []
    if (op === 'export' || op === 'extract') {
      const source = doc(args.source)
      output = relative(args.output, ['.md'])
      await fs.read(source)
      sidecars = op === 'export' ? [ext(output, '.assets'), ext(output, '.docmd')] : []
      if (op === 'extract') await fs.vacant(ext(output, '.docmd'))
      argv.push(source, output)
    } else if (op === 'apply' || op === 'verify') {
      const draft = md(args.markdown),
        carrier = relative(args.carrier, ['.docmd'])
      await fs.markdown(draft, carrier)
      if (op === 'verify') {
        const result = doc(args.result)
        await fs.read(result)
        argv.push(carrier, draft, result)
      } else {
        output = doc(args.output)
        argv.push(draft, carrier, output)
      }
    } else if (op === 'convert') {
      const draft = md(args.markdown)
      output = doc(args.output)
      await fs.markdown(draft)
      argv.push(draft, output)
      if (args.template !== undefined) {
        if (args.style !== undefined) throw new Error('样式与模板只能选择一个。')
        const template = doc(args.template)
        await fs.read(template)
        argv.push('--template', template)
      } else if (args.style !== undefined) {
        if (!['default', 'cn-report', 'cn-thesis'].includes(args.style))
          throw new Error('不支持的样式。')
        argv.push('--style', args.style)
      }
    } else throw new Error('未定义的 DocMD 命令。')
    if (output) {
      for (const rel of [output, ...sidecars]) await fs.vacant(rel)
      await local.mkdir(path.dirname(path.join(stage, output)), { recursive: true })
    }
    const result = await invoke(argv, stage, signal)
    signal?.throwIfAborted()
    if (op === 'extract') {
      for (const candidate of result.paths?.slice(1) || []) {
        const rel = relative(path.relative(stage, candidate), ['.media'])
        if (path.posix.dirname(rel) !== path.posix.dirname(output))
          throw new Error('图片目录不匹配。')
        await fs.vacant(rel)
        sidecars.push(rel)
      }
    }
    const paths = output ? await fs.publish(output, sidecars) : []
    const checks = (result.checks || []).map((c) => ({ name: c.name, pass: c.ok === true }))
    const manualReview =
      op === 'apply' || op === 'verify'
        ? '正文与结构核验不覆盖所有排版细节。请复看域、链接、公式、页眉页脚和分页。'
        : undefined
    return { ok: true, paths, checks, warnings: result.warnings?.length || 0, manualReview }
  } finally {
    if (
      path.dirname(stage) === path.resolve(tmpdir()) &&
      path.basename(stage).startsWith('docmd-bridge-')
    )
      await local.rm(stage, { recursive: true, force: true, maxRetries: 3 })
  }
}
