'use strict';
const $ = id => document.getElementById(id);
const icoon = naam => `<svg><use href="#i-${naam}"/></svg>`;

/* ---------- instellingen ---------- */
const standaard = { duur: 0, aftel: 3, metRad: false, wakker: true, geluid: true, themas: [] };
let inst = { ...standaard };
try { inst = { ...standaard, ...JSON.parse(localStorage.getItem('rewind.inst')) }; } catch {}
function bewaar() { try { localStorage.setItem('rewind.inst', JSON.stringify(inst)); } catch {} }

function keuzeKnoppen(vak, waarde, kies) {
  const knoppen = [...vak.querySelectorAll('button')];
  const toon = w => knoppen.forEach(b => b.setAttribute('aria-pressed', String(Number(b.value) === w)));
  knoppen.forEach(b => { b.type = 'button'; b.onclick = () => { toon(Number(b.value)); kies(Number(b.value)); }; });
  toon(waarde);
}
document.querySelectorAll('[data-keuze]').forEach(v => {
  const k = v.dataset.keuze;
  keuzeKnoppen(v, inst[k], w => { inst[k] = w; bewaar(); });
});
for (const k of ['metRad', 'wakker', 'geluid']) {
  $(k).checked = inst[k];
  $(k).onchange = () => { inst[k] = $(k).checked; bewaar(); houdWakker(); };
}

/* ---------- geluidjes ---------- */
const effect = noten => { if (inst.geluid) Show.effect(noten); };

/* ---------- scherm aan houden ---------- */
let slot = null;
async function houdWakker() {
  if (!('wakeLock' in navigator)) { $('wakkerNiet').hidden = false; return; }
  try {
    if (inst.wakker && !slot && document.visibilityState === 'visible') {
      slot = await navigator.wakeLock.request('screen');
      slot.onrelease = () => { slot = null; };
    } else if (!inst.wakker && slot) { await slot.release(); slot = null; }
  } catch { /* bv. batterijbesparing */ }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') houdWakker();
  else if (huidig === 'scan') { stopCamera(); toonScanFout('De camera is gestopt.'); }
});
document.addEventListener('click', houdWakker);

