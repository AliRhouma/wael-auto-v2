// Labo 1.3 · Charge q d'un condensateur à courant constant : q = f(uC) (livre p. 15–17, Fig.8, Fig.9)
import * as THREE from "three";
import * as K from "./comps.js";

const $ = (id) => document.getElementById(id);
const fr = (x, d = 2) => x.toFixed(d).replace(".", ",");

// ---------------- physics state ----------------
// Book p.16: I = 0,144 mA, u_C relevée toutes les 5 s : 0 ; 1,5 ; 3 ; 4,6 ; 6,1 ; 7,6 ; 9,2 V  →  k = 0,3 V/s, C = I/k.
// The hidden capacitor C1 = 470 µF reproduces the book table (I/C1 = 0,306 V/s).
const BOOK = { I: 0.144e-3, t: [0, 5, 10, 15, 20, 25, 30], u: [0, 1.5, 3, 4.6, 6.1, 7.6, 9.2] };
const CAPS = { 1: 470e-6, 2: 1000e-6 };   // C2: « un autre condensateur » (Remarque p.17) — valeur non donnée par le livre
const TMAX = 40;                         // le chrono s'arrête à 40 s
const S = { I: 0.144e-3, cap: 1, uC: 0, K1: false, K2: false, t: 0, run: false, speed: 1, idis: 0, k2reset: false,
  series: [], cur: null };
window.__S = S;
const Cval = () => CAPS[S.cap];

// ---------------- scene ----------------
const sc = K.makeScene($("cv")), root = sc.root;
root.add(K.bench(16, 14.5, 0.6));
const gen = K.currentSource(); gen.position.set(0, 0, -5.4); root.add(gen);
const K1 = K.knifeSwitch("K1"); K1.position.set(-4.3, 0, 2.5); root.add(K1);
const AM = K.dmm("A", 0xf2c230); AM.position.set(-1.8, 0, 2.5); root.add(AM);
const CAP = K.capacitor(0); CAP.position.set(2.2, 0, 2.5); root.add(CAP);
const VM = K.dmm("V", 0xf2c230); VM.position.set(2.2, 0, -1.3); root.add(VM);
const K2 = K.knifeSwitch("K2"); K2.position.set(2.2, 0, 5.6); root.add(K2);
const CH = K.stopwatch(); CH.position.set(-4.6, 0, -1.2); root.add(CH);
const MK = K.marker(); MK.visible = false; root.add(MK);

const Y = 0.25, NA = 0.6, NB = 3.8;
const E = (pts) => { const e = new K.Edge(pts); root.add(e.group); e.arr = K.currentArrows(e, root); e.off = 0; return e; };
const W = {
  e1: E([[-1.2, 0.5, -4.1], [-1.2, Y, -3.6], [-6.6, Y, -3.6], [-6.6, Y, 2.5], [-5.0, Y, 2.5]]),
  e2: E([[-3.6, Y, 2.5], [-2.85, Y, 2.5]]),
  e3: E([[-0.75, Y, 2.5], [NA, Y, 2.5]]),
  e4: E([[NA, Y, 2.5], [1.2, Y, 2.5], [1.2, 0.95, 2.5], [1.6, 0.95, 2.5]]),
  e5: E([[2.8, 0.95, 2.5], [3.2, 0.95, 2.5], [3.2, Y, 2.5], [NB, Y, 2.5]]),
  e6: E([[NB, Y, 2.5], [6.6, Y, 2.5], [6.6, Y, -3.6], [1.2, Y, -3.6], [1.2, 0.5, -4.1]]),
  k2a: E([[NA, Y, 2.5], [NA, Y, 5.6], [1.5, Y, 5.6]]),
  k2b: E([[2.9, Y, 5.6], [NB, Y, 5.6], [NB, Y, 2.5]]),
  v1: E([[NA, Y, 2.5], [NA, Y, -1.3], [1.0, Y, -1.3]]),
  v2: E([[3.4, Y, -1.3], [NB, Y, -1.3], [NB, Y, 2.5]]),
};
// junction dots
[[NA, 2.5], [NB, 2.5]].forEach(([x, z]) => { const b = K.ball(0.13, K.COL.deep); b.position.set(x, Y, z); root.add(b); });

// pickable components (3D ↔ schema)
const PICK = { gen: gen, K1, A: AM, C: CAP, V: VM, K2, CH };
for (const id in PICK) PICK[id].traverse((o) => (o.userData.pid = id));
const MKPOS = { gen: [0, 2.2, -5.4], K1: [-4.3, 1.4, 2.5], A: [-1.8, 1.3, 2.5], C: [2.2, 2.4, 2.5], V: [2.2, 1.3, -1.3], K2: [2.2, 1.4, 5.6], CH: [-4.6, 1.2, -1.2] };

// ---------------- tags ----------------
const capName = () => (S.cap === 1 ? "C₁" : "C₂");
const capKnown = () => (S.cap === 1 ? ANS[4] && ANS[4][0] && ANS[4][0].done : ANS[5] && ANS[5][0] && ANS[5][0].done);
const TAGS = [
  { id: "gen", name: "Générateur de courant", pos: [0, 1.8, -5.4], text: () => "I = " + fr(S.I * 1e3, 3) + " mA (constant)" },
  { id: "K1", name: "Interrupteur K1", pos: [-4.3, 1.1, 2.5], dyn: true, text: () => (S.K1 ? "fermé : charge" : "ouvert") },
  { id: "A", name: "Ampèremètre", pos: [-1.8, 0.9, 2.5], text: () => "en série · I = " + fr(curI() * 1e3, 3) + " mA" },
  { id: "C", name: "Condensateur " + "", pos: [2.2, 2.25, 2.5], dyn: true, text: () => capName() + " = " + (capKnown() ? Math.round(Cval() * 1e6) + " µF" : "? (à mesurer)") + " · +q sur A, −q sur B" },
  { id: "V", name: "Voltmètre numérique", pos: [2.2, 0.9, -1.3], text: () => "u<sub>C</sub> = u<sub>AB</sub> = " + fr(S.uC, 2) + " V" },
  { id: "K2", name: "Interrupteur K2", pos: [2.2, 1.1, 5.6], dyn: true, text: () => (S.K2 ? "fermé : court-circuit" : "ouvert") },
  { id: "CH", name: "Chronomètre", pos: [-4.6, 0.9, -1.2], text: () => "t = " + fr(S.t, 1) + " s" },
];
const tags = K.makeTags($("tags"), TAGS);
let hl = null;

