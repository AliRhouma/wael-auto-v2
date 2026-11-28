// Wael Academy · Labo virtuel 3D · Oscillations électriques libres (RLC série) · exp. 3.1 / 3.2 / 3.3 (livre p. 80–87)
import * as THREE from "three";
import * as C from "./comps.js";

const $ = (id) => document.getElementById(id);
const fr = (x, d = 2) => (x == null || !isFinite(x) ? "—" : x.toFixed(d).replace(".", ","));

// ---------------- book values (p. 80) ----------------
const P = { E: 5, C: 0.5e-6, L: 1, r: 12.5, Ro: 100 };
const T0 = 2 * Math.PI * Math.sqrt(P.L * P.C);           // 4,443 ms
const RC_CRIT = 2 * Math.sqrt(P.L / P.C);                 // 2828 Ω (résistance totale critique)
const Rtot = () => P.Ro + P.r;
function regime(R = Rtot()) { return R < RC_CRIT * 0.985 ? "pseudo" : R > RC_CRIT * 1.015 ? "aper" : "crit"; }
const REG = { pseudo: "pseudopériodique", crit: "critique", aper: "apériodique" };
function Tpseudo(R = Rtot()) { const a = R / (2 * P.L), w0 = 1 / Math.sqrt(P.L * P.C); return a < w0 ? (2 * Math.PI) / Math.sqrt(w0 * w0 - a * a) : null; }

// ---------------- simulation state ----------------
// sens positif (Fig.3) : de K vers l'armature reliée à K (armature « haute ») → i = dq/dt, uRo = Ro·i
const S = { q: 0, i: 0, k: 0, paused: false, t: 0 };
const TAU_CH = 0.5e-3;     // charge quasi instantanée (générateur idéal + fils)
const H = 2e-6, REC = 20e-6, TMAX = 30e-3, RATE = 2e-3; // pas, échantillonnage, durée enregistrée, 2 ms simulées / s
let speed = 1, run = null, runs = [], mission = 1;

function deriv(q, i) { return [i, (-q / P.C - Rtot() * i) / P.L]; }
function stepRK(h) {
  if (S.k === 2) {
    const [a1, b1] = deriv(S.q, S.i), [a2, b2] = deriv(S.q + a1 * h / 2, S.i + b1 * h / 2),
      [a3, b3] = deriv(S.q + a2 * h / 2, S.i + b2 * h / 2), [a4, b4] = deriv(S.q + a3 * h, S.i + b3 * h);
    S.q += (h / 6) * (a1 + 2 * a2 + 2 * a3 + a4); S.i += (h / 6) * (b1 + 2 * b2 + 2 * b3 + b4);
  } else if (S.k === 1) { S.i = (P.C * P.E - S.q) / TAU_CH; S.q += S.i * h; }
  else S.i = 0;
}
// off-line run (to choose the Y2 sensitivity like a real student would)
function preview(q0) { let q = q0, i = 0, m = 0; const R = Rtot();
  for (let t = 0; t < TMAX; t += 1e-5) { const di = (-q / P.C - R * i) / P.L; i += di * 1e-5; q += i * 1e-5; m = Math.max(m, Math.abs(P.Ro * i)); } return m; }
function pickSens(max) { for (const s of [0.05, 0.1, 0.2, 0.5, 1, 2]) if (max <= 3.6 * s) return s; return 5; }

function startRun(kind) {
  run = { kind, Ro: P.Ro, R: Rtot(), t: 0, s: [], q0: S.q, flips: 0, lastSign: 0, acc: 0, done: false, col: null };
  if (kind === "dis") { run.sens2 = pickSens(preview(S.q)); run.reg = regime(); runs.push(run); if (runs.length > 5) runs.shift(); }
  rec();
}
function rec() { const uC = S.q / P.C; run.s.push([run.t, uC, P.Ro * S.i, 0.5 * P.C * uC * uC, 0.5 * P.L * S.i * S.i]); }

function simulate(dtReal) {
  if (S.paused) return;
  let tsim = dtReal * RATE * speed;
  while (tsim > 0) {
    const h = Math.min(H, tsim); stepRK(h); tsim -= h; S.t += h;
    if (run && !run.done) { run.t += h; run.acc += h;
      if (run.kind === "dis") { const sg = Math.abs(S.i) > 2e-5 ? Math.sign(S.i) : 0; if (sg && run.lastSign && sg !== run.lastSign) run.flips++; if (sg) run.lastSign = sg; }
      if (run.acc >= REC) { run.acc = 0; rec(); }
      if (run.t >= TMAX) { run.done = true; lockRo(); }
    }
  }
}
// measured pseudo-period from successive maxima of uC
function measureT(r) {
  if (!r || r.kind !== "dis") return null; const s = r.s, mx = [];
  for (let k = 1; k < s.length - 1; k++) if (s[k][1] > s[k - 1][1] && s[k][1] >= s[k + 1][1] && s[k][1] > 0.02) mx.push(s[k][0]);
  const all = [0, ...mx]; if (all.length < 2) return null;
  return (all[all.length - 1] - all[0]) / (all.length - 1);
}
function maxima(r) { const s = r.s, out = [[0, s[0][1]]]; for (let k = 1; k < s.length - 1; k++) if (s[k][1] > s[k - 1][1] && s[k][1] >= s[k + 1][1] && s[k][1] > 0.02) out.push([s[k][0], s[k][1]]); return out; }

// ---------------- 3D scene ----------------
const cv = $("cv"), sc = C.makeScene(cv), rig = new THREE.Group(); sc.root.add(rig);
const OFF = [-0.6, 0, 1.0]; rig.position.set(...OFF);
const W = (x, y, z) => [x + OFF[0], y + OFF[1], z + OFF[2]];
rig.add(C.bench(16.5, 11.5, -1.0));

const gen = C.generator("E = 5 V"); gen.position.set(-5.0, 0, -1.0); rig.add(gen);
const sw = C.switchK12(); sw.position.set(-1.5, 0, -4.1); rig.add(sw);          // pivot (-1.5,.4,-3.6), ① (-2.35,-4.6), ② (-0.65,-4.6)
const cap = C.capacitor(0); cap.position.x = -1.5; rig.add(cap);                 // plaque reliée à K à x=-2.05, autre à x=-0.95
cap.children.forEach((o) => { if (o.material && o.material.map && o.geometry.parameters && o.geometry.parameters.width === 0.5) o.visible = false; }); // hide A/B letters
const coil = C.coilSpool(2.4, 1.0, 0.62, "L = 1 H"); coil.position.set(3.4, 0, -2.8); rig.add(coil);
const rh = C.rheostat(2.3); rh.position.set(3.4, 0, 1.45); rig.add(rh);
const osc = C.oscilloscope("OSCILLOSCOPE À MÉMOIRE"); osc.position.set(6.4, 0, -1.6); osc.rotation.y = -0.55; rig.add(osc);
// masse label
const mlab = C.textPlane("M", 0.6, 0.6, { size: 200, color: "#17497E" }); mlab.rotation.x = -Math.PI / 2; mlab.position.set(-0.5, 0.02, 3.95); rig.add(mlab);
const alab = C.textPlane("A", 0.6, 0.6, { size: 200, color: "#17497E" }); alab.rotation.x = -Math.PI / 2; alab.position.set(2.8, 0.02, -0.6); rig.add(alab);

// wires (each path written in the POSITIVE direction of i)
const Y = 0.3, J = [-0.5, Y, 3.4];
const E_ = {
  g1: new C.Edge([[-6.4, 0.75, -2.1], [-6.9, 0.75, -2.1], [-6.9, Y, -2.1], [-6.9, Y, -5.4], [-2.35, Y, -5.4], [-2.35, Y, -4.85]]),
  pv: new C.Edge([[-1.5, 0.45, -3.6], [-1.5, Y, -3.0], [-2.55, Y, -3.0], [-2.55, Y, -0.5], [-2.55, 1.05, -0.5], [-2.12, 1.05, -0.5]]),
  bm: new C.Edge([[-0.88, 1.05, 0.5], [-0.5, 1.05, 0.5], [-0.5, Y, 0.5], J]),
  Jg: new C.Edge([J, [-6.9, Y, 3.4], [-6.9, Y, -0.1], [-6.9, 0.75, -0.1], [-6.4, 0.75, -0.1]]),
  jR: new C.Edge([J, [3.4, Y, 3.4], [3.4, Y, 2.75]]),
  RA: new C.Edge([[3.4, Y, 0.15], [3.4, Y, -1.2], [4.25, Y, -1.2], [4.25, 1.0, -1.2], [4.02, 1.0, -1.72]]),
  coil: new C.Edge(C.helixPts(3.4, 1.0, -1.72, -3.88, 0.62, 11), { color: C.COL.copper, rad: 0.05, r: 0.03, gap: 0.42, eRad: 0.085 }),
  c2: new C.Edge([[4.02, 1.0, -3.88], [4.25, 1.0, -4.4], [4.25, Y, -4.4], [4.25, Y, -5.4], [-0.65, Y, -5.4], [-0.65, Y, -4.85]]),
};
const LOOP1 = ["g1", "pv", "bm", "Jg"], LOOP2 = ["jR", "RA", "coil", "c2", "pv", "bm"];
const off = {}, arrows = {};
for (const k in E_) { rig.add(E_[k].group); off[k] = 0; if (k !== "coil") arrows[k] = C.currentArrows(E_[k], rig); }

