// Draws every card twice (light + dark) into profile/cards/ and writes README.md.
// Pure SVG + CSS animation, no JavaScript inside the SVGs (GitHub blocks it).
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const config = JSON.parse(await readFile(join(here, 'config.json'), 'utf8'));
const exists = p => access(p).then(() => true, () => false);

// ---------- data ----------
let data, sample = false;
if (await exists(join(here, 'data', 'github.json'))) {
  data = JSON.parse(await readFile(join(here, 'data', 'github.json'), 'utf8'));
} else {
  sample = true;
  data = sampleData();
}

function sampleData() {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const days = [];
  const today = new Date();
  for (let i = 370; i >= 0; i--) {
    const d = new Date(today); d.setDate(d.getDate() - i);
    const r = rnd();
    days.push({ date: d.toISOString().slice(0, 10), count: r < 0.35 ? 0 : Math.floor(r * r * 14) });
  }
  return {
    totalContributions: days.reduce((a, d) => a + d.count, 0), commits: 640, pullRequests: 38, issues: 21,
    repos: 18, stars: 42, followers: 25,
    languages: [
      { name: 'PHP', size: 52, color: '#4F5D95' }, { name: 'Blade', size: 18, color: '#f7523f' },
      { name: 'JavaScript', size: 14, color: '#f1e05a' }, { name: 'Vue', size: 8, color: '#41b883' },
      { name: 'CSS', size: 5, color: '#663399' }, { name: 'HTML', size: 3, color: '#e34c26' },
    ],
    days,
  };
}

// ---------- themes ----------
const RAMPS = {
  red:   { dark: ['#2a1416', '#5c1a1f', '#8f1f27', '#c42a33', '#f0444d', '#ff7a80'], light: ['#fbe6e4', '#f5b5b0', '#ec7a72', '#d9413a', '#b3261e', '#7f1610'] },
  blue:  { dark: ['#101b2e', '#163a6b', '#1f5bb5', '#2f81f7', '#58a6ff', '#a5d0ff'], light: ['#e3eefc', '#b6d3f7', '#78aef0', '#3b82e6', '#1c5fc4', '#0f3d8a'] },
  green: { dark: ['#0f1f14', '#0e4429', '#006d32', '#26a641', '#39d353', '#8ff0a0'], light: ['#e3f6e8', '#9be9a8', '#40c463', '#30a14e', '#216e39', '#124d26'] },
};
const ramp = RAMPS[config.accent] || RAMPS.red;
const THEMES = {
  dark:  { bg: '#0d1117', card: '#161b22', border: '#30363d', text: '#e6edf3', muted: '#8b949e', empty: '#21262d', ramp: ramp.dark },
  light: { bg: '#ffffff', card: '#fffaf8', border: '#ecd9d5', text: '#1f2328', muted: '#656d76', empty: '#efe7e4', ramp: ramp.light },
};

// ---------- helpers ----------
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const FONT = `ui-monospace, 'JetBrains Mono', SFMono-Regular, Menlo, Consolas, monospace`;
const LOOP = 12; // seconds per build → hold → clear cycle

function svg(t, w, h, body, title) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style>
  text { font-family: ${FONT}; fill: ${t.text}; }
  .m { fill: ${t.muted}; }
  .a { animation: pop ${LOOP}s infinite both; transform-box: fill-box; transform-origin: center; }
  .f { animation: fade ${LOOP}s infinite both; }
  .fl { animation: flip ${LOOP}s infinite both; transform-box: fill-box; transform-origin: center; }
  @keyframes pop  { 0% { opacity: 0; transform: scale(.2); } 5% { opacity: 1; transform: scale(1.15); } 7% { transform: scale(1); } 82% { opacity: 1; transform: scale(1); } 90%,100% { opacity: 0; transform: scale(.2); } }
  @keyframes fade { 0% { opacity: 0; } 6% { opacity: 1; } 84% { opacity: 1; } 92%,100% { opacity: 0; } }
  @keyframes flip { 0% { opacity: 0; transform: scaleY(0); } 6% { opacity: 1; transform: scaleY(1); } 84% { opacity: 1; transform: scaleY(1); } 92%,100% { opacity: 0; transform: scaleY(0); } }
  @media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