// ---------------- schema (Fig.8) ----------------
const sv = $("sv"), sym = {};
const wire = (d) => K.wireSVG(sv, d);
wire("M281,20 L20,20 L20,170 L60,170"); wire("M104,170 L154,170"); wire("M186,170 L290,170");
wire("M304,170 L470,170 L470,20 L319,20");
wire("M262,170 L262,95 L281,95"); wire("M313,95 L332,95 L332,170");
wire("M262,170 L262,240 L279,240"); wire("M315,240 L332,240 L332,170");
[[262, 170], [332, 170]].forEach(([x, y]) => K.svgEl(sv, "circle", { cx: x, cy: y, r: 4, fill: K.INK }));
// generator: circle + vertical stroke (book Fig.8) + current arrow I
sym.gen = K.symbol(sv, "Générateur de courant", 280, 0, 40, 40);
K.svgEl(sym.gen.body, "circle", { cx: 300, cy: 20, r: 19, fill: "#fff", stroke: K.INK, "stroke-width": 2.6, class: "bd" });
K.svgEl(sym.gen.body, "line", { x1: 300, y1: 1, x2: 300, y2: 39, stroke: K.INK, "stroke-width": 2.6, class: "bd" });
K.svgEl(sv, "path", { d: "M236,20 L250,13 L250,27 Z", fill: K.INK }); K.svgEl(sv, "text", { x: 243, y: 8, "text-anchor": "middle", class: "st", style: "font:800 17px Inter;fill:#0E2440" }, "I");
// K1 (switch)
sym.K1 = K.symbol(sv, "K1", 58, 150, 48, 26);
K.svgEl(sym.K1.body, "circle", { cx: 62, cy: 170, r: 3.5, fill: K.INK });
K.svgEl(sym.K1.body, "circle", { cx: 102, cy: 170, r: 3.5, fill: K.INK });
const k1blade = K.svgEl(sym.K1.body, "line", { x1: 62, y1: 170, x2: 100, y2: 152, stroke: K.INK, "stroke-width": 2.8, "stroke-linecap": "round", class: "bd" });
K.svgEl(sym.K1.body, "text", { x: 70, y: 145, class: "st" }, "K₁");
// ammeter
sym.A = K.symbol(sv, "Ampèremètre", 152, 152, 36, 36);
K.svgEl(sym.A.body, "circle", { cx: 170, cy: 170, r: 16, fill: "#fff", stroke: K.INK, "stroke-width": 2.6, class: "bd" });
K.svgEl(sym.A.body, "text", { x: 170, y: 177, "text-anchor": "middle", class: "st" }, "A");
// capacitor A | B
sym.C = K.symbol(sv, "Condensateur", 282, 140, 30, 60);
K.svgEl(sym.C.body, "line", { x1: 290, y1: 145, x2: 290, y2: 195, stroke: K.INK, "stroke-width": 4, class: "bd" });
K.svgEl(sym.C.body, "line", { x1: 304, y1: 145, x2: 304, y2: 195, stroke: K.INK, "stroke-width": 4, class: "bd" });
K.svgEl(sym.C.body, "text", { x: 280, y: 213, "text-anchor": "middle", class: "st" }, "A");
K.svgEl(sym.C.body, "text", { x: 315, y: 213, "text-anchor": "middle", class: "st" }, "B");
const qtxt = K.svgEl(sv, "text", { x: 276, y: 160, "text-anchor": "middle", style: "font:800 12px Inter;fill:#B84A1A" }, "");
const qtxt2 = K.svgEl(sv, "text", { x: 318, y: 160, "text-anchor": "middle", style: "font:800 12px Inter;fill:#17497E" }, "");
// voltmeter
sym.V = K.symbol(sv, "Voltmètre", 279, 77, 36, 36);
K.svgEl(sym.V.body, "circle", { cx: 297, cy: 95, r: 16, fill: "#fff", stroke: K.INK, "stroke-width": 2.6, class: "bd" });
K.svgEl(sym.V.body, "text", { x: 297, y: 102, "text-anchor": "middle", class: "st" }, "V");
// K2
sym.K2 = K.symbol(sv, "K2", 277, 222, 40, 26);
K.svgEl(sym.K2.body, "circle", { cx: 281, cy: 240, r: 3.5, fill: K.INK });
K.svgEl(sym.K2.body, "circle", { cx: 313, cy: 240, r: 3.5, fill: K.INK });
const k2blade = K.svgEl(sym.K2.body, "line", { x1: 281, y1: 240, x2: 311, y2: 224, stroke: K.INK, "stroke-width": 2.8, "stroke-linecap": "round", class: "bd" });
K.svgEl(sym.K2.body, "text", { x: 345, y: 252, class: "st" }, "K₂");
// u_C arrow (convention récepteur : flèche de B vers A, opposée au courant)
K.svgEl(sv, "path", { d: "M318,128 L276,128", stroke: "#2FA36B", "stroke-width": 2.4, fill: "none" });
K.svgEl(sv, "path", { d: "M276,128 L285,123 L285,133 Z", fill: "#2FA36B" });
K.svgEl(sv, "text", { x: 340, y: 132, style: "font:800 14px Inter;fill:#1f7a4f" }, "u");
K.svgEl(sv, "text", { x: 349, y: 136, style: "font:800 10px Inter;fill:#1f7a4f" }, "C");
const flowMain = K.svgFlow(sv), flowDis = K.svgFlow(sv, 10, 16);
const P_CH = "M281,20 L20,20 L20,170 L290,170 M304,170 L470,170 L470,20 L319,20";
const P_K2 = "M281,20 L20,20 L20,170 L262,170 L262,240 L332,240 L332,170 L470,170 L470,20 L319,20";
const P_DIS = "M290,170 L262,170 L262,240 L332,240 L332,170 L304,170";
for (const id in sym) {
  sym[id].hit.addEventListener("pointerenter", () => setHL(id));
  sym[id].hit.addEventListener("pointerleave", () => setHL(null));
  if (id === "K1" || id === "K2") sym[id].hit.addEventListener("click", () => toggleK(id));
}
function setHL(id) {
  hl = id; for (const k in sym) sym[k].setHL(k === id);
  MK.visible = !!id && !!MKPOS[id]; if (MK.visible) MK.position.set(...MKPOS[id]);
}

// ---------------- 3D picking ----------------
const ray = new THREE.Raycaster(), mp = new THREE.Vector2(), cv = $("cv");
let downAt = null;
const pick = (e) => { const r = cv.getBoundingClientRect(); mp.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(mp, sc.camera); const hits = ray.intersectObjects(Object.values(PICK), true); return hits.length ? hits[0].object.userData.pid : null; };
cv.addEventListener("pointermove", (e) => { if (sc.isDragging()) return; const id = pick(e); if (id !== hl) setHL(id); cv.style.cursor = id === "K1" || id === "K2" ? "pointer" : "grab"; });
cv.addEventListener("pointerdown", (e) => (downAt = [e.clientX, e.clientY]));
cv.addEventListener("pointerup", (e) => { if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 5) { const id = pick(e); if (id === "K1" || id === "K2") toggleK(id); } downAt = null; });

