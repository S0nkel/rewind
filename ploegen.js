'use strict';
/* Spel met ploegen: tijdlijnen, muntjes, beurten en winnaar. */
const KLEUREN = ['#FF4F8B', '#16C7C0', '#FF9A3D', '#7B5CFF', '#2F80FF', '#1FAE5B'];
const SPEL = 'rewind.spel', NAMEN = 'rewind.ploegen';
let spel = null;
let opzet = { namen: ['Ploeg 1', 'Ploeg 2'], doel: 7 };
try { spel = JSON.parse(localStorage.getItem(SPEL)); } catch {}
try { opzet = { ...opzet, ...JSON.parse(localStorage.getItem(NAMEN)) }; } catch {}
function onthoud() {
  try {
    spel ? localStorage.setItem(SPEL, JSON.stringify(spel)) : localStorage.removeItem(SPEL);
    localStorage.setItem(NAMEN, JSON.stringify(opzet));
  } catch {}
}
const ploeg = () => spel.ploegen[spel.beurt];
function alGespeeld(id) {
  // alles al gehad? dan mogen de kaarten opnieuw
  return spel.gespeeld.includes(id) && spel.gespeeld.length < liedjes.size;
}
function toonStart() {
  $('verderSpel').hidden = !spel;
  $('naarScan').classList.toggle('primair', !spel);
  $('startMelding').hidden = true;
}
$('verderSpel').onclick = () => toonBord();

/* ---------- opzetten ---------- */
function tekenOpzet() {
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
  const nodig = (opzet.doel - 1) * opzet.namen.length;
  $('ploegTip').textContent = liedjes && liedjes.size < nodig
    ? `Je hebt ${liedjes.size} liedjes. Voor dit spel zijn er best minstens ${nodig}, anders komen liedjes terug.` : '';
}
$('ploegErbij').onclick = () => { opzet.namen.push('Ploeg ' + (opzet.namen.length + 1)); tekenOpzet(); };
$('naarPloegen').onclick = async () => {
  if (spel && !confirm('Er loopt nog een spel. Wil je een nieuw spel beginnen?')) return;
  await geladen;
  toonScherm('ploegen');
  tekenOpzet();
};
keuzeKnoppen($('doelKeuze'), opzet.doel, w => { opzet.doel = w; tekenOpzet(); });

function beginSpel() {
  spel = {
    doel: opzet.doel, beurt: 0, gespeeld: [],
    ploegen: opzet.namen.map((n, i) => ({
      naam: n.trim() || 'Ploeg ' + (i + 1), kleur: KLEUREN[i], munten: 0,
      kaarten: [{ jaar: 1965 + Math.floor(Math.random() * 45), titel: 'Startkaart' }],
    })),
  };
  onthoud();
  toonBord();
}
$('beginSpel').onclick = beginSpel;
$('nogEens').onclick = beginSpel;

/* ---------- bord ---------- */
function kaartje(k, nieuw) {
  const d = document.createElement('div');
  d.className = 'kaartje' + (nieuw ? ' nieuw' : '');
  const j = document.createElement('b');
  j.textContent = k.jaar;
  const t = document.createElement('small');
  t.textContent = k.titel;
  d.append(j, t);
  return d;
}
function toonBord() {
  const w = spel.ploegen.find(p => p.kaarten.length >= spel.doel);
  if (w) return toonWinst(w);
  $('bordMelding').hidden = true;
  modus = 'spel';
  toonScherm('bord');
  const p = ploeg();
  $('bord').style.setProperty('--k', p.kleur);
  $('bordTitel').textContent = p.naam + ' is aan de beurt';
  $('bordLijn').replaceChildren(...p.kaarten.map(k => kaartje(k)));
  $('stand').replaceChildren(...spel.ploegen.map((q, i) => {
    const rij = document.createElement('div');
    rij.className = 'optie' + (i === spel.beurt ? ' nu' : '');
    rij.style.setProperty('--k', q.kleur);
    const naam = document.createElement('span');
    naam.className = 'stip';
    naam.textContent = q.naam;
    const punten = document.createElement('span');
    punten.className = 'punten';
    punten.textContent = `${q.kaarten.length}/${spel.doel} kaarten · ${q.munten} ${q.munten === 1 ? 'muntje' : 'muntjes'}`;
    rij.append(naam, punten);
    return rij;
  }));
}
$('spelScan').onclick = () => startScan();
$('spelVerras').onclick = () => speelWillekeurig(new Set(spel.gespeeld), $('bordMelding'));
$('stopSpel').onclick = () => {
  if (!confirm('Spel stoppen? De stand gaat verloren.')) return;
  spel = null;
  modus = 'vrij';
  onthoud();
  toonScherm('start');
};

/* ---------- kaart in de tijdlijn leggen ---------- */
let plek = null;
function toonPlaatsen() {
  plek = null;
  const p = ploeg();
  $('spelen').style.setProperty('--k', p.kleur);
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
function markeer() {
  if (spel.gespeeld.length >= liedjes.size) spel.gespeeld = [];
  if (!spel.gespeeld.includes(lied.id)) spel.gespeeld.push(lied.id);
}
$('leg').onclick = () => {
  if (plek === null) return;
  const p = ploeg(), voor = p.kaarten[plek - 1]?.jaar ?? -Infinity, na = p.kaarten[plek]?.jaar ?? Infinity;
  const goed = lied.jaar >= voor && lied.jaar <= na;
  if (goed) p.kaarten.splice(plek, 0, { jaar: lied.jaar, titel: lied.titel });
  markeer();
  // meteen doorschuiven in de opslag, zodat herladen geen tweede kans geeft
  spel.vorige = spel.beurt;
  spel.beurt = (spel.beurt + 1) % spel.ploegen.length;
  onthoud();
  $('plaatsen').hidden = $('leg').hidden = $('overslaan').hidden = true;
  goed ? effect([523, 659, 784]) : effect([311, 233]);
  navigator.vibrate?.(goed ? [60, 40, 60] : 250);
  toonAntwoord(regel(goed ? 'uitslagje goed' : 'uitslagje mis', goed ? 'Juist!' : 'Net niet'));
  $('extra').hidden = false;
  $('extra').disabled = false;
  $('extra').textContent = (vraag ? `${vraag.naam} juist?` : 'Titel en artiest geraden?') + ' +1 muntje';
  if (p.kaarten.length >= spel.doel) $('volgende').textContent = 'Naar de winnaar';
};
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
const volgendeBeurt = () => toonBord();
function toonWinst(w) {
  toonScherm('winst');
  $('winst').style.setProperty('--k', w.kleur);
  $('winnaar').textContent = w.naam;
  $('winLijn').replaceChildren(...w.kaarten.map(k => kaartje(k)));
  $('confetti').replaceChildren(...Array.from({ length: 50 }, (_, i) => {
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
