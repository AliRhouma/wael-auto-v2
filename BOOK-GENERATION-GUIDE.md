# WaelDocuments — Book Generation Guide (Agent SOP)

> **Objective.** The user points you at a folder of PDFs and says *"generate me a book for
> this."* You do everything below, end to end, and deliver one branded, print‑ready A4
> book (PDF + HTML) plus its working files. No further questions needed for the common case.

This guide is the single source of truth for the pipeline. Follow it in order. It supersedes
ad‑hoc choices: when in doubt, do what is written here.

---

## 0. What "a book" means here

A **book‑flow** document (the WaelDocuments / Wael Academy house style): all the source PDFs
of one folder, compiled **in order** into **one continuous A4 book** where content flows
page‑to‑page with no wasted space, every page carries the same **frame** (header +
footer + page number + watermark), each **chapter starts on a new page**, each lesson/exercise
carries a **QR code**, and the branding is **Wael Academy**. Page 1 is always the full‑page
**Wael Academy image cover** (niveau · matière · cours/exam name · offer logo — §8B).

Two book kinds share the exact same engine; only the content classification differs:
- **Cours book** — lessons (V1, V2, …), transcribed in full.
- **Exercices book** — exercise **statements only, no corrections** ("sans corrigé").

You may be given either. Detect it from the folder (see §2).

---

## 1. THE GOLDEN RULES (non‑negotiable)

**Content fidelity**
- **Content is sacred — verbatim.** Reproduce the source text exactly: same words, numbers,
  symbols, units, decimal commas (`0,63`), even source spelling/typos. No summarizing, no
  rephrasing, no invented content, no added commentary.
- **Never crop text.** Nothing that is *text* may be captured as an image. All body text
  (titles, définitions, énoncés, questions, options, table contents, figure‑external labels)
  is **transcribed** into real HTML. Cropping is reserved for **figures only** (see below).

**Figures — five rules (enforced in CSS):**

1. **Graphs are whole figures — never fragments.** Every graph/circuit/schéma is kept as one
   complete figure exactly as in the original PDF. Never cut a figure across a page break,
   never rebuild it from pieces. *(Enforced: `break-inside:avoid` on figures.)*
2. **Same sizes, order and layout as the original.** If the source shows 3 figures in a
   horizontal row with a given gap, reproduce that same row, same order, same relative sizes
   and gap (use `.figrow`). A figure's proportions must match the original.
3. **No figure captions, no invented labels.** Figures carry **no bottom title**, and do
   **not** add editorial labels the source didn't have (no `// définition`, `// on donne`
   kickers, etc.). Put the figure in bare. *(Enforced: `figcaption{display:none}` in flow.)*
4. **Every new chapter starts on a new page.** Wrap each chapter in
   `<section class="chapter">` — it forces a page break before it (the first chapter doesn't
   add a blank page).
5. **One swappable frame on every page.** Header + footer (no border) come from a single **frame
   preset** with **common book margins** defined in one place, applied identically to every page.
   Change the preset once → the whole book is reframed.

> Reconciling text vs figures: **transcribe all text; extract figures whole.** A diagram's
> *internal* labels ride along inside the extracted figure image (that's part of the figure).
> Everything that is prose/questions/options is typed out, never screenshotted.

> **Redraw is the default for geometric figures.** Figures split by kind, not by user request.
> **Line‑based figures — circuits, graphs, charts, and geometric shapes (triangle, rectangle,
> match‑shapes, axes/curves, any line‑based schéma) — are *always redrawn* as clean SVG**, never
> cropped: one whole figure, faithful topology and **every** label/value preserved (e.g. `R=500 Ω`,
> `C1=6 µF`, axes `U_C(v)` / `t(ms)`), same order & relative size as the source, still bare (no
> caption). **Non‑geometric figures — hand‑drawn biology diagrams, photos, textured schémas that
> can't be faithfully vectorized — stay *extracted whole* as PNG crops** (rule 1, the five figure
> rules). Rule of thumb: *if it's line‑based, redraw it; if it's pictorial, crop it; when heavily
> hand‑drawn and ambiguous, ask.* Figure mode is therefore decided **per figure by kind**, not set
> once per book, and each redrawn SVG is a separate external file. See §4 for the mechanics.

**Exercise books only**
- **Never leak an answer.** Omit every correction, worked solution, handwritten annotation and
  the green ✓ answer marks. QCM: list all options with none marked. Blanks (légendes, tables,
  profils) stay empty. A file named *Correction* may still hold the statement on page 1 — use
  only the statement pages.

---

## 2. Phase A — Discover & classify the folder

Given `SRC = <folder path>`:

1. **Walk it recursively** (`rglob("*.pdf")`). The tree is often messy: deep nesting,
   duplicate copies of the same file at different depths, inconsistent names.
2. **Classify every PDF** by filename + a peek at page 1:
   - `correction` if the name contains *correction* (exercise books: exclude, but check if
     page 1 is actually the statement).
   - `annotator` = the teacher's annotated copy (may carry handwriting/answers).
   - `statement` / `lesson` = the clean content.
   Prefer a clean version when several exist; if only an `annotator` exists, use it but
   ignore its handwriting/marks.
3. **Deduplicate** by content identity (chapter + lesson/exercise number + video), keeping the
   shallowest path. Nested duplicates are common.
4. **Order** = chapter number, then lesson/exercise number, then page order. If the user gave a
   **repartition** (a table mapping chapters → videos), that is authoritative — use it and
   confirm any conflict rather than silently reordering.
5. **Detect gaps** (a lesson/exercise with no statement) and **surface them** — never invent.
6. **Book kind:** if the folder is `Exercices…` or files are named *Exercice/Correction* →
   **exercices** book; if `Cours…`/lesson titles → **cours** book.

Write a **`manifest.json`** (the ordered work‑list): one entry per unit with
`{id, chapter, chapter_title, label, pdf_abs, statement_pages, note}`.

---

## 3. Phase B — Text is born‑digital: EXTRACT, don't OCR

**Check first whether the PDFs have a real text layer** — most Wael Academy PDFs do
(they are generated slides, not scans):

```python
import fitz
d = fitz.open(pdf); chars = sum(len(p.get_text("text").strip()) for p in d)
# chars > ~200  -> text layer present: EXTRACT text directly (fast, 100% verbatim)
# chars ~ 0     -> image-only scan: fall back to reading rasterized page images
```

- **If text layer present (the usual case):** pull text with `page.get_text("text")` (or
  `"blocks"`/`"dict"` to preserve reading order and grouping). This is near‑instant and exact
  — it removes the slow, error‑prone image‑reading step. Bonus for exercise books: the green ✓
  marks and handwriting are **graphics, not text**, so extraction naturally yields the clean
  statement without answers.
- **Only for figures** (and to verify layout/order) do you rasterize pages to PNG.
- **If truly image‑only:** rasterize at ~190–200 DPI and transcribe by reading each region
  (crop with PIL: grayscale + autocontrast + 3–4× upscale). Flag anything illegible; never
  guess.

Rasterize helper (PyMuPDF fallback when poppler/`pdftoppm` is absent on Windows):
```python
import fitz
m = fitz.Matrix(190/72, 190/72)
for i, pg in enumerate(fitz.open(pdf)):
    pg.get_pixmap(matrix=m).save(f"pages/{id}/p{i+1:02d}.png")
```

Drop **source furniture** (the academy top/bottom bars, socials, phone, the source's own
watermark) — that is not content; your frame replaces it. Keep all **body** text.

---

## 4. Phase C — Figures: redraw geometric, extract the rest WHOLE

**Split every figure by kind first (the §1 redraw default):**
- **Line‑based / geometric** — circuits, graphs, charts, axes/curves, triangles, rectangles,
  match‑shapes, any line schéma → **redraw as a clean external SVG** (the default; see *Figure
  mode* below).
- **Pictorial / non‑geometric** — hand‑drawn biology diagrams, photos, textured schémas that
  can't be faithfully vectorized → **extract whole as a PNG crop**, per the five figure rules.

For the pictorial figures, follow the five figure rules in §1. Concretely:

- **Extract each figure as ONE image** from the original PDF page (crop the figure's bounding
  box). Do **not** redraw/rebuild it from pieces; keep it exactly as printed.
