# Wael Design System — Components

Copy-paste HTML. All components live inside a `<div class="page">` (add
`colored` for the colored finish). Direction comes from `<html dir="rtl|ltr">`.
The shared loops-mark SVG is reused everywhere:

```html
<svg class="loops" viewBox="0 0 40 24"><circle cx="13" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.6"/><circle cx="27" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.6"/></svg>
```

## Watermark (first child of each .page)
```html
<div class="wm"><span>WAELDOCUMENTS.COM</span><span>WAELDOCUMENTS.COM</span><span>WAELDOCUMENTS.COM</span><span>WAELDOCUMENTS.COM</span><span>WAELDOCUMENTS.COM</span></div>
```

## Top bar
```html
<div class="topbar">
  <span class="l"><svg class="loops" .../> WaelDocuments</span>
  <span class="r">Mathématiques · Devoir N°2</span>   <!-- or الفلسفة · المحور الأول -->
</div>
```

## Hero (with optional seal + exclusive badge)
```html
<div class="hero">
  <!-- optional seal -->
  <svg class="seal" viewBox="0 0 100 100">
    <defs><path id="ring" d="M50,50 m-37,0 a37,37 0 1,1 74,0 a37,37 0 1,1 -74,0"/></defs>
    <circle cx="50" cy="50" r="47" fill="none" stroke="currentColor" stroke-width="1.2"/>
    <circle cx="50" cy="50" r="31" fill="none" stroke="currentColor" stroke-width="0.8"/>
    <text font-family="'JetBrains Mono',monospace" font-size="7.3" letter-spacing="1.6" fill="currentColor"><textPath href="#ring" startOffset="2%">WAELDOCUMENTS.COM · CONTENU EXCLUSIF ·</textPath></text>
    <circle cx="43" cy="51" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/>
    <circle cx="57" cy="51" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/>
  </svg>
  <div class="kick">Épreuve · 4ᵉ Math · 3 heures</div>
  <h1>Devoir de Contrôle N°2</h1>
  <div class="sub">Similitudes · Nombres complexes</div>
</div>
```
Hero kicker row with an exclusive badge (RTL example):
```html
<div class="kickrow" style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
  <span class="kick">المنهجي · الفلسفة · المحور الأول</span>
  <span class="excl"><svg class="loops" .../> محتوى حصريّ · Wael Documents</span>
</div>
```

## Meta strip
```html
<div class="meta">
  <div><div class="k">Date</div><div class="v">23 / 01 / 2018</div></div>
  <div><div class="k">Classe</div><div class="v">4ᵉ Math</div></div>
  <div><div class="k">Durée</div><div class="v">3 heures</div></div>
  <div><div class="k">Barème</div><div class="v">9 points</div></div>
</div>
```

## Section / exercise header
```html
<div class="exh"><span class="idx">Ex 1</span><h2>Géométrie — Similitudes</h2><span class="pts">05 PTS</span></div>
```
Standalone section bar (indicator on its own line):
```html
<div class="secbar" style="display:flex;align-items:center;gap:12px;margin-bottom:4mm;">
  <span class="idx" style="font-weight:800;color:#fff;background:var(--red);border-radius:8px;padding:5px 15px;">1) التمارين</span>
  <span style="flex:1;height:1px;background:var(--blue-line);"></span>
  <span class="pts" style="color:var(--orange);background:var(--cream);border-radius:20px;padding:4px 13px;font-weight:700;">4 نقاط</span>
</div>
```

## Data / lead callout
```html
<div class="data">
  <span class="kicker">// Données — Annexe 1</span>
  Le plan est orienté dans le sens direct. \(ABCD\) est un parallélogramme …
</div>
```

## Numbered questions + sub-items
```html
<ol class="q">
  <li><ol class="sub"><li>Montrer que \(g\big((AH)\big)=(AC)\).</li><li>Déterminer le rapport de \(g\).</li></ol></li>
  <li><span class="stem" style="font-weight:600;">Montrer que la droite \((AI)\) est l'axe de \(g\).</span></li>
</ol>
```
Continue numbering on a later page without repeating the header:
```html
<ol class="q" style="counter-reset:q 2;"> … starts at 3 … </ol>
```

## Example callout (outlined «مثال / Exemple» tag)
```html
<div class="ex"><span class="extag">مثال</span>
  <span class="q">«إنّ الأنا مشروع»</span> — <span class="lbl">المسلّمة الضمنية:</span> لا تتحدّد الأنا بوصفها طبيعةً معطاةً ما قبليًّا …
</div>
```

