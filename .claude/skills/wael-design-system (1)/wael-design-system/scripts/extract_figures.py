#!/usr/bin/env python3
"""
Wael book-flow — extract figures/graphs from PDF pages as WHOLE images.

Circuits, SVT/chimie graphs, schémas, etc. are usually vector art, so raster
extractors (pdfimages) miss them. This tool instead CROPS the figure region
straight out of the high-res page render, so the figure is byte-faithful to the
original, never fragmented, and keeps its exact proportions (rules 1 & 2).

Workflow:
  1) split_pdfs.py already rendered each page to PNG (use --dpi 200 for crisp crops).
  2) VIEW the page image, read the figure's bounding box.
  3) Crop it here. Output is a bare figure image — NO caption, NO added label
     (rule 3). Place it inline in the flow at the SAME size/order as the original.

Single crop (box in pixels, or fractions of the page with --frac):
  python extract_figures.py page.png --box 120,340,900,520 --out fig-01.png
  python extract_figures.py page.png --box 0.10,0.32,0.80,0.30 --frac --out fig-01.png

Batch (JSON manifest = ordered list, preserves original order):
  python extract_figures.py --manifest figs.json --outdir work/figs
  # figs.json: [{"page":"work/pages/0003__a__p03.png","box":[120,340,900,520],
  #              "name":"ch1-ex2-fig1","frac":false}, ...]

Notes:
  * Keep the crop tight to the figure's real bounds — include the axes/labels that
    belong to the graph, exclude surrounding prose and any original caption.
  * To reproduce an original row of N figures with gap X, crop each figure, then in
    the flow put them in one flex row with that same gap and same relative widths.
Deps: Pillow (already present).
"""
import argparse, json, pathlib
from PIL import Image


def crop(page_path, box, frac, out_path):
    im = Image.open(page_path).convert("RGB")
    W, H = im.size
    x, y, w, h = box
    if frac:
        x, y, w, h = x * W, y * H, w * W, h * H
    x, y, w, h = int(round(x)), int(round(y)), int(round(w)), int(round(h))
    x2, y2 = min(x + w, W), min(y + h, H)
    x, y = max(x, 0), max(y, 0)
    fig = im.crop((x, y, x2, y2))
    pathlib.Path(out_path).parent.mkdir(parents=True, exist_ok=True)
    fig.save(out_path)
    return fig.size


def main():
    ap = argparse.ArgumentParser(description="Crop whole figures out of page rasters.")
    ap.add_argument("page", nargs="?", help="page PNG (single-crop mode)")
    ap.add_argument("--box", help="x,y,w,h (pixels, or fractions with --frac)")
    ap.add_argument("--frac", action="store_true", help="treat --box as fractions of the page")
    ap.add_argument("--out", help="output PNG (single-crop mode)")
    ap.add_argument("--manifest", help="JSON list of crops (batch mode)")
    ap.add_argument("--outdir", default="work/figs", help="output dir for batch mode")
    a = ap.parse_args()

    if a.manifest:
        items = json.loads(pathlib.Path(a.manifest).read_text())
        out = pathlib.Path(a.outdir); out.mkdir(parents=True, exist_ok=True)
        for i, it in enumerate(items, 1):
            name = it.get("name") or f"fig-{i:03d}"
            sz = crop(it["page"], it["box"], it.get("frac", False), out / f"{name}.png")
            print(f"  {name}.png  {sz[0]}x{sz[1]}  <- {pathlib.Path(it['page']).name}")
        print(f"\u2713 {len(items)} figure(s) -> {out}  (order preserved)")
        return

    if not (a.page and a.box and a.out):
        ap.error("single-crop mode needs: page --box x,y,w,h --out fig.png")
    box = [float(v) for v in a.box.split(",")]
    sz = crop(a.page, box, a.frac, a.out)
    print(f"\u2713 {a.out}  {sz[0]}x{sz[1]}")


if __name__ == "__main__":
    main()
