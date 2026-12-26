'use strict';
const $ = id => document.getElementById(id);
const icoon = naam => `<svg><use href="#i-${naam}"/></svg>`;

/* ---------- instellingen ---------- */
const standaard = { duur: 0, aftel: 3, metRad: false, wakker: true, verberg: true, geluid: true, alleenEigen: false, themas: [] };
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
for (const k of ['metRad', 'wakker', 'verberg', 'geluid', 'alleenEigen']) {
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
let liedjes = null; // YouTube-id -> liedje
async function laadLiedjes() {
  const [r, pakket] = await Promise.all([fetch('songs.json', { cache: 'no-cache' }), Themas.pakket()]);
  if (!r.ok) throw new Error(r.status);
  liedjes = new Map(pakket.concat(await r.json()).map(l => [l.youtubeId, l])); // eigen liedjes gaan voor
  try { (JSON.parse(localStorage.getItem('rewind.concept')) || []).forEach(l => liedjes.set(l.youtubeId, l)); } catch {}
}
const letters = Promise.all(["800 56px 'Bricolage Grotesque'", "700 44px 'Bricolage Grotesque'", "700 60px Poppins"].map(f => document.fonts.load(f))).catch(() => {});
const geladen = Promise.all([laadLiedjes().catch(() => {}), Muziek.klaar, letters]).then(async () => {
  for (const l of liedjes?.values() || []) await Muziek.verhuis(l.id, l.youtubeId).catch(() => {});
});
const isGroep = l => l.soloOfGroep === 'groep';
const kaartCode = l => `rewind:yt:${l.youtubeId}:${Number(l.startseconde) || 0}`;
const kaartRug = l => achterkant({ artiest: l.artiest, titel: l.titel, jaar: l.jaar, groep: isGroep(l) });

/* ---------- willekeurig liedje, zonder kaart ---------- */
let gespeeld = new Set(); // dit bezoek, in vrije modus
const speelbaar = themas => [...(liedjes?.values() || [])].filter(l => (!inst.alleenEigen || Muziek.heeft(l.youtubeId)) && Themas.past(l, themas));
const themaNamen = t => (t.length ? t.map(Themas.naam).join(', ') : 'alles');
async function tekenVrijThema() {
  await geladen;
  $('vrijThemaTekst').textContent = themaNamen(inst.themas);
  Themas.kiezer($('vrijThema'), [...(liedjes?.values() || [])], inst.themas, t => { inst.themas = t; bewaar(); $('vrijThemaTekst').textContent = themaNamen(t); });
}
function kiesWillekeurig(al) {
  const alles = speelbaar(modus === 'spel' ? spel.themas : inst.themas);
  const nieuw = alles.filter(l => !al.has(l.youtubeId));
  const pot = nieuw.length ? nieuw : alles; // alles gehad? dan opnieuw
  return pot[Math.floor(Math.random() * pot.length)];
}
async function speelWillekeurig(al, meld) {
  meld.hidden = true;
  if (!liedjes) await laadLiedjes().catch(() => {});
  const l = liedjes && kiesWillekeurig(al);
  if (!l) {
    meld.textContent = liedjes ? 'Er zijn geen liedjes voor deze keuze. Kies een ander thema, of zet "Alleen reclamevrije liedjes" uit.'
      : 'De liedjeslijst kon niet geladen worden. Controleer je internet.';
    meld.hidden = false;
    return;
  }
  start(l);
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
  // Alles om te spelen zit in de code zelf; de lijst is enkel nodig voor het antwoord.
  const yt = /^rewind:yt:([\w-]{11}):(\d{1,5})$/.exec(code.trim());
  const oud = /^rewind:(\d{4})$/.exec(code.trim()); // eerste proefkaarten
  if (!yt && !oud) return toonScanFout('Dit is geen Rewind-kaart.');
  if (!liedjes) await laadLiedjes().catch(() => {});
  if (mijn !== beurt) return;
  const bekend = yt ? liedjes?.get(yt[1]) : [...(liedjes?.values() || [])].find(l => l.id === oud[1]);
  if (!yt && !bekend) return toonScanFout(`Onbekende kaart (${oud[1]}).`);
  const l = yt ? { ...(bekend || { onbekend: true }), youtubeId: yt[1], startseconde: Number(yt[2]) } : bekend;
  if (modus === 'spel' && alGespeeld(l.youtubeId)) return toonScanFout('Deze kaart is al gespeeld. Neem een andere.');
  navigator.vibrate?.(80);
  $('zoekvak').classList.add('raak');
  await new Promise(r => setTimeout(r, 350));
  $('zoekvak').classList.remove('raak');
  if (mijn === beurt) start(l, true);
}
let onderweg = null; // muziek die uit de familiekluis komt
function start(l, metKaart = false) {
  lied = l;
  zonderKaart = !metKaart;
  gespeeld.add(l.youtubeId);
  onderweg = null;
  if (Muziek.teHalen(l) && Muziek.wachtwoord() && navigator.onLine) onderweg = Muziek.haal(l.youtubeId, undefined, l.muziek).catch(() => {});
  if (!Muziek.heeft(l.youtubeId)) laadYouTube().catch(() => {});
  vraag = null;
  metOpdracht() ? startRad() : telAf();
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
  $('draaiTekst').textContent = verborgen() ? 'Luister goed…' : 'Draai je gsm om';
  document.querySelector('.gsm').hidden = verborgen();
  $('casTel').hidden = !verborgen();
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

/* ---------- afspelen: eigen bestand als het er is, anders YouTube ---------- */
const lokaal = () => !!lied && Muziek.heeft(lied.youtubeId);
const verborgen = () => inst.verberg || lokaal();
let volledig = false; // na het antwoord toch het hele liedje
const maxDuur = () => (volledig ? 0 : inst.duur);

let staat = 'laden';
const golf = Show.golven($('deksel'));
const teksten = { laden: 'Laden…', pauze: 'Gepauzeerd', klaar: 'Afgelopen' };
function zetStaat(nieuw) {
  staat = nieuw;
  const speelt = nieuw === 'speelt';
  $('vak').classList.toggle('speelt', speelt);
  golf.speel(speelt);
  $('vak').classList.toggle('wacht', nieuw === 'wacht' && !lokaal() && inst.verberg);
  $('status').textContent = speelt ? (verborgen() ? 'Luister maar…' : 'Draai je gsm om en luister')
    : nieuw === 'wacht' ? (lokaal() || !inst.verberg ? 'Tik om te starten' : 'Tik op ▶ in het midden')
    : teksten[nieuw] || '';
  $('grootStart').hidden = !(nieuw === 'wacht' && (lokaal() || !inst.verberg));
  $('pauze').innerHTML = icoon(speelt || nieuw === 'laden' ? 'pauze' : 'speel');
  $('pauze').setAttribute('aria-label', speelt || nieuw === 'laden' ? 'Pauze' : 'Verder');
  if (speelt) $('speelMelding').hidden = true;
}
function speelFout(tekst) {
  clearTimeout(wacht);
  zetStaat('fout');
  $('speelMelding').textContent = tekst;
  $('speelMelding').hidden = false;
}
function verbergVideo(aan) {
  $('vak').classList.toggle('verberg', aan);
  $('kijk').textContent = aan ? 'Reclame?' : 'Verberg';
  $('kijk').setAttribute('aria-label', aan ? 'Reclame? Toon de speler' : 'Verberg de speler');
}
$('kijk').onclick = () => verbergVideo(!$('vak').classList.contains('verberg'));

/* YouTube */
let apiBelofte = null, speler = null, spelerKlaar = false, wacht = 0;
function laadYouTube() {
  return apiBelofte ||= new Promise((ok, nee) => {
    window.onYouTubeIframeAPIReady = () => ok();
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { s.remove(); apiBelofte = null; nee(new Error('api')); };
    document.head.append(s);
  });
}
// Start YouTube niet vanzelf (vooral op iPhone)? Dan een startknop.
function bewaakStart() {
  clearTimeout(wacht);
  const mijn = beurt;
  wacht = setTimeout(() => {
    if (mijn !== beurt || !spelerKlaar) return;
    const s = speler.getPlayerState();
    if (s !== 1 && s !== 3) zetStaat('wacht');
  }, 2500);
}
function laadVideo() {
  const o = { videoId: lied.youtubeId, startSeconds: Number(lied.startseconde) || 0 };
  if (maxDuur()) o.endSeconds = o.startSeconds + maxDuur();
  zetStaat('laden');
  $('speelMelding').hidden = true;
  speler.loadVideoById(o);
  bewaakStart();
}
async function speelYouTube() {
  const mijn = beurt;
  const tip = ' Met een eigen muziekbestand werkt deze kaart ook zonder YouTube.';
  if (!navigator.onLine) return speelFout('Je hebt geen internet.' + tip);
  const geenNet = setTimeout(() => {
    if (mijn === beurt && !spelerKlaar) speelFout('YouTube laadt niet. Controleer je internet en tik op opnieuw.' + tip);
  }, 10000);
  try { await laadYouTube(); }
  catch {
    clearTimeout(geenNet);
    if (mijn === beurt) speelFout('YouTube is niet bereikbaar. Controleer je internet en tik op opnieuw.' + tip);
    return;
  }
  if (mijn !== beurt) return;
  if (speler) { if (spelerKlaar) laadVideo(); return; }
  speler = new YT.Player('yt', {
    width: '100%', height: '100%',
    playerVars: { playsinline: 1, rel: 0, origin: location.origin },
    events: {
      onReady: () => {
        spelerKlaar = true;
        if (huidig === 'spelen' && !lokaal()) laadVideo();
      },
      onStateChange: e => {
        if (huidig !== 'spelen' || lokaal()) return;
        const s = { 0: 'klaar', 1: 'speelt', 2: 'pauze' }[e.data];
        if (s) zetStaat(s);
      },
      onAutoplayBlocked: () => { if (huidig === 'spelen' && !lokaal()) zetStaat('wacht'); },
      onError: () => {
        if (huidig === 'spelen' && !lokaal()) speelFout(`Deze video speelt niet af. Ze is misschien verwijderd of mag niet buiten YouTube gespeeld worden.` + tip);
      },
    },
  });
}

/* eigen bestand */
const { geluid } = Muziek;
const eigenBezig = () => huidig === 'spelen' && lokaal() && Muziek.actief();
geluid.addEventListener('playing', () => { if (eigenBezig()) zetStaat('speelt'); });
geluid.addEventListener('pause', () => { if (eigenBezig() && staat === 'speelt') zetStaat('pauze'); });
geluid.addEventListener('ended', () => { if (eigenBezig()) zetStaat('klaar'); });
geluid.addEventListener('error', () => { if (eigenBezig()) speelFout('Dit muziekbestand kan je gsm niet afspelen. Kies een ander bestand bij "Zonder reclame", bijvoorbeeld mp3 of m4a.'); });
function startGeluid() {
  geluid.play().catch(e => { if (eigenBezig() && e.name === 'NotAllowedError') zetStaat('wacht'); });
}
async function speelEigen() {
  const mijn = beurt;
  try { await Muziek.laad(lied.youtubeId); }
  catch { if (mijn === beurt) speelFout('Je muziekbestand is niet meer gevonden. Voeg het opnieuw toe bij "Zonder reclame".'); return; }
  if (mijn !== beurt) { Muziek.ruim(); return; }
  Muziek.zetEinde(maxDuur());
  // geen titel op het vergrendelscherm
  if ('mediaSession' in navigator && window.MediaMetadata) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: 'Raad het liedje', artist: 'Rewind' });
  }
  startGeluid();
}

