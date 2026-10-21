# wael-batch

Batch-convert scanned educational PDFs into WaelDocuments-branded, print-ready A4 docs. ALWAYS use the wael-design-system skill for every document.

## Folders
- input/         source scanned PDFs, order-prefixed: 01-thermo.pdf, 02-algo.pdf
- work/<doc>/    scratch: pages/ (rasterized PNGs) + draft HTML
- output/<doc>/  deliverables: <doc>.html + <doc>.pdf
- tools/wael/    local copy of the skill's render.py + assets + references

## Per-document pipeline (never skip a step)
1. Rasterize the PDF to PNGs at 200 DPI into work/<doc>/pages/ (pdftoppm, or PyMuPDF if poppler missing).
2. Transcribe page by page, VERBATIM, by reading each PNG. No adding/summarizing/inventing. Keep values exact (τ = 2 ms, 5,07 V). Preserve dialect asides. Flag any illegible line for me to proofread — never guess silently.
3. Build HTML from the skill template: RTL for Arabic, LTR for French; colored finish by default. Map content → skill components. Math as MathJax CHTML (never SVG).
4. Paginate to A4; don't repeat an exercise header when it flows to the next page.
5. Render + verify with tools/wael/render.py → fix overflow, re-render until overlap=False on every page.
6. Deliver PDF (authoritative) + HTML in output/<doc>/.

## Books
For any book ("generate me a book for this folder"), follow BOOK-GENERATION-GUIDE.md end to end.
Page 1 is always the image cover (guide §8B): template `Book Cover.png`, niveau + matière from
`niveaux-matieres.json`, offer logo from `logos/`, built by tools/wael/cover/build_cover.py.

## Batch rule
"Do the next document(s)" = process input/ PDFs with no matching output/<doc>/ folder yet, in filename order. Never redo a finished one.

## Cardinal rule
Content is sacred — verbatim. Design is layout only.
