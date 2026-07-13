#!/usr/bin/env python3
"""
Wael Design System — book-flow: split many PDFs into ordered page images.

Rasterizes every page of every PDF you pass (IN THE ORDER YOU PASS THEM) into one
flat, globally-numbered set of PNGs, so you can read them for verbatim transcription.
The 4-digit filename prefix IS the reading order.

Usage:
    python split_pdfs.py a.pdf b.pdf c.pdf --out work/pages --dpi 170

Outputs, under --out:
    0001__a__p01.png, 0002__a__p02.png, ... 00NN__c__pNN.png
    order.txt      (the reading order, one file per line)
    manifest.json  (global index -> source pdf + page number + image path)

Then transcribe the images in order.txt into template-flow.html (see
references/book-flow.md). Deps: poppler (pdftoppm, pdfinfo) — already standard on
the box: `apt-get install -y poppler-utils` if missing.
"""
import argparse, json, pathlib, re, subprocess, sys, tempfile


def page_count(pdf: pathlib.Path) -> int:
    out = subprocess.run(["pdfinfo", str(pdf)], capture_output=True, text=True)
    if out.returncode != 0:
        raise RuntimeError(f"pdfinfo failed for {pdf}:\n{out.stderr.strip()}")
    m = re.search(r"^Pages:\s+(\d+)", out.stdout, re.M)
    if not m:
        raise RuntimeError(f"could not read page count for {pdf}")
    return int(m.group(1))


def rasterize(pdf: pathlib.Path, dpi: int, tmp: pathlib.Path):
    """Render pdf -> tmp/page-*.png, return them sorted by page number."""
    prefix = tmp / "page"
    r = subprocess.run(["pdftoppm", "-png", "-r", str(dpi), str(pdf), str(prefix)],
                       capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(f"pdftoppm failed for {pdf}:\n{r.stderr.strip()}")
    pngs = list(tmp.glob("page*.png"))
    # pdftoppm zero-pads to the page-count width; natural-sort by trailing number
    def num(p):
        m = re.search(r"(\d+)(?=\.png$)", p.name)
        return int(m.group(1)) if m else 0
    return sorted(pngs, key=num)


def main():
    ap = argparse.ArgumentParser(description="Split many PDFs into ordered page images.")
    ap.add_argument("pdfs", nargs="+", help="PDF paths, in the desired reading order")
    ap.add_argument("--out", default="work/pages", help="output dir (default work/pages)")
    ap.add_argument("--dpi", type=int, default=170, help="raster DPI (default 170)")
    args = ap.parse_args()

    out = pathlib.Path(args.out)
    out.mkdir(parents=True, exist_ok=True)

    manifest, order_lines, gidx = [], [], 0
    for pdf_arg in args.pdfs:
        pdf = pathlib.Path(pdf_arg).resolve()
        if not pdf.is_file():
            print(f"!! skipping missing file: {pdf_arg}", file=sys.stderr)
            continue
        stem = re.sub(r"[^A-Za-z0-9]+", "-", pdf.stem).strip("-") or "src"
        n = page_count(pdf)
        print(f"• {pdf.name}: {n} page(s)")
        with tempfile.TemporaryDirectory() as td:
            pages = rasterize(pdf, args.dpi, pathlib.Path(td))
            if len(pages) != n:
                print(f"  (note: pdfinfo said {n}, pdftoppm produced {len(pages)})",
                      file=sys.stderr)
            for pno, src_png in enumerate(pages, start=1):
                gidx += 1
                name = f"{gidx:04d}__{stem}__p{pno:02d}.png"
                dst = out / name
                dst.write_bytes(src_png.read_bytes())
                manifest.append({"global": gidx, "source": pdf.name,
                                 "page": pno, "image": str(dst)})
                order_lines.append(name)

    if gidx == 0:
        print("No pages produced — no valid PDFs?", file=sys.stderr)
        sys.exit(1)

    (out / "order.txt").write_text("\n".join(order_lines) + "\n")
    (out / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False))
    print(f"\n✓ {gidx} page image(s) -> {out}")
    print(f"  reading order: {out/'order.txt'}")
    print(f"  manifest:      {out/'manifest.json'}")
    print("Next: transcribe these images IN ORDER into a .flow document "
          "(template-flow.html), then render with render_flow.py.")


if __name__ == "__main__":
    main()