- **Preserve size, order, and layout.** A horizontal trio stays a horizontal trio in a
  `.figrow` with matching relative widths and gap. Keep the figure's aspect ratio.
- **No captions, no added labels.** Insert the figure bare inside `<figure class="fig">`.
- **Never split a figure** across pages (the CSS keeps it whole).
- **Exercise books:** crop from a *clean* region — never include a green ✓, handwriting, or a
  filled‑in blank. If answers cover the whole figure, crop from the statement page; if none is
  clean, redraw a **blank** version (empty leader lines) — the only sanctioned redraw, and only
  to remove answers.
- Exclude the source watermark/logo from every crop.

Save crops to `figs/<id>_<name>.png` and reference them relatively.

**Figure mode (decided per figure, by kind — not one global switch):**
- **`redraw` — the default for geometric/line figures.** Rebuild each circuit / graph / chart /
  geometric shape (triangle, rectangle, match‑shapes, axes/curves, any line schéma) as clean
  `<svg class="figsvg">` in theme colours — *one whole figure*, faithful topology, **every** label
  and value preserved (e.g. `R=500 Ω`, `C1=6 µF`, axis names `U_C(v)` / `t(ms)`), same order and
  relative size as the source, bare (no caption). On‑brand, and removes handwriting/watermark
  automatically.
- **`extract-whole` — for pictorial/non‑geometric figures.** Keep the figure as the original image
  (the five rules). Fast and exact, but carries the source's raster look — reserved for hand‑drawn
  diagrams, photos and textured schémas that can't be faithfully vectorized.

**Every redrawn SVG is a separate external file — never pasted inline into `book.html`.** Save each
to `figs-svg/<id>_<name>.svg` and reference it from the HTML as an external image, marking the
figure with the `.figsvg` class:
```html
<figure class="fig figsvg"><img src="figs-svg/<id>_<name>.svg" alt=""></figure>
```
- **Why external → the book auto‑updates.** Because the SVG lives in the folder (not inlined),
  **editing `figs-svg/<id>_<name>.svg` and re‑rendering updates the book automatically**, with no
  change to the HTML. If a redrawn circuit or graph is wrong, the user fixes that one file directly
  and re‑renders — `book.html` is untouched.
- **Trade‑off — the HTML now needs its `figs-svg/` folder alongside it** (just like `figs/`). Once
  external SVGs are in use, the single‑file portable HTML option (base64‑inlining every asset) no
  longer applies; ship `figs-svg/` with the HTML.

---

## 4B. Phase C‑bis — Hybrid pages (printed text **+** handwriting)

Many Wael Academy pages are **hybrid**: part is machine‑printed (extractable text, printed
tables, a printed graph grid) and part is **handwritten ink** added in the annotator — filled‑in
table cells, curves drawn on the grid, and margin calculations (e.g. `t = 5·τ = 5·R·C`,
`si C↑ → temps de charge↑`). The text layer sees **only the printed part**; the handwriting
cannot be extracted normally. Handle the two layers separately, then decide by intent.

**Step 1 — separate the three layers**
1. **Printed text** → `page.get_text()` returns *only* this. Extract it (fast, verbatim). This
   alone gives you the clean printed statement/skeleton (blank tables, the empty grid).
2. **Handwriting** → not in the text layer. It is almost always **coloured ink** (pink / green /
   red / blue) sitting over **black** printed content, so you can isolate or remove it by colour:
   ```python
   from PIL import Image; import numpy as np
   a = np.asarray(Image.open(f"pages/{id}/p03.png").convert("RGB")).astype(int)
   sat = a.max(2) - a.min(2)                     # colourfulness
   ink = (sat > 40) & (a.max(2) > 60)            # saturated pixels = coloured handwriting
   clean = a.copy(); clean[ink] = 255            # wipe ink → printed‑only (black survives)
   Image.fromarray(clean.astype("uint8")).save(f"figs/{id}_doc_clean.png")   # blank printed figure
   # to READ the handwriting instead, keep only ink:  hand = 255*np.ones_like(a); hand[ink]=a[ink]
   ```
   (If the handwriting is **black** too, colour won't separate it — then isolate it by *region*,
   or just read it by eye from the raster.)
3. **Printed figures** (the grid/axes) → an `extract-whole` figure per §4, taken from the
   **cleaned** (ink‑removed) image so no hand‑drawn curve/answer rides along.

**Step 2 — decide by intent (this is the crux)**
- **Exercise book (sans corrigé):** the handwriting is the **answer/correction** → **OMIT it**.
  Keep the printed statement, leave the table cells **blank**, and use the **ink‑removed** grid
  (empty axes) as the figure. Result: a clean exercise the student can do. *(The page shown —
  Expérience 01, the C/R tables and the `U_C(v)` vs `t(ms)` grid — becomes: printed text +
  blank tables + empty grid; every pink/green value, drawn curve and margin calc is dropped.)*
- **Cours book / the user wants the handwriting kept:** the handwriting is **content** (a worked
  table, a derivation, a completed graph). You still **must not crop text** — instead **read the
  handwriting from the (ink‑isolated) image and transcribe it as normal typed text** into the
  right cells/paragraphs. For a completed graph you keep, either use **`redraw`** to reproduce
  the curves cleanly, or keep the whole figure as one image. Optionally set kept annotations in a
  `.note` so it's clear they were added by the teacher.
- **Illegible handwriting:** transcribe your best reading and leave
  `<!-- PROOFREAD: <id> pX — "<doubt>" -->`. Never guess a value or an answer.

**Rule of thumb:** *printed → extract; handwriting → omit (exercices) or read‑&‑transcribe
(cours); figures → extract the ink‑removed original (or redraw if asked). Text is never cropped —
handwriting that you keep is typed out, not screenshotted.*

---

## 5. Phase D — Design system (the house look)

Colored finish is the default (Wael Academy palette). Monochrome only if the user asks
("black & white / cheap printing"). RTL (`dir="rtl"`, Cairo/Tajawal) for Arabic content;
LTR (`dir="ltr"`, Sora) for French/English.

**Palette (CSS variables — do not invent new colors). The MAIN ACCENT is the green‑teal
gradient `#0FAB8F → #067360`; red `#F5322F` is the *secondary* accent — exercise chips **plus** a
few section titles / keywords (see the balance rule):**
```
/* MAIN ACCENT — green‑teal gradient. Used on solid shapes only: table headers,
   question circles, bullets, footer page badge, logo box / .idx chip,
   chapter band (.chapdiv) + conclusion (.conclusion) fill, cover rule */
--grad:linear-gradient(148deg,#0FAB8F 0%,#0D9C82 52%,#067360 100%)
--blue:#067360      /* deep accent — small numbers, borders, watermark, accent equations */
--teal:#0FAB8F      /* bright accent end                                    */
--loop:#0D9C82      /* logo loops (header + brand mark)                      */
--blue-dark:#045260 /* titles & wordmarks — ALSO the balance colour          */
--red:#F5322F       /* secondary accent: exercise chips + .t-red titles/words  */
--blue-soft:#E6F3F4 /* pale teal — callout fill + table sub‑row fill          */
--sub-ink:#045260   /* table sub‑row text */   --blue-line:#CDE7E4 /* hairline */
--fg:#0F2A31        /* body text (and +/− signs) */
--fg2:#3F5B62       /* softer text */   --fg3:#7C959B /* muted (footer) */
```

**Accent usage & balance (green leads, red punctuates).** Two accents share the page: **green‑teal
carries the brand and leads**, **red is the warm secondary** — aim for **both visible on every
page**, green dominant and red as the counterpoint, so neither floods.
- **Green — highlight the important bits.** Key terms, defined vocabulary, and the *important*
  equations/results get the accent: wrap words in `.t-blue` (deep `#067360`) or `.t-green` (bright
  `#0FAB8F`); wrap a key equation in `.eq-hi` (`<span class="eq-hi">\(…\)</span>` or
  `<div class="eq-hi">\[…\]</div>`) to render that math in accent green. The **gradient** itself is
  for solid shapes only (chips, table headers, question circles, bullets, CTA/page badge) — never
  for text.
