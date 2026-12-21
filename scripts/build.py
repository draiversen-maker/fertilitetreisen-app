"""Bygger public/index.html fra src/app.html og src/mods.json (innholdet i de 12 øktene).

Kjør fra repo-roten:  python3 scripts/build.py
"""
import json
from pathlib import Path

root = Path(__file__).resolve().parent.parent
mods = json.loads((root / "src/mods.json").read_text(encoding="utf-8"))
data = json.dumps(mods, ensure_ascii=False).replace("<", "\\u003c")
html = (root / "src/app.html").read_text(encoding="utf-8").replace("/*MODS*/", data)
(root / "public/index.html").write_text(html, encoding="utf-8")
print("public/index.html bygget")
