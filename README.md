# Faiza Rashid: Portfolio

Source of [faizarashid-ai.github.io](https://faizarashid-ai.github.io): a 3D home page, an interactive dark version at [/dark/](https://faizarashid-ai.github.io/dark/), and one page per project in both themes, built with plain HTML, CSS and [Three.js](https://threejs.org).

## Add a new project

1. Open `assets/projects.json`, copy an existing entry and edit it. `area` must be one of `medical`, `vision`, `multimodal` or `nlp`
2. Put the project's chart in `assets/img/` and write its file name in `"figure"`
3. Run `python new_project.py` to create the light and dark page folders
4. Commit and push. The new project appears on the home page and at `/projects/<slug>/`

## Preview locally

```bash
python -m http.server 8000
```

Then open http://localhost:8000.