// ---------------- controls ----------------
function toggleK(id) {
  if (id === "K1") {
    S.K1 = !S.K1;
    if (S.K1) { // book: on ferme K1 et on déclenche le chronomètre simultanément
      S.t = 0; S.run = true;
      S.cur = { cap: S.cap, I: S.I, u0: S.uC, pts: [[0, S.uC]], trace: [[0, S.uC]], full: false };
      S.series.push(S.cur); if (S.series.length > 6) S.series.shift();
    } else { S.run = false; S.cur = null; }
  } else {
    S.K2 = !S.K2;
    if (S.K2 && S.K1 && S.cur) { S.run = false; S.cur = null; }
  }
  refresh();
}
$("bK1").onclick = () => toggleK("K1");
$("bK2").onclick = () => toggleK("K2");
$("sI").oninput = () => { S.I = +$("sI").value * 1e-3; $("sIv").textContent = fr(S.I * 1e3, 3) + " mA"; gen.userData.setI(fr(S.I * 1e3, 3));
  if (S.cur) { S.K1 = false; S.run = false; S.cur = null; } refresh(); };
document.querySelectorAll(".cap").forEach((b) => (b.onclick = () => { if (S.K1) toggleK("K1"); S.cap = +b.dataset.c; S.uC = 0.0; S.idis = 0;
  document.querySelectorAll(".cap").forEach((x) => x.classList.toggle("on", x === b)); refresh(); }));
document.querySelectorAll(".sp").forEach((b) => (b.onclick = () => { S.speed = +b.dataset.s; document.querySelectorAll(".sp").forEach((x) => x.classList.toggle("on", x === b)); }));
$("rst").onclick = () => { Object.assign(S, { uC: 0, K1: false, K2: false, t: 0, run: false, cur: null, idis: 0 }); refresh(); };
document.querySelectorAll("[data-view]").forEach((b) => (b.onclick = () => sc.setView(b.dataset.view)));
document.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = () => showTab(b.dataset.tab)));
function showTab(t) { document.querySelectorAll("[data-tab]").forEach((x) => x.classList.toggle("on", x.dataset.tab === t));
  $("pexp").style.display = t === "exp" ? "" : "none"; $("ptab").style.display = t === "tab" ? "" : "none"; $("pcon").style.display = t === "con" ? "" : "none"; }
$("goto").onclick = () => $("sheet").scrollIntoView({ behavior: "smooth" });
let PV = "t";
document.querySelectorAll(".pv[data-pv]").forEach((b) => (b.onclick = () => setPV(b.dataset.pv)));
function setPV(v) { PV = v; document.querySelectorAll(".pv[data-pv]").forEach((x) => x.classList.toggle("on", x.dataset.pv === v)); drawPaper(); }
$("book").onclick = () => {
  if (S.K1) toggleK("K1");
  const pts = BOOK.t.map((t, i) => [t, BOOK.u[i]]);
  S.series = S.series.filter((s) => !s.book);
  S.series.push({ cap: 1, I: BOOK.I, u0: 0, pts, trace: pts, full: true, book: true });
  refresh();
};

// ---------------- physics step ----------------
const curI = () => (S.K1 ? S.I : 0);
function step(dt) {
  if (S.K2) { // court-circuit : décharge quasi instantanée à travers K2
    const u0 = S.uC; S.uC *= Math.exp(-dt / 0.35); S.idis = (u0 - S.uC) / Math.max(dt, 1e-6);
    if (S.uC < 0.005) { S.uC = 0; if (!S.K1) S.k2reset = true; }
    if (S.uC === 0) S.k2reset = true;
  } else S.idis = 0;
  if (S.K1 && S.run && S.cur) {
    const t0 = S.t, t1 = Math.min(TMAX, t0 + dt), k = S.I / Cval();
    if (!S.K2) {
      for (let m = Math.floor(t0 / 5) + 1; m * 5 <= t1 + 1e-9; m++) S.cur.pts.push([m * 5, S.uC + k * (m * 5 - t0)]);
      S.uC += k * (t1 - t0);
    }
    S.t = t1; S.cur.trace.push([S.t, S.uC]);
    if (S.cur.pts.length && S.cur.pts[S.cur.pts.length - 1][0] >= 30) S.cur.full = true;
    if (S.t >= TMAX) { S.run = false; S.K1 = false; S.cur = null; note("⏱ الكرونو وصل <m>40 s</m>: K1 تحلّ وحدو."); }
  }
}
let noteT = 0;
function note(h) { $("md").innerHTML = h; noteT = 4; }

