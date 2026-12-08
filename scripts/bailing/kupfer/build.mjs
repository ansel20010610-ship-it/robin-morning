#!/usr/bin/env bun
// 百靈誌 甲 kupfer：銅版線刻＋手工淡彩＋描金 產生器（編輯部自訂）
// 用法：~/.bun/bin/bun scripts/bailing/kupfer/build.mjs <id | 原稿.json 路徑> [--out <輸出夾>] [--debug]
// 一種生靈＝一份原稿（同資料夾 <id>.json），產生器共用。
// 做法：原稿描述「立體的」生靈（中軸曲線＋各處截面半徑＋四肢＋眼睛＋花紋），
// 產生器用正投影把它看成斜上方側視，沿截面算排線、輪廓、點刻與淡彩，
// 再從同一份幾何派生 遭遇分層／剪影／速寫／銅版／典藏（疊分層）／異色與形態（分層帶 #片段）。
//
// 原稿必填：spine、radius、view、tone、palette。其餘都是有才畫：seams（沒有＝主幹一整個單元在 body 層）、limbs（toes 可省）、
//   eye（沒有＝無眼；eye.pupil＝'h' 橫橢圓／'round'／'v' 直縫／[橫,直]）、stripes、mouth、gular、nostril、parotoid、costal（有肋溝才有背中線，
//   dorsalGroove 可寫深度覆寫）、warts、pores、tailRings、crown（冠疣：進剪影，也進彩稿／銅版／速寫）、gilt（沒有＝不描金不熔金）。
//   layers（預設 shadow／tail／body／head／eyes／lids）、stack（預設 layers 去掉 lids）、pivots（數字＝主幹 s、[x,y]＝畫面、[x,y,z]＝世界）、
//   follow（預設 eyes／lids 跟 head）、shinies（片段 #<名>）、forms（片段 #form-<鍵>，鍵對 species.json 的 forms[].key；
//   異色與形態同時出現時頁面只帶異色那個 #，編輯部自訂）。
//   wet（濕亮程度 0 啞光～1 濕亮，數字或 {單元名／kind／"*": 值}，見 wetOf）、zones（底色分區，見 zonesOf）、
//   eye.ring（眼圈 { w, fill?, alpha?, onlyIn? }）。只在某些片段出現的東西寫 onlyIn:[片段名…]（單元、分區、眼圈都可以，見 inDefault）。
//   三、7 共用部位（都是有寫才開）：eye.far（'hide'／'clip' 遠側眼）、eye.glow（燈眼）、zones[].tone（分區改排線深淺）、stipple（點刻多寡，見 stipOf）、
//   單元 inner:true（身體裡面的東西）、kind hammer:false（外物不錘金箔）、ctx.kind(…, {shared:true})、單元可放 eyes／lids 層。
//   沒有 stripes、調色盤也沒有 stripe 鍵＝不出赤紋那一層。給畫師的總表：parts/README.md「參數表」。
//   三、8 核心（都是有寫才開）：caps（直立管端面，見 capPath）、扁片 marks／dots（見 flatMarks）、limbs[].before／after（腿的次序）、調色盤 inkLine（刻線墨色）。
//
// 部位掛鉤（給之後每條進化線的畫師：只寫自己的原稿和 parts/<名>.mjs，不改這支檔）：
//   原稿 "parts":[{"use":"<名>", …參數}] → 產生器載入 parts/<名>.mjs，呼叫預設匯出的函式 (ctx, 參數)。
//   函式在相機定之前跑：只建 3D 幾何（ctx.Tube），回 { units:[單元…], silhouette?:()=>[多邊形…], pivots?:{名:[x,y,z]} }。
//   單元＝{ layer（要在 layers 裡）, kind, t:Tube, u0?, u1?, kf?, after?/before?（核心單元名 tail／body／head／肢名／<肢名>Toe<i>），
//          fill?/alpha?（調色盤的鍵）, outline?, rampIn?/rampOut?, shadow?:false, silhouette?:false, wet?, zones?:[…], onlyIn?:[…] }。
//   薄東西（羽片、鰭）不用管，用 ctx.flat({…}) 做扁片單元（見「扁片」那段）。原稿 parts 那一項寫 onlyIn／wet／shadow／silhouette＝整個模組都照它。
//   之後的分層、四套顏色＋形態、剪影、速寫、銅版、遮擋、投影、manifest 都由這支檔照同一套流程出，模組不寫 SVG。
//   新的線法用 ctx.kind('<名>', { hatch:{ring,long?,diag?}, outw, stipple, blur, glow, gilt, leaf, fill, alpha, details(U) }) 登記（見 KINDS）。
//   ctx 裡有什麼：見下面「部位掛鉤」那段的 ctx；給畫師的說明在 parts/README.md，示範模組 parts/_demo_fin.mjs（管）、parts/_demo_flat.mjs（扁片）。
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WT = path.resolve(HERE, '../../..');
const ARGS = process.argv.slice(2);
const argVal = (k) => { const i = ARGS.indexOf(k); return i >= 0 ? ARGS[i + 1] : null; };
const ARG0 = ARGS.find((a, i) => !a.startsWith('--') && ARGS[i - 1] !== '--out') || 'molch2';
const DEBUG = ARGS.includes('--debug');

// ---------------------------------------------------------------- 原稿
function deepMerge(a, b) {
  if (Array.isArray(b) || typeof b !== 'object' || b === null) return b;
  const o = { ...(a || {}) };
  for (const k of Object.keys(b)) o[k] = (k in o) ? deepMerge(o[k], b[k]) : b[k];
  return o;
}
// 原稿：寫 id（找本資料夾的 <id>.json）或寫 .json 路徑（例如暫存夾的測試原稿）；extends 先找同資料夾、再找本資料夾。
// extends 的合併：物件逐鍵合併，陣列（limbs、radius、parts…）整個換掉，不逐項合併。
function recipeFile(ref, dir) {
  if (ref.endsWith('.json')) return path.resolve(dir || process.cwd(), ref);
  const local = dir && path.join(dir, ref + '.json');
  return local && fs.existsSync(local) ? local : path.join(HERE, ref + '.json');
}
function loadRecipe(ref, dir) {
  const file = recipeFile(ref, dir);
  let r = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (r.extends) { const base = loadRecipe(r.extends, path.dirname(file)); delete base.outputs; r = deepMerge(base, r); }
  return r;
}
const R = loadRecipe(ARG0);
const ID = ARG0.endsWith('.json') ? (R.id || path.basename(ARG0, '.json')) : ARG0;
const OUT = argVal('--out') ? path.resolve(argVal('--out')) : path.join(WT, 'assets/bailing/art/kupfer', ID);
fs.mkdirSync(OUT, { recursive: true });

// ---------------------------------------------------------------- 小工具
const { sin, cos, sqrt, abs, min, max, PI, atan2, pow, floor, ceil, round, hypot, exp } = Math;
const TAU = 2 * PI;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a); return l < 1e-12 ? [0, 0, 0] : [a[0] / l, a[1] / l, a[2] / l]; };
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const n2 = (a) => { const l = hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l]; };
const sub2 = (a, b) => [a[0] - b[0], a[1] - b[1]];
const Z = [0, 0, 1];

