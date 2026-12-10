// 傳說的「流金畫風」後製（三、7，編輯部自訂 12-08；社長 12-08 14:1x「像是有流蘇版的流金線條」、14:2x「我是指整個風格」）
// 原稿寫 "regal": "甲"|"乙"|"丙"（或 { "style": "甲", …微調 }）時，build.mjs 寫完各層與 manifest 之後呼叫這支；沒寫就不載入，輸出逐位不變。
//   甲：典藏各層（stack 裡除了 eyes）的銅版墨線（#291f17）全部換成流金漸層（深金→亮金，斜向流動的光帶），
//       一部分排線的線尾細細散開（兩三根細金絲），像流蘇。淡彩、罩染、眼睛照舊。
//   乙：甲＋另出一層 regalFrame.svg（四周一圈流金花飾、四角垂下金流蘇），疊在最上面。
//   丙：墨線照舊，只有外輪廓與亮處的細排線走金；另出一層 regalHalo.svg（身後一圈流金放射細線，線尾散成流蘇），墊在最底。
// 只認 build.mjs 的輸出格式（墨色常數、scale(.25) 群組、外輪廓 fill-opacity=".96"），不認種名、不認層名（eyes／lids 例外：瞳孔留黑）。
// 銅版頁（engraving）、速寫、剪影不改（最小讀法；社長看的是典藏疊層）。
import fs from 'node:fs';
import path from 'node:path';

const INK = '#291f17';
const { sin, cos, sqrt, abs, min, max, PI, atan2, round, hypot } = Math;
const TAU = 2 * PI;
const hash = (i, k = 0) => { const x = sin(i * 127.1 + k * 311.7 + 74.7) * 43758.5453; return x - Math.floor(x); };
const f1 = (x) => String(round(x * 10) / 10).replace(/^(-?)0\./, '$1.');

// 流金的色階：深金→亮金。白身體＋奶油紙上要看得見，所以大半落在深金；亮金只是一道窄光。
// #gold 異色身體本身是金的，線改成深銅金。
const STOPS = {
  base: [[0, '#2f1c04'], [0.3, '#644209'], [0.55, '#9a6e16'], [0.72, '#c99a2e'], [0.84, '#e8c25a'], [1, '#7a5212']],
  gold: [[0, '#2a1503'], [0.3, '#4a2a06'], [0.55, '#653a0a'], [0.72, '#86531a'], [0.84, '#a06a24'], [1, '#5a3208']],
};
const SKIP = new Set(['eyes', 'lids', 'shadow']); // 影子是投在地上的，不走金（12-08 15:5x）

