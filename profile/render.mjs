import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');
const cardsDir = path.join(__dirname, 'cards');
const config = JSON.parse(await fs.readFile(path.join(__dirname, 'config.json'), 'utf8'));

let subsetFont = null;
try {
  const mod = await import('subset-font');
  subsetFont = mod.default || mod;
} catch {
  subsetFont = null;
}

let fontBuffer = null;
const fontCandidates = [
  path.join(rootDir, 'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'),
  path.join(rootDir, 'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-ext-400-normal.woff2'),
  'C:/Windows/Fonts/JetBrainsMono-Regular.ttf',
  '/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Regular.ttf'
];
for (const fp of fontCandidates) {
  try {
    fontBuffer = await fs.readFile(fp);
    break;
  } catch {
    // tenta próximo caminho
  }
}

async function embedFontFace(textSample) {
  if (!fontBuffer) return '';
  let bufToUse = fontBuffer;
  if (subsetFont) {
    try {
      const chars = Array.from(new Set(String(textSample))).join('');
      if (chars.length > 0) {
        bufToUse = await subsetFont(fontBuffer, chars, { targetFormat: 'woff2' });
      }
    } catch {
      // usa o buffer original caso o subset falhe
    }
  }
  const b64 = Buffer.from(bufToUse).toString('base64');
  return `@font-face { font-family: 'EmbeddedJetBrains'; src: url('data:font/woff2;base64,${b64}') format('woff2'); font-weight: 400 700; font-style: normal; }`;
}

const LANG_COLORS = {
  JavaScript: '#F7DF1E',
  TypeScript: '#3178C6',
  HTML: '#E34F26',
  HTML5: '#E34F26',
  CSS: '#264DE4',
  CSS3: '#264DE4',
  Python: '#3776AB',
  Java: '#ED8B00',
  Kotlin: '#7F52FF',
  Swift: '#F05138',
  Dart: '#0175C2',
  C: '#A8B9CC',
  'C++': '#00599C',
  'C#': '#239120',
  PHP: '#777BB4',
  Ruby: '#CC342D',
  Go: '#00ADD8',
  Rust: '#DEA584',
  SQL: '#38BDF8',
  'React Native': '#61DAFB',
  Shell: '#89E051'
};

let data = null;
let isSample = false;
try {
  data = JSON.parse(await fs.readFile(path.join(__dirname, 'data', 'github.json'), 'utf8'));
} catch {
  isSample = true;
  const days = Array.from({ length: 365 }, (_, i) => ({
    date: `2026-${String(Math.floor(i / 30) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}`,
    contributionCount: (i * 7) % 11 === 0 ? 0 : (i % 5) + 1
  }));
  data = {
    stats: { commits: 342, prs: 18, issues: 12, stars: 9, repos: 24, followers: 15 },
    languages: [
      { name: 'JavaScript', pct: 42, color: LANG_COLORS.JavaScript },
      { name: 'TypeScript', pct: 24, color: LANG_COLORS.TypeScript },
      { name: 'HTML', pct: 14, color: LANG_COLORS.HTML },
      { name: 'CSS', pct: 12, color: LANG_COLORS.CSS },
      { name: 'SQL', pct: 8, color: LANG_COLORS.SQL }
    ],
    streak: {
      total: 420,
      current: 5,
      longest: 21,
      longestStart: '2026-04-02',
      longestEnd: '2026-04-22',
      days
    }
  };
}

// Paleta baseada em azul claro (#38BDF8) para claro e escuro
const THEMES = {
  light: {
    bg: '#F2F8FC',
    border: '#CFE3F2',
    text: '#0C1E2E',
    sub: '#4E6D86',
    sq: ['#DCEAF5', '#BAE6FD', '#7DD3FC', '#38BDF8', '#0284C7'],
    faceShades: ['#DCEAF5', '#C7E3F6', '#A7D8F5', '#7DC5F2', '#52AEEB', '#2493DC', '#0369A1']
  },
  dark: {
    bg: '#0B131B',
    border: '#1B2E40',
    text: '#E6F4FF',
    sub: '#7FA1BE',
    sq: ['#132230', '#163147', '#1B4968', '#2A7BB3', '#38BDF8'],
    faceShades: ['#132230', '#152A3D', '#18374E', '#1C4866', '#225E85', '#2E83B8', '#7DD3FC']
  }
};

