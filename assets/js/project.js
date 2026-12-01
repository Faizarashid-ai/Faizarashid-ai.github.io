// Renders one project page from assets/projects.json.
// Each page only sets data-slug on <body>. Optional: data-pages (where project
// pages live, default "/projects/") and class "dark" for the dark theme.
import { createScene, AREAS } from "./scene.js";
import { createBars } from "./bars3d.js?v=7";

const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const slug = document.body.dataset.slug;
const root = "/";
const pages = document.body.dataset.pages || "/projects/";
const dark = document.body.classList.contains("dark");
const projects = await fetch(root + "assets/projects.json", { cache: "no-cache" }).then(r => r.json());
const i = projects.findIndex(p => p.slug === slug);
const p = projects[i];
const main = document.getElementById("main");

if (!p) {
  main.innerHTML = `<div class="p-head"><h1>Project not found</h1><p class="lede">No project is listed under "${esc(slug)}". <a href="${pages.replace(/projects\/$/, "")}">See all projects</a>.</p></div>`;
} else {
  document.title = `${p.title} | Faiza Rashid`;
  try { createScene(document.getElementById("space"), { focus: p.area, perCluster: 480, cameraZ: 4.6, offsetX: 1.9, dark }); } catch (e) { console.warn("3D view unavailable", e); }

  const table = p.results ? `
    <table class="results-table">
      <thead><tr>${p.results.columns.map(c => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead>
      <tbody>${p.results.rows.map((r, k) => `<tr data-row="${k}" tabindex="0">${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody>
    </table>` : "";

  const chart = p.results ? `
    <section class="chart3d" aria-labelledby="chart-h">
      <div class="chart3d-head">
        <h2 id="chart-h">Results in 3D</h2>
        <div class="chips metric-chips" role="group" aria-label="Show metric">
          ${p.results.columns.length > 2 ? `<button type="button" data-m="-1" aria-pressed="true">All</button>` + p.results.columns.slice(1).map((c, j) => `<button type="button" data-m="${j}" aria-pressed="false">${esc(c)}</button>`).join("") : ""}
        </div>
      </div>
      <p class="hint">Drag to turn the chart, hover a bar for its value. The brightest bar in each metric is the best result.${p.results.rows.some(r => r.slice(1).some(c => !String(c).trim().endsWith("%"))) ? " Scores between 0 and 1, like F1, are drawn on the same 0 to 100 scale." : ""}</p>
      <div class="chart3d-grid">
        <div class="bars3d" id="bars3d"></div>
        <div class="chart3d-table">${table}</div>
      </div>
    </section>` : "";

  const pipeline = p.pipeline ? `
    <section class="pipeline" aria-labelledby="pipe-h">
      <h2 id="pipe-h">How it works</h2>
      <ol class="pipe">${p.pipeline.map((s, k) => `<li><button type="button" data-k="${k}" aria-pressed="${k === 0}"><span class="pn">${k + 1}</span>${esc(s.label)}</button></li>`).join("")}</ol>
      <p class="pipe-detail" aria-live="polite">${esc(p.pipeline[0].detail)}</p>
    </section>` : "";

  const gallery = p.gallery ? `
    <section class="gallery" aria-labelledby="gal-h">
      <h2 id="gal-h">Screens from the app</h2>
      <ul class="shots">${p.gallery.map(g => `<li><button type="button" class="zoom shot" aria-label="Open ${esc(g.caption)} full size"><img src="${root}assets/img/${esc(g.src)}" alt="${esc(g.caption)}" loading="lazy"></button><span>${esc(g.caption)}</span></li>`).join("")}</ul>
    </section>` : "";

  const cover = p.cover ? `
    <div class="cover${p.cover3d ? " cover3d" : ""}" id="cover"><img src="${root}assets/img/${esc(p.cover)}" alt="" width="1600" height="640">${p.cover3d ? `<button type="button" class="replay" hidden>Scan again</button><span class="cover-hint" hidden>Drag to turn</span>` : ""}</div>` : "";

  const figure = p.figure ? `
    <figure class="figure">
      <button type="button" class="zoom" aria-label="Open chart full size"><img src="${root}assets/img/${esc(p.figure)}" alt="${esc(p.figureCaption || p.title)}" loading="lazy"></button>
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
    ${cover}
    <div class="p-grid">
      <div>
        <section><h2>The problem</h2><p>${esc(p.problem)}</p></section>
        ${pipeline}
        <section><h2>What I did</h2><ul class="steps">${p.approach.map(s => `<li>${esc(s)}</li>`).join("")}</ul></section>
        ${links ? `<section><h2>Code</h2>${links}</section>` : ""}
      </div>
      <aside class="side">
        <div class="big">${esc(p.headline)}</div>
        <p class="big-label">${esc(p.headlineLabel)}</p>
        <section><h2>Tools</h2><ul class="stack">${p.stack.map(s => `<li>${esc(s)}</li>`).join("")}</ul></section>
      </aside>
      ${chart}
      ${gallery}
      ${figure}
    </div>
    <nav class="nav-projects" aria-label="More projects">
      <a href="${pages}${esc(prev.slug)}/">Previous: ${esc(prev.title)}</a>
      <a href="${pages}${esc(next.slug)}/">Next: ${esc(next.title)}</a>
    </nav>`;

  // pipeline steps
  const detail = main.querySelector(".pipe-detail");
  main.querySelectorAll(".pipe button").forEach(b => {
    const pick = () => {
      main.querySelectorAll(".pipe button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      detail.textContent = p.pipeline[+b.dataset.k].detail;
    };
    b.addEventListener("click", pick);
    b.addEventListener("mouseenter", pick);
  });

  // live 3D cover, when the project has one; the drawn cover stays as a fallback
  const cv = document.getElementById("cover");
  if (cv && p.cover3d) {
    // the drawing stays until the 3D scene has really drawn its first frames
    const img = cv.querySelector("img");
    let ok = false;
    try { ok = !!document.createElement("canvas").getContext("webgl2") || !!document.createElement("canvas").getContext("webgl"); } catch (e) {}
    if (ok) import(`./covers/${p.cover3d}.js?v=7`).then(m => {
      const c = m.mountCover(cv, { reduce: matchMedia("(prefers-reduced-motion: reduce)").matches });
      const canvas3d = cv.querySelector(".cover3d-canvas");
      canvas3d.style.opacity = "0";
      c.onReady = () => {
        canvas3d.style.transition = "opacity .6s"; canvas3d.style.opacity = "1"; img.style.opacity = "0";
        const b = cv.querySelector(".replay"); b.hidden = false; b.addEventListener("click", () => c.replay());
        cv.querySelector(".cover-hint").hidden = false;
      };
      c.onFail = () => { canvas3d.remove(); img.style.opacity = "1"; cv.querySelector(".replay").hidden = true; cv.querySelector(".cover-hint").hidden = true; };
    }).catch(e => console.warn("3D cover unavailable", e));
  }
  // drawn covers tilt with the pointer
  if (cv && !p.cover3d && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    cv.addEventListener("pointermove", e => {
      const b = cv.getBoundingClientRect();
      const x = (e.clientX - b.left) / b.width - .5, y = (e.clientY - b.top) / b.height - .5;
      cv.style.transform = `perspective(1200px) rotateY(${x * 6}deg) rotateX(${-y * 6}deg)`;
      cv.style.setProperty("--gx", `${(x + .5) * 100}%`); cv.style.setProperty("--gy", `${(y + .5) * 100}%`);
    });
    cv.addEventListener("pointerleave", () => { cv.style.transform = ""; });
  }

  // 3D results
  if (p.results) {
    const css = getComputedStyle(document.body);
    const v = n => css.getPropertyValue(n).trim();
    const trs = [...main.querySelectorAll(".results-table tbody tr")];
    try {
      const bars = createBars(document.getElementById("bars3d"), p.results, {
        dark,
        colors: {
          // first metric uses the project's area color, the others take distinct colors
          metrics: [v("--" + p.area), ...(dark ? ["#8cc8ff", "#2ec4b6", "#b07ce8", "#8fdc5c"] : ["#31688e", "#21918c", "#440154", "#3b9c4a"])
            .filter(c => c.toLowerCase() !== v("--" + p.area).toLowerCase())],
          best: dark ? "#fde725" : "#e0c419",
          bestText: dark ? "#fde725" : "#14232b",
        },
        onHover: i => trs.forEach((t, k) => t.classList.toggle("on", k === i)),
      });
      trs.forEach((t, k) => {
        t.addEventListener("mouseenter", () => bars.highlightRow(k));
        t.addEventListener("focus", () => bars.highlightRow(k));
        t.addEventListener("mouseleave", () => bars.highlightRow(-1));
        t.addEventListener("blur", () => bars.highlightRow(-1));
      });
      main.querySelectorAll(".metric-chips button").forEach(b => b.addEventListener("click", () => {
        main.querySelectorAll(".metric-chips button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
        bars.showMetric(+b.dataset.m);
      }));
    } catch (e) {
      console.warn("3D chart unavailable", e);
      document.getElementById("bars3d").remove();
    }
  }

  // full-size chart
  main.querySelectorAll(".zoom").forEach(z => z.addEventListener("click", () => {
    const d = document.createElement("dialog");
    d.className = "lightbox";
    d.innerHTML = `<button type="button" class="close" aria-label="Close">Close</button>${z.innerHTML}`;
    document.body.appendChild(d);
    d.addEventListener("close", () => d.remove());
    d.addEventListener("click", e => { if (e.target === d || e.target.classList.contains("close")) d.close(); });
    d.showModal();
  }));
}
