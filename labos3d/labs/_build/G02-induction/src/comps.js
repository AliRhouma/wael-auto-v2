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
    this.curve = arguments[1]?.curve || roundedPath(pts, r); this.len = this.curve.getLength(); this.group = new THREE.Group();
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
      e.classList.toggle("act", !!(t.act && t.act())); e.innerHTML = "<b>" + t.name + "</b><small>" + t.text() + "</small>"; e.style.display = "block";
      e.style.left = ((v.x + 1) / 2) * W + "px"; e.style.top = ((1 - v.y) / 2) * H + "px";
      vis.push({ e, x: parseFloat(e.style.left), y: parseFloat(e.style.top), w: e.offsetWidth, h: e.offsetHeight }); });
    for (let it = 0; it < 5; it++) { vis.sort((a, b) => b.y - a.y);
      for (let i = 0; i < vis.length; i++) for (let j = 0; j < i; j++) { const a = vis[i], b = vis[j];
        if (Math.abs(a.x - b.x) < (a.w + b.w) / 2 + 6 && b.y - b.h - a.y < 4 && a.y - a.h - b.y < 4) a.y = b.y - b.h - 8; } }
    vis.forEach((t) => (t.e.style.top = Math.max(t.h + 6, t.y) + "px"));
  } };
}

