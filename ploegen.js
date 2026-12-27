'use strict';
/* Spel met ploegen, in twee soorten:
   'tijdlijn' = kaarten op volgorde leggen, 'raad' = opdracht van het kleurenrad of de Flying Mic. */
const KLEUREN = ['#FF82BE', '#6FDB9F', '#FFC94D', '#A493FF', '#7FB0FF', '#FF9A5C'];
let net = null; // hoe liep de vorige beurt af? Cas geeft commentaar op het bord
const SPEL = 'rewind.spel', NAMEN = 'rewind.ploegen';
let spel = null;
let opzet = { namen: ['Ploeg 1', 'Ploeg 2'], doel: 7, soort: 'tijdlijn', mic: false, volgorde: 'eerst', themas: [] };
try { spel = JSON.parse(localStorage.getItem(SPEL)); } catch {}
try { opzet = { ...opzet, ...JSON.parse(localStorage.getItem(NAMEN)) }; } catch {}
if (spel && (!spel.soort || !spel.themas)) spel = null; // spel van een oude versie
function onthoud() {
  try {
    spel ? localStorage.setItem(SPEL, JSON.stringify(spel)) : localStorage.removeItem(SPEL);
    localStorage.setItem(NAMEN, JSON.stringify(opzet));
  } catch {}
}
const isRaad = () => spel.soort === 'raad';
const ploeg = () => spel.ploegen[spel.beurt];
const score = p => (isRaad() ? p.punten : p.kaarten.length);
const totaal = () => Math.max(speelbaar(spel.themas).length, 1);
// bij afdrukken is niemand op voorhand aan de beurt
const zonderBeurt = () => isRaad() && (spel.mic || spel.volgorde === 'eerst');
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
  $('micRij').hidden = $('volgordeRij').hidden = !raad;
  $('volgordeKeuze').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String((opzet.volgorde === 'rad') === (b.value === '1'))));
  $('volgordeTekst').textContent = opzet.volgorde === 'rad' ? 'Omgekeerd: het rad kiest eerst je opdracht, dan speelt de muziek.' : 'Origineel: de muziek speelt, je drukt af, en dan kiest het rad je opdracht.';
  $('themaTekst').textContent = themaNamen(opzet.themas);
  Makers.kiezer($('themaKeuze'), () => { opzet.themas = []; tekenOpzet(); });
  Themas.kiezer($('themaKeuze'), speelbaar([]), opzet.themas, t => { opzet.themas = t; $('themaTekst').textContent = themaNamen(t); tip(); });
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
  tip();
}
function tip() {
  const raad = opzet.soort === 'raad', n = speelbaar(opzet.themas).length;
  const nodig = (opzet.doel - (raad ? 0 : 1)) * opzet.namen.length;
  if (liedjes && !n) return meldGeenLied($('ploegTip'));
  $('ploegTip').textContent = liedjes && n < nodig
    ? `Er ${n === 1 ? 'is 1 liedje' : `zijn ${n} liedjes`} met muziek. Met ${nodig} of meer hoor je geen liedjes dubbel.` : '';
}
keuzeKnoppen($('volgordeKeuze'), 0, w => { opzet.volgorde = w ? 'rad' : 'eerst'; tekenOpzet(); });
$('mic').onchange = () => { opzet.mic = $('mic').checked; };
$('ploegErbij').onclick = () => { opzet.namen.push('Ploeg ' + (opzet.namen.length + 1)); tekenOpzet(); };
keuzeKnoppen($('doelKeuze'), opzet.doel, w => { opzet.doel = w; tekenOpzet(); });

function beginSpel() {
  spel = {
    soort: opzet.soort, mic: opzet.soort === 'raad' && opzet.mic, volgorde: opzet.volgorde, themas: opzet.themas, doel: opzet.doel, beurt: 0, gespeeld: [],
    ploegen: opzet.namen.map((n, i) => ({
      naam: n.trim() || 'Ploeg ' + (i + 1), kleur: KLEUREN[i], munten: 0, punten: 0,
      kaarten: [{ jaar: 1965 + Math.floor(Math.random() * 45), titel: 'Startkaart' }],
    })),
  };
  onthoud();
  $('stand')._stand = null;
  $('stand').replaceChildren();
  toonBord();
}
$('beginSpel').onclick = beginSpel;
$('nogEens').onclick = beginSpel;