- **Red — the second accent (titles + a few words).** Use `.t-red` (`#F5322F`) on the **main
  section titles** (the Roman‑numeral parts `I`, `II`, `III`…) and on a **handful of key words** per
  page, so red always shows up next to the green. Keep it *small* — the section titles plus a few
  words; red must punctuate, not compete. Red stays **text‑only** for emphasis (never a solid fill),
  the gradient/red chip still marks exercises, and in **exercise books** keep red off the options
  and answers so it isn't read as a correction.
- **Balance it — neither accent dominates.** Aim for green marking roughly the **top ~25–30 %**
  most‑important items, **red a smaller share** (titles + a few words), and the rest pulled back to
  the **balance colour** `.t-navy` (`#045260`, the deep title teal) or plain body `#0F2A31` — e.g.
  the first key equation green, the next deep‑teal, the section title red, so the eye isn't
  saturated.
- **Highlight / colour the standout words, symbols & equations (agent's pick).** Beyond coloured
  text, put a **highlighter wash** behind the words that most deserve the eye — `.hl-green` (green
  wash) or `.hl-red` (red wash); **you pick red vs green per word by whatever balances that page.**
  A highlight shouts louder than coloured text, so reserve it for the **single most important
  term/result per block** (one, maybe two), never every keyword. **Symbols & equations take colour
  too:** tint an inline symbol by wrapping its own maths — `<span class="t-green">\(\tau\)</span>` /
  `<span class="t-red">\(U_C\)</span>` — and tint a whole key equation green with `.eq-hi` or red
  with `.eq-red` (`<span class="eq-red">\(…\)</span>` / `<div class="eq-red">\[…\]</div>`). Same
  discipline as the colours — green leads, red punctuates, most text/maths stays plain; a page where
  everything is highlighted reads as noise. In **exercise books** keep red (text *or* highlight) off
  options/answers so it isn't read as a correction — prefer green there.
**Fonts:** `Sora` (Latin body/headings), `Cairo`/`Tajawal` (Arabic), `JetBrains Mono` (labels).

**Components (use ONLY these classes — they live in `assets/book-head.html`):**
| Purpose | Markup |
|---|---|
| Lesson/exercise header | `<div class="exh"><span class="idx">V1</span><h2>Titre</h2> …QR… </div>` — lessons: green gradient **logo box**; exercises: `<span class="idx ex">Ex 1</span>` = **red chip** |
| Chapter divider (green band) | `<div class="chapdiv"><div class="cn">Chapitre 1</div><h2>Titre</h2></div>` — **green‑gradient‑filled** band, white label + title; starts each chapter (§8) |
| Conclusion (green band) | `<div class="conclusion"><div class="ck">Conclusion</div><p>…</p></div>` — same **green‑fill** look as the chapter band, white text |
| Sub‑exercise (one file, several ex.) | `<div class="exsub">Exercice 2</div>` |
| Section sub‑title | `<p class="subhead">1. …</p>` |
| Lead / intro | `<p class="lead">…</p>`  · body `<p class="para">…</p>` · consigne `<p class="consigne">…</p>` |
| Données / definition callout | `<div class="data"><b>On donne :</b> …</div>` |
| Numbered questions | `<ol class="q"><li>…</li></ol>` → each number in a **green‑gradient filled circle** · sub `<ol class="sub">` · plain `<ol class="qn">` |
| QCM options (no answer mark) | `<ol class="q"><li>…?<ul class="opts"><li>a- …</li>…</ul></li></ol>` |
| Bullets / dashes | `<ul class="b">` · `<ul class="dash">` |
| Example | `<div class="ex"><span class="extag">Exemple</span> …</div>` |
| Note / remark | `<div class="note"><span class="kicker">// Remarque</span><div class="nb">…</div></div>` |
| Figure (bare) | `<figure class="fig"><img …></figure>` · redrawn (external SVG) `<figure class="fig figsvg"><img src="figs-svg/…svg" alt=""></figure>` · row `<div class="figrow">…imgs…</div>` — **container = graph‑paper card (see "Figure container" below); circuits & graphs get the SAME background** |
| Table (data / to fill) | `<table>…</table>` (leave answer cells empty) |
| Emphasis (green + red, balanced) | accent green `.t-blue`(#067360)/`.t-green`(#0FAB8F); **red `.t-red`(#F5322F) on section titles (I, II…) + a few words**; balance colour `.t-navy`(#045260). **`.t-red` is text‑only for emphasis (not a fill); in exercise books keep it off options/answers.** |
| Highlight (marker wash) | `<span class="hl-green">mot</span>` / `<span class="hl-red">mot</span>` — soft colour wash behind the **one** standout word/result per block (agent picks red vs green per page balance) |
| Accent equation / symbol | whole maths green `<span class="eq-hi">\(…\)</span>` / red `<span class="eq-red">\(…\)</span>` (or `<div …>\[…\]</div>`); single symbol `<span class="t-green">\(\tau\)</span>` / `<span class="t-red">\(U_C\)</span>` |

**Figure container (circuits & graphs — the SAME background).** Every figure — a **circuit**
schéma *and* a **graph**/courbe alike — uses the **same** `.fig` container by default: the **`ideé 1`
look**, a **graph‑paper card** (a fine teal millimetre grid with a heavier line every 5 squares)
inside a rounded hairline frame. **Do not style circuits and graphs differently** — same grid, same
frame, same padding; they must read as one family across the book.
```css
.flow .fig{
  position:relative; border:1px solid var(--blue-line); border-radius:12px; padding:16px;
  margin:4mm auto; overflow:hidden; display:block; break-inside:avoid; background-color:#fff;
  background-image:
    linear-gradient(rgba(6,115,96,.11) 1px, transparent 1px),
    linear-gradient(90deg, rgba(6,115,96,.11) 1px, transparent 1px),
    linear-gradient(rgba(15,171,143,.06) 1px, transparent 1px),
    linear-gradient(90deg, rgba(15,171,143,.06) 1px, transparent 1px);
  background-size:70px 70px, 70px 70px, 14px 14px, 14px 14px; background-position:center;
  -webkit-print-color-adjust:exact; print-color-adjust:exact;}
.flow .fig svg,.flow .fig img{display:block; margin:0 auto; max-width:100%; height:auto;
  position:relative; z-index:1;}
```
- **Empty‑background variant (on request):** set `background-color:#fff` → `transparent` (and drop any
  shadow) so the diagonal **WAEL ACADEMY** watermark shows through the grid. Circuits and graphs still
  stay identical — flip both, never just one.
- Grid opacity lives in the `.11` (major) / `.06` (minor) band; lower both together if it feels heavy.

**Math:** MathJax **CHTML** only (`tex-chtml.js`), never SVG (SVG prints bold). Inline `\(…\)`,
display `\[…\]`, escape literal `<`/`>` as `&lt;`/`&gt;`, single backslashes.
**Numerals:** standard Western digits (1, 2, 3…) even in Arabic, unless the user wants ٱ٢٣.

---

## 5B. Phase D‑bis — Templates / skins (re‑skin the base on request)

The base build (§5) is the **source of truth**: colored flowing house style, verbatim content, real
figures. A **skin** re‑dresses that finished base **without touching content** — same `book.html`
body, same `fragments/`, same `figs‑svg/`, same frame; only **CSS** is added (plus, for some skins,
one webfont `<link>` and one inline SVG `<filter>`). Each skin is emitted as a **separate
deliverable** `book-<skin>.html` + `book-<skin>.pdf`; **the base is never modified**. Skins
**compose** (e.g. `boxed` + `hand`).

**Workflow.** Build the base once. Then, when the user says *"make me a boxed one"* / *"a handwritten
one"* / *"black & white"*, apply the matching skin below and hand back `book-<skin>.pdf` — no
re‑transcription, no re‑drawing.

**How a skin is applied (mechanically — a post‑process on the finished `book.html`):**
1. Read `book.html`.
2. **(a)** add the skin's toggle class to the flow wrapper (`<div class="flow colored">` →
   `class="flow colored boxed"`, `… hand`, `… mono`), and/or **(b)** append the skin's CSS block
   right before `</style>`. For `hand` also inject the font `<link>` before `</head>` and the
   `<filter>` SVG just before the flow `<div>`.
3. Write `book-<skin>.html`; render with `render_stable.py` → `book-<skin>.pdf`.
4. **Never** edit `fragments/*`, `figs‑svg/*`, or the frame. Content stays byte‑identical; only
   presentation changes.

Skins use **only** the §5 palette + opacity scale — **no new colours**, no kids‑magazine drift.

### The container vocabulary (the kit every box‑type skin draws from)

So skins stay one family, all containers are built from a small kit:
- **Fills:** white `#fff` · gray `--panel` · teal `--blue-soft` · red wash `--red-wash`.
- **Edges (inline‑start):** gradient spine `--grad` · teal tick `--teal` · red block `--red`.
- **Frame:** `1px solid var(--blue-line)`, radius **9–14 px**.
- **Depth:** subtle `box-shadow:0 1px 3px rgba(6,115,96,.05–.06)`.
- **Header bar:** `linear-gradient(90deg,var(--blue-soft),transparent)` + red inline‑start edge.
- **Paper:** the millimetre **graph‑paper card** (the default figure container, §5).

### Skin `boxed` — contextual containers (each content type its OWN box, not one box for all)

Toggle: add `boxed` to `.flow`. The point is **variety by role** — narrative breathes open, only the
"special" blocks get boxed, and each box type signals what it holds. Where each is used:

**Fill rule (watermark‑friendly).** Box **fills are transparent** so the diagonal WAEL ACADEMY
watermark shows through every box — a box is defined by its **border + inline‑start edge + soft
depth**, never by a solid fill. The **only filled container is the chapter band** (`.chapdiv`, green
gradient); it stays filled and covers the watermark by design. No white/gray/teal panel fills.

| Content type | Container (boxed skin) |
|---|---|
| Section title (`.subhead`, roman I/II…) | **red inline‑start edge**, no fill (open header) |
| Narrative (`.para`) | **open** — no box (the breathing connective tissue) |
| Lead / intro (`.lead`) | **teal tick**, open |
| Enumerations (`ul.b`, `ul.dash`) | **hairline panel, transparent fill** (radius 11px) |
| Questions / exercises (`ol.q`, `ol.qn`) | **transparent panel + gradient spine** (inline‑start) + soft depth |
| Circuits / graphs (`figure.fig`) | **graph‑paper card** — the base default; keep it (its faint grid lets the watermark read through too) |
| Données / définition (`.data`) | **teal‑edged card, transparent fill** |
| Note / remark (`.note`) | **dashed card**, transparent fill |
| Unit header (`.exh`) | **transparent rounded card** + soft depth |
| Chapter band (`.chapdiv`) | **FILLED green gradient** — the sole filled box; keep it |

```css
/* ===== SKIN: boxed — append before </style>, add `boxed` to .flow =====
   FILL RULE: every box background is `transparent` so the .wm watermark reads through it.
   Boxes are defined by border + inline-start edge + soft depth, never by fill.
   The ONLY filled container is the chapter band (.chapdiv) — left untouched below. */
.flow.boxed section.chapter > p.subhead{position:relative;font-family:var(--latin);font-weight:800;
  font-size:12pt;background:none;
  border:none;border-inline-start:5px solid var(--red);border-radius:0 9px 9px 0;padding:9px 16px;
  margin:6mm 0 3mm;break-after:avoid;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
.flow.boxed section.chapter > p.para{border:none;background:none;padding:0 1mm;margin:2.6mm 0;}
.flow.boxed section.chapter > p.lead{border:none;background:none;border-inline-start:3px solid var(--teal);
  padding:1px 0 1px 12px;margin:3mm 0;}
.flow.boxed section.chapter > ul.b,
.flow.boxed section.chapter > ul.dash{background:transparent;border:1px solid var(--blue-line);
  border-radius:11px;padding:11px 18px 11px 32px;margin:2.6mm 0;break-inside:avoid;}
.flow.boxed section.chapter > ol.qn,
.flow.boxed section.chapter > ol.q{position:relative;background:transparent;border:1px solid var(--blue-line);
  border-radius:11px;padding:13px 16px 9px 34px;margin:3mm 0;break-inside:avoid;
  box-shadow:0 1px 3px rgba(6,115,96,.06);}
.flow.boxed section.chapter > ol.qn::before,
.flow.boxed section.chapter > ol.q::before{content:"";position:absolute;top:11px;bottom:11px;
  inset-inline-start:0;width:4px;background:var(--grad);border-radius:0 4px 4px 0;}
.flow.boxed .data{background:transparent;border:1px solid var(--blue-line);
  border-inline-start:4px solid var(--teal);border-radius:11px;
  box-shadow:0 1px 3px rgba(6,115,96,.05);margin:2.8mm 0;}
.flow.boxed .note{background:transparent;margin:2.8mm 0;break-inside:avoid;}
.flow.boxed .exh{background:transparent;border:1px solid var(--blue-line);border-radius:13px;padding:9px 13px;
  break-inside:avoid;box-shadow:0 1px 3px rgba(6,115,96,.05);}
/* .chapdiv (chapter band) is intentionally NOT listed here — it keeps its filled green gradient. */
/* circuits/graphs keep the base graph-paper card; its faint grid lets the watermark read through too. */
```

### Skin `hand` — handwritten notebook

Toggle: add `hand` to `.flow`, load the fonts, inject the two roughen filters.
- **Type:** override the font vars to handwriting — `--latin/--ar/--arb:'Kalam'`, `--mono:'Caveat'`.
- **Figures:** keep the graph‑paper card; wobble the ink — `filter:url(#handdrawn)` on `.fig svg`.
- **Math:** MathJax has no handwritten font — apply a *light* `filter:url(#handdrawn-soft)` to
  `mjx-container` so it reads hand‑inked but stays legible (never the strong filter — it garbles
  subscripts).

```html
<!-- before </head> -->
<link href="https://fonts.googleapis.com/css2?family=Caveat:wght@400;500;600;700&family=Kalam:wght@300;400;700&display=swap" rel="stylesheet">
<!-- just before <div class="flow …"> : the roughen filters -->
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <filter id="handdrawn" x="-5%" y="-5%" width="110%" height="110%">
    <feTurbulence type="fractalNoise" baseFrequency="0.017" numOctaves="2" seed="7" result="n"/>
    <feDisplacementMap in="SourceGraphic" in2="n" scale="2.6"/></filter>
  <filter id="handdrawn-soft" x="-4%" y="-4%" width="108%" height="108%">
    <feTurbulence type="fractalNoise" baseFrequency="0.014" numOctaves="2" seed="4" result="ns"/>
    <feDisplacementMap in="SourceGraphic" in2="ns" scale="1.3"/></filter></svg>
```
```css
/* ===== SKIN: hand — append before </style>, add `hand` to .flow ===== */
.flow.hand{--latin:'Kalam',cursive;--ar:'Kalam',cursive;--arb:'Kalam',cursive;--mono:'Caveat',cursive;}
.flow.hand .fig svg{filter:url(#handdrawn);}
.flow.hand mjx-container{filter:url(#handdrawn-soft);}
```

### Skin `mono` — black & white (cheap printing)

Toggle `mono` (already defined in §5's mono block and §7): pure‑gray tokens, no green/red, shape‑based
markers. Structure identical; only the palette flips.

### General rule — a NEW content type appears (how the template grows)

When a fragment introduces a content type **not** in the tables above:
1. **Classify** it into one of: *structural header · narrative · grouped list · interactive
   (questions) · callout/aside · figure · emphasis · result/answer*.
2. **Assign a container** from the vocabulary kit, matching the visual weight of its siblings —
   e.g. a **warning aside** → dashed card with a `--red` edge; a **key result/answer** → teal info
   card with a gradient spine; a **timeline/steps** → gray panel with numbered gradient chips. Use
   **only** the palette + opacity scale; keep the clean xAI restraint.
3. **Flag it** inline `/* predicted default */`.
4. **Append its row to the boxed table above (and to `assets/book-head.html`)** so the template is
   complete next time. *This is the whole point of a template guide: every new type is captured here
   once, then reused — the guide is updated, not re‑invented.*

### Deliverables

Skins land beside the base in `work/<Book>/`: `book-<skin>.html` + `book-<skin>.pdf` (build
artifacts). Only when the user **picks** a skin as the final look do you copy it to
`output/<Book>/` under the clean deliverable name (§9.1). The base and every skin share the same
`figs‑svg/` and `qr/`.

---

## 6. Phase E — The Frame preset (rule 5: one place)

Everything that frames a page lives in **one preset** and repeats identically on every page.
Edit it once → the whole book is reframed. **No page border** — the frame is only **header +
footer + watermark + margins**. The preset has four parts, all colocated:

**(a) `<body>` data attributes** — the brand data (this is the default Wael Academy preset):
```html
<body dir="ltr" lang="fr"
      data-brand="Wael Academy"
      data-handle="@WaelAcademy"
      data-tagline="في تُرابنا.. مغامرة بمغامرة"
      data-phone="+(216) 50 404 334"
      data-site="www.WaelAcademy.com"
      data-offre="{{OFFRE}}"
      data-cta="سجل معانا وأقرى عن بعد مع منصة Wael Academy"
      data-subject="{{SUBJECT}}"
      data-watermark="Wael Academy">
```

**(b) Header & footer** (the *only* running furniture — no page border; drawn once per page by
`render_flow.py` from the `data‑*` attrs. Build them with **inline SVG + system fonts** — Chromium's
running header/footer can't load web fonts, so approximate Baloo 2 / Sora with the nearest system
faces (**Segoe UI / Tahoma / Arial**); only the *typeface* is a system substitute — gradient, icon
shapes, pill shapes, shadows and layout stay faithful. **Hairline top/bottom borders (`#c5dde0`)**
separate the frame from the body.

- **Header (top band)** — brand cluster on the start side, section pill on the end side:
  - a **gradient logo box** (~44 px, radius ~12 px, `linear-gradient(155deg,#0fab8f 0%,#067360 100%)`,
    soft inner + drop shadow) holding a **white rounded monitor screen with a stand and two
    interlocking loops** (loops in `#0d9c82`) — inline SVG;
  - beside it a **two‑line wordmark**: **`Wael Academy`** in deep teal `#045260` over the Arabic
    **tagline** `في تُرابنا.. مغامرة بمغامرة` (`data-tagline`, `dir="rtl"`) in green `#12a30a`;
  - on the far (end) side a **rounded pale subpill** (`#f2f9fa` fill, `#c5dde0` border, radius 999px)
    carrying the running **section label** in deep teal `#045260` — wired to `data-subject`, never
    hardcoded.
- **Footer (bottom band)** — offer logo + social pill on the left, Wael Academy contact pills +
  page badge on the right (always laid out left→right, also in RTL books):
  - the **offer logo** (~30 px high) = `logos/<data-offre>.png`, embedded by `render_flow.py` as a
    data URI (running templates can't load files). `data-offre` is filled by `build_book.py` from
    `book.config.json`: `footer_offre`, else `cover_offre` (§8B), else **`Bronze`**. Use only a
    file name that exists in `logos/` — if it's missing the footer renders without a logo and the
    renderer prints `!! offer logo not found`;
  - a **teal social pill** (`linear-gradient(90deg,#3aa9ab,#1b7880)`, radius 999px) holding **four
    white‑circle icons — Facebook · Instagram · TikTok · YouTube** (teal glyphs) then
    **`@WaelAcademy`** (`data-handle`) in bold white;
  - a **website pill** (same teal, white globe icon): **`www.WaelAcademy.com`** (`data-site`);
  - a **phone pill** (same teal, white handset icon): **`+(216) 50 404 334`** (`data-phone`).
    These are the **Wael Academy** contacts — **never** the old WaelDocuments ones
    (`waeldocuments.com` / `+216 50 40 40 42`); if an old book still carries them, replace them;
  - a **gradient rounded page‑number tile** (~26 px, radius ~8 px, same gradient, white number) with
    the `/ N` total (`#7c959b`) beside it — the page number and total are Chromium's **live counters**
    (`pageNumber` / `totalPages`), never hardcoded.
- Align the header/footer template side padding to the side margin (`padding:0 15mm`).
- (Swap what goes where here to rebrand.)

**(c) Watermark** — **one single** faint **`WAEL ACADEMY`** wordmark running the page diagonal
**bottom‑left → top‑right**, repeated (via `position:fixed`) on every page. Use **real HTML text**
— **NOT** an SVG `background-image`. (Chromium rasterizes background SVGs at ~screen resolution then
scales them up for print → *pixelated*. Real `<span>` glyphs stay crisp at print resolution.)

Put `<div class="wm">` as a **body child, before `.flow`**, and make `.flow` transparent in print so
the fixed watermark shows through behind the content:
```html
<div class="wm" aria-hidden="true"><span>WAEL&nbsp;ACADEMY</span></div>
```
```css
.wm{position:fixed; inset:0; z-index:0; pointer-events:none; display:flex;
    align-items:center; justify-content:center; overflow:hidden;
    -webkit-print-color-adjust:exact; print-color-adjust:exact;}
.wm span{font-family:var(--mono); font-weight:800; font-size:76.8pt; letter-spacing:.16em;
    color:var(--blue); opacity:.06; white-space:nowrap; transform:rotate(-54deg);}
.wm.mono span{ color:#000; opacity:.05; }        /* monochrome finish */
.flow{ background:transparent; }                 /* so the fixed .wm shows through in print */
@media screen{ .flow{ background:#fff; } }       /* keep the page white on screen */
```
- `position:fixed` + centered + `rotate(-54deg)` (≈ the A4 corner‑to‑corner angle) makes the single
  wordmark span the sheet diagonally and repeat identically on every printed page. `font-size` sets
  the scale — **76.8 pt** (0.8× the earlier 96 pt); bump it to reach further into the corners.
- Opacity ~0.06 (0.045–0.07); teal on the colored finish, black on mono. Change the `WAEL ACADEMY`
  wording once to re‑brand the watermark everywhere.

**(d) Margins** (set once in `render_flow.py`) — tuned so the header/footer sit **close to the
body** (no big void), the text block is wide, and the **binding edge is safe for spiral/coil
binding**:

| Margin | Value |
|---|---|
| **Top** | **24 mm** (opens a gap between the header hairline and the body) |
| **Bottom** | **13 mm** |
| **Left / Right** | **15 mm** (spiral-binding clearance — see note below) |

```python
margin = { "top":"24mm", "bottom":"13mm", "left":"15mm", "right":"15mm" }
```
Chromium anchors the running **header** near the top edge and the **footer** near the bottom edge, so
the **top margin sets where the body begins** — 24 mm leaves a comfortable gap below the header
hairline (16 mm ran the body right up against it). The footer sits at a **fixed offset Chromium won't
shrink via the margin**, so it is nudged down onto the bottom edge with `transform:translateY(3.5mm)`
in its template (bottom margin 13 mm is the effective floor). Match the header/footer template side
padding to the side margin (`padding:0 15mm`).

> **Spiral / coil binding — why the sides are 15 mm, not 10 mm.** These books are punched
> along one edge and bound with a plastic/metal coil. Punched holes are ~4 mm across, centred
> ~5–6 mm from the paper edge, so their inner edge lands ~8 mm in. A 10 mm side margin left only
> ~2 mm between the coil and the first character — the loops crowd (and can punch through) the
> text. **15 mm** gives clean clearance. The margin is kept **symmetric** (both sides 15 mm) on
> purpose: it is direction-agnostic, so it is safe whether the book binds on the **left** (French /
> LTR) or the **right** (Arabic / RTL) without any per-book change. If you ever need to reclaim the
> ~5 mm on the outer edge, switch to an asymmetric ~18 mm binding-edge / ~10 mm outer-edge scheme —
> but then the wide edge must follow the reading direction (right for RTL, left for LTR).

> Do **not** scatter framing into fragments. Fragments contain *content only*. The frame is
> global. Changing `data-*`, the header/footer templates, the `.wm` watermark, or the margin
> block reflows every page consistently. **There is no page border.**

---

## 7. Phase F — QR emplacement (one per converted unit → its video)

Every converted PDF part (each **V** / **exercise**) carries a **QR emplacement**: a small titled
card holding a QR code that links to **that unit's video**. **You fill the QR yourself** — the agent
only prepares the **empty slot** (title + empty SVG). You paste your own QR SVG in later.

**(a) Empty QR slot per unit.** For each unit `<id>`, the agent creates `qr/<id>.svg` as an **empty
placeholder** (a dashed box) and references it. You later replace that file with your real QR SVG,
**keeping the same filename**. Filenames are the manifest `id`s, so `qr/v1.svg` ↔ V1,
`qr/c1e1.svg` ↔ chapter 1 · exercise 1.

Placeholder `qr/<id>.svg` (default until you fill it):
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect x="2" y="2" width="96" height="96" rx="8" fill="#f2f8f8" stroke="#cde7e4" stroke-dasharray="5 4"/>
  <text x="50" y="46" font-family="monospace" font-size="11" fill="#7c959b" text-anchor="middle">QR</text>
  <text x="50" y="63" font-family="monospace" font-size="6"  fill="#a9c0c4" text-anchor="middle">vidéo</text>
</svg>
```

**(b) The emplacement (title + QR slot)** — placed at the end of each unit's `.exh` header:
```html
<div class="exh">
  <span class="idx">V1</span><h2>Titre du cours</h2>
  <div class="qrcard">
    <div class="qrt">Vidéo du cours</div>
    <div class="qrslot"><img src="qr/v1.svg" alt="QR vidéo V1"></div>
  </div>
</div>
```
```css
.exh .qrcard{margin-inline-start:auto; flex:0 0 auto; display:flex; flex-direction:column;
  align-items:center; gap:3px; width:26mm;}
.qrcard .qrt{font-family:var(--mono); font-size:6.5pt; letter-spacing:.1em; text-transform:uppercase;
  color:var(--teal); text-align:center;}
.qrcard .qrslot{width:24mm; height:24mm; padding:1.5mm; background:#fff; border:1px solid var(--blue-line);
  border-radius:8px; display:flex; align-items:center; justify-content:center;}
.qrcard .qrslot img,.qrcard .qrslot svg{width:100%; height:100%; display:block;}
```
- **Title** = a short label above the QR (default `Vidéo du cours`; for exercises `Vidéo de
  l'exercice`). Editable per book.
- **Slot** = a 24 mm white rounded box holding `qr/<id>.svg`. Keep it **≥ 15 mm** so it scans in print.
- The QR is **not** a figure under the five figure rules — it is brand furniture, so it keeps its title.

**To fill a QR:** open `qr/<id>.svg`, paste in your exported QR SVG (or overwrite the file), keep the
filename, and re‑render — the book picks it up. Empty slots simply print the dashed placeholder.

> *Optional auto‑fill:* if you already have the video URLs in one file, generate all the QR SVGs at
> once with **segno** instead of pasting by hand:
> ```python
> import segno, json, pathlib
> for key, url in json.loads(pathlib.Path("book.urls.json").read_text("utf-8")).items():
>     if url: segno.make(url, error='m').save(f"qr/{key}.svg", scale=6, border=2, dark="#045260", light=None)
> ```

---

## 8. Phase G — Chapters & pagination

> **A new chapter ALWAYS starts on a fresh page — never under the previous chapter's content.**
> Each chapter (its divider band + all its units) begins at the **top of a new page**. Chapter
> breaks — together with the front‑matter breaks (cover alone, then Sommaire) — are the only
> deliberate page breaks in the book; everything else flows continuously. (Common mistake: a
> chapter divider that flows inline under the previous chapter — don't; force the break.)

- Wrap **each chapter** in `<section class="chapter">…</section>`, and force a page break **after
  the cover and after the Sommaire** as well — so the **cover stands alone on page 1**, the
  **Sommaire is alone on the next page**, and every chapter begins on a fresh page (the first
  chapter lands on a fresh page because the TOC's break pushes it there):
  ```css
  .flow .cover{break-after:page;}          /* cover alone on page 1 */
  .flow .toc{break-after:page;}            /* Sommaire on its own page, right after the cover */
  .flow .chapter{break-before:page;}
  .flow .chapter:first-of-type{break-before:auto;}
  ```
  Inside each chapter, start with a **green‑gradient‑filled** chapter divider band (`.chapdiv`,
  white label + title), then its lessons/exercises. A **`.conclusion`** block (same green fill)
  closes a chapter/lesson when there's a conclusion.
- **Within** a chapter, content flows freely; only atomic blocks stay whole:
  ```css
  .flow .fig,.flow figure,.flow img,.flow table,.flow .chapdiv,.flow .exh{break-inside:avoid;}
  .flow h1,.flow h2,.flow .exh,.flow .subhead,.flow .chapdiv{break-after:avoid;}
  .flow figcaption{display:none;}         /* rule 3 */
  ```
- Never insert empty spacers to "push" content (that recreates the wasted‑space problem). Let
  text break naturally; only figures/tables/headers are kept whole.
- Front matter: the **image cover** (§8B) **alone on page 1**, then a **Sommaire**
  (chapters, with the lesson/exercise labels) **on its own page next**. The image cover is NOT part
  of the flow — it is rendered separately and prepended to the PDF — so `book.html` starts with the
  Sommaire (`.toc` `break-after:page`). The old in‑flow text cover (`.cover`: title, subtitle,
  `Pr. …`) is legacy: only emitted when `book.config.json` has `"cover": "html"`.

---

## 8B. Phase G‑bis — The cover page (niveau · matière · cours/exam · offer logo)

> **Every book's page 1 is the Wael Academy image cover**, built from the fixed template
> `Book Cover.png` (blue background, Wael Academy logo top, green band, red band, contact footer).
> The agent only fills four slots; it never redraws or edits the template itself.

**What goes where (top → bottom):**

| Slot | Content | Font | Source |
|---|---|---|---|
| **Green band** | the **niveau** (e.g. `Bac — Mathématiques`) | **Lalezar** | key of `niveaux-matieres.json` |
| **Red band** | the **matière** (e.g. `Math`, `فيزياء`) | **FC Albert Arabic** | an entry under that niveau in `niveaux-matieres.json` |
| **Line under the red band** | `<label> <name>` — the **lesson or exam name**, e.g. `الدرس: TP1 création base de données`, `الامتحان: Devoir de synthèse n°1` | **FC Albert Arabic** | the source document (see below) |
| **Under that** | the **offer logo** (`خطوة بخطوة`, `Bronze +`, `عرض الأوائل`, …) | — | one PNG from `logos/` |

**Rules for filling the slots:**
1. **Niveau & matière come from `niveaux-matieres.json` only — copied character‑for‑character**
   (same accents, same `—` dash, same Arabic/French spelling as the JSON). Pick the JSON key that
   matches the source's level/section and the subject entry under it. Never invent or translate a
   niveau/matière; if the source's subject isn't listed under its niveau, **ask the user**.
2. **Cours / exam name = verbatim from the source** (its title page, header, or the folder name if
   the source has no title). Keep the source's language and spelling (`TP1 création base de
   données` stays French inside the Arabic line — the tool isolates its direction automatically).
3. **Label** before the name, chosen by what the book is:
   - `الدرس:` — a lesson / cours (default)
   - `الامتحان:` — an exam / devoir / bac paper
   - `السلسلة:` — an exercise series
   - a whole‑trimester or whole‑subject compilation with no single title → **omit the line**
     (no `--cours`); the label is then hidden too.
4. **Offer logo** = the file name (without `.png`) of one image in `logos/`. Use the offer the user
   names; default **`خطوة بخطوة`** when none is given. Never use a logo that isn't in `logos/`.
5. **Fonts:** Lalezar loads from Google Fonts. FC Albert Arabic is a commercial font: the tool
   uses it from `tools/wael/cover/fonts/` when the file is there, otherwise falls back to Cairo
   Black and prints `FC Albert Arabic not found -> Cairo fallback` — mention that in the hand‑off.
6. **Long text never overflows:** each line auto‑shrinks to fit its band. Don't abbreviate or
   rewrite a long name to make it fit.
7. **Don't move the bands or the logo** per book; positions are fixed in
   `tools/wael/cover/build_cover.py` (green 27.4–35.9 %, red 37.5–43.1 %, name line ≈ 44.6 %,
   logo 52–79 % of the page height). Change them there, once, for all books.

**Record the cover in `book.config.json`** (so a rebuild reproduces it):
```json
"cover": "image",
"cover_niveau":  "Bac — Économie & Gestion",
"cover_matiere": "Informatique",
"cover_label":   "الدرس:",
"cover_cours":   "TP1 création base de données",
"cover_offre":   "خطوة بخطوة"
```

**Build it — automatic.** `render_flow.py` (tools/wael/book-engine) reads the `cover_*` fields
of the `book.config.json` next to `book.html` and, right after rendering, builds the cover and
inserts it as **page 1 of `book.pdf`** (also writes `cover.html|pdf|png`). So filling the config
is all the agent has to do; every re‑render re‑adds the cover. It is skipped when `"cover"` is
`"html"` / `"none"` or `cover_niveau` is empty. The page‑number counter in the footer starts on
the page after the cover (the cover itself has no frame).

Manual equivalent (e.g. to preview `cover.png` before the render, at the ⏸ STOP — drop `--prepend`):
```
python tools/wael/cover/build_cover.py \
  --niveau  "<cover_niveau>"  --matiere "<cover_matiere>" \
  --label   "<cover_label>"   --cours   "<cover_cours>" \
  --logo    "<cover_offre>.png" \
  --out     "work/<Book Name>/cover" \
  --prepend "work/<Book Name>/book.pdf"
```
- Writes `work/<Book Name>/cover.html|pdf|png` and inserts the cover as **page 1 of `book.pdf`**.
- Safe to re‑run: if `book.pdf` already has a Wael cover it is **replaced, not stacked**.
- Show the user `cover.png` together with `book.html` at the ⏸ STOP (§9) so the cover text gets
  proofread in the same review (you may build the cover without `--prepend` first for that).

**Stand‑alone covers (no book):** `python tools/wael/cover/gen_all_covers.py` renders every
offer × niveau × matière cover (no cours line) into
`cover/<offre>/<niveau>/<matière>/<matière> - <niveau> - <offre>.pdf|png`; existing files are
skipped (`--force` to redo, `--only "<offre>"` for one offer). Re‑run with `--force` after the
JSON, the template, the logos or the fonts change.

---

## 9A. Phase H — Assemble → render → verify

> **⏸ STOP — hand `book.html` to the user before you render the PDF.** Rendering is **no longer
> automatic**. Once `book.html` is assembled (cover + TOC + chapters + fragments + frame + external
> `figs-svg/`), **stop and hand `book.html` to the user to verify.** Only after the user reviews it
> and **explicitly says to render** do you run `render_flow.py` → PDF. Never auto‑render.

## 9B. Phase H‑bis — CTA stickers fill the empty space (post‑render, auto from folder)

> **Stickers land in the page's real empty space — never over text or figures.** Because the
> book flows page‑to‑page, empty space only *exists* once the PDF is rendered. So stickers are a
> **post‑render pass**, not frame furniture (unlike the watermark, which is fixed and rides on top
> of content). This pass runs **after** `book.pdf` exists, finds the blank regions on each page,
> and fits the best‑matching sticker into each.

**What it does.** After rendering, scan every page for genuine whitespace (the wasted space at the
bottom of short pages, gaps beside a small figure, etc.) and place **up to 2–3 CTA stickers per
page** into it. Never over ink. A full page simply gets fewer stickers, or none. (You cannot have
"2–3 on every page" *and* "never covers content" — content wins.)

**Stickers come straight from the folder.** The agent reads every SVG in `stickers/` and uses them
directly — **no placeholders, no fill‑it‑yourself step**. Drop your CTA designs into `stickers/`
and the pass picks them up. Each sticker keeps its **own aspect ratio** (from its `viewBox`);
stickers are *not* forced to 1:1.

**The gap drives the choice (not a fixed square).** For each empty region the scanner measures its
**shape** (width ÷ height). It then chooses the sticker whose aspect ratio is **closest** to that
gap, and scales it to fit inside **without distortion** (letterboxed within the gap). A wide gap
gets a wide sticker; a tall gap gets a tall one. So the empty space proposes the best sticker for
its shape.

**How it works (per page):**
1. Rasterize each rendered page to an image (~150 DPI).
2. **Detect empty rectangles** — find blank areas (near‑white, no ink) big enough to be useful,
   staying clear of the header/footer bands. The faint `.wm` watermark reads as near‑white, so a
   sticker may sit over it — just not over real text/figures.
3. For the 2–3 largest, well‑spread gaps: **match the best‑fit sticker** by aspect ratio, scale to
   fit inside (keep proportions), place it. If no gap fits, skip the page — never force one in.
4. Re‑save → final PDF.

```python
import fitz, numpy as np, pathlib, xml.etree.ElementTree as ET

DPI = 150
px  = lambda mm: int(mm / 25.4 * DPI)
MIN_W, MIN_H = px(20), px(14)          # smallest gap worth a sticker

# --- load every sticker in the folder, with its natural aspect ratio ---
def svg_ratio(p):                       # width/height from viewBox (or w/h attrs)
    r = ET.parse(p).getroot()
    vb = r.get("viewBox")
    if vb: _, _, w, h = map(float, vb.split()); return w / h
    return float(r.get("width", 1)) / float(r.get("height", 1))

stickers = [(p, svg_ratio(p)) for p in sorted(pathlib.Path("stickers").glob("*.svg"))]

doc = fitz.open("book.pdf")
for page in doc:
    pm  = page.get_pixmap(matrix=fitz.Matrix(DPI / 72, DPI / 72))
    img = np.frombuffer(pm.samples, np.uint8).reshape(pm.h, pm.w, pm.n)[:, :, :3]
    ink = img.min(2) < 240                         # not near-white = content

    # find blank rectangles (simple grid scan; grow each seed to a max empty box)
    top, bot, step = px(18), pm.h - px(22), px(6)  # keep out of header/footer
    gaps = []
    for y in range(top, bot, step):
        for x in range(px(12), pm.w - px(12), step):
            if ink[y, x]:  continue
            w = h = 0
            while x + w < pm.w - px(12) and not ink[y:y + MIN_H, x:x + w + step].any(): w += step
            while y + h < bot           and not ink[y:y + h + step, x:x + w].any():     h += step
            if w >= MIN_W and h >= MIN_H: gaps.append((x, y, w, h))

    gaps.sort(key=lambda g: g[2] * g[3], reverse=True)     # biggest first
    picks, used_y = [], []
    for g in gaps:                                          # keep 2-3, spread apart
        if all(abs(g[1] - uy) > MIN_H for uy in used_y) and len(picks) < 3:
            picks.append(g); used_y.append(g[1])

    scale = 72 / DPI
    for (x, y, w, h) in picks:
        gap_ratio = w / h
        art, _ = min(stickers, key=lambda s: abs(s[1] - gap_ratio))   # best-fit shape
        rect = fitz.Rect(x, y, x + w, y + h) * scale
        page.insert_image(rect, filename=str(art), keep_proportion=True)  # no distortion

doc.save("book.stickered.pdf")
```

> **Rule of thumb:** *watermark = fixed, on top, every page; CTA stickers = post‑render, in the
> gaps, best‑fit by shape, only where there's room.* Content is never covered — a full page just
> gets fewer stickers.

**Wire it into the pipeline:**
- **One‑command flow (§10)** — add after the render step:
  `9b. place CTA stickers → scan pages, fit best‑matching sticker from stickers/ into each empty gap (post‑render)`
- **Verify checklist (§9)** — add:
  `[ ] CTA stickers pulled from stickers/, best‑fit by shape, sitting only in empty space — none over text/figures; full pages have fewer or none.`

### 9.1 Folder structure — where everything goes

Two folders, always. **Scratch/build** lives under `work/`, **final deliverables** under
`output/`. `<Book Name>` is a clear, filesystem‑safe name derived from the source + kind, e.g.
`Cours SVT 2eme annee` or `Exercices SVT 2eme annee - Trimestre 1 (sans corrige)`.

**A. Work / build folder (all scratch + intermediates):**
```
work/<Book Name>/
  assets/book-head.html   # inlined theme + components + frame CSS (this guide's CSS)
  build_book.py           # cover + TOC + chapter sections + fragments  → book.html
  split_pdfs_mupdf.py     # rasterize pages (PyMuPDF fallback)
  manifest.json           # the ordered work-list (§Appendix)
  pages/<id>/p01.png …    # rasterized source pages (for figures / layout / OCR fallback)
  figs/<id>_*.png         # extracted-whole (pictorial) figures
  figs-svg/<id>_*.svg     # redrawn geometric figures — external; edit + re-render to update (§4)
  qr/<id>.svg             # QR emplacement slots — EMPTY placeholders you fill by hand (§7)
  fragments/<id>.html     # per-unit verbatim transcription (body only)
  book.urls.json          # OPTIONAL: video URLs if you auto-fill QRs with segno (§7 note)
  gen_qr.py               # OPTIONAL: book.urls.json → qr/*.svg
  book.config.json        # title/subject + the cover_* fields (§8B)
  cover.html cover.pdf cover.png   # the image cover (§8B), prepended as page 1 of book.pdf
  book.html  book.pdf     # assembled + rendered here first
```

**B. Output / deliverables folder (clean, what you hand over):**
```
output/<Book Name>/
  <Book Name>.pdf         # AUTHORITATIVE deliverable (self-contained, print-ready)
  <Book Name>.html        # the book HTML …
  figs/  figs-svg/  qr/   #   … plus its figs/ + figs-svg/ + qr/ (HTML refs them relatively)
```
- The **PDF is self-contained** — it always stands alone. The **HTML needs its `figs/` and
  `figs-svg/` alongside** (§4). Once redrawn external SVGs are in use, the single‑file
  base64‑inline option no longer applies — ship the `figs-svg/` folder with the HTML.
- Then **also copy the PDF next to the source** for the user's convenience, with a clear name
  (e.g. into the Desktop source folder): `…/<source>/<Book Name>.pdf`.
- Do **not** ship `pages/`, `fragments/`, `manifest.json`, `book.urls.json` or the scripts in
  `output/` — those are build artifacts; they stay in `work/`.

Base assets to copy from: `work/Cours 2eme annee - Livre/` (theme + build script) and this
guide's CSS additions (figcaption:none, `.chapter`, `.wm` watermark, `.qrcard`, `.figsvg`, `.opts`, `.exsub`; no `.page-frame`).

**Transcription at scale:** one fragment per unit (`fragments/<id>.html`). Fragments are
**body only** — no `<html>/<head>/<style>`, no `.flow` wrapper, no frame furniture; start with
the `.exh` header (incl. its QR). Parallelise with subagents when there are many units, each
following this guide; give each its `id`, pages folder, and paths.

**Render** the continuous book to one A4 PDF with running frame:
```
python <skill>/scripts/render_flow.py "work/<Book Name>/book.html"
```
(Playwright waits for fonts + MathJax, then exports A4 with the header/footer/margins; it also
rasterizes pages for you to eyeball.) On Windows without poppler, rasterize the output with
PyMuPDF to verify.

**Verify (definition of done):**
- [ ] Every unit present and in order; no missing chapters/exercises (gaps surfaced).
- [ ] **No text is an image**; all figures are whole (no split across pages), same order/size,
      **no captions**, no invented labels.
- [ ] **Geometric figures** (circuits, graphs, charts, shapes) are **redrawn SVG referenced from
      `figs-svg/`** (external, editable), not PNG crops; non‑geometric figures stay whole PNGs.
- [ ] **Image cover is page 1** (§8B): niveau + matière exactly as in `niveaux-matieres.json`,
      cours/exam name verbatim from the source with the right label (`الدرس:` / `الامتحان:` /
      `السلسلة:`), the agreed offer logo; nothing clipped; only one cover page in the PDF.
- [ ] Cover alone on page 1; Sommaire on its own separate page before the first chapter; each
      chapter starts on a new page; no blank pages; no wasted vertical space.
- [ ] Frame identical on every page (no page border): **header** (gradient logo box + monitor/loops
      icon · `Wael Academy` + Arabic tagline · pale section subpill) + **footer** (offer logo ·
      teal social pill FB · IG · TikTok · YouTube + `@WaelAcademy` · teal `www.WaelAcademy.com`
      pill · teal `+(216) 50 404 334` pill · gradient page‑number badge; no WaelDocuments contact) + hairline top/bottom borders + crisp full‑bleed `.wm`
      "WAEL ACADEMY" diagonal watermark (real text, reaches the side edges). Margins = top 24 ·
      bottom 13 · sides 15 mm (sides = spiral-binding clearance).
- [ ] Every lesson/exercise shows a QR **emplacement** (title + slot) referencing `qr/<id>.svg`
      (empty dashed placeholder until the user fills it). Each chapter starts on a **fresh page**.
- [ ] Math is normal weight (CHTML), values verbatim, numerals Western.
- [ ] **Exercise books:** answer‑leak scan clean — `grep -iE "✓|✔|bonne réponse|corrigé"` finds
      only the intentional "Sans corrigé"; no marked options; blanks empty; correction pages absent.
- [ ] **HTML was reviewed and approved by the user before rendering** — the PDF step ran only
      after an explicit go‑ahead (the ⏸ STOP at the start of §9). Never auto‑rendered.
- [ ] Deliver to `output/<Book Name>/` : `<Book Name>.pdf` (authoritative) + `<Book Name>.html`
      + its `figs/` + `figs-svg/` (§9.1); also copy the PDF next to the source folder with a clear
      name. Keep build artifacts (`pages/`, `fragments/`, scripts) in `work/` only.

---

## 10. One‑command flow (what "generate me a book" runs)

```
1. discover(SRC)            → manifest.json            (§2)
2. check text layer         → extract text / else OCR  (§3)
3. rasterize pages          → pages/<id>/*.png         (for figures + layout)
4. transcribe each unit     → fragments/<id>.html      (§3–§5, verbatim, no answers if exercices)
   • hybrid pages: split printed vs handwriting; omit ink (exercices) or read‑&‑type it (cours)  (§4B)
5. figures by kind          → geometric → redraw external SVG (figs-svg/); pictorial → whole PNG (figs/)  (§4)
   • hybrid pages: use the ink‑removed grid; redraw kept curves as SVG  (§4, §4B)
6. prepare qr/<id>.svg      → EMPTY slots per unit     (§7, user fills them by hand; segno optional)
7. build_book.py            → book.html                (TOC+chapters+fragments+frame+figs-svg/)
   build_cover.py           → cover.png                (§8B: niveau/matière from JSON, cours/exam name, offer logo)
   ⏸ STOP — hand book.html + cover.png to the user; wait for review + an explicit "render"  (§9)
8. render_flow.py           → book.pdf + verify        (§9, only after the user's go‑ahead)
                               (render_flow.py also builds the cover → page 1 of book.pdf, §8B)
9. answer-leak scan (exercices) + eyeball + deliver
10. (on request) apply a skin → book-<skin>.html/pdf   (boxed / hand / mono; base untouched)  (§5B)
```

Defaults you may assume without asking: colored finish, LTR for French content, Wael Academy
frame preset (above), chapters‑on‑new‑page, flow within chapters, **figure mode = redraw (SVG) for
geometric/line figures, extract‑whole (PNG) for the rest**, and on hybrid pages **omit handwriting
in exercise books / read‑&‑transcribe it in cours books**. One thing you must **not** assume: after
building `book.html` the agent **stops and waits for the user's approval before rendering the PDF —
never auto‑renders** (the ⏸ STOP in §9). Ask only if: the content is Arabic (RTL) and direction is
unclear, the folder mixes unrelated subjects, a required statement is missing, a figure is
heavily hand‑drawn and it's ambiguous whether to redraw or crop it, or the book's niveau/matière
has no match in `niveaux-matieres.json` (§8B). Cover offer defaults to `خطوة بخطوة`.

---



## Appendix — file formats

**`manifest.json`** (ordered work‑list)
```json
[ {"id":"v1","chapter":1,"chapter_title":"…","label":"V1","pdf_abs":"…",
   "statement_pages":"all","note":""} ]
```

**`qr/<id>.svg`** — one QR emplacement slot per unit; ships **empty** (dashed placeholder), the user
pastes their own QR SVG in. **`book.urls.json`** is OPTIONAL (only if auto‑filling QRs with segno).

**Frame preset** = the `<body data-*>` line (§6a) + header/footer templates in `render_flow.py`
(§6b) + real‑text `.wm` "WAEL ACADEMY" watermark (§6c) + margins top 24 / bottom 13 / sides 15 mm
(§6d; sides = 15 mm spiral‑binding clearance). Change these four colocated things to rebrand or
re‑frame the entire book. **No page border.**

**CTA note:** `data-cta` is Arabic and renders right‑to‑left inside its footer span even in an
otherwise LTR book. It is editable per book; the default is
`سجل معانا وأقرى عن بعد مع منصة Wael Academy`.
