import { test } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import * as fs from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { localClient } from '../skills/docmd/scripts/local.mjs'
import { checkLedger } from '../examples/check-ledger.mjs'
if (!process.env.DOCMD_CLI) {
  throw new Error('Set DOCMD_CLI to run live engine tests. Run npm test for the engine-free suite.')
}
const samples = fileURLToPath(new URL('../examples/', import.meta.url))
const source = '含 空格的周报.docx'
const before = await fs.readFile(path.join(samples, 'weekly.docx'))
const request = JSON.parse(await fs.readFile(path.join(samples, 'weekly.json'), 'utf8'))
const update = { ...request.arguments, source }
delete update.output

async function setup(t) {
  const base = path.resolve(tmpdir())
  const dir = await fs.mkdtemp(path.join(base, 'docmd-live-'))
  const file = (s) => path.join(dir, s)
  await fs.writeFile(file(source), before, { flag: 'wx' })
  t.after(async () => {
    assert.deepEqual(await fs.readFile(file(source)), before)
    if (path.dirname(dir) === base && path.basename(dir).startsWith('docmd-live-'))
      await fs.rm(dir, { recursive: true, force: true, maxRetries: 3 })
  })
  const client = await localClient(dir)
  return { file, dir, call: (op, args) => client.call('docmd_' + op, args) }
}
test('engine v1.1 can page or search and reports a revision', async (t) => {
  const { call } = await setup(t)
  assert.equal((await call('status')).precise, true)
  const full = await call('read', { source })
  assert.match(full.revision, /^[a-f0-9]{64}$/)
  const start = await call('read', { source, limit: 120 })
  const end = await call('read', { source, offset: start.nextOffset })
  assert.equal(start.text + end.text, full.text)
  const part = await call('read', { source, query: '80%', limit: 10 })
  assert(part.text.includes('80%') && [...part.text].length <= 10)
  assert.equal((await call('read', { source, query: '没有这个词' })).matchOffset, null)
})
test('preview does not publish, multi-edit verifies and repeats use different paths', async (t) => {
  const { call, dir, file } = await setup(t)
  const preview = await call('edit', { ...update, preview: true })
  assert.deepEqual(preview.paths, [])
  assert.deepEqual(await fs.readdir(dir), [source])
  const saved = await call('edit', { ...update, revision: preview.revision })
  assert.equal(saved.changes, 5)
  assert.equal(saved.cells, 8)
  assert.equal(saved.checks.length, 5)
  assert(saved.checks.every((c) => c.pass))
  assert(!JSON.stringify(saved).includes('档案扫描'))
  const again = await call('edit', update)
  assert.notEqual(again.paths[0], saved.paths[0])
  assert.deepEqual(await fs.readFile(file(again.paths[0])), await fs.readFile(file(saved.paths[0])))
  const result = await call('read', { source: saved.paths[0] })
  assert(checkLedger(result.text, await fs.readFile(path.join(samples, 'ledger.csv'), 'utf8')).ok)
  assert.equal((await fs.readdir(dir)).length, 3)
})
test('ambiguous, missing, overlapping, stale and no-op edits fail without publishing', async (t) => {
  const { call, dir } = await setup(t)
  const change = (find, replace) => ({ find, replace })
  for (const [args, pattern] of [
    [{ changes: [change('12', '15')] }, /多处/],
    [{ changes: [change('88%', '90%')] }, /没有匹配/],
    [{ changes: [change('80%', '80%')] }, /没有变化/],
    [{ changes: [change('80%', '75%'), change('80', '70')] }, /同一段/],
    [{ changes: [change('80%', 'a\nb')] }, /单行/],
    [{ ...update, revision: '0'.repeat(64) }, /变化/],
    [{ ...update, output: source }, /目标已存在/],
    [{ ...update, cells: [{ ...update.cells[0], from: '404' }] }, /原值/],
    [{ cells: [{ ...update.cells[0], column: '不存在' }] }, /列名/],
    [{ cells: [{ ...update.cells[0], row: '不存在' }] }, /行名/],
  ])
    await assert.rejects(call('edit', { source, ...args }), pattern)
  assert.deepEqual(await fs.readdir(dir), [source])
})
test('changes are simultaneous, special characters are literal, and a cell can be cleared', async (t) => {
  const { call } = await setup(t)
  const r = await call('edit', {
    source,
    changes: [
      { find: '本周进度', replace: '复核清单' },
      { find: '复核清单', replace: 'A < B & C > D **原样** $x$ 😀' },
      { find: '12 份', replace: '20 份', occurrence: 2 },
    ],
    cells: [{ ...update.cells[0], to: '' }],
  })
  const { text } = await call('read', { source: r.paths[0] })
  assert(text.includes('复核清单\n共收到'))
  assert(text.includes('A < B & C > D **原样** $x$ 😀'))
  assert(text.includes('第一批 | 50 |  | 4'))
  assert(text.includes('其中 12 份') && text.includes('这 20 份档案'))
})
test('paired Markdown workflow and standalone conversion', async (t) => {
  const { call, file } = await setup(t)
  const markdown = '草稿/周报.md',
    carrier = '草稿/周报.docmd',
    result = '修订/输出.docx'
  await call('export', { source, output: markdown })
  const text = await fs.readFile(file(markdown), 'utf8')
  await fs.writeFile(file(markdown), text.replace('80%', '89%'))
  await call('apply', { markdown, carrier, output: result })
  const report = await call('verify', { markdown, carrier, result })
  assert.equal(report.checks.length, 4)
  await assert.rejects(call('verify', { markdown, carrier, result: source }), /未通过/)
  await call('extract', { source: result, output: '独立.md' })
  assert((await fs.readFile(file('独立.md'), 'utf8')).includes('89%'))
  await call('convert', { markdown: '独立.md', output: '新排版.docx', style: 'cn-report' })
})
