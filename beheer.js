'use strict';
const $ = id => document.getElementById(id);
/* Op wiens plek zijn we? Staat in het adres (?plek=lille) en wordt op dit toestel onthouden. */
const PLEK = (() => {
  let id = new URLSearchParams(location.search).get('plek');
  try { id === null ? id = localStorage.getItem('rewind.plek') : localStorage.setItem('rewind.plek', id); } catch {}
  return Makers.vind(id);
})();
Slot.zetPlek(PLEK.id);
const opslag = wat => Makers.sleutel(PLEK.id, wat);
const SLEUTEL = opslag('concept'), BASIS = opslag('basis');
let andere = []; // kaarten van de andere makers
for (const vak of document.querySelectorAll('.plekken')) vak.replaceChildren(...Makers.lijst.map(m => {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = m.naam;
  b.value = m.id;
  b.setAttribute('aria-pressed', String(m === PLEK));
  b.onclick = () => { if (m !== PLEK) location.replace(`${location.pathname}?plek=${m.id || 'familie'}${location.hash.startsWith('#print') ? '#print' : ''}`); };
  return b;
}));
let lijst = [], online = [], bewerkId = null, sleutelNu = '', geladen = false;
let pakket = [], pakketStand = { aan: true, weg: [] }, pakketOnline = { aan: true, weg: [] }; // het startpakket met bekende liedjes
let deel = 'kaarten', thema = '', eigenThemas = [], gekozen = null; // open pagina, open thema, zelfgemaakte thema's, keuze in het formulier (null = Rewind raadt)
try { eigenThemas = JSON.parse(localStorage.getItem(opslag('themas'))) || []; } catch {}

const I = d => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
const ICOON = {
  noot: I('M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'),
  slot: I('M7 11V8a5 5 0 0 1 10 0v3M6 11h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1zM12 15v2'), open: I('M7 11V8a5 5 0 0 1 9.600-2M6 11h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1zM12 15v2'),
  speel: I('M7 4.5l12 7.5-12 7.5z'), wijzig: I('M4 20l1-5L16 4l4 4L9 19zM14 6l4 4'), beeld: I('M12 4v11M7 11l5 5 5-5M5 20h14'), uit: I('M9 6h12M9 12h7M3 6h.01M3 12h.01M3 18h.01M9 18h4M17 18h5'),
  weg: I('M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5'), print: I('M7 9V3h10v6M7 17H4a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-3M7 14h10v7H7z'),
};
const maak = (tag, klasse = '', tekst = '') => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (tekst !== '') e.textContent = tekst; return e; };

