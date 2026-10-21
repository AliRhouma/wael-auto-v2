#!/usr/bin/env python3
"""Generate every offre x niveau x matière cover.

    python gen_all_covers.py [niveaux-matieres.json] [--out cover] [--only "<offre>"] [--limit N] [--force]

Tree: <out>/<offre>/<niveau>/<matière>/<matière> - <niveau> - <offre>.pdf (+ .png)
Offres = every PNG in logos/ (file name without extension). Existing PDFs are skipped
unless --force, so an interrupted run resumes where it stopped.
"""
import argparse, json, pathlib, re, sys, time
from build_cover import ROOT, LOGOS, render_covers


def safe(name):
    return re.sub(r'[<>:"/\\|?*]', "-", name).strip(" .")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("json", nargs="?", default=str(ROOT / "niveaux-matieres.json"))
    ap.add_argument("--out", default=str(ROOT / "cover"))
    ap.add_argument("--only", help="one offre (logo name without .png)")
    ap.add_argument("--limit", type=int)
    ap.add_argument("--force", action="store_true")
    a = ap.parse_args()

    data = json.loads(pathlib.Path(a.json).read_text(encoding="utf-8"))
    offres = sorted(LOGOS.glob("*.png"))
    if a.only:
        offres = [o for o in offres if o.stem == a.only]
    out = pathlib.Path(a.out)
    jobs = []
    for logo in offres:
        for niveau, matieres in data.items():
            for m in matieres:
                d = out / safe(logo.stem) / safe(niveau) / safe(m)
                f = d / safe(f"{m} - {niveau} - {logo.stem}")
                if a.force or not f.with_suffix(".pdf").exists():
                    jobs.append({"niveau": niveau, "matiere": m, "logo": str(logo), "out": str(f)})
    jobs = jobs[:a.limit] if a.limit else jobs
    print(f"{len(jobs)} covers to render -> {out}")
    t0 = time.time()

    def progress(i, n, f):
        if i % 50 == 0 or i == n:
            print(f"{i}/{n}  {time.time() - t0:.0f}s", flush=True)

    if jobs:
        render_covers(jobs, out, progress=progress)
        (out / "_cover_shell.html").unlink(missing_ok=True)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