/* ---------- schermen ---------- */
let huidig = 'start';
let modus = 'vrij'; // 'vrij' of 'spel' (met ploegen)
let beurt = 0; // maakt oude timers en scans ongeldig
const TABS = ['start', 'muziek', 'regels', 'instellingen'], ONDER = { muziek: 'instellingen' }, DONKER = ['scan', 'radscherm', 'aftellen', 'spelen', 'film'];
// lichte pagina's, donker zodra er gespeeld wordt; de menubalk staat enkel op de hoofdpagina's
function kleed(naam) {
  const h = document.documentElement;
  h.classList.toggle('donker', DONKER.includes(naam));
  h.classList.toggle('vol', naam === 'winst');
  document.body.classList.toggle('metbalk', TABS.includes(naam));
  $('balk').hidden = !TABS.includes(naam);
  $('balk').querySelectorAll('button').forEach(b => (b.dataset.naar === (ONDER[naam] || naam) ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  document.querySelector('meta[name=theme-color]').content = naam === 'start' ? '#FFC94D' : DONKER.includes(naam) ? '#17122E' : '#FFF6EE';
}
function toonScherm(naam) {
  beurt++;
  if (huidig === 'scan') stopCamera();
  if (huidig === 'spelen') stopSpeler();
  if (huidig === 'muziek') stopProef();
  document.querySelectorAll('main > section').forEach(s => { s.hidden = s.id !== naam; });
  huidig = naam;
  window.scrollTo(0, 0);
  if (naam === 'start') toonStart();
  if (naam === 'muziek') tekenMuziek();
  if (naam === 'instellingen') tekenVrijThema();
  kleed(naam);
  if (naam !== 'film') $('video').pause();
  // zo gaat de terugknop van de gsm naar het startscherm in plaats van uit de app
  if (naam !== 'start' && !history.state?.rewind) history.pushState({ rewind: true }, '');
  else if (naam === 'start' && history.state?.rewind) history.back();
}
window.addEventListener('popstate', () => { if (huidig !== 'start') toonScherm('start'); });
function terug() {
  if (huidig === 'film') return toonScherm('regels');
  if (huidig === 'muziek') return toonScherm('instellingen');
  if (huidig === 'ploegen') return toonScherm('offline');
  const inBeurt = ['scan', 'radscherm', 'spelen'].includes(huidig);
  if (modus === 'spel' && inBeurt) toonBord(); else toonScherm('start');
}
document.querySelectorAll('[data-naar]').forEach(b => { b.onclick = () => toonScherm(b.dataset.naar); });
document.querySelectorAll('[data-terug]').forEach(b => { b.onclick = terug; });

/* ---------- liedjes: de online lijst, aangevuld met wat op dit toestel nog niet online staat ---------- */
let liedjes = null; // kaartsleutel -> liedje
async function laadLiedjes() {
  const [eigen, pakket] = await Promise.all([Makers.laad(), Themas.pakket()]);
  liedjes = new Map(pakket.concat(eigen).map(l => [l.youtubeId, l])); // eigen liedjes gaan voor
}
// wie een eigen plek heeft op dit toestel, vindt die meteen terug
try {
  const m = Makers.vind(localStorage.getItem('rewind.plek'));
  if (m.id && localStorage.getItem('rewind.slot') === m.slot) {
    const klein = document.createElement('small');
    klein.textContent = 'Maak kaarten en speel ermee';
    $('mijnPlek').append(`Dag ${m.naam}, naar jouw plek`, klein);
    $('mijnPlek').href = 'beheer.html?plek=' + m.id;
    $('mijnPlek').hidden = false;
  }
} catch {}
const letters = Promise.all(["800 56px 'Bricolage Grotesque'", "700 44px 'Bricolage Grotesque'", "700 60px Poppins", "700 42px 'Open Sans'", "italic 400 41px 'Open Sans'"].map(f => document.fonts.load(f))).catch(() => {});
const geladen = Promise.all([laadLiedjes().catch(() => {}), Muziek.klaar, letters]).then(async () => {
  for (const l of liedjes?.values() || []) await Muziek.verhuis(l.id, l.youtubeId).catch(() => {});
});
const isGroep = l => l.soloOfGroep === 'groep';
const kaartCode = l => Muziek.code(l.youtubeId);
const kaartRug = l => kaartAchter({ ...l, groep: isGroep(l) }, l.maker);

/* ---------- willekeurig liedje, zonder kaart ---------- */
let gespeeld = new Set(); // dit bezoek, in vrije modus
const speelbaar = themas => [...(liedjes?.values() || [])].filter(l => Makers.telt(l) && Muziek.kan(l) && Themas.past(l, themas));
const themaNamen = t => (t.length ? t.map(Themas.naam).join(', ') : 'alles');
async function tekenVrijThema() {
  await geladen;
  $('vrijThemaTekst').textContent = themaNamen(inst.themas);
  Makers.kiezer($('vrijThema'), () => { inst.themas = []; bewaar(); tekenVrijThema(); });
  Themas.kiezer($('vrijThema'), speelbaar([]), inst.themas, t => { inst.themas = t; bewaar(); $('vrijThemaTekst').textContent = themaNamen(t); });
}
function kiesWillekeurig(al) {
  const alles = speelbaar(modus === 'spel' ? spel.themas : inst.themas);
  const nieuw = alles.filter(l => !al.has(l.youtubeId));
  const pot = nieuw.length ? nieuw : alles; // alles gehad? dan opnieuw
  return pot[Math.floor(Math.random() * pot.length)];
}
// een melding met een knop die je meteen naar je muziek brengt
function meldMuziek(vak, tekst) {
  const b = document.createElement('button');
  b.className = 'klein';
  b.textContent = 'Muziek koppelen';
  b.onclick = () => toonScherm('muziek');
  vak.replaceChildren(tekst, b);
  vak.hidden = false;
  vak.scrollIntoView({ block: 'center', behavior: 'smooth' });
}
function meldGeenLied(vak) {
  if (!liedjes) { vak.textContent = 'De liedjeslijst kon niet geladen worden. Controleer je internet.'; vak.hidden = false; }
  else if (!speelbaar([]).length) meldMuziek(vak, 'Er is nog geen muziek op dit toestel. Koppel eerst je muziekbestanden.');
  else { vak.textContent = 'In dit thema zijn nog geen liedjes met muziek. Kies een ander thema.'; vak.hidden = false; }
}
async function speelWillekeurig(al, meld) {
  meld.hidden = true;
  await geladen;
  if (!liedjes) await laadLiedjes().catch(() => {});
  const l = liedjes && kiesWillekeurig(al);
  l ? start(l) : meldGeenLied(meld);
}
$('verras').onclick = () => { modus = 'vrij'; speelWillekeurig(gespeeld, $('startMelding')); };

/* ---------- scanner ---------- */
let stroom = null;
const doek = document.createElement('canvas');
const beeldvlak = doek.getContext('2d', { willReadFrequently: true });

function stopCamera() {
  $('lamp').hidden = true;
  $('lamp').setAttribute('aria-pressed', 'false');
  stroom?.getTracks().forEach(t => t.stop());
  stroom = null;
  $('camera').srcObject = null;
}
function toonScanFout(tekst) {
  $('scanMelding').textContent = tekst;
  $('scanMelding').hidden = false;
  $('opnieuwScannen').hidden = false;
}
async function startScan() {
  toonScherm('scan');
  stopCamera();
  $('scanMelding').hidden = true;
  $('opnieuwScannen').hidden = true;
  const mijn = beurt;
  let nieuw;
  try {
    nieuw = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
  } catch {
    if (mijn === beurt) toonScanFout('De camera kan niet starten. Geef toestemming voor de camera in je browser, of speel zonder kaart.');
    return;
  }
  if (mijn !== beurt) { nieuw.getTracks().forEach(t => t.stop()); return; }
  stroom = nieuw;
  const v = $('camera');
  v.srcObject = stroom;
  try { await v.play(); } catch {}
  if (mijn !== beurt || stroom !== nieuw) return;
  $('lamp').hidden = !nieuw.getVideoTracks()[0].getCapabilities?.().torch;
  scanBeeld(mijn, stroom);
}
$('lamp').onclick = async () => {
  const aan = $('lamp').getAttribute('aria-pressed') !== 'true';
  try {
    await stroom.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: aan }] });
    $('lamp').setAttribute('aria-pressed', String(aan));
  } catch { $('lamp').hidden = true; }
};
function scanBeeld(mijn, bron) {
  if (mijn !== beurt || stroom !== bron) return;
  const v = $('camera');
  if (v.readyState >= 2 && v.videoWidth) {
    const schaal = Math.min(1, 640 / v.videoWidth);
    doek.width = v.videoWidth * schaal;
    doek.height = v.videoHeight * schaal;
    beeldvlak.drawImage(v, 0, 0, doek.width, doek.height);
    const beeld = beeldvlak.getImageData(0, 0, doek.width, doek.height);
    const qr = jsQR(beeld.data, beeld.width, beeld.height, { inversionAttempts: 'attemptBoth' });
    if (qr && qr.data) { stopCamera(); verwerk(qr.data); return; }
  }
  setTimeout(() => scanBeeld(mijn, bron), 120);
}
$('naarScan').onclick = () => { modus = 'vrij'; startScan(); };
$('opnieuwScannen').onclick = startScan;
$('volgende').onclick = () => { modus === 'spel' ? volgendeBeurt() : zonderKaart ? speelWillekeurig(gespeeld, $('speelMelding')) : startScan(); };
$('scanZonder').onclick = () => (modus === 'spel' ? $('spelVerras') : $('verras')).click();

