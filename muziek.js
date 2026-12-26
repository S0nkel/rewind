'use strict';
/* Eigen muziek: bestanden blijven op dit toestel (IndexedDB) en worden nooit verstuurd. */
const Muziek = (() => {
  let db = null;
  const ids = new Map(); // kaartnummer -> bestandsnaam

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
    klaar, ids, bewaarBestand, wis, herken, geluid, laad, ruim,
    heeft: id => ids.has(id),
    actief: () => !!adres,
    zetEinde: s => { einde = s; },
  };
})();
