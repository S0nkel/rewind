'use strict';
/* Alles wat beweegt: vloeiende muziekgolven, kleurenrad, rode knop, klassement, confetti en geluidjes.
   Gedeeld door het spel op één gsm (index.html) en het spel met meerdere toestellen (online.html). */
const Show = (() => {
  const rustig = matchMedia('(prefers-reduced-motion: reduce)');
  const maak = (soort, klasse = '', tekst) => {
    const e = document.createElement(soort);
    if (klasse) e.className = klasse;
    if (tekst !== undefined) e.textContent = tekst;
    return e;
  };

  /* ---------- muziekgolven ----------
     Kleuren zijn willekeurig: ze verraden niets over het liedje. */
  const PALET = [ // telkens één familie: rustig, en inkt blijft er goed leesbaar op
    ['#FF6A55', '#FFC94D', '#FF9C84', '#FF8A5C'], ['#5B9DFF', '#A9E6FF', '#7FB0FF', '#9CC2FF'], ['#4FD18F', '#DDF57A', '#8FE8B4', '#74DDA0'],
    ['#FFC02E', '#FFEFB5', '#FFA24A', '#FFC94D'], ['#FF82BE', '#FFD0C2', '#FF9CCB', '#FF92C4'], ['#A493FF', '#A9D5FF', '#C7B5FF', '#B3A4FF'],
  ];
  function golven(vak) {
    vak.classList.add('show');
    vak.innerHTML = `<canvas class="mist"></canvas><canvas class="lint"></canvas><div class="danser">${Cas.svg('luister')}</div>`;
    const mist = vak.querySelector('.mist'), lint = vak.querySelector('.lint'), danser = vak.querySelector('.danser');
    mist.width = mist.height = 64;
    const m = mist.getContext('2d'), l = lint.getContext('2d');
    let kl = PALET[0], fase = Math.random() * 99, kracht = 0, doel = 0, vorig = 0, bezig = false;
    const vlek = (c, B, x, y, r, kleur) => {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, kleur);
      g.addColorStop(1, kleur + '00');
      c.fillStyle = g;
      c.fillRect(0, 0, B, B);
    };
    function mesh(c, B, t, slag) {
      c.fillStyle = kl[3];
      c.fillRect(0, 0, B, B);
      for (let i = 0; i < 6; i++) {
        const h = t * (.35 + i * .07) + i * 2.1;
        vlek(c, B, B * (.5 + .42 * Math.sin(h) * Math.cos(t * .21 + i)), B * (.5 + .42 * Math.cos(h * .83 + i)), B * (.42 + .1 * Math.sin(t * .6 + i) + slag * .12), kl[i % 3]);
      }
    }
    function beeld(nu) {
      if (!vak.isConnected || vak.offsetParent === null && getComputedStyle(vak).position !== 'fixed') { bezig = false; return; }
      const dt = Math.min(.05, (nu - vorig) / 1000 || .016);
      vorig = nu;
      kracht += (doel - kracht) * Math.min(1, dt * 4);
      fase += dt * (.25 + kracht * .95);
      const s = nu / 1000, tel = s * 2 % 1; // zachte puls op 120 tellen per minuut
      const slag = kracht * (Math.exp(-tel * 5) * .8 + .2 * Math.max(0, Math.sin(s * 9.7) * Math.sin(s * 3.1)));
      mesh(m, 64, fase, slag);
      danser.style.transform = `translateY(${(-slag * 5).toFixed(2)}%) scale(${(.94 + .06 * kracht + slag * .05).toFixed(4)})`;
      // de tape loopt als één dikke geluidsgolf van links naar rechts
      const d = Math.min(2, devicePixelRatio || 1), B = Math.round(vak.clientWidth * d), H = Math.round(vak.clientHeight * d);
      if (lint.width !== B || lint.height !== H) { lint.width = B; lint.height = H; }
      l.clearRect(0, 0, B, H);
      l.strokeStyle = '#17122E';
      l.lineWidth = Math.max(7 * d, H * .024);
      l.lineCap = l.lineJoin = 'round';
      l.beginPath();
      for (let i = 0; i <= 120; i++) {
        const x = i / 120, bol = .35 + .65 * Math.sin(x * Math.PI);
        const golfje = Math.sin(x * 26 - fase * 6) * (.55 + .45 * Math.sin(x * 9 + fase * 2.3)) + .35 * Math.sin(x * 11 + fase * 3.7);
        const y = .56 + bol * (.012 + kracht * (.1 + slag * .16)) * golfje;
        i ? l.lineTo(x * B, y * H) : l.moveTo(-l.lineWidth, y * H);
      }
      l.stroke();
      if (rustig.matches) { bezig = false; return; }
      requestAnimationFrame(beeld);
    }
    const start = () => { if (!bezig) { bezig = true; requestAnimationFrame(beeld); } };
    return {
      speel(aan) { doel = aan ? 1 : 0; vak.classList.toggle('bezig', aan); start(); },
      nieuw() { kl = PALET[Math.floor(Math.random() * PALET.length)]; fase = Math.random() * 99; start(); },
      start,
    };
  }

  /* ---------- kleurenrad ---------- */
  const VAKKEN = [
    { naam: 'Titel', kleur: '#FF82BE', zin: 'Noem de titel' },
    { naam: 'Artiest', kleur: '#7FB0FF', zin: 'Noem de artiest' },
    { naam: 'Solo of groep', kleur: '#6FDB9F', zin: 'Solo of groep?' },
    { naam: 'Zing of neurie', kleur: '#FFC94D', zin: 'Zing of neurie mee' },
  ];
  function tekenRad(rad) {
    const punt = (graden, r) => [r * Math.sin(graden * Math.PI / 180), -r * Math.cos(graden * Math.PI / 180)];
    rad.setAttribute('viewBox', '-100 -100 200 200');
    rad.innerHTML = VAKKEN.map((v, i) => {
      const [x1, y1] = punt(i * 90, 96), [x2, y2] = punt(i * 90 + 90, 96);
      const woorden = v.naam.length > 8 ? v.naam.replace(' of ', ' of|').split('|') : [v.naam];
      const tekst = woorden.map((w, j) => `<tspan x="0" dy="${j ? 13 : 0}">${w}</tspan>`).join('');
      return `<path d="M0 0L${x1} ${y1}A96 96 0 0 1 ${x2} ${y2}Z" fill="${v.kleur}" stroke="#17122E" stroke-width="3"/>
        <g transform="rotate(${i * 90 + 45})"><text y="-62" text-anchor="middle" font-size="12" font-weight="800" fill="#17122E">${tekst}</text></g>`;
    }).join('') + '<circle r="13" fill="#17122E"/><circle r="4" fill="#FFF6EE"/>';
  }

  /* ---------- geluidjes ---------- */
  let ac = null;
  function effect(noten, soort = 'triangle', stap = .12, luid = .25) {
    try {
      ac ||= new (window.AudioContext || window.webkitAudioContext)();
      ac.resume();
      noten.forEach((f, i) => {
        const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * stap;
        o.type = soort;
        o.frequency.value = f;
        g.gain.setValueAtTime(luid, t);
        g.gain.exponentialRampToValueAtTime(.001, t + .3);
        o.connect(g).connect(ac.destination);
        o.start(t);
        o.stop(t + .32);
      });
    } catch {}
  }
  const klank = {
    druk: () => effect([196, 392], 'square', .07, .16), vang: () => effect([740, 988], 'triangle', .06), goed: () => effect([523, 659, 784, 1047]),
    mis: () => effect([311, 233]), tel: () => effect([660]), rad: () => effect([660, 880]), win: () => effect([523, 659, 784, 1047, 784, 1047]), stijg: () => effect([587, 880], 'triangle', .08),
  };

  /* ---------- grote rode knop ---------- */
  function rodeKnop(tekst, druk) {
    const b = maak('button', 'rodeknop');
    b.type = 'button';
    b.innerHTML = '<span></span>';
    b.firstChild.textContent = tekst;
    // pointerdown: sneller dan click, elke milliseconde telt
    let klaar = false;
    const af = e => { e.preventDefault(); if (klaar || b.disabled) return; klaar = true; b.classList.add('in'); navigator.vibrate?.(60); druk(); };
    b.addEventListener('pointerdown', af);
    b.addEventListener('click', af);
    return b;
  }
  // volledig scherm in de kleur van wie afdrukte
  function plons(naam, onder, kleur, ms = 1900) {
    document.querySelector('.plons')?.remove();
    const d = maak('div', 'plons');
    d.style.setProperty('--k', kleur);
    d.setAttribute('role', 'status');
    d.innerHTML = Cas.svg('juich');
    d.append(maak('b', '', naam), maak('span', '', onder));
    document.body.append(d);
    setTimeout(() => { d.classList.add('weg'); setTimeout(() => d.remove(), 400); }, ms);
  }
  function confetti(ms = 3500) {
    if (rustig.matches) return;
    const d = maak('div', 'confetti'), kl = ['#FF5A4E', '#FFC94D', '#9CC2FF', '#17122E', '#FFF6EE'];
    for (let i = 0; i < 60; i++) {
      const c = maak('i');
      c.style.cssText = `left:${Math.random() * 100}%;background:${kl[i % 5]};animation-delay:${Math.random() * 1.2}s;animation-duration:${2 + Math.random() * 1.6}s;animation-iteration-count:1`;
      d.append(c);
    }
    document.body.append(d);
    setTimeout(() => d.remove(), ms);
  }

  /* ---------- klassement: rijen schuiven, stijgers en dalers krijgen een pijl ----------
     rijen: [{ id, naam, kleur, score, doel, extra, nu, weg }] */
  function klassement(vak, rijen) {
    const oud = vak._stand || new Map(), eerste = !vak._stand;
    const orde = rijen.map((r, i) => ({ r, i })).sort((a, b) => b.r.score - a.r.score || (oud.get(a.r.id)?.plaats ?? a.i) - (oud.get(b.r.id)?.plaats ?? b.i)).map(x => x.r);
    const voor = new Map([...vak.children].map(e => [e.dataset.id, e.offsetTop]));
    vak.classList.add('klassement');
    const stand = new Map();
    orde.forEach((r, i) => {
      let e = [...vak.children].find(x => x.dataset.id === String(r.id));
      if (!e) {
        e = maak('div', 'standrij');
        e.dataset.id = r.id;
        e.innerHTML = '<em></em><span class="stip"></span><span class="pijl"></span><span class="punten"></span><div class="meter"><i></i></div>';
      }
      const w = oud.get(r.id), delta = w ? w.plaats - i : 0;
      e.style.setProperty('--k', r.kleur);
      e.classList.toggle('nu', !!r.nu);
      e.classList.toggle('offline', !!r.weg);
      e.querySelector('em').textContent = i + 1;
      e.querySelector('.stip').textContent = r.naam;
      const p = e.querySelector('.punten');
      p.textContent = `${r.score}/${r.doel}${r.extra ? ' · ' + r.extra : ''}`;
      e.querySelector('.meter i').style.width = Math.min(100, r.score / r.doel * 100) + '%';
      const pijl = e.querySelector('.pijl');
      if (delta || (w && r.score !== w.score)) {
        pijl.textContent = delta > 0 ? '▲ ' + delta : delta < 0 ? '▼ ' + -delta : r.score > w.score ? '+' + (r.score - w.score) : '';
        e.classList.remove('stijgt', 'daalt', 'punt');
        void e.offsetWidth;
        e.classList.add(delta > 0 ? 'stijgt' : delta < 0 ? 'daalt' : 'punt');
        clearTimeout(e._t);
        e._t = setTimeout(() => { e.classList.remove('stijgt', 'daalt', 'punt'); pijl.textContent = ''; }, 3200);
        if (delta > 0) klank.stijg.aan?.();
      }
      stand.set(r.id, { plaats: i, score: r.score });
      vak.append(e);
    });
    [...vak.children].forEach(e => { if (!stand.has(rijen.find(r => String(r.id) === e.dataset.id)?.id ?? null)) e.remove(); });
    vak._stand = stand;
    if (eerste || rustig.matches) return;
    for (const e of vak.children) {
      const d = (voor.get(e.dataset.id) ?? e.offsetTop) - e.offsetTop;
      if (d) e.animate([{ transform: `translateY(${d}px)` }, { transform: `translateY(${d}px) scale(1.04)`, offset: .15 }, { transform: 'none' }], { duration: 900, easing: 'cubic-bezier(.3,1.25,.4,1)' });
    }
  }

  const MICRO = '<svg viewBox="0 0 110 250" aria-hidden="true"><rect x="36" y="88" width="38" height="152" rx="19" fill="#FFF6EE" stroke="#17122E" stroke-width="8"/><rect x="48" y="126" width="14" height="30" rx="7" fill="#FF5A4E"/><circle cx="55" cy="52" r="45" fill="#17122E"/><path d="M22 38Q55 14 88 38M16 58Q55 82 94 58" fill="none" stroke="#FFF6EE" stroke-width="7" stroke-linecap="round"/></svg>';
  /* de micro vliegt over het scherm; aantikken = afpakken. Elk toestel toont zijn eigen vlucht. */
  function vlucht(vak, geraakt) {
    const m = maak('button', 'vlieger');
    m.type = 'button';
    m.setAttribute('aria-label', 'Pak de micro');
    m.innerHTML = MICRO;
    vak.append(m);
    let x = .5, y = .8, vx = (Math.random() < .5 ? -1 : 1) * (.25 + Math.random() * .2), vy = -1.35, r = 0, vorig = performance.now(), leeft = true;
    const stoot = () => { vy = -(.95 + Math.random() * .4); vx = (Math.random() - .5) * 1.1; };
    (function stap(nu) {
      if (!leeft || !m.isConnected) return;
      const dt = Math.min(.04, Math.max(0, (nu - vorig) / 1000));
      vorig = nu;
      vy += 1.25 * dt;
      x += vx * dt;
      y += vy * dt;
      if (x < .12 || x > .88) { vx = -vx; x = Math.min(.88, Math.max(.12, x)); }
      if (y > .82) { y = .82; vy = -(.9 + Math.random() * .35); vx += (Math.random() - .5) * .5; }
      if (y < .1) { y = .1; vy = Math.abs(vy) * .3; }
      r += vx * 380 * dt + 60 * dt;
      m.style.transform = `translate(${x * vak.clientWidth}px,${y * vak.clientHeight}px) translate(-50%,-50%) rotate(${r}deg)`;
      requestAnimationFrame(stap);
    })(vorig);
    m.addEventListener('pointerdown', e => { e.preventDefault(); stoot(); m.classList.remove('raak'); void m.offsetWidth; m.classList.add('raak'); navigator.vibrate?.(30); geraakt?.(); });
    return { m, stoot, stop: () => { leeft = false; } };
  }

  function flipKaart(l) { // l: { id, start, artiest, titel, jaar, groep }
    const f = maak('div', 'flip');
    f.setAttribute('role', 'img');
    f.setAttribute('aria-label', `${l.artiest}, ${l.titel}, ${l.jaar}, ${l.groep ? 'groep' : 'solo'}`);
    f.innerHTML = `<div>${voorkant(`rewind:yt:${l.id}:${l.start || 0}`)}</div><div>${achterkant(l)}</div>`;
    return f;
  }
  function kaartje(k) {
    const d = maak('div', 'kaartje');
    d.setAttribute('role', 'img');
    d.setAttribute('aria-label', `${k.jaar}, ${k.titel}`);
    d.innerHTML = achterkant({ artiest: k.artiest || '', titel: k.titel, jaar: k.jaar, groep: !!k.groep });
    return d;
  }
  return { maak, golven, VAKKEN, tekenRad, effect, klank, rodeKnop, plons, confetti, klassement, vlucht, MICRO, flipKaart, kaartje, rustig };
})();
