'use strict';
/* Spel met ploegen, in twee soorten:
   'tijdlijn' = kaarten op volgorde leggen, 'raad' = opdracht van het kleurenrad of de Flying Mic. */
const KLEUREN = ['#FF4F8B', '#16C7C0', '#FF9A3D', '#9D85FF', '#4C93FF', '#35C274'];
const SPEL = 'rewind.spel', NAMEN = 'rewind.ploegen';
let spel = null;
let opzet = { namen: ['Ploeg 1', 'Ploeg 2'], doel: 7, soort: 'tijdlijn', mic: false };
try { spel = JSON.parse(localStorage.getItem(SPEL)); } catch {}
try { opzet = { ...opzet, ...JSON.parse(localStorage.getItem(NAMEN)) }; } catch {}
if (spel && !spel.soort) spel = null; // spel van een oude versie
function onthoud() {
  try {
    spel ? localStorage.setItem(SPEL, JSON.stringify(spel)) : localStorage.removeItem(SPEL);
    localStorage.setItem(NAMEN, JSON.stringify(opzet));
  } catch {}
}
const isRaad = () => spel.soort === 'raad';
const ploeg = () => spel.ploegen[spel.beurt];
const score = p => (isRaad() ? p.punten : p.kaarten.length);
const totaal = () => Math.max(liedjes?.size || 0, 1);
function alGespeeld(id) {
  // alles al gehad? dan mogen de kaarten opnieuw
  return spel.gespeeld.includes(id) && spel.gespeeld.length < totaal();
}
function toonStart() {
  $('verderSpel').hidden = !spel;
  $('startMelding').hidden = true;
}
$('verderSpel').onclick = () => toonBord();

/* ---------- opzetten ---------- */
async function kiesSpel(soort) {
  if (spel && !confirm('Er loopt nog een spel. Wil je een nieuw spel beginnen?')) return;
  await geladen;
  opzet.soort = soort;
  toonScherm('ploegen');
  tekenOpzet();
}
$('naarTijdlijn').onclick = () => kiesSpel('tijdlijn');
$('naarRaad').onclick = () => kiesSpel('raad');
function tekenOpzet() {
  const raad = opzet.soort === 'raad';
  $('opzetTitel').textContent = raad ? 'Raad & zing' : 'Tijdlijn';
  $('opzetUitleg').textContent = raad ? 'Luister, doe de opdracht en verdien een punt.' : 'Luister en leg elk liedje op de juiste plek in de tijd.';
  $('micRij').hidden = !raad;
  $('mic').checked = opzet.mic;
  $('doelTekst').textContent = raad ? 'Punten om te winnen' : 'Kaarten om te winnen';
  $('ploegLijst').replaceChildren(...opzet.namen.map((naam, i) => {
    const rij = document.createElement('div');
    rij.className = 'ploegrij';
    rij.style.setProperty('--k', KLEUREN[i]);
    const inp = document.createElement('input');
    inp.value = naam;
    inp.maxLength = 18;
    inp.setAttribute('aria-label', `Naam van ploeg ${i + 1}`);
    inp.onfocus = () => inp.select();
    inp.oninput = () => { opzet.namen[i] = inp.value; };
    rij.append(inp);
    if (opzet.namen.length > 1) {
      const weg = document.createElement('button');
      weg.className = 'rond';
      weg.textContent = '×';
      weg.setAttribute('aria-label', `Verwijder ploeg ${i + 1}`);
      weg.onclick = () => { opzet.namen.splice(i, 1); tekenOpzet(); };
      rij.append(weg);
    }
    return rij;
  }));
  $('ploegErbij').hidden = opzet.namen.length >= KLEUREN.length;
  const nodig = (opzet.doel - (raad ? 0 : 1)) * opzet.namen.length;
  $('ploegTip').textContent = liedjes && liedjes.size < nodig
    ? `Je hebt ${liedjes.size} liedjes. Met ${nodig} of meer hoor je geen liedjes dubbel.` : '';
}
$('mic').onchange = () => { opzet.mic = $('mic').checked; };
$('ploegErbij').onclick = () => { opzet.namen.push('Ploeg ' + (opzet.namen.length + 1)); tekenOpzet(); };
keuzeKnoppen($('doelKeuze'), opzet.doel, w => { opzet.doel = w; tekenOpzet(); });

function beginSpel() {
  spel = {
    soort: opzet.soort, mic: opzet.soort === 'raad' && opzet.mic, doel: opzet.doel, beurt: 0, gespeeld: [],
    ploegen: opzet.namen.map((n, i) => ({
      naam: n.trim() || 'Ploeg ' + (i + 1), kleur: KLEUREN[i], munten: 0, punten: 0,
      kaarten: [{ jaar: 1965 + Math.floor(Math.random() * 45), titel: 'Startkaart' }],
    })),
  };
  onthoud();
  toonBord();
}
$('beginSpel').onclick = beginSpel;
$('nogEens').onclick = beginSpel;

