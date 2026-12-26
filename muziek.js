'use strict';
/* Eigen muziek: bestanden blijven op dit toestel (IndexedDB) en worden nooit verstuurd. */
const Muziek = (() => {
  let db = null;
  const ids = new Map(); // YouTube-id -> bestandsnaam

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
        n.onsuccess = () => { n.result.forEach(x => ids.set(x.id, x.naam)); ok(true); };
        n.onerror = () => ok(false);
      };
      r.onerror = () => ok(false);
    } catch { ok(false); }
  });

  function schrijf(doe) {
    return new Promise((ok, nee) => {
      const t = db.transaction(['muziek', 'namen'], 'readwrite');
      doe(t.objectStore('muziek'), t.objectStore('namen'));
      t.oncomplete = ok;
      t.onerror = t.onabort = () => nee(t.error);
    });
  }
  async function bewaarBestand(id, bestand) {
    await klaar;
    if (!db) throw new Error('geen opslag');
    navigator.storage?.persist?.().catch(() => {});
    // als bytes bewaren: betrouwbaarder dan een File-object in Safari
    const data = await bestand.arrayBuffer();
    await schrijf((m, n) => {
      m.put({ id, data, type: bestand.type || 'audio/mpeg' });
      n.put({ id, naam: bestand.name });
    });
    ids.set(id, bestand.name);
  }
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
    const type = new TextEncoder().encode(rij.type), data = new Uint8Array(rij.data);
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
  const pad = id => `muziek-${id}.bin`;
  // haalt een liedje uit de kluis en bewaart het op dit toestel
  async function haal(id, ww = wachtwoord) {
    const r = await fetch(pad(id));
    if (!r.ok) throw new Error('net');
    const b = new Uint8Array(await r.arrayBuffer());
    let open;
    try { open = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(16, 28) }, await sleutel(ww, b.slice(0, 16)), b.slice(28))); }
    catch { throw new Error('wachtwoord'); }
    const type = new TextDecoder().decode(open.slice(1, 1 + open[0]));
    await bewaarBestand(id, new File([open.slice(1 + open[0])], 'Familiekluis', { type }));
  }
  // oude versie bewaarde op kaartnummer
  async function verhuis(van, naar) {
    if (!ids.has(van) || ids.has(naar)) return;
    const rij = await vraag('readonly', m => m.get(van)), naam = ids.get(van);
    await schrijf((m, n) => { m.put({ ...rij, id: naar }); n.put({ id: naar, naam }); m.delete(van); n.delete(van); });
    ids.set(naar, naam);
    ids.delete(van);
  }
  async function wis(id) {
    await schrijf((m, n) => { m.delete(id); n.delete(id); });
    ids.delete(id);
  }

  const schoon = s => ' ' + s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + ' ';
  // Zoekt het liedje bij een bestandsnaam: eerst op kaartnummer, dan op titel (en artiest).
  function herken(naam, lijst) {
    const kaal = naam.replace(/\.[^.]+$/, '');
    const nr = /^(?:rewind[-_ ]?)?(\d{4})(?!\d)/i.exec(kaal);
    if (nr) {
      const l = lijst.find(x => x.id === nr[1]);
      if (l) return l;
    }
    const s = schoon(kaal);
    let beste = null, top = 0;
    for (const l of lijst) {
      const t = schoon(l.titel);
      if (t === '  ' || !s.includes(t)) continue;
      const score = t.length + (s.includes(schoon(l.artiest)) ? 1000 : 0);
      if (score > top) { top = score; beste = l; }
    }
    return beste;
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
    const rij = await vraag('readonly', m => m.get(id));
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
    klaar, ids, bewaarBestand, wis, herken, versleutel, haal, pad, verhuis, zetWachtwoord,
    wachtwoord: () => wachtwoord, geluid, laad, ruim,
    heeft: id => ids.has(id),
    actief: () => !!adres,
    zetEinde: s => { einde = s; },
  };
})();
