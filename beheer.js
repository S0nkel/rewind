'use strict';
const $ = id => document.getElementById(id);
const SLEUTEL = 'rewind.concept', BASIS = 'rewind.basis';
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

const code = l => `rewind:yt:${l.youtubeId}:${Number(l.startseconde) || 0}`;
const rug = (l, o) => achterkant({ artiest: l.artiest, titel: l.titel, jaar: l.jaar, groep: l.soloOfGroep === 'groep' }, o);
const gelijk = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const teUploaden = () => lijst.filter(l => !l.muziek && Muziek.heeft(l.youtubeId));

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
  const delen = [nieuw && `${nieuw} nieuwe of gewijzigde ${nieuw === 1 ? 'kaart' : 'kaarten'}`, weg && `${weg} verwijderd`, muziek && `${muziek} met muziek`].filter(Boolean);
  $('stand').textContent = delen.length ? `Klaar om online te zetten: ${delen.join(', ')}.` : 'Alles staat online. Elke gsm met Rewind ziet dezelfde kaarten.';
  $('online').hidden = !delen.length;
  $('tokenVeld').hidden = GitHub.heeftSleutel();
  $('wwVeld').hidden = !muziek;
  $('vergeet').hidden = !GitHub.heeftSleutel();
}
function vrijId() {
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
$('form').oninput = toonVoorbeeld;
function leeg() {
  bewerkId = null;
  $('form').reset();
  $('kop').textContent = 'Kaart maken';
  $('annuleer').hidden = true;
  $('fout').hidden = true;
  toonVoorbeeld();
}
function bewerk(l) {
  bewerkId = l.id;
  $('link').value = 'https://youtu.be/' + l.youtubeId;
  for (const k of ['titel', 'artiest', 'jaar', 'soloOfGroep', 'startseconde']) $(k).value = l[k];
  $('kop').textContent = 'Kaart wijzigen';
  $('annuleer').hidden = false;
  toonVoorbeeld();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function meld(tekst) { $('fout').textContent = tekst; $('fout').hidden = false; }
$('annuleer').onclick = leeg;
$('form').onsubmit = async e => {
  e.preventDefault();
  if (!geladen) return meld('De kaarten zijn niet geladen. Herlaad de pagina voor je iets toevoegt.');
  const id = youtubeId($('link').value);
  const titel = $('titel').value.trim(), artiest = $('artiest').value.trim();
  const jaar = Number($('jaar').value), start = Number($('startseconde').value || 0), bestand = $('bestand').files[0];
  if (!id) return meld('Dat lijkt geen geldige YouTube-link.');
  if (!titel || !artiest) return meld('Vul artiest en titel in.');
  if (!Number.isInteger(jaar) || jaar < 1900 || jaar > 2100) return meld('Vul een geldig jaartal in.');
  if (!Number.isInteger(start) || start < 0 || start > 99999) return meld('De startseconde moet 0 of meer zijn.');
  const oud = lijst.find(l => l.id === bewerkId);
  if (lijst.some(l => l !== oud && l.youtubeId === id)) return meld('Er is al een kaart met deze video.');
  const dubbel = lijst.find(l => l !== oud && l.titel.toLowerCase() === titel.toLowerCase() && l.artiest.toLowerCase() === artiest.toLowerCase());
  if (dubbel && !confirm(`Er is al een kaart van ${dubbel.titel}. Toch bewaren?`)) return;
  const nieuw = { id: oud?.id || vrijId(), youtubeId: id, startseconde: start, artiest, titel, jaar, soloOfGroep: $('soloOfGroep').value };
  if (oud?.muziek && oud.youtubeId === id && !bestand) nieuw.muziek = true;
  if (bestand) {
    if (bestand.size > 40e6) return meld('Dit muziekbestand is te groot. Kies een mp3 of m4a van minder dan 40 MB.');
    try { await Muziek.bewaarBestand(id, bestand); } catch { return meld('Het muziekbestand kon niet bewaard worden. Is er nog vrije ruimte?'); }
  }
  if (oud) lijst = lijst.map(l => (l === oud ? nieuw : l)); else lijst.push(nieuw);
  leeg(); bewaarConcept(); teken();
};

/* ---------- lijst ---------- */
function teken() {
  $('aantal').textContent = lijst.length;
  const zoek = $('zoek').value.trim().toLowerCase();
  $('tot').placeholder = lijst.length;
  $('lijst').replaceChildren(...lijst.map((l, i) => ({ l, i })).filter(({ l }) => `${l.titel} ${l.artiest} ${l.jaar}`.toLowerCase().includes(zoek)).map(({ l, i }) => {
    const div = document.createElement('div');
    div.className = 'paneel lied';
    const mini = document.createElement('div');
    mini.className = 'mini';
    mini.innerHTML = rug(l);
    const kop = document.createElement('p'), vet = document.createElement('b'), klein = document.createElement('small');
    vet.textContent = l.titel;
    klein.textContent = `Kaart ${i + 1} · ${l.artiest} · ` + (l.muziek ? 'muziek online' : Muziek.heeft(l.youtubeId) ? 'muziek op dit toestel' : 'via YouTube');
    kop.append(vet, klein);
    const knoppen = document.createElement('div');
    knoppen.className = 'knoppen';
    knoppen.append(
      knop('Wijzig', () => bewerk(l)),
      knop('Test video', () => test(l)),
      knop('Voorkant', () => bewaarPng(voorkant(code(l)), l, 'voorkant')),
      knop('Achterkant', () => bewaarPng(rug(l), l, 'achterkant')),
      knop('QR-code', () => bewaarPng(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 354 354" width="100%" height="100%"><rect width="354" height="354" fill="#fff"/>${qrSvg(code(l), 38, 38, 278)}</svg>`, l, 'qr')),
      knop('Verwijder', () => {
        if (!confirm(`"${l.titel}" verwijderen?`)) return;
        lijst = lijst.filter(x => x !== l);
        if (bewerkId === l.id) leeg();
        bewaarConcept(); teken();
      }));
    div.append(mini, kop, knoppen);
    return div;
  }));
}
$('zoek').oninput = teken;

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
    const bestanden = [];
    for (const [i, l] of muziek.entries()) {
      meldOnline(`Muziek vergrendelen: ${i + 1} van ${muziek.length}…`);
      bestanden.push({ pad: Muziek.pad(l.youtubeId), bytes: await Muziek.versleutel(l.youtubeId, ww) });
    }
    const nieuw = lijst.map(l => (muziek.includes(l) ? { ...l, muziek: true } : l));
    bestanden.push({ pad: 'songs.json', bytes: new TextEncoder().encode(JSON.stringify(nieuw, null, 2) + '\n') });
    await GitHub.zetOnline(bestanden, 'Kaarten bijgewerkt via Rewind', (n, t) => meldOnline(`Uploaden: ${n} van ${t}…`));
    if (muziek.length) Muziek.zetWachtwoord(ww);
    lijst = nieuw;
    online = structuredClone(nieuw);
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
      lijst.push({ id: vrijId(), youtubeId: x.youtubeId, startseconde: start, artiest: String(x.artiest), titel: String(x.titel), jaar, soloOfGroep: x.soloOfGroep === 'groep' ? 'groep' : 'solo' });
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
$('druk').onclick = async () => {
  const van = Number($('van').value) || 1, tot = Number($('tot').value) || lijst.length;
  const keuze = lijst.slice(van - 1, tot);
  $('drukFout').hidden = keuze.length > 0;
  $('drukFout').textContent = 'Geen kaarten in dit bereik.';
  if (!keuze.length) return;
  await lettersKlaar;
  const vellen = [];
  for (let i = 0; i < keuze.length; i += 12) {
    const groep = keuze.slice(i, i + 12), ruggen = groep.map(l => rug(l, { rond: false }));
    vellen.push(maakVel(groep.map(l => voorkant(code(l), { rond: false }))));
    // achterkanten per rij spiegelen, zodat ze achter de juiste voorkant komen
    while (ruggen.length % 3) ruggen.push('');
    const om = [];
    for (let r = 0; r < ruggen.length; r += 3) om.push(...ruggen.slice(r, r + 3).reverse());
    vellen.push(maakVel(om));
  }
  $('vellen').replaceChildren(...vellen);
  window.print();
};

/* ---------- video testen ---------- */
let api = null, speler = null, testLied = null;
function test(l) {
  testLied = l;
  $('testvak').hidden = false;
  $('testinfo').textContent = `${l.titel}: tik op ▶ als de video niet vanzelf start.`;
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
        onError: () => { $('testinfo').textContent = `${testLied.titel}: deze video speelt niet af. Kies een andere link.`; },
      },
    });
  }, () => { $('testinfo').textContent = 'YouTube is niet bereikbaar.'; });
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
  } catch { return meld('De kaarten konden niet geladen worden. Controleer je internet.'); }
  let concept = null;
  try { concept = JSON.parse(localStorage.getItem(SLEUTEL)); } catch {}
  lijst = Array.isArray(concept) ? concept : structuredClone(online);
  if (concept) { // kaarten die intussen vanaf een ander toestel online kwamen, niet verliezen
    let basis = null;
    try { basis = JSON.parse(localStorage.getItem(BASIS)); } catch {}
    for (const o of online) if (basis && !basis.includes(o.youtubeId) && !lijst.some(l => l.youtubeId === o.youtubeId)) lijst.push(o);
  }
  await Muziek.klaar;
  for (const l of lijst) await Muziek.verhuis(l.id, l.youtubeId).catch(() => {});
  $('ww').value = Muziek.wachtwoord();
  geladen = true;
  bewaarConcept(); teken();
})();
