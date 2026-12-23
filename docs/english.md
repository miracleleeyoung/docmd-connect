# DocMD Connect

[中文](../README.md) · [Tool schemas](../schemas/) · [Results](results.json) · [Contributing](../CONTRIBUTING.md)

Use your AI client to revise an existing Word document. Ask for a specific change, such as updating the pending count for one row in a report. The adapter can verify the row key and old value, then save a separate document.

This repository contains the MIT-licensed DeepSeek Harness plugin, Agent Skill, MCP server, command-line adapter, synthetic examples and tests. It includes no AI model or credentials. **Editing your own Word files requires a separately supplied Windows x64 DocMD Engine.** The engine and desktop app are outside this repository and currently have no public download.

## Try it without the engine

With Node.js 22 or newer, run these commands from the repository root. No npm dependencies need to be installed.

```sh
npm run sample
npm test
node skills/docmd/scripts/docmd.mjs schemas
```

The first command checks both sample document hashes and replays five text and eight cell changes against recorded text. It compares the result with the CSV ledger. No documents are created. Open the [comparison page](evidence.html) in a local browser or compare the [original](../examples/weekly.docx) and [revised](weekly-revised.docx) files in Word. Python 3.10+ users can also run `python -B test/check_weekly.py` to verify the DOCX XML directly.

## Run with a local engine

Use a trusted executable and keep its runtime folder next to it. Version 1.1 is required for precise edits and excerpt reads.

```powershell
$env:DOCMD_CLI = 'C:\Tools\DocMD-Engine\DocMD.Cli.exe'
node skills/docmd/scripts/docmd.mjs status
npm run demo
npm run test:engine
```

The live demo creates a new folder and revises a copy of the weekly report. Its ledger checks apply only to that sample. For real documents, validate facts against your own sources.

## Choose a client

- **DeepSeek Harness**. Run `npm run pack:plugin` and keep the generated tarball in a permanent folder. Run `dsh plugin --profile desktop add ./dsh-docmd-1.1.0.tgz --offline --ignore-scripts` there. Restart DSH and call `docmd_status`. Remove via `dsh plugin --profile desktop remove dsh-docmd`.
- **Agent Skill**. Run `node setup.mjs skill --target codex --project 'C:\Work\Report'`. Other targets include `claude` and `gemini`. Restart your project session.
- **MCP**. Run `node setup.mjs mcp --root 'C:\Work\Report'`. Merge one generated configuration into the client. The server uses local stdio and a host-selected workspace. The generator does not change your client configuration.
- **Custom host**. Pass a UTF-8 JSON object with `name` and `arguments` on stdin to `node skills/docmd/scripts/docmd.mjs call`. See the [batch request](../examples/weekly.json). Never build a shell command from model-generated document text.

Use `docmd_read` to retrieve an authorized excerpt. Pass its `revision` to `docmd_edit` to reject a stale input. Specify unique single-paragraph literals in `changes`, or a first-column row key, header and matching old value in `cells`. Use `preview: true` for a trial without publishing files.

For larger changes, use `docmd_export`, edit only the Markdown, then call `docmd_apply` and `docmd_verify`. Keep all assets and the format carrier. Inspect links, fields, equations, headers and pagination manually. Of 16 non-empty documents in a local comparison, 16 passed all independent structural checks with a targeted edit and 11 passed after a Markdown round trip. See the [methods and limitations](verification.md).

Clients may send requested text and tool parameters to external providers and charge for those calls. Choose a narrow workspace and share only authorized text. See the [security notes](../SECURITY.md).