// probes to the oscilloscope (Y1 = uC = u_BM, Y2 = uRo = u_AM, masse)
rig.updateMatrixWorld(true);
const bw = (k) => rig.worldToLocal(osc.localToWorld(osc.userData.bnc[k].clone()));
rig.add(C.probe(new THREE.Vector3(-2.55, Y, -1.6), bw("y1"), 0xe6b800, 2.2));
rig.add(C.probe(new THREE.Vector3(3.4, Y, -0.6), bw("y2"), C.COL.green, 1.2));
rig.add(C.probe(new THREE.Vector3(2.2, Y, 3.4), bw("gnd"), C.COL.black, 1.0));
const bounce = C.marker(); bounce.position.set(-1.5, 2.3, 0); rig.add(bounce);

// hover groups 3D ↔ schema
const parts = [
  { key: "E", obj: gen, name: "Générateur", pos: W(-5.0, 1.3, -1.0), text: () => "E = 5 V" },
  { key: "K", obj: sw, name: "Commutateur K", pos: W(-1.5, 1.0, -4.1), text: () => (S.k === 1 ? "position ①" : S.k === 2 ? "position ②" : "ouvert") },
  { key: "C", obj: cap, name: "Condensateur", pos: W(-1.5, 1.9, 0), dyn: true, text: () => "C = 0,5 µF · q = " + fr(S.q * 1e6, 2) + " µC" },
  { key: "L", obj: coil, name: "Bobine (L ; r)", pos: W(3.4, 1.85, -2.8), text: () => "L = 1 H · r = 12,5 Ω" },
  { key: "R", obj: rh, name: "Rhéostat R<sub>o</sub>", pos: W(3.4, 1.6, 1.45), dyn: true, text: () => "R<sub>o</sub> = " + fmtR(P.Ro) },
  { key: "O", obj: osc, name: mission === 3 ? "Acquisition" : "Oscilloscope", pos: W(6.4, 2.6, -1.6), text: () => (mission === 3 ? "E<sub>C</sub>, E<sub>L</sub>, E" : "Y1 : u<sub>C</sub> · Y2 : u<sub>Ro</sub>") },
];
parts[5].nameF = () => (mission === 3 ? "Console d'acquisition" : "Oscilloscope");
function fmtR(R) { return R >= 1000 ? fr(R / 1000, R % 1000 ? 2 : 0) + " kΩ" : R.toFixed(0) + " Ω"; }
const tags = C.makeTags($("tags"), parts.map((p) => ({ name: p.name, pos: p.pos, dyn: p.dyn, text: p.text })));
const tagEls = [...$("tags").children];

// ---------------- schema SVG (Fig.1 / Fig.3) ----------------
const sv = $("sv"); sv.setAttribute("viewBox", "-30 -12 540 290");
const INK = C.INK, line = (p, d, a = {}) => C.svgEl(p, "path", { d, fill: "none", stroke: INK, "stroke-width": 2.6, "stroke-linecap": "round", ...a });
const txt = (p, x, y, s, cls = "st", a = {}) => C.svgEl(p, "text", { x, y, class: cls, ...a }, s);
C.wireSVG(sv, "M20,116 V20 H150 V52"); C.wireSVG(sv, "M20,154 V250 H430 V214"); C.wireSVG(sv, "M210,52 V20 H430 V46");
C.wireSVG(sv, "M180,92 V140"); C.wireSVG(sv, "M180,152 V250"); C.wireSVG(sv, "M430,124 V146");
const sym = {};
sym.E = C.symbol(sv, "Générateur E", 0, 114, 80, 44, 510); C.svgGenerator(sym.E.body, 20, 135);
sym.K = C.symbol(sv, "Commutateur K", 136, 38, 90, 60, 510);
C.svgEl(sym.K.body, "circle", { cx: 150, cy: 52, r: 4, fill: "#fff", stroke: INK, "stroke-width": 2.2, class: "bd" });
C.svgEl(sym.K.body, "circle", { cx: 210, cy: 52, r: 4, fill: "#fff", stroke: INK, "stroke-width": 2.2, class: "bd" });
C.svgEl(sym.K.body, "circle", { cx: 180, cy: 92, r: 3.6, fill: INK });
const lever = line(sym.K.body, "M180,92 L196,60", { class: "bd" });
txt(sym.K.body, 140, 44, "1", "sv2"); txt(sym.K.body, 213, 44, "2", "sv2"); txt(sym.K.body, 196, 98, "K");
sym.C = C.symbol(sv, "Condensateur C", 150, 128, 64, 30, 510);
line(sym.C.body, "M154,140 H206", { class: "bd", "stroke-width": 3.4 }); line(sym.C.body, "M154,152 H206", { class: "bd", "stroke-width": 3.4 });
txt(sym.C.body, 128, 152, "C");
const qTop = txt(sym.C.body, 210, 136, "", "sv2"), qBot = txt(sym.C.body, 210, 168, "", "sv2");
sym.L = C.symbol(sv, "Bobine (L ; r)", 418, 44, 30, 82, 510);
line(sym.L.body, "M430,46 a10,10 0 0 1 0,20 a10,10 0 0 1 0,20 a10,10 0 0 1 0,20 a10,10 0 0 1 0,19 V125", { class: "bd" });
txt(sym.L.body, 448, 92, "(L ; r)", "st", { style: "font-size:15px" });
sym.R = C.symbol(sv, "Rhéostat Ro", 416, 146, 30, 68, 510);
C.svgEl(sym.R.body, "rect", { x: 421, y: 148, width: 18, height: 64, fill: "#fff", stroke: INK, "stroke-width": 2.6, class: "bd" });
line(sym.R.body, "M410,206 L450,156"); C.svgEl(sym.R.body, "path", { d: "M452,153 L441,158 L447,165 Z", fill: INK });
txt(sym.R.body, 455, 198, "R"); txt(sym.R.body, 467, 204, "o", "st", { style: "font-size:12px" });
// nodes, masse, Y1 / Y2, sens positif
C.svgEl(sv, "circle", { cx: 430, cy: 136, r: 3.6, fill: INK }); txt(sv, 412, 140, "A", "st", { style: "font-size:15px" });
C.svgEl(sv, "circle", { cx: 180, cy: 250, r: 3.6, fill: INK }); line(sv, "M180,250 V262 M166,262 H194 M171,267 H189 M176,272 H184");
txt(sv, 160, 246, "M", "st", { style: "font-size:15px" });
C.svgEl(sv, "circle", { cx: 180, cy: 116, r: 3.6, fill: INK }); txt(sv, 166, 121, "B", "st", { style: "font-size:15px" });
line(sv, "M180,116 H222", { stroke: "#8a6d00", "stroke-width": 2 }); C.svgEl(sv, "path", { d: "M228,116 L218,111 L218,121 Z", fill: "#8a6d00" });
txt(sv, 232, 121, "Y1", "st", { style: "font-size:15px;fill:#8a6d00" });
line(sv, "M430,136 H470", { stroke: "#1f7a4f", "stroke-width": 2 }); C.svgEl(sv, "path", { d: "M476,136 L466,131 L466,141 Z", fill: "#1f7a4f" });
txt(sv, 480, 141, "Y2", "st", { style: "font-size:15px;fill:#1f7a4f" });
line(sv, "M168,100 V126", { stroke: "#8e44ad", "stroke-width": 2 }); C.svgEl(sv, "path", { d: "M168,132 L163,122 L173,122 Z", fill: "#8e44ad" });
txt(sv, 60, 92, "sens positif de i", "st", { style: "font-size:12px;fill:#8e44ad;font-weight:800" });
const flow = C.svgFlow(sv, 40, 80);
const PATH1 = [[180, 152], [180, 250], [20, 250], [20, 20], [150, 20], [150, 52], [180, 92], [180, 140]];
const PATH2 = [[180, 152], [180, 250], [430, 250], [430, 20], [210, 20], [210, 52], [180, 92], [180, 140]];
const pstr = (pts) => "M" + pts.map((p) => p.join(",")).join(" L");
const PS = { 1: [pstr(PATH1), pstr([...PATH1].reverse())], 2: [pstr(PATH2), pstr([...PATH2].reverse())] };

// hover sync
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(); let hl3 = null, hlS = null;
function setHL(key) { parts.forEach((p, k) => { const on = p.key === key; sym[p.key] && sym[p.key].setHL(on); tagEls[k] && tagEls[k].classList.toggle("act", on); }); }
cv.addEventListener("pointermove", (e) => {
  if (sc.isDragging()) return; const r = cv.getBoundingClientRect();
  mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(mouse, sc.camera);
  const hit = ray.intersectObjects(parts.map((p) => p.obj), true)[0]; let key = null;
  if (hit) { let o = hit.object; while (o && !parts.find((p) => p.obj === o)) o = o.parent; key = o ? parts.find((p) => p.obj === o).key : null; }
  if (key !== hl3) { hl3 = key; setHL(hl3 || hlS); }
});
cv.addEventListener("pointerleave", () => { hl3 = null; setHL(hlS); });
for (const k in sym) { sym[k].g.addEventListener("pointerenter", () => { hlS = k; setHL(k); }); sym[k].g.addEventListener("pointerleave", () => { hlS = null; setHL(hl3); }); }

