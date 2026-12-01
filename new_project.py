"""Create the light and dark page folders for every project in assets/projects.json.

To add a project:
  1. Add an entry to assets/projects.json (copy an existing one and edit it)
  2. Put its chart in assets/img/ and set "figure" to the file name
  3. Run:  python new_project.py
"""
import json, pathlib

root = pathlib.Path(__file__).parent
light = (root / "assets" / "project-template.html").read_text(encoding="utf-8")
dark = (root / "assets" / "project-template-dark.html").read_text(encoding="utf-8")
for p in json.loads((root / "assets" / "projects.json").read_text(encoding="utf-8")):
    for folder, template in (("projects", light), ("dark/projects", dark)):
        page = root / folder / p["slug"] / "index.html"
        page.parent.mkdir(parents=True, exist_ok=True)
        page.write_text(template.replace("SLUG", p["slug"]), encoding="utf-8")
        print("page ready:", page.relative_to(root))
