'use strict';
/* Maakt muziek kleiner voor ze naar de cloud gaat: mp3, 80 kbit/s mono, ongeveer 2 MB per liedje.
   Gebeurt helemaal op dit toestel. Lukt het niet of levert het weinig op, dan blijft het bestand zoals het was. */
const Klein = (() => {
  const HZ = 44100, KBIT = 80, MAX = 20 * 60; // langere opnames passen niet in het geheugen van een gsm
  let encoder = null;
  function laad() {
    encoder ||= (async () => {
      if (!window.WasmMediaEncoder) await new Promise((ok, nee) => {
        const s = document.createElement('script');
        s.src = 'mp3-encoder.js'; s.onload = ok; s.onerror = () => nee(new Error('encoder'));
        document.head.append(s);
      });
      const r = await fetch('mp3-encoder.wasm');
      if (!r.ok) throw new Error('encoder');
      return WasmMediaEncoder.createEncoder('audio/mpeg', new Uint8Array(await r.arrayBuffer()));
    })().catch(x => { encoder = null; throw x; });
    return encoder;
  }
  const adem = () => new Promise(r => setTimeout(r));
  async function maak(data, type) {
    const zelfde = { data, type };
    try {
      const enc = await laad();
      const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const los = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength); // decodeAudioData neemt het geheugen over
      const a = await new Promise((ok, nee) => { new Ctx(1, 1, HZ).decodeAudioData(los, ok, nee)?.catch?.(nee); });
      if (!a.length || a.duration > MAX) return zelfde;
      const k = Array.from({ length: a.numberOfChannels }, (_, i) => a.getChannelData(i)).slice(0, 2);
      enc.configure({ sampleRate: a.sampleRate, channels: 1, bitrate: KBIT });
      const stukken = [], STAP = 1152 * 100;
      for (let i = 0; i < a.length; i += STAP) {
        const m = k[0].slice(i, i + STAP);
        if (k[1]) for (let j = 0; j < m.length; j++) m[j] = (m[j] + k[1][i + j]) / 2;
        stukken.push(enc.encode([m]).slice());
        if (i % (STAP * 8) === 0) await adem(); // het scherm mag niet vastlopen
      }
      stukken.push(enc.finalize().slice());
      const n = stukken.reduce((t, s) => t + s.length, 0);
      if (!n || n > data.length * .9) return zelfde;
      const uit = new Uint8Array(n);
      let p = 0;
      for (const s of stukken) { uit.set(s, p); p += s.length; }
      return { data: uit, type: 'audio/mpeg' };
    } catch { return zelfde; }
  }
  return { maak };
})();
