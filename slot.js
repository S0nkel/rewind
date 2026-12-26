'use strict';
/* Klein slot op het aanpassen van liedjes. Bekijken en afdrukken mag iedereen.
   Hier staat enkel een afgeleide van het wachtwoord. Echt online zetten kan alleen met de GitHub-sleutel. */
const Slot = (() => {
  const CODE = 'ae8f451f7e994b03b7ed5607d308d9f3acd5e8ba7a8b34067d09cc21067e4e93';
  const SLEUTEL = 'rewind.slot';
  let open = false;
  try { open = localStorage.getItem(SLEUTEL) === CODE; } catch {}
  async function probeer(woord) {
    const net = new TextEncoder().encode(woord.toLowerCase().replace(/\s+/g, ''));
    const basis = await crypto.subtle.importKey('raw', net, 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode('rewind-slot-1'), iterations: 210000 }, basis, 256);
    open = [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('') === CODE;
    if (open) try { localStorage.setItem(SLEUTEL, CODE); } catch {}
    return open;
  }
  function dicht() { open = false; try { localStorage.removeItem(SLEUTEL); } catch {} }
  return { isOpen: () => open, probeer, dicht };
})();
