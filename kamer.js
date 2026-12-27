'use strict';
/* Spelen met meerdere toestellen, zonder eigen server en zonder account.
   Berichten lopen via openbare MQTT-doorgeefluiken. Alles is versleuteld met de spelcode: zonder code kan niemand meelezen.
   Eén toestel (de spelleider) beslist alles en stuurt telkens de volledige stand rond. */
const Kamer = (() => {
  const LUIKEN = window.REWIND_LUIKEN || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
  const TEKENS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // zonder 0 O 1 I L
  const nieuweCode = () => Array.from(crypto.getRandomValues(new Uint32Array(6)), n => TEKENS[n % TEKENS.length]).join('');
  const nette = c => c.slice(0, 3) + '-' + c.slice(3);
  const schoon = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const willekeurig = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), b => b.toString(36).padStart(2, '0')).join('');

  /* ---------- kleine MQTT 3.1.1-client (QoS 0) ---------- */
  const enc = new TextEncoder(), dec = new TextDecoder();
  const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
  function pakket(kop, ...delen) {
    const n = delen.reduce((a, d) => a + d.length, 0), len = [];
    let r = n;
    do { let b = r % 128; r = Math.floor(r / 128); if (r) b |= 128; len.push(b); } while (r);
    const uit = new Uint8Array(1 + len.length + n);
    uit[0] = kop;
    uit.set(len, 1);
    let i = 1 + len.length;
    for (const d of delen) { uit.set(d, i); i += d.length; }
    return uit;
  }
  function luik(url, onderwerp, opData, opStatus) {
    let ws, open = false, poging = 0, stop = false, ping, laatst = 0;
    function verbind() {
      if (stop) return;
      let buf = new Uint8Array(0);
      try { ws = new WebSocket(url, 'mqtt'); } catch { return; }
      const deze = ws;
      ws.binaryType = 'arraybuffer';
      const teLang = setTimeout(() => { if (!open) deze.close(); }, 9000);
      ws.onopen = () => deze.send(pakket(0x10, str('MQTT'), [4, 2, 0, 40], str('rw' + willekeurig())));
      ws.onmessage = e => {
        laatst = Date.now();
        const b = new Uint8Array(e.data), n = new Uint8Array(buf.length + b.length);
        n.set(buf);
        n.set(b, buf.length);
        buf = n;
        for (;;) {
          let len = 0, m = 1, i = 1, c;
          do { if (i >= buf.length) return; c = buf[i++]; len += (c & 127) * m; m *= 128; } while (c & 128);
          if (buf.length < i + len) return;
          const soort = buf[0] >> 4, inh = buf.slice(i, i + len);
          buf = buf.slice(i + len);
          if (soort === 2) {
            if (inh[1]) return deze.close();
            deze.send(pakket(0x82, [0, 1], str(onderwerp), [0]));
          } else if (soort === 9) {
            open = true;
            poging = 0;
            clearTimeout(teLang);
            clearInterval(ping);
            ping = setInterval(() => {
              if (Date.now() - laatst > 45000) return deze.close();
              if (deze.readyState === 1) deze.send(pakket(0xC0));
            }, 15000);
            opStatus();
          } else if (soort === 3) opData(inh.slice(2 + (inh[0] << 8 | inh[1])));
        }
      };
      ws.onclose = () => {
        if (deze !== ws) return;
        clearTimeout(teLang);
        clearInterval(ping);
        open = false;
        opStatus();
        if (!stop) setTimeout(verbind, Math.min(8000, 600 * 2 ** poging++));
      };
    }
    verbind();
    return {
      get open() { return open; },
      stuur(naar, data) { if (open && ws.readyState === 1) ws.send(pakket(0x30, str(naar), data)); },
      wek() { if (!open && ws?.readyState > 1) { poging = 0; verbind(); } },
      sluit() { stop = true; clearInterval(ping); try { ws.close(); } catch {} },
    };
  }

  /* leider = true: ontvangt acties van iedereen, anders ontvangt het toestel de stand */
  async function verbinding(code, leider, opBericht, opStatus = () => {}) {
    const bron = await crypto.subtle.importKey('raw', enc.encode(schoon(code)), 'PBKDF2', false, ['deriveBits']);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('rewind-kamer-1'), iterations: 150000 }, bron, 384));
    const sleutel = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
    const basis = 'rewind1/' + Array.from(bits.slice(32), b => b.toString(16).padStart(2, '0')).join('');
    const mijn = basis + (leider ? '/a' : '/s'), hun = basis + (leider ? '/s' : '/a');
    const gezien = new Set();
    let keten = Promise.resolve();
    async function open(data) {
      try {
        const tekst = dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.slice(0, 12) }, sleutel, data.slice(12)));
        const m = JSON.parse(tekst);
        if (gezien.has(m.u)) return; // zelfde bericht via een ander doorgeefluik
        gezien.add(m.u);
        if (gezien.size > 400) gezien.delete(gezien.values().next().value);
        opBericht(m.b);
      } catch (e) { if (!(e instanceof DOMException) && !(e instanceof SyntaxError)) console.error(e); }
    }
    const luiken = LUIKEN.map(u => luik(u, mijn, d => { keten = keten.then(() => open(d)); }, () => opStatus(luiken?.some(l => l.open) || false)));
    const wek = () => { if (document.visibilityState === 'visible') luiken.forEach(l => l.wek()); };
    document.addEventListener('visibilitychange', wek);
    addEventListener('online', wek);
    return {
      get open() { return luiken.some(l => l.open); },
      async stuur(b) {
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const dicht = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, sleutel, enc.encode(JSON.stringify({ u: willekeurig(), b }))));
        const uit = new Uint8Array(12 + dicht.length);
        uit.set(iv);
        uit.set(dicht, 12);
        luiken.forEach(l => l.stuur(hun, uit));
      },
      sluit() { document.removeEventListener('visibilitychange', wek); removeEventListener('online', wek); luiken.forEach(l => l.sluit()); },
    };
  }

  /* ---------- getypte antwoorden vergelijken: 'goed', 'bijna' (de rest beslist) of 'fout' ---------- */
  const kaal = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' en ').replace(/['’.]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\b(the|de|het|een|a|an|and|en|feat|ft)\b/g, ' ').replace(/\s+/g, ' ').trim();
  function afstand(a, b) {
    let r = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const n = [i];
      for (let j = 1; j <= b.length; j++) n[j] = Math.min(r[j] + 1, n[j - 1] + 1, r[j - 1] + (a[i - 1] !== b[j - 1]));
      r = n;
    }
    return r[b.length];
  }
  function vergelijk(gok, juist) {
    const g = kaal(gok) || String(gok || '').trim().toLowerCase();
    if (!g) return 'fout';
    const zonderHaakjes = juist.replace(/\([^)]*\)/g, ' '), haakjes = (juist.match(/\(([^)]*)\)/) || [])[1];
    const opties = [...new Set([juist, zonderHaakjes, haakjes, ...juist.split(/\s*(?:&|,|\bft\.?|\bfeat\.?|\+|\ben\b|\band\b)\s*/i)].map(x => kaal(x) || String(x || '').trim().toLowerCase()).filter(Boolean))];
    if (opties.includes(g)) return 'goed';
    const los = g.replace(/ /g, '');
    let best = 0;
    for (const o of opties) {
      const p = o.replace(/ /g, '');
      if (los === p) return 'goed';
      best = Math.max(best, 1 - afstand(los, p) / Math.max(los.length, p.length));
      if (los.length >= 3 && p.includes(los) || p.length >= 3 && los.includes(p)) best = Math.max(best, .7);
    }
    return best >= .55 ? 'bijna' : 'fout';
  }

  /* ---------- de spelleider ---------- */
  const KLEUREN = ['#FF82BE', '#6FDB9F', '#FFC94D', '#A493FF', '#7FB0FF', '#FF9A5C', '#7FE3E0', '#D6E86A', '#FFB3A6', '#C9B8FF', '#A9E6FF', '#F3A8E6'];
  const STANDAARD = { soort: 'raad', volgorde: 'eerst', antwoord: 'luidop', muziek: 'scherm', micro: true, teams: false, doel: 7, themas: [] };
  function motor({ code, liedjes, opzet, S, stuur, tempo = 1 }) {
    S ||= { code, opzet: { ...STANDAARD, ...opzet }, spelers: [], ploegen: [], schermen: 0, fase: 'wachtzaal', ronde: 0, beurt: -1, gespeeld: [], geheim: null };
    const gehoord = new Map(), schermen = new Map(); // wanneer hoorden we een toestel het laatst
    let v = Date.now(), klok = null;
    const nu = () => Date.now();
    const speler = id => S.spelers.find(s => s.id === id), ploeg = id => S.ploegen.find(p => p.id === id);
    const er = () => S.spelers.filter(s => s.aan && s.ploeg !== null && ploeg(s.ploeg));
    const tijdlijn = () => S.opzet.soort === 'tijdlijn';
    const score = p => (tijdlijn() ? p.kaarten.length : p.punten);
    const naar = (ms, doe) => { clearTimeout(klok); klok = ms ? setTimeout(doe, ms * tempo) : null; };
    function meld() {
      S.v = v = Math.max(v + 1, nu());
      const { geheim, gespeeld, ...open } = S;
      stuur(JSON.parse(JSON.stringify(open)));
    }
    const pot = () => liedjes().filter(l => Themas.past(l, S.opzet.themas));
    let vorigePot = [];
    function kiesLied() {
      const thema = pot(), alles = thema.length ? thema : liedjes().length ? liedjes() : vorigePot;
      vorigePot = alles;
      let nieuw = alles.filter(l => !S.gespeeld.includes(l.youtubeId));
      if (!nieuw.length) { S.gespeeld = []; nieuw = alles; }
      const l = nieuw[Math.floor(Math.random() * nieuw.length)];
      S.gespeeld.push(l.youtubeId);
      return l;
    }
    const startkaart = () => ({ jaar: 1965 + Math.floor(Math.random() * 45), titel: 'Startkaart' });
    const nieuwePloeg = (id, naam, kleur) => ({ id, naam, kleur, punten: 0, kaarten: tijdlijn() ? [startkaart()] : [] });
    const vrijeKleur = () => KLEUREN.find(k => !S.ploegen.some(p => p.kleur === k)) || KLEUREN[S.ploegen.length % KLEUREN.length];
    function solo(s) { // iedereen speelt voor zichzelf
      if (!ploeg(s.id)) S.ploegen.push(nieuwePloeg(s.id, s.naam, vrijeKleur()));
      s.ploeg = s.id;
    }
    function zetTeams() {
      S.ploegen = [];
      S.spelers.forEach(s => { s.ploeg = null; });
      if (S.opzet.teams) ['Team Roze', 'Team Groen', 'Team Geel', 'Team Paars'].forEach((n, i) => S.ploegen.push(nieuwePloeg('t' + i, n, KLEUREN[i])));
      else S.spelers.forEach(solo);
    }
    if (S.opzet.teams && !S.ploegen.length) zetTeams();
    function begin() {
      if (!liedjes().length) return; // nog geen muziek
      if (S.opzet.teams) {
        const los = S.spelers.filter(s => s.aan && s.ploeg === null);
        for (const s of los) { // wie niets koos, komt bij het kleinste team; er zijn altijd minstens twee teams
          const tel = p => S.spelers.filter(x => x.ploeg === p.id).length, vol = S.ploegen.filter(tel);
          s.ploeg = (vol.length < 2 ? S.ploegen.find(p => !tel(p)) : vol.reduce((a, b) => (tel(b) < tel(a) ? b : a))).id;
        }
        S.ploegen = S.ploegen.filter(p => S.spelers.some(s => s.ploeg === p.id));
      } else {
        S.spelers = S.spelers.filter(s => s.aan);
        S.ploegen = S.ploegen.filter(p => S.spelers.some(s => s.id === p.id));
      }
      S.ploegen.forEach(p => { p.punten = 0; p.kaarten = tijdlijn() ? [startkaart()] : []; });
      if (!er().length) return;
      S.ronde = 0;
      S.beurt = -1;
      ronde();
    }
    function ronde() {
      const l = kiesLied();
      S.ronde++;
      S.geheim = { id: l.youtubeId, artiest: l.artiest, titel: l.titel, jaar: l.jaar, groep: l.soloOfGroep === 'groep', ...(l.maker && { maker: l.maker, kleur: l.kleur }) };
      Object.assign(S, { lied: { id: S.geheim.id, ...(l.maker && { maker: l.maker, kleur: l.kleur }) }, skips: [], druk: null, micro: null, houder: null, rad: null, gok: null, stemmen: {}, antwoord: null, uitslag: null, plek: null });
      if (tijdlijn()) {
        for (let i = 0; i < S.ploegen.length; i++) {
          S.beurt = (S.beurt + 1) % S.ploegen.length;
          if (er().some(s => s.ploeg === S.ploegen[S.beurt].id)) break;
        }
      }
      S.fase = 'start';
      meld();
      naar(2600, () => {
        if (!tijdlijn() && S.opzet.volgorde === 'rad') {
          const w = er();
          S.houder = w.length ? w[(S.ronde - 1) % w.length].id : null;
          return naarRad();
        }
        luister();
      });
    }
    function luister() { S.fase = 'luister'; S.skips = []; naar(0); meld(); }
    function naarRad() { S.fase = 'rad'; S.rad = null; meld(); naar(9000, draai); }
    function draai() {
      if (S.fase !== 'rad' || S.rad) return;
      S.rad = { i: Math.floor(Math.random() * 4), extra: Math.round(Math.random() * 60 - 30) };
      meld();
      naar(4900, () => {
        if (S.opzet.volgorde === 'rad') { S.houder = null; luister(); } else antwoorden();
      });
    }
    function drukAf(id) {
      if (S.fase !== 'luister' || tijdlijn() || !speler(id)) return;
      const s = speler(id);
      if (!ploeg(s.ploeg)) return;
      S.druk = { speler: id };
      S.houder = id;
      S.fase = 'druk';
      meld();
      naar(2100, () => {
        const andere = er().some(x => x.ploeg !== s.ploeg);
        if (!S.opzet.micro || !andere) return heeftBeurt();
        S.fase = 'micro';
        S.micro = { n: 0 };
        meld();
        naar(3800 + Math.random() * 2600, () => { S.fase = 'gevangen'; meld(); naar(2100, heeftBeurt); });
      });
    }
    function heeftBeurt() { S.opzet.volgorde === 'rad' ? antwoorden() : naarRad(); }
    function antwoorden() {
      S.fase = 'antwoord';
      S.duur = S.opzet.antwoord === 'gsm' && S.rad.i !== 3 ? 40 : 30;
      meld();
      naar(S.duur * 1000 + 800, () => (S.opzet.antwoord === 'gsm' && S.rad.i !== 3 ? klaar(false, 'De tijd is op') : oordeel()));
    }
    function geefAntwoord(id, tekst) {
      if (S.fase !== 'antwoord' || id !== S.houder) return;
      if (S.opzet.antwoord !== 'gsm' || S.rad.i === 3) return oordeel();
      S.gok = String(tekst || '').slice(0, 60);
      if (S.rad.i === 2) return klaar((S.gok === 'groep') === S.geheim.groep);
      const r = vergelijk(S.gok, S.rad.i === 0 ? S.geheim.titel : S.geheim.artiest);
      r === 'bijna' ? oordeel() : klaar(r === 'goed');
    }
    const stemmers = () => {
      const w = er().filter(s => s.ploeg !== speler(S.houder)?.ploeg);
      return w.length ? w : er();
    };
    function oordeel() { S.fase = 'oordeel'; S.antwoord = S.geheim; S.stemmen = {}; meld(); naar(20000, telStemmen); }
    function telStemmen() {
      if (S.fase !== 'oordeel') return;
      const w = Object.values(S.stemmen), ja = w.filter(Boolean).length;
      klaar(ja * 2 >= w.length); // gelijk of geen stemmen: het voordeel van de twijfel
    }
    function klaar(goed, reden) {
      const p = ploeg(speler(S.houder)?.ploeg);
      if (goed && p) p.punten++;
      onthul({ goed, ploeg: p?.id, reden });
    }
    function onthul(uitslag) {
      S.uitslag = uitslag;
      S.antwoord = S.geheim;
      S.fase = 'onthul';
      S.winnaar = S.ploegen.find(p => score(p) >= S.opzet.doel)?.id ?? null;
      meld();
      naar(uitslag.skip ? 9000 : 0, volgende);
    }
    function volgende() {
      if (S.fase !== 'onthul') return;
      if (S.winnaar === null) return ronde();
      S.fase = 'winst';
      naar(0);
      meld();
    }
    function skipKlaar() {
      if (S.fase !== 'luister') return;
      const w = er();
      if (w.length && w.every(s => S.skips.includes(s.id))) onthul({ skip: true });
    }
    function leg() {
      const p = S.ploegen[S.beurt], j = S.geheim.jaar;
      if (S.plek === null) return;
      const goed = j >= (p.kaarten[S.plek - 1]?.jaar ?? -Infinity) && j <= (p.kaarten[S.plek]?.jaar ?? Infinity);
      const { id, ...k } = S.geheim;
      if (goed) p.kaarten.splice(S.plek, 0, { ...k });
      onthul({ goed, ploeg: p.id, plek: S.plek });
    }
    /* acties van spelers */
    function doe(m) {
      const s = speler(m.id);
      if (m.t === 'hoi') {
        if (m.rol === 'scherm') { schermen.set(m.id, nu()); if (S.schermen !== schermen.size) S.schermen = schermen.size; return meld(); }
        gehoord.set(m.id, nu());
        const naam = String(m.naam || '').trim().slice(0, 14) || 'Speler';
        if (s) {
          const anders = !s.aan || s.naam !== naam;
          s.aan = true;
          if (s.naam !== naam) { s.naam = naam; if (!S.opzet.teams && ploeg(s.id)) ploeg(s.id).naam = naam; }
          if (anders || m.vraag) meld();
          return;
        }
        if (S.spelers.length >= 12) return;
        const n = { id: m.id, naam, aan: true, ploeg: null };
        S.spelers.push(n);
        if (!S.opzet.teams) solo(n);
        return meld();
      }
      if (!s) return;
      gehoord.set(m.id, nu());
      if (m.t === 'ploeg' && S.opzet.teams && ploeg(m.p) && (S.fase === 'wachtzaal' || s.ploeg === null)) { s.ploeg = m.p; return meld(); }
      if (m.t === 'weg') { s.aan = false; if (S.fase === 'wachtzaal') { S.spelers = S.spelers.filter(x => x !== s); S.ploegen = S.ploegen.filter(p => p.id !== s.id); } meld(); return skipKlaar(); }
      if (m.r !== S.ronde) return; // actie voor een vorige ronde
      if (m.t === 'druk') drukAf(m.id);
      else if (m.t === 'skip' && S.fase === 'luister' && !S.skips.includes(m.id)) { S.skips.push(m.id); meld(); skipKlaar(); }
      else if (m.t === 'vang' && S.fase === 'micro' && m.id !== S.houder && ploeg(s.ploeg)) { S.houder = m.id; S.micro.n++; meld(); }
      else if (m.t === 'draai' && m.id === S.houder) draai();
      else if (m.t === 'antwoord') geefAntwoord(m.id, m.x);
      else if (m.t === 'stem' && S.fase === 'oordeel' && stemmers().includes(s)) {
        S.stemmen[m.id] = !!m.x;
        meld();
        if (stemmers().every(x => x.id in S.stemmen)) naar(700, telStemmen);
      } else if (['plek', 'leg'].includes(m.t) && S.fase === 'luister' && tijdlijn() && s.ploeg === S.ploegen[S.beurt]?.id) {
        if (Number.isInteger(m.x) && m.x >= 0 && m.x <= S.ploegen[S.beurt].kaarten.length) S.plek = m.x;
        m.t === 'leg' ? leg() : meld();
      } else if (m.t === 'volgende') volgende();
    }
    /* knoppen van de spelleider zelf */
    const leider = {
      zet(o) {
        if (S.fase !== 'wachtzaal') return;
        const wisselt = 'teams' in o && o.teams !== S.opzet.teams;
        Object.assign(S.opzet, o);
        if (wisselt) zetTeams();
        meld();
      },
      begin, volgende,
      skip() { if (S.fase === 'luister') onthul({ skip: true }); else if (S.fase === 'oordeel') telStemmen(); else if (S.fase === 'onthul') volgende(); },
      geluidKlaar() { if (S.fase === 'luister' && !tijdlijn()) onthul({ skip: true }); },
      opnieuw() { naar(0); S.fase = 'wachtzaal'; S.ploegen.forEach(p => { p.punten = 0; p.kaarten = []; }); if (S.opzet.teams) { const oud = new Map(S.spelers.map(s => [s.id, s.ploeg])); zetTeams(); S.spelers.forEach(s => { s.ploeg = oud.get(s.id) ?? null; }); } meld(); },
      weg(id) { doe({ t: 'weg', id }); },
    };
    const hart = setInterval(() => {
      let anders = false;
      for (const s of S.spelers) {
        const hier = nu() - (gehoord.get(s.id) || 0) < 22000;
        if (s.aan && !hier) { s.aan = false; anders = true; }
      }
      for (const [id, t] of schermen) if (nu() - t > 22000) { schermen.delete(id); S.schermen = schermen.size; anders = true; }
      meld(); // ook zonder nieuws: zo weet iedereen dat de spelleider er nog is
      if (anders) skipKlaar();
    }, 4000);
    // na herladen: spelers krijgen even tijd om zich terug te melden
    S.spelers.forEach(s => gehoord.set(s.id, nu()));
    S.schermen = 0;
    if (!['wachtzaal', 'onthul', 'winst'].includes(S.fase)) naar(1500, ronde);
    else if (S.fase === 'onthul') naar(0);
    return { doe, leider, meld, get S() { return S; }, pot, stop() { clearInterval(hart); clearTimeout(klok); } };
  }
  return { nieuweCode, nette, schoon, willekeurig, verbinding, vergelijk, motor, KLEUREN, STANDAARD };
})();
