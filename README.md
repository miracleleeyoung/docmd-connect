# DocMD Connect

[English](docs/english.md) · [工具参数](docs/tools.md) · [验证结果与限制](docs/verification.md) · [参与开发](CONTRIBUTING.md)

让 AI 按原文、行名和列名更新 Word，保留原件，另存一份可继续编辑的 `.docx`。

> 把周报中第二批的待复核数量从 6 改成 2，其他数字保持不变。

客户端可把这句话转换成一次 `docmd_edit` 调用。工具会核对原值。遇到行名重复、旧值不符或目标不明确时，整批操作停止。

**开源范围**　本仓库以 [MIT](LICENSE) 提供 DeepSeek Harness 插件、Agent Skill、本地 MCP 服务、CLI、函数定义、测试和模拟周报。适配器不内置模型，不需要 DocMD API 密钥。

**运行条件**　使用 Node.js 22+ 即可查看接口、回放样例并运行公开测试。实际读写自己的 Word 需要另行取得 Windows x64 版 DocMD Engine。该引擎和桌面应用不随本仓库分发，当前未提供公开下载。安装插件不会自动下载引擎。

## 先看真实结果

| 原稿 | 按台账更新后 |
| --- | --- |
| [![原周报](docs/original-1.png)](examples/weekly.docx) | [![修订周报](docs/revised-1.png)](docs/weekly-revised.docx) |

上图来自 Microsoft Word 实际渲染。下载 [原稿](examples/weekly.docx)、[修订稿](docs/weekly-revised.docx) 和 [台账](examples/ledger.csv)，或在本地浏览器打开 [交互对照页](docs/evidence.html)。可以试着把两批数据调换，观察总计正确时逐行检查如何发现错误。

## 没有引擎也可以验证

在仓库根目录执行以下命令，无需安装 npm 依赖。

```sh
npm run sample
npm test
node skills/docmd/scripts/docmd.mjs schemas
```

- `sample` 计算两份样例 Word 的 SHA-256，对照归档读取记录、[修改请求](examples/weekly.json) 和台账，核对 5 处正文、8 个单元格及 3 批数据。它只读样例，不生成新 Word。
- `npm test` 检查工具参数、路径、安装行为、MCP 通信和错误处理。只需 Node.js。
- 如有 Python 3.10+，可运行 `python -B -X utf8 test/check_weekly.py`。它直接解析两份 Word 的 XML，独立核对非目标内容和格式标记。

## 已有本地引擎

精确修改和片段读取需要 DocMD Engine 1.1。1.0 兼容原有导出、回写、验证和转换命令。请使用可信程序的实际绝对路径，保留完整运行目录。

```powershell
$env:DOCMD_CLI = 'C:\Tools\DocMD-Engine\DocMD.Cli.exe'
node skills/docmd/scripts/docmd.mjs status
npm run demo
```

检查返回的 `precise` 是否为 `true`。`demo` 将原稿复制到新文件夹，执行真实修改并核对台账。若通过其他客户端调用，启动客户端的环境也需要能找到引擎。

### 选择接入方式

同一客户端选一个入口即可。

| 入口 | 适用方式 | 安装或启动 |
| --- | --- | --- |
| DeepSeek Harness | 注册 8 个原生工具 | 在仓库根目录运行 `npm run pack:plugin`，再按下方安装 |
| Agent Skill | 项目级指令及脚本 | `node setup.mjs skill --target codex --project 'C:\Work\Report'` |
| MCP | 由客户端启动本地 stdio 进程 | `node setup.mjs mcp --root 'C:\Work\Report'` |
| 自建智能体 | 接入自己的函数调用循环 | 读取 [函数定义](schemas/)，用 `call` 传入 UTF-8 JSON |

**DSH**　将生成的 tgz 放在固定目录后，在该目录执行下面的命令。根据需要替换 `desktop`。完全重启 DSH 后先调用 `docmd_status`。

```powershell
dsh plugin --profile desktop add ./dsh-docmd-1.1.0.tgz --offline --ignore-scripts
```

移除当前 profile 的插件用 `dsh plugin --profile desktop remove dsh-docmd`。[DSH 插件文档](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/basic/publish.zh.md)

**Skill**　目标可选 `codex`、`claude` 和 `gemini`，分别安装到项目的 `.agents/skills/docmd`、[`.claude/skills/docmd`](https://code.claude.com/docs/en/skills) 和 [`.gemini/skills/docmd`](https://geminicli.com/docs/cli/skills/)。已有不同文件时保留原内容并停止。重开项目会话后即可尝试。卸载时仅移走该项目的 `docmd` 子目录。

**MCP**　配置命令输出通用 `mcpServers`、[VS Code 的 `servers`](https://code.visualstudio.com/docs/copilot/customization/mcp-servers) 和 Codex CLI 注册命令。按客户端选择一项合并。生成配置不会改写用户设置。使用便携引擎可追加 `--engine 'C:\Tools\DocMD-Engine\DocMD.Cli.exe'`。

**工具调用**　将以下 JSON 作为标准输入传给 `node skills/docmd/scripts/docmd.mjs call`。不要把模型生成的正文拼接进 shell 命令。

```json
{
  "name": "docmd_edit",
  "arguments": {
    "source": "周报.docx",
    "cells": [
      {"table": 1, "row": "第二批", "column": "待复核", "from": "6", "to": "2"}
    ]
  }
}
```

## 适用范围

- 少量字词、数字、普通表格优先使用 `docmd_edit`。需要原文时通过 `docmd_read` 读取指定片段，并在修改时传回 `revision`。
- 拆段、合段、长篇重写可用 `docmd_export`、`docmd_apply` 和 `docmd_verify`。只改 Markdown，保留配套文件。独立提取或重新排版可用 `docmd_extract` 和 `docmd_convert`。
- 在 16 份有正文的本地文档上，各执行一次唯一定位的局部修改，16 份通过独立结构核对。同样目标走配对回写有 11 份通过，另外 5 份出现公式空格、链接结构或页脚空段差异。更长的文字也可能改变分页。见 [完整方法和失败记录](docs/verification.md)。
- 工具验证指定改动是否落地，业务含义要对照权威数据。外部 AI 客户端可能接收请求和文档片段，并按其规则计费。仅授权必要的文件与目录。请阅读[数据与安全说明](SECURITY.md)。