// ---------------- oscilloscope screen + live graph ----------------
const SCOPE = { tdiv: 2e-3, v1: 2 }; // 2 ms/div, Y1 : 2 V/div
function drawScope() {
  const t = osc.userData.tex, g = t.userData.g, w = t.userData.w, h = t.userData.h;
  g.fillStyle = "#0b5fa5"; g.fillRect(0, 0, w, h);
  const x0 = 20, y0 = 34, gw = w - 40, gh = h - 58;
  g.strokeStyle = "rgba(255,255,255,.28)"; g.lineWidth = 1.2;
  for (let k = 0; k <= 10; k++) { g.beginPath(); g.moveTo(x0 + (gw * k) / 10, y0); g.lineTo(x0 + (gw * k) / 10, y0 + gh); g.stroke(); }
  for (let k = 0; k <= 8; k++) { g.beginPath(); g.moveTo(x0, y0 + (gh * k) / 8); g.lineTo(x0 + gw, y0 + (gh * k) / 8); g.stroke(); }
  g.strokeStyle = "rgba(255,255,255,.6)"; g.beginPath(); g.moveTo(x0, y0 + gh / 2); g.lineTo(x0 + gw, y0 + gh / 2); g.stroke();
  g.font = "700 22px Inter, sans-serif"; g.fillStyle = "#fff";
  const r = run;
  if (mission === 3) {
    g.fillText("En (µJ) · 2 ms/div · 1 µJ/div", x0, 25);
    if (r) { const yE = (v) => y0 + gh - (v * 1e6 / 8) * gh; // 8 div = 8 µJ
      [[3, "#ffffff"], [4, "#ff7ad9"]].forEach(([c, col]) => { g.strokeStyle = col; g.lineWidth = 3; g.beginPath();
        r.s.forEach((p, k) => { const x = x0 + (p[0] / (10 * SCOPE.tdiv)) * gw; if (x > x0 + gw) return; k ? g.lineTo(x, yE(p[c])) : g.moveTo(x, yE(p[c])); }); g.stroke(); });
      g.strokeStyle = "#7ff0ff"; g.lineWidth = 3.5; g.beginPath();
      r.s.forEach((p, k) => { const x = x0 + (p[0] / (10 * SCOPE.tdiv)) * gw; if (x > x0 + gw) return; k ? g.lineTo(x, yE(p[3] + p[4])) : g.moveTo(x, yE(p[3] + p[4])); }); g.stroke(); }
  } else {
    const s2 = r && r.sens2 ? r.sens2 : 0.2;
    g.fillText("Y1 : 2 V/div   Y2 : " + fr(s2, s2 < 0.1 ? 2 : 1) + " V/div   2 ms/div", x0, 25);
    if (r) [[1, "#ffd84a", SCOPE.v1], [2, "#7dffb0", s2]].forEach(([c, col, sv2]) => {
      g.strokeStyle = col; g.lineWidth = 3.2; g.beginPath();
      r.s.forEach((p, k) => { const x = x0 + (p[0] / (10 * SCOPE.tdiv)) * gw; if (x > x0 + gw) return;
        const y = y0 + gh / 2 - (p[c] / sv2) * (gh / 8); const yy = Math.max(y0, Math.min(y0 + gh, y)); k ? g.lineTo(x, yy) : g.moveTo(x, yy); }); g.stroke(); });
  }
  t.needsUpdate = true;
}
const gcv = $("graph"), gg = gcv.getContext("2d");
function drawGraph() {
  const w = gcv.width, h = gcv.height; gg.clearRect(0, 0, w, h); gg.fillStyle = "#0b1c2e"; gg.fillRect(0, 0, w, h);
  gg.strokeStyle = "rgba(143,190,224,.18)"; gg.lineWidth = 1; for (let k = 1; k < 10; k++) { gg.beginPath(); gg.moveTo((w * k) / 10, 0); gg.lineTo((w * k) / 10, h); gg.stroke(); }
  for (let k = 1; k < 6; k++) { gg.beginPath(); gg.moveTo(0, (h * k) / 6); gg.lineTo(w, (h * k) / 6); gg.stroke(); }
  const r = run; gg.font = "700 20px Inter";
  if (!r) { gg.fillStyle = "#8FBEE0"; gg.fillText("حطّ K في ①", 14, h / 2); return; }
  const X = (t) => 8 + (t / 20e-3) * (w - 16);
  if (mission === 3) {
    const Yv = (v) => h - 10 - (v * 1e6 / 6.5) * (h - 30);
    [[3, "#4A90CE", (p) => p[3]], [4, "#ff5cc8", (p) => p[4]], [0, "#7ff0ff", (p) => p[3] + p[4]]].forEach(([_, col, f]) => { gg.strokeStyle = col; gg.lineWidth = col === "#7ff0ff" ? 3.5 : 2.5; gg.beginPath();
      r.s.forEach((p, k) => { if (p[0] > 20e-3) return; k ? gg.lineTo(X(p[0]), Yv(f(p))) : gg.moveTo(X(p[0]), Yv(f(p))); }); gg.stroke(); });
    gg.fillStyle = "#7ff0ff"; gg.fillText("E", w - 60, 24); gg.fillStyle = "#4A90CE"; gg.fillText("EC", w - 130, 24); gg.fillStyle = "#ff5cc8"; gg.fillText("EL", w - 95, 24);
  } else {
    const s2 = r.sens2 || 0.2, Yv = (v, s) => h / 2 - (v / s) * (h / 8);
    gg.strokeStyle = "rgba(255,255,255,.35)"; gg.beginPath(); gg.moveTo(0, h / 2); gg.lineTo(w, h / 2); gg.stroke();
    [[1, "#ffd84a", 1.6], [2, "#7dffb0", s2]].forEach(([c, col, s]) => { gg.strokeStyle = col; gg.lineWidth = 3; gg.beginPath();
      r.s.forEach((p, k) => { if (p[0] > 20e-3) return; k ? gg.lineTo(X(p[0]), Yv(p[c], s)) : gg.moveTo(X(p[0]), Yv(p[c], s)); }); gg.stroke(); });
    gg.fillStyle = "#ffd84a"; gg.fillText("uC", w - 105, 24); gg.fillStyle = "#7dffb0"; gg.fillText("uRo", w - 60, 24);
  }
}

