"""Bygger public/index.html fra src/app.html og src/okter.md (innholdet i øktene).

Kjør fra repo-roten:  python3 scripts/build.py
"""
import json
import re
from pathlib import Path

root = Path(__file__).resolve().parent.parent


def parse_okter(text):
    okter = []
    for block in re.split(r"\n#### ", "\n" + text)[1:]:
        head, body = block.split("\n", 1)
        n, short = re.match(r"(\d+)\.\s+(.*)", head).groups()
        fields = {}
        lines = body.split("\n")
        while lines and (m := re.match(r"\*\*(Undertittel|Format|Meta):\*\*\s*(.*)", lines[0])):
            fields[m.group(1)] = m.group(2).strip()
            lines.pop(0)
        meta = [x.strip() for x in fields["Meta"].split("|")]
        spor, lengde, kind, desc = meta[:4]
        opts = " ".join(meta[4:]).split()
        assert spor in ("kjerne", "mann", "par"), f"Ukjent spor i økt {n}: {spor}"
        breath = next((o.split(":")[1] for o in opts if o.startswith("pust:")), None)
        okter.append({
            "n": int(n), "short": short.strip(), "title": fields.get("Undertittel", ""),
            "fmt": fields.get("Format", ""), "s": spor, "min": lengde, "kind": kind,
            "desc": desc, "breath": breath, "write": "skriv" in opts,
            "md": "\n".join(lines).strip(),
        })
    nums = [o["n"] for o in okter]
    assert len(nums) == len(set(nums)), "To økter har samme nummer"
    return okter


okter = parse_okter((root / "src/okter.md").read_text(encoding="utf-8"))
data = json.dumps(okter, ensure_ascii=False).replace("<", "\\u003c")
html = (root / "src/app.html").read_text(encoding="utf-8").replace("/*MODS*/", data)
(root / "public/index.html").write_text(html, encoding="utf-8")
print(f"public/index.html bygget med {len(okter)} økter")