/* pagina's: overzicht, één thema, afdrukken, online zetten. Het adres (#...) volgt mee, zo werkt de terugknop. */
let kwamVan = 'kaarten';
function toonDeel(naam, id = '') {
  if (['delen', 'luister'].includes(naam) && !Slot.isOpen()) return magDit(() => toonDeel(naam));
  const vorig = deel;
  if (naam === 'print' && deel !== 'print') kwamVan = deel === 'thema' ? 'thema' : 'kaarten';
  deel = naam;
  if (naam === 'thema') thema = id; else if (naam !== 'print') thema = '';
  const adres = naam === 'kaarten' ? '' : '#' + naam + (naam === 'thema' ? '/' + encodeURIComponent(id) : '');
  if (location.hash !== adres) history.pushState({ binnen: true }, '', location.pathname + location.search + adres);
  for (const d of ['kaarten', 'thema', 'print', 'delen', 'luister']) $('deel-' + d).hidden = d !== naam;
  if (geladen) teken();
  if (naam === 'delen') tekenRuimte();
  if (naam === 'luister') Luister.toon(); else if (vorig === 'luister') { Luister.sluit(); if (geladen) toonStand(); }
  window.scrollTo(0, 0);
}
function volgAdres() {
  const [naam, id] = location.hash.slice(1).split('/');
  document.querySelectorAll('dialog[open]').forEach(d => d.close());
  if (naam === 'thema' && id) return toonDeel('thema', decodeURIComponent(id));
  if (['delen', 'luister'].includes(naam) && !Slot.isOpen()) { toonDeel('kaarten'); return magDit(() => toonDeel(naam)); }
  toonDeel(['print', 'delen', 'luister'].includes(naam) ? naam : 'kaarten');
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
function tekenWelkom() { // een eigen begroeting op de plek van een andere maker
  const w = $('welkom'), open = Slot.isOpen(), eigen = Slot.eigenaar();
  for (const v of document.querySelectorAll('.plekken')) v.hidden = eigen; // wie met het eigen wachtwoord binnen is, ziet enkel de eigen plek
  $('nieuweKaart').hidden = !!PLEK.id && !open;
  $('plakLijst').hidden = !open;
  w.hidden = !PLEK.id;
  if (!PLEK.id) return;
  $('plekTitel').textContent = eigen ? 'Mijn kaarten' : 'Kaarten van ' + PLEK.naam;
  const n = lijst.length, tekst = maak('div'), waaier = maak('div', 'welkomkaarten');
  waaier.setAttribute('aria-hidden', 'true');
  const toon = n ? lijst.slice(-3) : [{ artiest: 'Jouw artiest', titel: 'Jouw liedje', jaar: new Date().getFullYear(), kleur: 0 }, { artiest: 'Jouw artiest', titel: 'Jouw liedje', jaar: 2010, kleur: 1 }];
  waaier.append(...toon.map(l => { const s = maak('span'); s.innerHTML = rug(l); return s; }));
  if (!n) { const s = maak('span'); s.innerHTML = kaartVoor('rewind', PLEK.id, { kleur: 1 }); waaier.append(s); }
  tekst.append(maak('h3', '', open && !eigen ? `De plek van ${PLEK.naam}` : `Dag ${PLEK.naam}`),
    maak('p', '', !open ? 'Dit is jouw eigen plek, met jouw kaarten.' : !n ? 'Kies een liedje, en je kaart met QR-code is meteen klaar.' : `${n} ${n === 1 ? 'kaart' : 'kaarten'} gemaakt.`));
  w.replaceChildren(waaier, tekst);
  if (!open) { const b = maak('button', 'primair groot', 'Open mijn plek'); b.onclick = () => magDit(() => {}); w.append(b); }
  else if (lijst.some(Muziek.kan)) { const a = maak('a', 'knop', 'Speel met deze kaarten'); a.href = `./?van=${PLEK.id}#offline`; w.append(a); }
}
for (const a of document.querySelectorAll('a[href="./#muziek"]')) a.href = `./?wiens=${PLEK.id}#muziek`;
function tekenLuister() {
  const n = Luister.nogNa().length;
  $('luisterAantal').textContent = n ? `Nog ${n} ${n === 1 ? 'liedje' : 'liedjes'} na te kijken` : 'Hoor en vergrendel de juiste versies';
}
function tekenSlot() {
  tekenWelkom();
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
  f.append(cas, bladTitel(PLEK.id ? `Dag ${PLEK.naam}` : 'Even het wachtwoord'), maak('p', 'klein-tekst', PLEK.id ? 'Vul je wachtwoord in. Dit toestel onthoudt het.' : 'Bekijken en afdrukken mag iedereen. Liedjes aanpassen kan enkel met het wachtwoord. Dit toestel onthoudt het.'), inp, fout, ok);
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

const code = l => Muziek.code(l.youtubeId); // het veld youtubeId is de vaste sleutel van de kaart
const rug = (l, o) => kaartAchter({ ...l, groep: l.soloOfGroep === 'groep' }, PLEK.id, o), voor = (l, o) => kaartVoor(code(l), PLEK.id, { ...o, kleur: Verloop.kleur(l) });
const gelijk = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// ook muziek bij het startpakket, en een bestand dat je door een ander verving
const teUploaden = () => alles().filter(l => Muziek.vast(l.youtubeId) && (!l.muziek || Muziek.info.get(l.youtubeId).nieuw));
const merkMuziek = () => { pakket = pakket.map(({ muziek, ...l }) => (pakketStand.muziek[l.youtubeId] ? { ...l, muziek: pakketStand.muziek[l.youtubeId] } : l)); };

// Kaarten staan eerst op dit toestel (localStorage) tot je ze online zet.
/* ---------- vanzelf naar de cloud: met een GitHub-sleutel op dit toestel hoef je niets meer online te zetten ---------- */
let nogBewaren = false, bezig = false, cloudKlok = 0, cloudFout = '', laatst = 0;
const wwKlaar = () => Muziek.wachtwoord().length >= 10; // enkel een wachtwoord dat al eens gelukt is, nooit een half getypt
function toonCloud(soort, tekst, knop, doe) {
  const c = $('cloud'), b = c.querySelector('button');
  c.hidden = !soort;
  c.className = 'cloud ' + soort;
  if (c.querySelector('span').textContent !== tekst) c.querySelector('span').textContent = tekst;
  b.hidden = !knop;
  b.textContent = knop || '';
  b.onclick = doe || null;
}
function planCloud(zonderWw) {
  if (bezig) return;
  clearTimeout(cloudKlok);
  if (!geladen || !GitHub.heeftSleutel() || !Slot.isOpen()) return toonCloud('', '');
  if (/sleutel/.test(cloudFout)) return toonCloud('mis', cloudFout, 'Nieuwe sleutel', () => toonDeel('delen'));
  if (cloudFout) return toonCloud('mis', cloudFout, 'Opnieuw', () => { cloudFout = ''; bewaarInCloud(); });
  if (!nogBewaren) return zonderWw ? toonCloud('mis', 'Je kaarten staan in de cloud. De muziek wacht op je familiewachtwoord.', 'Invullen', () => toonDeel('delen')) : toonCloud('klaar', 'Alles staat in de cloud');
  toonCloud('wacht', 'Bewaard op dit toestel. Gaat zo naar de cloud…');
  // even wachten, zodat meerdere kaarten samen gaan
  cloudKlok = setTimeout(bewaarInCloud, Math.max((window.REWIND_TEMPO || 1) * 4000, laatst + (window.REWIND_TEMPO || 1) * (deel === 'luister' ? 180000 : 30000) - Date.now()));
}
async function bewaarInCloud() {
  clearTimeout(cloudKlok);
  if (bezig || !nogBewaren) return toonStand();
  if ($('maker').open) { cloudKlok = setTimeout(bewaarInCloud, 2000); return; } // je bent nog kaarten aan het maken
  await publiceer(true);
}
window.addEventListener('online', () => { if (cloudFout) { cloudFout = ''; toonStand(); } });
function bewaarConcept() {
  try {
    gelijk(lijst, online) ? localStorage.removeItem(SLEUTEL) : localStorage.setItem(SLEUTEL, JSON.stringify(lijst));
    localStorage.setItem(BASIS, JSON.stringify(online));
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
  const sleutelNodig = !GitHub.heeftSleutel() || /sleutel/.test(cloudFout);
  $('online').hidden = !delen.length && !sleutelNodig && !wwVraag; // de sleutel kan je altijd al invullen
  $('online').querySelector('button').textContent = delen.length ? 'Zet alles online' : 'Bewaar sleutel';
  $('online').querySelector('button').hidden = !delen.length && !sleutelNodig;
  nogBewaren = !!(wissel || nieuw || weg || (muziek && wwKlaar() && !vol));
  $('openstaand').hidden = !delen.length || !Slot.isOpen() || GitHub.heeftSleutel(); // met een sleutel gaat het vanzelf
  planCloud(muziek && !wwKlaar());
  $('tokenVeld').hidden = GitHub.heeftSleutel() && !/sleutel/.test(cloudFout);
  $('wwVeld').hidden = !muziek && !wwVraag;
  $('vergeet').hidden = !GitHub.heeftSleutel();
}
function vrijId() {
  const hoogste = Math.max(PLEK.nummers, ...lijst.map(l => Number(l.id)), ...online.map(l => Number(l.id)));
  return String(hoogste + 1).padStart(4, '0');
}
/* ---------- formulier met voorbeeld ---------- */
function toonVoorbeeld() {
  const jaar = Number($('jaar').value);
  const l = {
    youtubeId: sleutelNu, ...(kleurNu !== null && { kleur: kleurNu }),
    artiest: $('artiest').value.trim() || 'Artiest', titel: $('titel').value.trim() || 'Titel',
    jaar: jaar >= 1000 && jaar <= 9999 ? jaar : new Date().getFullYear(), soloOfGroep: $('soloOfGroep').value,
  };
  $('vbVoor').innerHTML = voor(l);
  $('vbAchter').innerHTML = rug(l);
}
$('form').oninput = () => { toonVoorbeeld(); if (!gekozen) tekenKeuze(); };
let kleurNu = null; // null = Rewind kiest
function tekenKleuren() {
  const auto = Verloop.kleur({ youtubeId: sleutelNu });
  $('kleurVak').replaceChildren(...Verloop.KLEUREN.map(([naam, k], i) => {
    const b = maak('button');
    b.type = 'button';
    b.style.setProperty('--k', k);
    b.setAttribute('aria-label', naam);
    b.setAttribute('aria-pressed', String(i === (kleurNu ?? auto)));
    b.onclick = () => { kleurNu = i; tekenKleuren(); toonVoorbeeld(); };
    return b;
  }));
}
$('kleurVeld').hidden = PLEK.ontwerp !== 'verloop';
function leeg() {
  bewerkId = gekozen = null;
  sleutelNu = Muziek.nieuweSleutel(); // zo toont het voorbeeld meteen de echte QR-code
  $('form').reset();
  $('kop').textContent = 'Nieuw liedje';
  $('nogEen').hidden = false;
  maker(false);
  $('fout').hidden = true;
  $('bestandTekst').textContent = 'Mag ook later.';
  kleurNu = null;
  tekenKleuren();
  toonVoorbeeld();
  tekenKeuze();
}
function bewerk(l) {
  bewerkId = l.id;
  sleutelNu = l.youtubeId;
  kleurNu = Number.isInteger(l.kleur) ? l.kleur : null;
  tekenKleuren();
  $('bestandTekst').textContent = Muziek.zonder(l) ? 'Mag ook later.' : 'Er is al muziek gekoppeld. Kies enkel iets als je ze wilt vervangen.';
  for (const k of ['titel', 'artiest', 'jaar', 'soloOfGroep']) $(k).value = l[k];
  gekozen = Array.isArray(l.themas) ? [...l.themas] : null;
  tekenKeuze();
  $('nogEen').hidden = true;
  $('kop').textContent = 'Liedje wijzigen';
  $('fout').hidden = true;
  toonVoorbeeld();
  maker(true);
}
function meld(tekst) { $('fout').textContent = tekst; $('fout').hidden = false; }
$('sluitMaker').onclick = leeg;
$('maker').addEventListener('cancel', e => { e.preventDefault(); leeg(); });
const nieuwLied = () => magDit(() => { leeg(); maker(true); $('artiest').focus({ preventScroll: true }); });
$('nieuweKaart').onclick = $('themaKaart').onclick = nieuwLied;
$('form').onsubmit = async e => {
  e.preventDefault();
  if (!geladen) return meld('De kaarten zijn niet geladen. Herlaad de pagina voor je iets toevoegt.');
  const id = sleutelNu;
  const titel = $('titel').value.trim(), artiest = $('artiest').value.trim();
  const jaar = Number($('jaar').value), bestand = $('bestand').files[0];
  if (!titel || !artiest) return meld('Vul artiest en titel in.');
  if (!Number.isInteger(jaar) || jaar < 1000 || jaar > 2100) return meld('Vul een geldig jaartal in.');
  const oud = alles().find(l => l.id === bewerkId), eigen = oud && !oud.pakket;
  const dubbel = alles().find(l => l.id !== oud?.id && l.titel.toLowerCase() === titel.toLowerCase() && l.artiest.toLowerCase() === artiest.toLowerCase());
  if (dubbel && !confirm(`Er is al een kaart van ${dubbel.titel}. Toch bewaren?`)) return;
  const nieuw = { id: eigen ? oud.id : vrijId(), youtubeId: id, artiest, titel, jaar, soloOfGroep: $('soloOfGroep').value };
  const th = keuze();
  if (gekozen && !zelfde(th, Themas.raad(nieuw))) nieuw.themas = th;
  if (oud?.muziek) nieuw.muziek = oud.muziek;
  if (oud?.juist && bestand && !confirm(`"${oud.titel}" is vergrendeld: de muziek klopt al. Toch ontgrendelen en vervangen?`)) return;
  if (oud?.juist && !bestand) nieuw.juist = true;
  if (kleurNu !== null) nieuw.kleur = kleurNu;
  if (bestand) {
    if (bestand.size > 40e6) return meld('Dit muziekbestand is te groot. Kies een mp3 of m4a van minder dan 40 MB.');
    try { await Muziek.bewaarBestand(id, bestand); } catch { return meld('Het muziekbestand kon niet bewaard worden. Is er nog vrije ruimte?'); }
  }
  if (eigen) lijst = lijst.map(l => (l.id === oud.id ? nieuw : l)); else lijst.push(nieuw);
  const nog = e.submitter === $('nogEen');
  leeg(); bewaarConcept(); teken(); tekenWelkom();
  if (nog) { maker(true); $('artiest').focus({ preventScroll: true }); }
  toast(oud ? 'Aangepast.' : bestand ? `${titel} is klaar om te spelen.` : `${titel} is toegevoegd. De muziek koppel je wanneer je wilt.`);
};

/* ---------- veel liedjes tegelijk: één per regel, artiest - titel - jaar, eventueel gevolgd door solo of groep en thema's ---------- */
const zoekThema = naam => { const n = naam.toLowerCase(); return themaIds().find(t => t.toLowerCase() === n || Themas.naam(t).toLowerCase() === n); };
const isGroep = artiest => /&|\b(feat|ft|en|and)\b/i.test(artiest);
function leesRegels(tekst) {
  const goed = [], fout = [];
  let reden = '';
  const jaarOk = m => m && Number(m[3]) >= 1000 && Number(m[3]) <= 2100;
  for (const r of tekst.split('\n').map(x => x.trim()).filter(Boolean)) {
    const m = /^(.+?)(?:\s+[-–—]\s+|\s*[\t;]\s*)(.+?)[\s,;(–—-]+(\d{4})\)?$/.exec(r);
    if (jaarOk(m)) { goed.push({ artiest: m[1], titel: m[2], jaar: Number(m[3]), themas: [] }); continue; }
    const x = /^(.+?)(?:\s+[-–—]\s+|\s*[\t;]\s*)(.+)[\s,;(–—-]+(\d{4})\)?(?:\s+[-–—]\s+|\s*[\t;,|]\s*)(\D.*)$/.exec(r);
    if (!jaarOk(x)) { fout.push(r); continue; }
    const l = { artiest: x[1], titel: x[2].replace(/[\s,;(–—-]+$/, ''), jaar: Number(x[3]), themas: [] };
    let vreemd = '';
    for (const w of x[4].split(/\s+[-–—]\s+|[\t;,|]/).map(w => w.trim()).filter(Boolean)) {
      if (/^(solo|groep|duet|groep of duet)$/i.test(w)) l.soloOfGroep = /^solo$/i.test(w) ? 'solo' : 'groep';
      else { const t = zoekThema(w); t ? l.themas.push(t) : vreemd ||= w; }
    }
    if (vreemd) { fout.push(r); reden ||= `Het thema "${vreemd}" bestaat nog niet. Maak het hieronder met Nieuw thema.`; } else goed.push(l);
  }
  return { goed, fout, reden };
}
$('plakLijst').onclick = () => magDit(() => {
  if (!geladen) return;
  const f = maak('form', 'plakform'), vak = maak('textarea'), uitleg = maak('p', 'klein-tekst'), ok = maak('button', 'primair groot'), samen = maak('div', 'deel'), rijen = maak('div', 'plakrijen'), voet = maak('div', 'vast');
  const sleutel = l => (l.artiest + '|' + l.titel).toLowerCase();
  const zelf = new Map(), iedereen = new Set(); // wat je per liedje aantikte, en thema's voor alle liedjes
  let openRij = '';
  vak.id = 'plakVak'; vak.rows = 5; vak.placeholder = 'The Killers - Mr. Brightside - 2003\nVirtual Zone - Zillion Heaven - 2022';
  vak.setAttribute('aria-label', 'Liedjes, één per regel');
  uitleg.setAttribute('role', 'status');
  const stand = l => {
    const z = zelf.get(sleutel(l)) || {};
    return { soloOfGroep: z.soloOfGroep || l.soloOfGroep || (isGroep(l.artiest) ? 'groep' : 'solo'), themas: z.themas || [...new Set([...Themas.raad(l), ...l.themas, ...iedereen])] };
  };
  const zet = (l, wat) => zelf.set(sleutel(l), { ...zelf.get(sleutel(l)), ...wat });
  function plakRij(l, focus) {
    const s = stand(l), div = maak('div', 'plakrij'), t = maak('div', 'tekst'), keuze = maak('div', 'keuze'), th = maak('button', 'plakthema');
    t.append(maak('b', '', l.titel), maak('small', '', `${l.artiest} · ${l.jaar}`));
    keuze.setAttribute('role', 'group'); keuze.setAttribute('aria-label', `Zanger van ${l.titel}`);
    const opnieuw = wat => div.replaceWith(plakRij(l, wat));
    for (const [w, naam] of [['solo', 'Solo'], ['groep', 'Groep']]) {
      const b = maak('button', '', naam);
      b.type = 'button'; b.dataset.w = w;
      b.setAttribute('aria-pressed', String(s.soloOfGroep === w));
      b.onclick = () => { zet(l, { soloOfGroep: w }); opnieuw(`[data-w=${w}]`); };
      keuze.append(b);
    }
    const open = openRij === sleutel(l);
    th.type = 'button';
    th.textContent = s.themas.length ? s.themas.map(themaNaam).join(', ') : 'Kies een thema';
    th.setAttribute('aria-expanded', String(open));
    th.setAttribute('aria-label', `Thema's van ${l.titel}: ${s.themas.length ? s.themas.map(themaNaam).join(', ') : 'geen'}`);
    th.onclick = () => { openRij = open ? '' : sleutel(l); tekenRijen(); };
    th.hidden = !themaIds().length;
    div.append(t, keuze, th);
    if (open) {
      const v = maak('div', 'themas');
      v.append(...themaIds().map(id => themaKnop(id, null, s.themas.includes(id), () => { zet(l, { themas: s.themas.includes(id) ? s.themas.filter(x => x !== id) : [...s.themas, id] }); opnieuw(); })));
      div.append(v);
    }
    if (focus) requestAnimationFrame(() => div.querySelector(focus)?.focus({ preventScroll: true }));
    return div;
  }
  function tekenSamen() {
    const v = maak('div', 'themas'), nieuw = maak('button', 'thema', '+ Nieuw thema');
    nieuw.type = 'button'; nieuw.id = 'plakNieuw';
    nieuw.onclick = () => {
      const inp = maak('input');
      inp.id = 'plakThema'; inp.maxLength = 24; inp.placeholder = 'Naam van het thema'; inp.autocomplete = 'off'; inp.enterKeyHint = 'done'; inp.setAttribute('aria-label', 'Naam van het nieuwe thema');
      let af = false;
      const klaar = () => {
        if (af) return;
        af = true;
        const id = inp.value.trim() && maakThema(inp.value);
        if (id && !zonderJaar(id)) toast('Een periode volgt vanzelf uit het jaartal.');
        if (id && zonderJaar(id)) kiesSamen(id, true); else { tekenSamen(); kijk(); }
      };
      inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); klaar(); } };
      inp.onblur = klaar;
      nieuw.replaceWith(inp);
      inp.focus();
    };
    v.append(...themaIds().map(id => themaKnop(id, null, iedereen.has(id), () => kiesSamen(id, !iedereen.has(id)))), nieuw);
    samen.replaceChildren(maak('h3', '', 'Thema voor alle liedjes'), v);
  }
  function kiesSamen(id, aan) {
    aan ? iedereen.add(id) : iedereen.delete(id);
    for (const z of zelf.values()) if (z.themas) z.themas = aan ? [...new Set([...z.themas, id])] : z.themas.filter(x => x !== id);
    tekenSamen(); kijk();
  }
  const tekenRijen = () => rijen.replaceChildren(...leesRegels(vak.value).goed.map(l => plakRij(l)));
  const kijk = () => {
    const { goed, fout, reden } = leesRegels(vak.value);
    ok.disabled = !goed.length;
    ok.textContent = goed.length ? `Maak ${goed.length} ${goed.length === 1 ? 'kaart' : 'kaarten'}` : 'Maak kaarten';
    uitleg.textContent = reden || (fout.length ? `Dit lukt nog niet: ${fout[0]}` : 'Zet elk liedje op een nieuwe regel, met een streepje tussen artiest, titel en jaar. Solo of groep en het thema tik je hieronder aan.');
    samen.hidden = !vak.value.trim();
    tekenRijen();
  };
  vak.oninput = kijk;
  voet.append(ok);
  f.append(bladTitel('Meerdere liedjes tegelijk'), uitleg, vak, samen, rijen, voet);
  f.onsubmit = e => {
    e.preventDefault();
    const al = new Set(alles().map(sleutel)), { goed, fout } = leesRegels(vak.value);
    let n = 0;
    for (const l of goed) {
      if (al.has(sleutel(l))) continue;
      al.add(sleutel(l)); n++;
      const s = stand(l);
      lijst.push(zetThemas({ id: vrijId(), youtubeId: Muziek.nieuweSleutel(), artiest: l.artiest, titel: l.titel, jaar: l.jaar, soloOfGroep: s.soloOfGroep }, s.themas));
    }
    bewaarConcept(); teken(); tekenWelkom();
    if (fout.length) { vak.value = fout.join('\n'); kijk(); } else sluitBlad();
    const dubbel = goed.length - n;
    toast(`${n} ${n === 1 ? 'kaart' : 'kaarten'} gemaakt.${dubbel ? ` ${dubbel} bestond${dubbel === 1 ? '' : 'en'} al.` : ''}`);
  };
  tekenSamen(); kijk(); toonBlad(f); vak.focus();
});

/* ---------- thema's ---------- */
const zelfde = (a, b) => a.length === b.length && a.every(x => b.includes(x));
const zonderJaar = t => t !== 'oldies' && !/^\d0s$/.test(t); // decennia volgen vanzelf uit het jaartal
const themasVan = l => Themas.van(l).filter(zonderJaar);
const VASTE = ['kerst', 'film', 'pop', 'rock', 'dance', 'hiphop', 'soul', 'nl'];
if (PLEK.id) Themas.nietRaden();
const themaIds = () => [...new Set([...(PLEK.id ? [] : ['kerst']), ...eigenThemas, ...lijst.flatMap(themasVan), ...(PLEK.id ? [] : VASTE)])];
function zetThemas(l, t) {
  const n = { ...l };
  zelfde(t, Themas.raad(l)) ? delete n.themas : n.themas = t;
  return n;
}
const vastThema = () => deel === 'thema' && !!thema && !['alles', 'eigen', 'zonder'].includes(thema) && zonderJaar(thema); // een open thema waar je zelf liedjes in kan zetten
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
  $('themaUitleg').textContent = PLEK.id ? (themaIds().length ? 'Kies zelf, of laat leeg.' : 'Je hebt er nog geen. Je maakt ze bij je kaarten, met Nieuw thema.') : gekozen ? 'Zelf gekozen' : 'Rewind kiest ze zelf. Tik om te wijzigen.';
  $('themaVak').replaceChildren(...themaIds().map(id => themaKnop(id, null, aan.includes(id), () => {
    gekozen = aan.includes(id) ? aan.filter(x => x !== id) : [...aan, id];
    tekenKeuze();
  })));
}
const alles = () => lijst.concat(pakketStand.aan ? pakket.filter(p => !pakketStand.weg.includes(p.youtubeId) && !lijst.some(l => l.youtubeId === p.youtubeId)) : []);
const inThema = id => (id === 'alles' ? alles() : id === 'eigen' ? lijst : id === 'zonder' ? alles().filter(Muziek.zonder) : alles().filter(l => Themas.van(l).includes(id)));
const themaNaam = id => (id === 'alles' ? 'Alle kaarten' : id === 'eigen' ? 'Eigen kaarten' : id === 'zonder' ? 'Nog zonder muziek' : Themas.naam(id));
const opJaar = (a, b) => a.titel.localeCompare(b.titel, 'nl');
function themaTelling() {
  const tel = new Map(Themas.alle(alles()).map(t => [t.id, t.aantal]));
  for (const t of [...(PLEK.id ? [] : ['kerst']), ...eigenThemas]) if (!tel.has(t)) tel.set(t, 0);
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
  const zonder = inThema('zonder').length;
  $('tegels').replaceChildren(
    ...vak('', tegel('alles', alles().length), ...(zonder ? [tegel('zonder', zonder)] : []), ...tel.filter(([t, n]) => t === 'kerst' && !PLEK.id).map(([t, n]) => tegel(t, n))),
    ...vak("Thema's", ...tel.filter(([t]) => (t !== 'kerst' || PLEK.id) && zonderJaar(t)).map(([t, n]) => tegel(t, n)), plus),
    ...(lijst.length || pakket.length ? vak('Per periode', ...tel.filter(([t]) => !zonderJaar(t)).map(([t, n]) => tegel(t, n))) : []));
}
function maakThema(tekst) { // geeft het thema terug, ook als het al bestond
  const naam = tekst.trim().slice(0, 24);
  const bestaat = [...themaIds(), 'oldies', '60s', '70s', '80s', '90s', '00s', '10s', '20s'].find(t => Themas.naam(t).toLowerCase() === naam.toLowerCase() || t.toLowerCase() === naam.toLowerCase());
  const vast = VASTE.find(t => Themas.naam(t).toLowerCase() === naam.toLowerCase());
  if (!bestaat) { eigenThemas.push(vast || naam); bewaarThemas(); }
  return bestaat || vast || naam;
}
function nieuwThema() {
  const f = maak('form'), inp = maak('input'), ok = maak('button', 'primair groot', 'Maak thema');
  inp.id = 'themaNaam'; inp.maxLength = 24; inp.placeholder = 'Bijvoorbeeld Vakantie'; inp.autocomplete = 'off'; inp.setAttribute('aria-label', 'Naam van het nieuwe thema');
  f.append(bladTitel('Nieuw thema'), inp, ok);
  f.onsubmit = e => {
    e.preventDefault();
    const naam = inp.value.trim();
    if (!naam || !geladen) return;
    const id = maakThema(naam);
    sluitBlad();
    toonDeel('thema', id);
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
    (Themas.eigen(id) || (PLEK.id && zonderJaar(id))) && !['alles', 'eigen', 'zonder'].includes(id) && rij(ICOON.weg, 'Thema verwijderen', () => verwijderThema(id), { klein: 'De liedjes zelf blijven staan', slot: true })));
};
function bewaarThemas() { try { localStorage.setItem(opslag('themas'), JSON.stringify(eigenThemas)); } catch {} }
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
  if (PLEK.pakket) try { gelijk(stand, pakketOnline) ? localStorage.removeItem('rewind.pakket') : localStorage.setItem('rewind.pakket', JSON.stringify(stand)); } catch {}
  tekenPakket(); teken(); toonStand();
}
const haalUitPakket = l => zetPakket({ ...pakketStand, weg: [...new Set([...pakketStand.weg, l.youtubeId])] });
$('pakketKnop').onclick = () => geladen && zetPakket({ ...pakketStand, aan: !pakketStand.aan });
$('pakketAlles').onclick = () => zetPakket({ ...pakketStand, weg: [] });
$('kopieer').onclick = async () => {
  try { await navigator.clipboard.writeText(pakket.map(l => `${l.artiest} - ${l.titel}`).join('\n')); $('kopieer').textContent = 'Gekopieerd'; } catch { $('kopieer').textContent = 'Kopiëren lukt niet'; }
  setTimeout(() => { $('kopieer').textContent = 'Kopieer de lijst'; }, 2000);
};

