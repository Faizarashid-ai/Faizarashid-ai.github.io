"""Create the page folder for every project in assets/projects.json.

To add a project:
  1. Add an entry to assets/projects.json (copy an existing one and edit it)
  2. Put its chart in assets/img/ and set "figure" to the file name
  3. Run:  python new_project.py
"""
import json, pathlib

root = pathlib.Path(__file__).parent
template = (root / "assets" / "project-template.html").read_text(encoding="utf-8")
for p in json.loads((root / "assets" / "projects.json").read_text(encoding="utf-8")):
    page = root / "projects" / p["slug"] / "index.html"
    page.parent.mkdir(parents=True, exist_ok=True)
    page.write_text(template.replace("SLUG", p["slug"]), encoding="utf-8")
    print("page ready:", page.relative_to(root))
