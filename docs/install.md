# 安装 DocMD

[回到下载表](../README.md#下载) · [试改一份周报](../README.md#试试这份周报) · [核对 SHA-256](https://github.com/miracleleeyoung/docmd-connect/releases/download/v1.1.0/SHA256SUMS.txt)

只下载与你的客户端相配的一个包。文件名里的 `win-x64` 适用于常见的 Intel 和 AMD Windows 电脑。Linux 上运行 `uname -m`，`x86_64` 选 `linux-x64`，`aarch64` 选 `linux-arm64`。如果客户端在远程机器上执行命令，就按远程机器选。

这三个版本都带本地引擎。客户端需要能运行本地程序，并且有权访问你指定的文档目录。Linux 在 Debian 12 上测试，目标环境为 glibc 2.28 及以上、带 libstdc++。暂不支持 Alpine 的 musl 环境。

## Skill

解压 `DocMD-Skill`，把整个 `docmd` 文件夹放进项目。Linux 请用 `tar -xzf 文件名.tar.gz` 解压，保留执行权限。按照下面的路径检查一下，最常见的安装错误是多套了一层 `docmd`。

| 客户端 | 在项目里能找到这个文件 | 新会话里的用法 |
| --- | --- | --- |
| Codex | `.agents/skills/docmd/SKILL.md` | 选 DocMD 或输入 `$docmd` |
| Claude Code | `.claude/skills/docmd/SKILL.md` | 输入 `/docmd` |
| Gemini CLI | `.gemini/skills/docmd/SKILL.md` | 说「请用 docmd 改这份周报」 |

如果想在多个项目里使用 Codex，也可以把 `docmd` 文件夹放到个人 `CODEX_HOME` 下的 `skills` 目录。默认的 `CODEX_HOME` 在 Windows 是 `%USERPROFILE%\.codex`，在 Linux 是 `~/.codex`。

重开项目后，让客户端「用 DocMD 查一下版本」，应当返回 `1.1.0`。需要排查时，Windows 在项目根目录运行 `.\.agents\skills\docmd\scripts\docmd.exe status`，Linux 运行 `./.agents/skills/docmd/scripts/docmd status`。这是 Codex 项目的示例，其他客户端按表格替换前面的路径。

升级前把旧的 `docmd` 目录移出技能目录，避免混用版本。卸载时移走你放入的文件夹即可。如果项目用 Git 管理，记得把完整包排除在提交之外。

## DeepSeek Harness

先运行一次 DSH 桌面端，然后完全退出。把下载的 `.tgz` 留在固定目录，不用解压。在该目录打开终端，按系统选一条命令。使用其他配置时，把 `desktop` 换成实际的配置名。

**Windows x64 · PowerShell**

```powershell
dsh plugin --profile desktop add "$PWD\dsh-docmd-1.1.0-win-x64.tgz" --offline --ignore-scripts
```

**Linux x64**

```sh
dsh plugin --profile desktop add "$PWD/dsh-docmd-1.1.0-linux-x64.tgz" --offline --ignore-scripts
```

**Linux ARM64**

```sh
dsh plugin --profile desktop add "$PWD/dsh-docmd-1.1.0-linux-arm64.tgz" --offline --ignore-scripts
```

重启 DSH，发送「请调用 docmd_status 检查版本」。此版插件按 DSH 0.3.0-rc.3 测试，包的架构要和 DSH 进程一致。移除命令为 `dsh plugin --profile desktop remove dsh-docmd`。[DSH 插件说明](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/basic/publish.zh.md)

## MCPB

在支持本地二进制扩展的客户端里，直接选择下载的 `.mcpb` 文件。以 Windows 上的 Claude 桌面端为例，在设置中打开「扩展 → 管理 → 高级设置 → 安装扩展」，选择文件，再选一个专门存放本次文档的目录。新开会话，请客户端调用 `docmd_status`。[Claude 本地扩展说明](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop)

本版扩展未签名。已核对包结构、配置与工具调用，尚未在 Claude 的图形界面完成安装测试。Linux 包只适用于支持该格式的客户端。如果客户端通过命令启动本地 MCP 服务，请用下面的 Tools。

## Tools

解压 `DocMD-Tools`，在 `docmd-tools` 文件夹打开终端。下面三条命令依次查看版本、预览一次修改、按随包样例生成 `examples/weekly-revised.docx`。预览不会写入文档，生成文件时会保留原件。

**Windows · PowerShell**

```powershell
.\docmd.exe status
.\docmd.exe edit examples/weekly.docx --row 第二批 --column 待复核 --from 6 --to 2 --preview
.\docmd.exe call --request weekly.json --root examples
```

**Linux**

```sh
./docmd status
./docmd edit examples/weekly.docx --row 第二批 --column 待复核 --from 6 --to 2 --preview
./docmd call --request weekly.json --root examples
```

要把 Tools 接到 MCP 客户端，先把下面的路径换成已经存在的文档目录。选一条命令运行，它只打印配置。

```powershell
.\docmd-mcp.exe --config --root "C:\Work\Report"
```

```sh
./docmd-mcp --config --root "/path/to/project"
```

把输出里的 `mcpServers.docmd` 合并到客户端配置。VS Code 使用 `.vscode/mcp.json` 中的 `servers.docmd`，保留 `command` 和 `args`，加上 `"type": "stdio"`。移动 Tools 后需重新生成路径。卸载前先从客户端移除相应配置。[VS Code 配置说明](https://code.visualstudio.com/docs/agent-customization/mcp-servers)

## 打开新稿前

DocMD 处理 `.docx`。若手上的文件是旧式 `.doc`，请先另存为 `.docx`。修改时选一个新文件名。交付前核对数字和表格，大段改写还要看分页、页眉页脚与公式。

插件不需要 DocMD 账号。所用 AI 客户端仍有自己的隐私和计费规则。建议只让它访问这次要处理的文件。[隐私说明](../SECURITY.md) · [命令和参数](tools.md)
