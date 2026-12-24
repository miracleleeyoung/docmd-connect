# 参与 DocMD Connect 开发

仓库包含 DSH、MCP、CLI 和 Agent Skill 适配器。每个入口复用 `skills/docmd/scripts/` 中的模块，这样单独复制 Skill 也能执行。文档引擎是单独的本机程序。请勿提交引擎、桌面应用、安装目录或实际业务资料。

## 找到对应代码

| 入口或模块 | 责任 |
| --- | --- |
| `index.js`、`cordis.patch.yml` | 在 DSH 注册工具，使用宿主工作区和文件策略 |
| `mcp.mjs` | stdio 消息、生命周期、取消和工具分发 |
| `setup.mjs` | 为选定项目安装 Skill，生成 MCP 配置和函数定义 |
| `skills/docmd/SKILL.md`、`scripts/docmd.mjs` | 指导客户端使用工具，解析命令行请求 |
| `skills/docmd/scripts/schema.mjs` | 8 个工具的定义、输入检查和格式转换 |
| `skills/docmd/scripts/bridge.mjs` | 编排一次请求，在保存前核对响应和改动计数 |
| `skills/docmd/scripts/workspace.mjs`、`local.mjs` | 文件策略、暂存、版本复核、新文件发布和失败回滚 |
| `skills/docmd/scripts/engine.mjs` | 查找可信程序、传递参数和解析进程结果 |
| `adapters/`、`scripts/check_adapters.py` | 完整包的适配脚本、Skill 指令、扩展清单，以及逐文件比对工具 |
| `examples/`、`docs/` | 可公开的合成周报、读取记录、渲染结果和测试说明 |
| `test/`、`scripts/package_release.py` | 自动化测试、独立 XML 检查和离线打包 |

## 无引擎测试

Node.js 22+ 自带所需模块。DSH 运行时会提供 `@deepseek-ai/dsh-tools`。从 Git 克隆后在根目录运行以下命令，不需要 `npm install`。

```sh
npm test
npm run sample
node setup.mjs schemas --dir ./build/schemas
```

`npm test` 仅运行公开测试，未配置引擎也不跳过用例。`sample` 对照已归档的读取结果。若安装了 Python 3.10+，可用 `python -B test/check_weekly.py` 直接解析示例 Word。请保留断言。

修改 `schema.mjs` 后，比较 `build/schemas` 与 `schemas`，确认变化后再更新已跟踪的定义和文档。若新增了 Skill 运行时文件，还需同步 `setup.mjs` 的复制清单，检查单独安装后脚本能否加载。

## 引擎集成测试

Windows x64 可以直接使用 [Skill 完整包](README.md#下载)里的引擎。假设解压到了 `C:\Tools`，在仓库根目录运行以下命令。

```powershell
$env:DOCMD_CLI = 'C:\Tools\docmd\scripts\engine\DocMD.Cli.exe'
npm run test:engine
npm run demo
python -B -X utf8 test/edge_cases.py
```

`npm run test:all` 合并两套 Node 测试，缺少引擎配置时会失败。使用公开语料批量回放时，参见[验证记录](docs/verification.md)。在拉取请求中说明实际执行的命令和未验证的部分。

## 代码风格与提交

- 仓库使用 UTF-8，默认 LF。Windows 命令脚本检出时使用 CRLF。格式和文本属性见 `.editorconfig`、`.prettierrc.json` 及 `.gitattributes`。
- 可选工具为 Prettier 3.6.2 和 Ruff 0.14.10。用 `prettier --check "**/*.{js,mjs}" docs/evidence.html`、`ruff check scripts test` 和 `ruff format --check --line-length 100 scripts test` 核对。
- 真实文档、工作区配置和令牌不要加入 Git。若修复误改问题，请加一个可公开的最小回归用例，检查输出及原件。问题报告参见 [SECURITY.md](SECURITY.md)。

## 核对完整包里的开源代码

在与下载版本一致的 Git 标签下运行检查。保留下载时的文件名，参数可以是一个或多个完整包。

```sh
python -B -X utf8 scripts/check_adapters.py DocMD-Skill-1.1.0-win-x64.zip
python -B -X utf8 scripts/check_adapters.py dsh-docmd-1.1.0-linux-x64.tgz
```

检查程序只读归档，不执行其中的程序。它根据目标平台生成预期的适配脚本、命令行帮助和客户端配置，逐字节比对相应文件与 MIT 许可。Windows x64 Skill 直接使用仓库的进程适配器，其他包用 `adapters/portable.mjs.in` 加上共享的响应解析函数。引擎、启动程序及运行库不在源码对照范围内。核对整包请用同一 Release 的 `SHA256SUMS.txt`。

## 构建不含引擎的开发包

需要 Git、Python 3.10+、Node.js 22+ 和 npm。以下命令只在本机检查和打包。

```sh
git diff --cached --check
python -B -X utf8 scripts/package_release.py --check --staged
python -B -X utf8 scripts/package_release.py --out dist/release
```

`--check --staged` 用于提交之前，检查 Git 索引里的确切内容。最后一条命令从 **HEAD** 构建，提交变更后再执行。它不会打包未跟踪的本地文件。输出有源码 ZIP、DSH tgz、独立 Skill ZIP、Tools ZIP 及 SHA-256 清单。目标存在不同内容时另选空目录。只需要 DSH 开发包时可执行 `npm run pack:plugin`，该命令直接读取当前工作树。

这里生成的是供开发和测试使用的适配器。仓库根目录的 `package.json` 面向 Windows x64 上的独立引擎。日常使用请下载 [带引擎的完整包](README.md#下载)。分发适配器时请保留 MIT 许可。
