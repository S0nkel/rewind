'use strict';
const $ = id => document.getElementById(id);
const SLEUTEL = 'rewind.concept', BASIS = 'rewind.basis';
let lijst = [], online = [], bewerkId = null, geladen = false;
let pakket = [], pakketStand = { aan: true, weg: [] }, pakketOnline = { aan: true, weg: [] }; // het startpakket met bekende liedjes
let deel = 'kaarten', thema = '', eigenThemas = [], gekozen = null; // open pagina, open thema, zelfgemaakte thema's, keuze in het formulier (null = Rewind raadt)
try { eigenThemas = JSON.parse(localStorage.getItem('rewind.themas')) || []; } catch {}

const I = d => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
const ICOON = {
  noot: I('M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'), film: I('M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM10 9l5 3-5 3z'),
  slot: I('M7 11V8a5 5 0 0 1 10 0v3M6 11h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1zM12 15v2'), open: I('M7 11V8a5 5 0 0 1 9.600-2M6 11h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1zM12 15v2'),
  speel: I('M7 4.5l12 7.5-12 7.5z'), wijzig: I('M4 20l1-5L16 4l4 4L9 19zM14 6l4 4'), beeld: I('M12 4v11M7 11l5 5 5-5M5 20h14'), uit: I('M9 6h12M9 12h7M3 6h.01M3 12h.01M3 18h.01M9 18h4M17 18h5'),
  weg: I('M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5'), print: I('M7 9V3h10v6M7 17H4a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-3M7 14h10v7H7z'),
};
const maak = (tag, klasse = '', tekst = '') => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (tekst !== '') e.textContent = tekst; return e; };

/* pagina's: overzicht, één thema, afdrukken, online zetten. Het adres (#...) volgt mee, zo werkt de terugknop. */
let kwamVan = 'kaarten';
function toonDeel(naam, id = '') {
  if (naam === 'delen' && !Slot.isOpen()) return magDit(() => toonDeel('delen'));
  if (naam === 'print' && deel !== 'print') kwamVan = deel === 'thema' ? 'thema' : 'kaarten';
  deel = naam;
  if (naam === 'thema') thema = id; else if (naam !== 'print') thema = '';
  const adres = naam === 'kaarten' ? '' : '#' + naam + (naam === 'thema' ? '/' + encodeURIComponent(id) : '');
  if (location.hash !== adres) history.pushState({ binnen: true }, '', location.pathname + location.search + adres);
  for (const d of ['kaarten', 'thema', 'print', 'delen']) $('deel-' + d).hidden = d !== naam;
  if (geladen) teken();
  window.scrollTo(0, 0);
}
function volgAdres() {
  const [naam, id] = location.hash.slice(1).split('/');
  document.querySelectorAll('dialog[open]').forEach(d => d.close());
  if (naam === 'thema' && id) return toonDeel('thema', decodeURIComponent(id));
  if (naam === 'delen' && !Slot.isOpen()) { toonDeel('kaarten'); return magDit(() => toonDeel('delen')); }
  toonDeel(['print', 'delen'].includes(naam) && (naam !== 'delen' || Slot.isOpen()) ? naam : 'kaarten');
}
window.addEventListener('popstate', volgAdres);
document.querySelectorAll('[data-deel]').forEach(b => { b.onclick = () => toonDeel(b.dataset.deel); });
$('naarDelen').onclick = () => toonDeel('delen');
$('printTerug').onclick = () => { if (!history.state?.binnen) location.href = './'; else kwamVan === 'thema' && thema ? toonDeel('thema', thema) : toonDeel('kaarten'); };

/* ---------- blad van onderaan ---------- */
function toonBlad(...inhoud) { stopTest(); $('bladInhoud').replaceChildren(...inhoud); if (!$('blad').open) $('blad').showModal(); $('blad').scrollTop = 0; }
const sluitBlad = () => $('blad').open && $('blad').close();
$('blad').querySelector('.sluit').onclick = sluitBlad;
for (const d of [$('blad'), $('maker')]) d.addEventListener('click', e => { // naast het blad tikken sluit het
  const k = d.getBoundingClientRect();
  if (e.target === d && (e.clientY < k.top || e.clientY > k.bottom || e.clientX < k.left || e.clientX > k.right) && d.id === 'blad') d.close();
});
$('blad').addEventListener('close', () => { if ($('blad').open) return; stopTest(); $('bladInhoud').replaceChildren(); }); // komt er meteen een nieuw blad, laat dat dan staan
const bladTitel = t => { const h = maak('h2', '', t); h.id = 'bladTitel'; return h; };
let toastTijd = 0;
function toast(tekst) { $('toast').textContent = tekst; $('toast').hidden = false; clearTimeout(toastTijd); toastTijd = setTimeout(() => { $('toast').hidden = true; }, 3200); }
function rij(icoon, tekst, doe, opt = {}) {
  const b = maak('button', opt.klasse || '');
  b.type = 'button';
  b.innerHTML = icoon;
  const t = maak('span', '', tekst);
  if (opt.klein) t.append(maak('small', '', opt.klein));
  b.append(t);
  if (opt.slot && !Slot.isOpen()) { const s = maak('i', 'slotje'); s.innerHTML = ICOON.slot; b.append(s); }
  b.onclick = () => (opt.slot ? magDit(doe) : doe());
  return b;
}
const menulijst = (...rijen) => { const n = maak('div', 'menulijst'); n.append(...rijen.filter(Boolean)); return n; };

/* ---------- slot: kijken en afdrukken mag iedereen, aanpassen enkel met het wachtwoord ---------- */
function tekenSlot() {
  $('slotKnop').innerHTML = Slot.isOpen() ? ICOON.open : ICOON.slot;
  $('slotKnop').setAttribute('aria-label', Slot.isOpen() ? 'Aanpassen vergrendelen' : 'Aanpassen ontgrendelen');
  $('slotKnop').setAttribute('aria-pressed', String(Slot.isOpen()));
  toonStand();
}
function magDit(doe) {
  if (Slot.isOpen()) return doe();
  const f = maak('form', 'slotform'), cas = maak('div', 'casvak'), inp = maak('input'), fout = maak('p', 'fout'), ok = maak('button', 'primair groot', 'Ontgrendel');
  cas.innerHTML = Cas.svg('denk');
  inp.type = 'password'; inp.id = 'slotWoord'; inp.placeholder = 'Wachtwoord'; inp.autocomplete = 'current-password'; inp.setAttribute('aria-label', 'Wachtwoord');
  fout.hidden = true; fout.setAttribute('role', 'alert');
  f.append(cas, bladTitel('Even het wachtwoord'), maak('p', 'klein-tekst', 'Bekijken en afdrukken mag iedereen. Liedjes aanpassen kan enkel met het wachtwoord. Dit toestel onthoudt het.'), inp, fout, ok);
  f.onsubmit = async e => {
    e.preventDefault();
    ok.disabled = true;
    const goed = await Slot.probeer(inp.value).catch(() => false);
    ok.disabled = false;
    if (!goed) { fout.textContent = 'Dat is niet het juiste wachtwoord.'; fout.hidden = false; inp.select(); return; }
    sluitBlad(); tekenSlot(); doe();
  };
  toonBlad(f);
  inp.focus();
}
$('slotKnop').onclick = () => { if (!Slot.isOpen()) return magDit(() => toast('Je kan nu alles aanpassen.')); Slot.dicht(); tekenSlot(); toast('Aanpassen is vergrendeld.'); };
function maker(open) { if (open) { if (!$('maker').open) $('maker').showModal(); $('maker').scrollTop = 0; } else if ($('maker').open) $('maker').close(); }

