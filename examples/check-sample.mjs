// Verify an archived, synthetic example. This file never invokes a Word engine.
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { checkLedger, parseWeekly } from './check-ledger.mjs'
import { validateArgs } from '../skills/docmd/scripts/schema.mjs'

const read = (name, encoding) => readFile(new URL(name, import.meta.url), encoding)

export function verifyRecordedChanges(request, record, ledger) {
  validateArgs(request.name, request.arguments)
  if (request.name !== 'docmd_edit') throw new Error('示例应为 docmd_edit 请求。')
  const { changes, cells } = request.arguments
  const { before, after } = record
  const paragraphs = before.lines.slice()
  for (const { find, replace } of changes) {
    const indices = paragraphs.flatMap((line, i) => (line.includes(find) ? [i] : []))
    if (indices.length !== 1) throw new Error('示例原文存在歧义。')
    const i = indices[0]
    paragraphs[i] = paragraphs[i].replace(find, () => replace)
  }
  for (const { row, column, from, to } of cells) {
    const header = paragraphs.find((s) => s.startsWith('| 批次 |'))
    const col = header
      ?.split('|')
      .map((k) => k.trim())
      .indexOf(column)
    const line = paragraphs.findIndex((s) => s.startsWith('| ' + row + ' |'))
    const parts = paragraphs[line]?.split('|')
    if (!parts || col < 1 || parts[col]?.trim() !== from)
      throw new Error('示例台账行列或旧值不匹配。')
    parts[col] = ' ' + to + ' '
    paragraphs[line] = parts.join('|')
  }
  if (paragraphs.join('\n') !== after.lines.join('\n')) throw new Error('改动与样例记录不一致。')
  const actual = after.lines.join('\n')
  const report = checkLedger(actual, ledger)
  if (!report.ok) throw new Error(report.mismatches.join('、'))
  return {
    changes: changes.length,
    cells: cells.length,
    batches: parseWeekly(actual).length - 1,
    sums: report.sums,
  }
}

export async function sampleReport() {
  const record = JSON.parse(await read('weekly-reads.json', 'utf8'))
  const request = JSON.parse(await read('weekly.json', 'utf8'))
  for (const [name, expected] of [
    ['weekly.docx', record.before.sha256],
    ['../docs/weekly-revised.docx', record.after.sha256],
  ]) {
    const bytes = await read(name)
    if (createHash('sha256').update(bytes).digest('hex') !== expected)
      throw new Error('样例 Word 与归档记录不一致。')
  }
  const result = verifyRecordedChanges(request, record, await read('ledger.csv', 'utf8'))
  return { ok: true, mode: 'recorded-sample', engineCalled: false, filesWritten: 0, ...result }
}
