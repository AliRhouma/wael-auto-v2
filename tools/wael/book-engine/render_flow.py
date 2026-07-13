#!/usr/bin/env python3
"""Wael Academy book renderer — reference frame (gradient logo box + social pill).

Renders a continuous .flow book to ONE A4 PDF with the Wael Academy running header/footer,
reproducing the reference HTML's frame design (colors, gradient, icon shapes, pill styling):

  HEADER (top band):  [gradient logo box: white monitor screen + stand + two interlocking loops]
                      Wael Academy  /  في تُرابنا.. مغامرة بمغامرة   ····   [pale section subpill]
  FOOTER (bottom band): [white social pill: FB · IG · TikTok · YouTube · Wael Academy]
                      ····   waeldocuments.com / +216 50 40 40 42   [ / N ][gradient page tile]
  Hairline top/bottom borders (#c5dde0). Margins: 24 mm top / 13 mm bottom, and an
  asymmetric spiral-binding gutter on the sides — 23 mm on the bound (spine) edge,
  14 mm on the outer edge. The spine side follows text direction (RTL binds right,
  LTR binds left), resolved per-book from the page dir. No page border.

Chromium's running header/footer can't load web fonts, so the frame is built with inline SVG +
system fonts (Segoe UI / Tahoma / Arial approximate Baloo 2 / Sora). Everything else — gradient,
icon paths, pill shapes, shadows, layout — is faithful to the reference.

Dynamic per page: the section label is wired to <body data-subject> (or --subject); the page
number + total are Chromium's live counters (pageNumber / totalPages). Nothing is hardcoded.
The watermark + border-less frame live in book-head.html (real-text .wm) — untouched here.

Header/footer values are read from <body data-*>; --subject overrides the running label.
Usage:  python render_flow.py path/to/book.html
Deps:   pip install playwright ; playwright install chromium   (poppler NOT required)
"""
import argparse, pathlib
from playwright.sync_api import sync_playwright

# ── Wael Academy palette (sampled from the reference HTML) ───────────────────
GRAD    = "linear-gradient(155deg,#0fab8f 0%,#067360 100%)"  # brand gradient (logo box, icons, page tile)
TEAL_D  = "#045260"   # deep teal — wordmark, subpill text, social-pill name, contact
GREEN   = "#12a30a"   # tagline green
LOOP    = "#0d9c82"   # interlocking loops inside the monitor icon
SOFT    = "#f2f9fa"   # pale subpill fill
LINE2   = "#c5dde0"   # hairline borders
INK2    = "#3f5b62"   # contact text
INK3    = "#7c959b"   # "/ N" total
# Spiral-binding: asymmetric gutter. The BOUND (spine) edge gets a wide gutter so the coil
# doesn't swallow text when the book lies open flat; the OUTER edge stays tight. Which physical
# side is the spine follows text direction — RTL (Arabic) binds right, LTR (French) binds left —
# so it's resolved per-book from the page's dir in main().
GUTTER  = "23mm"      # bound/spine edge — coil clearance + open-flat readability
OUTER   = "14mm"      # outer edge

# ── inline SVG marks ─────────────────────────────────────────────────────────
# monitor screen with a stand and two interlocking loops (white on the gradient box)
LOGO = ("<svg width='26' height='24' viewBox='0 0 64 60' style='display:block'>"
        "<rect x='4' y='4' width='56' height='40' rx='9' fill='#ffffff'/>"
        "<path d='M26 44l-2 8M38 44l2 8M20 53h24' stroke='#ffffff' stroke-width='3.4' "
        "stroke-linecap='round' fill='none'/>"
        f"<g fill='none' stroke='{LOOP}' stroke-width='3.4'>"
        "<circle cx='27' cy='24' r='8'/><circle cx='38' cy='24' r='8'/></g></svg>")

# the four social glyphs (paths carried over from the reference), white on gradient circles
FB = ("M13.5 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.5 1.6-1.5H17V3.9c-.3 0-1.3-.1-2.4-.1-2.4 0-4.1 "
      "1.5-4.1 4.2V10H8v3h2.5v8h3z")
