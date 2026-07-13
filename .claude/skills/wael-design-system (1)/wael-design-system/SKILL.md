---
name: wael-design-system
description: >-
  Build WaelDocuments-style, ready-to-print A4 educational documents — in Arabic
  (RTL) or French/English (LTR) — in the WaelDocuments "house theme": a clean
  xAI-style structure rendered either in the COLORED educational palette
  (blue/teal/orange/red/cream) or a MONOCHROME black-and-white finish. Use this
  skill whenever the user wants to turn a screenshot/photo of any exam, lesson,
  correction, méthodologie, or worksheet into this polished printable theme, or
  says "Wael", "WaelDocuments", "our theme", "the house style", "ready to print",
  "make this an A4 PDF", "convert this screenshot/doc to our design", or asks for
  branded educational PDFs with math. ALSO use this skill in its BOOK-FLOW mode
  whenever the user uploads SEVERAL PDFs (or one long PDF, or many page images)
  and wants them MERGED/COMPILED/COMBINED into a single continuous book where the
  content flows page-to-page with no wasted empty space — triggers include
  "combine these PDFs", "compile into one PDF", "make one book", "flow between
  pages", "no empty pages/lines", "don't waste a page each", "stitch these
  together". In book-flow, the book can be wrapped in a swappable FRAME (border +
  header + footer) and each exercise/video can get a QR code — so also trigger on
  "add a border/frame", "header and footer on every page", "framed book",
  "change/replace the frame", "watermark on the book", "QR code for the correction/
  video", "generate QR codes". ALWAYS use this skill for any WaelDocuments
  document or any request to recreate a teaching document in this look — even a
  single quick page — so it stays on-brand, the math doesn't render bold in the
  PDF, the content stays verbatim, and the WaelDocuments branding is placed
  cleanly on every page.
---

# Wael Design System

Turns a screenshot/photo of an educational document into a polished, A4
print-ready HTML+PDF in the WaelDocuments house theme. Works for Arabic (RTL)
and French/English (LTR), in a **colored** finish or a **monochrome (B&W)**
finish. The two finishes share the *same structure and components*; only the
palette changes.

> The cardinal rule: **reproduce the source content exactly — no adding, no
> summarizing, no inventing.** Design is layout only; the words and numbers are
> the author's.

## Files in this skill

- `assets/wael-theme.css` — the canonical theme (colored + monochrome + RTL/LTR). Copy it inline into each document.
- `assets/template-ltr.html` — French/English starter (MathJax CHTML wired up).
- `assets/template-rtl-ar.html` — Arabic RTL starter (Cairo/Tajawal).
- `assets/wael-flow.css` — **book-flow** overrides: continuous `.flow` stream + tiled watermark + break rules (include after the base theme).
- `assets/template-flow.html` — **book-flow** starter (base theme + flow overrides inlined, MathJax wired, running-header data attributes).
- `references/components.md` — copy-paste HTML for every component (read when building).
- `references/rules.md` — the detailed rules: math, branding, fidelity, pagination, export (read before transcribing or rendering).
- `references/book-flow.md` — **the book-flow playbook**: many PDFs → one continuous branded book (read when merging/compiling multiple PDFs).
- `scripts/render.py` — Playwright helper (fixed-A4 mode): render → measure overflow → export A4 PDF → rasterize to verify.
- `scripts/split_pdfs.py` — **book-flow**: rasterize many PDFs into ordered page images + manifest (for reading/transcription).
- `scripts/render_flow.py` — **book-flow**: render the continuous `.flow` doc → one A4 PDF. With `--frame assets/frames/<name>` it stamps a swappable border + header + footer + page number on every page.
- `scripts/extract_figures.py` — **book-flow**: crop whole figures/graphs out of page renders (unfragmented, exact size/order, no caption).
- `scripts/make_qr.py` — **book-flow**: `init` an empty `qr-links.csv` from the book's QR slots → user fills URLs → `build` QR PNGs → `embed` into the book (needs `pip install segno`).
- `assets/frames/classic/` — a **swappable frame preset** (`margins.json`, `border.css`, `header.html`, `footer.html`). Copy + restyle for a new frame; re-render to reframe the whole book.

## Two modes — pick one first

This skill has two layouts that share the *same* theme, components, fidelity rule,
math handling, RTL/LTR, and finishes. Decide up front:

- **Fixed-A4 (default).** One source (exam/lesson/worksheet) laid out on fixed
  210×297 `.page` boxes, pixel-precise and WYSIWYG. Use for a single document where
  per-page layout matters. → follow the workflow below.