</style>
<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="12" fill="${t.card}" stroke="${t.border}"/>
${body}
${sample ? `<text x="${w - 14}" y="${h - 10}" text-anchor="end" font-size="10" class="m">Sample data</text>` : ''}
</svg>`;
}
const d = s => `animation-delay:${s.toFixed(2)}s`;
const sq = (x, y, s, fill, delay, r = 2) => `<rect class="a" x="${x}" y="${y}" width="${s}" height="${s}" rx="${r}" fill="${fill}" style="${d(delay)}"/>`;
const label = (t, x, y, txt) => `<text x="${x}" y="${y}" font-size="13" class="m">${esc(txt)}</text>`;

// 5x7 pixel font
const GLYPHS = {
  A: '01110,10001,10001,11111,10001,10001,10001', B: '11110,10001,10001,11110,10001,10001,11110', C: '01111,10000,10000,10000,10000,10000,01111',
  D: '11110,10001,10001,10001,10001,10001,11110', E: '11111,10000,10000,11110,10000,10000,11111', F: '11111,10000,10000,11110,10000,10000,10000',
  G: '01111,10000,10000,10011,10001,10001,01111', H: '10001,10001,10001,11111,10001,10001,10001', I: '11111,00100,00100,00100,00100,00100,11111',
  J: '00111,00010,00010,00010,00010,10010,01100', K: '10001,10010,10100,11000,10100,10010,10001', L: '10000,10000,10000,10000,10000,10000,11111',
  M: '10001,11011,10101,10101,10001,10001,10001', N: '10001,11001,10101,10011,10001,10001,10001', O: '01110,10001,10001,10001,10001,10001,01110',
  P: '11110,10001,10001,11110,10000,10000,10000', Q: '01110,10001,10001,10001,10101,10010,01101', R: '11110,10001,10001,11110,10100,10010,10001',
  S: '01111,10000,10000,01110,00001,00001,11110', T: '11111,00100,00100,00100,00100,00100,00100', U: '10001,10001,10001,10001,10001,10001,01110',
  V: '10001,10001,10001,10001,10001,01010,00100', W: '10001,10001,10001,10101,10101,11011,10001', X: '10001,10001,01010,00100,01010,10001,10001',
  Y: '10001,10001,01010,00100,00100,00100,00100', Z: '11111,00001,00010,00100,01000,10000,11111', ' ': '00000,00000,00000,00000,00000,00000,00000',
};
function textPixels(str) {
  const cells = [];
  [...str.toUpperCase()].forEach((ch, i) => {
    (GLYPHS[ch] || GLYPHS[' ']).split(',').forEach((row, y) => [...row].forEach((b, x) => { if (b === '1') cells.push([i * 6 + x, y]); }));
  });
  return { cells, cols: str.length * 6 - 1, rows: 7 };
}

// ---------- avatar (40x40) ----------
async function avatarGrid() {
  const N = 40;
  const p = join(here, 'avatar.jpg');
  if (await exists(p)) {
    try {
      const sharp = (await import('sharp')).default;
      const { data: px } = await sharp(p).resize(N, N, { fit: 'cover', position: 'attention' }).greyscale().raw().toBuffer({ resolveWithObject: true });
      const g = [];
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const v = px[y * N + x];
        if (v > 232) continue; // plain light background → empty square
        g.push([x, y, v]);
      }
      return { grid: g, photo: true };
    } catch (e) { console.warn('Could not read avatar.jpg:', e.message); }
  }
  // Fallback: initials
  const initials = config.fullName.split(/\s+/).map(w => w[0]).join('').slice(0, 2);
  const { cells, cols } = textPixels(initials);
  const scale = 3, ox = Math.floor((N - cols * scale) / 2), oy = Math.floor((N - 7 * scale) / 2);
  const g = [];
  for (const [cx, cy] of cells) for (let a = 0; a < scale; a++) for (let b = 0; b < scale; b++) g.push([ox + cx * scale + a, oy + cy * scale + b, 40]);
  return { grid: g, photo: false };
}
const AV = await avatarGrid();

// ---------- cards ----------
const W = 1200, HALF = 600;

function header(t) {
  const cell = 8, N = 40, ax = 30, ay = 30;
  let body = `<rect x="${ax - 4}" y="${ay - 4}" width="${N * cell + 8}" height="${N * cell + 8}" rx="8" fill="${t.bg}"/>`;
  for (const [x, y, v] of AV.grid) {
    const lvl = AV.photo ? (t === THEMES.dark ? Math.min(5, Math.floor(v / 43)) : 5 - Math.min(5, Math.floor(v / 43))) : 4;
    body += sq(ax + x * cell, ay + y * cell, cell - 1, t.ramp[lvl], ((x + y) / (2 * N)) * 2.2, 1);
  }
  // name drawn as a contribution graph
  const name = textPixels(config.name.slice(0, 8));
  const gx = 400, gy = 52, cols = 58, rows = 13, c = 13;
  const set = new Set(name.cells.map(([x, y]) => `${x + Math.floor((cols - name.cols) / 2)},${y + 3}`));
  let seed = 3; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) {
    const on = set.has(`${x},${y}`);
    const fill = on ? t.ramp[4] : (rnd() < 0.25 ? t.ramp[0] : t.empty);
    body += sq(gx + x * c, gy + y * c, c - 2, fill, on ? 1.6 + x * 0.03 : x * 0.025);
  }
  body += `<text x="400" y="262" font-size="22" font-weight="700" class="f" style="${d(2.6)}">${esc(config.role)}</text>`;
  body += `<text x="400" y="292" font-size="15" class="m f" style="${d(2.9)}">${esc(config.location)}  ·  github.com/${esc(config.username)}</text>`;
  body += `<text x="400" y="340" font-size="13" class="m f" style="${d(3.2)}">I build practical web apps that simplify business workflows.</text>`;
  return svg(t, W, 390, body, `${config.fullName} — ${config.role}`);
}

function about(t) {
  const items = config.about;
  const h = 70 + items.length * 40;
  let body = label(t, 28, 34, '$ git log --oneline --graph');
  body += `<line x1="44" y1="60" x2="44" y2="${60 + (items.length - 1) * 40}" stroke="${t.ramp[2]}" stroke-width="3" class="f" style="${d(0)}"/>`;
  items.forEach((it, i) => {
    const y = 60 + i * 40, del = 0.4 + i * 0.45;
    const hash = (Math.abs([...it.message].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) | 0, 7)) >>> 0).toString(16).padStart(7, '0').slice(0, 7);
    body += `<g class="f" style="${d(del)}">
      <circle cx="44" cy="${y}" r="7" fill="${i === 0 ? t.ramp[4] : t.ramp[3]}"/>
      <text x="70" y="${y + 5}" font-size="15" fill="${t.ramp[4]}">${hash}</text>
      ${i === 0 ? `<text x="148" y="${y + 5}" font-size="15" fill="${t.ramp[3]}">(HEAD → main)</text>` : ''}
      <text x="${i === 0 ? 290 : 148}" y="${y + 5}" font-size="15">${esc(it.message)}</text>
      <text x="${W - 30}" y="${y + 5}" font-size="13" text-anchor="end" class="m">${esc(it.when)}</text></g>`;
  });
  return svg(t, W, h, body, 'About me as a git log');
}

function stack(t) {
  const per = 6, tw = 180, th = 52, gap = 12;
  const rows = Math.ceil(config.stack.length / per);
  let body = label(t, 28, 34, '$ ls ./stack');
  config.stack.forEach((s, i) => {
    const x = 28 + (i % per) * (tw + gap), y = 52 + Math.floor(i / per) * (th + gap);
    body += `<g class="fl" style="${d(i * 0.15)}">
      <rect x="${x}" y="${y}" width="${tw}" height="${th}" rx="8" fill="${t.bg}" stroke="${t.border}"/>
      <rect x="${x + 12}" y="${y + 14}" width="24" height="24" rx="5" fill="${t.ramp[(i % 3) + 2]}"/>
      <text x="${x + 21 + 3}" y="${y + 31}" font-size="12" font-weight="700" text-anchor="middle" fill="${t.card}">${esc(s[0])}</text>
      <text x="${x + 46}" y="${y + 31}" font-size="14">${esc(s)}</text></g>`;
  });
  return svg(t, W, 70 + rows * (th + gap), body, 'Tech stack: ' + config.stack.join(', '));
}

function stats(t) {
  const items = [['Commits', data.commits], ['PRs', data.pullRequests], ['Issues', data.issues], ['Repos', data.repos]];
  const c = 14, base = 300;
  let body = label(t, 24, 34, '$ git shortlog -s (last year)');
  items.forEach(([name, val], i) => {
    const n = Math.max(1, Math.round(Math.log10(val + 1) * 4)); // log scale, ≥1 square
    const cx = 60 + i * 135;
    for (let k = 0; k < n; k++) for (let j = 0; j < 3; j++) body += sq(cx + j * (c + 2), base - (k + 1) * (c + 2), c, t.ramp[Math.min(5, 1 + Math.floor(k / 3))], k * 0.12 + j * 0.03 + i * 0.2);
    body += `<text x="${cx + 23}" y="${base - n * (c + 2) - 12}" font-size="20" font-weight="700" text-anchor="middle" class="f" style="${d(n * 0.12 + i * 0.2)}">${val.toLocaleString('en-US')}</text>`;
    body += `<text x="${cx + 23}" y="${base + 24}" font-size="13" text-anchor="middle" class="m">${name}</text>`;
  });
  return svg(t, HALF, 350, body, `Stats: ${items.map(([a, b]) => `${b} ${a}`).join(', ')}`);
}

function languages(t) {
  const langs = data.languages.slice(0, 6);
  const total = langs.reduce((a, l) => a + l.size, 0) || 1;
  let counts = langs.map(l => Math.round((l.size / total) * 100));
  counts[0] += 100 - counts.reduce((a, b) => a + b, 0);
  const cells = counts.flatMap((n, i) => Array(Math.max(0, n)).fill(i)).slice(0, 100);
  const c = 22, gx = 24, gy = 54;
  let body = label(t, 24, 34, '$ cloc . (top languages)');
  cells.forEach((li, k) => body += sq(gx + (k % 10) * (c + 3), gy + Math.floor(k / 10) * (c + 3), c, langs[li].color, k * 0.025, 3));
  langs.forEach((l, i) => {
    const y = 70 + i * 34;
    body += `<g class="f" style="${d(2.6 + i * 0.1)}"><rect x="300" y="${y - 12}" width="14" height="14" rx="3" fill="${l.color}"/>
      <text x="324" y="${y}" font-size="14">${esc(l.name)}</text><text x="570" y="${y}" font-size="14" text-anchor="end" class="m">${counts[i]}%</text></g>`;
  });
  return svg(t, HALF, 350, body, 'Top languages: ' + langs.map((l, i) => `${l.name} ${counts[i]}%`).join(', '));
}

function streak(t) {
  const days = data.days.slice(-371);
  let longest = 0, run = 0, ls = 0, le = -1;
  days.forEach((dd, i) => { if (dd.count > 0) { run++; if (run > longest) { longest = run; le = i; ls = i - run + 1; } } else run = 0; });
  let current = 0;
  for (let i = days.length - 1; i >= 0; i--) { if (days[i].count > 0) current++; else if (i === days.length - 1) continue; else break; }
  const max = Math.max(...days.map(x => x.count), 1);
  const c = 15, gx = 28, gy = 56;
  const firstDow = new Date(days[0].date + 'T00:00:00Z').getUTCDay();
  let body = label(t, 28, 34, '$ git log --since="1 year ago" | streak');
  days.forEach((dd, i) => {
    const k = i + firstDow, col = Math.floor(k / 7), row = k % 7;
    const inLong = i >= ls && i <= le;
    const lvl = dd.count === 0 ? -1 : Math.min(3, Math.ceil((dd.count / max) * 4) - 1);
    const fill = inLong ? t.ramp[5] : lvl < 0 ? t.empty : t.ramp[lvl + 1];
    body += sq(gx + col * (c + 3), gy + row * (c + 3), c, fill, inLong ? 2.4 + (i - ls) * 0.04 : col * 0.035);
  });
  const y = gy + 7 * (c + 3) + 36;
  [['Total contributions', data.totalContributions], ['Current streak', `${current} days`], ['Longest streak', `${longest} days`]].forEach(([a, b], i) => {
    body += `<g class="f" style="${d(2 + i * 0.2)}"><text x="${28 + i * 390}" y="${y}" font-size="24" font-weight="700" fill="${t.ramp[4]}">${esc(typeof b === 'number' ? b.toLocaleString('en-US') : b)}</text>
      <text x="${28 + i * 390}" y="${y + 22}" font-size="13" class="m">${a}</text></g>`;
  });
  return svg(t, W, y + 46, body, `Contributions: ${data.totalContributions} total, current streak ${current}, longest ${longest} days`);
}

function projectsHead(t) {
  let body = `<text x="28" y="44" font-size="20" font-weight="700">📦 Featured projects</text>`;
  for (let i = 0; i < 30; i++) body += sq(W - 30 - (30 - i) * 14, 30, 10, t.ramp[1 + (i % 4)], i * 0.04);
  return svg(t, W, 70, body, 'Featured projects');
}

function project(t, p, idx) {
  let body = `<g class="f" style="${d(0.1)}"><text x="28" y="40" font-size="19" font-weight="700" fill="${t.ramp[4]}">${esc(p.name)} ↗</text>
    <text x="28" y="70" font-size="14">${esc(p.description)}</text>
    <circle cx="35" cy="98" r="6" fill="${t.ramp[3]}"/><text x="48" y="103" font-size="13" class="m">${esc(p.language)}</text>`;
  let x = 160;
  for (const tag of p.tags) { const w = tag.length * 8 + 20; body += `<rect x="${x}" y="88" width="${w}" height="22" rx="11" fill="none" stroke="${t.border}"/><text x="${x + w / 2}" y="103" font-size="12" text-anchor="middle" class="m">${esc(tag)}</text>`; x += w + 8; }
  body += '</g>';
  for (let i = 0; i < 12; i++) body += sq(W - 40 - (i % 4) * 16, 24 + Math.floor(i / 4) * 16, 12, t.ramp[1 + ((i + idx) % 5)], 0.3 + i * 0.07);
  return svg(t, W, 130, body, `${p.name}: ${p.description}`);
}

function linkBtn(t, l, i) {
  const body = `<g class="fl" style="${d(i * 0.2)}"><rect x="10" y="10" width="${260}" height="44" rx="10" fill="${t.ramp[3]}"/>
    <text x="140" y="38" font-size="15" font-weight="700" text-anchor="middle" fill="#ffffff">${esc(l.label)} →</text></g>`;
  return svg(t, 280, 64, body, l.label);
}

function footer(t) {
  let body = `<text x="28" y="40" font-size="15">$ git push origin main</text>`;
  for (let i = 0; i < 50; i++) body += sq(28 + i * 22, 58, 18, t.ramp[Math.min(5, 1 + Math.floor(i / 10))], i * 0.06, 3);
  body += `<text x="28" y="110" font-size="14" fill="${t.ramp[4]}" class="f" style="${d(3.2)}">✓ Everything up-to-date</text>`;
  body += `<text x="${W - 28}" y="110" font-size="12" text-anchor="end" class="m">updated ${new Date().toISOString().slice(0, 10)}</text>`;
  return svg(t, W, 130, body, 'git push origin main — Everything up-to-date');
}

// ---------- write ----------
const outDir = join(here, 'cards');
await mkdir(outDir, { recursive: true });
const cards = {
  header, about, stack, stats, languages, streak, 'projects': projectsHead, footer,
  ...Object.fromEntries(config.projects.map((p, i) => [`project-${i + 1}`, t => project(t, p, i)])),
  ...Object.fromEntries(config.links.map((l, i) => [`link-${i + 1}`, t => linkBtn(t, l, i)])),
};
for (const [name, fn] of Object.entries(cards)) for (const mode of ['light', 'dark']) await writeFile(join(outDir, `${name}-${mode}.svg`), fn(THEMES[mode]));

const pic = (name, alt, width = '100%') => `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg">
  <img src="profile/cards/${name}-light.svg" width="${width}" alt="${esc(alt)}">
</picture>`;

const readme = `<!-- Generated by profile/render.mjs. Edit profile/config.json, not this file. -->
<div align="center">

${pic('header', `${config.fullName} — ${config.role}`)}

${pic('about', 'About me')}

${pic('stack', 'Tech stack: ' + config.stack.join(', '))}

${pic('stats', 'GitHub stats', '49%')} ${pic('languages', 'Top languages', '49%')}

${pic('streak', 'Contribution streak')}

${pic('projects', 'Featured projects')}

${config.projects.map((p, i) => `<a href="${esc(p.url)}">${pic(`project-${i + 1}`, `${p.name}: ${p.description}`)}</a>`).join('\n\n')}

${config.links.map((l, i) => `<a href="${esc(l.url)}">${pic(`link-${i + 1}`, l.label, '23%')}</a>`).join(' ')}

${pic('footer', 'Everything up-to-date')}

</div>
`;
await writeFile(join(root, 'README.md'), readme);
console.log(`Rendered ${Object.keys(cards).length * 2} SVGs${sample ? ' (sample data)' : ''} and README.md.`);
