# Brief agent — Labos virtuels 3D « Wael Academy » (Physique 4ème Info, Tunisie)

## Mission
Pour **chaque expérience du livre** (inventaire en bas), produire un **labo virtuel interactif 3D** dans le même style que les labos `Dipôle RC` et `Dipôle RL` déjà publiés. Un fichier HTML autonome par expérience (ou par groupe d'expériences d'un même montage), publié comme artifact.

Source : `ph_4info.pdf` (livre CNP, 399 pages, numéros de page = pages du PDF). Lire le montage, les figures et les questions dans le livre **avant** de coder. Ne jamais inventer une valeur : prendre celles du livre (E, R, L, C, r, fréquences…).

## Stack technique
- three.js, bundle esbuild (IIFE) → un seul HTML inline. Tests/screenshots : Playwright + Chromium headless (swiftshader).
- Composants partagés dans `comps.js` : `Edge` (fil + électrons `InstancedMesh`), interrupteur SPDT, condensateur, bobine, galvanomètre, résistor, diode, générateur, etc. Les réutiliser, en créer de nouveaux dans le même style (bancs de TP, matériel réaliste, étiquettes flottantes).
- Physique : modèle numérique correct (RC : uC, i, τ=RC ; RL : di/dt=(E−R·i)/L avec R=Ro+r, rupture par la diode ; RLC, AO, etc. selon le chapitre). Courbes tracées en direct sur **papier millimétré** avec bandes **régime transitoire / régime permanent** et courte explication sur le papier.
- Publication : `publish_files` (copier le HTML dans `/home/claude`, republier avec slug + base_version).

## Contenu de chaque labo (obligatoire)
1. **Vue 3D** du montage de TP : l'élève manipule (interrupteur K, curseurs R/C/L/E/N…). Caméras prédéfinies (face, dessus, etc.), étiquettes sur chaque composant avec valeur en direct.
2. **Schéma normalisé du cours** dans un 2ᵉ écran (SVG, symboles du livre) : le composant survolé/déplacé en 3D s'allume sur le schéma et inversement. Générateur de tension continue : **cercle avec trait vertical et flèche E** (symbole du livre, Fig.15 chap.2), pas le symbole « pile ».
3. **Deux sens, deux couleurs** : courant conventionnel = **flèches orange ➤** ; électrons = **boules bleu ciel ●** en sens inverse, visibles en même temps (voies séparées sur le schéma). Légende dans la 3D et sous le schéma. Ne pas utiliser l'orange pour d'autres fils.
4. **Courbes** en direct (papier millimétré) : régimes bien marqués, repères (E, 0,63E, τ…), curseur temps.
5. **Expériences du livre** : reproduire les questions du livre comme missions guidées (chips « Expérience 1/2… »), avec validation et correction.
6. **Conclusion** à la fin de chaque mission.

## Langue et ton (style « prof tunisien »)
- **Hybride** : guidage, consignes, boutons et encouragements en **arabe dialecte tunisien** (mots de la plateforme Wael Academy), **contenu scientifique en français** (termes, formules, unités, conclusion).
- Conclusion en français + une ligne arabe « 💬 يعني » qui résume.
- Tous les **boutons en arabe** (ex. أمامي / من فوق / مباشر), noms de composants en français.
- Bidi : isoler les segments LTR (`<m>` inline-block, `unicode-bidi:isolate`), police Cairo + Inter ; tester les mélanges arabe/formules.

## Mise en page
- Wrapper `#left` = vue 3D + schéma ; panneau sticky à côté ; mobile : tout empilé, panneau sous la vue, pas de chevauchement. Pas de zoom/loupe par composant (rejeté). Éviter les tags qui se recouvrent (`declutter()`).
- Palette Wael Academy : bleu #17497E, bleu clair #E5F1F8, accent orange #E0682F (un seul élément à la fois).

## Vérifications avant publication
- Screenshots desktop + mobile pour chaque état (charge/décharge, K ouvert/fermé…), aucune erreur console.
- Vérifier sens du courant, sens des électrons, polarité du condensateur (armature + côté +), signe de i en décharge, valeurs numériques vs livre.
- Publier et donner le lien.

