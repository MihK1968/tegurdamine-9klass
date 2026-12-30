/* Matemaatika 9. klass: lahendused sammhaaval. Töötab otse failist (file://), serverit ei ole vaja. */
(function () {
  "use strict";
  const A = window.ANDMED, YL = A.yl, $ = s => document.querySelector(s);
  const vahe = matchMedia("(prefers-reduced-motion: reduce)");
  const TEEMAD = ["Arvu ruutjuur", "Ruutvõrrand", "Ruutfunktsioon", "Ratsionaalavaldised", "Pythagorase teoreem",
    "Täisnurkse kolmnurga trigonomeetria", "Püramiid, silinder, koonus ja kera", "Kordamine"];

  /* ---------------------------------------------------- mälu */
  const malu = {
    loe(k, muidu) { try { return JSON.parse(localStorage.getItem("mat9." + k)) || muidu; } catch (e) { return muidu; } },
    pane(k, v) { try { localStorage.setItem("mat9." + k, JSON.stringify(v)); } catch (e) { /* privaatne aken */ } }
  };
  let tehtud = malu.loe("tehtud", {});

  /* ---------------------------------------------------- valemid */
  function tex(s, el) { katex.render(s, el, { throwOnError: false, strict: false, trust: true }); return el; }   // trust: valemi osade märgendid
  function el(nimi, klass, tekst) {
    const e = document.createElement(nimi);
    if (klass) e.className = klass;
    if (tekst != null) e.textContent = tekst;
    return e;
  }
  /* Ahel lõigatakse võrdusmärkide kohalt, et pikk rida murduks „=“ eest.
     Rida on tekst või {t: tekst, s: löök, silt: "Kontroll:", silt_s: löök, v: 1 kui rida on vastus,
     murra: 1 kui ahel murtakse alati „=“ eest (ülal korrutised, all tulemus: osad lendavad ülemiselt realt alumisele)}. */
  const VORDUS = /^\\htmlData\{[^{}]*\}\{=\}/;          // märgendatud võrdusmärk
  function valem(m) {
    const s = typeof m === "string" ? m : m.t, d = el("div", "valem"), osad = [];
    let sygav = 0, a = 0;
    for (let i = 0; i < s.length; i++) {
      if (!sygav && i > a && (s[i] === "=" || (s[i] === "\\" && VORDUS.test(s.slice(i, i + 90))))) { osad.push(s.slice(a, i)); a = i; }
      if (s[i] === "{") sygav++;
      else if (s[i] === "}") sygav--;
    }
    osad.push(s.slice(a));
    const murre = i => i && (m.murra === 1 || (Array.isArray(m.murra) && m.murra.includes(i)));   // murra: 1 = iga "=" eest; [1] = ainult selle osa eest (0-st)
    osad.forEach((o, i) => { if (murre(i)) d.appendChild(el("span", "murre")); d.appendChild(tex(o, el("span", "osa"))); });
    if (m.s != null) d.dataset.s = m.s;
    if (m.silt) { const b = el("b", "silt", m.silt); if (m.silt_s != null) b.dataset.s = m.silt_s; d.prepend(b); }
    return d;
  }
  /* Tekst, milles on $valemid$ ja **rõhk**. */
  function tekst(s, e) {
    s.split(/(\$[^$]+\$|\*\*[^*]+\*\*)/).forEach(t => {
      if (!t) return;
      if (t[0] === "$") e.appendChild(tex(t.slice(1, -1), el("span")));
      else if (t.startsWith("**")) e.appendChild(el("b", "", t.slice(2, -2)));
      else e.appendChild(document.createTextNode(t));
    });
    return e;
  }
  /* Liiga pikk valem tehakse veidi väiksemaks, aga mitte alla 16 px. Ruum on täisarvuks ümardatud ja tüki laius ei ole:
     alla 1 px vahe ei ole ülejääk (muidu läheks täpselt parajaks mõõdetud vastuserida 0,1 px väiksemaks). */
  function sobita(juur) {
    juur.querySelectorAll(".valem").forEach(v => {
      v.style.fontSize = "";
      const ruum = v.clientWidth, lai = Math.max(0, ...[...v.querySelectorAll(".osa")].map(o => o.getBoundingClientRect().width + (parseFloat(getComputedStyle(o).marginLeft) || 0)));   // jätkurea vahe käib laiuse sisse
      if (ruum && lai > ruum + 1) v.style.fontSize = Math.max(16, Math.floor(parseFloat(getComputedStyle(v).fontSize) * ruum / lai * 10) / 10) + "px";
    });
  }

  /* Ülesande valem jääb ühele reale, kui ta sinna mahub. */
  function hoiaKoos(juur) {
    const k = [...juur.querySelectorAll(".katex")];
    k.forEach(q => q.classList.add("terve"));
    const r = juur.clientWidth - 36;
    k.forEach(q => q.classList.toggle("terve", q.getBoundingClientRect().width <= r));
  }

  /* ---------------------------------------------------- avaleht */
  function tase(n) {
    const e = el("span", "tase", "★".repeat(n) + "☆".repeat(4 - n));
    e.setAttribute("role", "img");
    e.setAttribute("aria-label", "raskusaste " + n + " neljast");
    return e;
  }
  function kirje(y) {
    const a = el("a", "kirje"), harj = y.id[0] === "u";
    a.href = "#" + y.id;
    if (harj) {
      a.appendChild(el("span", "nr", y.id.slice(1)));
      const l = el("span", "lyhi");
      if (/^u[1-7]/.test(y.id)) tex(y.e || y.k.split("$")[1], l); else tekst(y.k, l);
      a.appendChild(l);
      a.appendChild(tase(y.tase));
    } else {
      a.appendChild(el("span", "lyhi", y.nimi.replace(/^Näide (\d+) \((.+)\)$/, "Näide $1: $2")));
      if (y.e && y.id[0] === "n") tex(y.e, a.appendChild(el("span", "")));
    }
    if (tehtud[y.id]) a.appendChild(el("span", "tehtud", "✓ vaadatud"));
    return a;
  }
  function joonistaAvaleht() {
    const j = $("#avaleht");
    j.textContent = "";
    const t = el("nav", "teemad");
    t.appendChild(el("h2", "", "9. klassi teemad"));
    const u = el("ul");
    TEEMAD.forEach(nimi => {
      const valmis = nimi === "Ratsionaalavaldised", li = el("li", valmis ? "valmis" : "");
      li.appendChild(document.createTextNode(nimi));
      const s = el("small");
      if (valmis) s.appendChild(el("b", "", "Tegurdamine")); else s.textContent = "tulekul";
      li.appendChild(s);
      u.appendChild(li);
    });
    t.appendChild(u);
    const m = el("main", "sisu");
    m.appendChild(el("h1", "", "Tegurdamine"));
    m.appendChild(el("p", "", "Iga lahendus on jagatud sammudeks. Vasakul on arvutus, paremal näed sama sammu pildil. Edasi liigud nooleklahviga →, tagasi klahviga ←."));
    const viim = YL.find(y => y.id === malu.loe("viimane", "")), algus = viim || YL[0];
    const k = el("p", "jatka"), a = el("a", "nupp pea", viim ? "Jätka: " + viim.nimi : "Alusta esimesest teemast");
    a.href = "#" + algus.id;
    k.appendChild(a);
    m.appendChild(k);
    let harj = null;
    A.osad.forEach(o => {
      const h = o.id[0] === "y" && o.id !== "yhine";
      if (h !== harj) { m.appendChild(el("h2", "peatykk", h ? "Harjuta" : "Õpi")); harj = h; }
      const d = el("section", "osa-plokk"), p = el("h3", "", o.nimi);
      p.appendChild(el("span", "", o.kirjeldus));
      d.appendChild(p);
      const l = el("div", "loend" + (o.id === "y8" ? " lai" : ""));
      YL.filter(y => y.osa === o.id).forEach(y => l.appendChild(kirje(y)));
      d.appendChild(l);
      m.appendChild(d);
    });
    j.append(t, m);
  }

  /* ---------------------------------------------------- klipid */
  const klipp = $("#klipp"), pilt = $("#kaader"), V = [...klipp.querySelectorAll("video")], enne = $("#enne");
  let ees = null, kaik = 0;                       // kaik: iga uus samm tühistab eelmise ootamise
  let paremal = null;                             // mille lõppseis on paremal paigal näha ("n13/1"); null = klipp käib
  const rada = (y, i, l) => "klipid/" + y.id + "/" + String(i).padStart(2, "0") + "." + l;
  const varu = new Map();                         // lõppkaadrid mälus, et ← oleks kohene
  function lae(src) {
    if (!varu.has(src)) {
      const im = new Image();
      im.src = src;
      varu.set(src, im);
      if (varu.size > 24) varu.delete(varu.keys().next().value);
    }
    return varu.get(src);
  }
  function too(e) {                               // uus kiht ette alles siis, kui tal on kaader olemas
    if (ees === e) return;
    if (e) e.classList.add("ees");
    if (ees) ees.classList.remove("ees");
    ees = e;
  }
  function peata() { V.forEach(v => v.pause()); }
  function kaader(y, i) {                         // sammu viimane kaader kohe
    const nr = ++kaik, src = rada(y, i, "webp");
    peata();
    paremal = y.id + "/" + i;
    const im = lae(src);
    const pane = () => { if (nr === kaik) { pilt.src = src; (pilt.decode ? pilt.decode().catch(() => {}) : Promise.resolve()).then(() => { if (nr === kaik) too(pilt); }); } };
    if (im.complete) pane(); else { im.onload = pane; }
  }
  function valmista(v, src) {
    if (v.dataset.src !== src) { v.dataset.src = src; v.src = src; v.load(); }
  }
  /* lopus(): kutsutakse, kui klipp on läbi (vasakul võib siis tulla veel üks rida). */
  function mangi(y, i, lopus) {
    if (vahe.matches) { kaader(y, i); if (lopus) lopus(); return; }
    const nr = ++kaik, src = rada(y, i, "mp4");
    const labi = () => { if (nr === kaik && lopus) { const f = lopus; lopus = null; f(); } };
    paremal = null;
    let v = V.find(q => q.dataset.src === src);
    if (!v || (v === ees && V.some(q => q !== ees && q.dataset.src === src))) v = V.find(q => q !== ees) || V[0];
    V.forEach(q => { if (q !== v) q.pause(); });
    valmista(v, src);
    const alusta = () => {
      if (nr !== kaik) return;
      let naidatud = false;
      const naita = () => { if (nr !== kaik || naidatud) return; naidatud = true; too(v); if (i + 1 < y.s.length) valmista(V.find(q => q !== v), rada(y, i + 1, "mp4")); };
      const p = v.play();
      if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(naita); else v.addEventListener("timeupdate", naita, { once: true });
      if (p) p.catch(() => { if (nr === kaik) { kaader(y, i); labi(); } });
    };
    v.onerror = () => { if (nr === kaik) { kaader(y, i); labi(); } };
    v.onended = () => { if (nr === kaik) { paremal = y.id + "/" + i; labi(); } };
    if (v.currentTime > 0) { v.onseeked = () => { v.onseeked = null; alusta(); }; v.currentTime = 0; }
    else if (v.readyState >= 2) alusta();
    else v.onloadeddata = () => { v.onloadeddata = null; alusta(); };
    lae(rada(y, i, "webp"));
    if (i) lae(rada(y, i - 1, "webp"));
  }

  /* ---------------------------------------------------- lahenduse vaade */
  let Y = null, S = -1;                           // S = -1: ülesanne, proovi enne ise
  const harjutus = y => y.id[0] === "u";
  const algus = y => (harjutus(y) ? -1 : 0);

  function sammuKast(y, i) {
    const s = y.s[i], li = el("li", "samm");
    li.appendChild(el("h2", "", s.h));
    const viim = s.m[s.m.length - 1], lopp = i === y.s.length - 1 && y.v && y.id[0] !== "t", sama = lopp && (viim === y.v || !!(viim && viim.v));
    s.m.forEach((m, k) => {
      const v = valem(m);
      if (sama && k === s.m.length - 1) {                                         // sama valemit ei korrata
        const b = el("b", "silt", "Vastus:");
        if (m.silt_s != null) b.dataset.s = m.silt_s;
        v.prepend(b);
      }
      li.appendChild(v);
    });
    if (s.p) li.appendChild(tekst(s.p, el("p")));
    if (lopp && !sama) {
      const d = el("div", "vastus", "Vastus:");
      d.appendChild(valem(y.v));
      li.appendChild(d);
    }
    li.addEventListener("click", () => { if (i < S) mine(i, false); });
    return li;
  }
  function algusKast(y) {
    const li = el("li");
    li.id = "algus";
    li.appendChild(el("p", "", "Proovi kõigepealt ise paberil. Kui jääd hätta, vaata esimest sammu."));
    const d = el("div", "valem"), b = el("button", "nupp", "Näita vastust");
    b.type = "button";
    b.addEventListener("click", () => { d.replaceWith(valem(y.v)); sobita(li); });
    d.appendChild(b);
    li.appendChild(d);
    return li;
  }
  function joonistaSammud() {
    const ol = $("#sammud");
    if (S < 0) { ol.replaceChildren(algusKast(Y)); return; }
    if (ol.firstChild && ol.firstChild.id === "algus") ol.textContent = "";
    while (ol.children.length > S + 1) ol.lastChild.remove();
    while (ol.children.length < S + 1) {
      const i = ol.children.length, li = ol.appendChild(sammuKast(Y, i));
      Liigu.sonad(li, Y.s[i]);                      // rõhutatavad sõnad kohe eraldi elemendiks: pealkirja laad on sama, ükskõik mis teed sammuni jõuti
    }
    [...ol.children].forEach((li, i) => {
      li.className = "samm " + (i === S ? "praegu" : "vana");
      if (i === S) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
    });
    sobita(ol);
    /* Uue sammu rida võib vajada kirja, mida brauser ei ole veel laadinud (paks kaldkiri värvilises teguris): siis mõõdeti rida liiga kitsaks.
       Kui kiri on kohal, sobitatakse uuesti. Liikumine algab alles pärast seda (liigu.js ootab sama lubadust), nii et paigal osad ei nihku. */
    if (document.fonts && document.fonts.status !== "loaded") { const viimane = ol.lastChild; document.fonts.ready.then(() => { if (ol.lastChild === viimane) { sobita(ol); keriKohale(ol); } }); }
    keriKohale(ol);
  }
  /* Üles jääb alati mõne sammu algus: nii palju eelmisi samme, kui praeguse sammu kõrvale tervikuna mahub.
     Kui kiri laaditakse hiljem, muutuvad ridade kõrgused ja koht arvutatakse uuesti (muidu jääks otselingiga avatud samm 1 px mujale kui klahvidega jõudes). */
  /* Erand liikuvas sammus (madal aken): kui selle sammu allikas (osa, millest midagi lendab, või osa, mis paisub või saab joone) on varasemas
     sammus, mis tervikuna enam ei mahu, aga allika rida ja praegune samm mahuvad korraga ekraanile, jääb üles allika rea algus (3 px varuga, ridade vahes).
     Mitmest sellisest reast võidab kõige ülemine, mis mahub; allikas, mis ikka ei mahu, ilmub paigal (liigu.js, source_hidden).
     Keritakse nagu ikka sammu vahetusel ja korraga (kestus 0), enne kui midagi liigub; peatuste vahel ei kerita kunagi.
     Aknas, kus kõik allikad on niigi näha, ei muutu midagi. */
  function reaAlgus(e) {                          // osa rea ülemine serv: sama valemi osad, mis on temaga samal real (pikk valem võib murduda mitmele reale)
    const v = e.closest(".valem"), r = e.getBoundingClientRect();
    let t = r.top;
    if (v) [...v.children].forEach(c => { const q = c.getBoundingClientRect(); if (q.height && q.bottom > r.top + 2 && q.top < r.bottom - 2) t = Math.min(t, q.top); });
    return t;
  }
  function keriKohale(ol) {
    const li = ol.lastChild, h = ol.clientHeight, lopp = li.offsetTop + li.offsetHeight;
    const esimene = [...ol.children].find(q => lopp - q.offsetTop <= h) || li;
    let ules = esimene.offsetTop;
    if (Y && S >= 0 && Y.s[S] && Liigu.on(Y.s[S])) {
      const nihe = ol.getBoundingClientRect().top + ol.clientTop - ol.scrollTop;
      const read = Liigu.allikad(li, Y.s[S]).map(e => reaAlgus(e) - nihe - 3).filter(t => t < ules && lopp - t <= h);
      if (read.length) ules = Math.max(0, Math.ceil(Math.min(...read)));        // täisarv nagu sammu algus (offsetTop); ülespoole ümardatult jääb praeguse sammu lõpp kindlasti nähtavale
    }
    ol.style.paddingBottom = "0";
    ol.style.paddingBottom = Math.max(0, ules + h - ol.scrollHeight) + "px";
    ol.scrollTop = ules;
  }
  let jrk = 0;                                    // iga samm tühistab eelmise sammu ootel tegevused
  let P = 0;                                      // liikuvas sammus: mitu peatust on tehtud (või parajasti käimas)
  function allkiri(t) { $("#allkiri").textContent = t; pilt.alt = t; }
  const pe = s => (s && Liigu.on(s) ? Liigu.peatused(s) : null);     // {n: peatusi, k: klipi peatus}; null, kui samm ei liigu
  const praeguLi = () => $("#sammud").lastElementChild;
  /* Samm, mille vasak pool liigub, on jagatud peatusteks: iga → teeb ühe asja (üks rida kasvab, klipp mängib, tuleb kontrollrida)
     ja siis jääb pilt seisma. Vasak ja parem ei liigu kunagi korraga. Enne klippi on paremal eelmise sammu lõppseis. */
  function enneKlippi() {
    const y = Y, i = S;
    if (i > 0) { if (paremal !== y.id + "/" + (i - 1)) kaader(y, i - 1); }
    else { kaik++; peata(); paremal = null; too(enne); }
    allkiri(i > 0 ? y.s[i - 1].a : "");
    const vaba = V.find(q => q !== ees) || V[0];
    if (!V.some(q => q.dataset.src === rada(y, i, "mp4"))) valmista(vaba, rada(y, i, "mp4"));
  }
  function paremPool(s, q) {                      // parem pool paigal: kas selle sammu klipp on juba olnud
    if (P > q.k) { if (paremal !== Y.id + "/" + S) kaader(Y, S); allkiri(s.a); }
    else enneKlippi();
  }
  function astu() {                               // liikuva sammu järgmine peatus
    const s = Y.s[S], li = praeguLi(), q = Liigu.peatused(s), k = P;
    jrk++;
    Liigu.lopeta();                               // pooleli peatus kohe lõppseisu
    P = k + 1;
    if (k === q.k) {                              // klipp; põhjendus ilmub koos klipiga
      if (vahe.matches) Liigu.sea(li, s, P); else Liigu.lause(li, s);
      allkiri(s.a);
      mangi(Y, S);
    } else {
      if (k > q.k && paremal !== Y.id + "/" + S) kaader(Y, S);         // klipp alles käib: kohe lõppkaadrisse
      if (vahe.matches) Liigu.sea(li, s, P); else Liigu.mangi(li, s, k);
    }
    nupud();
  }
  function naitaSeisu(n) {                        // liikuv samm paigal: n peatust tehtud
    const s = Y.s[S], q = Liigu.peatused(s);
    jrk++;
    P = n;
    Liigu.sea(praeguLi(), s, n);
    paremPool(s, q);
    nupud();
  }
  function nupud() {
    const s = S >= 0 ? Y.s[S] : null, n = Y.s.length, viimane = S === n - 1, q = pe(s), l = $("#loendur");
    l.textContent = s ? "Samm " + (S + 1) + " / " + n : n + " sammu";
    if (q) {                                      // täpid: mitu peatust sammus on ja mitu neist on tehtud
      const t = el("span", "tapid");
      for (let i = 0; i < q.n; i++) t.appendChild(el("i", (i === q.k ? "klipp " : "") + (i < P ? "tehtud " : "") + (i === P - 1 ? "praegu" : "")));   // klipi peatus on ruut, viimati tehtud peatusel on rõngas
      t.setAttribute("role", "img");
      t.setAttribute("aria-label", "osa " + P + " / " + q.n);
      l.appendChild(t);
    }
    $("#tagasi").disabled = S <= algus(Y) && !(q && P > 1);
    $("#korda").disabled = !s;
    const jrg = YL[YL.indexOf(Y) + 1];
    $("#edasi").textContent = !s ? "Näita esimest sammu →" : (q && P < q.n) || !viimane ? "Edasi →" : jrg ? "Järgmine: " + lyhike(jrg) + " →" : "Kõik teemad";
  }
  function mine(i, mangida) {
    jrk++;
    Liigu.lopeta();                               // pooleli liikumine kohe lõppseisu
    Liigu.puhasta();
    S = i;
    const s = S >= 0 ? Y.s[S] : null, viimane = S === Y.s.length - 1;
    joonistaSammud();
    const li = s ? praeguLi() : null, q = pe(s);
    P = 0;
    if (!s) { allkiri(""); kaik++; peata(); paremal = null; too(enne); valmista(V[0], rada(Y, 0, "mp4")); }
    else if (q && mangida) { Liigu.sea(li, s, 0); enneKlippi(); astu(); }             // liikuv samm algab esimesest peatusest
    else if (q) { P = q.n; Liigu.sea(li, s, P); kaader(Y, S); allkiri(s.a); }         // liikuv samm tervikuna (←, otselink, klõps varasemal sammul)
    else { Liigu.sea(null); allkiri(s.a); if (mangida) mangi(Y, S); else kaader(Y, S); }   // liikumata samm: mootor unustab eelmise sammu (muidu joonistaks hiljem laaditud kiri eelmise sammu rõhujooned tagantjärele)
    nupud();
    if (viimane && !tehtud[Y.id]) { tehtud[Y.id] = 1; malu.pane("tehtud", tehtud); }
    history.replaceState(null, "", "#" + Y.id + (s ? "/" + (S + 1) : ""));
  }
  const lyhike = y => (y.id[0] === "u" ? "ülesanne " + y.id.slice(1) : y.id[0] === "n" ? "näide " + (+y.id.slice(1)) : "teooria");
  function edasi() {
    const q = pe(S >= 0 ? Y.s[S] : null);
    if (q && P < q.n) return astu();
    if (S < Y.s.length - 1) return mine(S + 1, true);
    const j = YL[YL.indexOf(Y) + 1];
    location.hash = j ? "#" + j.id : "#";
  }
  function tagasi() {                             // liikuvas sammus üks peatus tagasi; sammu esimeselt peatuselt eelmise sammu lõppu
    const q = pe(S >= 0 ? Y.s[S] : null);
    if (q && P > 1) return naitaSeisu(P - 1);
    if (S > algus(Y)) mine(S - 1, false);
  }
  function korda() {                              // liikuvas sammus viimane peatus uuesti
    if (S < 0) return;
    if (!pe(Y.s[S])) return mine(S, true);
    naitaSeisu(Math.max(0, P - 1));
    astu();
  }

  function ava(y, samm) {
    jrk++;
    Liigu.lopeta();
    Liigu.puhasta(true);
    Y = y;
    malu.pane("viimane", y.id);
    document.title = y.nimi + " · Matemaatika 9. klass";
    $("#nimi").textContent = y.nimi;
    const u = $("#ylesanne");
    u.textContent = "";
    u.className = y.k.replace(/\$[^$]+\$/g, "").length > 45 ? "tekstiline" : "";
    tekst(y.ko || y.k, u);                        // ko: sama tekst, valemi osad on märgendatud (liikumise allikad)
    enne.textContent = "";
    if (harjutus(y)) {
      const m = y.e ? [y.e] : (y.k.match(/\$[^$]+\$/g) || []).map(q => q.slice(1, -1));
      if (!m.length) enne.textContent = "Loe ülesanne läbi ja tee ise joonis või väike näide.";
      m.slice(0, 3).forEach(q => { const v = valem(q); if (m.length > 1 || q.replace(/[{}]/g, "").length > 34) v.classList.add("pikk"); enne.appendChild(v); });
    }
    $("#sammud").textContent = "";
    const i = YL.indexOf(y);
    [["#eelmine", YL[i - 1], "Eelmine"], ["#jargmine", YL[i + 1], "Järgmine"]].forEach(([s, q, t]) => {
      const a = $(s);
      a.textContent = t + (q ? ": " + lyhike(q) : "");
      if (q) { a.href = "#" + q.id; a.removeAttribute("aria-disabled"); a.title = q.nimi; } else { a.removeAttribute("href"); a.setAttribute("aria-disabled", "true"); }
    });
    mootkava();
    hoiaKoos(u);
    if (samm) mine(Math.min(samm, y.s.length) - 1, false); else mine(algus(y), true);
    sobita(enne);
  }

  /* Klipi laius: suurim 32 kordne, mis mahub (slide-designer'i lähteülesanne, ptk 6). */
  function mootkava() {
    const w = innerWidth, h = innerHeight, lao = w < h * 1.05 || w < 900;
    const F = lao ? Math.min(640, w - (w > 620 ? 48 : 24), (h * 0.62 - 90) / 0.84375) : Math.min(768, 0.54 * w, (h - 212) / 0.84375);
    $("#opi").classList.toggle("lao", lao);
    document.documentElement.style.setProperty("--F", Math.max(256, Math.floor(F / 32) * 32) + "px");
  }

  function suuna() {
    const m = location.hash.slice(1).match(/^([a-z]\w*?)(?:\/(\d+))?$/), y = m && YL.find(q => q.id === m[1]);
    $("#avaleht").hidden = !!y;
    $("#opi").hidden = !y;
    if (y) ava(y, m[2] ? +m[2] : 0);
    else { Y = null; jrk++; Liigu.lopeta(); kaik++; peata(); document.title = "Matemaatika 9. klass: tegurdamine"; joonistaAvaleht(); scrollTo(0, malu.loe("kerimine", 0)); }
  }

  /* ---------------------------------------------------- juhtimine */
  $("#edasi").addEventListener("click", edasi);
  $("#tagasi").addEventListener("click", tagasi);
  $("#korda").addEventListener("click", korda);
  $("#avaleht").addEventListener("click", () => malu.pane("kerimine", scrollY));
  addEventListener("keydown", e => {
    if (!Y || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (k === "ArrowRight" || k === "PageDown") edasi();
    else if (k === "ArrowLeft" || k === "PageUp") tagasi();
    else if (k === "r" || k === "R") korda();
    else if (k === "Escape") location.hash = "";
    else return;
    e.preventDefault();
  });
  let x0 = null;
  klipp.addEventListener("pointerdown", e => { x0 = [e.clientX, e.clientY]; });
  klipp.addEventListener("pointerup", e => {
    if (!x0) return;
    const dx = e.clientX - x0[0], dy = e.clientY - x0[1];
    x0 = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) { if (dx < 0) edasi(); else tagasi(); }
    else if (Math.abs(dx) < 10 && Math.abs(dy) < 10) edasi();
  });
  addEventListener("resize", () => {
    mootkava();
    if (!Y) return;
    jrk++;
    Liigu.lopeta();
    Liigu.puhasta(true);
    hoiaKoos($("#ylesanne"));
    joonistaSammud();
    sobita(enne);
    if (S >= 0) {
      const s = Y.s[S], q = pe(s);
      if (q) { Liigu.sea(praeguLi(), s, P); paremPool(s, q); }
      else { if (paremal !== Y.id + "/" + S) kaader(Y, S); allkiri(s.a); }
    }
  });
  addEventListener("hashchange", suuna);
  suuna();
})();