- **Book-flow.** A **folder of PDFs** (video-text and/or exercise sheets, with prose
  and graphs) compiled into **one continuous book**: extract the text + the figures,
  order them, flow them with **no wasted space**, start each **chapter on a new page**,
  wrap in a **swappable frame** (border + header + footer), and add a **QR code** to
  every exercise/video part (with an empty URL-label file the user fills in). Use when
  the user gives many PDFs to merge/compile/"make one book", or asks for the framed
  book / QR codes. → **read `references/book-flow.md` and follow it** — it holds the five
  book-flow rules and the full pipeline (`split_pdfs.py` → transcribe + `extract_figures.py`
  → `template-flow.html` → `render_flow.py --frame` → `make_qr.py`). Fidelity, math,
  numerals, and finishes are identical to below.

*One-liner: many sources to stitch and fill every page → book-flow; one source,
pixel-precise page → fixed-A4.*

## The workflow (fixed-A4 mode — always follow in order)

1. **Read the source faithfully.** If it's an image, crop it with PIL
   (grayscale + autocontrast + 3–4× upscale) and read every region. Transcribe
   the content VERBATIM — including colloquial/dialect asides. Do not paraphrase.
   See `references/rules.md` → *Content fidelity*.

2. **Pick finish + direction.**
   - Finish: **colored** (default, the principal theme) or **monochrome** (when the user says black & white / xAI / for cheap printing).
   - Direction: **RTL** for Arabic, **LTR** for French/English.
   - Start from `assets/template-rtl-ar.html` or `assets/template-ltr.html`.

3. **Map content → components.** Title→hero; subject info→meta strip;
   exercise/section→`EX`/red chip header; statement of facts→`// Données`
   callout; numbered questions→blue circles + teal sub-letters; an example→
   `«مثال»` outlined tag inside a blue callout; a note→dashed callout; a circuit
   or figure→redraw as clean inline SVG. See `references/components.md`.

4. **Branding on every page** (clean, never obscuring content): loops mark +
   `WaelDocuments` in the top bar, a faint diagonal `WAELDOCUMENTS.COM` watermark
   (~4–5% opacity), and a footer with `waeldocuments.com` + phone + the page
   number. A circular seal on page 1 and the colored CTA banner on the last page
   are optional extras. See `references/rules.md` → *Branding*.

5. **Math** (LTR docs, and any Arabic doc with formulas): use MathJax **CHTML**
   output, never SVG. SVG renders math as outlines that the browser thickens to
   **bold** in the exported PDF; CHTML renders real font glyphs at normal weight.
   Escape literal `<`/`>` inside math as `&lt;`/`&gt;`. See `references/rules.md`
   → *Math*.

6. **Paginate to fit A4.** Pages are fixed 210×297 mm boxes. Split content at
   clean boundaries so each page fits; when an exercise flows onto the next page,
   **do not repeat its header** — just continue. Put a section indicator in its
   own bar *below* the title, not crammed beside it. See *Pagination* in rules.

7. **Render and verify with `scripts/render.py`.** It waits for fonts + MathJax,
   measures content-bottom vs the footer (must not overlap), exports the A4 PDF,
   and rasterizes pages so you can eyeball them. Fix overflow, then re-render.

8. **Deliver the rendered PDF (authoritative) + the HTML.** Tell the user to
   print with **Margins: None, Scale: 100%, Background graphics: ON** so it stays
   1:1 with the preview.

## Quick rules (full detail in references/rules.md)

- **Content is sacred.** Verbatim. No additions, no omissions, no summarizing.
  Keep values exactly (`τ = 2 ms`, `C = 10⁻⁴ F`, `5,07 V`). Preserve dialect
  asides. If a photo is partly illegible, transcribe your best reading and tell
  the user which lines to proofread — never silently invent.
- **Numerals:** default to standard Western digits (1, 2, 3…) for numbering
  unless the user wants Arabic-Indic (١، ٢، ٣).
- **Math:** MathJax CHTML, normal weight, escape `<`/`>`, single backslashes.
- **Branding:** present on every page but subtle; the watermark must never make
  text hard to read (the original scans' heavy diagonal stamp is the anti-pattern).
- **Hand-drawn figures:** redraw as clean inline SVG, keeping topology + labels.
- **WYSIWYG:** screen and print use the *same* fixed A4 height, so the preview
  matches the PDF.
- **Stay on-brand:** clean xAI structure + WaelDocuments palette. Do NOT drift
  into pastel "kids-magazine" styling (rounded taped tabs, dashed everything,
  candy colors). If a layout starts feeling like that, pull back to the theme.

When in doubt about a component's exact HTML/CSS, open `references/components.md`.
When in doubt about a rule, open `references/rules.md`.