const FONT = `'EmbeddedJetBrains', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const shortHash = (s) => crypto.createHash('sha1').update(String(s)).digest('hex').slice(0, 7);

const VSCODE_FALLBACK_PATH =
  'M17.5 0L6.8 9.9 2.4 6.5 0 7.6v8.8l2.4 1.1 4.4-3.4L17.5 24l6.5-2.7V2.7L17.5 0zm0 17.7l-6.4-5.7 6.4-5.7v11.4z';

function findIcon(name) {
  const rawName = String(name || '').trim().toLowerCase();
  const slug = rawName.replace(/[^a-z0-9]/g, '');

  const slugMap = {
    html5: 'html5',
    html: 'html5',
    css3: 'css3',
    css: 'css3',
    javascript: 'javascript',
    js: 'javascript',
    typescript: 'typescript',
    ts: 'typescript',
    react: 'react',
    reactjs: 'react',
    reactnative: 'react',
    expo: 'expo',
    nodejs: 'nodedotjs',
    node: 'nodedotjs',
    nodedotjs: 'nodedotjs',
    git: 'git',
    github: 'github',
    mongodb: 'mongodb',
    mongo: 'mongodb',
    mysql: 'mysql',
    postgresql: 'postgresql',
    postgres: 'postgresql',
    vscode: 'visualstudiocode',
    visualstudiocode: 'visualstudiocode',
    code: 'visualstudiocode',
    instagram: 'instagram',
    linkedin: 'linkedin',
    gmail: 'gmail',
    email: 'gmail'
  };

  const targetSlug = slugMap[slug] || slug;

  const allEntries = Object.values(simpleIcons);
  const foundBySlug = allEntries.find(
    (item) => item && typeof item === 'object' && item.slug === targetSlug && item.path
  );
  if (foundBySlug) return foundBySlug;

  if (targetSlug === 'visualstudiocode') {
    return {
      slug: 'visualstudiocode',
      hex: '007ACC',
      path: VSCODE_FALLBACK_PATH
    };
  }

  return null;
}

function getBrandColor(icon, themeName, fallback) {
  if (!icon || !icon.hex) return fallback;
  const raw = icon.hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(raw)) return fallback;
  const r = parseInt(raw.slice(0, 2), 16) / 255;
  const g = parseInt(raw.slice(2, 4), 16) / 255;
  const b = parseInt(raw.slice(4, 6), 16) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  if (themeName === 'dark' && lum < 0.14) return '#93C5FD';
  if (themeName === 'light' && lum > 0.88) return '#0284C7';
  return `#${raw.toUpperCase()}`;
}

function renderFallbackLineIcon(x, y, size, color) {
  return `<g transform="translate(${x}, ${y})">
    <rect x="1" y="1" width="${size - 2}" height="${size - 2}" rx="4" fill="none" stroke="${color}" stroke-width="2"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${Math.max(2, size / 6)}" fill="none" stroke="${color}" stroke-width="2"/>
  </g>`;
}

const PIXEL_5X7 = {
  A: ['01110','10001','10001','11111','10001','10001','10001'],
  B: ['11110','10001','10001','11110','10001','10001','11110'],
  C: ['01111','10000','10000','10000','10000','10000','01111'],
  D: ['11110','10001','10001','10001','10001','10001','11110'],
  E: ['11111','10000','10000','11110','10000','10000','11111'],
  F: ['11111','10000','10000','11110','10000','10000','10000'],
  G: ['01111','10000','10000','10111','10001','10001','01111'],
  H: ['10001','10001','10001','11111','10001','10001','10001'],
  I: ['01110','00100','00100','00100','00100','00100','01110'],
  J: ['00111','00010','00010','00010','10010','10010','01100'],
  K: ['10001','10010','10100','11000','10100','10010','10001'],
  L: ['10000','10000','10000','10000','10000','10000','11111'],
  M: ['10001','11011','10101','10101','10001','10001','10001'],
  N: ['10001','11001','10101','10011','10001','10001','10001'],
  O: ['01110','10001','10001','10001','10001','10001','01110'],
  P: ['11110','10001','10001','11110','10000','10000','10000'],
  Q: ['01110','10001','10001','10001','10101','10010','01101'],
  R: ['11110','10001','10001','11110','10100','10010','10001'],
  S: ['01111','10000','10000','01110','00001','00001','11110'],
  T: ['11111','00100','00100','00100','00100','00100','00100'],
  U: ['10001','10001','10001','10001','10001','10001','01110'],
  V: ['10001','10001','10001','10001','10001','01010','00100'],
  W: ['10001','10001','10001','10101','10101','11011','10001'],
  X: ['10001','10001','01010','00100','01010','10001','10001'],
  Y: ['10001','10001','01010','00100','00100','00100','00100'],
  Z: ['11111','00001','00010','00100','01000','10000','11111'],
  ' ': ['000','000','000','000','000','000','000']
};

