#!/usr/bin/env node
import * as fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { localClient } from './skills/docmd/scripts/local.mjs'
import { sampleReport } from './examples/check-sample.mjs'
import { checkLedger } from './examples/check-ledger.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const sample = (name) => path.join(here, 'examples', name)
async function demo() {
  const { values } = parseArgs({
    options: { out: { type: 'string' }, sample: { type: 'boolean' } },
  })
  if (values.sample) {
    if (values.out) throw new Error('--sample 不写文件，请移除 --out。')
    const r = await sampleReport()
    console.log('DocMD Connect · 归档周报核对 / recorded sample')
    console.log('已比对两份 Word 的 SHA-256，未调用引擎，未写入文件。')
    console.log('正文 ' + r.changes + ' 处，单元格 ' + r.cells + ' 个，台账 ' + r.batches + ' 批。')
    console.log(
      '共接收 ' + r.sums[0] + ' 份，已扫描 ' + r.sums[1] + ' 份，待复核 ' + r.sums[2] + ' 份。'
    )
    console.log('打开 docs/evidence.html 可查看实际排版。')
    return
  }
  const parent = path.resolve(values.out || process.cwd())
  const status = await (await localClient(parent)).call('docmd_status')
  if (!status.precise) throw new Error('试改需要 DocMD Engine 1.1 或更高版本。')
  const folder = await fs.mkdtemp(path.join(parent, 'DocMD-周报体验-'))
  const dst = (name) => path.join(folder, name)
  const client = await localClient(folder)
  const req = JSON.parse(await fs.readFile(sample('weekly.json'), 'utf8'))
  const { source, output } = req.arguments
  if (source !== 'weekly.docx' || output !== 'weekly-revised.docx')
    throw new Error('演示仅支持随附的周报文件名。')
  const before = await fs.readFile(sample('weekly.docx'))
  await fs.writeFile(dst(source), before, { flag: 'wx' })
  await fs.copyFile(sample('ledger.csv'), dst('ledger.csv'), fs.constants.COPYFILE_EXCL)
  const ledger = await fs.readFile(dst('ledger.csv'), 'utf8')
  const saved = await client.call(req.name, req.arguments)
  const after = await client.call('docmd_read', { source: output })
  const check = checkLedger(after.text, ledger)
  if (!check.ok || !(await fs.readFile(dst(source))).equals(before))
    throw new Error('核对未通过，请检查 ' + folder)
  const result = {
    ok: true,
    folder,
    files: [source, output, 'ledger.csv'],
    changes: saved.changes,
    cells: saved.cells,
    unchangedParts: saved.unchangedParts,
    checks: saved.checks,
    ledger: check,
    engine: status.version,
  }
  await fs.writeFile(dst('result.json'), JSON.stringify(result, null, 2) + '\n', { flag: 'wx' })
  console.log(JSON.stringify(result))
}
demo().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
