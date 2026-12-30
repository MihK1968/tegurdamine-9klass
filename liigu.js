/* Vasaku paani liikumine: valemi osad lendavad eelmiselt realt sinna, kuhu nad uuel real lähevad.
   Lähteülesanne: slide-designer, "§7 Left pane motion" (ehitus/LOEMIND.md viitab sellele).

   Kõik andmed on valemis endas, mootor ühtegi ülesannet ei tunne:
     \htmlData{o=nimi,f=allikad,s=löök,j=laine,p=1,v=1}{...}
       o  osa nimi (õpitüki piires ühene)
       f  allikad (nimed tühikuga eraldatult); ilma allikata osa ilmub paigal (=, märgid, sulud)
       s  löök ehk rühm, milles osa tuleb (ühe löögi osad liiguvad koos)
       j  laine löögi sees: kui samast allikast läheb koopia kahte kohta, lahkub laine j = 1 hiljem (K.laine),
          et kaks koopiat õhus üksteist ei kataks (ühine tegur ette, siis ülejääk sulgudesse)
       p  peidetud 1: maandub punasena. Värvilise teguri sees võtab teguri värvi, kui tegur on valmis; mujal on punane,
          kuni samm on praegune (app.css), ja võtab rea värvi, kui algab järgmine samm
       m  osa lendab ilma oma märgita (−3x seest lendab 3x): kui ühine tegur on negatiivne, muutuvad sulgudes märgid ja
          koos märgiga maandudes oleks hetkeks näha vale avaldis −(−3x − 2)
       v  mitmest osast kokku pandud värviline tegur: värv tuleb siis, kui viimane osa on kohal
       e  löök, millest alates on näha osa esimene märk (tehtemärk, koma) või äärmised sulud, kuigi osa ise tuleb hiljem: poolik rida
          lõpeb siis tehtemärgi või tühjade sulgudega ega paista valmis avaldisena (ehitus/andmed.py, _avatud)
   Rõhk (sõna pealkirjas ja valemi osa saavad sama joone ning paisuvad korraks koos):
     samm.l = [{s: löök, w: [sõnad], o: [osad], joon: 0 kui joont ei jää, joon: "sona" kui joon jääb ainult sõna alla,
                joon: "labi" kui osad kriipsutatakse läbi (taandamine),
                p: 1 kui osad on peidetud 1-d varasemas reas: nad lähevad punaseks ja jäävad punaseks, kuni samm on praegune,
                v: 1 kui osad (värvilised tegurid) on kuni selle rõhuni rea värvi ja saavad oma värvi pärast paisumist}]
   Peatused (iga peatus on üks klahvivajutus; selle löögid mängitakse järjest ja siis jääb pilt seisma):
     samm.pe = [[löögid], ..., "k", [löögid]]   "k" on klipp paremal; põhjendus ilmub koos klipiga
   Rakendus juhib: sea(li, samm, n) näitab paigal seisu "n peatust tehtud", mangi(li, samm, k) mängib peatuse k. */
