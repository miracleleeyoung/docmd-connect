# DocMD Connect

用你平时的 AI 改 Word。原稿留着，改完另存一份 `.docx`。

> 按这周的台账更新上周的周报。表格里的数字、正文里的完成率和预计工时都要改，公式别动。

DocMD 在本机读写 Word。改一两个数字时，AI 可以只看相关的几行。需要通篇润色时，AI 改的是 Markdown，DocMD 再把文字放回原来的版式里。

[English](docs/english.md) · [试试这份周报](#试试这份周报) · [安装说明](docs/install.md) · [更新记录](https://github.com/miracleleeyoung/docmd-connect/releases)

## 下载

按客户端和系统选**一个包**就够了。都带本地引擎，无需另装 Word、Python 或 Node.js，也不用注册 DocMD 账号。

| 用什么改稿 | Windows x64 | Linux x64 | Linux ARM64 |
| --- | --- | --- | --- |
| Codex、Claude Code、Gemini CLI | [Skill](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/DocMD-Skill-1.1.0-win-x64.zip) | [Skill](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/DocMD-Skill-1.1.0-linux-x64.tar.gz) | [Skill](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/DocMD-Skill-1.1.0-linux-arm64.tar.gz) |
| DeepSeek Harness | [插件](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/dsh-docmd-1.1.0-win-x64.tgz) | [插件](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/dsh-docmd-1.1.0-linux-x64.tgz) | [插件](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/dsh-docmd-1.1.0-linux-arm64.tgz) |
| 支持本地扩展的客户端 | [MCPB](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/DocMD-MCP-1.1.0-win-x64.mcpb) | [MCPB](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/DocMD-MCP-1.1.0-linux-x64.mcpb) | [MCPB](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/DocMD-MCP-1.1.0-linux-arm64.mcpb) |
| 其他 MCP 客户端或命令行 | [Tools](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/DocMD-Tools-1.1.0-win-x64.zip) | [Tools](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/DocMD-Tools-1.1.0-linux-x64.tar.gz) | [Tools](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/DocMD-Tools-1.1.0-linux-arm64.tar.gz) |

普通 Intel 或 AMD 电脑选 x64。Linux 在终端运行 `uname -m`，显示 `aarch64` 就选 ARM64。若工具运行在远程机器上，按那台机器的系统选。

## 安装

**Codex、Claude Code、Gemini CLI**　解压 Skill，把整个 `docmd` 文件夹放到项目里的对应目录。目录不存在就新建，然后重新打开项目。

| 客户端 | 放到哪里 | 怎么调用 |
| --- | --- | --- |
| Codex | `.agents/skills/` | 在技能列表选 DocMD，或输入 `$docmd` |
| Claude Code | `.claude/skills/` | 输入 `/docmd` |
| Gemini CLI | `.gemini/skills/` | 说「用 docmd 改这份周报」 |

**DeepSeek Harness**　保留下载的 `.tgz`，退出 DSH，在文件所在目录运行[对应系统的安装命令](docs/install.md#deepseek-harness)。重启 DSH 后就可以改稿了。

**Claude 桌面端**　在扩展的高级设置里选择「安装扩展」，导入 `.mcpb` 文件，再选一个存放文档的目录。Linux 的 MCPB 包供支持本地扩展的客户端使用。

**其他 MCP 客户端或命令行**　解压 Tools，可以[生成 MCP 配置或试改一个单元格](docs/install.md#tools)。

## 试试这份周报

[下载周报和台账](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/DocMD-Example-1.1.0.zip)，解压到同一个项目里，选中 DocMD 后发这句话。

> 按 ledger.csv 更新 weekly.docx，逐行核对各批次和合计，同步正文里的数字，保留表格和公式，另存为 revised.docx。

| [上周的原稿](examples/weekly.docx) | [更新后的 Word](docs/weekly-revised.docx) |
| --- | --- |
| [![原稿，完成率 80%，12 份待复核](docs/original-1.png)](examples/weekly.docx) | [![新稿，完成率 92.5%，5 份待复核](docs/revised-1.png)](docs/weekly-revised.docx) |

台账里一共 120 份档案，已扫描 111 份，完成率 **92.5%**。还有 5 份待复核，代入原稿里的公式 `n + 2`，预计需要 **7 小时**。对照稿改了 5 处正文、8 个单元格，保留了表格、页眉页脚和可编辑公式。

同一次改稿，把 Word 正文 XML 完整读写一遍是 7,801 个 token，换成 Markdown 是 559 个。这里按 `o200k_base` 计算，只比较这份样例的文本量。不同客户端处理 Word 附件的方式不同，实际费用也会不同。[查看计数方法和原始文件](docs/verification.md#同一份周报的读写对照)

## 适用范围

- 改数字或短句时，优先让 DocMD 精确替换。整段重写可能改变分页、链接或公式，交付前打开新稿看一遍。[文档测试结果](docs/verification.md)
- 文件由本机引擎处理。你使用的 AI 客户端可能把读取的片段发给模型服务商。请只授权这次要改的文档目录。[数据与隐私](SECURITY.md)

插件、Skill、MCP 和命令行适配器按 [MIT](LICENSE) 开源。完整包里的引擎和启动程序另有使用条款，见包内 `NOTICE.txt`。GitHub 的 `Source code` 只包含仓库源码。

[参与开发](CONTRIBUTING.md) · [工具参数](docs/tools.md) · [下载校验值](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/SHA256SUMS.txt)