export default async function regal({ R, OUT, manifest, written, write }) {
  const cfg = typeof R.regal === 'string' ? { style: R.regal } : { ...R.regal };
  const style = cfg.style;
  if (!['甲', '乙', '丙'].includes(style)) throw new Error(`regal：style 要是 甲／乙／丙，收到 ${JSON.stringify(R.regal)}`);
  const stats = { lines: 0, frayed: 0, gold: 0 };
  FRAGS = [...Object.values(manifest.shiny || {}), ...Object.values(manifest.forms || {})].map((v) => String(v).replace(/^#/, '')).filter(Boolean);
  for (const name of manifest.stack) {
    if (SKIP.has(name)) continue;
    const f = path.join(OUT, name + '.svg');
    if (!fs.existsSync(f)) continue;
    const s = fs.readFileSync(f, 'utf8');
    write(name + '.svg', style === '丙' ? accentLayer(s, name, cfg, stats) : goldLayer(s, name, cfg, stats));
  }
  if (style === '乙') add(manifest, write, 'regalFrame', frameSVG(cfg), 'top');
  if (style === '丙') add(manifest, write, 'regalHalo', haloSVG(manifest, cfg), 'bottom');
  manifest.regal = style;
  manifest.bytes = {};
  for (const [k, v] of Object.entries(written)) if (k !== 'manifest.json') manifest.bytes[k] = v;
  write('manifest.json', JSON.stringify(manifest, null, 1) + '\n');
  console.log(`regal ${style}：排線 ${stats.lines} 條，散尾 ${stats.frayed}，走金 ${stats.gold}`);
}

function add(manifest, write, name, svg, where) {
  write(name + '.svg', svg);
  for (const k of ['stack', 'order']) {
    const a = manifest[k].filter((n) => n !== name);
    manifest[k] = where === 'top' ? [...a, name] : [name, ...a];
  }
}

// ---------------------------------------------------------------- 漸層與樣式
function stopsCSS(p, key) { return STOPS[key].map((_, i) => `--${p}${i}:${STOPS[key][i][1]}`).join(';'); }
function inkDefs(p, cfg) {
  // userSpaceOnUse：各層同一套座標，光帶跨層連得起來。scale(.25) 群組裡的座標是 4 倍，另一份 q。
  const a = (cfg.angle ?? 52) * PI / 180, per = cfg.period ?? 230;
  const x2 = f1(cos(a) * per), y2 = f1(sin(a) * per);
  const st = STOPS.base.map(([o], i) => `<stop offset="${o}" style="stop-color:var(--${p}${i})"/>`).join('');
  return `<linearGradient id="${p}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${x2}" y2="${y2}" spreadMethod="reflect">${st}</linearGradient>`
    + `<linearGradient id="${p}q" href="#${p}" xlink:href="#${p}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${f1(x2 * 4)}" y2="${f1(y2 * 4)}" spreadMethod="reflect"/>`;
}
// 這一層原本沒有異色標記（build.mjs 只在用到會換色的鍵時才寫；例：lumen 的 halo 光色四套都一樣），
//   注入 #gold:target 規則後要補上各片段的 <g id="…"/>，不然 #gold 換不了色、verify 第 8 項也抓不到片段（三、8 補件 12-08）。原本就有的層不動。
let FRAGS = [];
function inject(s, p, cfg) {
  const css = `:root{${stopsCSS(p, 'base')}}#gold:target~*{${stopsCSS(p, 'gold')}}`;
  if (s.includes('</style>')) s = s.replace('</style>', css + '</style>');
  else s = s.replace(/(<svg[^>]*>)/, `$1<style>${css}</style>`);
  const lack = FRAGS.filter((n) => !s.includes(`<g id="${n}"/>`));
  if (lack.length) s = s.replace('</style>', '</style>' + lack.map((n) => `<g id="${n}"/>`).join(''));
  if (s.includes('<defs>')) return s.replace('<defs>', '<defs>' + inkDefs(p, cfg));
  return s.replace(/(<\/style>(?:<g id="[^"]*"\/>)*)/, `$1<defs>${inkDefs(p, cfg)}</defs>`);
}
const pre = (name) => 'rk' + name.replace(/[^A-Za-z0-9]/g, '');

// ---------------------------------------------------------------- 排線解析
// build.mjs 的排線＝漸細線的外形多邊形，一條一個子路徑：M x y l dx dy … z（整數、scale(.25) 的 4 倍座標）
function parseSub(sp) {
  const m = /^M(-?[\d.]+)[ ,]?(-?[\d.]+)l([^a-zA-Z]*)z?$/.exec(sp);
  if (!m) return null;
  const nums = (m[3].match(/-?\d*\.?\d+/g) || []).map(Number);
  let x = +m[1], y = +m[2];
  const pts = [[x, y]];
  for (let i = 0; i + 1 < nums.length; i += 2) { x += nums[i]; y += nums[i + 1]; pts.push([x, y]); }
  return pts;
}
function lineInfo(pts) {
  let per = 0, area = 0, far = 0, fi = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    per += hypot(b[0] - a[0], b[1] - a[1]);
    area += a[0] * b[1] - b[0] * a[1];
    const d = hypot(a[0] - pts[0][0], a[1] - pts[0][1]);
    if (d > far) { far = d; fi = i; }
  }
  const len = per / 2 / 4; // 畫面 px
  return { len, w: abs(area) / 2 / 16 / max(len, 0.1), tip: fi, far: far / 4 };
}
const splitSubs = (d) => d.split(/(?=M)/);

// 線尾散開：從線尾往回一點的地方分出兩三根細金絲，朝線的方向散開。Q 座標。
function frayHairs(pts, info, i, cfg) {
  const t = pts[info.tip], k = max(0, info.tip - 3), b = pts[k];
  let dx = t[0] - b[0], dy = t[1] - b[1]; const dl = hypot(dx, dy);
  if (dl < 1) return '';
  dx /= dl; dy /= dl;
  const hl = min(max(info.len * (cfg.frayLen ?? 0.4), 3), cfg.frayMax ?? 14) * 4 * (0.8 + 0.4 * hash(i, 3));
  const back = hl * 0.35;
  const sx = round(t[0] - dx * back), sy = round(t[1] - dy * back);
  const n = hash(i, 5) < 0.5 ? 2 : 3;
  const spread = (cfg.fraySpread ?? 10) * PI / 180;
  let s = `M${sx} ${sy}`, cx = 0, cy = 0;
  for (let j = 0; j < n; j++) {
    const a = (n === 2 ? (j ? 1 : -1) * 0.6 : (j - 1)) * spread * (0.8 + 0.4 * hash(i, 7 + j));
    const L = hl * (j === 1 && n === 3 ? 1.15 : 0.9 + 0.2 * hash(i, 11 + j));
    const ex = round(dx * cos(a) * L - dy * sin(a) * L), ey = round(dx * sin(a) * L + dy * cos(a) * L);
    if (j) s += `m${-cx} ${-cy}`;
    s += `l${ex} ${ey}`; cx = ex; cy = ey;
  }
  return s.replace(/ -/g, '-');
}

// ---------------------------------------------------------------- 甲／乙：整隻墨線換成流金
function goldLayer(s, name, cfg, stats) {
  const p = pre(name);
  s = inject(s, p, cfg);
  let li = 0;
  s = s.replace(/<g transform="scale\(\.25\)">(.*?)<\/g>/gs, (all, inner) => {
    let out = inner.replace(/<path d="([^"]*)" fill="#291f17"( fill-opacity="[^"]*")?\/>/g, (pa, d, op) => {
      let hairs = '';
      if (op !== ' fill-opacity=".96"') { // 外輪廓（.96）不散尾：一圈長線，尾巴在接縫上
        for (const sp of splitSubs(d)) {
          const pts = parseSub(sp); if (!pts || pts.length < 4) continue;
          const info = lineInfo(pts); stats.lines++; li++;
          if (info.len < (cfg.frayMin ?? 22) || info.len > 150 || hash(li, 1) > (cfg.frayRate ?? 0.8)) continue;
          hairs += frayHairs(pts, info, li, cfg); stats.frayed++;
        }
      }
      // 外輪廓另加一道金邊（1.5 px），手機大小也看得出金框
      const edge = op === ' fill-opacity=".96"' ? ` stroke="url(#${p}q)" stroke-width="${cfg.edgeW ?? 6}"` : '';
      return `<path d="${d}" fill="url(#${p}q)"${op || ''}${edge}/>`
        + (hairs ? `<path d="${hairs}" stroke="url(#${p}q)" stroke-width="${cfg.frayW ?? 2.2}" stroke-opacity=".85" stroke-linecap="round" fill="none"/>` : '');
    });
    out = out.replace(/(fill|stroke)="#291f17"/g, `$1="url(#${p}q)"`);
    return `<g transform="scale(.25)">${out}</g>`;
  });
  s = s.replace(/(fill|stroke)="#291f17"/g, `$1="url(#${p})"`);
  return s;
}

