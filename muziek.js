'use strict';
/* De muziek bij de kaarten: bestanden blijven op dit toestel (IndexedDB) of gaan versleuteld naar de familiekluis.
   Elke kaart heeft een vaste sleutel van 11 tekens. Die staat in de QR-code en in het veld youtubeId: zo heet het
   nog omdat oudere kaarten hun sleutel van een YouTube-video kregen. */
const Muziek = (() => {
  let db = null;
  const ids = new Map(); // kaartsleutel -> bestandsnaam
  const info = new Map(); // kaartsleutel -> { nieuw: nog niet in de kluis, v: versie uit de kluis }

  function vraag(modus, doe) {
    return new Promise((ok, nee) => {
      const t = db.transaction('muziek', modus);
      const r = doe(t.objectStore('muziek'));
      t.oncomplete = () => ok(r.result);
      t.onerror = t.onabort = () => nee(t.error || r.error);
    });
  }
  const klaar = new Promise(ok => {
    try {
      const r = indexedDB.open('rewind', 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore('muziek', { keyPath: 'id' });
        r.result.createObjectStore('namen', { keyPath: 'id' });
      };
      r.onsuccess = () => {
        db = r.result;
        const n = db.transaction('namen').objectStore('namen').getAll();
        n.onsuccess = () => { n.result.forEach(x => { ids.set(x.id, x.naam); info.set(x.id, { nieuw: !!x.nieuw, v: x.v || 1 }); }); ok(true); };
        n.onerror = () => ok(false);
      };
      r.onerror = () => ok(false);
    } catch { ok(false); }
  });

  /* Gestreamde liedjes: enkel in het geheugen, enkel de laatste paar. Ze nemen dus geen opslag in op je toestel. */
  const los = new Map(), LOS = 4;
  const vast = id => ids.has(id) && !los.has(id); // staat echt op dit toestel, ook zonder internet
  function onthoud(id, rij, v) {
    los.delete(id);
    los.set(id, rij);
    ids.set(id, KLUIS);
    info.set(id, { nieuw: false, v });
    while (los.size > LOS) { const oud = los.keys().next().value; los.delete(oud); ids.delete(oud); info.delete(oud); }
  }
  function schrijf(doe) {
    return new Promise((ok, nee) => {
      const t = db.transaction(['muziek', 'namen'], 'readwrite');
      doe(t.objectStore('muziek'), t.objectStore('namen'));
      t.oncomplete = ok;
      t.onerror = t.onabort = () => nee(t.error);
    });
  }
  async function bewaarBestand(id, bestand, { nieuw = true, v = 1 } = {}) {
    await klaar;
    if (!db) throw new Error('geen opslag');
    navigator.storage?.persist?.().catch(() => {});
    // als bytes bewaren: betrouwbaarder dan een File-object in Safari
    const data = await bestand.arrayBuffer();
    await schrijf((m, n) => {
      m.put({ id, data, type: bestand.type || 'audio/mpeg' });
      n.put({ id, naam: bestand.name, nieuw, v });
    });
    los.delete(id);
    ids.set(id, bestand.name);
    info.set(id, { nieuw, v });
  }
  async function staatOnline(versies) { // na het online zetten: kaartsleutel -> versie
    const hier = [...versies].filter(([id]) => vast(id)).map(([id, v]) => [id, Number(v) || 1]);
    await schrijf((m, n) => hier.forEach(([id, v]) => n.put({ id, naam: ids.get(id), nieuw: false, v })));
    hier.forEach(([id, v]) => info.set(id, { nieuw: false, v }));
  }
  // in de kluis zit een liedje dat hier nog ontbreekt, of er is een nieuwere versie van
  const teHalen = l => !!l.muziek && (!ids.has(l.youtubeId) || (ids.get(l.youtubeId) === KLUIS && info.get(l.youtubeId).v !== Number(l.muziek)));
  const KLUIS = 'Familiekluis';
  // kan dit toestel het liedje spelen: het bestand staat hier, of we kunnen het meteen uit de kluis halen
  const kan = l => ids.has(l.youtubeId) || (!!l.muziek && !!wachtwoord && navigator.onLine);
  const zonder = l => !l.muziek && !ids.has(l.youtubeId); // nog geen muziek gekoppeld, ook niet door iemand anders
  const code = id => 'rewind:k:' + id; // inhoud van de QR-code
  const leesCode = t => /^rewind:(?:k:([\w-]{11})|yt:([\w-]{11}):\d{1,5})$/.exec(t.trim())?.slice(1).find(Boolean) || null;
  const TEKENS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const nieuweSleutel = () => [...crypto.getRandomValues(new Uint32Array(11))].map(n => TEKENS[n % 62]).join('');
  /* Familiekluis: online staat enkel versleutelde muziek. Zonder wachtwoord is ze onleesbaar. */
  const WW = 'rewind.wachtwoord';
  let wachtwoord = '';
  try { wachtwoord = localStorage.getItem(WW) || ''; } catch {}
  function zetWachtwoord(w) {
    wachtwoord = w;
    try { w ? localStorage.setItem(WW, w) : localStorage.removeItem(WW); } catch {}
  }
  async function sleutel(ww, zout) {
    const basis = await crypto.subtle.importKey('raw', new TextEncoder().encode(ww.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: zout, iterations: 600000 }, basis,
      { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  // opbouw: 16 bytes zout, 12 bytes iv, dan versleuteld: lengte type, type, muziek
  async function versleutel(id, ww) {
    const rij = await vraag('readonly', m => m.get(id));
    return slaDicht(await Klein.maak(new Uint8Array(rij.data), rij.type), ww);
  }
  // muziek die al in de kluis zit, kleiner terug
  const verklein = async (b, ww) => { const k = await maakOpen(b, ww); return slaDicht(await Klein.maak(k.data, k.type), ww); };
  async function slaDicht(rij, ww) {
    const type = new TextEncoder().encode(rij.type), data = rij.data;
    const klaar = new Uint8Array(1 + type.length + data.length);
    klaar[0] = type.length;
    klaar.set(type, 1);
    klaar.set(data, 1 + type.length);
    const zout = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const dicht = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await sleutel(ww, zout), klaar));
    const uit = new Uint8Array(28 + dicht.length);
    uit.set(zout);
    uit.set(iv, 16);
    uit.set(dicht, 28);
    return uit;
  }
  async function maakOpen(b, ww) {
    let open;
    try { open = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(16, 28) }, await sleutel(ww, b.slice(0, 16)), b.slice(28))); }
    catch { throw new Error('wachtwoord'); }
    return { type: new TextDecoder().decode(open.slice(1, 1 + open[0])), data: open.slice(1 + open[0]) };
  }
  const pad = id => `muziek-${id}.bin`;
  // haalt een liedje uit de kluis. houd = ook bewaren op dit toestel, voor zonder internet
  async function haal(id, ww = wachtwoord, v = 1, houd = false) {
    const r = await fetch(pad(id), { cache: 'no-cache' });
    if (!r.ok) throw new Error('net');
    const b = new Uint8Array(await r.arrayBuffer());
    const { data, type } = await maakOpen(b, ww), nr = Number(v) || 1;
    if (vast(id) && ids.get(id) !== KLUIS) return; // je koppelde intussen zelf een bestand
    if (houd || vast(id)) await bewaarBestand(id, new File([data], KLUIS, { type }), { nieuw: false, v: nr });
    else onthoud(id, { data, type }, nr);
  }
  // oude versie bewaarde op kaartnummer
  async function verhuis(van, naar) {
    if (!ids.has(van) || ids.has(naar)) return;
    const rij = await vraag('readonly', m => m.get(van)), naam = ids.get(van);
    await schrijf((m, n) => { m.put({ ...rij, id: naar }); n.put({ id: naar, naam, nieuw: true }); m.delete(van); n.delete(van); });
    ids.set(naar, naam);
    info.set(naar, { nieuw: true, v: 1 });
    ids.delete(van);
  }
  async function wis(id) {
    await schrijf((m, n) => { m.delete(id); n.delete(id); });
    los.delete(id);
    ids.delete(id);
  }

  const schoon = s => ' ' + s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/['’]/g, '').replace(/(\p{L})_(?=(?:s|t|re|ve|ll|m|d)(?![\p{L}\p{N}]))/gu, '$1').replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + ' ';
  const RUIS = new Set('official video audio lyrics lyric hd hq 4k remaster remastered version versie single album radio edit mix original explicit clean the a mp3 m4a flac music kbps track feat ft'.split(' '));
  const ANDERS = /\b(karaoke|cover|instrumental|tribute|live|remix|acoustic|sped|slowed|nightcore)\b/;
  const zonderHaakjes = t => t.replace(/[([][^)\]]*[)\]]/g, ' ');
  const artiesten = a => a.split(/\s*(?:&|,|\+|\/|\bfeat\.?|\bft\.?|\band\b|\ben\b|\bmet\b)\s*/i).map(x => schoon(x.replace(/^(?:the|de)\s+/i, ''))).filter(x => x.trim().length > 1);
  /* Zoekt het liedje bij een naam: eerst op kaartnummer, dan op titel en artiest.
     zeker = titel en artiest kloppen, of de naam bestaat enkel uit de titel. Anders is het een voorstel. */
  const tweeling = (a, b) => schoon(a.titel) === schoon(b.titel) && schoon(a.artiest) === schoon(b.artiest); // hetzelfde liedje, op een kaart van iemand anders
  function herken(naam, lijst) {
    const kaal = naam.replace(/\.[a-z0-9]{2,4}$/i, '');
    const nr = /^(?:rewind[-_ ]?)?(\d{4})(?!\d)/i.exec(kaal), opNummer = nr && lijst.find(x => x.id === nr[1]);
    if (opNummer) return { lied: opNummer, zeker: true };
    const s = schoon(kaal);
    let beste = null, top = 0, zeker = false;
    for (const l of lijst) {
      const heel = schoon(l.titel), kern = schoon(zonderHaakjes(l.titel)), t = heel.trim() && s.includes(heel) ? heel : kern.trim() && s.includes(kern) ? kern : '';
      const wie = artiesten(l.artiest).some(a => s.includes(a));
      let score = 0, z = false;
      if (t) {
        const rest = s.replace(t, ' ').trim().split(' ').filter(w => w && !/^\d+$/.test(w) && !RUIS.has(w));
        score = t.length * 2 + (wie ? 1000 : 0) + (t === heel ? 1 : 0);
        z = (wie || !rest.length) && !(ANDERS.test(s) && !ANDERS.test(heel));
      } else { // een tikfout of een woord te weinig: enkel een voorstel
        const w = kern.trim().split(' ').filter(x => x.length > 2), raak = w.filter(x => s.includes(` ${x} `)).length;
        if (raak && raak / w.length >= (wie ? .5 : .6)) score = (wie ? 500 : 0) + raak * 5;
      }
      if (score > top) { top = score; beste = l; zeker = z; } else if (score && score === top && !tweeling(beste, l)) zeker = false;
    }
    return { lied: beste, zeker };
  }
  // artiest en titel die in het bestand zelf staan (gekochte muziek heeft die bijna altijd)
  async function etiket(bestand) {
    try {
      const b = new Uint8Array(await bestand.slice(0, 400000).arrayBuffer()), los = (x, van, n) => new TextDecoder(x).decode(b.slice(van, van + n)).replace(/\0/g, ' ').trim();
      const kop = los('latin1', 0, 4);
      let titel = '', artiest = '';
      if (kop.startsWith('ID3')) {
        const v = b[3], oud = v === 2, k = oud ? 6 : 10, eind = Math.min(b.length, 10 + (b[6] << 21 | b[7] << 14 | b[8] << 7 | b[9]));
        for (let p = 10; p + k < eind && b[p];) {
          const naam = los('latin1', p, oud ? 3 : 4), n = oud ? b[p + 3] << 16 | b[p + 4] << 8 | b[p + 5] : v === 4 ? b[p + 4] << 21 | b[p + 5] << 14 | b[p + 6] << 7 | b[p + 7] : (b[p + 4] << 24 | b[p + 5] << 16 | b[p + 6] << 8 | b[p + 7]) >>> 0;
          if (/^(TIT2|TT2|TPE1|TP1)$/.test(naam)) {
            const e = b[p + k], tekst = los(e === 0 ? 'windows-1252' : e === 3 ? 'utf-8' : e === 2 || (b[p + k + 1] === 0xFE && b[p + k + 2] === 0xFF) ? 'utf-16be' : 'utf-16le', p + k + 1, n - 1).replace(/^\uFEFF/, '');
            naam[1] === 'I' || naam === 'TT2' ? titel = tekst : artiest = tekst;
          }
          p += k + n;
        }
      } else if (los('latin1', 4, 4) === 'ftyp') {
        const alles = new Uint8Array(await bestand.arrayBuffer());
        const zoek = (x, y, z) => {
          for (let i = 0; i < alles.length - 24; i++) if (alles[i] === 0xA9 && alles[i + 1] === x && alles[i + 2] === y && alles[i + 3] === z && alles[i + 8] === 100 && alles[i + 9] === 97) {
            const n = alles[i + 4] << 24 | alles[i + 5] << 16 | alles[i + 6] << 8 | alles[i + 7];
            return new TextDecoder().decode(alles.slice(i + 20, i + 4 + Math.min(n, 400)));
          }
          return '';
        };
        titel = zoek(110, 97, 109); artiest = zoek(65, 82, 84);
      } else if (kop === 'fLaC' || kop === 'OggS') {
        const t = new TextDecoder('latin1').decode(b);
        const zoek = w => { const i = t.search(new RegExp(w + '=', 'i')); return i < 4 ? '' : los('utf-8', i + w.length + 1, Math.min(400, b[i - 4] | b[i - 3] << 8) - w.length - 1); };
        titel = zoek('TITLE'); artiest = zoek('ARTIST');
      }
      return titel ? `${artiest} - ${titel}` : '';
    } catch { return ''; }
  }
  /* Een hele stapel bestanden: wat zeker klopt wordt gekoppeld, de rest krijgt een voorstel. */
  async function koppel(bestanden, lijst, voortgang = () => {}) {
    const zeker = new Map(), rest = [];
    for (const [i, f] of bestanden.entries()) {
      voortgang(i + 1, bestanden.length);
      let g = herken(f.name, lijst);
      if (!g.zeker) {
        const e = await etiket(f), g2 = e ? herken(e, lijst) : null;
        if (g2?.lied && (g2.zeker || !g.lied) && !(ANDERS.test(schoon(f.name)) && g.lied)) g = g2;
      }
      g.zeker && !zeker.has(g.lied.youtubeId) ? zeker.set(g.lied.youtubeId, f) : rest.push({ bestand: f, voorstel: g.lied });
    }
    for (const [id, f] of [...zeker]) {
      const lied = lijst.find(l => l.youtubeId === id);
      for (const l of lijst) if (!zeker.has(l.youtubeId) && tweeling(l, lied)) zeker.set(l.youtubeId, f);
    }
    return { zeker: [...zeker], rest };
  }

  /* één audio-element, bij de eerste tik ontgrendeld zodat iPhone later vanzelf mag starten */
  const geluid = new Audio();
  geluid.preload = 'auto';
  let adres = null, open = false, einde = 0;
  const STIL = 'data:audio/wav;base64,UklGRrQBAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YZABAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA';
  function ontgrendel() {
    if (open || adres) return;
    open = true;
    geluid.src = STIL;
    geluid.play().catch(() => {});
  }
  document.addEventListener('click', ontgrendel, { capture: true });

  async function laad(id) {
    const rij = los.get(id) || await vraag('readonly', m => m.get(id));
    if (!rij) throw new Error('weg');
    ruim();
    adres = URL.createObjectURL(new Blob([rij.data], { type: rij.type }));
    geluid.src = adres;
  }
  function ruim() {
    geluid.pause();
    if (adres) { URL.revokeObjectURL(adres); adres = null; }
  }
  geluid.addEventListener('timeupdate', () => {
    if (einde && geluid.currentTime >= einde && !geluid.paused) {
      geluid.pause();
      geluid.dispatchEvent(new Event('ended'));
    }
  });
  return {
    klaar, ids, info, vast, bewaarBestand, staatOnline, teHalen, kan, zonder, code, leesCode, nieuweSleutel, wis, herken, koppel, versleutel, verklein, haal, pad, verhuis, zetWachtwoord,
    wachtwoord: () => wachtwoord, geluid, laad, ruim,
    heeft: id => ids.has(id),
    actief: () => !!adres,
    zetEinde: s => { einde = s; },
  };
})();
