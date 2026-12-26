'use strict';
/* Rewind op het beginscherm zetten: kleine tip bovenaan, en uitleg per toestel. */
(() => {
  const ua = navigator.userAgent, SLEUTEL = 'rewind.thuis';
  const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const apple = ipad || /iPhone|iPod/.test(ua), android = /Android/.test(ua), macSafari = /Macintosh/.test(ua) && !apple && /Safari/.test(ua) && !/Chrome|Firefox|Edg/.test(ua);
  const alsApp = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
  let vraag = null; // Chrome en Edge kunnen het zelf vragen
  let stand = { nee: 0, tot: 0 };
  try { stand = { ...stand, ...JSON.parse(localStorage.getItem(SLEUTEL)) }; } catch {}
  const bewaarStand = () => { try { localStorage.setItem(SLEUTEL, JSON.stringify(stand)); } catch {} };

  function stappen() {
    if (vraag) return [['plus', 'Tik op Installeer', 'Je toestel vraagt nog één keer of het mag.']];
    if (apple && /CriOS|EdgiOS|FxiOS/.test(ua)) return [['deel', 'Tik op Deel', 'In de adresbalk of in het menu van je browser.'], ['plus', 'Kies Zet op beginscherm', 'Scrol wat naar beneden in de lijst.'], ['vink', 'Tik op Voeg toe', 'Rechtsboven. Klaar!']];
    if (ipad) return [['deel', 'Tik op Deel', 'Rechtsboven in Safari. Zie je de knop niet? Tik dan eerst op de drie puntjes.'], ['plus', 'Kies Zet op beginscherm', 'Scrol wat naar beneden in de lijst.'], ['vink', 'Tik op Voeg toe', 'Rechtsboven. Klaar!']];
    if (apple) return [['liggend', 'Tik op de drie puntjes', 'Onderaan in Safari. Zie je ze niet? Tik dan meteen op Deel.'], ['deel', 'Tik op Deel', 'Het vierkantje met het pijltje omhoog.'], ['plus', 'Kies Zet op beginscherm', 'Scrol wat naar beneden in de lijst.'], ['vink', 'Tik op Voeg toe', 'Rechtsboven. Klaar!']];
    if (android) return [['punten', 'Open het menu', 'De drie puntjes van je browser.'], ['plus', 'Kies Toevoegen aan startscherm', 'Soms heet het App installeren.'], ['vink', 'Bevestig', 'Rewind staat nu tussen je apps.']];
    if (macSafari) return [['deel', 'Klik op Deel', 'Rechtsboven in Safari.'], ['plus', 'Kies Voeg toe aan Dock', 'Rewind krijgt een eigen venster.']];
    return [['liggend', 'Open het menu van je browser', 'In Chrome of Edge.'], ['plus', 'Kies Installeren', 'Rewind krijgt een eigen venster.']];
  }
  function toonUitleg() {
    $('thuisTip').hidden = true;
    $('thuisStappen').innerHTML = stappen().map(([i, kop, uitleg]) => `<li><span class="stapicoon">${icoon(i)}</span><div><b>${kop}</b><small>${uitleg}</small></div></li>`).join('');
    $('thuisKlaar').textContent = vraag ? 'Installeer' : 'Klaar';
    if (!$('thuisUitleg').open) $('thuisUitleg').showModal();
  }
  function later() { // niet blijven zeuren: na 5 dagen nog eens, en na drie keer nooit meer
    stand = { nee: stand.nee + 1, tot: Date.now() + 5 * 864e5 };
    bewaarStand();
    $('thuisTip').hidden = true;
  }
  $('naarBeginscherm').onclick = toonUitleg;
  $('naarBeginscherm').hidden = alsApp;
  $('tipJa').onclick = () => { later(); toonUitleg(); };
  $('tipNee').onclick = later;
  $('thuisDicht').onclick = () => $('thuisUitleg').close();
  $('thuisKlaar').onclick = async () => {
    $('thuisUitleg').close();
    if (!vraag) return;
    const v = vraag;
    vraag = null;
    v.prompt();
    if ((await v.userChoice).outcome === 'accepted') { stand.nee = 9; bewaarStand(); }
  };
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); vraag = e; });
  window.addEventListener('appinstalled', () => { stand.nee = 9; bewaarStand(); $('thuisTip').hidden = true; });
  if (!alsApp && (apple || android) && stand.nee < 3 && Date.now() > stand.tot) setTimeout(() => { if (huidig === 'start' && !document.querySelector('dialog[open]')) $('thuisTip').hidden = false; }, 2500);
  // de tip hoort enkel bij het startscherm
  document.addEventListener('click', () => { if (huidig !== 'start') $('thuisTip').hidden = true; });
})();