/* ---------- bord ---------- */
function kaartje(k) {
  const d = document.createElement('div');
  d.className = 'kaartje';
  d.setAttribute('role', 'img');
  d.setAttribute('aria-label', `${k.jaar}, ${k.titel}`);
  d.innerHTML = achterkant({ artiest: k.artiest || '', titel: k.titel, jaar: k.jaar, groep: !!k.groep });
  return d;
}
async function toonBord() {
  modus = 'spel';
  const w = spel.ploegen.find(p => score(p) >= spel.doel);
  toonScherm(w ? 'winst' : 'bord');
  await geladen;
  if (w) return toonWinst(w);
  if (!spel || huidig !== 'bord') return;
  $('bordMelding').hidden = true;
  const p = ploeg(), raad = isRaad();
  $('bordTitel').textContent = spel.mic ? 'Klaar voor de volgende?' : p.naam + ' is aan de beurt';
  $('bordVak').hidden = raad;
  $('bordLijn').replaceChildren(...(raad ? [] : p.kaarten.map(k => kaartje(k))));
  $('stand').replaceChildren(...spel.ploegen.map((q, i) => {
    const rij = document.createElement('div');
    rij.className = 'standrij' + (i === spel.beurt && !spel.mic ? ' nu' : '');
    rij.style.setProperty('--k', q.kleur);
    const kop = document.createElement('div');
    kop.className = 'optie';
    const naam = document.createElement('span');
    naam.className = 'stip';
    naam.textContent = q.naam;
    const punten = document.createElement('span');
    punten.className = 'punten';
    punten.textContent = `${score(q)}/${spel.doel}` + (raad ? '' : ` · ${q.munten} ${q.munten === 1 ? 'muntje' : 'muntjes'}`);
    kop.append(naam, punten);
    const meter = document.createElement('div');
    meter.className = 'meter';
    const vul = document.createElement('i');
    vul.style.cssText = `width:${score(q) / spel.doel * 100}%;background:${q.kleur}`;
    meter.append(vul);
    rij.append(kop, meter);
    return rij;
  }));
}
function volgendeBeurt() {
  if (isRaad()) { markeer(); onthoud(); } // niemand ving de micro
  toonBord();
}
$('spelScan').onclick = () => startScan();
$('spelVerras').onclick = () => speelWillekeurig(new Set(spel.gespeeld), huidig === 'scan' ? $('scanMelding') : $('bordMelding'));
$('stopSpel').onclick = () => {
  if (!confirm('Spel stoppen? De stand gaat verloren.')) return;
  spel = null;
  modus = 'vrij';
  onthoud();
  toonScherm('start');
};
function markeer() {
  if (spel.gespeeld.length >= totaal()) spel.gespeeld = [];
  if (!spel.gespeeld.includes(lied.youtubeId)) spel.gespeeld.push(lied.youtubeId);
}
function schuifDoor() {
  // meteen doorschuiven in de opslag, zodat herladen geen tweede kans geeft
  markeer();
  spel.vorige = spel.beurt;
  spel.beurt = (spel.beurt + 1) % spel.ploegen.length;
  onthoud();
}
function beginBeurt() {
  if (!isRaad()) toonPlaatsen();
  else if (spel.mic) toonMicro();
  else $('toon').hidden = false;
}

