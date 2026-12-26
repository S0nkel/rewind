// Rewind kaartontwerp. Eenheden: 630 x 630 = 63 x 63 mm.
// Vereist: qrcode.js (globale functie qrcode) en de fonts Bricolage Grotesque 700/800 en Poppins 700.
const INK = '#17122E', CORAL = '#FF5A4E';
const DECENNIA = {1960:'#FFC53D',1970:'#FF8A3D',1980:'#FF6FA8',1990:'#2CC7B0',2000:'#6FA0FF',2010:'#AE91FF',2020:'#9BD65A'};
const MARK = 'M64 28H192A36 36 0 0 1 228 64V192A36 36 0 0 1 192 228H64A36 36 0 0 1 28 192V64A36 36 0 0 1 64 28ZM54 128L122 84V172ZM130 128L198 84V172Z';
const BG = "'Bricolage Grotesque', sans-serif", POP = "'Poppins', sans-serif";
const ctx = document.createElement('canvas').getContext('2d');
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

const breedte = (s, size, weight, font) => { ctx.font = `${weight} ${size}px ${font}`; return ctx.measureText(s).width; };

function tekst(s, x, y, size, weight, fill, {maxw, font = BG, anchor = 'middle', track = 0} = {}) {
  const w = breedte(s, size, weight, font) + track * (s.length - 1);
  if (maxw && w > maxw) size *= maxw / w;
  return `<text x="${x}" y="${y}" font-family="${font}" font-weight="${weight}" font-size="${size.toFixed(1)}" fill="${fill}" text-anchor="${anchor}" letter-spacing="${track}">${esc(s)}</text>`;
}

// Hoogstens twee regels, zo gelijk mogelijk verdeeld.
function regels(s, size, weight, maxw) {
  const w = s.split(' ');
  if (breedte(s, size, weight, BG) <= maxw || w.length < 2) return [s];
  const cuts = w.slice(1).map((_, i) => [w.slice(0, i + 1).join(' '), w.slice(i + 1).join(' ')]);
  const lang = c => Math.max(...c.map(l => breedte(l, size, weight, BG)));
  return cuts.reduce((a, b) => lang(b) < lang(a) ? b : a);
}

const mark = (x, y, size) =>
  `<g transform="translate(${x} ${y}) scale(${size / 256})"><path fill="${CORAL}" fill-rule="evenodd" transform="rotate(-8 128 128)" d="${MARK}"/></g>`;

function logo(cx, cy, size, kleur) {
  const fs = size * .86;
  const totaal = size * 1.14 + breedte('Rewind', fs, 700, POP) - 5;
  const x = cx - totaal / 2;
  return mark(x, cy - size / 2, size) + tekst('Rewind', x + size * 1.14, cy + fs * .36, fs, 700, kleur, {font: POP, anchor: 'start', track: -1});
}

function qrSvg(payload, x, y, size) {
  const q = qrcode(0, 'H'); q.addData(payload); q.make();
  const n = q.getModuleCount(), u = size / n, hole = n >= 33 ? 7 : 5, lo = (n - hole) >> 1, hi = lo + hole;
  const finder = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
  const aan = (r, c) => r >= 0 && c >= 0 && r < n && c < n && q.isDark(r, c) && !finder(r, c) && !(r >= lo && r < hi && c >= lo && c < hi);
  const rect = (px, py, extra = '') => `<rect x="${px.toFixed(2)}" y="${py.toFixed(2)}" width="${u.toFixed(2)}" height="${u.toFixed(2)}"${extra}/>`;
  let s = `<g fill="${INK}">`;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (!aan(r, c)) continue;
    const px = x + c * u, py = y + r * u;
    s += rect(px, py, ` rx="${u / 2}"`);
    if (aan(r, c + 1)) s += rect(px + u / 2, py);
    if (aan(r + 1, c)) s += rect(px, py + u / 2);
  }
  s += '</g>';
  for (const [r, c] of [[0, 0], [0, n - 7], [n - 7, 0]]) {
    const px = x + c * u, py = y + r * u;
    s += `<rect x="${px + u / 2}" y="${py + u / 2}" width="${6 * u}" height="${6 * u}" rx="${1.7 * u}" fill="none" stroke="${INK}" stroke-width="${u}"/>`;
    s += `<rect x="${px + 2 * u}" y="${py + 2 * u}" width="${3 * u}" height="${3 * u}" rx="${.9 * u}" fill="${INK}"/>`;
  }
  const hs = (hole - 1) * u;
  return s + mark(x + size / 2 - hs * .64, y + size / 2 - hs * .64, hs * 1.28);
}

const svg = (body, rond) => {
  const id = 'r' + (teller++);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 630 630" width="100%" height="100%"><clipPath id="${id}"><rect width="630" height="630" rx="${rond ? 38 : 0}"/></clipPath><g clip-path="url(#${id})">${body}</g></svg>`;
};

let teller = 0;
function voorkant(payload, {rond = true} = {}) {
  const id = 'g' + (teller++);
  const gloeden = [['#FF4F8B',20,40,430],['#FF9A3D',630,90,370],['#7B5CFF',40,640,430],['#16C7C0',630,600,400]];
  let s = `<rect width="630" height="630" fill="${INK}"/>`;
  gloeden.forEach(([c, x, y, r], i) => {
    s += `<radialGradient id="${id}-${i}"><stop offset="0" stop-color="${c}"/><stop offset=".55" stop-color="${c}" stop-opacity=".55"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id}-${i})"/>`;
  });
  s += '<rect x="138" y="80" width="354" height="354" rx="44" fill="#FFFFFF"/>';
  return svg(s + qrSvg(payload, 176, 118, 278) + logo(315, 522, 76, '#FFFFFF'), rond);
}

function figuren(groep) {
  const een = (x, y, k) => `<circle cx="${x}" cy="${y - 10 * k}" r="${9 * k}"/><path d="M${x - 17 * k} ${y + 20 * k}a${17 * k} ${18 * k} 0 0 1 ${34 * k} 0Z"/>`;
  return `<g fill="${INK}">${(groep ? een(285, 52, .8) + een(345, 52, .8) : '') + een(315, 52, 1.05)}</g>`;
}

function achterkant({artiest, titel, jaar, groep}, {rond = true} = {}) {
  const kleur = DECENNIA[Math.min(2020, Math.max(1960, Math.floor(jaar / 10) * 10))];
  let s = `<rect width="630" height="630" fill="${kleur}"/><g opacity=".24" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="28" stroke-linejoin="round">`;
  for (const x of [40, 314]) s += `<path d="M${x} 315L${x + 232} 150V480Z"/>`;
  s += '</g>' + figuren(groep);
  const a = regels(artiest, 56, 800, 520);
  a.forEach((l, i) => s += tekst(l, 315, (a.length === 1 ? 144 : 128) + i * 58, 56, 800, INK, {maxw: 520}));
  s += tekst(String(jaar), 315, 398, 250, 800, INK, {maxw: 540, track: -6});
  const t = regels(titel, 44, 700, 500);
  t.forEach((l, i) => s += tekst(l, 315, (t.length === 1 ? 520 : 496) + i * 48, 44, 700, INK, {maxw: 500}));
  return svg(s, rond);
}
