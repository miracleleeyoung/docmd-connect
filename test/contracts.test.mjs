import { test } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { mkdtemp, readFile, writeFile, mkdir, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import { relative } from '../skills/docmd/scripts/workspace.mjs'
import { command } from '../skills/docmd/scripts/engine.mjs'
import { tools, dshSchema, validateArgs, definitions } from '../skills/docmd/scripts/schema.mjs'
import { parseRequest, localClient } from '../skills/docmd/scripts/local.mjs'
import { checkLedger } from '../examples/check-ledger.mjs'
const exec = promisify(execFile)
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (p) => readFile(path.join(root, p), 'utf8')
const source = '原稿.docx'
const sample = JSON.parse(await read('examples/weekly.json'))

async function workspace(t) {
  const base = path.resolve(tmpdir())
  const dir = await mkdtemp(path.join(base, 'docmd-contract-'))
  t.after(async () => {
    assert.equal(path.dirname(dir), base)
    assert.match(path.basename(dir), /^docmd-contract-[a-z0-9]+$/i)
    await rm(dir, { recursive: true, force: true, maxRetries: 2 })
  })
  return dir
}

test('preserve a Chinese workspace-relative path with spaces', () => {
  assert.equal(relative('./数据 1\\原稿.docx', ['.docx']), '数据 1/原稿.docx')
})
test('reject traversal, absolute paths, device names and protected directories', () => {
  for (const p of [
    '',
    '..',
    './',
    'a/../b.docx',
    'C:\\a.docx',
    '/unix',
    '//remote/a.docx',
    'a:/b',
    'a.docx:stream',
    'a. /b',
    'nul.docx',
    'COM1.txt',
    'a\nb.docx',
    '.git/a',
    'a/.codex/a',
    'a/.agents/a',
    'node_modules/p',
    'a/.claude/z.md',
    '~/.ssh/k',
  ]) {
    assert.throws(() => relative(p), Error, p)
  }
  assert.throws(() => relative('x.docm', ['.docx']))
})
test('the executable must be a local absolute DocMD.Cli.exe selected by the host', () => {
  const exe = path.join(root, 'DocMD.Cli.exe')
  assert.equal(command({ DOCMD_CLI: exe }), exe)
  for (const v of [
    'DocMD.Cli.exe',
    'https://test',
    '//share/bin/DocMD.Cli.exe',
    path.join(root, 'other.exe'),
  ])
    assert.throws(() => command({ DOCMD_CLI: v }))
})
test('all 8 operations share one strict argument contract', () => {
  assert.equal(new Set(tools.map((t) => t.name)).size, 8)
  for (const t of tools) {
    assert.equal(t.inputSchema.additionalProperties, false)
    const params = dshSchema(t.inputSchema).properties
    for (const [name, prop] of Object.entries(params)) {
      if (t.inputSchema.required?.includes(name)) assert.equal(prop.required, true)
      else assert(!Object.hasOwn(prop, 'required'))
    }
  }
  const edit = dshSchema(tools.find((t) => t.name === 'docmd_edit').inputSchema)
  assert.equal(edit.properties.cells.items.properties.from.required, true)
  assert.equal(edit.properties.cells.items.properties.table.required, undefined)
  validateArgs(sample.name, sample.arguments)
})
test('reject missing, extra, malformed and oversized fields before calling the engine', () => {
  const edit = (args) => validateArgs('docmd_edit', { source, ...args })
  const cell = { row: 'A', column: 'B', from: '1', to: '2' }
  for (const v of [
    {},
    { changes: [] },
    { cells: [{ ...cell, from: 1 }] },
    { cells: [{ ...cell, other: 'X' }] },
    { cells: [cell], preview: '1' },
    { cells: [cell], revision: 'abc' },
    { changes: [{ find: 'x' }] },
    { changes: [{ find: 'x', replace: 'y', occurrence: 1.5 }] },
    { cells: Array(129).fill(cell) },
    { changes: [{ find: 'x', replace: 'x'.repeat(17000) }] },
    { cells: [cell], command: 'foo' },
  ])
    assert.throws(() => edit(v))
  assert.throws(() => validateArgs('docmd_status', JSON.parse('{"__proto__":{}}')))
  assert.throws(() => validateArgs('docmd_unknown', {}))
})
test('function schemas on disk match the source of truth', async () => {
  for (const format of ['mcp', 'chat', 'responses', 'anthropic']) {
    const actual = JSON.parse(await read('schemas/' + format + '.json'))
    assert.deepEqual(actual, definitions(format))
    assert.equal(actual.length, 8)
  }
})
test('UTF-8 JSON request with BOM and strict envelope', () => {
  assert.deepEqual(parseRequest('\uFEFF' + JSON.stringify(sample)), sample)
  for (const s of ['{}', '{"name":"docmd_edit","root":"x"}', 'not json', 'null'])
    assert.throws(() => parseRequest(s))
})
test('local adapter rejects unselected paths and bad requests before opening Word', async (t) => {
  const dir = await workspace(t)
  const c = await localClient(dir)
  await assert.rejects(c.request('../input.json'))
  await assert.rejects(c.call('docmd_read', { source: 'wrong.docm' }))
  await assert.rejects(
    c.call('docmd_edit', { source, changes: [{ find: 'x', replace: 'y' }] }),
    /缺少/
  )
  await assert.rejects(c.call('docmd_read', { source }, AbortSignal.abort()), /abort/i)
  assert.deepEqual(await readdir(dir), [])
})
test('skill installation is project-scoped, idempotent, and protects modified files', async (t) => {
  const dir = await workspace(t)
  const setup = (target) =>
    exec(process.execPath, [
      path.join(root, 'setup.mjs'),
      'skill',
      '--target',
      target,
      '--project',
      dir,
    ])
  for (const [target, sub] of [
    ['codex', '.agents'],
    ['claude', '.claude'],
    ['gemini', '.gemini'],
  ]) {
    assert.equal(JSON.parse((await setup(target)).stdout).installed, true)
    assert.equal(JSON.parse((await setup(target)).stdout).installed, false)
    const installed = path.join(dir, sub, 'skills/docmd')
    const f = path.join(installed, 'SKILL.md')
    assert.equal(await readFile(f, 'utf8'), await read('skills/docmd/SKILL.md'))
    const cli = await exec(process.execPath, [path.join(installed, 'scripts/docmd.mjs'), 'schemas'])
    assert.deepEqual(JSON.parse(cli.stdout), tools)
    await writeFile(f, 'user content')
    await assert.rejects(setup(target))
    assert.equal(await readFile(f, 'utf8'), 'user content')
  }
})
test('MCP config generation writes no client files', async (t) => {
  const dir = await workspace(t)
  const p = path.join(dir, '测试 space')
  await mkdir(p)
  const x = JSON.parse(
    (await exec(process.execPath, [path.join(root, 'setup.mjs'), 'mcp', '--root', p])).stdout
  )
  assert.equal(x.standard.mcpServers.docmd.args.at(-1), p)
  assert.equal(x.vscode.servers.docmd.type, 'stdio')
  assert.match(x.codexPowerShell, /codex mcp add docmd/)
  assert.deepEqual(await readdir(p), [])
})
test('the weekly ledger checker rejects swapped rows even if totals match', async () => {
  const csv = await read('examples/ledger.csv')
  const report =
    sample.arguments.changes.map((x) => x.replace).join('\n') +
    '\n' +
    [
      '| 批次 | 接收量 | 已扫描 | 待复核 |',
      '| 第一批 | 50 | 48 | 2 |',
      '| 第二批 | 40 | 38 | 2 |',
      '| 第三批 | 30 | 25 | 1 |',
      '| 合计 | 120 | 111 | 5 |',
    ].join('\n')
  assert.equal(checkLedger(report, csv).ok, true)
  const bad = report.replace('48 | 2', '48 | 1').replace('25 | 1', '25 | 2')
  assert.deepEqual(checkLedger(bad, csv).mismatches, ['第一批 待复核', '第三批 待复核'])
})
