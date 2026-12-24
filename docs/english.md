# DocMD · Edit Word with fewer tokens

**Spend fewer tokens editing Word and get a Word file back.** A Word file contains text, styles, headers and footers, tables, and equations. DocMD separates these into two layers. Its intermediate `.docmd` format and companion assets keep the document structure and layout on your computer. The AI works on a Markdown file with the headings, paragraphs and table content it needs to follow the text.

This gives the AI more room in its context for your writing, facts and figures. DocMD applies the edits locally and saves a new `.docx`. Save legacy `.doc` files as `.docx` before using DocMD.

The same weekly report took **7,801 tokens** to read and return as full Word body XML. With DocMD, the original and revised Markdown took **559 tokens, 92.8% fewer**. Fewer input and output tokens cost less on usage-based plans. They also leave room in the conversation for your instructions, data and reference documents.

- **Recurring reports and tables.** The assistant reads the relevant rows and sentences. DocMD applies the changes to a copy so you can reuse the same template next week.
- **Longer rewrites.** The assistant edits Markdown. DocMD keeps formatting, images and equations on your computer and writes the edited text back into Word.

*The 92.8% figure compares document text only, counting both input and output with `o200k_base`. Actual costs depend on how your client reads attachments, the prompts and your model's prices.* [Reproduce the counts](verification.md#同一份周报的读写对照).

[Download](#download) · [Try the sample](#try-the-sample) · [Releases](https://github.com/miracleleeyoung/docmd-connect/releases) · [中文](../README.md)

## Download

Pick **one** package. Each includes the local engine. You don't need a DocMD account or a separate installation of Word, Python or Node.js.

| Client | Windows x64 | Linux x64 | Linux ARM64 |
| --- | --- | --- | --- |
| Codex, Claude Code, Gemini CLI | [Skill](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/DocMD-Skill-1.1.0-win-x64.zip) | [Skill](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/DocMD-Skill-1.1.0-linux-x64.tar.gz) | [Skill](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/DocMD-Skill-1.1.0-linux-arm64.tar.gz) |
| DeepSeek Harness | [Plugin](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/dsh-docmd-1.1.0-win-x64.tgz) | [Plugin](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/dsh-docmd-1.1.0-linux-x64.tgz) | [Plugin](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/dsh-docmd-1.1.0-linux-arm64.tgz) |
| Local desktop extensions | [MCPB](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/DocMD-MCP-1.1.0-win-x64.mcpb) | [MCPB](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/DocMD-MCP-1.1.0-linux-x64.mcpb) | [MCPB](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/DocMD-MCP-1.1.0-linux-arm64.mcpb) |
| MCP server or command line | [Tools](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/DocMD-Tools-1.1.0-win-x64.zip) | [Tools](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/DocMD-Tools-1.1.0-linux-x64.tar.gz) | [Tools](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/DocMD-Tools-1.1.0-linux-arm64.tar.gz) |

Most Intel and AMD computers use x64. On Linux, run `uname -m` and pick ARM64 if you see `aarch64`. Use the system that runs the tools. Both Linux packages were tested on Debian 12 with glibc.

## Install

**Skill** — Extract the archive and move the entire `docmd` folder into the project directory below. Create missing folders and reopen the project. On Linux, use `tar -xzf` to preserve executable permissions.

| Client | Install in | Start with |
| --- | --- | --- |
| Codex | `.agents/skills/` | Select DocMD or type `$docmd` |
| Claude Code | `.claude/skills/` | Type `/docmd` |
| Gemini CLI | `.gemini/skills/` | Ask Gemini to use docmd |

**DeepSeek Harness** — Open the desktop app once, then quit. Keep the downloaded `.tgz` in a permanent folder. Open a terminal in that folder and run [the command for your system](install.md#deepseek-harness). Restart the app and ask it to call `docmd_status`.

**MCPB** — In a client that supports local binary extensions, import the `.mcpb` file and select a folder for your documents. The extension is unsigned. We tested the package and tool calls. Installation in the Claude Desktop UI is still untested.

**Tools** — Extract the archive and open a terminal in `docmd-tools`. Run `.\docmd.exe status` on Windows or `./docmd status` on Linux. For a local MCP server, [print the configuration](install.md#tools) and add it to your client.

## Try the sample

[Download the report and ledger](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/DocMD-Example-1.1.0.zip). Extract both files into the same project, select DocMD and ask your assistant to do this.

> Update weekly.docx from ledger.csv. Check each batch and the totals, update the figures in the text, keep the table and equation, and save the result as revised.docx.

| [Original](../examples/weekly.docx) | [Expected Word file](weekly-revised.docx) |
| --- | --- |
| [![Original report showing 80% completion](original-1.png)](../examples/weekly.docx) | [![Revised report showing 92.5% completion](revised-1.png)](weekly-revised.docx) |

The sample is in Chinese. The new figures are 111 of 120 records scanned (92.5%), five awaiting review and seven hours of work. The reference edit changed five passages and eight cells. It kept the table, header, footer and editable equation.

If you already know the phrase to edit, the assistant can look up that passage first. In a 16-document test with one known phrase per document, tool responses dropped from **118,715 tokens** for a full read to **5,525 tokens** for keyword lookups. Results differ for short files and tasks that require a full read. [See the per-document results](verification.md#按关键词读取).

## Before sharing your document

Use targeted edits for individual figures or phrases. Check page breaks, links and equations after substantial rewrites. DocMD processes documents locally. Your AI client may send the text it reads to a model provider. Grant access only to the intended folder.

The plugins, Skill instructions and adapters use the [MIT license](../LICENSE). The engine, launchers and bundled dependencies have their own terms in `NOTICE.txt`. GitHub's `Source code` archives contain the repository files only.

[Checksums](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/SHA256SUMS.txt) · [Test results](verification.md) · [Privacy](../SECURITY.md) · [Contributing](../CONTRIBUTING.md)