// ================= additions G02 (induction) =================
// helix curve along x: from x0 to x1, radius r, axis (yc,zc), turns n, start angle a0, sense s (+1: phi increases along the path)
// point = (x, yc + r cos phi, zc + r sin phi); phi increasing along the path <=> magnetic moment +x for a current along the path
export function helixCurve(x0, x1, yc, zc, r, n, a0, s = 1, seg = 40) {
  const pts = [], N = Math.round(n * seg);
  for (let k = 0; k <= N; k++) { const u = k / N, ph = a0 + s * 2 * Math.PI * n * u;
    pts.push(new THREE.Vector3(x0 + (x1 - x0) * u, yc + r * Math.cos(ph), zc + r * Math.sin(ph))); }
  return new THREE.CatmullRomCurve3(pts, false, "centripetal");
}
// plain (non current-carrying) wire: probe leads of the oscilloscope
export function plainWire(pts, color = 0x333a44, rad = 0.045) {
  const c = roundedPath(pts, 0.25);
  return shadow(new THREE.Mesh(new THREE.TubeGeometry(c, Math.max(30, Math.round(c.getLength() * 10)), rad, 8, false), mat(color, 0.5, 0.1)));
}
// bar magnet along x, length L, half N (blue, book colour) at -L/2, half S (magenta) at +L/2
export function barMagnet(L = 3, w = 0.7) {
  const g = new THREE.Group();
  const n = rbox(L / 2, w, w, 0x29a3e0, 0.05, { r: 0.35, m: 0.2 }); n.position.x = -L / 4; g.add(n);
  const s = rbox(L / 2, w, w, 0xd8287a, 0.05, { r: 0.35, m: 0.2 }); s.position.x = L / 4; g.add(s);
  const tn = textPlane("N", 0.6, 0.6, { size: 210 }); tn.rotation.x = -Math.PI / 2; tn.position.set(-L / 4, w / 2 + 0.01, 0); g.add(tn);
  const ts = textPlane("S", 0.6, 0.6, { size: 210 }); ts.rotation.x = -Math.PI / 2; ts.position.set(L / 4, w / 2 + 0.01, 0); g.add(ts);
  const fn = textPlane("N", 0.55, 0.55, { size: 210 }); fn.position.set(-L / 4, 0, w / 2 + 0.01); g.add(fn);
  const fs = textPlane("S", 0.55, 0.55, { size: 210 }); fs.position.set(L / 4, 0, w / 2 + 0.01); g.add(fs);
  g.userData = { tn, ts, fn, fs }; return g;
}
// field lines of a bar magnet (two monopoles at +-a on x, N at -a), in planes rotated about x; returns a Group
export function magnetFieldLines(a = 1.2, planes = [0, Math.PI / 2], color = 0x7a4fc4, yMin = -1.7) {
  const g = new THREE.Group(), lm = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false });
  const cm = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 }), cg = new THREE.ConeGeometry(0.09, 0.26, 10);
  const F = (x, y) => { const dx1 = x + a, dx2 = x - a, r1 = Math.pow(dx1 * dx1 + y * y, 1.5), r2 = Math.pow(dx2 * dx2 + y * y, 1.5);
    return [dx1 / r1 - dx2 / r2, y / r1 - y / r2]; };
  const angs = [55, 80, 105, 135, 162, 180, 198, 225, 255, 280, 305];
  planes.forEach((rot, pi) => angs.forEach((deg) => {
    if (pi > 0 && deg === 180) return;
    const A = (deg * Math.PI) / 180; let x = -a + 0.28 * Math.cos(A), y = 0.28 * Math.sin(A); const pts = [new THREE.Vector3(x, y, 0)];
    for (let k = 0; k < 700; k++) { const [fx, fy] = F(x, y), n = Math.hypot(fx, fy) || 1; x += (0.06 * fx) / n; y += (0.06 * fy) / n;
      if (pi === 0 && y < yMin) break; if (Math.hypot(x - a, y) < 0.3 || Math.hypot(x, y) > 7.5) break; if (k % 2 === 0) pts.push(new THREE.Vector3(x, y, 0)); }
    if (pts.length < 4) return;
    const c = new THREE.CatmullRomCurve3(pts), sub = new THREE.Group(); sub.rotation.x = rot;
    sub.add(new THREE.Mesh(new THREE.TubeGeometry(c, pts.length * 2, 0.022, 6, false), lm));
    [0.3, 0.7].forEach((u) => { const cone = new THREE.Mesh(cg, cm); c.getPointAt(u, cone.position);
      const t = c.getTangentAt(u); cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), t); sub.add(cone); });
    g.add(sub);
  }));
  return g;
}
// 3D vector arrow along +x (set(len, dir) with dir = +1/-1, len 0 hides)
export function vecArrow(color) {
  const g = new THREE.Group(), m = mat(color, 0.35, 0.1, { emissive: color, emissiveIntensity: 0.35 });
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 12), m); sh.rotation.z = -Math.PI / 2; g.add(sh);
  const hd = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.4, 16), m); hd.rotation.z = -Math.PI / 2; g.add(hd);
  g.userData.set = (len, dir) => { g.visible = len > 0.05; if (!g.visible) return; g.scale.x = dir >= 0 ? 1 : -1;
    sh.scale.y = Math.max(0.01, len - 0.4); sh.position.x = (len - 0.4) / 2 - len / 2; hd.position.x = len / 2 - 0.2; };
  return g;
}
// camera-facing text sprite; vec:true draws an arrow above the letter (vector notation)
export function spriteText(txt, o = {}) {
  const W = o.W || 256, H = o.H || 128;
  const t = canvasTex(() => {}, W, H), sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false }));
  sp.renderOrder = 10; sp.scale.set(o.sx || 1.2, (o.sx || 1.2) * H / W, 1);
  sp.userData.draw = (s, col = o.color || "#0E2440", bg = o.bg) => { const u = t.userData, g = u.g; g.clearRect(0, 0, W, H);
    if (bg) { g.fillStyle = bg; g.beginPath(); g.roundRect(6, 6, W - 12, H - 12, o.round ?? 26); g.fill(); g.lineWidth = 6; g.strokeStyle = col; g.stroke(); }
    g.fillStyle = bg && o.inv ? "#fff" : col; g.font = `900 ${o.size || 80}px Inter, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(s, W / 2, H / 2 + (o.vec ? 12 : 4));
    if (o.vec) { const w = g.measureText(s).width; g.strokeStyle = col; g.lineWidth = 7; g.beginPath(); g.moveTo(W / 2 - w / 2, 22); g.lineTo(W / 2 + w / 2 + 4, 22); g.stroke();
      g.beginPath(); g.moveTo(W / 2 + w / 2 + 12, 22); g.lineTo(W / 2 + w / 2 - 4, 12); g.lineTo(W / 2 + w / 2 - 4, 32); g.fillStyle = col; g.fill(); }
    t.needsUpdate = true; };
  sp.userData.draw(txt); return sp;
}
// oscilloscope (memory scope) facing +z: osc.userData.tex (CanvasTexture 512x384) -> draw on tex.userData.g then tex.needsUpdate = true
export function oscilloscope() {
  const g = new THREE.Group(), b = rbox(3.6, 2.4, 1.7, 0xc9d3dd, 0.12, { r: 0.5 }); b.position.y = 1.2; g.add(b);
  const bez = rbox(2.3, 1.75, 0.08, 0x1d2b2b, 0.04); bez.position.set(-0.55, 1.3, 0.85); g.add(bez);
  const tex = canvasTex(() => {}, 512, 384);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.12, 1.59), new THREE.MeshBasicMaterial({ map: tex })); scr.position.set(-0.55, 1.3, 0.9); g.add(scr);
  [[1.15, 1.85], [1.15, 1.25], [1.55, 1.55], [1.15, 0.6]].forEach(([x, y]) => { const k = cyl(0.16, 0.16, 0.12, 0x1d2b2b); k.rotation.x = Math.PI / 2; k.position.set(x, y, 0.88); g.add(k); });
  [["Y1", -1.3, 0xffd23f], ["Y2", -0.3, 0x3bd16f]].forEach(([s, x, c]) => { const k = cyl(0.11, 0.11, 0.14, c); k.rotation.x = Math.PI / 2; k.position.set(x, 0.24, 0.9); g.add(k);
    const t = textPlane(s, 0.5, 0.25, { size: 150, color: "#0E2440" }); t.position.set(x + 0.42, 0.24, 0.87); g.add(t); });
  const lab = textPlane("Oscilloscope à mémoire", 2.4, 0.3, { size: 52, color: "#17497E", W: 1024, H: 128 }); lab.position.set(-0.4, 2.3, 0.87); g.add(lab);
  g.userData = { tex }; return g;
}
