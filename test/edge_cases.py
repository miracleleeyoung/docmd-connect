"""Synthetic edge matrix for the 1.1 editor, independent checks of text and XML."""

import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path
from xml.etree import ElementTree as ET
from xml.sax.saxutils import escape
from zipfile import ZIP_DEFLATED, ZipFile

repo = Path(__file__).resolve().parents[1]


def cli(folder, *args):
    result = subprocess.run(
        [os.environ["DOCMD_CLI"], *args], cwd=folder, capture_output=True, timeout=390
    )
    return json.loads(result.stdout.decode("utf-8-sig"))


W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
PART = "word/document.xml"
weekly = repo / "examples/weekly.docx"


def p(s):
    return '<w:p><w:r><w:t xml:space="preserve">' + escape(s) + "</w:t></w:r></w:p>"


def run(s):
    return '<w:r><w:t xml:space="preserve">' + escape(s) + "</w:t></w:r>"


def protected(s):
    return (
        '<w:p><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText> DATE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>'
        + run(s)
        + '<w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>'
    )


def control(s):
    return "<w:p><w:sdt><w:sdtContent>" + run(s) + "</w:sdtContent></w:sdt></w:p>"


def change(a, b, n=None):
    item = {"find": a, "replace": b}
    if n is not None:
        item["occurrence"] = n
    return dict(changes=[item])


def cell(row, col, old, new):
    return dict(cells=[{"row": row, "column": col, "from": old, "to": new}])


def create(src, markup, modify):
    with ZipFile(weekly) as z, ZipFile(src, "x", ZIP_DEFLATED) as out:
        for k in z.namelist():
            val = z.read(k)
            if k == PART:
                v = val.decode()
                if modify == "merge":
                    v = v.replace("<w:tcPr>", '<w:tcPr><w:gridSpan w:val="2"/>', 1)
                if modify == "duplicated-row":
                    v = v.replace("第二批", "第一批")
                if modify == "duplicated-col":
                    v = v.replace(">已扫描<", ">待复核<")
                v = v.replace("<w:sectPr", markup + "<w:sectPr", 1)
                val = v.encode()
            if k == "word/settings.xml" and modify in ("track", "locked"):
                flag = (
                    "<w:trackRevisions/>"
                    if modify == "track"
                    else '<w:documentProtection w:enforcement="1"/>'
                )
                val = val.replace(b"</w:settings>", flag.encode() + b"</w:settings>")
            out.writestr(k, val)
        if modify == "signed":
            out.writestr("_xmlsignatures/test.xml", "<signed/>")
        if modify == "macro":
            out.writestr("word/vbaProject.bin", b"NOT-A-MACRO")


def info(path):
    with ZipFile(path) as z:
        assert not z.testzip()
        doc = ET.fromstring(z.read(PART))
        strings = [x.text or "" for x in doc.iter(W + "t")]
        for x in doc.iter(W + "t"):
            x.text = "X"
        return "".join(strings), ET.tostring(doc), {k: z.read(k) for k in z.namelist() if k != PART}


def run_case(name, markup, req, expected, mod=""):
    with tempfile.TemporaryDirectory() as td:
        folder = Path(td)
        src = folder / "source.docx"
        out = folder / "changed.docx"
        create(src, markup, mod)
        raw = src.read_bytes()
        (folder / "req.json").write_text(json.dumps(req, ensure_ascii=False), "utf8")
        res = cli(folder, "edit", "source.docx", "req.json", "changed.docx")
        assert raw == src.read_bytes()
        ok = res["ok"] == (expected is not None) and out.is_file() == res["ok"]
        message = res.get("error", "")[:80]
        if res["ok"]:
            a = info(src)
            b = info(out)
            ok = (
                ok
                and (a[1:] == b[1:])
                and (b[0].endswith(expected) if expected is not None else False)
            )
            if not ok:
                message = "Unexpected output or changed document structure"
        print(name, "PASS" if ok else "FAIL", message, flush=True)
        return ok


