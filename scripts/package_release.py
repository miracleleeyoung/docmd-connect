"""Package only an explicitly checked Git tree. No publishing or network requests."""

import argparse
import json
import os
import re
import shutil
import subprocess
import tarfile
from hashlib import sha256
from io import BytesIO
from pathlib import Path, PurePosixPath
from tempfile import TemporaryDirectory
from xml.etree import ElementTree
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
REQUIRED_FILES = {
    ".editorconfig",
    ".gitattributes",
    ".gitignore",
    ".prettierignore",
    ".prettierrc.json",
    "CONTRIBUTING.md",
    "LICENSE",
    "README.md",
    "SECURITY.md",
    "adapters/manifest.json.in",
    "adapters/portable.mjs.in",
    "adapters/server.mjs",
    "adapters/skill.md.in",
    "cordis.patch.yml",
    "demo.mjs",
    "examples/draft.md",
    "examples/revised.md",
    "index.js",
    "mcp.mjs",
    "package.json",
    "scripts/check_adapters.py",
    "setup.mjs",
}
EXTENSIONS = {
    ".github": {".md"},
    "docs": {".png", ".md", ".html", ".json", ".docx"},
    "examples": {".csv", ".docx", ".json", ".mjs"},
    "schemas": {".json"},
    "scripts": {".py"},
    "skills": {".md", ".yaml", ".cmd", ".mjs"},
    "test": {".py", ".mjs"},
}
DOCS = {"examples/weekly.docx": "before", "docs/weekly-revised.docx": "after"}
IMAGE_FILES = {
    "word-to-word.png",
    "read-tokens.png",
    "original-1.png",
    "revised-1.png",
    "plain-1.png",
    "complex-2.png",
    "complex-revised-2.png",
}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)


def snapshot(staged):
    ref = git("write-tree") if staged else git("rev-parse", "--verify", "HEAD")
    rev = ref.decode("ascii").strip()
    data = git("archive", "--format=tar", rev)
    files = {}
    with tarfile.open(fileobj=BytesIO(data), mode="r:") as bundle:
        for m in bundle:
            if m.isdir():
                continue
            p = PurePosixPath(m.name)
            require(
                m.isfile() and not p.is_absolute() and ".." not in p.parts and "\\" not in m.name,
                "Unsupported Git entry: " + m.name,
            )
            files[m.name] = bundle.extractfile(m).read()
    print("Git tree", rev, len(files), "files")
    return files


def check_docx(raw):
    with ZipFile(BytesIO(raw)) as z:
        require(z.testzip() is None, "Invalid sample DOCX")
        for p in z.namelist():
            require(
                not re.search(r"vbaproject|embeddings/|comments|people\.xml", p, re.I),
                "Unexpected document part",
            )
            if p.endswith(".rels"):
                for rel in ElementTree.fromstring(z.read(p)):
                    require(rel.get("TargetMode") != "External", "External link in sample")


def check(files):
    require(REQUIRED_FILES <= set(files), "Required source files are missing")
    require(len({k.casefold() for k in files}) == len(files), "Case-insensitive filename collision")
    reads = json.loads(files["examples/weekly-reads.json"])
    images = json.loads(files["docs/results.json"])["renders"]
    for name, raw in files.items():
        p = PurePosixPath(name)
        require(
            name in REQUIRED_FILES
            or (len(p.parts) > 1 and p.suffix in EXTENSIONS.get(p.parts[0], ())),
            "Unexpected file in public tree: " + name,
        )
        if p.suffix == ".docx":
            require(name in DOCS, "Unexpected Word file")
            require(
                sha256(raw).hexdigest() == reads[DOCS[name]]["sha256"],
                "Unrecognized sample document",
            )
            check_docx(raw)
        elif p.suffix == ".png":
            require(
                name == "docs/" + p.name
                and p.name in IMAGE_FILES
                and sha256(raw).hexdigest() == images[p.name],
                "Unrecognized screenshot: " + name,
            )
        else:
            s = raw.decode("utf-8-sig")
            require("\0" not in s, "Binary content in " + name)
            if name.endswith(".json"):
                json.loads(s)
            if name.endswith(".md"):
                for href in re.findall(r"\]\(([^)]*)\)", s):
                    if "://" in href or href.startswith("#"):
                        continue
                    ref = Path(os.path.normpath(p.parent / href.partition("#")[0])).as_posix()
                    require(
                        ref in files or any(n.startswith(ref.rstrip("/") + "/") for n in files),
                        "Broken link in " + name + ": " + href,
                    )
    require(set(DOCS) <= set(files), "Missing weekly report")
    require({"docs/" + p for p in IMAGE_FILES} <= set(files), "Missing render")
    pkg = json.loads(files["package.json"])
    require(
        pkg["name"] == "dsh-docmd" and re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", pkg["version"]),
        "Expected a numbered dsh-docmd release",
    )
    return pkg["version"]


