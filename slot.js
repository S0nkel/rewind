'use strict';
/* Klein slot op het aanpassen van liedjes. Bekijken en afdrukken mag iedereen.
   Het wachtwoord van de beheerder opent elke plek, dat van een andere maker enkel de eigen plek (zie ontwerp.js).
   Hier staan enkel afgeleiden van de wachtwoorden. Echt online zetten kan alleen met de GitHub-sleutel. */
const Slot = (() => {
  const CODE = 'ae8f451f7e994b03b7ed5607d308d9f3acd5e8ba7a8b34067d09cc21067e4e93';
  const SLEUTEL = 'rewind.slot';
  let plek = '', bewaard = '';
  try { bewaard = localStorage.getItem(SLEUTEL) || ''; } catch {}
  const past = code => !!code && (code === CODE || code === Makers.vind(plek).slot);
  async function probeer(woord) {
    const net = new TextEncoder().encode(woord.toLowerCase().replace(/\s+/g, ''));
    const basis = await crypto.subtle.importKey('raw', net, 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode('rewind-slot-1'), iterations: 210000 }, basis, 256);
    const code = [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
    if (!past(code)) return false;
    bewaard = code;
    try { localStorage.setItem(SLEUTEL, code); } catch {}
    return true;
  }
  function dicht() { bewaard = ''; try { localStorage.removeItem(SLEUTEL); } catch {} }
  return { isOpen: () => past(bewaard), eigenaar: () => !!bewaard && bewaard === Makers.vind(plek).slot, zetPlek: id => { plek = id; }, probeer, dicht };
})();