## Déjà fait (à ne pas refaire, à réutiliser comme modèle)
- Chap.1 Dipôle RC (exp. 1.1–1.7) et Chap.2 Dipôle RL (exp. 2.7–2.11) : labos hybrides tunisiens publiés.
- Non couvert : q = f(uC) à courant constant (1.3) ; auto-induction avec GBF (2.5–2.6) ; tous les chapitres 3 à 13.

## Ordre de travail conseillé
Chap.3 (RLC libre) → 4 (résistance négative AO) → 5 (résonance) → 6–7 (filtres) → 8 (multivibrateurs) → 9 (CNA) → 10 (ondes mécaniques, cuve à ondes, stroboscope) → 11 (diffraction, réfraction, dispersion) → 12–13 (transmission, modulation). Pour les chapitres d'ondes, la scène 3D = cuve à ondes / banc optique plutôt qu'un circuit ; le « schéma » devient le schéma du dispositif du livre.

---

# Inventaire des expériences du livre (ordre du livre)

## Chapitre 1 — Le condensateur ; le dipôle RC
- **1.1 · Charge et décharge d'un condensateur (galvanomètre balistique)** (p. 13) — Fig.3 : générateur E, galvanomètre balistique G, résistor R, condensateur C, commutateur K (positions 1 et 2). À retenir : K en 2 : rien ne se produit ; K en 1 puis 2 : G dévie → le condensateur se charge puis se décharge à travers le circuit.
- **1.2 · Visualisation de la charge/décharge avec deux DEL** (p. 14) — Fig.5 : générateur idéal E, résistor R, condensateur, commutateur K, deux DEL D1 et D2 en sens opposés ; oscilloscope à mémoire (ou système d'acquisition). À retenir : chaque DEL s'allume dans un sens : le courant change de sens entre charge et décharge ; on enregistre uC(t) et i(t).
- **1.3 · Charge q d'un condensateur : q = f(uC) à courant constant** (p. 15) — Fig.8 : générateur de courant, interrupteur K1, ampèremètre et condensateur en série, voltmètre numérique. À retenir : q = I·t est proportionnelle à uC → q = C·uC ; la pente de la droite donne C.
- **1.4 · Expérience complémentaire : le condensateur, réservoir d'énergie** (p. 20) — Fig.11 : générateur E réglable, condensateur de très grande capacité C, petit moteur M, commutateur K (1 puis 2). À retenir : le condensateur chargé fait tourner le moteur en se déchargeant : il emmagasine de l'énergie.
- **1.5 · Charge d'un condensateur à travers un résistor** (p. 21) — Fig.12 : C, R et générateur en série ; Y1 et Y2 d'un oscilloscope numérique à mémoire aux bornes de R et de C. À retenir : uC(t) croissante et i(t) décroissante : régime transitoire puis permanent (uC = E, i = 0).
- **1.6 · Décharge d'un condensateur à travers un résistor** (p. 24) — même montage (Fig.13), condensateur chargé, K en 2 ; voie Y2. À retenir : uC(t) décroît exponentiellement vers 0 ; i(t) change de signe.
- **1.7 · Influence de R et de C ; τ = RC** (p. 26) — Fig.13 (B à la masse, Y1/Y2), plusieurs R puis C (§3.1 à 3.3). À retenir : plus R ou C est grand, plus c'est lent ; τ = RC graphiquement (tangente à l'origine ou 63 % de E).

