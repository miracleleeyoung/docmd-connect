# DocMD Connect

**Word in, Word out. Spend tokens on the writing.**

[中文](../README.md) · [Before and after](#one-weekly-report) · [Try the sample](#try-the-sample) · [Connect your AI](#connect-your-ai) · [Tool reference](tools.md)

> Update last week's Word report from this week's ledger. Revise the summary, table and estimated review time. Keep the layout and send me an editable Word file.

When a model reads and rewrites the entire XML of a Word document, it processes table borders, font settings and line spacing along with the text. **DocMD separates the draft from the formatting.** Your AI edits Markdown. DocMD uses the original formatting on your computer to create a new `.docx`, leaving the source intact.

[Original Word file](../examples/weekly.docx) → [What the AI reads](../examples/draft.md) → [Revised Markdown](../examples/revised.md) → [Updated Word file](weekly-revised.docx)

| Same report, same edits | Input tokens | Output tokens | Total |
| --- | ---: | ---: | ---: |
| Full Word document XML | 3,899 | 3,902 | 7,801 |
| Markdown with DocMD | 278 | 281 | 559 |

**92.83% fewer document tokens in this example.** We counted the before and after files with `o200k_base`, using the full `word/document.xml` as a reference. Clients handle Word attachments differently. Actual costs depend on your model, prompts and tools. [Counting method and reproducible example](verification.md#同一份周报的读写对照)

**[Try the sample](#try-the-sample)** with Node.js 22+. Editing your own files requires DocMD Engine 1.1 for Windows x64. The engine is separate and has no public download yet.

## One weekly report

The [ledger](../examples/ledger.csv) shows that the scan rate went from **80% to 92.5%** and the pending count fell from **12 to 5**. The original `n + 2` equation remains editable. Estimated review time drops from 14 hours to 7.

| [Before · Word](../examples/weekly.docx) | [After · Word](weekly-revised.docx) |
| --- | --- |
| [![Before, 80% scanned and 12 pending](original-1.png)](../examples/weekly.docx) | [![After, 92.5% scanned and 5 pending](revised-1.png)](weekly-revised.docx) |

Microsoft Word rendered both pages. The revision changed **5 passages and 8 table cells**. The report stayed on one page with a five-row, four-column table. All 19 parts outside the main document XML, including the header and footer, stayed unchanged.

**What if the total is right and two rows are wrong?** Open the [interactive comparison](evidence.html) locally and swap the pending counts for batches 1 and 3. The total stays at 5. The sample's ledger check flags both rows.

## A prompt to try

Place [weekly.docx](../examples/weekly.docx) and [ledger.csv](../examples/ledger.csv) in your workspace, then ask your connected AI client to do the following.

> Use DocMD to export `weekly.docx` to Markdown. Reconcile all three rows, totals, scan rate and estimated review time with `ledger.csv`. Edit only the Markdown. Keep the equation and table structure. Write `revised.docx`, check each row against the ledger and flag anything that needs review.

| Task | Context for the AI | What DocMD does |
| --- | --- | --- |
| Revise an existing Word document | Editable Markdown | Export, apply changes to the original format and verify |
| Change one phrase or number | [A short excerpt](verification.md#按关键词读取) | Find the target, check the old value and preview |
| Turn Markdown into Word | File path and style preferences | Create a new document using a style or trusted template |

Keep the paired `.docmd` file and `.assets` folder. Longer edits can affect page breaks, links and equations. In a comparison of localized edits on 16 files, the Markdown round trip passed all 13 checks in 11 files and targeted editing passed in all 16. [Results and limitations](verification.md)

## Try the sample

Run this from the repository root with Node.js 22+. You can skip `npm install`. No model or API key is needed.

```sh
npm run sample
```

The command checks both Word files by hash and replays their recorded text against the ledger. Expect 120 received, 111 scanned and 5 pending across three batches. The replay creates no files and makes no model calls.

<details>
<summary>Run the full Word → Markdown → Word example with the engine</summary>

Set the path to your trusted executable in PowerShell. This example uses a [prepared revision](../examples/revised.md) for a repeatable result.

```powershell
$env:DOCMD_CLI = 'C:\Tools\DocMD-Engine\DocMD.Cli.exe'
$tool = 'skills/docmd/scripts/docmd.mjs'
node $tool export examples/weekly.docx build/draft.md
node $tool apply examples/revised.md build/draft.docmd build/revised.docx
node $tool verify build/draft.docmd examples/revised.md build/revised.docx
```

Open `build/revised.docx`. For your own document, have your AI edit the exported `build/draft.md` and use it in place of `examples/revised.md` in the last two commands. Choose a fresh output path if one already exists.

</details>

<details>
<summary>Run the public tests or inspect the Word XML directly</summary>

```sh
npm test
node skills/docmd/scripts/docmd.mjs schemas
```

With Python 3.10+ you can also run an independent check of the two Word files.

```sh
python -B -X utf8 test/check_weekly.py
```

</details>

## Connect your AI

Start your client in an environment that can find the trusted local engine. Check its version with `node skills/docmd/scripts/docmd.mjs status`. Choose one integration and grant access only to the intended workspace.

<details>
<summary><strong>DeepSeek Harness</strong> · Eight native tools</summary>

Run `npm run pack:plugin` at the repository root. Store the tarball in a permanent directory and run this from there, substituting your own profile.

```powershell
dsh plugin --profile desktop add ./dsh-docmd-1.1.0.tgz --offline --ignore-scripts
```

Restart DSH fully and call `docmd_status`. To remove the plugin, run `dsh plugin --profile desktop remove dsh-docmd`.

</details>

<details>
<summary><strong>Agent Skill</strong> · Codex, Claude Code or Gemini CLI</summary>

```powershell
node setup.mjs skill --target codex --project 'C:\Work\Report'
```

Choose `codex`, `claude` or `gemini`, then restart the project session. The installer stops if it finds different files at the destination.

</details>

<details>
<summary><strong>MCP</strong> · Local stdio server</summary>

```powershell
node setup.mjs mcp --root 'C:\Work\Report'
```

Choose one generated configuration for your client. The generator leaves your settings unchanged. For a portable engine, append `--engine 'C:\Tools\DocMD-Engine\DocMD.Cli.exe'`.

</details>

<details>
<summary><strong>CLI and custom agents</strong> · Preview a single cell edit</summary>

The included report uses Chinese row and column labels. These commands find Batch 2 and preview the change to its pending count.

```powershell
$tool = 'skills/docmd/scripts/docmd.mjs'
node $tool read examples/weekly.docx --query 第二批 --limit 120
node $tool edit examples/weekly.docx --row 第二批 --column 待复核 --from 6 --to 2 --preview
```

Look for `cells: 1` and `paths: []`. Try `--from 7` to see a mismatched value rejected. For a custom client, use the [function schemas](../schemas/) and pass JSON through stdin or a request file. Keep model-generated text out of shell commands.

</details>

## License and privacy

The plugin, Skill, MCP server, CLI adapter, examples and tests are available under [MIT](../LICENSE). The engine and desktop app are separate. DocMD Connect uses the AI client you choose and requires no DocMD API key.

The engine processes files locally. Your client may send instructions, tool arguments and returned excerpts to a model provider and incur charges.

[Security](../SECURITY.md) · [Contributing](../CONTRIBUTING.md) · [Report a problem](../.github/ISSUE_TEMPLATE/bug_report.md)
