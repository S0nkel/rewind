'use strict';
const $ = id => document.getElementById(id);

/* ---------- instellingen ---------- */
const standaard = { duur: 0, aftel: 3, metRad: false, wakker: true, verberg: true };
let inst = { ...standaard };
try { inst = { ...standaard, ...JSON.parse(localStorage.getItem('rewind.inst')) }; } catch {}
function bewaar() { try { localStorage.setItem('rewind.inst', JSON.stringify(inst)); } catch {} }

for (const k of ['duur', 'aftel']) {
  $(k).value = inst[k];
  $(k).onchange = () => { inst[k] = Number($(k).value); bewaar(); };
}
for (const k of ['metRad', 'wakker', 'verberg']) {
  $(k).checked = inst[k];
  $(k).onchange = () => { inst[k] = $(k).checked; bewaar(); houdWakker(); };
}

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
let beurt = 0; // maakt oude timers en scans ongeldig
function toonScherm(naam) {
  beurt++;
  if (huidig === 'scan') stopCamera();
  if (huidig === 'spelen') stopSpeler();
  document.querySelectorAll('main > section').forEach(s => { s.hidden = s.id !== naam; });
  huidig = naam;
  window.scrollTo(0, 0);
}
document.querySelectorAll('[data-naar]').forEach(b => { b.onclick = () => toonScherm(b.dataset.naar); });

/* ---------- liedjes ---------- */
let liedjes = null;
async function laadLiedjes() {
  const r = await fetch('songs.json', { cache: 'no-cache' });
  if (!r.ok) throw new Error(r.status);
  liedjes = new Map((await r.json()).map(l => [l.id, l]));
}
laadLiedjes().catch(() => {});

/* ---------- scanner ---------- */
let stroom = null;
const doek = document.createElement('canvas');
const ctx = doek.getContext('2d', { willReadFrequently: true });

function stopCamera() {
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
    if (mijn === beurt) toonScanFout('De camera kan niet starten. Geef toestemming voor de camera in je browser, of typ het kaartnummer hieronder.');
    return;
  }
  if (mijn !== beurt) { nieuw.getTracks().forEach(t => t.stop()); return; }
  stroom = nieuw;
  const v = $('camera');
  v.srcObject = stroom;
  try { await v.play(); } catch {}
  scanBeeld(mijn, stroom);
}
function scanBeeld(mijn, bron) {
  if (mijn !== beurt || stroom !== bron) return;
  const v = $('camera');
  if (v.readyState >= 2 && v.videoWidth) {
    const schaal = Math.min(1, 640 / v.videoWidth);
    doek.width = v.videoWidth * schaal;
    doek.height = v.videoHeight * schaal;
    ctx.drawImage(v, 0, 0, doek.width, doek.height);
    const beeld = ctx.getImageData(0, 0, doek.width, doek.height);
    const qr = jsQR(beeld.data, beeld.width, beeld.height, { inversionAttempts: 'attemptBoth' });
    if (qr && qr.data) { stopCamera(); verwerk(qr.data); return; }
  }
  setTimeout(() => scanBeeld(mijn, bron), 120);
}
$('naarScan').onclick = startScan;
$('opnieuwScannen').onclick = startScan;
$('volgende').onclick = startScan;
$('handmatig').onsubmit = e => {
  e.preventDefault();
  const n = $('nummer').value.trim();
  if (!/^\d{1,4}$/.test(n)) return;
  $('nummer').value = '';
  $('nummer').blur();
  stopCamera();
  verwerk('rewind:' + n.padStart(4, '0'));
};

let lied = null, vraag = null;
async function verwerk(code) {
  const mijn = beurt;
  const m = /^rewind:(\d{4})$/.exec(code.trim());
  if (!m) return toonScanFout('Dit is geen Rewind-kaart.');
  if (!liedjes) {
    try { await laadLiedjes(); }
    catch { return toonScanFout('De liedjeslijst kon niet geladen worden. Controleer je internet.'); }
  }
  if (mijn !== beurt) return;
  lied = liedjes.get(m[1]);
  if (!lied) return toonScanFout(`Onbekende kaart (${m[1]}). Staat dit liedje al in songs.json?`);
  navigator.vibrate?.(80);
  laadYouTube().catch(() => {});
  vraag = null;
  inst.metRad ? startRad() : telAf();
}