/* ---------- lijst ---------- */
function kaartRij(l) {
  const div = maak('div', 'lied'), open = maak('button', 'kaartopen'), mini = maak('span', 'mini'), t = maak('span', 'tekst'), meer = maak('button', 'rond meer');
  div.dataset.id = l.youtubeId;
  open.type = meer.type = 'button';
  mini.innerHTML = rug(l);
  t.append(maak('b', '', l.titel), maak('small', '', `${l.artiest} · ${l.jaar}`));
  if (Muziek.zonder(l)) t.append(maak('small', 'zondermuziek', 'Nog geen muziek'));
  else if (l.juist) { const s = maak('small', 'nagekeken', 'Nagekeken'); s.insertAdjacentHTML('afterbegin', ICOON.slot); t.append(s); }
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
  v.innerHTML = voor(l); a.innerHTML = rug(l);
  beeld.append(a, v);
  th.append(...Themas.van(l).map(t => maak('span', 'vlag', themaNaam(t))));
  const vast = vastThema() ? thema : '', eigen = Muziek.heeft(l.youtubeId) || !!l.muziek;
  const testvak = maak('div', 'testvak');
  testvak.hidden = true;
  toonBlad(bladTitel(l.titel), maak('p', 'klein-tekst', `${l.artiest} · ${eigen ? 'muziek gekoppeld' : 'nog geen muziek'}`), beeld, th, testvak, menulijst(
    eigen && rij(ICOON.speel, 'Beluister', () => beluister(l, testvak)),
    eigen && (l.juist ? rij(ICOON.slot, 'Ontgrendel de muziek', () => { if (Luister.ontgrendel(l)) { teken(); kaartMenu(alles().find(x => x.youtubeId === l.youtubeId)); } }, { klein: 'Nagekeken: dit is de juiste versie', slot: true })
      : rij(ICOON.open, 'Muziek klopt, vergrendel', () => { Luister.zet(l, true); teken(); kaartMenu(alles().find(x => x.youtubeId === l.youtubeId)); }, { slot: true })),
    !l.juist && rij(ICOON.noot, eigen ? 'Kies een ander muziekbestand' : 'Muziek koppelen', () => kiesMuziek(l), eigen ? {} : { klein: 'Kies een mp3 of m4a van dit toestel' }),
    rij(ICOON.beeld, 'Bewaar als afbeelding', () => toonBlad(bladTitel('Bewaar als afbeelding'), menulijst(
      rij(ICOON.beeld, 'Voorkant', () => bewaarPng(voor(l), l, 'voorkant')),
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
  $('nieuweKaart').hidden = !!PLEK.id && !Slot.isOpen();
  tekenLuister();
  if (deel === 'kaarten') {
    const z = $('zoek').value.trim();
    $('tegels').hidden = $('meer').hidden = !!z;
    $('zoekLijst').hidden = !z;
    if (z) { const g = zoekIn(alles(), z); $('zoekLijst').replaceChildren(...(g.length ? g.map(kaartRij) : [leegTekst('Niets gevonden.')])); } else tekenTegels();
  } else if (deel === 'thema') {
    const alle = inThema(thema), g = zoekIn(alle, $('zoekThema').value), vast = vastThema();
    $('themaTitel').textContent = themaNaam(thema);
    $('themaAantal').textContent = `${alle.length} ${alle.length === 1 ? 'liedje' : 'liedjes'}` + (!zonderJaar(thema) ? ', gekozen op jaartal' : '');
    $('themaMeer').hidden = $('themaKaart').hidden = thema === 'zonder';
    $('themaAlles').hidden = thema !== 'zonder';
    $('themaVink').hidden = !vast;
    $('themaKnoppen').classList.toggle('een', !vast);
    $('zoekThema').hidden = alle.length < 8;
    $('lijst').replaceChildren(...(g.length ? g.map(kaartRij) : [leegTekst(alle.length ? 'Niets gevonden.' : thema === 'zonder' ? 'Klaar! Alle kaarten hebben muziek.' : 'Nog geen liedjes in dit thema. Voeg er een toe of kies er uit de lijst.')]));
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
  if (teUploaden().length && $('ww').value.trim().length < 10) return meldOnline('Kies een familiewachtwoord van minstens 10 tekens.', true);
  if (!nogBewaren && !teUploaden().length) { // enkel de sleutel: even nakijken of hij werkt
    try { await GitHub.leesLijst(PLEK.songs); cloudFout = ''; $('token').value = ''; meldOnline('De sleutel werkt. Nieuwe kaarten gaan vanaf nu vanzelf naar de cloud.'); }
    catch (x) { GitHub.zetSleutel(''); meldOnline(x.message, true); }
    return toonStand();
  }
  publiceer(false);
};
const verstuurd = new Map(); // muziek die al bij GitHub ligt maar nog niet in een kaartenlijst staat
async function neemOver(daar) { // intussen vanaf een ander toestel gewijzigd: samenvoegen
  if (gelijk(daar, online)) return;
  lijst = structuredClone(Makers.voeg(daar, lijst, online));
  online = daar;
  bewaarConcept(); teken();
}
/* ---------- plaats in de cloud ---------- */
const PLAATS = 950e6, GROOT = 4e6; // GitHub laat 1 GB toe voor de hele site, we houden wat over. Boven 4 MB loont kleiner maken.
let vol = false, wwVraag = false, ruimte = null; // ruimte: wat er online staat
const alKlein = new Set((() => { try { return JSON.parse(localStorage.getItem('rewind.klein')) || []; } catch { return []; } })()); // hier hielp kleiner maken niet
const totaal = () => ruimte.reduce((t, b) => t + b.size, 0);
async function meetRuimte() {
  ruimte = await GitHub.lijstOnline();
  return ruimte;
}
const groteVan = l => { const b = ruimte?.find(b => b.path === Muziek.pad(l.youtubeId)); return b && b.size > GROOT && l.muziek && !alKlein.has(b.sha) ? b : null; };
async function tekenRuimte() {
  if (!geladen || !GitHub.heeftSleutel() || !Slot.isOpen()) return void ($('ruimteVak').hidden = true);
  if (!bezig) try { await meetRuimte(); } catch { return; }
  if (!ruimte) return;
  const mb = n => Math.round(n / 1e6), nu = totaal(), over = Math.max(0, Math.floor((PLAATS - nu) / 2.2e6));
  const hier = alles().filter(groteVan).length;
  $('ruimteVak').hidden = false;
  $('ruimteNu').textContent = mb(nu);
  $('ruimteMax').textContent = `van ${mb(PLAATS)} MB gebruikt`;
  $('ruimteMeter').style.width = Math.min(100, nu / PLAATS * 100) + '%';
  $('ruimteTekst').textContent = `Nog plaats voor ongeveer ${over} liedjes. Rewind maakt nieuwe muziek vanzelf kleiner voor ze online gaat.`;
  $('maakKlein').hidden = !hier || bezig;
  $('maakKlein').textContent = `Maak ${hier} ${hier === 1 ? 'liedje' : 'liedjes'} kleiner`;
  const ander = Makers.lijst.filter(m => m !== PLEK).map(m => [m, andere.filter(l => (l.maker || '') === m.id && groteVan(l)).length]).find(([, n]) => n);
  $('kleinElders').hidden = !ander || bezig;
  if (ander) { $('kleinElders').href = `beheer.html?plek=${ander[0].id || 'familie'}#delen`; $('kleinElders').textContent = `Bij ${ander[0].naam}: ${ander[1]} ${ander[1] === 1 ? 'liedje kan' : 'liedjes kunnen'} kleiner`; }
}
$('maakKlein').onclick = async () => {
  const ww = $('ww').value.trim() || Muziek.wachtwoord();
  if (ww.length < 10) { wwVraag = true; toonStand(); $('ww').focus(); return meldOnline('Vul eerst het familiewachtwoord in.', true); }
  await publiceer(false, true);
};
async function publiceer(vanzelf, verklein = false) {
  if (bezig) return;
  bezig = true;
  cloudFout = '';
  clearTimeout(cloudKlok);
  const ww = vanzelf ? Muziek.wachtwoord() : $('ww').value.trim() || (verklein ? Muziek.wachtwoord() : '');
  let muziek = ww.length < 10 ? [] : verklein ? alles().filter(l => groteVan(l) && !Muziek.info.get(l.youtubeId)?.nieuw) : teUploaden(), teveel = 0;
  const wakker = await navigator.wakeLock?.request('screen').catch(() => null); // het scherm blijft aan tijdens het uploaden
  const meld = (tekst, fout) => { if (!vanzelf) meldOnline(tekst, fout); };
  const knopje = $('online').querySelector('button');
  knopje.disabled = true;
  toonCloud('bezig', 'Bezig met je Rewind-kaarten naar de cloud te uploaden…');
  try {
    meld('Controleren…');
    await neemOver(await GitHub.leesLijst(PLEK.songs));
    if (muziek.length && !verklein) {
      await meetRuimte().catch(() => { ruimte ||= []; });
      const past = Math.max(0, Math.floor((PLAATS - totaal()) / 2.2e6));
      teveel = Math.max(0, muziek.length - past);
      muziek = muziek.slice(0, past);
    }
    // één wachtwoord voor alles: het moet passen op wat al in de kluis zit
    const bestaand = online.concat(andere).find(l => l.muziek);
    if (muziek.length && bestaand && ww !== Muziek.wachtwoord()) {
      try { await Muziek.haal(bestaand.youtubeId, ww); }
      catch (x) { throw new Error(x.message === 'wachtwoord' ? 'Dit is niet het familiewachtwoord dat je eerder koos.' : 'Het wachtwoord kon niet gecontroleerd worden. Probeer het binnen enkele minuten opnieuw.'); }
    }
    // per 10 liedjes: lukt het halverwege niet, dan blijft wat al online staat bewaard
    for (let i = 0; !i || i < muziek.length; i += 10) {
      const groep = muziek.slice(i, i + 10);
      const bestanden = groep.map(l => {
        const id = l.youtubeId, groot = verklein && groteVan(l), wat = groot ? groot.sha : Muziek.info.get(id), al = verstuurd.get(id); // na een fout hoeft hetzelfde bestand niet opnieuw
        return { pad: Muziek.pad(id), was: l.muziek,
          bytes: async () => {
            if (!groot) return Muziek.versleutel(id, ww);
            const oud = await GitHub.leesBlob(groot.sha), k = await Muziek.verklein(oud, ww);
            return k.length < oud.length * .9 ? k : oud;
          },
          sha: al && al.wat === wat && al.ww === ww ? al.sha : '', klaar: sha => verstuurd.set(id, { sha, wat, ww }) };
      });
      let begin, beginStand, nieuw, stand, versie;
      await GitHub.zetOnline(bestanden, async kop => {
        await neemOver(await GitHub.leesLijst(PLEK.songs, kop));
        begin = structuredClone(lijst); beginStand = structuredClone(pakketStand);
        const nu = new Map(lijst.concat(pakket).map(l => [l.youtubeId, l.muziek]));
        // vervangt iemand intussen zelf het bestand, dan blijven we ervan af
        if (verklein) for (const [i, l] of groep.entries()) bestanden[i].overslaan = String(nu.get(l.youtubeId)) !== String(bestanden[i].was);
        versie = new Map(groep.filter((l, i) => !bestanden[i].overslaan).map(l => [l.youtubeId, nu.get(l.youtubeId) ? Number(nu.get(l.youtubeId)) + 1 : true]));
        nieuw = lijst.map(l => (versie.has(l.youtubeId) ? { ...l, muziek: versie.get(l.youtubeId) } : l));
        stand = structuredClone(pakketStand);
        for (const l of groep) if (l.pakket && versie.has(l.youtubeId)) stand.muziek[l.youtubeId] = versie.get(l.youtubeId);
        const uit = [{ pad: PLEK.songs, bytes: new TextEncoder().encode(JSON.stringify(nieuw, null, 2) + '\n') }];
        if (!gelijk(stand, pakketOnline)) uit.push({ pad: 'pakket.json', bytes: new TextEncoder().encode(JSON.stringify(stand) + '\n') });
        return uit;
      }, 'Kaarten bijgewerkt via Rewind', n => {
        const t = muziek.length && `${verklein ? 'Muziek kleiner maken' : 'Muziek online zetten'}: ${Math.min(i + n, muziek.length)} van ${muziek.length}. Laat dit scherm open…`;
        meld(t || 'Uploaden…');
        if (t) toonCloud('bezig', t);
      });
      if (groep.length) { Muziek.zetWachtwoord(ww); await Muziek.staatOnline(versie); }
      if (verklein) for (const b of bestanden) alKlein.add(b.sha);
      // wat je tijdens het uploaden nog aanpaste, blijft staan en gaat daarna mee
      lijst = gelijk(lijst, begin) ? nieuw : structuredClone(Makers.voeg(nieuw, lijst, begin));
      online = structuredClone(nieuw);
      pakketOnline = structuredClone(stand);
      zetPakket(gelijk(pakketStand, beginStand) ? stand : { ...pakketStand, muziek: { ...stand.muziek } });
      Makers.onthoudVers(PLEK.id, nieuw);
      bewaarConcept();
    }
    $('token').value = '';
    if (verklein) { vol = wwVraag = false; try { localStorage.setItem('rewind.klein', JSON.stringify([...alKlein])); } catch {} }
    if (teveel) { vol = true; throw new Error(`De cloud zit vol: ${teveel} ${teveel === 1 ? 'liedje kon' : 'liedjes konden'} er niet meer bij. Maak bij Online zetten eerst muziek kleiner.`); }
    meld('Alles staat online. Binnen 1 à 2 minuten zien alle gsm\'s het.');
  } catch (x) {
    if (x.message === 'wachtwoord') x = new Error('Dat is niet het familiewachtwoord.');
    if (verklein && /wachtwoord/.test(x.message)) { wwVraag = true; cloudFout = ''; }
    meld(x.message, true);
    if (!wwVraag) cloudFout = x.message;
    if (/sleutel/.test(x.message)) $('tokenVeld').hidden = false;
  }
  knopje.disabled = false;
  bezig = false;
  wakker?.release().catch(() => {});
  if (!$('deel-delen').hidden) tekenRuimte();
  laatst = Date.now();
  bewaarConcept(); teken();
}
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
$('download').onclick = () => geladen && download(PLEK.songs, new Blob([JSON.stringify(lijst, null, 2) + '\n'], { type: 'application/json' }));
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
      const jaar = Number(x.jaar);
      if (!/^[\w-]{11}$/.test(x.youtubeId) || !x.titel || !x.artiest || !Number.isInteger(jaar)) continue;
      if (lijst.some(l => l.youtubeId === x.youtubeId)) continue;
      // een kaart van iemand anders krijgt hier een eigen QR-code
      lijst.push({ id: vrijId(), youtubeId: andere.some(l => l.youtubeId === x.youtubeId) ? Muziek.nieuweSleutel() : x.youtubeId, ...(Number.isInteger(x.kleur) && { kleur: x.kleur }), artiest: String(x.artiest), titel: String(x.titel), jaar, soloOfGroep: x.soloOfGroep === 'groep' ? 'groep' : 'solo',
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
  return (await Promise.all([haal('Bricolage Grotesque', '200 800', 'bricolage-grotesque-latin-opsz-normal.woff2'), haal('Poppins', '700', 'poppins-latin-700-normal.woff2'),
    ...(PLEK.ontwerp === 'verloop' ? [haal('Open Sans', '700', 'open-sans-latin-700-normal.woff2'), haal('Open Sans', '400;font-style:italic', 'open-sans-latin-400-italic.woff2')] : [])])).join('');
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
  $('drukVoorbeeld').innerHTML = k.length ? `<div>${voor(k[0])}</div><div>${rug(k[0])}</div>` : '';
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
let achtergrond = null, verlopen = null;
const VERLOOP = /<rect width="630" height="630" fill="#17122E"\/>(?:<radialGradient.*?<\/radialGradient><circle [^>]*\/>)+/;
async function maakFoto(inhoud) {
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 630 630" width="1488" height="1488">${inhoud}</svg>`);
  await img.decode();
  const c = maak('canvas');
  c.width = c.height = 1488; // 63 mm op 600 dpi
  c.getContext('2d').drawImage(img, 0, 0, 1488, 1488);
  return c.toDataURL('image/jpeg', .95);
}
const maakAchtergrond = () => maakFoto(VERLOOP.exec(voorkant('rewind', { rond: false }))[0]);
const maakVerlopen = () => Promise.all(Verloop.KLEUREN.map((_, i) => maakFoto(Verloop.vlak(i))));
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
    const eigen = PLEK.ontwerp === 'verloop', foto = eigen ? await (verlopen ||= maakVerlopen()) : await (achtergrond ||= maakAchtergrond());
    const achter = eigen ? l => `<img src="${foto[Verloop.kleur(l)]}" alt="">` + rug(l, { rond: false, kaal: true }) : drukAchter;
    const voorzijde = eigen ? l => voor(l, { rond: false }) : l => drukVoor(l, foto);
    const vellen = [];
    for (let i = 0; i < keuze.length; i += 12) {
      const groep = keuze.slice(i, i + 12), ruggen = groep.map(achter);
      vellen.push(maakVel(groep.map(voorzijde)));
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
    achtergrond = verlopen = null;
    $('drukFout').textContent = 'Het afdrukken kon niet starten. Probeer het nog eens.';
    $('drukFout').hidden = false;
  }
  $('druk').textContent = 'Afdrukken';
  $('druk').disabled = false;
};

/* ---------- beluisteren ---------- */
let testNr = 0;
function stopTest() {
  testNr++;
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
  const g = Muziek.geluid;
  g.controls = true;
  vulTest(vak, g);
  try {
    await Muziek.laad(l.youtubeId);
    if (mijn !== testNr) return Muziek.ruim();
    Muziek.zetEinde(0);
    g.onerror = () => testInfo('Dit bestand kan niet afgespeeld worden. Kies een mp3 of m4a.');
    testInfo(`Bestand: ${Muziek.ids.get(l.youtubeId)}`);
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
    toonStand(); teken();
    kaartMenu(l);
    $('blad').querySelector('.menulijst button').click(); // meteen laten horen
  };
  inp.click();
}
const lettersKlaar = Promise.all(["800 56px 'Bricolage Grotesque'", "700 44px 'Bricolage Grotesque'", "700 60px Poppins", "700 42px 'Open Sans'", "italic 400 41px 'Open Sans'"].map(f => document.fonts.load(f))).catch(() => {});
(async () => {
  await lettersKlaar;
  leeg();
  try {
    // met sleutel rechtstreeks uit GitHub, zodat je altijd de allerlaatste versie bewerkt
    online = GitHub.heeftSleutel() ? await GitHub.leesLijst(PLEK.songs).catch(() => null) : null;
    if (!online) {
      const r = await fetch(PLEK.songs, { cache: 'no-cache' });
      if (!r.ok) throw 0;
      online = await r.json();
    }
  } catch { return $('tegels').replaceChildren(leegTekst('De kaarten konden niet geladen worden. Controleer je internet en herlaad de pagina.')); }
  let concept = null;
  try { concept = JSON.parse(localStorage.getItem(SLEUTEL)); } catch {}
  let basis = null;
  try { basis = JSON.parse(localStorage.getItem(BASIS)); } catch {}
  lijst = structuredClone(Makers.voeg(online, concept, basis));
  andere = (await Promise.all(Makers.lijst.filter(m => m !== PLEK).map(m => fetch(m.songs, { cache: 'no-cache' }).then(r => (r.ok ? r.json() : [])).then(l => l.map(x => ({ ...x, maker: m.id }))).catch(() => [])))).flat();
  if (!PLEK.pakket) { pakket = []; pakketStand = Themas.netjes({ aan: false }); pakketOnline = structuredClone(pakketStand); $('pakketVak').hidden = true; }
  else [pakket, pakketStand, pakketOnline] = await (async () => {
    const daar = Themas.netjes(GitHub.heeftSleutel() && await GitHub.leesLijst('pakket.json').catch(() => null) || await Themas.pakketOnline());
    return [await Themas.heelPakket(), await Themas.pakketStand(daar), daar];
  })();
  merkMuziek();
  if (PLEK.pakket && gelijk(pakketStand, pakketOnline)) try { localStorage.removeItem('rewind.pakket'); } catch {}
  await Muziek.klaar;
  for (const l of lijst) await Muziek.verhuis(l.id, l.youtubeId).catch(() => {});
  $('ww').value = Muziek.wachtwoord();
  if (document.readyState === 'loading') await new Promise(r => document.addEventListener('DOMContentLoaded', r)); // luister.js moet er zijn
  geladen = true;
  tekenPakket(); tekenKeuze(); tekenSlot();
  bewaarConcept(); volgAdres();
})();
tekenSlot();
if (location.hash === '#print') for (const d of ['kaarten', 'print']) $('deel-' + d).hidden = d !== 'print';
