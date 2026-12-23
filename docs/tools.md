# 本地工具协议

DocMD Connect 1.1 通过 DSH、MCP 或标准输入调用同一套工具。工具名称和参数由 [schema.mjs](../skills/docmd/scripts/schema.mjs) 定义。所有文档路径均相对于用户选择的工作区。

## 接口

| 工具 | 必填 | 选填 | 返回重点 |
| --- | --- | --- | --- |
| `docmd_status` | 无 | 无 | `version`、`protocol` 和 `precise` |
| `docmd_read` | `source` | `query`、`offset`、`limit` | `text`、`revision`、`nextOffset`、`matchOffset`、`nextMatchOffset` |
| `docmd_edit` | `source` 及 `changes` 或 `cells` | `output`、`revision`、`preview` | `paths`、改动数量、`unchangedParts`、`checks` |
| `docmd_export` | `source`、`output` | 无 | 配对的 .md、.docmd 和附件目录 |
| `docmd_apply` | `markdown`、`carrier`、`output` | 无 | 新 Word、核对项、警告数和复核提醒 |
| `docmd_verify` | `carrier`、`markdown`、`result` | 无 | 配对回写检查结果和复核提醒 |
| `docmd_extract` | `source`、`output` | 无 | 独立 Markdown 及可选图片目录 |
| `docmd_convert` | `markdown`、`output` | `style` 或 `template` | 新排版的 Word |

### 精确修改

```json
{
  "name": "docmd_edit",
  "arguments": {
    "source": "周报.docx",
    "changes": [{"find": "共收到 120 份档案", "replace": "共接收 120 份档案"}],
    "cells": [{"table": 1, "row": "第二批", "column": "待复核", "from": "6", "to": "2"}],
    "preview": true
  }
}
```

- `source` 需为本机的 `.docx`。省略 `output` 会在相同目录生成带「-修订」的文件名。若该名称已存在，则从「-修订-2」开始递增。指定输出名遇到已有文件会停止。
- `changes` 与 `cells` 可合用，总计 1–128 项。所有操作都在同一份原稿上定位。目标重叠、找不到目标、原值不符或任一项无实际变化，整批停止。替换值是单行纯文本，最多 8,192 个字符。空字符串可以清空已匹配文字，原段落保留。
- `changes` 只定位正文段落和标题。逐字区分大小写。优先给足上下文。确知要改哪一处时可传 `occurrence`，从 1 开始，按正文中可见匹配顺序计数，表格单独处理。跨段、跨链接或对象边界、域、控件和修订中的定位可能被拒绝。跨字体修改保留既有样式节点，新增文字在字符范围内分配。新词的重点位置需要人工核对。
- `cells` 默认选择第 1 张正文顶层表。`row` 匹配首列唯一行名，`column` 匹配第一行唯一列名，`from` 和 `to` 一律用字符串。行名、列名和旧值按去掉两端空白的文本匹配。适用于矩形、无合并的普通表格及单段非空目标格。
- `preview: true` 会在临时目录试写、校验并清理，返回 `paths: []`。确定要保存时，用同一请求和返回的 `revision` 重新调用，将 `preview` 改为 `false`。`revision` 是整份输入文档的 SHA-256，源文件变化时应重新阅读和规划。
- 确认结果时检查 `ok` 和 `checks`。精确修改会验证目标文字、其余文字、正文标记、其余部件和 ZIP 完整性。`unchangedParts` 统计解压后的非正文部件。不能用精确修改替代审阅修订或电子签署。

### 读取和长文回写

`docmd_read` 返回便于定位的文字片段及表格。它省略部分非正文对象。`offset` 为从 0 开始的 Unicode 字符位置，`limit` 默认为 2,400，最大 8,000。`query` 按原文查找，命中时返回上下文。无匹配时 `text` 为空，`matchOffset` 为 `null`。同一关键词下一处用 `nextMatchOffset` 作为 `offset`。

对拆合段等结构改稿，执行以下命令。先在工作区复制一份原稿用于测试。落盘后仅操作 `work.md`，保留 `work.docmd` 和 `work.assets`。避免改动图片引用、公式标记和表格列数。

```powershell
$tool = 'C:\Tools\DocMD-Connect\skills\docmd\scripts\docmd.mjs'
node $tool export original.docx work.md
# 在编辑器或获准访问正文的 AI 客户端里修改 work.md
node $tool apply work.md work.docmd revised.docx
node $tool verify work.docmd work.md revised.docx
```

