// Wael Academy — Labo virtuel 3D · Induction électromagnétique (livre 4ème Info, chap. 2, p. 44-48) · exp. 2.1, 2.2, 2.3
import * as THREE from "three";
import * as C from "./comps.js";

const $ = (id) => document.getElementById(id);
const fr = (v, d = 1) => v.toFixed(d).replace(".", ",").replace(/^-/, "−");
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------- geometry ----------------
const YC = 1.8, ZC = -1.2;                 // coil axis
const XL = -3.8, XR = -0.6, R1 = 0.8;      // bobine B1
const B2L = -4.5, B2R = 0.1, R2r = 1.4;    // solénoïde B2
const LM = 3, POLE = 1.2;                  // magnet length, monopole positions (local ±POLE)
const DMIN = 0.35, DMAX = 6;               // distance face bobine – face aimant (cm, 1 unité = 1 cm)
const ZF = 2.4;                            // front row (R / mA)

// ---------------- model (illustrative values: the book gives none) ----------------
const RVAL = 100;          // Ω
const L2 = 10e-3, R2 = 50, MUT = 1e-3; // B2 inductance, resistance, mutual inductance
const TURNS = [...Array(12)].map((_, k) => XL + 0.1 + (k * (XR - XL - 0.2)) / 11);
const gF = (dx) => 2 * Math.PI * Math.sign(dx) * (1 - Math.abs(dx) / Math.sqrt(dx * dx + R1 * R1));
// x-flux (axis +x) through B1 for near-face distance d and facing pole p (+1 N, -1 S)
function phiX(d, p) {
  const xc = XR + d + LM / 2, xN = xc - p * POLE, xS = xc + p * POLE;
  let s = 0; for (const x of TURNS) s += gF(x - xN) - gF(x - xS); return s / TURNS.length;
}
const dPhi = (d, p) => (phiX(d + 0.01, p) - phiX(d - 0.01, p)) / 0.02;
let sMax = 0; for (let d = DMIN; d < DMAX; d += 0.05) sMax = Math.max(sMax, Math.abs(dPhi(d, 1)));
const KCAL = 0.5 / (sMax * 3);   // i (mA) = KCAL * dΦx/dt  → ≈ 0,5 mA au pic pour v = 3 cm/s
const IREF = 0.5;
const BREF = Math.abs(phiX(DMIN, 1));

// ---------------- state ----------------
const O = { m: "2.1", run: true, mode: "A", pole: 1, d: DMAX - 1, v: 0, tgt: null, drag: null, speed: 3, field: true,
  i: 0, uR: 0, t: 0, gbf: "off", N: 500, Um: 2, ph: 0, i2: 0, di2: 0, u: 0, tsim: 0, dcT: 0 };
let rec = [];               // {t, y (uR mV), i (mA), m (motion: 1 approach, -1 away, 0), p}
let hl = null;

// ---------------- scene ----------------
const S = C.makeScene($("cv")), root = S.root;
root.add(C.bench(19, 11, 0.2));
const pick = [];
const tagGroup = (g, key) => { g.traverse((o) => (o.userData.key = key)); pick.push(g); return g; };

// coil B1 (copper helix as a current-carrying Edge) + former + stands
const coil = new THREE.Group(); root.add(coil);
const former = new THREE.Mesh(new THREE.CylinderGeometry(R1 - 0.08, R1 - 0.08, XR - XL + 0.1, 32, 1, true),
  new THREE.MeshPhysicalMaterial({ color: 0xe8d4a8, transparent: true, opacity: 0.35, side: THREE.DoubleSide, roughness: 0.6 }));
former.rotation.z = Math.PI / 2; former.position.set((XL + XR) / 2, YC, ZC); coil.add(former);
const hel1 = C.helixCurve(XR, XL, YC, ZC, R1, 9, Math.PI, -1);   // path = sens positif de i (i>0 ⇔ moment −x)
const eH1 = new C.Edge(null, { curve: hel1, color: C.COL.copper, rad: 0.06, gap: 0.55, eRad: 0.085 }); coil.add(eH1.group);
const stands = new THREE.Group(); coil.add(stands);
[XL + 0.4, XR - 0.4].forEach((x) => { const b = C.rbox(0.4, YC - R1 + 0.02, 1.4, 0xc79a5a, 0.06); b.position.set(x, (YC - R1) / 2, ZC); stands.add(b); });
tagGroup(coil, "coil");

// faces N/S sprites + vectors B (inducteur) / b (induit)
const faceR = C.spriteText("N", { size: 96, sx: 0.85, W: 128, H: 128, bg: "#fff", round: 64 }); faceR.position.set(XR + 0.25, YC + 1.35, ZC); root.add(faceR);
const faceL = C.spriteText("S", { size: 96, sx: 0.85, W: 128, H: 128, bg: "#fff", round: 64 }); faceL.position.set(XL - 0.25, YC + 1.35, ZC); root.add(faceL);
const vB = C.vecArrow(0xd8287a), vb = C.vecArrow(0x2fa36b); root.add(vB, vb);
vB.position.set((XL + XR) / 2, YC + 0.28, ZC); vb.position.set((XL + XR) / 2, YC - 0.28, ZC);
const lB = C.spriteText("B", { color: "#d8287a", vec: true, size: 84, sx: 0.7, W: 128, H: 128 }); root.add(lB);
const lb = C.spriteText("b", { color: "#2FA36B", vec: true, size: 84, sx: 0.7, W: 128, H: 128 }); root.add(lb);
const force = C.spriteText("", { size: 46, W: 512, H: 96, sx: 3.2, bg: "#fff", round: 40 }); root.add(force);

// magnet + field lines
const mag = new THREE.Group(); root.add(mag);
const bar = C.barMagnet(LM); mag.add(bar);
const lines = C.magnetFieldLines(POLE); mag.add(lines);
tagGroup(bar, "magnet");

// circuit of B1: T1 (A side) → R / mA → T2 (M side) ; positive i = A → M through R, then M → coil right end → helix → left end → A
const T1 = [-3.65, 0.4, ZF], T2 = [-0.75, 0.4, ZF];
const eRt = new C.Edge([T2, [-0.2, 0.15, ZF], [0.6, 0.15, ZF], [0.6, 0.15, ZC], [0.6, YC - R1, ZC], [XR, YC - R1, ZC]]);
const eLt = new C.Edge([[XL, YC - R1, ZC], [-5.0, YC - R1, ZC], [-5.0, 0.15, ZC], [-5.0, 0.15, ZF], [-4.2, 0.15, ZF], T1]);
root.add(eRt.group, eLt.group);
const edges1 = [eRt, eH1, eLt], arr1 = edges1.map((e) => C.currentArrows(e, root));
const meter = C.galvanometer("mA"); meter.position.set(-2.2, 0, ZF); root.add(meter); tagGroup(meter, "meter");
const res = C.resistor("R"); res.rotation.y = Math.PI / 2; res.position.set(-2.2, 0, ZF); root.add(res); tagGroup(res, "R");
const nodeA = C.spriteText("A", { size: 90, sx: 0.55, W: 128, H: 128, color: "#17497E" }); nodeA.position.set(-4.4, 0.75, ZF + 0.3); root.add(nodeA);
const nodeM = C.spriteText("M", { size: 90, sx: 0.55, W: 128, H: 128, color: "#17497E" }); nodeM.position.set(0.25, 0.75, ZF + 0.3); root.add(nodeM);

// oscilloscope + probes
const osc = C.oscilloscope(); osc.position.set(4.3, 0, 2.6); root.add(osc); tagGroup(osc, "scope");
const pY1 = C.plainWire([[-4.4, 0.15, ZF], [-4.4, 0.08, 3.9], [2.95, 0.08, 3.9], [2.95, 0.24, 3.55]], 0xe0b400);
const pGnd = C.plainWire([[0.25, 0.15, ZF], [0.25, 0.08, 3.7], [4.6, 0.08, 3.7], [4.6, 0.6, 3.45]], 0x222831);
const pY2 = C.plainWire([[2.0, 0.75, -0.5], [2.1, 0.08, -0.5], [2.1, 0.08, 4.05], [3.95, 0.08, 4.05], [3.95, 0.24, 3.55]], 0x2a9d55);
root.add(pY1, pGnd, pY2);
const gnd = C.spriteText("⏚", { size: 90, sx: 0.5, W: 128, H: 128, color: "#0E2440" }); gnd.position.set(0.85, 0.5, ZF + 0.4); root.add(gnd);

