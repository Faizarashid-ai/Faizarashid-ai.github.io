// Interactive 3D bar chart of a project's results table.
// Rows run left to right, metric columns run front to back.
// Bars grow when the chart scrolls into view, can be rotated by dragging,
// and show their exact value on hover. Heights always start at zero.
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

// "85.3%" -> 85.3, "0.78" -> 78 (scores on a 0 to 1 scale are shown as percent height)
export function parseCell(s) {
  const t = String(s).trim();
  const n = parseFloat(t.replace(/[^0-9.\-]/g, ""));
  if (Number.isNaN(n)) return null;
  return t.endsWith("%") ? n : (n <= 1 ? n * 100 : n);
}

function textSprite(text, color) {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 96;
  const g = c.getContext("2d");
  g.font = "800 54px 'Bricolage Grotesque', system-ui, sans-serif";
  g.textAlign = "center"; g.textBaseline = "middle";
  g.fillStyle = color;
  g.fillText(text, 128, 50);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  s.scale.set(1.0, .375, 1);
  return s;
}

export function createBars(host, results, { dark = true, colors, onHover = () => {} } = {}) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const metrics = results.columns.slice(1);
  const rows = results.rows;
  const H = 4.2;                // height of a 100% bar
  const gapX = 1.25, gapZ = 1.1, size = .78;

  const canvas = document.createElement("canvas");
  canvas.className = "bars3d-canvas";
  canvas.setAttribute("aria-hidden", "true");
  // the canvas is absolutely placed so its size can never push the host taller
  Object.assign(canvas.style, { position: "absolute", inset: "0", width: "100%", height: "100%" });
  if (getComputedStyle(host).position === "static") host.style.position = "relative";
  if (host.clientHeight < 120 || host.clientHeight > 900) host.style.height = "26rem";
  host.appendChild(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, .1, 100);

  const width = (rows.length - 1) * gapX, depth = (metrics.length - 1) * gapZ;
  const world = new THREE.Group();
  world.position.set(-width / 2, -H / 2 + .1, depth / 2);
  scene.add(world);

  scene.add(new THREE.AmbientLight(0xffffff, dark ? .55 : .8));
  const key = new THREE.DirectionalLight(0xffffff, dark ? 1.6 : 1.3);
  key.position.set(4, 8, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(dark ? 0x8cc8ff : 0xffffff, .6);
  rim.position.set(-6, 3, -5); scene.add(rim);

  // floor and 25/50/75/100% guide lines on the back wall
  const ink = dark ? 0x9ba5bd : 0x4a5a62;
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 1.8, depth + 1.8),
    new THREE.MeshBasicMaterial({ color: dark ? 0x141a36 : 0xdfe7e5, transparent: true, opacity: dark ? .65 : .9 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(width / 2, 0, -depth / 2);
  world.add(floor);
  const back = -depth - .9;
  for (const pct of [25, 50, 75, 100]) {
    const y = pct / 100 * H;
    const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-.9, y, back), new THREE.Vector3(width + .9, y, back)]);
    world.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: ink, transparent: true, opacity: .35 })));
    const lab = textSprite(pct + "%", dark ? "#9ba5bd" : "#4a5a62");
    lab.scale.multiplyScalar(.6);
    lab.position.set(-1.35, y, back);
    world.add(lab);
  }

  // best value per metric gets the highlight color
  const best = metrics.map((_, j) => Math.max(...rows.map(r => parseCell(r[j + 1]) ?? -1)));
  const palette = colors.metrics;
  const bars = [];
  rows.forEach((r, i) => {
    metrics.forEach((m, j) => {
      const v = parseCell(r[j + 1]);
      if (v == null) return;
      const isBest = v === best[j];
      const base = new THREE.Color(isBest ? colors.best : palette[j % palette.length]);
      const mat = new THREE.MeshStandardMaterial({
        color: base, roughness: .35, metalness: .1,
        emissive: base, emissiveIntensity: dark ? (isBest ? .55 : .22) : (isBest ? .25 : .05),
        transparent: true, opacity: 1,
      });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, 1, size), mat);
      mesh.position.set(i * gapX, 0, -j * gapZ);
      mesh.scale.y = reduce ? v / 100 * H : .001;
      mesh.position.y = mesh.scale.y / 2;
      mesh.userData = { i, j, v, label: r[0], metric: m, raw: r[j + 1], target: v / 100 * H, base };
      const val = textSprite(r[j + 1], isBest ? colors.bestText : (dark ? "#e9edf6" : "#14232b"));
      val.position.set(i * gapX, mesh.userData.target + .35, -j * gapZ);
      val.material.opacity = reduce ? 1 : 0;
      mesh.userData.val = val;
      world.add(mesh, val);
      bars.push(mesh);
    });
  });

  // drag to turn: a pivot holds the chart, yaw and pitch follow the pointer
  const pivot = new THREE.Group();
  scene.remove(world); pivot.add(world); scene.add(pivot);
  const dist = Math.max(7.6, width * .95 + 4.4 + depth * 1.3);
  camera.position.set(0, dist * .38, dist);
  camera.lookAt(0, .2, 0);
  let yaw = -.45, pitch = .22, auto = !reduce, drag = null;
  canvas.addEventListener("pointerdown", e => { auto = false; drag = { x: e.clientX, y: e.clientY, yaw, pitch }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", e => {
    if (!drag) return;
    yaw = drag.yaw + (e.clientX - drag.x) * .008;
    pitch = Math.max(-.25, Math.min(.5, drag.pitch + (e.clientY - drag.y) * .005));
  });
  const end = () => { drag = null; };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);

  // hover
  const tip = document.createElement("div");
  tip.className = "tip";
  document.body.appendChild(tip);
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  let hovered = null, external = -1, metricOn = -1;
  canvas.addEventListener("pointermove", e => {
    const b = canvas.getBoundingClientRect();
    ptr.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects(bars.filter(m => m.visible), false)[0];
    hovered = hit ? hit.object : null;
    if (hovered) {
      const d = hovered.userData;
      tip.innerHTML = `<strong>${d.label}</strong><span class="num">${d.raw}</span><small>${d.metric}</small>`;
      tip.style.left = Math.min(e.clientX + 16, innerWidth - 300) + "px";
      tip.style.top = (e.clientY + 16) + "px";
      tip.classList.add("on");
      canvas.style.cursor = "pointer";
    } else {
      tip.classList.remove("on");
      canvas.style.cursor = "grab";
    }
    onHover(hovered ? hovered.userData.i : -1);
  });
  canvas.addEventListener("pointerleave", () => { hovered = null; tip.classList.remove("on"); onHover(-1); });

  // grow when visible
  let grow = reduce ? 1 : 0, growing = false;
  new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) growing = true; }, { threshold: .3 }).observe(host);

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host);
  resize();

  const ease = t => 1 - Math.pow(1 - t, 3);
  let last = performance.now();
  renderer.setAnimationLoop(now => {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (growing && grow < 1) grow = Math.min(1, grow + dt / 1.4);
    for (const m of bars) {
      const d = m.userData;
      const delay = (d.i * .08 + d.j * .05);
      const g = reduce ? 1 : ease(Math.max(0, Math.min(1, (grow * 1.5 - delay))));
      const active = hovered ? hovered === m : (external >= 0 ? d.i === external : true);
      const shown = metricOn < 0 || metricOn === d.j;
      const lift = hovered === m ? .08 : 0;
      m.scale.y = Math.max(.001, d.target * g + lift);
      m.position.y = m.scale.y / 2;
      const op = !shown ? .08 : (active ? 1 : .3);
      m.material.opacity += (op - m.material.opacity) * .2;
      // with several metrics, values show for the hovered row or the chosen metric only, so labels never pile up
      const focusRow = hovered ? hovered.userData.i : external;
      const labelOn = metrics.length === 1 || metricOn === d.j || focusRow === d.i;
      d.val.material.opacity += ((shown && labelOn && g > .95 ? 1 : 0) - d.val.material.opacity) * .2;
      d.val.position.y = m.scale.y + .35;
    }
    if (auto) yaw += dt * .12 * Math.sin(now / 4000);
    pivot.rotation.y += (yaw - pivot.rotation.y) * .15;
    pivot.rotation.x += (pitch - pivot.rotation.x) * .15;
    renderer.render(scene, camera);
  });

  return {
    metrics,
    highlightRow(i) { external = i; },
    showMetric(j) { metricOn = j; },
  };
}
