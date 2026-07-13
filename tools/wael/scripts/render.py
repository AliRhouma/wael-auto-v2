#!/usr/bin/env python3
"""
Wael Design System — render & verify helper.

Usage:
    python render.py path/to/document.html

What it does:
  1. Opens the HTML in headless Chromium.
  2. Waits for web fonts AND MathJax (CHTML) to finish.
  3. Measures, per .page, whether content overlaps the footer (overflow).
  4. Exports an A4 PDF next to the HTML (same name, .pdf).
  5. Rasterizes each PDF page to PNG so you can eyeball it (needs poppler's
     pdftoppm; install with `apt-get install -y poppler-utils` if missing).

Deliver the generated PDF as the authoritative file. If any page reports
overlap=True, split that page's content at a clean boundary and re-run.

Deps: pip install playwright --break-system-packages && playwright install chromium
"""
import sys, pathlib, subprocess
from playwright.sync_api import sync_playwright

def main(html_path):
    src = pathlib.Path(html_path).resolve()
    pdf = src.with_suffix(".pdf")
    url = src.as_uri()
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page()
        pg.goto(url)
        # wait for MathJax if present, else just settle
        try:
            pg.wait_for_function(
                "() => (!document.querySelector('script[src*=\"mathjax\"]')) "
                "|| (window.MathJax && document.querySelectorAll('mjx-container').length > 0)",
                timeout=20000)
        except Exception:
            pass
        pg.evaluate("async()=>{ if(document.fonts && document.fonts.ready) await document.fonts.ready; }")
        pg.wait_for_timeout(1500)

        report = pg.evaluate("""() => [...document.querySelectorAll('.page')].map((pg,i)=>{
            const f = pg.querySelector('.footer');
            const footerTop = f ? f.offsetTop : pg.clientHeight;
            let maxB = 0;
            pg.querySelectorAll(':scope > *:not(.wm):not(.footer)').forEach(el=>{
              maxB = Math.max(maxB, el.offsetTop + el.offsetHeight);
            });
            return {page:i+1, contentBottom:Math.round(maxB), footerTop:Math.round(footerTop),
                    overlap: maxB > footerTop, gapPx: Math.round(footerTop - maxB)};
        })""")
        print("Overflow report (overlap must be False on every page):")
        for r in report:
            print(f"  page {r['page']}: gap={r['gapPx']}px  overlap={r['overlap']}")

        pg.pdf(path=str(pdf), format="A4", print_background=True)
        b.close()
    print(f"PDF written: {pdf}")

    # rasterize to verify visually
    try:
        subprocess.run(["pdftoppm","-png","-r","110", str(pdf), str(src.with_suffix(""))+"_page"],
                       check=True)
        print("Rasterized pages written next to the PDF (… _page-N.png).")
    except Exception as e:
        print(f"(skip rasterize — pdftoppm not available: {e})")

if __name__ == "__main__":
    if len(sys.argv) != 2:
        print(__doc__); sys.exit(1)
    main(sys.argv[1])