function hash(i, j = 0, s = 0) {
  let h = (Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263) + Math.imul(s | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function noise1(x, s = 0) { const i = floor(x), f = x - i, u = f * f * (3 - 2 * f); return mix(hash(i, 0, s), hash(i + 1, 0, s), u); }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function inPoly(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

// 單調三次插值（半徑表不會過衝）
function monotone(xs, ys) {
  const n = xs.length, d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const t = 3 / sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}
// 向心 Catmull-Rom
function catmull(pts, per = 28) {
  const P = [sub(mul(pts[0], 2), pts[1]), ...pts, sub(mul(pts[pts.length - 1], 2), pts[pts.length - 2])];
  const out = [];
  for (let i = 1; i < P.length - 2; i++) {
    const p0 = P[i - 1], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2];
    const t0 = 0, t1 = t0 + sqrt(len(sub(p1, p0))) + 1e-6, t2 = t1 + sqrt(len(sub(p2, p1))) + 1e-6, t3 = t2 + sqrt(len(sub(p3, p2))) + 1e-6;
    for (let j = 0; j < per; j++) {
      const t = t1 + (t2 - t1) * j / per;
      const A1 = add(mul(p0, (t1 - t) / (t1 - t0)), mul(p1, (t - t0) / (t1 - t0)));
      const A2 = add(mul(p1, (t2 - t) / (t2 - t1)), mul(p2, (t - t1) / (t2 - t1)));
      const A3 = add(mul(p2, (t3 - t) / (t3 - t2)), mul(p3, (t - t2) / (t3 - t2)));
      const B1 = add(mul(A1, (t2 - t) / (t2 - t0)), mul(A2, (t - t0) / (t2 - t0)));
      const B2 = add(mul(A2, (t3 - t) / (t3 - t1)), mul(A3, (t - t1) / (t3 - t1)));
      out.push(add(mul(B1, (t2 - t) / (t2 - t1)), mul(B2, (t - t1) / (t2 - t1))));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
function resample(dense, step) {
  const acc = [0];
  for (let i = 1; i < dense.length; i++) acc.push(acc[i - 1] + len(sub(dense[i], dense[i - 1])));
  const L = acc[acc.length - 1], n = max(2, round(L / step) + 1), du = L / (n - 1), C = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const u = i * du;
    while (j < dense.length - 2 && acc[j + 1] < u) j++;
    const t = clamp((u - acc[j]) / ((acc[j + 1] - acc[j]) || 1));
    C.push(lerp3(dense[j], dense[j + 1], t));
  }
  return { C, L, du, acc, dense };
}

// ---------------------------------------------------------------- 相機與光
const E = R.view.elev * PI / 180, se = sin(E), ce = cos(E);
const V = [0, -ce, se];                 // 朝向看的人
const LGT = norm(R.view.light);         // 朝向光（左、遠、上 → 畫面左上）
const HV = norm(add(LGT, V));
const H0 = 900;
const CAM = { k: 1, ox: 0, oy: 0 };
const K = () => CAM.k;
const P2 = (p) => [CAM.ox + CAM.k * p[0], CAM.oy + CAM.k * (H0 - (p[1] * se + p[2] * ce))];
const L2 = n2([LGT[0], -(LGT[1] * se + LGT[2] * ce)]); // 畫面上朝光的方向
const fromScreen = ([X, Y, z]) => [X, (H0 - Y - z * ce) / se, z];
const TONE = R.tone;

// ---------------------------------------------------------------- 管狀體
class Tube {
  constructor(o) {
    Object.assign(this, { belly: 1, bump: null, stripe: null, ao: null, albK: 1, wet: 1, cap: R.caps === true }, o); // cap：端面外形（見 capPath；三、8，原稿 caps:true 或模組的管自己寫） // wet：濕亮程度，畫每個單元前由核心設好（主幹三個單元共用一根管）
    const rsm = resample(catmull(o.pts, 30), o.step || 1);
    const { C, L, du } = rsm;
    this.C = C; this.L = L; this.du = du; this.n = C.length;
    if (DEBUG && o.name === 'main') {
      // 每個控制點在中軸上的 s（對半徑表用）
      const ss = o.pts.map((p) => { let best = 0, bd = 1e9; C.forEach((c, i) => { const d = len(sub(c, p)); if (d < bd) { bd = d; best = i; } }); return (best / (this.n - 1)).toFixed(3); });
      console.log('spine s:', ss.join(' '), ' L=', L.toFixed(0));
    }
    const T = [], Lat = [], Up = [];
    for (let i = 0; i < this.n; i++) T.push(norm(sub(C[min(this.n - 1, i + 1)], C[max(0, i - 1)])));
    for (let i = 0; i < this.n; i++) {
      let l;
      if (o.frame === 'z' || i === 0) {
        l = cross(Z, T[i]);
        if (len(l) < 0.2) l = cross([0, 1, 0], T[i]);
        l = norm(l);
      } else {
        const p = Lat[i - 1];
        l = norm(sub(p, mul(T[i], dot(p, T[i]))));
      }
      Lat.push(l); Up.push(cross(T[i], l));
    }
    // ---- 三、9 核心三件之一 square（12-08，R3 丙；窗 5 同意）：截面繞中軸轉 roll（弧度），方截面的面朝向用；沒寫＝照舊 ----
    if (o.roll) for (let i = 0; i < this.n; i++) {
      const c = cos(o.roll), sn = sin(o.roll), l = Lat[i], u = Up[i];
      Lat[i] = add(mul(l, c), mul(u, sn)); Up[i] = sub(mul(u, c), mul(l, sn));
    }
    this.T = T; this.Lat = Lat; this.Up = Up;
    const s = o.prof.map((r) => r[0]);
    const fa = monotone(s, o.prof.map((r) => r[1])), fb = monotone(s, o.prof.map((r) => r[2]));
    this.a = []; this.b = [];
    for (let i = 0; i < this.n; i++) { const t = i / (this.n - 1); this.a.push(max(0, fa(t) * (o.rs || 1))); this.b.push(max(0, fb(t) * (o.rs || 1))); }
    this.computeArcs();
  }
  fr(u) {
    const fi = clamp(u / this.du, 0, this.n - 1), i = min(this.n - 2, floor(fi)), t = fi - i;
    return {
      C: lerp3(this.C[i], this.C[i + 1], t), T: norm(lerp3(this.T[i], this.T[i + 1], t)),
      Lat: norm(lerp3(this.Lat[i], this.Lat[i + 1], t)), Up: norm(lerp3(this.Up[i], this.Up[i + 1], t)),
      a: mix(this.a[i], this.a[i + 1], t), b: mix(this.b[i], this.b[i + 1], t),
    };
  }
  S(u, th, k = 1) {
    const f = this.fr(u), c = cos(th), zb = c < 0 ? c * this.belly : c;
    if (this.sq) { // 三、9 square：sq＝超橢圓指數（2＝橢圓，7～12＝圓角方截面）；沿光線取半徑。模組的管寫 new ctx.Tube({…, sq, roll})
      const r = pow(pow(abs(sin(th)), this.sq) + pow(abs(c), this.sq), -1 / this.sq);
      return add(f.C, add(mul(f.Lat, k * f.a * sin(th) * r), mul(f.Up, k * f.b * zb * r)));
    }
    return add(f.C, add(mul(f.Lat, k * f.a * sin(th)), mul(f.Up, k * f.b * zb)));
  }
  Ng(u, th) {
    const e = max(0.6, this.du);
    const du = sub(this.S(min(this.L, u + e), th), this.S(max(0, u - e), th));
    const dt = sub(this.S(u, th + 0.012), this.S(u, th - 0.012));
    let n = cross(du, dt);
    if (len(n) < 1e-9) { const f = this.fr(u); return u < this.L / 2 ? mul(f.T, -1) : f.T; }
    n = norm(n);
    const f = this.fr(u), out = sub(this.S(u, th), f.C);
    if (len(out) > 1e-6 && dot(n, out) < 0) n = mul(n, -1);
    return n;
  }
  Nb(u, th) {
    let N = this.Ng(u, th);
    if (!this.bump) return N;
    const e = 1.2, et = 0.03;
    const hu = (this.bump(u + e, th) - this.bump(u - e, th)) / (2 * e);
    const ht = (this.bump(u, th + et) - this.bump(u, th - et)) / (2 * et);
    const f = this.fr(u);
    const dS = sub(this.S(u, th + 0.01), this.S(u, th - 0.01)), rho = max(0.5, len(dS) / 0.02);
    return norm(sub(N, add(mul(f.T, hu), mul(norm(dS), ht / rho))));
  }
  computeArcs() {
    const M = 120; this.arcs = new Array(this.n);
    for (let i = 0; i < this.n; i++) {
      const u = i * this.du, f = [];
      for (let j = 0; j < M; j++) f.push(dot(this.Ng(u, -PI + TAU * j / M), V));
      let s0 = -1; for (let j = 0; j < M; j++) if (f[j] <= 0) { s0 = j; break; }
      if (s0 < 0) { this.arcs[i] = [-PI, PI]; continue; }
      let best = null, rs = -1;
      for (let k = 1; k <= M; k++) {
        const jj = (s0 + k) % M;
        if (f[jj] > 0) { if (rs < 0) rs = k; }
        else if (rs >= 0) { if (!best || k - rs > best.len) best = { a: rs, b: k - 1, len: k - rs }; rs = -1; }
      }
      if (!best) { this.arcs[i] = null; continue; }
      const ja = s0 + best.a, jb = s0 + best.b;
      const fa0 = f[(ja - 1) % M], fa1 = f[ja % M], fb0 = f[jb % M], fb1 = f[(jb + 1) % M];
      const ta = -PI + TAU * ((ja - 1) + fa0 / (fa0 - fa1)) / M;
      const tb = -PI + TAU * (jb + fb0 / (fb0 - fb1)) / M;
      this.arcs[i] = [ta, tb];
    }
    let prev = null;
    for (let i = 0; i < this.n; i++) {
      const a = this.arcs[i]; if (!a) continue;
      if (prev) { const mid = (a[0] + a[1]) / 2, pm = (prev[0] + prev[1]) / 2; const sh = round((pm - mid) / TAU) * TAU; a[0] += sh; a[1] += sh; }
      prev = a;
    }
  }
  arcAt(u) { return this.arcs[clamp(round(u / this.du), 0, this.n - 1)]; }
  inArc(th, arc, m = 0) {
    if (!arc) return false;
    if (this.cap && arc[1] - arc[0] >= TAU - 1e-6) return true; // cap：整圈都看得到，沒有邊（不然斜排線、點刻在 ±π 那條縫留白）
    let t = (th - arc[0]) % TAU; if (t < 0) t += TAU;
    return t > m && t < arc[1] - arc[0] - m;
  }
  rho(u) { const f = this.fr(u); return (f.a + f.b) / 2; }
  // toneAt：底色分區寫了 tone 的（淺腹面排線疏、深色區排線密），畫每個單元前由核心設好；沒有＝跟以前一樣
  albAt(u, th) { return this.toneAt ? this.albK * this.toneAt(u, th) : this.albK; }
  shadeS(u, th) { const N = this.Ng(u, th), P = this.S(u, th); return shadeN(N, P, this.stripe ? this.stripe(u, th) : 0, this.albAt(u, th), this.ao ? this.ao(u, th, P) : 0, this.wet); }
  shade(u, th) {
    const N = this.Nb(u, th), P = this.S(u, th);
    return shadeN(N, P, this.stripe ? this.stripe(u, th) : 0, this.albAt(u, th), this.ao ? this.ao(u, th, P) : 0, this.wet);
  }
}
// wet＝濕亮程度：1 濕亮（高光處排線斷開留白）、0 啞光（排線不因高光斷）
function shadeN(N, P, m = 0, albK = 1, ao = 0, wet = 1) {
  const lam = max(0, dot(N, LGT)), sp = pow(max(0, dot(N, HV)), TONE.spec);
  const alb = mix(TONE.skin, TONE.stripe, m) * albK;
  const tone = alb * (TONE.amb + (1 - TONE.amb) * lam) + 0.06 * max(0, -N[2]);
  let D = 1 - tone + ao + 0.1 * (1 - smooth(0, 9, P[2]));
  const hl = smooth(TONE.hl0, TONE.hl1, sp);
  return { D: clamp(D * (1 - hl * wet)), sp, m, N, P };
}

// ---------------------------------------------------------------- 立起這隻生靈
function build() {
  const pts = R.spine.map(fromScreen);
  const main = new Tube({ name: 'main', pts, prof: R.radius, frame: 'z', belly: R.belly ?? 1, rs: R.radiusScale || 1, ...(R.square ? { sq: R.square.p ?? 8, roll: (R.square.roll ?? 0) * PI / 180 } : {}) }); // 三、9 square：原稿 "square":{ p, roll（度）}＝方截面主幹
  const L = main.L;
  // 沒有 seams 的：整根主幹一個單元（見下面的單元段），頸縫＝0、尾縫＝L
  const uN = R.seams ? R.seams.neck * L : 0, uT = R.seams ? R.seams.tail * L : L;

  // 花紋：兩道斷續赤紋（每段寬窄不一、邊緣毛、兩端不齊），段與段之間零星赤點
  const ST = R.stripes, pieces = [];
  if (ST) for (const sd of [-1, 1]) {
    const segs = sd < 0 ? ST.near : ST.far;
    segs.forEach(([a, b], i) => pieces.push({ sd, ua: a * L, ub: b * L, seed: i * 7 + (sd > 0 ? 100 : 0), kind: 'seg', e0: 7 + 14 * hash(i, sd, 3), e1: 7 + 14 * hash(i, sd, 4) }));
    for (let i = 0; i < segs.length - 1; i++) {
      const g0 = segs[i][1] * L, g1 = segs[i + 1][0] * L, n = floor(hash(i, sd + 3, ST.seed) * 2.4);
      for (let k = 0; k < n; k++) {
        const uc = mix(g0, g1, 0.25 + 0.5 * hash(i, k + sd * 5, 9)), rr = 2.4 + 3.2 * hash(i, k, 13);
        pieces.push({ sd, ua: uc - rr, ub: uc + rr, uc, rr, seed: 300 + i * 13 + k + (sd > 0 ? 50 : 0), kind: 'fleck', off: (hash(i, k, 17) - 0.5) * 0.16 });
      }
    }
  }
  const stripeAt = (u) => {
    const out = [], rho = max(1, main.rho(u));
    for (const p of pieces) {
      if (u < p.ua || u > p.ub) continue;
      const c0 = p.sd * (ST.theta + ST.wob * 2 * (noise1(u / 48 + (p.sd > 0 ? 9 : 0), ST.seed + 1) - 0.5) + 0.025 * (noise1(u / 8 + p.seed, 33) - 0.5));
      let hw, c = c0;
      if (p.kind === 'seg') {
        hw = ST.hw * (0.58 + 0.84 * noise1(u / 22 + p.seed, ST.seed)) * (1 + 0.22 * (noise1(u / 6.5 + p.seed, ST.seed + 2) - 0.5));
        const da = u - p.ua, db = p.ub - u;
        hw *= pow(clamp(da / p.e0), 0.55) * pow(clamp(db / p.e1), 0.55);
      } else {
        const q = (u - p.uc) / p.rr; hw = (p.rr / rho) * sqrt(max(0, 1 - q * q)); c = c0 + p.off;
      }
      if (hw < 0.003) continue;
      const lo = c - hw * (1 + 0.2 * (noise1(u / 2.1 + p.seed * 3, 71) - 0.5));
      const hi = c + hw * (1 + 0.2 * (noise1(u / 2.1 + p.seed * 3, 72) - 0.5));
      out.push({ p, c, lo, hi });
    }
    return out;
  };
  main.stripeAt = stripeAt;
  main.stripe = (u, th) => {
    let m = 0; const rho = main.rho(u);
    for (const s of stripeAt(u)) m = max(m, clamp(min(th - s.lo, s.hi - th) * rho / 1.4 + 0.5));
    return m;
  };

  // 起伏：耳後腺、肋溝、疣粒、尾環、背中線、眼窩（都是原稿有那一欄才有；背中線＝有肋溝的才有，dorsalGroove 可寫深度或 0 覆寫）
  const PAR = R.parotoid, uP = PAR ? PAR.s * L : 0;
  const CO = R.costal, grooves = [];
  if (CO) for (let i = 0; i < CO.n; i++) grooves.push(mix(CO.s0, CO.s1, i / (CO.n - 1)) * L + (hash(i, 2, 5) - 0.5) * 4);
  const W = R.warts, warts = [];
  if (W) {
    const wr = rng(W.seed);
    for (let i = 0; i < W.n; i++) {
      const sd = wr() < 0.62 ? -1 : 1;
      warts.push({ u: mix(W.s0, W.s1, wr()) * L, t: sd * mix(W.t[0], W.t[1], wr()), r: mix(W.r[0], W.r[1], wr() * wr()), sd });
    }
  }
  warts.sort((a, b) => a.u - b.u);
  const TR = R.tailRings, uTR0 = TR ? TR.s0 * L : Infinity;
  const DG = R.dorsalGroove ?? (CO ? 0.7 : 0);
  main.bump = (u, th) => {
    let h = 0;
    if (PAR) for (const sd of [-1, 1]) {
      const a = (u - uP) / PAR.su, b = (th - sd * PAR.theta) / PAR.st, q = a * a + b * b;
      if (q < 9) h += PAR.h * exp(-q * 1.1);
    }
    if (grooves.length && u > grooves[0] - 12 && u < grooves[grooves.length - 1] + 12) {
      const at = abs(th), fm = smooth(0.42, 0.78, at) * (1 - smooth(2.35, 2.75, at));
      for (const g of grooves) { const d = (u - g) / 2.8; if (abs(d) < 4) h -= CO.depth * exp(-d * d) * fm; }
    }
    const rho = main.rho(u);
    for (const w of warts) {
      if (w.u < u - 20) continue; if (w.u > u + 20) break;
      const du = u - w.u, dt = (th - w.t) * rho, q = (du * du + dt * dt) / (w.r * w.r);
      if (q < 6) h += W.h * exp(-q * 1.5) * w.r / 4;
    }
    if (TR && u > uTR0) { const ph = (u - uTR0) / TR.step, d = (ph - round(ph)) * TR.step / 2.4; h -= 0.9 * exp(-d * d) * smooth(0.25, 0.6, abs(th)); }
    if (DG && u > uN && u < uT) h -= DG * exp(-((th / 0.07) ** 2));
    return h;
  };

  // 四肢與腳趾
  const limbs = [];
  for (const LM of R.limbs || []) {
    const u = LM.at * L, f = main.fr(u), sd = LM.side === 'near' ? -1 : 1;
    const fwd = mul(f.T, -1), lat = mul(f.Lat, sd);
    const base = add(f.C, add(mul(lat, f.a * LM.root[0]), mul(f.Up, f.b * LM.root[1])));
    const ls = R.limbScale || 1;
    const jp = [base]; let p = base;
    for (const j of LM.joints) {
      p = add(p, add(add(mul(fwd, j[0] * ls), mul(lat, j[1] * ls)), mul(Z, (j[2] || 0) * ls)));
      if (j[3] != null) p = [p[0], p[1], j[3] * ls];
      jp.push(p);
    }
    const leg = new Tube({ name: LM.name, pts: jp, prof: LM.prof, frame: 'pt', rs: ls * (R.limbThick || 1) });
    let uExit = 0;
    for (let uu = 0; uu < leg.L; uu += 1) { if (!insideMain(main, leg.fr(uu).C, u)) { uExit = uu; break; } }
    leg.uExit = uExit;
    leg.ao = (uu) => 0.22 * exp(-(((uu - uExit) / 10) ** 2)) * (uu > uExit - 6 ? 1 : 0);
    const palm = jp[jp.length - 2];
    const toes = [], TT = LM.toes;
    if (TT) TT.beta.forEach((bd, ti) => {
      const b = bd * PI / 180, dir = norm(add(mul(fwd, cos(b)), mul(lat, sin(b))));
      const r = TT.r * ls * (R.limbThick || 1) * (ti === 0 ? 0.86 : 1);
      const l0 = TT.len[ti] * ls;
      const side2 = norm(cross(Z, dir)), bend = (hash(ti, 3, 7) - 0.5) * 0.24;
      const st = add(palm, mul(dir, 4 * ls)); st[2] = r * 0.8;
      const md = add(add(st, mul(dir, l0 * 0.5)), mul(side2, l0 * bend * 0.3)); md[2] = r * 0.95 + 1.5;
      const en = add(add(st, mul(dir, l0)), mul(side2, l0 * bend)); en[2] = r * 0.75;
      toes.push(new Tube({
        name: LM.name + 'Toe' + ti, pts: [st, md, en], frame: 'pt', step: 0.6,
        prof: [[0, r, r * 0.78], [0.55, r * 0.76, r * 0.62], [0.8, r * 0.84, r * 0.68], [0.93, r * 0.74, r * 0.6], [1, 0, 0]],
      }));
    });
    limbs.push({ LM, sd, leg, toes, base });
  }
  main.ao = (u, th, P) => {
    let a = 0;
    for (const l of limbs) { const d = len(sub(P, l.base)); a += 0.2 * exp(-((d / 34) ** 2)); }
    return a;
  };

  // 眼睛：眼球（球）＋眼瞼的隆起（比眼球大、沉進頭裡一點）
  const EY = R.eye, eyes = []; // 沒有 eye 欄的（如洞螈）就沒有眼睛
  // eye.far（三、7 共用部位，編輯部自訂；不寫＝跟以前一樣兩隻都畫在最上面）：
  //   'hide'＝不畫遠側眼（側視的鳥：遠側眼整顆在頭後面）；'clip'＝遠側眼照畫，但頭的外形裡那一塊遮掉（蛙：頭頂上只露出一截眼丘，眨眼也跟著閉）
  if (EY && EY.far != null && !['hide', 'clip'].includes(EY.far)) throw new Error(`原稿 eye.far 要是 "hide" 或 "clip"（現在是 ${JSON.stringify(EY.far)}）`);
  if (EY) for (const sd of [-1, 1]) {
    if (sd > 0 && EY.far === 'hide') continue;
    const u = EY.s * L, th = sd * EY.theta;
    const Sx = main.S(u, th), N = main.Ng(u, th), f = main.fr(u), re = EY.r;
    const g = norm(add(N, mul(Z, EY.up)));
    const Ce = add(Sx, mul(g, re * EY.protrude));
    const fw = mul(f.T, -1);
    const h = norm(sub(fw, mul(g, dot(fw, g))));
    let v = cross(g, h); if (dot(v, Z) < 0) v = mul(v, -1);
    const rd = re * EY.dome, Cd = add(Ce, mul(g, -re * 0.34));
    eyes.push({ sd, u, th, Ce, g, h, v, re, rd, Cd, ...(sd > 0 && EY.far === 'clip' ? { clip: true } : {}) });
  }
  // 眼窩也鼓起來一點（頭上的排線會跟著彎）
  const oldBump = main.bump;
  main.bump = (u, th) => {
    let h = oldBump(u, th);
    for (const e of eyes) { const du = u - e.u, dt = (th - e.th) * main.rho(u), q = (du * du + dt * dt) / ((e.rd * 1.25) ** 2); if (q < 5) h += 4 * exp(-q * 1.4); }
    return h;
  };
  return { main, L, uN, uT, limbs, eyes, warts, grooves, pieces, stripeAt };
}
function insideMain(main, P, uHint) {
  let best = null;
  for (let u = max(0, uHint - 80); u <= min(main.L, uHint + 80); u += 2) {
    const d = len(sub(main.fr(u).C, P)); if (!best || d < best.d) best = { u, d };
  }
  const f = main.fr(best.u), q = sub(P, f.C);
  const l = dot(q, f.Lat) / max(1, f.a), v = dot(q, f.Up) / max(1, f.b * (dot(q, f.Up) < 0 ? main.belly : 1));
  return l * l + v * v < 0.92;
}

// ---------------------------------------------------------------- 幾何 → 畫面
function contourSide(t, u0, u1, side, kf, step = 2.6) {
  const pts = [], st = step / K(), dir = u1 >= u0 ? 1 : -1;
  const skip = (a) => !a || (t.cap && a[1] - a[0] >= TAU - 1e-6); // cap：整圈都看得到的截面在外形裡面，不取輪廓點
  for (let u = u0; dir > 0 ? u <= u1 + 1e-6 : u >= u1 - 1e-6; u += dir * st) {
    const a = t.arcAt(u); if (skip(a)) continue;
    pts.push({ p: P2(t.S(u, side === 'A' ? a[0] : a[1], kf ? kf(u) : 1)), u, c: P2(t.fr(u).C) });
  }
  const ue = u1, a = t.arcAt(ue);
  if (!skip(a)) pts.push({ p: P2(t.S(ue, side === 'A' ? a[0] : a[1], kf ? kf(ue) : 1)), u: ue, c: P2(t.fr(ue).C) });
  if (t.cap && pts.length) { // 走到管的端點：兩邊都停在同一圈（capBound），A 邊再補上端面那一段外形（核心的用法都是 A 之後接反向的 B）
    const isEnd = (u) => u <= 1e-6 || u >= t.L - 1e-6;
    const at = (u) => { const a = t.arcAt(u); return { p: P2(t.S(u, side === 'A' ? a[0] : a[1], kf ? kf(u) : 1)), u, c: P2(t.fr(u).C) }; };
    if (isEnd(u1)) { const ub = capBound(t, u1); if (ub != null) { if (abs(pts[pts.length - 1].u - ub) > 1e-6) pts.push(at(ub)); if (side === 'A') pts.push(...capPath(t, ub, u1, kf, false)); } }
    if (isEnd(u0)) { const ub = capBound(t, u0); if (ub != null) { if (abs(pts[0].u - ub) > 1e-6) pts.unshift(at(ub)); if (side === 'A') pts.unshift(...capPath(t, ub, u0, kf, true)); } }
  }
  return pts;
}
// 從端點往裡第一圈「只看得到一部分」的截面（cap 用）
function capBound(t, uEnd) {
  const di = uEnd <= 1e-6 ? 1 : -1;
  for (let i = round(uEnd / t.du); i >= 0 && i < t.n; i += di) { const a = t.arcs[i]; if (a && a[1] - a[0] < TAU - 1e-6) return i * t.du; }
  return null;
}
// 管的端面外形（三、8 核心，編輯部自訂 12-08；Tube 寫 cap:true 或原稿 "caps":true 才走這裡，沒寫逐位不變）。
// 直立、朝看的人斜的管，端頭有一段截面整圈都看得到：以前輪廓點落在那幾圈的同一點，端頭裂成 V；平切的端面收成梯形。
// 做法：從最後一圈「只看得到一部分」的截面（uP）到端點，把整圈看得到的截面、uP 那圈看不到的那段、平切的端面圈都投到畫面，
// 取凸包，從 A 邊（uP 的 a[0]）沿凸包離身體遠的那一側走到 B 邊（a[1]）。rev＝倒過來（B→A，接在 A 的起點前面）。
function capPath(t, uP, uEnd, kf, rev) {
  const k = (u) => (kf ? kf(u) : 1), arc = t.arcAt(uP); if (!arc) return [];
  const dirIn = uEnd <= 1e-6 ? 1 : -1, cloud = [], NTH = 36;
  for (let u = uEnd; dirIn > 0 ? u < uP : u > uP; u += dirIn * max(0.5, t.du)) {
    const a = t.arcAt(u); if (!a || a[1] - a[0] < TAU - 1e-6) continue;
    for (let j = 0; j < NTH; j++) cloud.push(P2(t.S(u, -PI + TAU * j / NTH, k(u))));
  }
  const fe = t.fr(uEnd), flatEnd = fe.a + fe.b > 0.4;
  if (flatEnd) for (let j = 0; j < NTH; j++) cloud.push(P2(t.S(uEnd, -PI + TAU * j / NTH, k(uEnd))));
  if (!cloud.length) return []; // 端頭正常收尖：不用補
  const pa = P2(t.S(uP, arc[0], k(uP))), pb = P2(t.S(uP, arc[1], k(uP)));
  for (let j = 1; j < NTH; j++) cloud.push(P2(t.S(uP, mix(arc[1], arc[0] + TAU, j / NTH), k(uP)))); // uP 那圈背面看不到的那段
  cloud.push(pa, pb);
  const H = hull2(cloud), n = H.length;
  const near = (p) => { let bi = 0, bd = Infinity; H.forEach((q, i) => { const d = hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; bi = i; } }); return bi; };
  const ia = near(pa), ib = near(pb); if (ia === ib) return [];
  const walk = (step) => { const o = []; for (let i = ia; ; i = (i + step + n) % n) { o.push(H[i]); if (i === ib) break; } return o; };
  const ref = P2(t.fr(clamp(uP + dirIn * 2 * t.rho(uP), 0, t.L)).C); // 往身體裡面一點的中軸：選離它遠的那一側
  const far = (path) => path.reduce((s2, q) => s2 + hypot(q[0] - ref[0], q[1] - ref[1]), 0) / path.length;
  const w1 = walk(1), w2 = walk(-1), path = (far(w1) >= far(w2) ? w1 : w2).slice(1); // 不含 A 邊那一點、含 B 邊那一點（接上 B 的起點／終點）
  const c = P2(fe.C), out = path.map((p) => ({ p, u: uEnd, c }));
  return rev ? out.reverse() : out;
}
function hull2(P) {
  const pts = P.map((p) => [p[0], p[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
function tubePoly(t, u0, u1, kf) {
  const A = contourSide(t, u0, u1, 'A', kf), B = contourSide(t, u0, u1, 'B', kf);
  return A.map((q) => q.p).concat(B.reverse().map((q) => q.p));
}
function circlePoly(c, r, n = 40) { const o = []; for (let i = 0; i < n; i++) o.push([c[0] + r * cos(TAU * i / n), c[1] + r * sin(TAU * i / n)]); return o; }
function bboxOf(polys) {
  let b = [1e9, 1e9, -1e9, -1e9];
  for (const p of polys) for (const q of p) { b[0] = min(b[0], q[0]); b[1] = min(b[1], q[1]); b[2] = max(b[2], q[0]); b[3] = max(b[3], q[1]); }
  return b;
}
// all＝連只在某些片段才出現的單元（onlyIn）也算：適配畫框與 manifest 的 bbox 用（各片段擺的位置才一樣）；剪影頁只畫預設看得到的
function silhouettePolys(m, all = false) {
  const out = [tubePoly(m.main, 0, m.main.L)];
  for (const l of m.limbs) { out.push(tubePoly(l.leg, 0, l.leg.L)); for (const t of l.toes) out.push(tubePoly(t, 0, t.L)); }
  for (const e of m.eyes) out.push(circlePoly(P2(e.Cd), e.rd * K(), 40));
  if (R.crown) for (const c of crownKnobs(m)) out.push(circlePoly(c.c, c.r, 24));
  for (const U of PART_UNITS) if (U.silhouette !== false && U.layer !== 'lids' && (all || inDefault(U))) out.push(U.flat ? U.flat.outline.map(P2) : tubePoly(U.t, U.u0, U.u1, U.kf));
  for (const f of PART_SIL) out.push(...f());
  return out;
}
// onlyIn：只在某幾個片段出現（["form-grey"]、["gold"]；"default"＝不帶 # 的原色）。沒寫＝每套都在。
// 銅版、速寫、剪影、投影只有一張（＝原色），所以只畫原色看得到的。
const inDefault = (x) => !x || !x.onlyIn || x.onlyIn.includes('default');
function crownKnobs(m) {
  const C = R.crown, o = [];
  for (let i = 0; i < C.n; i++) {
    const t = TAU * i / C.n, u = C.s * m.L + C.ru * cos(t), th = (C.tc || 0) + C.rt * sin(t);
    const P = add(m.main.S(u, th), mul(m.main.Ng(u, th), C.lift));
    o.push({ c: P2(P), r: C.r * (0.85 + 0.3 * hash(i, 1, 9)) * K() });
  }
  return o;
}

// ---------------------------------------------------------------- 立起來、適配畫框
const m = build();
if (DEBUG) for (const q of [0.01, 0.03, 0.06, 0.09, 0.12, 0.3, 0.7]) { const u = q * m.L, a = m.main.arcAt(u); console.log('arc s=', q, a.map((x) => x.toFixed(2)).join(' .. '), 'rho', m.main.rho(u).toFixed(1)); }
// （適配畫框在下面「部位掛鉤」之後：部位也要算進框裡）

// ---------------------------------------------------------------- 線：收尖的填色長條
function ribbon(p, w) {
  const n = p.length; if (n < 2) return null;
  const Lf = [], Rt = [];
  for (let i = 0; i < n; i++) {
    const a = p[max(0, i - 1)], b = p[min(n - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1]; const l = hypot(tx, ty) || 1; tx /= l; ty /= l;
    const h = w[i] / 2;
    Lf.push([p[i][0] - ty * h, p[i][1] + tx * h]); Rt.push([p[i][0] + ty * h, p[i][1] - tx * h]);
  }
  return Lf.concat(Rt.reverse());
}
function resamp2(p, w, ds) {
  if (p.length < 3) return { p, w };
  const op = [p[0]], ow = [w[0]]; let acc = 0;
  for (let i = 1; i < p.length; i++) {
    const d = hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); acc += d;
    const wchg = abs(w[i] - ow[ow.length - 1]) > 0.6;
    if (acc >= ds || wchg || i === p.length - 1) { op.push(p[i]); ow.push(w[i]); acc = 0; }
  }
  return { p: op, w: ow };
}
// 線寬隨明暗：亮處細到斷，暗處漲粗
const swell = (D, d0, d1, gam = 1.25) => pow(clamp((D - d0) / (d1 - d0)), gam);

// 截面排線（第一層）：沿著身體橫截面彎
function ringHatch(t, u0, u1, o) {
  const out = [], st = o.h / K();
  for (let iu = ceil(u0 / st); iu * st <= u1; iu++) {
    const u = iu * st, arc = t.arcAt(u); if (!arc) continue;
    const rho = t.rho(u) * K(), n = max(4, ceil((arc[1] - arc[0]) * rho / (o.ds || 3.0)));
    const jit = 0.86 + 0.28 * noise1(iu * 0.7, 17);
    let cur = null;
    for (let j = 0; j <= n; j++) {
      const th = mix(arc[0], arc[1], j / n);
      const sh = t.shade(u, th);
      const w = o.W * o.g(sh) * jit;
      const p = P2(t.S(u, th));
      if (w > (o.wmin || 0.2)) {
        if (!cur) { cur = { p: [], w: [] }; out.push(cur); if (j > 0) { cur.p.push(P2(t.S(u, mix(arc[0], arc[1], (j - 0.5) / n)))); cur.w.push(0); } }
        cur.p.push(p); cur.w.push(w);
      } else if (cur) { cur.p.push(p); cur.w.push(0); cur = null; }
    }
  }
  return out;
}
// 交叉的第二、三層：在身體表面斜走的線
function longHatch(t, u0, u1, o) {
  const out = [], hs = o.h / K(), ds = (o.ds || 3.2) / K(), c = o.c || 0;
  let maxR = 0; for (let u = u0; u <= u1; u += 4) maxR = max(maxR, t.rho(u));
  const span = abs(c) * (max(abs(u0), abs(u1)) + 1);
  const dmin = -PI * maxR - span, dmax = PI * maxR + span;
  for (let id = ceil(dmin / hs); id * hs <= dmax; id++) {
    const d0 = id * hs; let cur = null;
    for (let iu = ceil(u0 / ds); iu * ds <= u1; iu++) {
      const u = iu * ds, rho = t.rho(u);
      if (rho < 1.2) { cur = null; continue; }
      const th = (d0 + c * u) / rho, arc = t.arcAt(u);
      if (abs(th) > PI || !t.inArc(th, arc, 0.03)) { cur = null; continue; }
      const sh = t.shade(u, th), w = o.W * o.g(sh);
      const p = P2(t.S(u, th));
      if (w > 0.2) { if (!cur) { cur = { p: [], w: [] }; out.push(cur); } cur.p.push(p); cur.w.push(w); }
      else if (cur) { cur.p.push(p); cur.w.push(0); cur = null; }
    }
  }
  return out;
}
// 點刻
function stipple(t, u0, u1, o) {
  const dots = [], st = o.sp / K();
  for (let iu = ceil(u0 / st); iu * st <= u1; iu++) {
    const ub = iu * st, rho = max(0.8, t.rho(ub)), nt = max(6, ceil(TAU * rho / st));
    for (let j = 0; j < nt; j++) {
      const r1 = hash(iu, j, o.seed), r2 = hash(iu, j, o.seed + 1), r3 = hash(iu, j, o.seed + 2), r4 = hash(iu, j, o.seed + 3);
      const u = ub + (r1 - 0.5) * st * 0.9; if (u < u0 || u > u1) continue;
      const th = -PI + (j + r2) * TAU / nt, arc = t.arcAt(u);
      if (!t.inArc(th, arc, 0.05)) continue;
      const sh = t.shade(u, th), p = o.prob(sh);
      if (r3 > p) continue;
      dots.push({ p: P2(t.S(u, th)), r: o.rad(sh, r4) });
    }
  }
  return dots;
}
// 區域（陰影罩染、高光提白）：沿截面掃，連成色塊
function regionPolys(t, u0, u1, test, step = 2.4) {
  const st = step / K(), Mn = 44, polys = []; let cur = null;
  for (let u = ceil(u0 / st) * st; u <= u1; u += st) {
    const arc = t.arcAt(u); let iv = null;
    if (arc) {
      let best = null, rs = -1;
      for (let j = 0; j <= Mn; j++) {
        const ok = j < Mn && test(u, mix(arc[0], arc[1], (j + 0.5) / Mn));
        if (ok) { if (rs < 0) rs = j; } else if (rs >= 0) { if (!best || j - rs > best[1] - best[0]) best = [rs, j]; rs = -1; }
      }
      if (best) iv = [mix(arc[0], arc[1], best[0] / Mn), mix(arc[0], arc[1], best[1] / Mn)];
    }
    if (iv) {
      if (!cur) { cur = { L: [], R: [] }; polys.push(cur); }
      cur.L.push(P2(t.S(u, iv[0]))); cur.R.push(P2(t.S(u, iv[1])));
    } else cur = null;
  }
  return polys.filter((p) => p.L.length > 1).map((p) => p.L.concat(p.R.reverse()));
}

// 輪廓：受光面細、背光面粗
function outlineStroke(pts, o) {
  if (pts.length < 2) return null;
  const p = pts.map((q) => q.p), w = [];
  let acc = 0; const tot = [];
  for (let i = 0; i < p.length; i++) { if (i) acc += hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); tot.push(acc); }
  for (let i = 0; i < p.length; i++) {
    let nv = [p[i][0] - pts[i].c[0], p[i][1] - pts[i].c[1]];
    if (hypot(nv[0], nv[1]) < 0.8) { const a = p[max(0, i - 1)], b = p[min(p.length - 1, i + 1)]; nv = [b[1] - a[1], -(b[0] - a[0])]; }
    nv = n2(nv);
    const f = smooth(-0.35, 0.8, -(nv[0] * L2[0] + nv[1] * L2[1]));
    let ww = (o.wmin + (o.wmax - o.wmin) * f) * (0.88 + 0.24 * noise1(tot[i] / 23, 5));
    if (o.rampIn) ww *= smooth(0, o.rampIn, tot[i]);
    if (o.rampOut) ww *= smooth(0, o.rampOut, acc - tot[i]);
    w.push(ww);
  }
  return { p, w };
}

// ---------------------------------------------------------------- SVG 字串
function fmt(n) {
  let s = (round(n * 10) / 10).toString();
  if (s.indexOf('e') >= 0) s = '0';
  if (s.startsWith('0.')) s = s.slice(1); else if (s.startsWith('-0.')) s = '-' + s.slice(2);
  return s === '-0' ? '0' : s;
}
function seq(nums) { let s = ''; for (const n of nums) { const t = fmt(n); s += (s && t[0] !== '-' ? ' ' : '') + t; } return s; }
function polyD(pts, close = true) {
  if (!pts || pts.length < 2) return '';
  let px = round(pts[0][0] * 10), py = round(pts[0][1] * 10);
  const nums = [];
  for (let i = 1; i < pts.length; i++) {
    const x = round(pts[i][0] * 10), y = round(pts[i][1] * 10);
    if (x === px && y === py) continue;
    nums.push((x - px) / 10, (y - py) / 10); px = x; py = y;
  }
  if (!nums.length) return '';
  return 'M' + seq([round(pts[0][0] * 10) / 10, round(pts[0][1] * 10) / 10]) + 'l' + seq(nums) + (close ? 'z' : '');
}
const polysD = (ps) => ps.map((p) => polyD(p)).join('');
// 墨線用四倍整數座標（外面包 scale(.25)），檔案小三成
const Q = 4;
function polyQ(pts) {
  if (!pts || pts.length < 2) return '';
  let px = round(pts[0][0] * Q), py = round(pts[0][1] * Q), d = 'M' + px + ' ' + py + 'l', first = true, cnt = 0;
  for (let i = 1; i < pts.length; i++) {
    const x = round(pts[i][0] * Q), y = round(pts[i][1] * Q), dx = x - px, dy = y - py;
    if (!dx && !dy) continue;
    d += (first ? '' : (dx < 0 ? '' : ' ')) + dx + (dy < 0 ? '' : ' ') + dy; first = false; px = x; py = y; cnt++;
  }
  return cnt ? d + 'z' : '';
}
function strokesQ(strokes, ds = 3.2) {
  let d = '';
  for (const s of strokes) {
    if (!s) continue;
    if (s.poly) { d += polyQ(s.poly); continue; }
    if (s.p.length < 2) continue;
    const r = resamp2(s.p, s.w, ds), poly = ribbon(r.p, r.w);
    if (poly) d += polyQ(poly);
  }
  return d;
}
const QG = (inner) => `<g transform="scale(.25)">${inner}</g>`;
function dotsQ(dots, color, cls = [0.55, 0.8, 1.1, 1.5], op = 0.9) { // color：色碼，或已經寫好的屬性（' stroke="…"'／inkA('stroke')）
  const att = color[0] === ' ' ? color : ` stroke="${color}"`;
  const groups = cls.map(() => '');
  for (const q of dots) {
    let k = 0; while (k < cls.length - 1 && q.r > (cls[k] + cls[k + 1]) / 2) k++;
    groups[k] += 'M' + round(q.p[0] * Q) + ' ' + round(q.p[1] * Q) + 'h1';
  }
  return QG(groups.map((d, i) => d ? `<path d="${d}"${att} stroke-opacity="${op}" stroke-width="${fmt(cls[i] * 2 * Q)}" stroke-linecap="round" fill="none"/>` : '').join(''));
}
function strokesD(strokes, ds = 3.2) {
  let d = '';
  for (const s of strokes) {
    if (!s) continue;
    if (s.poly) { d += polyD(s.poly); continue; }
    if (s.p.length < 2) continue;
    const r = resamp2(s.p, s.w, ds), poly = ribbon(r.p, r.w);
    if (poly) d += polyD(poly);
  }
  return d;
}
function dotsSVG(dots, colorAtt, cls = [0.55, 0.8, 1.1, 1.5], op = 0.9) { // colorAtt：' stroke="#…"' 或 paint({ stroke: … })
  const groups = cls.map(() => '');
  for (const q of dots) {
    let k = 0; while (k < cls.length - 1 && q.r > (cls[k] + cls[k + 1]) / 2) k++;
    groups[k] += 'M' + seq([round(q.p[0] * 10) / 10, round(q.p[1] * 10) / 10]) + 'h.1';
  }
  return groups.map((d, i) => d ? `<path d="${d}"${colorAtt} stroke-opacity="${op}" stroke-width="${fmt(cls[i] * 2)}" stroke-linecap="round" fill="none"/>` : '').join('');
}

// ---------------------------------------------------------------- 單元（一個管＝一個單元）
const PAPER = '#efe2c4';
const INK = '#291f17';
// 刻線墨色（三、8 核心，編輯部自訂 12-08）：調色盤（或 shinies／forms）寫 inkLine＝那一套的墨色（例如 #blue 的深鈷）；
//   分層檔照片段換，銅版這種單張頁用原色的 inkLine；都沒寫＝照舊 INK，輸出逐位不變。
//   鍵名不叫 ink：elster、wiedehopf1／2 的調色盤已經有 ink（黑羽的底色）。注意 regal.mjs 只認 INK 這個墨色。
const INK_KEY = [R.palette, ...Object.values(R.shinies || {}), ...Object.values(R.forms || {})].some((p) => p && p.inkLine != null);
let INK_PAGE = false; // 正在出銅版頁（單張、沒有片段）
const inkA = (prop) => !INK_KEY ? ` ${prop}="${INK}"` : INK_PAGE ? ` ${prop}="${R.palette.inkLine || INK}"` : paint({ [prop]: 'inkLine' });
// 同一個元素要兩個以上屬性都上墨色（例如 fill＋stroke）：照片段換時併成一個 style（分開呼叫 inkA 會寫出兩個 style 屬性、整層壞掉）；不換時跟逐個呼叫一樣
const inkAs = (...props) => !INK_KEY || INK_PAGE ? props.map(inkA).join('') : paint(Object.fromEntries(props.map((p) => [p, 'inkLine'])));
const L = m.L, uN = m.uN, uT = m.uT, UNDER = R.seams ? R.seams.under : 0, OVER = R.seams ? R.seams.over : 0;
const kHead = (u) => u > uN ? 1 - 0.15 * clamp((u - uN) / OVER) : 1;
const kBody = (u) => u < uN ? 1 - 0.22 * clamp((uN - u) / UNDER) : u > uT ? 1 - 0.15 * clamp((u - uT) / OVER) : 1;
const kTail = (u) => u < uT ? 1 - 0.22 * clamp((uT - u) / UNDER) : 1;

// 畫的次序＝陣列次序（後畫的蓋住先畫的）：尾 → 遠側四肢 → 身 → 近側四肢 → 頭；部位模組的單元照 after／before 插進來。
// 每個單元有 name（tail／body／head、四肢用原稿 limbs 的 name、趾＝<肢名>Toe<i>），給 after／before 指位置用。
const units = [];
if (R.seams) {
  units.push({ name: 'tail', layer: 'tail', kind: 'main', t: m.main, u0: uT - UNDER, u1: L, kf: kTail,
    outline: [{ pts: () => contourSide(m.main, uT - UNDER, L, 'A', kTail).concat(contourSide(m.main, L, uT - UNDER, 'B', kTail)) }] });
  for (const l of m.limbs.filter((l) => l.sd > 0)) pushLimb(l);
  units.push({ name: 'body', layer: 'body', kind: 'main', t: m.main, u0: uN - UNDER, u1: uT + OVER, kf: kBody,
    outline: [{ pts: () => contourSide(m.main, uN - UNDER, uT, 'A', kBody) }, { pts: () => contourSide(m.main, uN - UNDER, uT, 'B', kBody) }] });
  for (const l of m.limbs.filter((l) => l.sd < 0)) pushLimb(l);
  units.push({ name: 'head', layer: 'head', kind: 'main', t: m.main, u0: 0, u1: uN + OVER, kf: kHead,
    outline: [{ pts: () => contourSide(m.main, uN, 0, 'A').concat(contourSide(m.main, 0, uN, 'B')) }] });
} else { // 沒有 seams：整根主幹一個單元，在 body 層
  for (const l of m.limbs.filter((l) => l.sd > 0)) pushLimb(l);
  units.push({ name: 'body', layer: 'body', kind: 'main', t: m.main, u0: 0, u1: L,
    outline: [{ pts: () => contourSide(m.main, 0, L, 'A').concat(contourSide(m.main, L, 0, 'B')) }] });
  for (const l of m.limbs.filter((l) => l.sd < 0)) pushLimb(l);
}
// 肢的次序（三、8 核心，編輯部自訂 12-08；六足、蛛形用）：原稿 limbs[] 那一條寫 "before":"<單元名>" 或 "after":"<單元名>"
//   ＝這條腿（連趾）搬到那個單元前／後畫。例：遠側後腿寫 before:"tail"＝畫在腹（尾那個單元）後面，不壓在腹上。沒寫＝照舊（遠側在身前、近側在身後）。
//   三、8 補件（12-08）：腿（連趾）跟著搬進那個單元的層（有 seams 時腹在 tail 層、腿在 body 層，只搬單元次序蓋不過層的疊放次序；
//   搬進 tail 層＝遠側腿真的在腹後面，代價是跟著 tail 層的樞軸動）；那個名字是部位模組的單元（larva、elytra…）時，等模組單元插好再搬。
const LIMB_LATER = [];
function moveLimb(U, final) {
  const LM = U.limb.LM, grp = units.filter((V) => V === U || (V.kind === 'toe' && V.name.startsWith(LM.name + 'Toe')));
  const ref = LM.before || LM.after;
  if (!units.some((V) => V.name === ref)) {
    if (!final) { LIMB_LATER.push(U); return; }
    throw new Error(`limbs 的 ${LM.name}：${LM.before ? 'before' : 'after'}「${ref}」找不到（核心單元是 tail／body／head 與各肢名，部位模組的單元寫它的 name）`);
  }
  for (const V of grp) units.splice(units.indexOf(V), 1);
  const j = units.findIndex((V) => V.name === ref);
  for (const V of grp) V.layer = units[j].layer;
  units.splice(LM.before ? j : j + 1, 0, ...grp);
}
for (const U of units.filter((U) => U.limb && (U.limb.LM.before || U.limb.LM.after))) moveLimb(U, false);
function pushLimb(l) {
  for (const t of l.toes) units.push({ name: t.name, layer: 'body', kind: 'toe', t, u0: 0, u1: t.L, outline: [{ pts: () => contourSide(t, 0, t.L, 'A').concat(contourSide(t, t.L, 0, 'B')), rampIn: 5, rampOut: 5 }] });
  const t = l.leg, u0 = max(0, t.uExit - 5);
  units.push({ name: l.LM.name, layer: 'body', kind: 'leg', t, u0, u1: t.L, limb: l,
    outline: [{ pts: () => contourSide(t, u0, t.L, 'A').concat(contourSide(t, t.L, u0, 'B')), rampIn: 16, rampOut: 16 }] });
}

// 各種線的設定（畫面單位）
const HATCH = {
  main: { ring: { h: 5.2, W: 2.8, g: (s) => swell(s.D, 0.24, 0.9) },
          long: { h: 6.0, W: 2.1, c: 0.38, g: (s) => swell(s.D, 0.6, 0.9, 1) },
          diag: { h: 7.0, W: 1.6, c: -1.0, g: (s) => swell(s.D, 0.8, 0.96, 1) } },
  leg:  { ring: { h: 4.4, W: 2.2, g: (s) => swell(s.D, 0.26, 0.9) },
          long: { h: 5.0, W: 1.7, c: 0.45, g: (s) => swell(s.D, 0.62, 0.92, 1) },
          diag: { h: 6.0, W: 1.3, c: -1.0, g: (s) => swell(s.D, 0.82, 0.97, 1) } },
  toe:  { ring: { h: 3.3, W: 1.6, g: (s) => swell(s.D, 0.28, 0.9) },
          long: { h: 4.0, W: 1.2, c: 0.5, g: (s) => swell(s.D, 0.66, 0.94, 1) } },
};
// 單元的種類（kind）：一個 kind 一組畫法。核心有 main（主幹）／leg（腿）／toe（趾）／knob（冠疣）；
// 部位模組用 ctx.kind(名字, 設定) 加新的，沒寫的項目照 KIND_DEFAULT。
//   hatch：{ ring, long?, diag? } 三層排線（h 間距、W 最粗、c 斜率、g(明暗)→線寬比例）
//   outw：[受光面最細, 背光面最粗] 外框；stipple：點刻間距；seed：點刻亂數（不寫＝依管長）
//   blur：淡彩邊的模糊；glow：熔金那層；gilt：描金細線；leaf：金箔異色的箔縫；stripes：赤紋（只有主幹）
//   fill／alpha：底色與不透明度用調色盤的哪一鍵；details(U)：回 { strokes, dots, lifts, liftDots, gold } 的細節墨線
//   sketchDetails：速寫也畫 details 的線；wet：這種線法預設的濕亮程度（見 wetOf）
//   hammer：金箔異色的錘紋（預設 true；枝、梯、匙這類外物寫 false＝#gold 時不被錘成金屬凹凸）
const KIND_DEFAULT = { outw: [0.8, 3.8], stipple: 2.8, seed: null, blur: 2.2, glow: true, gilt: true, leaf: false, stripes: false, fill: 'body', alpha: 'bodyA', details: null, sketchDetails: false, wet: null, hammer: true };
const KINDS = {
  main: { hatch: HATCH.main, outw: [0.9, 4.8], stipple: 3.5, seed: 101, leaf: true, stripes: true, details: (U) => mainDetails(U.u0, U.u1), sketchDetails: true },
  leg: { hatch: HATCH.leg, outw: [0.8, 3.8], leaf: true, details: legDetails },
  toe: { hatch: HATCH.toe, outw: [0.6, 2.7], blur: 0.8, glow: false, gilt: false, fill: 'toe', details: toeDetails },
  knob: { hatch: HATCH.toe, outw: [0.6, 2.7], blur: 0.8, glow: false, gilt: false },
  flat: { hatch: null, outw: [0.5, 1.4], glow: false, gilt: false, flat: true }, // 扁片（ctx.flat）：外框粗細取兩數平均
};
// 濕亮程度（0 啞光：羽毛、絨毛～1 濕亮：現在的蠑螈）。先找到的算：
//   單元自己的 wet → 原稿 wet 物件裡這個單元名 → 原稿 wet 物件裡這個 kind → kind 登記的 wet → 原稿 wet 是數字就用它（物件就用 "*"）→ 1
// 影響：排線在高光處斷不斷、天空反光／提白／高光點／熔金／描金的濃淡（0＝都不畫）。眼睛不受影響（永遠是濕的）。
function wetOf(U) {
  const W = R.wet, pick = (k) => (W && typeof W === 'object' ? W[k] : undefined);
  const v = U.wet ?? pick(U.name) ?? pick(U.kind) ?? U.K.wet ?? (typeof W === 'number' ? W : pick('*')) ?? 1;
  if (typeof v !== 'number' || !(v >= 0 && v <= 1)) throw new Error(`單元 ${U.name} 的 wet 要是 0～1 的數字（現在是 ${v}）`);
  return v;
}
// 皮膚上的點刻多寡（三、7 共用部位，編輯部自訂）：原稿 "stipple": 0.4 或 { "*": 0.4, "main": 0.2, "<單元名>": 0 }，找法跟 wet 一樣，
//   沒寫＝1（照舊）。光滑的皮（蛙、透明身體）中間調上的點刻像髒點，調小。花紋（stripe）裡的點刻不受影響。單元也可以自己帶 stipple。
function stipOf(U) {
  const W = R.stipple, pick = (k) => (W && typeof W === 'object' ? W[k] : undefined);
  const v = (typeof U.stipple === 'number' ? U.stipple : undefined) ?? pick(U.name) ?? pick(U.kind) ?? (typeof W === 'number' ? W : pick('*')) ?? 1;
  if (typeof v !== 'number' || !(v >= 0)) throw new Error(`單元 ${U.name} 的 stipple 要是 0 以上的數字（現在是 ${v}）`);
  return v;
}
function kindOf(U) {
  const k = KINDS[U.kind];
  if (!k) throw new Error(`單元的 kind「${U.kind}」沒有登記（有：${Object.keys(KINDS).join('、')}；部位模組用 ctx.kind() 登記）`);
  const H = R.hatch && (R.hatch[U.name] ?? R.hatch[U.kind]);
  return H ? { ...KIND_DEFAULT, ...k, hatch: hatchOver(k.hatch, H) } : { ...KIND_DEFAULT, ...k };
}
// 三、8 共用部位（社長 12-08 挑 R5 乙「玻璃器版畫」，從 r8r5 搬）：原稿 "hatch": { "<單元名或 kind>": { "ring": { h?, W?, d?:[d0,d1], gam?, rim?:[r0,r1], rimW? }, "long": false|{…}, "diag": false|{…} } }
//   覆寫那一種線法的排線（主幹固定是 main 線法，原稿原本改不了）。d＝照明暗（swell(D,d0,d1)）；rim＝照「表面朝不朝看的人」（1-|N·V|，邊上＝1）：
//   邊密中空，玻璃器版畫那樣。兩個都寫取大的；false＝那一層不畫；沒寫的項目照原本的。沒寫 hatch 逐位不變。
const HATCH_OVER = new Map();
function hatchOver(base, H) {
  const key = JSON.stringify(H) + '|' + Object.keys(KINDS).find((n) => KINDS[n].hatch === base);
  if (HATCH_OVER.has(key)) return HATCH_OVER.get(key);
  const out = {};
  for (const n of ['ring', 'long', 'diag']) {
    const o = H[n];
    if (o === false) continue;
    if (!o) { if (base && base[n]) out[n] = base[n]; continue; }
    const b = (base && base[n]) || base.ring, gam = o.gam ?? 1.25, rimW = o.rimW ?? 1;
    const g = (o.d || o.rim) ? (q) => max(o.d ? swell(q.D, o.d[0], o.d[1], gam) : 0, o.rim ? rimW * swell(1 - abs(dot(q.N, V)), o.rim[0], o.rim[1], 1) : 0) : b.g;
    out[n] = { ...b, ...o, g };
  }
  HATCH_OVER.set(key, out);
  return out;
}
// 三、8 共用部位（R5 乙）：原稿 "clear": { "<單元名或 kind 或 *>": 數字 }，單元也可以自己帶 clear。紙底淡掉多少：0＝照舊、1＝不墊紙底（後面、裡面的東西透上來）。
//   有 clear 的單元另外：不擋先畫的單元（彩稿、銅版、速寫）、銅版不塗白底、扁片也適用、不上紙紋（紙紋在透明殼上像髒斑）。沒寫 clear 逐位不變。
//   （R5 丙的漸層 { lit, dark } 與 rimLight 沒挑，不搬。）
function clearOf(U) {
  if (U.clear != null) return U.clear; const C = R.clear; if (!C) return 0;
  return C[U.name] ?? C[U.kind] ?? C['*'] ?? 0;
}
function groundSVG(U, el) { // 紙底：inner 不墊；clear 照比例淡
  if (U.inner) return '';
  const c = clearOf(U), g = paint({ fill: 'ground' });
  return !c ? el(g) : c >= 1 ? '' : el(g + ` fill-opacity="${fmt2(1 - c)}"`);
}

// 沿管面上一條曲線畫一條會斷的線：fn(x)→[u, th]（看不到的地方回 null 或落在背面就斷）；wfn(x, [u,th])→線寬，太細就斷
function surfaceLine(t, fn, a, b, step, wfn) {
  let s = null; const res = [];
  for (let x = a; x <= b + 1e-9; x += step) {
    const q = fn(x); if (!q || !t.inArc(q[1], t.arcAt(q[0]), 0.02)) { if (s) { s = null; } continue; }
    const w = wfn(x, q); const p = P2(t.S(q[0], q[1]));
    if (w > 0.18) { if (!s) { s = { p: [], w: [] }; res.push(s); } s.p.push(p); s.w.push(w); }
    else if (s) { s.p.push(p); s.w.push(0); s = null; }
  }
  return res;
}
// 主幹的細節（嘴、鼻孔、喉褶、耳後腺、肋溝、疣粒、背孔、尾環、赤紋邊；原稿有那一欄才畫）
function mainDetails(u0, u1) {
  const t = m.main, strokes = [], dots = [], lifts = [], liftDots = [], gold = [];
  const inR = (u) => u >= u0 && u <= u1;
  const lineOn = (fn, a, b, step, wfn) => surfaceLine(t, fn, a, b, step, wfn);
  // 嘴線：從吻端沿頭側到嘴角，嘴角上翹；上唇一道提白
  const MO = R.mouth, ua = MO ? MO.s0 * L : 0, ub = MO ? MO.s1 * L : 0;
  if (MO && inR(ua)) {
    const th = (u) => { const q = (u - ua) / (ub - ua); return MO.theta + MO.curl * smooth(0.8, 1, q); };
    strokes.push(...lineOn((u) => [u, th(u)], ua, ub, 1.2 / K(), (u) => { const q = (u - ua) / (ub - ua); return (0.8 + 2.4 * sin(PI * min(1, q * 1.1)) ** 0.6) * (q > 0.97 ? 0.5 : 1); }));
    lifts.push(...lineOn((u) => [u, th(u) + 0.11], ua + 4, ub - 8, 1.5 / K(), (u) => 1.8 * sin(PI * (u - ua) / (ub - ua))));
  }
  // 喉褶
  if (R.gular) { const u = R.gular.s * L, a = t.arcAt(u); if (inR(u) && a) {
      const s = { p: [], w: [] };
      for (let j = 0; j <= 18; j++) { const th = a[0] + 0.05 + 0.75 * j / 18; s.p.push(P2(t.S(u + 7 * sin(PI * j / 18), th))); s.w.push(1.9 * sin(PI * j / 18) ** 0.7); }
      strokes.push(s); } }
  // 鼻孔
  if (R.nostril) for (const sd of [-1, 1]) { const u = R.nostril.s * L, th = sd * R.nostril.theta;
    if (inR(u) && t.inArc(th, t.arcAt(u), 0.05)) {
      const c = P2(t.S(u, th)), ax = n2(sub2(P2(t.S(u + 3, th)), c)), poly = [];
      for (let i = 0; i < 14; i++) { const a = TAU * i / 14; poly.push([c[0] + ax[0] * 2.8 * cos(a) - ax[1] * 1.6 * sin(a), c[1] + ax[1] * 2.8 * cos(a) + ax[0] * 1.6 * sin(a)]); }
      strokes.push({ poly }); liftDots.push({ p: [c[0] + L2[0] * 2.6, c[1] + L2[1] * 2.6], r: 0.9 }); } }
  // 耳後腺：背光側的斷續輪廓＋腺孔
  const PA = R.parotoid, uP = PA ? PA.s * L : 0;
  if (PA) for (const sd of [-1, 1]) {
    if (!inR(uP)) continue;
    const c = P2(t.S(uP, sd * PA.theta));
    strokes.push(...lineOn((j) => { const a = TAU * j; return [uP + PA.su * 1.22 * cos(a), sd * PA.theta + PA.st * 1.18 * sin(a)]; }, 0, 1, 1 / 70,
      (j, q) => { const p = P2(t.S(q[0], q[1])), nv = n2(sub2(p, c)); return 1.05 * smooth(0.15, 0.85, -(nv[0] * L2[0] + nv[1] * L2[1])) * (0.55 + 0.45 * noise1(j * 18, 21)); }));
    const pr = rng(31 + sd);
    for (let i = 0; i < 18; i++) {
      const a = TAU * pr(), q = sqrt(pr()) * 0.9, u = uP + PA.su * q * cos(a), th = sd * PA.theta + PA.st * q * sin(a);
      if (!t.inArc(th, t.arcAt(u), 0.06)) continue;
      dots.push({ p: P2(t.S(u, th)), r: 0.9 + 0.7 * pr() });
    }
  }
  // 肋溝
  const CO = R.costal;
  if (CO) for (const g of m.grooves) {
    if (!inR(g)) continue;
    strokes.push(...lineOn((q) => [g + 1.4 * sin(PI * q), mix(CO.t0, CO.t1, q)], 0, 1, 1 / 44,
      (q) => (0.3 + 2.4 * sin(PI * q) ** 0.6) * (0.45 + 0.55 * t.shade(g, mix(CO.t0, CO.t1, q)).D)));
  }
  // 疣粒：背光側一彎點刻＋細弧，受光側一點提白（只在亮處）
  for (const wt of m.warts) {
    if (!inR(wt.u) || !t.inArc(wt.t, t.arcAt(wt.u), 0.12)) continue;
    const c = P2(t.S(wt.u, wt.t)), r2 = wt.r * K() * 0.9, sh = t.shade(wt.u, wt.t);
    const base = atan2(-L2[1], -L2[0]), nd = 3 + floor(wt.r);
    for (let i = 0; i < nd; i++) { const a = base + (i / (nd - 1) - 0.5) * 2.2; dots.push({ p: [c[0] + r2 * cos(a), c[1] + r2 * sin(a)], r: 0.5 + 0.5 * hash(i, floor(wt.u), 4) }); }
    const s = { p: [], w: [] }; for (let i = 0; i <= 10; i++) { const a = base + (i / 10 - 0.5) * 1.9; s.p.push([c[0] + r2 * 1.12 * cos(a), c[1] + r2 * 1.12 * sin(a)]); s.w.push(0.9 * sin(PI * i / 10) * (0.5 + sh.D)); }
    strokes.push(s);
    if (sh.D < 0.72) liftDots.push({ p: [c[0] + L2[0] * r2 * 0.4, c[1] + L2[1] * r2 * 0.4], r: max(0.6, r2 * 0.25) });
  }
  // 背上的腺孔列
  const PO = R.pores, pr = PO ? rng(PO.seed) : null;
  if (PO) for (const tt of PO.theta) for (const sd of [-1, 1]) {
    for (let u = PO.s0 * L; u <= PO.s1 * L; u += PO.step * (0.8 + 0.4 * pr())) {
      const th = sd * tt + (pr() - 0.5) * 0.06;
      if (!inR(u) || !t.inArc(th, t.arcAt(u), 0.08)) continue;
      if (t.stripe(u, th) > 0.3) continue;
      dots.push({ p: P2(t.S(u, th)), r: 1.0 + 0.4 * pr() });
    }
  }
  // 顆粒（三、8：pattern 的 grains 加進 R.grains；沒寫＝不畫）：墨點（砂糖、粗皮）或提白點（light：銀點，要 wet 才看得到）
  //   三、8 補件（編輯部自訂 12-08；有寫 fill 或 op 才走這條，沒寫逐位不變）：自己的顏色（調色盤鍵，異色照換）、不透明度、半徑（畫面 px，不夾到 1.3），
  //   不綁 wet；只進彩稿、裁在單元外形裡（不溢出外框）。
  const grainsC = [];
  for (const G of R.grains || []) {
    const gr = rng(G.seed ?? 1), [sa, sb] = G.s || [0.1, 0.9], [ta, tb] = G.th || [-2.6, 2.6], [r0, r1] = G.r || [0.8, 1.6];
    const cg = (G.fill != null || G.op != null) ? { fill: G.fill || 'sheen', op: G.op ?? 0.9, cls: [r0, (r0 + r1) / 2, r1], dots: [] } : null;
    for (let i = 0; i < (G.n ?? 200); i++) {
      const u = mix(sa, sb, gr()) * L, th = mix(ta, tb, gr()), rr = mix(r0, r1, gr());
      if (!inR(u) || !t.inArc(th, t.arcAt(u), 0.05)) continue;
      (cg ? cg.dots : G.light ? liftDots : dots).push({ p: P2(t.S(u, th)), r: rr });
    }
    if (cg && cg.dots.length) grainsC.push(cg);
  }
  // 尾環
  const TR = R.tailRings;
  if (TR) for (let u = TR.s0 * L; u < L - 25; u += TR.step) {
    if (!inR(u)) continue;
    const a = t.arcAt(u); if (!a) continue;
    strokes.push(...lineOn((q) => [u, mix(a[0], a[1], q)], 0, 1, 1 / 30, (q, qq) => 1.3 * clamp((t.shade(u, qq[1]).D - 0.3) / 0.5) * sin(PI * q) ** 0.5));
  }
  // 赤紋邊：細墨線（陰面略粗、會斷）＋往裡一點的描金
  for (const pc of m.pieces) {
    if (pc.ub < u0 || pc.ua > u1) continue;
    for (const side of [-1, 1]) {
      const edge = (u, inset) => { const s = m.stripeAt(u).find((x) => x.p === pc); if (!s) return null; const rho = t.rho(u); return [u, side < 0 ? s.lo + inset / rho : s.hi - inset / rho]; };
      const a = max(u0, pc.ua), b = min(u1, pc.ub);
      strokes.push(...lineOn((u) => edge(u, 0), a, b, 1.8 / K(), (u, q) => (0.6 + 1.1 * t.shade(q[0], q[1]).D) * (noise1(u / 6, 40 + side + pc.seed) > 0.17 ? 1 : 0)));
      gold.push(...lineOn((u) => edge(u, 1.4), a, b, 1.6 / K(), (u, q) => { const s0 = m.stripeAt(u).find((x) => x.p === pc); if (!s0) return 0; const p = P2(t.S(q[0], q[1])), cc = P2(t.S(u, s0.c)), nv = n2(sub2(p, cc)); return (0.5 + 0.9 * noise1(u / 9, 90 + side + pc.seed)) * smooth(0.45, 0.62, noise1(u / 16, 95 + side + pc.seed)) * smooth(0.05, 0.6, nv[0] * L2[0] + nv[1] * L2[1]) * smooth(0, 8, min(u - pc.ua, pc.ub - u)); }));
    }
  }
  return { strokes, dots, lifts, liftDots, gold, ...(grainsC.length ? { grainsC } : {}) };
}

// 一個單元的墨線（排線、點刻、細節）
function unitInk(U) {
  const H = U.K.hatch, t = U.t;
  const strokes = [];
  strokes.push(...ringHatch(t, U.u0, U.u1, H.ring));
  if (H.long) strokes.push(...longHatch(t, U.u0, U.u1, H.long));
  if (H.diag) strokes.push(...longHatch(t, U.u0, U.u1, H.diag));
  const prob0 = (s) => s.m > 0.5 ? clamp((s.D - 0.08) / 0.4) * 0.7 : 0.2 * smooth(0.18, 0.34, s.D) * (1 - smooth(0.62, 0.78, s.D)) + 0.2 * smooth(0.86, 0.95, s.D);
  const sk = U.stipK; // 原稿 stipple（見 stipOf）：1＝照舊；只調皮膚上的點刻，花紋（stripe）裡的點刻不動
  const skinDots = stipple(t, U.u0, U.u1, {
    sp: U.K.stipple, seed: U.K.seed ?? ((202 + t.L) | 0),
    prob: sk === 1 ? prob0 : (s) => (s.m > 0.5 ? 1 : sk) * prob0(s),
    rad: (s, r) => s.m > 0.5 ? 0.42 + 0.45 * r : 0.34 + 0.4 * r,
  });
  const det = { strokes: [], dots: [], lifts: [], liftDots: [], gold: [], ...(U.K.details ? U.K.details(U) : {}) };
  return { strokes, dots: skinDots.concat(det.dots), det };
}
// 趾：兩道關節褶＋趾尖一點提白
function toeDetails(U) {
  const t = U.t, det = { strokes: [], liftDots: [] };
  for (const q of [0.36, 0.64]) { const u = q * t.L, a = t.arcAt(u); if (!a) continue; const s = { p: [], w: [] };
    for (let j = 0; j <= 10; j++) { const th = mix(a[0], a[1], j / 10); s.p.push(P2(t.S(u, th))); s.w.push(0.8 * sin(PI * j / 10)); } det.strokes.push(s); }
  const u = t.L * 0.88, a = t.arcAt(u); if (a) { const th = mix(a[0], a[1], 0.4); det.liftDots.push({ p: P2(t.S(u, th)), r: 1.2 * K() }); }
  return det;
}
// 腿：出身體處一道褶
function legDetails(U) {
  const t = U.t, det = { strokes: [] };
  const u = t.uExit + 3, a = t.arcAt(u);
  if (a) { const s = { p: [], w: [] }; for (let j = 0; j <= 14; j++) { const th = mix(a[0], a[1], j / 14); s.p.push(P2(t.S(u + 2 * sin(PI * j / 14), th))); s.w.push(1.7 * sin(PI * j / 14) ** 0.8 * t.shade(u, th).D); } det.strokes.push(s); }
  return det;
}
function unitOutline(U) {
  const [wmin, wmax] = U.K.outw;
  return U.outline.map((sp) => outlineStroke(sp.pts(), { wmin, wmax, rampIn: sp.rampIn, rampOut: sp.rampOut })).filter(Boolean);
}
function unitWash(U) {
  const t = U.t, wet = U.wet;
  const glaze = [0.62, 0.74, 0.86].map((th) => regionPolys(t, U.u0, U.u1, (u, a) => t.shadeS(u, a).D > th, 3));
  if (!wet) return { glaze, sky: [], lift: [], gilt: [], core: [], glow: [] }; // 啞光：沒有反光、提白、熔金、描金
  const sky = regionPolys(t, U.u0, U.u1, (u, a) => t.shadeS(u, a).sp > 0.16);
  // 流金（三、8 補件，編輯部自訂 12-08）：管有 giltShade（larva gildFlow 設的）時，熔金、描金照它的明暗算（節的鼓起不算進去：金沿身體流成一道，不在每節亮處各冒一塊）；沒有＝照舊
  const tg = t.giltShade ? Object.assign(Object.create(t), { shade: t.giltShade }) : t;
  const glow = !U.K.glow ? [] : (U.layer === 'head' ? [0.4, 0.56] : [0.3, 0.47]).map((th) => regionPolys(tg, U.u0, U.u1, (u, a) => tg.shade(u, a).sp > th, 2.2));
  const lift = [0.36, 0.5].map((th) => regionPolys(t, U.u0, U.u1, (u, a) => t.shade(u, a).sp > th, 2));
  // 描金：沿身體流過濕亮帶的細金線（不是一塊金）
  const gilt = !U.K.gilt ? [] : longHatch(tg, U.u0, U.u1, { h: 3.0, W: 1.9, c: 0, ds: 2.6, g: (q) => smooth(0.34, 0.8, q.sp) * (1 - 0.4 * q.m) * wet });
  const core = regionPolys(t, U.u0, U.u1, (u, a) => t.shade(u, a).sp > 0.8, 2);
  return { glaze, sky, lift, gilt, core, glow };
}
// ---------------------------------------------------------------- 底色分區（zones）
// 一個單元裡兩到三塊不同底色（背／腹／喉、一道深色眼後線、幾塊斑）。只換底色，不改排線。
//   原稿 "zones":[{ fill:'belly', alpha?:'bellyA', th:[lo,hi], s:[s0,s1], soft?:5, round?:true, signed?:true, units?:[名…], onlyIn?:[片段…] }]
//   th＝截面角度範圍（0 背中線、π 腹中線；預設兩側對稱用 |th|，signed:true＝照正負：負＝近側）；s＝沿這根管的位置（0～1）；
//   round:true＝在那個範圍裡畫成橢圓（斑）；soft＝交界的柔度（畫面 px）；units＝套到哪些單元（預設＝主幹的單元）。
//   部位模組的單元自己帶 zones:[…]（s 照它自己那根管）。後寫的區蓋前面的。顏色是調色盤的鍵，異色、形態照樣換。
function zonesOf(U) {
  if (U.flat) return [];
  return (R.zones || []).filter((Z) => (Z.units ? Z.units.includes(U.name) : U.t === m.main)).concat(U.zones || []);
}
function zoneIv(Z, t, u) { // 這一圈截面上分區佔的角度區間（帶號），[lo, hi, 編號]
  const s = u / t.L, [s0, s1] = Z.s || [0, 1], [lo, hi] = Z.th || [0, PI];
  if (Z.round) {
    const q = (s - (s0 + s1) / 2) / ((s1 - s0) / 2); if (abs(q) >= 1) return [];
    const c = (lo + hi) / 2, h = (hi - lo) / 2 * sqrt(1 - q * q);
    return Z.signed ? [[c - h, c + h, 0]] : [[c - h, c + h, 0], [-c - h, -c + h, 1]];
  }
  if (s < s0 || s > s1) return [];
  if (Z.signed) return [[lo, hi, 0]];
  if (lo <= 1e-9) return [[-hi, hi, 0]];
  if (hi >= PI - 1e-9) return [[lo, TAU - lo, 0]];
  return [[lo, hi, 0], [-hi, -lo, 1]];
}
// 分區的 tone（三、7 共用部位，編輯部自訂）：分區寫 "tone": 1.15＝那一塊皮膚淺一點（排線疏、點刻少），0.85＝深一點；沒寫＝只換底色（跟以前一樣）。
//   銅版、速寫只有一張，所以只算原色看得到的分區（onlyIn 不含 default 的不算）。交界跟著 soft 柔過去。
function toneFn(U) {
  if (U.flat) return null;
  const zs = zonesOf(U).filter((Z) => Z.tone != null && inDefault(Z));
  if (!zs.length) return null;
  for (const Z of zs) if (!(Z.tone > 0)) throw new Error(`分區的 tone 要是大於 0 的數字（現在是 ${Z.tone}）`);
  const t = U.t;
  return (u, th) => {
    let f = 1;
    for (const Z of zs) {
      const [s0, s1] = Z.s || [0, 1], soft = Z.soft ?? 5, su = 2 * soft / K();
      const out = max(s0 * t.L - u, u - s1 * t.L, 0); if (out >= su) continue;
      const uc = clamp(u, s0 * t.L, s1 * t.L), ivs = zoneIv(Z, t, uc); if (!ivs.length) continue;
      const ew = max(0.02, soft / max(1, t.rho(uc) * K()));
      let d = Infinity;
      for (const [lo, hi] of ivs) for (const sh of [-TAU, 0, TAU]) { const x = th + sh; d = min(d, x < lo ? lo - x : x > hi ? x - hi : 0); }
      const w = (1 - smooth(0, ew, d)) * (1 - smooth(0, su, out));
      if (w > 0) f = mix(f, Z.tone, w);
    }
    return f;
  };
}
// 分區的形狀（畫面多邊形）：沿管掃截面；碰到輪廓的那一邊往外推出去（之後模糊才不會在輪廓邊留一圈本色），
// 分區接到單元的頭尾時也多掃一段（相鄰單元接縫處不留本色）
function zonePolys(U, Z) {
  const t = U.t, pad = 3 * (Z.soft ?? 5) / K(), [s0, s1] = Z.s || [0, 1];
  const ua = max(s0 * t.L, U.u0 - pad), ub = min(s1 * t.L, U.u1 + pad);
  if (ub <= ua) return [];
  const n = max(2, ceil((ub - ua) / (max(3, Z.soft ?? 5) / K()))), runs = new Map(), out = []; // 交界反正要模糊：取樣間距跟著柔度，檔案小
  for (let i = 0; i <= n; i++) {
    const u = mix(ua, ub, i / n), arc = t.arcAt(u), seen = new Set();
    if (arc) for (const [lo, hi, id] of zoneIv(Z, t, u)) for (const sh of [-TAU, 0, TAU]) {
      const a = max(lo + sh, arc[0]), b = min(hi + sh, arc[1]); if (b - a < 1e-3) continue;
      const key = id + ':' + sh; seen.add(key);
      let r = runs.get(key); if (!r) { r = { L: [], R: [] }; runs.set(key, r); out.push(r); }
      r.L.push(P2(t.S(u, a, lo + sh < arc[0] ? 1.4 : 1))); r.R.push(P2(t.S(u, b, hi + sh > arc[1] ? 1.4 : 1)));
    }
    for (const k of [...runs.keys()]) if (!seen.has(k)) runs.delete(k);
  }
  return out.filter((r) => r.L.length > 1).map((r) => r.L.concat(r.R.reverse()));
}
function stripePolys(u0, u1, bleed, jitSeed) {
  const t = m.main, out = [];
  for (const pc of m.pieces) {
    const ua = max(u0, pc.ua), ub = min(u1, pc.ub); if (ub <= ua) continue;
    const Lf = [], Rt = [];
    for (let u = ua; u <= ub + 1e-6; u += 1.6 / K()) {
      const s = m.stripeAt(u).find((x) => x.p === pc), arc = t.arcAt(u); if (!s || !arc) continue;
      const rho = t.rho(u);
      const b1 = bleed ? bleed * (0.5 + 1.0 * noise1(u / 8 + pc.seed, jitSeed)) / rho : 0;
      const b2 = bleed ? bleed * (0.5 + 1.0 * noise1(u / 8 + pc.seed + 50, jitSeed)) / rho : 0;
      const lo = clamp(s.lo - b1, arc[0] + 0.02, arc[1] - 0.02), hi = clamp(s.hi + b2, arc[0] + 0.02, arc[1] - 0.02);
      if (hi - lo < 0.004) continue;
      Lf.push(P2(t.S(u, lo))); Rt.push(P2(t.S(u, hi)));
    }
    if (Lf.length > 1) out.push(Lf.concat(Rt.reverse()));
  }
  return out;
}
// 金箔的接縫（只有金箔異色用）：順著身體表面的方格
function leafSeams(U) {
  if (!U.K.leaf) return [];
  const t = U.t, out = [], st = 44 / K();
  for (let iu = ceil(U.u0 / st); iu * st <= U.u1; iu++) {
    const u = iu * st + (hash(iu, 1, 61) - 0.5) * 6, a = t.arcAt(u); if (!a) continue;
    let s = null;
    for (let j = 0; j <= 30; j++) { const th = mix(a[0], a[1], j / 30), ok = noise1(j / 5 + iu * 3, 62) > 0.3; const p = P2(t.S(u, th)); if (ok) { if (!s) { s = { p: [], w: [] }; out.push(s); } s.p.push(p); s.w.push(0.75); } else if (s) { s = null; } }
  }
  const hs = 42 / K(), ds = 3 / K();
  let maxR = 0; for (let u = U.u0; u <= U.u1; u += 4) maxR = max(maxR, t.rho(u));
  for (let id = ceil(-PI * maxR / hs); id * hs <= PI * maxR; id++) {
    let s = null;
    for (let iu = ceil(U.u0 / ds); iu * ds <= U.u1; iu++) {
      const u = iu * ds, rho = t.rho(u); if (rho < 3) { s = null; continue; }
      const th = id * hs / rho, ok = noise1(u / 30 + id * 7, 63) > 0.32 && t.inArc(th, t.arcAt(u), 0.05);
      if (ok) { if (!s) { s = { p: [], w: [] }; out.push(s); } s.p.push(P2(t.S(u, th))); s.w.push(0.7); } else s = null;
    }
  }
  return out;
}

// ---------------------------------------------------------------- 眼睛
const PUPILS = { round: [0.3, 0.3], v: [0.1, 0.42] };
// 眼圈：原稿 eye.ring＝{ w:寬（世界單位）, fill?:調色盤鍵（預設 eyeRing）, alpha?:調色盤鍵, onlyIn? }
const RING = R.eye && R.eye.ring ? R.eye.ring : null;
if (RING && !(RING.w > 0)) throw new Error('原稿 eye.ring 要寫寬度 w（世界單位，大於 0）');
const RING_D = RING && inDefault(RING); // 原色看得到眼圈（銅版、速寫才畫）
function eyeParts(e) {
  const sp = (dir) => P2(add(e.Ce, mul(dir, e.re)));
  const onRim = (d) => dot(d, V) >= 0 ? d : norm(sub(d, mul(V, dot(d, V))));
  const cap = (alphaH, alphaV, n = 48, shift = 0) => {
    const o = [];
    for (let i = 0; i < n; i++) {
      const ps = TAU * i / n, s2 = sin(ps) ** 2, al = mix(alphaH, alphaV, s2) * PI / 180;
      const d = norm(add(mul(e.g, cos(al)), mul(add(mul(e.h, cos(ps)), mul(e.v, sin(ps) + shift)), sin(al))));
      o.push(sp(onRim(d)));
    }
    return o;
  };
  const opening = cap(72, 50, 56, -0.06);
  const iris = cap(46, 46, 48);
  const pupil = [];
  // 瞳孔：原稿 eye.pupil＝'h'（橫橢圓，預設）／'round'（圓）／'v'（直縫）／[橫, 直]（自訂半徑，眼球方向的比例）
  const PU = R.eye.pupil || 'h', PR = PUPILS[PU] || PU;
  for (let i = 0; i < 36; i++) {
    const ps = TAU * i / 36;
    const d = PU === 'h' ? norm(add(e.g, add(mul(e.h, 0.44 * cos(ps)), mul(e.v, 0.15 * sin(ps) * (1 + 0.2 * cos(ps) ** 2)))))
      : norm(add(e.g, add(mul(e.h, PR[0] * cos(ps)), mul(e.v, PR[1] * sin(ps)))));
    pupil.push(sp(onRim(d)));
  }
  const pc = sp(e.g), hl = sp(onRim(norm(add(HV, mul(e.g, 0.25)))));
  const dc = P2(e.Cd), dr = e.rd * K();
  // 眼圈（原稿 eye.ring）：眼睛開口外一圈淡色環，w＝寬（世界單位）
  const ringO = RING ? expandPoly(opening, P2(e.Ce), RING.w * K()) : null;
  return { c: P2(e.Ce), r: e.re * K(), dc, dr, opening, iris, pupil, pc, hl, e, ringO };
}
// 眼瞼的隆起：當成一顆球，排線沿著球的緯線
function domeInk(E, headPoly) {
  const e = E.e, strokes = [], st = 3.8 / (e.rd * K());
  const w2 = norm(cross(e.h, e.g));
  const pt = (al, ps) => norm(add(mul(e.h, cos(al)), mul(add(mul(e.g, cos(ps)), mul(w2, sin(ps))), sin(al))));
  for (let al = 0.32; al <= PI - 0.32; al += st) {
    let cur = null;
    for (let j = 0; j <= 72; j++) {
      const d = pt(al, TAU * j / 72);
      if (dot(d, V) <= 0.03 || dot(d, e.g) < -0.25) { cur = null; continue; }
      const P = add(e.Cd, mul(d, e.rd)), sh = shadeN(d, P, 0, 1, 0);
      const w = 1.7 * swell(sh.D, 0.32, 0.94), p = P2(P);
      if (w > 0.2) { if (!cur) { cur = { p: [], w: [] }; strokes.push(cur); } cur.p.push(p); cur.w.push(w); }
      else if (cur) { cur.p.push(p); cur.w.push(0); cur = null; }
    }
  }
  // 輪廓：露在頭外面的地方粗，落在頭上的地方只是一道淺褶
  const out = { p: [], w: [] };
  for (let i = 0; i <= 80; i++) {
    const a = TAU * i / 80, p = [E.dc[0] + E.dr * cos(a), E.dc[1] + E.dr * sin(a)];
    const f = smooth(-0.35, 0.8, -(cos(a) * L2[0] + sin(a) * L2[1]));
    out.p.push(p); out.w.push((0.4 + 3.6 * f) * (inPoly(p, headPoly) ? 0.32 : 1));
  }
  strokes.push(out);
  return strokes;
}
function eyeInk(E, closed = false) {
  const strokes = [], dots = [];
  const { c, r, opening, iris, pupil, pc } = E;
  if (closed) {
    const n = opening.length, ax = n2(sub2(opening[0], opening[n / 2])), nx = [-ax[1], ax[0]];
    const up = nx[1] < 0 ? 1 : -1;
    const mid = [(opening[0][0] + opening[n / 2][0]) / 2, (opening[0][1] + opening[n / 2][1]) / 2];
    const half = hypot(opening[0][0] - opening[n / 2][0], opening[0][1] - opening[n / 2][1]) / 2;
    for (let k = -3; k <= 3; k++) {
      if (k === 0) continue; const s = { p: [], w: [] };
      for (let i = 0; i <= 20; i++) { const q = i / 20 * 2 - 1, y = (k * r * 0.17 - (1 - q * q) * r * 0.12) * up; s.p.push([mid[0] + ax[0] * q * half * (0.95 - abs(k) * 0.08) + nx[0] * y, mid[1] + ax[1] * q * half * (0.95 - abs(k) * 0.08) + nx[1] * y]); s.w.push(1.1 * sin(PI * i / 20) * (k > 0 ? 0.7 : 1.2)); }
      strokes.push(s);
    }
    const s = { p: [], w: [] };
    for (let i = 0; i <= 24; i++) { const q = i / 24 * 2 - 1, y = -(1 - q * q) * r * 0.1 * up; s.p.push([mid[0] + ax[0] * q * half + nx[0] * y, mid[1] + ax[1] * q * half + nx[1] * y]); s.w.push(2.4 * sin(PI * i / 24) ** 0.5); }
    strokes.push(s);
    const o = { p: [], w: [] }; for (let i = 0; i <= n; i++) { o.p.push(opening[i % n]); o.w.push(0.7); } strokes.push(o);
    return { strokes, dots };
  }
  // 虹膜：從瞳孔放射的細線＋虹膜邊的暗環＋金點
  for (let i = 0; i < 44; i++) {
    const a = i / 44, ip = iris[floor(a * iris.length) % iris.length], pp = pupil[floor(a * pupil.length) % pupil.length];
    const s = { p: [], w: [] };
    for (let j = 0; j <= 6; j++) { const q = j / 6; s.p.push([mix(pp[0], ip[0], q), mix(pp[1], ip[1], q)]); s.w.push((0.3 + 0.45 * hash(i, 2, 3)) * sin(PI * q) * (q > 0.5 ? 1.2 : 0.7)); }
    strokes.push(s);
  }
  { const s = { p: [], w: [] }; for (let i = 0; i <= iris.length; i++) { s.p.push(iris[i % iris.length]); s.w.push(1.4); } strokes.push(s); }
  const ir = rng(77 + E.e.sd);
  for (let i = 0; i < 24; i++) { const a = ir(), q = 0.45 + 0.5 * ir(); const ip = iris[floor(a * iris.length)], dx = ip[0] - pc[0], dy = ip[1] - pc[1]; dots.push({ p: [pc[0] + dx * q, pc[1] + dy * q], r: 0.4 + 0.45 * ir() }); }
  strokes.push({ poly: pupil, solid: true });
  // 開口邊：上眼瞼厚、下緣細
  { const s = { p: [], w: [] }; const n = opening.length;
    for (let i = 0; i <= n; i++) { const p = opening[i % n], nv = n2(sub2(p, c)); s.p.push(p); s.w.push(0.8 + 2.6 * smooth(-0.2, 0.7, -nv[1]) + 0.7 * smooth(-0.3, 0.8, -(nv[0] * L2[0] + nv[1] * L2[1]))); }
    strokes.push(s); }
  return { strokes, dots };
}

// ---------------------------------------------------------------- 投影（地上，不跟身體動）
function shadowPolys(w0 = 1) {
  const polys = [];
  const one = (t, u0 = 0, u1 = t.L) => {
    const Lf = [], Rt = [];
    for (let u = u0; u <= u1 + 1e-6; u += 4 / K()) {
      const f = t.fr(min(u, u1)), c = f.C, g = sub(c, mul(LGT, c[2] / LGT[2])); g[2] = 0;
      const tt = norm([f.T[0], f.T[1], 0]), nn = [-tt[1], tt[0], 0], w = (f.a * 0.9 + f.b * 0.2) * w0;
      Lf.push(P2(add(g, mul(nn, w)))); Rt.push(P2(sub(g, mul(nn, w))));
    }
    polys.push(Lf.concat(Rt.reverse()));
  };
  one(m.main);
  for (const l of m.limbs) { one(l.leg); for (const t of l.toes) one(t); }
  for (const U of PART_UNITS) if (U.shadow !== false && U.layer !== 'lids' && inDefault(U)) { if (U.flat) flatShadow(U, w0, polys); else one(U.t, U.u0, U.u1); }
  return polys;
}

// ---------------------------------------------------------------- 組 SVG
const VB = 'viewBox="0 0 1200 900" width="1200" height="900"';
const svgDoc = (defs, body) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ${VB}><defs>${defs}</defs>${body}</svg>\n`;
const grainFilter = (id, seed = 4) =>
  `<filter id="${id}" x="0" y="0" width="1200" height="900" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">` +
  `<feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="${seed}" result="t"/>` +
  `<feColorMatrix in="t" values="0 0 0 0 .1 0 0 0 0 .08 0 0 0 0 .07 -1.3 0 0 0 .66" result="g"/>` +
  `<feColorMatrix in="t" values="0 0 0 0 .94 0 0 0 0 .89 0 0 0 0 .78 1.4 0 0 0 -.86" result="w"/>` +
  `<feTurbulence type="fractalNoise" baseFrequency=".013" numOctaves="3" seed="${seed + 5}" result="b"/>` +
  `<feColorMatrix in="b" values="0 0 0 0 .1 0 0 0 0 .08 0 0 0 0 .07 ${R.grainBlot == null ? '.8' : fmt(0.8 * R.grainBlot)} 0 0 0 ${R.grainBlot == null ? '-.36' : fmt(-0.36 * R.grainBlot)}" result="bl"/>` + // 三、9 grainBlot：紙紋大斑的濃淡倍數（白身體上像髒斑；0＝不要；沒寫＝照舊）
  `<feMerge><feMergeNode in="bl"/><feMergeNode in="g"/><feMergeNode in="w"/></feMerge></filter>`;
// 錘紋：金箔上一個個小錘痕的明暗與閃光
const hammerFilter = (id, region) =>
  `<filter id="${id}" ${region} color-interpolation-filters="sRGB">` +
  `<feTurbulence type="fractalNoise" baseFrequency=".11" numOctaves="2" seed="21" result="n"/>` +
  `<feDiffuseLighting in="n" surfaceScale="2.4" diffuseConstant="1.05" lighting-color="#fff" result="d"><feDistantLight azimuth="225" elevation="52"/></feDiffuseLighting>` +
  `<feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1="1.25" k2="0" result="c"/>` +
  `<feSpecularLighting in="n" surfaceScale="2.4" specularConstant=".8" specularExponent="18" lighting-color="#fff3cf" result="s"><feDistantLight azimuth="225" elevation="52"/></feSpecularLighting>` +
  `<feComposite in="c" in2="s" operator="arithmetic" k2="1" k3=".5" result="cs"/>` +
  `<feComposite in="cs" in2="SourceAlpha" operator="in"/></filter>`;
const ink2alpha = (id, col, pencil = false) =>
  `<filter id="${id}" x="0" y="0" width="1200" height="900" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">` +
  `<feColorMatrix values="0 0 0 0 ${col[0]} 0 0 0 0 ${col[1]} 0 0 0 0 ${col[2]} -.38 -.38 -.38 1.14 0" result="a"/>` +
  (pencil ? `<feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="12" result="t"/><feColorMatrix in="t" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.6 0 0 0 -.1" result="ta"/><feComposite in="a" in2="ta" operator="in"/>` : '') +
  `</filter>`;
const hex2 = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(3));
const gradStops = (st) => st.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('');
const giltDefs = (id) => !R.gilt ? '' : `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="88" y2="112" spreadMethod="reflect">${gradStops(R.gilt)}</linearGradient><linearGradient id="${id}q" href="#${id}" xlink:href="#${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="352" y2="448" spreadMethod="reflect"/>`;

// ---------------------------------------------------------------- 扁片（羽片、鰭這種薄東西）
// 不是管：一條羽軸（3D 點，根→尖）＋兩側寬（世界單位）＋片的法向。只有一個外形、一個明暗；
// 墨線＝羽軸＋一排斜向尖端的羽枝（直線，依明暗分三種粗細）＋細外框。彩稿、銅版、速寫、剪影、投影都有，比一根扁管省很多。
//   ctx.flat({ pts:[[x,y,z]…], w:[[s, 左寬, 右寬?]…]（s＝0 根～1 尖）, normal?:[x,y,z]（片的法向，預設 Z＝平躺）,
//              barbs?:{ step:2.6（畫面 px）, angle:38（度，跟羽軸的夾角）, W:1（最粗）, side:'both'|'left'|'right'|'none' },
//              rachis?:1.4（羽軸根部粗，畫面 px；0＝不畫）, layer, after?/before?, fill?/alpha?, wet?, onlyIn?, shadow?, silhouette?, name? })
function flatPiece(o) {
  if (!o || !Array.isArray(o.pts) || o.pts.length < 2) throw new Error('ctx.flat 要有 pts（至少兩個 3D 點：根→尖）');
  if (!Array.isArray(o.w) || !o.w.length) throw new Error('ctx.flat 要有 w：[[s, 左寬, 右寬?]…]');
  const { pts, w, normal, barbs, rachis, step, marks, dots, veins, res, ...rest } = o;
  const { C, L: Lr, du } = resample(catmull(pts, 16), step || 1.5);
  const ws = w.length === 1 ? [[0, ...w[0].slice(1)], [1, ...w[0].slice(1)]] : w;
  const fl = monotone(ws.map((r) => r[0]), ws.map((r) => r[1])), fr = monotone(ws.map((r) => r[0]), ws.map((r) => r[2] ?? r[1]));
  const N = norm(normal || Z), n = C.length, side = [], lw = [], rw = [];
  for (let i = 0; i < n; i++) {
    const T = norm(sub(C[min(n - 1, i + 1)], C[max(0, i - 1)]));
    let sd = cross(N, T); if (len(sd) < 1e-6) sd = cross(Z, T); if (len(sd) < 1e-6) sd = [1, 0, 0];
    side.push(norm(sd)); lw.push(max(0, fl(i / (n - 1)))); rw.push(max(0, fr(i / (n - 1))));
  }
  // 外形只取 6～20 站（羽片的邊很順，多了只是檔案大）；羽枝仍照細的羽軸取點
  const ms = res || max(6, min(20, round(Lr / 4))), idx = [...Array(ms + 1).keys()].map((k) => round(k * (n - 1) / ms));
  const outline = idx.map((i) => add(C[i], mul(side[i], lw[i]))).concat(idx.map((i) => sub(C[i], mul(side[i], rw[i]))).reverse());
  const fo = { C, du, side, lw, rw, N, outline, barbs: barbs || {}, rachis: rachis ?? 1.4 };
  if (marks || dots || veins) { fo.marks = marks || []; fo.dots = dots ? [].concat(dots) : []; if (veins) fo.veins = [].concat(veins); } // 扁片上的花紋（三、8，見 flatMarks）；沒寫就沒有這兩欄
  return { ...rest, kind: rest.kind || 'flat', flat: fo };
}
// 相機定了之後：外形、明暗、羽枝、羽軸
function flatPrep(U) {
  const F = U.flat, n = F.C.length, N = dot(F.N, V) < 0 ? mul(F.N, -1) : F.N; // 看得到的那一面
  const sh = F.C.map((c) => shadeN(N, c, 0, 1, 0, U.wet)), D = sh.reduce((a, q) => a + q.D, 0) / n;
  U.poly = F.outline.map(P2);
  const cs = F.C.map(P2), acc = [0];
  for (let i = 1; i < n; i++) acc.push(acc[i - 1] + hypot(cs[i][0] - cs[i - 1][0], cs[i][1] - cs[i - 1][1]));
  const B = { step: 2.6, angle: 38, W: 1, side: 'both', ...F.barbs }, lines = [];
  const sides = B.side === 'none' ? [] : B.side === 'left' ? [1] : B.side === 'right' ? [-1] : [1, -1];
  let i = 0, k = 0;
  for (let a = B.step * 0.6; a < acc[n - 1]; a += B.step, k++) {
    while (i < n - 1 && acc[i] < a) i++;
    for (const sg of sides) {
      const wi = sg > 0 ? F.lw[i] : F.rw[i]; if (wi * K() < 1.2) continue;
      const j = min(n - 1, i + round(wi / Math.tan(B.angle * PI / 180) / F.du)), wj = sg > 0 ? F.lw[j] : F.rw[j];
      const wd = B.W * (0.25 + 0.75 * swell(sh[i].D, 0.1, 0.9)) * (0.8 + 0.4 * hash(k, sg, 5)) * (1 - 0.45 * i / (n - 1));
      if (wd < 0.2) continue;
      lines.push({ a: cs[i], b: P2(add(F.C[j], mul(F.side[j], sg * wj * 0.96))), w: wd });
    }
  }
  const strokes = F.rachis > 0 ? [{ p: cs, w: cs.map((_, q) => F.rachis * (1 - 0.8 * q / (n - 1))) }] : [];
  U.ink = { strokes, lines, dots: [], det: { strokes: [], dots: [], lifts: [], liftDots: [], gold: [] } };
  U.out = []; U.wash = null; U.zs = [];
  U.fl = { shadeOp: clamp((D - 0.45) * 0.9, 0, 0.5), sheenOp: U.wet * smooth(TONE.hl0, TONE.hl1, max(...sh.map((q) => q.sp))) * 0.5 };
  if (F.marks) flatMarks(U);
}
// 扁片上的花紋（三、8 核心，編輯部自訂 12-08；給蛾蝶翅的眼紋、橫帶、星點，花瓣的分色。外觀等樣張，這裡只是底層開關，沒寫＝逐位不變）
//   ctx.flat({ …, marks:[{ fill, alpha?, s:[s0,s1], v:[v0,v1], round?:true, soft?:0, over?:false, onlyIn? }…],
//                  dots:{ n, seed?:1, s?:[0,1], v?:[-1,1], r?:[0.6,1.6], fill, alpha?, onlyIn? } })
//   s＝沿羽軸（0 根～1 尖）；v＝橫過片面：+1 左緣（w 的第二欄）、0 羽軸、−1 右緣，都是「那個 s 的半寬」的比例，片形怎麼變都跟著。
//   round＝在那個 s×v 範圍裡畫橢圓（眼紋一圈一圈疊：大的先寫）；soft＝邊緣柔化（畫面 px，0＝銳利，>0 用模糊，給大片淡彩）；
//   over＝畫在明暗上面、不相乘（淺色紋在深色翅上才看得到：銀斑、白點）；預設跟底色一樣相乘（深色紋）。
//   dots＝撒點（畫面 px 半徑）：n 個點照 seed 撒在 s×v 範圍，畫在最上面、不相乘。只在彩稿（分層檔）；銅版、速寫照舊只有羽枝。
//   三、8 共用部位（社長挑 R6 丙，跟 r8r6 的 deco 合成這一套）：round 的 mark 可寫 grad:[[offset, 鍵, 不透明?]…]＝放射漸層（眼紋、翅根暗暈）、
//   rings:[比例…]＋ringW＝墨線圈（銅版也有）、knock:true＝羽枝不畫過這塊；dots 可寫 ink:true（墨點，銅版也有：鱗粉）、bias（越近根越密）；
//   veins:{ n, root:[s,v], to:[s0,s1], bend, fork, forkEvery, W, reach }＝從 root 放射到外緣的彎脈、隔幾條分叉（墨線，銅版也有）。res＝外形站數。
function flatMarks(U) {
  const F = U.flat, n = F.C.length;
  const at = (s, v) => { const i = clamp(round(s * (n - 1)), 0, n - 1); return add(F.C[i], mul(F.side[i], v >= 0 ? v * F.lw[i] : v * F.rw[i])); };
  const knock = [];
  U.fmarks = F.marks.map((M) => {
    const [s0, s1] = M.s || [0, 1], [v0, v1] = M.v || [-1, 1], pts = [];
    if (M.c) { // c:[s, o]＋r：世界單位的圓／橢圓（o＝往左緣 lw 那側的距離，負＝右緣；r＝半徑或 [沿羽軸, 橫]）。跟片寬無關，眼紋、翅根暗暈用
      const i = clamp(round(M.c[0] * (n - 1)), 0, n - 1), T = norm(sub(F.C[min(n - 1, i + 1)], F.C[max(0, i - 1)])), [ra, rb] = Array.isArray(M.r) ? M.r : [M.r ?? 10, M.r ?? 10];
      const C0 = add(F.C[i], mul(F.side[i], M.c[1])), ax = mul(T, ra), ay = mul(F.side[i], rb), c = P2(C0), a = P2(add(C0, ax)), b = P2(add(C0, ay));
      for (let j = 0; j < 40; j++) { const t = TAU * j / 40; pts.push(P2(add(C0, add(mul(ax, cos(t)), mul(ay, sin(t)))))); }
      const o = { M, d: polyD(pts), A: [a[0] - c[0], a[1] - c[1], b[0] - c[0], b[1] - c[1], c[0], c[1]] };
      for (const f of M.rings || []) { const p = [], w = []; for (let k = 0; k <= 48; k++) { const t = TAU * k / 48; p.push([o.A[4] + f * (o.A[0] * cos(t) + o.A[2] * sin(t)), o.A[5] + f * (o.A[1] * cos(t) + o.A[3] * sin(t))]); w.push(M.ringW ?? 0.8); } (U.ink.deco ||= []).push({ p, w }); }
      if (M.knock && inDefault(M)) knock.push(M.knockR ? pts.map((q) => [o.A[4] + (q[0] - o.A[4]) * M.knockR, o.A[5] + (q[1] - o.A[5]) * M.knockR]) : pts);
      return o;
    }
    if (M.round) for (let j = 0; j < 40; j++) { const a = TAU * j / 40; pts.push(P2(at(mix(s0, s1, 0.5 + 0.5 * cos(a)), mix(v0, v1, 0.5 + 0.5 * sin(a))))); }
    else { const K2 = 16; for (let j = 0; j <= K2; j++) pts.push(P2(at(mix(s0, s1, j / K2), v1))); for (let j = K2; j >= 0; j--) pts.push(P2(at(mix(s0, s1, j / K2), v0))); }
    const o = { M, d: polyD(pts) };
    if (M.round && (M.grad || M.rings)) { // 橢圓的畫面仿射框（放射漸層、墨線圈用）：中心＋沿 s、沿 v 的半軸
      const sc = (s0 + s1) / 2, vc = (v0 + v1) / 2, c = P2(at(sc, vc)), a = P2(at(s1, vc)), b = P2(at(sc, v1));
      o.A = [a[0] - c[0], a[1] - c[1], b[0] - c[0], b[1] - c[1], c[0], c[1]];
      for (const f of M.rings || []) { // 墨線圈（彩稿、銅版都有）
        const p = [], w = []; for (let k = 0; k <= 48; k++) { const t = TAU * k / 48; p.push([o.A[4] + f * (o.A[0] * cos(t) + o.A[2] * sin(t)), o.A[5] + f * (o.A[1] * cos(t) + o.A[3] * sin(t))]); w.push(M.ringW ?? 0.8); }
        (U.ink.deco ||= []).push({ p, w });
      }
    }
    if (M.knock && inDefault(M)) knock.push(pts);
    return o;
  });
  if (knock.length) { // knock：羽枝（排線）不畫過這塊（眼紋要乾淨）；照 1.5 px 取樣切開
    const out = [];
    for (const b of U.ink.lines) {
      const dx = b.b[0] - b.a[0], dy = b.b[1] - b.a[1], nn = max(2, ceil(hypot(dx, dy) / 1.5)); let st = null;
      for (let k = 0; k <= nn; k++) {
        const p = [b.a[0] + dx * k / nn, b.a[1] + dy * k / nn], hit = knock.some((P) => inPoly(p, P));
        if (!hit && st == null) st = k;
        if ((hit || k === nn) && st != null) { const e = hit ? k - 1 : k; if (e - st >= 1) out.push({ a: [b.a[0] + dx * st / nn, b.a[1] + dy * st / nn], b: [b.a[0] + dx * e / nn, b.a[1] + dy * e / nn], w: b.w }); st = null; }
      }
    }
    U.ink.lines = out;
  }
  U.fdots = F.dots.map((D0) => {
    const r = rng(D0.seed ?? 1), [s0, s1] = D0.s || [0, 1], [v0, v1] = D0.v || [-1, 1], [r0, r1] = D0.r || [0.6, 1.6], dots = [];
    for (let k = 0, tries = 0; k < (D0.n ?? 20) && tries < (D0.n ?? 20) * 40; tries++) {
      const s = mix(s0, s1, r()), v = mix(v0, v1, r()), rr = r();
      if (D0.bias != null && r() > D0.bias + (1 - D0.bias) * (1 - (s - s0) / ((s1 - s0) || 1))) continue; // bias：越近根越密（0＝只在根、1＝平均）
      const p = P2(at(s, v));
      if (knock.some((P) => inPoly(p, P))) continue;
      dots.push({ p, r: mix(r0, r1, rr * rr) }); k++;
    }
    if (D0.ink) { U.ink.dots.push(...dots); return null; } // ink：墨點（彩稿、銅版都有；鱗粉）
    return { D: D0, dots };
  }).filter(Boolean);
  for (const Vn of F.veins || []) { // 翅脈／葉脈：從 root 放射到邊緣、會彎、末端可分叉；墨線（彩稿、銅版都有）
    const nV = Vn.n ?? 8, [rs, rv] = Vn.root || [0.04, 0], [e0, e1] = Vn.to || [0.35, 1], bend = Vn.bend ?? 0.18, fork = Vn.fork ?? 0.75, W0 = Vn.W ?? 0.8;
    const edge = (q) => { // 外緣上的終點：q 0～1 由前緣（v=+1）沿翅尖繞到後緣（v=−1）
      const sE = q < 0.5 ? mix(e0, e1, q * 2) : mix(e1, e0, (q - 0.5) * 2), vE = q < 0.5 ? 1 - 0.15 * smooth(0.3, 0.5, q) * 2 : -1 + 0.15 * smooth(0.5, 0.7, q) * 2;
      return [sE, clamp(vE, -0.97, 0.97) * (Vn.reach ?? 0.97)];
    };
    const curve = (a, b, k, wv) => { // s×v 上的二次曲線（往翅尖拱），投到畫面
      const p = [], w = [], mid = [(a[0] + b[0]) / 2 + bend * (1 - abs(b[1])) * 0.5, (a[1] + b[1]) / 2 * (1 - bend)];
      for (let j = 0; j <= 14; j++) { const t = j / 14, q = [(1 - t) ** 2 * a[0] + 2 * t * (1 - t) * mid[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * mid[1] + t * t * b[1]]; p.push(P2(at(clamp(q[0]), clamp(q[1], -1, 1)))); w.push(wv * (1 - 0.55 * t)); }
      let run = { p: [], w: [] }; // 碰到 knock（眼紋）就斷開
      p.forEach((x, j) => { if (knock.some((P) => inPoly(x, P))) { if (run.p.length > 1) (U.ink.deco ||= []).push(run); run = { p: [], w: [] }; } else { run.p.push(x); run.w.push(w[j]); } });
      if (run.p.length > 1) (U.ink.deco ||= []).push(run);
      return p;
    };
    for (let i = 0; i < nV; i++) {
      const q = nV > 1 ? (i + 0.5) / nV : 0.5, [sE, vE] = edge(q), a = [rs, rv];
      if (fork > 0 && fork < 1 && (Vn.forkEvery ?? 2) > 0 && i % (Vn.forkEvery ?? 2) === 1) { // 叉：主幹走到 fork 處，分成兩支
        const f = [mix(a[0], sE, fork), mix(a[1], vE, fork)], dq = 0.5 / nV, [s2, v2] = edge(clamp(q + dq * 0.8));
        curve(a, f, i, W0); curve(f, [sE, vE], i, W0 * 0.6); curve(f, [s2, v2], i, W0 * 0.5);
      } else curve(a, [sE, vE], i, W0);
    }
  }
}
function flatShadow(U, w0, polys) {
  const g = U.flat.outline.map((p) => { const q = sub(p, mul(LGT, p[2] / LGT[2])); q[2] = 0; return q; });
  const c = mul(g.reduce((a, q) => add(a, q), [0, 0, 0]), 1 / g.length);
  polys.push(g.map((q) => P2(lerp3(c, q, w0))));
}
const fmt2 = (x) => String(round(x * 100) / 100);
function flatInkSVG(U, op) {
  const cls = [0.45, 0.7, 1.0], g = cls.map(() => '');
  for (const b of U.ink.lines) {
    let k = 0; while (k < cls.length - 1 && b.w > (cls[k] + cls[k + 1]) / 2) k++;
    const x = round(b.a[0] * Q), y = round(b.a[1] * Q), dx = round(b.b[0] * Q) - x, dy = round(b.b[1] * Q) - y;
    g[k] += 'M' + x + (y < 0 ? '' : ' ') + y + 'l' + dx + (dy < 0 ? '' : ' ') + dy;
  }
  let s = g.map((d, i) => d ? `<path d="${d}"${inkA('stroke')} stroke-opacity="${op}" stroke-width="${fmt(cls[i] * Q)}" stroke-linecap="round" fill="none"/>` : '').join('');
  const r = strokesQ(U.ink.strokes, 7); if (r) s += `<path d="${r}"${inkA('fill')} fill-opacity="${op}"/>`; // 羽軸是直的漸細線：7px 取一點就夠
  if (U.ink.deco) { const d = strokesQ(U.ink.deco, 2.4); if (d) s += `<path d="${d}"${inkA('fill')} fill-opacity="${op}"/>`; } // 墨線圈、翅脈（flatMarks）
  return (s ? QG(s) : '') + (U.ink.dots.length ? dotsQ(U.ink.dots, inkA('stroke'), [0.6, 0.9, 1.3, 1.8], op * 0.85) : ''); // 墨點（dots 寫 ink:true 才有）
}
// 彩稿：外形定義一次，用 <use> 疊 紙底→底色（相乘）→一層陰影→（濕的才有）一層亮→墨線→外框
function flatColorSVG(U, id) {
  const use = (att) => `<use href="#${id}f" xlink:href="#${id}f"${att}/>`;
  let s = groundSVG(U, (a) => use(a));
  s += `<g style="mix-blend-mode:multiply">` + use(paint({ fill: U.fill || U.K.fill, 'fill-opacity': U.alpha || U.K.alpha }));
  let defs = `<path id="${id}f" d="${polyD(U.poly)}"/>`;
  const marks = (over) => { // 扁片上的花紋（flatMarks）：裁在片形裡
    let g = '';
    for (const [k, { M, d }] of (U.fmarks || []).entries()) {
      if (!!M.over !== over) continue;
      const c = M.onlyIn ? only(onlyKey(M.onlyIn)) : ''; if (c == null) continue;
      if (M.soft > 0) { const bb = bboxOf([U.poly]), mg = 3 * M.soft; defs += `<filter id="${id}k${k}" x="${fmt(bb[0] - mg)}" y="${fmt(bb[1] - mg)}" width="${fmt(bb[2] - bb[0] + 2 * mg)}" height="${fmt(bb[3] - bb[1] + 2 * mg)}" filterUnits="userSpaceOnUse"><feGaussianBlur stdDeviation="${M.soft}"/></filter>`; }
      if (M.grad && U.fmarks[k].A) { // 放射漸層的橢圓（眼紋、暗暈）：向量，不用濾鏡
        defs += `<radialGradient id="${id}r${k}">${M.grad.map(([o, key, a]) => `<stop offset="${o}"${paint({ 'stop-color': key })}${a == null ? '' : ` stop-opacity="${a}"`}/>`).join('')}</radialGradient>`;
        g += `<ellipse rx="1" ry="1" transform="matrix(${U.fmarks[k].A.map(fmt).join(' ')})" fill="url(#${id}r${k})"${M.alpha ? paint({ opacity: M.alpha }) : ''}${c}/>`; continue;
      }
      g += `<path d="${d}"${paint({ fill: M.fill, 'fill-opacity': M.alpha || U.alpha || U.K.alpha })}${M.soft > 0 ? ` filter="url(#${id}k${k})"` : ''}${c}/>`;
    }
    if (!g) return '';
    if (!defs.includes(`id="${id}kc"`)) defs += `<clipPath id="${id}kc"><use href="#${id}f" xlink:href="#${id}f"/></clipPath>`;
    return `<g clip-path="url(#${id}kc)">${g}</g>`;
  };
  if (U.fmarks) s += marks(false);
  if (U.fl.shadeOp > 0.01) s += use(paint({ fill: 'shade' }) + ` fill-opacity="${fmt2(U.fl.shadeOp)}"`);
  s += `</g>`;
  if (U.fmarks) s += marks(true);
  if (U.fl.sheenOp > 0.02) s += use(paint({ fill: 'sheen' }) + ` fill-opacity="${fmt2(U.fl.sheenOp)}"`);
  s += flatInkSVG(U, 0.93);
  for (const { D, dots } of U.fdots || []) { const c = D.onlyIn ? only(onlyKey(D.onlyIn)) : ''; if (c == null) continue; const g = dotsSVG(dots, paint({ stroke: D.fill }), [0.6, 0.9, 1.3, 1.8], 1); if (g) s += `<g${c}${D.alpha ? paint({ opacity: D.alpha }) : ''}>${g}</g>`; }
  s += use(` fill="none"${inkA('stroke')} stroke-width="${fmt((U.K.outw[0] + U.K.outw[1]) / 2)}" stroke-opacity=".9"`);
  return { defs, s };
}

// ---------------------------------------------------------------- 部位掛鉤
// 原稿 "parts":[{"use":"<模組名>", …參數}] → 載入 parts/<模組名>.mjs，呼叫它的預設匯出 (ctx, 參數)。
// 模組回 { units:[…], silhouette?:()=>[多邊形…], pivots?:{名字:[x,y,z]} }（只回陣列＝只有 units）。介面見檔頭與 parts/README.md。
const PART_UNITS = [], PART_SIL = [], PART_PIVOTS = {};
const ctx = {
  R, m, L, uN, uT,                                   // 原稿、核心這隻（m.main 主幹管、m.limbs、m.eyes）、管長、頸縫、尾縫
  Tube, fromScreen, Z, V, LGT, L2,                    // 3D：管、畫面座標→世界、上、看的方向、光、畫面上朝光
  P2: (p) => P2(p), K: () => K(),                     // 世界→畫面（相機定了才能用：只在 details／outline／silhouette 裡呼叫）
  add, sub, mul, dot, cross, len, norm, lerp3, mix, clamp, smooth, hash, noise1, rng, n2, sub2,
  swell, shadeN, circlePoly, tubePoly, contourSide, ringHatch, longHatch, stipple, regionPolys, surfaceLine,
  flat: flatPiece,                                    // 扁片（羽片、鰭）：回一個單元，見上面「扁片」那段
  HATCH,                                              // 核心的排線表（main／leg／toe），新 kind 可以拿來改
};
// 登記新 kind：同一個模組掛好幾次只算第一次；跟核心或別的模組撞名就停下
// 第三個參數 { shared: true }（三、7 共用部位）：好幾個模組共用的線法（例如鰭膜、附肢），第一個登記的算，之後也寫 shared 的就直接用、不報錯
const KIND_OWNER = {}, KIND_SHARED = new Set();
const kindFor = (owner) => (name, def, opt) => {
  if (KINDS[name]) { if (KIND_OWNER[name] === owner || (opt && opt.shared && KIND_SHARED.has(name))) return; throw new Error(`kind「${name}」已經有了（${KIND_OWNER[name] || '核心'}），${owner} 換個名字`); }
  if (opt && opt.shared) KIND_SHARED.add(name);
  if (!def || (!def.flat && (!def.hatch || !def.hatch.ring))) throw new Error(`${owner} 的 kind「${name}」要有 hatch.ring（扁片用的 kind 寫 flat:true）`);
  KINDS[name] = def; KIND_OWNER[name] = owner;
};
for (const [i, spec] of (R.parts || []).entries()) {
  if (!spec || !spec.use) throw new Error(`原稿 parts 第 ${i + 1} 項沒寫 use`);
  const file = path.join(HERE, 'parts', spec.use + '.mjs');
  if (!fs.existsSync(file)) throw new Error(`原稿 parts 要用「${spec.use}」，找不到 ${file}`);
  const mod = (await import(pathToFileURL(file).href)).default;
  const res = (typeof mod === 'function' ? mod : mod.build)({ ...ctx, kind: kindFor(spec.use) }, spec) || {};
  const list = Array.isArray(res) ? res : res.units || [];
  list.forEach((U, j) => {
    U.name = U.name || `${spec.use}${i}_${j}`;
    for (const k of ['onlyIn', 'wet', 'shadow', 'silhouette', 'stipple', 'inner']) if (spec[k] !== undefined && U[k] === undefined) U[k] = spec[k]; // 原稿 parts 那一項寫 onlyIn／wet／shadow／silhouette／stipple／inner＝這個模組的單元都照它（單元自己寫的優先）
    if (U.inner) { if (U.shadow === undefined) U.shadow = false; if (U.silhouette === undefined) U.silhouette = false; } // 身體裡面的東西不投影、不進剪影
    if (U.flat) { PART_UNITS.push(U); return; } // 扁片（ctx.flat 做的）
    if (!U.t || typeof U.t.S !== 'function') throw new Error(`${spec.use} 的第 ${j + 1} 個單元沒有管（t 要是 ctx.Tube；扁片用 ctx.flat）`);
    U.u0 = U.u0 ?? 0; U.u1 = U.u1 ?? U.t.L;
    if (!U.outline) { const { t, u0, u1, kf } = U; U.outline = [{ pts: () => contourSide(t, u0, u1, 'A', kf).concat(contourSide(t, u1, u0, 'B', kf)), rampIn: U.rampIn, rampOut: U.rampOut }]; }
    PART_UNITS.push(U);
  });
  if (res.silhouette) PART_SIL.push(res.silhouette);
  Object.assign(PART_PIVOTS, res.pivots || {});
}
// 冠疣（原稿 crown）：一圈小球，進彩稿、銅版、速寫；剪影照舊用圓（上面 silhouettePolys），不投影
if (R.crown) {
  const C = R.crown;
  for (let i = 0; i < C.n; i++) {
    const a = TAU * i / C.n, u = C.s * m.L + C.ru * cos(a), th = (C.tc || 0) + C.rt * sin(a);
    const N = m.main.Ng(u, th), P = add(m.main.S(u, th), mul(N, C.lift)), r = C.r * (0.85 + 0.3 * hash(i, 1, 9));
    const prof = [0, 0.12, 0.3, 0.5, 0.7, 0.88, 1].map((q) => { const y = sqrt(max(0, 1 - (2 * q - 1) ** 2)) * r; return [q, y, y]; });
    const X = [r, 0, 0]; // 球的軸放橫的（跟看的方向垂直）：軸若朝著看的人，管的輪廓會塌成一個 V
    const t = new Tube({ name: 'crown' + i, pts: [sub(P, X), P, add(P, X)], prof, frame: 'pt', step: 0.5 });
    PART_UNITS.push({ name: t.name, layer: 'head', kind: 'knob', t, u0: 0, u1: t.L, after: 'head', silhouette: false, shadow: false,
      outline: [{ pts: () => contourSide(t, 0, t.L, 'A').concat(contourSide(t, t.L, 0, 'B')), rampIn: 3, rampOut: 3 }] });
  }
}

// ---------------------------------------------------------------- 立起來、適配畫框（主幹、四肢、眼、冠、部位都算進去）
{
  const bb = bboxOf(silhouettePolys(m, true));
  const [x0, y0, x1, y1] = R.view.fit;
  const k = min((x1 - x0) / (bb[2] - bb[0]), (y1 - y0) / (bb[3] - bb[1]));
  CAM.k = k;
  CAM.ox = (x0 + x1) / 2 - k * (bb[0] + bb[2]) / 2;
  CAM.oy = (y0 + y1) / 2 - k * (bb[1] + bb[3]) / 2;
}

// 圖層：原稿 layers（預設六層）；shadow＝投影、eyes／lids＝睜眼／閉眼，其他名字＝那一層的單元。典藏＝stack 那幾層疊起來（預設＝layers 去掉 lids）
const LAYERS = R.layers || ['shadow', 'tail', 'body', 'head', 'eyes', 'lids'];
const STACK = R.stack || LAYERS.filter((n) => n !== 'lids');
const FOLLOW = R.follow || { eyes: 'head', lids: 'head' }; // 哪一層跟著哪一層動（manifest.follow）
for (const n of STACK) if (!LAYERS.includes(n)) throw new Error(`原稿 stack 的「${n}」不在 layers 裡`);
for (const U of PART_UNITS) if (!LAYERS.includes(U.layer)) throw new Error(`單元 ${U.name} 的層「${U.layer}」不在原稿 layers（${LAYERS.join('、')}）裡`);

// 部位單元插進畫的次序：before:<名>＝插在那個單元前；after:<名>＝插在那個單元（和之前也插在它後面的）後；都沒寫＝同一層最後一個單元後
for (const U of PART_UNITS) {
  const last = (pred) => { let j = -1; units.forEach((V, i) => { if (pred(V)) j = i; }); return j; };
  let at;
  if (U.before) { at = units.findIndex((V) => V.name === U.before); if (at < 0) throw new Error(`單元 ${U.name} 的 before「${U.before}」找不到`); }
  else if (U.after) { const j = last((V) => V.name === U.after || V.anchor === U.after); if (j < 0) throw new Error(`單元 ${U.name} 的 after「${U.after}」找不到`); at = j + 1; U.anchor = U.after; }
  else { const j = last((V) => V.layer === U.layer); at = j < 0 ? units.length : j + 1; }
  units.splice(at, 0, U);
}
for (const U of LIMB_LATER) moveLimb(U, true); // limbs 的 before／after 指部位模組單元的（三、8 補件）

// 預先算好每個單元的幾何（各頁共用）
// 赤紋那一層（stripe 底色＋罩）：原稿有 stripes，或調色盤有 stripe 鍵才畫（三、7 共用部位：沒有赤紋的生靈不用再寫兩個用不到的鍵）
const STRIPE_ON = m.pieces.length > 0 || R.palette.stripe != null;
for (const U of units) {
  U.K = kindOf(U);
  U.wet = wetOf(U);
  if (U.flat) { flatPrep(U); continue; }
  U.stipK = stipOf(U);
  U.t.wet = U.wet; // 主幹三個單元共用一根管：每個單元算之前設好自己的濕亮程度
  U.t.toneAt = U.toneAt = toneFn(U); // 同上：分區的 tone（沒有＝null，跟以前一樣）
  U.stripeOn = U.K.stripes && STRIPE_ON;
  U.poly = tubePoly(U.t, U.u0, U.u1, U.kf);
  U.ink = unitInk(U);
  U.out = unitOutline(U);
  U.wash = unitWash(U);
  if (U.stripeOn) { U.stripeHole = stripePolys(U.u0, U.u1, 0, 0); U.stripeWash = stripePolys(U.u0, U.u1, 2.2, 61); }
  U.zs = zonesOf(U).map((Z) => ({ Z, d: polysD(zonePolys(U, Z)), soft: Z.soft ?? 5 })).filter((z) => z.d);
}
// 銅版、速寫只畫原色看得到的單元；lids 層的單元（閉眼時才有）也不畫
const UNITS_D = units.filter((U) => inDefault(U) && U.layer !== 'lids');
// 眼瞼隆起落在頭上的那段輪廓畫淡、eye.far:'clip' 的遠側眼被它遮：眼睛跟的那層裡的主幹單元（沒有就那層第一個單元）
const HEAD_U = units.find((U) => U.layer === (FOLLOW.eyes || 'head') && U.t === m.main) || units.find((U) => U.layer === (FOLLOW.eyes || 'head')) || units.find((U) => U.t === m.main) || units[0];
const headPoly = HEAD_U.poly;
const EYES = m.eyes.map(eyeParts);
EYES.forEach((E) => { E.dome = domeInk(E, headPoly); });
const SHADOW = shadowPolys(1), SHADOW_IN = shadowPolys(0.78);

// ---------------------------------------------------------------- 四套顏色共用一份分層
// 每個分層檔自己帶全部顏色：預設＝原稿 palette；網址後面加 #<異色名>（原稿 shinies 的鍵，如 #moon）就換那一套。
// 做法：檔頭 <style> 在根上定 CSS 變數，最前面放 <g id="<異色名>"/> 空標記，
// 「#moon:target~*」改後面兄弟（含 defs）的變數；顏色寫成 style="fill:var(--body)"（屬性 fill="var()" 不行）。
// 各套都一樣的值照舊寫成屬性；只有某幾套才畫的東西（熔金、箔縫、錘紋…）用旗標 class 開關。
// 變數名單、旗標都從原稿 palette／shinies 讀，下一種生靈只寫原稿就有四套。
// 形態（原稿 forms，鍵＝species.json 的 forms[].key）跟異色同寫法，片段是 #form-<鍵>；
// 異色與形態同時出現時頁面只帶異色那個 #（編輯部自訂），所以兩者不疊加。
const SHINY_NAMES = Object.keys(R.shinies || {});
const FORM_NAMES = Object.keys(R.forms || {});
const VARIANTS = [...SHINY_NAMES, ...FORM_NAMES.map((k) => 'form-' + k)]; // 片段名，次序＝PALS[1..]
const VNAMES = ['default', ...VARIANTS]; // onlyIn 用的名字：default＝不帶 #
function onlyKey(list) {
  if (!Array.isArray(list) || !list.length) throw new Error(`onlyIn 要寫成片段名的陣列，例如 ["form-grey"]（現在是 ${JSON.stringify(list)}）`);
  for (const n of list) if (!VNAMES.includes(n)) throw new Error(`onlyIn 的「${n}」不是這份原稿的片段（有：${VNAMES.join('、')}）`);
  return 'in_' + [...new Set(list)].sort().join('_');
}
// 只在某些片段出現的東西：每一組片段名變成一個旗標（in_<片段…>），跟熔金、箔縫一樣由檔頭規則開關
const ONLY_LISTS = [...units.map((U) => U.onlyIn), ...units.flatMap((U) => zonesOf(U).map((Z) => Z.onlyIn)), ...units.flatMap((U) => (U.flat && U.flat.marks ? [...U.flat.marks, ...U.flat.dots].map((M) => M.onlyIn) : [])), R.eye && R.eye.ring && R.eye.ring.onlyIn].filter(Boolean);
const PALS = [R.palette, ...SHINY_NAMES.map((k) => ({ ...R.palette, ...R.shinies[k] })), ...FORM_NAMES.map((k) => ({ ...R.palette, ...R.forms[k] }))].map((p, j) => {
  const gild = p.gild !== false && !!R.gilt; // 原稿沒有 gilt 色標表就不描金、不熔金
  const o = { ...p, ...(INK_KEY ? { inkLine: p.inkLine || INK } : {}), ground: p.ground || PAPER, glazeA: p.glazeA || [0.24, 0.28, 0.32],
    gild, glow: gild && p.glow !== false, leaf: !!p.leaf, hammer: !!p.hammer };
  for (const list of ONLY_LISTS) o[onlyKey(list)] = list.includes(VNAMES[j]);
  for (const [k, v] of Object.entries(o)) if (Array.isArray(v)) { v.forEach((x, i) => { o[k + i] = x; }); delete o[k]; }
  return o;
});
const KEY = {};
for (const k of new Set(PALS.flatMap((p) => Object.keys(p)))) {
  const vals = PALS.map((p) => p[k]);
  KEY[k] = { vals, same: vals.every((x) => x === vals[0]), flag: vals.every((x) => typeof x === 'boolean') };
}
let USED = new Set(); // 這個檔用到的鍵（每個分層檔重來）
const useKey = (key) => {
  const k = KEY[key];
  if (!k || k.vals.some((x) => x == null)) throw new Error(`原稿 palette／shinies 少了「${key}」`);
  USED.add(key); return k;
};
// 一個元素的上色：props＝{ CSS 屬性: 調色盤的鍵（陣列寫 iris0、glazeA1…） }；more＝另外要放進 style 的宣告
function paint(props, more = '') {
  let a = ''; const st = more ? [more] : [];
  for (const [prop, key] of Object.entries(props)) {
    const k = useKey(key);
    if (k.same) a += ` ${prop}="${k.vals[0]}"`; else st.push(`${prop}:var(--${key})`);
  }
  return a + (st.length ? ` style="${st.join(';')}"` : '');
}
// 只有某幾套才畫的東西：每套都畫→''；每套都不畫→null（不出）；有的畫有的不畫→class（由檔頭的規則開關）
function only(flag) {
  const k = useKey(flag);
  if (k.same) return k.vals[0] ? '' : null;
  return ` class="f-${flag}"`;
}
const FLAG_CSS = { hammer: ['filter:var(--hm)', 'filter:none'] }; // 錘紋開關的是濾鏡；其他旗標開關 display
const flagCss = (f, on) => (FLAG_CSS[f] || ['display:inline', 'display:none'])[on ? 0 : 1];
function variantHead() {
  const used = [...USED].filter((k) => !KEY[k].same), vars = used.filter((k) => !KEY[k].flag), flags = used.filter((k) => KEY[k].flag);
  if (!used.length) return '';
  let css = vars.length ? `:root{${vars.map((k) => `--${k}:${KEY[k].vals[0]}`).join(';')}}` : '';
  for (const f of flags) css += `.f-${f}{${flagCss(f, KEY[f].vals[0])}}`;
  VARIANTS.forEach((name, j) => {
    const v = j + 1, d = vars.filter((k) => KEY[k].vals[v] !== KEY[k].vals[0]).map((k) => `--${k}:${KEY[k].vals[v]}`);
    if (d.length) css += `#${name}:target~*{${d.join(';')}}`;
    for (const f of flags) if (KEY[f].vals[v] !== KEY[f].vals[0]) css += `#${name}:target~* .f-${f}{${flagCss(f, KEY[f].vals[v])}}`;
  });
  return `<style>${css}</style>` + VARIANTS.map((n) => `<g id="${n}"/>`).join('');
}
// 調色盤裡寫 url(#名字) 的（如金箔的 goldBody），照原稿同名的色標表出漸層
function namedGradients() {
  const names = new Set();
  for (const k of USED) for (const v of KEY[k].vals) { const mm = /^url\(#([\w-]+)\)$/.exec(String(v)); if (mm) names.add(mm[1]); }
  return [...names].map((n) => {
    if (!Array.isArray(R[n])) throw new Error(`調色盤用到 url(#${n})，原稿卻沒有 ${n} 的色標表`);
    return `<linearGradient id="${n}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="210" y2="260" spreadMethod="reflect">${gradStops(R[n])}</linearGradient>`;
  }).join('');
}

function inkSVG(U, op = 0.93) {
  const d = strokesQ(U.ink.strokes) + strokesQ(U.ink.det.strokes);
  return QG(`<path d="${d}"${inkA('fill')} fill-opacity="${op}"/>`) + dotsQ(U.ink.dots, inkA('stroke'), undefined, op);
}
function unitColorSVG(U, id) {
  if (U.flat) return flatColorSVG(U, id);
  const cp = `${id}c`, P = polyD(U.poly);
  const ubb = bboxOf([U.poly]);
  let defs = `<clipPath id="${cp}"><path d="${P}"/></clipPath><filter id="${id}s" x="${fmt(ubb[0] - 8)}" y="${fmt(ubb[1] - 8)}" width="${fmt(ubb[2] - ubb[0] + 16)}" height="${fmt(ubb[3] - ubb[1] + 16)}" filterUnits="userSpaceOnUse"><feGaussianBlur stdDeviation="${U.K.blur}"/></filter>`;
  // inner（身體裡面的東西：腸、氣泡、草屑）不墊紙底：底下身體的淡彩與排線透上來
  let s = `<g clip-path="url(#${cp})">` + groundSVG(U, (a) => `<path d="${P}"${a}/>`);
  // 錘紋（金箔）：濾鏡每個單元一份；有的異色才有時，濾鏡照樣定義，開關交給檔頭規則（filter:var(--hm)）；kind 寫 hammer:false 的不錘
  const hm = U.K.hammer === false ? null : only('hammer');
  if (hm != null) { const bb = bboxOf([U.poly]); defs += hammerFilter(`${id}h`, `x="${fmt(bb[0] - 4)}" y="${fmt(bb[1] - 4)}" width="${fmt(bb[2] - bb[0] + 8)}" height="${fmt(bb[3] - bb[1] + 8)}" filterUnits="userSpaceOnUse"`); }
  const bodyAtt = paint({ fill: U.fill || U.K.fill, 'fill-opacity': U.alpha || U.K.alpha }, hm ? `--hm:url(#${id}h)` : '') + (hm === '' ? ` filter="url(#${id}h)"` : hm || '');
  s += `<g style="mix-blend-mode:multiply">`;
  // 底色分區：本色用「白減掉各區（模糊）」的罩，每區用「自己（模糊）減掉後面各區」的罩，加起來剛好是一
  let base = `<path d="${P}"${bodyAtt}/>`;
  const zs = U.zs.map((z) => ({ ...z, cls: z.Z.onlyIn ? only(onlyKey(z.Z.onlyIn)) : '' })).filter((z) => z.cls != null);
  if (zs.length) {
    const softs = [...new Set(zs.map((z) => z.soft))], mg = 3 * max(...softs);
    softs.forEach((sf, j) => { defs += `<filter id="${id}z${j}" x="${fmt(ubb[0] - mg)}" y="${fmt(ubb[1] - mg)}" width="${fmt(ubb[2] - ubb[0] + 2 * mg)}" height="${fmt(ubb[3] - ubb[1] + 2 * mg)}" filterUnits="userSpaceOnUse"><feGaussianBlur stdDeviation="${sf}"/></filter>`; });
    zs.forEach((z, k) => { defs += `<path id="${id}z${k}p" d="${z.d}"/>`; z.k = k; }); // 每區的形狀只寫一次，罩裡用 <use>
    const shape = (z, col) => `<use href="#${id}z${z.k}p" xlink:href="#${id}z${z.k}p" fill="${col}" filter="url(#${id}z${softs.indexOf(z.soft)})"${z.cls}/>`;
    const mask = (name, inner) => `<mask id="${id}${name}" maskUnits="userSpaceOnUse" x="0" y="0" width="1200" height="900">${inner}</mask>`;
    defs += mask('zb', `<rect width="1200" height="900" fill="#fff"/>` + zs.map((z) => shape(z, '#000')).join(''));
    base = `<g mask="url(#${id}zb)">${base}</g>`;
    zs.forEach((z, k) => {
      defs += mask('z' + k + 'm', shape(z, '#fff') + zs.slice(k + 1).map((y) => shape(y, '#000')).join(''));
      const att = paint({ fill: z.Z.fill, 'fill-opacity': z.Z.alpha || U.alpha || U.K.alpha }, hm ? `--hm:url(#${id}h)` : '') + (hm === '' ? ` filter="url(#${id}h)"` : hm || '');
      base += `<g mask="url(#${id}z${k}m)"${z.cls}><path d="${P}"${att}/></g>`;
    });
  }
  if (U.stripeOn) {
    defs += `<mask id="${id}m" maskUnits="userSpaceOnUse" x="0" y="0" width="1200" height="900"><rect width="1200" height="900" fill="#fff"/><path d="${polysD(U.stripeHole)}" fill="#000"/></mask>`;
    s += `<g mask="url(#${id}m)">${base}</g>`;
  } else s += base;
  { let g = ''; U.wash.glaze.forEach((ps, i) => { const d = polysD(ps); if (d) g += `<path d="${d}"${paint({ fill: 'shade', 'fill-opacity': 'glazeA' + i })}/>`; }); if (g) s += `<g filter="url(#${id}s)">${g}</g>`; }
  if (U.stripeOn) {
    const d = polysD(U.stripeWash);
    s += `<path d="${d}"${paint({ fill: 'stripe' })} fill-opacity=".92"/>`;
    s += `<path d="${d}" fill="none"${paint({ stroke: 'stripeEdge' })} stroke-width="1.6" stroke-opacity=".5"/>`;
  }
  s += `<path d="${U.out.map((o) => polyD(o.p, false)).join('')}" fill="none"${paint({ stroke: 'edge' })} stroke-width="7" stroke-opacity=".26"/>`;
  s += `</g>`;
  const lf = only('leaf');
  if (lf != null) {
    const ls = leafSeams(U);
    if (ls.length) {
      s += `<path d="${strokesD(ls, 3)}" fill="#6e4a10" fill-opacity=".42"${lf}/>`;
      s += `<path d="${strokesD(ls.map((x) => ({ p: x.p.map((q) => [q[0] + L2[0] * 0.9, q[1] + L2[1] * 0.9]), w: x.w.map((w) => w * 0.7) })), 3)}" fill="#fff4cf" fill-opacity=".45"${lf}/>`;
    }
  }
  // 濕亮程度不是 1 的，反光與提白照比例淡（wo）；是 1 的照舊寫
  const wo = (lit, x) => U.wet === 1 ? lit : String(round(x * U.wet * 100) / 100);
  { let g = ''; const d = polysD(U.wash.sky); if (d) g += `<path d="${d}"${paint({ fill: 'sky' })} fill-opacity="${wo('.3', 0.3)}"/>`;
    U.wash.lift.forEach((ps, i) => { const d2 = polysD(ps); if (d2) g += `<path d="${d2}"${paint({ fill: 'sheen' })} fill-opacity="${wo(String([0.2, 0.3][i]), [0.2, 0.3][i])}"/>`; });
    if (g) s += `<g filter="url(#${id}s)"${U.stripeOn ? ` mask="url(#${id}m)"` : ''}>${g}</g>`; }
  // 熔金：濕亮帶上一層半透明的暖金（模糊邊），上面再描金線（原稿 gild／glow 為 false 的那套不畫）
  const gw = only('glow');
  if (gw != null && U.wash.glow.length) {
    let g = ''; U.wash.glow.forEach((ps, i) => { const d2 = polysD(ps); if (d2) g += `<path d="${d2}" fill="url(#${id.replace(/u\d+$/, '')}gilt)" fill-opacity="${fmt([0.42, 0.55][i] * (U.layer === 'head' ? 0.6 : 1) * U.wet)}"/>`; });
    if (g) s += `<g${gw} style="mix-blend-mode:screen"${U.stripeOn ? ` mask="url(#${id}m)"` : ''}><g filter="url(#${id}s)">${g}</g></g>`;
  }
  { const d = U.wet ? strokesD(U.ink.det.lifts) : ''; if (d) s += `<path d="${d}"${paint({ fill: 'sheen' })} fill-opacity="${wo('.5', 0.5)}"/>`; }
  s += inkSVG(U);
  if (U.wet) s += dotsSVG(U.ink.det.liftDots, paint({ stroke: 'sheen' }), [0.6, 0.9, 1.3], U.wet === 1 ? 0.7 : wo('', 0.7));
  for (const G of U.ink.det.grainsC || []) s += dotsSVG(G.dots, paint({ stroke: G.fill }), G.cls, G.op); // grains 寫了 fill／op 的（三、8 補件）
  // 描金：濕亮的高光帶上一層錘紋金（手工圖版用金粉提亮），中心留一點白
  const gd = only('gild');
  if (gd != null && U.wash.gilt.length) {
    const d = strokesQ(U.wash.gilt, 2.6);
    if (d) {
      s += QG(`<path d="${d}" fill="url(#${id.replace(/u\d+$/, '')}giltq)"${gd}/>`);
    }
  }
  { const d = polysD(U.wash.core); if (d) s += `<g filter="url(#${id}s)"><path d="${d}"${paint({ fill: 'sheen' })} fill-opacity="${wo('.85', 0.85)}"/></g>`; }
  if (gd != null && U.ink.det.gold.length) s += QG(`<path d="${strokesQ(U.ink.det.gold, 2)}" fill="url(#${id.replace(/u\d+$/, '')}giltq)"${gd}/>`);
  s += `</g>`;
  s += QG(`<path d="${strokesQ(U.out, 2.6)}"${inkA('fill')} fill-opacity=".96"/>`);
  return { defs, s };
}
function unitInkOnlySVG(U, id) {
  const P = polyD(U.poly);
  let s = `<g clip-path="url(#${id}c)">` + (clearOf(U) ? '' : `<path d="${P}" fill="#fff"/>`) + inkSVG(U) + `</g>`;
  s += QG(`<path d="${strokesQ(U.out, 2.6)}"${inkA('fill')}/>`);
  return { defs: `<clipPath id="${id}c"><path d="${P}"/></clipPath>`, s };
}

function eyesColorSVG(id, closed = false) {
  let defs = giltDefs(id + 'gilt'), s = '';
  EYES.forEach((E, i) => {
    if (!E.e.clip) return oneEye(E, i);
    // eye.far:'clip'：頭的外形（外擴 2 px）以外才看得到
    if (!defs.includes(`id="${id}fm"`)) defs += `<mask id="${id}fm" maskUnits="userSpaceOnUse" x="0" y="0" width="1200" height="900"><rect width="1200" height="900" fill="#fff"/><path d="${polyD(headPoly)}" fill="#000" stroke="#000" stroke-width="4" stroke-linejoin="round"/></mask>`;
    s += `<g mask="url(#${id}fm)">`; oneEye(E, i); s += `</g>`;
  });
  return { defs, s };
  function oneEye(E, i) {
    const eid = `${id}${i}`, disc = circlePoly(E.dc, E.dr, 64);
    if (closed) {
      const lid = expandPoly(E.opening, E.c, 1.8);
      s += ringSVG(E);
      s += `<g style="isolation:isolate"><path d="${polyD(lid)}"${paint({ fill: 'ground' })}/><path d="${polyD(lid)}"${paint({ fill: 'body', 'fill-opacity': 'bodyA' }, 'mix-blend-mode:multiply')}/>`;
      s += `<path d="${polyD(lid)}" fill="url(#${eid}lg)"/>`;
      defs += `<radialGradient id="${eid}lg" gradientUnits="userSpaceOnUse" cx="${fmt(E.c[0] + L2[0] * E.r * 0.35)}" cy="${fmt(E.c[1] + L2[1] * E.r * 0.35)}" r="${fmt(E.r * 1.2)}"><stop offset="0"${paint({ 'stop-color': 'sheen' })} stop-opacity=".45"/><stop offset=".6"${paint({ 'stop-color': 'sheen' })} stop-opacity="0"/><stop offset="1"${paint({ 'stop-color': 'shade' })} stop-opacity=".35"/></radialGradient>`;
      s += `<path d="${strokesD(eyeInk(E, true).strokes, 1.6)}"${inkA('fill')} fill-opacity=".92"/></g>`;
      return;
    }
    defs += `<clipPath id="${eid}o"><path d="${polyD(E.opening)}"/></clipPath>`;
    defs += `<radialGradient id="${eid}g" gradientUnits="userSpaceOnUse" cx="${fmt(E.pc[0])}" cy="${fmt(E.pc[1])}" r="${fmt(E.r * 0.95)}"><stop offset="0"${paint({ 'stop-color': 'iris0' })}/><stop offset=".55"${paint({ 'stop-color': 'iris1' })}/><stop offset="1"${paint({ 'stop-color': 'iris2' })}/></radialGradient>`;
    const hlD = [E.dc[0] + L2[0] * E.dr * 0.42, E.dc[1] + L2[1] * E.dr * 0.42];
    defs += `<radialGradient id="${eid}dh" gradientUnits="userSpaceOnUse" cx="${fmt(hlD[0])}" cy="${fmt(hlD[1])}" r="${fmt(E.dr * 0.62)}"><stop offset="0"${paint({ 'stop-color': 'sheen' })} stop-opacity=".55"/><stop offset="1"${paint({ 'stop-color': 'sheen' })} stop-opacity="0"/></radialGradient>`;
    defs += `<radialGradient id="${eid}ds" gradientUnits="userSpaceOnUse" cx="${fmt(E.dc[0] - L2[0] * E.dr * 0.5)}" cy="${fmt(E.dc[1] - L2[1] * E.dr * 0.5)}" r="${fmt(E.dr * 1.05)}"><stop offset="0"${paint({ 'stop-color': 'shade' })} stop-opacity=".5"/><stop offset="1"${paint({ 'stop-color': 'shade' })} stop-opacity="0"/></radialGradient>`;
    s += `<g style="isolation:isolate">`;
    // 眼瞼的隆起
    s += `<path d="${polyD(disc)}"${paint({ fill: 'ground' })}/><g style="mix-blend-mode:multiply"><path d="${polyD(disc)}"${paint({ fill: 'body', 'fill-opacity': 'bodyA' })}/><path d="${polyD(disc)}" fill="url(#${eid}ds)"/></g>`;
    s += `<path d="${polyD(disc)}" fill="url(#${eid}dh)"/>`;
    s += `<path d="${strokesD(E.dome.slice(0, -1), 2)}"${inkA('fill')} fill-opacity=".9"/>`;
    s += ringSVG(E);
    // 眼球
    s += `<g clip-path="url(#${eid}o)"><path d="${polyD(E.opening)}"${paint({ fill: 'eyeball' })}/>`;
    s += `<path d="${polyD(E.iris)}" fill="url(#${eid}g)"/>`;
    const sh = E.opening.map((p) => [p[0], p[1] + E.r * 0.3]);
    s += `<path d="${polyD(E.opening)}${polyD(sh)}" fill="#000" fill-opacity=".4" fill-rule="evenodd"/>`;
    const ink = eyeInk(E);
    s += `<path d="${strokesD(ink.strokes.filter((x) => !x.solid), 1.6)}"${inkA('fill')} fill-opacity=".9"/>`;
    s += `<path d="${polyD(E.pupil)}" fill="#0d0a08"/>`;
    s += dotsSVG(ink.dots, inkA('stroke'), [0.45, 0.7, 0.95]);
    s += `<path d="${polyD(circlePoly(E.hl, E.r * 0.17, 16))}" fill="#fffdf6" fill-opacity=".95"/>`;
    s += `<path d="${polyD(circlePoly([E.hl[0] + E.r * 0.32, E.hl[1] + E.r * 0.24], E.r * 0.07, 10))}" fill="#fffdf6" fill-opacity=".8"/>`;
    s += `</g>`;
    // 下眼瞼的一道濕光＋輪廓
    s += `<path d="${strokesD([E.dome[E.dome.length - 1]], 2)}"${inkA('fill')} fill-opacity=".95"/>`;
    s += `</g>`;
    // eye.glow（三、7 共用部位，編輯部自訂；利維坦「眼睛是兩盞昏黃的燈」）：睜眼時眼睛外一圈柔光（screen 疊色），只在彩稿
    if (GLOW) {
      const gr = E.r * (GLOW.r ?? 2.4), ga = GLOW.alpha ?? 0.7;
      defs += `<radialGradient id="${eid}gw" gradientUnits="userSpaceOnUse" cx="${fmt(E.c[0])}" cy="${fmt(E.c[1])}" r="${fmt(gr)}"><stop offset="0"${paint({ 'stop-color': GLOW.fill || 'eyeGlow' })} stop-opacity="${ga}"/><stop offset=".4"${paint({ 'stop-color': GLOW.fill || 'eyeGlow' })} stop-opacity="${fmt2(ga * 0.45)}"/><stop offset="1"${paint({ 'stop-color': GLOW.fill || 'eyeGlow' })} stop-opacity="0"/></radialGradient>`;
      s += `<path d="${polyD(circlePoly(E.c, gr, 40))}" fill="url(#${eid}gw)" style="mix-blend-mode:screen"/>`;
    }
  }
}
const GLOW = R.eye && R.eye.glow ? R.eye.glow : null; // { fill?:調色盤鍵（預設 eyeGlow）, r?:半徑是眼睛的幾倍（2.4）, alpha?:最亮處（0.7） }
// 眼圈：開口外一圈，紙底＋顏色相乘（跟身上的淡彩同一種上色）；閉眼時畫在眼瞼底下
function ringSVG(E) {
  if (!E.ringO) return '';
  const c = RING.onlyIn ? only(onlyKey(RING.onlyIn)) : '';
  if (c == null) return '';
  const d = polyD(E.ringO) + polyD(E.opening), fill = RING.fill || 'eyeRing';
  return `<g${c}><path d="${d}" fill-rule="evenodd"${paint({ fill: 'ground' })}/><path d="${d}" fill-rule="evenodd"${paint(RING.alpha ? { fill, 'fill-opacity': RING.alpha } : { fill }, 'mix-blend-mode:multiply')}/></g>`;
}
// 遮擋：後畫的單元蓋住先畫的。用 mask／clipPath（向量），不用濾鏡——iPhone 上濾鏡底下的線會糊。
function occluder(prefix, units) { // units＝這一頁要畫的單元（銅版、速寫＝原色看得到的那些）
  const o = { defs: '' };
  units.forEach((U, i) => { o.defs += `<path id="${prefix}p${i}" d="${polyD(U.poly)}"/>`; U.bb = bboxOf([U.poly]); });
  EYES.forEach((E, j) => {
    const c = circlePoly(E.dc, E.dr, 64), ring = RING_D ? [ccw(c), ccw(E.ringO)] : null; // 有眼圈：眼瞼隆起＋眼圈一起擋住頭上的排線
    o.defs += `<path id="${prefix}q${j}" d="${ring ? polysD(ring) : polyD(c)}"/>`; E.bb = bboxOf(ring || [c]);
  });
  const ov = (a, b, g = 8) => !(a[2] + g < b[0] || b[2] + g < a[0] || a[3] + g < b[1] || b[3] + g < a[1]);
  const ref = (h) => `<use href="#${h}" xlink:href="#${h}" fill="#000"/>`;
  o.mask = (name, refs) => {
    if (!refs.length) return '';
    o.defs += `<mask id="${prefix}${name}" maskUnits="userSpaceOnUse" x="0" y="0" width="1200" height="900"><rect width="1200" height="900" fill="#fff"/>${refs.map(ref).join('')}</mask>`;
    return ` mask="url(#${prefix}${name})"`;
  };
  // inner（身體裡面的東西）不擋先畫的排線；eye.far:'clip' 的遠側眼也不擋（它在頭後面）
  o.after = (i, bb) => units.map((U, j) => (j > i && !U.inner && !clearOf(U) && ov(U.bb, bb) ? `${prefix}p${j}` : null)).filter(Boolean)
    .concat(EYES.map((E, j) => (!E.e.clip && ov(E.bb, bb) ? `${prefix}q${j}` : null)).filter(Boolean));
  o.all = () => units.map((U, j) => (U.inner ? null : `${prefix}p${j}`)).filter(Boolean).concat(EYES.map((E, j) => (E.e.clip ? null : `${prefix}q${j}`)).filter(Boolean));
  // eye.far:'clip'：頭的外形（外擴 2 px，頭的外框線留在眼丘上面）以外才看得到
  o.farMask = (name) => { o.defs += `<mask id="${prefix}${name}" maskUnits="userSpaceOnUse" x="0" y="0" width="1200" height="900"><rect width="1200" height="900" fill="#fff"/><path d="${polyD(headPoly)}" fill="#000" stroke="#000" stroke-width="4" stroke-linejoin="round"/></mask>`; return ` mask="url(#${prefix}${name})"`; };
  o.clip = (i) => { o.defs += `<clipPath id="${prefix}c${i}"><use href="#${prefix}p${i}" xlink:href="#${prefix}p${i}"/></clipPath>`; return ` clip-path="url(#${prefix}c${i})"`; };
  o.hole = (name, d) => { o.defs += `<mask id="${prefix}${name}" maskUnits="userSpaceOnUse" x="0" y="0" width="1200" height="900"><rect width="1200" height="900" fill="#fff"/><path d="${d}" fill="#000"/></mask>`; return ` mask="url(#${prefix}${name})"`; };
  return o;
}
function eyesInkSVG(oc) {
  let s = '';
  EYES.forEach((E, j) => {
    const ink = eyeInk(E), s0 = s.length;
    s += `<g${oc.hole('eo' + j, polyD(RING_D ? E.ringO : E.opening))}>${QG(`<path d="${strokesQ(E.dome, 2)}"${inkA('fill')}/>`)}</g>`;
    if (RING_D) s += `<path d="${polyD(E.ringO)}" fill="none"${inkA('stroke')} stroke-width=".7" stroke-opacity=".85"/>`; // 眼圈外緣一道細線
    s += `<g${oc.hole('eh' + j, polyD(circlePoly(E.hl, E.r * 0.17, 16)))}>${QG(`<path d="${strokesQ(ink.strokes.filter((x) => !x.solid), 1.6)}${polyQ(E.pupil)}"${inkA('fill')}/>`)}${dotsQ(ink.dots, inkA('stroke'), [0.45, 0.7, 0.95], 1)}</g>`;
    if (E.e.clip) s = s.slice(0, s0) + `<g${oc.farMask('ef' + j)}>` + s.slice(s0) + `</g>`;
  });
  return s;
}
function expandPoly(poly, c, d) { return poly.map((p) => { const v = n2(sub2(p, c)); return [p[0] + v[0] * d, p[1] + v[1] * d]; }); }

function shadowSVG(id, withWash = true) {
  const d = polysD(SHADOW), din = polysD(SHADOW_IN);
  const bb = bboxOf(SHADOW);
  const defs = `<filter id="${id}b" x="0" y="0" width="1200" height="900" filterUnits="userSpaceOnUse"><feGaussianBlur stdDeviation="${fmt(7 * K())}"/></filter>` +
    `<mask id="${id}m" maskUnits="userSpaceOnUse" x="0" y="0" width="1200" height="900"><path d="${din}" fill="#fff" filter="url(#${id}b)"/></mask>`;
  let lines = '';
  for (let y = ceil(bb[1] / 3.8) * 3.8; y <= bb[3] + 12; y += 3.8) lines += `M${fmt(bb[0] - 20)} ${fmt(y)}h${fmt(bb[2] - bb[0] + 40)}`;
  let s = '';
  // 三、8 共用部位：投影可換色（琥珀、玻璃投淡金影）。原稿 "shadowTint": { fill:調色盤鍵, alpha:0.24, lines:0.75（排線濃淡，0＝不畫）, lineFill?:調色盤鍵 }，
  //   只改彩稿的投影層（銅版照舊墨線）；異色、形態照調色盤換。沒寫逐位不變。
  const ST = withWash && R.shadowTint;
  // 換色投影照片段換時 paint 會帶 style，併進同一個 style（兩個 style 屬性整層壞掉）；不換色跟以前逐位一樣
  const stF = ST ? paint({ fill: ST.fill }) : '', stS = stF.includes(' style="') ? stF.replace(' style="', ' style="mix-blend-mode:multiply;') + ` fill-opacity="${fmt2(ST && (ST.alpha ?? 0.24))}" filter="url(#${id}b)"` : `${stF} fill-opacity="${fmt2(ST && (ST.alpha ?? 0.24))}" filter="url(#${id}b)" style="mix-blend-mode:multiply"`;
  if (withWash) s += ST ? `<path d="${d}"${stS}/>` : `<path d="${d}" fill="#3b3128" fill-opacity=".24" filter="url(#${id}b)" style="mix-blend-mode:multiply"/>`;
  if (!ST || (ST.lines ?? 0.75) > 0) s += `<g mask="url(#${id}m)"><path d="${lines}"${ST && ST.lineFill ? paint({ stroke: ST.lineFill }) : inkA('stroke')} stroke-width=".85" stroke-opacity="${ST ? fmt2(ST.lines ?? 0.75) : '.75'}" fill="none"/></g>`;
  return { defs, s };
}

function layerSVG(name, pre) {
  const id = pre + name;
  if (name === 'shadow') return shadowSVG(id);
  if (name === 'eyes' || name === 'lids') { // 眼睛那兩層：核心的眼睛畫完，部位模組放在這層的單元畫在上面（例如閉眼時一起閉的眼丘；沒有就跟以前一樣）
    const e = eyesColorSVG(id, name === 'lids');
    if (!units.some((U) => U.layer === name)) return e;
    const r = unitsSVG(name, id + 'p');
    return { defs: e.defs + r.defs, s: e.s + r.s };
  }
  return unitsSVG(name, id);
}
function unitsSVG(name, id) {
  let defs = grainFilter(id + 'gr', 4) + giltDefs(id + 'gilt'), s = '';
  const us = units.filter((U) => U.layer === name);
  // 只在某些片段出現的單元（onlyIn）包一層開關，紙紋也自己帶（不算進整層的紙紋範圍，免得藏起來時那裡還有紙紋）
  const plain = [];
  // 三、9 單元 grain:false（單元或它的 kind 寫）：這個單元不上紙紋。層裡有這種單元時整層紙紋改用 mask（照畫的次序：後畫的有紙紋單元壓上去照樣有紙紋）；沒有＝照舊 clipPath
  const noGr = (U) => U.grain === false || (U.K && U.K.grain === false), useMask = us.some(noGr), mk = [];
  us.forEach((U, i) => {
    const uid = `${id}u${i}`, c = U.onlyIn ? only(onlyKey(U.onlyIn)) : '';
    if (c == null) return;
    const r = unitColorSVG(U, uid); defs += r.defs;
    if (!c) { s += r.s; if (useMask) { if (noGr(U)) mk.push(`<path d="${polyD(U.poly)}" fill="#000"/>`); else if (!U.inner && !clearOf(U)) mk.push(`<path d="${polyD(U.poly)}" fill="#fff"/>`); } else if (!U.inner && !clearOf(U)) plain.push(U.flat ? `<use href="#${uid}f" xlink:href="#${uid}f"/>` : `<path d="${polyD(U.poly)}"/>`); return; }
    if (noGr(U)) { s += `<g${c}>${r.s}</g>`; return; }
    defs += `<clipPath id="${uid}g"><path d="${polyD(U.poly)}"/></clipPath>`;
    s += `<g${c}>${r.s}<rect width="1200" height="900" filter="url(#${id}gr)" clip-path="url(#${uid}g)" opacity=".55"/></g>`;
  });
  if (useMask) {
    defs += `<mask id="${id}all" maskUnits="userSpaceOnUse" x="0" y="0" width="1200" height="900">${mk.join('')}</mask>`;
    s += `<rect width="1200" height="900" filter="url(#${id}gr)" mask="url(#${id}all)" opacity=".55"/>`;
  } else {
    defs += `<clipPath id="${id}all">${plain.join('')}</clipPath>`;
    s += `<rect width="1200" height="900" filter="url(#${id}gr)" clip-path="url(#${id}all)" opacity=".55"/>`;
  }
  return { defs, s: `<g id="${id}" style="isolation:isolate">${s}</g>` };
}
// 一個分層檔：檔頭 <style>＋異色標記（用到哪些鍵才寫哪些）、defs、本體；沒有用到調色盤的（投影）跟 svgDoc 一樣
function layerDoc(name) {
  USED = new Set();
  if (LUMEN && LUMEN.owns(name)) { const x = LUMEN.layer(name); return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ${VB}>${variantHead()}<defs>${x.defs}</defs>${x.s}</svg>\n`; } // 發光自己的層（lumen.mjs）
  const r = layerSVG(name, 'a'), grads = namedGradients();
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ${VB}>${variantHead()}<defs>${r.defs}${grads}</defs>${r.s}</svg>\n`;
}
function engravingSVG() {
  INK_PAGE = true;
  const oc = occluder('e', UNITS_D), sh = shadowSVG('es', false);
  let s = `<g${oc.mask('sh', oc.all())}>${sh.s}</g>`;
  UNITS_D.forEach((U, i) => {
    const mk = oc.mask('m' + i, oc.after(i, U.bb));
    if (U.flat) { s += `<g${mk}>${flatInkSVG(U, 1)}<use href="#ep${i}" xlink:href="#ep${i}" fill="none"${inkA('stroke')} stroke-width="${fmt((U.K.outw[0] + U.K.outw[1]) / 2)}"/></g>`; return; }
    s += `<g${mk}><g${oc.clip(i)}>${inkSVG(U, 1)}</g>${QG(`<path d="${strokesQ(U.out, 2.6)}"${inkA('fill')}/>`)}</g>`;
  });
  s += eyesInkSVG(oc);
  INK_PAGE = false;
  return svgDoc(sh.defs + oc.defs, s);
}
// 每塊多邊形繞同一方向，nonzero 才會合成一整塊（之前眼睛、冠疣會變成洞）
const ccw = (P) => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a < 0 ? P.slice().reverse() : P; };
function silhouetteSVG() { return svgDoc('', `<path d="${silhouettePolys(m).map((P) => polyD(ccw(P))).join('')}" fill="#000"/>`); }

// ---------------------------------------------------------------- 速寫（鉛筆）
function jitter(st, amp, seed) {
  const p = st.p.map((q, i) => { const a = st.p[max(0, i - 1)], b = st.p[min(st.p.length - 1, i + 1)], t = n2(sub2(b, a)); const o = amp * 2 * (noise1(i * 0.09 + seed, seed) - 0.5); return [q[0] - t[1] * o, q[1] + t[0] * o]; });
  return { p, w: st.w };
}
function sketchSVG() {
  const G = '#46433f', oc = occluder('k', UNITS_D);
  const grain = (st, sd) => ({ p: st.p, w: st.w.map((w, k) => w * (0.62 + 0.55 * noise1(k * 0.9 + sd, 77))) }); // 鉛筆在紙紋上時重時輕
  let s = '';
  { const bb = bboxOf(SHADOW); let d = ''; const r = rng(5);
    for (let i = 0; i < 12; i++) { const y = bb[3] - 30 - i * 8 + r() * 4, x0 = bb[0] + 320 + r() * 120 + i * 6, l = 200 + r() * 240; d += polyQ(ribbon([[x0, y], [x0 + l * 0.5, y + 1.2], [x0 + l, y - 0.6]], [0, 1.0, 0])); }
    s += `<g${oc.mask('sh', oc.all())}>${QG(`<path d="${d}" fill="${G}" fill-opacity=".34"/>`)}</g>`; }
  UNITS_D.forEach((U, i) => {
    if (U.flat) { // 扁片：外形一圈＋羽軸
      const rc = U.ink.strokes.map((x, j) => grain(jitter({ p: x.p, w: x.w.map((w) => min(1, w * 0.6)) }, 0.5, j + i), j));
      s += `<g${oc.mask('m' + i, oc.after(i, U.bb))}><use href="#kp${i}" xlink:href="#kp${i}" fill="none" stroke="${G}" stroke-width=".8" stroke-opacity=".85"/>${rc.length ? QG(`<path d="${strokesQ(rc, 7)}" fill="${G}" fill-opacity=".8"/>`) : ''}</g>`;
      return;
    }
    const H = U.K.hatch; U.t.wet = U.wet; U.t.toneAt = U.toneAt;
    const hs = ringHatch(U.t, U.u0, U.u1, { h: H.ring.h * 2.6, W: 1.15, g: (q) => clamp((q.D - 0.6) / 0.3), ds: 3.4 }).map((x, j) => grain(jitter(x, 1.1, j * 7 + i), j));
    let det = '';
    if (U.K.sketchDetails && U.K.details) {
      const dd = { strokes: [], ...U.K.details(U) };
      det = strokesQ(dd.strokes.filter((x) => !x.poly).map((x, j) => grain(jitter({ p: x.p, w: x.w.map((w) => min(1.1, w * 0.5)) }, 0.7, j), j + 50)), 3);
      det += dd.strokes.filter((x) => x.poly).map((x) => polyQ(x.poly)).join('');
    }
    const outs = U.out.flatMap((o, j) => [grain(jitter({ p: o.p, w: o.w.map((w) => 0.6 + w * 0.3) }, 1.3, 3 + j + i * 5), j), grain(jitter({ p: o.p, w: o.w.map((w) => 0.3 + w * 0.16) }, 2.0, 40 + j + i * 5), j + 9)]);
    s += `<g${oc.mask('m' + i, oc.after(i, U.bb))}><g${oc.clip(i)}>${QG(`<path d="${strokesQ(hs, 3)}${det}" fill="${G}" fill-opacity=".82"/>`)}</g>${QG(`<path d="${strokesQ(outs, 3)}" fill="${G}" fill-opacity=".92"/>`)}</g>`;
  });
  EYES.forEach((E, j) => {
    const disc = circlePoly(E.dc, E.dr, 48), s0 = s.length;
    const st = [{ p: disc.concat([disc[0]]) }, { p: E.opening.concat([E.opening[0]]) }, { p: E.iris.concat([E.iris[0]]) }];
    st.forEach((x, j) => { x.w = x.p.map((q, k) => [0.8 * (inPoly(q, headPoly) ? 0.45 : 1), 1.3, 0.8][j] * (0.6 + 0.4 * noise1(k * 0.3, j))); });
    if (RING_D) st.push({ p: E.ringO.concat([E.ringO[0]]), w: E.ringO.concat([0]).map((q, k) => 0.5 * (0.6 + 0.4 * noise1(k * 0.3, 3))) });
    s += QG(`<path d="${strokesQ(st.map((x, j) => jitter(x, 0.6, j)), 2)}${polyQ(E.pupil)}" fill="${G}" fill-opacity=".9"/>`);
    if (E.e.clip) s = s.slice(0, s0) + `<g${oc.farMask('ef' + j)}>` + s.slice(s0) + `</g>`;
  });
  // 打底的構造線：中軸與幾個截面（很淡，蓋在最上面）
  let cons = '';
  { const p = [], w = []; for (let u = 0; u <= L; u += 6) { p.push(P2(m.main.fr(u).C)); w.push(0.7); } cons += strokesQ([jitter({ p, w }, 0.8, 9)], 4); }
  for (const q of [0.08, 0.28, 0.42, 0.64]) { const u = q * L, p = [], w = []; for (let j = 0; j <= 48; j++) { p.push(P2(m.main.S(u, TAU * j / 48))); w.push(0.6); } cons += strokesQ([jitter({ p, w }, 0.6, q * 100)], 3); }
  s += QG(`<path d="${cons}" fill="${G}" fill-opacity=".22"/>`);
  return svgDoc(oc.defs, s);
}

// ---------------------------------------------------------------- 寫檔
// 發光（三、8 共用部位，社長挑 R1 甲）：原稿寫 lumen（或 parts/glow.mjs 加的）才載入 lumen.mjs，沒寫逐位不變；層名 halo／bloom 要在 layers
if (R.lumen && !['halo', 'bloom'].some((n) => LAYERS.includes(n))) throw new Error('原稿有 lumen（發光），layers 要有 "halo"、"bloom"（stack 也要；follow 寫跟哪一層動）');
const LUMEN = R.lumen ? (await import(pathToFileURL(path.join(HERE, 'lumen.mjs')).href)).default({ R, P2, m, L, CAM, UNITS_D, paint, strokesQ, QG, rng, fmt, inkA, inkAs }) : null;
const written = {};
function write(name, str) { fs.writeFileSync(path.join(OUT, name), str); written[name] = Buffer.byteLength(str); }
const outputs = R.outputs || ['layers', 'pages'];
if (outputs.includes('layers')) for (const n of LAYERS) write(n + '.svg', layerDoc(n));
if (outputs.includes('pages') || outputs.includes('silhouette')) write('silhouette.svg', silhouetteSVG());
if (outputs.includes('pages')) {
  write('sketch.svg', sketchSVG());
  write('engraving.svg', engravingSVG());
  // 典藏、異色不另出檔：典藏＝STACK 那幾層疊起來；異色＝同一組分層網址帶 #<異色名>（見 manifest 的 stack／shiny）
}
const r1 = (x) => round(x * 10) / 10;
const near = EYES.find((E) => E.e.sd < 0) || EYES[0];
// 樞軸：預設 head／tail（有 seams 才有）；原稿 pivots 可加或改（數字＝主幹中軸的 s、[x,y]＝畫面座標、[x,y,z]＝世界座標）；部位模組回的 pivots 是世界座標
const pivotAt = (v) => typeof v === 'number' ? P2(m.main.fr(v * L).C) : v.length === 3 ? P2(v) : v;
const PIVOTS = R.seams ? { head: P2(m.main.fr(uN).C), tail: P2(m.main.fr(uT).C) } : {};
for (const [k, v] of Object.entries(R.pivots || {})) PIVOTS[k] = pivotAt(v);
for (const [k, v] of Object.entries(PART_PIVOTS)) PIVOTS[k] = P2(v);
const manifest = {
  viewBox: [1200, 900],
  pivots: Object.fromEntries(Object.entries(PIVOTS).map(([k, v]) => [k, v.map(r1)])),
  eye: near ? near.c.map(r1) : null,
  eyes: EYES.map((E) => ({ c: E.c.map(r1), r: r1(E.dr) })),
  bbox: bboxOf(silhouettePolys(m, true)).map((x) => round(x)),
  follow: FOLLOW,
  order: LAYERS,
  stack: STACK,
  shiny: Object.fromEntries(SHINY_NAMES.map((k) => [k, '#' + k])),
  ...(FORM_NAMES.length ? { forms: Object.fromEntries(FORM_NAMES.map((k) => [k, '#form-' + k])) } : {}),
  paper: PAPER, ink: R.palette.inkLine || INK,
  derived: outputs.includes('pages') ? {
    silhouette: '同一原稿', sketch: '同一原稿', engraving: '同一原稿',
    plate: `不另出檔：stack 那幾層（${STACK.join('＋')}）照順序疊起來`,
    shiny: SHINY_NAMES.length ? `不另出檔：同一組分層，網址後面帶 ${SHINY_NAMES.map((k) => '#' + k).join('／')}（見 shiny）` : '沒有異色',
    ...(FORM_NAMES.length ? { form: `不另出檔：同一組分層，網址後面帶 ${FORM_NAMES.map((k) => '#form-' + k).join('／')}（見 forms）；異色與形態同時出現只帶異色的 #（編輯部自訂）` } : {}),
    layers: `同一原稿；每層自帶${VARIANTS.length + 1}套顏色（不帶 #＝原色${SHINY_NAMES.length ? '，帶 ' + SHINY_NAMES.map((k) => '#' + k).join('／') + '＝異色' : ''}${FORM_NAMES.length ? '，帶 ' + FORM_NAMES.map((k) => '#form-' + k).join('／') + '＝形態' : ''}）`,
  } : { silhouette: '同一原稿' },
  bytes: {},
};
for (const [k, v] of Object.entries(written)) manifest.bytes[k] = v;
if (outputs.includes('layers')) write('manifest.json', JSON.stringify(manifest, null, 1) + '\n'); // 只出剪影的（下一階）不寫 manifest
if (R.regal && outputs.includes('layers')) await (await import(pathToFileURL(path.join(HERE, 'regal.mjs')).href)).default({ R, OUT, manifest, written, write }); // 傳說的流金畫風（regal.mjs）；沒寫 regal 不載入
let tot = 0, totz = 0;
for (const [k, v] of Object.entries(written)) {
  const z = zlib.gzipSync(fs.readFileSync(path.join(OUT, k)), { level: 9 }).length; tot += v; totz += z;
  console.log(k.padEnd(18), String(v).padStart(8), String(z).padStart(8));
}
console.log('total'.padEnd(18), String(tot).padStart(8), String(totz).padStart(8), ' k=', CAM.k.toFixed(3), 'L=', L.toFixed(0), 'units', units.length);

// 有圖的種清單（給 art.js 先讀，免得去探還沒畫的種、主控台留 404；三、10 窗 3 要的）：
// 只在寫進工作樹時更新；有 manifest.json 的夾才算，不含 _ 開頭的與 page、scene。
if (!argVal('--out')) {
  const root = path.join(WT, 'assets/bailing/art/kupfer');
  // 只算 species.json 裡有的種（三、10 的 trace 蹤跡圖等共用夾也有 manifest.json）
  const spIds = new Set((JSON.parse(fs.readFileSync(path.join(WT, 'assets/bailing/species.json'), 'utf8')).species || []).map((x) => x.id));
  const ids = fs.readdirSync(root).filter((d) => !d.startsWith('_') && d !== 'page' && d !== 'scene' && spIds.has(d) && fs.existsSync(path.join(root, d, 'manifest.json'))).sort();
  fs.writeFileSync(path.join(root, 'index.json'), JSON.stringify(ids) + '\n');
}