def main():
    many = "段落开头" + "中A😀甲乙" * 20000 + "原始标记"
    mixed = (
        "<w:p>"
        + run("含有")
        + "<w:r><w:rPr><w:b/></w:rPr><w:t>单独样式</w:t></w:r>"
        + run("的句末")
        + "</w:p>"
    )
    cases = [
        ("long-100k", p(many), change("原始标记", "新的标记"), many[:-4] + "新的标记"),
        ("xml-escape", p("接口A"), change("接口A", "<A>&B $X$ **OK** 🐼"), "<A>&B $X$ **OK** 🐼"),
        ("run-boundary", mixed, change("有单独样式的", "有两种样式的"), "含有两种样式的句末"),
        ("leading-insert", mixed, change("单独", "仅有单独"), "含有仅有单独样式的句末"),
        ("trailing-insert", mixed, change("句末", "句末。"), "含有单独样式的句末。"),
        ("delete-in-run", mixed, change("单独样式", ""), "含有的句末"),
        ("ambiguous-field", protected("重复值") + p("重复值"), change("重复值", "修改值"), None),
        (
            "protected-choice",
            protected("重复值") + p("重复值"),
            change("重复值", "修改值", 1),
            None,
        ),
        (
            "editable-choice",
            protected("重复值") + p("重复值"),
            change("重复值", "修改值", 2),
            "重复值修改值",
        ),
        ("ambiguous-control", control("重复值") + p("重复值"), change("重复值", "修改值"), None),
        (
            "outer-control",
            "<w:sdt><w:sdtContent>" + p("重复值") + "</w:sdtContent></w:sdt>" + p("重复值"),
            change("重复值", "修改值"),
            None,
        ),
        (
            "outer-second",
            "<w:sdt><w:sdtContent>" + p("重复值") + "</w:sdtContent></w:sdt>" + p("重复值"),
            change("重复值", "修改值", 2),
            "重复值修改值",
        ),
        (
            "after-control",
            control("前文")[:-6] + run("可改的后文") + "</w:p>",
            change("后文", "句子"),
            "前文可改的句子",
        ),
        ("field", protected("不可修改"), change("不可修改", "禁止"), None),
        ("tracked", "", change("80%", "81%"), None, "track"),
        ("document-lock", "", change("80%", "81%"), None, "locked"),
        ("signed", "", change("80%", "81%"), None, "signed"),
        ("macro", "", change("80%", "81%"), None, "macro"),
        ("merged", "", cell("第一批", "待复核", "4", "5"), None, "merge"),
        ("duplicates", "", cell("第一批", "待复核", "4", "5"), None, "duplicated-row"),
        ("headers", "", cell("第一批", "待复核", "4", "5"), None, "duplicated-col"),
        ("overlapping-occurrences", p("aaaa"), change("aa", "b", 2), "aba"),
        ("formula", "", change("n+2", "n+3"), None),
        ("table-out-of-scope", "", change("第一批", "第1批"), None),
        ("emoji-context", p("🐵木木🌿"), change("木木", "木叶"), "🐵木叶🌿"),
        ("empty-request", "", {"changes": []}, None),
        (
            "count-128",
            "".join(p(f"单词{i:03}") for i in range(128)),
            {"changes": [{"find": f"单词{i:03}", "replace": f"名词{i:03}"} for i in range(128)]},
            "".join(f"名词{i:03}" for i in range(128)),
        ),
        ("count-129", "", {"changes": [{"find": "80%", "replace": "81%"}] * 129}, None),
    ]
    done = []
    for case in cases:
        if len(sys.argv) > 1 and case[0] not in sys.argv[1:]:
            continue
        done.append(run_case(*case))
    print(sum(done), "/", len(done), "PASS")
    if not all(done):
        sys.exit(1)


if __name__ == "__main__":
    if not __debug__:
        raise RuntimeError("Run without -O to enable checks")
    if not os.environ.get("DOCMD_CLI"):
        raise RuntimeError("Set DOCMD_CLI to the local engine 1.1 executable")
    main()