def zip_bytes(top, items):
    buf = BytesIO()
    with ZipFile(buf, "w") as z:
        for name, raw in sorted(items.items()):
            if name.endswith(".cmd"):
                raw = raw.replace(b"\r\n", b"\n").replace(b"\n", b"\r\n")
            info = ZipInfo(top + "/" + name)
            info.create_system = 3
            info.external_attr = (
                0o100755 if raw.startswith(b"#!") or name.endswith(".cmd") else 0o100644
            ) << 16
            z.writestr(info, raw, compress_type=ZIP_DEFLATED, compresslevel=8)
    with ZipFile(buf) as z:
        require(z.testzip() is None and len(z.namelist()) == len(items), "ZIP verification failed")
    return buf.getvalue()


def plugin(files, version):
    npm = shutil.which("npm.cmd" if os.name == "nt" else "npm")
    require(npm, "npm must be on PATH")
    with TemporaryDirectory(prefix="docmd-pack-") as tmp:
        folder = Path(tmp)
        for name, data in files.items():
            p = folder / name
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_bytes(data)
        subprocess.run(
            [npm, "pack", "--offline", "--ignore-scripts", "--silent"], cwd=folder, check=True
        )
        archive = (folder / f"dsh-docmd-{version}.tgz").read_bytes()
    allowed = {"index.js", "LICENSE", "README.md", "mcp.mjs", "cordis.patch.yml", "package.json"}
    allowed.update(p for p in files if p.startswith("skills/docmd/scripts/") and p.endswith(".mjs"))
    with tarfile.open(fileobj=BytesIO(archive), mode="r:gz") as tar:
        members = tar.getmembers()
        require(
            len(members) == len(allowed)
            and {m.name for m in members} == {"package/" + f for f in allowed},
            "Unexpected npm package contents",
        )
        for m in members:
            require(
                m.isfile() and tar.extractfile(m).read() == files[m.name[8:]], "Modified npm entry"
            )
    return archive


def build(files, version, directory):
    skill = {
        k.removeprefix("skills/docmd/"): v
        for k, v in files.items()
        if k.startswith("skills/docmd/")
    }
    skill["LICENSE"] = files["LICENSE"]
    tools = {
        k: v
        for k, v in files.items()
        if k.startswith(("schemas/", "examples/", "skills/", "docs/"))
        or k in ("LICENSE", "SECURITY.md", "setup.mjs", "mcp.mjs", "demo.mjs")
    }
    tools["README.md"] = b"""# DocMD Tools

Run `node demo.mjs --sample` with Node.js 22+ to check the recorded example.
Use `node setup.mjs --help` for project installation and MCP configuration.
Live document operations require a separately supplied DocMD Engine for Windows x64.

[Tool reference](docs/tools.md) / [Schemas](schemas/) / [Word comparison](docs/evidence.html)
"""
    archives = {
        f"DocMD-Connect-{version}-source.zip": zip_bytes("docmd-connect", files),
        f"DocMD-Skill-{version}.zip": zip_bytes("docmd", skill),
        f"DocMD-Tools-{version}.zip": zip_bytes("docmd-tools", tools),
        f"dsh-docmd-{version}.tgz": plugin(files, version),
    }
    manifest = "".join(sha256(b).hexdigest() + "  " + k + "\n" for k, b in sorted(archives.items()))
    archives["SHA256SUMS.txt"] = manifest.encode("ascii")
    directory.mkdir(parents=True, exist_ok=True)
    for name, data in archives.items():
        target = directory / name
        require(
            not target.is_symlink() and (not target.exists() or target.read_bytes() == data),
            "Different file already present, use a new output directory: " + name,
        )
    for name, data in archives.items():
        target = directory / name
        if not target.exists():
            with target.open("xb") as stream:
                stream.write(data)
        require(target.read_bytes() == data, "Write verification failed: " + name)
    print(manifest, end="")


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--out", type=Path, help="Output directory, defaults to dist/<version>")
    cli.add_argument(
        "--check", action="store_true", help="Check the tree without building archives"
    )
    cli.add_argument(
        "--staged", action="store_true", help="Check the index before a commit, requires --check"
    )
    args = cli.parse_args()
    if args.staged and not args.check:
        cli.error("--staged requires --check")
    files = snapshot(args.staged)
    version = check(files)
    print("PASS source and fixture checks")
    if not args.check:
        build(files, version, args.out or ROOT / "dist" / version)


if __name__ == "__main__":
    main()