// ---------------------------------------------------------------- 丙：墨線照舊，外輪廓與亮處細排線走金
function accentLayer(s, name, cfg, stats) {
  const p = pre(name);
  s = inject(s, p, cfg);
  // 亮處的排線比較細：這一層排線平均寬由細到粗排，最細的 goldShare（預設六成）走金。照比例挑，不寫死寬度，換身體也成立。
  const ws = [];
  for (const m of s.matchAll(/<path d="([^"]*)" fill="#291f17"( fill-opacity="[^"]*")?\/>/g)) {
    if (m[2] === ' fill-opacity=".96"') continue;
    for (const sp of splitSubs(m[1])) { const pts = parseSub(sp); if (pts && pts.length >= 4) ws.push(lineInfo(pts).w); }
  }
  ws.sort((a, b) => a - b);
  const thin = cfg.thin ?? (ws.length ? ws[Math.min(ws.length - 1, Math.floor(ws.length * (cfg.goldShare ?? 0.6)))] : 0);
  s = s.replace(/<g transform="scale\(\.25\)">(.*?)<\/g>/gs, (all, inner) => {
    const out = inner.replace(/<path d="([^"]*)" fill="#291f17"( fill-opacity="[^"]*")?\/>/g, (pa, d, op) => {
      if (op === ' fill-opacity=".96"') { stats.gold++; return `<path d="${d}" fill="url(#${p}q)"${op} stroke="url(#${p}q)" stroke-width="${cfg.edgeW ?? 6}"/>`; }
      let ink = '', gold = '';
      for (const sp of splitSubs(d)) {
        const pts = parseSub(sp);
        if (!pts || pts.length < 4) { ink += sp; continue; }
        const info = lineInfo(pts); stats.lines++;
        if (info.w <= thin) { gold += sp; stats.gold++; } else ink += sp;
      }
      return (ink ? `<path d="${ink}" fill="#291f17"${op || ''}/>` : '') + (gold ? `<path d="${gold}" fill="url(#${p}q)"${op || ''}/>` : '');
    });
    return `<g transform="scale(.25)">${out}</g>`;
  });
  return s;
}

