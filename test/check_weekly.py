"""Check the demo documents with stdlib XML and the CSV ledger, without DocMD."""

import csv
import io
import json
import sys
import xml.etree.ElementTree as ET
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
M = "{http://schemas.openxmlformats.org/officeDocument/2006/math}"
DOC = "word/document.xml"


def text(element):
    return "".join(e.text or "" for e in element.iter(W + "t"))


def grid(root):
    tables = root.findall(W + "body/" + W + "tbl")
    assert len(tables) == 1
    return [[text(c) for c in r.findall(W + "tc")] for r in tables[0].findall(W + "tr")]


def prose(root):
    return [text(p) for p in root.findall(W + "body/" + W + "p")]


def normalized(root):
    for n in root.iter(W + "t"):
        n.text = "#"
    return ET.tostring(root)


def main():
    source = ROOT / "examples/weekly.docx"
    revised = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "docs/weekly-revised.docx"
    assert (
        sha256(source.read_bytes()).hexdigest()
        == "c064e6851b8438e4c6c1b572abd5e6e6697af5ba28407f720e091fa30868a218"
    )
    edits = json.loads((ROOT / "examples/weekly.json").read_text("utf8"))["arguments"]
    with ZipFile(source) as z, ZipFile(revised) as r:
        assert r.testzip() is None and z.namelist() == r.namelist()
        for part in z.namelist():
            if part != DOC:
                assert z.read(part) == r.read(part), part
        before, after = (ET.fromstring(file.read(DOC)) for file in [z, r])
        expected = prose(before)
        for item in edits["changes"]:
            assert sum(p.count(item["find"]) for p in expected) == 1
            expected = [s.replace(item["find"], item["replace"]) for s in expected]
        assert expected == prose(after), "body text or paragraph order"
        original = grid(before)
        result = grid(after)
        assert len(result) == 5 and all(len(row) == 4 for row in result)
        for item in edits["cells"]:
            target = [row for row in original if row[0] == item["row"]]
            assert len(target) == 1
            col = original[0].index(item["column"])
            assert target[0][col] == item["from"]
            target[0][col] = item["to"]
        assert result == original, "edited cell positions"
        ledger = list(
            csv.reader(io.StringIO((ROOT / "examples/ledger.csv").read_text("utf-8-sig")))
        )
        assert result[:-1] == ledger, "per-batch ledger"
        totals = [sum(int(row[j]) for row in ledger[1:]) for j in (1, 2, 3)]
        assert result[-1] == ["合计", *map(str, totals)]
        received, scanned, pending = totals
        story = "".join(prose(after))
        for v in [
            f"{scanned / received:.1%}",
            f"新增扫描 {scanned - 96} 份",
            f"未扫描的 {received - scanned} 份",
            f"预计需要 {pending + 2} 小时",
        ]:
            assert v in story, v
        assert len(list(after.iter(M + "oMath"))) == 1 and len(list(after.iter(W + "sectPr"))) == 1
        assert normalized(before) == normalized(after), "non-text markup"
        print(
            "PASS 5 text changes / 8 cells / 3 ledger rows / 1 equation /",
            len(z.namelist()) - 1,
            "unchanged parts",
        )


if __name__ == "__main__":
    if not __debug__:
        raise RuntimeError("Run without -O to enable checks")
    main()
