#!/usr/bin/env python3
"""Assemble a mécanique book: head + cover + TOC + (chapter=Thème) + (cour bands) + fragments.
Re-runnable; missing fragments are listed and skipped. Pass --title/--sub/--kind."""
import argparse, json, re
from pathlib import Path

BOOK = Path(__file__).parent  # overridden by --book
def esc(s): return s.replace("&","&amp;").replace("<","&lt;").replace(">","&gt;")

def cover(title, sub, kind):
    cat = "Cours" if kind=="lesson" else "Exercices"
    return ('<div class="cover">'
      f'<div class="badge">◉ Wael Academy · {cat} · Génie Mécanique</div>'
      f'<h1>{esc(title)}</h1><div class="grule"></div>'
      f'<div class="sub">{esc(sub)}</div>'
      '<div class="auth">Mr. Saïf — Technologie</div></div>\n')

def toc(man):
    out=['<div class="toc"><h2>Sommaire</h2>'
         '<div class="trititle">3ᵉ année · Technique · Génie Mécanique</div><ol>']
    seen=set()
    for m in man:
        key=(m["chapter"],m["cour"])
        if m["chapter"] not in seen:
            seen.add(m["chapter"])
            out.append(f'<li><span class="n">Thème {m["chapter"]}</span> '
                       f'<span><b>{esc(m["chapter_title"].split("— ",1)[-1])}</b></span> '
                       f'<span class="dots"></span></li>')
        if key not in seen:
            seen.add(key)
            out.append(f'<li style="padding-inline-start:14mm;font-size:9pt;color:var(--fg2)">'
                       f'<span class="n" style="min-width:34px">C{m["cour"]}</span> '
                       f'<span>{esc(m["cour_title"])}</span> <span class="dots"></span></li>')
    out.append('</ol></div>\n')
    return "".join(out)

def chapdiv(m):
    return (f'<div class="chapdiv"><div class="cn">Thème {m["chapter"]}</div>'
            f'<h2>{esc(m["chapter_title"].split("— ",1)[-1])}</h2></div>\n')

def courband(m):
    return (f'<div class="exsub" style="border-bottom:2px solid var(--teal);color:var(--teal)">'
            f'Cours {m["cour"]} — {esc(m["cour_title"])}</div>\n')

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--book",required=True); ap.add_argument("--title",required=True)
    ap.add_argument("--sub",required=True); ap.add_argument("--kind",required=True)
    ap.add_argument("--placeholder",action="store_true")
    a=ap.parse_args(); book=Path(a.book)
    man=json.loads((book/"manifest.json").read_text(encoding="utf-8"))
    order={m["id"]:i for i,m in enumerate(man)}
    man.sort(key=lambda m:(m["chapter"],m["cour"],order[m["id"]]))
    head=(book/"assets"/"book-head.html").read_text(encoding="utf-8")
    head=head.replace("{{SUBJECT}}", esc(a.sub))
    parts=[head, cover(a.title,a.sub,a.kind), toc(man)]
    prev_ch=prev_cr=None; missing=[]; included=[]
    for m in man:
        if m["chapter"]!=prev_ch:
            if prev_ch is not None: parts.append("</section>\n")
            parts.append('<section class="chapter">\n'); parts.append(chapdiv(m))
            prev_ch=m["chapter"]; prev_cr=None
        if m["cour"]!=prev_cr:
            parts.append(courband(m)); prev_cr=m["cour"]
        frag=book/"fragments"/f"{m['id']}.html"
        if frag.exists():
            parts.append(f"\n<!-- ==== {m['id']} ==== -->\n"); parts.append(frag.read_text(encoding="utf-8")); included.append(m["id"])
        else:
            missing.append(m["id"])
            if a.placeholder:
                chip="idx ex" if m["kind"]=="exercise" else "idx"
                parts.append(f'<div class="exh"><span class="{chip}">{esc(m["label"])}</span>'
                             f'<h2>{esc(m["title_hint"])}</h2></div>'
                             f'<p class="para" style="color:#b00">[{m["id"]} — transcription en cours]</p>\n')
    if prev_ch is not None: parts.append("</section>\n")
    parts.append("\n</div>\n</body>\n</html>\n")
    (book/"book.html").write_text("".join(parts),encoding="utf-8")
    print(f"book.html written -> {book/'book.html'}\n included({len(included)}): {included}")
    if missing: print(f" MISSING fragments({len(missing)}): {missing}")

if __name__=="__main__": main()