function youtubeId(invoer) {
  const s = invoer.trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  try {
    const u = new URL(/^https?:\/\//.test(s) ? s : 'https://' + s);
    const host = u.hostname.replace(/^(www|m|music)\./, '');
    let id = null;
    if (host === 'youtu.be') id = u.pathname.split('/')[1];
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      id = u.searchParams.get('v') || /^\/(?:embed|shorts|live)\/([^/]+)/.exec(u.pathname)?.[1];
    }
    return /^[\w-]{11}$/.test(id || '') ? id : null;
  } catch { return null; }
}

const code = l => `rewind:yt:${l.youtubeId}:${Number(l.startseconde) || 0}`;
const rug = (l, o) => achterkant({ artiest: l.artiest, titel: l.titel, jaar: l.jaar, groep: l.soloOfGroep === 'groep' }, o);
const gelijk = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// ook muziek bij het startpakket, en een bestand dat je door een ander verving
const teUploaden = () => alles().filter(l => Muziek.heeft(l.youtubeId) && (!l.muziek || Muziek.info.get(l.youtubeId).nieuw));
const merkMuziek = () => { pakket = pakket.map(({ muziek, ...l }) => (pakketStand.muziek[l.youtubeId] ? { ...l, muziek: pakketStand.muziek[l.youtubeId] } : l)); };

// Kaarten staan eerst op dit toestel (localStorage) tot je ze online zet.
function bewaarConcept() {
  try {
    gelijk(lijst, online) ? localStorage.removeItem(SLEUTEL) : localStorage.setItem(SLEUTEL, JSON.stringify(lijst));
    localStorage.setItem(BASIS, JSON.stringify(online.map(l => l.youtubeId)));
  } catch {}
  $('weg').hidden = gelijk(lijst, online);
  toonStand();
}
function toonStand() {
  const nieuw = lijst.filter(l => !online.some(o => gelijk(o, l))).length;
  const weg = online.filter(o => !lijst.some(l => l.youtubeId === o.youtubeId)).length, muziek = teUploaden().length;
  const wissel = pakketStand.aan !== pakketOnline.aan ? `startpakket ${pakketStand.aan ? 'aan' : 'uit'}` : !gelijk(pakketStand, pakketOnline) && 'startpakket aangepast';
  const delen = [wissel, nieuw && `${nieuw} nieuwe of gewijzigde ${nieuw === 1 ? 'kaart' : 'kaarten'}`, weg && `${weg} verwijderd`, muziek && `${muziek} met muziek`].filter(Boolean);
  $('stand').textContent = delen.length ? `Klaar om online te zetten: ${delen.join(', ')}.` : 'Alles staat online. Elke gsm met Rewind ziet dezelfde kaarten.';
  $('online').hidden = !delen.length;
  $('openstaand').hidden = !delen.length || !Slot.isOpen();
  $('tokenVeld').hidden = GitHub.heeftSleutel();
  $('wwVeld').hidden = !muziek;
  $('vergeet').hidden = !GitHub.heeftSleutel();
}
function vrijId() {
  const hoogste = Math.max(0, ...lijst.map(l => Number(l.id)), ...online.map(l => Number(l.id)));
  return String(hoogste + 1).padStart(4, '0');
}
/* ---------- formulier met voorbeeld ---------- */
function toonVoorbeeld() {
  const jaar = Number($('jaar').value);
  const l = {
    youtubeId: youtubeId($('link').value) || 'mdm3amYnkFc', startseconde: Math.max(0, Math.floor(Number($('startseconde').value) || 0)),
    artiest: $('artiest').value.trim() || 'Artiest', titel: $('titel').value.trim() || 'Titel',
    jaar: jaar >= 1000 && jaar <= 9999 ? jaar : new Date().getFullYear(), soloOfGroep: $('soloOfGroep').value,
  };
  $('vbVoor').innerHTML = voorkant(code(l));
  $('vbAchter').innerHTML = rug(l);
}
$('form').oninput = () => { toonVoorbeeld(); if (!gekozen) tekenKeuze(); };
function leeg() {
  bewerkId = gekozen = null;
  $('form').reset();
  $('kop').textContent = 'Nieuw liedje';
  $('meerVelden').open = false;
  maker(false);
  $('fout').hidden = true;
  ingevuld = '';
  toonVoorbeeld();
  tekenKeuze();
}
function bewerk(l) {
  bewerkId = l.id;
  $('link').value = 'https://youtu.be/' + l.youtubeId;
  for (const k of ['titel', 'artiest', 'jaar', 'soloOfGroep', 'startseconde']) $(k).value = l[k];
  gekozen = Array.isArray(l.themas) ? [...l.themas] : null;
  tekenKeuze();
  $('kop').textContent = 'Liedje wijzigen';
  $('fout').hidden = true;
  toonVoorbeeld();
  maker(true);
}
function meld(tekst) { $('fout').textContent = tekst; $('fout').hidden = false; }
$('sluitMaker').onclick = leeg;
$('maker').addEventListener('cancel', e => { e.preventDefault(); leeg(); });
const nieuwLied = () => magDit(() => { leeg(); maker(true); $('link').focus({ preventScroll: true }); });
$('nieuweKaart').onclick = $('themaKaart').onclick = nieuwLied;
$('plak').hidden = !navigator.clipboard?.readText;
$('plak').onclick = async () => {
  try { $('link').value = (await navigator.clipboard.readText()).trim(); $('link').dispatchEvent(new Event('input', { bubbles: true })); } catch { $('link').focus(); }
};
$('form').onsubmit = async e => {
  e.preventDefault();
  if (!geladen) return meld('De kaarten zijn niet geladen. Herlaad de pagina voor je iets toevoegt.');
  const id = youtubeId($('link').value);
  const titel = $('titel').value.trim(), artiest = $('artiest').value.trim();
  const jaar = Number($('jaar').value), start = Number($('startseconde').value || 0), bestand = $('bestand').files[0];
  if (!id) return meld('Dat lijkt geen geldige YouTube-link.');
  if (!titel || !artiest) return meld('Vul artiest en titel in.');
  if (!Number.isInteger(jaar) || jaar < 1000 || jaar > 2100) return meld('Vul een geldig jaartal in.');
  if (!Number.isInteger(start) || start < 0 || start > 99999) return meld('De startseconde moet 0 of meer zijn.');
  const oud = alles().find(l => l.id === bewerkId), eigen = oud && !oud.pakket;
  if (alles().some(l => l !== oud && l.youtubeId === id && l.id !== oud?.id)) return meld('Er is al een kaart met deze video.');
  const dubbel = alles().find(l => l.id !== oud?.id && l.titel.toLowerCase() === titel.toLowerCase() && l.artiest.toLowerCase() === artiest.toLowerCase());
  if (dubbel && !confirm(`Er is al een kaart van ${dubbel.titel}. Toch bewaren?`)) return;
  const nieuw = { id: eigen ? oud.id : vrijId(), youtubeId: id, startseconde: start, artiest, titel, jaar, soloOfGroep: $('soloOfGroep').value };
  const th = keuze();
  if (gekozen && !zelfde(th, Themas.raad(nieuw))) nieuw.themas = th;
  if (oud?.muziek && oud.youtubeId === id && !bestand) nieuw.muziek = oud.muziek;
  // andere video, zelfde liedje: je eigen muziek verhuist mee
  if (oud && oud.youtubeId !== id && !bestand) await Muziek.verhuis(oud.youtubeId, id).catch(() => {});
  if (bestand) {
    if (bestand.size > 40e6) return meld('Dit muziekbestand is te groot. Kies een mp3 of m4a van minder dan 40 MB.');
    try { await Muziek.bewaarBestand(id, bestand); } catch { return meld('Het muziekbestand kon niet bewaard worden. Is er nog vrije ruimte?'); }
  }
  if (eigen) lijst = lijst.map(l => (l.id === oud.id ? nieuw : l)); else lijst.push(nieuw);
  if (oud?.pakket && oud.youtubeId !== id) haalUitPakket(oud); // een liedje uit het startpakket wordt zo een kaart van jezelf
  leeg(); bewaarConcept(); teken();
  toast(oud ? 'Aangepast.' : `${titel} is toegevoegd.`);
};