// solénoïde B2 + GBF (exp. 2.2)
const sol = new THREE.Group(); root.add(sol);
const hel2 = C.helixCurve(B2L, B2R, YC, ZC, R2r, 10, -Math.PI / 2, 1);
const ePl = new C.Edge([[2.0, 0.75, -2.5], [1.5, 0.2, -2.5], [1.5, 0.2, -3.6], [B2L, 0.2, -3.6], [B2L, YC, -3.6], [B2L, YC, ZC - R2r]]);
const eH2 = new C.Edge(null, { curve: hel2, color: 0xb0306a, rad: 0.07, gap: 0.7, eRad: 0.09 });
const eMi = new C.Edge([[B2R, YC, ZC - R2r], [1.0, YC, ZC - R2r], [1.0, YC, -0.5], [2.0, 0.75, -0.5]]);
const edges2 = [ePl, eH2, eMi]; edges2.forEach((e) => sol.add(e.group));
const arr2 = edges2.map((e) => C.currentArrows(e, sol));
const former2 = new THREE.Mesh(new THREE.CylinderGeometry(R2r - 0.08, R2r - 0.08, B2R - B2L + 0.1, 40, 1, true),
  new THREE.MeshPhysicalMaterial({ color: 0xf0c8dc, transparent: true, opacity: 0.22, side: THREE.DoubleSide, roughness: 0.6, depthWrite: false }));
former2.rotation.z = Math.PI / 2; former2.position.set((B2L + B2R) / 2, YC, ZC); sol.add(former2);
[B2L + 0.5, B2R - 0.5].forEach((x) => { const b = C.rbox(0.5, YC - R2r, 3, 0xc79a5a, 0.06); b.position.set(x, (YC - R2r) / 2, ZC); sol.add(b); });
const solHit = new THREE.Mesh(new THREE.CylinderGeometry(R2r + 0.1, R2r + 0.1, B2R - B2L, 16, 1, true), new THREE.MeshBasicMaterial({ visible: false }));
solHit.rotation.z = Math.PI / 2; solHit.position.copy(former2.position); sol.add(solHit);
tagGroup(sol, "B2");
const gbf = C.generator("GBF", C.COL.navy); gbf.position.set(3.2, 0, -1.4); root.add(gbf); tagGroup(gbf, "GBF");
const mk = C.marker(); root.add(mk);

// ---------------- tags ----------------
const KEYPOS = { coil: [-2.2, 3.0, ZC], magnet: [0, 2.6, ZC], meter: [-2.2, 1.15, ZF], R: [-2.2, 0.95, ZF], scope: [4.3, 2.75, 2.6], B2: [-2.2, 3.55, ZC], GBF: [3.2, 1.2, -1.4] };
const isMag = () => O.m !== "2.2";
const tags = C.makeTags($("tags"), [
  { name: "Bobine (B1)", pos: KEYPOS.coil, act: () => hl === "coil", show: isMag, text: () => (Math.abs(O.i) > 0.03 ? "face côté aimant : " + (O.i > 0 ? "sud" : "nord") : "circuit fermé") },
  { name: "Bobine (B1) dans (B2)", pos: [-2.2, 0.9, 0.4], act: () => hl === "coil", show: () => !isMag(), text: () => "circuit fermé sur R" },
  { name: "Aimant", pos: KEYPOS.magnet, dyn: true, act: () => hl === "magnet", show: isMag, text: () => "pôle " + (O.pole > 0 ? "N" : "S") + " vers la bobine · d = " + fr(O.d) + " cm" },
  { name: "Milliampèremètre", pos: KEYPOS.meter, dyn: true, act: () => hl === "meter", show: () => isMag() && O.mode === "A", text: () => "i = " + fr(O.i, 2) + " mA" },
  { name: "R = 100 Ω", pos: KEYPOS.R, dyn: true, act: () => hl === "R", show: () => !(isMag() && O.mode === "A"), text: () => "u_R = " + fr(O.uR * 1000, 0) + " mV" },
  { name: "Oscilloscope", pos: KEYPOS.scope, act: () => hl === "scope", show: () => !(isMag() && O.mode === "A"), text: () => (isMag() ? "Y1 : u_R(t)" : "Y1 : u_R · Y2 : u") },
  { name: "Solénoïde (B2)", pos: KEYPOS.B2, act: () => hl === "B2", show: () => !isMag(), text: () => "courant inducteur i₂" },
  { name: "GBF", pos: KEYPOS.GBF, dyn: true, act: () => hl === "GBF", show: () => !isMag(), text: () => (O.gbf === "sin" ? "sinus · N = " + O.N + " Hz" : O.gbf === "dc" ? "continu " + fr(O.Um) + " V" : "éteint") },
]);

// ---------------- schema SVG ----------------
const sv = $("sv"), syms = {};
let flow1 = null, flow2 = null, P1 = [], P2 = [], vecS = {}, faceS = null, motS = null;
const ptsD = (P) => "M" + P.map((p) => p.join(",")).join(" L");
function coilBumps(x0, x1, y, n, up = true) { const w = (x1 - x0) / n; let d = `M${x0},${y}`;
  for (let k = 0; k < n; k++) d += ` a${w / 2},${w * 0.75} 0 0 ${up ? 1 : 0} ${w},0`; return d; }
function svArrow(parent, x1, y1, x2, y2, col, w = 3) {
  const g = C.svgEl(parent, "g"); C.svgEl(g, "line", { x1, y1, x2, y2, stroke: col, "stroke-width": w });
  const a = Math.atan2(y2 - y1, x2 - x1), h = 9; C.svgEl(g, "path", { d: `M${x2},${y2} L${x2 - h * Math.cos(a - 0.45)},${y2 - h * Math.sin(a - 0.45)} L${x2 - h * Math.cos(a + 0.45)},${y2 - h * Math.sin(a + 0.45)} Z`, fill: col }); return g; }
function ground(x, y) { const g = C.svgEl(sv, "g"); C.wireSVG(g, `M${x},${y} L${x},${y + 12}`);
  [16, 10, 4].forEach((w, k) => C.svgEl(g, "line", { x1: x - w / 2 - 4, y1: y + 12 + k * 4, x2: x + w / 2 + 4, y2: y + 12 + k * 4, stroke: C.INK, "stroke-width": 2 })); }
function addSym(key, name, x, y, w, h) { const s = C.symbol(sv, name, x, y, w, h, 520); syms[key] = s;
  s.hit.addEventListener("pointerenter", () => (hl = key)); s.hit.addEventListener("pointerleave", () => hl === key && (hl = null)); return s; }