let lied = null, vraag = null, zonderKaart = false;
async function verwerk(code) {
  const mijn = beurt;
  const sleutel = Muziek.leesCode(code);
  const oud = /^rewind:(\d{4})$/.exec(code.trim()); // eerste proefkaarten
  if (!sleutel && !oud) return toonScanFout('Dit is geen Rewind-kaart.');
  await geladen;
  if (!liedjes) await laadLiedjes().catch(() => {});
  if (mijn !== beurt) return;
  if (sleutel && !liedjes?.has(sleutel)) await laadLiedjes().catch(() => {}); // misschien een gloednieuwe kaart
  if (mijn !== beurt) return;
  const l = sleutel ? liedjes?.get(sleutel) || { youtubeId: sleutel, onbekend: true } : [...(liedjes?.values() || [])].find(l => l.id === oud[1]);
  if (!l) return toonScanFout(`Onbekende kaart (${oud[1]}).`);
  if (!Muziek.kan(l)) {
    toonScanFout('');
    if (l.onbekend) $('scanMelding').textContent = 'Deze kaart staat nog niet op dit toestel. Open Rewind even met internet en probeer opnieuw.';
    else meldMuziek($('scanMelding'), waaromStil(l));
    return;
  }
  if (modus === 'spel' && alGespeeld(l.youtubeId)) return toonScanFout('Deze kaart is al gespeeld. Neem een andere.');
  navigator.vibrate?.(80);
  $('zoekvak').classList.add('raak');
  await new Promise(r => setTimeout(r, 350));
  $('zoekvak').classList.remove('raak');
  if (mijn === beurt) start(l, true);
}
let onderweg = null; // muziek die uit de familiekluis komt
const haalMuziek = l => Muziek.haal(l.youtubeId, undefined, l.muziek).catch(() => {});
function start(l, metKaart = false) {
  lied = l;
  zonderKaart = !metKaart;
  gespeeld.add(l.youtubeId);
  onderweg = Muziek.teHalen(l) && Muziek.kan(l) ? haalMuziek(l) : null; // al ophalen tijdens het aftellen
  vraag = null;
  metOpdracht() ? startRad() : telAf();
}
function waaromStil(l) {
  if (!l.muziek) return 'Bij deze kaart is nog geen muziek gekoppeld.';
  if (!Muziek.wachtwoord()) return 'De muziek van deze kaart staat in jullie cloud. Typ één keer het familiewachtwoord.';
  return navigator.onLine ? 'De muziek kon niet opgehaald worden. Probeer opnieuw of kijk je familiewachtwoord na.' : 'Deze muziek staat nog niet op dit toestel en je hebt geen internet.';
}

/* ---------- kleurenrad ---------- */
const vakken = Show.VAKKEN;
Show.tekenRad($('plaatRad'));
$('plaatTv').innerHTML = Cas.svg('presenteer');
Cas.zet($('casThuis'), 'hoi', Cas.groet());
Cas.zet($('casFilm'), 'presenteer');
Show.tekenRad($('rad'));
let hoek = 0;
// draait het rad in de app? (origineel: pas na het afdrukken)
const metOpdracht = () => (modus === 'spel' && spel.soort === 'raad' ? spel.volgorde === 'rad' : inst.metRad);
let naHetRad = null; // na het afdrukken gaat het verder met het antwoord, niet met de muziek
function startRad(daarna = null) {
  naHetRad = daarna;
  toonScherm('radscherm');
  $('uitslag').textContent = '';
  $('draaiRad').hidden = false;
  $('draaiRad').disabled = false;
  $('radVerder').hidden = true;
  $('radVerder').textContent = daarna ? 'Verder' : 'Start muziek';
}
$('draaiRad').onclick = () => {
  const mijn = beurt, i = Math.floor(Math.random() * 4);
  $('draaiRad').disabled = true;
  // midden van vak i bovenaan, na 4 volle toeren
  hoek = Math.ceil(hoek / 360) * 360 + 1440 + (360 - (i * 90 + 45)) + (Math.random() * 60 - 30);
  $('rad').style.transform = `rotate(${hoek}deg)`;
  setTimeout(() => {
    if (mijn !== beurt) return;
    vraag = vakken[i];
    $('uitslag').textContent = vraag.zin;
    effect([660, 880]);
    $('uitslag').style.color = vraag.kleur;
    $('draaiRad').hidden = true;
    $('radVerder').hidden = false;
  }, 3100);
};
$('radVerder').onclick = () => { const d = naHetRad; naHetRad = null; d ? d() : telAf(); };