/* ---------- bord ---------- */
const { kaartje } = Show;
async function toonBord() {
  modus = 'spel';
  const w = spel.ploegen.find(p => score(p) >= spel.doel);
  toonScherm(w ? 'winst' : 'bord');
  await geladen;
  if (w) return toonWinst(w);
  if (!spel || huidig !== 'bord') return;
  $('bordMelding').hidden = true;
  const p = ploeg(), raad = isRaad();
  $('bordTitel').textContent = isRaad() ? 'Raad & zing' : 'Tijdlijn';
  const nu = zonderBeurt() ? 'Klaar voor de volgende?' : `${p.naam} is aan de beurt!`;
  Cas.zet($('casBord'), net === true ? 'juich' : net === false ? 'oeps' : 'presenteer', (net === true ? Cas.kies(['Knap gedaan! ', 'Wat een oor! ', 'Juist! ']) : net === false ? Cas.kies(['Jammer! ', 'Net niet. ', 'Oei! ']) : '') + nu);
  net = null;
  $('bordVak').hidden = raad;
  $('bordLijn').replaceChildren(...(raad ? [] : p.kaarten.map(k => kaartje(k))));
  const rijen = () => spel.ploegen.map((q, i) => ({ id: i, naam: q.naam, kleur: q.kleur, score: score(q), doel: spel.doel, nu: i === spel.beurt && !zonderBeurt(),
    extra: raad ? '' : `${q.munten} ${q.munten === 1 ? 'muntje' : 'muntjes'}` }));
  // even wachten: zo zie je wie stijgt of daalt
  setTimeout(() => { if (spel && huidig === 'bord') Show.klassement($('stand'), rijen()); }, $('stand')._stand ? 350 : 0);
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
  else if (zonderBeurt()) toonDruk();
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
  if (!Number.isInteger(j) || j < 1000 || j > 2100) return;
  $('jaarVraag').hidden = true;
  lied = { ...lied, onbekend: false, jaar: j, titel: 'Jullie kaart', artiest: '', soloOfGroep: 'solo' };
  beoordeel(j);
};
function beoordeel(jaar) {
  const p = ploeg(), voor = p.kaarten[plek - 1]?.jaar ?? -Infinity, na = p.kaarten[plek]?.jaar ?? Infinity;
  const goed = net = jaar >= voor && jaar <= na;
  if (goed) p.kaarten.splice(plek, 0, { jaar, titel: lied.titel, artiest: lied.artiest, groep: isGroep(lied), ...(lied.maker && { maker: lied.maker, kleur: lied.kleur }) });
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

/* ---------- raad & zing: afdrukken met de rode knop of de Flying Mic ---------- */
function toonDruk() {
  $('volgende').hidden = false;
  $('volgende').textContent = 'Niemand, volgend liedje';
  $('volgende').classList.remove('primair');
  if (spel.mic) return toonWie('Wie ving de micro?');
  $('drukVak').replaceChildren(Show.rodeKnop('Ik weet het!', () => {
    if (inst.geluid) Show.klank.druk();
    pauzeer();
    setTimeout(() => { $('drukVak').replaceChildren(); toonWie('Wie drukte af?'); $('microVraag').scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 260);
  }));
}
function pauzeer() {
  stil = true;
  geluid.pause();
}
function kleurknop(tekst, kleur, doe) {
  const b = document.createElement('button');
  b.style.setProperty('--k', kleur);
  b.textContent = tekst;
  b.onclick = doe;
  return b;
}
function toonWie(vraagtekst) {
  $('micro').hidden = false;
  $('microVraag').textContent = vraagtekst;
  $('microKeuze').replaceChildren(...spel.ploegen.map((p, i) => kleurknop(p.naam, p.kleur, () => {
    spel.beurt = i;
    pauzeer();
    $('micro').hidden = $('volgende').hidden = true;
    Show.plons(p.naam, spel.mic ? 'heeft de micro!' : 'drukte af!', p.kleur, 1300);
    const mijn = beurt;
    setTimeout(() => {
      if (mijn !== beurt) return;
      if (vraag) $('toon').hidden = false; // omgekeerd: de opdracht is al gekend
      else if (spel.mic) toonBasis(p);
      else startRad(naOpdracht);
    }, 1350);
  })));
}
function toonBasis(p) {
  $('micro').hidden = false;
  $('microVraag').textContent = `${p.naam}: welke opdracht toont de basis?`;
  const rad = document.createElement('button');
  rad.className = 'overal';
  rad.textContent = 'Draai aan het rad in de app';
  rad.onclick = () => startRad(naOpdracht);
  $('microKeuze').replaceChildren(...vakken.map(v => kleurknop(v.naam, v.kleur, () => {
    vraag = v;
    $('micro').hidden = true;
    toonOpdracht();
    $('toon').hidden = false;
  })), rad);
}
// terug van het rad: de muziek staat stil tot het antwoord er is
function naOpdracht() {
  toonScherm('spelen');
  maakVakLeeg();
  zetStaat('klaar');
  $('status').textContent = ploeg().naam + ' antwoordt';
  $('toon').hidden = false;
}
function naAntwoord() {
  if (staat !== 'speelt') $('pauze').click(); // nog een stukje muziek bij het antwoord
  $('volgende').hidden = true;
  $('volgende').classList.add('primair');
  $('oordeel').hidden = false;
  $('gelukt').textContent = `${ploeg().naam}: +1 punt`;
}
function geefPunt(goed) {
  net = goed;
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
  document.documentElement.style.setProperty('--k', w.kleur);
  Cas.zet($('casWinst'), 'juich');
  $('winnaar').textContent = w.naam;
  $('winVak').hidden = isRaad();
  $('winTekst').textContent = isRaad() ? `wint met ${w.punten} punten!` : 'wint met deze tijdlijn!';
  $('winLijn').replaceChildren(...(isRaad() ? [] : w.kaarten.map(k => kaartje(k))));
  Show.confetti(6000);
  effect([523, 659, 784, 1047, 784, 1047]);
  spel = null;
  modus = 'vrij';
  onthoud();
}
// het menu op de beheerpagina verwijst rechtstreeks naar een pagina
const vanLink = new URLSearchParams(location.search).get('van');
if (vanLink) { Makers.kies(vanLink); opzet.themas = []; history.replaceState(null, '', location.pathname + location.hash); }
const doel = location.hash.slice(1);
if (doel) history.replaceState(null, '', location.pathname);
if (['muziek', 'regels', 'instellingen', 'offline'].includes(doel)) toonScherm(doel); else { kleed('start'); toonStart(); }
