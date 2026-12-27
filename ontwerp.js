'use strict';
/* Wie maakt er kaarten, en hoe zien ze eruit?
   Elke maker heeft een eigen plek: een eigen lijst, eigen thema's en een eigen kaartontwerp.
   Een maker toevoegen: zet hier een regel bij, maak het songs-bestand (met []) en voeg het toe in sw.js. */
const Makers = (() => {
  const lijst = [
    { id: '', naam: 'Familie', songs: 'songs.json', ontwerp: 'rewind', pakket: true, nummers: 0 },
    { id: 'lille', naam: 'Lille', songs: 'songs-lille.json', ontwerp: 'verloop', pakket: false, nummers: 5000,
      slot: '0a61cbc501f297b94cdcc7035d61451d559636e95b08db5f22f8f6fbd979448f' },
  ];
  const vind = id => lijst.find(m => m.id === (id || '')) || lijst[0];
  const sleutel = (id, wat) => `rewind.${wat}` + (id ? '.' + id : ''); // naam in de opslag van dit toestel
  /* Wijzigingen op dit toestel samenvoegen met wat intussen vanaf een ander toestel online kwam.
     basis = de online lijst waar dit toestel van vertrok. */
  function voeg(online, concept, basis) {
    if (!Array.isArray(concept)) return online;
    const daar = new Map(online.map(l => [l.youtubeId, l])), was = new Map((basis || []).map(l => [l.youtubeId || l, l]));
    const uit = concept.flatMap(l => {
      const o = daar.get(l.youtubeId), b = was.get(l.youtubeId);
      if (b && JSON.stringify(b) === JSON.stringify(l)) return o ? [o] : []; // hier niets aan veranderd
      return [o?.muziek && Number(o.muziek) > Number(l.muziek || 0) ? { ...l, muziek: o.muziek } : l];
    });
    const hier = new Set(uit.map(l => l.youtubeId));
    const alles = uit.concat(online.filter(o => basis && !was.has(o.youtubeId) && !hier.has(o.youtubeId)));
    // twee toestellen gaven hetzelfde nummer: de kaart die nog niet online staat, krijgt een nieuw
    const bezet = new Set(online.map(l => l.id));
    let hoogste = Math.max(0, ...alles.map(l => Number(l.id) || 0));
    return alles.map(l => (!daar.has(l.youtubeId) && bezet.has(l.id) ? { ...l, id: String(++hoogste).padStart(4, '0') } : l));
  }
  /* Na het uploaden duurt het een paar minuten voor de site mee is. Zo lang gebruikt dit toestel zijn eigen kopie. */
  function onthoudVers(id, l) { try { localStorage.setItem(sleutel(id, 'vers'), JSON.stringify({ t: Date.now(), l })); } catch {} }
  function vers(id) {
    try {
      const v = JSON.parse(localStorage.getItem(sleutel(id, 'vers')));
      if (v && Date.now() - v.t < 5 * 60e3) return v.l;
      localStorage.removeItem(sleutel(id, 'vers'));
    } catch {}
    return null;
  }
  // alle kaarten van iedereen, aangevuld met wat op dit toestel nog niet online staat
  async function laad() {
    const uit = [];
    for (const m of await Promise.all(lijst.map(async m => {
      let l;
      try {
        const r = await fetch(m.songs, { cache: 'no-cache' });
        if (!r.ok) throw new Error(r.status);
        l = vers(m.id) || await r.json();
      } catch (e) { if (!m.id) throw e; l = []; }
      try { l = voeg(l, JSON.parse(localStorage.getItem(sleutel(m.id, 'concept'))), JSON.parse(localStorage.getItem(sleutel(m.id, 'basis')))); } catch {}
      return m.id ? l.map(x => ({ ...x, maker: m.id, kleur: Verloop.kleur(x) })) : l;
    }))) uit.push(...m);
    aanwezig = lijst.filter(m => m.id && uit.some(l => l.maker === m.id)).map(m => m.id);
    return uit;
  }
  /* Met wiens kaarten speel je? Ieders kaarten blijven apart, tenzij je zelf 'Allebei' kiest. Een gescande kaart werkt altijd. */
  let aanwezig = [], speelt = null;
  try {
    speelt = localStorage.getItem('rewind.speelt');
    if (speelt === null) speelt = lijst.find(m => m.slot && m.slot === localStorage.getItem('rewind.slot'))?.id || '';
  } catch { speelt = ''; }
  const nu = () => (speelt === 'alles' || aanwezig.includes(speelt) ? speelt : '');
  const telt = l => nu() === 'alles' || (l.maker || '') === nu();
  function kies(id) { speelt = id; try { localStorage.setItem('rewind.speelt', id); } catch {} }
  function kiezer(vak, opnieuw) { // zet de keuze net boven de thema's
    let k = vak.previousElementSibling;
    if (!k?.classList.contains('wiens')) { k = document.createElement('div'); k.className = 'keuze breed wiens'; k.setAttribute('role', 'group'); k.setAttribute('aria-label', 'Met wiens kaarten'); vak.before(k); }
    k.hidden = !aanwezig.length;
    k.replaceChildren(...[...lijst.filter(m => !m.id || aanwezig.includes(m.id)), { id: 'alles', naam: aanwezig.length > 1 ? 'Allemaal' : 'Allebei' }].map(m => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = m.naam; b.value = m.id;
      b.setAttribute('aria-pressed', String(m.id === nu()));
      b.onclick = () => { kies(m.id); opnieuw(); };
      return b;
    }));
  }
  return { lijst, vind, sleutel, voeg, onthoudVers, laad, telt, kies, kiezer };
})();