IG = ("M12 7.2A4.8 4.8 0 1 0 16.8 12 4.81 4.81 0 0 0 12 7.2Zm0 7.9A3.1 3.1 0 1 1 15.1 12 3.1 "
      "3.1 0 0 1 12 15.1Zm4.9-8.1a1.12 1.12 0 1 1-1.12-1.12A1.12 1.12 0 0 1 16.9 7ZM20 7a5.5 "
      "5.5 0 0 0-1.5-3.9A5.54 5.54 0 0 0 14.6 1.6c-1.5-.08-6.1-.08-7.6 0A5.53 5.53 0 0 0 3.1 "
      "3.1 5.52 5.52 0 0 0 1.6 7c-.08 1.5-.08 6.1 0 7.6A5.5 5.5 0 0 0 3.1 18.5 5.56 5.56 0 0 0 "
      "7 20c1.5.08 6.1.08 7.6 0a5.5 5.5 0 0 0 3.9-1.5 5.54 5.54 0 0 0 1.5-3.9c.08-1.5.08-6.1 "
      "0-7.6Zm-2 9.2a3.14 3.14 0 0 1-1.77 1.77c-1.22.49-4.14.37-5.5.37s-4.28.11-5.5-.37A3.14 "
      "3.14 0 0 1 4 16.2c-.49-1.22-.37-4.14-.37-5.5S3.5 6.42 4 5.2A3.14 3.14 0 0 1 5.7 "
      "3.4c1.22-.49 4.14-.37 5.5-.37s4.28-.11 5.5.37A3.14 3.14 0 0 1 18.3 5.2c.49 1.22.37 "
      "4.14.37 5.5s.12 4.28-.37 5.5Z")
TT = ("M16.5 5.4a4.6 4.6 0 0 1-1.1-3h-2.9v11.9a2.4 2.4 0 1 1-2.4-2.6 2.6 2.6 0 0 1 .7.1V8.3a5.6 "
      "5.6 0 0 0-.7 0 5.3 5.3 0 1 0 5.3 5.3V7.9a7.3 7.3 0 0 0 4.3 1.4V6.4a4.4 4.4 0 0 1-3.2-1Z")
YT = ("M23 12s0-3.2-.4-4.7a2.5 2.5 0 0 0-1.7-1.7C19.4 5.2 12 5.2 12 5.2s-7.4 0-8.9.4A2.5 2.5 0 "
      "0 0 1.4 7.3C1 8.8 1 12 1 12s0 3.2.4 4.7a2.5 2.5 0 0 0 1.7 1.7c1.5.4 8.9.4 8.9.4s7.4 0 "
      "8.9-.4a2.5 2.5 0 0 0 1.7-1.7C23 15.2 23 12 23 12ZM9.8 15V9l5.2 3Z")

def social(path):   # a white glyph on a gradient circle
    return (f"<span style=\"display:inline-flex;width:19px;height:19px;border-radius:50%;"
            f"background:{GRAD};align-items:center;justify-content:center;"
            "-webkit-print-color-adjust:exact;print-color-adjust:exact;\">"
            f"<svg width='11' height='11' viewBox='0 0 24 24' fill='#fff' style='display:block'>"
            f"<path d='{path}'/></svg></span>")


def header(subject, brand, tagline=None, pad_l=OUTER, pad_r=OUTER):
    # single-line wordmark next to the logo (tagline caption removed)
    # padding shorthand = top right bottom left → aligns the frame to the asymmetric content box
    words = f"<span style='font-weight:700;font-size:13px;letter-spacing:.01em;color:{TEAL_D};'>{brand}</span>"
    return (
      f"<div style=\"width:100%;box-sizing:border-box;padding:2px {pad_r} 4px {pad_l};"
      "font-family:'Segoe UI',Tahoma,Arial,sans-serif;display:flex;justify-content:space-between;"
      f"align-items:center;transform:translateY(2mm);border-bottom:1px solid {LINE2};"
      "-webkit-print-color-adjust:exact;print-color-adjust:exact;\">"
        # ── brand cluster: gradient logo box + two-line wordmark (brand + Arabic tagline) ──
        "<span style='display:inline-flex;align-items:center;gap:9px;'>"
          f"<span style=\"display:inline-flex;width:34px;height:34px;border-radius:10px;background:{GRAD};"
          "align-items:center;justify-content:center;"
          "-webkit-print-color-adjust:exact;print-color-adjust:exact;\">"
          f"{LOGO}</span>"
          f"{words}"
        "</span>"
        # ── section subpill (running label) ──
        f"<span style=\"font-family:Consolas,'Segoe UI',monospace;font-size:7px;letter-spacing:.1em;"
        f"text-transform:uppercase;color:{TEAL_D};background:{SOFT};border:1px solid {LINE2};"
        "border-radius:999px;padding:4px 12px;white-space:nowrap;"
        f"-webkit-print-color-adjust:exact;print-color-adjust:exact;\">{subject}</span>"
      "</div>")