/* ---------- aftellen ---------- */
function telAf() {
  if (!inst.aftel) return speel();
  toonScherm('aftellen');
  Cas.zet($('casTel'), 'luister');
  const mijn = beurt;
  let n = inst.aftel;
  (function tik() {
    if (mijn !== beurt) return;
    if (n === 0) return speel();
    $('cijfer').textContent = n--;
    setTimeout(tik, 1000);
  })();
}

/* ---------- afspelen: het muziekbestand dat bij de kaart hoort ---------- */
let volledig = false; // na het antwoord toch het hele liedje
const maxDuur = () => (volledig ? 0 : inst.duur);

let staat = 'laden';
const golf = Show.golven($('deksel'));
const teksten = { laden: 'Laden…', speelt: 'Luister maar…', wacht: 'Tik om te starten', pauze: 'Gepauzeerd', klaar: 'Afgelopen' };
function zetStaat(nieuw) {
  staat = nieuw;
  const speelt = nieuw === 'speelt';
  $('vak').classList.toggle('speelt', speelt);
  golf.speel(speelt);
  $('status').textContent = teksten[nieuw] || '';
  $('grootStart').hidden = nieuw !== 'wacht';
  $('pauze').innerHTML = icoon(speelt || nieuw === 'laden' ? 'pauze' : 'speel');
  $('pauze').setAttribute('aria-label', speelt || nieuw === 'laden' ? 'Pauze' : 'Verder');
  if (speelt) $('speelMelding').hidden = true;
}
function speelFout(tekst, metKnop = false) {
  zetStaat('fout');
  if (metKnop) return meldMuziek($('speelMelding'), tekst);
  $('speelMelding').textContent = tekst;
  $('speelMelding').hidden = false;
}

const { geluid } = Muziek;
const eigenBezig = () => huidig === 'spelen' && Muziek.actief();
geluid.addEventListener('playing', () => { if (eigenBezig()) zetStaat('speelt'); });
geluid.addEventListener('pause', () => { if (eigenBezig() && staat === 'speelt') zetStaat('pauze'); });
geluid.addEventListener('ended', () => { if (eigenBezig()) zetStaat('klaar'); });
geluid.addEventListener('error', () => { if (eigenBezig()) speelFout('Je gsm kan dit muziekbestand niet afspelen. Kies een mp3 of m4a.', true); });
function startGeluid() {
  geluid.play().catch(e => { if (eigenBezig() && e.name === 'NotAllowedError') zetStaat('wacht'); });
}
async function speelEigen() {
  const mijn = beurt;
  try { await Muziek.laad(lied.youtubeId); }
  catch { if (mijn === beurt) speelFout('Het muziekbestand is niet meer gevonden. Voeg het opnieuw toe.', true); return; }
  if (mijn !== beurt) { Muziek.ruim(); return; }
  Muziek.zetEinde(maxDuur());
  // geen titel op het vergrendelscherm
  if ('mediaSession' in navigator && window.MediaMetadata) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: 'Raad het liedje', artist: 'Rewind' });
  }
  stil ? zetStaat('pauze') : startGeluid();
}

let stil = false; // iemand drukte al af terwijl de muziek nog aan het laden was
async function begin() {
  const mijn = beurt;
  stil = false;
  zetStaat('laden');
  $('speelMelding').hidden = true;
  if (Muziek.teHalen(lied) && Muziek.kan(lied)) {
    onderweg ||= haalMuziek(lied);
    // staat er al een oudere versie op dit toestel, dan wachten we niet te lang op de nieuwe
    await (Muziek.heeft(lied.youtubeId) ? Promise.race([onderweg, new Promise(r => setTimeout(r, 6000))]) : onderweg);
    onderweg = null;
    if (mijn !== beurt) return;
  }
  Muziek.heeft(lied.youtubeId) ? speelEigen() : speelFout(waaromStil(lied), true);
}
function speel() {
  toonScherm('spelen');
  golf.nieuw();
  maakVakLeeg();
  if (modus === 'spel') beginBeurt();
  begin();
}
// het speelscherm klaarzetten, zonder knoppen van een vorig liedje
function maakVakLeeg() {
  sluitAntwoord();
  $('drukVak').replaceChildren();
  volledig = false;
  $('extra').hidden = true;
  $('heel').hidden = true;
  $('volgende').hidden = true;
  $('volgende').textContent = modus === 'spel' ? 'Volgende beurt' : zonderKaart ? 'Volgend liedje' : 'Volgende kaart';
  $('toon').hidden = modus === 'spel';
  $('leg').hidden = $('plaatsen').hidden = $('overslaan').hidden = $('micro').hidden = $('oordeel').hidden = true;
  toonOpdracht();
  $('volgende').classList.add('primair');
  $('jaarVraag').hidden = true;
}
function stopSpeler() {
  staat = 'laden';
  Muziek.ruim();
}
$('grootStart').onclick = startGeluid;
$('pauze').onclick = () => {
  if (staat === 'klaar' || staat === 'fout') return begin();
  if (Muziek.actief()) geluid.paused ? startGeluid() : geluid.pause();
};
$('opnieuw').onclick = begin;
$('heel').onclick = () => { volledig = true; $('heel').hidden = true; begin(); };

