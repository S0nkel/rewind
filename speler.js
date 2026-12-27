'use strict';
/* Muziekspeler voor online.html: speelt het muziekbestand dat bij de kaart hoort.
   zoek(id) geeft het liedje uit de lijst, zodat muziek uit de familiekluis gehaald kan worden. */
function maakSpeler(vak, opStaat, zoek) {
  const { geluid } = Muziek, bezig = new Map();
  let lied = null, beurt = 0, staat = 'stil', wil = false;
  const zet = s => { if (s === staat) return; staat = s; opStaat(s); };
  const eigen = () => !!lied && Muziek.actief();
  function haal(id) {
    const l = zoek(id);
    if (!l || !Muziek.teHalen(l) || !Muziek.wachtwoord() || !navigator.onLine) return null;
    if (!bezig.has(id)) bezig.set(id, Muziek.haal(id, undefined, l.muziek).catch(() => {}).finally(() => bezig.delete(id)));
    return bezig.get(id);
  }
  geluid.addEventListener('playing', () => { if (eigen()) zet('speelt'); });
  geluid.addEventListener('pause', () => { if (eigen() && staat === 'speelt') zet('pauze'); });
  geluid.addEventListener('ended', () => { if (eigen()) zet('klaar'); });
  geluid.addEventListener('error', () => { if (eigen()) zet('fout'); });
  const start = () => geluid.play().catch(e => { if (e.name === 'NotAllowedError') zet('wacht'); });
  const speler = {
    get staat() { return staat; },
    klaarzetten(l) { haal(l.id); }, // al ophalen terwijl iedereen zich klaarmaakt
    async speel(l) {
      speler.stop();
      const mijn = beurt;
      lied = l;
      wil = true;
      zet('laden');
      const onderweg = haal(l.id);
      if (onderweg) await (Muziek.heeft(l.id) ? Promise.race([onderweg, new Promise(r => setTimeout(r, 6000))]) : onderweg);
      if (mijn !== beurt) return;
      if (!Muziek.heeft(l.id)) return zet('fout');
      try { await Muziek.laad(l.id); } catch { if (mijn === beurt) zet('fout'); return; }
      if (mijn !== beurt) return;
      Muziek.zetEinde(0);
      if ('mediaSession' in navigator && window.MediaMetadata) navigator.mediaSession.metadata = new MediaMetadata({ title: 'Raad het liedje', artist: 'Rewind' });
      if (wil) start();
    },
    pauze() { wil = false; if (!lied) return; if (eigen()) geluid.pause(); if (!['klaar', 'fout'].includes(staat)) zet('pauze'); },
    verder() {
      if (!lied) return;
      wil = true;
      if (staat === 'klaar' || staat === 'fout') return speler.speel(lied);
      if (eigen()) start();
    },
    stop() { beurt++; wil = false; Muziek.ruim(); lied = null; staat = 'stil'; },
  };
  vak.addEventListener('click', () => { if (staat === 'wacht') speler.verder(); }); // de browser wil eerst een tik
  return speler;
}