// ---------------- papier millimétré ----------------
const paper = $("paper"), pg = paper.getContext("2d");
const RUNCOL = ["#17497E", "#2FA36B", "#8e44ad", "#d64545", "#0aa4d6"];
function drawPaper() {
  const w = paper.width, h = paper.height, L0 = 78, R0 = 70, T0p = 64, B0 = 64, gw = w - L0 - R0, gh = h - T0p - B0;
  pg.fillStyle = "#fffdf8"; pg.fillRect(0, 0, w, h);
  for (let x = L0; x <= L0 + gw + 0.1; x += 8) { const k = Math.round((x - L0) / 8); pg.strokeStyle = k % 10 === 0 ? "rgba(214,69,69,.55)" : k % 5 === 0 ? "rgba(214,69,69,.33)" : "rgba(214,69,69,.15)"; pg.lineWidth = 1; pg.beginPath(); pg.moveTo(x, T0p); pg.lineTo(x, T0p + gh); pg.stroke(); }
  for (let y = T0p; y <= T0p + gh + 0.1; y += 8) { const k = Math.round((y - T0p) / 8); pg.strokeStyle = k % 10 === 0 ? "rgba(214,69,69,.55)" : k % 5 === 0 ? "rgba(214,69,69,.33)" : "rgba(214,69,69,.15)"; pg.beginPath(); pg.moveTo(L0, y); pg.lineTo(L0 + gw, y); pg.stroke(); }
  const tmax = 24e-3, X = (t) => L0 + (t / tmax) * gw;
  pg.fillStyle = "#0E2440"; pg.font = "800 20px Inter, sans-serif";
  const list = mission === 2 ? runs.filter((r) => r.kind === "dis") : run && run.kind === "dis" ? [run] : [];
  // time axis
  pg.font = "700 15px Inter"; pg.textAlign = "center";
  for (let k = 0; k <= 12; k++) { const t = k * 2e-3; pg.fillText(String(k * 2), X(t), T0p + gh + 22); }
  pg.font = "800 17px Inter"; pg.fillText("t (ms)", L0 + gw - 30, T0p + gh + 46);
  pg.textAlign = "left";
  if (mission === 3) {
    const Ymax = 7, Yv = (v) => T0p + gh - (v / Ymax) * gh;
    pg.strokeStyle = "#0E2440"; pg.lineWidth = 2; pg.beginPath(); pg.moveTo(L0, T0p); pg.lineTo(L0, T0p + gh); pg.lineTo(L0 + gw, T0p + gh); pg.stroke();
    pg.font = "700 15px Inter"; pg.textAlign = "right"; for (let v = 0; v <= 7; v++) pg.fillText(String(v), L0 - 8, Yv(v) + 5);
    pg.textAlign = "left"; pg.font = "800 17px Inter"; pg.fillText("En (µJ)", L0 - 60, T0p - 16);
    const prev = runs.filter((r) => r.kind === "dis" && r !== run).slice(-1)[0];
    if (prev) { pg.setLineDash([8, 6]); pg.strokeStyle = "#7a8a9a"; pg.lineWidth = 2.5; pg.beginPath(); prev.s.forEach((p, k) => { if (p[0] > tmax) return; const y = Yv((p[3] + p[4]) * 1e6); k ? pg.lineTo(X(p[0]), y) : pg.moveTo(X(p[0]), y); }); pg.stroke(); pg.setLineDash([]);
      pg.fillStyle = "#5b6b7a"; pg.font = "700 14px Inter"; pg.fillText("E(t) avec Ro = " + fmtR(prev.Ro) + " (essai précédent)", L0 + gw - 330, T0p + 44); }
    if (list[0]) { const r = list[0];
      [["#17497E", (p) => p[3], 2.4, "E_C = ½·C·u_C²"], ["#c2186b", (p) => p[4], 2.4, "E_L = ½·L·i²"], ["#0aa4d6", (p) => p[3] + p[4], 4, "E = E_C + E_L"]].forEach(([col, f, lw, lab], j) => {
        pg.strokeStyle = col; pg.lineWidth = lw; pg.beginPath(); r.s.forEach((p, k) => { if (p[0] > tmax) return; const y = Yv(f(p) * 1e6); k ? pg.lineTo(X(p[0]), y) : pg.moveTo(X(p[0]), y); }); pg.stroke();
        pg.fillStyle = col; pg.font = "800 16px Inter"; pg.fillText(lab, L0 + gw - 200, T0p + 72 + j * 22); });
      // T/2 between the first two maxima of EC
      const m = maxima(r); if (m.length >= 2) { const y = Yv(0.3 + 0.5 * P.C * m[1][1] ** 2 * 1e6); arrowH(X(0), X(m[1][0] / 2), y, "#E0682F", "T/2"); }
      pg.fillStyle = "#0E2440"; pg.font = "800 16px Inter"; pg.fillText("Ro = " + fmtR(r.Ro) + " : E diminue (effet Joule), échange E_C ⇄ E_L", L0 + 10, T0p - 16 + 0);
    }
  } else {
    const Ymax = 6, Yv = (v) => T0p + gh / 2 - (v / Ymax) * (gh / 2);
    pg.strokeStyle = "#0E2440"; pg.lineWidth = 2; pg.beginPath(); pg.moveTo(L0, T0p); pg.lineTo(L0, T0p + gh); pg.moveTo(L0, Yv(0)); pg.lineTo(L0 + gw, Yv(0)); pg.stroke();
    pg.font = "700 15px Inter"; pg.textAlign = "right"; for (let v = -6; v <= 6; v += 2) pg.fillText(String(v), L0 - 8, Yv(v) + 5);
    pg.textAlign = "left"; pg.font = "800 17px Inter"; pg.fillText("u_C (V)", L0 - 66, T0p - 16);
    // E line
    pg.setLineDash([7, 5]); pg.strokeStyle = "#2FA36B"; pg.lineWidth = 2; pg.beginPath(); pg.moveTo(L0, Yv(P.E)); pg.lineTo(L0 + gw, Yv(P.E)); pg.stroke(); pg.setLineDash([]);
    pg.fillStyle = "#1f7a4f"; pg.font = "800 15px Inter"; pg.fillText("E = 5 V", L0 + gw - 70, Yv(P.E) - 6);
    if (mission === 1 && list[0]) { const r = list[0], s2 = r.sens2;
      // uRo on its own scale (right axis), like voie Y2
      const Yr = (v) => Yv((v / s2) * 1);
      pg.textAlign = "left"; pg.fillStyle = "#1f7a4f"; pg.font = "700 14px Inter"; for (let v = -6; v <= 6; v += 2) pg.fillText(fr(v * s2, s2 < 0.1 ? 2 : 1), L0 + gw + 6, Yv(v) + 5);
      pg.font = "800 15px Inter"; pg.fillText("u_Ro (V)", L0 + gw - 10, T0p - 16);
      // envelope
      if (r.reg === "pseudo") { const a = r.R / (2 * P.L); pg.setLineDash([4, 5]); pg.strokeStyle = "#8e44ad"; pg.lineWidth = 1.6; [1, -1].forEach((sg) => { pg.beginPath(); for (let t = 0; t <= tmax; t += 2e-4) { const y = Yv(sg * r.q0 / P.C * Math.exp(-a * t)); t ? pg.lineTo(X(t), y) : pg.moveTo(X(t), y); } pg.stroke(); }); pg.setLineDash([]); }
      pg.strokeStyle = "#1f9d55"; pg.lineWidth = 2.6; pg.beginPath(); r.s.forEach((p, k) => { if (p[0] > tmax) return; k ? pg.lineTo(X(p[0]), Yr(p[2])) : pg.moveTo(X(p[0]), Yr(p[2])); }); pg.stroke();
      pg.strokeStyle = "#17497E"; pg.lineWidth = 3.2; pg.beginPath(); r.s.forEach((p, k) => { if (p[0] > tmax) return; k ? pg.lineTo(X(p[0]), Yv(p[1])) : pg.moveTo(X(p[0]), Yv(p[1])); }); pg.stroke();
      const m = maxima(r); if (m.length >= 2) { arrowH(X(m[0][0]), X(m[1][0]), Yv(m[1][1]) - 16, "#E0682F", "T ≈ " + fr(m[1][0] * 1e3, 2) + " ms");
        pg.fillStyle = "#17497E"; pg.font = "800 15px Inter"; ["Q₀", "Q₂", "Q₄"].forEach((n, k) => { const mm = m[k]; if (mm) pg.fillText("u = " + fr(mm[1], 2) + " V", X(mm[0]) + 6, Yv(mm[1]) - 26 - (k === 1 ? 0 : 0)); }); }
      pg.fillStyle = "#17497E"; pg.font = "800 16px Inter"; pg.fillText("● u_C(t)  (voie Y1)", L0 + 10, T0p + gh - 34); pg.fillStyle = "#1f9d55"; pg.fillText("● u_Ro(t) = Ro·i  (voie Y2)", L0 + 10, T0p + gh - 12);
      bandLabel(r);
    }
    if (mission === 2) list.forEach((r, j) => { const col = RUNCOL[j % RUNCOL.length]; pg.strokeStyle = col; pg.lineWidth = 3; pg.beginPath();
      r.s.forEach((p, k) => { if (p[0] > tmax) return; k ? pg.lineTo(X(p[0]), Yv(p[1])) : pg.moveTo(X(p[0]), Yv(p[1])); }); pg.stroke();
      pg.fillStyle = col; pg.font = "800 16px Inter"; const T = measureT(r);
      pg.fillText("Ro = " + fmtR(r.Ro) + " · " + REG[r.reg] + (T && r.reg === "pseudo" ? " · T ≈ " + fr(T * 1e3, 2) + " ms" : ""), L0 + gw - 430, T0p + gh - 14 - (list.length - 1 - j) * 22); });
  }
  if (!list.length) { pg.fillStyle = "#5b6b7a"; pg.font = "800 22px Cairo, Inter"; pg.textAlign = "center"; pg.direction = "rtl"; pg.fillText("حطّ K في ① وبعد في ② باش يتخطّ المنحنى هوني", L0 + gw / 2, T0p + gh / 2 - 40); pg.direction = "ltr"; pg.textAlign = "left"; }
}
function arrowH(x1, x2, y, col, lab) {
  pg.strokeStyle = col; pg.fillStyle = col; pg.lineWidth = 2.4; pg.beginPath(); pg.moveTo(x1, y); pg.lineTo(x2, y); pg.stroke();
  [[x1, 1], [x2, -1]].forEach(([x, s]) => { pg.beginPath(); pg.moveTo(x, y); pg.lineTo(x + s * 11, y - 6); pg.lineTo(x + s * 11, y + 6); pg.fill(); });
  pg.setLineDash([3, 4]); pg.lineWidth = 1.4; [x1, x2].forEach((x) => { pg.beginPath(); pg.moveTo(x, y - 14); pg.lineTo(x, y + 40); pg.stroke(); }); pg.setLineDash([]);
  pg.font = "900 17px Inter"; pg.textAlign = "center"; pg.fillText(lab, (x1 + x2) / 2, y - 8); pg.textAlign = "left";
}
function bandLabel(r) {
  const w = paper.width; pg.fillStyle = r.reg === "pseudo" ? "rgba(224,104,47,.12)" : "rgba(47,163,107,.14)"; pg.fillRect(78, 26, w - 148, 28);
  pg.fillStyle = r.reg === "pseudo" ? "#B84A1A" : "#1f7a4f"; pg.font = "800 16px Inter";
  pg.fillText("Ro = " + fmtR(r.Ro) + "  →  R = Ro + r = " + fr(r.R, 1) + " Ω  ·  régime " + REG[r.reg] + (r.reg === "pseudo" ? " : oscillations libres amorties" : " : retour à l'équilibre sans oscillation"), 90, 46);
}

