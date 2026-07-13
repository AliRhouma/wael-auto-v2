#!/usr/bin/env python3
"""Create an EMPTY QR emplacement slot (qr/<id>.svg) for every unit in manifest.json.
You later replace each qr/<id>.svg with your real QR SVG (same filename), then re-render.
Never overwrites a slot you've already filled."""
import json
from pathlib import Path

BOOK = Path(__file__).parent
QR = BOOK/"qr"; QR.mkdir(exist_ok=True)
man = json.loads((BOOK/"manifest.json").read_text(encoding="utf-8"))

PLACEHOLDER = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect x="2" y="2" width="96" height="96" rx="8" fill="#f2f8f8" stroke="#cde7e4" stroke-dasharray="5 4"/>
  <text x="50" y="46" font-family="monospace" font-size="11" fill="#7c959b" text-anchor="middle">QR</text>
  <text x="50" y="63" font-family="monospace" font-size="6"  fill="#a9c0c4" text-anchor="middle">vidéo</text>
</svg>
'''
made = kept = 0
for m in man:
    f = QR/f"{m['id']}.svg"
    if f.exists(): kept += 1
    else: f.write_text(PLACEHOLDER, encoding="utf-8"); made += 1
print(f"qr slots: {made} created, {kept} already present -> {QR}")
