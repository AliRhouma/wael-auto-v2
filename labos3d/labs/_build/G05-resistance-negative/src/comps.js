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
export function makeScene(canvas, opt = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9db7d0, 1.25));
  const sun = new THREE.DirectionalLight(0xffffff, 2.1); sun.position.set(6, 14, 7); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 12, bottom: -14, near: 1, far: 40 }); sun.shadow.bias = -4e-4; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbfdcff, 0.6); fill.position.set(-8, 6, -4); scene.add(fill);
  const root = new THREE.Group(); scene.add(root);
  const V0 = (opt.views && opt.views.front) || [0, 0.93, 20], T0 = opt.target || [0.3, 0, 0.4];
  const cur = { th: V0[0], ph: V0[1], rad: V0[2], tx: T0[0], ty: T0[1], tz: T0[2] }, tgt = { th: V0[0], ph: V0[1], rad: V0[2] };
  let drag = null;
  canvas.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => { if (!drag) return; tgt.th -= (e.clientX - drag.x) * 0.006;
    tgt.ph = Math.max(0.25, Math.min(1.35, tgt.ph - (e.clientY - drag.y) * 0.005)); drag = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener("pointerup", () => (drag = null));
  canvas.addEventListener("wheel", (e) => { e.preventDefault(); tgt.rad = Math.max(9, Math.min(opt.maxRad || 30, tgt.rad + e.deltaY * 0.02)); }, { passive: false });
  const views = opt.views || { front: [0, 0.93, 20], iso: [0.6, 0.93, 19], top: [0, 0.45, 21] };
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

// =====================================================================
// ---------- G05 additions: AO board, ±15 V supply, GBF, oscilloscope, K, coil, decade box ----------
// =====================================================================
// live canvas plane: p = livePlane(w,h,W,H); p.userData.draw((g,W,H)=>{...}) redraws
export function livePlane(w, h, W = 512, H = 256, basic = true) {
  const t = canvasTex(() => {}, W, H);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic ? new THREE.MeshBasicMaterial({ map: t }) : mat(0xffffff, 0.4, 0, { map: t }));
  m.userData.draw = (fn) => { const u = t.userData; u.g.clearRect(0, 0, u.w, u.h); fn(u.g, u.w, u.h); t.needsUpdate = true; };
  return m;
}
// plain cable (no electrons): supply leads, probe cables
export function cable(pts, color, rad = 0.05, r = 0.25) {
  const c = roundedPath(pts, r);
  return shadow(new THREE.Mesh(new THREE.TubeGeometry(c, Math.max(24, Math.round(c.getLength() * 12)), rad, 8, false), mat(color, 0.5, 0.05)));
}
// banana / BNC terminal post
export function post(color, h = 0.35) {
  const g = new THREE.Group(), b = cyl(0.13, 0.15, h, color, { r: 0.35 }); b.position.y = h / 2; g.add(b);
  const t = cyl(0.07, 0.07, 0.12, COL.steel, { m: 0.9 }); t.position.y = h + 0.06; g.add(t); return g;
}
// knife switch K (single pole): terminals at local x = ±0.7 (y 0.4). k.userData.set(0 open .. 1 closed)
export function knifeSwitch() {
  const g = new THREE.Group(), b = rbox(2.0, 0.16, 0.9, COL.deep, 0.06); b.position.y = 0.08; g.add(b);
  [-0.7, 0.7].forEach((x) => { const p = cyl(0.12, 0.12, 0.42, COL.steel, { m: 0.8 }); p.position.set(x, 0.36, 0); g.add(p); });
  const lever = new THREE.Group(); lever.position.set(-0.7, 0.55, 0); g.add(lever);
  const bar = box(1.4, 0.07, 0.16, COL.steel, { m: 0.85, r: 0.25 }); bar.position.x = 0.7; lever.add(bar);
  const knob = cyl(0.1, 0.1, 0.45, COL.red); knob.position.set(1.25, 0.25, 0); lever.add(knob);
  const kl = textPlane("K", 0.55, 0.55, { size: 200, color: "#17497E" }); kl.rotation.x = -Math.PI / 2; kl.position.set(0, 0.17, 0.32); g.add(kl);
  g.userData = { set(v) { lever.rotation.z = (1 - v) * 0.95; } }; g.userData.set(0); return g;
}
// low-frequency generator (GBF): display on top, outputs on its +x side at local (1.2, 0.55, 0.9) [COM, black] and (1.2, 0.55, -0.9) [OUT, red]
export function gbf() {
  const g = new THREE.Group(), b = rbox(2.2, 1.3, 3.0, 0xdfe7ee, 0.12); b.position.y = 0.65; g.add(b);
  const top = rbox(2.0, 0.06, 2.8, COL.navy, 0.03); top.position.y = 1.31; g.add(top);
  const disp = livePlane(1.75, 1.55, 512, 452); disp.rotation.x = -Math.PI / 2; disp.position.set(-0.05, 1.35, -0.4); g.add(disp);
  const kn = cyl(0.2, 0.2, 0.14, COL.steel, { m: 0.6 }); kn.position.set(-0.45, 1.38, 0.95); g.add(kn);
  const kn2 = cyl(0.2, 0.2, 0.14, COL.steel, { m: 0.6 }); kn2.position.set(0.25, 1.38, 0.95); g.add(kn2);
  const name = textPlane("GBF", 0.9, 0.42, { size: 170, color: "#ffffff" }); name.rotation.x = -Math.PI / 2; name.position.set(-0.1, 1.35, 1.25); g.add(name);
  [[0.9, COL.black], [-0.9, COL.red]].forEach(([z, c]) => { const p = cyl(0.13, 0.13, 0.35, c); p.rotation.z = Math.PI / 2; p.position.set(1.2, 0.55, z); g.add(p); });
  g.userData = { disp, show(txt1, txt2, wave = "tri") { disp.userData.draw((c, W, H) => {
    c.fillStyle = "#0b1c2e"; c.fillRect(0, 0, W, H); c.strokeStyle = "#2a5a86"; c.lineWidth = 6; c.strokeRect(6, 6, W - 12, H - 12);
    c.fillStyle = "#5EE6A0"; c.font = "800 86px Inter, sans-serif"; c.textAlign = "center"; c.fillText(txt1, W / 2, 110);
    c.fillStyle = "#8FBEE0"; c.font = "700 60px Inter, sans-serif"; c.fillText(txt2, W / 2, 190);
    c.strokeStyle = "#FFD34D"; c.lineWidth = 8; c.beginPath();
    for (let k = 0; k <= 200; k++) { const x = 40 + (W - 80) * k / 200, ph = (k / 200) * 2;
      const y = wave === "tri" ? 1 - 4 * Math.abs(((ph + 0.25) % 1) - 0.5) : Math.sin(ph * 2 * Math.PI);
      k ? c.lineTo(x, 330 - y * 80) : c.moveTo(x, 330 - y * 80); }
    c.stroke(); }); } };
  return g;
}
// symmetric supply ±15 V: terminals on front face (+z) at local x = -0.8 (+15 V), 0 (0 V), 0.8 (−15 V), y 0.5, z 1.0
export function dualSupply() {
  const g = new THREE.Group(), b = rbox(2.8, 1.2, 1.8, 0x2b3a4a, 0.12); b.position.y = 0.6; g.add(b);
  const face = livePlane(2.5, 0.5, 512, 102); face.position.set(0, 0.92, 0.905); g.add(face);
  face.userData.draw((c, W, H) => { c.fillStyle = "#0b1c2e"; c.fillRect(0, 0, W, H); c.font = "800 50px Inter, sans-serif"; c.textAlign = "center";
    c.fillStyle = "#ff8a8a"; c.fillText("+15 V", W * 0.2, 68); c.fillStyle = "#fff"; c.fillText("0", W * 0.5, 68); c.fillStyle = "#8fd0ff"; c.fillText("−15 V", W * 0.8, 68); });
  const lab = textPlane("±15 V", 1.6, 0.6, { size: 150, color: "#ffffff" }); lab.rotation.x = -Math.PI / 2; lab.position.set(0, 1.215, 0); g.add(lab);
  [[-0.8, COL.red], [0, COL.black], [0.8, 0x2f6fd6]].forEach(([x, c]) => { const p = cyl(0.12, 0.12, 0.3, c); p.rotation.x = Math.PI / 2; p.position.set(x, 0.5, 1.0); g.add(p); });
  return g;
}
// op-amp board: PCB + DIP-8 chip (TL081). Board centre at group origin, size w×d, top at y = 0.2.
// chip at local (cx, cz); userData.pad(n) -> local Vector3 of pin n pad (1..8, standard DIP numbering, notch on -x)
export function opAmpBoard(w = 6.0, d = 5.6, cx = -0.5, cz = -0.2, name = "TL081") {
  const g = new THREE.Group(), pcb = rbox(w, 0.2, d, 0x1f6f55, 0.06, { r: 0.6 }); pcb.position.y = 0.1; g.add(pcb);
  const silk = livePlane(w - 0.2, d - 0.2, 600, 560); silk.rotation.x = -Math.PI / 2; silk.position.y = 0.202; silk.material.transparent = true; g.add(silk);
  const chip = new THREE.Group(); chip.position.set(cx, 0.2, cz); g.add(chip);
  const body = rbox(1.35, 0.34, 0.8, 0x1b1d22, 0.04, { r: 0.55 }); body.position.y = 0.3; chip.add(body);
  const notch = cyl(0.09, 0.09, 0.02, 0x3b3f48); notch.position.set(-0.58, 0.475, 0); chip.add(notch);
  const dot = cyl(0.05, 0.05, 0.02, 0x8a8f99); dot.position.set(-0.48, 0.475, 0.26); chip.add(dot);
  const t = textPlane(name, 1.1, 0.4, { size: 120, color: "#e8edf2" }); t.rotation.x = -Math.PI / 2; t.position.set(0.05, 0.476, -0.02); chip.add(t);
  const xs = [-0.45, -0.15, 0.15, 0.45];
  const padPos = (n) => n <= 4 ? new THREE.Vector3(cx + xs[n - 1], 0.22, cz + 0.62) : new THREE.Vector3(cx + xs[8 - n], 0.22, cz - 0.62);
  for (let n = 1; n <= 8; n++) { const p = padPos(n), side = n <= 4 ? 1 : -1;
    const leg = box(0.1, 0.3, 0.06, COL.steel, { m: 0.9, r: 0.3 }); leg.position.set(p.x, 0.33, cz + side * 0.43); g.add(leg);
    const foot = box(0.1, 0.04, 0.2, COL.steel, { m: 0.9, r: 0.3 }); foot.position.set(p.x, 0.21, cz + side * 0.52); g.add(foot);
    const pad = cyl(0.09, 0.09, 0.02, 0xd9b24a, { m: 0.8 }); pad.position.set(p.x, 0.205, p.z); g.add(pad); }
  g.userData = { chip, body, silk, pad: padPos };
  return g;
}
// decade resistance box R' : display + 4 knobs; terminals on top at local (-0.75, 0.98, -0.5) and (0.75, 0.98, -0.5)
export function decadeBox(label = "R'") {
  const g = new THREE.Group(), b = rbox(2.4, 0.8, 1.7, 0x23374d, 0.1); b.position.y = 0.4; g.add(b);
  const disp = livePlane(1.5, 0.5, 384, 128); disp.rotation.x = -Math.PI / 2; disp.position.set(-0.25, 0.805, 0.35); g.add(disp);
  for (let k = 0; k < 4; k++) { const kn = cyl(0.12, 0.12, 0.1, COL.steel, { m: 0.6 }); kn.position.set(-0.85 + k * 0.4, 0.85, -0.05); g.add(kn); }
  const l = textPlane(label, 0.5, 0.36, { size: 170, color: "#ffffff" }); l.rotation.x = -Math.PI / 2; l.position.set(0.85, 0.805, 0.35); g.add(l);
  [-0.75, 0.75].forEach((x) => { const p = post(COL.black, 0.18); p.position.set(x, 0.8, -0.5); g.add(p); });
  g.userData = { show(txt) { disp.userData.draw((c, W, H) => { c.fillStyle = "#0b1c2e"; c.fillRect(0, 0, W, H);
    c.fillStyle = "#5EE6A0"; c.font = "800 70px Inter, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(txt, W / 2, H / 2 + 4); }); } };
  return g;
}
// coil (bobine) with axis along z, length len; leads end at local (0.75, 0.4, ±(len/2+0.35))
export function coil(len = 2.2, R = 0.62, label = "L") {
  const g = new THREE.Group(), core = cyl(R * 0.82, R * 0.82, len + 0.3, 0xcfd6dd, { r: 0.6 }); core.rotation.x = Math.PI / 2; core.position.y = R + 0.1; g.add(core);
  [-1, 1].forEach((s) => { const f = cyl(R + 0.12, R + 0.12, 0.1, COL.deep); f.rotation.x = Math.PI / 2; f.position.set(0, R + 0.1, s * (len / 2 + 0.1)); g.add(f); });
  const turns = 14, pts = [];
  for (let k = 0; k <= turns * 24; k++) { const a = (k / 24) * 2 * Math.PI, z = -len / 2 + (len * k) / (turns * 24);
    pts.push(new THREE.Vector3(Math.cos(a) * R, R + 0.1 + Math.sin(a) * R, z)); }
  const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 24, 0.06, 8, false), mat(COL.copper, 0.35, 0.6)); shadow(wire); g.add(wire);
  [-1, 1].forEach((s) => g.add(cable([[R, R + 0.1, s * len / 2], [0.75, 0.4, s * (len / 2 + 0.1)], [0.75, 0.4, s * (len / 2 + 0.35)]], COL.copper, 0.05, 0.1)));
  if (label) { const t = textPlane(label, 0.7, 0.5, { size: 190, color: "#0E2440" }); t.rotation.x = -Math.PI / 2; t.position.set(-R - 0.55, 0.02, 0); g.add(t); }
  return g;
}
// signed capacitor: like capacitor() but setQ(-1..1): q>0 → + charges on A ; q<0 → + charges on B
export function capacitorS() {
  const g = capacitor(0), d = g.userData, N = d.plus.length;
  const xA = d.plus[0].position.x, xB = d.minus[0].position.x;
  d.setQ = (q) => { const a = Math.min(1, Math.abs(q)), pos = q >= 0;
    d.plus.forEach((s, k) => { const f = Math.max(0, Math.min(1, a * N - k)); s.visible = f > 0; s.scale.setScalar(0.2 + 0.8 * f); s.position.x = pos ? xA : xB; });
    d.minus.forEach((s, k) => { const f = Math.max(0, Math.min(1, a * N - k)); s.visible = f > 0; s.scale.setScalar(0.2 + 0.8 * f); s.position.x = pos ? xB : xA; }); };
  d.setQ(0); return g;
}
// oscilloscope facing +z: screen = livePlane (screen.userData.draw); inputs CH1/CH2 at local (1.35, 0.45, 1.05) / (1.85, 0.45, 1.05)
export function oscilloscope() {
  const g = new THREE.Group(), b = rbox(4.4, 2.7, 1.8, 0x34495e, 0.14); b.position.y = 1.35; g.add(b);
  const bez = rbox(2.85, 2.15, 0.1, 0x111820, 0.05); bez.position.set(-0.6, 1.45, 0.88); g.add(bez);
  const screen = livePlane(2.65, 1.98, 640, 480); screen.position.set(-0.6, 1.45, 0.94); g.add(screen);
  for (let k = 0; k < 6; k++) { const kn = cyl(0.13, 0.13, 0.12, COL.steel, { m: 0.6 }); kn.rotation.x = Math.PI / 2; kn.position.set(1.3 + (k % 2) * 0.55, 2.3 - Math.floor(k / 2) * 0.5, 0.92); g.add(kn); }
  [[1.35, 0xf2c230, "CH1"], [1.85, 0x2fa36b, "CH2"]].forEach(([x, c, n]) => { const p = cyl(0.13, 0.13, 0.25, c); p.rotation.x = Math.PI / 2; p.position.set(x, 0.45, 0.95); g.add(p);
    const t = textPlane(n, 0.5, 0.25, { size: 110, color: "#ffffff" }); t.position.set(x, 0.78, 0.91); g.add(t); });
  const nm = textPlane("OSCILLOSCOPE", 2.0, 0.3, { size: 80, color: "#cfe3f3" }); nm.position.set(-0.6, 2.67, 0.91); g.add(nm);
  g.userData = { screen }; return g;
}
