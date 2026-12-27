'use strict';
(() => {
const $ = id => document.getElementById(id);
const { maak: el, VAKKEN, klank } = Show;
const BEWAAR = 'rewind.kamer', IK = 'rewind.ik';
const lees = (k, v) => { try { return JSON.parse(localStorage.getItem(k)) ?? v; } catch { return v; } };
const schrijf = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const ik = { id: Kamer.willekeurig(), naam: '', ...lees(IK, {}) };
schrijf(IK, ik);
const samen = new URLSearchParams(location.search).get('soort') === 'samen';

/* ---------- liedjes ---------- */
let lijst = [];
const geladen = (async () => {
  const eigen = await Makers.laad().catch(() => []);
  const m = new Map((await Themas.pakket()).map(l => [l.youtubeId, l]));
  eigen.forEach(l => m.set(l.youtubeId, l));
  lijst = [...m.values()];
  await Muziek.klaar;
})();
const letters = Promise.all(["800 56px 'Bricolage Grotesque'", "700 44px 'Bricolage Grotesque'", '700 60px Poppins', "700 42px 'Open Sans'", "italic 400 41px 'Open Sans'"].map(f => document.fonts.load(f))).catch(() => {});

/* ---------- voordeur ---------- */
$('keuzeTitel').textContent = samen ? 'Samen rond de tv' : 'Speel online';
Cas.zet($('casDeur'), samen ? 'presenteer' : 'hoi', samen ? 'Open dit op de tv of laptop. Ik presenteer!' : 'Eén iemand maakt het spel, de rest doet mee met de code.');
function kleed(donker = false, vol = '') {
  const h = document.documentElement;
  h.classList.toggle('donker', donker);
  h.classList.toggle('vol', !!vol);
  if (vol) h.style.setProperty('--k', vol);
  document.querySelector('meta[name=theme-color]').content = vol || (donker ? '#17122E' : $('keuze').hidden || $('deur').hidden ? '#FFF6EE' : '#9CC2FF');
}
function toonDeur(id) {
  $('deur').hidden = false;
  $('kamer').hidden = true;
  $('keuze').hidden = id !== 'keuze';
  $('nieuw').hidden = id !== 'nieuw';
  kleed();
  scrollTo(0, 0);
}
$('naam').value = $('naam2').value = ik.naam;
$('code').oninput = () => {
  const c = Kamer.schoon($('code').value).slice(0, 6);
  $('code').value = c.length > 3 ? Kamer.nette(c) : c;
};
const uitLink = Kamer.schoon(new URLSearchParams(location.search).get('code'));
if (uitLink.length === 6) $('code').value = Kamer.nette(uitLink);
const fout = (id, t) => { $(id).textContent = t; $(id).hidden = !t; };
function zetNaam(n) { ik.naam = n.trim().slice(0, 14); schrijf(IK, ik); return ik.naam; }
function doeMee(rol) {
  const code = Kamer.schoon($('code').value);
  if (code.length !== 6) return fout('deurFout', 'Vul de code van 6 tekens in.');
  if (rol === 'speler' && !zetNaam($('naam').value)) return fout('deurFout', 'Vul je naam in.');
  fout('deurFout', '');
  binnen({ code, rol });
}
$('mee').onsubmit = e => { e.preventDefault(); doeMee('speler'); };
// zonder code start dit toestel zelf een spel als groot scherm, met code sluit het aan bij een spel
$('alsScherm').onclick = () => {
  if ($('code').value.trim()) doeMee('scherm');
  else if (samen) $('maak').click();
  else location.href = 'online.html?soort=samen#nieuw';
};
const oud = lees(BEWAAR, null);
if (oud && Date.now() - oud.t < 6 * 3600e3) {
  $('verder').hidden = false;
  $('verder').textContent = 'Terug naar spel ' + Kamer.nette(oud.code);
  $('verder').onclick = () => binnen(oud);
}

/* nieuw spel */
let opzet = { ...Kamer.STANDAARD, ...lees('rewind.online', {}), ...(samen ? { antwoord: 'luidop', muziek: 'scherm' } : { antwoord: 'gsm', muziek: 'iedereen' }) }, rol = samen ? 'scherm' : 'speler';
function tekenOpzet() {
  document.querySelectorAll('[data-o]').forEach(v => v.querySelectorAll('button').forEach(b => {
    const w = v.dataset.o === 'doel' ? Number(b.value) : b.value;
    b.setAttribute('aria-pressed', String(opzet[v.dataset.o] === w));
    b.onclick = () => { opzet[v.dataset.o] = w; tekenOpzet(); };
  }));
  $('oRol').querySelectorAll('button').forEach(b => { b.setAttribute('aria-pressed', String(rol === b.value)); b.onclick = () => { rol = b.value; tekenOpzet(); }; });
  document.querySelectorAll('[data-bij]').forEach(v => { v.hidden = v.dataset.bij !== opzet.soort; });
  $('naam2').hidden = rol !== 'speler';
  $('oMicro').checked = opzet.micro;
  $('oTeams').checked = opzet.teams;
  $('oDoelTekst').textContent = opzet.soort === 'raad' ? 'Punten om te winnen' : 'Kaarten om te winnen';
  $('volgordeUitleg').textContent = opzet.volgorde === 'eerst' ? 'Origineel: de muziek speelt, wie het weet drukt af, en dan kiest het rad de opdracht.' : 'Omgekeerd: het rad kiest eerst de opdracht, dan speelt de muziek en druk je af.';
  $('antwoordUitleg').textContent = opzet.antwoord === 'gsm' ? 'Je kiest of typt je antwoord. Is het bijna juist, dan beslissen de anderen.' : 'Je zegt het gewoon, en de anderen duiden aan of het juist was.';
  $('muziekUitleg').textContent = opzet.muziek === 'scherm' ? 'Op de tv als die meedoet, anders op het toestel dat het spel maakt.' : 'Handig als jullie niet in dezelfde kamer zitten.';
}
$('oMicro').onchange = () => { opzet.micro = $('oMicro').checked; };
$('oTeams').onchange = () => { opzet.teams = $('oTeams').checked; };
$('maak').onclick = async () => {
  toonDeur('nieuw');
  tekenOpzet();
  await geladen;
  const teken = () => {
    Makers.kiezer($('oThemas'), () => { opzet.themas = []; teken(); });
    const keuze = lijst.filter(Makers.telt), metMuziek = keuze.filter(Muziek.kan);
    Themas.kiezer($('oThemas'), metMuziek.length ? metMuziek : keuze, opzet.themas, t => { opzet.themas = t; });
  };
  teken();
};
$('nieuwTerug').onclick = () => toonDeur('keuze');
if (location.hash === '#nieuw') { history.replaceState(null, '', location.pathname + location.search); $('maak').click(); }
$('start').onclick = async () => {
  if (rol === 'speler' && !zetNaam($('naam2').value)) return fout('nieuwFout', 'Vul je naam in.');
  await geladen;
  if (!lijst.length) return fout('nieuwFout', 'De liedjes konden niet geladen worden. Controleer je internet.');
  fout('nieuwFout', '');
  schrijf('rewind.online', opzet);
  binnen({ code: Kamer.nieuweCode(), rol, leider: true, opzet });
};

/* ---------- in het spel ---------- */
let ben = null, net = null, motor = null, S = null, laatst = 0, tik = 0, slot = null;
const golven = Show.golven(document.querySelector('#podium .deksel'));
const speler = maakSpeler($('podium'), staat => {
  $('podium').classList.toggle('klikstart', staat === 'wacht');
  golven.speel(staat === 'speelt');
  if (!S) return;
  if (staat === 'klaar' && ben.leider && hoor()) motor.leider.geluidKlaar();
  if (staat === 'klaar' && !ben.leider && ben.rol === 'scherm' && S.fase === 'luister') net.stuur({ t: 'geluidKlaar', id: ik.id, r: S.ronde });
  if (staat === 'fout' && S.fase === 'luister') melding(!lijst.some(Muziek.kan) ? 'Op dit toestel staat nog geen muziek. Koppel ze bij Opties, Muziek.' : 'Dit liedje speelt niet op dit toestel. Tik op overslaan.');
}, id => lijst.find(l => l.youtubeId === id));

/* Welke liedjes kunnen gespeeld worden? Elk toestel vertelt de spelleider welke muziek het heeft.
   We spelen enkel wat klinkt op het toestel dat de muziek speelt, of op alle toestellen samen. */
const kort = l => l.youtubeId.slice(0, 5), kunnen = new Map(); // toestel -> { rol, set, t }
const mijnMuziek = () => lijst.filter(Muziek.kan).map(kort);
function hoorMuziek(m) {
  const k = kunnen.get(m.id) || {};
  Object.assign(k, { rol: m.rol, t: Date.now() });
  if (typeof m.kan === 'string') k.set = new Set(m.kan.match(/.{5}/g) || []);
  kunnen.set(m.id, k);
}
function speelbaar() {
  const iedereen = (motor?.S.opzet || ben.opzet).muziek === 'iedereen';
  const daar = [...kunnen.values()].filter(k => k.set && Date.now() - k.t < 25000 && (iedereen || k.rol === 'scherm'));
  const hier = iedereen || ben.rol === 'scherm' || !daar.length ? [new Set(mijnMuziek())] : [];
  const sets = [...hier, ...daar.map(k => k.set)].filter(s => s.size).sort((a, b) => b.size - a.size);
  if (!sets.length) return [];
  const samenIn = lijst.filter(l => Makers.telt(l) && sets.every(s => s.has(kort(l))));
  return samenIn.length ? samenIn : lijst.filter(l => sets[0].has(kort(l)));
}
async function wakker() { try { if (!slot && document.visibilityState === 'visible') { slot = await navigator.wakeLock?.request('screen'); if (slot) slot.onrelease = () => { slot = null; }; } } catch {} }
document.addEventListener('visibilitychange', () => { if (ben) { wakker(); if (document.visibilityState === 'visible') groet(true); } });
document.addEventListener('click', () => { if (ben) wakker(); });
const groet = (vraag, metMuziek = vraag) => {
  if (!ben || ben.leider) return;
  net?.stuur({ t: 'hoi', id: ik.id + (ben.rol === 'scherm' ? 's' : ''), naam: ik.naam, rol: ben.rol, vraag, ...(metMuziek && { kan: mijnMuziek().join('') }) });
};
function actie(m) {
  const b = { ...m, id: ik.id, r: S?.ronde };
  if (ben.leider) motor.doe(b); else net.stuur(b);
}
function melding(t) { $('net').textContent = t; $('net').hidden = !t; }

async function binnen(b) {
  ben = b;
  S = null;
  kunnen.clear();
  laatst = Date.now();
  $('deur').hidden = true;
  $('kamer').hidden = false;
  document.body.classList.toggle('tv', b.rol === 'scherm');
  document.body.classList.add('inspel');
  $('kopCode').textContent = Kamer.nette(b.code);
  $('kopTekst').textContent = 'Verbinden…';
  $('over').replaceChildren();
  $('laag').replaceChildren();
  $('stand').replaceChildren();
  $('stand')._stand = null;
  $('lijnen').replaceChildren();
  beeld = '';
  kleed();
  melding('');
  wakker();
  schrijf(BEWAAR, { code: b.code, rol: b.rol, leider: !!b.leider, t: Date.now() });
  history.replaceState(null, '', location.pathname + (samen ? '?soort=samen' : ''));
  await Promise.all([geladen, letters]);
  if (ben !== b) return;
  let nieuw;
  try {
    nieuw = await Kamer.verbinding(b.code, !!b.leider, m => {
      if (ben !== b) return;
      if (b.leider) {
        if (m.t === 'hoi') hoorMuziek(m);
        if (!motor) return;
        if (m.t === 'geluidKlaar' || m.t === 'schermSkip') return m.r === motor.S.ronde && motor.leider[m.t === 'schermSkip' ? 'skip' : 'geluidKlaar']();
        motor.doe(m);
        if (S?.fase === 'wachtzaal') teken(false, S); // er kan muziek bijgekomen zijn
        return;
      }
      if (S && m.v <= S.v) return;
      laatst = Date.now();
      ontvang(m);
    }, open => { if (open) groet(true); });
  } catch { return verlaat('Je browser kan geen veilige verbinding maken.'); }
  if (ben !== b) return nieuw.sluit();
  net = nieuw;
  if (b.leider) {
    const vorig = lees(BEWAAR + '.S', null);
    motor = Kamer.motor({
      code: b.code, opzet: b.opzet, liedjes: speelbaar, S: vorig?.code === b.code ? vorig : null, tempo: window.REWIND_TEMPO || 1,
      stuur: s => { net.stuur(s); schrijf(BEWAAR + '.S', motor ? motor.S : null); ontvang(s); },
    });
    if (b.rol === 'speler') motor.doe({ t: 'hoi', id: ik.id, naam: ik.naam, rol: 'speler' }); else motor.meld();
  } else groet(true);
  clearInterval(tik);
  let tel = 0;
  tik = setInterval(() => {
    if (b.leider) {
      if (b.rol === 'speler') motor.doe({ t: 'hoi', id: ik.id, naam: ik.naam, rol: 'speler' });
      return melding(net.open ? '' : 'Geen verbinding met internet. We proberen opnieuw…');
    }
    groet(!S, !S || ++tel % 4 === 0);
    const stil = Date.now() - laatst;
    if (!S && stil > 14000) return verlaat(net.open ? 'Geen spel gevonden met deze code. Kijk ze goed na.' : 'Verbinden lukt niet. Controleer je internet.');
    if (S) melding(stil > 13000 ? 'De spelleider is even weg. Even geduld…' : '');
  }, 5000);
}
function verlaat(tekst = '') {
  if (ben && !ben.leider && S) actie({ t: 'weg' });
  const n = net;
  setTimeout(() => n?.sluit(), 300);
  clearInterval(tik);
  motor?.stop();
  speler.stop();
  net = motor = S = ben = null;
  schrijf(BEWAAR, null);
  schrijf(BEWAAR + '.S', null);
  $('verder').hidden = true;
  document.body.classList.remove('tv', 'inspel');
  toonDeur('keuze');
  fout('deurFout', tekst);
}
$('weg').onclick = () => { if (confirm(ben?.leider ? 'Het spel stopt dan voor iedereen. Stoppen?' : 'Spel verlaten?')) verlaat(); };

/* speelt de muziek op dit toestel? */
const hoor = () => S.opzet.muziek === 'iedereen' || (ben.rol === 'scherm' ? true : ben.leider && !S.schermen);
const mij = () => S.spelers.find(s => s.id === ik.id);
const wie = id => S.spelers.find(s => s.id === id);
const ploegVan = id => S.ploegen.find(p => p.id === wie(id)?.ploeg);
const raad = () => S.opzet.soort === 'raad';

let vorigeFase = '', speelRonde = 0;
function ontvang(n) {
  const o = S;
  S = n;
  if (!ben || (ben.rol === 'speler' && !mij() && o)) groet(true);
  const nieuweFase = !o || o.fase !== S.fase || o.ronde !== S.ronde;
  if (nieuweFase) geluidBijFase(o);
  teken(nieuweFase, o);
}
function geluidBijFase(o) {
  const luid = hoor();
  if (S.fase === 'start') { golven.nieuw(); speler.stop(); golven.speel(false); if (luid) speler.klaarzetten(S.lied); }
  if (S.fase === 'luister') {
    if (luid) { if (speelRonde === S.ronde) speler.verder(); else { speelRonde = S.ronde; speler.speel(S.lied); } } else golven.speel(true);
  } else if (S.fase === 'onthul') { // klein stukje laten horen bij het antwoord
    if (luid) { if (speelRonde === S.ronde) { if (speler.staat !== 'speelt') speler.verder(); } else { speelRonde = S.ronde; speler.speel(S.lied); } }
  } else if (['wachtzaal', 'winst'].includes(S.fase)) { speler.stop(); golven.speel(false); } else { speler.pauze(); golven.speel(false); }
  const hard = ben.rol === 'scherm' || S.opzet.muziek === 'iedereen' || luid;
  if (o && hard) {
    if (S.fase === 'druk') klank.druk();
    if (S.fase === 'gevangen') klank.vang();
    if (S.fase === 'onthul' && !S.uitslag.skip) S.uitslag.goed ? klank.goed() : klank.mis();
    if (S.fase === 'winst') klank.win();
  }
}

/* ---------- tekenen ---------- */
let beeld = '', vlieger = null;
function teken(nieuweFase, o) {
  const tv = ben.rol === 'scherm', f = S.fase;
  document.body.dataset.fase = f;
  document.body.dataset.soort = S.opzet.soort;
  kleed(!['wachtzaal', 'winst'].includes(f), f === 'winst' ? S.ploegen.find(p => p.id === S.winnaar)?.kleur || '#FFC94D' : tv && f === 'wachtzaal' ? '#FFC94D' : '');
  const h = wie(S.houder), hp = h && ploegVan(h.id), beurt = !raad() && S.ploegen[S.beurt];
  $('podium').style.setProperty('--k', hp?.kleur || beurt?.kleur || '#7B5CFF');
  $('kopTekst').textContent = {
    wachtzaal: 'Wachtzaal', start: 'Ronde ' + S.ronde, luister: raad() ? 'Luister goed…' : `${beurt?.naam} is aan de beurt`, druk: '', micro: 'Vang de micro!', gevangen: '',
    rad: 'Het rad kiest', antwoord: h ? h.naam + ' antwoordt' : '', oordeel: 'Punt of niet?', onthul: 'Het antwoord', winst: '',
  }[f];
  if (tv && S.ronde && !['wachtzaal', 'winst'].includes(f)) $('kopTekst').textContent = 'Ronde ' + S.ronde;
  if (tv && !['wachtzaal', 'winst'].includes(f)) presenteer();
  $('podium').hidden = ['wachtzaal', 'winst'].includes(f);
  if (nieuweFase) {
    vlieger?.stop();
    vlieger = null;
    document.querySelector('.vluchtvak')?.remove();
    if (o && f === 'druk') Show.plons(h?.naam || '', 'drukte af!', hp?.kleur || '#FF5A4E');
    if (o && f === 'gevangen') Show.plons(h?.naam || '', S.micro.n ? 'pakte de micro af!' : 'houdt de micro!', hp?.kleur || '#7B5CFF');
    if (o && f === 'onthul' && S.uitslag.goed) Show.confetti();
    if (f === 'winst') Show.confetti(6000);
    const mijnP = mij()?.ploeg;
    if (o && f === 'onthul' && !S.uitslag.skip && mijnP === S.uitslag.ploeg) navigator.vibrate?.(S.uitslag.goed ? [60, 40, 60] : 250);
  }
  if (nieuweFase || beeld !== sleutel()) { beeld = sleutel(); podium(); (tv ? tvLaag : gsmLaag)(); }
  bijwerken();
  stand();
  lijnen(nieuweFase);
}
// alles waardoor de knoppen opnieuw getekend moeten worden (niet bij elk berichtje: dan zou je typwerk verdwijnen)
const sleutel = () => [S.fase, S.ronde, S.houder && S.fase !== 'micro' ? S.houder : '', S.rad?.i, mij()?.ploeg, S.fase === 'oordeel' && ik.id in S.stemmen, S.beurt, S.gok,
  S.fase === 'wachtzaal' ? JSON.stringify([S.spelers, S.schermen, S.opzet, ben.leider && motor ? speelbaar().length : '']) : ''].join('|');
const knop = (tekst, doe, klasse = '') => { const b = el('button', klasse, tekst); b.type = 'button'; b.onclick = doe; return b; };

/* Cas presenteert op het grote scherm: één zin per moment, en die blijft staan */
let gezegd = '', zin = '';
function eens(sleutel, ...keuzes) {
  if (gezegd !== sleutel) { gezegd = sleutel; zin = Cas.kies(keuzes); }
  return zin;
}
function presenteer() {
  const f = S.fase, n = wie(S.houder)?.naam || 'Iemand', t = S.ploegen[S.beurt]?.naam, k = f + S.ronde, over = S.skips.length;
  const actief = S.spelers.filter(s => s.aan && s.ploeg !== null).length, u = S.uitslag;
  const [humeur, tekst] = {
    start: () => ['presenteer', eens(k, 'Oren open!', 'Daar gaan we!', 'Klaar? Luister goed!')],
    luister: () => (over ? ['denk', `${over} van ${actief} willen overslaan`] : raad() ? ['luister', eens(k, 'Weet je het? Druk af!', 'Wie kent deze?', 'Snel op die rode knop!')] : ['luister', `${t}, waar hoort dit liedje?`]),
    druk: () => ['juich', `${n} drukte af!`], micro: () => ['juich', 'Pak die micro!'], gevangen: () => ['juich', `${n} heeft hem!`],
    rad: () => (S.rad ? ['denk', eens(k + 'x', 'Spannend…', 'Wat wordt het?')] : ['presenteer', `${n}, draai aan het rad!`]),
    antwoord: () => ['denk', S.opzet.antwoord === 'gsm' && S.rad?.i !== 3 ? `${n} kiest een antwoord…` : `${n}, laat maar horen!`],
    oordeel: () => ['denk', `Verdient ${n} het punt? Stem op je gsm!`],
    onthul: () => (u.skip ? ['oeps', eens(k, 'Niemand? Die zoeken we thuis op!', 'Oei, die was lastig.')] : u.goed ? ['juich', eens(k, 'Boem, juist!', 'Wat een oor!', 'Knap gedaan!')] : ['oeps', eens(k, 'Net niet!', 'Jammer!', 'Oei, volgende keer beter.')]),
  }[f]?.() || ['gewoon', ''];
  Cas.zet($('casTv'), humeur, tekst);
}

/* het podium: op tv groot, op de gsm klein */
function podium() {
  const over = $('over'), f = S.fase, uit = [];
  if (f === 'start') {
    const d = el('div', 'aftel');
    d.append(el('small', '', 'Ronde ' + S.ronde), el('b', '', raad() ? 'Luister goed' : `${S.ploegen[S.beurt].naam} speelt`));
    uit.push(d);
  }
  if (S.rad && ['luister', 'antwoord', 'oordeel', 'druk', 'gevangen'].includes(f)) {
    const v = VAKKEN[S.rad.i], c = el('p', 'opdracht', v.zin);
    c.style.setProperty('--k', v.kleur);
    uit.push(c);
  }
  if (f === 'antwoord') {
    const h = wie(S.houder), d = el('div', 'aanzet'), m = el('div', 'microfoto');
    m.innerHTML = Show.MICRO;
    d.append(m, el('b', '', h?.naam || ''), el('div', 'tijdbalk'));
    d.lastChild.style.setProperty('--duur', S.duur + 's');
    uit.push(d);
  }
  if (f === 'rad') {
    const r = el('div', 'radvak groot'), s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.classList.add('kleurrad');
    Show.tekenRad(s);
    r.append(s);
    uit.push(r);
    if (S.rad) requestAnimationFrame(() => requestAnimationFrame(() => { s.style.transform = `rotate(${1800 + 360 - (S.rad.i * 90 + 45) + S.rad.extra}deg)`; }));
    if (S.rad) setTimeout(() => {
      if (!S || S.fase !== 'rad' || !r.isConnected) return;
      const v = VAKKEN[S.rad.i], c = el('p', 'opdracht groot', v.zin);
      c.style.setProperty('--k', v.kleur);
      over.append(c);
      if (hoor()) klank.rad();
    }, 3300 * (window.REWIND_TEMPO || 1));
  }
  if (['oordeel', 'onthul'].includes(f)) {
    const d = el('div', 'omdraai');
    d.append(Show.flipKaart(S.antwoord));
    uit.push(d);
  }
  over.replaceChildren(...uit);
  if (f === 'micro' && !document.querySelector('.vluchtvak')) {
    const v = el('div', 'vluchtvak');
    v.append(el('p', 'vluchttekst'));
    document.body.append(v);
    const magVangen = ben.rol === 'speler' && mij()?.ploeg != null;
    let vorige = 0;
    vlieger = Show.vlucht(v, magVangen ? () => {
      if (Date.now() - vorige < 220 || S.houder === ik.id) return;
      vorige = Date.now();
      actie({ t: 'vang' });
    } : null);
  }
}
/* dingen die tijdens een fase wijzigen */
function bijwerken() {
  if (S.fase === 'micro' && vlieger) {
    const h = wie(S.houder), v = document.querySelector('.vluchtvak'), t = v.querySelector('p');
    v.style.setProperty('--k', ploegVan(S.houder)?.kleur || '#fff');
    const tekst = S.houder === ik.id && ben.rol === 'speler' ? 'Jij hebt hem! Hou vol…' : `${h?.naam} heeft hem. Pak hem af!`;
    if (t.textContent !== tekst) { t.textContent = tekst; t.classList.remove('nieuw'); void t.offsetWidth; t.classList.add('nieuw'); vlieger.stoot(); }
  }
  const actief = S.spelers.filter(s => s.aan && s.ploeg !== null);
  const sk = $('laag').querySelector('.skip');
  if (sk) {
    const al = S.skips.includes(ik.id);
    sk.textContent = al ? `Gestemd om over te slaan (${S.skips.length}/${actief.length})` : `Overslaan${S.skips.length ? ` (${S.skips.length}/${actief.length})` : ''}`;
    sk.disabled = al;
  }
  const st = document.querySelector('.stemteller');
  if (st) st.textContent = `${Object.keys(S.stemmen).length} ${Object.keys(S.stemmen).length === 1 ? 'stem' : 'stemmen'}`;
}

function spelerslijst(vak) {
  const d = el('div', 'gasten');
  if (S.opzet.teams) {
    for (const p of S.ploegen) {
      const b = el('div', 'team');
      b.style.setProperty('--k', p.kleur);
      b.append(el('b', '', p.naam));
      const l = S.spelers.filter(s => s.ploeg === p.id);
      b.append(el('span', '', l.length ? l.map(s => s.naam).join(', ') : 'Nog niemand'));
      if (ben.rol === 'speler' && mij()?.ploeg !== p.id) b.append(knop('Kies', () => actie({ t: 'ploeg', p: p.id }), 'klein'));
      d.append(b);
    }
  } else for (const s of S.spelers) {
    const c = el('span', 'gast' + (s.aan ? '' : ' offline'), s.naam);
    c.style.setProperty('--k', ploegVan(s.id)?.kleur || '#fff');
    d.append(c);
  }
  vak.append(d);
}
function uitnodiging(groot) {
  const link = location.origin + location.pathname + '?code=' + Kamer.nette(S.code), d = el('div', 'uitnodiging');
  const q = el('div', 'qr');
  const c = qrcode(0, 'M');
  c.addData(link);
  c.make();
  q.innerHTML = c.createSvgTag({ cellSize: 4, margin: 8, scalable: true });
  const t = el('div');
  t.append(el('small', '', groot ? 'Of open Rewind, kies Speel online en typ' : 'Geef deze code door'), el('b', 'spelcode', Kamer.nette(S.code)));
  if (!groot && navigator.share) t.append(knop('Deel de link', () => navigator.share({ title: 'Rewind', text: `Speel mee met Rewind! Code ${Kamer.nette(S.code)}`, url: link }).catch(() => {}), 'klein'));
  d.append(q, t);
  return d;
}
function instellingRegel() {
  const o = S.opzet, d = [o.soort === 'raad' ? 'Raad & zing' : 'Tijdlijn'];
  if (raad()) d.push(o.volgorde === 'eerst' ? 'eerst afdrukken' : 'eerst het rad', o.antwoord === 'gsm' ? 'antwoorden op je gsm' : 'luidop antwoorden');
  d.push(`tot ${o.doel} ${raad() ? 'punten' : 'kaarten'}`, o.themas.length ? o.themas.map(Themas.naam).join(', ') : 'alle thema\'s');
  return el('p', 'klein-tekst midden', d.join(' · '));
}
const leiderKnoppen = vak => {
  if (!ben.leider) return;
  if (S.fase === 'wachtzaal') {
    const n = S.spelers.filter(s => s.aan).length;
    const b = knop(n ? 'Start het spel' : 'Wachten op spelers…', () => motor.leider.begin(), 'primair groot');
    const m = speelbaar().length;
    b.disabled = !n || !m;
    vak.append(b);
    const t = el('p', 'klein-tekst midden', m ? `${m} ${m === 1 ? 'liedje' : 'liedjes'} met muziek` : 'Er is nog geen muziek op het toestel dat de liedjes speelt. ');
    if (!m) { const a = el('a', '', 'Muziek koppelen'); a.href = './#muziek'; t.append(a); }
    vak.append(t);
  } else if (S.fase === 'luister') vak.append(knop('Meteen naar het antwoord', () => motor.leider.skip(), 'klein'));
};

function gsmLaag() {
  const v = $('laag'), f = S.fase, uit = document.createDocumentFragment(), p = mij()?.ploeg, houder = S.houder === ik.id;
  if (f === 'wachtzaal') {
    if (!S.schermen || ben.leider) uit.append(uitnodiging(false));
    spelerslijst(uit);
    uit.append(instellingRegel());
    if (ben.leider) leiderKnoppen(uit); else uit.append(el('p', 'wachttekst', 'Je bent erbij! Wachten tot het spel start…'));
  } else if (p == null && S.opzet.teams) {
    uit.append(el('p', 'vraagtekst', 'Bij welk team hoor je?'));
    spelerslijst(uit);
  } else if (f === 'luister') {
    if (raad()) uit.append(Show.rodeKnop('Ik weet het!', () => actie({ t: 'druk' })));
    else if (S.ploegen[S.beurt]?.id === p) uit.append(legLijn());
    else uit.append(el('p', 'wachttekst', `${S.ploegen[S.beurt]?.naam} zoekt de juiste plek…`));
    uit.append(knop('Overslaan', () => actie({ t: 'skip' }), 'klein skip'));
    leiderKnoppen(uit);
  } else if (f === 'rad') {
    if (houder && !S.rad) uit.append(knop('Draai aan het rad', () => actie({ t: 'draai' }), 'primair groot'));
    else if (!S.rad) uit.append(el('p', 'wachttekst', `${wie(S.houder)?.naam || 'Iemand'} mag draaien`));
  } else if (f === 'antwoord') {
    uit.append(houder ? antwoordVak() : el('p', 'wachttekst', S.opzet.antwoord === 'gsm' && S.rad.i !== 3 ? `${wie(S.houder)?.naam} kiest een antwoord…` : `Luister naar ${wie(S.houder)?.naam}`));
  } else if (f === 'oordeel') {
    if (S.gok) uit.append(gokRegel());
    const andere = S.spelers.some(s => s.aan && s.ploeg != null && s.ploeg !== wie(S.houder)?.ploeg);
    if (p === wie(S.houder)?.ploeg && andere) uit.append(el('p', 'wachttekst', 'De anderen beslissen…'));
    else if (ik.id in S.stemmen) uit.append(el('p', 'wachttekst', 'Je stem is binnen'));
    else {
      uit.append(el('p', 'vraagtekst midden', `Verdient ${wie(S.houder)?.naam} het punt?`));
      const r = el('div', 'oordeel');
      r.append(knop('Nee', () => actie({ t: 'stem', x: false })), knop('Ja, punt!', () => actie({ t: 'stem', x: true }), 'primair'));
      uit.append(r);
    }
    uit.append(el('p', 'stemteller klein-tekst midden'));
  } else if (f === 'onthul') {
    uit.append(uitslagRegel());
    uit.append(knop(S.winnaar !== null ? 'Naar de winnaar' : 'Volgende ronde', () => actie({ t: 'volgende' }), 'primair groot'));
  } else if (f === 'winst') winst(uit);
  v.replaceChildren(uit);
  if (f === 'antwoord') v.querySelector('input')?.focus();
}
function gokRegel() {
  const d = el('p', 'gok midden', 'Antwoord: ');
  d.append(el('b', '', S.gok));
  return d;
}
function uitslagRegel() {
  const u = S.uitslag, p = S.ploegen.find(x => x.id === u.ploeg);
  const d = el('div', 'uitslagvak');
  if (u.skip) d.append(el('p', 'uitslagje', 'Overgeslagen'));
  else {
    d.append(el('p', 'uitslagje ' + (u.goed ? 'goed' : 'mis'), u.goed ? `Juist! ${raad() ? `+1 voor ${p?.naam}` : `De kaart is van ${p?.naam}`}` : u.reden || 'Net niet!'));
    if (S.gok && raad()) d.append(gokRegel());
  }
  return d;
}
function antwoordVak() {
  if (S.opzet.antwoord !== 'gsm' || S.rad.i === 3) {
    const d = el('div', 'stapel');
    d.append(el('p', 'vraagtekst midden', S.rad.i === 3 ? 'Zing of neurie een stukje!' : 'Zeg het luidop!'), knop(S.rad.i === 3 ? 'Gezongen!' : 'Ik heb het gezegd', () => actie({ t: 'antwoord' }), 'primair groot'));
    return d;
  }
  if (S.rad.i === 2) {
    const d = el('div', 'kleurknoppen');
    for (const [x, t, k] of [['solo', 'Solo', '#5B9DFF'], ['groep', 'Groep', '#35C274']]) {
      const b = knop(t, () => actie({ t: 'antwoord', x }), 'reus');
      b.style.setProperty('--k', k);
      d.append(b);
    }
    return d;
  }
  const f = el('form', 'stapel'), i = el('input');
  i.placeholder = S.rad.i === 0 ? 'Typ de titel' : 'Typ de artiest';
  i.setAttribute('aria-label', i.placeholder);
  i.maxLength = 60;
  i.autocomplete = 'off';
  i.spellcheck = false;
  const b = el('button', 'primair groot', 'Dit is mijn antwoord');
  f.append(i, b);
  f.onsubmit = e => { e.preventDefault(); if (!i.value.trim()) return i.focus(); b.disabled = true; actie({ t: 'antwoord', x: i.value }); };
  return f;
}
function legLijn() {
  const d = el('div', 'stapel'), l = el('div', 'tijdlijn kies'), k = S.ploegen[S.beurt].kaarten;
  const b = knop('Kies een plek', () => { if (plek !== null) { b.disabled = true; actie({ t: 'leg', x: plek }); } }, 'primair groot');
  let plek = null;
  b.disabled = true;
  for (let i = 0; i <= k.length; i++) {
    const g = knop('+', () => {
      plek = i;
      l.querySelectorAll('.gat').forEach(x => x.setAttribute('aria-pressed', String(x === g)));
      b.disabled = false;
      b.textContent = waar + ': leg neer';
      actie({ t: 'plek', x: i });
    }, 'gat');
    const v = k[i - 1]?.jaar, n = k[i]?.jaar, waar = !v ? `Voor ${n}` : !n ? `Na ${v}` : v === n ? `In ${v}` : `Tussen ${v} en ${n}`;
    g.setAttribute('aria-label', waar);
    g.setAttribute('aria-pressed', 'false');
    l.append(g);
    if (i < k.length) l.append(Show.kaartje(k[i]));
  }
  d.append(el('p', 'vraagtekst', 'Waar hoort dit liedje?'), l, b);
  return d;
}
function winst(uit) {
  const p = S.ploegen.find(x => x.id === S.winnaar), d = el('div', 'winnaar');
  d.style.setProperty('--k', p?.kleur || '#fff');
  const c = el('div');
  Cas.zet(c, 'juich');
  d.append(c, el('h2', '', p?.naam || ''), el('p', 'sub', 'wint! Proficiat!'));
  uit.append(d);
  if (ben.leider) uit.append(knop('Nog een keer', () => motor.leider.opnieuw(), 'primair groot'));
  else uit.append(el('p', 'wachttekst', 'De spelleider kan een nieuw spel starten'));
}

function tvLaag() {
  const v = $('laag'), f = S.fase, uit = document.createDocumentFragment();
  if (f === 'wachtzaal') {
    const zaal = el('div', 'tvlobby'), c = el('div'), n = S.spelers.length;
    Cas.zet(c, n ? 'juich' : 'hoi', n ? `Welkom ${S.spelers.at(-1).naam}!` : 'Pak je gsm en scan de code!');
    zaal.append(c, uitnodiging(true));
    uit.append(zaal);
    spelerslijst(uit);
    uit.append(instellingRegel());
    leiderKnoppen(uit);
    if (document.fullscreenEnabled && !document.fullscreenElement) uit.append(knop('Volledig scherm', () => document.documentElement.requestFullscreen().catch(() => {}), 'klein'));
  } else if (f === 'luister') {
    uit.append(knop('Overslaan', () => (ben.leider ? motor.leider.skip() : net.stuur({ t: 'schermSkip', id: ik.id, r: S.ronde })), 'klein'));
  }
  if (f === 'oordeel') { if (S.gok) uit.append(gokRegel()); uit.append(el('p', 'stemteller klein-tekst midden')); }
  else if (f === 'onthul') uit.append(uitslagRegel(), ...(ben.leider ? [knop('Volgende', () => motor.leider.volgende(), 'klein')] : []));
  else if (f === 'winst') winst(uit);
  v.replaceChildren(uit);
}

function stand() {
  $('zij').hidden = S.fase === 'wachtzaal' || (ben.rol !== 'scherm' && !['onthul', 'winst', 'luister'].includes(S.fase));
  if (S.fase === 'wachtzaal') { $('stand').replaceChildren(); $('stand')._stand = null; return; }
  // de nieuwe punten pas tonen nadat de kaart is omgedraaid
  const doe = () => S && Show.klassement($('stand'), S.ploegen.map((p, i) => ({
    id: p.id, naam: p.naam, kleur: p.kleur, score: raad() ? p.punten : p.kaarten.length, doel: S.opzet.doel, nu: !raad() && i === S.beurt,
    weg: !S.spelers.some(s => s.ploeg === p.id && s.aan),
  })));
  clearTimeout(stand.t);
  if (S.fase === 'onthul' && stand.r !== S.ronde) { stand.t = setTimeout(() => { stand.r = S?.ronde; doe(); }, $('stand')._stand ? 1400 : 0); } else doe();
}

/* de tijdlijnen op het grote scherm, met de kaart die naar haar plek vliegt */
let lijnKey = '';
function lijnen(nieuweFase) {
  const v = $('lijnen'), f = S.fase, tv = ben.rol === 'scherm';
  v.hidden = raad() || f === 'wachtzaal' || (!tv && !(f === 'onthul' && S.uitslag.plek != null) && f !== 'winst');
  if (v.hidden) { lijnKey = ''; return; }
  const key = [f === 'start' || f === 'luister' ? 'l' : f, S.ronde, S.plek].join('|');
  if (key === lijnKey) return;
  lijnKey = key;
  const u = f === 'onthul' ? S.uitslag : null;
  const toon = tv ? S.ploegen : S.ploegen.filter(p => p.id === (f === 'winst' ? S.winnaar : u?.ploeg));
  v.replaceChildren(...toon.map(p => {
    const rij = el('div', 'lijnrij' + (p === S.ploegen[S.beurt] ? ' nu' : '')), l = el('div', 'tijdlijn'), k = [...p.kaarten];
    rij.style.setProperty('--k', p.kleur);
    const hier = p === S.ploegen[S.beurt], delen = k.map(x => Show.kaartje(x));
    if (hier && f === 'luister' && S.plek !== null) { // dichte kaart zweeft op de gekozen plek
      const d = el('div', 'kaartje zweeft');
      d.innerHTML = kaartVoor(Muziek.code(S.lied.id), S.lied.maker, { kleur: S.lied.kleur });
      delen.splice(S.plek, 0, d);
    }
    if (hier && u?.plek != null) {
      const { id, ...kaart } = S.antwoord, d = el('div', 'kaartje landt ' + (u.goed ? 'juist' : 'fout'));
      const fl = Show.flipKaart(S.antwoord);
      d.append(fl);
      u.goed ? delen.splice(u.plek, 1, d) : delen.splice(u.plek, 0, d);
    }
    l.append(...delen);
    rij.append(el('b', 'stip', p.naam), l);
    requestAnimationFrame(() => { const z = l.querySelector('.zweeft, .landt'); if (z) l.scrollTo({ left: z.offsetLeft - l.clientWidth / 2 + z.clientWidth / 2, behavior: nieuweFase ? 'auto' : 'smooth' }); else if (hier) l.scrollLeft = 0; });
    return rij;
  }));
}
window.RewindOnline = { get S() { return S; }, get motor() { return motor; }, get speler() { return speler; } };
if (uitLink.length === 6 && ik.naam) $('naam').focus({ preventScroll: true });
})();
