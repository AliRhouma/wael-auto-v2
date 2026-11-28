// Wael Academy — shared 3D + schema components, de-minified from the published Dipôle RC lab.
// Import in every labo:  import * as C from "./comps.js";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// ---------- palette ----------
export const COL = {
  navy: 0x17497e, deep: 0x0e2440, light: 0xe5f1f8, blue: 0x4a90ce, sky: 0x8fbee0,
  ember: 0xe0682f, green: 0x2fa36b, cream: 0xf3eee1, steel: 0xd2dbe3, black: 0x1d2b2b,
  red: 0xd64545, copper: 0xb87333, tan: 0xe8d4a8,
};
export const CURRENT = 0xff7a1a;   // orange arrows = conventional current (nothing else orange!)
export const ELECTRON = 0x19d3ff;  // sky-blue balls = electrons

// ---------- primitives ----------
export const mat = (c, r = 0.5, m = 0.05, x = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...x });
export const shadow = (o) => ((o.castShadow = true), (o.receiveShadow = true), o);
export const box = (w, h, d, c, o = {}) => shadow(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c, o.r ?? 0.5, o.m ?? 0.05, o.x || {})));
export const rbox = (w, h, d, c, rad = 0.08, o = {}) => shadow(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, rad), mat(c, o.r ?? 0.45, o.m ?? 0.05, o.x || {})));
export const cyl = (rt, rb, h, c, o = {}) => shadow(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, o.seg || 32), mat(c, o.r ?? 0.4, o.m ?? 0.1, o.x || {})));
export const ball = (r, c, o = {}) => shadow(new THREE.Mesh(new THREE.SphereGeometry(r, o.seg || 20, o.seg || 14), mat(c, o.r ?? 0.4, o.m ?? 0.05, o.x || {})));

export function canvasTex(draw, w = 512, h = 256) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.userData = { c, g, w, h }; return t;
}
// flat text label lying in the scene (rotate it yourself)
export function textPlane(txt, w, h, o = {}) {
  const t = canvasTex((g, W, H) => {
    if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, W, H); }
    g.fillStyle = o.color || "#fff"; g.font = `800 ${o.size || 110}px Inter, sans-serif`;
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(txt, W / 2, H / 2 + 4);
  }, o.W || 512, o.H || 256);
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
}