// ---------------------------------------------------------------- 共用：金的漸層（新層用，固定色）
function goldGrad(id, x1, y1, x2, y2, key = 'base') {
  const st = key === 'deep' ? [[0, '#3a2205'], [0.45, '#5e3d0b'], [0.75, '#8a6116'], [1, '#4a2e07']] : STOPS.base;
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" spreadMethod="reflect">`
    + st.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('') + '</linearGradient>';
}
const svgOpen = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 1200 900" width="1200" height="900">';

// 流蘇：掛繩＋結（金珠）＋頸箍＋一束往下散的細金絲（亮、暗金相間，絲尾略彎）。(x,y)＝掛點，h＝總長。
function tassel(x, y, h, seed) {
  const cord = h * 0.14, kr = h * 0.07, skirtTop = y + cord + kr * 2.1, skirtH = h - (skirtTop - y);
  let s = `<path d="M${f1(x)} ${f1(y)}v${f1(cord)}" stroke="url(#rgD)" stroke-width="2.2" fill="none"/>`;
  s += `<circle cx="${f1(x)}" cy="${f1(y + cord + kr)}" r="${f1(kr)}" fill="url(#rgF)" stroke="url(#rgD)" stroke-width="1"/>`;
  s += `<circle cx="${f1(x - kr * 0.3)}" cy="${f1(y + cord + kr * 0.7)}" r="${f1(kr * 0.3)}" fill="#fff4cf" fill-opacity=".75"/>`;
  let a = '', b = '';
  const n = 23;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1) - 0.5, x0 = x + u * kr * 1.6;
    const L = skirtH * (0.88 + 0.12 * hash(seed + i, 2)) * (1 - 0.1 * abs(u) * 2);
    const ex = u * kr * 3.6 + (hash(seed + i, 4) - 0.5) * 3, wave = (hash(seed + i, 6) - 0.5) * 7;
    const d = `M${f1(x0)} ${f1(skirtTop)}q${f1(ex * 0.3 + wave)} ${f1(L * 0.55)} ${f1(ex)} ${f1(L)}`;
    if (i % 3 === 1) b += d; else a += d;
  }
  s += `<path d="${a}" stroke="url(#rgF)" stroke-width="1.15" stroke-linecap="round" fill="none"/>`;
  s += `<path d="${b}" stroke="url(#rgD)" stroke-width=".9" stroke-linecap="round" fill="none"/>`;
  s += `<path d="M${f1(x - kr * 0.95)} ${f1(skirtTop)}h${f1(kr * 1.9)}" stroke="url(#rgD)" stroke-width="${f1(kr * 0.6)}" stroke-linecap="round"/>`;
  s += `<path d="M${f1(x - kr * 0.85)} ${f1(skirtTop + skirtH * 0.2)}h${f1(kr * 1.7)}" stroke="url(#rgD)" stroke-width="1.6" stroke-linecap="round"/>`;
  return s;
}

