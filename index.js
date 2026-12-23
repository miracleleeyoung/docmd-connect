import { defineTool } from '@deepseek-ai/dsh-tools'
import { tools, dshSchema, readOnly } from './skills/docmd/scripts/schema.mjs'
import { run } from './skills/docmd/scripts/bridge.mjs'

export const name = 'docmd'
export const inject = ['tools', 'fs', 'workingDirectory']

export function apply(ctx) {
  for (const { name: id, description, inputSchema } of tools) {
    const parameters = dshSchema(inputSchema).properties
    ctx.effect(
      () =>
        ctx.tools.register(
          defineTool({
            name: id,
            description,
            parameters,
            timeoutMs: 390000,
            isConcurrencySafe: () => readOnly.has(id),
            output: {
              schema: { type: 'string' },
              render: (_args, value) => [{ type: 'text', text: value }],
            },
            async execute(args, exec) {
              return JSON.stringify(await run(ctx, exec, id.slice(6), args))
            },
          })
        ),
      name + '.' + id
    )
  }
}