/* voortgang */
const klok = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
setInterval(() => {
  if (huidig !== 'spelen') return;
  let nu = 0, tot = 0;
  if (Muziek.actief()) { nu = geluid.currentTime; tot = geluid.duration; }
  tot = Number.isFinite(tot) && tot > 0 ? tot : 0;
  if (maxDuur()) tot = Math.min(tot || maxDuur(), maxDuur());
  $('tijdNu').textContent = klok(Math.min(nu, tot || nu));
  $('tijdTot').textContent = klok(tot);
  $('tijdMeter').style.width = tot ? Math.min(100, nu / tot * 100) + '%' : '0';
}, 300);

/* ---------- antwoord: de kaart draait om ---------- */
function regel(klasse, tekst) {
  const p = document.createElement('p');
  p.className = klasse;
  p.textContent = tekst;
  return p;
}
function toonOpdracht() {
  $('opdracht').hidden = !vraag;
  if (!vraag) return;
  $('opdracht').textContent = vraag.zin;
  $('opdracht').style.setProperty('--k', vraag.kleur);
  $('opdracht').classList.toggle('donker', vraag.kleur === '#FFD93D');
}
function sluitAntwoord() {
  $('antwoord').hidden = true;
  $('omdraai').hidden = true;
  $('omdraai').replaceChildren();
  $('vak').classList.remove('onthuld');
}
function toonAntwoord(uitslag) {
  $('antwoord').replaceChildren(...(uitslag ? [uitslag] : []));
  if (lied.onbekend) $('antwoord').append(regel('titel', 'Draai je kaart om: het antwoord staat op de achterkant.'));
  else {
    const flip = document.createElement('div');
    flip.className = 'flip';
    flip.setAttribute('role', 'img');
    flip.setAttribute('aria-label', `${lied.artiest}, ${lied.titel}, ${lied.jaar}, ${isGroep(lied) ? 'groep' : 'solo'}`);
    flip.innerHTML = `<div>${kaartVoor(kaartCode(lied), lied.maker, { kleur: lied.kleur })}</div><div>${kaartRug(lied)}</div>`;
    if (lied.maker && vraag?.naam === 'Solo of groep') $('antwoord').append(regel('titel', isGroep(lied) ? 'Het is een groep.' : 'Het is een solozanger.')); // staat niet op elk kaartontwerp
    $('omdraai').replaceChildren(flip);
    $('omdraai').hidden = false;
    $('vak').classList.add('onthuld');
  }
  $('antwoord').hidden = !$('antwoord').childElementCount;
  $('toon').hidden = true;
  $('volgende').hidden = false;
  $('heel').hidden = !inst.duur;
}
$('toon').onclick = () => { toonAntwoord(); if (modus === 'spel') naAntwoord(); };

/* ---------- muziek koppelen ---------- */
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const alsApp = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
$('iosTip').hidden = !isIOS || alsApp;