## Chapitre 2 — La bobine ; le dipôle RL
- **2.1 · Courant induit par déplacement d'un aimant** (p. 44) — Fig.1 : bobine + milliampèremètre à zéro central ; on approche/éloigne un pôle d'un barreau aimanté. À retenir : déviation seulement pendant le mouvement ; sens selon pôle et mouvement.
- **2.2 · Courant induit par variation du courant inducteur** (p. 45) — Fig.3 à 5 : bobine B1 dans un solénoïde B2 alimenté par un GBF ; oscilloscope. À retenir : courant induit tant que le champ de B2 varie.
- **2.3 · Loi de Lenz** (p. 46) — pôle sud vers la bobine (Fig.7a-d), oscillogrammes 7c, 7d. À retenir : le courant induit s'oppose à la cause qui lui donne naissance.
- **2.4 · Mise en évidence de l'auto-induction** (p. 48) — Fig.8 : deux dérivations (résistor / bobine) chacune avec une lampe ; K. À retenir : la lampe en série avec la bobine s'allume avec retard.
- **2.5 · Force électromotrice d'auto-induction** (p. 49) — Fig.9 : Ro en série avec bobine longue B1 (r ≪ Ro), GBF à masse flottante ; oscilloscope. À retenir : e = −L·di/dt.
- **2.6 · Facteurs dont dépend L** (p. 51) — bobines B1–B4 (N, l, D différents), autre fréquence. À retenir : L croît avec N², la section ; décroît avec la longueur ; augmente avec un noyau de fer doux.
- **2.7 · Énergie emmagasinée dans une bobine** (p. 53) — Fig.15 : L = 10 mH, r, E = 6 V, diode D, C = 5 µF, voltmètre numérique, K. À retenir : à l'ouverture de K le condensateur se charge (Eb = ½ L i²) ; rôle de la diode.
- **2.8 · Réponse d'un dipôle RL à un échelon** (p. 57) — Fig.18 : E = 6 V, L = 0,1 H, r = 10 Ω, Ro = 40 Ω, diode D, K ; oscilloscope (uRo, uL). À retenir : i(t) → I0 = E/R ; uL → r·I0.
- **2.9 · Rupture du courant** (p. 61) — Fig.18 en régime permanent puis K ouvert ; uRo (Fig.24). À retenir : décroissance exponentielle par la diode ; sans diode : surtension, étincelle.
- **2.10 · Influence de R** (p. 63) — plusieurs Ro. À retenir : R grande → régime permanent plus vite (τ = L/R), I0 plus petit.
- **2.11 · Influence de L ; τ = L/R** (p. 64) — L réglable, R = Ro + r constante. À retenir : L grande → établissement plus lent.

## Chapitre 3 — Oscillations électriques libres
- **3.1 · Décharge oscillante d'un condensateur dans une bobine** (p. 80) — Fig.1 : E = 5 V, C = 0,5 µF, Ro réglable, L = 1 H, r = 12,5 Ω, K ; oscilloscope (uC, uRo). À retenir : oscillations pseudo-périodiques amorties ; pseudo-période T.
- **3.2 · Influence de l'amortissement (Ro)** (p. 83) — Ro de 100 Ω à 5 kΩ (Fig.6a-c). À retenir : pseudopériodique pour Ro faible, apériodique pour Ro grande.
- **3.3 · Énergie totale d'un RLC série** (p. 85) — acquisition (console VTT), Ro = 100 Ω ; EC, EL, E = EC + EL. À retenir : E décroît (effet Joule) ; échange EC ⇄ EL.

## Chapitre 4 — Oscillations électriques entretenues
- **4.1 · Résistance négative (AO)** (p. 112) — Fig.2 : AO (TL081 ou 741), R1 = R2 = 1 kΩ, R' = 50 Ω, alimentation symétrique ; GBF et R. À retenir : u = −R'·i.
- **4.2 · Entretien des oscillations RLC** (p. 114) — Fig.6 : RLC série (L = 1 H, C = 47 µF, R = Ro + r) aux bornes de la résistance négative. À retenir : R' = R → sinusoïdales non amorties (T0) ; R' < R amorties ; R' > R divergentes.

## Chapitre 5 — Oscillations forcées en régime sinusoïdal
- **5.1 · Oscillations forcées dans un RLC série** (p. 132) — Fig.1 : Ro, L, C + GBF u = Um sin ωt, N réglable. À retenir : le résonateur oscille à la fréquence N de l'excitateur.
- **5.2 · Intensité et déphasage en fonction de N** (p. 135) — Um = 2 V ; Im (via uRo) et φ. À retenir : Im = f(N) maximale à N0, φ = 0.
- **5.3 · Influence de R sur la résonance** (p. 139) — L = 0,2 H, C = 0,47 µF, Ro2 = 20 Ω, Ro3 = 200 Ω. À retenir : R faible → résonance aiguë (Q élevé).
- **5.4 · Surtension à la résonance** (p. 140) — N = N0 = 520 Hz ; UCm. À retenir : UCm > Um, Q = UCm/Um.