/* ---------- ontwerp met kleurverloop: zwarte voorkant met kronkels, lichte achterkant ---------- */
const Verloop = (() => {
  // naam, kleur bovenaan de achterkant, kleur van de kronkels op de voorkant
  const KLEUREN = [['Blauw', '#84A9FF', '#5B8CFF'], ['Roze', '#FFC1F4', '#FF66C4'], ['Rood', '#FFA0A0', '#FF5C5C'], ['Oranje', '#FFD28D', '#FFA63D'], ['Paars', '#C8AEFF', '#A57CFF'], ['Groen', '#A9ED92', '#6FE04A'], ['Geel', '#F9FF8F', '#F4FF3D']];
  const ONDER = '#F5F8FF', FONT = "'Open Sans', sans-serif";
  // zelf gekozen, of vast bepaald door de sleutel van de kaart
  function kleur(l) {
    if (Number.isInteger(l.kleur) && KLEUREN[l.kleur]) return l.kleur;
    let h = 5;
    for (const c of String(l.youtubeId || l.id || l.titel || '')) h = (h * 33 + c.charCodeAt(0)) >>> 0;
    return (h >>> 3) % KLEUREN.length;
  }
  const vlak = k => { const id = 'v' + (teller++); return `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${KLEUREN[k][1]}"/><stop offset="1" stop-color="${ONDER}"/></linearGradient><rect width="630" height="630" fill="url(#${id})"/>`; };
  // de lijnen, overgetrokken van het voorbeeld van Lille: een golf bovenaan en lussen onderaan
  const LIJNEN = 'M637.4 320.8L629.7 320.8L617.2 319.6L608.1 319.6L594.6 320.8L582.3 323.3L567.9 328.2L550.0 337.4L527.3 352.2L513.5 364.3L511.6 364.5L506.0 362.2L497.9 360.5L488.2 360.2L482.6 360.7L473.0 362.4L460.1 366.0L451.1 369.3L441.8 373.6L433.9 378.0L425.9 383.4L417.5 390.1L412.6 395.0L396.3 413.6L364.6 452.5L350.6 466.0L333.9 479.1L321.8 487.0L309.8 492.8L297.7 496.8L296.3 496.8L295.3 495.8L291.5 467.9L289.6 461.6L284.0 447.8L279.7 439.7L274.8 432.8L269.6 427.3L262.9 421.9L257.4 418.5L246.6 413.8L238.3 411.5L226.8 410.3L215.8 410.9L206.3 413.0L198.3 416.0L188.8 421.3L183.0 426.0L178.9 430.1L176.4 433.6L172.9 441.6L171.4 451.2L172.0 463.7L172.9 468.7L174.4 472.8L176.7 477.5L180.0 482.4L187.7 490.6L195.9 497.1L206.8 503.8L217.3 508.1L226.2 510.1L236.1 511.2L250.4 511.2L273.3 509.2L280.7 507.1L282.9 507.1L284.6 508.9L284.6 510.6L281.8 519.8L270.9 545.9L266.8 559.6L262.4 564.0L249.3 571.1L241.4 577.1L232.0 586.1L224.6 594.9L217.3 605.7L211.2 618.5L207.7 629.5L207.7 637.4L214.4 637.4L214.7 627.6L217.7 618.2L223.5 607.2L233.1 594.1L241.1 585.4L250.0 577.7L257.4 572.7L264.8 569.2L266.2 569.4L267.3 570.8L269.8 583.7L272.9 592.7L277.4 600.9L284.1 609.7L290.7 616.1L297.0 621.0L303.8 625.3L312.6 629.4L313.3 630.0L313.3 637.4L332.6 637.4L332.3 629.8L321.6 627.6L311.9 623.5L305.4 619.8L292.3 610.8L288.2 606.7L282.2 598.7L277.2 588.4L274.7 580.1L273.3 570.1L273.6 565.9L275.6 563.4L291.4 555.0L300.5 551.7L309.2 549.5L317.5 548.1L327.3 547.3L339.3 547.5L349.0 548.6L361.1 551.1L371.7 554.4L377.5 557.4L382.1 560.9L386.7 566.1L390.0 572.0L391.7 577.1L393.6 585.4L393.8 592.7L392.8 597.4L390.8 603.1L384.8 614.4L379.4 619.4L373.4 623.4L365.9 626.9L354.7 629.7L353.9 630.3L353.9 637.4L371.4 637.4L371.4 629.8L381.3 624.3L388.7 617.9L393.8 610.9L397.4 602.6L398.6 597.2L399.3 591.3L398.8 582.3L396.6 573.1L392.2 563.9L388.2 558.8L384.9 555.8L378.6 551.9L372.8 549.0L366.2 546.5L358.8 544.5L343.5 542.3L322.2 542.3L305.1 544.3L295.0 547.5L278.3 555.3L276.6 555.8L274.8 555.5L274.1 554.2L274.7 551.2L277.0 546.7L282.9 532.4L289.8 511.9L292.2 506.5L295.8 503.8L311.5 497.9L327.3 490.3L344.3 477.4L354.8 468.6L370.8 452.7L381.9 438.5L416.1 397.7L424.3 389.5L429.8 385.1L439.1 379.7L459.0 371.2L470.9 367.3L481.0 365.2L487.8 364.6L498.6 365.2L505.9 367.4L507.6 368.9L508.1 370.1L507.6 371.7L497.1 386.3L490.0 397.7L486.0 405.2L483.7 412.3L482.4 420.8L482.7 432.5L484.9 443.0L489.2 453.4L492.8 459.1L498.0 464.8L503.4 468.6L509.2 471.1L516.9 472.5L523.2 472.3L529.2 471.1L535.8 468.2L540.5 465.1L544.8 461.2L549.4 455.0L552.5 448.9L554.9 441.9L556.1 435.8L556.6 424.3L556.0 418.3L554.7 412.0L552.2 404.3L549.2 397.8L545.4 391.7L540.7 385.7L535.3 380.4L521.8 371.2L519.3 368.4L519.4 366.3L526.8 359.1L536.9 351.7L563.7 335.8L573.0 331.4L585.4 327.4L600.7 324.9L614.6 324.4L628.9 325.7L637.4 325.7ZM180.5 435.5L183.3 431.6L187.4 427.3L193.4 422.7L202.5 418.2L212.8 415.3L219.2 414.5L226.2 414.5L232.3 415.3L242.7 417.5L248.1 419.4L254.5 422.6L262.1 427.8L269.2 434.5L275.3 442.7L279.7 451.1L285.1 465.7L288.5 480.7L289.2 485.7L289.2 493.0L287.6 498.3L284.8 500.9L269.8 504.0L253.3 505.9L240.8 506.0L230.3 505.3L219.4 503.4L203.8 496.1L193.3 489.0L186.0 482.3L181.3 476.1L177.5 468.4L175.8 460.5L175.5 450.6L176.7 443.8ZM514.2 373.7L518.6 374.7L526.5 379.6L531.9 383.7L538.5 391.1L544.3 400.8L547.5 408.2L549.8 416.3L551.1 423.8L550.9 430.9L549.7 440.5L547.2 447.8L543.2 454.7L537.5 461.0L533.8 463.8L526.8 467.0L521.2 467.9L514.9 467.5L508.9 465.6L504.2 463.1L498.8 458.0L495.0 452.3L491.6 444.3L489.5 436.9L488.2 427.9L488.2 420.8L488.9 416.1L490.1 411.1L493.1 403.2L496.8 396.3L502.3 387.8L512.2 375.0ZM311.2 -7.6L311.2 0.0L320.8 8.3L326.5 15.4L330.8 22.2L358.0 89.5L363.7 101.7L367.1 106.3L374.4 112.9L381.0 117.0L388.9 120.2L396.6 121.9L404.5 122.2L410.9 121.1L419.1 117.8L424.1 114.2L429.0 108.7L431.2 103.5L432.7 98.3L436.4 78.4L441.8 43.3L443.4 35.3L445.1 29.6L450.9 19.2L459.3 9.9L467.9 3.8L476.9 -0.2L476.9 -7.6L464.8 -7.6L464.8 0.0L459.4 3.5L455.2 7.1L449.7 12.8L444.1 20.6L441.0 26.9L438.6 35.4L429.3 90.7L426.4 104.1L423.5 108.0L417.7 113.1L411.9 115.9L404.6 117.5L396.6 117.2L391.1 115.9L385.9 114.0L377.8 109.5L370.1 102.2L367.8 98.4L361.9 85.8L340.4 30.9L335.3 19.5L327.8 8.5L320.2 0.2L320.0 -7.6ZM255.8 -7.6L248.5 -7.6L248.5 0.2L243.2 7.2L238.3 16.9L235.6 25.2L234.4 31.3L233.3 42.5L233.3 51.5L234.4 60.0L237.0 71.5L255.2 119.9L264.0 146.0L267.8 167.1L268.7 178.1L268.7 187.3L268.1 194.4L266.5 202.2L260.5 221.9L257.5 229.0L252.5 238.6L244.0 250.7L235.5 259.7L226.3 267.1L217.5 272.6L207.7 276.4L201.6 277.4L195.8 277.4L190.7 276.6L181.9 273.1L175.9 269.0L170.4 263.8L164.4 256.7L160.7 250.4L156.2 240.7L153.6 230.9L144.7 190.6L138.9 166.9L134.0 151.0L130.3 144.0L121.1 131.8L115.1 126.0L107.6 120.6L102.4 118.1L95.8 116.1L87.7 115.8L80.5 116.7L72.6 119.2L66.8 122.2L61.1 126.3L55.4 131.8L50.7 137.8L45.5 146.3L40.8 155.9L38.7 162.2L37.3 173.7L37.5 195.3L39.4 220.5L44.1 264.6L43.8 273.9L42.5 279.2L40.0 286.2L37.2 291.5L34.2 295.6L30.6 299.1L25.7 302.2L18.9 305.1L12.1 306.3L-7.6 305.6L-7.6 310.4L12.1 311.2L18.3 310.3L24.9 308.1L29.8 305.6L35.0 301.6L39.8 296.3L43.8 289.6L47.7 278.6L48.4 274.7L48.5 265.9L42.4 194.7L42.1 176.2L43.3 163.5L45.4 156.7L48.4 150.6L54.0 141.3L59.1 134.8L64.1 129.9L69.6 126.0L75.1 123.3L81.9 121.3L86.3 120.6L93.2 120.8L99.2 122.2L105.5 125.2L111.7 129.6L116.9 134.7L121.7 140.5L127.3 148.4L131.2 158.4L134.5 170.3L149.2 233.7L152.1 244.1L156.6 253.6L160.8 260.2L165.2 265.7L172.6 272.6L181.9 278.5L189.9 281.1L195.1 281.9L201.9 281.9L209.0 280.7L218.3 277.2L228.4 271.4L238.9 262.9L248.1 253.1L257.0 240.0L264.6 224.4L270.6 206.0L272.6 195.8L273.6 187.4L273.1 170.1L271.1 155.9L268.7 144.4L261.6 123.2L241.6 69.5L239.6 61.4L238.1 52.3L238.3 37.3L241.1 23.3L244.1 15.6L247.3 9.9L250.6 5.4L255.6 0.2Z';
  const omlijst = (s, rond) => { const id = 'w' + (teller++); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 630 630" width="100%" height="100%"><clipPath id="${id}"><rect width="630" height="630" rx="${rond ? 38 : 0}"/></clipPath><g clip-path="url(#${id})">${s}</g></svg>`; };
  function voor(code, { rond = true, kleur: k = 0 } = {}) {
    const s = '<rect width="630" height="630" fill="#000000"/>' + `<path d="${LIJNEN}" fill="${KLEUREN[k][2]}" fill-rule="evenodd" stroke="${KLEUREN[k][2]}" stroke-width=".6" stroke-linejoin="round"/>`;
    return omlijst(s + '<rect x="165" y="165" width="300" height="300" rx="34" fill="#FFFFFF"/>' + qrSvg(code, 194, 194, 242).replaceAll('#17122E', '#000000'), rond);
  }
  const meet = (t, size, stijl) => { ctx.font = `${stijl} ${size}px ${FONT}`; return ctx.measureText(t).width; };
  // hoogstens twee regels, zo gelijk mogelijk verdeeld
  function inRegels(t, size, stijl, maxw) {
    const w = t.split(' ');
    if (meet(t, size, stijl) <= maxw || w.length < 2) return [t];
    const feat = w.findIndex((x, i) => i && /^(feat|ft)\.?$/i.test(x)), los = feat > 0 && [w.slice(0, feat).join(' '), w.slice(feat).join(' ')];
    if (los && los.every(r => meet(r, size, stijl) <= maxw * 1.03)) return los; // breek liefst voor 'feat.'
    const lang = c => Math.max(...c.map(r => meet(r, size, stijl)));
    return w.slice(1).map((_, i) => [w.slice(0, i + 1).join(' '), w.slice(i + 1).join(' ')]).reduce((a, b) => (lang(b) < lang(a) ? b : a));
  }
  function regel(t, y, size, stijl, maxw) {
    const b = meet(t, size, stijl), [gewicht, vorm] = stijl === 'italic 400' ? [400, 'italic'] : [700, 'normal'];
    return `<text x="315" y="${y}" font-family="${FONT}" font-weight="${gewicht}" font-style="${vorm}" font-size="${(b > maxw ? size * maxw / b : size).toFixed(1)}" fill="#000000" text-anchor="middle">${esc(t)}</text>`;
  }
  function achter(l, { rond = true, kaal = false } = {}) { // kaal: zonder achtergrond, die komt er bij het afdrukken als foto onder
    let s = kaal ? '' : vlak(kleur(l));
    const a = inRegels(l.artiest, 42, '700', 552), t = inRegels(l.titel, 41, 'italic 400', 530);
    a.forEach((r, i) => { s += regel(r, (a.length === 1 ? 142 : 127) + i * 55, 42, '700', 552); });
    s += regel(String(l.jaar), 391, 202, '700', 560);
    t.forEach((r, i) => { s += regel(r, (t.length === 1 ? 517 : 497) + i * 52, 41, 'italic 400', 530); });
    return omlijst(s, rond);
  }
  return { KLEUREN, kleur, vlak, voor, achter };
})();

/* een kaart tekenen in het ontwerp van haar maker */
const kaartVoor = (code, maker, opties) => (Makers.vind(maker).ontwerp === 'verloop' ? Verloop.voor(code, opties) : voorkant(code, opties));
const kaartAchter = (l, maker, opties) => (Makers.vind(maker).ontwerp === 'verloop' ? Verloop.achter(l, opties) : achterkant(l, opties));
