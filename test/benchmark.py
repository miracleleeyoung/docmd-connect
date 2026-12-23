"""Offline replay of public correction pairs. Python 3.10+, stdlib only.
Usage: python test/benchmark.py PATH_TO_FlaCGEC_test.json or PATH_TO_R3_eval_data.zip
No dataset is distributed with the adapter, and no request is sent to a model.
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import time
from collections import Counter
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from xml.etree import ElementTree as ET
from xml.sax.saxutils import escape
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
TOOL = ROOT / "skills/docmd/scripts/docmd.mjs"
DOC = "word/document.xml"
W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
DIGEST = "9f81df39f4c58afadff6b6d3e742ac0ece7546486f2ec654576c2af7a347fcdf"

R3 = "404a2bc5883366f7c501bcce3e6a69c6baf0d447b24144b82c551952bbb1cc9d"


def load(data):
    digest = sha256(data).hexdigest()
    if digest == DIGEST:
        items = list(json.loads(data).values())
        assert len(items) == 1325
        return "FlaCGEC test", items, {}
    if digest != R3:
        raise ValueError("Dataset hash mismatch")
    items = []
    skipped = Counter()
    with ZipFile(BytesIO(data)) as z:
        for name in sorted(z.namelist()):
            if (
                not re.fullmatch(r"R3_eval_data/system_(only|human)/.*/?[^/]+\.json", name)
                or "/." in name
            ):
                continue
            document = json.loads(z.read(name))
            for key in sorted(document):
                if not key.startswith("rev_depth_") or key == "rev_depth_0":
                    continue
                step = document[key]["doc"]
                old = step["before_revision"]
                new = step.get("after_human_evaluation", "")
                if old == new:
                    skipped["unchanged"] += 1
                elif not old.strip() or not new.strip():
                    skipped["empty"] += 1
                else:
                    items.append({"source": old, "target": new})
    assert len(items) == 138 and sum(skipped.values()) == 50
    return "R3 eval", items, dict(skipped)


def paragraph(s):
    # Place boundaries inside sentences, with 3 distinct character styles.
    i, j = len(s) // 3, 2 * len(s) // 3
    styles = ["<w:b/>", '<w:color w:val="11665B"/>', "<w:i/>"]
    runs = [
        "<w:r><w:rPr>" + style + '</w:rPr><w:t xml:space="preserve">' + escape(v) + "</w:t></w:r>"
        for style, v in zip(styles, (s[:i], s[i:j], s[j:]))
    ]
    return "<w:p>" + "".join(runs) + "</w:p>"


def build(batch, src):
    with ZipFile(ROOT / "examples/weekly.docx") as z, ZipFile(src, "x", ZIP_DEFLATED) as out:
        for k in z.namelist():
            value = z.read(k)
            if k == DOC:
                assert value.count(b"<w:sectPr") == 1
                at = value.index(b"<w:sectPr")
                extra = "".join(paragraph(item["source"]) for item in batch).encode()
                value = value[:at] + extra + value[at:]
            out.writestr(k, value)


def independent_check(src, dst, batch):
    with ZipFile(src) as z, ZipFile(dst) as result:
        assert z.namelist() == result.namelist() and result.testzip() is None
        for k in z.namelist():
            if k != DOC:
                assert z.read(k) == result.read(k), "changed part " + k
        raw, revised = (ET.fromstring(f.read(DOC)) for f in [z, result])

        def paragraphs(doc):
            return doc.find(W + "body").findall(W + "p")[-len(batch) :]

        def text(p):
            return "".join(n.text or "" for n in p.iter(W + "t"))

        assert list(map(text, paragraphs(raw))) == [i["source"] for i in batch]
        assert list(map(text, paragraphs(revised))) == [i["target"] for i in batch]
        for tree in [raw, revised]:
            for p in paragraphs(tree):
                for n in p.iter(W + "t"):
                    n.text = "#"
        assert ET.tostring(raw) == ET.tostring(revised), (
            "unexpected markup or unrelated text change"
        )


def run(dataset, node):
    data = dataset.read_bytes()
    dataset_name, items, excluded = load(data)
    passed = 0
    batches = 0
    seconds = []
    for start in range(0, len(items), 50):
        batch = items[start : start + 50]
        with TemporaryDirectory() as t:
            base = Path(t)
            src, dst = base / "original.docx", base / "edited.docx"
            build(batch, src)
            original = src.read_bytes()
            edits = []
            # A shorter version can also be a prefix of a later revision.
            # Count all literal matches in document order, including overlapping starts.
            for i, x in enumerate(batch):
                s = x["source"]
                pattern = re.compile("(?=" + re.escape(s) + ")")
                counts = [len(pattern.findall(y["source"])) for y in batch]
                edit = {"find": s, "replace": x["target"]}
                if sum(counts) > 1:
                    edit["occurrence"] = sum(counts[:i]) + 1
                edits.append(edit)
            req = {
                "name": "docmd_edit",
                "arguments": {
                    "source": src.name,
                    "changes": edits,
                    "revision": sha256(original).hexdigest(),
                    "output": dst.name,
                },
            }
            began = time.monotonic()
            p = subprocess.run(
                [node, str(TOOL), "call"],
                cwd=base,
                input=json.dumps(req, ensure_ascii=False).encode(),
                capture_output=True,
                timeout=390,
            )
            result = json.loads(p.stdout)
            seconds.append(time.monotonic() - began)
            if not result["ok"]:
                raise RuntimeError((start, result.get("error")))
            assert p.returncode == 0 and result["changes"] == len(batch)
            assert original == src.read_bytes()
            independent_check(src, dst, batch)
            passed += len(batch)
            batches += 1
    print(
        json.dumps(
            dict(
                dataset=dataset_name,
                pairs=passed,
                batches=batches,
                excluded=excluded,
                unchangedMarkup=batches,
                originalUnchanged=batches,
                seconds=round(sum(seconds), 2),
                modelCalls=0,
            )
        )
    )


if __name__ == "__main__":
    if not __debug__:
        raise RuntimeError("Run without -O to enable checks")
    parser = argparse.ArgumentParser()
    parser.add_argument("dataset", type=Path)
    parser.add_argument("--node", default="node")
    args = parser.parse_args()
    run(args.dataset, args.node)