function wrapSvg(w, h, themeName, body, fontCss = '') {
  const t = THEMES[themeName];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <style>
    ${fontCss}
    text { font-family: ${FONT}; }
    @keyframes cycleSquare {
      0%     { opacity: 0; transform: scale(0.45); }
      14%    { opacity: 1; transform: scale(1.06); }
      20%,78%{ opacity: 1; transform: scale(1); }
      90%    { opacity: 0.15; transform: scale(0.75); }
      100%   { opacity: 0; transform: scale(0.45); }
    }
    @keyframes cycleRow {
      0%     { opacity: 0; transform: translateX(-6px); }
      14%    { opacity: 1; transform: translateX(0); }
      20%,78%{ opacity: 1; transform: translateX(0); }
      90%    { opacity: 0.1; transform: translateX(4px); }
      100%   { opacity: 0; transform: translateX(-6px); }
    }
    @keyframes sweepGlow {
      0%, 62% { opacity: 0.18; }
      70%     { opacity: 0.95; }
      78%, 100%{ opacity: 0.18; }
    }
    @keyframes flipTile {
      0%      { opacity: 0.1; transform: scaleX(0); }
      10%     { opacity: 1; transform: scaleX(1.08); }
      16%, 80%{ opacity: 1; transform: scaleX(1); }
      92%     { opacity: 0.15; transform: scaleX(0); }
      100%    { opacity: 0.1; transform: scaleX(0); }
    }
    @keyframes streakGlow {
      0%, 10%  { opacity: 0; }
      18%, 78% { opacity: 1; }
      90%, 100%{ opacity: 0; }
    }
    .sq-anim {
      transform-box: fill-box;
      transform-origin: center;
      animation: cycleSquare 12s ease-in-out infinite both;
    }
    .row-anim {
      transform-box: fill-box;
      transform-origin: center;
      animation: cycleRow 12s ease-in-out infinite both;
    }
    .sweep {
      animation: sweepGlow 12s ease-in-out infinite;
    }
    .flip-anim {
      transform-box: fill-box;
      transform-origin: center;
      animation: flipTile 12s ease-in-out infinite both;
    }
    .streak-anim {
      animation: streakGlow 14s ease-in-out infinite both;
    }
    @media (prefers-reduced-motion: reduce) {
      .sq-anim, .row-anim, .sweep, .flip-anim, .streak-anim {
        animation: none !important;
        opacity: 1 !important;
        transform: none !important;
      }
    }
  </style>
  <rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="16" fill="${t.bg}" stroke="${t.border}" stroke-width="2"/>
  ${body}
</svg>`;
}

const sampleTag = (x, y, t) =>
  isSample ? `<text x="${x}" y="${y}" font-size="11" fill="${t.sub}" text-anchor="end">Sample data</text>` : '';

// Carrega avatar.png (ou avatar.jpg) e gera grade 40x40 + máscara de fundo liso
let avatarCells = [];
for (const file of ['avatar.png', 'avatar.jpg']) {
  try {
    const { data: raw, info } = await sharp(path.join(__dirname, file))
      .resize(40, 40, { fit: 'cover', position: 'attention' })
      .raw()
      .toBuffer({ resolveWithObject: true });

    const channels = info.channels;
    const bgR = raw[0];
    const bgG = raw[1];
    const bgB = raw[2];
    const bgA = channels >= 4 ? raw[3] : 255;

    for (let i = 0; i < raw.length; i += channels) {
      const r = raw[i];
      const g = raw[i + 1];
      const b = raw[i + 2];
      const a = channels >= 4 ? raw[i + 3] : 255;
      const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      const distBg = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
      const isPlainBg = a < 30 || (bgA > 220 && distBg < 18);
      avatarCells.push({ lum, isPlainBg });
    }
    break;
  } catch {
    // tenta próximo arquivo
  }
}

if (avatarCells.length === 0) {
  avatarCells = Array.from({ length: 1600 }, (_, i) => ({
    lum: ((i * 37) % 100) / 100,
    isPlainBg: false
  }));
}

function renderHeader(themeName, fontCss) {
  const t = THEMES[themeName];
  let out = '';
  const size = 8, gap = 1, ox = 36, oy = 30;

  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      const cell = avatarCells[y * 40 + x];
      const delay = ((x + y) * 0.025).toFixed(2);
      if (cell.isPlainBg) {
        out += `<rect class="sq-anim" style="animation-delay:${delay}s" x="${ox + x * (size + gap)}" y="${oy + y * (size + gap)}" width="${size}" height="${size}" rx="2" fill="none" stroke="${t.border}" stroke-width="1"/>`;
      } else {
        const mapped = themeName === 'light' ? (1 - cell.lum) : cell.lum;
        const idx = Math.max(0, Math.min(6, Math.floor(mapped * 6.99)));
        out += `<rect class="sq-anim" style="animation-delay:${delay}s" x="${ox + x * (size + gap)}" y="${oy + y * (size + gap)}" width="${size}" height="${size}" rx="2" fill="${t.faceShades[idx]}"/>`;
      }
    }
  }

  const shortName = String(config.name || 'BRUNO').toUpperCase().slice(0, 8);
  const letters = shortName.split('');
  const px = 13, pg = 3, nx = 440, ny = 96;
  const totalCols = letters.reduce((acc, ch) => acc + (PIXEL_5X7[ch] || PIXEL_5X7[' '])[0].length + 1, 0);
  const totalRows = 7;

  for (let r = 0; r < totalRows; r++) {
    for (let c = 0; c < totalCols; c++) {
      const randLevel = (r * 13 + c * 7) % 3;
      const delay = ((c + r) * 0.025).toFixed(2);
      out += `<rect class="sq-anim" style="animation-delay:${delay}s" x="${nx + c * (px + pg)}" y="${ny + r * (px + pg)}" width="${px}" height="${px}" rx="3" fill="${t.sq[randLevel]}" opacity="0.16"/>`;
    }
  }

  let cx = 0;
  for (const ch of letters) {
    const g = PIXEL_5X7[ch] || PIXEL_5X7[' '];
    for (let r = 0; r < g.length; r++) {
      for (let c = 0; c < g[r].length; c++) {
        if (g[r][c] === '1') {
          const colIdx = cx + c;
          const delay = ((colIdx + r) * 0.025).toFixed(2);
          out += `<rect class="sq-anim" style="animation-delay:${delay}s" x="${nx + colIdx * (px + pg)}" y="${ny + r * (px + pg)}" width="${px}" height="${px}" rx="3" fill="${t.sq[4]}"/>`;
        }
      }
    }
    cx += g[0].length + 1;
  }

  return wrapSvg(1280, 420, themeName, `
    ${out}
    <text x="440" y="268" font-size="25" font-weight="700" fill="${t.text}">${esc(config.role)}</text>
    <text x="440" y="302" font-size="18" fill="${t.sub}">${esc(config.location)}  ·  @${esc(config.username)}</text>
    ${sampleTag(1248, 36, t)}
  `, fontCss);
}

function renderAbout(themeName, fontCss) {
  const t = THEMES[themeName];
  const items = (config.about || []).slice(0, 4);
  const h = 76 + items.length * 48;
  let rows = '';
  items.forEach((item, i) => {
    const y = 84 + i * 48;
    const hash = shortHash(`${item.message}-${item.date}`);
    const delay = (i * 0.25).toFixed(2);
    const isHead = i === 0;
    if (i < items.length - 1) {
      rows += `<line class="row-anim" style="animation-delay:${delay}s" x1="48" y1="${y + 8}" x2="48" y2="${y + 42}" stroke="${t.sq[3]}" stroke-width="2.5"/>`;
    }
    rows += `<g class="row-anim" style="animation-delay:${delay}s">
      <circle cx="48" cy="${y}" r="6" fill="${isHead ? t.sq[4] : t.sq[3]}"/>
      <text x="74" y="${y + 5}" font-size="15" font-weight="700" fill="${t.sq[4]}">${hash}</text>
      <text x="160" y="${y + 5}" font-size="15" fill="${t.text}">${esc(item.message)}${isHead ? ' (HEAD -&gt; main)' : ''}</text>
      <text x="1244" y="${y + 5}" font-size="13" fill="${t.sub}" text-anchor="end">${esc(item.date)}</text>
    </g>`;
  });
  return wrapSvg(1280, h, themeName, `<text x="36" y="42" font-size="14" font-weight="700" fill="${t.sub}">$ git log --graph --oneline</text>${rows}`, fontCss);
}

function renderStack(themeName, fontCss) {
  const t = THEMES[themeName];
  const items = (config.stack || []).slice(0, 16);
  const cols = 8;
  const rowsCount = Math.max(1, Math.ceil(items.length / cols));
  const h = 74 + rowsCount * 112;
  const tileW = 142, tileH = 92, gx = 10, gy = 14, sx = 36, sy = 56;
  let tiles = '';
  items.forEach((name, i) => {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const x = sx + c * (tileW + gx);
    const y = sy + r * (tileH + gy);
    const icon = findIcon(name);
    const isVscode =
      String(name).toLowerCase().replace(/[^a-z0-9]/g, '').includes('vscode') ||
      String(name).toLowerCase().includes('visual studio code');
    const iconColor = isVscode
      ? (themeName === 'dark' ? '#38BDF8' : '#007ACC')
      : getBrandColor(icon, themeName, t.sq[4]);
    const delay = (0.4 + i * 0.16).toFixed(2);
    tiles += `<g class="flip-anim" style="animation-delay:${delay}s">
      <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="10" fill="${t.sq[0]}" stroke="${t.border}"/>
      ${icon
        ? `<g transform="translate(${x + tileW / 2 - 14}, ${y + (isVscode ? 16 : 18)}) scale(1.16)"><path d="${icon.path}" fill="${iconColor}"/></g>`
        : renderFallbackLineIcon(x + tileW / 2 - 14, y + 18, 28, iconColor)}
      <text x="${x + tileW / 2}" y="${y + 72}" font-size="13" fill="${t.text}" text-anchor="middle">${esc(name)}</text>
    </g>`;
  });
  return wrapSvg(1280, h, themeName, `<text x="36" y="38" font-size="14" font-weight="700" fill="${t.sub}">STACK</text>${tiles}`, fontCss);
}

function renderStats(themeName, fontCss) {
  const t = THEMES[themeName];
  const items = [
    ['Commits', data.stats.commits],
    ['PRs', data.stats.prs],
    ['Issues', data.stats.issues],
    ['Stars', data.stats.stars],
    ['Repos', data.stats.repos]
  ];
  const maxLog = Math.max(1, ...items.map(([, v]) => Math.log10((Number(v) || 0) + 1)));
  let body = `<text x="30" y="38" font-size="14" font-weight="700" fill="${t.sub}">STATS</text>${sampleTag(600, 38, t)}`;
  items.forEach(([label, val], i) => {
    const num = Number(val) || 0;
    const x = 58 + i * 112;
    const blocks = Math.max(1, Math.round((Math.log10(num + 1) / maxLog) * 8));
    for (let b = 0; b < blocks; b++) {
      const y = 216 - b * 18;
      const delay = (i * 0.12 + b * 0.05).toFixed(2);
      body += `<rect class="sq-anim" style="animation-delay:${delay}s" x="${x}" y="${y}" width="54" height="14" rx="3" fill="${t.sq[Math.min(4, 1 + Math.floor(b / 2))]}"/>`;
    }
    body += `<text x="${x + 27}" y="${206 - blocks * 18}" font-size="16" font-weight="700" fill="${t.text}" text-anchor="middle">${num}</text>`;
    body += `<text x="${x + 27}" y="252" font-size="13" fill="${t.sub}" text-anchor="middle">${label}</text>`;
  });
  return wrapSvg(630, 280, themeName, body, fontCss);
}

function getLangColor(lang, idx, t) {
  return lang.color || LANG_COLORS[lang.name] || t.sq[1 + (idx % 4)];
}

function renderLanguages(themeName, fontCss) {
  const t = THEMES[themeName];
  const langs = (data.languages || []).slice(0, 6);
  const cells = [];
  langs.forEach((l, i) => {
    const color = getLangColor(l, i, t);
    for (let k = 0; k < l.pct && cells.length < 100; k++) cells.push(color);
  });
  while (cells.length < 100) cells.push(t.sq[0]);

  let grid = '';
  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const delay = (i * 0.015).toFixed(2);
    grid += `<rect class="sq-anim" style="animation-delay:${delay}s" x="${30 + c * 20}" y="${60 + r * 20}" width="16" height="16" rx="3" fill="${cells[i]}"/>`;
  }

  let legend = '';
  langs.forEach((l, i) => {
    const color = getLangColor(l, i, t);
    const y = 76 + i * 32;
    legend += `<rect x="260" y="${y - 11}" width="12" height="12" rx="3" fill="${color}"/>
      <text x="282" y="${y}" font-size="15" fill="${t.text}">${esc(l.name)}</text>
      <text x="596" y="${y}" font-size="15" font-weight="700" fill="${t.sub}" text-anchor="end">${l.pct}%</text>`;
  });

  return wrapSvg(630, 280, themeName, `<text x="30" y="38" font-size="14" font-weight="700" fill="${t.sub}">LANGUAGES</text>${sampleTag(600, 38, t)}${grid}${legend}`, fontCss);
}

function renderStreak(themeName, fontCss) {
  const t = THEMES[themeName];
  const days = (data.streak?.days || []).slice(-364);

  let bestLen = 0;
  let bestStart = -1;
  let bestEnd = -1;
  let curLen = 0;
  let curStart = 0;

  for (let i = 0; i < days.length; i++) {
    if ((days[i].contributionCount || 0) > 0) {
      if (curLen === 0) curStart = i;
      curLen += 1;
      if (curLen >= bestLen) {
        bestLen = curLen;
        bestStart = curStart;
        bestEnd = i;
      }
    } else {
      curLen = 0;
    }
  }

  let graph = '';
  let streakHighlights = '';
  let streakStep = 0;

  days.forEach((d, i) => {
    const col = Math.floor(i / 7);
    const row = i % 7;
    const x = 36 + col * 16;
    const y = 64 + row * 16;
    const c = d.contributionCount || 0;
    const lvl = c === 0 ? 0 : c < 3 ? 1 : c < 6 ? 2 : c < 10 ? 3 : 4;
    const delay = (col * 0.012 + row * 0.01).toFixed(2);

    graph += `<rect class="sq-anim" style="animation-delay:${delay}s" x="${x}" y="${y}" width="13" height="13" rx="2" fill="${t.sq[lvl]}"/>`;

    const inLongestStreak = bestLen > 0 && i >= bestStart && i <= bestEnd;
    if (inLongestStreak) {
      const stepDelay = (1.2 + streakStep * 0.28).toFixed(2);
      streakStep += 1;
      streakHighlights += `<rect class="streak-anim" style="animation-delay:${stepDelay}s" x="${x}" y="${y}" width="13" height="13" rx="2" fill="${t.sq[4]}" stroke="${themeName === 'dark' ? '#E6F4FF' : '#0C1E2E'}" stroke-width="1.2"/>`;
    }
  });

  const periodLabel = data.streak?.longestStart && data.streak?.longestEnd
    ? `${data.streak.longestStart} -> ${data.streak.longestEnd}`
    : 'ano atual';

  const stats = `
    <text x="900" y="84" font-size="12" fill="${t.sub}">TOTAL CONTRIBUTIONS</text>
    <text x="900" y="114" font-size="28" font-weight="700" fill="${t.text}">${data.streak?.total ?? 0}</text>
    <text x="1090" y="84" font-size="12" fill="${t.sub}">CURRENT STREAK</text>
    <text x="1090" y="114" font-size="28" font-weight="700" fill="${t.sq[4]}">${data.streak?.current ?? 0}d</text>
    <text x="900" y="148" font-size="13" fill="${t.sub}">LONGEST: <tspan fill="${t.text}" font-weight="700">${data.streak?.longest ?? 0} dias</tspan></text>
    <text x="900" y="170" font-size="11.5" fill="${t.sub}">${esc(periodLabel)}</text>
  `;

  return wrapSvg(
    1280,
    204,
    themeName,
    `<text x="36" y="40" font-size="14" font-weight="700" fill="${t.sub}">CONTRIBUTIONS &amp; STREAK</text>${sampleTag(1244, 40, t)}${graph}${streakHighlights}${stats}`,
    fontCss
  );
}

function renderLink(link, themeName, fontCss) {
  const t = THEMES[themeName];
  const icon = findIcon(link.icon);
  const iconColor = getBrandColor(icon, themeName, t.sq[4]);
  return wrapSvg(300, 74, themeName, `
    ${icon
      ? `<g transform="translate(28, 25) scale(1)"><path d="${icon.path}" fill="${iconColor}"/></g>`
      : renderFallbackLineIcon(28, 25, 24, iconColor)}
    <text x="68" y="43" font-size="18" font-weight="700" fill="${t.text}">${esc(link.label)}</text>
  `, fontCss);
}

function renderFooter(themeName, fontCss) {
  const t = THEMES[themeName];
  let bar = '';
  for (let i = 0; i < 20; i++) {
    bar += `<rect class="sq-anim" style="animation-delay:${(i * 0.05).toFixed(2)}s" x="${290 + i * 18}" y="34" width="14" height="14" rx="3" fill="${t.sq[i < 16 ? 4 : 3]}"/>`;
  }
  return wrapSvg(1280, 82, themeName, `
    <text x="36" y="47" font-size="16" font-weight="700" fill="${t.text}">$ git push origin main</text>
    ${bar}
    <text x="1244" y="47" font-size="15" fill="${t.sub}" text-anchor="end">Everything up-to-date</text>
  `, fontCss);
}

const sampleText = [
  config.name, config.role, config.location, config.username,
  ...(config.about || []).flatMap((a) => [a.message, a.date]),
  ...(config.stack || []),
  ...(config.links || []).map((l) => l.label),
  'STATS LANGUAGES CONTRIBUTIONS STREAK git log graph oneline push origin main Everything up-to-date Sample data dias atual'
].join(' ');

const fontCss = await embedFontFace(sampleText);

await fs.mkdir(cardsDir, { recursive: true });
const links = (config.links || []).slice(0, 4);

for (const theme of ['light', 'dark']) {
  await fs.writeFile(path.join(cardsDir, `header-${theme}.svg`), renderHeader(theme, fontCss));
  await fs.writeFile(path.join(cardsDir, `about-${theme}.svg`), renderAbout(theme, fontCss));
  await fs.writeFile(path.join(cardsDir, `stack-${theme}.svg`), renderStack(theme, fontCss));
  await fs.writeFile(path.join(cardsDir, `stats-${theme}.svg`), renderStats(theme, fontCss));
  await fs.writeFile(path.join(cardsDir, `languages-${theme}.svg`), renderLanguages(theme, fontCss));
  await fs.writeFile(path.join(cardsDir, `streak-${theme}.svg`), renderStreak(theme, fontCss));
  await fs.writeFile(path.join(cardsDir, `footer-${theme}.svg`), renderFooter(theme, fontCss));

  for (let i = 0; i < links.length; i++) {
    await fs.writeFile(path.join(cardsDir, `link-${i + 1}-${theme}.svg`), renderLink(links[i], theme, fontCss));
  }
}

const pic = (name, alt, width) =>
  `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><img alt="${esc(alt)}" src="profile/cards/${name}-light.svg" width="${width}"></picture>`;

const linkRow = links.map((l, i) => `<a href="${l.url}">${pic(`link-${i + 1}`, l.label, '23%')}</a>`).join(' ');

const readme = `<div align="center">

${pic('header', `${config.name} — ${config.role}`, '100%')}

${pic('about', 'Sobre mim — git log', '100%')}

${pic('stack', 'Stack de tecnologias', '100%')}

${pic('stats', 'Estatísticas do GitHub', '49%')} ${pic('languages', 'Linguagens mais usadas', '49%')}

${pic('streak', 'Contribuições e sequência', '100%')}

${linkRow}

${pic('footer', 'Rodapé — git push origin main', '100%')}

</div>
`;

await fs.writeFile(path.join(rootDir, 'README.md'), readme);
console.log('Cards e README.md gerados com sucesso!');