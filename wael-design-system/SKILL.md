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
  branded educational PDFs with math. ALWAYS use this skill for any WaelDocuments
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
- `references/components.md` — copy-paste HTML for every component (read when building).
- `references/rules.md` — the detailed rules: math, branding, fidelity, pagination, export (read before transcribing or rendering).
- `scripts/render.py` — Playwright helper: render → measure overflow → export A4 PDF → rasterize to verify.

## The workflow (always follow in order)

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
