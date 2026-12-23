// This small cross-check is specific to the bundled four-column weekly report.
// It demonstrates the domain checks to implement for a user's own data source.
const labels = ['批次', '接收量', '已扫描', '待复核']

export function parseWeekly(text) {
  const cells = text
    .split('\n')
    .filter((line) => /^\|.*\|$/.test(line))
    .map((line) =>
      line
        .slice(1, -1)
        .split('|')
        .map((s) => s.trim())
    )
  if (
    cells.shift()?.join(',') !== labels.join(',') ||
    !cells.length ||
    cells.some((row) => row.length !== 4)
  )
    throw new Error('演示周报表格结构不符合预期。')
  return cells
}

export function checkLedger(text, csv) {
  const lines = csv
    .replace(/^\uFEFF/, '')
    .trim()
    .split(/\r?\n/)
  if (lines.shift() !== labels.join(',')) throw new Error('台账列名不匹配。')
  const expected = lines.map((line) => line.split(','))
  if (
    expected.length !== 3 ||
    new Set(expected.map((row) => row[0])).size !== 3 ||
    expected.some(
      (row) => row.length !== 4 || !row[0] || row.slice(1).some((v) => !/^\d+$/.test(v))
    )
  ) {
    throw new Error('示例台账需要三个不同批次，数值必须是非负整数。')
  }
  const sums = [1, 2, 3].map((i) => expected.reduce((sum, row) => sum + Number(row[i]), 0))
  expected.push(['合计', ...sums.map(String)])
  const actual = parseWeekly(text)
  const mismatches = []
  if (actual.length !== expected.length) mismatches.push('数据行数')
  for (const [key, ...values] of expected) {
    const rows = actual.filter((row) => row[0] === key)
    if (rows.length !== 1) {
      mismatches.push(key + ' 行名')
      continue
    }
    for (const [i, value] of values.entries()) {
      if (rows[0][i + 1] !== value) mismatches.push(key + ' ' + labels[i + 1])
    }
  }
  const [total, scanned, pending] = sums
  // 96 scanned last week. The weekly estimate uses the sample report's n+2 rule.
  for (const phrase of [
    '完成率为 ' + (100 * scanned) / total + '%',
    '新增扫描 ' + (scanned - 96) + ' 份',
    '共接收 ' + total + ' 份档案，已扫描 ' + scanned + ' 份，其中 ' + pending + ' 份待复核',
    '核对这 ' + pending + ' 份档案',
    '未扫描的 ' + (total - scanned) + ' 份',
    '按当前 ' + pending + ' 份待复核档案计算，预计需要 ' + (pending + 2) + ' 小时',
  ]) {
    if (!text.includes(phrase)) mismatches.push('正文缺少「' + phrase + '」')
  }
  return { ok: mismatches.length === 0, mismatches, sums }
}