## Chapitre 6 — Généralités sur les filtres
- **6.1 · Quadripôle RLC série en sinusoïdal (exp. 1 et 2)** (p. 160) — Fig.1 : Ro = 500 Ω, L = 0,2 H, r = 12,5 Ω, C = 0,47 µF, K ; GBF, oscilloscope ; N1 = 50 Hz puis N croissant. À retenir : amplitude et phase de la sortie dépendent de N.
- **6.2 · Linéarité : USm = f(UEm)** (p. 162) — N = 400 Hz. À retenir : USm ∝ UEm, G indépendant de l'amplitude.

## Chapitre 7 — Exemples de filtres
- **7.1 · Passe-bas passif RC** (p. 176) — Fig.1 : uE = 5 sin(2πNt), C1 = 0,47 µF, R1 = 318 Ω ; Y1/Y2. À retenir : G = f(N), φ = f(N) ; Nc = 1/(2πRC) ≈ 1070 Hz.
- **7.2 · Influence de C et R (passe-bas RC)** (p. 178) — Fig.5 : C = 0,30 et 0,90 µF, R1 = 318 Ω ; puis R. À retenir : Nc diminue quand R ou C augmente.
- **7.3 · Passe-bas actif (AO)** (p. 183) — Fig.12 : µA741, C1 = 0,47 µF, R0 = 159 Ω, R1 = 318 Ω. À retenir : G0 = R1/R0.
- **7.4 · Influence de C et R (actif)** (p. 185) — Fig.15 : C = 0,235 et 0,94 µF, R0 = 159 Ω, R1 = 318 Ω ; puis R. À retenir : Nc change avec RC.
- **7.5 · Passe-haut passif RC** (p. 192) — Fig.24 : C et R intervertis. À retenir : basses fréquences atténuées ; Nc = 1/(2πRC).
- **7.6 · Passe-bande RLC série** (p. 198) — Ro = 50 Ω, C = 0,47 µF, L = 0,2 H, r = 12,5 Ω ; sortie sur Ro. À retenir : courbe en cloche centrée sur N0 ; bande à −3 dB, Q.

## Chapitre 8 — Signaux périodiques non sinusoïdaux
- **8.1 · Comparateur à deux seuils (AO)** (p. 223) — Fig.1 (M1) : LM301 ou µA741, R1 = R2 = 10 kΩ, triangulaire ≈ 20 V c-à-c, N = 1 kHz. À retenir : bascule ±Usat sur deux seuils (hystérésis).
- **8.2 · Astable à AO** (p. 229) — Fig.13 : comparateur rebouclé par RC (R = 10 kΩ). À retenir : créneaux, uC charges/décharges ; T liée à RC.
- **8.3 · Astable à porte CMOS 4093** (p. 231) — Fig.16 : R = 10 kΩ, C = 100 nF. À retenir : T = RC·ln 3 ≈ 1,1 RC, δ ≈ 0,63.
- **8.4 · Astable à deux portes NAND** (p. 232) — Fig.19 : 4011, C = 10 nF, R = 22 kΩ, R1 = 470 kΩ, UDD = 12 V. À retenir : signal rectangulaire, T dépend de RC.

## Chapitre 9 — Conversion de signaux
- **9.1 · CNA à résistances pondérées, 3 bits** (p. 259) — Fig.14 : A741 ±15 V, Uref, R, 2R, 4R, bits a0 a1 a2. À retenir : us = k·N ; pleine échelle, quantum, résolution.

## Chapitre 10 — Ondes mécaniques progressives
- **10.1 · Ébranlement le long d'une corde** (p. 276) — corde au sol, va-et-vient en O. À retenir : propagation sans transport de matière.
- **10.2 · Ébranlement à la surface de l'eau** (p. 277) — cuve à ondes, goutte. À retenir : ride circulaire.
- **10.3 · Célérité sur l'échelle de perroquet** (p. 279) — masselottes à 2 cm, deux capteurs à distance d. À retenir : v = d/Δt.
- **10.4 · Onde progressive le long d'une corde** (p. 283) — vibreur (lame d'acier) en O, coton absorbant en A. À retenir : onde sinusoïdale entretenue de O vers A.
- **10.5 · Éclairage stroboscopique** (p. 284) — Te = p·T puis Te ≈ T. À retenir : immobilité / ralenti apparent ; mesure de λ et v.
- **10.6 · Onde le long d'un ressort** (p. 289) — vibreur, lumière ordinaire puis strobo. À retenir : onde longitudinale ; λ.
- **10.7 · Onde à la surface de l'eau** (p. 291) — fourche à pointe unique, strobo. À retenir : λ = v·T.
- **10.8 · Le son** (p. 292) — haut-parleur + GBF, micro ; Y1/Y2 (Fig.16a). À retenir : retard → célérité du son.

