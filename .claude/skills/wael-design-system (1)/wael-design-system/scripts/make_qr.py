#!/usr/bin/env python3
"""
Wael book-flow — QR codes for each exercise / video part.

Each exercise or video block in the flow carries a QR SLOT the agent places:
    <span class="qr-slot" data-qr-id="ch1-ex2" data-qr-label="Exercice 2 — correction"></span>
(the id must be unique; the label is human-readable).

Three steps, decoupled so you fill the URLs at your own pace:

  1) INIT  — scan the book, emit an EMPTY labels file (id, label, url blank):
        python make_qr.py init book.html --out qr-links.csv
     -> hand qr-links.csv back; you paste the correction/video URL next to each label.

  2) BUILD — turn the filled URLs into QR PNGs (rows with empty url are skipped):
        python make_qr.py build qr-links.csv --outdir qr

  3) EMBED — drop each QR image into its slot in the book, then re-render:
        python make_qr.py embed book.html qr-links.csv --outdir qr

Re-running is safe: edit a URL, `build`, `embed`, re-render — only those QRs change.

Deps: pip install segno   (pure-python, tiny; no system libs). Falls back to
`qrcode` if that's what's installed.
"""
import argparse, csv, pathlib, re, sys

SLOT_RE = re.compile(
    r'data-qr-id\s*=\s*"([^"]+)"(?:[^>]*?data-qr-label\s*=\s*"([^"]*)")?', re.I)


def _qr_backend():
    try:
        import segno
        def gen(url, path): segno.make(url, error="m").save(path, scale=8, border=2)
        return gen
    except ImportError:
        pass
    try:
        import qrcode
        def gen(url, path): qrcode.make(url).save(path)
        return gen
    except ImportError:
        return None


def init(html_path, out):
    html = pathlib.Path(html_path).read_text(encoding="utf-8")
    rows, seen = [], set()
    for m in SLOT_RE.finditer(html):
        qid, label = m.group(1), (m.group(2) or "")
        if qid in seen:
            continue
        seen.add(qid); rows.append((qid, label))
    if not rows:
        print("No QR slots found. Mark blocks with "
              '<span class="qr-slot" data-qr-id="..." data-qr-label="..."></span>',
              file=sys.stderr)
    with open(out, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["id", "label", "url"])
        for qid, label in rows:
            w.writerow([qid, label, ""])   # <-- url left EMPTY for you to fill
    print(f"\u2713 {len(rows)} slot(s) -> {out}  (fill the 'url' column, then: build)")


def build(csv_path, outdir):
    gen = _qr_backend()
    if gen is None:
        sys.exit("No QR library. Install one first:  pip install segno")
    out = pathlib.Path(outdir); out.mkdir(parents=True, exist_ok=True)
    n = skipped = 0
    with open(csv_path, encoding="utf-8") as f:
        for row in csv.DictReader(f):
            url = (row.get("url") or "").strip()
            if not url:
                skipped += 1; continue
            gen(url, str(out / f"{row['id']}.png")); n += 1
            print(f"  {row['id']}.png  <-  {url}")
    print(f"\u2713 {n} QR image(s) -> {out}" + (f"  ({skipped} still blank)" if skipped else ""))


def embed(html_path, csv_path, outdir):
    html = pathlib.Path(html_path).read_text(encoding="utf-8")
    labels = {}
    with open(csv_path, encoding="utf-8") as f:
        for row in csv.DictReader(f):
            labels[row["id"]] = row.get("label", "")
    def repl(m):
        qid = m.group(1)
        img = pathlib.Path(outdir) / f"{qid}.png"
        if not img.exists():
            return m.group(0)  # leave slot untouched if no QR yet
        return (f'<span class="qr" data-qr-id="{qid}">'
                f'<img src="{img.as_posix()}" alt="QR {labels.get(qid,"")}">'
                f'<span class="qr-cap">{labels.get(qid,"")}</span></span>')
    # replace the whole <span class="qr-slot" ...></span>
    slot = re.compile(r'<span class="qr-slot"[^>]*data-qr-id="([^"]+)"[^>]*>\s*</span>', re.I)
    new, k = slot.subn(repl, html)
    pathlib.Path(html_path).write_text(new, encoding="utf-8")
    print(f"\u2713 embedded {k} QR image(s) into {html_path}")


def main():
    ap = argparse.ArgumentParser(description="QR codes for exercises / videos.")
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("init"); p.add_argument("html"); p.add_argument("--out", default="qr-links.csv")
    p = sub.add_parser("build"); p.add_argument("csv"); p.add_argument("--outdir", default="qr")
    p = sub.add_parser("embed"); p.add_argument("html"); p.add_argument("csv"); p.add_argument("--outdir", default="qr")
    a = ap.parse_args()
    if a.cmd == "init":  init(a.html, a.out)
    elif a.cmd == "build": build(a.csv, a.outdir)
    elif a.cmd == "embed": embed(a.html, a.csv, a.outdir)


if __name__ == "__main__":
    main()
