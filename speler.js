'use strict';
/* Muziekspeler voor online.html: eigen bestand als het er is, anders de officiële YouTube-speler. */
function maakSpeler(vak, opStaat) {
  const { geluid } = Muziek;
  let lied = null, yt = null, ytKlaar = false, api = null, beurt = 0, staat = 'stil', bewaak = 0, wil = false;
  const eigen = () => !!lied && Muziek.heeft(lied.id);
  const zet = s => { if (s === staat) return; staat = s; vak.classList.toggle('wacht', s === 'wacht' && !eigen()); opStaat(s); };
  const laadApi = () => api ||= new Promise((ok, nee) => {
    window.onYouTubeIframeAPIReady = ok;
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { s.remove(); api = null; nee(); };
    document.head.append(s);
  });
  function kijk(mijn) { // start YouTube niet vanzelf (iPhone)? dan een startknop
    clearTimeout(bewaak);
    bewaak = setTimeout(() => {
      if (mijn !== beurt || !wil || !ytKlaar) return;
      const s = yt.getPlayerState();
      if (s !== 1 && s !== 3) zet('wacht');
    }, 2600);
  }
  async function speelYt(mijn) {
    if (!navigator.onLine) return zet('fout');
    try { await laadApi(); } catch { if (mijn === beurt) zet('fout'); return; }
    if (mijn !== beurt) return;
    const laad = () => { yt.loadVideoById({ videoId: lied.id, startSeconds: lied.start || 0 }); kijk(beurt); };
    if (yt) { if (ytKlaar) laad(); return; }
    yt = new YT.Player(vak.querySelector('.yt'), {
      width: '100%', height: '100%', playerVars: { playsinline: 1, rel: 0, origin: location.origin },
      events: {
        onReady: () => { ytKlaar = true; if (lied && wil && !eigen()) laad(); },
        onStateChange: e => {
          if (!lied || eigen()) return;
          if (e.data === 1) wil ? zet('speelt') : yt.pauseVideo();
          else if (e.data === 2) zet('pauze');
          else if (e.data === 0) zet('klaar');
        },
        onAutoplayBlocked: () => { if (lied && !eigen()) zet('wacht'); },
        onError: () => { if (lied && !eigen()) zet('fout'); },
      },
    });
  }
  geluid.addEventListener('playing', () => { if (eigen()) zet('speelt'); });
  geluid.addEventListener('pause', () => { if (eigen() && staat === 'speelt') zet('pauze'); });
  geluid.addEventListener('ended', () => { if (eigen()) zet('klaar'); });
  geluid.addEventListener('error', () => { if (eigen() && Muziek.actief()) zet('fout'); });
  const startEigen = () => geluid.play().catch(e => { if (e.name === 'NotAllowedError') zet('wacht'); });
  return {
    get staat() { return staat; },
    async speel(l) {
      const mijn = ++beurt;
      this.stop();
      beurt = mijn;
      lied = l;
      wil = true;
      zet('laden');
      if (!eigen()) return speelYt(mijn);
      try { await Muziek.laad(l.id); } catch { if (mijn === beurt) zet('fout'); return; }
      if (mijn !== beurt) return Muziek.ruim();
      Muziek.zetEinde(0);
      if ('mediaSession' in navigator && window.MediaMetadata) navigator.mediaSession.metadata = new MediaMetadata({ title: 'Raad het liedje', artist: 'Rewind' });
      if (wil) startEigen();
    },
    pauze() { wil = false; clearTimeout(bewaak); if (!lied) return; if (eigen()) geluid.pause(); else if (ytKlaar) yt.pauseVideo(); if (staat !== 'klaar') zet('pauze'); },
    verder() {
      if (!lied) return;
      wil = true;
      if (staat === 'klaar' || staat === 'fout') return this.speel(lied);
      if (eigen()) startEigen(); else if (ytKlaar) { yt.playVideo(); kijk(beurt); }
    },
    stop() { beurt++; wil = false; clearTimeout(bewaak); Muziek.ruim(); if (ytKlaar) yt.stopVideo(); lied = null; staat = 'stil'; vak.classList.remove('wacht'); },
  };
}
