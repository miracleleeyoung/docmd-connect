#!/usr/bin/env node
import { parseArgs } from 'node:util'
import { localClient, parseRequest, publicError } from './local.mjs'
import { definitions, connectorVersion } from './schema.mjs'

const help = `DocMD Connect ${connectorVersion}   Windows x64 · Node.js 22+
node docmd.mjs status
node docmd.mjs read 原稿.docx --query 进度 --limit 600
node docmd.mjs edit 原稿.docx --find 上周 --replace 本周
node docmd.mjs edit 原稿.docx --row 第二批 --column 待复核 --from 6 --to 2 --preview
node docmd.mjs export 原稿.docx 草稿.md
node docmd.mjs apply 草稿.md 草稿.docmd 新稿.docx
node docmd.mjs verify 草稿.docmd 草稿.md 新稿.docx
node docmd.mjs extract 原稿.docx 正文.md
node docmd.mjs convert 正文.md 新文.docx --style cn-report
node docmd.mjs call --request 编辑.json
node docmd.mjs schemas [mcp|chat|responses|anthropic]

--root DIR 指定工作目录，默认当前目录。所有文档均用相对路径。
edit 可加 --output 新文件.docx、--occurrence 2、--revision SHA256 或 --preview。
多处修改用 call，UTF-8 JSON 格式为 {"name":"docmd_edit","arguments":{...}}。
call 也可通过标准输入读取 JSON。原件和已有输出均不会覆盖。`

async function stdin() {
  const chunks = []
  let size = 0
  if (process.stdin.isTTY) throw new Error('请提供 --request 文件，或通过标准输入传入 JSON。')
  for await (const chunk of process.stdin) {
    if ((size += chunk.length) > 2 * 1024 * 1024) throw new Error('请求超过 2 MB。')
    chunks.push(chunk)
  }
  return parseRequest(Buffer.concat(chunks).toString('utf8'))
}

async function main() {
  const options = Object.fromEntries(
    'root query offset limit find replace occurrence output revision table row column from to style template request'
      .split(' ')
      .map((k) => [k, { type: 'string' }])
  )
  options.preview = { type: 'boolean' }
  options.help = { type: 'boolean', short: 'h' }
  const {
    positionals: [op, ...pos],
    values: v,
  } = parseArgs({ options, allowPositionals: true })
  if (!op || v.help || op === 'help') {
    console.log(help)
    return
  }
  function expect(n, flags = []) {
    if (pos.length !== n || Object.keys(v).some((k) => !['root', ...flags].includes(k)))
      throw new Error('参数不匹配，请用 --help 查看示例。')
  }
  if (op === 'schemas') {
    expect(pos.length ? 1 : 0)
    console.log(JSON.stringify(definitions(pos[0]), null, 2))
    return
  }
  const client = await localClient(v.root || process.cwd())
  let name = 'docmd_' + op,
    args = {}
  const copy = (obj, keys) => {
    for (const k of keys)
      if (v[k] !== undefined)
        obj[k] = ['offset', 'limit', 'table', 'occurrence'].includes(k) ? Number(v[k]) : v[k]
    return obj
  }
  switch (op) {
    case 'call': {
      expect(0, ['request'])
      const req = v.request !== undefined ? await client.request(v.request) : await stdin()
      name = req.name
      args = req.arguments
      break
    }
    case 'status':
      expect(0)
      break
    case 'read': {
      const keys = ['offset', 'limit', 'query']
      expect(1, keys)
      args = copy({ source: pos[0] }, keys)
      break
    }
    case 'edit': {
      const text = ['find', 'replace', 'occurrence'],
        cell = ['table', 'row', 'column', 'from', 'to']
      const keys = ['output', 'revision', 'preview']
      expect(1, [...text, ...cell, ...keys])
      args = copy({ source: pos[0] }, keys)
      if (text.some((k) => v[k] !== undefined)) args.changes = [copy({}, text)]
      if (cell.some((k) => v[k] !== undefined)) args.cells = [copy({}, cell)]
      break
    }
    case 'extract':
    case 'export':
      expect(2)
      args = { source: pos[0], output: pos[1] }
      break
    case 'apply':
      expect(3)
      args = { markdown: pos[0], carrier: pos[1], output: pos[2] }
      break
    case 'verify':
      expect(3)
      args = { carrier: pos[0], markdown: pos[1], result: pos[2] }
      break
    case 'convert':
      expect(2, ['style', 'template'])
      args = copy({ markdown: pos[0], output: pos[1] }, ['style', 'template'])
      break
    default:
      throw new Error('未知操作。用 --help 查看可用命令。')
  }
  console.log(JSON.stringify(await client.call(name, args)))
}
main().catch((e) => {
  console.log(JSON.stringify({ ok: false, error: publicError(e) }))
  process.exitCode = 1
})