function begin() {
  zetStaat('laden');
  $('speelMelding').hidden = true;
  lokaal() ? speelEigen() : speelYouTube();
}
async function speel() {
  toonScherm('spelen');
  if (onderweg) {
    const mijn = beurt;
    $('status').textContent = 'Laden…';
    await Promise.race([onderweg, new Promise(r => setTimeout(r, 9000))]);
    onderweg = null;
    if (mijn !== beurt) return;
  }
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
  $('kijk').hidden = lokaal() || !inst.verberg;
  $('bronMerk').textContent = lokaal() ? 'Reclamevrij' : '';
  verbergVideo(verborgen());
  $('volgende').classList.add('primair');
  $('jaarVraag').hidden = true;
}
function stopSpeler() {
  clearTimeout(wacht);
  staat = 'laden';
  Muziek.ruim();
  if (spelerKlaar) speler.stopVideo();
}
$('grootStart').onclick = () => {
  if (lokaal()) return startGeluid();
  if (!spelerKlaar) return;
  speler.playVideo();
  $('grootStart').hidden = true;
  bewaakStart();
};
$('pauze').onclick = () => {
  if (staat === 'klaar' || staat === 'fout') return begin();
  if (lokaal()) { geluid.paused ? startGeluid() : geluid.pause(); return; }
  if (!spelerKlaar) return;
  const s = speler.getPlayerState();
  s === 1 || s === 3 ? speler.pauseVideo() : speler.playVideo();
};
$('opnieuw').onclick = begin;
$('heel').onclick = () => { volledig = true; $('heel').hidden = true; begin(); };