function meldImport(tekst) { $('importMelding').textContent = tekst; $('importMelding').hidden = false; }
async function voegToe(paren) {
  let ok = 0;
  for (const [id, f] of paren) {
    try { await Muziek.bewaarBestand(id, f); ok++; }
    catch { meldImport('Bewaren lukt niet. Waarschijnlijk is er te weinig vrije ruimte, of gebruik je een privévenster.'); break; }
  }
  tekenMuziek();
  return ok === paren.length;
}
let muziekDeel = -1; // 0 = nog te koppelen, 1 = gekoppeld
const muziekKeuze = $('muziekKeuze').querySelectorAll('button');
muziekKeuze.forEach(b => { b.onclick = () => { muziekDeel = Number(b.value); $('zoekMuziek').value = ''; tekenMuziek(); }; });
$('zoekMuziek').oninput = () => tekenMuziek();
/* Wiens kaarten zie je hier? Los van de keuze bij het spelen. */
let muziekVan = new URLSearchParams(location.search).get('wiens');
if (muziekVan === null) try { muziekVan = Makers.lijst.find(m => m.slot && m.slot === localStorage.getItem('rewind.slot'))?.id ?? 'alles'; } catch { muziekVan = 'alles'; }
const vanMaker = l => muziekVan === 'alles' || (l.maker || '') === muziekVan;
function tekenWiens(alle) {
  const makers = Makers.lijst.filter(m => !m.id || alle.some(l => l.maker === m.id));
  if (muziekVan !== 'alles' && !makers.some(m => m.id === muziekVan)) muziekVan = 'alles';
  $('muziekWiens').hidden = makers.length < 2;
  $('muziekWiens').replaceChildren(...[{ id: 'alles', naam: 'Alles' }, ...makers].map(m => {
    const b = document.createElement('button');
    b.type = 'button'; b.value = m.id; b.textContent = m.naam;
    b.setAttribute('aria-pressed', String(m.id === muziekVan));
    b.onclick = () => { muziekVan = m.id; muziekDeel = -1; $('zoekMuziek').value = ''; tekenMuziek(); };
    return b;
  }));
}
async function tekenMuziek() {
  await geladen;
  const alle = [...(liedjes?.values() || [])].sort((x, y) => x.titel.localeCompare(y.titel, 'nl'));
  tekenWiens(alle);
  const lijst = alle.filter(vanMaker);
  const hier = l => !!l.muziek || Muziek.heeft(l.youtubeId), opToestel = l => Muziek.vast(l.youtubeId), n = lijst.filter(hier).length;
  $('eigenAantal').textContent = n;
  $('totaalAantal').textContent = lijst.length;
  $('eigenMeter').style.width = lijst.length ? n / lijst.length * 100 + '%' : '0';
  tekenKluis();
  // ieders muziek gaat apart online: één knop per maker met iets nieuws
  const nieuw = Makers.lijst.filter(m => alle.some(l => (l.maker || '') === m.id && opToestel(l) && (!l.muziek || Muziek.info.get(l.youtubeId).nieuw)));
  document.querySelectorAll('.ookdelen').forEach(x => x.remove());
  $('naarDelen').hidden = !nieuw.length;
  nieuw.forEach((m, i) => {
    const a = i ? $('naarDelen').cloneNode() : $('naarDelen');
    if (i) { a.removeAttribute('id'); a.classList.add('ookdelen'); $('naarDelen').after(a); }
    a.href = `beheer.html?plek=${m.id || 'familie'}#delen`;
    a.textContent = $('muziekWiens').hidden ? "Zet ook op de andere gsm's" : `Zet muziek van ${m.naam} op de andere gsm's`;
  });
  // naluisteren gebeurt op de plek van de maker, daar kan je de kaarten vergrendelen
  $('naarLuister').replaceChildren(...Makers.lijst.map(m => [m, lijst.filter(l => (l.maker || '') === m.id && hier(l) && !l.juist).length]).filter(([, x]) => x).map(([m, x]) => {
    const a = document.createElement('a');
    a.className = 'knop';
    a.href = `beheer.html?plek=${m.id || 'familie'}#luister`;
    a.innerHTML = icoon('noot');
    a.append(`Luister ${x} ${x === 1 ? 'liedje' : 'liedjes'} na` + ($('muziekWiens').hidden || muziekVan !== 'alles' ? '' : ` van ${m.naam}`));
    return a;
  }));
  if (muziekDeel < 0) muziekDeel = n === lijst.length ? 1 : 0;
  muziekKeuze.forEach((b, i) => { b.setAttribute('aria-pressed', String(i === muziekDeel)); b.querySelector('small').textContent = i ? n : lijst.length - n; });
  const z = $('zoekMuziek').value.trim().toLowerCase();
  const toon = lijst.filter(l => hier(l) === !!muziekDeel && `${l.titel} ${l.artiest} ${l.jaar}`.toLowerCase().includes(z));
  if (!toon.length) {
    const p = document.createElement('p');
    p.className = 'klein-tekst';
    p.textContent = z ? 'Niets gevonden.' : muziekDeel ? 'Nog geen muziek gekoppeld.' : 'Alle kaarten hebben muziek.';
    return $('eigenLijst').replaceChildren(p);
  }
  $('eigenLijst').replaceChildren(...toon.map(l => {
    const rij = document.createElement('div');
    rij.className = 'optie';
    const tekst = document.createElement('span');
    tekst.textContent = l.titel;
    const klein = document.createElement('small');
    klein.textContent = `${l.artiest} · ${opToestel(l) ? Muziek.ids.get(l.youtubeId) : l.muziek ? 'in de cloud' : l.jaar}${muziekVan === 'alles' && l.maker ? ' · ' + Makers.vind(l.maker).naam : ''}${l.juist ? ' · nagekeken' : ''}`;
    tekst.append(klein);
    let knop;
    if (opToestel(l) || (l.muziek && Muziek.wachtwoord())) {
      const speel = document.createElement('button');
      speel.className = 'rond proefknop';
      speel.innerHTML = icoon('speel');
      speel.setAttribute('aria-label', `Beluister ${l.titel}`);
      speel.onclick = () => proef(l, speel);
      rij.append(speel);
    }
    if (opToestel(l)) {
      knop = document.createElement('button');
      knop.className = 'klein';
      knop.textContent = 'Verwijder';
      knop.onclick = async () => { stopProef(); await Muziek.wis(l.youtubeId); tekenMuziek(); };
    } else {
      knop = document.createElement('label');
      knop.className = 'knop klein bestand';
      knop.textContent = l.muziek ? 'Vervang' : 'Koppel';
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = $('bestanden').accept;
      inp.setAttribute('aria-label', 'Kies muziekbestand voor ' + l.titel);
      inp.onchange = async () => { if (inp.files[0] && await voegToe([[l.youtubeId, inp.files[0]]])) meldImport(`${l.titel} is gekoppeld.`); };
      knop.append(inp);
    }
    if (l.juist && !opToestel(l)) { rij.append(tekst); return rij; } // vergrendeld: eerst ontgrendelen bij Luister na
    rij.append(tekst, knop);
    return rij;
  }));
}
/* even luisteren of het juiste bestand gekoppeld is */
let proefKnop = null;
function stopProef() {
  if (!proefKnop) return;
  Muziek.ruim();
  proefKnop.innerHTML = icoon('speel');
  proefKnop = null;
}
async function proef(l, knop) {
  const id = l.youtubeId;
  const zelfde = proefKnop === knop;
  stopProef();
  if (zelfde) return;
  proefKnop = knop;
  knop.innerHTML = icoon('pauze');
  try {
    if (Muziek.teHalen(l)) await Muziek.haal(id, undefined, l.muziek).catch(x => { if (!Muziek.heeft(id)) throw x; });
    if (proefKnop !== knop) return;
    await Muziek.laad(id);
    if (proefKnop !== knop) return;
    Muziek.zetEinde(0);
    await geluid.play();
  } catch { if (proefKnop === knop) { stopProef(); meldImport(Muziek.heeft(id) ? 'Dit bestand kan niet afgespeeld worden. Kies een mp3 of m4a.' : 'Dit liedje komt nu niet uit de cloud. Kijk je internet na.'); } }
}
geluid.addEventListener('ended', () => stopProef());

