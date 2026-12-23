# DocMD Connect

**Word 进，Word 出。AI 改稿更省 Token。**

[English](docs/english.md) · [改稿对照](#周报改稿实测) · [试跑样例](#试跑样例) · [接入 AI](#接入你的-ai) · [工具参数](docs/tools.md)

> 按这周的台账更新上周的 Word 周报。改好正文、表格和预计工时，沿用原来的排版，给我一份能继续编辑的 Word。

**DocMD 把 Word 的文字和格式分开。** AI 只读写精简的 Markdown，省去反复处理字体、行距和表格边框等排版标记的 Token。DocMD 在本机把改稿写回一份新的 `.docx`，原件保持不变。

[![Word 原稿导出为 Markdown 交给 AI 改写，格式留在本地，回写生成 Word 新稿。周报的正文 XML 读写合计 7,801 Token，Markdown 合计 559 Token。](docs/word-to-word.png)](docs/verification.md#同一份周报的读写对照)

[Word 原稿](examples/weekly.docx) → [AI 读入的 .md](examples/draft.md) → [AI 返回的 .md](examples/revised.md) → [Word 新稿](docs/weekly-revised.docx)

同一份周报，完整读写 Word 正文 XML 需要 7,801 Token，改用 Markdown 只需 **559 Token，少了 92.83%**。这是预设改稿的文本计数。不同 AI 客户端处理附件的方式不同，实际费用还取决于提示词、工具和模型定价。[查看分项计数和复测方法](docs/verification.md#同一份周报的读写对照)

**想在聊天里试一试？** 已有[完整试用包](#接入你的-ai)时，只需接入一个客户端，包内已带引擎。完整版暂未公开下载。仓库里的[公开样例](#试跑样例)只需 Node.js 22+。

## 周报改稿实测

按[新台账](examples/ledger.csv)更新后，扫描完成率从 **80% 升至 92.5%**，待复核从 **12 份降至 5 份**。原来的公式 `n + 2` 仍可编辑，预计工时也从 14 小时改成了 7 小时。

| [原稿 · 下载 Word](examples/weekly.docx) | [改稿 · 下载 Word](docs/weekly-revised.docx) |
| --- | --- |
| [![原周报，完成率 80%，待复核 12 份](docs/original-1.png)](examples/weekly.docx) | [![新周报，完成率 92.5%，待复核 5 份](docs/revised-1.png)](docs/weekly-revised.docx) |

两张截图均由 Microsoft Word 实际渲染。这次更新改了 **5 处正文、8 个单元格**。修订稿仍是 1 页，表格仍为 5 行 4 列，页眉、页脚等 19 个正文外部件与原稿一致。

**合计对了，每行就一定对吗？** 在本地打开[交互对照页](docs/evidence.html)，调换第一批和第三批的待复核数。合计仍是 5，样例的逐行台账检查会指出两处错误。

## 在聊天里改 Word

把 [weekly.docx](examples/weekly.docx) 和 [ledger.csv](examples/ledger.csv) 放在同一个项目里。[首次接入](#接入你的-ai)后，每次改稿只需选中 DocMD，说出你想改的地方。

> `@DocMD` 按 `ledger.csv` 更新 `weekly.docx`，核对每一批、合计、完成率和预计工时。保留排版和公式，另存为 `revised.docx`。

在能访问本地项目的 [ChatGPT 桌面端](https://learn.chatgpt.com/docs/build-skills)，输入 `@` 并从技能列表选择 **DocMD**。在 Codex CLI 或 IDE 扩展里输入 `$docmd`，也可以用 `/skills` 选择。接着说同一句话即可。

| 你手头的任务 | 交给 AI 的内容 | DocMD 负责的步骤 |
| --- | --- | --- |
| 改一整份已有的 Word | 可编辑的 Markdown | 导出、按原格式回写、核验 |
| 只改一句话或一个表格数字 | 关键词附近的片段 | [按需读取](docs/verification.md#按关键词读取)、核对旧值、预览并另存 |
| 已有 Markdown，想交付 Word | 本地文件路径和排版要求 | 根据样式或可信模板新建 `.docx` |

**适用边界**　已有 Word 请保留 `.docmd` 格式文件和 `.assets` 附件目录。长文重写仍可能改变分页、链接和公式。在 16 份文档的局部改稿对照中，Markdown 回写有 11 份通过全部 13 项检查，精确修改有 16 份通过。[查看具体差异](docs/verification.md)

## 试跑样例

下载仓库，在根目录运行下面这条命令。无需安装 npm 依赖、配置模型或填写密钥。

```sh
npm run sample
```

```text
正文 5 处，单元格 8 个，台账 3 批。
共接收 120 份，已扫描 111 份，待复核 5 份。
```

这条命令核对两份 Word 的文件指纹，回放已保存的读取记录并比对台账。它不会生成新文件或调用 AI。

<details>
<summary>已有引擎，亲手跑一遍 Word → Markdown → Word</summary>

在 PowerShell 中把第一行换成本机的可信引擎路径。这里直接使用仓库里的[预设改稿](examples/revised.md)代替 AI 回复，方便复现同一份结果。

```powershell
$env:DOCMD_CLI = 'C:\Tools\DocMD-Engine\DocMD.Cli.exe'
$tool = 'skills/docmd/scripts/docmd.mjs'
node $tool export examples/weekly.docx build/draft.md
node $tool apply examples/revised.md build/draft.docmd build/revised.docx
node $tool verify build/draft.docmd examples/revised.md build/revised.docx
```

打开 `build/revised.docx` 查看结果。换成自己的原稿时，让 AI 修改导出的 `build/draft.md`，把后两条命令里的 `examples/revised.md` 换成该文件。输出文件已存在时请换一个新名称。

</details>

<details>
<summary>独立检查 Word 或运行公开测试</summary>

```sh
npm test
node skills/docmd/scripts/docmd.mjs schemas
```

如有 Python 3.10+，可以直接解析两份 Word 的 XML，核对文字、表格、公式和其他部件。

```sh
python -B -X utf8 test/check_weekly.py
```

</details>

## 接入你的 AI

使用能访问本地项目并运行程序的客户端。只授权要处理的项目目录。

| 如果你用的是 | 选这个完整试用包 | 第一次怎么做 |
| --- | --- | --- |
| Codex、Claude Code、Gemini CLI | DocMD Skill | 解压，将 `docmd` 放入技能目录 |
| DeepSeek Harness | DSH 插件 | 在目标配置里安装 `.tgz` |
| 支持本地扩展的客户端 | DocMD MCPB | 导入 `.mcpb`，选择文档目录 |
| 通用 MCP 客户端、命令行 | DocMD Tools | 解压后运行 `docmd-mcp` 或 `docmd` |

**完整试用包**的文件名带系统和芯片，例如 `DocMD-Skill-1.1.0-win-x64.zip`。每个包都自带本地引擎。Windows x64 在本机跑过，Linux x64 和 ARM64 在 Debian 12 虚拟机跑过。macOS 两个架构和 Windows ARM64 仅通过静态检查。具体客户端的安装支持可能不同。

**仓库里的开源适配器**使用外部引擎。运行脚本需要 Node.js 22+，改稿需要本机的 Windows x64 DocMD Engine 1.1。仓库源码和开源归档均不含引擎。

<details>
<summary><strong>Agent Skill</strong> · 放好技能文件夹即可在聊天里调用</summary>

Skill 完整包无需另装 DocMD、Node.js、Python 或 Word。`DocMD-Skill-1.1.0.zip` 是使用外部引擎的开源版本。

完整解压，保留整个 `docmd` 文件夹和文件执行权限。想在 Codex 的所有项目中使用，把它放入 `~/.codex` 或自定义 `CODEX_HOME` 的 `skills` 子目录。Windows 可从 `%USERPROFILE%\.codex` 进入。只在一个项目中使用时，按下表放置。两种范围选其一，已有同名目录请先备份。

| 客户端 | 放好后应看到的文件 | 在聊天框里怎么用 |
| --- | --- | --- |
| [Codex](https://learn.chatgpt.com/docs/build-skills) | `.agents/skills/docmd/SKILL.md` | CLI 或 IDE 输入 `$docmd` 后描述任务 |
| [Claude Code](https://code.claude.com/docs/en/skills) | `.claude/skills/docmd/SKILL.md` | 输入 `/docmd` 后描述任务 |
| [Gemini CLI](https://geminicli.com/docs/cli/skills/) | `.gemini/skills/docmd/SKILL.md` | 说「请用 docmd 修改周报」，用 `/skills list` 查看可用技能 |

打开项目，先试一句「请用 DocMD 检查本机引擎版本，暂时不改文件」。找不到技能时重开项目会话。能选到技能但无法运行时，请按[版本排查](docs/tools.md#隐私与故障处理)。

只有源码也可以[用脚本安装一次](docs/tools.md#从源码安装-skill)。移除时只移走对应的 `docmd` 文件夹。

</details>

<details>
<summary><strong>DeepSeek Harness</strong> · 注册 8 个原生工具</summary>

完整包请选与 DSH 进程架构一致的 `.tgz`。已有外部引擎时，也可以在仓库根目录运行 `npm run pack:plugin` 得到开源适配器。把包放在固定目录，首次打开桌面端后完全退出。以下示例在包所在目录的 PowerShell 里运行，使用自己的文件名和配置名。

```powershell
dsh plugin --profile desktop add (Resolve-Path -LiteralPath '.\dsh-docmd-1.1.0-win-x64.tgz').Path --offline --ignore-scripts
```

完全重启 DSH，在对话框里说「请调用 `docmd_status` 检查引擎版本」。之后可直接说「用 DocMD 按台账更新周报」。移除插件可用 `dsh plugin --profile desktop remove dsh-docmd`。[DSH 插件文档](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/basic/publish.zh.md)

</details>

<details>
<summary><strong>MCP</strong> · 让支持 MCP 的客户端调用本地工具</summary>

支持[本地 MCPB 扩展](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop)时，导入匹配平台的 `.mcpb`，只选择需要处理的文档目录。扩展包已通过结构和服务测试，尚未实测 Claude 桌面端界面安装。

使用 **Tools 完整包**时，在解压目录运行 `.\docmd-mcp.exe --config --root "C:\Work\Report"`。macOS 和 Linux 使用 `./docmd-mcp --config --root "/path/to/project"`。将示例路径替换为现有目录，复制输出的配置。

使用**开源适配器**时，从仓库根目录运行以下命令。

```powershell
node setup.mjs mcp --root 'C:\Work\Report'
```

选择输出中的通用 `mcpServers`、VS Code `servers` 或 Codex CLI 注册命令之一。命令只打印配置，不会改写客户端设置。使用便携引擎时可追加 `--engine 'C:\Tools\DocMD-Engine\DocMD.Cli.exe'`。

</details>

<details>
<summary><strong>CLI 与自建智能体</strong> · 只改一个单元格</summary>

Tools 完整包在解压目录中运行 `.\docmd.exe`，macOS 和 Linux 运行 `./docmd`。用它替换下例的 `node $tool` 即可。下例使用仓库里的开源适配器。

```powershell
$tool = 'skills/docmd/scripts/docmd.mjs'
node $tool read examples/weekly.docx --query 第二批 --limit 120
node $tool edit examples/weekly.docx --row 第二批 --column 待复核 --from 6 --to 2 --preview
```

预览成功会返回 `cells: 1` 和 `paths: []`。将 `--from 6` 换成 `--from 7`，工具会提示原值不符。正式保存时可传入读取或预览返回的 `revision`，原稿发生变化时会停止写入。

自建智能体可使用[函数定义](schemas/)和[调用示例](docs/tools.md#集成方法)。通过标准输入或请求文件传递 JSON，避免将模型返回的文字直接拼接到 shell 命令中。

</details>

## 开源范围与数据

本仓库按 [MIT](LICENSE) 开源插件、Skill 指令、MCP 服务、命令行适配器、示例和测试。完整试用包另行分发，包内引擎和入口程序适用独立条款，详见包内 `NOTICE.txt`。DocMD Connect 不内置模型，无需 DocMD API 密钥。

Word 文件由本地引擎处理。你使用的 AI 客户端可能将指令、工具参数和返回的片段发送给模型服务商并产生费用。请只授权必要的文件和目录。

[数据与安全](SECURITY.md) · [参与开发](CONTRIBUTING.md) · [提交问题时需要的信息](.github/ISSUE_TEMPLATE/bug_report.md)