// ---------------------------------------------------------------- 乙：流金花飾框＋四角流蘇（viewBox 1200×900，不看身體 bbox）
function frameSVG(cfg) {
  const W = 1200, H = 900, o = cfg.frameOut ?? 12, i = cfg.frameIn ?? 44, mid = (o + i) / 2, band = i - o;
  const defs = goldGrad('rgF', -70, -90, 90, 120) + goldGrad('rgD', 0, 0, 120, 160, 'deep')
    + '<radialGradient id="rgR" cx=".38" cy=".34" r=".75"><stop offset="0" stop-color="#fff4cf"/><stop offset=".35" stop-color="#e2bb58"/><stop offset=".75" stop-color="#a8781e"/><stop offset="1" stop-color="#6e4a0e"/></radialGradient>';
  let s = '';
  // 金箔帶（外框到內框之間），外緣、內緣深金線，外緣內側一道亮線像斜面
  s += `<path d="M${o} ${o}H${W - o}V${H - o}H${o}zM${i} ${i}V${H - i}H${W - i}V${i}z" fill="url(#rgF)" fill-opacity="${cfg.bandA ?? 0.55}"/>`;
  s += `<rect x="${o}" y="${o}" width="${W - 2 * o}" height="${H - 2 * o}" fill="none" stroke="url(#rgD)" stroke-width="2.6"/>`;
  s += `<rect x="${o + 3.5}" y="${o + 3.5}" width="${W - 2 * o - 7}" height="${H - 2 * o - 7}" fill="none" stroke="#fff4cf" stroke-opacity=".7" stroke-width=".9"/>`;
  s += `<rect x="${i}" y="${i}" width="${W - 2 * i}" height="${H - 2 * i}" fill="none" stroke="url(#rgD)" stroke-width="1.8"/>`;
  s += `<rect x="${i + 4}" y="${i + 4}" width="${W - 2 * i - 8}" height="${H - 2 * i - 8}" fill="none" stroke="url(#rgF)" stroke-width=".8"/>`;
  // 帶子裡的卷草：一條起伏的莖，每個起伏捲一個渦、渦旁一片葉
  const amp = band * 0.18, step = cfg.vineStep ?? 48;
  let vine = '', curl = '';
  const run = (x0, y0, ux, uy, len) => {
    const nx = -uy, ny = ux, n = max(2, round(len / step)), st = len / n;
    let d = `M${f1(x0)} ${f1(y0)}`;
    for (let k = 0; k < n; k++) {
      const sg = k % 2 ? -1 : 1;
      const mx = x0 + ux * st * (k + 0.5), my = y0 + uy * st * (k + 0.5);
      d += `Q${f1(mx + nx * amp * 2 * sg)} ${f1(my + ny * amp * 2 * sg)} ${f1(x0 + ux * st * (k + 1))} ${f1(y0 + uy * st * (k + 1))}`;
      // 渦：從莖的峰往前、往莖的另一側捲成一個 C 再收一小圈
      const px = mx + nx * amp * sg, py = my + ny * amp * sg, r = band * 0.22, sw = sg > 0 ? 0 : 1;
      curl += `M${f1(px)} ${f1(py)}a${f1(r)} ${f1(r)} 0 1 ${sw} ${f1(ux * r * 1.2 - nx * sg * r * 1.1)} ${f1(uy * r * 1.2 - ny * sg * r * 1.1)}`;
      curl += `a${f1(r * 0.42)} ${f1(r * 0.42)} 0 1 ${sw} ${f1(-ux * r * 0.45 + nx * sg * r * 0.3)} ${f1(-uy * r * 0.45 + ny * sg * r * 0.3)}`;
      // 葉：峰的後方一片尖葉
      const lx = px - ux * r * 0.9, ly = py - uy * r * 0.9;
      curl += `M${f1(lx)} ${f1(ly)}q${f1(-ux * r * 0.6 + nx * sg * r * 0.7)} ${f1(-uy * r * 0.6 + ny * sg * r * 0.7)} ${f1(-ux * r * 1.7 + nx * sg * r * 0.2)} ${f1(-uy * r * 1.7 + ny * sg * r * 0.2)}`;
    }
    vine += d;
  };
  const cr = band * 0.78, c = mid + cr; // 角上的玫瑰飾
  run(c, mid, 1, 0, W - 2 * c);
  run(W - c, H - mid, -1, 0, W - 2 * c);
  run(mid, H - c, 0, -1, H - 2 * c);
  run(W - mid, c, 0, 1, H - 2 * c);
  s += `<path d="${vine}" stroke="url(#rgD)" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
  s += `<path d="${curl}" stroke="url(#rgD)" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
  // 四角：玫瑰飾（圓＋八瓣＋中心亮點）
  const ros = (x, y) => {
    let p = `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(cr)}" fill="url(#rgR)" stroke="url(#rgD)" stroke-width="2.2"/>`;
    let pet = '';
    for (let k = 0; k < 8; k++) {
      const a = k * TAU / 8 + PI / 8, r1 = cr * 0.84, r0 = cr * 0.2, w = cr * 0.24;
      const ax = x + cos(a) * r0, ay = y + sin(a) * r0, bx = x + cos(a) * r1, by = y + sin(a) * r1;
      pet += `M${f1(ax)} ${f1(ay)}Q${f1((ax + bx) / 2 - sin(a) * w)} ${f1((ay + by) / 2 + cos(a) * w)} ${f1(bx)} ${f1(by)}Q${f1((ax + bx) / 2 + sin(a) * w)} ${f1((ay + by) / 2 - cos(a) * w)} ${f1(ax)} ${f1(ay)}z`;
    }
    p += `<path d="${pet}" fill="none" stroke="url(#rgD)" stroke-width="1.3"/>`;
    p += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(cr * 0.2)}" fill="#fff4cf" stroke="url(#rgD)" stroke-width="1"/>`;
    return p;
  };
  for (const [x, y] of [[mid, mid], [W - mid, mid], [mid, H - mid], [W - mid, H - mid]]) s += ros(x, y);
  // 四角流蘇：上兩角掛在內框角下、下兩角用一段繩掛在側框靠下，都往下垂、不出內框
  const th = cfg.tasselH ?? 150, tx = i + 20, by = H - i - th - 8;
  s += tassel(tx, i, th, 10) + tassel(W - tx, i, th, 40) + tassel(tx, by, th, 70) + tassel(W - tx, by, th, 100);
  s += `<path d="M${i} ${by - 12}q10 0 ${tx - i} 12M${W - i} ${by - 12}q-10 0 ${i - tx} 12" stroke="url(#rgD)" stroke-width="2" fill="none"/>`;
  return `${svgOpen}<defs>${defs}</defs><g id="aregalFrame">${s}</g></svg>`;
}