/* voortgang */
const klok = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
setInterval(() => {
  if (huidig !== 'spelen') return;
  let nu = 0, tot = 0;
  if (lokaal()) {
    if (Muziek.actief()) { nu = geluid.currentTime; tot = geluid.duration; }
  } else if (spelerKlaar && staat !== 'laden') {
    nu = Math.max(0, (speler.getCurrentTime?.() || 0) - (Number(lied.startseconde) || 0));
    tot = (speler.getDuration?.() || 0) - (Number(lied.startseconde) || 0);
  }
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
    flip.innerHTML = `<div>${voorkant(kaartCode(lied))}</div><div>${kaartRug(lied)}</div>`;
    $('omdraai').replaceChildren(flip);
    $('omdraai').hidden = false;
    if (verborgen()) $('vak').classList.add('onthuld');
  }
  $('antwoord').hidden = !$('antwoord').childElementCount;
  $('toon').hidden = $('kijk').hidden = true;
  $('volgende').hidden = false;
  $('heel').hidden = !inst.duur;
}
$('toon').onclick = () => { toonAntwoord(); if (modus === 'spel') naAntwoord(); };

/* ---------- zonder reclame: eigen muziek beheren ---------- */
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
async function tekenMuziek() {
  await geladen;
  const lijst = [...(liedjes?.values() || [])];
  lijst.sort((x, y) => Muziek.heeft(y.youtubeId) - Muziek.heeft(x.youtubeId) || !!x.pakket - !!y.pakket); // met muziek eerst, dan eigen liedjes
  const n = lijst.filter(l => Muziek.heeft(l.youtubeId)).length;
  $('eigenAantal').textContent = n;
  $('totaalAantal').textContent = lijst.length;
  $('eigenMeter').style.width = lijst.length ? n / lijst.length * 100 + '%' : '0';
  $('kluis').hidden = !lijst.some(Muziek.teHalen);
  if (!$('wachtwoord').value) $('wachtwoord').value = Muziek.wachtwoord();
  $('naarDelen').hidden = !lijst.some(l => Muziek.heeft(l.youtubeId) && (!l.muziek || Muziek.info.get(l.youtubeId).nieuw));
  $('eigenLijst').replaceChildren(...lijst.map(l => {
    const rij = document.createElement('div');
    rij.className = 'optie';
    const tekst = document.createElement('span');
    tekst.textContent = l.titel;
    const klein = document.createElement('small');
    klein.textContent = Muziek.heeft(l.youtubeId) ? 'Reclamevrij · ' + Muziek.ids.get(l.youtubeId) : l.artiest + (l.muziek ? ' · in de familiekluis' : ' · via YouTube');
    tekst.append(klein);
    let knop;
    if (Muziek.heeft(l.youtubeId)) {
      knop = document.createElement('button');
      knop.className = 'klein';
      knop.textContent = 'Verwijder';
      knop.onclick = async () => { stopProef(); await Muziek.wis(l.youtubeId); tekenMuziek(); };
    } else {
      knop = document.createElement('label');
      knop.className = 'knop klein bestand';
      knop.textContent = 'Kies';
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = $('bestanden').accept;
      inp.setAttribute('aria-label', 'Kies muziekbestand voor ' + l.titel);
      inp.onchange = () => { if (inp.files[0]) voegToe([[l.youtubeId, inp.files[0]]]); };
      knop.append(inp);
    }
    if (Muziek.heeft(l.youtubeId)) {
      const speel = document.createElement('button');
      speel.className = 'rond proefknop';
      speel.innerHTML = icoon('speel');
      speel.setAttribute('aria-label', `Beluister ${l.titel}`);
      speel.onclick = () => proef(l.youtubeId, speel);
      rij.append(speel);
    }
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
async function proef(id, knop) {
  const zelfde = proefKnop === knop;
  stopProef();
  if (zelfde) return;
  proefKnop = knop;
  knop.innerHTML = icoon('pauze');
  try {
    await Muziek.laad(id);
    if (proefKnop !== knop) return;
    Muziek.zetEinde(0);
    await geluid.play();
  } catch { if (proefKnop === knop) { stopProef(); meldImport('Dit bestand kan niet afgespeeld worden. Kies een mp3 of m4a.'); } }
}
geluid.addEventListener('ended', () => stopProef());

async function importeer(files) {
  files = files.filter(f => /^audio\//.test(f.type) || /\.(mp3|m4a|aac|wav|flac|ogg)$/i.test(f.name));
  if (!files.length) return meldImport('Dat zijn geen muziekbestanden. Kies mp3, m4a, wav of flac.');
  stopProef();
  await geladen;
  const lijst = [...(liedjes?.values() || [])];
  const { zeker, rest } = await Muziek.koppel(files, lijst, (n, t) => meldImport(`Bestand ${n} van ${t} bekijken…`));
  meldImport('Bewaren…');
  if (await voegToe(zeker)) meldImport(`${zeker.length} van ${files.length} ${files.length === 1 ? 'bestand' : 'bestanden'} vanzelf gekoppeld.` + (rest.length ? ' Kijk de rest hieronder even na.' : ''));
  toonNakijken(rest, lijst);
}
// wat Rewind niet zeker weet, kies je zelf. Het beste voorstel staat al klaar.
function toonNakijken(rest, lijst) {
  $('nakijken').hidden = !rest.length;
  $('nakijkKop').textContent = `Nog ${rest.length} na te kijken`;
  const opNaam = [...lijst].sort((a, b) => a.titel.localeCompare(b.titel, 'nl'));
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

$('kluis').onsubmit = async e => {
  e.preventDefault();
  const ww = $('wachtwoord').value.trim();
  if (!ww) return;
  const knop = $('kluisKnop'), meld = $('kluisMelding');
  const lijst = [...liedjes.values()].filter(Muziek.teHalen);
  knop.disabled = true;
  let n = 0, fout = '';
  for (const l of lijst) {
    meld.hidden = false;
    meld.textContent = `Liedje ${n + 1} van ${lijst.length} downloaden…`;
    try { await Muziek.haal(l.youtubeId, ww, l.muziek); Muziek.zetWachtwoord(ww); n++; }
    catch (x) {
      fout = x.message === 'wachtwoord' ? 'Dat wachtwoord klopt niet.' : 'Downloaden lukt nu niet. Controleer je internet en probeer opnieuw.';
      break;
    }
  }
  knop.disabled = false;
  await tekenMuziek();
  $('kluis').hidden = false;
  meld.textContent = fout || `Klaar! ${n} ${n === 1 ? 'liedje staat' : 'liedjes staan'} nu op dit toestel.`;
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
  const l = liedjes?.get('mdm3amYnkFc') || { youtubeId: 'mdm3amYnkFc', startseconde: 0, artiest: 'Ashe', titel: 'Stop The Wedding!', jaar: 2026, soloOfGroep: 'solo' };
  start(l);
};
geladen.then(() => {
  // echte kaarten op het startscherm en bij de uitleg
  const kaarten = [achterkant({ artiest: 'ABBA', titel: 'Dancing Queen', jaar: 1976, groep: true }),
    achterkant({ artiest: 'Rick Astley', titel: 'Never Gonna Give You Up', jaar: 1987, groep: false }), voorkant('rewind:yt:mdm3amYnkFc:0')];
  $('waaier').innerHTML = kaarten.map(k => `<div>${k}</div>`).join('');
  $('plaatLijn').innerHTML = kaarten.slice(0, 2).map(k => `<div>${k}</div>`).join('');
  const waaier = $('waaier');
  requestAnimationFrame(() => requestAnimationFrame(() => waaier.classList.add('open')));
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