## Dashed note
```html
<div class="note">
  <span class="kicker">// ملاحظة — الفرق بين «الآخر» و«الغير»</span>
  <div class="nb">«الآخر» جزءٌ من الغيرية، لكنّه ذاتٌ لها صفاتٌ تميّزها …</div>
</div>
```

## Comparison cards + duality (philosophy/science)
```html
<div class="worlds" style="display:flex;gap:5mm;margin:3mm 0;">
  <div class="world ideal" style="flex:1;border-radius:10px;padding:12px 15px;background:var(--blue-soft);border:1px solid var(--blue-line);border-inline-start:4px solid var(--blue);">
    <div style="font-family:var(--ar);font-weight:800;color:var(--blue-dark);margin-bottom:7px;">◆ عالَم المُثُل</div>
    <ul style="list-style:none;display:flex;flex-wrap:wrap;gap:6px;"><li>الحقيقة</li><li>الكمال</li><li>الثبات</li></ul>
  </div>
  <div class="world sens" style="flex:1;border-radius:10px;padding:12px 15px;background:#fdeef0;border:1px solid #f6c9cf;border-inline-start:4px solid var(--red);">
    <div style="font-family:var(--ar);font-weight:800;color:var(--red);margin-bottom:7px;">◇ عالَم المحسوسات</div>
    <ul style="list-style:none;display:flex;flex-wrap:wrap;gap:6px;"><li>الفساد</li><li>الجهل</li><li>الوهم</li></ul>
  </div>
</div>
<div class="duality" style="display:flex;align-items:center;justify-content:center;gap:18px;background:var(--blue-soft);border:1px solid var(--blue-line);border-radius:9px;padding:12px;">
  <div style="font-family:var(--ar);font-weight:800;color:var(--blue-dark);text-align:center;">النفس<small style="display:block;font-family:var(--arb);font-weight:500;color:var(--fg2);">الوعي · الفكر · العقل</small></div>
  <div style="font-size:16pt;color:var(--teal);">⇄</div>
  <div style="font-family:var(--ar);font-weight:800;color:var(--blue-dark);text-align:center;">الجسد<small style="display:block;font-family:var(--arb);font-weight:500;color:var(--fg2);">الجسم · الحاجة · الفناء</small></div>
</div>
```

## Figure / circuit (redraw hand-drawn diagrams)
```html
<figure class="fig" style="border:1px solid var(--blue-line);border-radius:10px;padding:14px 12px 10px;margin:4mm 0;background:#fff;">
  <svg viewBox="0 0 340 210" fill="none" stroke="currentColor" stroke-width="2" style="display:block;margin:0 auto;width:330px;color:var(--blue-dark);">
    <!-- redraw the circuit: wires, generator circle, resistor rect, capacitor plates, ground symbols, arrows, labels -->
  </svg>
  <figcaption style="font-family:var(--mono);font-size:7.3pt;letter-spacing:.12em;text-transform:uppercase;color:var(--fg3);text-align:center;margin-top:8px;">Montage RC — voie Y₁ : u<sub>C</sub> · voie Y₂ : u<sub>R</sub></figcaption>
</figure>
```

## "Did you know? / هل تعلم؟" banner
```html
<div class="didyou">
  <span class="ic"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9a7412" stroke-width="2" stroke-linecap="round"><path d="M9 18h6M10 21h4M12 2a6 6 0 0 0-4 10c.7.7 1 1.4 1 2h6c0-.6.3-1.3 1-2a6 6 0 0 0-4-10Z"/></svg></span>
  <div><div class="tt">هل تعلم؟</div><div class="bd">يوفّر <b>Wael Documents</b> كتبًا مدرسيّة ومراجعاتٍ في جميع المستويات والمواد — اطلب نسختك عبر صفحتنا على فيسبوك.</div></div>
</div>
```

## CTA banner (last page)
```html
<div class="cta">
  <div class="m">
    <div class="k">// متوفّر في نسخة ورقية</div>
    <div class="t">كتب الامتحانات السابقة · 2009 → 2025</div>
    <div class="d">مواضيع وإصلاح رسمي للوزارة في جميع المواد. اطلبها من صفحتنا على فيسبوك.</div>
  </div>
  <div class="s">
    <a class="btn" href="https://facebook.com/WaelDocuments"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.5 1.6-1.5H17V3.9c-.3 0-1.3-.1-2.4-.1-2.4 0-4.1 1.5-4.1 4.2V10H8v3h2.5v8h3z"/></svg> اطلب الآن</a>
    <div class="ph">+216 50 40 40 42</div>
  </div>
</div>
```

## Footer
```html
<div class="footer">
  <span class="b"><svg class="loops" .../> waeldocuments.com · +216 50 40 40 42</span>
  <span class="pn">1</span>
</div>
```