## Chapitre 11 — Interactions onde-matière
- **11.1 · Diffraction mécanique par une fente** (p. 310) — cuve, lame L, ouverture a (Fig.1). À retenir : a ≲ λ → diffraction.
- **11.2 · Diffraction de la lumière par une fente** (p. 311) — laser rouge λ = 633 nm, écran à d, fente a (Fig.4). À retenir : tache centrale élargie + taches latérales.
- **11.3 · Influence de λ/a (eau)** (p. 313) — N constante, a = 1,5 cm, profondeur variée. À retenir : ouverture angulaire dépend de λ/a.
- **11.4 · Largeur de la tache centrale** (p. 314) — D = 2 m, papier millimétré, fentes a variées. À retenir : θ ≈ λ/a, L = 2λD/a.
- **11.5 · Réflexion sur un ondoscope** (p. 316) — extrémité B libre, torsion en A. À retenir : réflexion même sens (extrémité libre).
- **11.6 · Réflexion d'une onde plane (eau)** (p. 318) — plaque triangulaire P. À retenir : i = r.
- **11.7 · Réflexion d'une onde sonore** (p. 319) — HP + GBF, micro, oscilloscope, polystyrène. À retenir : réflexion ; effet de l'absorbant.
- **11.8 · Onde transmise (plaque rectangulaire)** (p. 320) — plexiglas mince au fond. À retenir : f conservée, v et λ modifiées.
- **11.9 · Onde réfractée (plaque trapézoïdale)** (p. 321). À retenir : sin i1 / sin i2 = v1 / v2.
- **11.10 · Dispersion de la lumière par un prisme** (p. 324) — laser He-Ne, écran, prisme n (Fig.14), puis lumière blanche + fente. À retenir : déviation D ; étalement des couleurs.
- **11.11 · Dispersion des ondes mécaniques** (p. 325) — cuve, strobo Ne réglable. À retenir : v dépend de N (milieu dispersif).
- **11.12 · Milieu dispersif / non dispersif** (p. 327) — filtres rouge, jaune, vert, bleu. À retenir : déviation varie avec la couleur.

## Chapitre 12 — Transmission des signaux
- **12.1 · Morse avec des DEL (exp. 1 et 2)** (p. 341) — pile 9 V, DEL bleue = tiret, rouge = point, jaune = espace. Exp.1 : BIEN ; exp.2 : décoder BAC. À retenir : signal, support, code, émetteur/récepteur.
- **12.2 · Expérience de Hertz** (p. 354) — Fig.19 : GBF, deux fréquencemètres, deux antennes. À retenir : fréquences égales ; portée D croît avec la fréquence.
- **12.3 · Télécommande infrarouge (exp. 1 à 4)** (p. 362) — Fig.2 : voltmètre, oscilloscope à mémoire, TSOP, NAND (Fig.5a), diode IR. À retenir : états hauts/bas modulés à une porteuse (Fig.6).

## Chapitre 13 — Modulation et démodulation
- **13.1 · Modulation d'amplitude** (p. 366) — u = Uo + Um cos 2πNt (Uo = 4 V, Um = 2,5 V, N = 5 kHz), up = Upm cos 2πNpt ; Fig.6. À retenir : us modulée ; m = Um/Uo.
- **13.2 · Influence de Uo** (p. 369) — Um = 4 V, Upm = 6 V, N = 5 kHz ; Uo variés (Fig.10a-c). À retenir : m < 1 bonne modulation ; m > 1 surmodulation.
- **13.3 · Démodulation d'amplitude** (p. 373) — Fig.18 : détecteur d'enveloppe + lissage + suppression du continu. À retenir : on retrouve le signal BF.