/* ---------- thema's ---------- */
const zelfde = (a, b) => a.length === b.length && a.every(x => b.includes(x));
const zonderJaar = t => t !== 'oldies' && !/^\d0s$/.test(t); // decennia volgen vanzelf uit het jaartal
const themasVan = l => Themas.van(l).filter(zonderJaar);
const VASTE = ['kerst', 'film', 'pop', 'rock', 'dance', 'hiphop', 'soul', 'nl'];
const themaIds = () => [...new Set(['kerst', ...eigenThemas, ...lijst.flatMap(themasVan), ...VASTE])];
function zetThemas(l, t) {
  const n = { ...l };
  zelfde(t, Themas.raad(l)) ? delete n.themas : n.themas = t;
  return n;
}
const vastThema = () => deel === 'thema' && !!thema && !['alles', 'eigen'].includes(thema) && zonderJaar(thema); // een open thema waar je zelf liedjes in kan zetten
const keuze = () => gekozen || (vastThema() && !bewerkId
  ? (gekozen = [...new Set([...Themas.raad({ titel: $('titel').value, artiest: $('artiest').value }), thema])]) : Themas.raad({ titel: $('titel').value, artiest: $('artiest').value }));
function themaKnop(id, aantal, aan, doe) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'thema';
  b.setAttribute('aria-pressed', String(aan));
  b.textContent = Themas.naam(id);
  if (aantal !== null) { const s = document.createElement('small'); s.textContent = aantal; b.append(s); }
  b.onclick = doe;
  return b;
}
function tekenKeuze() {
  const leegForm = !$('titel').value && !$('artiest').value;
  const nu = gekozen || (leegForm ? [] : Themas.raad({ titel: $('titel').value, artiest: $('artiest').value }));
  const aan = !gekozen && !bewerkId && vastThema() ? [...new Set([...nu, thema])] : nu;
  $('themaUitleg').textContent = gekozen ? 'Zelf gekozen' : 'Rewind kiest ze zelf. Tik om te wijzigen.';
  $('themaVak').replaceChildren(...themaIds().map(id => themaKnop(id, null, aan.includes(id), () => {
    gekozen = aan.includes(id) ? aan.filter(x => x !== id) : [...aan, id];
    tekenKeuze();
  })));
}
const alles = () => lijst.concat(pakketStand.aan ? pakket.filter(p => !pakketStand.weg.includes(p.youtubeId) && !lijst.some(l => l.youtubeId === p.youtubeId)) : []);
const inThema = id => (id === 'alles' ? alles() : id === 'eigen' ? lijst : alles().filter(l => Themas.van(l).includes(id)));
const themaNaam = id => (id === 'alles' ? 'Alle kaarten' : id === 'eigen' ? 'Eigen kaarten' : Themas.naam(id));
const opJaar = (a, b) => a.titel.localeCompare(b.titel, 'nl');
function themaTelling() {
  const tel = new Map(Themas.alle(alles()).map(t => [t.id, t.aantal]));
  for (const t of ['kerst', ...eigenThemas]) if (!tel.has(t)) tel.set(t, 0);
  const rang = t => (t === 'kerst' ? -2 : Themas.eigen(t) ? -1 : 0);
  return [...tel].sort((a, b) => rang(a[0]) - rang(b[0]));
}
function tegel(id, n) {
  const b = maak('button', 'tegel'), w = maak('span', 'waaiertje'), t = maak('b', '', themaNaam(id)), k = maak('small', '', `${n} ${n === 1 ? 'liedje' : 'liedjes'}`);
  b.type = 'button';
  b.dataset.thema = id;
  w.setAttribute('aria-hidden', 'true');
  const l = inThema(id), jaren = new Set(), drie = [];
  for (const x of l) { const d = Math.floor(x.jaar / 10); if (drie.length < 3 && !jaren.has(d)) { jaren.add(d); drie.push(x); } } // liefst drie kleuren
  for (const x of l) if (drie.length < 3 && !drie.includes(x)) drie.push(x);
  w.innerHTML = drie.map(x => `<span>${rug(x)}</span>`).join('');
  b.append(t, k, w);
  b.onclick = () => toonDeel('thema', id);
  return b;
}
function tekenTegels() {
  const tel = themaTelling(), vak = (titel, ...t) => { const d = maak('div', 'tegels'); d.append(...t); return titel ? [maak('h3', '', titel), d] : [d]; };
  const plus = maak('button', 'tegel plus');
  plus.type = 'button';
  plus.id = 'nieuwThemaKnop';
  plus.innerHTML = I('M12 5v14M5 12h14');
  plus.append(maak('b', '', 'Nieuw thema'));
  plus.onclick = () => magDit(nieuwThema);
  $('tegels').replaceChildren(
    ...vak('', tegel('alles', alles().length), ...tel.filter(([t]) => t === 'kerst').map(([t, n]) => tegel(t, n))),
    ...vak("Thema's", ...tel.filter(([t]) => t !== 'kerst' && zonderJaar(t)).map(([t, n]) => tegel(t, n)), plus),
    ...vak('Per periode', ...tel.filter(([t]) => !zonderJaar(t)).map(([t, n]) => tegel(t, n))));
}
function nieuwThema() {
  const f = maak('form'), inp = maak('input'), ok = maak('button', 'primair groot', 'Maak thema');
  inp.id = 'themaNaam'; inp.maxLength = 24; inp.placeholder = 'Bijvoorbeeld Vakantie'; inp.autocomplete = 'off'; inp.setAttribute('aria-label', 'Naam van het nieuwe thema');
  f.append(bladTitel('Nieuw thema'), inp, ok);
  f.onsubmit = e => {
    e.preventDefault();
    const naam = inp.value.trim();
    if (!naam || !geladen) return;
    const bestaat = [...themaIds(), 'oldies', '60s', '70s', '80s', '90s', '00s', '10s', '20s'].find(t => Themas.naam(t).toLowerCase() === naam.toLowerCase() || t.toLowerCase() === naam.toLowerCase());
    if (!bestaat) { eigenThemas.push(naam); bewaarThemas(); }
    sluitBlad();
    toonDeel('thema', bestaat || naam);
  };
  toonBlad(f);
  inp.focus();
}
function zetInThema(l, id, aan) {
  const th = aan ? [...themasVan(l), id] : themasVan(l).filter(x => x !== id);
  const { pakket: uitPakket, ...kaart } = l, n = zetThemas(kaart, th);
  // een liedje uit het startpakket wordt zo een kaart van jezelf
  if (uitPakket) { n.id = vrijId(); lijst.push(n); } else lijst = lijst.map(x => (x.id === l.id ? n : x));
  bewaarConcept();
}
/* liedjes aanvinken voor het open thema */
function kiesLiedjes() {
  const id = thema, vak = maak('div', 'vinkjes'), zoek = maak('input'), klaar = maak('button', 'primair groot', 'Klaar');
  vak.id = 'vinkjes'; zoek.type = 'search'; zoek.placeholder = 'Zoek een liedje'; zoek.setAttribute('aria-label', 'Zoek een liedje');
  vak.append(...alles().sort(opJaar).map(l => {
    const r = maak('label'), v = maak('input'), t = maak('span', '', l.titel);
    v.type = 'checkbox';
    v.checked = Themas.van(l).includes(id);
    t.append(maak('small', '', `${l.artiest} · ${l.jaar}`));
    r.dataset.zoek = `${l.titel} ${l.artiest} ${l.jaar}`.toLowerCase();
    r.append(t, v);
    v.onchange = () => { zetInThema(alles().find(x => x.youtubeId === l.youtubeId), id, v.checked); teken(); };
    return r;
  }));
  zoek.oninput = () => { for (const r of vak.children) r.hidden = !r.dataset.zoek.includes(zoek.value.trim().toLowerCase()); };
  klaar.onclick = sluitBlad;
  const voet = maak('div', 'vast');
  voet.append(klaar);
  toonBlad(bladTitel(`Liedjes in ${themaNaam(id)}`), zoek, vak, voet);
}
$('themaVink').onclick = () => magDit(kiesLiedjes);
$('themaMeer').onclick = () => {
  const id = thema;
  toonBlad(bladTitel(themaNaam(id)), menulijst(
    rij(ICOON.print, 'Druk deze kaarten af', () => { sluitBlad(); toonDeel('print'); zetBron(id); }),
    Themas.eigen(id) && !['alles', 'eigen'].includes(id) && rij(ICOON.weg, 'Thema verwijderen', () => verwijderThema(id), { klein: 'De liedjes zelf blijven staan', slot: true })));
};
function bewaarThemas() { try { localStorage.setItem('rewind.themas', JSON.stringify(eigenThemas)); } catch {} }
function verwijderThema(id) {
  if (!confirm(`Thema "${themaNaam(id)}" verwijderen? De liedjes zelf blijven staan.`)) return;
  lijst = lijst.map(l => (l.themas?.includes(id) ? zetThemas(l, l.themas.filter(x => x !== id)) : l));
  eigenThemas = eigenThemas.filter(t => t !== id);
  bewaarThemas(); bewaarConcept();
  sluitBlad(); toonDeel('kaarten');
}