/* ---------- kleurenrad ---------- */
const vakken = [
  { naam: 'Titel', kleur: '#FF4F8B' },
  { naam: 'Artiest', kleur: '#2F80FF' },
  { naam: 'Solo of groep', kleur: '#1FAE5B' },
  { naam: 'Zing of neurie', kleur: '#FFD93D' },
];
(function tekenRad() {
  const punt = (graden, r) => [r * Math.sin(graden * Math.PI / 180), -r * Math.cos(graden * Math.PI / 180)];
  $('rad').innerHTML = vakken.map((v, i) => {
    const [x1, y1] = punt(i * 90, 96), [x2, y2] = punt(i * 90 + 90, 96);
    const woorden = v.naam.length > 8 ? v.naam.replace(' of ', ' of|').split('|') : [v.naam];
    const tekst = woorden.map((w, j) => `<tspan x="0" dy="${j ? 13 : 0}">${w}</tspan>`).join('');
    return `<path d="M0 0L${x1} ${y1}A96 96 0 0 1 ${x2} ${y2}Z" fill="${v.kleur}" stroke="#fff" stroke-width="2"/>
      <g transform="rotate(${i * 90 + 45})"><text y="-62" text-anchor="middle" font-size="12" font-weight="800" fill="${i === 3 ? '#17122E' : '#fff'}">${tekst}</text></g>`;
  }).join('') + '<circle r="14" fill="#fff"/>';
})();
let hoek = 0;
function startRad() {
  toonScherm('radscherm');
  $('uitslag').textContent = '';
  $('draaiRad').hidden = false;
  $('draaiRad').disabled = false;
  $('radVerder').hidden = true;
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
    $('uitslag').textContent = vraag.naam + '!';
    $('uitslag').style.color = i === 1 ? '#6FB0FF' : vraag.kleur;
    $('draaiRad').hidden = true;
    $('radVerder').hidden = false;
  }, 3100);
};
$('radVerder').onclick = () => telAf();

/* ---------- aftellen ---------- */
function telAf() {
  if (!inst.aftel) return speel();
  toonScherm('aftellen');
  $('draaiTekst').textContent = inst.verberg ? 'Luister goed…' : 'Draai je gsm om';
  document.querySelector('.gsm').hidden = inst.verberg;
  const mijn = beurt;
  let n = inst.aftel;
  (function tik() {
    if (mijn !== beurt) return;
    if (n === 0) return speel();
    $('cijfer').textContent = n--;
    setTimeout(tik, 1000);
  })();
}