// ---------------- missions ----------------
const CHIPS = { "3.1": 1, "3.2": 2, "3.3": 3 };
const flags = {};
function resetFlags() { Object.assign(flags, { stopped: false, q1: false, q2: false, q3: false, sheet: false, mes: false }); }
const disRun = (pred, tmin = 14e-3) => runs.some((r) => r.kind === "dis" && r.q0 > 0.9 * P.C * P.E && r.t >= tmin && pred(r));
const STEPS = {
  1: [
    ["حطّ K في الوضعية <b>①</b>: le condensateur يتشحن. شوف الشاشة: <m>u<sub>C</sub> = E = 5 V</m> (خط أفقي).", () => S.k === 1 && S.q > 0.98 * P.C * P.E, '[data-k="1"]'],
    ["بـ <m>R<sub>o</sub> = 100 Ω</m>، عدّي K للوضعية <b>②</b>: le condensateur يتفرّغ في la bobine.", () => S.k === 2 && run && run.kind === "dis" && Math.abs(run.Ro - 100) <= 25 && run.q0 > 0.9 * P.C * P.E, '[data-k="2"]'],
    ["تبّع الأسهم البرتقالية: التيار <b>يبدّل الاتجاه</b> (i موجب، i سالب…). استنّى زوز تبديلات على الأقل.", () => run && run.kind === "dis" && run.flips >= 2, null],
    ["اقرا <m>T</m> بين زوز maximums متتاليين (المنحنى ولا تبويب <b>القياسات</b>) واكتبو هوني:<div class='quiz' data-q='q1'><input id='in_q1' type='number' step='0.01' placeholder='T (ms)' inputmode='decimal'><button class='qb' data-chk='q1'>تثبّت</button><span id='fb_q1' class='fb'></span></div>", () => flags.q1, "#in_q1"],
    ["كليكي على <b>■ وقّف</b> باش تشوف la conclusion.", () => flags.stopped, "#stp"],
  ],
  2: [
    ["<m>R<sub>o</sub> = 100 Ω</m>: اشحن (①) وبعد فرّغ (②). استنّى لين يتسجّل المنحنى (Fig.6a).", () => disRun((r) => r.Ro <= 150), '[data-k="1"]'],
    ["كليكي ↺، حطّ <m>R<sub>o</sub> = 500 Ω</m> ولا <m>1 kΩ</m> وعاود (Fig.6b-c).", () => disRun((r) => r.Ro >= 400 && r.Ro <= 1200), "#sR"],
    ["عاود بـ <m>R<sub>o</sub> = 3 kΩ</m> ولا أكثر (Fig.6d-f): شوف شنوّة تبدّل.", () => disRun((r) => r.Ro >= 2900), "#sR"],
    ["اختار: بـ <m>R<sub>o</sub> = 3 kΩ</m>، le régime هو…<div class='quiz'><button class='qb' data-ans='q2:0'>pseudopériodique</button><button class='qb' data-ans='q2:1'>apériodique</button><span id='fb_q2' class='fb'></span></div>", () => flags.q2, null],
    ["كليكي على <b>■ وقّف</b> باش تشوف la conclusion.", () => flags.stopped, "#stp"],
  ],
  3: [
    ["بـ <m>R<sub>o</sub> = 100 Ω</m>: اشحن (①) وبعد فرّغ (②). شوف <m>E<sub>C</sub></m>، <m>E<sub>L</sub></m> و<m>E</m> (Fig.11a).", () => disRun((r) => r.Ro <= 150, 12e-3), '[data-k="1"]'],
    ["قيس على الورقة المدّة بين زوز maximums متتاليين متاع <m>E<sub>C</sub></m> واكتبها:<div class='quiz'><input id='in_q3' type='number' step='0.01' placeholder='(ms)' inputmode='decimal'><button class='qb' data-chk='q3'>تثبّت</button><span id='fb_q3' class='fb'></span></div>", () => flags.q3, "#in_q3"],
    ["كليكي ↺ وعاود بـ <m>R<sub>o</sub> = 500 Ω</m> (Fig.11b): <m>E</m> تنقص أسرع ولا أبطأ؟", () => disRun((r) => r.Ro >= 400 && r.Ro <= 600, 12e-3), "#sR"],
    ["كليكي على <b>■ وقّف</b> باش تشوف la conclusion.", () => flags.stopped, "#stp"],
  ],
};
const done = { 1: [], 2: [], 3: [] };
function checkQuiz(id) {
  const fb = $("fb_" + id);
  if (id === "q1") { const v = parseFloat(($("in_q1").value || "").replace(",", ".")); const Tm = measureT(runs.filter((r) => r.kind === "dis").slice(-1)[0]) || Tpseudo();
    if (Math.abs(v - Tm * 1e3) <= 0.06 * Tm * 1e3) { flags.q1 = true; fb.textContent = "✓ برافو! T ≈ " + fr(Tm * 1e3, 2) + " ms"; fb.className = "fb ok"; }
    else { fb.textContent = "✗ عاود اقرا: من maximum للي بعدو"; fb.className = "fb ko"; } }
  if (id === "q3") { const v = parseFloat(($("in_q3").value || "").replace(",", ".")); const Tm = (measureT(runs.filter((r) => r.kind === "dis").slice(-1)[0]) || Tpseudo()) / 2;
    if (Math.abs(v - Tm * 1e3) <= 0.1 * Tm * 1e3) { flags.q3 = true; fb.textContent = "✓ صحيح: T/2 ≈ " + fr(Tm * 1e3, 2) + " ms"; fb.className = "fb ok"; }
    else { fb.textContent = "✗ لا. تلميح: E_C ترجع maximum كل نص pseudopériode"; fb.className = "fb ko"; } }
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-chk]"); if (b) { checkQuiz(b.dataset.chk); refreshSteps(true); }
  const a = e.target.closest("[data-ans]"); if (a) { const [q, v] = a.dataset.ans.split(":"); const fb = $("fb_" + q);
    if (v === "1") { flags[q] = true; fb.textContent = "✓ برافو: R كبيرة → ما فماش تذبذبات"; fb.className = "fb ok"; } else { fb.textContent = "✗ شوف المنحنى: يتذبذب ولا لا؟"; fb.className = "fb ko"; } refreshSteps(true); }
});
let stepSig = "";
function refreshSteps(force) {
  const st = STEPS[mission], d = done[mission];
  for (let k = 0; k < st.length; k++) { if (d[k]) continue; let ok = false; try { ok = !!st[k][1](); } catch (_) {} if (ok) d[k] = true; break; }
  const sig = mission + d.join(""); if (!force && sig === stepSig) return; stepSig = sig;
  const box = $("steps"); if (!box) return; const now = st.findIndex((_, k) => !d[k]), n = d.filter(Boolean).length;
  const keep = {}; box.querySelectorAll("input").forEach((i) => (keep[i.id] = i.value)); const fbk = {}; box.querySelectorAll(".fb").forEach((f) => (fbk[f.id] = [f.textContent, f.className]));
  box.innerHTML = '<div class="prog"><div style="width:' + (100 * n) / st.length + '%"></div></div><div class="pt">' + n + " / " + st.length + " خطوات مكتملة</div>" +
    st.map((s, k) => '<div class="step ' + (d[k] ? "done" : k === now ? "now" : "") + '"><span class="no">' + (d[k] ? "✓" : k + 1) + "</span><span>" + s[0] + (k === now ? "<em>← اعملها توّا</em>" : "") + "</span></div>").join("");
  box.querySelectorAll("input").forEach((i) => { if (keep[i.id] != null) i.value = keep[i.id]; }); for (const id in fbk) { const f = $(id); if (f) { f.textContent = fbk[id][0]; f.className = fbk[id][1]; } }
  document.querySelectorAll(".pulse").forEach((e) => e.classList.remove("pulse"));
  if (now >= 0 && st[now][2]) { const el = document.querySelector(st[now][2]); el && el.classList.add("pulse"); }
  renderConcl();
}
const INFO = {
  1: { t: "تجربة 1 · Décharge oscillante d'un condensateur dans une bobine", em: "🎢",
    br: "le condensateur المشحون يتفرّغ في la bobine… أما ما يوقفش: يتشحن بالمقلوب، يرجع يتفرّغ… كيما البندول (الـ balançoire): التيار يمشي ويرجع.",
    o: "Produire des oscillations libres amorties en déchargeant un condensateur chargé dans une bobine ; visualiser u<sub>C</sub>(t) et u<sub>Ro</sub>(t) ; mesurer la pseudopériode T.",
    mat: "Générateur de tension idéal E = 5 V · condensateur C = 0,5 µF · résistor R<sub>o</sub> réglable (R<sub>o</sub> = 100 Ω) · bobine L = 1 H, r = 12,5 Ω · commutateur K · oscilloscope à mémoire (Y1 : u<sub>C</sub> = u<sub>BM</sub> ; Y2 : u<sub>Ro</sub> = u<sub>AM</sub>).",
    m: "Fig.1 (p. 80) : K en position 1 → le condensateur se charge sous E ; K en position 2 → le condensateur se décharge dans le dipôle RL (bobine + R<sub>o</sub>).",
    ob: ["K en ① : u<sub>C</sub> = E = 5 V, chronogramme horizontal.", "K en ② : u<sub>C</sub>(t) et u<sub>Ro</sub>(t) oscillent autour de 0, avec la même pseudopériode T.", "Les flèches orange (courant) et les électrons (bleu) changent de sens à chaque demi-pseudopériode.", "Les maximums successifs diminuent : oscillations amorties."],
    qs: [
      ["Décrire la forme du chronogramme visualisé lorsque K est en position 1.", "C'est une droite horizontale : le condensateur est chargé, u<sub>C</sub> = E = 5 V."],
      ["Montrer que le chronogramme ① correspond à u<sub>C</sub> et traduit l'évolution de la charge q.", "En position 1, la tension aux bornes du condensateur devient égale à E : le chronogramme ① (qui part de E) est u<sub>C</sub>(t). Comme q = C·u<sub>C</sub>, q(t) a la même forme que u<sub>C</sub>(t)."],
      ["Montrer que le chronogramme ② traduit l'évolution de l'intensité i du courant dans le circuit MKA.", "u<sub>Ro</sub> = R<sub>o</sub>·i (convention récepteur) : u<sub>Ro</sub> est proportionnelle à i."],
      ["Que signifie « q et i oscillent » ? Pourquoi ces oscillations sont-elles dites amorties ?", "q et i varient et changent de signe à des intervalles de temps successifs égaux : ils prennent des valeurs alternativement positives et négatives ; le courant circule alternativement dans un sens puis dans l'autre. Elles sont amorties car leur amplitude diminue au cours du temps."],
      ["Comparer les intervalles de temps T séparant les maximums (ou minimums) successifs de u<sub>C</sub> et de u<sub>Ro</sub>.", "Ils sont égaux : u<sub>C</sub> et u<sub>Ro</sub> ont la même pseudopériode T (ici T ≈ 4,45 ms pour R<sub>o</sub> = 100 Ω)."],
      ["Montrer que les oscillations sont amorties. Pourquoi sont-elles dites pseudopériodiques ?", "Les maximums successifs diminuent (Q<sub>0</sub> > |Q<sub>1</sub>| > Q<sub>2</sub> > |Q<sub>3</sub>| …). Les extrémums reviennent à intervalles égaux T, mais l'amplitude diminue : le phénomène n'est pas rigoureusement périodique → pseudopériodique, de pseudopériode T."],
      ["Interpréter les oscillations de q(t) et de i(t) dans le circuit RLC série.", "À t = 0, u<sub>C</sub> = E, Q<sub>0</sub> = C·E. Entre 0 et T/4 le condensateur se décharge : |i| augmente progressivement à cause de la f.é.m. auto-induite e = −L·di/dt. À T/4 le condensateur est déchargé mais la bobine maintient le courant dans le même sens : entre T/4 et T/2 le condensateur se charge en sens inverse. À T/2, i = 0 et la charge est maximale (signe opposé) ; puis le courant repart dans l'autre sens, etc. La résistance totale R = R<sub>o</sub> + r atténue progressivement l'intensité : Q<sub>0</sub> > |Q<sub>1</sub>| > Q<sub>2</sub> …"],
    ],
    th: "Loi des mailles (Fig.8) : u<sub>C</sub> + u<sub>b</sub> + u<sub>Ro</sub> = 0 ⇒ L·d²q/dt² + (r + R<sub>o</sub>)·dq/dt + q/C = 0, avec i = dq/dt.<br>Valeurs du livre : T<sub>0</sub> = 2π√(LC) = " + fr(T0 * 1e3, 2) + " ms ; avec R = 112,5 Ω, la pseudopériode vaut T ≈ " + fr(Tpseudo(112.5) * 1e3, 2) + " ms (≈ T<sub>0</sub>).",
    c: ["Un circuit constitué d'un dipôle RL série fermé sur un condensateur initialement chargé peut être le siège d'<b>oscillations électriques amorties</b>. De telles oscillations, qui s'effectuent d'elles-mêmes sans intervention de l'extérieur, sont dites <b>libres</b>. Les oscillations libres amorties sont des oscillations <b>pseudopériodiques</b> de pseudopériode T.",
      "يعني: le condensateur يتفرّغ في la bobine ويرجع يتشحن بالمقلوب برشا مرات: التيار يمشي ويرجع (يبدّل الاتجاه كل <m>T/2</m>)، والسعة تنقص شوية شوية خاطر R تاكل الطاقة."] },
  2: { t: "تجربة 2 · Influence de l'amortissement (R<sub>o</sub>)", em: "🧽",
    br: "R هي «الفرامل» متاع الدارة: R صغيرة → يتذبذب برشا؛ R كبيرة برشا → يرجع للصفر بلا ما يتذبذب.",
    o: "Étudier l'influence de la résistance R<sub>o</sub> (de 100 Ω à 5 kΩ) sur l'amortissement, la pseudopériode et le régime.",
    mat: "Même montage (Fig.1) : E = 5 V, C = 0,5 µF, L = 1 H, r = 12,5 Ω, R<sub>o</sub> réglable.",
    m: "On refait l'expérience avec des valeurs différentes de R<sub>o</sub> (Fig.6a à 6f : 100 Ω, 500 Ω, 1000 Ω, 3 kΩ, 4 kΩ, 5 kΩ). Les courbes se superposent sur le papier millimétré.",
    ob: ["R<sub>o</sub> = 100 Ω : beaucoup d'oscillations.", "R<sub>o</sub> = 500 Ω, 1 kΩ : oscillations plus vite amorties, T augmente légèrement.", "R<sub>o</sub> ≥ 3 kΩ : plus d'oscillation, u<sub>C</sub> revient à 0 : régime apériodique ; plus R<sub>o</sub> est grande, plus ce retour est long."],
    qs: [
      ["Dégager l'influence de la valeur de la résistance sur l'amortissement des oscillations et sur la pseudopériode.", "Lorsque R<sub>o</sub> augmente, les oscillations deviennent de plus en plus amorties (le nombre total d'oscillations diminue) alors que la pseudopériode T augmente légèrement (Fig.6a, 6b, 6c)."],
      ["Montrer que le circuit RLC série ne peut osciller librement que dans des conditions bien déterminées.", "Il n'oscille que si l'amortissement est faible (résistance totale R faible). Pour des valeurs élevées de R<sub>o</sub>, le courant n'atteint plus une intensité suffisante pour recharger le condensateur avant de s'annuler : il n'y a plus d'oscillations (régime apériodique)."],
      ["Comparer les oscillogrammes 6d, 6e et 6f. En déduire l'influence de R<sub>o</sub> sur la durée du retour à l'état d'équilibre.", "Ce sont des régimes apériodiques : simple décharge du condensateur. Le retour à l'équilibre demande une durée d'autant plus longue que R<sub>o</sub> est plus grande."],
    ],
    th: "Remarque 1 (livre) : le régime apériodique obtenu avec la plus petite valeur de R est le <b>régime critique</b>. Dans cette simulation (L = 1 H, C = 0,5 µF), il correspond à R = R<sub>o</sub> + r ≈ " + fr(RC_CRIT / 1000, 2) + " kΩ, soit R<sub>o</sub> ≈ " + fr((RC_CRIT - P.r) / 1000, 2) + " kΩ.<br>Remarque 2 : si R → 0, l'amortissement est négligeable : le régime devient <b>périodique</b> (Fig.7), de période T<sub>0</sub> = 2π√(LC) = " + fr(T0 * 1e3, 2) + " ms (essaie R<sub>o</sub> = 0).",
    c: ["Un circuit RLC série fermé, avec le condensateur initialement chargé, ne peut osciller librement que lorsque l'<b>amortissement est faible</b>. Plus la résistance du circuit est grande, plus la <b>pseudopériode est grande</b> et plus le retour de l'oscillateur à son état d'équilibre est rapide. Avec des valeurs élevées de R, le régime n'est plus oscillatoire, il est <b>apériodique</b>.",
      "يعني: R صغيرة → تذبذبات (pseudopériodique)، R تكبر → تخمد أسرع و<m>T</m> تزيد شوية؛ R كبيرة برشا → ما عادش يتذبذب (apériodique) ويرجع للتوازن بالشوية."] },
  3: { t: "تجربة 3 · Énergie totale d'un oscillateur RLC série", em: "⚡",
    br: "الطاقة تتعدّى من le condensateur (E<sub>C</sub>) لـ la bobine (E<sub>L</sub>) وترجع… أما في كل دورة شوية منها تولّي سخانة في R (effet Joule).",
    o: "Suivre E<sub>C</sub> = ½·C·u<sub>C</sub>², E<sub>L</sub> = ½·L·i² et l'énergie totale E = E<sub>C</sub> + E<sub>L</sub> d'un circuit RLC série en régime libre.",
    mat: "Montage de la Fig.1, l'oscilloscope remplacé par une interface d'acquisition numérique (console VTT) + tableur-grapheur. R<sub>o</sub> = 100 Ω puis 500 Ω.",
    m: "Après la charge du condensateur, la fermeture du circuit RLC série déclenche l'acquisition de u<sub>C</sub>(t) et u<sub>Ro</sub>(t) ; le logiciel calcule E<sub>C</sub> = ½·C·u<sub>C</sub>², E<sub>L</sub> = ½·(L/R<sub>o</sub>²)·u<sub>Ro</sub>² et E = E<sub>C</sub> + E<sub>L</sub>.",
    ob: ["E<sub>C</sub> et E<sub>L</sub> s'annulent et passent par leurs maxima toutes les T/2.", "Quand E<sub>C</sub> diminue, E<sub>L</sub> augmente, et inversement.", "E = E<sub>C</sub> + E<sub>L</sub> diminue au cours du temps, plus vite avec R<sub>o</sub> = 500 Ω."],
    qs: [
      ["Montrer que les zéros et les maxima de E<sub>C</sub> ou de E<sub>L</sub> sont atteints à des intervalles de temps successifs égaux à la moitié de la pseudopériode T.", "E<sub>C</sub> = q²/(2C) : elle est nulle quand q = 0 et maximale quand |q| est maximale, ce qui se produit toutes les T/2 (q change de signe). De même E<sub>L</sub> = ½·L·i² avec i."],
      ["Vérifier qu'au cours des oscillations l'énergie totale E est égale à la somme de E<sub>C</sub> et de E<sub>L</sub>.", "À chaque instant, la courbe E est la somme des deux courbes : là où E<sub>L</sub> = 0, E = E<sub>C</sub> ; là où E<sub>C</sub> = 0, E = E<sub>L</sub> (voir le tableau des mesures)."],
      ["Montrer les transformations mutuelles de E<sub>C</sub> et E<sub>L</sub> au cours des oscillations.", "Entre nT et nT + T/4, |q| diminue (E<sub>C</sub> diminue) et |i| augmente (E<sub>L</sub> augmente) : transformation d'énergie électrostatique en énergie magnétique ; entre nT + T/4 et nT + T/2, c'est l'inverse. Ces transformations ne sont pas intégrales à cause de R."],
      ["Préciser l'influence de la résistance sur la vitesse de diminution de l'énergie totale.", "dE/dt = −R·i² : l'énergie totale diminue (effet Joule), d'autant plus vite que la résistance R est grande."],
    ],
    th: "dE/dt = d/dt(q²/2C + ½·L·i²) = i·(L·di/dt + q/C) = −R·i² < 0 (puissance dissipée par effet Joule).<br>Énergie initiale : E<sub>0</sub> = ½·C·E² = " + fr(0.5 * P.C * P.E * P.E * 1e6, 2) + " µJ (avec E = 5 V, C = 0,5 µF).",
    c: ["L'énergie totale E = E<sub>C</sub> + E<sub>L</sub> d'un circuit RLC série <b>diminue au cours du temps</b> : elle est transformée progressivement en énergie thermique par <b>effet Joule</b> (dE/dt = −R·i²). Cette dissipation est d'autant plus rapide que la résistance est plus grande : le circuit RLC série en régime libre est un <b>système non conservatif</b>. Au cours des oscillations, il y a des <b>transformations mutuelles</b> d'énergie électrostatique et d'énergie magnétique, non intégrales à cause de R.",
      "يعني: الطاقة تتعدّى بين le condensateur وla bobine (كل <m>T/2</m>)، أما المجموع <m>E</m> ديما ينقص خاطر R تحوّل جزء منها لسخانة؛ وكل ما R تكبر، تنقص أسرع."] },
};
const LOCK = { 1: "اشحن، فرّغ، اقرا T وكليكي ■ وقّف", 2: "جرّب R صغيرة وكبيرة وكليكي ■ وقّف", 3: "تابع الطاقات بـ 100 Ω و500 Ω وكليكي ■ وقّف" };
function renderConcl() {
  const ok = done[mission].every(Boolean) && done[mission].length === STEPS[mission].length, c = INFO[mission].c;
  $("concl").classList.toggle("open", ok);
  $("ch").innerHTML = ok ? "<b>Conclusion.</b> " + c[0] + '<div class="ar gist">💬 ' + c[1] + "</div>"
    : "<b>Conclusion verrouillée.</b> Fais l'expérience jusqu'au bout." + '<div class="ar gist">🔒 الخلاصة مقفولة: ' + LOCK[mission] + ".</div>";
}
function renderExp() {
  const s = INFO[mission];
  $("pexp").innerHTML = '<div class="bref"><span class="em">' + s.em + '</span><div class="ar"><b>باختصار</b><br>' + s.br + '</div></div><div class="eh">شنوّة لازمك تعمل</div><div id="steps"></div>' +
    '<details><summary>📋 الهدف، العتاد والتركيب</summary><div class="ans"><b>Objectif.</b> ' + s.o + "<br><br><b>Matériel.</b> " + s.mat + "<br><br><b>Montage.</b> " + s.m + "</div></details>" +
    '<details><summary>👀 شنوّة لازمك تلاحظ</summary><div class="ans"><ul>' + s.ob.map((x) => "<li>" + x + "</li>").join("") + "</ul></div></details>" +
    '<details><summary>❓ أسئلة الكتاب (+ الإصلاح)</summary><div class="ans">' + s.qs.map((q, k) => '<details class="sub"><summary>' + (k + 1) + "°) " + q[0] + '</summary><div class="ans">' + q[1] + "</div></details>").join("") + "</div></details>" +
    '<details><summary>📐 النظرية (المعادلات)</summary><div class="ans th">' + s.th + "</div></details>";
  stepSig = ""; refreshSteps(true);
}
function renderMes() {
  const el = $("pmes"); if (el.style.display === "none") return;
  const r = runs.filter((x) => x.kind === "dis").slice(-1)[0], Tm = measureT(r), Tth = Tpseudo();
  const row = (a, b, c) => "<tr><td>" + a + "</td><td>" + b + "</td><td>" + c + "</td></tr>";
  const uC = S.q / P.C, EC = 0.5 * P.C * uC * uC * 1e6, EL = 0.5 * P.L * S.i * S.i * 1e6;
  let h = '<table class="mt"><tr><th>الكمية</th><th>النظرية</th><th>القياس / توّا</th></tr>' +
    row("R = R<sub>o</sub> + r", fr(Rtot(), 1) + " Ω", "—") +
    row("Régime", REG[regime()], r ? REG[r.reg] + " <small>(Ro = " + fmtR(r.Ro) + ")</small>" : "—") +
    row("T<sub>0</sub> = 2π√(LC)", fr(T0 * 1e3, 3) + " ms", "—") +
    row("Pseudopériode T", Tth ? fr(Tth * 1e3, 3) + " ms" : "— (pas d'oscillation)", Tm && r && r.reg === "pseudo" ? fr(Tm * 1e3, 2) + " ms <small>(maximums de u<sub>C</sub>)</small>" : "—") +
    row("Q<sub>0</sub> = C·E", fr(P.C * P.E * 1e6, 2) + " µC", "q = " + fr(S.q * 1e6, 3) + " µC") +
    row("u<sub>Ro</sub> = R<sub>o</sub>·i", "—", fr(P.Ro * S.i, 3) + " V (i = " + fr(S.i * 1e3, 3) + " mA)") +
    row("E<sub>C</sub> = ½·C·u<sub>C</sub>²", "E<sub>0</sub> = " + fr(0.5 * P.C * P.E * P.E * 1e6, 2) + " µJ", fr(EC, 3) + " µJ") +
    row("E<sub>L</sub> = ½·L·i²", "—", fr(EL, 3) + " µJ") + row("E = E<sub>C</sub> + E<sub>L</sub>", "diminue (−R·i²)", fr(EC + EL, 3) + " µJ") + "</table>";
  if (r && r.reg === "pseudo") { const m = maxima(r).slice(0, 4); h += '<table class="mt" style="margin-top:6px"><tr><th>maximum n°</th><th>t (ms)</th><th>u<sub>C</sub> (V)</th></tr>' + m.map((x, k) => row(k, fr(x[0] * 1e3, 2), fr(x[1], 2))).join("") + "</table>"; }
  h += '<p class="note ar">القياسات تتعمّل من آخر تفريغ (K في ②). القيم النظرية محسوبة بقيم الكتاب: <m>E = 5 V</m>، <m>C = 0,5 µF</m>، <m>L = 1 H</m>، <m>r = 12,5 Ω</m>.</p>';
  el.innerHTML = h;
}
function setMission(m) {
  mission = m; resetFlags(); done[m] = STEPS[m].map(() => false); runs = []; run = null; S.q = 0; S.i = 0; setK(0); S.paused = false; updStop();
  P.Ro = 100; $("sR").value = 100; updSliders();
  $("mt").innerHTML = INFO[m].t; $("md").innerHTML = INFO[m].o;
  document.querySelectorAll("[data-m]").forEach((e) => e.classList.toggle("on", +e.dataset.m === m));
  osc.userData.lab.material.map.userData.g && relabelOsc();
  $("gt").innerHTML = m === 3 ? "E<sub>C</sub> · E<sub>L</sub> · E (µJ) مباشر" : "u<sub>C</sub>(t) · u<sub>Ro</sub>(t) مباشر";
  $("sheetp").innerHTML = m === 3 ? "المنحنيات <m>E<sub>C</sub>(t)</m>، <m>E<sub>L</sub>(t)</m> و<m>E(t)</m> يتخطّو هوني (Fig.11). قيس <m>T/2</m> وشوف كيفاش <m>E</m> تنقص." :
    m === 2 ? "كل تفريغ بـ <m>R<sub>o</sub></m> جديدة يتزاد على الورقة بلون آخر (Fig.6): قارن عدد التذبذبات، <m>T</m> والـ régime." :
      "المنحنى <m>u<sub>C</sub>(t)</m> (voie Y1) و<m>u<sub>Ro</sub>(t)</m> (voie Y2، بسلّمها على اليمين) يتخطّو هوني. اقرا <m>T</m> بين زوز maximums.";
  renderExp(); renderMes(); tab("exp");
}
function relabelOsc() { const t = osc.userData.lab.material.map, u = t.userData; u.g.clearRect(0, 0, u.w, u.h); u.g.fillStyle = "#17497E"; u.g.font = "800 70px Inter, sans-serif"; u.g.textAlign = "center"; u.g.textBaseline = "middle";
  u.g.fillText(mission === 3 ? "CONSOLE D'ACQUISITION" : "OSCILLOSCOPE À MÉMOIRE", u.w / 2, u.h / 2 + 4); t.needsUpdate = true; }

