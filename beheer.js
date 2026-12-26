'use strict';
const $ = id => document.getElementById(id);
const SLEUTEL = 'rewind.concept';
let lijst = [], online = [], bewerkId = null, geladen = false;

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

function bewaarConcept() {
  const gewijzigd = JSON.stringify(lijst) !== JSON.stringify(online);
  $('concept').hidden = !gewijzigd;
  try {
    gewijzigd ? localStorage.setItem(SLEUTEL, JSON.stringify(lijst)) : localStorage.removeItem(SLEUTEL);
  } catch {}
}

function vrijId() {
  // nooit een nummer hergebruiken onder het hoogste: die kaart kan al gedrukt zijn
  const hoogste = Math.max(0, ...lijst.map(l => Number(l.id)), ...online.map(l => Number(l.id)));
  return String(hoogste + 1).padStart(4, '0');
}

function knop(tekst, doe) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'klein';
  b.textContent = tekst;
  b.onclick = doe;
  return b;
}

function teken() {
  $('aantal').textContent = lijst.length;
  const zoek = $('zoek').value.trim().toLowerCase();
  $('tot').placeholder = lijst.length ? Number(lijst.at(-1).id) : '';
  $('lijst').replaceChildren(...lijst.filter(l => `${l.id} ${l.titel} ${l.artiest} ${l.jaar}`.toLowerCase().includes(zoek)).map(l => {
    const div = document.createElement('div');
    div.className = 'paneel lied';
    const kop = document.createElement('p');
    const vet = document.createElement('b');
    vet.textContent = `${l.id} · ${l.titel}`;
    kop.append(vet, document.createElement('br'),
      `${l.artiest} · ${l.jaar} · ${l.soloOfGroep} · start ${l.startseconde}s`);
    const knoppen = document.createElement('div');
    knoppen.className = 'knoppen';
    knoppen.append(
      knop('QR-code (PNG)', () => downloadQR(l.id)),
      knop('Test video', () => test(l)),
      knop('Wijzig', () => bewerk(l)),
      knop('Verwijder', () => {
        if (!confirm(`"${l.titel}" verwijderen?`)) return;
        lijst = lijst.filter(x => x !== l);
        if (bewerkId === l.id) leeg();
        bewaarConcept(); teken();
      }));
    div.append(kop, knoppen);
    return div;
  }));
}

function leeg() {
  bewerkId = null;
  $('form').reset();
  $('kop').textContent = 'Liedje toevoegen';
  $('bewaarKnop').textContent = 'Toevoegen';
  $('annuleer').hidden = true;
  $('fout').hidden = true;
}
function bewerk(l) {
  bewerkId = l.id;
  $('link').value = 'https://youtu.be/' + l.youtubeId;
  for (const k of ['titel', 'artiest', 'jaar', 'soloOfGroep', 'startseconde']) $(k).value = l[k];
  $('kop').textContent = 'Liedje ' + l.id + ' wijzigen';
  $('bewaarKnop').textContent = 'Opslaan';
  $('annuleer').hidden = false;
  $('kop').scrollIntoView();
}
function meld(tekst) { $('fout').textContent = tekst; $('fout').hidden = false; }

$('annuleer').onclick = leeg;
$('form').onsubmit = e => {
  e.preventDefault();
  if (!geladen) return meld('songs.json is niet geladen. Herlaad de pagina voor je iets toevoegt.');
  const id = youtubeId($('link').value);
  const titel = $('titel').value.trim(), artiest = $('artiest').value.trim();
  const jaar = Number($('jaar').value), start = Number($('startseconde').value || 0);
  if (!id) return meld('Dat lijkt geen geldige YouTube-link.');
  if (!titel || !artiest) return meld('Vul titel en artiest in.');
  if (!Number.isInteger(jaar) || jaar < 1900 || jaar > 2100) return meld('Vul een geldig jaartal in.');
  if (!Number.isInteger(start) || start < 0) return meld('De startseconde moet 0 of meer zijn.');
  const nieuw = { id: bewerkId || vrijId(), youtubeId: id, startseconde: start, artiest, titel, jaar, soloOfGroep: $('soloOfGroep').value };
  const dubbel = lijst.find(l => l.id !== nieuw.id && (l.youtubeId === id
    || (l.titel.toLowerCase() === titel.toLowerCase() && l.artiest.toLowerCase() === artiest.toLowerCase())));
  if (dubbel && !confirm(`Dit lijkt op kaart ${dubbel.id} (${dubbel.titel}). Toch opslaan?`)) return;
  if (!bewerkId && Number(nieuw.id) > 9999) return meld('Er is geen kaartnummer meer vrij.');
  if (bewerkId) lijst = lijst.map(l => l.id === bewerkId ? nieuw : l);
  else lijst.push(nieuw);
  leeg(); bewaarConcept(); teken();
};

