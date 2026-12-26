'use strict';
/* Cas, de mascotte van Rewind: een cassette. Zijn ogen zijn de spoelen, zijn kuif is de tape. */
const Cas = (() => {
  const INKT = '#17122E';
  let teller = 0;
  // ledematen en kuif worden licht op een donkere achtergrond (--lid)
  const lid = (d, b = 9) => lijn(d, b).replace(INKT, 'var(--lid,#17122E)');
  const lijn = (d, b = 9) => `<path d="${d}" fill="none" stroke="${INKT}" stroke-width="${b}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const hand = (x, y) => `<circle cx="${x}" cy="${y}" r="9" fill="var(--lid,#17122E)"/>`;
  const MICRO = `<g transform="rotate(14 36 132)"><rect x="28" y="124" width="16" height="50" rx="8" fill="#FFF6EE" stroke="${INKT}" stroke-width="5"/><circle cx="36" cy="112" r="18" fill="${INKT}" stroke="#FFF6EE" stroke-width="3"/><path d="M25 107Q36 98 47 107M24 116Q36 124 48 116" stroke="#FFF6EE" stroke-width="3" fill="none" stroke-linecap="round"/></g>`;

  const ARM = {
    rustL: () => lid('M44 150Q18 160 20 186') + hand(20, 188), rustR: () => lid('M256 150Q282 160 280 186') + hand(280, 188),
    zwaai: () => `<g class="cas-zwaai">${lid('M256 146Q286 134 283 94')}${hand(283, 90)}${lid('M283 88L274 73M284 87L287 70M286 89L299 78', 7)}</g>`,
    hoogL: () => `<g class="cas-hoogl">${lid('M44 142Q12 126 16 80')}${hand(16, 76)}</g>`, hoogR: () => `<g class="cas-hoogr">${lid('M256 142Q288 126 284 80')}${hand(284, 76)}</g>`,
    micro: () => MICRO + lid('M48 172Q30 184 32 156') + hand(32, 154),
    wijs: () => `<g class="cas-wijs">${lid('M256 146Q278 140 288 116')}${hand(289, 112)}${lid('M290 110L300 92', 7)}</g>`,
    kin: () => lijn('M258 152Q288 178 248 188Q222 192 210 176') + hand(209, 174),
    hoofd: () => lid('M256 146Q292 122 250 82') + hand(248, 80),
  };
  const oog = (x, soort) => {
    const wit = `<circle cx="${x}" cy="118" r="33" fill="#FFF6EE"/>`;
    if (soort === 'blij') return wit + lijn(`M${x - 15} 124Q${x} 102 ${x + 15} 124`, 8);
    if (soort === 'spoel') return wit + `<g class="cas-spoel" style="transform-origin:${x}px 118px"><circle cx="${x}" cy="118" r="21" fill="${INKT}"/>${[0, 60, 120].map(h => `<rect x="${x - 3.5}" y="101" width="7" height="34" rx="3" fill="#FFF6EE" transform="rotate(${h} ${x} 118)"/>`).join('')}<circle cx="${x}" cy="118" r="9" fill="${INKT}"/></g>`;
    const [dx, dy] = { recht: [0, 0], op: [6, -11], zij: [11, -1], neer: [0, 9] }[soort] || [0, 0];
    return wit + `<g class="cas-oog" style="transform-origin:${x}px 118px"><circle cx="${x + dx}" cy="${118 + dy}" r="16" fill="${INKT}"/><circle cx="${x + dx + 5}" cy="${112 + dy}" r="5" fill="#FFF6EE"/></g>`;
  };
  const MOND = {
    lach: lijn('M132 160Q150 176 168 160', 8),
    open: `<path d="M126 157H174Q172 185 150 185T126 157Z" fill="${INKT}" stroke="${INKT}" stroke-width="6" stroke-linejoin="round"/><path d="M136 177Q150 166 164 177Q158 184 150 184T136 177Z" fill="#FF8D83"/>`,
    fluit: `<circle cx="150" cy="166" r="8" fill="${INKT}"/>`,
    oeps: lijn('M130 170Q137 160 144 168T157 168T170 165', 8),
    scheef: lijn('M136 167Q154 170 166 160', 8),
  };
  const WENK = {
    gewoon: lijn('M78 76Q93 66 108 74', 8) + lijn('M192 74Q207 66 222 76', 8), hoog: lijn('M76 72Q92 58 108 68', 8) + lijn('M192 68Q208 58 224 72', 8),
    zorg: lijn('M76 82Q90 78 106 66', 8) + lijn('M194 66Q210 78 224 82', 8), een: lijn('M78 78Q93 73 108 78', 8) + lijn('M192 68Q208 56 224 70', 8), geen: '',
  };
  const schelp = x => `<rect x="${x}" y="92" width="30" height="58" rx="15" fill="#FFC94D" stroke="${INKT}" stroke-width="7"/>`;
  const HUMEUR = {
    hoi: { l: 'rustL', r: 'zwaai', oog: 'recht', mond: 'open', wenk: 'hoog' }, gewoon: { l: 'rustL', r: 'rustR', oog: 'recht', mond: 'lach', wenk: 'gewoon' },
    luister: { l: 'rustL', r: 'rustR', oog: 'spoel', mond: 'fluit', wenk: 'geen', kop: true }, juich: { l: 'hoogL', r: 'hoogR', oog: 'blij', mond: 'open', wenk: 'hoog' },
    presenteer: { l: 'micro', r: 'wijs', oog: 'zij', mond: 'open', wenk: 'een' }, denk: { l: 'rustL', r: 'kin', oog: 'op', mond: 'scheef', wenk: 'een' },
    oeps: { l: 'rustL', r: 'hoofd', oog: 'neer', mond: 'oeps', wenk: 'zorg' },
  };
  function svg(humeur = 'gewoon') {
    const h = HUMEUR[humeur] || HUMEUR.gewoon, n = 'cas' + ++teller, voor = h.r === 'kin' || h.r === 'hoofd';
    return `<svg class="cas cas-${humeur}" viewBox="-4 0 308 264" aria-hidden="true"><defs>
      <radialGradient id="${n}" cx=".5" cy=".78" r=".85"><stop offset="0" stop-color="#F5402F"/><stop offset=".5" stop-color="#FF5A4E"/><stop offset="1" stop-color="#FF9C84"/></radialGradient></defs>
      <ellipse class="cas-schaduw" cx="150" cy="254" rx="74" ry="7" fill="${INKT}" opacity=".16"/>
      ${lid('M116 204V240Q116 246 102 246')}${lid('M184 204V240Q184 246 198 246')}
      <g class="cas-lijf">
        ${voor ? '' : ARM[h.r]()}${h.l === 'micro' ? '' : ARM[h.l]()}${h.kop ? lid('M36 118Q30 22 150 22T264 118', 11) : ''}
        <rect x="38" y="58" width="224" height="150" rx="34" fill="url(#${n})"/><rect x="56" y="76" width="188" height="82" rx="41" fill="#FFF6EE" opacity=".28"/>
        <path d="M92 208L103 194Q106 190 111 190H189Q194 190 197 194L208 208Z" fill="${INKT}"/><circle cx="124" cy="199" r="3.5" fill="#FF8D83"/><circle cx="176" cy="199" r="3.5" fill="#FF8D83"/>
        ${h.kop ? schelp(22) + schelp(248) : `<g class="cas-kuif">${lid('M112 60Q128 22 156 30Q178 37 166 52Q154 62 148 48Q142 26 180 18Q202 14 214 26', 10)}</g>`}
        ${oog(98, h.oog)}${oog(202, h.oog)}${WENK[h.wenk]}${MOND[h.mond]}
        ${voor ? ARM[h.r]() : ''}${h.l === 'micro' ? ARM.micro() : ''}
      </g></svg>`;
  }
  /* Cas met een tekstballon. Zelfde humeur en tekst? Dan blijft hij gewoon staan. */
  function zet(vak, humeur, tekst = '') {
    const sleutel = humeur + '|' + tekst;
    if (vak.dataset.cas === sleutel) return;
    const zelfde = vak.dataset.cas?.split('|')[0] === humeur;
    vak.dataset.cas = sleutel;
    vak.classList.add('casvak');
    let pop = vak.querySelector('.caspop'), ballon = vak.querySelector('.ballon');
    if (!pop) {
      ballon = document.createElement('p');
      ballon.className = 'ballon';
      ballon.setAttribute('role', 'status');
      pop = document.createElement('div');
      pop.className = 'caspop';
      vak.append(ballon, pop);
    }
    if (!zelfde || !pop.firstChild) pop.innerHTML = svg(humeur);
    ballon.hidden = !tekst;
    ballon.textContent = tekst;
    ballon.style.animation = 'none';
    void ballon.offsetWidth;
    ballon.style.animation = '';
  }
  const kies = l => l[Math.floor(Math.random() * l.length)];
  function groet(d = new Date()) {
    const u = d.getHours();
    const dag = u < 6 ? 'Nog wakker?' : u < 12 ? 'Goeiemorgen!' : u < 18 ? 'Goeiemiddag!' : 'Goeienavond!';
    return dag + ' ' + kies(['Ik ben Cas. Wat spelen we?', 'Klaar om terug te spoelen?', 'Zet je oren maar open.', 'Wie kent zijn muziek?']);
  }
  return { svg, zet, kies, groet };
})();