// ---------------- controls ----------------
function setK(k) {
  const prev = S.k; S.k = k; sw.userData.setPos(k === 1 ? 1 : k === 2 ? -1 : 0);
  document.querySelectorAll("[data-k]").forEach((b) => b.classList.toggle("on", +b.dataset.k === k));
  if (k === 0) S.i = 0;
  if (k === 2 && prev !== 2) { S.i = 0; startRun("dis"); }
  if (k === 1 && prev !== 1) startRun("ch");
  lever.setAttribute("d", k === 1 ? "M180,92 L152,58" : k === 2 ? "M180,92 L208,58" : "M180,92 L196,60");
  lockRo();
}
function lockRo() { const lk = S.k === 2 && run && run.kind === "dis" && !run.done; $("sR").disabled = lk; $("sRv").title = lk ? "Ro مقفول وقت التسجيل" : ""; }
document.querySelectorAll("[data-k]").forEach((b) => (b.onclick = () => setK(+b.dataset.k)));
function updSliders() { P.Ro = +$("sR").value; $("sRv").textContent = fmtR(P.Ro); rh.userData.set(P.Ro / 5000); speed = Math.pow(2, +$("sS").value); $("sSv").textContent = "×" + (speed >= 1 ? speed : fr(speed, 2)); $("rt").textContent = Tpseudo() ? fr(Tpseudo() * 1e3, 2) + " ms" : "—"; $("rreg").textContent = REG[regime()]; }
$("sR").oninput = updSliders; $("sS").oninput = updSliders;
function updStop() { $("stp").textContent = S.paused ? "▶ كمّل" : "■ وقّف"; $("stp").classList.toggle("on", S.paused); }
$("stp").onclick = () => { S.paused = !S.paused; if (S.paused) { const d = done[mission]; if (d.slice(0, -1).every(Boolean)) flags.stopped = true; } updStop(); refreshSteps(true); };
$("rst").onclick = () => { S.q = 0; S.i = 0; run = null; S.paused = false; updStop(); setK(0); };
function tab(t) { document.querySelectorAll(".tb[data-tab]").forEach((b) => b.classList.toggle("on", b.dataset.tab === t)); $("pexp").style.display = t === "exp" ? "" : "none"; $("pmes").style.display = t === "mes" ? "" : "none"; $("pcon").style.display = t === "con" ? "" : "none"; if (t === "mes") { flags.mes = true; renderMes(); } }
document.querySelectorAll(".tb[data-tab]").forEach((b) => (b.onclick = () => tab(b.dataset.tab)));
$("goto").onclick = () => { flags.sheet = true; $("sheet").scrollIntoView({ behavior: "smooth" }); };
document.querySelectorAll("[data-view]").forEach((b) => (b.onclick = () => sc.setView(b.dataset.view)));
document.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => setMission(+b.dataset.m)));
$("snotes").innerHTML = '<h3 class="ar">الأنظمة (les régimes) متاع دارة RLC série حرّة</h3><ul class="nl">' +
  '<li class="n1"><b>Pseudopériodique</b> (R faible) : oscillations libres amorties, pseudopériode T légèrement supérieure à T<sub>0</sub> = 2π√(LC) ≈ 4,44 ms.</li>' +
  '<li><b>Critique</b> : le régime apériodique obtenu avec la plus petite valeur de R (ici R ≈ 2,83 kΩ) ; difficile à mettre en évidence expérimentalement.</li>' +
  '<li class="n2"><b>Apériodique</b> (R grande) : simple décharge du condensateur, sans oscillation ; retour à l\'équilibre d\'autant plus long que R est grande.</li>' +
  '<li class="ar">💡 <m>i = dq/dt</m> : le sens positif est celui de la Fig.3 (vers l\'armature reliée à K). Au début de la décharge <m>i &lt; 0</m> : le courant sort de l\'armature chargée positivement.</li></ul>';