/* ---------- startpakket ---------- */
function tekenPakket() {
  const weg = pakketStand.weg.length;
  $('pakketTekst').textContent = pakketStand.aan ? `${pakket.length - weg} bekende liedjes spelen mee, naast je eigen kaarten.` : 'Het startpakket staat uit. Enkel je eigen kaarten spelen mee.';
  $('pakketKnop').textContent = pakketStand.aan ? 'Startpakket weghalen' : 'Startpakket terughalen';
  $('pakketAlles').hidden = !weg || !pakketStand.aan;
}
// de keuze geldt meteen op dit toestel, en overal zodra je ze online zet
function zetPakket(stand) {
  pakketStand = stand;
  merkMuziek();
  try { gelijk(stand, pakketOnline) ? localStorage.removeItem('rewind.pakket') : localStorage.setItem('rewind.pakket', JSON.stringify(stand)); } catch {}
  tekenPakket(); teken(); toonStand();
}
const haalUitPakket = l => zetPakket({ ...pakketStand, weg: [...new Set([...pakketStand.weg, l.youtubeId])] });
$('pakketKnop').onclick = () => geladen && zetPakket({ ...pakketStand, aan: !pakketStand.aan });
$('pakketAlles').onclick = () => zetPakket({ ...pakketStand, weg: [] });
$('kopieer').onclick = async () => {
  try { await navigator.clipboard.writeText(pakket.map(l => `${l.artiest} - ${l.titel}`).join('\n')); $('kopieer').textContent = 'Gekopieerd'; } catch { $('kopieer').textContent = 'Kopiëren lukt niet'; }
  setTimeout(() => { $('kopieer').textContent = 'Kopieer de lijst'; }, 2000);
};

