import { test } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFile } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
const server = fileURLToPath(new URL('../mcp.mjs', import.meta.url))
const request = (method, id, params) => JSON.stringify({ jsonrpc: '2.0', method, id, params })
function invoke(args, lines) {
  return new Promise((resolve, reject) => {
    const p = execFile(
      process.execPath,
      [server, ...args],
      { timeout: 15000 },
      (e, stdout, stderr) => {
        if (e) return reject(e)
        try {
          assert.equal(stderr, '')
          resolve(
            stdout
              .trim()
              .split('\n')
              .map((line) => JSON.parse(line))
          )
        } catch (error) {
          reject(error)
        }
      }
    )
    p.stdin.end(lines.join('\n') + '\n')
  })
}
test('MCP refuses startup without an explicit absolute root', async () => {
  await assert.rejects(invoke([], []), /--root/)
  await assert.rejects(invoke(['--root', '.'], []), /--root/)
})
test('MCP handles protocol negotiation, invalid messages and tool errors without unsolicited stdout', async (t) => {
  const base = path.resolve(tmpdir())
  const dir = await mkdtemp(path.join(base, 'docmd-rpc-'))
  t.after(async () => {
    if (path.dirname(dir) === base && path.basename(dir).startsWith('docmd-rpc-'))
      await rm(dir, { recursive: true, force: true })
  })
  const frames = await invoke(
    ['--root', dir],
    [
      'not-json',
      request('tools/list', 1),
      request('initialize', 2, { protocolVersion: 'unsupported' }),
      request('notifications/initialized'),
      request('ping', 3),
      request('tools/list', 4),
      request('tools/call', 5, { name: 'docmd_read', arguments: { source: '../other.docx' } }),
      request('tools/call', 6, { name: 'docmd_unknown' }),
      request('missing', 7),
    ]
  )
  assert.equal(frames.length, 8)
  const m = Object.fromEntries(frames.map((r) => [r.id, r]))
  assert.equal(m.null.error.code, -32700)
  assert.equal(m[1].error.code, -32002)
  assert.equal(m[2].result.protocolVersion, '2025-11-25')
  assert.deepEqual(m[3].result, {})
  assert.equal(m[4].result.tools.length, 8)
  assert.equal(m[5].result.isError, true)
  assert.equal(JSON.parse(m[5].result.content[0].text).ok, false)
  assert.equal(m[6].error.code, -32602)
  assert.equal(m[7].error.code, -32601)
  assert(!JSON.stringify(frames).includes(JSON.stringify(dir).slice(1, -1)))
})
