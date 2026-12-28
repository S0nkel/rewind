'use strict';
/* Luister na: veeg door je liedjes, hoor telkens 30 seconden en vergrendel wat klopt.
   Een vergrendeld liedje heeft juist: true op de kaart. Zo weten alle toestellen dat de muziek nagekeken is. */
const Luister = (() => {
  const DUUR = 30, g = Muziek.geluid;
  let rijtje = [], nu = -1, beurt = 0, open = false, soort = 'open', van = 0, wacht = 0, wil = true, klaar = false;
  const kaart = id => alles().find(l => l.youtubeId === id);
  const metMuziek = () => alles().filter(l => !Muziek.zonder(l));
  const nogNa = () => metMuziek().filter(l => !l.juist);
  const vast = () => metMuziek().filter(l => l.juist);
  const tijd = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  function zet(l, juist) {
    const { pakket: uitPakket, juist: weg, ...n } = l;
    if (juist) n.juist = true;
    // een liedje uit het startpakket wordt zo een kaart van jezelf
    if (uitPakket) { n.id = vrijId(); lijst.push(n); } else lijst = lijst.map(x => (x.youtubeId === l.youtubeId ? n : x));
    bewaarConcept();
  }
  function ontgrendel(l) {
    if (!confirm(`"${l.titel}" ontgrendelen? Je hebt nagekeken dat dit de juiste versie is. Daarna komt het opnieuw bij de liedjes die je nog moet nakijken.`)) return false;
    zet(l, false);
    return true;
  }

  /* ---------- het scherm ---------- */
  function tellers() {
    const a = nogNa().length, b = vast().length;
    $('luisterOpen').querySelector('small').textContent = a;
    $('luisterVast').querySelector('small').textContent = b;
    $('luisterOpen').setAttribute('aria-pressed', String(soort === 'open'));
    $('luisterVast').setAttribute('aria-pressed', String(soort === 'vast'));
  }
  function toon(wat = 'open') {
    open = true;
    soort = wat;
    stil();
    $('luisterNr').textContent = '';
    tellers();
    $('luisterLijst').hidden = $('luisterZoek').hidden = $('luisterVeeg').hidden = $('luisterKnoppen').hidden = $('luisterLeeg').hidden = true;
    if (!geladen) return leeg('Even laden…');
    const l = wat === 'open' ? nogNa() : vast();
    if (!l.length) return leeg(wat === 'vast' ? 'Nog niets vergrendeld. Hoor je de juiste versie, tik dan op Klopt.' : metMuziek().length ? 'Alles is nagekeken. Goed gewerkt!' : 'Er is nog geen muziek gekoppeld.');
    if (l.some(Muziek.teHalen) && !Muziek.wachtwoord()) return vraagWw(l.find(Muziek.teHalen));
    wat === 'open' ? veeg(l.sort(opJaar).map(x => x.youtubeId), 0) : toonVast();
  }
  function leeg(tekst, ...meer) {
    $('luisterLeeg').hidden = false;
    $('luisterLeeg').replaceChildren(maak('p', '', tekst), ...meer);
  }
  function vraagWw(l) {
    const f = maak('form'), inp = maak('input'), ok = maak('button', 'primair', 'Begin'), fout = maak('p', 'fout');
    inp.type = 'password'; inp.placeholder = 'Familiewachtwoord'; inp.autocomplete = 'current-password'; inp.setAttribute('aria-label', 'Familiewachtwoord');
    fout.hidden = true; fout.setAttribute('role', 'alert');
    f.append(inp, fout, ok);
    f.onsubmit = async e => {
      e.preventDefault();
      const ww = inp.value.trim();
      if (!ww) return;
      ok.disabled = true;
      try { await Muziek.haal(l.youtubeId, ww, l.muziek); Muziek.zetWachtwoord(ww); if (open) toon(soort); }
      catch (x) { fout.textContent = x.message === 'wachtwoord' ? 'Dat is niet het familiewachtwoord.' : 'Dat lukt nu niet. Controleer je internet.'; fout.hidden = false; }
      ok.disabled = false;
    };
    leeg('Je muziek staat in de cloud. Typ één keer het familiewachtwoord.', f);
  }
  function toonVast() {
    $('luisterLijst').hidden = $('luisterZoek').hidden = false;
    $('luisterLijst').replaceChildren(...zoekIn(vast(), $('luisterZoek').value).map(l => {
      const div = maak('div', 'lied'), knop = maak('button', 'kaartopen'), mini = maak('span', 'mini'), t = maak('span', 'tekst'), los = maak('button', 'rond meer');
      knop.type = los.type = 'button';
      mini.innerHTML = rug(l);
      t.append(maak('b', '', l.titel), maak('small', '', `${l.artiest} · ${l.jaar}`));
      knop.append(mini, t);
      knop.onclick = () => { const ids = zoekIn(vast(), $('luisterZoek').value).map(x => x.youtubeId); $('luisterLijst').hidden = $('luisterZoek').hidden = true; veeg(ids, ids.indexOf(l.youtubeId)); };
      los.innerHTML = ICOON.slot;
      los.setAttribute('aria-label', `${l.titel} ontgrendelen`);
      los.onclick = () => { if (ontgrendel(kaart(l.youtubeId))) { tellers(); vast().length ? toonVast() : toon('vast'); } };
      div.append(knop, los);
      return div;
    }));
  }

  /* ---------- vegen: elk liedje is een scherm, het volgende klikt vanzelf vast ---------- */
  function veeg(ids, begin) {
    rijtje = ids;
    nu = -1;
    const vak = $('luisterVeeg');
    vak.hidden = $('luisterKnoppen').hidden = false;
    vak.replaceChildren(...ids.map((id, i) => { const d = maak('div', 'blaadje'); d.dataset.nr = i; return d; }), maak('div', 'blaadje laatste'));
    vak.scrollTop = begin * vak.clientHeight;
    naar(begin);
  }
  function vul(i) { // enkel de kaarten rond de huidige worden getekend
    [...$('luisterVeeg').children].forEach((d, k) => {
      const dicht = Math.abs(k - i) <= 2, l = k < rijtje.length && kaart(rijtje[k]);
      if (!dicht || !l) { if (k < rijtje.length) d.replaceChildren(); return; }
      if (!d.firstChild) { const r = maak('div', 'luisterkaart'); r.innerHTML = rug(l); d.append(r); }
      d.classList.toggle('juist', !!l.juist);
    });
    if (i >= rijtje.length) {
      const n = nogNa().length, eind = $('luisterVeeg').lastChild, b = maak('button', 'primair', soort === 'vast' ? 'Terug naar de lijst' : n ? `Nog ${n} na te kijken` : 'Klaar');
      b.type = 'button';
      b.onclick = () => (soort === 'open' && !n ? toonDeel('kaarten') : toon(soort));
      eind.replaceChildren(maak('h3', '', n || soort === 'vast' ? 'Dat was het laatste liedje' : 'Alles is nagekeken. Goed gewerkt!'), b);
    }
  }
  function naar(i) {
    if (i === nu) return;
    nu = i;
    stil();
    vul(i);
    const l = kaart(rijtje[i]);
    $('luisterKnoppen').hidden = !l;
    if (!l) return;
    tekenKnoppen(l);
    info('Laden…');
    balk(0, 0);
    wil = true;
    wacht = setTimeout(speel, 280); // veeg je snel door, dan halen we niet elk liedje op
  }
  function tekenKnoppen(l) {
    const b = $('luisterKlopt');
    b.innerHTML = l.juist ? ICOON.slot : ICOON.open;
    b.append(maak('span', '', l.juist ? 'Vergrendeld' : 'Klopt'));
    b.setAttribute('aria-pressed', String(!!l.juist));
    b.setAttribute('aria-label', l.juist ? `${l.titel} ontgrendelen` : `${l.titel} klopt, vergrendel`);
    $('luisterAnder').disabled = !!l.juist;
    $('luisterNr').textContent = `${nu + 1} van ${rijtje.length}`;
  }
  const info = t => { $('luisterInfo').textContent = t; };
  function balk(t, d) {
    $('luisterBalk').max = d || 1;
    $('luisterBalk').value = t;
    $('luisterBalk').disabled = !d;
    $('luisterTijd').textContent = d ? `${tijd(t)} / ${tijd(d)}` : '';
  }
  function toonSpeel() {
    const aan = !g.paused && klaar;
    $('luisterSpeel').innerHTML = aan ? '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14" stroke-width="4"/></svg>' : ICOON.speel;
    $('luisterSpeel').setAttribute('aria-label', aan ? 'Pauze' : 'Speel');
  }
  function stil() {
    beurt++;
    clearTimeout(wacht);
    klaar = false;
    g.onerror = null;
    if (Muziek.actief()) Muziek.ruim();
    toonSpeel();
  }
  const haal = l => Muziek.haal(l.youtubeId, undefined, l.muziek);
  async function speel() {
    const mijn = beurt, l = kaart(rijtje[nu]);
    if (!l) return;
    try {
      if (Muziek.teHalen(l)) await haal(l).catch(x => { if (!Muziek.heeft(l.youtubeId)) throw x; });
      if (mijn !== beurt) return;
      const goed = new Promise((ok, nee) => { g.addEventListener('loadedmetadata', ok, { once: true }); g.onerror = () => nee(new Error('stuk')); });
      goed.catch(() => {});
      await Muziek.laad(l.youtubeId);
      if (mijn !== beurt) return;
      Muziek.zetEinde(0);
      g.controls = false;
      await goed;
    } catch (x) {
      if (mijn === beurt) info(x.message === 'stuk' ? 'Dit bestand kan niet afgespeeld worden. Kies een andere versie.' : x.message === 'wachtwoord' ? 'Het familiewachtwoord past niet op dit liedje.' : 'Dit liedje komt nu niet uit de cloud. Kijk je internet na.');
      return;
    }
    if (mijn !== beurt) return;
    klaar = true;
    // niet het begin maar een stuk verder: daar hoor je het best welke versie het is
    van = g.duration > DUUR * 2 ? Math.min(g.duration * .25, g.duration - DUUR) : 0;
    g.currentTime = van;
    const naam = Muziek.ids.get(l.youtubeId);
    info(naam && naam !== 'Familiekluis' ? naam : '30 seconden uit het liedje');
    if (wil) g.play().catch(() => { if (mijn === beurt) { info('Tik op speel om te luisteren.'); toonSpeel(); } });
    const v = kaart(rijtje[nu + 1]); // het volgende alvast ophalen
    if (v && Muziek.teHalen(v)) haal(v).catch(() => {});
  }
  g.addEventListener('timeupdate', () => {
    if (!open || !klaar) return;
    if (g.currentTime >= van + DUUR && !schuift) g.currentTime = van; // opnieuw, tot je verder veegt
    if (!schuift) balk(g.currentTime, g.duration);
  });
  g.addEventListener('ended', () => { if (open && klaar && wil) { g.currentTime = van; g.play().catch(() => {}); } });
  for (const x of ['play', 'pause']) g.addEventListener(x, () => { if (open) toonSpeel(); });

  let schuift = false;
  $('luisterBalk').oninput = () => { schuift = true; $('luisterTijd').textContent = `${tijd($('luisterBalk').value)} / ${tijd(g.duration || 0)}`; };
  $('luisterBalk').onchange = () => { schuift = false; if (klaar) { van = Math.max(0, Math.min(Number($('luisterBalk').value), g.duration - 1)); g.currentTime = van; } };
  $('luisterSpeel').onclick = () => {
    if (!klaar) { stil(); wil = true; return speel(); }
    wil = g.paused;
    wil ? g.play().catch(() => {}) : g.pause();
  };
  const volgende = (stap = 1) => {
    const vak = $('luisterVeeg'), i = Math.max(0, Math.min(rijtje.length, nu + stap));
    vak.scrollTo({ top: i * vak.clientHeight, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  $('luisterVolgende').onclick = () => volgende();
  $('luisterKlopt').onclick = () => {
    const l = kaart(rijtje[nu]);
    if (!l) return;
    if (l.juist) { if (!ontgrendel(l)) return; }
    else { zet(l, true); navigator.vibrate?.(40); }
    const mijn = nu, n = kaart(l.youtubeId);
    tellers(); tekenKnoppen(n); vul(nu);
    if (n.juist) setTimeout(() => { if (open && nu === mijn && soort === 'open') volgende(); }, 550);
  };
  $('luisterAnder').onclick = () => {
    const l = kaart(rijtje[nu]), inp = maak('input');
    if (!l || l.juist) return;
    g.pause();
    inp.type = 'file';
    inp.accept = $('bestand').accept;
    inp.onchange = async () => {
      if (!inp.files[0]) return;
      try { await Muziek.bewaarBestand(l.youtubeId, inp.files[0]); } catch { return toast('Bewaren lukt niet. Is er nog vrije ruimte?'); }
      toonStand();
      if (open && rijtje[nu] === l.youtubeId) { stil(); wil = true; speel(); }
    };
    inp.click();
  };
  let scrolt = 0;
  $('luisterVeeg').addEventListener('scroll', () => {
    clearTimeout(scrolt);
    scrolt = setTimeout(() => { const v = $('luisterVeeg'); if (open && !v.hidden && v.clientHeight) naar(Math.round(v.scrollTop / v.clientHeight)); }, 90);
  }, { passive: true });
  window.addEventListener('resize', () => { const v = $('luisterVeeg'); if (open && !v.hidden && nu >= 0) v.scrollTop = nu * v.clientHeight; });
  document.addEventListener('visibilitychange', () => { if (open && document.hidden) g.pause(); });
  document.addEventListener('keydown', e => {
    if (!open || $('luisterVeeg').hidden || document.querySelector('dialog[open]') || e.target.matches('input, button')) return;
    const doe = { ArrowDown: () => volgende(), ArrowRight: () => volgende(), ArrowUp: () => volgende(-1), ArrowLeft: () => volgende(-1), ' ': () => $('luisterSpeel').click(), Enter: () => $('luisterKlopt').click() }[e.key];
    if (doe) { e.preventDefault(); doe(); }
  });
  $('luisterOpen').onclick = () => toon('open');
  $('luisterVast').onclick = () => toon('vast');
  $('luisterZoek').oninput = toonVast;
  function sluit() { if (!open) return; stil(); open = false; $('luisterVeeg').replaceChildren(); }
  return { toon, sluit, ontgrendel, zet, nogNa, bezig: () => open };
})();
