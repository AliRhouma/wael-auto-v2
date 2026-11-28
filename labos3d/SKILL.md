---
name: labo-virtuel-3d
description: Build a Wael Academy interactive 3D virtual lab (three.js, one self-contained HTML, Tunisian-Arabic + French "prof tunisien" style) for an experiment of the 4ème Info physics book (ph_4info.pdf), like the published Dipôle RC / Dipôle RL labs. Use whenever the user asks for a "labo virtuel", "simulation", "expérience 3D", "مخبر افتراضي", "تجربة", names a book experiment number (e.g. 3.1, 5.2, chap 7) or a chapter of the physique 4ème info book, or says "make the next labo".
---

# Labo virtuel 3D — Wael Academy

Kit folder (everything lives here): `C:\Users\lenovo\Desktop\wael documents pdf\labos3d\`
- `BRIEF.md` — the user's full brief + inventory of all book experiments (pages, montage, values, « à retenir »). **Read it fully first; it is the spec.**
- `PROGRESS.md` — what is done / to do. Update it at the end of every labo.
- `ref/RC_dipole_RC.html`, `ref/RL_dipole_RL.html` — the two published reference labs (the target look & behaviour). `ref/*_app.min.js` = their app code (minified, after three.js) to grep for how things were done (Edge/electrons, SPDT switch, schema SVG highlight, papier millimétré, missions, declutter). `ref/RC_text.md` = visible text of the RC lab (tone of the Tunisian wording).
- `template/` — `shell.html` (Wael Academy CSS + layout of the RC lab: header, mission chips, #left = #view 3D + #schem SVG, sticky #panel, #sheet papier millimétré; placeholder `{{TITLE}}`, script slot `<script>/*APP*/</script>`), `build.mjs` (esbuild IIFE + inline → one HTML), `shot.py` (Playwright swiftshader screenshots desktop 1440×900 + mobile 390×844, prints console errors), `node_modules` (three, esbuild).
- `labs/<NN.N - nom>/` — one folder per labo: `lab.json`, `shell.html`, `src/*.js`, built `index.html`, `shots/`.
- `template/src/comps.js` — shared components, extracted from the RC lab (same look): `makeScene` (renderer, lights, orbit camera, `setView('front'|'iso'|'top')`), `bench`, `generator` (`setE`), `resistor`, `capacitor` (`setQ`), `switchK` (`setPos`), `galvanometer` (`set`), `led` (`set`), `motor`, `marker`, `Edge` (wire + electron balls, `set(offset)`), `currentArrows(edge)` (orange cones), SVG helpers `symbol` (hover highlight), `svgGenerator` (book symbol), `wireSVG`, `svgFlow` (orange arrows + blue electrons on opposite sides), and `makeTags` (floating labels with declutter). Copy it into each lab's `src/` and import it. New parts (AO, GBF, bobine, oscilloscope, cuve à ondes, laser, prisme, vibreur, stroboscope…) go into this file in the same style and get saved back to `template/src/comps.js`.

Book: `C:\Users\lenovo\Downloads\ph_4info.pdf` (399 p., PDF page = book page). Render the experiment's pages (pymupdf, 110–150 dpi) and READ the montage, figure, values and questions before coding. Never invent a value.

## Workflow (every request)
1. Identify the experiment(s) from BRIEF.md inventory (group experiments of the same montage in one labo, as RC/RL did). Check PROGRESS.md — don't redo a published one unless asked.
2. Read the book pages (montage figure, values, questions, conclusion).
3. `labs/<id - nom>/`: copy `template/shell.html`, write `lab.json` `{"title":"Labo virtuel 3D · <nom> · Wael Academy","out":"index.html"}`; adapt the shell body (chips = the book's experiments, panel = the montage's controls: K, E/R/C/L/N/Uo… sliders with the book's values as defaults).
4. `src/main.js`: three.js scene of the TP bench (realistic material, labels with live values, preset cameras أمامي / 3/4 / من فوق), correct numerical physics model, schema SVG with the book's symbols (hover/drag in 3D ↔ highlight in schema), current = orange ➤ arrows, electrons = sky-blue ● balls the other way (both visible, separate lanes on the schema, legend in 3D + under schema; orange used for nothing else), live mini-graph + papier millimétré sheet (transitoire / permanent bands, markers E, 0,63E, τ, T, N0…, time cursor, short explanation on the paper), guided missions = the book's questions with validation + correction, conclusion per mission (French + « 💬 يعني » Arabic line).
5. Language: guidance/buttons/encouragement in Tunisian Arabic dialect (Wael Academy words), science in French (terms, formulas, units, conclusion). All buttons in Arabic, component names in French. Bidi: wrap LTR bits in `<m>` (inline-block, unicode-bidi:isolate), fonts Cairo + Inter.
6. Layout rules: palette #17497E / #E5F1F8 / accent #E0682F (one accent element at a time); mobile stacks (view, schema, panel) with no overlap; no zoom/loupe per component; `declutter()` so tags never overlap.
7. Build: `cd template && node build.mjs "../labs/<dir>"` (in Git Bash; if npm itself is needed use the PowerShell tool — npm fails in Git Bash here).
8. Check: `python template/shot.py labs/<dir>/index.html labs/<dir>/shots actions.json` with one action per state (K open/1/2, each mission, slider extremes). Look at every PNG (desktop + mobile). Zero console errors. Verify current/electron directions, capacitor polarity (+ plate on the + side), sign of i, numbers vs the book (τ, T0 = 2π√(LC), N0, Nc = 1/(2πRC), m = Um/Uo …, compute them in Python).
9. Publish: call `guide` (topic pages) once per session, then `publish_files` (as index.html, path = the built file, title, icon "lab"). Republish = same slug + base_version. Give the user the link.
10. Update `PROGRESS.md` (exp., labo, folder, link, date).

## Final message
Link, experiments covered, what the student can do (missions), values used (with book page), anything from the book that could not be simulated.
