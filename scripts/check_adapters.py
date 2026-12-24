"""Compare the open adapters in a DocMD release with this checkout, without running it."""

import argparse
import json
import re
import tarfile
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = "skills/docmd/scripts/"
PREFIX = {
    "DocMD-Skill": "docmd/scripts/",
    "DocMD-MCP": "server/",
    "DocMD-Tools": "docmd-tools/",
    "dsh-docmd": "package/",
}


def text(name):
    return (ROOT / name).read_text(encoding="utf-8")


def as_json(value):
    return json.dumps(value, ensure_ascii=False, indent=2) + "\n"


def skill(target):
    template = text("adapters/skill.md.in")
    if target == "win-x64":
        return template
    name = "Linux " + target.split("-")[1].upper()
    start = template.index("On local Windows")
    end = template.index("Adapt that example")
    intro = (
        f"On {name}, resolve the executable scripts/docmd relative to this SKILL.md. "
        "Use that launcher for the commands below. It contains the local tools and needs no "
        "separate installation. For example, if installed at the current project root, run:\n\n"
        "    ./.agents/skills/docmd/scripts/docmd status\n\n"
    )
    return (template[:start] + intro + template[end:]).replace("Windows x64", name)


def adapter_sources(kind, target):
    pkg = json.loads(text("package.json"))
    win = target == "win-x64"
    system, arch = ("win32" if win else "linux"), target.split("-")[1]
    base = PREFIX[kind]
    js = base + "adapter/"

    def render(name):
        return (
            text("adapters/" + name)
            .replace("__OS__", system)
            .replace("__ARCH__", arch)
            .replace("__TARGET__", target)
        )

    files = {js + "LICENSE": text("LICENSE")}
    for name in ("bridge.mjs", "workspace.mjs", "schema.mjs", "local.mjs"):
        if name != "local.mjs" or kind != "dsh-docmd":
            files[js + name] = text(SCRIPTS + name)

    # The first Windows Skill uses the external process adapter with a bundled CLI.
    original = kind == "DocMD-Skill" and win
    adapter = text(SCRIPTS + "engine.mjs")
    if not original:
        parser = adapter[adapter.index("export function parseResponse") :]
        adapter = render("portable.mjs.in") + "\n\n" + parser
    files[js + "engine.mjs"] = adapter
    if kind == "DocMD-Skill":
        files["docmd/SKILL.md"] = skill(target)
        files["docmd/agents/openai.yaml"] = text("skills/docmd/agents/openai.yaml")
    if kind in ("DocMD-Skill", "DocMD-Tools"):
        label = "Windows x64 · DocMD Skill" if original else target
        command = "docmd.exe" if original else (r".\\docmd.exe" if win else "./docmd")
        files[js + "docmd.mjs"] = (
            text(SCRIPTS + "docmd.mjs")
            .replace("Windows x64 · Node.js 22+", label)
            .replace("node docmd.mjs", command)
        )
    if kind in ("DocMD-MCP", "DocMD-Tools"):
        command = "docmd-mcp.exe" if win else "./docmd-mcp"
        files[js + "mcp.mjs"] = re.sub(
            r"console\.error\('node mcp\.mjs [^\n]*",
            f"console.error('{command} [--config] --root <absolute working directory>')",
            text("mcp.mjs").replace("./" + SCRIPTS, "./"),
        )
        files[js + "server.mjs"] = text("adapters/server.mjs")
    if kind == "DocMD-Tools":
        for path in (ROOT / "schemas").glob("*.json"):
            files[base + "schemas/" + path.name] = text("schemas/" + path.name)
    if kind == "DocMD-MCP":
        launcher = base + ("docmd-mcp.exe" if win else "docmd-mcp")
        data = json.loads(render("manifest.json.in").replace("__LAUNCHER__", launcher))
        data["version"] = pkg["version"]
        data["tools"] = [
            {k: item[k] for k in ("name", "description")}
            for item in json.loads(text("schemas/mcp.json"))
        ]
        files["manifest.json"] = as_json(data)
    if kind == "dsh-docmd":
        keys = (
            "name",
            "version",
            "type",
            "main",
            "engines",
            "dsh",
            "peerDependencies",
            "peerDependenciesMeta",
        )
        data = {k: pkg[k] for k in keys}
        data.update(
            os=[system],
            cpu=[arch],
            license="SEE LICENSE IN NOTICE.txt",
            private=True,
            description=f"Local DocMD Word tools with the included {target} engine.",
        )
        files[base + "package.json"] = as_json(data)
        files[base + "index.js"] = text("index.js").replace("./" + SCRIPTS, "./adapter/")
        files[base + "cordis.patch.yml"] = text("cordis.patch.yml")
    return {path: body.encode("utf-8") for path, body in files.items()}


def check(archive):
    version = json.loads(text("package.json"))["version"]
    match = re.fullmatch(
        f"({'|'.join(PREFIX)})-{re.escape(version)}-(win-x64|linux-x64|linux-arm64)"
        r"\.(zip|mcpb|tgz|tar\.gz)",
        archive.name,
    )
    if not match:
        raise ValueError(f"Use the original filename for a {version} release package")
    kind, target, ext = match.groups()
    expected = adapter_sources(kind, target)
    count = len(expected)
    seen = set()

    def compare(name, size, read):
        if name in seen:
            raise ValueError("Duplicate archive entry: " + name)
        seen.add(name)
        if name in expected:
            wanted = expected.pop(name)
            if size != len(wanted) or read() != wanted:
                raise ValueError("Source mismatch: " + name)
        elif name.endswith((".js", ".mjs", ".cjs")):
            raise ValueError("Unexpected script: " + name)

    if ext in ("zip", "mcpb"):
        with ZipFile(archive) as bundle:
            for entry in bundle.infolist():
                compare(entry.filename, entry.file_size, lambda e=entry: bundle.read(e))
    else:
        with tarfile.open(archive, "r|gz") as bundle:
            for member in bundle:
                if not member.isfile():
                    raise ValueError("Unexpected archive entry: " + member.name)
                compare(member.name, member.size, lambda m=member: bundle.extractfile(m).read())
    if expected:
        raise ValueError("Missing adapter files: " + ", ".join(sorted(expected)))
    print(f"PASS {archive.name} ({count} adapter files)")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("archives", type=Path, nargs="+")
    for archive in cli.parse_args().archives:
        check(archive)
