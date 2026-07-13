# Wael Academy — Book Engine (reusable frame)

Drop-in engine with the **finalized frame** so you don't rebuild it each time:
header (gradient **logo box** + monitor/loops icon · `Wael Academy` wordmark · pale **section
subpill**) · footer (white **social pill** FB·IG·TikTok·YouTube + name · `waeldocuments.com` /
`+216 50 40 40 42` contact · gradient **page-number tile**) · **single-diagonal** real-text
**WAEL ACADEMY** watermark (bottom-left → top-right, 76.8 pt) · margins **top 24 / bottom 13 / sides 15 mm** (sides = 15 mm spiral-binding clearance) ·
**no page border** · **chapter-per-page** · **QR emplacement** (empty slot you fill).
Content patterns: **green-gradient** chapter band (`.chapdiv`) + conclusion (`.conclusion`) +
question circles (`ol.q`) + lesson chip (`.idx`); **red** exercise chip (`.idx.ex`); **no shadows**
(flat). Follow `BOOK-GENERATION-GUIDE.md` for content rules (verbatim, figures whole, etc.).

## Files
- `book-head.html` — theme + all components + the frame (`.wm` single-diagonal watermark,
  `.chapdiv` / `.conclusion` green-filled bands, `.idx.ex` red exercise chip, green-gradient `ol.q`
  circles, `.qrcard`, `.chapter` page-break, `figcaption:none`, …). `{{SUBJECT}}` is filled by the
  build from `book.config.json`.
- `render_flow.py` — renders `book.html` → one A4 PDF with the running header/footer + margins,
  then rasterizes `*_page-*.png` for review (poppler-free; uses PyMuPDF).
- `build_book.py` — assembles head + cover + TOC + `<section class="chapter">` + fragments;
  inlines `{{svg:ID}}` tokens from `circuits/ID.svg`.
- `make_qr_slots.py` — creates an EMPTY `qr/<id>.svg` per manifest unit (you fill them later).
- `book.config.example.json` — cover/subtitle/author/subject → copy to `book.config.json`.

## Build a book from a source folder
```
work/<Book Name>/                      # copy the 4 scripts + book-head.html here
  book.config.json                     # from book.config.example.json (title/author/subject)
  manifest.json                        # [{id, chapter, chapter_title, label}, …] in order
  pages/<id>/*.png  figs/  circuits/   # rasterized source, extracted figures, redrawn svgs
  fragments/<id>.html                  # per-unit content (body only; starts with the .exh + qrcard)
  qr/<id>.svg                          # empty QR slots (make_qr_slots.py) → you fill later
```
1. `python make_qr_slots.py`   → empty QR slots
2. `python build_book.py`      → `book.html`
3. `python render_flow.py book.html`  → `book.pdf` (+ `*_page-*.png` to eyeball)
Edit a circuit (`circuits/ID.svg`) or a QR (`qr/ID.svg`) or a fragment, re-run 2–3.

## Fragment contract (per unit)
Body only — no `<html>/<head>/<style>/.flow`. Start with the header + QR emplacement:
```html
<div class="exh"><span class="idx">Cours 1</span><h2>Titre</h2>
  <div class="qrcard"><div class="qrt">Vidéo du cours</div>
    <div class="qrslot"><img src="qr/<id>.svg" alt="QR"></div></div></div>
… content using .para/.data/ol.q/ul.b/figure.fig/etc …
```

## Notes
- Header/footer render in **system fonts** (Chromium can't load web fonts in running templates) —
  Segoe UI / Tahoma / Arial approximate Baloo 2 / Sora; the gradient, icon shapes and pills are
  faithful. The section label (subpill) + page number are the only dynamic bits.
- The running header's right label is the **book subject** (`data-subject`), static across the book
  (Chromium can't do per-chapter running heads via templates).
- Monochrome finish: add class `mono` to both `.wm` and `.flow`.