// ---------------- missions ----------------
const fullSeries = (cap) => S.series.filter((s) => s.full && (cap ? s.cap === cap : true) && s.u0 < 0.05);
const lastFull = () => { const f = fullSeries(); return f[f.length - 1]; };
const slopeK = (s) => { let a = 0, b = 0; s.pts.forEach(([t, u]) => { a += t * u; b += t * t; }); return b ? a / b : 0; };
const MIS = {
  1: { t: "Expérience 1.3 · ① Mise à zéro avec K2", d: "قبل أي قياس: سكّر K2 وبعد حلّو.",
    o: "Avant toute mesure, décharger le condensateur : fermer K2, puis l’ouvrir et le maintenir ouvert.",
    st: ["شوف الـ voltmètre قبل ما تعمل شي: يوري <m>u<sub>C</sub> ≠ 0</m> !", "سكّر <b>K2</b> (بالزرّ ولا كليكي عليه في الـ<m>3D</m>): شنوّة صار لـ<m>u<sub>C</sub></m> ؟", "حلّ <b>K2</b> وخلّيه محلول طول التجربة.", "جاوب على أسئلة الكتاب <m>1°</m> و<m>2°</m>."],
    qs: [{ type: "qcm", q: "1°) Que se passe-t-il quand on ferme K2 ? Quelle est l’indication du voltmètre ?",
      o: ["Le condensateur se décharge à travers K2 : le voltmètre indique 0 V.", "Le condensateur se charge davantage : le voltmètre indique une tension plus grande.", "Rien ne change : le voltmètre garde la même indication."], ok: 0,
      c: "K2 relie directement les armatures A et B (court-circuit) : le condensateur se décharge, q = 0 et u<sub>C</sub> = 0. Le voltmètre indique <b>0 V</b>." },
    { type: "qcm", q: "2°) Avant de fermer K2, le voltmètre peut indiquer une tension non nulle. Expliquer cette possibilité.",
      o: ["Le voltmètre est déréglé.", "Le condensateur n’était pas déchargé : il a gardé une charge d’une utilisation précédente (un condensateur isolé conserve sa charge).", "Le générateur de courant débite même quand K1 est ouvert."], ok: 1,
      c: "Un condensateur chargé puis isolé <b>garde sa charge</b> : s’il a servi avant, ses armatures portent encore ±q, d’où u<sub>C</sub> ≠ 0. C’est pourquoi on ferme K2 avant toute mesure." }],
    done: () => S.k2reset && !S.K2, need: "سكّر K2 (<m>u<sub>C</sub> → 0</m>) وبعد حلّو",
    co: "Fermer K2 court-circuite le condensateur : il se décharge et le voltmètre indique <b>u<sub>C</sub> = 0</b>. Une tension non nulle avant K2 vient d’une <b>charge résiduelle</b> : un condensateur isolé conserve sa charge. On part donc de q = 0.",
    gi: "يعني: K2 يفرّغ le condensateur باش نبداو القياس من <m>q = 0</m> و<m>u<sub>C</sub> = 0</m>.", set: { residual: true }, pv: "t" },
  2: { t: "Expérience 1.3 · ② Charge à courant constant", d: "سكّر K1: الكرونو يبدا، وكل 5 s تتسجّل u_C.",
    o: "Charger le condensateur avec un courant constant I = 0,144 mA et relever u<sub>C</sub> toutes les 5 secondes.",
    st: ["تأكّد اللي <m>u<sub>C</sub> = 0</m> و<b>K2</b> محلول.", "سكّر <b>K1</b>: الكرونو يبدا في نفس الوقت (كيما في الكتاب).", "كل <m>5 s</m> القيمة تتسجّل في <b>الجدول</b>: <m>t</m> ، <m>u<sub>C</sub></m> و<m>q = I·t</m>.", "استنّى لين <m>t = 30 s</m> (تنجم تفسّخ بـ <b>×5</b>).", "جاوب على السؤال <m>3°</m>."],
    qs: [{ type: "qcm", q: "3°) À l’aide du tableau des mesures, montrer que la charge q augmente avec u<sub>C</sub>.",
      o: ["q reste constante puisque I est constant.", "q = I·t augmente avec t, et u<sub>C</sub> augmente aussi avec t : donc q augmente quand u<sub>C</sub> augmente.", "q diminue quand u<sub>C</sub> augmente."], ok: 1,
      c: "I étant constant, q = I·t croît avec la durée t. Le tableau montre que u<sub>C</sub> croît aussi avec t (0 ; 1,5 ; 3 ; 4,6 ; 6,1 ; 7,6 ; 9,2 V). Donc <b>q augmente avec u<sub>C</sub></b>." }],
    done: () => fullSeries().length > 0, need: "charge من <m>u<sub>C</sub> = 0</m> لين <m>t = 30 s</m>",
    co: "Le générateur de courant impose un courant <b>constant</b> I : la charge q = I·t croît proportionnellement à la durée t. En même temps u<sub>C</sub> croît : la charge q augmente avec u<sub>C</sub>.",
    gi: "يعني: التيار ثابت، إذن الشحنة تزيد بانتظام <m>q = I·t</m>، و<m>u<sub>C</sub></m> تزيد معاها.", pv: "t" },
  3: { t: "Expérience 1.3 · ③ Courbe u_C = f(t)", d: "انزل لـ le papier millimétré واحسب الميل k.",
    o: "Tracer u<sub>C</sub> = f(t) (Fig.9) et montrer graphiquement que u<sub>C</sub> = k·t.",
    st: ["لازمك سلسلة كاملة (المهمّة ②) ولا كليكي <b>📖 جدول الكتاب</b> تحت.", "انزل لـ <b>le papier millimétré</b>: النقاط <m>×</m> على خطّ مستقيم يتعدّى من الأصل <m>O</m>.", "استعمل المثلّث: <m>k = Δu<sub>C</sub> / Δt</m>.", "اكتب <m>k</m> بالـ <m>V·s⁻¹</m> وثبّت."],
    qs: [{ type: "num", q: "4°) Montrer graphiquement que u<sub>C</sub> = k·t et calculer k.", unit: "V·s⁻¹", exp: () => { const s = lastFull(); return s ? slopeK(s) : 0.306; }, tol: 0.08,
      c: () => { const s = lastFull(); const k = s ? slopeK(s) : 0.306; return "La courbe est une <b>droite passant par l’origine</b> : u<sub>C</sub> = k·t. Pente : k = Δu<sub>C</sub>/Δt = " + fr(k, 3) + " V·s⁻¹" + (s && Math.abs(s.I - BOOK.I) < 1e-7 && s.cap === 1 ? " — livre : <b>k = 0,3 V·s⁻¹</b> (9,2 V / 30 s)." : "."); } }],
    done: () => fullSeries().length > 0, need: "سلسلة قياسات كاملة (ولا 📖 جدول الكتاب)",
    co: "La courbe u<sub>C</sub> = f(t) est une <b>droite passant par l’origine</b> : u<sub>C</sub> = k·t avec k = 0,3 V·s⁻¹. La tension u<sub>C</sub> est proportionnelle à la durée t de passage du courant de charge.",
    gi: "يعني: <m>u<sub>C</sub></m> تطلع بانتظام مع الوقت: كل ثانية تزيد بـ <m>0,3 V</m>.", pv: "t" },
  4: { t: "Expérience 1.3 · ④ q = f(u_C) · capacité C", d: "ارسم q = f(u_C): الميل هو C.",
    o: "Déterminer la relation entre la charge q et la tension u<sub>C</sub> : q = C·u<sub>C</sub>.",
    st: ["في le papier millimétré اختار <b><m>q = f(u<sub>C</sub>)</m></b>.", "<m>q = I·t</m> و<m>u<sub>C</sub> = k·t</m> ⟸ <m>q = (I/k)·u<sub>C</sub></m>.", "احسب <m>C = I / k</m> (ولا الميل <m>Δq/Δu<sub>C</sub></m>) بالـ <m>µF</m>.", "إذا صحيح، قيمة <m>C₁</m> تبان على le condensateur في الـ<m>3D</m>."],
    qs: [{ type: "num", q: "5°) Déterminer la relation entre q et u<sub>C</sub> : calculer la constante C = I/k.", unit: "µF", exp: () => { const s = lastFull(); return s ? (s.I / slopeK(s)) * 1e6 : 470; }, tol: 0.07,
      c: () => { const s = lastFull(); const c = s ? (s.I / slopeK(s)) * 1e6 : 470; return "u<sub>C</sub> = k·t = k·q/I ⟹ <b>q = (I/k)·u<sub>C</sub></b>. Le quotient I/k est une constante notée C : <b>q = C·u<sub>C</sub></b>. Avec le livre : C = 0,144×10⁻³ / 0,3 = <b>4,8×10⁻⁴ F = 480 µF</b> (la pente des mesures donne ≈ " + Math.round(c) + " µF)."; } }],
    done: () => fullSeries().length > 0, need: "سلسلة قياسات كاملة (ولا 📖 جدول الكتاب)",
    co: "q = I·t et u<sub>C</sub> = k·t donnent <b>q = (I/k)·u<sub>C</sub> = C·u<sub>C</sub></b> : la charge est proportionnelle à la tension. Le coefficient C est la <b>capacité</b> du condensateur (C ≈ 4,8×10⁻⁴ F ici) ; elle s’exprime en <b>farad (F)</b>.",
    gi: "يعني: <m>q = C·u<sub>C</sub></m>؛ الميل متاع <m>q = f(u<sub>C</sub>)</m> هو <m>C</m>، وهي «قدرة» le condensateur على تخزين الشحنة.", pv: "q" },
  5: { t: "Expérience 1.3 · ⑤ Avec un autre condensateur", d: "بدّل لـ C₂ وعاود la charge، وقارن الميل.",
    o: "Refaire l’expérience avec un autre condensateur (Remarque p. 17).",
    st: ["لازمك سلسلة كاملة بـ <m>C₁</m> (المهمّة ②).", "اختار <b>C₂ (autre)</b>، سكّر وحلّ <b>K2</b>، وبعد سكّر <b>K1</b> لين <m>t = 30 s</m>.", "في <m>q = f(u<sub>C</sub>)</m>: زوز droites يتعدّاو من الأصل، أما الميل مختلف.", "جاوب على السؤال."],
    qs: [{ type: "qcm", q: "Avec un autre condensateur, la relation q = f(u<sub>C</sub>) :",
      o: ["n’est plus une droite.", "est encore une droite passant par l’origine, mais avec une autre pente : autre valeur de C.", "donne exactement la même pente : C ne dépend pas du condensateur."], ok: 1,
      c: () => { const s = fullSeries(2).pop(); return "On retrouve q = C·u<sub>C</sub> mais avec une autre constante" + (s ? " (ici C₂ ≈ " + Math.round((s.I / slopeK(s)) * 1e6) + " µF)" : "") + ". C ne dépend que des caractéristiques géométriques du condensateur et de la nature du diélectrique."; } }],
    done: () => fullSeries(1).length > 0 && fullSeries(2).length > 0, need: "سلسلة كاملة بـ <m>C₁</m> وسلسلة كاملة بـ <m>C₂</m>",
    co: "Avec un autre condensateur on obtient la même relation de proportionnalité <b>q = C·u<sub>C</sub></b>, mais avec une autre valeur de C. C caractérise le condensateur : elle ne dépend que de sa géométrie et de la nature du diélectrique.",
    gi: "يعني: كل condensateur عندو <m>C</m> متاعو؛ كل ما <m>C</m> أكبر، يخزّن شحنة أكثر بنفس <m>u<sub>C</sub></m>.", pv: "q" },
};
const ANS = {}; for (const m in MIS) ANS[m] = MIS[m].qs.map(() => ({ done: false, shown: false, sel: null }));
let MI = 1;