/* ---------- artiest en titel invullen vanuit de YouTube-link ---------- */
let ingevuld = '';
$('link').addEventListener('input', async () => {
  if (/^[^/.]*\s[^/]*$/.test($('link').value.trim())) $('zoekYt').href = 'https://www.youtube.com/results?search_query=' + encodeURIComponent($('link').value.trim()); // geen link maar een titel getypt
  const id = youtubeId($('link').value);
  if (!id || id === ingevuld || ($('titel').value && $('artiest').value)) return;
  ingevuld = id;
  try {
    const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + id));
    if (!r.ok) return;
    const d = await r.json();
    if (ingevuld !== id) return;
    const net = d.title.replace(/\s*[([][^)\]]*\b(official|video|audio|lyrics?|visuali[sz]er|remaster(ed)?|hd|4k|hq|clip|mv)\b[^)\]]*[)\]]/gi, '').replace(/\s*\|.*$/, '').trim();
    const deel = /^(.+?)\s+[-–—]\s+(.+)$/.exec(net);
    if (!$('artiest').value) $('artiest').value = deel ? deel[1] : d.author_name.replace(/\s*(VEVO|- Topic)$/i, '');
    if (!$('titel').value) $('titel').value = (deel ? deel[2] : net).replace(/^["“]|["”]$/g, '');
    toonVoorbeeld();
    if (!gekozen) tekenKeuze();
  } catch {}
});