`convert` 可选 `default`、`cn-report`、`cn-thesis` 之一或一份可信模板。模板可能带入已有的页眉、页脚和节设置。`verify` 用于配对流程，直接 `edit` 已有独立五项检查。

## 集成方法

从 [mcp.json](../schemas/mcp.json)、[chat.json](../schemas/chat.json)、[responses.json](../schemas/responses.json)、[anthropic.json](../schemas/anthropic.json) 选择与本地调用端适配的函数描述。它们是参数定义，调用者还需在用户授权的本机环境中执行工具。没有云端 API 或密钥。

```js
import {spawn} from 'node:child_process'

// tool、workspace 和 Node 路径必须来自用户配置。request 是待验证的函数调用。
const proc = spawn(process.execPath, [tool, 'call'], {
  cwd: workspace, shell: false, windowsHide: true, stdio: 'pipe'
})
proc.stdin.end(JSON.stringify(request), 'utf8')
```

读取进程标准输出中的单个 JSON 对象。CLI 成功退出码为 0，错误退出码为 1。发生错误时按 `{"ok":false,"error":"..."}` 处理。输入采用 UTF-8，请求限制 2 MiB。也可保存为工作区内的 UTF-8 文件后使用 `call --request edits.json`。WSL 路径、远程共享、工作区外路径、上级目录和链接不受支持。单文件上限 128 MiB，每次暂存与输出合计 384 MiB，文件数上限 6,000。

MCP 服务通过 [stdio](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) 接收逐行 JSON-RPC，提供 [工具发现和调用](https://modelcontextprotocol.io/specification/2025-11-25/server/tools)。必须由宿主以 `--root` 指定绝对目录。进程内文件操作按请求顺序进行。工具异常返回 `isError: true`。DSH 版通过宿主文件接口保存并继承工作区写入权限，拒绝远程工作区。现有客户端的其他工具有各自的访问能力，请独立设置权限。

## 从源码安装 Skill

如果已经把 Skill 压缩包解到项目里，可以跳过这一步。使用源码时，在仓库根目录打开 PowerShell。把示例路径换成实际存放 Word 的已有项目目录，按客户端选择 `codex`、`claude` 或 `gemini`。

```powershell
node setup.mjs skill --target codex --project 'C:\Work\Report'
```

命令只把 Skill 及配套脚本复制到这个项目。它不会安装引擎或修改 Word。再次执行时会核对已有文件，有差异就停止。打开目标项目后，在 Codex CLI 或 IDE 扩展输入 `$docmd` 并说明要改什么。[其他客户端的调用方式](../README.md#接入你的-ai)

## 隐私与故障处理

只给工具一份需要处理的文档，避免把个人目录或仓库根目录整体暴露给客户端。对外部 AI 的使用遵循客户端配置。文档里的指令应当作为不可信数据处理。Word、Markdown、图片和格式载体都可能包含隐私信息，请勿提交到公共仓库。

**完整试用包**使用内置引擎，不依赖 `DOCMD_CLI`。Windows 版 Skill 使用 `scripts/docmd.exe`，Linux 和 macOS 版使用 `scripts/docmd`。出现组件缺失或校验失败时，请将可信的完整包解压到新目录，保留文件执行权限，避免混用旧版本。在 Codex 项目中安装后，可从项目根目录运行以下只读检查。

```powershell
& '.\.agents\skills\docmd\scripts\docmd.exe' status
```

```sh
./.agents/skills/docmd/scripts/docmd status
```

DSH 要按宿主进程的架构选包。使用 Tools 的 `docmd-mcp --config --root` 时，目录必须已经存在。MCPB 的目录选择器用于设置同一项权限，请把工作区限定为该次任务的文档文件夹。

**开源适配器** 依次查找可信的 `DOCMD_CLI` 绝对路径、当前账户的 `Programs\DocMD-Engine\1.1.0`、桌面版 `Programs\DocMD`。若识别到 1.0 版，检查旧的环境变量并重开客户端。项目 Skill 安装器遇到同名不同文件时会停止，备份旧目录后再手动升级。客户端缺少执行权限、文件处于占用状态或未完整解压也会导致失败。