function buildSchema() {
  sv.innerHTML = ""; for (const k in syms) delete syms[k]; vecS = {}; faceS = null; motS = null;
  const mag2 = O.m === "2.2", yC = mag2 ? 118 : 70, yB = 212, xa = 60, xb = 330, c0 = 120, c1 = 270;
  // coil B1
  const sc = addSym("coil", mag2 ? "Bobine (B1)" : "Bobine", c0, yC - 22, c1 - c0, 26);
  C.svgEl(sc.body, "path", { d: coilBumps(c0, c1, yC, 8), fill: "none", stroke: C.INK, "stroke-width": 2.6, class: "bd" });
  C.svgEl(sv, "text", { x: (c0 + c1) / 2, y: mag2 ? yC + 30 : yC - 30, "text-anchor": "middle", class: "sy st", style: "font-size:15px;font-weight:800;fill:#0E2440" }, mag2 ? "(B1)" : "Bobine");
  C.wireSVG(sv, `M${c0},${yC} L${xa},${yC} L${xa},${yB}`); C.wireSVG(sv, `M${c1},${yC} L${xb},${yC} L${xb},${yB}`);
  if (!mag2 && O.mode === "A") {
    C.wireSVG(sv, `M${xa},${yB} L169,${yB} M221,${yB} L${xb},${yB}`);
    const sm = addSym("meter", "Milliampèremètre", 169, yB - 26, 52, 52);
    C.svgEl(sm.body, "circle", { cx: 195, cy: yB, r: 26, fill: "#E5F1F8", stroke: C.INK, "stroke-width": 2.6, class: "bd" });
    C.svgEl(sm.body, "text", { x: 195, y: yB + 17, "text-anchor": "middle", style: "font:800 13px Inter;fill:#0E2440" }, "mA");
    vecS.needle = C.svgEl(sm.body, "line", { x1: 195, y1: yB + 4, x2: 195, y2: yB - 20, stroke: "#d64545", "stroke-width": 2.6 });
    P1 = [[xa, yB], [xb, yB], [xb, yC], [c1, yC], [c0, yC], [xa, yC], [xa, yB]];
  } else {
    C.wireSVG(sv, `M${xa},${yB} L165,${yB} M225,${yB} L${xb},${yB}`);
    const sr = addSym("R", "R = 100 Ω", 165, yB - 9, 60, 18);
    C.svgEl(sr.body, "rect", { x: 165, y: yB - 9, width: 60, height: 18, fill: "#fff", stroke: C.INK, "stroke-width": 2.6, class: "bd" });
    C.svgEl(sv, "text", { x: 195, y: yB - 16, "text-anchor": "middle", class: "st", style: "font:800 15px Inter;fill:#0E2440" }, "R");
    C.svgEl(sv, "circle", { cx: xa, cy: yB, r: 4, fill: C.INK }); C.svgEl(sv, "circle", { cx: xb, cy: yB, r: 4, fill: C.INK });
    C.svgEl(sv, "text", { x: xa - 16, y: yB + 6, style: "font:800 16px Inter;fill:#0E2440" }, "A");
    C.svgEl(sv, "text", { x: xb + 10, y: yB - 4, style: "font:800 16px Inter;fill:#0E2440" }, "M"); ground(xb, yB);
    svArrow(sv, xa, yB, xa, yB + 38, "#b38f00", 2.4); C.svgEl(sv, "text", { x: xa + 6, y: yB + 46, style: "font:800 14px Inter;fill:#8a6d00" }, "Y1");
    P1 = [[xa, yB], [xb, yB], [xb, yC], [c1, yC], [c0, yC], [xa, yC], [xa, yB]];
  }
  if (!mag2) {   // magnet (Fig.2 / 3 / 7) + motion arrow
    const sm = addSym("magnet", "Aimant", 362, yC - 12, 120, 24), nFirst = O.pole > 0;
    C.svgEl(sm.body, "rect", { x: 362, y: yC - 12, width: 60, height: 24, fill: nFirst ? "#29a3e0" : "#d8287a", class: "bd", stroke: C.INK, "stroke-width": 1.5 });
    C.svgEl(sm.body, "rect", { x: 422, y: yC - 12, width: 60, height: 24, fill: nFirst ? "#d8287a" : "#29a3e0", class: "bd", stroke: C.INK, "stroke-width": 1.5 });
    C.svgEl(sm.body, "text", { x: 392, y: yC + 6, "text-anchor": "middle", style: "font:900 16px Inter;fill:#fff" }, nFirst ? "N" : "S");
    C.svgEl(sm.body, "text", { x: 452, y: yC + 6, "text-anchor": "middle", style: "font:900 16px Inter;fill:#fff" }, nFirst ? "S" : "N");
    motS = C.svgEl(sv, "g"); C.svgEl(sv, "text", { x: 422, y: yC + 44, "text-anchor": "middle", style: "font:700 13px Inter;fill:#17497E" }, "sens du déplacement");
    faceS = C.svgEl(sv, "g");
  } else {     // Fig.5 : GBF, solénoïde B2, Y2
    const yG = 18, xg = 195;
    const sb2 = addSym("B2", "Solénoïde (B2)", 96, yC - 40, 198, 80);
    for (let k = 0; k < 9; k++) C.svgEl(sb2.body, "ellipse", { cx: 104 + k * 22.5, cy: yC, rx: 9, ry: 38, fill: "none", stroke: "#b0306a", "stroke-width": 2.4, class: "bd" });
    C.svgEl(sv, "text", { x: 300, y: yC - 44, style: "font:800 15px Inter;fill:#b0306a" }, "(B2)");
    C.wireSVG(sv, `M104,${yC - 38} L104,${yG} L${xg - 19},${yG} M${xg + 19},${yG} L284,${yG} L284,${yC - 38}`);
    const sg = addSym("GBF", "GBF", xg - 19, yG - 19, 38, 38);
    C.svgEl(sg.body, "circle", { cx: xg, cy: yG, r: 19, fill: "#E5F1F8", stroke: C.INK, "stroke-width": 2.6, class: "bd" });
    C.svgEl(sg.body, "path", { d: `M${xg - 11},${yG} q5.5,-11 11,0 t11,0`, fill: "none", stroke: C.INK, "stroke-width": 2.2 });
    C.svgEl(sv, "text", { x: xg + 28, y: yG - 4, style: "font:800 14px Inter;fill:#0E2440" }, "GBF");
    svArrow(sv, 104, yG, 104, yG - 22, "#2a9d55", 2.4); C.svgEl(sv, "text", { x: 76, y: yG - 4, style: "font:800 14px Inter;fill:#1d7a44" }, "Y2");
    C.svgEl(sv, "text", { x: 292, y: yG + 4, style: "font:800 15px Inter;fill:#0E2440" }, "M");
    P2 = [[xg - 19, yG], [104, yG], [104, yC - 38], [284, yC - 38], [284, yG], [xg + 19, yG]];
  }
  // vectors B / b above the coil (as in Fig.7a)
  vecS.g = C.svgEl(sv, "g");
  const lsc = C.svgEl(sv, "text", { x: -40, y: 262, style: "font:700 12px Inter;fill:#17497E" }, mag2 ? "Fig.5 du livre (p. 45)" : O.mode === "A" ? "Fig.1 / Fig.2 du livre (p. 44)" : O.m === "2.3" ? "Fig.7a / 7b du livre (p. 46)" : "Fig.3 du livre (p. 44)");
  flow1 = C.svgFlow(sv, 30, 60); flow2 = mag2 ? C.svgFlow(sv, 30, 60) : null;
  Object.entries(syms).forEach(([k, s]) => sv.appendChild(s.g));
  void lsc;
}
const revD = (P, s) => (s > 0 ? ptsD(P) : ptsD([...P].reverse()));
function updSchema(dt) {
  const s1 = Math.abs(O.i) > 0.01 ? Math.sign(O.i) : 0;
  flow1 && flow1.update(dt, s1 ? revD(P1, s1) : "", Math.abs(O.i), IREF);
  if (flow2) { const s2 = Math.abs(O.i2) > 1e-4 ? Math.sign(O.i2) : 0; flow2.update(dt, s2 ? revD(P2, s2) : "", Math.abs(O.i2), 0.04); }
  if (vecS.needle) { const a = clamp(O.i / 1.0, -1, 1) * 55; vecS.needle.setAttribute("transform", `rotate(${a},195,${212 + 4})`); }
  const yC = O.m === "2.2" ? 118 : 70;
  if (vecS.g) { vecS.g.innerHTML = ""; const cx = 195, y1 = O.m === "2.2" ? yC + 66 : yC - 36, y2 = O.m === "2.2" ? yC + 52 : yC - 50;
    const Bv = O.Bx, bv = -O.i / IREF * (O.m === "2.2" ? 0.6 : 1);
    if (Math.abs(Bv) > 0.04) { const L = 18 + 50 * Math.min(1, Math.abs(Bv)); svArrow(vecS.g, cx - Math.sign(Bv) * L / 2, y2, cx + Math.sign(Bv) * L / 2, y2, "#d8287a", 3);
      C.svgEl(vecS.g, "text", { x: cx + Math.sign(Bv) * (L / 2 + 12), y: y2 + 5, "text-anchor": "middle", style: "font:italic 900 15px serif;fill:#d8287a" }, "B"); }
    if (Math.abs(bv) > 0.06) { const L = 18 + 50 * Math.min(1, Math.abs(bv)); svArrow(vecS.g, cx - Math.sign(bv) * L / 2, y1, cx + Math.sign(bv) * L / 2, y1, "#2FA36B", 3);
      C.svgEl(vecS.g, "text", { x: cx + Math.sign(bv) * (L / 2 + 12), y: y1 + 5, "text-anchor": "middle", style: "font:italic 900 15px serif;fill:#2FA36B" }, "b"); } }
  if (motS) { motS.innerHTML = ""; if (Math.abs(O.v) > 0.2) { const s = Math.sign(O.v); svArrow(motS, 422 - s * 30, yC + 26, 422 + s * 30, yC + 26, "#0E2440", 2.6); } }
  if (faceS) { faceS.innerHTML = ""; if (Math.abs(O.i) > 0.04) { const f = O.i > 0 ? "S" : "N", col = f === "N" ? "#29a3e0" : "#d8287a";
    C.svgEl(faceS, "circle", { cx: 292, cy: yC - 30, r: 13, fill: col }); C.svgEl(faceS, "text", { x: 292, y: yC - 25, "text-anchor": "middle", style: "font:900 15px Inter;fill:#fff" }, f);
    C.svgEl(faceS, "text", { x: 292, y: yC - 48, "text-anchor": "middle", style: "font:800 12px Inter;fill:#0E2440" }, "face"); } }
  for (const k in syms) syms[k].setHL(hl === k);
}

