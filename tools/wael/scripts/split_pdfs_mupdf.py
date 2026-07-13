#!/usr/bin/env python3
"""
Wael book-flow splitter — PyMuPDF fallback (used when poppler/pdftoppm is missing).

Same contract/outputs as scripts/split_pdfs.py, but rasterizes with PyMuPDF (fitz)
instead of pdftoppm, so it runs on the Windows box where poppler isn't installed.

Usage:
    python split_pdfs_mupdf.py a.pdf b.pdf --out work/<doc>/pages --dpi 200
Outputs under --out: 0001__<stem>__p01.png ..., order.txt, manifest.json
"""
import argparse, json, pathlib, re, sys
import fitz  # PyMuPDF


def main():
    ap = argparse.ArgumentParser(description="Split many PDFs into ordered page images (PyMuPDF).")
    ap.add_argument("pdfs", nargs="+", help="PDF paths, in the desired reading order")
    ap.add_argument("--out", default="work/pages", help="output dir")
    ap.add_argument("--dpi", type=int, default=200, help="raster DPI (default 200)")
    args = ap.parse_args()

    out = pathlib.Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    zoom = args.dpi / 72.0
    mat = fitz.Matrix(zoom, zoom)

    manifest, order_lines, gidx = [], [], 0
    for pdf_arg in args.pdfs:
        pdf = pathlib.Path(pdf_arg).resolve()
        if not pdf.is_file():
            print(f"!! skipping missing file: {pdf_arg}", file=sys.stderr)
            continue
        stem = re.sub(r"[^A-Za-z0-9]+", "-", pdf.stem).strip("-") or "src"
        doc = fitz.open(str(pdf))
        print(f"• {pdf.name}: {doc.page_count} page(s)")
        for pno in range(doc.page_count):
            gidx += 1
            pix = doc.load_page(pno).get_pixmap(matrix=mat)
            name = f"{gidx:04d}__{stem}__p{pno+1:02d}.png"
            dst = out / name
            pix.save(str(dst))
            manifest.append({"global": gidx, "source": pdf.name,
                             "page": pno + 1, "image": str(dst)})
            order_lines.append(name)
        doc.close()

    if gidx == 0:
        print("No pages produced — no valid PDFs?", file=sys.stderr)
        sys.exit(1)

    (out / "order.txt").write_text("\n".join(order_lines) + "\n", encoding="utf-8")
    (out / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\n✓ {gidx} page image(s) -> {out}")


if __name__ == "__main__":
    main()
