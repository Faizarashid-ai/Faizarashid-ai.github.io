// 3D "embedding space": one point cluster per research area, drawn with Three.js.
// Drag to rotate. highlight(area) brightens one cluster and dims the rest.
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

// brighter versions of the same viridis stops, for dark backgrounds
export const DARK = { medical: "#b07ce8", vision: "#5aa8e0", multimodal: "#2ec4b6", nlp: "#8fdc5c" };

export const AREAS = {
  medical:    { color: "#440154", center: [-2.6,  0.9,  0.4], label: "Medical imaging and health" },
  vision:     { color: "#31688e", center: [ 0.2, -1.4, -1.6], label: "Computer vision" },
  multimodal: { color: "#21918c", center: [ 2.5,  1.1, -0.2], label: "Multimodal learning" },
  nlp:        { color: "#3b9c4a", center: [ 0.6,  1.6,  2.2], label: "Language and misinformation" },
};

function gaussian() {
  // Box-Muller
  const u = 1 - Math.random(), v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function dotTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.55, "rgba(255,255,255,0.9)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function createScene(canvas, { focus = null, perCluster = 520, cameraZ = 10.5, offsetX = 2.8, dark = false } = {}) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 0, cameraZ);

  const world = new THREE.Group();
  world.position.x = offsetX;
  scene.add(world);
  // inner group lets a project page rotate around its own cluster
  const inner = new THREE.Group();
  world.add(inner);
  if (focus && AREAS[focus]) inner.position.set(...AREAS[focus].center.map(v => -v));

  const sprite = dotTexture();
  const clusters = {};

  for (const [name, a] of Object.entries(AREAS)) {
    const n = perCluster;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const spread = 0.55 + Math.random() * 0.35;
      pos[i * 3]     = a.center[0] + gaussian() * spread;
      pos[i * 3 + 1] = a.center[1] + gaussian() * spread * 0.8;
      pos[i * 3 + 2] = a.center[2] + gaussian() * spread;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const col = dark ? DARK[name] : a.color;
    const mat = new THREE.PointsMaterial({
      color: new THREE.Color(col), blending: dark ? THREE.AdditiveBlending : THREE.NormalBlending, size: 0.11, map: sprite, transparent: true,
      depthWrite: false, opacity: 0.85, sizeAttenuation: true,
    });
    const points = new THREE.Points(geo, mat);
    inner.add(points);

    // a few links between near neighbours, like a k-NN graph
    const linkPos = [];
    for (let i = 0; i < 90; i++) {
      const p = Math.floor(Math.random() * n), q = Math.floor(Math.random() * n);
      const dx = pos[p*3]-pos[q*3], dy = pos[p*3+1]-pos[q*3+1], dz = pos[p*3+2]-pos[q*3+2];
      if (dx*dx + dy*dy + dz*dz < 0.6) linkPos.push(pos[p*3], pos[p*3+1], pos[p*3+2], pos[q*3], pos[q*3+1], pos[q*3+2]);
    }
    const lgeo = new THREE.BufferGeometry();
    lgeo.setAttribute("position", new THREE.Float32BufferAttribute(linkPos, 3));
    const lines = new THREE.LineSegments(lgeo, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.25 }));
    inner.add(lines);

    clusters[name] = { points, lines, target: 1 };
  }

  // drag to rotate
  let dragging = false, lastX = 0, lastY = 0, vy = reduce ? 0 : 0.0018, vx = 0;
  canvas.addEventListener("pointerdown", e => { dragging = true; lastX = e.clientX; lastY = e.clientY; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointerup", () => { dragging = false; });
  canvas.addEventListener("pointermove", e => {
    if (!dragging) return;
    vy = (e.clientX - lastX) * 0.004; vx = (e.clientY - lastY) * 0.004;
    world.rotation.y += vy; world.rotation.x = Math.max(-0.9, Math.min(0.9, world.rotation.x + vx));
    lastX = e.clientX; lastY = e.clientY;
  });

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // on narrow screens, centre the cloud and pull back a little
    world.position.x = w < 760 ? 0 : offsetX;
    camera.position.z = w < 760 ? cameraZ + 3 : cameraZ;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  function highlight(area) {
    for (const [name, c] of Object.entries(clusters)) c.target = !area || name === area ? 1 : 0.12;
  }
  highlight(focus);

  function frame() {
    if (!dragging) {
      world.rotation.y += vy;
      vy += ((reduce ? 0 : 0.0018) - vy) * 0.02; // ease back to a slow drift
    }
    for (const c of Object.values(clusters)) {
      const m = c.points.material;
      m.opacity += (0.85 * c.target - m.opacity) * 0.08;
      c.lines.material.opacity = m.opacity * 0.3;
    }
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  frame();

  return { highlight };
}