function startMission(m) {
  MI = m; const M = MIS[m];
  if (M.set && M.set.residual) { Object.assign(S, { K1: false, K2: false, t: 0, run: false, cur: null, idis: 0, uC: 0.83, cap: 1, k2reset: false });
    document.querySelectorAll(".cap").forEach((x) => x.classList.toggle("on", x.dataset.c === "1")); }
  $("mt").innerHTML = M.t.replace("u_C", "u<sub>C</sub>"); $("md").textContent = M.d; noteT = 0;
  document.querySelectorAll("[data-m]").forEach((e) => e.classList.toggle("on", +e.dataset.m === m));
  renderExp(); setPV(M.pv); showTab("exp"); refresh();
}
document.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => startMission(+b.dataset.m)));

function renderExp() {
  const M = MIS[MI];
  let h = '<div class="eh">الهدف · Objectif</div><div>' + M.o + '</div><div class="eh">التركيب · Montage (Fig.8)</div><div>Générateur de courant (I constant) · interrupteur K1 · ampèremètre A · condensateur, tous en série ; voltmètre numérique et interrupteur K2 aux bornes du condensateur ; chronomètre.</div><div class="eh">شنوّة لازمك تعمل · Manipulation</div><ol>' + M.st.map((s) => '<li dir="auto" class="ar">' + s + "</li>").join("") + '</ol><div class="eh">أسئلة الكتاب · Questions</div>';
  M.qs.forEach((q, i) => {
    const a = ANS[MI][i], c = typeof q.c === "function" ? q.c() : q.c;
    h += '<div class="qb' + (a.done ? " good" : "") + (a.shown ? " sc" : "") + '" data-q="' + i + '"><div class="qt">' + q.q + "</div>";
    if (q.type === "qcm") h += q.o.map((o, j) => '<label><input type="radio" name="q' + MI + "_" + i + '" value="' + j + '"' + (a.sel === j ? " checked" : "") + "><span>" + o + "</span></label>").join("");
    else h += '<div class="qi"><input type="text" inputmode="decimal" placeholder="?" value="' + (a.val || "") + '"><b>' + q.unit + "</b></div>";
    h += '<div class="qa"><button class="va">✔ ثبّت</button><button class="sh">👁 الإصلاح</button></div><div class="fb ' + (a.fb ? a.fb[0] : "") + '">' + (a.fb ? a.fb[1] : "") + '</div><div class="co"><b>Correction.</b> ' + c + "</div></div>";
  });
  $("pexp").innerHTML = h;
  $("pexp").querySelectorAll(".qb").forEach((el) => {
    const i = +el.dataset.q, q = M.qs[i], a = ANS[MI][i];
    el.querySelector(".va").onclick = () => {
      if (q.type === "qcm") { const r = el.querySelector("input:checked"); if (!r) { a.fb = ["no", "اختار جواب قبل 🙂"]; return renderExp(); } a.sel = +r.value; a.done = a.sel === q.ok; }
      else { const raw = el.querySelector("input").value.replace(",", ".").trim(); a.val = el.querySelector("input").value; const v = parseFloat(raw), e = q.exp();
        a.done = isFinite(v) && Math.abs(v - e) <= q.tol * e; if (!isFinite(v)) { a.fb = ["no", "اكتب عدد 🙂"]; return renderExp(); } }
      a.fb = a.done ? ["ok", "برافو! جواب صحيح 👏"] : ["no", "مش هكّا، عاود ثبّت في المنحنى ولا في الجدول 💪"];
      renderExp(); refresh();
    };
    el.querySelector(".sh").onclick = () => { a.shown = !a.shown; renderExp(); refresh(); };
  });
}
function conclusion() {
  const M = MIS[MI], exp = M.done(), qs = ANS[MI].every((a) => a.done || a.shown), ok = exp && qs;
  $("concl").classList.toggle("open", ok);
  $("ch").innerHTML = ok ? "<b>Conclusion.</b> " + M.co + '<div class="ar gist">💬 ' + M.gi + "</div>"
    : "<b>Conclusion verrouillée.</b>" + '<div class="ar gist">🔒 الخلاصة مسكّرة: ' + (exp ? "✔ " : "• ") + M.need + " · " + (qs ? "✔ " : "• ") + "جاوب على الأسئلة (ولا شوف الإصلاح).</div>";
}
function renderTable() {
  const s = S.cur || S.series[S.series.length - 1];
  let h = '<div class="nt ar">كل <m>5 s</m> نسجّلو <m>u<sub>C</sub></m> ونحسبو <m>q = I·t</m>' + (s ? " · <m>I = " + fr(s.I * 1e3, 3) + " mA</m>, " + (s.cap === 1 ? "C₁" : "C₂") + (s.book ? " (tableau du livre)" : "") : "") + "</div>";
  h += "<table><tr><th>t (s)</th><th>u<sub>C</sub> (V)</th><th>q = I·t (mC)</th><th>q / u<sub>C</sub> (µF)</th></tr>";
  if (s) s.pts.forEach(([t, u]) => { const q = s.I * t; h += "<tr><td>" + t + "</td><td>" + fr(u, s.book ? 1 : 2) + "</td><td>" + fr(q * 1e3, 2) + "</td><td>" + (u > 0.05 ? Math.round((q / u) * 1e6) : "—") + "</td></tr>"; });
  else h += '<tr><td colspan="4">—</td></tr>';
  h += '</table><div class="nt">📖 Livre (p. 16), I = 0,144 mA :</div><table><tr><th>t (s)</th>' + BOOK.t.map((t) => "<td>" + t + "</td>").join("") + "</tr><tr><th>u<sub>C</sub> (V)</th>" + BOOK.u.map((u) => "<td>" + fr(u, 1).replace(",0", "") + "</td>").join("") + "</tr></table>";
  $("ptab").innerHTML = h;
}