// ---------------- missions ----------------
const MI = {
  "2.1": { o: "Produire un courant induit par déplacement relatif d’un aimant et d’une bobine (livre p. 44-45, Fig.1 à 4).",
    m: "Exp. 1 : bobine reliée à un milliampèremètre à zéro central (Fig.1). Exp. 2 : bobine (B1) fermée sur un résistor R ; u<sub>R</sub> sur l’entrée Y1 d’un oscilloscope à mémoire (Fig.3). Barreau aimanté, pôle nord vers la bobine.",
    st: [["fA", "مع <b>الميلي أمبيرمتر</b>: اضغط <b>◀ قرّب</b> (ولا اسحب المغناطيس بالسوري): الإبرة تنحرف في اتجاه، وكي يوقف المغناطيس ترجع للصفر (Fig.2a)."],
      ["fW", "اضغط <b>بعّد ▶</b>: الإبرة تنحرف من جديد أما <b>في الاتجاه المعاكس</b> (Fig.2b)."],
      ["fO", "بدّل لـ <b>R + oscillo</b>، قرّب ثمّ بعّد القطب N: تشوف oscillogramme 1 (<m>u<sub>R</sub> &lt; 0</m>) و oscillogramme 2 (<m>u<sub>R</sub> &gt; 0</m>) (Fig.4a, 4b)."],
      ["fF", "كبّر <b>السرعة</b> (≥ <m>5 cm/s</m>) وقرّب مرّة أخرى: نفس الشكل أما <b>le pic أوضح</b>."],
      [null, "كليكي على <b>■ وقّف</b> باش تشوف la conclusion و le papier millimétré."]],
    lock: "approche et éloignement (milliampèremètre), oscillogrammes 1 et 2, approche rapide",
    concl: "Avec un déplacement relatif bobine-aimant, on peut produire un courant électrique dans la bobine en circuit fermé. Un tel courant est appelé <b>courant induit</b>, alors que l’aimant est appelé <b>inducteur</b>. L’intensité du courant induit est d’autant plus grande que le déplacement relatif bobine-aimant est plus rapide.",
    ya: "يعني: كي المغناطيس يتحرّك قدّام البوبينة يتولّد فيها تيار induit؛ يوقف المغناطيس يوقف التيار، تبدّل الاتجاه يتبدّل الاتجاه، وكلّ ما تزرب أكثر التيار أقوى.",
    q: [{ q: "1°) Que se passe-t-il, au niveau d’une bobine en circuit fermé, lors d’un déplacement relatif aimant-bobine ?",
      o: ["Un courant (induit) circule dans la bobine pendant le déplacement seulement.", "Un courant permanent circule même quand l’aimant est immobile.", "Rien : il faut un générateur pour avoir un courant."], a: 0,
      f: "Le milliampèremètre dévie pendant le déplacement et revient à zéro dès que l’aimant s’arrête : un courant induit apparaît tant que dure le mouvement." },
    { q: "2°) Justifier le recours à u<sub>R</sub>(t) pour suivre l’évolution de i.",
      o: ["u<sub>R</sub> = R·i : la tension aux bornes du résistor est proportionnelle à i (R constante).", "u<sub>R</sub> est égale à la f.é.m. du générateur.", "u<sub>R</sub> ne dépend pas de i."], a: 0,
      f: "D’après la loi d’Ohm, u<sub>R</sub> = R·i : u<sub>R</sub>(t) a la même forme que i(t) (et le même signe)." },
    { q: "3°) Facteurs dont dépendent les propriétés du phénomène ?",
      o: ["Le pôle présenté, le sens du déplacement (approche / éloignement) et la rapidité du déplacement.", "Seulement la couleur de l’aimant.", "Seulement la résistance R."], a: 0,
      f: "Le sens du courant induit dépend du pôle et du sens du déplacement ; son intensité dépend de la rapidité du déplacement." }] },
  "2.2": { o: "Produire un courant induit par variation du courant inducteur (livre p. 45-46, Fig.5 et 6).",
    m: "On garde le circuit de la Fig.3 (B1 fermée sur R) ; l’aimant est remplacé par un solénoïde (B2), de diamètre plus grand, relié à un GBF, dans lequel on introduit (B1). Y1 : u<sub>R</sub>(t) ; Y2 : tension u(t) délivrée par le générateur.<br><small>Valeurs indicatives (le livre n’en donne pas) : B2 : L<sub>2</sub> = 10 mH, R<sub>2</sub> = 50 Ω ; inductance mutuelle 1 mH ; R = 100 Ω.</small>",
    st: [["fS", "شعّل <b>∿ GBF</b>: على l’oscilloscope، <m>u<sub>R</sub>(t)</m> (Y1) عندها <b>شكل شبيه</b> بـ <m>u(t)</m> (Y2) (Fig.6)."],
      ["fN", "بدّل la fréquence <m>N</m> (مثلاً من <m>200 Hz</m> لـ <m>1000 Hz</m>): التغيّر أسرع → <m>U<sub>Rm</sub></m> أكبر."],
      ["fD", "حطّ <b>⎓ continu</b>: يتولّد pic صغير وقت التيار في (B2) يتأسّس، وبعد <m>u<sub>R</sub> = 0</m>: ما عاد يصير شيء في (B1) (Remarque du livre)."],
      [null, "كليكي على <b>■ وقّف</b> باش تشوف la conclusion."]],
    lock: "GBF sinusoïdal, deux fréquences différentes, générateur de tension continue",
    concl: "La variation de l’intensité du courant électrique dans une bobine produit un courant induit dans une autre bobine en circuit fermé à proximité de la première : courant <b>inducteur</b> / circuit inducteur. Toute variation de champ magnétique crée dans un circuit fermé situé à proximité un courant induit : c’est le phénomène d’<b>induction électromagnétique</b>. Le courant induit est d’autant plus intense que la variation du champ inducteur est plus rapide ; le sens du vecteur champ inducteur est un facteur dont dépend le sens du courant induit.",
    ya: "يعني: (B1) تحسّ بـ champ magnétique متاع (B2)؛ كان التيار في (B2) يتبدّل (GBF) يتولّد courant induit في (B1)، وكان ثابت (continu) ما يصير شيء.",
    q: [{ q: "Interpréter l’apparition du courant induit dans le circuit de la bobine (B1).",
      o: ["(B1) baigne dans le champ magnétique variable créé par (B2) parcourue par un courant variable.", "Le GBF envoie directement du courant dans (B1).", "(B1) est un générateur de tension continue."], a: 0,
      f: "Le courant inducteur variable de (B2) crée un champ magnétique variable où se trouve (B1) : la variation du champ inducteur crée le courant induit." }] },
  "2.3": { o: "Établir la loi de Lenz (livre p. 46-48, Fig.7a à 7d).",
    m: "On refait l’expérience 2 du § 1-1 (B1 fermée sur R, u<sub>R</sub> sur Y1) en orientant le <b>pôle sud</b> de l’aimant vers la même face de la bobine (Fig.7a et 7b).",
    st: [["fA", "<b>قرّب القطب S</b> (Fig.7a): <m>u<sub>R</sub> &gt; 0</m> (Fig.7c). <m>b⃗</m> عكس <m>B⃗</m>: البوبينة تقدّم <b>وجه sud</b> للقطب sud → répulsion."],
      ["fW", "<b>بعّد القطب S</b> (Fig.7b): <m>u<sub>R</sub> &lt; 0</m> (Fig.7d). <m>b⃗</m> في نفس اتجاه <m>B⃗</m>: <b>وجه nord</b> → attraction."],
      ["fC", "اضغط <b>⇄ اقلب</b> وقرّب القطب N (cas 4a): قارن الإشارة مع 7d."],
      [null, "جاوب على les questions لوطة، وبعد <b>■ وقّف</b> باش تشوف la loi de Lenz."]],
    lock: "approche du pôle sud, éloignement du pôle sud, approche du pôle nord",
    concl: "<b>Loi de Lenz</b> : le courant induit a un sens tel qu’il s’oppose par ses effets à la cause qui lui donne naissance. Approche : la bobine présente à l’aimant la face de même nom que le pôle en regard (répulsion) et <m>b⃗</m> s’oppose à l’augmentation de <m>‖B⃗‖</m>. Éloignement : face de nom contraire (attraction) et <m>b⃗</m> a le même sens que <m>B⃗</m> pour compenser sa diminution. Le champ créé par le courant induit est appelé champ induit.",
    ya: "يعني: التيار induit ديما يعاكس السبب اللي ولّدو: تقرّب المغناطيس البوبينة تدفعو (répulsion)، تبعّدو تجبدو (attraction).",
    q: [{ q: "1°) Signe de u<sub>R</sub> dans le cas 7a (pôle sud approché) ?", o: ["u<sub>R</sub> &gt; 0 (Fig.7c)", "u<sub>R</sub> &lt; 0", "u<sub>R</sub> = 0"], a: 0,
      f: "u<sub>R</sub> &gt; 0 : le courant induit traverse R de A vers M." },
    { q: "1°) Signe de u<sub>R</sub> dans le cas 7b (pôle sud éloigné) ?", o: ["u<sub>R</sub> &gt; 0", "u<sub>R</sub> &lt; 0 (Fig.7d)", "u<sub>R</sub> = 0"], a: 1,
      f: "u<sub>R</sub> &lt; 0 : le courant induit traverse R de M vers A (sens contraire)." },
    { q: "2°) Cas 7a : nom de la face que la bobine présente à l’aimant ?", o: ["Face sud (b⃗ opposé à B⃗)", "Face nord"], a: 0,
      f: "b⃗ est de sens contraire à B⃗ : la bobine présente sa face sud au pôle sud → répulsion." },
    { q: "2°) Cas 7b : nom de la face que la bobine présente à l’aimant ?", o: ["Face sud", "Face nord (b⃗ de même sens que B⃗)"], a: 1,
      f: "b⃗ a le même sens que B⃗ : la bobine présente sa face nord au pôle sud → attraction." },
    { q: "3°) Le courant induit de 7c a le même sens que celui du cas :", o: ["4a (approche du pôle nord)", "4b (éloignement du pôle nord)"], a: 1,
      f: "7c (u<sub>R</sub> &gt; 0) ↔ 4b (u<sub>R</sub> &gt; 0) ; et 7d (u<sub>R</sub> &lt; 0) ↔ 4a (u<sub>R</sub> &lt; 0)." },
    { q: "4°) Dans chaque cas, le courant induit s’oppose…", o: ["au déplacement de l’aimant et à la variation de ‖B⃗‖ près de la bobine.", "au courant du générateur.", "à rien : il aide le déplacement."], a: 0,
      f: "Approche → répulsion et b⃗ s’oppose à l’augmentation de ‖B⃗‖ ; éloignement → attraction et b⃗ compense la diminution de ‖B⃗‖." }] },
};
const FL = {};
function quizHTML(qs) {
  return '<div class="eh">أسئلة الكتاب · Questions</div>' + qs.map((q, k) => `<div class="qz" data-q="${k}"><div class="qq">${q.q}</div>` +
    q.o.map((o, j) => `<button class="op" data-o="${j}">${o}</button>`).join("") + `<div class="fb">✓ ${q.f}</div></div>`).join("");
}
function renderExp() {
  const s = MI[O.m];
  $("pexp").innerHTML = '<div class="eh">الهدف · Objectif</div><div>' + s.o + '</div><div class="eh">التركيب · Montage</div><div>' + s.m +
    '</div><div class="eh">شنوة لازمك تعمل · Manipulation</div><ol>' + s.st.map(([f, t]) => `<li dir="auto" class="ar${f && FL[f] ? " okk" : ""}" data-f="${f || ""}">${t}</li>`).join("") + "</ol>" + quizHTML(s.q);
  $("pexp").querySelectorAll(".qz").forEach((z) => z.querySelectorAll(".op").forEach((b) => (b.onclick = () => {
    const q = s.q[+z.dataset.q], ok = +b.dataset.o === q.a; b.classList.add(ok ? "ok" : "no");
    if (ok) z.classList.add("done"); })));
}
function markSteps() { $("pexp").querySelectorAll("li[data-f]").forEach((li) => li.dataset.f && li.classList.toggle("okk", !!FL[li.dataset.f])); }
let forced = false;
function conclState() {
  const done = forced || MI[O.m].st.every(([f]) => !f || FL[f]);
  $("concl").classList.toggle("open", done);
  $("ch").innerHTML = done ? "<b>Conclusion.</b> " + MI[O.m].concl + '<div class="ar gist">💬 ' + MI[O.m].ya + "</div>"
    : "<b>Conclusion verrouillée.</b> Fais l’expérience : " + MI[O.m].lock + '.<div class="ar gist">🔒 الخلاصة مقفولة: كمّل الخطوات المعلّمة ✓ في الشرح.</div>';
}
function setFlag(f) { if (FL[f]) return; FL[f] = true; markSteps(); conclState(); }

