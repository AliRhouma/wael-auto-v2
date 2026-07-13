# Book-Flow Mode — a folder of PDFs → one framed, coherent book (with QR codes)

Use this when the user hands over a **folder of PDFs** — each PDF is either the
**text of a video** or an **exercise sheet**, and may contain prose and/or **graphs**
(circuits, SVT graphs, chimie graphs, schémas…). The agent extracts the **text** and
the **figures**, orders them into one continuous **flow book**, wraps it in a
**frame (border + header + footer)**, and adds a **QR code** to every exercise/video
part. The frame is swappable: if the user dislikes it, regenerate the whole book with a
different frame in one command.

> Fidelity rule still rules everything: reproduce the source **text exactly** and the
> **figures exactly**. Splitting to images is only how we read/extract.

---

## The five rules (non-negotiable in book-flow)

1. **Graphs are whole figures — never fragments.** Every graph/circuit/schéma is kept
   as one complete figure exactly as in the original PDF. Never cut a figure across a
   page break, never rebuild it from pieces. (Enforced: `break-inside:avoid` on figures.)
2. **Same sizes, order and layout as the original.** If the source shows 3 figures in a
   horizontal row with a given gap, reproduce that same row, same order, same relative
   sizes and gap (use `.figrow`). A figure's proportions must match the original.
3. **No figure captions, no invented labels.** Figures carry **no bottom title**, and do
   **not** add editorial labels the source didn't have (no `// définition`, `// on donne`
   kickers, etc.). Put the figure in bare. (Enforced: `figcaption{display:none}` in flow.)
4. **Every new chapter starts on a new page.** Wrap each chapter in `<section class="chapter">`
   — it forces a page break before it (the first chapter doesn't add a blank page).
5. **One swappable frame on every page.** Border + header + footer come from a single
   **frame preset** with **common margins** defined in one place, applied identically to
   every page. Change the preset once → the whole book is reframed.

---

## Pipeline (in order)

### 1 · Split every PDF to page images
```bash
python scripts/split_pdfs.py folder/*.pdf --out work/pages --dpi 200
```
Gives ordered page PNGs + `order.txt` + `manifest.json`. Use **200 dpi** so figure crops
are crisp. `order.txt` is the reading order (file order, then page order).

### 2 · Extract text AND figures (per page, in order)
Walk `order.txt`. For each page image:
- **Text** → transcribe **verbatim** into the flow (rules of `rules.md` §1). This is where
  you tell an *exercise* from a *video description* — both are just text blocks here.
- **Figures/graphs** → VIEW the page, read each figure's bounding box, and **crop the whole
  figure** out of the page render (rule 1, 2, 3):
  ```bash
  python scripts/extract_figures.py work/pages/0003__a__p03.png --box 120,340,900,520 --out work/figs/ch1-fig1.png
  # or batch with a JSON manifest to preserve order across many figures
  ```
  Place the crop **inline at the same point, same size ratio, same order** as the original.
  For an original row of figures, wrap them in `<div class="figrow" style="gap:8mm">…</div>`
  with matching widths. **No `<figcaption>`, no added kicker.**

### 3 · Build the flow (chapters + QR slots)
Start from `assets/template-flow.html`. Structure the content:
- One `<section class="chapter">` per chapter → **new page each** (rule 4).
- Inside, the transcribed text + the figure crops (bare).
- On **each exercise or video part**, drop a **QR slot** (see §QR) so a code can be generated:
  ```html
  <span class="qr-slot" data-qr-id="ch1-ex2" data-qr-label="Exercice 2 — correction"></span>
  ```
Set the running/frame data on `<body>`:
```html
<body data-chapter="Chapitre 5 · Radioactivité" data-subject="Sciences Physiques"
      data-phone="50 40 43 34" data-handle="@WaelAcademy"
      data-cta="سجل معانا وأقرى عن بعد مع منصة Wael Academy">
```

### 4 · Frame the book (rule 5 — swappable)
```bash
python scripts/render_flow.py book.html --frame assets/frames/classic
```
Renders one A4 PDF with the frame's **border + header + footer + page number on every
page**, using the preset's **common margins**. To reframe the whole book, just change the
preset: `--frame assets/frames/<other>`. See **§Frames** below.

### 5 · QR codes for each exercise / video
```bash
python scripts/make_qr.py init  book.html --out qr-links.csv   # emits EMPTY labels file
#   → hand qr-links.csv to the user; they paste each correction/video URL
python scripts/make_qr.py build qr-links.csv --outdir qr        # URLs → QR PNGs
python scripts/make_qr.py embed book.html qr-links.csv          # drop QRs into slots
python scripts/render_flow.py book.html --frame assets/frames/classic   # re-render
```
`qr-links.csv` is the **empty label file** the user fills (columns: `id, label, url`).
Rows left blank are simply skipped, so URLs can be added over time.

---

## §Frames — swap the whole book's frame in one command (rule 5)

A frame is a **preset folder** under `assets/frames/<name>/`, holding four files so the
border, header, footer and **common margins** live in one place:

| file | what it defines |
|---|---|
| `margins.json` | the common page margins (top/bottom/left/right) for **every** page |
| `border.css`   | the full-page border (a `position:fixed` ring → repeats per page) |
| `header.html`  | the running header (Chromium template) with `{{CHAPTER}}` etc. |
| `footer.html`  | the running footer: brand, socials, phone `{{PHONE}}`, CTA `{{CTA}}`, page number |

`render_flow.py --frame <folder>` loads these, fills the `{{CHAPTER}} {{SUBJECT}} {{PHONE}}
{{HANDLE}} {{CTA}}` placeholders from the `<body>` data-attributes, applies the margins, and
stamps the border/header/footer on every page. **To offer the user a different frame, copy
the folder, restyle those files, and re-render with the new `--frame` — nothing in the book
body changes.** So "I don't like this frame, make another" = one new preset + one re-render.

Notes:
- Header/footer are Chromium running templates, so they need **inline** styles + inline SVG
  and reliably repeat with live page numbers.
- The Arabic **CTA** renders with the page's Cairo font on a normal machine. For 100%
  certainty (or offline), pass a ready image: `--cta-image cta.png` (uses the brand's green
  CTA graphic instead of live text).
- `classic` is the shipped preset (gradient border, logo-left/chapter-right header, footer
  with CTA + verified + socials + phone + page-number coin).

## §Figures — extraction detail
Vector graphs (circuits, SVT/chimie curves) aren't embedded rasters, so `extract_figures.py`
**crops them straight from the 200-dpi page render** — byte-faithful, unfragmented, exact
proportions. Keep crops tight to the real figure bounds; exclude surrounding prose and any
original caption. Reproduce rows with `.figrow` + the original gap. (Rules 1-3.)

## §QR — the empty-label workflow
Each exercise/video block gets a `qr-slot` with a unique `data-qr-id` and a human
`data-qr-label`. `make_qr.py init` scans these and writes `qr-links.csv` with the **url
column blank** — that's the file the user edits. `build` turns filled URLs into QR PNGs;
`embed` drops each PNG into its slot; then re-render. Needs `pip install segno`.

## Fixed-A4 vs book-flow
Fixed-A4 (default, `rules.md`): one source, pixel-precise `.page` boxes. Book-flow (this
file): a folder of PDFs → extracted text+figures → continuous flow → swappable frame → QR.
Math, RTL/LTR, numerals, finishes are identical to fixed-A4.
