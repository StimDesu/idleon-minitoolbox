"""Builds index.html from src/template.html and src/data.json (made by tools/extract.py)."""
import json, pathlib
root = pathlib.Path(__file__).parent
data = json.loads((root / "src/data.json").read_text(encoding="utf-8"))
data["breeding"] = json.loads((root / "src/pets.json").read_text(encoding="utf-8"))
t = (root / "src/template.html").read_text(encoding="utf-8")
t = t.replace("__OPTIMIZER__", "\n".join((root / "src" / name).read_text(encoding="utf-8") for name in ("optimizer.js", "pets.js", "foraging.js", "pets-view.js", "optimizer-view.js")))
out = t.replace("__DATA__", json.dumps(data, ensure_ascii=False, separators=(",", ":")))
(root / "index.html").write_text(out, encoding="utf-8")
print(f"index.html: {len(data['meals'])} meals, {len(data['spices'])} spices, game build {data['build']}")
