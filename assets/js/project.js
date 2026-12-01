// Renders one project page from assets/projects.json.
// Each page only sets data-slug on <body>. Optional: data-pages (where project
// pages live, default "/projects/") and class "dark" for the dark theme.
import { createScene, AREAS } from "./scene.js";

const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const slug = document.body.dataset.slug;
const root = "/";
const pages = document.body.dataset.pages || "/projects/";
const dark = document.body.classList.contains("dark");
const projects = await fetch(root + "assets/projects.json").then(r => r.json());
const i = projects.findIndex(p => p.slug === slug);
const p = projects[i];
const main = document.getElementById("main");

if (!p) {
  main.innerHTML = `<div class="p-head"><h1>Project not found</h1><p class="lede">No project is listed under "${esc(slug)}". <a href="${pages.replace(/projects\/$/, "")}">See all projects</a>.</p></div>`;
} else {
  document.title = `${p.title} | Faiza Rashid`;
  try { createScene(document.getElementById("space"), { focus: p.area, perCluster: 480, cameraZ: 4.6, offsetX: 1.9, dark }); } catch (e) { console.warn("3D view unavailable", e); }

  const table = p.results ? `
    <table>
      <thead><tr>${p.results.columns.map(c => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead>
      <tbody>${p.results.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody>
    </table>` : "";

  const figure = p.figure ? `
    <figure class="figure">
      <img src="${root}assets/img/${esc(p.figure)}" alt="${esc(p.figureCaption || p.title)}" loading="lazy">
      ${p.figureCaption ? `<figcaption>${esc(p.figureCaption)}</figcaption>` : ""}
    </figure>` : "";

  const links = p.links.length
    ? `<p class="links">${p.links.map(l => `<a href="${esc(l.url)}">${esc(l.label)}</a>`).join("")}</p>`
    : "";

  const prev = projects[(i - 1 + projects.length) % projects.length];
  const next = projects[(i + 1) % projects.length];

  main.innerHTML = `
    <div class="p-head">
      <span class="area"><span class="dot ${esc(p.area)}"></span>${esc(AREAS[p.area].label)}</span>
      <h1>${esc(p.title)}</h1>
      <p class="lede">${esc(p.summary)}</p>
    </div>
    <div class="p-grid">
      <div>
        <section><h2>The problem</h2><p>${esc(p.problem)}</p></section>
        <section><h2>What I did</h2><ul class="steps">${p.approach.map(s => `<li>${esc(s)}</li>`).join("")}</ul></section>
        ${links ? `<section><h2>Code</h2>${links}</section>` : ""}
      </div>
      <aside class="side">
        <div class="big">${esc(p.headline)}</div>
        <p class="big-label">${esc(p.headlineLabel)}</p>
        ${table ? `<section><h2>Results</h2>${table}</section>` : ""}
        <section><h2>Tools</h2><ul class="stack">${p.stack.map(s => `<li>${esc(s)}</li>`).join("")}</ul></section>
      </aside>
      ${figure}
    </div>
    <nav class="nav-projects" aria-label="More projects">
      <a href="${pages}${esc(prev.slug)}/">Previous: ${esc(prev.title)}</a>
      <a href="${pages}${esc(next.slug)}/">Next: ${esc(next.title)}</a>
    </nav>`;
}
