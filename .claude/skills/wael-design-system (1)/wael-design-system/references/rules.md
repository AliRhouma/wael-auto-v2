# Wael Design System — Rules

Read this before transcribing a source or rendering a document.

## 1. Content fidelity (most important)

- **Reproduce the source content exactly. No adding, no removing, no
  summarizing, no rephrasing of ideas.** You are doing layout, not editing.
- Keep every value/number/symbol exactly as written: e.g. `R₂ = 40 Ω`,
  `U_C0 = 8 V`, `C = 10⁻⁴ F`, `0,63 E = 5,07 V`, `τ = 2 ms`. Keep the source's
  decimal comma if it uses one.
- Preserve colloquial / dialect passages (e.g. Tunisian "بالدارجة" asides)
  verbatim — put them in a dashed `.note` callout, do not "clean them up".
- Do **not** add review tags, philosopher names, extra examples, or commentary
  that aren't in the source unless the user explicitly asks.
- **Photos/handwriting:** transcribe your best reading. If a region is blurred,
  watermark-obscured, or genuinely illegible, transcribe what you can and tell
  the user exactly which lines to proofread. Never silently fabricate.
  - Optional "reconstruction mode" (only when the user asks you to *predict* a
    handwritten answer): mark each line's confidence with shape markers —
    ● reliable, ○ plausible/à vérifier, ▦ illegible — and add a visible notice
    that the document is a reconstruction to be verified.
- Reading a source image: crop with PIL, convert to grayscale, autocontrast,
  upscale 3–4×, sharpen, and read region by region. Don't try to read the whole
  page at once.

## 2. Numerals

- Default numbering uses **standard Western digits** (1, 2, 3 …, "1) التمارين",
  page "1") — even in Arabic documents — unless the user asks for Arabic-Indic
  numerals (١، ٢، ٣).

## 3. Math (any document with formulas)

- Use **MathJax v3 with CHTML output** (`tex-chtml.js`). Do **NOT** use the SVG
  build. Reason: SVG renders glyphs as vector outlines, and Chrome's print
  engine thickens outlines, so math comes out **bold** in the exported PDF.
  CHTML renders math as real font glyphs → normal weight, matching the body.
- Config:
  ```html
  <script>
    window.MathJax = {
      tex: { inlineMath: [['\\(','\\)']], displayMath: [['\\[','\\]']] },
      chtml: { fontURL: 'https://cdn.jsdelivr.net/npm/mathjax@3/es5/output/chtml/fonts/woff-v2', matchFontHeight: true },
      startup: { typeset: true }
    };
  </script>
  <script src="https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-chtml.js" async></script>
  ```
- Keep `mjx-container{font-weight:400 !important;}` (in the theme CSS).
- **Escape literal `<` and `>` inside math as `&lt;` / `&gt;`.** A raw `<` makes
  the HTML parser think a tag is starting and breaks the formula
  (e.g. write `U &lt; E`, not `U < E`).
- Use single backslashes for TeX commands (`\dfrac`, `\left(`, `\pi`).
- Inline math `\(...\)`; display math `\[...\]` or place it inside a `.data`
  callout for emphasis.
- A math webfont must be loaded before printing; `render.py` waits for
  `document.fonts.ready` and for `mjx-container` to appear.

## 4. Branding (clean, on every page)

Present but never obtrusive. The original WaelDocuments scans buried the content
under a heavy diagonal stamp — that is the anti-pattern.

- **Top bar:** the interlocking-loops mark + `WaelDocuments` wordmark on one
  side, a section/subject label on the other.
- **Loops mark SVG** (the logo): two interlocking circles —
  `viewBox="0 0 40 24"`, circles `r=9` at `cx=13` and `cx=27`, `fill=none`,
  `stroke=currentColor`, `stroke-width≈2.6`.
- **Watermark:** a faint diagonal `WAELDOCUMENTS.COM`, rotated −30°, opacity
  ~0.04–0.05, behind the content (`z-index:0`, `pointer-events:none`). It must
  never reduce legibility. Lower to ~0.025 if it feels heavy.
- **Footer:** loops + `waeldocuments.com` + phone (`+216 50 40 40 42` /
  `+216 50 45 40 40`) on one side, the page number box on the other.
- **Seal (optional, page 1):** a circular stamp — outer + inner ring, ring text
  `WAELDOCUMENTS.COM · CONTENU EXCLUSIF ·` via `<textPath>`, loops mark centered.
- **CTA banner (optional, last page):** "Annales du Bac · 2009 → 2025", official
  Ministry subjects + corrections, a Facebook "Commander / اطلب الآن" button,
  and Facebook/Instagram/TikTok icons + `@WaelDocuments`.
- **Optional announcements:** an "exclusive content" badge (`محتوى حصريّ ·
  Wael Documents`) in the hero kicker row, and a "هل تعلم؟ / Did you know?" promo
  banner above the footer.
- Phones, handle, and FB URL are placeholders — confirm exact values with the
  user when possible.

## 5. Pagination & fit (fixed A4 model)

- Each `.page` is a fixed `210mm × 297mm` box with `overflow:hidden`; screen and
  print use the **same** fixed height, so the on-screen preview equals the PDF.
- The footer is absolutely positioned at `bottom:0`. **Content must fit above
  it** — if content is taller than the page it gets clipped and the footer
  overlaps it. Always split content across pages so each page fits.
- Split at **clean boundaries** (between questions or sections), never mid-item.
- When an exercise/section flows onto the next page, **do not repeat its
  header** — just continue the content (use `counter-reset` to keep numbering).
- Prefer to **fill a page then overflow**: start the next exercise right under
  the previous one if there's room, rather than starting a fresh page each time.
- Put a section indicator (e.g. "1) التمارين — 4 نقاط") in **its own bar below
  the title**, not crammed beside the title.
- **Compact-to-one-page** (on request): reduce font sizes, line-heights, and
  margins; condense examples (statement + analysis inline); keep asides short.
  Always re-measure to confirm it still fits.

## 6. Figures / diagrams

- Redraw hand-drawn circuits/figures as **clean inline SVG**, preserving the
  topology and every label (e.g. generator E, resistor with u_R, capacitor with
  u_C, grounds "Y₂ inversée" / "masse flottante", current arrows, Y₁ output).
- Use `stroke="currentColor"` so the figure picks up the theme color, and wrap
  it in a `.fig` card with a small mono caption.

## 7. Finishes

- **Colored (default, principal theme):** add class `colored` to each `.page`.
  Blue title, red `EX` chip, cream points pill, blue `// Données` callout, blue
  numbered circles, teal sub-letters, orange page-number box, colored CTA.
- **Monochrome (B&W xAI):** omit the `colored` class. White background, black
  hairlines and type, mono labels, shape-based markers. Good for cheap printing.
- Both finishes use the identical structure — only the palette differs.
- **Do not drift** into pastel "kids-magazine" styling (candy colors, taped
  tabs, dashed everything, big rounded blobs). Stay with the clean xAI structure
  + WaelDocuments palette. If a layout starts feeling toy-like, pull back.

## 8. Export advice for the user

- Deliver the **render.py-generated PDF as the authoritative file** (the browser
  print path can vary between machines).
- If the user exports from their own browser: **Margins → None, Scale → 100%,
  Background graphics → ON**, so the output matches the preview.
- **Spiral / coil binding:** books are punched and coil-bound along one edge, so the
  side margins are **15 mm** (not 10 mm) to keep the punched holes clear of the text.
  This is set once in the book renderer (`render_flow.py`, guide §6d) and kept
  symmetric so it works whether the book binds left (French/LTR) or right (Arabic/RTL).
