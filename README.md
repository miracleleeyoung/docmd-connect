# DocMD Connect

**用更少的 Token 改 Word，改完还是 Word。** 用你平时的 AI，DocMD 在本机另存一份 `.docx`，保留原稿。

同一份周报，读写完整 Word 正文 XML 要 **7,801 Token**，用 DocMD 交给 AI 的原稿和改稿 Markdown 合计只要 **559 Token，少了 92.8%**。按量付费时，少读、少写的 Token 都能省费用。做长文或多轮改稿，也能把更多上下文留给台账、参考资料和改稿要求。

- **更新报告和表格**　要改几处数字，AI 读相关行和段落，DocMD 把改动写进原稿的副本。下周换一张台账，同一份模板可以接着用。
- **润色长文**　AI 处理 Markdown，本机保留样式、图片、公式等格式信息，再把新文字写回 Word，省去从头重排的活儿。

*92.8% 是本页周报的文档文本量对照，按 `o200k_base` 统计输入和输出。实际账单取决于客户端如何读取附件、提示词和模型单价。* [计数方法和原始文件](docs/verification.md#同一份周报的读写对照)

[下载](#下载) · [试试这份周报](#试试这份周报) · [安装说明](docs/install.md) · [更新记录](https://github.com/miracleleeyoung/docmd-connect/releases) · [English](docs/english.md)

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

如果已经知道要改哪个短语，还可以先按关键词读上下文。用 16 份文档各找一个已知短语，工具返回的文本从逐页读完的 **118,715 Token** 降到 **5,525 Token**。短文或需要全文审阅的任务，收益会不同。[逐份测试结果](docs/verification.md#按关键词读取)

## 适用范围

- 改数字或短句时，优先让 DocMD 精确替换。整段重写可能改变分页、链接或公式，交付前打开新稿看一遍。[文档测试结果](docs/verification.md)
- 文件由本机引擎处理。你使用的 AI 客户端可能把读取的片段发给模型服务商。请只授权这次要改的文档目录。[数据与隐私](SECURITY.md)

插件、Skill、MCP 和命令行适配器按 [MIT](LICENSE) 开源。完整包里的引擎和启动程序另有使用条款，见包内 `NOTICE.txt`。GitHub 的 `Source code` 只包含仓库源码。

[参与开发](CONTRIBUTING.md) · [工具参数](docs/tools.md) · [下载校验值](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/SHA256SUMS.txt)