def footer(site, phone, brand, pad_l=OUTER, pad_r=OUTER):
    icons = "".join(social(p) for p in (FB, IG, TT, YT))
    return (
      f"<div style=\"width:100%;box-sizing:border-box;padding:5px {pad_r} 2px {pad_l};"
      "font-family:'Segoe UI',Tahoma,Arial,sans-serif;display:flex;justify-content:space-between;"
      f"align-items:center;border-top:1px solid {LINE2};transform:translateY(3.5mm);"
      "-webkit-print-color-adjust:exact;print-color-adjust:exact;\">"
        # ── white social pill: four gradient-circle icons + name ──
        f"<span style=\"display:inline-flex;align-items:center;gap:5px;background:#fff;"
        f"border:1px solid {LINE2};border-radius:999px;padding:3px 11px 3px 5px;"
        "-webkit-print-color-adjust:exact;print-color-adjust:exact;\">"
          f"{icons}"
          f"<span style='font-weight:700;font-size:9px;color:{TEAL_D};margin-left:3px;'>{brand}</span>"
        "</span>"
        # ── contact block + gradient page-number tile ──
        "<span style='display:inline-flex;align-items:center;gap:9px;'>"
          f"<span style=\"font-family:Consolas,'Segoe UI',monospace;font-size:6.6px;letter-spacing:.06em;"
          f"text-transform:uppercase;color:{INK2};text-align:right;line-height:1.5;\">"
          f"{site}<br>{phone}</span>"
          "<span style='display:inline-flex;align-items:center;gap:5px;'>"
            f"<span style='font-family:Consolas,monospace;font-size:7px;color:{INK3};'>"
            "/ <span class='totalPages'></span></span>"
            f"<span style=\"display:inline-flex;min-width:20px;height:20px;border-radius:7px;background:{GRAD};"
            "color:#fff;font-weight:700;font-size:10px;align-items:center;justify-content:center;padding:0 4px;"
            "-webkit-print-color-adjust:exact;print-color-adjust:exact;\">"
            "<span class='pageNumber'></span></span>"
          "</span>"
        "</span>"
      "</div>")


def main(html, subject):
    src=pathlib.Path(html).resolve(); pdf=src.with_suffix(".pdf")
    with sync_playwright() as p:
        b=p.chromium.launch(); pg=b.new_page()
        # domcontentloaded (not "load") so large books with many CDN assets don't time out;
        # MathJax typeset + fonts.ready are awaited explicitly below.
        pg.goto(src.as_uri(), wait_until="domcontentloaded", timeout=90000)
        try:
            pg.wait_for_function("() => (!document.querySelector('script[src*=\"mathjax\"]')) "
                "|| (window.MathJax && document.querySelectorAll('mjx-container').length>0)", timeout=20000)
        except Exception: pass
        pg.evaluate("async()=>{ if(document.fonts&&document.fonts.ready) await document.fonts.ready; }")
        pg.wait_for_timeout(1000)
        d=pg.evaluate("""()=>{const b=document.body;return{
            subject:b.dataset.subject||'',
            brand:b.dataset.brand||'Wael Academy',
            tagline:b.dataset.tagline||'',
            site:b.dataset.site||'waeldocuments.com',
            phone:b.dataset.phone||'+216 50 40 40 42',
            dir:(b.getAttribute('dir')||document.documentElement.getAttribute('dir')||'ltr').toLowerCase()};}""")
        subject = subject or d["subject"]
        # spine side follows text direction: RTL binds right, LTR binds left → wide gutter there
        rtl = d["dir"] == "rtl"
        pad_l, pad_r = (OUTER, GUTTER) if rtl else (GUTTER, OUTER)
        pg.pdf(path=str(pdf), format="A4", print_background=True, display_header_footer=True,
               header_template=header(subject, d["brand"], d["tagline"], pad_l, pad_r),
               footer_template=footer(d["site"], d["phone"], d["brand"], pad_l, pad_r),
               margin={"top":"24mm","bottom":"13mm","left":pad_l,"right":pad_r})  # spiral gutter: 23mm spine / 14mm outer, side by dir
        b.close()
    # verify: page count + rasterize with PyMuPDF (poppler-free)
    try:
        import fitz
        doc=fitz.open(str(pdf)); n=doc.page_count
        for i,pgp in enumerate(doc): pgp.get_pixmap(matrix=fitz.Matrix(110/72,110/72)).save(str(src.with_suffix(""))+f"_page-{i+1:02d}.png")
        doc.close(); print(f"PDF written: {pdf}  ({n} pages)  — rasterized _page-*.png for review")
    except Exception:
        print(f"PDF written: {pdf}")

if __name__=="__main__":
    ap=argparse.ArgumentParser(); ap.add_argument("html"); ap.add_argument("--subject",default="")
    a=ap.parse_args(); main(a.html, a.subject)