(function () {
  "use strict";
  const K = {
    suum: [1.25, 1.15], suumMin: 1.10, lai: 96, varu: 1,             // paisumine: suurim (kitsas, lai osa) ja vähim suurus; vahe naabrini (px)
    rohk: [0.25, 0.30, 0.30],                                        // paisumine: üles, paigal, alla (s)
    jarg: 0.10, vahe: 0.15, ilmu: 0.30, laine: 0.60,                 // nihe rühma sees, paus rühmade vahel, ilmumine, järgmine laine
    sama: 0.12, liitu: 0.20, hoia: 0.10, muutu: 0.30, varv: 0.30,    // üleandmine maandumisel
    kaar: [0.25, 28, 48], N: 24, kao: 0.2,
    piir: [2.70, 2.55],                                              // peatuse pikim kestus (s): sammu esimene peatus, muud (vt esita)
    rivi: [4, 0.5]                                                   // sulgudesse maanduv rivi: nii palju kitsam kui koht (px); vähim suurus
  };
  const SISSE_VALJA = [0.65, 0, 0.35, 1], VALJA = [0.33, 1, 0.68, 1];
  const PUNANE = "rgb(157, 43, 43)", TINT = "rgb(0, 0, 0)";
  /* Tegurivärv (sinine, oranž, roheline): mitte rea värv, mitte varasema sammu hall kiri ega peidetud 1 punane. */
  function toon(c) {
    const v = (c.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
    return c !== PUNANE && v.length === 3 && Math.max(...v) - Math.min(...v) > 60;
  }
  const cb = p => "cubic-bezier(" + p.join(",") + ")";
  const piira = (x, a, b) => Math.min(b, Math.max(a, x));
  let kiht = null, seis = null, olek = null, logi = [];   // seis: peatus, mis parajasti liigub; olek: viimane seis {li, samm, n}

  function bez(p) {                                   // cubic-bezier(x1, y1, x2, y2) funktsioonina
    const f = (a, b, t) => ((1 + 3 * a - 3 * b) * t + (3 * b - 6 * a)) * t * t + 3 * a * t;
    return x => {
      let lo = 0, hi = 1, t = x;
      for (let i = 0; i < 32; i++) { t = (lo + hi) / 2; if (f(p[0], p[2], t) < x) lo = t; else hi = t; }
      return f(p[1], p[3], t);
    };
  }
  const sv = bez(SISSE_VALJA);

  /* ------------------------------------------------------------ mõõtmine */
  const vasak = () => document.getElementById("vasak");
  function kihtOlemas() {
    kiht = document.getElementById("lennud");
    if (!kiht) {
      kiht = document.createElement("div");
      kiht.id = "lennud";
      kiht.setAttribute("aria-hidden", "true");
      vasak().appendChild(kiht);
    }
    return kiht;
  }
  const leia = id => vasak().querySelector('[data-o="' + id + '"]');
  function kast(e) {
    const r = e.getBoundingClientRect(), o = kiht.getBoundingClientRect();
    return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height };
  }
  const kese = k => ({ x: k.x + k.w / 2, y: k.y + k.h / 2 });
  function tint(e) {                                  // trükimärkide ala ilma vaheta osa ees
    const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), rg = document.createRange();
    let l = 1e9, r = -1e9, t = 1e9, b = -1e9;
    for (let n; (n = w.nextNode());) {
      if (!n.nodeValue.replace(/[\s\u200b]/g, "")) continue;
      rg.selectNodeContents(n);
      for (const q of rg.getClientRects()) {
        if (q.width < 0.5) continue;
        l = Math.min(l, q.left); r = Math.max(r, q.right); t = Math.min(t, q.top); b = Math.max(b, q.bottom);
      }
    }
    const k = e.getBoundingClientRect();
    return l > r ? { l: k.left, r: k.right, t: k.top, b: k.bottom, kb: k.bottom } : { l, r, t, b, kb: Math.max(b, k.bottom) };
  }
  function ank(e) {                                   // ankur: trükimärkide keskkoht ja alumine serv. Koopia ja siht pannakse kohakuti selle järgi,
    const t = tint(e), o = kiht.getBoundingClientRect();   // sest osa kasti sees võib olla ka vahe järgmise märgi ees
    return { x: (t.l + t.r) / 2 - o.left, y: t.b - o.top, w: t.r - t.l };
  }
  function ankL(E) {                                  // sama ankur ainult nende märkide järgi (osa ilma oma märgita)
    const T = E.map(tint), o = kiht.getBoundingClientRect(), l = Math.min(...T.map(t => t.l)), r = Math.max(...T.map(t => t.r));
    return { x: (l + r) / 2 - o.left, y: Math.max(...T.map(t => t.b)) - o.top, w: r - l };
  }
  function nahtav(e) {                                // allikas peab olema ekraanil: ülesanne, praegune või eelmine samm
    const ol = e.closest("#sammud");
    if (!ol) return true;
    const r = e.getBoundingClientRect(), o = ol.getBoundingClientRect();
    return r.top >= o.top - 1 && r.bottom <= o.bottom + 1;
  }
  function taust(e) {                                 // kohalik taust: praeguse sammu hall riba või valge
    const s = e.closest(".samm"), v = s ? getComputedStyle(s).backgroundColor : "";
    return !v || v === "transparent" || v === "rgba(0, 0, 0, 0)" ? "rgb(255, 255, 255)" : v;
  }
  function sisu(e) {                                  // sama kirjapilt? Ei arvesta värvi, märgendite ümbriseid ega vahet osa servas.
    const c = e.cloneNode(true);
    c.querySelectorAll(".joon").forEach(q => q.remove());
    c.querySelectorAll(".enclosing").forEach(q => q.replaceWith(...q.childNodes));
    [c, ...c.querySelectorAll("*")].forEach(q => [...q.attributes].forEach(a => { if (a.name !== "class") q.removeAttribute(a.name); }));
    while (c.lastElementChild && c.lastElementChild.classList.contains("mspace")) c.lastElementChild.remove();
    while (c.firstElementChild && c.firstElementChild.classList.contains("mspace")) c.firstElementChild.remove();
    return c.innerHTML;
  }

  /* Samad märgid, aga vahed on teised (−3 on tehtemärgina hõredam kui arvu märgina) või kiri on teine (vastuse rida on
     paksus kirjas). Siis lendab iga märk eraldi ja maandub täpselt oma kohale; tervikuna lennates jääks maandumisel
     mitme piksli jagu nihet. Sama kirja korral on üleandmine kohene, muidu sulab märk kohapeal uude kirja. */
  const oma = e => [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.nodeValue.replace(/[\s\u200b]/g, "")).join("");
  const lehed = e => [e, ...e.querySelectorAll("*")].filter(q => !q.classList.contains("joon") && oma(q));
  const kiri = e => { const c = getComputedStyle(e); return c.fontFamily + "|" + c.fontWeight + "|" + c.fontStyle; };

  /* Ette toodud märk (e = löök). Osa, mis tuleb alles hilisema vajutusega, näitab juba sellest löögist oma esimest märki ("2x · 3x + 2x · 2 −")
     või äärmisi sulge ("(x − 3)(      )"); ülejäänud sisu on peidus ja tuleb osa oma löögiga.
     eelne(osa): ette toodud märgid; katted(osa, E): osa ülejäänud sisu (suurimad alampuud, milles neid märke ei ole). */
  const MARK = /^[+\u2212\-,\u22c5\u00b7:\u00b1]$/, AVA = /^[(\[]$/;
  function eelne(u) {
    if (u.dataset.e == null) return [];
    const L = lehed(u);
    if (!L.length) return [];
    const t = oma(L[0]);
    if (MARK.test(t)) return [L[0]];
    if (!AVA.test(t)) return [];
    for (let i = 0, d = 0; i < L.length; i++) {
      for (const c of oma(L[i])) d += "([".includes(c) ? 1 : ")]".includes(c) ? -1 : 0;
      if (d === 0) return i ? [L[0], L[i]] : [L[0]];
    }
    return [L[0]];
  }
  function katted(u, E) {
    const out = [];
    (function sisse(n) {
      [...n.children].forEach(c => {
        if (E.includes(c) || c.classList.contains("joon")) return;
        if (E.some(z => c.contains(z))) sisse(c); else if (c.dataset.s == null) out.push(c);    // oma löögiga alamosa juhib ennast ise
      });
    })(u);
    return out;
  }

  /* ------------------------------------------------------------ koopia, mis lendab */
  /* Koopia kannab sama värvi mis märk, millest ta tehakse. Kui samm vahetub, võtab eelmise sammu peidetud 1 rea värvi 0,15 s jooksul (app.css);
     selle ülemineku keskel loetud värv oleks veel punane ja koopia jääks punaseks, kuigi allikas on juba rea värvi. Seepärast viiakse allika
     pooleli värviüleminek enne lugemist lõpuni: koopia saab selle värvi, mis allikale jääb. Allikas, mille peidetud 1 peab punaseks jääma
     (sihil on punane 1), on selleks ajaks märgitud klassiga p-naita (allikaYhed) ja jääb punaseks. */
  function paigale(e) {
    if (!e.getAnimations || typeof CSSTransition === "undefined") return;
    const yl = e.closest("[data-p]");
    (yl && yl !== e ? yl.getAnimations() : []).concat(e.getAnimations({ subtree: true })).forEach(a => { if (a instanceof CSSTransition) a.finish(); });
  }
  function koopia(e, halo, leht, ilma) {              // halo: ümbrise värv (vaikimisi sammu hall; false = ilma); leht: ainult see märk; ilma: 1 = esimene märk (+ või −) jääb maha, 2 = viimane, 3 = mõlemad (äärmised sulud)
    paigale(e);
    const r = kast(e), cs = getComputedStyle(e), w = document.createElement("span"), c = e.cloneNode(true);
    w.className = (e.closest(".katex") ? "katex " : "") + "lend";
    w.style.fontSize = cs.fontSize;
    w.style.color = cs.color;
    if (!e.closest(".katex")) w.style.font = cs.font;
    /* Märk, mille värv erineb osa enda omast (punane peidetud 1 osa sees), võtab oma värvi kaasa: koopial ei ole märgendeid,
       mille järgi laadileht teda värviks, ja muidu oleks punane 1 paisumise ajaks rea värvi. */
    const C = [c, ...c.querySelectorAll("*")];
    [e, ...e.querySelectorAll("*")].forEach((q, i) => { const v = getComputedStyle(q).color; if (C[i] && C[i].style && (v !== cs.color || C[i].style.color)) C[i].style.color = v; });
    [c, ...c.querySelectorAll("*")].forEach(q => {
      ["data-o", "data-f", "data-s", "data-j", "data-p", "data-v", "data-m", "data-e"].forEach(a => q.removeAttribute(a));
      if (q.style) q.style.opacity = "";
      q.classList.remove("eel-peidus");
    });
    c.querySelectorAll(".joon").forEach(q => q.remove());
    if (halo === false) w.style.textShadow = "none";
    else if (halo) w.style.setProperty("--halo", halo);
    w.appendChild(c);
    kiht.appendChild(w);
    if (leht >= 0) lehed(c).forEach((q, i) => { if (i !== leht) q.style.visibility = "hidden"; });   // ainult üks märk
    else if (ilma) { const L = lehed(c); if (ilma & 1) L[0].style.visibility = "hidden"; if (ilma & 2) L[L.length - 1].style.visibility = "hidden"; }
    const q = kast(c);                                // koopia asend, kui ümbris on kihi nurgas
    w.style.left = (r.x - q.x) + "px";
    w.style.top = (r.y - q.y) + "px";
    w.style.transformOrigin = (q.x + q.w / 2) + "px " + (q.y + q.h / 2) + "px";
    return { w, c, r, nihe: q };
  }

  /* ------------------------------------------------------------ rõhujoon */
  /* Läbikriipsutus on üks sirge joon taandatud teguri trükimärkide ala alumisest vasakust nurgast ülemisse paremasse nurka (sulud kaasa arvatud).
     Nurgast nurka minev joon lõikab teguri miinus- või plussmärki, aga ei jää selle peale pikuti; joon püsib teguri ala sees, nii et see ei puutu
     naabertegurit ega murrujoont. tint() annab kirja reakasti (kõrgem kui märgid ise), seepärast mõõdetakse märkide tegelik ala lõuendil:
     alusjoon = tekstikasti ülaserv + kirja kõrgus alusjoonest (brauser ümardab selle täispiksliks), sealt märgi tegelik tõus ja laskumine. */
  const louend = document.createElement("canvas").getContext("2d");
  function ink(e) {
    const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), rg = document.createRange();
    let l = 1e9, r = -1e9, t = 1e9, b = -1e9;
    for (let n; (n = w.nextNode());) {
      const tx = n.nodeValue.replace(/[\s\u200b]/g, "");
      if (!tx) continue;
      rg.selectNodeContents(n);
      const q = rg.getBoundingClientRect(), cs = getComputedStyle(n.parentElement);
      if (q.width < 0.5) continue;
      louend.font = cs.fontStyle + " " + cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
      const m = louend.measureText(tx), alus = q.top + Math.round(m.fontBoundingBoxAscent);
      l = Math.min(l, q.left - m.actualBoundingBoxLeft); r = Math.max(r, q.left + m.actualBoundingBoxRight);
      t = Math.min(t, alus - m.actualBoundingBoxAscent); b = Math.max(b, alus + m.actualBoundingBoxDescent);
    }
    return l > r ? tint(e) : { l, r, t, b };
  }
  function joonOsale(e, labi) {                       // labi: joon läheb osast kaldu läbi (taandatud tegur), mitte osa alla
    const h = e.closest(".samm, #ylesanne"), o = h.getBoundingClientRect(), t = tint(e), i = document.createElement("i");
    const k = labi ? ink(e) : null;
    const x0 = labi ? k.l + 1 : t.l, x1 = labi ? k.r - 1 : t.r;                  // läbikriipsutus: 1 px nurgast sees, et 2 px paksune joon jääks teguri ala sisse
    const y0 = labi ? k.b - 1 : t.kb + 3 + 1, y1 = labi ? k.t + 1 : y0;          // joone keskjoon (allajoon: 3 px osa all, joon ise 2 px)
    i.className = "joon osajoon" + (labi ? " labi" : "");
    i.dataset.x0 = t.l; i.dataset.x1 = t.r;
    i.style.left = (x0 - o.left - h.clientLeft) + "px";
    i.style.top = (y0 - 1 - o.top - h.clientTop) + "px";
    i.style.width = (labi ? Math.hypot(x1 - x0, y0 - y1) : x1 - x0) + "px";
    if (labi) i.style.transform = "rotate(" + (-Math.atan2(y0 - y1, x1 - x0)).toFixed(4) + "rad)";
    h.appendChild(i);
    return i;
  }
  function joonSonale(e) {
    let i = e.querySelector(":scope > .joon:not(.kaob)");
    if (!i) { i = document.createElement("i"); i.className = "joon"; e.appendChild(i); }
    return i;
  }
  function vahed(jooned) {                            // kaks rühma = kaks joont, vahe vähemalt 12 px
    const J = jooned.filter(Boolean).sort((a, b) => a.dataset.x0 - b.dataset.x0);
    for (let k = 1; k < J.length; k++) {
      const a = J[k - 1], b = J[k];
      if (a.parentNode !== b.parentNode || Math.abs(parseFloat(a.style.top) - parseFloat(b.style.top)) > 4) continue;
      const puudu = 12 - (b.dataset.x0 - a.dataset.x1);
      if (puudu <= 0) continue;
      a.style.width = (parseFloat(a.style.width) - puudu / 2) + "px";
      b.style.left = (parseFloat(b.style.left) + puudu / 2) + "px";
      b.style.width = (parseFloat(b.style.width) - puudu / 2) + "px";
    }
  }
  /* Paisumise ruum. Paisuv osa ei tohi naabreid katta: mõõdame, kui palju on osa trükimärkidest vaba ruumi sama rea lähima märgini
     vasakul ja paremal, ning valime selle järgi suuruse ja paisumise keskkoha. Kui naaber on sama rõhu teine osa (kaks rühma kõrvuti),
     siis sinna poole ei paisuta: rühmad paisuvad teineteisest eemale ja joonte vahe jääb alles. */
  function ruum(e, koos) {
    const juur = e.closest(".valem, h2, p") || e.parentNode, t = tint(e), o = kiht.getBoundingClientRect();
    const w = document.createTreeWalker(juur, NodeFilter.SHOW_TEXT), rg = document.createRange();
    const V = { d: Math.max(0, t.l - o.left - 6), oma: false }, P = { d: Math.max(0, o.right - t.r - 6), oma: false };
    for (let n; (n = w.nextNode());) {
      const s = n.nodeValue, a = s.search(/[^\s\u200b]/);
      if (a < 0 || e.contains(n) || n.parentNode.closest(".katex-mathml")) continue;
      rg.setStart(n, a); rg.setEnd(n, s.replace(/[\s\u200b]+$/, "").length);
      const teine = koos.some(z => z !== e && z.contains(n));
      for (const k of rg.getClientRects()) {
        if (k.width < 0.5 || k.bottom < t.t + 2 || k.top > t.b - 2) continue;        // teisel real
        if (k.right <= t.l + 1 && t.l - k.right < V.d) { V.d = Math.max(0, t.l - k.right); V.oma = teine; }
        if (k.left >= t.r - 1 && k.left - t.r < P.d) { P.d = Math.max(0, k.left - t.r); P.oma = teine; }
      }
    }
    const vaba = q => (q.oma ? 0 : Math.max(0, q.d - K.varu));
    return { t, w: t.r - t.l, aL: vaba(V), aR: vaba(P), V, P, eL: t.l - o.left, eR: o.right - t.r };
  }
  function suurus(r) {                                // nii suur, kui ruumi on, aga mitte alla K.suumMin
    const zc = r.w < K.lai ? K.suum[0] : K.suum[1], A = r.aL + r.aR;
    return A >= (zc - 1) * r.w ? zc : Math.max(K.suumMin, 1 + A / r.w);
  }
  function jaota(r, z) {                              // mitu px paisub osa vasakule ja mitu paremale
    const G = (z - 1) * r.w, A = r.aL + r.aR;
    let gl;
    if (A > 0) gl = G * r.aL / A;                     // sinna poole, kus on rohkem ruumi
    else gl = r.V.oma && !r.P.oma ? 0 : r.P.oma && !r.V.oma ? G : G / 2;
    const mL = Math.max(0, r.eL - 2), mR = Math.max(0, r.eR - 2);   // kihi serv lõikab: selle taha ei paisuta (lai osa rea alguses paisub siis paremale)
    if (gl > mL) gl = mL; else if (G - gl > mR) gl = Math.min(mL, G - mR);
    return [gl, G - gl];
  }
  function sona(li, fraas) {                          // fraas pealkirjas (või lauses) eraldi elemendiks
    const olemas = [...li.querySelectorAll(".sona")].find(q => q.dataset.w === fraas);
    if (olemas) return olemas;
    for (const juur of [li.querySelector("h2"), li.querySelector("p")]) {
      if (!juur) continue;
      const w = document.createTreeWalker(juur, NodeFilter.SHOW_TEXT);
      for (let n; (n = w.nextNode());) {
        const k = n.nodeValue.indexOf(fraas);
        if (k < 0 || n.parentNode.closest(".katex, .sona")) continue;
        const r = document.createRange(), s = document.createElement("span");
        r.setStart(n, k); r.setEnd(n, k + fraas.length);
        s.className = "sona";
        s.dataset.w = fraas;
        r.surroundContents(s);
        return s;
      }
    }
    return null;
  }
  /* Rõhujooned paigal: nende rõhkude jooned, mille peatus on tehtud (←, otselink, vähendatud liikumine, liikumise lõpp). */
  const kirjad = () => (!document.fonts || document.fonts.status === "loaded" ? null : Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]));
  function jooned(li, samm, n) {
    if (!li || !on(samm)) return;
    const k = kirjad();                               // enne kirjade laadimist mõõdetud joon oleks vales kohas
    if (k) { k.then(() => { if (li.isConnected && !seis && olek && olek.li === li) jooned(li, samm, olek.n); }); return; }
    kihtOlemas();
    const pe = peatused(samm);
    samm.l.forEach(r => {
      if (r.joon === 0 || !(pe.koht.get(r.s) < n)) return;
      (r.w || []).forEach(f => { const e = sona(li, f); if (e) joonSonale(e); });
      if (r.joon === "sona") return;
      const J = (r.o || []).map(id => { const e = leia(id); return e && nahtav(e) && !joonOlemas(e) ? margi(e, joonOsale(e, r.joon === "labi")) : null; });   // osa, mida ekraanil ei ole, joont ei saa (nagu liikumises)
      if (r.joon !== "labi") vahed(J);
    });
  }
  const joonega = new Map();
  const joonOlemas = e => joonega.has(e) && joonega.get(e).isConnected;
  function margi(e, i) { joonega.set(e, i); return i; }
  function puhasta(kohe) {                            // järgmine samm algab: jooned kaovad 0,2 s jooksul
    document.querySelectorAll("#vasak .p-naita, #vasak .v-ootel").forEach(e => e.classList.remove("p-naita", "v-ootel"));
    document.querySelectorAll("#vasak .eel-peidus").forEach(e => e.classList.remove("eel-peidus"));
    const J = [...document.querySelectorAll("#vasak .joon")];
    joonega.clear();
    J.forEach(i => {
      if (kohe || !i.animate) return i.remove();
      i.classList.add("kaob");
      try { i.animate([{ opacity: 1 }, { opacity: 0 }], { duration: K.kao * 1000, fill: "forwards" }).onfinish = () => i.remove(); }
      catch (e) { i.remove(); }
    });
  }

  /* ------------------------------------------------------------ ajakava */
  const eelLeht = new WeakMap();                      // ette toodud märk -> osa, mille oma see on (logi jaoks)
  /* Allikas peab stardi ajal ekraanil olema. Kerimisalast väljas olevast allikast ei lenda midagi (koopia joonistataks ülesande või akna serva
     peale): osa ilmub paigal ja logisse läheb märge source_hidden. Sama kehtib rõhu kohta: osa, mida ekraanil ei ole, ei paisu ega saa joont
     (logis kirje "skipped"). Kontrollfilm (film.py) loeb mõlemat veaks: selline seos tuleb sisus siduda millegi nähtavaga. */
  const peidusAllikas = new WeakMap();                // osa -> allikate nimed, mis stardi ajal ekraanil ei olnud
  function kava(li, samm, pk, jarg = K.jarg) {        // peatuse pk löögid üksteise järel; jarg: nihe rühmade vahel (liiga pika peatuse korral väiksem, vt esita)
    const pe = peatused(samm), sees = s => pe.koht.get(s) === pk, L = new Map(), ev = [];
    const lk = s => { if (!L.has(s)) L.set(s, { s, rohk: [], lennud: [], ilmu: [] }); return L.get(s); };
    li.querySelectorAll("[data-s]").forEach(e => {
      const s = +e.dataset.s;
      if (!sees(s)) return;
      const F = (e.dataset.f || "").split(" ").filter(Boolean).map(leia).filter(Boolean), f = F.filter(nahtav);
      if (f.length < F.length) peidusAllikas.set(e, F.filter(q => !nahtav(q)).map(q => q.dataset.o || "")); else peidusAllikas.delete(e);
      if (f.length) lk(s).lennud.push({ siht: e, allikad: f, j: +(e.dataset.j || 0) }); else lk(s).ilmu.push(e);
    });
    li.querySelectorAll("[data-e]").forEach(u => {      // osa tuleb hiljem, tema esimene märk või äärmised sulud ilmuvad selle löögiga
      const s = +u.dataset.e;
      if (sees(s) && pe.koht.get(+u.dataset.s) > pk) eelne(u).forEach(z => { eelLeht.set(z, u); lk(s).ilmu.push(z); });
    });
    (samm.l || []).forEach(r => { if (sees(r.s)) lk(r.s).rohk.push(r); });
    let t = pk ? 0 : K.vahe, Tl = 0;                   // sammu esimene peatus ootab hetke (uus samm tuli just ekraanile); edasi algab liikumine klahvivajutusega kohe. Tl: viimase sündmuse tegelik lõpp
    [...L.values()].sort((a, b) => a.s - b.s).forEach(b => {
      let lopp = t;
      if (b.rohk.length) {
        b.rohk.forEach(r => ev.push({ liik: "rohk", r, a: t }));
        t += K.rohk[0] + K.rohk[1] + K.rohk[2] + (b.rohk.some(r => r.v) ? K.varv : 0) + K.vahe;   // värvi andev rõhk: värv tuleb pärast paisumist
        lopp = t - K.vahe;
        Tl = Math.max(Tl, lopp);
      }
      /* Lennud, millel on ühine allikas (jagunemine) või ühine siht (liitumine), stardivad ja maanduvad koos. */
      const juur = new Map(), ots = q => { while (juur.get(q) !== q) q = juur.get(q); return q; };
      b.lennud.forEach(l => [l.siht, ...l.allikad].forEach(q => { if (!juur.has(q)) juur.set(q, q); }));
      b.lennud.forEach(l => l.allikad.forEach(q => juur.set(ots(q), ots(l.siht))));
      /* Ootel tegur (v), mis saab selle peatusega valmis ja kuhu lendab värviline koopia: teguri osad maanduvad koos. Muidu ootaks varem
         maandunud värviline osa rea värvis, kuni viimane on kohal (värv kustuks ja süttiks uuesti). */
      const vg = new Map();
      b.lennud.forEach(l => { const g = l.siht.closest("[data-v]"); if (g && valmib(g, pe, pk)) { if (!vg.has(g)) vg.set(g, []); vg.get(g).push(l); } });
      vg.forEach(G => { if (G.length > 1 && G.some(l => l.allikad.some(varviline))) G.slice(1).forEach(l => juur.set(ots(l.siht), ots(G[0].siht))); });
      const ryhmad = [];
      b.lennud.forEach(l => { const j = ots(l.siht); let g = ryhmad.find(q => q.j === j); if (!g) ryhmad.push(g = { j, l: [] }); g.l.push(l); });
      let maa = null;
      const kohad = [];                                 // kohad, kuhu maandub rivi (sulgude sisu), ja nende maandumise aeg
      ryhmad.forEach((g, i) => {
        let eelmine = null;                               // eelmise laine maandumise aeg
        [...new Set(g.l.map(l => l.j))].sort((x, y) => x - y).forEach((j, n) => {      // lained: järgmine lahkub, kui eelmine on maandunud ja K.vahe möödas (mitte varem kui K.laine): korraga on õhus üks rühm
          const a = eelmine == null ? t + i * jarg : Math.max(t + i * jarg + n * K.laine, eelmine + K.vahe), osa = g.l.filter(l => l.j === j);
          rivista(osa).forEach(k => kohad.push(Object.assign(k, { g: i, n })));
          osa.forEach(l => { l.alla = allTyhi(l.siht, pk, pe); l.teed = teed(l); });
          const d = Math.max(...osa.flatMap(l => l.teed.map(q => piira(0.55 + q.L / 1000, 0.6, 1.0))));
          osa.forEach(l => {
            const viis = l.allikad.length > 1 ? "liitu" : l.rivi ? "muutu" : l.margid || (sisu(l.allikad[0]) === sisu(l.siht) && !l.siht.dataset.p) ? "sama" : "muutu";
            const yle = viis === "sama" ? K.sama : viis === "liitu" ? K.liitu : K.hoia + K.muutu;
            ev.push({ liik: "lend", siht: l.siht, allikad: l.allikad, teed: l.teed, a, d, viis, laine: n, lopp: a + d + yle });
            /* Sama sisu üleandmine on kohapeal ja silmale nähtamatu (koopia asemele tuleb täpselt sama märk): järgmine rühm
               ei pea seda ootama. Sisu muutumist ja liitumist on näha, need oodatakse ära. */
            lopp = Math.max(lopp, a + d + (viis === "sama" ? 0 : yle));
            Tl = Math.max(Tl, a + d + yle);
          });
          maa = Math.max(maa || 0, a + d);
          eelmine = a + d;
          kohad.forEach(k => { if (k.g === i && k.n === n) k.t = a + d + K.hoia; });
        });
      });
      const fa = maa == null ? t : Math.max(t, maa - K.ilmu);   // märgid ja sulud ilmuvad maandumise ajaks
      b.ilmu.forEach(e => {
        /* Märk, mis jääb rivi maandumiskoha sisse (pluss sulgudes kahe liikme vahel), ilmub koos sisu muutumisega: varem oleks ta rivi all. */
        const te = tint(e), k = kohad.find(q => te.l >= q.b0 - 1 && te.r <= q.b1 + 1 && te.b > q.y0 && te.t < q.y1);
        const a = k ? k.t : fa, d = k ? K.muutu : K.ilmu;
        ev.push({ liik: "ilmu", e, a, d, lopp: a + d });
        const m = k && /^[+\u2212-]$/.test(tekst(e)) && k.margid.filter(q => q.vasak >= te.r - 1).sort((x, y) => x.vasak - y.vasak)[0];
        if (m) ev.push({ liik: "mark", e, P: m.P, z: k.z, a: Math.max(t, k.t - K.hoia - K.ilmu), t1: k.t, lopp: k.t + K.muutu });
        lopp = Math.max(lopp, a + d);
      });
      Tl = Math.max(Tl, lopp);
      t = lopp + K.vahe;
    });
    let T = Math.max(K.vahe, t - K.vahe, Tl);
    /* Värv tuleb siis, kui tegur on valmis; peidetud 1 on seni punane. Peidetud 1, mis ei ole värvilise teguri sees,
       on punane seni, kuni samm on praegune (app.css): mootor seda tagasi ei värvi. */
    const omad = e => ev.filter(q => (q.siht || q.e) && (e === (q.siht || q.e) || e.contains(q.siht || q.e)));
    /* Millal maandunud lennu siht nähtavale tuleb (algus) ja kui kaua see võtab (vt esita: nvOsa lennu harus). */
    const algus = q => (q.viis === "sama" ? { a: q.a + q.d, d: K.sama } : q.viis === "liitu" ? { a: q.a + q.d, d: K.liitu } : { a: q.a + q.d + K.hoia, d: K.muutu });
    const varvid = [];
    li.querySelectorAll("[data-v]").forEach(g => {
      const o = omad(g);
      if (!o.length) return;
      if (!valmib(g, pe, pk)) return;                   // tegur ei saa selle peatusega valmis (tühjad sulud): värv tuleb hiljem
      /* Värviline koopia (allikas on juba tegurivärvi): teguri värv algab kaadril, mil viimane osa maandub, ja tuleb sama kiiresti kui üleandmine.
         Nii läheb maandunud osa koopia värvist otse teguri värvi; üleandmise lõppu oodates oleks ta vahepeal rea värvi (värv kustuks ja süttiks).
         Rea värvi või punase 1-ga koopia korral jääb vana kord: värv tuleb, kui üleandmine on läbi.
         hupe: värvilise koopia sihi enda märgid (mitte ette toodud märk ega sulud, mitte oma löögiga alamosa). Need on enne maandumist peidus ja
         saavad teguri värvi maandumise kaadril korraga, ilma üleminekuta: maandunud märk ei ole hetkekski tumedam kui koopia, mis tema peal kustub.
         Ülejäänud märgid (juba nähtaval, rea värvi) lähevad teguri värvi aja d jooksul. */
      const lennud = o.filter(q => q.liik === "lend"), varvilised = lennud.filter(q => q.allikad.some(varviline)), kohe = varvilised.length > 0;
      /* Maandunud sisu tuleb nähtavale üleandmise järgi (sama: kohe; liitu: aja K.liitu jooksul; muutu: pärast K.hoia, aja K.muutu jooksul).
         Teguri värv algab koos viimasena nähtavale tuleva sisuga ja tuleb sama kiiresti: juba ekraanil olevad märgid (x₂ =, sulud) ei ole
         tegurivärvi enne, kui sisu on näha. */
      const viimane = kohe ? lennud.map(algus).sort((x, y) => y.a - x.a || y.d - x.d)[0] : null;
      const a = kohe ? viimane.a : Math.max(...o.map(q => q.lopp)), d = kohe ? viimane.d : K.varv;
      const hupe = new Set(varvilised.flatMap(q => { const E = eelne(q.siht); return lehed(q.siht).filter(z => !E.includes(z) && z.closest("[data-s]") === q.siht); }));
      varvid.push({ liik: "varv", g, a, d, kohe, hupe });
      T = Math.max(T, a + d);
    });
    /* Ette toodud märgid (tühjad sulud) on rea värvi, kuni osa on kohal; värvilise osa maandumisel saavad nad kohe osa värvi. */
    li.querySelectorAll("[data-e]").forEach(g => {
      if (pe.koht.get(+g.dataset.s) !== pk || g.closest("[data-v]")) return;
      const o = ev.filter(q => (q.siht || q.e) === g);
      if (!o.length) return;
      const A0 = o.map(q => (q.liik === "lend" ? algus(q) : { a: q.a, d: K.sama })).sort((x, y) => x.a - y.a)[0];
      varvid.push({ liik: "varv", g, a: A0.a, d: A0.d, ainult: eelne(g) });
      T = Math.max(T, A0.a + A0.d);
    });
    return { ev: ev.concat(varvid), T };
  }
  const tekst = e => lehed(e).map(oma).join("");
  const valmib = (g, pe, pk) => ![...g.querySelectorAll("[data-s]")].some(e => pe.koht.get(+e.dataset.s) > pk);   // teguri kõik osad on selle peatuse lõpuks kohal
  const varviline = q => { paigale(q); return lehed(q).some(z => toon(getComputedStyle(z).color)); };              // allikas (ja seega koopia) kannab tegurivärvi
  /* Lendav osa allikast: kõik märgid või, kui siht on märgitud "ilma märgita" (m), ilma esimese + või − märgita. */
  /* Kui sihi esimene märk või äärmised sulud on juba ees (e) ja sisu muutub, jäävad need paigale: allikast lendab ülejäänu (ilma oma märgi
     või äärmiste sulgudeta) ja maandub sihi ülejäänud sisu kohale. Sama sisuga koopia lendab tervena ja maandub täpselt ette toodud märkide peale. */
  function lendav(l, q) {
    const A = lehed(q), B = lehed(l.siht), mark = z => /^[+\u2212-]$/.test(oma(z));
    if (l.siht.dataset.m && A.length > 1 && mark(A[0])) return { A: A.slice(1), B, k0: 1, k1: 0, eel: false };
    const E = eelne(l.siht);
    if (!E.length || (A.length === B.length && A.every((z, i) => oma(z) === oma(B[i])))) return { A, B, k0: 0, k1: 0, eel: false };
    let k0 = 0, k1 = 0;
    if (E.length === 1 && A.length > 1 && (mark(A[0]) || oma(A[0]) === oma(E[0]))) k0 = 1;
    if (E.length === 2 && A.length > 2 && AVA.test(oma(A[0])) && /^[)\]]$/.test(oma(A[A.length - 1]))) k0 = k1 = 1;
    return { A: A.slice(k0, A.length - k1), B: B.filter(z => !E.includes(z)), k0, k1, eel: true };
  }
  function sobib(A, B, k) {                           // koopia nii palju väiksemaks, et tema trükimärgid on maandudes sama laiad kui sihi omad (mitte laiemad)
    const a = yhend(A), b = yhend(B), wa = (a.r - a.l) * k, wb = b.r - b.l;
    return wa > wb + 1 && wb > 0 ? wb / wa : 1;
  }
  function mahub(A, B, k) {                           // koopia nii palju väiksemaks, et ta mahub ette toodud märkide vahele (nagu rivi sulgudesse)
    const a = yhend(A), b = yhend(B), wa = (a.r - a.l) * k, wb = b.r - b.l;
    return wa > wb - K.rivi[0] && wa > 0 ? kitsam(wa, wb) : 1;
  }
  /* Vähim suurus K.rivi[1] kehtib seni, kuni koopia selle suurusega veel sihi laiusesse mahub. Laiem koopia kataks kuni sihiks muutumiseni
     naabri märgi (2(x² − 2x), millest saab 2t, ulatuks järgmise liikme miinuse peale): siis läheb ta täpselt sihi laiuseks, nagu teeb sobib(). */
  function kitsam(wa, wb) {
    const z = (wb - K.rivi[0]) / wa;
    return z >= K.rivi[1] ? z : wa * K.rivi[1] <= wb ? K.rivi[1] : wb / wa;
  }
  const yhend = E => { const T = E.map(tint); return { l: Math.min(...T.map(t => t.l)), r: Math.max(...T.map(t => t.r)), t: Math.min(...T.map(t => t.t)), b: Math.max(...T.map(t => t.b)) }; };
  /* Sulgudesse jäävad liikmed (6x² ja +4x, millest saavad 3x ja +2) on laiemad kui koht, kuhu nad maanduvad: eraldi maandudes kataksid nad
     sulud ja üksteist. Seepärast maanduvad sama sihtrühma (lähim nimega ülemosa, siin sulgavaldis) liikmed rivis ja nii palju väiksemana,
     et rivi mahub sihtide vahele (K.rivi px kitsamana); alles siis muutub iga liige kohapeal oma sihiks. Tagastab maandumiskohad. */
  function rivista(osa) {
    const R = new Map(), kohad = [], o = kiht.getBoundingClientRect();
    osa.forEach(l => {
      const v = l.allikad.length === 1 && l.siht.dataset.e == null && l.siht.parentElement && l.siht.parentElement.closest("[data-o]");
      if (!v) return;
      if (!R.has(v)) R.set(v, []);
      R.get(v).push(l);
    });
    R.forEach(G => {
      if (G.length < 2) return;
      if (new Set(G.map(l => l.allikad[0])).size < G.length) return;   // üks allikas jaguneb mitmeks sihiks ((x² − 1²) -> (x − 1) ja (x + 1)): rivi ei ole, iga koopia maandub oma sihti
      const A = G.map(l => yhend(lendav(l, l.allikad[0]).A)), B = G.map(l => tint(l.siht));
      const rida = T => Math.max(...T.map(t => t.b)) - Math.min(...T.map(t => t.b)) < 4;
      if (!rida(A) || !rida(B)) return;                 // allikad ühel real ja sihid ühel real
      const k = parseFloat(getComputedStyle(G[0].siht).fontSize) / parseFloat(getComputedStyle(G[0].allikad[0]).fontSize);
      const a0 = Math.min(...A.map(t => t.l)), a1 = Math.max(...A.map(t => t.r)), b0 = Math.min(...B.map(t => t.l)), b1 = Math.max(...B.map(t => t.r));
      const wa = (a1 - a0) * k, wb = b1 - b0, kokku = A.reduce((n, t) => n + (t.r - t.l) * k, 0);
      if (kokku <= wb + 2 || wa > 2 * kokku) return;    // liikmed mahuvad kõrvuti ära (iga liige maandub oma kohale) või allikad ei ole kõrvuti
      const z = Math.min(1, kitsam(wa, wb));
      const S0 = { x: a0 - o.left, y: Math.max(...A.map(t => t.b)) - o.top }, P0 = { x: (b0 + b1) / 2 - z * wa / 2 - o.left, y: Math.max(...B.map(t => t.b)) - o.top };
      G.forEach(l => { l.rivi = { S0, P0, z }; });
      /* Liige, mis lendab ilma märgita, jätab rivis oma märgi koha tühjaks. Sinna ilmub maandumise ajaks sihi märk (sama suurusega kui rivi):
         positiivse teguri korral sama märk, negatiivse korral juba vahetatud märk. Muidu oleks sulgudes hetkeks kaks liiget ilma tehtemärgita. */
      const margid = G.filter(l => lendav(l, l.allikad[0]).k0).map(l => {
        const m = ankL([lehed(l.allikad[0])[0]]);
        return { vasak: tint(l.siht).l, P: { x: P0.x + z * k * (m.x - S0.x), y: P0.y + z * k * (m.y - S0.y) } };
      });
      kohad.push({ b0, b1, y0: Math.min(...B.map(t => t.t)), y1: Math.max(...B.map(t => t.b)), z, t: 0, margid });
    });
    return kohad;
  }
  /* Liitumine. Sama sisuga koopiad (kaks ühesugust sulgavaldist; kirja paksus ei loe) lendavad kokku ja katavad üksteist täpselt.
     Erineva sisuga koopiad (6x² ja 4x, millest saab 2x) lendavad rivis: omavaheline asend jääb, rivi vasak serv
     maandub sihi vasakule servale. Muidu trükitaks nad lennu lõpus üksteise peale. */
  function teed(l) {
    const O = { alla: l.alla };
    const yks = q => [Object.assign(tee(q, l.siht, O), { al: q, leht: -1 })];
    const uks = q => {
      const { A, B, k0, k1, eel } = lendav(l, q), ilma = k0 + 2 * k1;                               // k0 = 1: allika märk ei lenda kaasa; k1 = 1: ka viimane (sulgev sulg)
      if (l.rivi) return [[Object.assign(tee(q, l.siht, Object.assign({ S1: k0 ? ankL(A) : null }, l.rivi, O)), { al: q, leht: -1, ilma: k0 })], false];
      const samad = !l.siht.dataset.p && A.length === B.length && A.every((z, i) => oma(z) === oma(B[i]));
      if (samad && (ilma || eel || (A.length > 1 && sisu(q) !== sisu(l.siht))))                     // samad märgid: iga märk lendab oma kohale
        return [A.map((z, i) => Object.assign(tee(z, B[i], O), { al: q, leht: i + k0, ilma })), A.every((z, i) => kiri(z) === kiri(B[i]))];
      if (eel) {                                                                                    // sisu muutub ja sihi märk või sulud on ees: maandu nende kõrvale või vahele
        const k = parseFloat(getComputedStyle(l.siht).fontSize) / parseFloat(getComputedStyle(q).fontSize);
        return [[Object.assign(tee(q, l.siht, { alla: l.alla, S1: ankL(A), P1: ankL(B), z: mahub(A, B, k) }), { al: q, leht: -1, ilma })], false];
      }
      /* Sisu muutub ja allikas on sihist laiem ((1001 − 999), millest saab 2): koopia läheb lennu ajal nii palju väiksemaks, et maandub täpselt
         sihi laiuses. Täissuuruses maandudes kataks ta kuni sihiks muutumiseni naabrite märgid või ulatuks rea algusest üle kihi serva. */
      const z = samad ? 1 : sobib(A, B, parseFloat(getComputedStyle(l.siht).fontSize) / parseFloat(getComputedStyle(q).fontSize));
      if (k0) return [[Object.assign(tee(q, l.siht, { alla: l.alla, S1: ankL(A), z }), { al: q, leht: -1, ilma: 1 })], false];
      return [z === 1 ? yks(q) : [Object.assign(tee(q, l.siht, { alla: l.alla, z }), { al: q, leht: -1 })], false];
    };
    if (l.allikad.length === 1) {
      const [t, sama] = uks(l.allikad[0]);
      l.margid = sama;
      return t;
    }
    const T = l.allikad.map(tint), rivis = l.allikad.some(q => tekst(q) !== tekst(l.siht)) && Math.max(...T.map(t => t.b)) - Math.min(...T.map(t => t.b)) < 4;
    if (!rivis) return l.allikad.flatMap(q => uks(q)[0]);
    const o = kiht.getBoundingClientRect(), ts = tint(l.siht);
    /* Allikad ei ole kõrvuti (x ühes sulgavaldises ja 3x teises): oma vahega maandudes jääks teine koopia sihist kaugele. Siis maanduvad
       koopiad tihedalt üksteise kõrvale (x 3x), sihi vasakust servast alates, ja sulavad seal sihiks (3x²). */
    const lai = T.reduce((n, t) => n + t.r - t.l, 0);
    /* Rivi, mis on sihist laiem (−15ab ja −15ab, millest saab −30ab), läheb lennu ajal nii palju väiksemaks, et maandub sihi laiuses:
       täissuuruses kataks ta maandudes järgmise liikme koha. */
    const kf = parseFloat(getComputedStyle(l.siht).fontSize) / parseFloat(getComputedStyle(l.allikad[0]).fontSize), wT = ts.r - ts.l;
    if (Math.max(...T.map(t => t.r)) - Math.min(...T.map(t => t.l)) > lai + 14 * (T.length - 1)) {
      const k = kf, koht = [], vahe = 3 * (T.length - 1), z = lai * k + vahe > wT + 1 && wT > vahe ? (wT - vahe) / (lai * k) : 1;
      let x = ts.l - o.left;
      T.map((t, i) => i).sort((a, b) => T[a].l - T[b].l).forEach(i => { koht[i] = x; x += (T[i].r - T[i].l) * k * z + 3; });
      return l.allikad.map((q, i) => Object.assign(tee(q, l.siht, { alla: l.alla, S0: { x: T[i].l - o.left, y: T[i].b - o.top }, P0: { x: koht[i], y: ts.b - o.top }, z }), { al: q, leht: -1 }));
    }
    const wS = (Math.max(...T.map(t => t.r)) - Math.min(...T.map(t => t.l))) * kf, z = wS > wT + 1 && wT > 0 ? wT / wS : 1;
    const S0 = { x: Math.min(...T.map(t => t.l)) - o.left, y: Math.max(...T.map(t => t.b)) - o.top }, P0 = { x: ts.l - o.left, y: ts.b - o.top };
    return l.allikad.map(q => Object.assign(tee(q, l.siht, { alla: l.alla, S0, P0, z }), { al: q, leht: -1 }));
  }
  /* Kas rea all on lennu ajal tühi ruum? Enne klippi on põhjendus peidus ja hilisemate peatuste read ka.
     Siis lendab koopia samal real kaarega alt, mitte üle pealkirja. */
  function allTyhi(siht, pk, pe) {
    const rida = siht.closest(".valem"), li = siht.closest(".samm");
    if (pk > pe.k || !rida || !li) return false;
    const k = rida.getBoundingClientRect();
    if (k.height > 1.6 * (parseFloat(getComputedStyle(rida).lineHeight) || 36)) return false;        // rida on murdunud: all on sama rea teine pool
    if (kiht.getBoundingClientRect().bottom - k.bottom < K.kaar[2] / 2 + 8) return false;
    let q = rida;
    while (q.parentNode !== li) q = q.parentNode;
    for (q = q.nextElementSibling; q; q = q.nextElementSibling) {
      if (q.tagName === "P") continue;
      const S = q.matches("[data-s]") ? [q] : [...q.querySelectorAll("[data-s]")];
      if (!S.length || S.some(z => !(pe.koht.get(+z.dataset.s) > pk))) return false;
    }
    return true;
  }
  function tee(allikas, siht, o) {
    const { S0, P0, S1, P1, alla, z } = o || {};
    const S = S1 || ank(allikas), suhe = (z || 1) * parseFloat(getComputedStyle(siht).fontSize) / parseFloat(getComputedStyle(allikas).fontSize);
    const P = S0 ? { x: P0.x + suhe * (S.x - S0.x), y: P0.y + suhe * (S.y - S0.y), w: S.w * suhe } : P1 || ank(siht), dx = P.x - S.x, dy = P.y - S.y;
    const rida = siht.closest(".valem"), rk = rida ? parseFloat(getComputedStyle(rida).lineHeight) || 36 : 36;
    let C = { x: (S.x + P.x) / 2, y: (S.y + P.y) / 2 }, kaar = 0;
    if (Math.abs(dy) < 0.5 * rk && Math.abs(dx) > 1) {    // samal real: kaarega üle rea või, kui all on tühi, alt
      kaar = piira(K.kaar[0] * Math.abs(dx), K.kaar[1], K.kaar[2]) * (alla ? -1 : 1);
      C = { x: C.x, y: C.y - kaar };
    }
    const p = u => ({ x: (1 - u) * (1 - u) * S.x + 2 * (1 - u) * u * C.x + u * u * P.x, y: (1 - u) * (1 - u) * S.y + 2 * (1 - u) * u * C.y + u * u * P.y });
    let L = 0, e = S;
    for (let k = 1; k <= 40; k++) { const q = p(k / 40); L += Math.hypot(q.x - e.x, q.y - e.y); e = q; }
    return { S, P, C, L, kaar, p, k: suhe, rivis: !!S0, z: z || 1 };
  }

  /* ------------------------------------------------------------ animatsioonid */
  function ehita(li, samm, pk, anims, tondid) {     // anims ja tondid täituvad jooksvalt: kui midagi läheb viltu, saab kõik tehtu ära koristada
    /* Peatus ei kesta üle piiri (K.piir: sammu esimene peatus, muud): kui kava on pikem, lahkuvad lendavad rühmad tihedamalt üksteise järel
       (nihe K.jarg veerandi kaupa väiksemaks, kuni kava mahub või nihet enam ei ole). Lennud, üleandmine ja värv jäävad sama pikaks. */
    let plaan = kava(li, samm, pk);
    for (let f = 3; f >= 0 && plaan.T > K.piir[pk ? 1 : 0]; f--) plaan = kava(li, samm, pk, K.jarg * f / 4);
    const { ev, T } = plaan, nahtavus = new Map(), faas = pk > peatused(samm).k ? 1 : 0;
    const nimi = e => e.dataset.o || e.dataset.w || (e.classList.contains("valem") ? "rida" : (e.textContent || "").replace(/\u200b/g, "").trim());
    const o = t => Math.min(1, Math.max(0, t / T));
    const A = (e, kf) => { const a = e.animate(kf, { duration: T * 1000, fill: "both", easing: "linear" }); anims.push(a); return a; };
    const nv = (e, punktid) => { if (!nahtavus.has(e)) nahtavus.set(e, []); nahtavus.get(e).push(...punktid); };
    const nvOsa = (e, punktid) => {                    // osa tuleb nähtavale: kui tema esimene märk või sulud on juba ees, siis ainult ülejäänud sisu
      const E = eelne(e);
      if (!E.length) return nv(e, punktid);
      katted(e, E).forEach(c => nv(c, punktid));
    };
    const kirja = r => logi.push(Object.assign({ stop: pk, phase: faas }, r));
    ev.forEach(q => {
      if (q.liik === "ilmu") {
        const osa = eelLeht.get(q.e);                  // ette toodud märk: ilmub enne oma osa
        if (osa) nv(q.e, [[q.a, 0], [q.a + q.d, 1]]); else nvOsa(q.e, [[q.a, 0], [q.a + q.d, 1]]);
        kirja({ kind: "fade", to: nimi(q.e), shown_early_for: osa ? nimi(osa) : undefined, source_hidden: peidusAllikas.get(q.e), t0: +q.a.toFixed(3), d: q.d, box: kast(q.e) });
      } else if (q.liik === "mark") {                  // sihi märk rivi sees: ilmub maandumise ajaks, sulab koos rivi muutumisega päris märgiks
        const g = koopia(q.e, null, -1), S = ank(q.e);
        tondid.push(g.w);
        g.w.style.transformOrigin = (S.x - parseFloat(g.w.style.left)) + "px " + (S.y - parseFloat(g.w.style.top)) + "px";
        const tf = "translate(" + (q.P.x - S.x).toFixed(2) + "px," + (q.P.y - S.y).toFixed(2) + "px) scale(" + q.z.toFixed(4) + ")";
        A(g.w, [{ offset: 0, opacity: 0, transform: tf }, { offset: o(q.a), opacity: 0, transform: tf }, { offset: o(q.t1 - K.hoia), opacity: 1, transform: tf },
          { offset: o(q.t1), opacity: 1, transform: tf }, { offset: o(q.t1 + K.muutu), opacity: 0, transform: tf }, { offset: 1, opacity: 0, transform: tf }]);
        kirja({ kind: "sign", to: nimi(q.e), t0: +q.a.toFixed(3), d: +(q.t1 - K.hoia - q.a).toFixed(3), until: +q.t1.toFixed(3), scale: +q.z.toFixed(3), at: q.P, box: kast(q.e) });
      } else if (q.liik === "lend") {
        const b = q.a + q.d;
        if (q.viis === "sama") nvOsa(q.siht, [[b, 0], [b, 1]]);
        else if (q.viis === "liitu") nvOsa(q.siht, [[b, 0], [b + K.liitu, 1]]);
        else nvOsa(q.siht, [[b + K.hoia, 0], [b + K.hoia + K.muutu, 1]]);
        q.teed.forEach((tr, i) => {
          const al = tr.al, g = koopia(al, null, tr.leht, tr.leht < 0 ? tr.ilma : 0), null_ = "translate(0px,0px) scale(1)";
          tondid.push(g.w);
          g.w.liigu = { liik: "lend", al, siht: q.siht, c: g.c, a: q.a, b };       // kontrolli jaoks (koopia_varv.py): kust, kuhu, start ja maandumine
          g.w.style.transformOrigin = (tr.S.x - parseFloat(g.w.style.left)) + "px " + (tr.S.y - parseFloat(g.w.style.top)) + "px";   // suurus muutub ankru ümber
          const kf = [{ offset: 0, opacity: 0, transform: null_ }, { offset: o(q.a), opacity: 0, transform: null_ }];
          for (let k = 0; k <= K.N; k++) {
            const u = sv(k / K.N), p = tr.p(u), s = 1 + (tr.k - 1) * u;
            kf.push({ offset: o(q.a + q.d * k / K.N), opacity: 1, transform: "translate(" + (p.x - tr.S.x).toFixed(2) + "px," + (p.y - tr.S.y).toFixed(2) + "px) scale(" + s.toFixed(4) + ")" });
          }
          const paigal = kf[kf.length - 1].transform, hoia = q.viis === "muutu" ? K.hoia : 0, kao = q.viis === "sama" ? K.sama : q.viis === "liitu" ? K.liitu : K.muutu;
          if (hoia) kf.push({ offset: o(b + hoia), opacity: 1, transform: paigal });
          kf.push({ offset: o(b + hoia + kao), opacity: 0, transform: paigal }, { offset: 1, opacity: 0, transform: paigal });
          A(g.w, kf);
          if (q.teed.find(z => z.al === al) !== tr) return;   // märkide kaupa lend: üks kirje allika kohta
          const omad = q.teed.filter(z => z.al === al), sk = kast(q.siht), ak = g.r, p1 = q.siht.dataset.p && !q.siht.closest("[data-v]");
          kirja({ kind: q.viis === "sama" ? (q.allikad.length > 1 ? "merge" : "copy") : q.viis === "liitu" ? "merge" : "change", split: ev.filter(z => z.liik === "lend" && z.allikad.includes(al) && z.a === q.a).length > 1,
            from: nimi(al), to: nimi(q.siht), source_hidden: peidusAllikas.get(q.siht), wave: q.laine, glyphs: omad.length > 1 ? omad.length : undefined, without_sign: tr.ilma === 1 ? true : undefined,
            without_brackets: tr.ilma === 3 ? true : undefined, lands_beside_early_part: eelne(q.siht).length ? true : undefined,
            hidden_one: p1 ? "red #9D2B2B from landing while the step is current; line colour when the next step starts" : undefined, t0: +q.a.toFixed(3), d: +q.d.toFixed(3), easing: SISSE_VALJA,
            path: { P0: tr.S, C: tr.C, P1: tr.P, arc: Math.abs(tr.kaar), arc_side: tr.kaar ? (tr.kaar < 0 ? "below" : "above") : undefined, L: +tr.L.toFixed(1), formation: tr.rivis, land_scale: tr.z !== 1 ? +tr.z.toFixed(3) : undefined },
            from_box: ak, to_box: sk, font: [parseFloat(getComputedStyle(al).fontSize), parseFloat(getComputedStyle(q.siht).fontSize)],
            handover_px: +Math.max(...omad.map(z => Math.abs(z.S.w * z.k - z.P.w))).toFixed(2), handover: q.viis === "sama" ? K.sama : q.viis === "liitu" ? K.liitu : K.hoia + K.muutu });
        });
      } else if (q.liik === "rohk") {
        /* Sõna pealkirjas ja valemi osa paisuvad korraks koos. Paisub koopia kihis (sama halo mis lendudel), päris osa on seni peidus;
           naabrid jäävad nähtavaks, sest plaati ei ole ja suurus valitakse vaba ruumi järgi (ruum, suurus, jaota). */
        const r = q.r, a = q.a, yles = a + K.rohk[0], all = yles + K.rohk[1], lopp = all + K.rohk[2], joon = r.joon !== 0, labi = r.joon === "labi", ainultSona = r.joon === "sona";
        const tombe = [{ offset: 0, transform: "scaleX(0)" }, { offset: o(a), transform: "scaleX(0)", easing: cb(VALJA) }, { offset: o(yles), transform: "scaleX(1)" }, { offset: 1, transform: "scaleX(1)" }];
        const peidus = [{ offset: 0, opacity: 0 }, { offset: o(lopp), opacity: 0 }, { offset: o(lopp), opacity: 1 }, { offset: 1, opacity: 1 }];
        const E = [], uued = [];
        (r.w || []).forEach(f => { const e = sona(li, f); if (e) E.push({ e, nimi: f, sona: true }); });
        (r.o || []).forEach(id => {
          const e = leia(id);
          if (e && nahtav(e)) E.push({ e, nimi: id, sona: false });
          else if (e) kirja({ kind: "skipped", what: "cue", to: id, reason: "outside the visible scroll area", t0: +a.toFixed(3) });
        });
        if (r.p) E.forEach(x => { if (!x.sona) x.e.classList.add("p-naita"); });   // peidetud 1 varasemas reas: punaseks enne, kui temast koopia tehakse
        if (joon) E.forEach(x => {
          if (x.sona) x.i = joonSonale(x.e);
          else if (!ainultSona && !joonOlemas(x.e)) uued.push(x.i = margi(x.e, joonOsale(x.e, labi)));
        });
        if (!labi) vahed(uued);
        const koos = E.map(x => x.e);
        E.forEach(x => { x.r = ruum(x.e, koos); x.z = suurus(x.r); });
        [true, false].forEach(k => {                                             // sõnad omavahel ja valemi osad omavahel paisuvad ühepalju
          const G = E.filter(x => x.sona === k), z = Math.min(...G.map(x => x.z));
          G.forEach(x => { x.z = z; });
        });
        E.forEach(x => {
          /* Valemis eraldab halo paisunud osa naabrist (märgid ei sula kokku). Pealkirja sõnal halot ei ole: tihedas tekstis sööks see
             naabersõna tähe ära, ilma halota jäävad kõik tähed terveks. */
          const e = x.e, z = x.z, [gl, gr] = jaota(x.r, z), kr = e.getBoundingClientRect(), g = koopia(e, x.sona ? false : taust(e));
          tondid.push(g.w);
          g.w.liigu = { liik: "rohk", al: e, c: g.c, a, b: lopp, sona: x.sona };
          g.w.style.transformOrigin = (g.nihe.x + x.r.t.l - kr.left + gl / (z - 1)).toFixed(2) + "px " + (g.nihe.y + g.nihe.h / 2).toFixed(2) + "px";
          A(g.w, [{ offset: 0, transform: "scale(1)", opacity: 0 }, { offset: o(a), transform: "scale(1)", opacity: 0 }, { offset: o(a), transform: "scale(1)", opacity: 1, easing: cb(VALJA) },
            { offset: o(yles), transform: "scale(" + z + ")", opacity: 1 }, { offset: o(all), transform: "scale(" + z + ")", opacity: 1, easing: cb(SISSE_VALJA) },
            { offset: o(lopp), transform: "scale(1)", opacity: 1 }, { offset: o(lopp), transform: "scale(1)", opacity: 0 }, { offset: 1, transform: "scale(1)", opacity: 0 }]);
          nv(e, [[a, 1], [a, 0], [lopp, 0], [lopp, 1]]);
          if (x.i && labi && !x.sona) A(x.i, peidus);                             // läbikriipsutus ilmub, kui osa on tagasi oma suuruses
          else if (x.i) {                                                        // joon tõmmatakse koopia alla ja paisub kaasa; päris joon tuleb nähtavale, kui koopia kaob
            const ir = x.i.getBoundingClientRect(), j = document.createElement("i");
            j.className = "joon";
            j.style.left = (g.nihe.x + ir.left - kr.left) + "px";
            j.style.top = (g.nihe.y + ir.top - kr.top) + "px";
            j.style.width = ir.width + "px";
            g.w.appendChild(j);
            A(j, tombe);
            A(x.i, peidus);
          }
          kirja({ kind: "cue", to: x.nimi, word: x.sona || undefined, t0: +a.toFixed(3), d: +(lopp - a).toFixed(3), up: K.rohk[0], hold: K.rohk[1], down: K.rohk[2], easing_up: VALJA, easing_down: SISSE_VALJA,
            scale: +z.toFixed(3), grow_left: +gl.toFixed(1), grow_right: +gr.toFixed(1), free_left: +x.r.V.d.toFixed(1), free_right: +x.r.P.d.toFixed(1),
            cued_neighbour: x.r.V.oma ? "left" : x.r.P.oma ? "right" : undefined, halo: x.sona ? "none" : "3px " + taust(e), underline: joon && !(labi && !x.sona) && !(ainultSona && !x.sona),
            strike: labi && !x.sona ? "diagonal line through the part from the end of the swell, while the step is current" : undefined,
            colour: r.v && !x.sona ? "line colour until the swell ends, then its own colour over " + K.varv + " s" : undefined,
            hidden_one: r.p && !x.sona ? "turns red #9D2B2B at t0 and stays red while the step is current" : undefined, box: kast(e) });
        });
        /* Värvi andev rõhk: koopiad tehti rea värvis (osad olid ootel); nüüd saab iga osa oma värvi tagasi ja see ilmub pärast paisumist. */
        if (r.v) E.forEach(x => {
          if (x.sona) return;
          x.e.classList.remove("v-ootel");
          [x.e, ...x.e.querySelectorAll("*")].forEach(e => {
            if (!e.firstChild || [...e.childNodes].every(n => n.nodeType !== 3 || !n.nodeValue.replace(/[\s\u200b]/g, ""))) return;
            const oma = getComputedStyle(e).color;
            if (oma !== TINT) A(e, [{ offset: 0, color: TINT }, { offset: o(lopp), color: TINT }, { offset: o(lopp + K.varv), color: oma }, { offset: 1, color: oma }]);
          });
        });
      } else if (q.liik === "varv") {
        const punane = e => !!e.closest("[data-p]");
        let muutus = 0, hypped = 0;
        /* Tegur saab selle peatusega valmis: edasi hoiab rea värvi animatsioon, kuni viimane osa on kohal. Klass võetakse korraga kõigilt selle
           peatuse rühmadelt: muidu loeks tegur, mis on ette toodud märgiga osa sees (−(a + b)), oma värviks veel rea värvi ja jääks animatsioonita. */
        ev.forEach(z => { if (z.liik === "varv") z.g.classList.remove("v-ootel"); });
        if (!q.ainult) vTint(q.g);
        (q.ainult || [q.g, ...q.g.querySelectorAll("*")]).forEach(e => {
          if (!e.firstChild || [...e.childNodes].every(n => n.nodeType !== 3 || !n.nodeValue.replace(/[\s\u200b]/g, ""))) return;   // ainult tähti kandvad elemendid
          const oma = getComputedStyle(e).color, enne = punane(e) ? PUNANE : TINT;
          if (enne === oma) return;
          muutus++;
          const korraga = !!(q.hupe && q.hupe.has(e));
          if (korraga) hypped++;
          A(e, [{ offset: 0, color: enne }, { offset: o(q.a), color: enne }, { offset: o(korraga ? q.a : q.a + q.d), color: oma }, { offset: 1, color: oma }]);
        });
        if (muutus || !q.ainult) kirja({ kind: "colour", to: nimi(q.g), part: q.ainult ? "the sign or brackets that were shown early take the part's colour when it lands" : undefined,
          on_landing: q.kohe ? "a coloured copy completes the group: the group colour starts on the landing frame" : undefined,
          landed_glyphs: hypped ? hypped + " glyph element(s) of the landed part take the group colour on the landing frame at once (no ramp); the glyphs already on screen ramp over d" : undefined,
          t0: +q.a.toFixed(3), d: q.d });
      }
    });
    nahtavus.forEach((P, e) => {
      P.sort((a, b) => a[0] - b[0]);
      const kf = [{ offset: 0, opacity: P[0][1] }];
      P.forEach(p => kf.push({ offset: o(p[0]), opacity: p[1] }));
      kf.push({ offset: 1, opacity: P[P.length - 1][1] });
      A(e, kf);
    });
    return { anims, tondid, T };
  }

  /* ------------------------------------------------------------ peatused ja juhtimine */
  const on = samm => !!(samm && samm.l && samm.pe);
  const PE = new WeakMap();
  function peatused(samm) {                           // {n: peatusi, k: klipi peatus, koht: löök -> peatus}
    if (!PE.has(samm)) {
      const koht = new Map();
      samm.pe.forEach((p, i) => { if (p !== "k") p.forEach(s => koht.set(s, i)); });
      PE.set(samm, { n: samm.pe.length, k: samm.pe.indexOf("k"), koht });
    }
    return PE.get(samm);
  }
  const kohal = (pe, e) => pe.koht.get(+e.dataset.s);
  /* Varasema sammu peidetud 1 allikana. Kui praeguse sammu osa, milles on punane peidetud 1, lendab varasema sammu reast, siis on allika 1
     punane alates selle peatuse algusest ja jääb punaseks, kuni samm on praegune: koopia kannab sama värvi mis allikas ja maandub punase 1-na.
     Sammu vahetusel jääb selline 1 lihtsalt punaseks (ta ei jõua rea värvi minna). Kui sihil punast 1 ei ole (1² rea värvis), võtab allika 1
     rea värvi nagu ikka ja koopia lendab rea värvis. Tagastab allikate peidetud 1-d nende osade jaoks, mille peatus rahuldab tingimust. */
  function allikaYhed(li, pe, sobib) {
    const out = [];
    li.querySelectorAll("[data-s][data-f]").forEach(e => {
      if (!sobib(kohal(pe, e)) || !(e.dataset.p || e.querySelector("[data-p]"))) return;
      e.dataset.f.split(" ").filter(Boolean).map(leia).filter(Boolean).forEach(q => {
        if (li.contains(q)) return;                     // sama sammu 1 on niigi punane (või teguri värvi)
        const yl = q.closest("[data-p]");
        (yl ? [yl] : []).concat([...q.querySelectorAll("[data-p]")]).forEach(z => { if (!out.includes(z)) out.push(z); });
      });
    });
    return out;
  }
  /* Kerimise jaoks (app.js, keriKohale): varasemate sammude osad, millest selles sammus midagi lendab või mis paisuvad või saavad joone.
     Ülesande rea osi ei loeta (ülesanne on alati näha), praeguse sammu enda osi samuti mitte. */
  function allikad(li, samm) {
    const N = new Set();
    li.querySelectorAll("[data-s][data-f]").forEach(e => e.dataset.f.split(" ").filter(Boolean).forEach(n => N.add(n)));
    (samm.l || []).forEach(r => (r.o || []).forEach(n => N.add(n)));
    return [...N].map(leia).filter(e => e && !li.contains(e) && e.closest("#sammud"));
  }
  /* Rõhk märkega p: varasema rea peidetud 1-d on punased alates oma peatusest (sealt lendab 1 praegusesse sammu). */
  function punased(samm, n, li) {
    document.querySelectorAll("#vasak .p-naita").forEach(e => e.classList.remove("p-naita"));
    const pe = peatused(samm);
    samm.l.forEach(r => { if (r.p && pe.koht.get(r.s) < n) (r.o || []).forEach(id => { const e = leia(id); if (e) e.classList.add("p-naita"); }); });
    if (li) allikaYhed(li, pe, k => k < n).forEach(e => e.classList.add("p-naita"));
  }
  /* Rõhk märkega v: värviline tegur on rea värvi, kuni tema rõhu peatus on tehtud ("leia ühine tegur": tegur saab värvi siis, kui ta leitakse). */
  function ootel(samm, n, li) {
    document.querySelectorAll("#vasak .v-ootel").forEach(e => e.classList.remove("v-ootel"));
    const pe = peatused(samm);
    samm.l.forEach(r => { if (r.v && !(pe.koht.get(r.s) < n)) (r.o || []).forEach(id => { const e = leia(id); if (e) e.classList.add("v-ootel"); }); });
    /* Värviline tegur (v), mille mõni osa tuleb alles hilisema peatusega (tühjad sulud, sisu järgmise vajutusega), on seni rea värvi. */
    if (li) li.querySelectorAll("[data-v]").forEach(g => { if ([...g.querySelectorAll("[data-s]")].some(e => !(kohal(pe, e) < n))) g.classList.add("v-ootel"); });
    /* Osa, mille esimene märk või äärmised sulud on ette toodud, on kuni maandumiseni rea värvi (tühjad sulud ei ole veel tegur). */
    if (li) li.querySelectorAll("[data-e]").forEach(g => { if (!(kohal(pe, g) < n)) g.classList.add("v-ootel"); });
    /* Tegur märkega v, mis on valmis kujul ise rea värvi (vahetulemus, mitte vastuse tegur): peidetud 1 selle sees jääb punaseks, kuni samm on praegune (app.css). */
    if (li) li.querySelectorAll("[data-v]").forEach(g => (g.classList.contains("v-ootel") ? g.classList.remove("v-tint") : vTint(g)));
  }
  function vTint(g) {
    const L = lehed(g).filter(e => !e.closest("[data-p]"));
    g.classList.toggle("v-tint", !!L.length && L.every(e => getComputedStyle(e).color === TINT));
  }
  /* Ette toodud märkide seis. Paigal (n peatust tehtud): osa, mille e-löök on tehtud ja oma löök tegemata, on nähtav, aga tema sisu peale ette
     toodud märkide on peidus (klass eel-peidus). Liikumise ajal (mangib, peatus n): sama kehtib osade kohta, mille e-löök on selles peatuses või
     varem ja oma löök selles peatuses või hiljem; maanduva osa sisu toob nähtavale animatsioon. */
  function eelSeis(li, pe, n, mangib) {
    li.querySelectorAll(".eel-peidus").forEach(e => e.classList.remove("eel-peidus"));
    li.querySelectorAll("[data-e]").forEach(u => {
      const ke = pe.koht.get(+u.dataset.e), ks = kohal(pe, u);
      if (!(mangib ? ke <= n && ks >= n : ke < n && !(ks < n))) return;
      peida(u, false);
      katted(u, eelne(u)).forEach(c => c.classList.add("eel-peidus"));
    });
  }
  function peida(e, jah) {
    e.style.opacity = jah ? "0" : "";
    if (!e.getAttribute("style")) e.removeAttribute("style");
  }
  /* Chrome hoiab animeeritud elemendi alusstiili vahemälus. Kui samm on vahepeal olnud "vana" (hall kiri) ja saab uuesti
     praeguseks (R pärast ←), võib pärast animatsiooni lõppu jääda kirja värviks vana hall. Stiiliatribuudi puudutamine
     sunnib brauseri stiili uuesti arvutama; atribuuti ennast alles ei jää. */
  function varske(E) {
    E.forEach(e => {
      if (!e || !e.style) return;
      e.style.setProperty("--liigu", "1");
      e.style.removeProperty("--liigu");
      if (!e.getAttribute("style")) e.removeAttribute("style");
    });
  }
  function sulge() {                                  // jooksev peatus lõppseisu: animatsioonid ära, koopiad ära
    if (!seis) return;
    const E = [...new Set(seis.anims.map(a => a.effect && a.effect.target))];
    seis.anims.forEach(a => a.cancel());
    seis.tondid.forEach(w => w.remove());
    seis.anims = []; seis.tondid = [];
    varske(E);
  }
  function sonad(li, samm) {                          // sammu rõhutatavad sõnad eraldi elementideks (pealkirja küljendus sellest ei sõltu, mis järjekorras samme vaadati)
    if (li && on(samm)) samm.l.forEach(r => (r.w || []).forEach(f => sona(li, f)));
  }
  /* Seis paigal: n peatust on tehtud. Nende osad on näha, hilisemate peatuste osad peidus (koht on neil olemas, nii et miski ei nihku);
     jooned on nendel rõhkudel, mis on juba olnud; põhjendus on näha siis, kui klipp on alanud. */
  function sea(li, samm, n) {
    lopeta();
    if (!li || !on(samm)) { olek = null; return; }
    kihtOlemas();
    const pe = peatused(samm);
    sonad(li, samm);
    li.querySelectorAll("[data-s]").forEach(e => peida(e, !(kohal(pe, e) < n)));
    eelSeis(li, pe, n);
    li.querySelectorAll(":scope > p, :scope > .vastus").forEach(p => { p.getAnimations().forEach(a => a.cancel()); peida(p, n <= pe.k); });   // põhjendus ja vastusekast tulevad koos klipiga
    document.querySelectorAll("#vasak .joon:not(.kaob)").forEach(i => i.remove());
    joonega.clear();
    olek = { li, samm, n };
    punased(samm, n, li);
    ootel(samm, n, li);
    jooned(li, samm, n);
  }
  /* Peatus k liigub (eeldab seisu "k peatust tehtud"); kui valmis, on seis "k + 1 peatust tehtud" ja kutsutakse valmis().
     Mootori vea korral näidatakse peatuse lõppseis paigal ja viga läheb konsooli. */
  function mangi(li, samm, k, valmis) {
    lopeta();
    if (!li || !on(samm)) { if (valmis) valmis(); return; }
    kihtOlemas();
    logi = [];
    const pe = peatused(samm), s = seis = { li, samm, k, anims: [], tondid: [] };
    olek = { li, samm, n: k + 1 };
    varske([li, ...li.querySelectorAll("*")]);
    const lopp = () => {
      if (seis !== s) return;
      lopeta();
      if (valmis) valmis();
    };
    const mine = () => {
      if (seis !== s) return;
      try {
        li.querySelectorAll("[data-s]").forEach(e => { if (kohal(pe, e) === k) peida(e, false); });
        eelSeis(li, pe, k, true);
        allikaYhed(li, pe, q => q === k).forEach(e => e.classList.add("p-naita"));   // enne koopiate tegemist: allika 1 on punane kogu peatuse
        const r = ehita(li, samm, k, s.anims, s.tondid);
        s.T = r.T;
        if (!r.anims.length) return lopp();
        r.anims[0].onfinish = lopp;
      } catch (e) {
        if (window.console) console.error("Liigu: peatus näidatakse paigal", e);
        lopp();
      }
    };
    const f = kirjad();
    if (f) {                                          // kiri alles laadib: allika 1 punaseks kohe, mitte alles pärast ootamist (muidu jõuaks ta sammu vahetusel rea värvi poole kustuda ja süttiks peatuse algul uuesti)
      try { allikaYhed(li, pe, q => q === k).forEach(e => e.classList.add("p-naita")); } catch (e) { /* mine() proovib uuesti ja näitab vea korral peatuse paigal */ }
      f.then(mine);
    } else mine();
  }
  /* Liikuv peatus kohe lõppseisu (→ liikumise ajal, ←, akna suuruse muutus). */
  function lopeta() {
    if (!seis) return;
    const s = seis, pe = peatused(s.samm);
    sulge();
    seis = null;
    if (kiht) kiht.replaceChildren();
    s.li.querySelectorAll("[data-s]").forEach(e => { if (kohal(pe, e) === s.k) peida(e, false); });
    eelSeis(s.li, pe, s.k + 1);
    punased(s.samm, s.k + 1, s.li);
    ootel(s.samm, s.k + 1, s.li);
    jooned(s.li, s.samm, s.k + 1);
  }
  /* Klipp algab: põhjendus ilmub. Klipi peatus on sellega tehtud. */
  function lause(li, samm) {
    lopeta();
    if (on(samm)) olek = { li, samm, n: peatused(samm).k + 1 };
    if (li) li.querySelectorAll(":scope > p, :scope > .vastus").forEach(p => {
      peida(p, false);
      try { p.animate([{ opacity: 0 }, { opacity: 1 }], { duration: K.ilmu * 1000 }); } catch (e) { /* jääb paigal nähtavaks */ }
    });
  }

  window.Liigu = {
    on, sea, mangi, lause, lopeta, puhasta, sonad, allikad, K,
    peatused: samm => { const p = peatused(samm); return { n: p.n, k: p.k }; },
    /* kontrolliks: ajajoon seisma ja soovitud hetkele */
    peata() { if (seis) seis.anims.forEach(a => a.pause()); return seis ? seis.T : 0; },
    lopuni() { if (seis && seis.anims.length) seis.anims[0].finish(); },
    aeg(t) { if (seis) seis.anims.forEach(a => { a.pause(); a.currentTime = Math.min(t, seis.T - 0.0005) * 1000; }); },
    logi: () => logi, kestus: () => (seis ? seis.T : 0), kaib: () => !!(seis && seis.anims.length),
    peatus: () => (seis ? seis.k : -1), tehtud: () => (olek ? olek.n : -1)
  };
})();