/* ---------- tijdlijn: kaart leggen ---------- */
let plek = null;
function toonPlaatsen() {
  plek = null;
  const p = ploeg();
  $('plaatsVraag').textContent = `${p.naam}: waar hoort dit liedje?`;
  $('plaatsen').hidden = false;
  $('leg').hidden = false;
  $('leg').disabled = true;
  $('leg').textContent = 'Kies een plek';
  $('overslaan').hidden = p.munten < 3;
  const delen = [];
  for (let i = 0; i <= p.kaarten.length; i++) {
    const g = document.createElement('button');
    g.className = 'gat';
    g.textContent = '+';
    const voor = p.kaarten[i - 1]?.jaar, na = p.kaarten[i]?.jaar;
    const waar = !voor ? `Voor ${na}` : !na ? `Na ${voor}` : voor === na ? `In ${voor}` : `Tussen ${voor} en ${na}`;
    g.setAttribute('aria-label', waar);
    g.setAttribute('aria-pressed', 'false');
    g.onclick = () => {
      plek = i;
      $('plaatsLijn').querySelectorAll('.gat').forEach(x => x.setAttribute('aria-pressed', String(x === g)));
      $('leg').disabled = false;
      $('leg').textContent = waar + ': leg neer';
    };
    delen.push(g);
    if (i < p.kaarten.length) delen.push(kaartje(p.kaarten[i]));
  }
  $('plaatsLijn').replaceChildren(...delen);
}
$('leg').onclick = () => {
  if (plek === null) return;
  $('plaatsen').hidden = $('leg').hidden = $('overslaan').hidden = true;
  if (lied.onbekend) { // kaart staat niet in de lijst: het jaar staat op de achterkant
    $('jaarVraag').hidden = false;
    $('jaarIn').value = '';
    $('jaarIn').focus();
    return;
  }
  beoordeel(lied.jaar);
};
$('jaarVraag').onsubmit = e => {
  e.preventDefault();
  const j = Number($('jaarIn').value);
  if (!Number.isInteger(j) || j < 1900 || j > 2100) return;
  $('jaarVraag').hidden = true;
  lied = { ...lied, onbekend: false, jaar: j, titel: 'Jullie kaart', artiest: '', soloOfGroep: 'solo' };
  beoordeel(j);
};
function beoordeel(jaar) {
  const p = ploeg(), voor = p.kaarten[plek - 1]?.jaar ?? -Infinity, na = p.kaarten[plek]?.jaar ?? Infinity;
  const goed = jaar >= voor && jaar <= na;
  if (goed) p.kaarten.splice(plek, 0, { jaar, titel: lied.titel, artiest: lied.artiest, groep: isGroep(lied) });
  schuifDoor();
  goed ? effect([523, 659, 784]) : effect([311, 233]);
  navigator.vibrate?.(goed ? [60, 40, 60] : 250);
  toonAntwoord(regel(goed ? 'uitslagje goed' : 'uitslagje mis', goed ? 'Juist! De kaart is van jullie.' : 'Net niet. Volgende keer beter!'));
  $('extra').hidden = false;
  $('extra').disabled = false;
  $('extra').textContent = (vraag ? `${vraag.naam} juist?` : 'Titel en artiest geraden?') + ' +1 muntje';
  if (score(p) >= spel.doel) $('volgende').textContent = 'Naar de winnaar';
}
$('extra').onclick = () => {
  spel.ploegen[spel.vorige].munten++;
  onthoud();
  $('extra').disabled = true;
  $('extra').textContent = 'Muntje verdiend!';
  effect([880, 1175]);
};
$('overslaan').onclick = () => {
  ploeg().munten -= 3;
  markeer();
  onthoud();
  toonBord();
};

/* ---------- raad & zing, met of zonder Flying Mic ---------- */
function toonMicro() {
  $('micro').hidden = false;
  $('microVraag').textContent = 'Wie ving de micro?';
  $('microKeuze').replaceChildren(...spel.ploegen.map((p, i) => {
    const b = document.createElement('button');
    b.style.setProperty('--k', p.kleur);
    b.textContent = p.naam;
    b.onclick = () => { spel.beurt = i; toonBasis(p); };
    return b;
  }));
  $('volgende').hidden = false;
  $('volgende').textContent = 'Niemand, volgend liedje';
  $('volgende').classList.remove('primair');
}
function toonBasis(p) {
  $('volgende').hidden = true;
  $('volgende').classList.add('primair');
  $('microVraag').textContent = `${p.naam}: welke opdracht toont de basis?`;
  $('microKeuze').replaceChildren(...vakken.map(v => {
    const b = document.createElement('button');
    b.style.setProperty('--k', v.kleur);
    b.textContent = v.naam;
    b.onclick = () => {
      vraag = v;
      $('micro').hidden = true;
      toonOpdracht();
      $('toon').hidden = false;
    };
    return b;
  }));
}
function naAntwoord() {
  $('volgende').hidden = true;
  $('volgende').classList.add('primair');
  $('oordeel').hidden = false;
  $('gelukt').textContent = `${ploeg().naam}: +1 punt`;
}
function geefPunt(goed) {
  if (goed) ploeg().punten++;
  schuifDoor();
  goed ? effect([523, 659, 784]) : effect([311, 233]);
  navigator.vibrate?.(goed ? [60, 40, 60] : 200);
  toonBord();
}
$('gelukt').onclick = () => geefPunt(true);
$('mislukt').onclick = () => geefPunt(false);

/* ---------- winnaar ---------- */
function toonWinst(w) {
  $('winst').style.setProperty('--k', w.kleur);
  $('winnaar').textContent = w.naam;
  $('winVak').hidden = isRaad();
  $('winTekst').textContent = isRaad() ? `met ${w.punten} punten` : 'met deze tijdlijn';
  $('winLijn').replaceChildren(...(isRaad() ? [] : w.kaarten.map(k => kaartje(k))));
  $('confetti').replaceChildren(...Array.from({ length: 60 }, (_, i) => {
    const c = document.createElement('i');
    c.style.cssText = `left:${Math.random() * 100}%;background:${KLEUREN[i % 6]};animation-delay:${Math.random() * 2}s;animation-duration:${2.5 + Math.random() * 2}s`;
    return c;
  }));
  effect([523, 659, 784, 1047, 784, 1047]);
  spel = null;
  modus = 'vrij';
  onthoud();
}
toonStart();
