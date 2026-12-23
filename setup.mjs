#!/usr/bin/env node
import * as fs from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { command } from './skills/docmd/scripts/engine.mjs'
import { definitions } from './skills/docmd/scripts/schema.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const files = [
  'SKILL.md',
  'agents/openai.yaml',
  'scripts/docmd.mjs',
  'scripts/docmd.cmd',
  'scripts/bridge.mjs',
  'scripts/engine.mjs',
  'scripts/workspace.mjs',
  'scripts/local.mjs',
  'scripts/schema.mjs',
]
const choices = { codex: '.agents', gemini: '.gemini', claude: '.claude', agents: '.agents' }
const help = `DocMD Connect
node setup.mjs skill --target codex --project "C:\\Work\\Report"
node setup.mjs skill --target claude --project "C:\\Work\\Report"
node setup.mjs skill --target gemini --project "C:\\Work\\Report"
node setup.mjs mcp --root "C:\\Work\\Report" [--engine "C:\\Tools\\DocMD.Cli.exe"]
node setup.mjs schemas [--dir .\\schemas]
node demo.mjs

skill 只在指定项目中新建目录。mcp 仅输出配置，使用者自行选择客户端。`
async function selected(value) {
  if (!value || /^[\\/]{2}/.test(value)) throw new Error('请指定一个已存在的本地项目目录。')
  const root = await fs.realpath(path.resolve(value))
  if (
    root === path.parse(root).root ||
    /^[\\/]{2}/.test(root) ||
    !(await fs.stat(root)).isDirectory()
  )
    throw new Error('请选择一个具体的本地项目子目录。')
  return root
}
async function directory(root, name) {
  const f = path.join(root, name)
  try {
    await fs.mkdir(f)
  } catch (e) {
    if (e.code !== 'EEXIST') throw e
  }
  if (!(await fs.lstat(f)).isDirectory())
    throw new Error('请移除该位置的目录链接，或选用其他项目。')
  return f
}
async function install(project, target) {
  if (!Object.hasOwn(choices, target)) throw new Error('请选择 codex、claude、gemini 或 agents。')
  const root = await selected(project)
  const parent = await directory(await directory(root, choices[target]), 'skills')
  const final = path.join(parent, 'docmd')
  const src = path.join(here, 'skills/docmd')
  const payload = await Promise.all(files.map((name) => fs.readFile(path.join(src, name))))
  payload.push(await fs.readFile(path.join(here, 'LICENSE')))
  const assets = [...files, 'LICENSE']
  try {
    await fs.mkdir(final)
  } catch (e) {
    if (e.code !== 'EEXIST') throw e
    if (!(await fs.lstat(final)).isDirectory()) throw new Error('目标为链接或非目录。')
    for (const d of ['agents', 'scripts']) {
      if (!(await fs.lstat(path.join(final, d)).catch(() => null))?.isDirectory())
        throw new Error('已存在其他版本的 docmd，请先备份并移走旧目录。')
    }
    for (const [i, name] of assets.entries()) {
      const p = path.join(final, name)
      if (
        !(await fs.lstat(p).catch(() => null))?.isFile() ||
        !(await fs.readFile(p)).equals(payload[i])
      )
        throw new Error('已有 docmd 文件与此版本不同，保留现有文件。请先备份并移走旧目录。')
    }
    return { ok: true, installed: false, path: final, message: '此版本已经就绪。' }
  }
  await directory(final, 'agents')
  await directory(final, 'scripts')
  // Publish SKILL.md last, so the host cannot discover an incomplete skill.
  for (const [i, name] of assets.entries()) {
    if (i > 0) await fs.writeFile(path.join(final, name), payload[i], { flag: 'wx' })
  }
  await fs.writeFile(path.join(final, assets[0]), payload[0], { flag: 'wx' })
  return { ok: true, installed: true, path: final, message: '请在目标项目重新打开客户端会话。' }
}
async function main() {
  const {
    positionals: [action, ...extra],
    values: v,
  } = parseArgs({
    allowPositionals: true,
    options: Object.fromEntries(
      ['target', 'project', 'root', 'engine', 'dir']
        .map((k) => [k, { type: 'string' }])
        .concat([['help', { type: 'boolean' }]])
    ),
  })
  if (v.help || !action) {
    console.log(help)
    return
  }
  function allow(...keys) {
    if (extra.length || Object.keys(v).some((k) => !keys.includes(k))) throw new Error(help)
  }
  let result
  if (action === 'skill') {
    allow('target', 'project')
    result = await install(v.project, v.target)
  } else if (action === 'mcp') {
    allow('root', 'engine')
    const root = await selected(v.root)
    const server = { command: process.execPath, args: [path.join(here, 'mcp.mjs'), '--root', root] }
    if (v.engine) {
      const exe = command({ DOCMD_CLI: path.resolve(v.engine) })
      if (!(await fs.stat(exe)).isFile()) throw new Error('找不到引擎。')
      server.env = { DOCMD_CLI: exe }
    }
    const quote = (s) => "'" + s.replaceAll("'", "''") + "'"
    const env = server.env ? ['--env', quote('DOCMD_CLI=' + server.env.DOCMD_CLI)] : []
    result = {
      standard: { mcpServers: { docmd: server } },
      vscode: { servers: { docmd: { type: 'stdio', ...server } } },
      codexPowerShell: [
        'codex',
        'mcp',
        'add',
        'docmd',
        ...env,
        '--',
        quote(server.command),
        ...server.args.map(quote),
      ].join(' '),
    }
  } else if (action === 'schemas') {
    allow('dir')
    const dir = path.resolve(v.dir || path.join(here, 'schemas'))
    await fs.mkdir(dir, { recursive: true })
    if (!(await fs.lstat(dir)).isDirectory()) throw new Error('输出必须是普通目录。')
    const formats = ['mcp', 'chat', 'responses', 'anthropic']
    for (const fmt of formats) {
      const p = path.join(dir, fmt + '.json')
      const body = JSON.stringify(definitions(fmt), null, 2) + '\n'
      try {
        await fs.writeFile(p, body, { flag: 'wx' })
      } catch (e) {
        if (
          e.code !== 'EEXIST' ||
          !(await fs.lstat(p)).isFile() ||
          (await fs.readFile(p, 'utf8')) !== body
        )
          throw e
      }
    }
    result = { ok: true, dir, formats }
  } else throw new Error(help)
  console.log(JSON.stringify(result, null, 2))
}
main().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