// ---------- wires ----------
export function roundedPath(pts, r = 0.28) {
  const v = pts.map((p) => new THREE.Vector3(...p)), path = new THREE.CurvePath();
  let cur = v[0].clone();
  for (let i = 1; i < v.length; i++) {
    const a = v[i - 1], b = v[i];
    if (i < v.length - 1) {
      const c = v[i + 1], d1 = b.clone().sub(a), d2 = c.clone().sub(b);
      const k = Math.min(r, d1.length() / 2.2, d2.length() / 2.2);
      const p1 = b.clone().sub(d1.normalize().multiplyScalar(k)), p2 = b.clone().add(d2.normalize().multiplyScalar(k));
      if (p1.distanceTo(cur) > 1e-4) path.add(new THREE.LineCurve3(cur.clone(), p1));
      path.add(new THREE.QuadraticBezierCurve3(p1, b.clone(), p2)); cur = p2;
    } else if (b.distanceTo(cur) > 1e-4) path.add(new THREE.LineCurve3(cur.clone(), b.clone()));
  }
  return path;
}
// Edge = wire tube + electron balls (InstancedMesh). edge.set(offset) moves electrons by `offset` along the wire.
export class Edge {
  constructor(pts, { color = COL.blue, rad = 0.065, r = 0.28, gap = 0.62, eRad = 0.1 } = {}) {
    this.curve = roundedPath(pts, r); this.len = this.curve.getLength(); this.group = new THREE.Group();
    this.group.add(shadow(new THREE.Mesh(new THREE.TubeGeometry(this.curve, Math.max(30, Math.round(this.len * 14)), rad, 10, false), mat(color, 0.45, 0.1))));
    this.n = Math.max(2, Math.round(this.len / gap)); this.gap = this.len / this.n;
    this.inst = new THREE.InstancedMesh(new THREE.SphereGeometry(eRad, 12, 10),
      new THREE.MeshStandardMaterial({ color: ELECTRON, emissive: 0x00b8ff, emissiveIntensity: 1.3, roughness: 0.3 }), this.n);
    this.group.add(this.inst); this.d = new THREE.Object3D(); this.set(0);
  }
  set(offset, scale = 1) {
    const L = this.len;
    for (let i = 0; i < this.n; i++) {
      const s = (((i * this.gap - offset) % L) + L) % L;
      this.d.position.copy(this.curve.getPointAt(Math.min(0.9999, s / L))); this.d.scale.setScalar(scale);
      this.d.updateMatrix(); this.inst.setMatrixAt(i, this.d.matrix);
    }
    this.inst.instanceMatrix.needsUpdate = true;
  }
}
// orange current arrows riding on an Edge (call arrows.update(dt, sign, |i|, iMax) every frame; sign = +1 along the path, -1 against, 0 none)
const arrowGeo = new THREE.ConeGeometry(0.15, 0.42, 14);
const arrowMat = new THREE.MeshStandardMaterial({ color: CURRENT, emissive: 0xff6600, emissiveIntensity: 0.7, roughness: 0.4 });
export function currentArrows(edge, parent) {
  const n = Math.max(3, Math.round(edge.len / 1.3)), m = new THREE.InstancedMesh(arrowGeo, arrowMat, n);
  m.frustumCulled = false; parent.add(m);
  const o = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), tg = new THREE.Vector3(), q = new THREE.Quaternion();
  const s = { ph: 0, v: 0, vis: 0, sg: 1 };
  return { mesh: m, update(dt, sign, mag, max = 1) {
    const target = sign * Math.min(1, 0.25 + (mag / max) * 1.2), on = sign !== 0 && mag > 0.004 ? 1 : 0;
    s.vis += (on - s.vis) * Math.min(1, dt * 5); s.v += (target - s.v) * Math.min(1, dt * 4); if (sign) s.sg = sign;
    if (s.vis < 0.02) { m.visible = false; return; } m.visible = true;
    s.ph = (((s.ph + (s.v * 1.3 * dt) / edge.len) % 1) + 1) % 1;
    for (let k = 0; k < n; k++) {
      const u = Math.min(0.999, Math.max(0.001, (((k / n + s.ph) % 1) + 1) % 1));
      edge.curve.getPointAt(u, o.position); o.position.y += 0.2;
      edge.curve.getTangentAt(u, tg); tg.multiplyScalar(s.sg); q.setFromUnitVectors(up, tg.normalize()); o.quaternion.copy(q);
      o.scale.setScalar(Math.max(0.001, Math.min(1, u * 8, (1 - u) * 8) * s.vis)); o.updateMatrix(); m.setMatrixAt(k, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  } };
}

// ---------- TP bench components ----------
export function bench(w = 9.5, d = 17, z = -1.2) {
  const g = new THREE.Group();
  const t = shadow(new THREE.Mesh(new RoundedBoxGeometry(w, 0.5, d, 4, 0.25), mat(0xf4f7fd, 0.8, 0)));
  t.position.set(0, -0.25, z); g.add(t);
  const grid = new THREE.GridHelper(Math.max(w, d) - 0.6, Math.round(Math.max(w, d) - 0.6), 0xc5def3, 0xd9e6f4);
  grid.position.set(0, 0.005, z); g.add(grid); return g;
}
// DC generator box with live "E = … V" label: gen.userData.setE(v)
export function generator(label = "E = 6 V", color = COL.navy) {
  const g = new THREE.Group(), b = rbox(2.1, 1, 3.4, color, 0.12); b.position.y = 0.5; g.add(b);
  const lab = textPlane(label, 1.8, 0.9, { size: 120 }); lab.rotation.x = -Math.PI / 2; lab.position.set(0.15, 1.012, 0); g.add(lab);
  const knob = cyl(0.22, 0.22, 0.12, COL.steel); knob.position.set(0.55, 1.05, 1); g.add(knob);
  const p = cyl(0.14, 0.14, 0.4, COL.red); p.rotation.z = Math.PI / 2; p.position.set(-1.2, 0.75, -1.1); g.add(p);
  const n = cyl(0.14, 0.14, 0.4, COL.black); n.rotation.z = Math.PI / 2; n.position.set(-1.2, 0.75, 0.9); g.add(n);
  const tp = textPlane("+", 0.5, 0.5, { size: 200, color: "#ff6b6b" }); tp.position.set(-1.07, 1.2, -1.1); tp.rotation.x = -0.7; g.add(tp);
  const tn = textPlane("−", 0.5, 0.5, { size: 200 }); tn.position.set(-1.07, 1.2, 0.9); tn.rotation.x = -0.7; g.add(tn);
  g.userData.setE = (txt) => { const u = lab.material.map.userData; u.g.clearRect(0, 0, u.w, u.h); u.g.fillStyle = "#fff";
    u.g.font = "800 120px Inter, sans-serif"; u.g.textAlign = "center"; u.g.textBaseline = "middle"; u.g.fillText(txt, u.w / 2, u.h / 2 + 4); lab.material.map.needsUpdate = true; };
  return g;
}
export function resistor(label = "R") {
  const g = new THREE.Group(), body = cyl(0.26, 0.26, 1.5, COL.tan, { r: 0.6 }); body.rotation.x = Math.PI / 2; body.position.y = 0.4; g.add(body);
  [[-0.42, 0xb5452a], [-0.14, 0x20232a], [0.14, COL.ember], [0.5, 0xd9b24a]].forEach(([z, c]) => { const r = cyl(0.275, 0.275, 0.1, c); r.rotation.x = Math.PI / 2; r.position.set(0, 0.4, z); g.add(r); });
  [-1, 1].forEach((s) => { const l = cyl(0.05, 0.05, 0.7, COL.steel, { m: 0.8 }); l.rotation.x = Math.PI / 2; l.position.set(0, 0.4, s * 1.1); g.add(l); });
  if (label) { const t = textPlane(label, 0.9, 0.45, { size: 180, color: "#0E2440" }); t.rotation.x = -Math.PI / 2; t.position.set(0.55, 0.03, 0); g.add(t); }
  return g;
}
// transparent capacitor with + (red) / − (blue) charges on armatures A / B: cap.userData.setQ(0..1)
export function capacitor(z = 3.2) {
  const g = new THREE.Group(), base = rbox(2.4, 0.14, 2.2, COL.steel, 0.05, { m: 0.2 }); base.position.set(0, 0.07, z); g.add(base);
  const pm = mat(0xe3ebf0, 0.25, 0.85), A = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.5, 1.7), pm)), B = A.clone();
  A.position.set(-0.55, 0.95, z); B.position.set(0.55, 0.95, z); g.add(A, B);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.42, 1.62), new THREE.MeshPhysicalMaterial({ color: 0x8fbee0, transparent: true, opacity: 0.28, roughness: 0.1 }));
  glass.position.set(0, 0.95, z); g.add(glass);
  const la = textPlane("A", 0.5, 0.5, { size: 200, color: "#B84A1A" }); la.position.set(-0.55, 1.95, z); g.add(la);
  const lb = textPlane("B", 0.5, 0.5, { size: 200, color: "#17497E" }); lb.position.set(0.55, 1.95, z); g.add(lb);
  const plus = [], minus = [];
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) {
    const y = 0.38 + (i + 0.5) * (1.3 / 5), zz = z - 0.68 + (j + 0.5) * (1.36 / 4);
    const p = ball(0.09, COL.red, { x: { emissive: 0x8a1f1f, emissiveIntensity: 0.8 } }); p.position.set(-0.46, y, zz); g.add(p); plus.push(p);
    const m = ball(0.09, COL.blue, { x: { emissive: 0x1a4f8a, emissiveIntensity: 0.8 } }); m.position.set(0.46, y, zz); g.add(m); minus.push(m);
  }
  g.userData = { plus, minus, A, B, setQ(q) { const N = plus.length;
    [plus, minus].forEach((arr) => arr.forEach((s, k) => { const f = Math.max(0, Math.min(1, q * N - k)); s.visible = f > 0; s.scale.setScalar(0.2 + 0.8 * f); })); } };
  g.userData.setQ(0); return g;
}
// SPDT switch K with positions ① / ②: sw.userData.setPos(-1..1) (1 = ①, -1 = ②, 0 = open)
export function switchK() {
  const g = new THREE.Group(), b = rbox(2.6, 0.16, 1.5, COL.deep, 0.06); b.position.set(0, 0.08, -4.1); g.add(b);
  const piv = cyl(0.16, 0.2, 0.5, COL.steel, { m: 0.8 }); piv.position.set(0, 0.4, -3.6); g.add(piv);
  const lever = new THREE.Group(); lever.position.set(0, 0.55, -3.6); g.add(lever);
  const bar = box(0.22, 0.12, 1.45, COL.ember); bar.position.set(0, 0, -0.7); lever.add(bar);
  const knob = ball(0.2, COL.red); knob.position.set(0, 0.1, -1.45); lever.add(knob);
  [0.85, -0.85].forEach((x, k) => { const c = cyl(0.14, 0.14, 0.5, COL.steel, { m: 0.8 }); c.position.set(x, 0.35, -4.6); g.add(c);
    const t = textPlane(k === 0 ? "1" : "2", 0.5, 0.5, { size: 190, color: "#17497E" }); t.rotation.x = -Math.PI / 2; t.position.set(x, 0.2, -3.95); g.add(t); });
  const kl = textPlane("K", 0.7, 0.7, { size: 200, color: "#E0682F" }); kl.rotation.x = -Math.PI / 2; kl.position.set(0, 0.18, -4.55); g.add(kl);
  g.userData = { lever, setPos(v) { lever.rotation.y = -v * 0.62; } }; return g;
}
// zero-centre galvanometer / ammeter: gal.userData.set(angleRad)
export function galvanometer(letter = "G") {
  const g = new THREE.Group(), b = rbox(2.2, 0.9, 1.9, COL.deep, 0.1); b.position.y = 0.45; g.add(b);
  const tex = canvasTex((c, w, h) => {
    c.fillStyle = "#F6FAFD"; c.fillRect(0, 0, w, h); c.strokeStyle = "#17497E"; c.lineWidth = 5;
    c.beginPath(); c.arc(w / 2, h * 0.82, h * 0.62, Math.PI * 1.18, Math.PI * 1.82); c.stroke();
    for (let k = -5; k <= 5; k++) { const a = k * 0.19; c.beginPath();
      c.moveTo(w / 2 + Math.sin(a) * h * 0.62, h * 0.82 - Math.cos(a) * h * 0.62); c.lineTo(w / 2 + Math.sin(a) * h * 0.5, h * 0.82 - Math.cos(a) * h * 0.5);
      c.lineWidth = k === 0 ? 7 : 3; c.stroke(); }
    c.fillStyle = "#17497E"; c.font = "800 64px Inter"; c.textAlign = "center"; c.fillText(letter, w / 2, h * 0.5);
  }, 512, 300);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.1), new THREE.MeshBasicMaterial({ map: tex }));
  face.rotation.x = -Math.PI / 2; face.position.set(0, 0.915, 0); g.add(face);
  const needle = new THREE.Group(); needle.position.set(0, 0.93, 0.45); g.add(needle);
  const nd = box(0.05, 0.03, 0.95, COL.red); nd.position.z = -0.47; needle.add(nd); needle.add(cyl(0.07, 0.07, 0.06, COL.black));
  g.userData = { needle, set(a) { needle.rotation.y = a; } }; return g;
}
// LED: led.userData.set(0..1 brightness)
export function led(color, label) {
  const g = new THREE.Group(), base = cyl(0.3, 0.3, 0.14, COL.steel, { m: 0.5 }); base.position.y = 0.07; g.add(base);
  const dm = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.05, transparent: true, opacity: 0.9, roughness: 0.2 });
  const d1 = new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), dm); d1.position.y = 0.14; g.add(d1);
  const body = cyl(0.26, 0.26, 0.4, color, { x: { transparent: true, opacity: 0.85 } }); body.position.y = 0.34; g.add(body);
  const top = new THREE.Mesh(d1.geometry, dm); top.position.y = 0.54; g.add(top);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.rotation.x = -Math.PI / 2; halo.position.y = 0.2; g.add(halo);
  if (label) { const t = textPlane(label, 0.8, 0.5, { size: 200, color: "#0E2440" }); t.rotation.x = -Math.PI / 2; t.position.set(0, 0.02, 0.75); g.add(t); }
  g.userData = { set(v) { dm.emissiveIntensity = 0.05 + 2.6 * v; halo.material.opacity = 0.75 * v; halo.scale.setScalar(0.8 + 0.5 * v); } };
  g.userData.set(0); return g;
}
// small DC motor with fan: motor.userData.fan.rotation.y = angle
export function motor() {
  const g = new THREE.Group(), body = cyl(0.62, 0.62, 1.1, 0x9aa7b5, { m: 0.7, r: 0.35 }); body.position.y = 0.55; g.add(body);
  const cap = cyl(0.5, 0.62, 0.2, COL.deep); cap.position.y = 1.2; g.add(cap);
  const ax = cyl(0.05, 0.05, 0.5, COL.steel, { m: 0.9 }); ax.position.y = 1.45; g.add(ax);
  const fan = new THREE.Group(); fan.position.y = 1.62; g.add(fan);
  for (let k = 0; k < 3; k++) { const bl = box(1.5, 0.04, 0.34, COL.ember); bl.position.x = 0.7; bl.rotation.x = 0.25;
    const arm = new THREE.Group(); arm.rotation.y = (k * 2 * Math.PI) / 3; arm.add(bl); fan.add(arm); }
  fan.add(ball(0.14, COL.deep)); g.userData = { fan }; return g;
}
// bouncing marker cone "⬇ appareil à observer"
export function marker(color = COL.ember) {
  const g = new THREE.Group(), c = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.8, 24), mat(color, 0.4, 0.1, { emissive: color, emissiveIntensity: 0.35 }));
  c.rotation.x = Math.PI; c.position.y = 0.4; g.add(c); const s = cyl(0.12, 0.12, 0.6, color); s.position.y = 1.1; g.add(s); return g;
}

