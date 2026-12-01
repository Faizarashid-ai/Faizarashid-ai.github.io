"""Create the page folders for every project in assets/projects.json.

Dark is the default theme:
  projects/<slug>/        dark page (default)
  light/projects/<slug>/  light page
  dark/projects/<slug>/   redirect from the old dark address

To add a project:
  1. Add an entry to assets/projects.json (copy an existing one and edit it)
  2. Put its chart in assets/img/ and set "figure" to the file name
  3. Optional: add "pipeline" steps and run  python tools/covers.py  after adding a cover function
  4. Run:  python new_project.py
"""
import json, pathlib

root = pathlib.Path(__file__).parent
assets = root / "assets"
dark = (assets / "project-template-dark.html").read_text(encoding="utf-8")
light = (assets / "project-template.html").read_text(encoding="utf-8")
redirect = (assets / "redirect-template.html").read_text(encoding="utf-8")

def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    print("page ready:", path.relative_to(root))

for p in json.loads((assets / "projects.json").read_text(encoding="utf-8")):
    s = p["slug"]
    write(root / "projects" / s / "index.html", dark.replace("SLUG", s))
    write(root / "light" / "projects" / s / "index.html", light.replace("SLUG", s))
    write(root / "dark" / "projects" / s / "index.html", redirect.replace("TARGET", f"/projects/{s}/"))