function download(naam, url) {
  const a = document.createElement('a');
  a.href = url;
  a.download = naam;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
$('download').onclick = () => {
  if (!geladen) return meld('songs.json is niet geladen. Herlaad de pagina.');
  download('songs.json', URL.createObjectURL(new Blob([JSON.stringify(lijst, null, 2) + '\n'], { type: 'application/json' })));
};
$('weg').onclick = () => {
  if (!confirm('Alle niet-gepubliceerde wijzigingen weggooien?')) return;
  lijst = structuredClone(online);
  leeg(); bewaarConcept(); teken();
};

/* ---------- QR-code: foutcorrectie H met logo in het midden ---------- */
const logo = new Image();
logo.src = 'logo.svg';
async function maakQR(id, cel = 40) {
  await logo.decode();
  const qr = qrcode(0, 'H');
  qr.addData('rewind:' + id);
  qr.make();
  const n = qr.getModuleCount(), rand = 4, maat = (n + rand * 2) * cel;
  const c = document.createElement('canvas');
  c.width = c.height = maat;
  const x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.fillRect(0, 0, maat, maat);
  x.fillStyle = '#17122E';
  for (let r = 0; r < n; r++)
    for (let k = 0; k < n; k++)
      if (qr.isDark(r, k)) x.fillRect((k + rand) * cel, (r + rand) * cel, cel, cel);
  const vlak = n * cel * 0.26, p = (maat - vlak) / 2;
  x.fillStyle = '#fff';
  x.beginPath();
  x.roundRect ? x.roundRect(p, p, vlak, vlak, cel) : x.rect(p, p, vlak, vlak);
  x.fill();
  x.drawImage(logo, p, p, vlak, vlak);
  return c;
}
async function downloadQR(id) {
  const c = await maakQR(id);
  c.toBlob(b => download(`rewind-${id}.png`, URL.createObjectURL(b)), 'image/png');
}

/* ---------- kaarten afdrukken: 12 per A4, voor- en achterkant ---------- */
const KLEUREN = ['#FF4F8B', '#E8741A', '#7B5CFF', '#0E9C96', '#2F80FF'];
$('druk').onclick = async () => {
  const van = Number($('van').value) || 1, tot = Number($('tot').value) || 9999;
  const keuze = lijst.filter(l => Number(l.id) >= van && Number(l.id) <= tot);
  $('drukFout').hidden = keuze.length > 0;
  $('drukFout').textContent = 'Geen kaarten in dit bereik.';
  if (!keuze.length) return;
  const vellen = [];
  const deel = (klasse, tekst) => { const d = document.createElement('div'); d.className = klasse; d.textContent = tekst; return d; };
  for (let i = 0; i < keuze.length; i += 12) {
    const groep = keuze.slice(i, i + 12), voor = deel('vel', ''), achter = deel('vel', '');
    const ruggen = [];
    for (const l of groep) {
      const v = deel('druk voor', ''), img = new Image();
      img.src = (await maakQR(l.id, 12)).toDataURL();
      await img.decode();
      v.append(img);
      voor.append(v);
      const a = deel('druk achter', '');
      a.style.background = KLEUREN[Number(l.id) % KLEUREN.length];
      a.append(deel('d-artiest', l.artiest), deel('d-jaar', l.jaar), deel('d-titel', l.titel), deel('d-nr', l.id));
      ruggen.push(a);
    }
    // achterkant per rij spiegelen, zodat ze achter de juiste QR-code komt
    while (ruggen.length % 3) ruggen.push(deel('druk leeg', ''));
    for (let r = 0; r < ruggen.length; r += 3) achter.append(...ruggen.slice(r, r + 3).reverse());
    vellen.push(voor, achter);
  }
  $('vellen').replaceChildren(...vellen);
  window.print();
};
$('zoek').oninput = teken;

/* ---------- video testen ---------- */
let api = null, speler = null, testLied = null;
function test(l) {
  testLied = l;
  $('testvak').hidden = false;
  $('testinfo').textContent = `Test van kaart ${l.id}: tik op ▶ als de video niet vanzelf start.`;
  $('testvak').scrollIntoView();
  if (speler) { speler.loadVideoById?.({ videoId: l.youtubeId, startSeconds: l.startseconde }); return; }
  api ||= new Promise((ok, nee) => {
    window.onYouTubeIframeAPIReady = ok;
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { s.remove(); api = null; nee(); };
    document.head.append(s);
  });
  api.then(() => {
    if (speler) return;
    speler = new YT.Player('test', {
      width: '100%', height: '100%',
      playerVars: { playsinline: 1, rel: 0, origin: location.origin },
      events: {
        onReady: () => speler.loadVideoById({ videoId: testLied.youtubeId, startSeconds: testLied.startseconde }),
        onError: () => { $('testinfo').textContent = `Kaart ${testLied.id}: deze video speelt niet af. Kies een andere link.`; },
      },
    });
  }, () => { $('testinfo').textContent = 'YouTube is niet bereikbaar.'; });
}

fetch('songs.json', { cache: 'no-cache' })
  .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(data => {
    online = data;
    geladen = true;
    let concept = null;
    try { concept = JSON.parse(localStorage.getItem(SLEUTEL)); } catch {}
    lijst = concept || structuredClone(online);
    bewaarConcept(); teken();
  })
  .catch(() => meld('songs.json kon niet geladen worden.'));