// ---------------- UI ----------------
const ro = (a, b, c, d) => { [a, b, c, d].forEach((h, k) => ($("l" + (k + 1)).innerHTML = h)); };
function setMission(m) {
  O.m = m; forced = false; for (const k in FL) delete FL[k];
  document.querySelectorAll(".chip").forEach((c) => c.classList.toggle("on", c.dataset.m === m));
  const mg = m !== "2.2";
  $("cMag").style.display = mg ? "" : "none"; $("cGbf").style.display = mg ? "none" : "";
  O.pole = m === "2.3" ? -1 : 1; O.mode = m === "2.1" ? "A" : "R"; O.d = DMAX - 1; O.v = 0; O.tgt = null; O.i = 0; O.uR = 0;
  O.gbf = "off"; O.i2 = 0; O.di2 = 0; O.u = 0; O.run = true; rec = []; O.t = 0; peaks = { ap: 0 }; nSeen = []; sinT = 0; dcPeak = 0; O.ph = 0;
  $("mt").innerHTML = { "2.1": "تجربة 1 · Courant induit par déplacement d’un aimant (p. 44)", "2.2": "تجربة 2 · Courant induit par variation du courant inducteur (p. 45)", "2.3": "تجربة 3 · Loi de Lenz (p. 46)" }[m];
  $("hint").innerHTML = mg ? "اسحب المغناطيس بالسوري في الـ<m>3D</m>" : "بدّل <m>N</m> و <m>U<sub>m</sub></m> متاع le GBF";
  if (mg) ro("u<sub>R</sub>", "i induit", "d aimant", "وجه البوبينة"); else ro("u (Y2)", "u<sub>R</sub> (Y1)", "U<sub>Rm</sub>", "N");
  $("gtt").innerHTML = mg ? (O.mode === "A" ? "i(t) مباشر" : "u<sub>R</sub>(t) مباشر") : "Y1 : u<sub>R</sub> · Y2 : u";
  syncButtons(); buildSchema(); renderExp(); conclState(); tab("exp"); stpTxt(); drawPaper();
}
function syncButtons() {
  document.querySelectorAll("[data-mode]").forEach((b) => b.classList.toggle("on", b.dataset.mode === O.mode));
  document.querySelectorAll("[data-g]").forEach((b) => b.classList.toggle("on", b.dataset.g === O.gbf));
  $("bFld").classList.toggle("on", O.field);
  $("sVv").textContent = O.speed + " cm/s"; $("sNv").textContent = O.N + " Hz"; $("sUv").textContent = fr(O.Um) + " V";
}
document.querySelectorAll(".chip").forEach((c) => (c.onclick = () => setMission(c.dataset.m)));
$("bAp").onclick = () => { O.tgt = DMIN; O.drag = null; };
$("bAw").onclick = () => { O.tgt = DMAX; O.drag = null; };
$("bFl").onclick = () => { O.pole = -O.pole; O.tgt = null; O.v = 0; buildSchema(); };
$("sV").oninput = (e) => { O.speed = +e.target.value; syncButtons(); };
document.querySelectorAll("[data-mode]").forEach((b) => (b.onclick = () => { O.mode = b.dataset.mode; rec = []; O.t = 0; syncButtons(); buildSchema();
  $("gtt").innerHTML = O.mode === "A" ? "i(t) مباشر" : "u<sub>R</sub>(t) مباشر"; }));
