// Dark home page: an interactive 3D "galaxy" of my work.
// Points fly in and settle into one cluster per research area. Each project is a
// glowing star inside its area: hover it to see the result, click it to open the page.
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { AREAS, DARK } from "./scene.js";

const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function gaussian() {
  const u = 1 - Math.random(), v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function glowTexture(soft = 0.45) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(soft, "rgba(255,255,255,0.35)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function createGalaxy(canvas, projects, { onHover, pages = "/dark/projects/" } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
  const home = new THREE.Vector3(0, 0, 11);
  camera.position.copy(home);
  const lookAt = new THREE.Vector3();
  const camTarget = home.clone();
  const lookTarget = new THREE.Vector3();

  const world = new THREE.Group();
  scene.add(world);
  const dot = glowTexture(0.5);
  const glow = glowTexture(0.25);

  // faint background stars
  {
    const n = 1400, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const r = 30 + Math.random() * 40, t = Math.random() * Math.PI * 2, f = Math.acos(2 * Math.random() - 1);
      pos.set([r * Math.sin(f) * Math.cos(t), r * Math.sin(f) * Math.sin(t), r * Math.cos(f)], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x8892b0, size: 0.12, map: dot, transparent: true, opacity: 0.5, depthWrite: false })));
  }

  // area clusters that assemble from a scattered start
  const clusters = {};
  for (const [name, a] of Object.entries(AREAS)) {
    const n = 650, start = new Float32Array(n * 3), end = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const r = 6 + Math.random() * 10, t = Math.random() * Math.PI * 2, f = Math.acos(2 * Math.random() - 1);
      start.set([r * Math.sin(f) * Math.cos(t), r * Math.sin(f) * Math.sin(t), r * Math.cos(f)], i * 3);
      const s = 0.5 + Math.random() * 0.4;
      end.set([a.center[0] + gaussian() * s, a.center[1] + gaussian() * s * 0.8, a.center[2] + gaussian() * s], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(reduce ? end.slice() : start.slice(), 3));
    const mat = new THREE.PointsMaterial({
      color: DARK[name], size: 0.1, map: dot, transparent: true, opacity: 0.9,
      depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const pts = new THREE.Points(geo, mat);
    world.add(pts);
    clusters[name] = { pts, start, end, target: 1 };
  }

  // one glowing star per project, placed inside its area cluster
  const stars = [];
  const byArea = {};
  for (const p of projects) (byArea[p.area] ||= []).push(p);
  for (const [area, list] of Object.entries(byArea)) {
    const c = AREAS[area].center;
    list.forEach((p, k) => {
      const ang = (k / list.length) * Math.PI * 2 + 0.6;
      const pos = new THREE.Vector3(c[0] + Math.cos(ang) * 0.75, c[1] + Math.sin(ang) * 0.5, c[2] + Math.sin(ang) * 0.45);
      const mat = new THREE.SpriteMaterial({ map: glow, color: new THREE.Color("#fde725"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      const s = new THREE.Sprite(mat);
      s.position.copy(pos);
      s.scale.setScalar(0.55);
      s.userData = { project: p, base: 0.55, phase: Math.random() * 6 };
      world.add(s);
      stars.push(s);
    });
  }

  // lines from the hovered star into its cluster
  const linkGeo = new THREE.BufferGeometry();
  const links = new THREE.LineSegments(linkGeo, new THREE.LineBasicMaterial({ color: 0xfde725, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending }));
  world.add(links);

  function linkStar(star) {
    if (!star) { linkGeo.setAttribute("position", new THREE.Float32BufferAttribute([], 3)); return; }
    const { end } = clusters[star.userData.project.area];
    const arr = [], sp = star.position;
    for (let i = 0; i < 26; i++) {
      const j = Math.floor(Math.random() * (end.length / 3)) * 3;
      arr.push(sp.x, sp.y, sp.z, end[j], end[j + 1], end[j + 2]);
    }
    linkGeo.setAttribute("position", new THREE.Float32BufferAttribute(arr, 3));
  }

  // pointer: parallax, drag to rotate, hover and click stars
  const ray = new THREE.Raycaster();
  const mouse = new THREE.Vector2(9, 9);
  let parallaxX = 0, parallaxY = 0, dragging = false, moved = 0, lastX = 0, rotY = 0, spin = reduce ? 0 : 0.0012;
  let hovered = null, focusArea = null, external = null;

  canvas.addEventListener("pointermove", e => {
    const r = canvas.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    parallaxX = mouse.x; parallaxY = mouse.y;
    if (dragging) { rotY += (e.clientX - lastX) * 0.005; moved += Math.abs(e.clientX - lastX); lastX = e.clientX; }
  });
  canvas.addEventListener("pointerdown", e => { dragging = true; moved = 0; lastX = e.clientX; });
  window.addEventListener("pointerup", () => { dragging = false; });
  canvas.addEventListener("pointerleave", () => { mouse.set(9, 9); });
  canvas.addEventListener("click", () => {
    if (hovered && moved < 6) window.location.href = pages + hovered.userData.project.slug + "/";
  });

  function setHover(star, clientX, clientY) {
    if (star === hovered) { if (star) onHover?.(star.userData.project, clientX, clientY); return; }
    hovered = star;
    linkStar(star);
    canvas.style.cursor = star ? "pointer" : "grab";
    onHover?.(star ? star.userData.project : null, clientX, clientY);
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    home.z = w < 760 ? 16 : 11;
    world.position.x = w < 760 ? 0 : 2.4; // keep the map clear of the name on wide screens
    if (!focusArea) camTarget.copy(home);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  const t0 = performance.now();
  let lastClient = [0, 0];
  canvas.addEventListener("pointermove", e => { lastClient = [e.clientX, e.clientY]; });

  function frame(now) {
    const t = (now - t0) / 1000;

    // assembly: points travel from the scattered start to their cluster
    const k = reduce ? 1 : Math.min(1, t / 2.4);
    const ease = 1 - Math.pow(1 - k, 3);
    if (k < 1 || frame.lastK !== 1) {
      for (const c of Object.values(clusters)) {
        const a = c.pts.geometry.attributes.position.array;
        for (let i = 0; i < a.length; i++) a[i] = c.start[i] + (c.end[i] - c.start[i]) * ease;
        c.pts.geometry.attributes.position.needsUpdate = true;
      }
      frame.lastK = k;
    }

    if (!dragging && !focusArea) rotY += spin;
    world.rotation.y += (rotY + parallaxX * 0.25 - world.rotation.y) * 0.05;
    world.rotation.x += (-parallaxY * 0.15 - world.rotation.x) * 0.05;

    camera.position.lerp(camTarget, 0.05);
    lookAt.lerp(lookTarget, 0.05);
    camera.lookAt(lookAt);

    for (const [name, c] of Object.entries(clusters)) {
      c.target = !focusArea || focusArea === name ? 1 : 0.15;
      c.pts.material.opacity += (0.9 * c.target - c.pts.material.opacity) * 0.08;
    }
    for (const s of stars) {
      const on = s === hovered;
      const dim = focusArea && s.userData.project.area !== focusArea;
      const target = (on ? 1.15 : s.userData.base) * (1 + 0.12 * Math.sin(t * 2 + s.userData.phase));
      s.scale.setScalar(s.scale.x + (target - s.scale.x) * 0.15);
      s.material.opacity += ((dim ? 0.15 : 1) - s.material.opacity) * 0.1;
    }

    if (k >= 1) {
      ray.setFromCamera(mouse, camera);
      const hit = ray.intersectObjects(stars, false)[0];
      if (hit) setHover(hit.object, lastClient[0], lastClient[1]);
      else if (hovered !== external) { hovered = external; linkStar(external); canvas.style.cursor = "grab"; onHover?.(null); }
    }

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return {
    focus(area) {
      focusArea = area;
      if (!area) { camTarget.copy(home); lookTarget.set(0, 0, 0); return; }
      const c = new THREE.Vector3(...AREAS[area].center).applyEuler(world.rotation).add(world.position);
      lookTarget.copy(c);
      camTarget.copy(c).add(new THREE.Vector3(0, 0.4, 5.2));
    },
    highlightProject(slug) {
      external = stars.find(x => x.userData.project.slug === slug) || null;
    },
  };
}
