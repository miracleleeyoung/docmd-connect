# DocMD

```mermaid
%%{init: {"flowchart": {"nodeSpacing": 18, "rankSpacing": 22, "padding": 10}}}%%
flowchart TB
    original["Word 原稿<br/>Original .docx"] --> exportDoc["DocMD 拆分 · Export"]
    exportDoc --> carrier[".docmd + 附件<br/>格式留在本机 · Layout stays local"]
    exportDoc --> markdown[".md · Markdown<br/>正文和表格 · Text and tables"]
    markdown --> edit["AI 只改 .md<br/>AI edits Markdown only"]
    carrier --> applyDoc["DocMD 合并回写 · Apply"]
    edit -->|"改后的 .md · Edited .md"| applyDoc
    applyDoc --> revised["Word 新稿<br/>Revised .docx"]

    classDef format fill:#eaf3ff,stroke:#4373a9,color:#14263c
    classDef textEdit fill:#e5f6ed,stroke:#277753,color:#123b2b
    class carrier format
    class markdown,edit textEdit
```

让 AI 用 Markdown 改稿，DocMD 把改好的文字写回 Word。\
Your AI edits the Markdown. DocMD saves the changes back to Word.

[下载 / Download](#下载) · [安装 / Install](#安装) · [周报示例 / Try it](#试试这份周报) · [Releases](https://github.com/miracleleeyoung/docmd-connect/releases) · [English-only guide](docs/english.md)

Word 把正文、样式、页眉页脚、表格和公式放在同一个文件里。DocMD 把它拆成两层，用自己定义的 `.docmd` 中间格式保存 Word 的结构和版式，把需要改的内容交给 AI。

A Word file bundles its text with styles, headers and footers, tables, and equations. DocMD separates the editable content from the document structure and layout using its own intermediate format.

| 文件 / File | 用途 / Purpose |
| --- | --- |
| `.docmd`（含配套附件 / with companion assets） | 在本机保留结构和版式 / Keeps the document structure and layout locally |
| Markdown（`.md`） | 给 AI 改文字和表格内容 / Gives AI the text and table contents to edit |

Markdown 用易读的文本表达标题、段落和表格。AI 少读写排版标记，可以专心理解上下文、润色文字和核对数字。改完后，DocMD 在本机将修改写回一份新的 `.docx`。

Markdown gives the AI readable headings, paragraphs and tables. With less formatting markup to read and write, it has more room for the writing, facts and figures. DocMD applies the changes locally and saves a new `.docx`.

| 同一份周报 / Same weekly report | 读入 / Input | 返回 / Output | 合计 / Total |
| --- | ---: | ---: | ---: |
| 完整 Word 正文 XML / Full Word body XML | 3,899 | 3,902 | 7,801 |
| DocMD Markdown | 278 | 281 | **559 · −92.8%** |

按量付费时，少读、少写就能少花钱。长文和多轮修改也能给台账、参考资料和要求留出更多上下文。原稿保留，固定的周报和报价单模板可以接着用。

Fewer tokens can lower usage-based costs and leave more room for instructions, spreadsheets and reference material. Your original stays intact, ready to reuse as next week's template.

*以上按 `o200k_base` 统计周报原稿和改稿的文档文本。实际费用取决于客户端如何读取文件、提示词和模型价格。*\
*Counts cover the original and revised document text in this sample. Actual costs depend on how the client reads files, the prompts and model pricing.* [复算 / Reproduce](docs/verification.md#同一份周报的读写对照)

## 下载

按客户端和系统选**一个包**。每个包都带本地引擎，无需另装 Word、Python 或 Node.js，也不用注册或联网激活。\
Pick **one package** for your client and operating system. Each includes the local engine. No separate Word, Python or Node.js installation, account or online activation is required.

| 客户端 / Client | Windows x64 | Linux x64 | Linux ARM64 |
| --- | --- | --- | --- |
| Codex、Claude Code、Gemini CLI | [Skill](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/DocMD-Skill-1.1.0-win-x64.zip) | [Skill](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/DocMD-Skill-1.1.0-linux-x64.tar.gz) | [Skill](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/DocMD-Skill-1.1.0-linux-arm64.tar.gz) |
| DeepSeek Harness | [Plugin](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/dsh-docmd-1.1.0-win-x64.tgz) | [Plugin](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/dsh-docmd-1.1.0-linux-x64.tgz) | [Plugin](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/dsh-docmd-1.1.0-linux-arm64.tgz) |
| 本地扩展 / Local extension | [MCPB](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/DocMD-MCP-1.1.0-win-x64.mcpb) | [MCPB](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/DocMD-MCP-1.1.0-linux-x64.mcpb) | [MCPB](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/DocMD-MCP-1.1.0-linux-arm64.mcpb) |
| 通用 MCP / CLI | [Tools](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/DocMD-Tools-1.1.0-win-x64.zip) | [Tools](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/DocMD-Tools-1.1.0-linux-x64.tar.gz) | [Tools](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/DocMD-Tools-1.1.0-linux-arm64.tar.gz) |

Linux 上运行 `uname -m`，`x86_64` 选 x64，`aarch64` 选 ARM64。\
On Linux, run `uname -m`. Choose x64 for `x86_64` or ARM64 for `aarch64`.

## 安装

**Skill**　解压后，把整个 `docmd` 文件夹放到项目里对应的目录，再新开会话。Linux 用 `tar -xzf` 解压以保留执行权限。\
Extract the whole `docmd` folder into the corresponding project directory, then start a new session. On Linux, use `tar -xzf` to preserve executable permissions.

| 客户端 / Client | 项目目录 / Project path | 调用 / Invoke |
| --- | --- | --- |
| Codex | `.agents/skills/` | 选 DocMD / Select DocMD or type `$docmd` |
| Claude Code | `.claude/skills/` | `/docmd` |
| Gemini CLI | `.gemini/skills/` | 「用 DocMD 改这份周报」 / “Use DocMD to edit this report” |

- **DeepSeek Harness**　退出 DSH，保留原始 `.tgz`，按系统运行安装命令，再重启。 Quit DSH, install the original `.tgz` with the command for your system, then restart. [安装命令 / Install commands](docs/install.md#deepseek-harness)
- **MCPB**　在支持本地扩展的客户端导入 `.mcpb`，选一个文档目录。 Import the `.mcpb` in a client that supports local extensions and choose a document folder. [扩展说明 / Extension setup](docs/install.md#mcpb)
- **Tools**　解压即可用命令行编辑，或生成本地 MCP 配置。 Extract the archive to use the command line or print a local MCP configuration. [命令与配置 / Commands and setup](docs/install.md#tools)

## 试试这份周报

把周报和 CSV 台账解压到同一个项目，选中 DocMD，把下面这句话发给你的 AI。\
Extract the report and CSV ledger into the same project, select DocMD and give your assistant this prompt. [下载两份文件 / Download both files](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/DocMD-Example-1.1.0.zip)

> 按 ledger.csv 更新 weekly.docx，逐行核对批次和合计，同步正文里的数字，保留表格和公式，另存为 revised.docx。
>
> Update weekly.docx from ledger.csv. Check each batch and the totals, update the figures in the text, keep the table and equation, and save as revised.docx.

| [原稿 / Original](examples/weekly.docx) | [新稿 / Edited Word file](docs/weekly-revised.docx) |
| --- | --- |
| [![原稿完成率 80% / Original 80% complete](docs/original-1.png)](examples/weekly.docx) | [![新稿完成率 92.5% / Revised 92.5% complete](docs/revised-1.png)](docs/weekly-revised.docx) |

新稿应有 111 份已扫描、5 份待复核，完成率 **92.5%**，预计 **7 小时**。对照稿改了 5 处正文和 8 个单元格，保留了表格、页眉页脚及可编辑公式。\
The updated figures are 111 scanned, 5 awaiting review, **92.5%** complete and **7 hours** of work remaining. The reference edit changed five passages and eight cells while keeping the table, header, footer and editable equation.

已知要改哪个词时，还可以按关键词读。在 16 份文档的定位测试里，工具返回量从逐页读完的 **118,715 Token** 降到 **5,525 Token**。\
If you know the phrase to edit, look it up first. Across 16 documents, full reads returned **118,715 tokens** and targeted lookups returned **5,525 tokens**. [逐份结果 / Results by document](docs/verification.md#按关键词读取)

## 适用范围

- DocMD 直接处理 `.docx`。旧式 `.doc` 请先另存为 `.docx`。 DocMD works with `.docx` files. Save legacy `.doc` files as `.docx` first.
- 局部改动优先用精确替换。大段重写后，打开新稿核对分页、链接和公式。 Use targeted edits for small changes. After a substantial rewrite, check pagination, links and equations. [测试 / Tests](docs/verification.md)
- DocMD 在本机处理 Word。你所用的 AI 客户端可能将读取的片段发给模型服务商。 DocMD processes Word locally. Your AI client may send excerpts to its model provider. [隐私 / Privacy](SECURITY.md)
- 插件和适配器采用 MIT 许可。完整包内的引擎、启动程序和第三方组件适用包内条款，见 `NOTICE.txt`。 Plugins and adapters use the MIT license. The bundled engine, launchers and dependencies have their own terms in `NOTICE.txt`. [MIT](LICENSE)

[贡献 / Contributing](CONTRIBUTING.md) · [工具参数 / Tool reference](docs/tools.md) · [下载校验值 / Checksums](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/SHA256SUMS.txt)