// ---------------- loop ----------------
let last = performance.now(), fcount = 0;
const ql = (x) => Math.max(-1, Math.min(1, x));
function capSet(qn) { const u = cap.userData; u.setQ(Math.abs(qn));
  const pos = qn >= 0; u.plus.forEach((s) => s.material.color.set(pos ? C.COL.red : C.COL.blue)); u.minus.forEach((s) => s.material.color.set(pos ? C.COL.blue : C.COL.red));
  u.plus.forEach((s) => s.material.emissive.set(pos ? 0x8a1f1f : 0x1a4f8a)); u.minus.forEach((s) => s.material.emissive.set(pos ? 0x1a4f8a : 0x8a1f1f)); }
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  simulate(dt);
  const IREF = P.E * Math.sqrt(P.C / P.L), loop = S.k === 1 ? LOOP1 : S.k === 2 ? LOOP2 : [];
  const iN = S.i / IREF;  // normalised current (≈1 at max for Ro = 0)
  for (const k in E_) { const on = loop.includes(k); if (on && !S.paused) off[k] += iN * 2.2 * dt * (S.k === 1 ? 0.25 : 1); E_[k].set(off[k]);
    if (arrows[k]) arrows[k].update(dt, on && Math.abs(iN) > 0.01 ? Math.sign(iN) : 0, Math.abs(iN), 1); }
  capSet(ql(S.q / (P.C * P.E)));
  bounce.position.y = 2.4 + Math.sin(now / 250) * 0.15; bounce.visible = S.k === 0 && !run;
  const d = S.k && Math.abs(iN) > 0.01 ? PS[S.k][iN > 0 ? 0 : 1] : "";
  flow.update(dt, d, Math.abs(iN), 1);
  qTop.textContent = Math.abs(S.q) > 1e-8 ? (S.q > 0 ? "+q" : "−q") : ""; qBot.textContent = Math.abs(S.q) > 1e-8 ? (S.q > 0 ? "−q" : "+q") : "";
  // fov for narrow screens
  const asp = sc.camera.aspect, fov = Math.max(40, (2 * Math.atan(0.46 / asp) * 180) / Math.PI); if (Math.abs(fov - sc.camera.fov) > 0.1) { sc.camera.fov = fov; sc.camera.updateProjectionMatrix(); }
  sc.update(); tags.update(sc.camera, cv); tagEls[5].querySelector("b") && (tagEls[5].querySelector("b").textContent = parts[5].nameF());
  const uC = S.q / P.C; $("ruC").textContent = fr(uC, 2) + " V"; $("ri").textContent = fr(S.i * 1e3, 2) + " mA";
  $("rE").textContent = fr((0.5 * P.C * uC * uC + 0.5 * P.L * S.i * S.i) * 1e6, 2) + " µJ";
  if (++fcount % 3 === 0) { drawScope(); drawGraph(); refreshSteps(false); }
  if (fcount % 12 === 0) { drawPaper(); renderMes(); }
  requestAnimationFrame(frame);
}
updSliders();
const st = typeof window.LAB_START === "string" && CHIPS[window.LAB_START] ? CHIPS[window.LAB_START] : 1;
setMission(st); sc.setView("front");
requestAnimationFrame(frame);