$("bFld").onclick = () => { O.field = !O.field; syncButtons(); };
document.querySelectorAll("[data-g]").forEach((b) => (b.onclick = () => { const was = O.gbf; O.gbf = b.dataset.g; if (O.gbf !== was && O.gbf !== "sin") { rec = []; O.t = 0; } syncButtons(); }));
$("sN").oninput = (e) => { O.N = +e.target.value; syncButtons(); };
$("sU").oninput = (e) => { O.Um = +e.target.value; syncButtons(); };
function stpTxt() { const s = $("stp"); s.textContent = O.run ? "■ وقّف" : "▶ كمّل"; s.classList.toggle("on", !O.run); }
$("stp").onclick = () => { O.run = !O.run; if (!O.run) { forced = true; conclState(); tab("con"); drawPaper(); } else tab("exp"); stpTxt(); };
$("rst").onclick = () => setMission(O.m);
function tab(t) { document.querySelectorAll("[data-tab]").forEach((b) => b.classList.toggle("on", b.dataset.tab === t));
  $("pexp").style.display = t === "exp" ? "block" : "none"; $("pcon").style.display = t === "con" ? "block" : "none"; if (t === "con") drawPaper(); }
document.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = () => tab(b.dataset.tab)));
$("goto").onclick = () => $("sheet").scrollIntoView({ behavior: "smooth" });
document.querySelectorAll("[data-view]").forEach((b) => (b.onclick = () => S.setView(b.dataset.view)));

// pointer: drag the magnet along the axis (else orbit), hover ↔ schema highlight
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -YC), hit = new THREE.Vector3();
const cv = $("cv");
const setNdc = (e) => { const r = cv.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, S.camera); };
const visiblePick = () => pick.filter((g) => g.visible && (g.parent ? g.parent.visible : true));
cv.addEventListener("pointerdown", (e) => {
  if (O.m === "2.2" || !O.run) return; setNdc(e);
  const h = ray.intersectObject(bar, true)[0];
  if (h) { e.stopImmediatePropagation(); cv.setPointerCapture(e.pointerId); ray.ray.intersectPlane(plane, hit); O.drag = { off: hit.x - (XR + O.d + LM / 2) }; O.tgt = null; }
}, { capture: true });
cv.addEventListener("pointermove", (e) => {
  setNdc(e);
  if (O.drag) { if (ray.ray.intersectPlane(plane, hit)) O.dragX = clamp(hit.x - O.drag.off - XR - LM / 2, DMIN, DMAX); cv.style.cursor = "grabbing"; return; }
  if (S.isDragging()) return;
  const h = ray.intersectObjects(visiblePick(), true).find((x) => x.object.visible);
  hl = h ? h.object.userData.key : null; cv.style.cursor = hl === "magnet" ? "grab" : "";
});
const endDrag = () => { if (O.drag) { O.drag = null; O.dragX = undefined; } };
cv.addEventListener("pointerup", endDrag); cv.addEventListener("pointercancel", endDrag);

