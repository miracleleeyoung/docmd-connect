// Calling without --config starts stdio. Explicit --config only prints local paths.
import { parseArgs } from 'node:util'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { realpath,stat } from 'node:fs/promises'

if (process.argv.slice(2).includes('--config')) {
  try {
    const {values}=parseArgs({options:{config:{type:'boolean'},root:{type:'string'}}})
    if (!values.root || /^[\\/]{2}/.test(values.root)) throw new Error('root')
    const root=await realpath(path.resolve(values.root))
    if (root===path.parse(root).root || /^[\\/]{2}/.test(root) || !(await stat(root)).isDirectory()) throw new Error('root')
    const command=fileURLToPath(new URL(process.platform==='win32'?'../docmd-mcp.exe':'../docmd-mcp',import.meta.url))
    console.log(JSON.stringify({mcpServers:{docmd:{command,args:['--root',root]}}},null,2))
  } catch {
    console.error('Use docmd-mcp --config --root <existing local project directory>')
    process.exitCode=1
  }
} else {
  await import('./mcp.mjs')
}