// ---------------------------------------------------------------- 丙：身後的流金放射細線（以身體 bbox 中心為心），線尾散成一小束流蘇
function haloSVG(manifest, cfg) {
  const [x0, y0, x1, y1] = manifest.bbox;
  const cx = cfg.haloAt?.[0] ?? (x0 + x1) / 2, cy = cfg.haloAt?.[1] ?? (y0 + y1) / 2;
  const bw = x1 - x0, bh = y1 - y0;
  const r0 = min(bw, bh) * (cfg.haloIn ?? 0.14), r1 = max(bw, bh) * (cfg.haloOut ?? 0.5);
  const n = cfg.rays ?? 72;
  let ray = '', hair = '';
  for (let k = 0; k < n; k++) {
    const a = k * TAU / n + (hash(k, 1) - 0.5) * 0.03;
    const long = k % 2 === 0;
    let R = r1 * (long ? 1 : 0.7) * (0.9 + 0.14 * hash(k, 2));
    const ux = cos(a), uy = sin(a);
    const lim = min(ux > 0 ? (1180 - cx) / ux : ux < 0 ? (20 - cx) / ux : 1e9, uy > 0 ? (880 - cy) / uy : uy < 0 ? (20 - cy) / uy : 1e9);
    R = min(R, lim);
    if (R < r0 + 40) continue;
    const nx = -uy, ny = ux, w0 = long ? 2.6 : 1.8;
    const hl = (long ? 0.2 : 0.17) * R, fr = R - hl; // 最後一段散成絲
    const ax = cx + ux * r0, ay = cy + uy * r0, fx = cx + ux * fr, fy = cy + uy * fr, w1 = 0.9;
    ray += `M${f1(ax + nx * w0 / 2)} ${f1(ay + ny * w0 / 2)}L${f1(fx + nx * w1 / 2)} ${f1(fy + ny * w1 / 2)}L${f1(fx - nx * w1 / 2)} ${f1(fy - ny * w1 / 2)}L${f1(ax - nx * w0 / 2)} ${f1(ay - ny * w0 / 2)}z`;
    const m = long ? 5 : 4;
    for (let j = 0; j < m; j++) {
      const u = j / (m - 1) - 0.5, sp = u * 0.12, L = hl * (0.85 + 0.25 * hash(k, 5 + j));
      const dx = (ux * cos(sp) - uy * sin(sp)) * L, dy = (ux * sin(sp) + uy * cos(sp)) * L;
      const wv = (hash(k, 9 + j) - 0.5) * 5;
      hair += `M${f1(fx + nx * u * 1.2)} ${f1(fy + ny * u * 1.2)}q${f1(dx * 0.5 + nx * wv)} ${f1(dy * 0.5 + ny * wv)} ${f1(dx)} ${f1(dy)}`;
    }
  }
  const defs = `<radialGradient id="rgH" gradientUnits="userSpaceOnUse" cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(r1)}">`
    + `<stop offset="0" stop-color="#f3d98c"/><stop offset=".35" stop-color="#d9ab45"/><stop offset=".7" stop-color="#a8741f" stop-opacity=".85"/><stop offset="1" stop-color="#7a5212" stop-opacity=".45"/></radialGradient>`;
  return `${svgOpen}<defs>${defs}</defs><g id="aregalHalo" opacity="${cfg.haloA ?? 0.9}"><path d="${ray}" fill="url(#rgH)"/><path d="${hair}" stroke="url(#rgH)" stroke-width=".7" stroke-linecap="round" fill="none"/></g></svg>`;
}