/* ---------- YouTube ---------- */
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
/* ---------- video verbergen ---------- */
function verbergVideo(aan) {
  $('vak').classList.toggle('verberg', aan);
  $('kijk').textContent = aan ? 'Reclame? Toon de speler' : 'Verberg de speler';
}
$('kijk').onclick = () => verbergVideo(!$('vak').classList.contains('verberg'));
// wacht: een tik gaat door het deksel heen naar de startknop van YouTube
function vakStaat(staat) {
  $('vak').classList.toggle('speelt', staat === 'speelt');
  $('vak').classList.toggle('wacht', staat === 'wacht');
}
function speelFout(tekst) {
  clearTimeout(wacht);
  $('status').textContent = '';
  $('grootStart').hidden = true;
  $('speelMelding').textContent = tekst;
  $('speelMelding').hidden = false;
}
function opties() {
  const o = { videoId: lied.youtubeId, startSeconds: Number(lied.startseconde) || 0 };
  if (inst.duur) o.endSeconds = o.startSeconds + inst.duur;
  return o;
}
// Start niet vanzelf (vooral op iPhone)? Dan een grote startknop.
function bewaakStart() {
  clearTimeout(wacht);
  const mijn = beurt;
  wacht = setTimeout(() => {
    if (mijn !== beurt || !spelerKlaar) return;
    const s = speler.getPlayerState();
    if (s !== 1 && s !== 3) toonStartknop();
  }, 2500);
}
function toonStartknop() {
  if (inst.verberg) {
    vakStaat('wacht');
    $('status').textContent = 'Tik op ▶ in het midden';
    return;
  }
  $('grootStart').hidden = false;
  $('status').textContent = 'Tik om te starten (of tik op ▶ in de speler)';
}
function laadEnSpeel() {
  $('grootStart').hidden = true;
  $('speelMelding').hidden = true;
  $('status').textContent = 'Laden…';
  vakStaat();
  speler.loadVideoById(opties());
  bewaakStart();
}
async function speel() {
  toonScherm('spelen');
  const mijn = beurt;
  $('antwoord').hidden = true;
  verbergVideo(inst.verberg);
  $('kijk').hidden = !inst.verberg;
  vakStaat();
  $('toon').hidden = false;
  $('grootStart').hidden = true;
  $('speelMelding').hidden = true;
  $('pauze').textContent = 'Pauze';
  $('status').textContent = 'Laden…';
  const geenNet = setTimeout(() => {
    if (mijn === beurt && !spelerKlaar) speelFout('YouTube laadt niet. Controleer je internet en eventuele adblocker, en tik op Opnieuw.');
  }, 10000);
  try { await laadYouTube(); }
  catch { if (mijn === beurt) speelFout('YouTube is niet bereikbaar. Controleer je internet en tik op Opnieuw.'); return; }
  finally { if (spelerKlaar) clearTimeout(geenNet); }
  if (mijn !== beurt) return;
  if (speler) { if (spelerKlaar) laadEnSpeel(); return; }
  speler = new YT.Player('yt', {
    width: '100%', height: '100%',
    playerVars: { playsinline: 1, rel: 0, origin: location.origin },
    events: {
      onReady: () => {
        spelerKlaar = true;
        clearTimeout(geenNet);
        if (huidig === 'spelen') laadEnSpeel();
      },
      onStateChange: e => {
        if (huidig !== 'spelen') return;
        if (e.data === 1 || e.data === 2 || e.data === 0) vakStaat(e.data === 1 ? 'speelt' : '');
        if (e.data === 1) {
          $('grootStart').hidden = true;
          $('speelMelding').hidden = true;
          $('status').textContent = inst.verberg ? 'Luister maar…' : 'Draai je gsm om en luister';
          $('pauze').textContent = 'Pauze';
        } else if (e.data === 2) {
          $('status').textContent = 'Gepauzeerd';
          $('pauze').textContent = 'Verder';
        } else if (e.data === 0) {
          $('status').textContent = 'Afgelopen';
          $('pauze').textContent = 'Verder';
        }
      },
      onAutoplayBlocked: () => { if (huidig === 'spelen') toonStartknop(); },
      onError: () => {
        if (huidig === 'spelen') speelFout(`Deze video speelt niet af (kaart ${lied.id}). Ze is misschien verwijderd of mag niet buiten YouTube gespeeld worden. Neem een andere kaart.`);
      },
    },
  });
}
function stopSpeler() {
  clearTimeout(wacht);
  if (spelerKlaar) speler.stopVideo();
}
$('grootStart').onclick = () => {
  if (!spelerKlaar) return;
  $('grootStart').hidden = true;
  speler.playVideo();
  bewaakStart();
};
$('pauze').onclick = () => {
  if (!spelerKlaar) return;
  const s = speler.getPlayerState();
  if (s === 1 || s === 3) speler.pauseVideo();
  else if (s === 0) laadEnSpeel();
  else speler.playVideo();
};
$('opnieuw').onclick = () => { spelerKlaar ? laadEnSpeel() : speel(); };
$('toon').onclick = () => {
  const vak = $('antwoord');
  const regel = (klasse, tekst) => {
    const p = document.createElement('p');
    p.className = klasse;
    p.textContent = tekst;
    return p;
  };
  vak.replaceChildren(
    ...(vraag ? [regel('gevraagd', 'Vraag: ' + vraag.naam)] : []),
    regel('jaar', lied.jaar),
    regel('titel', lied.titel),
    regel('artiest', lied.artiest),
    regel('type', lied.soloOfGroep === 'groep' ? 'Groep' : 'Solo'),
  );
  vak.hidden = false;
  $('toon').hidden = true;
  verbergVideo(false); // na het antwoord mag de clip zichtbaar zijn
  $('kijk').hidden = true;
  vak.scrollIntoView({ block: 'nearest' });
};
