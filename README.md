# Faiza Rashid: Portfolio

Source of [faizarashid-ai.github.io](https://faizarashid-ai.github.io): an interactive dark 3D home page (default), a light version at [/light/](https://faizarashid-ai.github.io/light/), and one page per project in both themes (cover illustration, clickable pipeline, 3D results chart), built with plain HTML, CSS and [Three.js](https://threejs.org).

## Add a new project

1. Open `assets/projects.json`, copy an existing entry and edit it. `area` must be one of `medical`, `vision`, `multimodal` or `nlp`
2. Put the project's chart in `assets/img/` and write its file name in `"figure"`
3. Optional: add `pipeline` steps (label and detail) for the "How it works" strip, and a cover drawing in `tools/covers.py`
4. Run `python new_project.py` to create the dark (default) and light page folders
5. Commit and push. The new project appears on the home page at `/projects/<slug>/` (dark) and `/light/projects/<slug>/` (light)

## Preview locally

```bash
python -m http.server 8000
```

Then open http://localhost:8000.
