// Live 3D cover for the AR Storybook project.
// A phone hovers over an open storybook. Its back camera really looks at the page:
// the phone screen shows a second render from that camera, with the scanning UI on top.
// When the scan finds the page, a Fox and the Grapes scene grows out of it.
// Drag to turn the scene, use "Scan again" to replay.
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const C = {
  bg: 0x090c1a, table: 0x121733, cover: 0x26306b, paper: "#f6efdf", ink: "#3a2e24",
  body: 0x1b1f2e, frame: 0x8b93ad, teal: 0x2ec4b6, star: 0xfde725,
  leaf: 0x5fbf4a, leafDark: 0x3b8f3a, grape: 0x7b3fb5, vine: 0x6b4a2b, fox: 0xe8772e, cream: 0xfff3e0,
};

// ---------- helpers ----------
if (!CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r);
    this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath();
  };
}
function roundedRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
function normalizeUV(geo, w, h) {
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5);
  uv.needsUpdate = true;
  return geo;
}
const easeOutBack = t => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const clamp01 = t => Math.max(0, Math.min(1, t));

// The printed page: this drawing is the image target the phone looks for.
function pageTexture(right) {
  const c = document.createElement("canvas"); c.width = 512; c.height = 704;
  const g = c.getContext("2d");
  g.fillStyle = C.paper; g.fillRect(0, 0, 512, 704);
  g.strokeStyle = "#d9cdb2"; g.lineWidth = 6; g.strokeRect(22, 22, 468, 660);
  g.fillStyle = C.ink;
  if (!right) {
    g.font = "700 40px Georgia, serif"; g.fillText("Chapter 4", 60, 110);
    g.font = "26px Georgia, serif";
    const lines = ["One hot afternoon a hungry", "fox walked through a", "garden. High on a vine", "hung bunches of ripe,", "purple grapes. “Just the", "thing for my thirst,”", "he said, and jumped.", "", "He jumped again and again,", "but the grapes were too", "high. At last he walked", "away, nose in the air."];
    lines.forEach((l, i) => g.fillText(l, 60, 175 + i * 38));
  } else {
    g.font = "700 38px Georgia, serif"; g.textAlign = "center";
    g.fillText("Fox and the Grapes", 256, 92);
    // vine arch
    g.strokeStyle = "#6b4a2b"; g.lineWidth = 12; g.lineCap = "round";
    g.beginPath(); g.moveTo(90, 560); g.bezierCurveTo(70, 200, 440, 200, 420, 560); g.stroke();
    // leaves
    g.fillStyle = "#5fbf4a";
    for (let i = 0; i < 26; i++) {
      const t = i / 25, x = (1 - t) ** 3 * 90 + 3 * (1 - t) ** 2 * t * 70 + 3 * (1 - t) * t * t * 440 + t ** 3 * 420;
      const y = (1 - t) ** 3 * 560 + 3 * (1 - t) ** 2 * t * 200 + 3 * (1 - t) * t * t * 200 + t ** 3 * 560;
      g.save(); g.translate(x, y); g.rotate(i * 1.3); g.beginPath(); g.ellipse(0, 0, 26, 12, 0, 0, Math.PI * 2); g.fill(); g.restore();
    }
    // grapes
    g.fillStyle = "#7b3fb5";
    [[200, 300], [300, 290], [250, 330]].forEach(([cx, cy]) => {
      for (let r = 0; r < 4; r++) for (let k = 0; k <= 3 - r; k++) { g.beginPath(); g.arc(cx - (3 - r) * 11 + k * 22, cy + r * 20, 11, 0, Math.PI * 2); g.fill(); }
    });
    // fox
    g.fillStyle = "#e8772e";
    g.beginPath(); g.ellipse(250, 560, 70, 38, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(300, 540); g.lineTo(370, 500); g.lineTo(345, 560); g.fill();
    g.beginPath(); g.moveTo(180, 520); g.lineTo(150, 470); g.lineTo(200, 500); g.fill();
    g.beginPath(); g.moveTo(160, 545); g.lineTo(175, 495); g.lineTo(190, 535); g.fill();
    // corner marks, like a real tracking target
    g.fillStyle = C.ink;
    [[40, 40], [472, 40], [40, 664], [472, 664]].forEach(([x, y]) => g.fillRect(x - 10, y - 10, 20, 20));
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function mountCover(host, { reduce = false } = {}) {
  const canvas = document.createElement("canvas");
  canvas.className = "cover3d-canvas";
  canvas.setAttribute("aria-label", "3D scene: a phone scans a printed storybook page and an animated Fox and the Grapes scene appears on it. Drag to turn it.");
  canvas.setAttribute("role", "img");
  host.appendChild(canvas);

  const small = Math.min(innerWidth, innerHeight) < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !small, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));
  renderer.shadowMap.enabled = !small;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.bg);
  scene.fog = new THREE.Fog(C.bg, 12, 26);
  const camera = new THREE.PerspectiveCamera(32, 2.5, .1, 60);

  scene.add(new THREE.HemisphereLight(0xbfd4ff, 0x1a1030, .9));
  const sun = new THREE.DirectionalLight(0xfff1dd, 2.2);
  sun.position.set(3, 7, 4); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 });
  scene.add(sun);
  const rimL = new THREE.PointLight(0x5aa8e0, 14, 12); rimL.position.set(-4, 2.5, -2); scene.add(rimL);

  const world = new THREE.Group(); scene.add(world);

  // ---------- table ----------
  const table = new THREE.Mesh(new THREE.CircleGeometry(9, 64), new THREE.MeshStandardMaterial({ color: C.table, roughness: .9 }));
  table.rotation.x = -Math.PI / 2; table.receiveShadow = true; world.add(table);

  // ---------- open book (spine along z) ----------
  const book = new THREE.Group(); book.position.set(.9, 0, 0); world.add(book);
  const PW = 1.75, PL = 2.35, tilt = .07;
  const coverMat = new THREE.MeshStandardMaterial({ color: C.cover, roughness: .7 });
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xe9dfc8, roughness: .95 });
  const pages = {};
  for (const side of [-1, 1]) {
    const half = new THREE.Group(); half.rotation.z = -side * tilt; book.add(half);
    const board = new THREE.Mesh(new THREE.BoxGeometry(PW + .08, .05, PL + .12), coverMat);
    board.position.set(side * (PW / 2 + .02), .025, 0); board.castShadow = board.receiveShadow = true; half.add(board);
    const block = new THREE.Mesh(new THREE.BoxGeometry(PW, .12, PL), [edgeMat, edgeMat, new THREE.MeshStandardMaterial({ map: pageTexture(side > 0), roughness: .85 }), edgeMat, edgeMat, edgeMat]);
    block.position.set(side * (PW / 2), .11, 0); block.castShadow = block.receiveShadow = true; half.add(block);
    pages[side] = { half, block };
  }
  // anchor on the right page where the AR scene lives
  const anchor = new THREE.Group();
  anchor.position.set(PW / 2, .17, 0);
  pages[1].half.add(anchor);

  // ---------- scan visuals on the page ----------
  const scanLine = new THREE.Mesh(new THREE.PlaneGeometry(PW * .96, .05), new THREE.MeshBasicMaterial({ color: C.teal, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false }));
  scanLine.rotation.x = -Math.PI / 2; scanLine.position.y = .005; anchor.add(scanLine);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(PW * .96, .5), new THREE.MeshBasicMaterial({ color: C.teal, transparent: true, opacity: .18, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = .004; anchor.add(glow);
  const brackets = new THREE.Group(); anchor.add(brackets);
  const bMat = new THREE.LineBasicMaterial({ color: C.star, transparent: true, opacity: 0 });
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const x = sx * PW * .47, z = sz * PL * .47, L = .28;
    const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x - sx * L, .01, z), new THREE.Vector3(x, .01, z), new THREE.Vector3(x, .01, z - sz * L)]);
    brackets.add(new THREE.Line(g, bMat));
  }

  // ---------- the AR story scene that grows from the page ----------
  const story = new THREE.Group(); anchor.add(story);
  const grow = []; // {obj, delay, base}
  const std = (color, rough = .6) => new THREE.MeshStandardMaterial({ color, roughness: rough });
  const shadowed = m => { m.castShadow = true; return m; };

  // grass patch
  const grass = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(.82, .86, .06, 40), std(0x4caf50, .9)));
  grass.position.y = .03; grass.receiveShadow = true; story.add(grass); grow.push({ obj: grass, delay: 0 });

  // vine arch
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-.62, 0, .1), new THREE.Vector3(-.66, .7, .05), new THREE.Vector3(-.35, 1.22, 0),
    new THREE.Vector3(.2, 1.3, 0), new THREE.Vector3(.6, .85, .05), new THREE.Vector3(.62, 0, .1)]);
  const vine = shadowed(new THREE.Mesh(new THREE.TubeGeometry(curve, 80, .035, 8, false), std(C.vine, .8)));
  story.add(vine); grow.push({ obj: vine, delay: .15 });
  const leafGeo = new THREE.SphereGeometry(.11, 10, 6); leafGeo.scale(1, .3, .55);
  const leaves = new THREE.Group(); story.add(leaves);
  for (let i = 0; i < 34; i++) {
    const p = curve.getPoint(.06 + i / 34 * .88);
    const m = shadowed(new THREE.Mesh(leafGeo, std(i % 3 ? C.leaf : C.leafDark)));
    m.position.copy(p).add(new THREE.Vector3((Math.random() - .5) * .16, (Math.random() - .3) * .1, (Math.random() - .5) * .22));
    m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    m.userData.phase = Math.random() * 6;
    leaves.add(m); grow.push({ obj: m, delay: .3 + i * .012 });
  }
  // grape bunches hanging from the arch
  const grapeGeo = new THREE.SphereGeometry(.045, 12, 10);
  const grapeMat = new THREE.MeshStandardMaterial({ color: C.grape, roughness: .25, metalness: .05 });
  const bunches = [];
  for (const t of [.38, .5, .62]) {
    const top = curve.getPoint(t);
    const bunch = new THREE.Group(); bunch.position.copy(top); story.add(bunch);
    for (let r = 0; r < 5; r++) for (let k = 0; k < 5 - r; k++) for (let d = 0; d < 2; d++) {
      const g = shadowed(new THREE.Mesh(grapeGeo, grapeMat));
      g.position.set((k - (4 - r) / 2) * .075, -.1 - r * .07, (d - .5) * .07);
      bunch.add(g);
    }
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .1), std(C.vine)); stem.position.y = -.05; bunch.add(stem);
    bunches.push(bunch); grow.push({ obj: bunch, delay: .7 + bunches.length * .1 });
  }

  // low-poly fox
  const fox = new THREE.Group(); fox.position.set(.05, .06, .42); fox.rotation.y = -.5; story.add(fox);
  const foxMat = std(C.fox, .55), white = std(C.cream, .6), dark = std(0x2b1d14, .5);
  const body = shadowed(new THREE.Mesh(new THREE.SphereGeometry(.16, 14, 10), foxMat)); body.scale.set(1.5, .9, .85); body.position.y = .2; fox.add(body);
  const chest = shadowed(new THREE.Mesh(new THREE.SphereGeometry(.09, 10, 8), white)); chest.position.set(.17, .2, 0); fox.add(chest);
  const head = new THREE.Group(); head.position.set(.27, .36, 0); fox.add(head);
  head.add(shadowed(new THREE.Mesh(new THREE.SphereGeometry(.1, 12, 10), foxMat)));
  const snout = shadowed(new THREE.Mesh(new THREE.ConeGeometry(.06, .16, 10), white)); snout.rotation.z = -Math.PI / 2; snout.position.x = .13; snout.position.y = -.02; head.add(snout);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(.018, 8, 6), dark); nose.position.set(.21, -.02, 0); head.add(nose);
  for (const s of [-1, 1]) {
    const ear = shadowed(new THREE.Mesh(new THREE.ConeGeometry(.04, .1, 6), foxMat)); ear.position.set(-.01, .11, s * .05); head.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.014, 8, 6), dark); eye.position.set(.08, .03, s * .045); head.add(eye);
  }
  const legs = [];
  for (const [x, z] of [[.13, .07], [.13, -.07], [-.13, .07], [-.13, -.07]]) {
    const leg = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(.025, .02, .16, 6), dark)); leg.position.set(x, .08, z); fox.add(leg); legs.push(leg);
  }
  const tail = new THREE.Group(); tail.position.set(-.22, .22, 0); fox.add(tail);
  // bushy tail: thick oval reaching back from the body and up a little, white tip at the far end
  const tailBody = shadowed(new THREE.Mesh(new THREE.SphereGeometry(.07, 14, 10), foxMat));
  tailBody.scale.set(2.4, 1, 1); tailBody.position.x = -.14; tailBody.rotation.z = -.5; tail.add(tailBody);
  const tip = shadowed(new THREE.Mesh(new THREE.SphereGeometry(.055, 12, 10), white));
  tip.position.copy(new THREE.Vector3(-.15, 0, 0).applyEuler(tailBody.rotation)).add(tailBody.position); tail.add(tip);
  grow.push({ obj: fox, delay: 1.0 });

  for (const g of grow) { g.base = g.obj.scale.clone(); g.obj.scale.setScalar(1e-3); }

  // ---------- the phone ----------
  const phone = new THREE.Group(); world.add(phone);
  const PWd = .78, PH = 1.62, PD = .085;
  const shell = new THREE.ExtrudeGeometry(roundedRect(PWd, PH, .13), { depth: PD, bevelEnabled: true, bevelSize: .018, bevelThickness: .018, bevelSegments: 4, curveSegments: 12 });
  shell.translate(0, 0, -PD / 2);
  const phoneBody = new THREE.Mesh(shell, [new THREE.MeshStandardMaterial({ color: C.body, roughness: .35, metalness: .6 }), new THREE.MeshStandardMaterial({ color: C.frame, roughness: .25, metalness: .9 })]);
  phone.add(phoneBody);
  // screen: the phone camera's live view (render target) plus the scanning UI drawn on a canvas
  const RT = new THREE.WebGLRenderTarget(360, 750, { samples: renderer.capabilities.isWebGL2 && !small ? 4 : 0 });
  RT.texture.colorSpace = THREE.SRGBColorSpace;
  const SW = PWd - .05, SH = PH - .05;
  const screenGeo = normalizeUV(new THREE.ShapeGeometry(roundedRect(SW, SH, .11), 12), SW, SH);
  const screen = new THREE.Mesh(screenGeo, new THREE.MeshBasicMaterial({ map: RT.texture, toneMapped: false }));
  screen.position.z = PD / 2 + .02; phone.add(screen);
  const uiCanvas = document.createElement("canvas"); uiCanvas.width = 360; uiCanvas.height = 750;
  const uiTex = new THREE.CanvasTexture(uiCanvas); uiTex.colorSpace = THREE.SRGBColorSpace;
  const ui = new THREE.Mesh(screenGeo, new THREE.MeshBasicMaterial({ map: uiTex, transparent: true, toneMapped: false }));
  ui.position.z = PD / 2 + .021; phone.add(ui);
  const island = new THREE.Mesh(new THREE.ShapeGeometry(roundedRect(.2, .055, .027), 8), new THREE.MeshBasicMaterial({ color: 0x05060a }));
  island.position.set(0, PH / 2 - .085, PD / 2 + .022); phone.add(island);
  // camera bump on the back with lenses
  const bump = new THREE.Mesh(new THREE.ExtrudeGeometry(roundedRect(.3, .3, .07), { depth: .03, bevelEnabled: true, bevelSize: .01, bevelThickness: .01, bevelSegments: 3 }), new THREE.MeshStandardMaterial({ color: 0x232838, roughness: .3, metalness: .7 }));
  bump.rotation.y = Math.PI; bump.position.set(.18, PH / 2 - .27, -PD / 2 - .015); phone.add(bump);
  const lensMat = new THREE.MeshStandardMaterial({ color: 0x05070d, roughness: .05, metalness: .9 });
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x9aa3bd, roughness: .2, metalness: 1 });
  for (const [x, y] of [[.11, PH / 2 - .2], [.25, PH / 2 - .27], [.11, PH / 2 - .34]]) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(.052, .052, .03, 24), ringMat); ring.rotation.x = Math.PI / 2; ring.position.set(x, y, -PD / 2 - .055); phone.add(ring);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(.038, .038, .032, 24), lensMat); lens.rotation.x = Math.PI / 2; lens.position.set(x, y, -PD / 2 - .058); phone.add(lens);
  }
  // the phone's real camera, on its back, looking where the phone points
  const phoneCam = new THREE.PerspectiveCamera(48, 360 / 750, .05, 30);
  phoneCam.position.set(.11, PH / 2 - .27, -PD / 2 - .07);
  // a camera looks along its local -Z, which is the phone's back once the phone is aimed
  phone.add(phoneCam);

  // place the phone above and in front of the book, back camera aimed at the right page
  const target = new THREE.Vector3();
  function aimPhone(t) {
    const bob = reduce ? 0 : Math.sin(t * .9) * .05;
    phone.position.set(.15, 2.0 + bob, 2.75);
    anchor.getWorldPosition(target);
    world.worldToLocal(target);
    // a phone's back faces the target: point local -Z at the page
    phone.lookAt(world.localToWorld(target.clone()));
    phone.rotateY(Math.PI);
    phone.rotateZ(-.08 + (reduce ? 0 : Math.sin(t * .6) * .02));
  }

  // scan cone from the lens to the page
  const coneMat = new THREE.MeshBasicMaterial({ color: C.teal, transparent: true, opacity: .1, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
  const coneGeo = new THREE.BufferGeometry(); coneGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(12 * 3), 3));
  const cone = new THREE.Mesh(coneGeo, coneMat); world.add(cone);
  const edgeGeo = new THREE.BufferGeometry(); edgeGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(8 * 3), 3));
  const coneEdges = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color: C.teal, transparent: true, opacity: .45 })); world.add(coneEdges);
  const lensW = new THREE.Vector3(), corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  function updateCone() {
    phoneCam.getWorldPosition(lensW); world.worldToLocal(lensW);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sz], i) => {
      corners[i].set(sx * PW * .47, .01, sz * PL * .47); anchor.localToWorld(corners[i]); world.worldToLocal(corners[i]);
    });
    const p = cone.geometry.attributes.position;
    for (let i = 0; i < 4; i++) { const a = corners[i], b = corners[(i + 1) % 4]; p.setXYZ(i * 3, lensW.x, lensW.y, lensW.z); p.setXYZ(i * 3 + 1, a.x, a.y, a.z); p.setXYZ(i * 3 + 2, b.x, b.y, b.z); }
    p.needsUpdate = true;
    const e = coneEdges.geometry.attributes.position;
    for (let i = 0; i < 4; i++) { e.setXYZ(i * 2, lensW.x, lensW.y, lensW.z); e.setXYZ(i * 2 + 1, corners[i].x, corners[i].y, corners[i].z); }
    e.needsUpdate = true;
  }

  // ---------- phone screen UI ----------
  let uiState = "";
  function drawUI(state, progress) {
    const key = state + Math.floor(progress * 20);
    if (key === uiState) return; uiState = key;
    const g = uiCanvas.getContext("2d"), W = 360, H = 750;
    g.clearRect(0, 0, W, H);
    // status bar
    g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(0, 0, W, 58);
    g.fillStyle = "#fff"; g.font = "600 22px system-ui, sans-serif"; g.fillText("9:41", 26, 40);
    g.textAlign = "center"; g.font = "700 22px system-ui, sans-serif"; g.fillText("AR Stories", W / 2, 40); g.textAlign = "left";
    // viewfinder brackets
    const col = state === "found" ? "#fde725" : "#2ec4b6";
    g.strokeStyle = col; g.lineWidth = 6; g.lineCap = "round";
    const m = 46, L = 50, top = 140, bot = H - 190;
    [[m, top, 1, 1], [W - m, top, -1, 1], [m, bot, 1, -1], [W - m, bot, -1, -1]].forEach(([x, y, dx, dy]) => {
      g.beginPath(); g.moveTo(x, y + dy * L); g.lineTo(x, y); g.lineTo(x + dx * L, y); g.stroke();
    });
    // status pill
    const msg = state === "scan" ? "Scanning page" + ".".repeat(1 + Math.floor(progress * 9) % 3) : state === "found" ? "Found: Fox and the Grapes" : "Point at a page";
    g.font = "600 21px system-ui, sans-serif";
    const tw = g.measureText(msg).width + 44;
    g.fillStyle = state === "found" ? "rgba(253,231,37,.95)" : "rgba(10,14,30,.8)";
    g.beginPath(); g.roundRect((W - tw) / 2, H - 150, tw, 50, 25); g.fill();
    g.fillStyle = state === "found" ? "#14112a" : "#fff"; g.textAlign = "center"; g.fillText(msg, W / 2, H - 117); g.textAlign = "left";
    if (state === "scan") { g.fillStyle = "rgba(46,196,182,.9)"; g.fillRect(70, H - 86, (W - 140) * progress, 6); g.fillStyle = "rgba(255,255,255,.2)"; g.fillRect(70 + (W - 140) * progress, H - 86, (W - 140) * (1 - progress), 6); }
    // home bar
    g.fillStyle = "rgba(255,255,255,.8)"; g.beginPath(); g.roundRect(W / 2 - 60, H - 24, 120, 7, 4); g.fill();
    uiTex.needsUpdate = true;
  }

  // ---------- timeline ----------
  const SCAN = 3.2, GROW = 2.6;
  let t0 = performance.now() / 1000, auto = !reduce;
  function replay() { t0 = performance.now() / 1000; }


  // drag to turn
  let yaw = 0, pitch = 0, drag = null;
  canvas.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY, yaw, pitch }; canvas.setPointerCapture(e.pointerId); auto = false; });
  canvas.addEventListener("pointermove", e => {
    if (!drag) return;
    yaw = Math.max(-1.1, Math.min(1.1, drag.yaw + (e.clientX - drag.x) * .006));
    pitch = Math.max(-.15, Math.min(.35, drag.pitch + (e.clientY - drag.y) * .004));
  });
  const end = () => { drag = null; };
  canvas.addEventListener("pointerup", end); canvas.addEventListener("pointercancel", end);

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // keep book and phone in frame on narrow screens
    camera.fov = w / h < 1.6 ? 46 : 32;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host); resize();

  const camBase = new THREE.Vector3(.3, 3.1, 6.1);
  let onFail = () => {}, onReady = () => {}, frames = 0;
  renderer.setAnimationLoop(() => { try { frame(); if (++frames === 2) onReady(); } catch (e) { renderer.setAnimationLoop(null); console.warn("3D cover stopped", e); onFail(e); } });
  function frame() {
    const now = performance.now() / 1000, t = now - t0, clock = now;
    const s = reduce ? 1 : clamp01(t / SCAN);                 // scan progress
    const gT = reduce ? 99 : t - SCAN - .3;                    // time since found
    const found = reduce || t >= SCAN;

    // camera orbit (gentle drift until the user drags)
    const drift = auto ? Math.sin(clock * .15) * .18 : 0;
    world.rotation.y += ((yaw + drift) - world.rotation.y) * .08;
    camera.position.set(camBase.x, camBase.y + pitch * 6, camBase.z);
    camera.lookAt(.55, 1.0, .4);

    aimPhone(clock);
    updateCone();

    // scanning sweep along the page
    const sweepZ = (-.47 + .94 * ((s * 2.2) % 1)) * PL;
    scanLine.position.z = sweepZ; glow.position.z = sweepZ - .2;
    const scanVis = found ? Math.max(0, 1 - (t - SCAN) * 2) : 1;
    scanLine.material.opacity = .9 * scanVis; glow.material.opacity = .18 * scanVis;
    coneMat.opacity = found ? .04 : .1 + Math.sin(clock * 6) * .03;
    coneEdges.material.opacity = found ? .15 : .45;
    bMat.opacity = found ? Math.max(.25, 1 - Math.max(0, gT) * .5) : 0;

    // grow the story scene with a little bounce, staggered
    for (const g of grow) {
      const k = reduce ? 1 : easeOutBack(clamp01((gT - g.delay) / .6));
      g.obj.scale.set(g.base.x * Math.max(1e-3, k), g.base.y * Math.max(1e-3, k), g.base.z * Math.max(1e-3, k));
    }
    // idle life: leaves sway, grapes swing, the fox keeps jumping for the grapes
    if (!reduce) {
      leaves.children.forEach(l => { l.rotation.z += Math.sin(clock * 2 + l.userData.phase) * .002; });
      bunches.forEach((b, i) => { b.rotation.z = Math.sin(clock * 1.6 + i) * .12; });
      const hop = Math.max(0, Math.sin(clock * 3.2));
      fox.position.y = .06 + hop * hop * .35;
      head.rotation.z = .35 + hop * .25;
      tail.rotation.z = Math.sin(clock * 6) * .25;
      legs.forEach((l, i) => { l.rotation.z = (i < 2 ? -1 : 1) * hop * .6; });
    }

    drawUI(found ? "found" : "scan", s);

    // render the phone camera's view into the screen, without the phone, cone and UI in it
    phone.visible = false; cone.visible = false; coneEdges.visible = false;
    renderer.setRenderTarget(RT); renderer.render(scene, phoneCam); renderer.setRenderTarget(null);
    phone.visible = true; cone.visible = true; coneEdges.visible = true;
    renderer.render(scene, camera);
  }

  return { replay, set onFail(f) { onFail = f; }, set onReady(f) { onReady = f; } };
}
