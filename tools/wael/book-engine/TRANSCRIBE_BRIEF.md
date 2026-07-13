# Transcription brief — Wael Academy mécanique books (READ FULLY)

You transcribe one or more **units** (lessons or exercises) of a mécanique book into
**fragment HTML files**. Follow this exactly. Content is French, LTR, colored finish.

## Cardinal rule — content is SACRED, verbatim
Reproduce the source text EXACTLY: same words, numbers, symbols, units, decimal commas
(`0,63`), même orthographe/accents. No summarizing, no rephrasing, no invented content,
no added commentary. **Never turn text into an image** — all prose/titles/questions/table
contents/labels-outside-a-drawing are typed as real HTML. Cropping is for **figures only**.

Drop **source furniture** only (not content): the top bar `@WaelAcademy` + socials +
"Mr. Saïf Technique", the theme/cour banner strips, and the bottom bar (phone + academy CTA
+ "Wael Academy" watermark). Your book supplies its own frame. Keep every body element.

## Files & paths (per unit id)
- Read source pages from the LIGHT view copies: `<BOOK>/view/<id>/p01.png, p02.png, …`
  (downscaled — fast to read). **Read ONE page per Read call** (never batch many images in a
  single Read — that stalls the run). READ EVERY PAGE of the unit, one at a time.
- Write fragment: `<BOOK>/fragments/<id>.html` (body only — NO <html>/<head>/<style>).
- Save figure crops: `<BOOK>/figs/<id>_<name>.png` via the crop helper (below). The helper
  crops from the FULL-RES `<BOOK>/pages/<id>/` originals, so crops stay sharp even though you
  viewed the light copies. Fractional coords map identically.
- `<BOOK>` and the exact unit list (id, label, kind, title, page count) are in your task.

## Work incrementally (avoid stalls) — do ONE unit fully before the next
For each unit: (1) read its pages one at a time; (2) immediately Write the fragment file with
the .exh header + all transcribed text; (3) then run the crop commands and add the `<figure>`
tags with a final Edit. Write the fragment EARLY — never hold everything in memory to the end.

## Figures — extract WHOLE as PNG (do NOT redraw)
These are complex pictorial mechanical drawings (dessins d'ensemble, coupes, schémas
cinématiques, perspectives couleur). They are NOT redraw candidates — extract each whole.
Use the crop helper with FRACTIONAL coords (0..1) of the page; it auto-trims white:
```
python <BOOK>/crop_fig.py <BOOK> <id> <page_no> <x0> <y0> <x1> <y1> <id>_<name>
```
- View the page image (you get a coordinate-mapping note), estimate the figure's bounding box
  as fractions, exclude the top furniture band (roughly y<0.11) and bottom band (y>0.90).
- One figure = one crop, kept whole (never split). Keep a row of figures as a row (`.figrow`).
- Reference it BARE, no caption: `<figure class="fig"><img src="figs/<id>_<name>.png" alt=""></figure>`
- If a figure and its explanatory text sit side by side, you may still stack them; keep order.

## Fragment skeleton (start with the unit header incl. QR)
```html
<div class="exh">
  <span class="idx">V01</span>            <!-- lessons: plain green chip -->
  <h2>Titre réel du cours</h2>            <!-- the real lesson/exercise title, verbatim -->
  <div class="qrcard"><div class="qrt">Vidéo du cours</div>
    <div class="qrslot"><img src="qr/<id>.svg" alt="QR"></div></div>
</div>
<!-- then the content, in source order -->
```
- Exercises: use `<span class="idx ex">Ex 1</span>` (red chip) and QR title `Vidéo de l'exercice`.
- Use the id EXACTLY as given for the `qr/<id>.svg` path and figure filenames.
- Do NOT emit the chapter band or cour band — the build script adds those.

## Component classes (use ONLY these — they exist in the theme)
- Section title (the red "1-Introduction", "2- Coupe" …): `<p class="subhead t-red">2- Coupe</p>`
- Sub-title / italic sub-heading: `<p class="subhead">Principe d'une coupe simple</p>`
- Intro/lead: `<p class="lead">…</p>` · body: `<p class="para">…</p>` · consigne (italic): `<p class="consigne">…</p>`
- Définition / on donne callout: `<div class="data"><b>On donne :</b> …</div>`
- Note / remarque: `<div class="note"><span class="kicker">// Remarque</span><div class="nb">…</div></div>`
- Bullets: `<ul class="b"><li>…</li></ul>` · dashes: `<ul class="dash">` · plain numbered: `<ol class="qn">`
- Numbered questions (green circles): `<ol class="q"><li>…</li></ol>` · sub-letters: `<ol class="sub">`
- QCM options (NO answer marked): `<li>Question ?<ul class="opts"><li>a- …</li><li>b- …</li></ul></li>`
- Example: `<div class="ex"><span class="extag">Exemple</span> …</div>`
- Table (leave answer cells empty in exercises): `<table><tr><th>…</th></tr><tr><td>…</td></tr></table>`
- Figure: `<figure class="fig"><img src="figs/<id>_x.png" alt=""></figure>` · row: `<div class="figrow">…imgs…</div>`

## Emphasis — green leads, red punctuates (both visible per page, neither floods)
- Green accent on key terms/results: `<span class="t-blue">mot</span>` (deep) or `<span class="t-green">mot</span>` (bright).
- Red is the SECONDARY accent: section titles (`subhead t-red`) + a *handful* of key words `<span class="t-red">mot</span>`.
- Balance colour for the rest: `<span class="t-navy">mot</span>` or plain.
- One highlighter wash per block max: `<span class="hl-green">résultat</span>` / `<span class="hl-red">mot</span>`.
- Math (rare here): MathJax `\(inline\)` / `\[display\]`; escape literal `<`/`>` as `&lt;`/`&gt;`.
- In EXERCISE books keep red OFF the options/answers (so it isn't read as a correction) — prefer green.

## Exercise books (kind = exercise) — NEVER leak an answer
- Transcribe the **statement only**. Omit every correction, worked solution, handwritten ink,
  green ✓ marks, filled-in values. QCM: list all options, none marked. Leave blanks/tables empty.
- If a page is a correction/solution (or the later pages of the file are the corrigé), SKIP those
  pages — use only the statement pages. `sc=True` means a separate corrigé exists (so this file is
  the clean énoncé). `sc=False` means watch for answers inside this same file and drop them.
- Keep figures answer-free: crop from a clean statement region; if a drawing has answers drawn on
  it, crop the blank statement version.

## Quality
- Verbatim, French, Western digits. Preserve the source's own numbering (1-, 2-, a-, b-, 01, 02…).
- If a line is genuinely illegible, transcribe your best reading and leave an HTML comment
  `<!-- PROOFREAD: <id> pN — "doubt" -->`. Never fabricate a value or an answer.
- Keep each fragment tight and in source order. Return when all your unit fragments are written.
