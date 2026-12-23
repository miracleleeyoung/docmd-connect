import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { parseResponse } from '../skills/docmd/scripts/engine.mjs'
import { verifiedEdits } from '../skills/docmd/scripts/bridge.mjs'
import { connectorVersion } from '../skills/docmd/scripts/schema.mjs'
import { sampleReport, verifyRecordedChanges } from '../examples/check-sample.mjs'

const read = (file) => readFile(new URL('../' + file, import.meta.url), 'utf8')
const json = async (file) => JSON.parse(await read(file))
const req = await json('examples/weekly.json')
const summary = () => ({
  changes: 5,
  cells: 8,
  checks: ['目标文字', '其余文字', '正文标记', '其余部件', '压缩包完整性'].map((name) => ({
    name,
    ok: true,
  })),
})

test('the standalone Skill and the published adapter use the same version', async () => {
  assert.equal(connectorVersion, (await json('package.json')).version)
})

test('archived sample verifies both DOCX hashes and all planned changes without an engine', async () => {
  assert.deepEqual(await sampleReport(), {
    ok: true,
    mode: 'recorded-sample',
    engineCalled: false,
    filesWritten: 0,
    changes: 5,
    cells: 8,
    batches: 3,
    sums: [120, 111, 5],
  })
})

test('an unrelated change or wrong old value invalidates the archived example', async () => {
  const before = await json('examples/weekly-reads.json')
  const csv = await read('examples/ledger.csv')
  const wrong = structuredClone(req)
  wrong.arguments.cells[0].from = '99'
  assert.throws(() => verifyRecordedChanges(wrong, before, csv), /旧值/)
  before.after.lines.push('额外的文字')
  assert.throws(() => verifyRecordedChanges(req, before, csv), /不一致/)
})

test('a malformed CLI response or a failing process cannot publish a success', () => {
  for (const s of ['broken JSON', 'null', '{}', '{"ok":"yes"}', 'true'])
    assert.throws(() => parseResponse('edit', s), /协议/)
  const payload = '\uFEFF{"ok":true,"changes":2}\n'
  assert.equal(parseResponse('edit', payload).changes, 2)
  assert.throws(() => parseResponse('edit', payload, true), /异常退出/)
})

test('an invalid engine request is summarized without exposing private file paths', () => {
  const error = { ok: false, error: 'document content not for client', code: 'FileNotFoundError' }
  assert.throws(
    () => parseResponse('apply', JSON.stringify(error)),
    (e) => e.message.includes(error.code) && !e.message.includes(error.error)
  )
  assert.throws(
    () => parseResponse('read', JSON.stringify({ ...error, error: 'DocMD 1.0.0 usage' })),
    /1\.1/
  )
})

test('all checks must be present, distinct and successful', () => {
  const r = summary()
  assert.equal(verifiedEdits(r, req.arguments).length, 5)
  for (const checks of [
    [],
    undefined,
    r.checks.slice(1),
    [...r.checks, r.checks[0]],
    r.checks.map(() => r.checks[0]),
    [...r.checks.slice(1), null],
  ]) {
    assert.throws(() => verifiedEdits({ ...r, checks }, req.arguments), /核验/)
  }
  r.checks[1].ok = false
  assert.throws(() => verifiedEdits(r, req.arguments), /核验/)
})

test('the operation counts must cover the full request before publication', () => {
  for (const change of [{ changes: 4 }, { cells: 7 }, { changes: 6 }, { cells: null }]) {
    assert.throws(() => verifiedEdits({ ...summary(), ...change }, req.arguments), /数量/)
  }
  const r = { ...summary(), cells: 0 }
  assert.equal(verifiedEdits(r, { changes: req.arguments.changes }).length, 5)
})
