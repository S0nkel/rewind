'use strict';
const $ = id => document.getElementById(id);
const SLEUTEL = 'rewind.concept', BASIS = 'rewind.basis';
let lijst = [], online = [], bewerkId = null, geladen = false;
let pakket = [], pakketAan = true, pakketOnline = true; // het startpakket met bekende liedjes
let thema = '', eigenThemas = [], gekozen = null; // open thema, zelfgemaakte thema's, keuze in het formulier (null = Rewind raadt)
try { eigenThemas = JSON.parse(localStorage.getItem('rewind.themas')) || []; } catch {}

/* vier delen, zodat de pagina kort blijft */
function toonDeel(naam) {
  for (const d of ['kaarten', 'themas', 'print', 'delen']) $('deel-' + d).hidden = d !== naam;
  $('delen').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.deel === naam)));
  window.scrollTo(0, 0);
}
document.querySelectorAll('[data-deel]').forEach(b => { b.onclick = () => toonDeel(b.dataset.deel); });
function maker(open) { $('maker').hidden = !open; $('nieuweKaart').hidden = open; }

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
  const wissel = pakketAan !== pakketOnline && `startpakket ${pakketAan ? 'aan' : 'uit'}`;
  const delen = [wissel, nieuw && `${nieuw} nieuwe of gewijzigde ${nieuw === 1 ? 'kaart' : 'kaarten'}`, weg && `${weg} verwijderd`, muziek && `${muziek} met muziek`].filter(Boolean);
  $('stand').textContent = delen.length ? `Klaar om online te zetten: ${delen.join(', ')}.` : 'Alles staat online. Elke gsm met Rewind ziet dezelfde kaarten.';
  $('online').hidden = !delen.length;
  $('openstaand').hidden = !delen.length;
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
$('form').oninput = () => { toonVoorbeeld(); if (!gekozen) tekenKeuze(); };
function leeg() {
  bewerkId = gekozen = null;
  $('form').reset();
  $('kop').textContent = 'Nieuwe kaart';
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
  $('kop').textContent = 'Kaart wijzigen';
  toonDeel('kaarten');
  maker(true);
  toonVoorbeeld();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function meld(tekst) { $('fout').textContent = tekst; $('fout').hidden = false; }
$('annuleer').onclick = $('sluitMaker').onclick = leeg;
$('nieuweKaart').onclick = () => { leeg(); maker(true); $('link').focus(); };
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
  const th = keuze();
  if (gekozen && !zelfde(th, Themas.raad(nieuw))) nieuw.themas = th;
  if (oud?.muziek && oud.youtubeId === id && !bestand) nieuw.muziek = true;
  if (bestand) {
    if (bestand.size > 40e6) return meld('Dit muziekbestand is te groot. Kies een mp3 of m4a van minder dan 40 MB.');
    try { await Muziek.bewaarBestand(id, bestand); } catch { return meld('Het muziekbestand kon niet bewaard worden. Is er nog vrije ruimte?'); }
  }
  if (oud) lijst = lijst.map(l => (l === oud ? nieuw : l)); else lijst.push(nieuw);
  leeg(); bewaarConcept(); teken();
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
const keuze = () => gekozen || (thema && zonderJaar(thema) && !bewerkId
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
  const aan = !gekozen && !bewerkId && thema && zonderJaar(thema) ? [...new Set([...nu, thema])] : nu;
  $('themaUitleg').textContent = gekozen ? 'Zelf gekozen' : 'Rewind kiest ze zelf. Tik om te wijzigen.';
  $('themaVak').replaceChildren(...themaIds().map(id => themaKnop(id, null, aan.includes(id), () => {
    gekozen = aan.includes(id) ? aan.filter(x => x !== id) : [...aan, id];
    tekenKeuze();
  })));
}
const alles = () => lijst.concat(pakketAan ? pakket.filter(p => !lijst.some(l => l.youtubeId === p.youtubeId)) : []);
function tekenThemas() {
  const tel = new Map(Themas.alle(alles()).map(t => [t.id, t.aantal]));
  for (const t of ['kerst', ...eigenThemas]) if (!tel.has(t)) tel.set(t, 0);
  if (thema && !tel.has(thema)) thema = '';
  const rang = t => (t === 'kerst' ? -2 : Themas.eigen(t) ? -1 : 0);
  $('themaLijst').replaceChildren(...[...tel].sort((a, b) => rang(a[0]) - rang(b[0])).map(([id, n]) => themaKnop(id, n, id === thema, () => { thema = thema === id ? '' : id; if (!bewerkId) tekenKeuze(); teken(); })));
  const vast = thema && zonderJaar(thema);
  $('themaOpen').hidden = !thema;
  $('themaTitel').textContent = `${Themas.naam(thema)}: ${tel.get(thema) || 0} ${tel.get(thema) === 1 ? 'liedje' : 'liedjes'}`;
  $('themaKaart').hidden = $('themaVink').hidden = !vast;
  $('themaWeg').hidden = !vast || !Themas.eigen(thema);
  if (vast) {
    const scroll = $('vinkjes').scrollTop;
    $('vinkjes').replaceChildren(...alles().map(l => {
      const r = document.createElement('label'), v = document.createElement('input'), t = document.createElement('span'), s = document.createElement('small');
      v.type = 'checkbox';
      v.checked = Themas.van(l).includes(thema);
      t.textContent = l.titel;
      s.textContent = l.artiest + (l.pakket ? ' · startpakket' : '');
      t.append(s);
      r.append(t, v);
      v.onchange = () => {
        const th = v.checked ? [...themasVan(l), thema] : themasVan(l).filter(x => x !== thema);
        const { pakket: _, ...kaart } = l;
        const n = zetThemas(kaart, th);
        // een liedje uit het startpakket wordt zo een kaart van jezelf
        if (l.pakket) { n.id = vrijId(); lijst.push(n); } else lijst = lijst.map(x => (x === l ? n : x));
        bewaarConcept(); teken();
      };
      return r;
    }));
    $('vinkjes').scrollTop = scroll;
  }
  const bron = $('drukBron').value;
  $('drukBron').replaceChildren(...[['', 'Mijn kaarten'], ['pakket', 'Startpakket'], ...Themas.alle(lijst.concat(pakket)).map(t => ['t:' + t.id, `Thema ${t.naam}`])].map(([w, t]) => new Option(t, w)));
  $('drukBron').value = bron;
  if ($('drukBron').selectedIndex < 0) $('drukBron').value = '';
}
$('nieuwThema').onsubmit = e => {
  e.preventDefault();
  const naam = $('themaNaam').value.trim();
  if (!naam || !geladen) return;
  const bestaat = [...themaIds(), 'oldies', '60s', '70s', '80s', '90s', '00s', '10s', '20s'].find(t => Themas.naam(t).toLowerCase() === naam.toLowerCase() || t.toLowerCase() === naam.toLowerCase());
  if (!bestaat) { eigenThemas.push(naam); bewaarThemas(); }
  thema = bestaat || naam;
  $('themaNaam').value = '';
  if (!bewerkId) tekenKeuze();
  teken();
};
function bewaarThemas() { try { localStorage.setItem('rewind.themas', JSON.stringify(eigenThemas)); } catch {} }
$('themaKaart').onclick = () => { leeg(); toonDeel('kaarten'); maker(true); $('link').focus({ preventScroll: true }); };
$('themaWeg').onclick = () => {
  if (!confirm(`Thema "${Themas.naam(thema)}" verwijderen? De liedjes zelf blijven staan.`)) return;
  lijst = lijst.map(l => (l.themas?.includes(thema) ? zetThemas(l, l.themas.filter(x => x !== thema)) : l));
  eigenThemas = eigenThemas.filter(t => t !== thema);
  if (gekozen) gekozen = gekozen.filter(t => t !== thema);
  thema = '';
  bewaarThemas(); bewaarConcept(); tekenKeuze(); teken();
};

/* ---------- startpakket ---------- */
function tekenPakket() {
  $('pakketTekst').textContent = pakketAan ? `${pakket.length} bekende liedjes spelen mee, naast je eigen kaarten.` : 'Het startpakket staat uit. Enkel je eigen kaarten spelen mee.';
  $('pakketKnop').textContent = pakketAan ? 'Startpakket weghalen' : 'Startpakket terughalen';
  $('pakketLijst').replaceChildren(...pakket.map(l => { const li = document.createElement('li'); li.textContent = `${l.artiest} - ${l.titel}`; return li; }));
}
$('pakketKnop').onclick = () => {
  if (!geladen) return;
  pakketAan = !pakketAan;
  // de keuze geldt meteen op dit toestel, en overal zodra je ze online zet
  try { localStorage.setItem('rewind.pakket', pakketAan ? 'aan' : 'uit'); } catch {}
  tekenPakket(); teken(); toonStand();
};
$('kopieer').onclick = async () => {
  try { await navigator.clipboard.writeText(pakket.map(l => `${l.artiest} - ${l.titel}`).join('\n')); $('kopieer').textContent = 'Gekopieerd'; } catch { $('kopieer').textContent = 'Kopiëren lukt niet'; }
  setTimeout(() => { $('kopieer').textContent = 'Kopieer de lijst'; }, 2000);
};

/* ---------- artiest en titel invullen vanuit de YouTube-link ---------- */
let ingevuld = '';
$('link').addEventListener('input', async () => {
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
function teken() {
  tekenThemas();
  $('aantal').textContent = lijst.length;
  $('filterTekst').hidden = !thema;
  $('filterTekst').textContent = `Je ziet enkel het thema ${Themas.naam(thema)}.`;
  const zoek = $('zoek').value.trim().toLowerCase();
  $('tot').placeholder = drukLijst().length;
  $('lijst').replaceChildren(...lijst.map((l, i) => ({ l, i })).filter(({ l }) => (!thema || Themas.van(l).includes(thema)) && `${l.titel} ${l.artiest} ${l.jaar}`.toLowerCase().includes(zoek)).map(({ l, i }) => {
    const div = document.createElement('div');
    div.className = 'paneel lied';
    const mini = document.createElement('div');
    mini.className = 'mini';
    mini.innerHTML = rug(l);
    const kop = document.createElement('p'), vet = document.createElement('b'), klein = document.createElement('small');
    vet.textContent = l.titel;
    klein.textContent = `Kaart ${i + 1} · ${l.artiest} · ` + (l.muziek ? 'muziek online' : Muziek.heeft(l.youtubeId) ? 'muziek op dit toestel' : 'via YouTube');
    kop.append(vet, klein);
    klein.textContent += ' · ' + Themas.van(l).map(Themas.naam).join(', ');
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
    if (pakketAan !== pakketOnline) bestanden.push({ pad: 'pakket.json', bytes: new TextEncoder().encode(JSON.stringify({ aan: pakketAan }) + '\n') });
    await GitHub.zetOnline(bestanden, 'Kaarten bijgewerkt via Rewind', (n, t) => meldOnline(`Uploaden: ${n} van ${t}…`));
    if (muziek.length) Muziek.zetWachtwoord(ww);
    lijst = nieuw;
    online = structuredClone(nieuw);
    pakketOnline = pakketAan;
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
function drukLijst() {
  const b = $('drukBron').value;
  if (b === 'pakket') return pakket;
  return b ? alles().filter(l => Themas.van(l).includes(b.slice(2))) : lijst;
}
$('drukBron').onchange = () => { $('van').value = 1; $('tot').value = ''; $('tot').placeholder = drukLijst().length; };
$('druk').onclick = async () => {
  const bron = drukLijst(), van = Number($('van').value) || 1, tot = Number($('tot').value) || bron.length;
  const keuze = bron.slice(van - 1, tot);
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
  [pakket, pakketAan, pakketOnline] = await Promise.all([Themas.pakket(true), Themas.pakketAan(), fetch('pakket.json', { cache: 'no-cache' }).then(r => r.json()).then(p => p.aan !== false).catch(() => true)]);
  if (pakketAan === pakketOnline) try { localStorage.removeItem('rewind.pakket'); } catch {}
  await Muziek.klaar;
  for (const l of lijst) await Muziek.verhuis(l.id, l.youtubeId).catch(() => {});
  $('ww').value = Muziek.wachtwoord();
  geladen = true;
  tekenPakket(); tekenKeuze();
  bewaarConcept(); teken();
})();
