#!/usr/bin/env python3
"""Assemble the Wael Academy book: head + cover + TOC + chapter SECTIONS + fragments.
- Each chapter is wrapped in <section class="chapter"> so it starts on a FRESH page.
- {{svg:ID}} tokens in fragments are inlined from circuits/ID.svg (edit one circuit, rebuild).
- Subject comes from book.config.json; the cover is a separate image page (see "cover" key).
Re-runnable: fill fragments / edit circuits, then re-run. Missing fragments are skipped."""
import json, re
from pathlib import Path

BOOK = Path(__file__).parent
CIRC = BOOK/"circuits"
cfg  = json.loads((BOOK/"book.config.json").read_text(encoding="utf-8"))
man  = json.loads((BOOK/"manifest.json").read_text(encoding="utf-8"))
order = {m["id"]: i for i, m in enumerate(man)}
man.sort(key=lambda m: (m["chapter"], order[m["id"]]))

def esc(s): return (s or "").replace("&","&amp;").replace("<","&lt;").replace(">","&gt;")

def expand_circuits(html):
    def repl(m):
        f = CIRC/f"{m.group(1)}.svg"
        return f.read_text(encoding="utf-8").strip() if f.exists() else (print("  !! missing circuit", f.name) or m.group(0))
    return re.sub(r'\{\{svg:([A-Za-z0-9_\-]+)\}\}', repl, html)

def cover():
    return ('<div class="cover">'
      f'<div class="badge">◉ {esc(cfg.get("brand","Wael Academy"))} · {esc(cfg.get("kind","Cours"))}</div>'
      f'<h1>{esc(cfg["title"])}</h1><div class="grule"></div>'
      f'<div class="sub">{esc(cfg.get("subtitle",""))}</div>'
      f'<div class="auth">{esc(cfg.get("author",""))}</div></div>\n')

def toc():
    rows=[]; seen=set()
    for m in man:
        if m["chapter"] in seen: continue
        seen.add(m["chapter"]); rows.append((m["chapter"], m["chapter_title"]))
    out=['<div class="toc"><h2>Sommaire</h2>']
    if cfg.get("toc_group"): out.append(f'<div class="trititle">{esc(cfg["toc_group"])}</div>')
    out.append('<ol>')
    for ch,t in rows: out.append(f'<li><span class="n">Ch {ch}</span> <span>{esc(t)}</span> <span class="dots"></span></li>')
    out.append('</ol></div>\n'); return "".join(out)

def main():
    hp=(BOOK/"assets"/"book-head.html")
    if not hp.exists(): hp=BOOK/"book-head.html"
    head=hp.read_text(encoding="utf-8").replace("{{SUBJECT}}", esc(cfg.get("subject","")))
    # footer offer logo: logos/<footer_offre>.png, else the cover's offer, else Bronze
    head=head.replace("{{OFFRE}}", esc(cfg.get("footer_offre") or cfg.get("cover_offre") or "Bronze"))
    # "cover": "image" (default) -> the full-page Wael cover is rendered by tools/wael/cover/build_cover.py
    # and prepended to the PDF; "html" -> legacy text title page inside the flow.
    parts=[head]+([cover()] if cfg.get("cover")=="html" else [])+[toc()]
    prev=None; open_sec=False; missing=[]; inc=[]
    for m in man:
        if m["chapter"]!=prev:
            if open_sec: parts.append("</section>\n")
            parts.append(f'<section class="chapter">\n<div class="chapdiv"><div class="cn">Chapitre {m["chapter"]}</div>'
                         f'<h2>{esc(m["chapter_title"])}</h2></div>\n')
            open_sec=True; prev=m["chapter"]
        frag=BOOK/"fragments"/f"{m['id']}.html"
        if frag.exists():
            parts.append(f"\n<!-- ==== {m['id']} ==== -->\n"+expand_circuits(frag.read_text(encoding="utf-8"))); inc.append(m["id"])
        else:
            missing.append(m["id"])
    if open_sec: parts.append("</section>\n")
    parts.append("\n</div>\n</body>\n</html>\n")
    (BOOK/"book.html").write_text("".join(parts), encoding="utf-8")
    print(f"book.html written. included: {inc}")
    if missing: print(f"MISSING fragments: {missing}")

if __name__=="__main__": main()
