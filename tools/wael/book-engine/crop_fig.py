#!/usr/bin/env python3
"""Crop a figure from a rasterized source page into figs/<name>.png.
Usage: python crop_fig.py <book_dir> <id> <page_no> <x0> <y0> <x1> <y1> <out_name>
  coords are FRACTIONS of the page (0..1): x0,y0 = top-left ; x1,y1 = bottom-right.
Example: python crop_fig.py . t2c4_v02 2 0.06 0.35 0.97 0.82 t2c4_v02_coupe
Writes book_dir/figs/<out_name>.png (auto-trims surrounding white margin)."""
import sys, pathlib
from PIL import Image, ImageChops
book=pathlib.Path(sys.argv[1]); uid=sys.argv[2]; pg=int(sys.argv[3])
x0,y0,x1,y1=map(float,sys.argv[4:8]); out=sys.argv[8]
src=book/"pages"/uid/f"p{pg:02d}.png"
im=Image.open(src).convert("RGB"); W,H=im.size
box=(int(x0*W),int(y0*H),int(x1*W),int(y1*H))
crop=im.crop(box)
# auto-trim uniform white border
bg=Image.new("RGB",crop.size,(255,255,255))
diff=ImageChops.difference(crop,bg); bb=diff.getbbox()
if bb:
    pad=6
    bb=(max(0,bb[0]-pad),max(0,bb[1]-pad),min(crop.size[0],bb[2]+pad),min(crop.size[1],bb[3]+pad))
    crop=crop.crop(bb)
(book/"figs").mkdir(exist_ok=True)
crop.save(book/"figs"/f"{out}.png")
print(f"figs/{out}.png  {crop.size[0]}x{crop.size[1]}")