// ---------- scene boilerplate: renderer + lights + orbit camera with preset views ----------
export function makeScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9db7d0, 1.25));
  const sun = new THREE.DirectionalLight(0xffffff, 2.1); sun.position.set(6, 14, 7); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 12, bottom: -14, near: 1, far: 40 }); sun.shadow.bias = -4e-4; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbfdcff, 0.6); fill.position.set(-8, 6, -4); scene.add(fill);
  const root = new THREE.Group(); scene.add(root);
  const cur = { th: 0, ph: 0.93, rad: 20, tx: 0.3, ty: 0, tz: 0.4 }, tgt = { th: 0, ph: 0.93, rad: 20 };
  let drag = null;
  canvas.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => { if (!drag) return; tgt.th -= (e.clientX - drag.x) * 0.006;
    tgt.ph = Math.max(0.25, Math.min(1.35, tgt.ph - (e.clientY - drag.y) * 0.005)); drag = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener("pointerup", () => (drag = null));
  canvas.addEventListener("wheel", (e) => { e.preventDefault(); tgt.rad = Math.max(9, Math.min(30, tgt.rad + e.deltaY * 0.02)); }, { passive: false });
  const views = { front: [0, 0.93, 20], iso: [0.6, 0.93, 19], top: [0, 0.45, 21] };
  const setView = (v) => { [tgt.th, tgt.ph, tgt.rad] = views[v] || views.front; };
  const resize = () => { const w = canvas.clientWidth, h = canvas.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  addEventListener("resize", resize); resize();
  const update = () => { for (const k of ["th", "ph", "rad"]) cur[k] += (tgt[k] - cur[k]) * 0.12;
    camera.position.set(cur.tx + Math.sin(cur.th) * Math.sin(cur.ph) * cur.rad, Math.cos(cur.ph) * cur.rad, cur.tz + Math.cos(cur.th) * Math.sin(cur.ph) * cur.rad);
    camera.lookAt(cur.tx, cur.ty, cur.tz); renderer.render(scene, camera); };
  return { renderer, scene, camera, root, setView, update, isDragging: () => !!drag };
}

// ---------- schema SVG helpers ----------
const SVGNS = "http://www.w3.org/2000/svg";
export const INK = "#0E2440";
export function svgEl(parent, tag, attrs = {}, text) {
  const e = document.createElementNS(SVGNS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text !== undefined) e.textContent = text; parent.appendChild(e); return e;
}
export const wireSVG = (svg, d) => svgEl(svg, "path", { d, fill: "none", stroke: INK, "stroke-width": 2.6, "stroke-linecap": "round", "stroke-linejoin": "round" });
// a highlightable symbol group (class .sy, CSS in shell.html): returns {g, body, setHL(bool), onHover(cb)}
export function symbol(svg, name, x, y, w, h, viewW = 520) {
  const g = svgEl(svg, "g", { class: "sy" });
  svgEl(g, "rect", { class: "glow", x: x - 6, y: y - 6, width: w + 12, height: h + 12, rx: 12 });
  const body = svgEl(g, "g"), hit = svgEl(g, "rect", { x: x - 8, y: y - 8, width: w + 16, height: h + 16, fill: "transparent", style: "cursor:pointer" });
  const tg = svgEl(g, "g", { class: "tg" }), tw = name.length * 8.6 + 20, cx = Math.max(tw / 2 + 4, Math.min(viewW - tw / 2 - 4, x + w / 2));
  svgEl(tg, "rect", { x: cx - tw / 2, y: y - 34, width: tw, height: 22, rx: 11, fill: "#fff", stroke: "#E0682F", "stroke-width": 2.2 });
  svgEl(tg, "text", { x: cx, y: y - 19, "text-anchor": "middle", class: "pt2" }, name);
  return { g, body, hit, setHL: (on) => g.classList.toggle("hl", on) };
}
// DC generator symbol of the book (circle + vertical stroke + arrow E), NOT the battery symbol
export function svgGenerator(parent, cx, cy) {
  svgEl(parent, "circle", { cx, cy, r: 19, fill: "#fff", stroke: INK, "stroke-width": 2.6, class: "bd" });
  svgEl(parent, "line", { x1: cx, y1: cy - 19, x2: cx, y2: cy + 19, class: "bd", stroke: INK, "stroke-width": 2.6 });
  svgEl(parent, "line", { x1: cx + 33, y1: cy + 22, x2: cx + 33, y2: cy - 14, class: "bd", stroke: INK, "stroke-width": 2.8 });
  svgEl(parent, "path", { d: `M${cx + 33},${cy - 24} L${cx + 26},${cy - 10} L${cx + 40},${cy - 10} Z`, fill: INK });
  svgEl(parent, "text", { x: cx + 53, y: cy + 6, "text-anchor": "middle", class: "st" }, "E");
}
// animated current (orange ▶, offset left of path) + electrons (blue ●, opposite side, opposite direction) along an SVG path string
export function svgFlow(svg, nArrows = 44, nElec = 80) {
  const path = svgEl(svg, "path", { fill: "none", stroke: "none" }), ga = svgEl(svg, "g"), ge = svgEl(svg, "g");
  const arr = [...Array(nArrows)].map(() => svgEl(ga, "polygon", { points: "-8,-7 9,0 -8,7", fill: "#FF7A1A", stroke: "#fff", "stroke-width": 1.2, opacity: 0 }));
  const el = [...Array(nElec)].map(() => svgEl(ge, "circle", { r: 4.4, fill: "#19d3ff", stroke: "#fff", "stroke-width": 1, opacity: 0 }));
  let d0 = "", L = 1, ph = 0, a = 0;
  return { update(dt, d, mag, max = 1) {   // d = path string in the CURRENT direction ("" = no current)
    const on = d ? 1 : 0; a += ((on ? Math.min(1, 0.35 + mag / max) : 0) - a) * Math.min(1, dt * 6);
    if (d && d !== d0) { d0 = d; path.setAttribute("d", d); L = path.getTotalLength(); }
    ph += (30 + 150 * Math.min(1, mag / max)) * dt;
    const place = (s, sp, sign) => { const p = path.getPointAtLength(s), q = path.getPointAtLength(Math.min(L, s + 2));
      const dx = q.x - p.x, dy = q.y - p.y, n = Math.hypot(dx, dy) || 1; return { x: p.x + sign * (-dy / n) * 9, y: p.y + sign * (dx / n) * 9, ang: Math.atan2(dy, dx) * 57.2958 }; };
    arr.forEach((e, k) => { const s0 = k * 46; if (!on || s0 >= L) return e.setAttribute("opacity", 0);
      const p = place((s0 + ph) % L, 0, 1); e.setAttribute("transform", `translate(${p.x},${p.y}) rotate(${p.ang})`); e.setAttribute("opacity", a); });
    el.forEach((e, k) => { const s0 = k * 21; if (!on || s0 >= L) return e.setAttribute("opacity", 0);
      const p = place((((s0 - ph) % L) + L) % L, 0, -1); e.setAttribute("cx", p.x); e.setAttribute("cy", p.y); e.setAttribute("opacity", a); });
  } };
}

// ---------- floating HTML tags with declutter (no overlaps) ----------
// tags: [{name, pos:[x,y,z], dyn:bool, show:()=>bool, text:()=>string}]
export function makeTags(container, tags) {
  const els = tags.map((t) => { const d = document.createElement("div"); d.className = "tag" + (t.dyn ? " dyn" : ""); container.appendChild(d); return d; });
  const v = new THREE.Vector3();
  return { update(camera, canvas) {
    const W = canvas.clientWidth, H = canvas.clientHeight, vis = [];
    tags.forEach((t, k) => { const e = els[k];
      if (t.show && !t.show()) return (e.style.display = "none");
      v.set(...t.pos).project(camera); if (v.z > 1) return (e.style.display = "none");
      e.innerHTML = "<b>" + t.name + "</b><small>" + t.text() + "</small>"; e.style.display = "block";
      e.style.left = ((v.x + 1) / 2) * W + "px"; e.style.top = ((1 - v.y) / 2) * H + "px";
      vis.push({ e, x: parseFloat(e.style.left), y: parseFloat(e.style.top), w: e.offsetWidth, h: e.offsetHeight }); });
    for (let it = 0; it < 5; it++) { vis.sort((a, b) => b.y - a.y);
      for (let i = 0; i < vis.length; i++) for (let j = 0; j < i; j++) { const a = vis[i], b = vis[j];
        if (Math.abs(a.x - b.x) < (a.w + b.w) / 2 + 6 && b.y - b.h - a.y < 4 && a.y - a.h - b.y < 4) a.y = b.y - b.h - 8; } }
    vis.forEach((t) => (t.e.style.top = Math.max(t.h + 6, t.y) + "px"));
  } };
}

// ======================= G03 auto-induction additions =======================
// scene with per-montage views, radius adapted to narrow (mobile) aspect
export function makeScene2(canvas, views) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9db7d0, 1.25));
  const sun = new THREE.DirectionalLight(0xffffff, 2.1); sun.position.set(6, 14, 7); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 40 }); sun.shadow.bias = -4e-4; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbfdcff, 0.6); fill.position.set(-8, 6, -4); scene.add(fill);
  const root = new THREE.Group(); scene.add(root);
  const cur = { th: 0, ph: 0.9, rad: 20, tx: 0, ty: 0, tz: 0 }, tgt = { ...cur };
  let drag = null;
  canvas.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => { if (!drag) return;
    tgt.th -= (e.clientX - drag.x) * 0.006; tgt.ph = Math.max(0.2, Math.min(1.35, tgt.ph - (e.clientY - drag.y) * 0.005)); drag = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener("pointerup", () => (drag = null));
  canvas.addEventListener("wheel", (e) => { e.preventDefault(); tgt.rad = Math.max(8, Math.min(42, tgt.rad + e.deltaY * 0.02)); }, { passive: false });
  let set = "A", last = "front";
  const fit = () => { const a = camera.aspect || 1.6; return Math.max(1, Math.min(2.1, 1.55 / a)); };
  const setView = (v, s = set) => { set = s; last = v; const p = views[s][v] || views[s].front; tgt.th = p[0]; tgt.ph = p[1]; tgt.rad = p[2] * fit(); tgt.tx = p[3]; tgt.ty = p[4] || 0; tgt.tz = p[5]; };
  const resize = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  addEventListener("resize", () => { resize(); setView(last); }); resize();
  const update = () => { for (const k of ["th", "ph", "rad", "tx", "ty", "tz"]) cur[k] += (tgt[k] - cur[k]) * 0.12;
    camera.position.set(cur.tx + Math.sin(cur.th) * Math.sin(cur.ph) * cur.rad, cur.ty + Math.cos(cur.ph) * cur.rad, cur.tz + Math.cos(cur.th) * Math.sin(cur.ph) * cur.rad);
    camera.lookAt(cur.tx, cur.ty, cur.tz); renderer.render(scene, camera); };
  return { renderer, scene, camera, root, setView, update, resize, isDragging: () => !!drag };
}
function relabel(mesh, txt, o = {}) {
  const u = mesh.material.map.userData; u.g.clearRect(0, 0, u.w, u.h);
  if (o.bg) { u.g.fillStyle = o.bg; u.g.fillRect(0, 0, u.w, u.h); }
  u.g.fillStyle = o.color || "#fff"; u.g.font = `800 ${o.size || 110}px Inter, sans-serif`; u.g.textAlign = "center"; u.g.textBaseline = "middle";
  u.g.fillText(txt, u.w / 2, u.h / 2 + 4); mesh.material.map.needsUpdate = true;
}
// plain cable without electrons (probe leads)
export function cable(pts, color, rad = 0.05) {
  const c = roundedPath(pts, 0.35);
  return shadow(new THREE.Mesh(new THREE.TubeGeometry(c, Math.max(30, Math.round(c.getLength() * 12)), rad, 8, false), mat(color, 0.5, 0.05)));
}
// DC supply with + / − terminals on its FRONT face (local ±0.6, 0.6, 1.15)
export function dcSupply(label = "E = 6 V") {
  const g = new THREE.Group(), b = rbox(2.6, 1.2, 1.9, COL.navy, 0.12); b.position.y = 0.6; g.add(b);
  const lab = textPlane(label, 2.2, 0.75, { size: 120 }); lab.rotation.x = -Math.PI / 2; lab.position.set(0, 1.211, -0.25); g.add(lab);
  [[-0.6, COL.red, "+", "#ff8a8a"], [0.6, COL.black, "−", "#fff"]].forEach(([x, c, s, tc]) => {
    const p = cyl(0.15, 0.15, 0.4, c); p.rotation.x = Math.PI / 2; p.position.set(x, 0.6, 1.1); g.add(p);
    const t = textPlane(s, 0.45, 0.45, { size: 220, color: tc }); t.rotation.x = -Math.PI / 2; t.position.set(x, 1.212, 0.6); g.add(t); });
  g.userData.setE = (txt) => relabel(lab, txt, { size: 120 });
  return g;
}
// single-pole knife switch K: posts at local x = ±0.9 ; setOpen(0..1)
export function knifeSwitch() {
  const g = new THREE.Group(), b = rbox(2.3, 0.16, 0.9, COL.deep, 0.06); b.position.y = 0.08; g.add(b);
  [-0.9, 0.9].forEach((x) => { const c = cyl(0.13, 0.13, 0.42, COL.steel, { m: 0.8 }); c.position.set(x, 0.37, 0); g.add(c); });
  const lever = new THREE.Group(); lever.position.set(-0.9, 0.6, 0); g.add(lever);
  const bar = box(1.85, 0.08, 0.2, 0xc9d3dc, { m: 0.85, r: 0.3 }); bar.position.x = 0.92; lever.add(bar);
  const h = cyl(0.09, 0.09, 0.5, COL.red); h.position.set(1.75, 0.25, 0); lever.add(h);
  const kl = textPlane("K", 0.6, 0.6, { size: 200, color: "#fff" }); kl.rotation.x = -Math.PI / 2; kl.position.set(0, 0.17, 0.3); g.add(kl);
  g.userData = { setOpen(v) { lever.rotation.z = v * 0.75; } }; return g;
}
// incandescent lamp on a socket; posts at local x = ±0.6 ; set(0..1)
export function lamp(label) {
  const g = new THREE.Group(), base = rbox(1.5, 0.24, 1.0, COL.deep, 0.06); base.position.y = 0.12; g.add(base);
  [-0.6, 0.6].forEach((x) => { const c = cyl(0.1, 0.1, 0.3, COL.steel, { m: 0.8 }); c.position.set(x, 0.36, 0); g.add(c); });
  const sock = cyl(0.27, 0.3, 0.5, 0x9aa7b5, { m: 0.8, r: 0.3 }); sock.position.y = 0.5; g.add(sock);
  const gm = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.38, roughness: 0.05, emissive: 0xffc24a, emissiveIntensity: 0 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.52, 28, 20), gm); bulb.position.y = 1.18; g.add(bulb);
  const fm = new THREE.MeshStandardMaterial({ color: 0x553311, emissive: 0xffaa33, emissiveIntensity: 0 });
  const fil = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 8, 24, Math.PI), fm); fil.position.y = 1.05; g.add(fil);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex((c, w, h) => { const r = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    r.addColorStop(0, "rgba(255,236,170,1)"); r.addColorStop(0.35, "rgba(255,205,90,.55)"); r.addColorStop(1, "rgba(255,190,60,0)"); c.fillStyle = r; c.fillRect(0, 0, w, h); }, 128, 128),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  halo.position.y = 1.18; g.add(halo);
  if (label) { const t = textPlane(label, 0.9, 0.45, { size: 190, color: "#fff" }); t.rotation.x = -Math.PI / 2; t.position.set(0, 0.245, 0.3); g.add(t); }
  g.userData = { bulb, set(v) { v = Math.max(0, Math.min(1.3, v)); gm.emissiveIntensity = 2.2 * v; gm.opacity = 0.38 + 0.4 * Math.min(1, v); fm.emissiveIntensity = 3 * v;
    halo.material.opacity = Math.min(1, v); halo.scale.setScalar(0.6 + 2.6 * v); } };
  g.userData.set(0); return g;
}
// rheostat (adjustable R): posts at local x = ±1.35 ; setF(0..1) moves the slider
export function rheostat(label = "R") {
  const g = new THREE.Group(), base = rbox(3.0, 0.16, 1.0, COL.deep, 0.05); base.position.y = 0.08; g.add(base);
  const tex = canvasTex((c, w, h) => { c.fillStyle = "#b87333"; c.fillRect(0, 0, w, h); c.strokeStyle = "#6e3f12"; c.lineWidth = 3;
    for (let x = 0; x < w; x += 9) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 4, h); c.stroke(); } }, 512, 64);
  const body = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 2.3, 28), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.4 })));
  body.rotation.z = Math.PI / 2; body.position.y = 0.55; g.add(body);
  [-1.2, 1.2].forEach((x) => { const e = box(0.12, 0.8, 0.7, 0x5b6673); e.position.set(x, 0.5, 0); g.add(e); });
  const rod = cyl(0.05, 0.05, 2.4, COL.steel, { m: 0.9 }); rod.rotation.z = Math.PI / 2; rod.position.y = 1.05; g.add(rod);
  const sl = rbox(0.3, 0.32, 0.5, 0x2a3440, 0.05); sl.position.set(0, 1.0, 0); g.add(sl);
  [-1.35, 1.35].forEach((x) => { const c = cyl(0.1, 0.1, 0.3, COL.steel, { m: 0.8 }); c.position.set(x, 0.3, 0); g.add(c); });
  if (label) { const t = textPlane(label, 0.7, 0.45, { size: 190, color: "#fff" }); t.rotation.x = -Math.PI / 2; t.position.set(0, 0.165, 0.33); g.add(t); }
  g.userData = { setF(f) { sl.position.x = -1.0 + 2.0 * f; } }; return g;
}
// solenoid along x: len, dia (scene units), visible turns; lead posts at local x = ±(len/2+0.35), y 0.3 ; setCore(0..1)
export function coil({ len = 3, dia = 1.5, turns = 30, label = "", core = true } = {}) {
  const g = new THREE.Group(), y0 = dia / 2 + 0.25;
  const base = rbox(len + 1.1, 0.14, Math.max(1.2, dia + 0.5), COL.deep, 0.05); base.position.y = 0.07; g.add(base);
  [-1, 1].forEach((s) => { const st = box(0.14, y0, dia * 0.55, 0x5b6673); st.position.set(s * (len / 2 + 0.05), y0 / 2 + 0.1, 0); g.add(st);
    const p = cyl(0.1, 0.1, 0.3, COL.steel, { m: 0.8 }); p.position.set(s * (len / 2 + 0.35), 0.3, 0); g.add(p); });
  const former = cyl(dia / 2 * 0.9, dia / 2 * 0.9, len, 0xe8d4a8, { r: 0.7, x: { transparent: true, opacity: 0.55 } }); former.rotation.z = Math.PI / 2; former.position.y = y0; g.add(former);
  class Helix extends THREE.Curve { getPoint(t, v = new THREE.Vector3()) { const a = 2 * Math.PI * turns * t; return v.set(-len / 2 + len * t, y0 + (dia / 2) * Math.cos(a), (dia / 2) * Math.sin(a)); } }
  const hel = shadow(new THREE.Mesh(new THREE.TubeGeometry(new Helix(), turns * 18, Math.min(0.06, (len / turns) * 0.38), 6, false), mat(COL.copper, 0.35, 0.75)));
  g.add(hel);
  const lead = (s) => { const v = new Helix().getPoint(s < 0 ? 0 : 1); return cable([[v.x, v.y, v.z], [s * (len / 2 + 0.35), y0 * 0.7, 0], [s * (len / 2 + 0.35), 0.45, 0]], COL.copper, 0.04); };
  g.add(lead(-1), lead(1));
  let rod = null;
  if (core) { rod = cyl(dia * 0.3, dia * 0.3, len * 1.08, 0x7d868f, { m: 0.85, r: 0.35 }); rod.rotation.z = Math.PI / 2; g.add(rod); }
  if (label) { const t = textPlane(label, 1.1, 0.5, { size: 180, color: "#fff" }); t.rotation.x = -Math.PI / 2; t.position.set(0, 0.145, Math.max(0.35, dia / 2)); g.add(t); }
  g.userData = { y0, len, dia, setCore(v) { if (!rod) return; rod.position.set(0, y0 * v + dia * 0.3 * (1 - v), (1 - v) * (dia / 2 + 1.1)); } };
  g.userData.setCore(core ? 1 : 0); return g;
}
// GBF (function generator): output posts on front face at local x 0.7 (masse) / 1.3 (sortie), y .45, z 1.15
export function gbf() {
  const g = new THREE.Group(), b = rbox(3.4, 1.6, 2.0, 0xdfe6ee, 0.12); b.position.y = 0.8; g.add(b);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.7), new THREE.MeshBasicMaterial({ map: canvasTex(() => {}, 512, 180) }));
  scr.position.set(-0.55, 1.15, 1.005); g.add(scr);
  [[-1.25, 0.45], [-0.55, 0.45], [0.15, 0.45], [1.0, 1.15]].forEach(([x, y]) => { const k = cyl(0.17, 0.17, 0.14, 0x2a3440); k.rotation.x = Math.PI / 2; k.position.set(x, y, 1.05); g.add(k); });
  [[0.7, COL.black], [1.3, COL.red]].forEach(([x, c]) => { const p = cyl(0.12, 0.12, 0.35, c); p.rotation.x = Math.PI / 2; p.position.set(x, 0.45, 1.1); g.add(p); });
  const t = textPlane("GBF", 1.0, 0.45, { size: 170, color: "#17497E" }); t.rotation.x = -Math.PI / 2; t.position.set(-0.9, 1.61, 0.2); g.add(t);
  g.userData = { draw(f, amp) { const u = scr.material.map.userData, c = u.g, w = u.w, h = u.h; c.fillStyle = "#0E2440"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "#7CFFB2"; c.lineWidth = 6; c.beginPath(); for (let k = 0; k <= 4; k++) { const x = 20 + k * 32, y = k % 2 ? 40 : 140; k ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
    c.fillStyle = "#7CFFB2"; c.font = "800 70px Inter, sans-serif"; c.textAlign = "left"; c.textBaseline = "middle"; c.fillText(f, 175, 70);
    c.font = "700 40px Inter, sans-serif"; c.fillText(amp, 178, 140); scr.material.map.needsUpdate = true; } };
  return g;
}
// oscilloscope: screen texture (500x400) on the front; BNC inputs at local (0.9 Y1, 1.7 Y2, 2.5 masse ; y .5 ; z 1.3)
export function oscilloscope() {
  const g = new THREE.Group(), b = rbox(6.0, 3.3, 2.4, 0xe3dccb, 0.18); b.position.y = 1.65; g.add(b);
  const bez = rbox(3.6, 2.9, 0.1, 0x2b3440, 0.06); bez.position.set(-1.0, 1.75, 1.2); g.add(bez);
  const tex = canvasTex(() => {}, 500, 400);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 2.64), new THREE.MeshBasicMaterial({ map: tex })); scr.position.set(-1.0, 1.75, 1.26); g.add(scr);
  [[1.3, 2.7], [2.1, 2.7], [1.3, 1.85], [2.1, 1.85]].forEach(([x, y]) => { const k = cyl(0.22, 0.22, 0.16, 0x2a3440); k.rotation.x = Math.PI / 2; k.position.set(x, y, 1.25); g.add(k); });
  const inv = rbox(0.5, 0.3, 0.12, 0x5b6673, 0.04); inv.position.set(2.4, 1.15, 1.22); g.add(inv);
  const invT = textPlane("INV", 0.5, 0.25, { size: 150, color: "#0E2440" }); invT.position.set(2.4, 1.45, 1.22); g.add(invT);
  [[0.9, "Y1"], [1.7, "Y2"], [2.5, "masse"]].forEach(([x, s]) => { const p = cyl(0.14, 0.14, 0.3, x > 2 ? COL.black : 0xb8c2cc, { m: 0.8 }); p.rotation.x = Math.PI / 2; p.position.set(x, 0.5, 1.3); g.add(p);
    const t = textPlane(s, 0.7, 0.3, { size: 130, color: "#0E2440" }); t.position.set(x, 0.85, 1.21); g.add(t); });
  g.userData = { tex, inv, setInv(on) { inv.material.color.set(on ? 0x2fa36b : 0x5b6673); } };
  return g;
}