// ---------------- graphs ----------------
const gc = $("graph").getContext("2d");
function drawMini() {
  const c = gc, w = $("graph").width, h = $("graph").height; c.fillStyle = "#0b1c2e"; c.fillRect(0, 0, w, h);
  const x0 = 40, y0 = h - 26, x1 = w - 12, y1 = 14, umax = Math.max(12, S.uC * 1.1);
  c.strokeStyle = "#1e4468"; c.lineWidth = 1;
  for (let i = 0; i <= 8; i++) { const x = x0 + ((x1 - x0) * i) / 8; c.beginPath(); c.moveTo(x, y1); c.lineTo(x, y0); c.stroke(); }
  for (let i = 0; i <= 4; i++) { const y = y0 - ((y0 - y1) * i) / 4; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke(); }
  c.fillStyle = "#8FBEE0"; c.font = "700 16px Inter, Cairo, sans-serif"; c.textAlign = "center";
  for (let i = 0; i <= 8; i += 2) c.fillText(String(i * 5), x0 + ((x1 - x0) * i) / 8, h - 6);
  c.textAlign = "right"; for (let i = 0; i <= 4; i += 2) c.fillText(String(Math.round((umax * i) / 4)), x0 - 5, y0 - ((y0 - y1) * i) / 4 + 5);
  const s = S.cur || S.series[S.series.length - 1];
  if (s) { c.strokeStyle = "#FFD166"; c.lineWidth = 3; c.beginPath();
    s.trace.forEach(([t, u], i) => { const x = x0 + (t / TMAX) * (x1 - x0), y = y0 - (u / umax) * (y0 - y1); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke();
    c.fillStyle = "#fff"; s.pts.forEach(([t, u]) => { const x = x0 + (t / TMAX) * (x1 - x0), y = y0 - (u / umax) * (y0 - y1); c.fillRect(x - 3, y - 3, 6, 6); }); }
  c.fillStyle = "#fff"; c.textAlign = "left"; c.fillText("uC = " + fr(S.uC, 2) + " V", x0 + 6, y1 + 16);
}
const nice = (v, arr) => arr.find((a) => a >= v) || arr[arr.length - 1];
const pc = $("paper"), px = pc.getContext("2d");
// fillText with "_C" / "_AB" rendered as subscripts
const _ft = CanvasRenderingContext2D.prototype.fillText, _mt = CanvasRenderingContext2D.prototype.measureText;
function subParts(str) { return str.split(/_([A-Z]+)/); }
px.fillText = function (str, x, y) { str = String(str); if (!str.includes("_")) return _ft.call(this, str, x, y);
  const parts = subParts(str), f0 = this.font, sz = parseFloat(f0.match(/(\d+(\.\d+)?)px/)[1]), fs = f0.replace(/\d+(\.\d+)?px/, Math.round(sz * 0.72) + "px");
  let w = 0; parts.forEach((p, i) => { this.font = i % 2 ? fs : f0; w += _mt.call(this, p).width; }); this.font = f0;
  const al = this.textAlign; let cx = al === "center" ? x - w / 2 : al === "right" ? x - w : x; this.textAlign = "left";
  parts.forEach((p, i) => { this.font = i % 2 ? fs : f0; _ft.call(this, p, cx, i % 2 ? y + sz * 0.25 : y); cx += _mt.call(this, p).width; });
  this.font = f0; this.textAlign = al; };
px.measureText = function (str) { str = String(str); if (!str.includes("_")) return _mt.call(this, str);
  const parts = subParts(str), f0 = this.font, sz = parseFloat(f0.match(/(\d+(\.\d+)?)px/)[1]), fs = f0.replace(/\d+(\.\d+)?px/, Math.round(sz * 0.72) + "px");
  let w = 0; parts.forEach((p, i) => { this.font = i % 2 ? fs : f0; w += _mt.call(this, p).width; }); this.font = f0; return { width: w }; };
const SCOL = ["#E0682F", "#17497E", "#2FA36B", "#7a5cff", "#b5452a", "#0aa4d6"];
function drawPaper() {
  const t = px, W = pc.width, H = pc.height; t.fillStyle = "#fffaf3"; t.fillRect(0, 0, W, H);
  const L = 70, B = 52, T = 40, R = 20, gw = Math.floor((W - L - R) / 80) * 80, gh = Math.floor((H - B - T) / 80) * 80, u0 = L, d0 = H - B, f = L + gw, p = d0 - gh;
  for (let x = 0; x <= gw; x += 8) { t.strokeStyle = x % 80 === 0 ? "#d9534f" : x % 40 === 0 ? "#e9948f" : "#f3c7c3"; t.lineWidth = x % 80 === 0 ? 1.4 : x % 40 === 0 ? 1 : 0.6; t.beginPath(); t.moveTo(u0 + x, d0); t.lineTo(u0 + x, p); t.stroke(); }
  for (let y = 0; y <= gh; y += 8) { t.strokeStyle = y % 80 === 0 ? "#d9534f" : y % 40 === 0 ? "#e9948f" : "#f3c7c3"; t.lineWidth = y % 80 === 0 ? 1.4 : y % 40 === 0 ? 1 : 0.6; t.beginPath(); t.moveTo(u0, d0 - y); t.lineTo(f, d0 - y); t.stroke(); }
  const nx = gw / 80, ny = gh / 80, ser = S.series.filter((s) => s.pts.length > 1);
  const isQ = PV === "q";
  // data in (X,Y) : t → u (V) or u → q (mC)
  const data = ser.map((s) => ({ s, pts: s.pts.map(([tt, u]) => (isQ ? [u, s.I * tt * 1e3] : [tt, u])), tr: s.trace.map(([tt, u]) => (isQ ? [u, s.I * tt * 1e3] : [tt, u])) }));
  const xmax = Math.max(isQ ? 4 : 35, ...data.flatMap((d) => d.pts.map((p) => p[0]))), ymax = Math.max(isQ ? 2 : 4, ...data.flatMap((d) => d.pts.map((p) => p[1])));
  const sx = nice(xmax / nx, isQ ? [0.5, 1, 2, 5, 10] : [1, 2, 5, 10, 20]), sy = nice(ymax / (ny - 0.3), isQ ? [0.2, 0.5, 1, 2, 5] : [0.5, 1, 2, 5, 10]);
  const X = (v) => u0 + (v / sx) * 80, Yp = (v) => d0 - (v / sy) * 80;
  // axes
  t.strokeStyle = "#0E2440"; t.lineWidth = 2.5; t.beginPath(); t.moveTo(u0, p - 10); t.lineTo(u0, d0); t.lineTo(f + 8, d0); t.stroke();
  t.fillStyle = "#0E2440"; t.font = "700 13px Inter,sans-serif"; t.textAlign = "center";
  for (let i = 1; i <= nx; i++) t.fillText(String(+(i * sx).toFixed(1)).replace(".", ","), u0 + i * 80, d0 + 16);
  t.textAlign = "right"; for (let i = 1; i <= ny; i++) t.fillText(String(+(i * sy).toFixed(1)).replace(".", ","), u0 - 6, d0 - i * 80 + 4);
  t.font = "800 14px Inter,sans-serif"; t.textAlign = "right"; t.fillText(isQ ? "u_C (V)" : "t (s)", f, d0 + 36);
  t.textAlign = "left"; t.fillText(isQ ? "q (mC)" : "u_C (V)", u0 - 60, p - 16);
  t.textAlign = "center"; t.fillText("1 cm ↔ " + String(sx).replace(".", ",") + (isQ ? " V" : " s") + "  ;  1 cm ↔ " + String(sy).replace(".", ",") + (isQ ? " mC" : " V"), (u0 + f) / 2, H - 6);
  t.textAlign = "left"; t.fillText(isQ ? "Courbe q = f(u_C)   ·   q = I·t" : "Courbe u_C = f(t)   (Fig.9)", u0 + 90, 22);
  if (!data.length) { t.fillStyle = "#8a97a6"; t.font = "700 16px Cairo,Inter,sans-serif"; t.textAlign = "center"; t.fillText("سكّر K1 واعمل la charge، ولا كليكي على 📖 جدول الكتاب", (u0 + f) / 2, (d0 + p) / 2); return; }
  // band: charge à courant constant
  const last = data[data.length - 1], xe = Math.min(f, X(Math.max(...last.pts.map((q) => q[0]))));
  t.fillStyle = "rgba(224,104,47,.10)"; t.fillRect(u0, p, xe - u0, d0 - p);
  t.font = "800 15px Inter,sans-serif"; const lab = isQ ? "q PROPORTIONNELLE À u_C : droite par l’origine" : "CHARGE À COURANT CONSTANT (K1 fermé, K2 ouvert)";
  const lw = t.measureText(lab).width + 16; t.fillStyle = "rgba(255,250,243,.95)"; t.strokeStyle = "#B84A1A"; t.lineWidth = 2; t.beginPath(); t.roundRect(u0 + 10, p + 8, lw, 26, 8); t.fill(); t.stroke();
  t.fillStyle = "#B84A1A"; t.textAlign = "left"; t.fillText(lab, u0 + 18, p + 26);
  let nTag = 0;
  data.forEach((d, k) => {
    const col = d.s.book ? "#2FA36B" : SCOL[k % SCOL.length];
    // best line through the origin
    let a = 0, b = 0; d.pts.forEach(([x, y]) => { a += x * y; b += x * x; }); const m = b ? a / b : 0, xm = Math.max(...d.pts.map((q) => q[0]));
    t.save(); t.beginPath(); t.rect(u0, p, f - u0, d0 - p); t.clip();
    t.setLineDash([7, 5]); t.strokeStyle = col; t.globalAlpha = 0.55; t.lineWidth = 1.8; t.beginPath(); t.moveTo(X(0), Yp(0)); t.lineTo(X(xm * 1.15), Yp(m * xm * 1.15)); t.stroke(); t.setLineDash([]); t.globalAlpha = 1;
    if (!d.s.book) { t.strokeStyle = col; t.lineWidth = 2.4; t.beginPath(); d.tr.forEach(([x, y], i) => (i ? t.lineTo(X(x), Yp(y)) : t.moveTo(X(x), Yp(y)))); t.stroke(); }
    t.restore();
    t.strokeStyle = "#0E2440"; t.lineWidth = 1.8; d.pts.forEach(([x, y]) => { const a1 = X(x), b1 = Yp(y); t.beginPath(); t.moveTo(a1 - 5, b1 - 5); t.lineTo(a1 + 5, b1 + 5); t.moveTo(a1 + 5, b1 - 5); t.lineTo(a1 - 5, b1 + 5); t.stroke(); });
    // slope triangle on the last full series
    const xa = isQ ? xm * 0.3 : 10, xb = isQ ? xm * 0.9 : Math.min(30, xm);
    if (k === data.length - 1 || (isQ && d.pts.length >= 6)) {
      if (xm > 0 && xb > xa) {
        const ya = m * xa, yb = m * xb; t.strokeStyle = col; t.lineWidth = 2; t.setLineDash([4, 4]);
        t.beginPath(); t.moveTo(X(xa), Yp(ya)); t.lineTo(X(xb), Yp(ya)); t.lineTo(X(xb), Yp(yb)); t.stroke(); t.setLineDash([]);
        t.fillStyle = col; t.font = "800 14px Inter,sans-serif"; t.textAlign = "center";
        t.fillText((isQ ? "Δu_C = " + fr(xb - xa, 2) + " V" : "Δt = " + fr(xb - xa, 0) + " s"), (X(xa) + X(xb)) / 2, Yp(ya) + 18);
        t.textAlign = "left"; t.fillText(isQ ? "Δq = " + fr(yb - ya, 2) + " mC" : "Δu_C = " + fr(yb - ya, 2) + " V", X(xb) + 8, (Yp(ya) + Yp(yb)) / 2);
        const tag = (isQ ? "C = Δq/Δu_C ≈ " + Math.round(m * 1000) + " µF" : "k = Δu_C/Δt ≈ " + fr(m, 3) + " V/s") + "  (" + (d.s.book ? "livre" : (d.s.cap === 1 ? "C₁" : "C₂") + ", I = " + fr(d.s.I * 1e3, 3) + " mA") + ")";
        t.font = "800 14px Inter,sans-serif"; const tw = t.measureText(tag).width + 14, tx = Math.min(f - tw - 4, X(xb * 0.55)), ty = Math.max(p + 50, Yp(m * xb * 0.55) - 30 - (isQ ? 0 : 0));
        const bx = u0 + 10, by = p + 56 + nTag++ * 32; t.fillStyle = "rgba(255,250,243,.97)"; t.strokeStyle = col; t.beginPath(); t.roundRect(bx, by - 16, tw, 24, 8); t.fill(); t.stroke(); t.fillStyle = col; t.fillText(tag, bx + 7, by + 1);
      }
    }
  });
  t.fillStyle = "#0E2440"; t.font = "800 15px Inter,sans-serif"; t.textAlign = "right"; t.fillText("O", u0 - 6, d0 + 18);
}
function notes() {
  $("snotes").innerHTML = '<h3>شنوّة نقرا على الورقة ؟ · Lecture</h3><ul class="nl">' +
    '<li class="n1">u<sub>C</sub> = f(t) : droite passant par l’origine ⟹ <b>u<sub>C</sub> = k·t</b>, k = Δu<sub>C</sub>/Δt (livre : k = 0,3 V·s⁻¹).</li>' +
    '<li class="n2">q = I·t ⟹ q = (I/k)·u<sub>C</sub> = <b>C·u<sub>C</sub></b> : la pente de q = f(u<sub>C</sub>) est la capacité C (livre : C = I/k = 0,144×10⁻³ / 0,3 = 4,8×10⁻⁴ F).</li>' +
    '<li>📖 Tableau du livre (p. 16) — I = 0,144 mA : t = 0 ; 5 ; 10 ; 15 ; 20 ; 25 ; 30 s → u<sub>C</sub> = 0 ; 1,5 ; 3 ; 4,6 ; 6,1 ; 7,6 ; 9,2 V.</li>' +
    '<li class="ar">💡 الـ <m>C₂</m> «condensateur آخر» (Remarque p. 17) : الكتاب ما عطاش قيمتو، هوني مختار للمثال.</li></ul>';
}

// ---------------- refresh UI ----------------
function refresh() {
  $("bK1").textContent = "K1 : " + (S.K1 ? "مسكّر (charge)" : "محلول"); $("bK1").classList.toggle("on", S.K1);
  $("bK2").textContent = "K2 : " + (S.K2 ? "مسكّر (court-circuit)" : "محلول"); $("bK2").classList.toggle("on", S.K2);
  K1.userData.setClosed(S.K1 ? 1 : 0); K2.userData.setClosed(S.K2 ? 1 : 0);
  k1blade.setAttribute("x2", S.K1 ? 102 : 100); k1blade.setAttribute("y2", S.K1 ? 170 : 152);
  k2blade.setAttribute("x2", S.K2 ? 313 : 311); k2blade.setAttribute("y2", S.K2 ? 240 : 224);
  conclusion(); renderTable(); drawPaper();
}
let lastDraw = 0;
function readouts() {
  $("ruC").textContent = fr(S.uC, 2); $("rI").textContent = fr(curI() * 1e3, 3); $("rt").textContent = fr(S.t, 1);
  const q = S.cur ? S.cur.I * S.t : 0; $("rq").textContent = fr(q * 1e3, 2);
  VM.userData.set(fr(S.uC, 2), "V"); AM.userData.set(fr(curI() * 1e3, 3), "mA"); CH.userData.set(fr(S.t, 1));
  CAP.userData.setQ(Math.min(1, S.uC / 12));
  qtxt.textContent = S.uC > 0.02 ? "+q" : ""; qtxt2.textContent = S.uC > 0.02 ? "−q" : "";
}

// ---------------- loop ----------------
let prev = performance.now(), fcount = 0, tcool = 0;
function loop(now) {
  const rdt = Math.min(0.05, (now - prev) / 1000); prev = now;
  const wasFull = fullSeries().length, wasK1 = S.K1, wasReset = S.k2reset;
  step(rdt * S.speed);
  if (wasK1 !== S.K1 || fullSeries().length !== wasFull || wasReset !== S.k2reset) refresh();
  // currents: main loop (charge), K2 branch, discharge through K2
  const ch = S.K1 && S.run && !S.K2, viaK2 = S.K1 && S.K2, dis = S.K2 && S.idis > 0.002;
  const I = S.I, sg = {
    e1: S.K1 ? 1 : 0, e2: S.K1 ? 1 : 0, e3: S.K1 ? 1 : 0, e6: S.K1 ? 1 : 0,
    e4: ch ? 1 : dis ? -1 : 0, e5: ch ? 1 : dis ? -1 : 0, k2a: viaK2 || dis ? 1 : 0, k2b: viaK2 || dis ? 1 : 0, v1: 0, v2: 0 };
  for (const k in W) { const e = W[k], s = sg[k]; e.off += s * rdt * 1.1; e.set(e.off); e.arr.update(rdt, s, s ? 1 : 0, 1); }
  flowMain.update(rdt, S.K1 ? (S.K2 ? P_K2 : P_CH) : "", I, 0.3e-3);
  flowDis.update(rdt, dis ? P_DIS : "", 1, 1);
  if (MK.visible) MK.position.y = MKPOS[hl][1] + 0.25 * Math.sin(now / 180);
  readouts();
  if (noteT > 0) { noteT -= rdt; if (noteT <= 0) $("md").textContent = MIS[MI].d; }
  sc.update(); tags.update(sc.camera, cv);
  [...$("tags").children].forEach((el, k) => el.classList.toggle("act", TAGS[k].id === hl));
  if (++fcount % 3 === 0) drawMini();
  tcool += rdt; if (S.run && tcool > 0.5) { tcool = 0; renderTable(); drawPaper(); }
  requestAnimationFrame(loop);
}
// init
$("sIv").textContent = fr(S.I * 1e3, 3) + " mA"; gen.userData.setI(fr(S.I * 1e3, 3)); notes();
const start = { "1.3": 1 }[window.LAB_START] || 1;
startMission(start);
requestAnimationFrame(loop);
