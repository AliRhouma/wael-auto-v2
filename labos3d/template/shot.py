"""python shot.py <html> <outdir> [actions.json]
Screenshots desktop (1440x900) + mobile (390x844) with swiftshader WebGL, prints console errors.
actions.json (optional): [{"name":"charge","clicks":["[data-k='1']"],"wait":2500}, ...] -> one shot per state."""
import sys, json, os, pathlib
from playwright.sync_api import sync_playwright
html, out = pathlib.Path(sys.argv[1]).resolve(), sys.argv[2]
acts = json.load(open(sys.argv[3], encoding="utf-8")) if len(sys.argv) > 3 else [{"name": "init", "clicks": [], "wait": 2000}]
os.makedirs(out, exist_ok=True); errs = []
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"])
    for dev, vp in (("desktop", {"width": 1440, "height": 900}), ("mobile", {"width": 390, "height": 844})):
        pg = b.new_page(viewport=vp, device_scale_factor=1)
        pg.on("console", lambda m: m.type == "error" and errs.append(f"{dev}: {m.text}"))
        pg.on("pageerror", lambda e: errs.append(f"{dev}: {e}"))
        pg.goto(html.as_uri()); pg.wait_for_timeout(1500)
        for a in acts:
            for sel in a.get("clicks", []): pg.click(sel)
            pg.wait_for_timeout(a.get("wait", 1500))
            pg.screenshot(path=f"{out}/{dev}_{a['name']}.png", full_page=a.get("full", False))
        pg.close()
    b.close()
print("console errors:", errs or "none")
