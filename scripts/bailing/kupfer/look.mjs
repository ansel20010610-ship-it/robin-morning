#!/usr/bin/env bun
// 一鍵看圖（三、7 共用部位，編輯部自訂 12-08）：產生 → 用 Chrome headless 截三張原尺寸 PNG（不拼成一張）
//   1. <名>_整隻.png   1200×900，典藏（manifest.stack 那幾層疊起來）放在紙色底上
//   2. <名>_頭部2x.png 1200×900，以近側眼（manifest.eye）為中心放大 2 倍
//   3. <名>_402寬.png  402×874（iPhone 的 CSS 寬），圖寬 360 px，跟手機上實際大小一樣
// 用法：
//   ~/.bun/bin/bun scripts/bailing/kupfer/look.mjs <id 或 原稿.json> --out <暫存夾> [--frag moon|gold|blue|form-<鍵>] [--page engraving|sketch|silhouette|lids] [--no-build] [--name 檔名開頭]
//   - 一律 --out 到暫存夾：SVG 出到 <暫存夾>/svg/，PNG 出到 <暫存夾>/。不寫進工作樹（定稿才用 build.mjs 不帶 --out）。
//   - --frag：異色或形態（網址帶的 #，例如 --frag form-grey）。--page：改看單張頁面（銅版、速寫、剪影）或閉眼（lids：典藏把 eyes 換成 lids）。
//   - --no-build：不重產，只重截（同一個 --out 夾）。
//   - 看 WebKit 不用這支（一波畫完由一位 Sonnet 統一出）。
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ARGS = process.argv.slice(2);
const val = (k) => { const i = ARGS.indexOf(k); return i >= 0 ? ARGS[i + 1] : null; };
const VALUED = ['--out', '--frag', '--page', '--name'];
const ref = ARGS.find((a, i) => !a.startsWith('--') && !VALUED.includes(ARGS[i - 1]));
const outArg = val('--out');
if (!ref || !outArg) {
  console.error('用法：bun scripts/bailing/kupfer/look.mjs <id 或 原稿.json> --out <暫存夾> [--frag 片段] [--page engraving|sketch|silhouette|lids] [--no-build] [--name 檔名開頭]');
  process.exit(2);
}
const OUT = path.resolve(outArg), SVG = path.join(OUT, 'svg');
const frag = val('--frag'), page = val('--page');
const base = val('--name') || [path.basename(ref, '.json'), frag, page].filter(Boolean).join('_');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
fs.mkdirSync(SVG, { recursive: true });

if (!ARGS.includes('--no-build')) {
  const r = spawnSync(process.execPath, [path.join(HERE, 'build.mjs'), ref, '--out', SVG], { encoding: 'utf8' });
  process.stdout.write(r.stdout || '');
  if (r.status !== 0) { process.stderr.write(r.stderr || ''); console.error('產生失敗'); process.exit(1); }
}
const man = fs.existsSync(path.join(SVG, 'manifest.json')) ? JSON.parse(fs.readFileSync(path.join(SVG, 'manifest.json'), 'utf8')) : null;
const paper = (man && man.paper) || '#efe2c4';
const hash = frag ? '#' + frag : '';
const bust = '?v=' + Date.now(); // Chrome 會快取 SVG：每次換網址
let srcs;
if (page && page !== 'lids') srcs = [`svg/${page}.svg`];
else if (!man) srcs = ['svg/silhouette.svg'];
else srcs = man.stack.map((n) => `svg/${n === 'eyes' && page === 'lids' ? 'lids' : n}.svg`);
const imgs = (w) => srcs.map((s) => `<img src="${s}${bust}${hash}" style="position:absolute;left:0;top:0;width:${w}px">`).join('');
// 頭部 2x 的中心：近側眼；無眼的種（洞螈、水母）取頭那一層的外形框中心（head.svg 第一個 clipPath，就是頭的單元外形），
//   沒有頭那一層就取 manifest 的 pivots.head，再沒有就整隻的框中心（三、8，主線待補）
function headCenter() {
  if (!man) return [600, 450];
  if (man.eye) return man.eye;
  const hf = path.join(SVG, 'head.svg');
  if (man.order.includes('head') && fs.existsSync(hf)) {
    const mm = /<clipPath id="[^"]*"><path d="M([-\d. ]+?)l([^"z]*)z?"/.exec(fs.readFileSync(hf, 'utf8'));
    if (mm) {
      const num = (s) => (s.match(/-?\d*\.?\d+/g) || []).map(Number);
      let [x, y] = num(mm[1]); const d = num(mm[2]), b = [x, y, x, y];
      for (let i = 0; i + 1 < d.length; i += 2) { x += d[i]; y += d[i + 1]; b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); }
      return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
    }
  }
  if (man.pivots && man.pivots.head) return man.pivots.head;
  return man.bbox ? [(man.bbox[0] + man.bbox[2]) / 2, (man.bbox[1] + man.bbox[3]) / 2] : [600, 450];
}
const eye = headCenter();

const html = {
  整隻: { w: 1200, h: 900, body: `<div style="position:absolute;left:0;top:0;width:1200px;height:900px">${imgs(1200)}</div>` },
  頭部2x: { w: 1200, h: 900, body: `<div style="position:absolute;left:${600 - 2 * eye[0]}px;top:${450 - 2 * eye[1]}px;width:1200px;height:900px;transform:scale(2);transform-origin:0 0">${imgs(1200)}</div>` },
  '402寬': { w: 402, h: 874, body: `<div style="position:absolute;left:21px;top:250px;width:360px;height:270px">${imgs(360)}</div>` },
};
const prof = path.join(os.tmpdir(), `kupfer-look-chrome-${process.pid}`); // 每次一個設定夾：幾位畫師同時跑不撞鎖
process.on('exit', () => { try { fs.rmSync(prof, { recursive: true, force: true }); } catch {} });
for (const [k, o] of Object.entries(html)) {
  const hf = path.join(OUT, `_look_${k}.html`), png = path.join(OUT, `${base}_${k}.png`);
  fs.writeFileSync(hf, `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:${paper};overflow:hidden}</style><body>${o.body}</body>`);
  const r = spawnSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${prof}`, '--force-device-scale-factor=1',
    '--virtual-time-budget=4000', `--screenshot=${png}`, `--window-size=${o.w},${o.h}`, pathToFileURL(hf).href], { encoding: 'utf8' });
  if (r.status !== 0 || !fs.existsSync(png)) { process.stderr.write(r.stderr || ''); console.error('截圖失敗：' + k); process.exit(1); }
  console.log(png);
}