async function importeer(files) {
  files = files.filter(f => /^audio\//.test(f.type) || /\.(mp3|m4a|aac|wav|flac|ogg)$/i.test(f.name));
  if (!files.length) return meldImport('Dat zijn geen muziekbestanden. Kies mp3, m4a, wav of flac.');
  stopProef();
  await geladen;
  const lijst = [...(liedjes?.values() || [])];
  let { zeker, rest } = await Muziek.koppel(files, lijst, (n, t) => meldImport(`Bestand ${n} van ${t} bekijken…`));
  // wat al nagekeken is, blijft zoals het is
  const juist = new Set(lijst.filter(l => l.juist).map(l => l.youtubeId)), over = zeker.filter(z => juist.has(z[0])).length;
  zeker = zeker.filter(z => !juist.has(z[0]));
  rest = rest.map(r => (r.voorstel?.juist ? { ...r, voorstel: null } : r));
  meldImport('Bewaren…');
  if (await voegToe(zeker)) meldImport(`${new Set(zeker.map(z => z[1])).size} van ${files.length} ${files.length === 1 ? 'bestand' : 'bestanden'} vanzelf gekoppeld.` + (over ? ` ${over} ${over === 1 ? 'kaart is' : 'kaarten zijn'} vergrendeld en niet aangepast.` : '') + (rest.length ? ' Kijk de rest hieronder even na.' : ''));
  toonNakijken(rest, lijst);
}
// wat Rewind niet zeker weet, kies je zelf. Het beste voorstel staat al klaar.
function toonNakijken(rest, lijst) {
  $('nakijken').hidden = !rest.length;
  $('nakijkKop').textContent = `Nog ${rest.length} na te kijken`;
  const opNaam = lijst.filter(l => !l.juist).sort((a, b) => vanMaker(b) - vanMaker(a) || a.titel.localeCompare(b.titel, 'nl'));
  const rijen = rest.map(({ bestand, voorstel }) => {
    const vak = document.createElement('label'), kies = document.createElement('select');
    vak.className = 'veld';
    kies.append(new Option('Niet gebruiken', ''), ...opNaam.map(l => new Option(`${l.titel} · ${l.artiest}`, l.youtubeId)));
    kies.value = voorstel && !Muziek.heeft(voorstel.youtubeId) ? voorstel.youtubeId : '';
    vak.append(bestand.name, kies);
    return { vak, kies, bestand };
  });
  $('nakijkLijst').replaceChildren(...rijen.map(r => r.vak));
  $('nakijkKnop').onclick = async () => {
    const paren = new Map(rijen.filter(r => r.kies.value).map(r => [r.kies.value, r.bestand]));
    if (await voegToe([...paren])) { $('nakijken').hidden = true; meldImport(`${paren.size} ${paren.size === 1 ? 'liedje' : 'liedjes'} gekoppeld.`); }
  };
}
$('bestanden').onchange = async () => { const f = [...$('bestanden').files]; if (f.length) await importeer(f); $('bestanden').value = ''; };
// op de computer: sleep de bestanden op de pagina
$('muziek').ondragover = e => { e.preventDefault(); $('muziek').classList.add('sleep'); };
$('muziek').ondragleave = e => { if (!$('muziek').contains(e.relatedTarget)) $('muziek').classList.remove('sleep'); };
$('muziek').ondrop = e => { e.preventDefault(); $('muziek').classList.remove('sleep'); importeer([...e.dataTransfer.files]); };

/* Muziek uit de cloud: één keer het wachtwoord, daarna komt elk liedje vanzelf op het moment dat je het nodig hebt. */
let anderWw = false;
const kluisLijst = () => [...(liedjes?.values() || [])].filter(l => l.muziek);
const nogDownloaden = () => kluisLijst().filter(l => !Muziek.vast(l.youtubeId) || Muziek.teHalen(l));
const kanWeg = () => kluisLijst().filter(l => Muziek.vast(l.youtubeId) && !Muziek.info.get(l.youtubeId).nieuw);
function meldKluis(t) { $('kluisMelding').hidden = !t; $('kluisMelding').textContent = t; }
function tekenKluis() {
  const open = !!Muziek.wachtwoord() && !anderWw, n = nogDownloaden().length, weg = kanWeg().length;
  $('kluis').hidden = !kluisLijst().length;
  $('kluisTekst').textContent = !open ? 'Typ één keer het familiewachtwoord. Daarna kan je meteen spelen: elk liedje komt vanzelf als je het nodig hebt.'
    : n ? 'Je kan meteen spelen. Elk liedje komt vanzelf uit de cloud en neemt geen opslag in. Daar is wel internet voor nodig.' : 'Alle muziek staat op dit toestel. Je kan ook zonder internet spelen.';
  $('wachtwoord').hidden = $('kluisKnop').hidden = open;
  $('kluisAnder').hidden = !open;
  $('kluisAlles').hidden = !open || !n;
  $('kluisAlles').textContent = `Download ${n} ${n === 1 ? 'liedje' : 'liedjes'} voor zonder internet`;
  $('kluisRuim').hidden = !open || !weg;
  $('kluisRuim').textContent = `Maak ruimte vrij: ${weg} ${weg === 1 ? 'liedje' : 'liedjes'} van dit toestel`;
}
function kluisBezig(aan) { for (const b of $('kluis').querySelectorAll('button')) b.disabled = aan; }
$('kluisAnder').onclick = () => { anderWw = true; $('wachtwoord').value = ''; meldKluis(''); tekenKluis(); $('wachtwoord').focus(); };
$('kluis').onsubmit = async e => {
  e.preventDefault();
  const ww = $('wachtwoord').value.trim(), l = kluisLijst()[0];
  if (!ww || !l) return;
  kluisBezig(true);
  meldKluis('Even nakijken…');
  try { await Muziek.haal(l.youtubeId, ww, l.muziek); Muziek.zetWachtwoord(ww); anderWw = false; meldKluis('Klaar! Je kan meteen spelen.'); }
  catch (x) { meldKluis(x.message === 'wachtwoord' ? 'Dat wachtwoord klopt niet.' : 'Dat lukt nu niet. Controleer je internet en probeer opnieuw.'); }
  kluisBezig(false);
  tekenMuziek();
};
$('kluisAlles').onclick = async () => {
  const lijst = nogDownloaden();
  let n = 0, fout = '';
  kluisBezig(true);
  for (const l of lijst) {
    meldKluis(`Liedje ${n + 1} van ${lijst.length} downloaden…`);
    try { await Muziek.haal(l.youtubeId, undefined, l.muziek, true); n++; }
    catch (x) { fout = x.message === 'wachtwoord' ? 'Dat wachtwoord klopt niet.' : x.name === 'QuotaExceededError' ? 'Je toestel heeft geen plaats meer.' : 'Downloaden lukt nu niet. Controleer je internet en probeer opnieuw.'; break; }
  }
  kluisBezig(false);
  meldKluis(fout || `Klaar! ${n} ${n === 1 ? 'liedje staat' : 'liedjes staan'} nu op dit toestel.`);
  tekenMuziek();
};
$('kluisRuim').onclick = async () => {
  const lijst = kanWeg();
  if (!confirm(`${lijst.length} ${lijst.length === 1 ? 'liedje' : 'liedjes'} van dit toestel halen? Ze blijven in de cloud staan en spelen dan enkel met internet.`)) return;
  stopProef();
  kluisBezig(true);
  let n = 0;
  for (const l of lijst) {
    meldKluis(`Nakijken of liedje ${n + 1} van ${lijst.length} in de cloud staat…`);
    // enkel wissen wat we echt online terugvinden
    const er = await fetch(Muziek.pad(l.youtubeId), { method: 'HEAD', cache: 'no-store' }).then(r => r.ok).catch(() => false);
    if (er) { await Muziek.wis(l.youtubeId); n++; }
  }
  kluisBezig(false);
  meldKluis(n === lijst.length ? 'Klaar! De muziek komt nu uit de cloud.' : `${n} van ${lijst.length} vrijgemaakt. De rest vond ik nog niet online en blijft staan.`);
  tekenMuziek();
};

/* ---------- uitleg ---------- */
const FILMS = [
  { bron: 'uitleg', naam: 'Tijdlijn' },
  { bron: 'raad', naam: 'Raad & zing' },
  { bron: 'tv', naam: 'Rond de tv' },
  { bron: 'promo', naam: 'De trailer' },
];
keuzeKnoppen($('regelKeuze'), 0, w => { $('regels0').hidden = w !== 0; $('regels1').hidden = w !== 1; $('regels2').hidden = w !== 2; $('filmNaam').textContent = FILMS[w].naam; });
$('naarFilm').onclick = () => { toonScherm('film'); zetFilm(+$('regelKeuze').querySelector('[aria-pressed=true]').value); };
$('filmrij').innerHTML = FILMS.map((f, i) => `<button value="${i}"><img src="${f.bron}.jpg" alt="" loading="lazy"><span>${f.naam}</span></button>`).join('');
$('filmrij').onclick = e => { const b = e.target.closest('button'); if (b) zetFilm(+b.value); };
function zetFilm(i) {
  const v = $('video'), f = FILMS[i];
  $('filmTitel').textContent = f.naam;
  $('proef2').hidden = i === 2;
  for (const b of $('filmrij').children) { b.hidden = +b.value === i; }
  if (!v.src.endsWith('/' + f.bron + '.mp4')) { v.poster = f.bron + '.jpg'; v.src = f.bron + '.mp4'; }
  v.play().catch(() => {});
}
$('proef').onclick = $('proef2').onclick = async () => {
  await geladen;
  modus = 'vrij';
  const l = liedjes && kiesWillekeurig(gespeeld);
  if (l) return start(l);
  toonScherm('start');
  meldGeenLied($('startMelding'));
};
geladen.then(() => {
  // echte kaarten op het startscherm en bij de uitleg
  const kaarten = [achterkant({ artiest: 'ABBA', titel: 'Dancing Queen', jaar: 1976, groep: true }),
    achterkant({ artiest: 'Rick Astley', titel: 'Never Gonna Give You Up', jaar: 1987, groep: false }), voorkant(Muziek.code('mdm3amYnkFc'))];
  $('waaier').innerHTML = kaarten.map(k => `<div>${k}</div>`).join('');
  $('plaatLijn').innerHTML = kaarten.slice(0, 2).map(k => `<div>${k}</div>`).join('');
  const waaier = $('waaier');
  requestAnimationFrame(() => requestAnimationFrame(() => waaier.classList.add('open')));
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