/* ---------- lijst ---------- */
function kaartRij(l) {
  const div = maak('div', 'lied'), open = maak('button', 'kaartopen'), mini = maak('span', 'mini'), t = maak('span', 'tekst'), meer = maak('button', 'rond meer');
  div.dataset.id = l.youtubeId;
  open.type = meer.type = 'button';
  mini.innerHTML = rug(l);
  t.append(maak('b', '', l.titel), maak('small', '', `${l.artiest} · ${l.jaar}`));
  open.append(mini, t);
  meer.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 5v.01M12 12v.01M12 19v.01" stroke-width="4"/></svg>';
  meer.setAttribute('aria-label', 'Opties voor ' + l.titel);
  open.onclick = meer.onclick = () => kaartMenu(l);
  div.append(open, meer);
  return div;
}
const zoekIn = (kaarten, z) => kaarten.filter(l => `${l.titel} ${l.artiest} ${l.jaar}`.toLowerCase().includes(z.trim().toLowerCase())).sort(opJaar);
const leegTekst = t => maak('p', 'klein-tekst midden', t);
function kaartMenu(l) {
  const beeld = maak('div', 'voorbeeld'), v = maak('div'), a = maak('div'), th = maak('div', 'themas vlagjes');
  v.innerHTML = voorkant(code(l)); a.innerHTML = rug(l);
  beeld.append(a, v);
  th.append(...Themas.van(l).map(t => maak('span', 'vlag', themaNaam(t))));
  const vast = vastThema() ? thema : '', eigen = Muziek.heeft(l.youtubeId) || !!l.muziek;
  const testvak = maak('div', 'testvak');
  testvak.hidden = true;
  toonBlad(bladTitel(l.titel), maak('p', 'klein-tekst', `${l.artiest} · ${Muziek.heeft(l.youtubeId) || l.muziek ? 'eigen muziek, zonder reclame' : 'via YouTube'}`), beeld, th, testvak, menulijst(
    rij(ICOON.speel, 'Beluister', () => beluister(l, testvak), { klein: eigen ? 'Je eigen muziekbestand' : 'Via YouTube' }),
    eigen && rij(ICOON.film, 'Bekijk de YouTube-video', () => test(l, testvak)),
    rij(ICOON.noot, eigen ? 'Kies een ander muziekbestand' : 'Voeg een muziekbestand toe', () => kiesMuziek(l)),
    rij(ICOON.beeld, 'Bewaar als afbeelding', () => toonBlad(bladTitel('Bewaar als afbeelding'), menulijst(
      rij(ICOON.beeld, 'Voorkant', () => bewaarPng(voorkant(code(l)), l, 'voorkant')),
      rij(ICOON.beeld, 'Achterkant', () => bewaarPng(rug(l), l, 'achterkant')),
      rij(ICOON.beeld, 'Enkel de QR-code', () => bewaarPng(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 354 354" width="100%" height="100%"><rect width="354" height="354" fill="#fff"/>${qrSvg(code(l), 38, 38, 278)}</svg>`, l, 'qr'))))),
    rij(ICOON.wijzig, 'Wijzig liedje of thema\'s', () => { sluitBlad(); bewerk(l); }, { slot: true }),
    vast && rij(ICOON.uit, `Haal uit ${themaNaam(vast)}`, () => { zetInThema(l, vast, false); sluitBlad(); teken(); toast(`${l.titel} staat niet meer in ${themaNaam(vast)}.`); }, { slot: true }),
    rij(ICOON.weg, 'Verwijder', () => {
      if (!confirm(`"${l.titel}" verwijderen?`)) return;
      if (l.pakket || pakket.some(p => p.youtubeId === l.youtubeId)) haalUitPakket(l);
      lijst = lijst.filter(x => x.youtubeId !== l.youtubeId);
      sluitBlad(); bewaarConcept(); teken(); toast(`${l.titel} is verwijderd.`);
    }, { slot: true, klasse: 'gevaar' })));
}
function teken() {
  $('nieuweKaart').hidden = false;
  if (deel === 'kaarten') {
    const z = $('zoek').value.trim();
    $('tegels').hidden = $('meer').hidden = !!z;
    $('zoekLijst').hidden = !z;
    if (z) { const g = zoekIn(alles(), z); $('zoekLijst').replaceChildren(...(g.length ? g.map(kaartRij) : [leegTekst('Niets gevonden.')])); } else tekenTegels();
  } else if (deel === 'thema') {
    const alle = inThema(thema), g = zoekIn(alle, $('zoekThema').value), vast = vastThema();
    $('themaTitel').textContent = themaNaam(thema);
    $('themaAantal').textContent = `${alle.length} ${alle.length === 1 ? 'liedje' : 'liedjes'}` + (!zonderJaar(thema) ? ', gekozen op jaartal' : '');
    $('themaVink').hidden = !vast;
    $('themaKnoppen').classList.toggle('een', !vast);
    $('zoekThema').hidden = alle.length < 8;
    $('lijst').replaceChildren(...(g.length ? g.map(kaartRij) : [leegTekst(alle.length ? 'Niets gevonden.' : 'Nog geen liedjes in dit thema. Voeg er een toe of kies er uit de lijst.')]));
  } else if (deel === 'print') tekenDruk();
}
$('zoek').oninput = $('zoekThema').oninput = teken;

/* ---------- online zetten ---------- */
function meldOnline(tekst, fout) {
  $('onlineMelding').hidden = false;
  $('onlineMelding').className = fout ? 'fout' : 'goed';
  $('onlineMelding').textContent = tekst;
}
$('online').onsubmit = async e => {
  e.preventDefault();
  if ($('token').value.trim()) GitHub.zetSleutel($('token').value);
  if (!GitHub.heeftSleutel()) return meldOnline('Plak eerst je GitHub-sleutel. Hieronder lees je hoe je er een krijgt.', true);
  const muziek = teUploaden(), ww = $('ww').value.trim();
  if (muziek.length && ww.length < 10) return meldOnline('Kies een familiewachtwoord van minstens 10 tekens.', true);
  const knopje = $('online').querySelector('button');
  knopje.disabled = true;
  try {
    meldOnline('Controleren…');
    const daar = await GitHub.leesLijst();
    if (!gelijk(daar, online)) throw new Error('Er is intussen iets anders online gezet. Exporteer eventueel je kaarten en herlaad de pagina.');
    // één wachtwoord voor alles: het moet passen op wat al in de kluis zit
    const bestaand = online.find(l => l.muziek);
    if (muziek.length && bestaand && ww !== Muziek.wachtwoord()) {
      try { await Muziek.haal(bestaand.youtubeId, ww); }
      catch (x) { throw new Error(x.message === 'wachtwoord' ? 'Dit is niet het familiewachtwoord dat je eerder koos.' : 'Het wachtwoord kon niet gecontroleerd worden. Probeer het binnen enkele minuten opnieuw.'); }
    }
    // per 15 liedjes: lukt het halverwege niet, dan blijft wat al online staat bewaard
    for (let i = 0; !i || i < muziek.length; i += 15) {
      const groep = muziek.slice(i, i + 15), versie = new Map(groep.map(l => [l.youtubeId, l.muziek ? Number(l.muziek) + 1 : true]));
      const bestanden = groep.map(l => ({ pad: Muziek.pad(l.youtubeId), bytes: () => Muziek.versleutel(l.youtubeId, ww) }));
      const nieuw = lijst.map(l => (versie.has(l.youtubeId) ? { ...l, muziek: versie.get(l.youtubeId) } : l));
      const stand = structuredClone(pakketStand);
      for (const l of groep) if (l.pakket) stand.muziek[l.youtubeId] = versie.get(l.youtubeId);
      bestanden.push({ pad: 'songs.json', bytes: new TextEncoder().encode(JSON.stringify(nieuw, null, 2) + '\n') });
      if (!gelijk(stand, pakketOnline)) bestanden.push({ pad: 'pakket.json', bytes: new TextEncoder().encode(JSON.stringify(stand) + '\n') });
      await GitHub.zetOnline(bestanden, 'Kaarten bijgewerkt via Rewind', n => meldOnline(muziek.length ? `Muziek online zetten: ${Math.min(i + n, muziek.length)} van ${muziek.length}. Laat dit scherm open…` : 'Uploaden…'));
      if (groep.length) { Muziek.zetWachtwoord(ww); await Muziek.staatOnline(groep.map(l => l.youtubeId)); }
      lijst = nieuw;
      online = structuredClone(nieuw);
      pakketOnline = structuredClone(stand);
      zetPakket(stand);
      bewaarConcept();
    }
    $('token').value = '';
    bewaarConcept(); teken();
    meldOnline('Alles staat online. Binnen 1 à 2 minuten zien alle gsm\'s het.');
  } catch (x) {
    meldOnline(x.message, true);
    if (/sleutel/.test(x.message)) $('tokenVeld').hidden = false;
  }
  knopje.disabled = false;
};
$('vergeet').onclick = () => { GitHub.zetSleutel(''); toonStand(); };

/* ---------- reservekopie ---------- */
function download(naam, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = naam;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
$('download').onclick = () => geladen && download('songs.json', new Blob([JSON.stringify(lijst, null, 2) + '\n'], { type: 'application/json' }));
$('importeer').onchange = async () => {
  const f = $('importeer').files[0];
  $('importeer').value = '';
  if (!f || !geladen) return;
  $('importMelding').hidden = false;
  try {
    const data = JSON.parse(await f.text());
    if (!Array.isArray(data)) throw 0;
    let n = 0;
    for (const x of data) {
      const jaar = Number(x.jaar), start = Number(x.startseconde) || 0;
      if (!/^[\w-]{11}$/.test(x.youtubeId) || !x.titel || !x.artiest || !Number.isInteger(jaar) || !Number.isInteger(start) || start < 0) continue;
      if (lijst.some(l => l.youtubeId === x.youtubeId)) continue;
      lijst.push({ id: vrijId(), youtubeId: x.youtubeId, startseconde: start, artiest: String(x.artiest), titel: String(x.titel), jaar, soloOfGroep: x.soloOfGroep === 'groep' ? 'groep' : 'solo',
        ...(Array.isArray(x.themas) && { themas: x.themas.filter(t => typeof t === 'string').map(t => t.slice(0, 24)) }) });
      n++;
    }
    bewaarConcept(); teken();
    $('importMelding').textContent = `${n} nieuwe ${n === 1 ? 'kaart' : 'kaarten'} toegevoegd.`;
  } catch { $('importMelding').textContent = 'Dit is geen geldig kaartenbestand.'; }
};
$('weg').onclick = () => {
  if (!confirm('Alle wijzigingen die nog niet online staan weggooien?')) return;
  lijst = structuredClone(online);
  leeg(); bewaarConcept(); teken();
};

/* ---------- PNG, bijvoorbeeld voor Canva ---------- */
let lettertypes = null;
async function fontCss() {
  const haal = async (naam, gewicht, url) => {
    const b = await (await fetch(url)).blob();
    const data = await new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); });
    return `@font-face{font-family:'${naam}';font-weight:${gewicht};src:url(${data})}`;
  };
  return (await Promise.all([haal('Bricolage Grotesque', '200 800', 'bricolage-grotesque-latin-opsz-normal.woff2'), haal('Poppins', '700', 'poppins-latin-700-normal.woff2')])).join('');
}
async function bewaarPng(beeld, l, soort) {
  lettertypes ||= fontCss();
  const bron = beeld.replace('width="100%" height="100%">', `width="1488" height="1488"><style>${await lettertypes}</style>`);
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(bron);
  await img.decode();
  await new Promise(r => setTimeout(r, 150)); // Safari laadt lettertypes in een beeld net iets later
  const c = document.createElement('canvas');
  c.width = c.height = 1488; // 63 mm op 600 dpi
  c.getContext('2d').drawImage(img, 0, 0, 1488, 1488);
  const naam = `${l.artiest} ${l.titel}`.normalize('NFD').replace(/[^\w ]/g, '').trim().replace(/ +/g, '-').toLowerCase();
  c.toBlob(b => download(`rewind-${naam || l.youtubeId}-${soort}.png`, b), 'image/png');
}

/* ---------- afdrukken: 63 x 63 mm, 3 x 4 op A4, met snijtekens ---------- */
function maakVel(kaarten) {
  const vel = document.createElement('div'), raster = document.createElement('div');
  vel.className = 'vel';
  raster.className = 'raster';
  raster.innerHTML = kaarten.map(k => `<div class="druk">${k}</div>`).join('');
  vel.append(raster);
  const lijn = (x, y, b, h) => {
    const s = document.createElement('div');
    s.className = 'snij';
    s.style.cssText = `left:${x}mm;top:${y}mm;width:${b}mm;height:${h}mm`;
    vel.append(s);
  };
  for (let k = 0; k <= 3; k++) for (const y of [15.5, 276.5]) lijn(10.5 + k * 63 - .1, y, .2, 5);
  for (let r = 0; r <= 4; r++) for (const x of [4, 201.5]) lijn(x, 22.5 + r * 63 - .1, 4.5, .2);
  return vel;
}
let drukBron = 'alles';
const drukLijst = () => inThema(drukBron);
function zetBron(id) { drukBron = id; $('van').value = 1; $('tot').value = ''; tekenDruk(); }
const drukKeuze = () => { const b = drukLijst(); return b.slice((Number($('van').value) || 1) - 1, Number($('tot').value) || b.length); };
function tekenDruk() {
  const bronnen = [['alles', alles().length], ...themaTelling().filter(([, n]) => n)];
  if (lijst.length && lijst.length < alles().length) bronnen.splice(2, 0, ['eigen', lijst.length]);
  if (!bronnen.some(([id]) => id === drukBron)) drukBron = 'alles';
  const chip = ([id, n]) => { const b = themaKnop(id, n, id === drukBron, () => zetBron(id)); b.firstChild.textContent = themaNaam(id); b.value = id; return b; };
  const periode = ([id]) => id !== 'alles' && id !== 'eigen' && !zonderJaar(id);
  $('drukBron').replaceChildren(...bronnen.filter(b => !periode(b)).map(chip));
  $('drukPeriode').replaceChildren(...bronnen.filter(periode).map(chip));
  telDruk();
  const k = drukLijst().slice(0, 3);
  $('drukVoorbeeld').innerHTML = k.length ? `<div>${voorkant(code(k[0]))}</div><div>${rug(k[0])}</div>` : '';
}
function telDruk() {
  const n = drukKeuze().length, bladen = Math.ceil(n / 12);
  $('tot').placeholder = drukLijst().length;
  $('drukAantal').textContent = n;
  $('drukTekst').textContent = `${n === 1 ? 'kaart' : 'kaarten'} op ${bladen} ${bladen === 1 ? 'blad' : 'bladen'} A4`;
  $('druk').disabled = !n;
}
$('van').oninput = $('tot').oninput = telDruk;

/* Safari drukt doorschijnende kleurverlopen af als harde vlakken. Daarom wordt de achtergrond van het
   kaartontwerp één keer omgezet in een foto; de QR-code en het logo blijven haarscherp. */
let achtergrond = null;
const VERLOOP = /<rect width="630" height="630" fill="#17122E"\/>(?:<radialGradient.*?<\/radialGradient><circle [^>]*\/>)+/;
async function maakAchtergrond() {
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 630 630" width="1488" height="1488">${VERLOOP.exec(voorkant('rewind', { rond: false }))[0]}</svg>`);
  await img.decode();
  const c = maak('canvas');
  c.width = c.height = 1488; // 63 mm op 600 dpi
  c.getContext('2d').drawImage(img, 0, 0, 1488, 1488);
  return c.toDataURL('image/jpeg', .95);
}
// zelfde voor de driehoekjes achteraan: doorschijnend wit wordt één volle, lichtere kleur
const drukAchter = l => rug(l, { rond: false }).replace(/(<rect width="630" height="630" fill="#)([0-9a-f]{6})("\/><g) opacity="\.24" fill="#FFFFFF" stroke="#FFFFFF"/i, (_, a, kleur, b) => {
  const licht = '#' + kleur.match(/../g).map(x => Math.round(parseInt(x, 16) * .76 + 255 * .24).toString(16).padStart(2, '0')).join('');
  return `${a}${kleur}${b} fill="${licht}" stroke="${licht}"`;
});
const drukVoor = (l, foto) => `<img src="${foto}" alt="">` + voorkant(code(l), { rond: false }).replace(VERLOOP, '');
$('druk').onclick = async () => {
  const keuze = drukKeuze();
  $('drukFout').hidden = true;
  $('druk').disabled = true;
  $('druk').textContent = 'Even klaarmaken…';
  try {
    await lettersKlaar;
    const foto = await (achtergrond ||= maakAchtergrond());
    const vellen = [];
    for (let i = 0; i < keuze.length; i += 12) {
      const groep = keuze.slice(i, i + 12), ruggen = groep.map(drukAchter);
      vellen.push(maakVel(groep.map(l => drukVoor(l, foto))));
      // achterkanten per rij spiegelen, zodat ze achter de juiste voorkant komen
      while (ruggen.length % 3) ruggen.push('');
      const om = [];
      for (let r = 0; r < ruggen.length; r += 3) om.push(...ruggen.slice(r, r + 3).reverse());
      vellen.push(maakVel(om));
    }
    $('vellen').replaceChildren(...vellen);
    await Promise.all([...$('vellen').querySelectorAll('img')].map(i => i.decode().catch(() => {})));
    window.print();
  } catch {
    achtergrond = null;
    $('drukFout').textContent = 'Het afdrukken kon niet starten. Probeer het nog eens.';
    $('drukFout').hidden = false;
  }
  $('druk').textContent = 'Afdrukken';
  $('druk').disabled = false;
};

/* ---------- video testen ---------- */
let api = null, speler = null;
let testNr = 0;
function stopTest() {
  testNr++;
  try { speler?.destroy?.(); } catch {}
  speler = null;
  Muziek.geluid.onerror = null;
  if (Muziek.actief()) Muziek.ruim();
}
const testInfo = tekst => { if ($('testinfo')) $('testinfo').textContent = tekst; };
function vulTest(vak, ...inhoud) {
  const info = maak('p', 'klein-tekst');
  info.id = 'testinfo';
  vak.hidden = false;
  vak.replaceChildren(...inhoud, info);
  vak.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
/* Beluister: je eigen bestand gaat altijd voor, net als in het spel. YouTube enkel als er geen is. */
async function beluister(l, vak, ww = Muziek.wachtwoord()) {
  stopTest();
  const mijn = testNr;
  if (Muziek.teHalen(l)) { // je bestand zit in de familiekluis, nog niet (of in een oude versie) op dit toestel
    if (!ww) return vraagKluis(l, vak);
    vulTest(vak);
    testInfo('Je muziekbestand ophalen…');
    try { await Muziek.haal(l.youtubeId, ww, l.muziek); Muziek.zetWachtwoord(ww); toonStand(); }
    catch (x) {
      if (mijn !== testNr) return;
      if (x.message === 'wachtwoord') return vraagKluis(l, vak, 'Dat is niet het familiewachtwoord.');
      if (!Muziek.heeft(l.youtubeId)) return testInfo('Je muziekbestand kan nu niet opgehaald worden. Controleer je internet en probeer opnieuw.');
    }
    if (mijn !== testNr) return;
  }
  if (!Muziek.heeft(l.youtubeId)) return test(l, vak);
  const g = Muziek.geluid;
  g.controls = true;
  vulTest(vak, g);
  try {
    await Muziek.laad(l.youtubeId);
    if (mijn !== testNr) return Muziek.ruim();
    Muziek.zetEinde(0);
    g.onerror = () => testInfo('Dit bestand kan niet afgespeeld worden. Kies een mp3 of m4a.');
    testInfo(`Je eigen muziekbestand: ${Muziek.ids.get(l.youtubeId)}`);
    g.play().catch(() => {});
  } catch { testInfo('Je muziekbestand is niet meer gevonden. Voeg het opnieuw toe.'); }
}
function vraagKluis(l, vak, fout = '') {
  const f = maak('form'), inp = maak('input'), ok = maak('button', 'primair', 'Ophalen en beluisteren');
  inp.type = 'password'; inp.placeholder = 'Familiewachtwoord'; inp.autocomplete = 'current-password'; inp.setAttribute('aria-label', 'Familiewachtwoord');
  f.append(inp, ok);
  f.onsubmit = e => { e.preventDefault(); if (inp.value.trim()) beluister(l, vak, inp.value.trim()); };
  vulTest(vak, f);
  testInfo(fout || 'Je eigen muziek staat in de familiekluis. Typ één keer het familiewachtwoord.');
  inp.focus();
}
function kiesMuziek(l) {
  const inp = maak('input');
  inp.type = 'file';
  inp.accept = $('bestand').accept;
  inp.onchange = async () => {
    if (!inp.files[0]) return;
    try { await Muziek.bewaarBestand(l.youtubeId, inp.files[0]); } catch { return toast('Bewaren lukt niet. Is er nog vrije ruimte?'); }
    toonStand();
    kaartMenu(l);
    $('blad').querySelector('.menulijst button').click(); // meteen laten horen
  };
  inp.click();
}
function test(l, vak) {
  stopTest();
  const mijn = testNr, scherm = maak('div', 'speler');
  scherm.innerHTML = '<div id="test"></div>';
  vulTest(vak, scherm);
  testInfo('YouTube-video. Tik op ▶ als het liedje niet vanzelf start.');
  api ||= window.YT?.Player ? Promise.resolve() : new Promise((ok, nee) => {
    window.onYouTubeIframeAPIReady = ok;
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { s.remove(); api = null; nee(); };
    document.head.append(s);
  });
  api.then(() => {
    if (mijn !== testNr) return;
    const dit = speler = new YT.Player('test', {
      width: '100%', height: '100%',
      playerVars: { playsinline: 1, rel: 0, origin: location.origin },
      events: {
        onReady: () => mijn === testNr && dit.loadVideoById({ videoId: l.youtubeId, startSeconds: l.startseconde }),
        onError: () => mijn === testNr && testInfo('Deze video speelt niet af. Kies een andere link.'),
      },
    });
  }, () => { if (mijn === testNr) testInfo('YouTube is niet bereikbaar.'); });
}

const lettersKlaar = Promise.all(["800 56px 'Bricolage Grotesque'", "700 44px 'Bricolage Grotesque'", "700 60px Poppins"].map(f => document.fonts.load(f))).catch(() => {});
(async () => {
  await lettersKlaar;
  toonVoorbeeld();
  try {
    // met sleutel rechtstreeks uit GitHub, zodat je altijd de allerlaatste versie bewerkt
    online = GitHub.heeftSleutel() ? await GitHub.leesLijst().catch(() => null) : null;
    if (!online) {
      const r = await fetch('songs.json', { cache: 'no-cache' });
      if (!r.ok) throw 0;
      online = await r.json();
    }
  } catch { return $('tegels').replaceChildren(leegTekst('De kaarten konden niet geladen worden. Controleer je internet en herlaad de pagina.')); }
  let concept = null;
  try { concept = JSON.parse(localStorage.getItem(SLEUTEL)); } catch {}
  lijst = Array.isArray(concept) ? concept : structuredClone(online);
  if (concept) { // kaarten die intussen vanaf een ander toestel online kwamen, niet verliezen
    let basis = null;
    try { basis = JSON.parse(localStorage.getItem(BASIS)); } catch {}
    for (const o of online) if (basis && !basis.includes(o.youtubeId) && !lijst.some(l => l.youtubeId === o.youtubeId)) lijst.push(o);
  }
  [pakket, pakketStand, pakketOnline] = await (async () => {
    const daar = Themas.netjes(GitHub.heeftSleutel() && await GitHub.leesLijst('pakket.json').catch(() => null) || await Themas.pakketOnline());
    return [await Themas.heelPakket(), await Themas.pakketStand(daar), daar];
  })();
  merkMuziek();
  if (gelijk(pakketStand, pakketOnline)) try { localStorage.removeItem('rewind.pakket'); } catch {}
  await Muziek.klaar;
  for (const l of lijst) await Muziek.verhuis(l.id, l.youtubeId).catch(() => {});
  $('ww').value = Muziek.wachtwoord();
  geladen = true;
  tekenPakket(); tekenKeuze(); tekenSlot();
  bewaarConcept(); volgAdres();
})();
tekenSlot();
if (location.hash === '#print') for (const d of ['kaarten', 'print']) $('deel-' + d).hidden = d !== 'print';