// ---------------- scope / graphs ----------------
const Y1DIV = { A: 0.25, R: 25 }, SC2 = { y1: 50, y2: 1 };   // A: mA/div ; R: mV/div ; 2.2: Y1 mV/div, Y2 V/div
function traceSet() {   // returns {traces:[{pts:[[x 0..1, y div]], col, lab}], info}
  if (O.m !== "2.2") {
    const W = 6, t1 = O.t, key = O.mode === "A" ? "i" : "y", sc = Y1DIV[O.mode];
    const pts = rec.filter((r) => r.t >= t1 - W).map((r) => [(r.t - (t1 - W)) / W, r[key] / sc]);
    return { traces: [{ pts, col: "#ffd23f" }], info: O.mode === "A" ? "i : 0,25 mA/div · 0,6 s/div" : "Y1 : 25 mV/div · 0,6 s/div" };
  }
  if (O.gbf === "sin") {
    const T = 1 / O.N, w = 2 * Math.PI * O.N, a1 = [], a2 = [], Z = Math.hypot(R2, L2 * w), ph = Math.atan2(L2 * w, R2), I = O.Um / Z;
    for (let k = 0; k <= 200; k++) { const t = (2 * T * k) / 200; a2.push([k / 200, (O.Um * Math.sin(w * t)) / SC2.y2]);
      a1.push([k / 200, (MUT * I * w * Math.cos(w * t - ph) * 1000) / SC2.y1]); }
    return { traces: [{ pts: a2, col: "#3bd16f" }, { pts: a1, col: "#ffd23f" }], dot: (O.ph % (4 * Math.PI)) / (4 * Math.PI), info: "Y1 : 50 mV/div · Y2 : 1 V/div · " + fr((T * 2000) / 10, 2) + " ms/div" };
  }
  const W = 6, t1 = O.t;
  const r = rec.filter((q) => q.t >= t1 - W);
  return { traces: [{ pts: r.map((q) => [(q.t - (t1 - W)) / W, q.u / SC2.y2]), col: "#3bd16f" }, { pts: r.map((q) => [(q.t - (t1 - W)) / W, q.y / SC2.y1]), col: "#ffd23f" }],
    info: "Y1 : 50 mV/div · Y2 : 1 V/div · ralenti" };
}
function drawScope(g, W, H, small) {
  g.fillStyle = "#0b2a3a"; g.fillRect(0, 0, W, H);
  const nx = 10, ny = 8, dx = W / nx, dy = H / ny;
  g.strokeStyle = "rgba(160,220,255,.25)"; g.lineWidth = 1;
  for (let k = 0; k <= nx; k++) { g.beginPath(); g.moveTo(k * dx, 0); g.lineTo(k * dx, H); g.stroke(); }
  for (let k = 0; k <= ny; k++) { g.beginPath(); g.moveTo(0, k * dy); g.lineTo(W, k * dy); g.stroke(); }
  g.strokeStyle = "rgba(160,220,255,.6)"; g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.stroke();
  const ts = traceSet();
  ts.traces.forEach((tr) => { g.strokeStyle = tr.col; g.lineWidth = small ? 2 : 3.2; g.shadowColor = tr.col; g.shadowBlur = small ? 3 : 8; g.beginPath();
    tr.pts.forEach(([x, y], k) => { const X = x * W, Y = H / 2 - clamp(y, -4.2, 4.2) * dy; k ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.stroke(); g.shadowBlur = 0; });
  if (ts.dot !== undefined) { g.fillStyle = "#fff"; g.fillRect(ts.dot * W - 1, 0, 2, H); }
  g.fillStyle = "rgba(255,255,255,.85)"; g.font = `700 ${small ? 18 : 20}px Inter`; g.fillText(ts.info, 8, H - 8);
}
const gr = $("graph"), gg = gr.getContext("2d");
const scrTex = osc.userData.tex;

// ---------------- paper (papier millimétré) ----------------
function drawPaper() {
  const cvp = $("paper"); if (!cvp) return; const g = cvp.getContext("2d"), Wd = cvp.width, Hd = cvp.height;
  g.fillStyle = "#fffaf3"; g.fillRect(0, 0, Wd, Hd);
  const x0 = 64, y0 = 20, W = 880, H = 560, xm = x0 + W, ym = y0 + H;
  for (let k = 0; k <= W; k += 8) { g.strokeStyle = k % 80 === 0 ? "#d9534f" : k % 40 === 0 ? "#e9948f" : "#f3c7c3"; g.lineWidth = k % 80 === 0 ? 1.4 : k % 40 === 0 ? 1 : 0.6; g.beginPath(); g.moveTo(x0 + k, y0); g.lineTo(x0 + k, ym); g.stroke(); }
  for (let k = 0; k <= H; k += 8) { g.strokeStyle = k % 80 === 0 ? "#d9534f" : k % 40 === 0 ? "#e9948f" : "#f3c7c3"; g.lineWidth = k % 80 === 0 ? 1.4 : k % 40 === 0 ? 1 : 0.6; g.beginPath(); g.moveTo(x0, y0 + k); g.lineTo(xm, y0 + k); g.stroke(); }
  const yMid = y0 + H / 2; g.strokeStyle = "#0E2440"; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, yMid); g.lineTo(xm, yMid); g.moveTo(x0, y0); g.lineTo(x0, ym); g.stroke();
  g.font = "700 15px Inter"; g.fillStyle = "#0E2440";
  const notes = [];
  if (O.m !== "2.2" || O.gbf !== "sin") {
    const r = rec; if (!r.length) { g.font = "800 22px Inter"; g.fillText("Aucun enregistrement : fais l’expérience puis ■", x0 + 180, yMid - 30); $("snotes").innerHTML = ""; return; }
    const tA = r[0].t, tB = Math.max(tA + 4, r[r.length - 1].t), span = tB - tA, key = O.m === "2.2" ? "y" : O.mode === "A" ? "i" : "y";
    let mx = 0; r.forEach((q) => (mx = Math.max(mx, Math.abs(q[key])))); const unit = key === "i" ? "mA" : "mV";
    const steps = key === "i" ? [0.1, 0.2, 0.25, 0.5, 1] : [5, 10, 20, 25, 50, 100];
    const perDiv = steps.find((s) => s * 3.2 >= mx) || steps[steps.length - 1];
    const X = (t) => x0 + ((t - tA) / span) * W, Y = (v) => yMid - (v / perDiv) * 80;
    // motion bands
    if (O.m !== "2.2") { let s0 = null; for (let k = 0; k <= r.length; k++) { const m = k < r.length ? r[k].m : 99;
      if (s0 === null && m) s0 = k; else if (s0 !== null && m !== r[s0].m) { const mm = r[s0].m, p = r[s0].p;
        g.fillStyle = mm > 0 ? "rgba(41,163,224,.16)" : "rgba(216,40,122,.13)"; g.fillRect(X(r[s0].t), y0, Math.max(2, X(r[k - 1].t) - X(r[s0].t)), H);
        g.fillStyle = mm > 0 ? "#1b6fa0" : "#a3185a"; g.font = "800 13px Inter"; g.fillText((mm > 0 ? "approche " : "éloignement ") + (p > 0 ? "N" : "S"), X(r[s0].t) + 4, y0 + 18);
        s0 = m ? k : null; } } }
    g.strokeStyle = "#17497E"; g.lineWidth = 2.6; g.beginPath(); r.forEach((q, k) => (k ? g.lineTo(X(q.t), Y(q[key])) : g.moveTo(X(q.t), Y(q[key])))); g.stroke();
    if (O.m === "2.2") { g.strokeStyle = "#2a9d55"; g.lineWidth = 2; g.setLineDash([8, 5]); g.beginPath(); r.forEach((q, k) => (k ? g.lineTo(X(q.t), yMid - q.u * 80) : g.moveTo(X(q.t), yMid - q.u * 80))); g.stroke(); g.setLineDash([]); }
    // peaks
    let pmax = r.reduce((a, q) => (q[key] > a[key] ? q : a), r[0]), pmin = r.reduce((a, q) => (q[key] < a[key] ? q : a), r[0]);
    [pmax, pmin].forEach((q) => { if (Math.abs(q[key]) < perDiv * 0.2) return; g.fillStyle = "#E0682F"; g.beginPath(); g.arc(X(q.t), Y(q[key]), 5, 0, 7); g.fill();
      g.font = "800 14px Inter"; g.fillText((q[key] > 0 ? "+" : "−") + fr(Math.abs(q[key]), key === "i" ? 2 : 0) + " " + unit, X(q.t) + 8, Y(q[key]) + (q[key] > 0 ? -6 : 16)); });
    g.fillStyle = "#0E2440"; g.font = "700 13px Inter";
    for (let k = -3; k <= 3; k++) g.fillText(fr(k * perDiv, perDiv < 1 ? 2 : 0), 8, yMid - k * 80 + 5);
    g.font = "800 15px Inter"; g.fillText((key === "i" ? "i (mA)" : "u_R (mV)") + (O.m === "2.2" ? "   ·   - - u (V)" : ""), x0 + 8, y0 + 40);
    g.fillText("t (s) → " + fr(span, 1) + " s", xm - 130, yMid + 22);
    if (O.m === "2.2") notes.push(["n2", "Générateur de tension continue : un pic de u<sub>R</sub> pendant l’établissement du courant dans (B2), puis u<sub>R</sub> = 0 : plus de variation, plus de courant induit."]);
    else { notes.push(["n1", "Bandes bleues = approche, bandes roses = éloignement : le courant induit n’existe que <b>pendant le déplacement</b>, il est nul quand l’aimant est immobile."]);
      notes.push(["n2", "Le signe change entre approche et éloignement, et entre pôle N et pôle S. Pôle N approché : u<sub>R</sub> &lt; 0 (Fig.4a) ; pôle S approché : u<sub>R</sub> &gt; 0 (Fig.7c)."]);
      notes.push(["", "Plus le déplacement est rapide, plus le pic est grand. (Ordres de grandeur indicatifs : le livre ne donne pas de valeurs.)"]); }
  } else {
    const T = 1 / O.N, w = 2 * Math.PI * O.N, Z = Math.hypot(R2, L2 * w), ph = Math.atan2(L2 * w, R2), I = O.Um / Z, Urm = MUT * I * w;
    const X = (t) => x0 + (t / (2 * T)) * W;
    g.strokeStyle = "#2a9d55"; g.lineWidth = 2.4; g.setLineDash([9, 5]); g.beginPath(); for (let k = 0; k <= 400; k++) { const t = (2 * T * k) / 400, y = yMid - (O.Um * Math.sin(w * t)) * 80; k ? g.lineTo(X(t), y) : g.moveTo(X(t), y); } g.stroke(); g.setLineDash([]);
    g.strokeStyle = "#17497E"; g.lineWidth = 2.8; g.beginPath(); for (let k = 0; k <= 400; k++) { const t = (2 * T * k) / 400, y = yMid - (Urm * Math.cos(w * t - ph) * 1000 / 50) * 80; k ? g.lineTo(X(t), y) : g.moveTo(X(t), y); } g.stroke();
    g.fillStyle = "#E0682F"; g.font = "800 14px Inter";
    const tp = (ph / w) % T; g.beginPath(); g.arc(X(tp), yMid - (Urm * 1000 / 50) * 80, 5, 0, 7); g.fill(); g.fillText("U_Rm = " + fr(Urm * 1000, 0) + " mV", X(tp) + 8, yMid - (Urm * 1000 / 50) * 80 - 8);
    g.fillStyle = "#1d7a44"; g.fillText("U_m = " + fr(O.Um, 1) + " V", X(T / 4) + 8, yMid - O.Um * 80 - 8);
    g.fillStyle = "#0E2440"; g.font = "800 15px Inter"; g.fillText("— u_R(t) (Y1, 50 mV/div)    - - u(t) GBF (Y2, 1 V/div)    N = " + O.N + " Hz", x0 + 8, y0 + 22);
    g.fillText("t → 2T = " + fr(2000 * T, 2) + " ms", xm - 170, yMid + 22);
    notes.push(["n1", "u<sub>R</sub>(t) a une forme semblable à u(t) : le courant inducteur sinusoïdal de (B2) crée dans (B1) un courant induit sinusoïdal de même fréquence N."]);
    notes.push(["n2", "Augmente N : la variation du champ inducteur est plus rapide → U<sub>Rm</sub> augmente. (B2 : L<sub>2</sub> = 10 mH, R<sub>2</sub> = 50 Ω, M = 1 mH : valeurs indicatives, absentes du livre.)"]);
  }
  $("snotes").innerHTML = "<h3>شنوّة نقرا على المنحنى · Lecture</h3><ul class=\"nl\">" + notes.map(([c, t]) => `<li class="${c}">${t}</li>`).join("") + "</ul>";
}

// ---------------- loop ----------------
let peaks = { ap: 0 }, last = performance.now(), frame = 0, stillT = 0, prevMot = 0;
function physicsMag(dt) {
  const d0 = O.d;
  if (O.dragX !== undefined && O.drag) O.d += (O.dragX - O.d) * Math.min(1, dt * 12);
  else if (O.tgt !== null) { const s = Math.sign(O.tgt - O.d), st = O.speed * dt; if (Math.abs(O.tgt - O.d) <= st) { O.d = O.tgt; O.tgt = null; } else O.d += s * st; }
  O.d = clamp(O.d, DMIN, DMAX);
  const vInst = dt > 0 ? (O.d - d0) / dt : 0; O.v += (vInst - O.v) * Math.min(1, dt * 25); if (Math.abs(vInst) < 1e-6 && Math.abs(O.v) < 0.05) O.v = 0;
  O.i = KCAL * dPhi(O.d, O.pole) * O.v; O.uR = (RVAL * O.i) / 1000;
  O.Bx = phiX(O.d, O.pole) / BREF;
  const mot = Math.abs(O.v) > 0.15 ? (O.v < 0 ? 1 : -1) : 0;
  O.t += dt; rec.push({ t: O.t, y: O.uR * 1000, i: O.i, m: mot, p: O.pole }); while (rec.length && rec[0].t < O.t - 20) rec.shift();
  // flags
  const big = Math.abs(O.i) > 0.12;
  if (O.m === "2.1") {
    if (O.mode === "A" && big && mot === 1) FL._a = true; if (O.mode === "A" && big && mot === -1) FL._w = true;
    if (FL._a && mot === 0 && Math.abs(O.i) < 0.005) { stillT += dt; if (stillT > 0.4) setFlag("fA"); } else stillT = 0;
    if (FL._w && FL.fA) setFlag("fW");
    if (O.mode === "R" && O.pole > 0 && big) { if (O.uR < 0 && mot === 1) FL._o1 = true; if (O.uR > 0 && mot === -1) FL._o2 = true; if (FL._o1 && FL._o2) setFlag("fO"); }
    if (mot === 1 && O.speed >= 5 && Math.abs(O.i) > 0.7) setFlag("fF");
  } else {
    if (O.mode === "R" && O.pole < 0 && big && mot === 1 && O.uR > 0) setFlag("fA");
    if (O.mode === "R" && O.pole < 0 && big && mot === -1 && O.uR < 0) setFlag("fW");
    if (O.pole > 0 && big && mot === 1 && O.uR < 0 && (FL.fA || FL.fW)) setFlag("fC");
  }
  prevMot = mot;
}
let nSeen = [], sinT = 0, dcPeak = 0;
function physicsSol(dt) {
  const w = 2 * Math.PI * O.N;
  if (O.gbf === "sin") {
    O.ph += 2 * Math.PI * 0.5 * dt;   // ralenti : 0,5 période par seconde réelle
    const Z = Math.hypot(R2, L2 * w), ph = Math.atan2(L2 * w, R2), I = O.Um / Z;
    O.u = O.Um * Math.sin(O.ph); O.i2 = I * Math.sin(O.ph - ph); O.di2 = I * w * Math.cos(O.ph - ph);
    sinT += dt; if (sinT > 3) setFlag("fS");
    if (!nSeen.includes(O.N)) nSeen.push(O.N); if (Math.max(...nSeen) >= 2 * Math.min(...nSeen) && FL.fS) setFlag("fN");
  } else {   // continu / OFF : équation di2/dt = (u − R2 i2)/L2, temps ralenti (τ2 = 0,2 ms ↦ 0,6 s)
    const U = O.gbf === "dc" ? O.Um : 0, tau = L2 / R2, k = tau / 0.6; O.u = U; sinT = 0;
    let tt = dt * k; const n = 10; for (let j = 0; j < n; j++) { O.di2 = (U - R2 * O.i2) / L2; O.i2 += O.di2 * (tt / n); }
    O.di2 = (U - R2 * O.i2) / L2;
    if (O.gbf === "dc") { dcPeak = Math.max(dcPeak, Math.abs(MUT * O.di2)); if (dcPeak > 0.05 && Math.abs(MUT * O.di2) < 0.002) setFlag("fD"); } else dcPeak = 0;
  }
  O.uR = MUT * O.di2; O.i = (O.uR / RVAL) * 1000 * 5;   // i (mA, ×5 pour l’affichage des flèches)
  O.iTrue = (O.uR / RVAL) * 1000;
  O.Bx = O.i2 / 0.04;
  O.t += dt; rec.push({ t: O.t, y: O.uR * 1000, u: O.u, i: O.iTrue, m: 0, p: 0 }); while (rec.length && rec[0].t < O.t - 20) rec.shift();
}
let off1 = 0, off2 = 0, bob = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; frame++;
  const mg = O.m !== "2.2";
  if (O.run) (mg ? physicsMag : physicsSol)(dt);
  // visibility per mission/mode
  mag.visible = mg; lines.visible = mg && O.field; sol.visible = !mg; gbf.visible = !mg; stands.visible = mg; pY2.visible = !mg;
  const meterOn = mg && O.mode === "A"; meter.visible = meterOn; res.visible = !meterOn; osc.visible = !meterOn; pY1.visible = pGnd.visible = !meterOn; nodeA.visible = nodeM.visible = gnd.visible = !meterOn;
  mag.position.set(XR + O.d + LM / 2, YC, ZC); mag.rotation.y = O.pole > 0 ? 0 : Math.PI;
  // currents & electrons
  const run = O.run ? dt : 0, s1 = Math.abs(O.i) > 0.004 ? Math.sign(O.i) : 0;
  off1 += run * 3 * clamp(O.i / IREF, -3, 3); edges1.forEach((e) => e.set(off1));
  arr1.forEach((a) => a.update(run || 1e-4, s1, Math.abs(O.i), IREF));
  if (!mg) { off2 += run * 2.5 * clamp(O.i2 / 0.03, -2, 2); edges2.forEach((e) => e.set(off2));
    arr2.forEach((a) => a.update(run || 1e-4, Math.abs(O.i2) > 1e-4 ? Math.sign(O.i2) : 0, Math.abs(O.i2), 0.03)); }
  meter.userData.set(-clamp(O.i / 1.0, -1, 1) * 0.95);
  // vectors B / b, faces, force
  const bLen = clamp(Math.abs(O.Bx), 0, 1) * 2.6, ib = clamp(Math.abs(O.i) / IREF, 0, 1.6) * 1.6;
  vB.userData.set(bLen, Math.sign(O.Bx)); vb.userData.set(ib > 0.15 ? ib : 0, -Math.sign(O.i));
  const cx = (XL + XR) / 2; lB.visible = vB.visible; lb.visible = vb.visible;
  lB.position.set(cx + Math.sign(O.Bx) * (bLen / 2 + 0.35), YC + 0.45, ZC); lb.position.set(cx - Math.sign(O.i) * (ib / 2 + 0.35), YC - 0.5, ZC);
  const fOn = mg && Math.abs(O.i) > 0.05;
  faceR.visible = faceL.visible = fOn; force.visible = fOn && Math.abs(O.v) > 0.15;
  if (fOn) { const fR = O.i > 0 ? "S" : "N", fL = fR === "N" ? "S" : "N", col = (f) => (f === "N" ? "#1b8fd0" : "#d8287a");
    if (faceR.userData.f !== fR) { faceR.userData.draw(fR, col(fR), "#fff"); faceL.userData.draw(fL, col(fL), "#fff"); faceR.userData.f = fR; }
    const rep = O.v < 0, ft = rep ? "⟵ répulsion ⟶" : "⟶ attraction ⟵";
    if (force.userData.t !== ft) { force.userData.draw(ft, "#1d6b45", "#fff"); force.userData.t = ft; }
    force.position.set(XR + O.d / 2 + 0.6, YC + 2.2, ZC); }
  // marker on highlighted component
  mk.visible = !!hl && !!KEYPOS[hl]; if (mk.visible) { bob += dt; const p = hl === "magnet" ? [mag.position.x, 2.9, ZC] : KEYPOS[hl]; mk.position.set(p[0], p[1] + 0.9 + Math.sin(bob * 4) * 0.15, p[2]); }
  KEYPOS.magnet[0] = mag.position.x;
  // readouts
  if (mg) { $("r1").textContent = fr(O.uR * 1000, 0) + " mV"; $("r2").textContent = fr(O.i, 2) + " mA"; $("r3").textContent = fr(O.d, 1) + " cm";
    $("r4").textContent = Math.abs(O.i) > 0.05 ? (O.i > 0 ? "sud" : "nord") : "—"; }
  else { const w = 2 * Math.PI * O.N, Urm = O.gbf === "sin" ? MUT * (O.Um / Math.hypot(R2, L2 * w)) * w : 0;
    $("r1").textContent = fr(O.u, 2) + " V"; $("r2").textContent = fr(O.uR * 1000, 0) + " mV"; $("r3").textContent = fr(Urm * 1000, 0) + " mV"; $("r4").textContent = O.N + " Hz"; }
  updSchema(dt);
  if (frame % 2 === 0) { drawScope(gg, gr.width, gr.height, true);
    if (osc.visible) { const u = scrTex.userData; drawScope(u.g, u.w, u.h, false); scrTex.needsUpdate = true; } }
  if (O.run && frame % 30 === 0 && $("pcon").style.display !== "none") drawPaper();
  tags.update(S.camera, cv); S.update();
  requestAnimationFrame(loop);
}
const start = typeof window.LAB_START === "string" && MI[window.LAB_START] ? window.LAB_START : "2.1";
setMission(start); S.setView("front"); requestAnimationFrame(loop);
