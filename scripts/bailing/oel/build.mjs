#!/usr/bin/env bun
// 百靈誌 乙 oel（濃彩寫實）產生器。
// 用法：~/.bun/bin/bun scripts/bailing/oel/build.mjs molch2
// 讀同資料夾的 <id>.json（一種生靈一份原稿），產出 assets/bailing/art/oel/<id>/ 全部檔。
// 做法：身體是一條沿軸線的「管子」，每個截面是橢圓，用斜上方視角投影；
// 大的明暗用 3D 法線逐格算（暖窗光、冷天光、地面反光、濕皮膚的反射），
// 細的疣粒、腺體凸起與濕亮光點用 SVG 濾鏡（feTurbulence＋feDiffuse/SpecularLighting），
// 濾鏡放在每一層自己身上，凹凸圖用同一個全身剪影，所以分層後光影接得起來。

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const ID = process.argv[2] || 'molch2';
const SPEC = JSON.parse(fs.readFileSync(path.join(HERE, `${ID}.json`), 'utf8'));
const OUT = path.join(ROOT, 'assets/bailing/art/oel', ID);
fs.mkdirSync(OUT, { recursive: true });
const [VW, VH] = [1200, 900];

// ---------------------------------------------------------------- math
const PI = Math.PI, D2R = PI / 180;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const had = (a, b) => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const nrm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const wrap = (a) => { while (a > PI) a -= 2 * PI; while (a <= -PI) a += 2 * PI; return a; };
const f1 = (n) => { const r = Math.round(n * 10) / 10; return Object.is(r, -0) ? '0' : String(r); };
const f0 = (n) => String(Math.round(n));
const P2 = (p) => `${f1(p[0])} ${f1(p[1])}`;
const PI0 = (p) => `${Math.round(p[0])} ${Math.round(p[1])}`;
const op2 = (x) => String(Math.round(clamp(x) * 100) / 100);

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function hash2(i, j, seed) { let h = (i * 374761393 + j * 668265263 + seed * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function vnoise(x, y, seed = 1) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash2(i, j, seed), b = hash2(i + 1, j, seed), c = hash2(i, j + 1, seed), d = hash2(i + 1, j + 1, seed);
  return lerp(lerp(a, b, sx), lerp(c, d, sx), sy);
}

// ---------------------------------------------------------------- view & light
const PHI = SPEC.view.elev * D2R, sinP = Math.sin(PHI), cosP = Math.cos(PHI);
const V = [0, sinP, cosP];
const LT = SPEC.light;
const K = nrm(LT.key.dir), BNC = nrm(LT.bounce.dir);

function envColor(R, Kp, axial, ov) {
  let c; const hz = ov?.horizon || LT.sky.horizon, zn = ov?.zenith || LT.sky.zenith, gr = ov?.ground || LT.ground;
  if (R[1] >= 0) c = mix(hz, zn, Math.pow(R[1], ov?.pow ?? 0.6));
  else c = mix(mul(hz, 0.55), gr, smooth(0, 0.35, -R[1]));
  c = mul(c, LT.sky.power);
  const rk = Math.max(0, dot(R, Kp));
  return add(c, mul(LT.key.color, Math.pow(rk, LT.window.soft) * LT.window.softPower * axial));
}
// 一點的顏色（線性值）：N 法線，alb 固有色，q 管子取樣點（給軸向用）
function shade(N, alb, pal, q) {
  const nk = Math.max(0, dot(N, K)), nb = Math.max(0, dot(N, BNC)), nv = Math.max(0, dot(N, V));
  let diff = add(add(LT.ambient, mul(LT.key.color, nk * LT.key.power)),
    add(mul(LT.sky.horizon, (0.5 + 0.5 * N[1]) * 0.35 * LT.sky.power), mul(LT.bounce.color, nb * LT.bounce.power)));
  diff = had(alb, diff);
  if (pal.metal) diff = mul(diff, 0.05);
  const R = sub(mul(N, 2 * dot(N, V)), V);
  const { Kp, axial } = q ? kproj(q) : { Kp: K, axial: 1 };
  const env = envColor(R, Kp, axial, pal.env);
  const F = pal.F0 + (1 - pal.F0) * Math.pow(1 - nv, 5);
  let spec = mul(env, F * pal.gloss);
  if (pal.metal) {
    // 金屬（金箔）：反射的亮度走一條多段金色漸層——深赭→暖金→淡金→白
    const ramp = alb[0] - alb[1] > 0.4 && pal.rampStripe ? pal.rampStripe : pal.ramp;
    const x = Math.pow(clamp((lum(env) * F * pal.gloss * (pal.rampGain || 1) - 0.04) / 0.85), 0.75);
    spec = rampAt(ramp, x);
  }
  if (pal.pearl) {
    const t = nv;
    diff = had(diff, [lerp(1.07, 0.95, t), lerp(0.97, 1.0, t), lerp(0.98, 1.08, t)]);
    spec = had(spec, [lerp(1.15, 0.9, t), lerp(0.95, 1.02, t), lerp(0.95, 1.15, t)]);
  }
  return add(diff, spec);
}
// 圓管的高光沿著管子走：把光向投到截面平面上（像頭髮的高光），軸向越多越弱
function rampAt(ramp, x) {
  for (let i = 1; i < ramp.length; i++) if (x <= ramp[i][0]) { const [a, ca] = ramp[i - 1], [b, cb] = ramp[i]; return mix(ca, cb, (x - a) / (b - a || 1)); }
  return ramp[ramp.length - 1][1];
}
function kproj(q) {
  if (q._kp) return q._kp;
  const a = dot(K, q.T3);
  q._kp = { Kp: nrm(sub(K, mul(q.T3, a))), axial: 1 - 0.5 * Math.abs(a) };
  return q._kp;
}
function toHex(c) {
  return '#' + c.map((x) => {
    x = Math.max(0, x);
    if (x > 0.82) x = 0.82 + 0.18 * (1 - Math.exp(-(x - 0.82) / 0.18));
    const g = x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
    return Math.round(clamp(g) * 255).toString(16).padStart(2, '0');
  }).join('');
}
const hexQ = (hex, q = 3) => '#' + [1, 3, 5].map((i) => { const v = Math.round(parseInt(hex.slice(i, i + 2), 16) / q) * q; return Math.min(255, v).toString(16).padStart(2, '0'); }).join('');
const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
// 3D 向量投到畫面（x 右、y 下）
const proj = (v) => [v[0], -v[1] * cosP + v[2] * sinP];
// 主光（黃昏窗光）與天光的半向量：凸起的小圓丘上，鏡面點就落在法線＝半向量的那一點
const HK = nrm(add(K, V));
const HS = nrm(add(nrm([0.3, 1, 0.45]), V));
// 很多小點／短線用「圓頭線段」畫：一條 path 裝一整批，比一顆顆 <circle> 省很多
function dotBag() {
  const m = new Map();
  return {
    add(key, x, y, dx = 0.1, dy = 0) { if (!m.has(key)) m.set(key, []); m.get(key).push(`M${f1(x)} ${f1(y)}l${f1(dx)} ${f1(dy)}`); },
    out(fmt) { let s = ''; for (const [k, a] of m) s += fmt(k, a.join('')); return s; },
  };
}

// ---------------------------------------------------------------- tubes
function catmull(P, i, t) {
  const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
  return p1.map((_, k) => { const a = p0[k], b = p1[k], c = p2[k], d = p3[k]; return 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t); });
}
function sampleSpline(P, step) {
  const dense = [];
  for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < 24; j++) dense.push(catmull(P, i, j / 24));
  dense.push(P[P.length - 1].slice());
  const L = [0];
  for (let i = 1; i < dense.length; i++) L.push(L[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
  const total = L[L.length - 1], n = Math.max(2, Math.round(total / step)), out = [];
  let k = 0;
  for (let i = 0; i <= n; i++) {
    const s = total * i / n;
    while (k < L.length - 2 && L[k + 1] < s) k++;
    const f = (s - L[k]) / ((L[k + 1] - L[k]) || 1);
    out.push(dense[k].map((v, m) => v + (dense[k + 1][m] - v) * f));
  }
  return { pts: out, total };
}
function frame(q) {
  q.nx = q.ty; q.ny = -q.tx;
  q.T3 = nrm([q.tx, 0, q.ty / sinP]);
  q.Ln = [-q.T3[2], 0, q.T3[0]];
  const a = -cosP * q.ny;
  const b = q.k * (q.Ln[0] * q.nx + q.Ln[2] * sinP * q.ny);
  const A = Math.hypot(a, b) || 1e-6;
  q.th0 = Math.atan2(b, a); q.h = q.R / A; q.w = q.k * q.h;
  q.dir = dot(normal3(q, q.th0 + PI / 2), V) >= 0 ? 1 : -1;
}
function normal3(q, th) {
  const s = Math.sin(th) / Math.max(q.w, 1e-3), c = Math.cos(th) / Math.max(q.h, 1e-3);
  return nrm([q.Ln[0] * s, c, q.Ln[2] * s]);
}
const thetaOf = (q, sg) => q.th0 + q.dir * sg * PI;
function sigmaOf(q, th) { return q.dir * wrap(th - q.th0) / PI; }
function pointAt(q, sg, ext = 0) {
  const v = Math.cos(sg * PI);
  const r = q.R * v + (ext ? ext * Math.sign(v || 1) : 0);
  return [q.x + q.nx * r, q.y + q.ny * r];
}
function tangents(arr) {
  for (let i = 0; i < arr.length; i++) {
    const a = arr[Math.max(0, i - 1)], b = arr[Math.min(arr.length - 1, i + 1)];
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    arr[i].tx = (b.x - a.x) / l; arr[i].ty = (b.y - a.y) / l;
  }
}
function capSamples(a, sign, n = 7) {
  const out = [];
  for (let j = 1; j <= n; j++) {
    const ang = j / n * PI / 2, d = a.R * Math.sin(ang);
    const q = { ...a, x: a.x + sign * a.tx * d, y: a.y + sign * a.ty * d, R: Math.max(0.35, a.R * Math.cos(ang)), s: a.s + sign * d, cap: true };
    delete q._kp; frame(q); out.push(q);
  }
  return out;
}
function makeTube(P, step = 4) {
  const { pts, total } = sampleSpline(P, step);
  const arr = pts.map((p, i) => ({ x: p[0], y: p[1], R: Math.max(0.35, p[2]), k: p[3] ?? 1, s: total * i / (pts.length - 1) }));
  tangents(arr); arr.forEach(frame);
  return { S: arr, total };
}
// 取一段，前後可加半球蓋
function slice(tube, i0, i1, capStart, capEnd) {
  let arr = tube.S.slice(i0, i1 + 1);
  if (capStart) arr = capSamples(arr[0], -1).reverse().concat(arr);
  if (capEnd) arr = arr.concat(capSamples(arr[arr.length - 1], 1));
  return arr;
}
const idxAtX = (S, x) => { for (let i = 0; i < S.length; i++) if (S[i].x >= x) return i; return S.length - 1; };
const idxAtS = (S, s) => { let best = 0, bd = 1e9; for (let i = 0; i < S.length; i++) { const d = Math.abs(S[i].s - s); if (d < bd) { bd = d; best = i; } } return best; };

// 外形：上緣＋下緣（反向）組成封閉環，用 Catmull-Rom 轉成平滑的三次曲線
function closedPath(Q) {
  const n = Q.length; let d = `M${P2(Q[0])}`;
  for (let i = 0; i < n; i++) {
    const p0 = Q[(i - 1 + n) % n], p1 = Q[i], p2 = Q[(i + 1) % n], p3 = Q[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${P2(c1)} ${P2(c2)} ${P2(p2)}`;
  }
  return d + 'Z';
}
function openPath(Q) {
  const n = Q.length; let d = `M${P2(Q[0])}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = Q[Math.max(0, i - 1)], p1 = Q[i], p2 = Q[i + 1], p3 = Q[Math.min(n - 1, i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${P2(c1)} ${P2(c2)} ${P2(p2)}`;
  }
  return d;
}
function thin(arr, every) { const out = []; for (let i = 0; i < arr.length; i++) if (arr[i].cap || i % every === 0 || i === arr.length - 1) out.push(arr[i]); return out; }
function outline(arr, grow = 0) {
  const A = thin(arr, 3);
  const top = A.map((q) => pointAt(q, 0, grow)), bot = A.map((q) => pointAt(q, 1, grow)).reverse();
  return closedPath(dedupe(top.concat(bot)));
}
function dedupe(Q) { const out = []; for (const p of Q) { const l = out[out.length - 1]; if (!l || Math.hypot(p[0] - l[0], p[1] - l[1]) > 0.6) out.push(p); } return out; }
// 變寬線（填色多邊形）：pts 與寬度 ws
function ribbon(pts, ws) {
  const L = [], Rr = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const w = ws[i] / 2;
    L.push([pts[i][0] - dy * w, pts[i][1] + dx * w]); Rr.push([pts[i][0] + dy * w, pts[i][1] - dx * w]);
  }
  return 'M' + L.map(P2).join('L') + 'L' + Rr.reverse().map(P2).join('L') + 'Z';
}
function polyD(Q) { return 'M' + Q.map(P2).join('L') + 'Z'; }

// ---------------------------------------------------------------- build the creature geometry
const AX = makeTube(SPEC.axis.pts, 4);
const AS = AX.S;
// 局部隆起（眼丘、耳後腺）：上下緣各自加厚，中心跟著移
for (const q of AS) {
  let dt = 0, db = 0;
  for (const b of SPEC.axis.bumps || []) { const g = Math.exp(-Math.pow((q.x - b.x) / b.w, 2)); dt += (b.top || 0) * g; db += (b.bot || 0) * g; }
  if (dt || db) { q.x += q.nx * (dt - db) / 2; q.y += q.ny * (dt - db) / 2; q.R += (dt + db) / 2; frame(q); }
}
const iNeck = idxAtX(AS, SPEC.axis.neckX), iTail = idxAtX(AS, SPEC.axis.tailX);
const sNeck = AS[iNeck].s, sTail = AS[iTail].s;
const STEP = AX.total / (AS.length - 1);
const ov = SPEC.axis;
const iHeadEnd = idxAtS(AS, sNeck + ov.overlapHead + 8);
const iBodyStart = idxAtS(AS, sNeck - ov.underBody);
const iBodyEnd = idxAtS(AS, sTail + ov.overlapBody + 8);
const iTailStart = idxAtS(AS, sTail - ov.underTail);

const PARTS = {};
PARTS.headTube = slice(AX, 0, iHeadEnd, true, false);
PARTS.bodyTube = slice(AX, iBodyStart, iBodyEnd, true, false);
PARTS.tailTube = slice(AX, iTailStart, AS.length - 1, true, true);
PARTS.fullTube = slice(AX, 0, AS.length - 1, true, true);

// 四肢：一條臂管＋每根指頭一條管
const LIMBS = SPEC.limbs.map((lb) => {
  const arm = makeTube(lb.pts.map((p) => [p[0], p[1], p[2], p[3] ?? 1]), 3);
  const armS = slice(arm, 0, arm.S.length - 1, true, true);
  const palm = lb.pts[lb.pts.length - 1];
  const digits = lb.digits.ang.map((ang, j) => {
    const a = ang * D2R, L = lb.digits.len[j], r = lb.digits.r;
    const dx = Math.cos(a), dy = Math.sin(a) * 0.92;
    const sx = palm[0] + dx * palm[2] * 0.25, sy = palm[1] + dy * palm[2] * 0.25;
    const bend = (j - (lb.digits.ang.length - 1) / 2) * 0.05;
    const pt = (t, rr) => { const bx = Math.cos(a + bend * t), by = Math.sin(a + bend * t) * 0.92; return [sx + bx * L * t, sy + by * L * t, rr, 1]; };
    const P = [pt(0, r * 1.05), pt(0.35, r * 0.78), pt(0.66, r * 0.72), pt(0.86, r * 0.92), pt(1.0, r * 0.62)];
    const tb = makeTube(P, 2.2);
    return slice(tb, 0, tb.S.length - 1, false, true);
  });
  return { ...lb, armS, digits, palm };
});
const farLimbs = LIMBS.filter((l) => l.side === 'far'), nearLimbs = LIMBS.filter((l) => l.side === 'near');

// 赤紋：斷續的段，每段 θ 中心與半寬沿著走
const STRIPES = SPEC.stripes.map((st) => {
  const r = rng(st.seed), br = SPEC.stripeBreaks;
  const s0 = AS[idxAtX(AS, st.fromX)].s, s1 = AX.total - 6;
  const segs = []; let s = s0;
  while (s < s1) {
    const tailT = smooth(sTail, AX.total, s);
    const len = lerp(br.segMin, br.segMax, r()) * (1 - br.tailShorten * tailT);
    const e = Math.min(s1, s + len);
    if (e - s > 6) segs.push([s, e]);
    const gap = lerp(br.gapMin, br.gapMax, r()) * (1 - 0.3 * tailT);
    // 斷口裡偶爾留一顆小赤點（像顏料斷開時剩下的）
    if (gap > 11 && r() < 0.45) { const a0 = e + gap * (0.3 + 0.2 * r()); segs.push([a0, a0 + Math.min(10, gap * 0.4)]); s = e + gap * 1.5; }
    else s = e + gap;
  }
  const th = (s) => (st.theta + 7 * (vnoise(s / 60, 0, st.seed) - 0.5)) * D2R * lerp(1, 0.6, smooth(sTail, AX.total, s));
  const hw = (s) => st.half * D2R * (1 + 0.34 * (vnoise(s / 22, 3, st.seed) - 0.5) + 0.2 * (vnoise(s / 6.5, 5, st.seed) - 0.5)) * lerp(1, 1.5, smooth(sTail, AX.total, s));
  return { ...st, segs, th, hw };
});
function stripeCover(s, th, grow = 1) {
  let best = 0;
  for (const st of STRIPES) for (const [a, b] of st.segs) {
    if (s < a - 10 || s > b + 10) continue;
    const endT = smooth(a - 10, a + 4, s) * smooth(b + 10, b - 4, s);
    const d = Math.abs(wrap(th - st.th(s))) / (st.hw(s) * grow);
    best = Math.max(best, endT * (1 - smooth(0.6, 1.0, d)));
  }
  return best;
}

// 疣粒：(s, θ) 隨機撒，側腹密、背中等、腹稀
const WARTS = (() => {
  const r = rng(SPEC.warts.seed), out = [];
  let tries = 0;
  while (out.length < SPEC.warts.count && tries < SPEC.warts.count * 30) {
    tries++;
    const s = r() * AX.total, i = idxAtS(AS, s), q = AS[i];
    const sg = r(); const th = thetaOf(q, sg);
    const ath = Math.abs(wrap(th));
    let dens = 0.55 + 0.45 * smooth(0.3, 1.0, ath) - 0.6 * smooth(1.6, 2.0, ath);
    if (s < AS[idxAtX(AS, 300)].s) dens *= 0.45; // 吻端少
    dens *= lerp(1, 0.5, smooth(sTail, AX.total, s));
    if (stripeCover(s, th, 1.0) > 0.4) dens *= 0.35;
    if (r() > dens) continue;
    const rr = lerp(SPEC.warts.rMin, SPEC.warts.rMax, Math.pow(r(), 2.6)) * clamp(q.R / 55, 0.45, 1.1);
    if (sg < 0.04 || sg > 0.96) continue;
    const p = pointAt(q, sg);
    if (out.some((w) => Math.hypot(w.p[0] - p[0], w.p[1] - p[1]) < (w.r + rr) * 1.05)) continue;
    out.push({ s, sg, p, r: rr, i });
  }
  return out;
})();

// 眼睛位置
const EYES = SPEC.eyes.map((e) => {
  const i = idxAtX(AS, e.x), q = AS[i];
  const sg = clamp(sigmaOf(q, e.theta * D2R), 0, 1);
  const p = pointAt(q, sg), N = normal3(q, e.theta * D2R);
  let sx = N[0], sy = -N[1] * cosP + N[2] * sinP; const l = Math.hypot(sx, sy) || 1; sx /= l; sy /= l;
  const c = [p[0] + sx * e.out, p[1] + sy * e.out];
  const ang = Math.atan2(-q.ty, -q.tx) / D2R; // 朝吻端
  return { ...e, c, ang, q, N };
});

// ---------------------------------------------------------------- painting helpers
const ALB = (pal) => (s, th, part) => {
  const n1 = vnoise(s / 70, th * 1.2 + 3.1, 11), n2 = vnoise(s / 21 + 7, th * 3.1, 12);
  let c = mix(pal.skin[0], pal.skin[1], smooth(0.32, 0.68, n1));
  c = mix(c, pal.skin[2], 0.55 * smooth(0.5, 0.9, n2));
  const ath = Math.abs(wrap(th));
  let bel = smooth(1.42, 1.85, ath);
  if (part === 'axis' && s < AS[idxAtX(AS, SPEC.mouth.to)].s) {
    const m = SPEC.mouth, t = clamp((s - AS[idxAtX(AS, m.from)].s) / (AS[idxAtX(AS, m.to)].s - AS[idxAtX(AS, m.from)].s));
    const mth = lerp(m.theta0, m.theta1, t) * D2R;
    if (th > 0) bel = Math.max(bel, smooth(mth - 0.05, mth + 0.12, th) * 0.85);
  }
  c = mix(c, pal.belly, bel);
  if (part === 'axis') {
    const h = stripeCover(s, th, 1.9);
    if (h > 0) c = mix(c, pal.halo, 0.85 * h);
  }
  return c;
};

let UID = 0;
// 一條管子的明暗格（模糊後就是連續的漸層）
function tubeQuads(arr, pal, part, opt = {}) {
  const M = opt.M || 12, st = opt.stride || 3, alb = ALB(pal), buckets = new Map();
  const extT = opt.ext ?? 5;
  for (let i = 0; i < arr.length - 1; i += st) {
    const j2 = Math.min(arr.length - 1, i + st), q = arr[i], q2 = arr[j2];
    const qm = arr[Math.min(arr.length - 1, i + Math.floor(st / 2))];
    for (let j = 0; j < M; j++) {
      // 邊緣（明暗變化快）切細、中間切粗
      const sgm = (x) => 0.45 * x + 0.55 * (1 - Math.cos(PI * x)) / 2;
      const a = sgm(j / M), b = sgm((j + 1) / M);
      const ea = j === 0 ? extT : 0, eb = j === M - 1 ? extT : 0;
      const quad = [pointAt(q, a, ea), pointAt(q2, a, ea), pointAt(q2, b, eb), pointAt(q, b, eb)];
      const sm = (a + b) / 2, th = thetaOf(qm, sm), N = normal3(qm, th);
      let albc = opt.albFn ? opt.albFn(qm, th, (i + st / 2) / arr.length) : alb(qm.s, th, part);
      const col = hexQ(toHex(shade(N, albc, pal, qm)), pal.metal ? 6 : 3);
      const d = `M${PI0(quad[0])}L${PI0(quad[1])} ${PI0(quad[2])} ${PI0(quad[3])}Z`;
      if (!buckets.has(col)) buckets.set(col, []);
      buckets.get(col).push(d);
    }
  }
  let s = '';
  for (const [col, ds] of buckets) s += `<path fill="${col}" d="${ds.join('')}"/>`;
  return s;
}
// 流金：黃昏窗光在濕皮膚上的反射帶，沿著背脊連續流過去（不是一顆顆亮片）。
// 每一截找反射最強的位置與寬度，連成一條會漲縮的帶子；外暈深赭、中段暖金、芯淡金、最熱處白。
// 整條帶子再過一道「錘紋」濾鏡（feTurbulence 的凹凸打光），像錘打過的金箔。
function goldFlow(arr, pal, opt = {}) {
  const G = LT.gold, gp = pal.gold || G;
  const e = opt.exp ?? G.exp, fo = G.falloff;
  const S = [];
  for (const q of arr) {
    if (q.cap && !opt.caps) { S.push(null); continue; }
    const { Kp, axial } = kproj(q);
    const I = []; let best = 0, bs = 0;
    for (let k = 0; k <= 48; k++) {
      const sg = k / 48, N = normal3(q, thetaOf(q, sg)), R = sub(mul(N, 2 * dot(N, V)), V);
      const v = Math.pow(Math.max(0, dot(R, Kp)), e); I.push(v);
      if (v > best) { best = v; bs = sg; }
    }
    const fall = lerp(1, fo[2], smooth(fo[0], fo[1], q.x));
    const amp = best * axial * fall * (opt.gain ?? 1) * (0.45 + 0.85 * Math.pow(vnoise(q.s / 70, 2, opt.seed ?? 3), 1.3) + 0.2 * vnoise(q.s / 17, 4, opt.seed ?? 3));
    const span = (thr) => { let a = bs, b = bs; while (a > 0 && I[Math.round(a * 48)] > best * thr) a -= 1 / 48; while (b < 1 && I[Math.round(b * 48)] > best * thr) b += 1 / 48; return [clamp(a), clamp(b)]; };
    const cap = (w, mx) => [Math.max(w[0], bs - mx), Math.min(w[1], bs + mx)];
    S.push({ q, m: bs, amp, w1: cap(span(0.16), 0.13), w2: cap(span(0.5), 0.07), w3: cap(span(0.8), 0.035) });
  }
  const runs = (thr) => {
    const out = []; let r = [];
    for (const p of S) { if (p && p.amp > thr) r.push(p); else { if (r.length >= 3) out.push(r); r = []; } }
    if (r.length >= 3) out.push(r);
    return out;
  };
  const band = (run, key, ampPow, thr) => {
    const n = run.length, A = [], B = [];
    run.forEach((p, k) => {
      if (k % 2 && k !== n - 1) return;
      const t = Math.sin(PI * (k + 0.5) / n);
      const f = Math.pow(clamp((p.amp - thr) / (1 - thr) + 0.25), ampPow) * Math.min(1, t * 2.2);
      const [a, b] = p[key];
      A.push(pointAt(p.q, lerp(p.m, a, f))); B.push(pointAt(p.q, lerp(p.m, b, f)));
    });
    return polyD(A.concat(B.reverse()));
  };
  let outer = '', mid = '', core = '', hot = '';
  for (const r of runs(0.06)) { outer += `<path d="${band(r, 'w1', 0.5, 0.06)}"/>`; mid += `<path d="${band(r, 'w2', 0.65, 0.06)}"/>`; }
  for (const r of runs(opt.coreThr ?? 0.42)) core += `<path d="${band(r, 'w3', 0.8, opt.coreThr ?? 0.42)}"/>`;
  // 最熱處：沿著帶子挑幾個局部最大，畫成順著身體拉長的白點
  if (!opt.noHot) {
    const rr = rng((opt.seed ?? 3) * 31 + 7);
    let last = -1e9;
    for (let i = 2; i < S.length - 2; i++) {
      const p = S[i]; if (!p || p.amp < (opt.hotThr ?? 0.7)) continue;
      if (p.q.s - last < (opt.hotGap ?? 34) + rr() * 30) continue;
      const nb = [S[i - 2], S[i + 2]].filter(Boolean);
      if (nb.some((o) => o.amp > p.amp * 1.02)) continue;
      last = p.q.s;
      const c = pointAt(p.q, p.m + (rr() - 0.5) * 0.04), ang = Math.atan2(p.q.ty, p.q.tx) / D2R;
      const L = (3.5 + rr() * 6) * clamp(p.q.R / 50, 0.35, 1.1), W = 1.1 + rr() * 1.3;
      hot += `<ellipse cx="${f1(c[0])}" cy="${f1(c[1])}" rx="${f1(L)}" ry="${f1(W)}" transform="rotate(${f1(ang)} ${f1(c[0])} ${f1(c[1])})" opacity="${op2(0.55 + 0.45 * p.amp)}"/>`;
    }
  }
  const k = opt.k ?? 1;
  // 碎高光（向量）：濕皮被疣粒打碎的反光——沿著流金帶撒短促的圓頭線段，中心密而亮、外緣疏而暗；
  // 偶爾一顆深赭的小凹（錘紋）。全部是實線，不靠濾鏡，手機上才清楚。
  const bag = dotBag(), fr = rng((opt.seed ?? 3) * 17 + 5), fs = opt.seed ?? 3;
  const sc = (q) => clamp(q.R / 45, 0.3, 1.1);
  for (let i = 0; i < S.length; i++) {
    const p = S[i]; if (!p || p.amp < 0.1) continue;
    const cl = vnoise(p.q.s / 11, 5, fs);
    const n = Math.floor(p.amp * (opt.fragN ?? 3.4) * sc(p.q) * (0.25 + 1.5 * cl * cl) + fr());
    const half = Math.max(0.012, (p.w2[1] - p.w2[0]) / 2);
    for (let j = 0; j < n; j++) {
      const g = (fr() + fr() + fr() - 1.5) / 1.5, d = Math.abs(g);
      const sg = clamp(p.m + g * half * 1.7, 0.02, 0.98), c = pointAt(p.q, sg);
      const L = (fr() < 0.35 ? 0.1 : 0.6 + fr() * fr() * 4.5) * (1 - 0.45 * d) * sc(p.q), a = (fr() - 0.5) * 1.4;
      const tx = p.q.tx * Math.cos(a) - p.q.ty * Math.sin(a), ty = p.q.tx * Math.sin(a) + p.q.ty * Math.cos(a);
      const hotC = d < 0.22 && p.amp > 0.6, w = (hotC ? 1.4 : d < 0.62 ? 1.1 : 0.75) * (0.75 + 0.5 * fr());
      const col = hotC ? 'h' : d < 0.62 ? 'c' : 'm';
      bag.add(`${col}|${f1(Math.max(0.5, w * Math.max(0.6, sc(p.q))))}`, c[0] - tx * L / 2, c[1] - ty * L / 2, tx * L, ty * L);
    }
    if (p.amp > 0.4 && fr() < 0.35 * sc(p.q)) { const c = pointAt(p.q, clamp(p.m + (fr() - 0.5) * half * 2)); bag.add(`d|${f1(1.4 * sc(p.q) + 0.4)}`, c[0], c[1]); }
  }
  const cmap = { h: [gp.hot, 0.95], c: [gp.core, 0.85], m: [gp.mid, 0.7], d: [gp.outer, 0.55] };
  const frags = bag.out((key, d) => { const [c, w] = key.split('|'); return `<path d="${d}" stroke="${cmap[c][0]}" stroke-opacity="${op2(cmap[c][1] * Math.min(1, k * 1.1))}" stroke-width="${w}"/>`; });
  return `<g fill="${gp.outer}" opacity="${op2(0.3 * k)}" filter="url(#b6)">${outer}</g><g fill="${gp.mid}" opacity="${op2(0.55 * k)}" filter="url(#b3)">${mid}</g><g fill="${gp.core}" opacity="${op2(0.42 * k)}" filter="url(#b3)">${core}</g>`
    + `<g fill="none" stroke-linecap="round">${frags}</g><g fill="${gp.hot}">${hot}</g>${opt.rim === false ? '' : rimLight(arr, pal, opt.rimK ?? 1)}`;
}
// 逆光的金邊：輪廓上朝左上（光來的方向）的那一段，貼著邊緣一道細金線＋一圈暈
function rimLight(arr, pal, k = 1) {
  const RL = LT.rim; if (!RL) return '';
  const L2 = Math.hypot(RL.dir[0], RL.dir[1]), lx = RL.dir[0] / L2, ly = RL.dir[1] / L2;
  const pts = [], ws = [];
  let runs = [], cur = [];
  for (const q of thin(arr, 1)) {
    const I = Math.pow(Math.max(0, q.nx * lx + q.ny * ly), RL.pow) * k;
    if (I > 0.12 && q.R > 2) cur.push({ p: pointAt(q, 0, -0.9), I, q }); else { if (cur.length > 3) runs.push(cur); cur = []; }
  }
  if (cur.length > 3) runs.push(cur);
  let core = '', glow = '';
  let ri = 0;
  for (const r of runs) {
    const n = r.length, P = r.map((o) => o.p);
    const t = (j) => Math.min(1, Math.sin(PI * (j + 0.5) / n) * 2.5);
    glow += `<path d="${ribbon(r.map((o) => pointAt(o.q, 0.03)), r.map((o, j) => RL.width * 3.2 * o.I * t(j) * clamp(o.q.R / 30, 0.45, 1)))}"/>`;
    // 細金線斷成一截一截（錘打過的金箔不會是一條平滑的線），每截兩端收尖
    ri++;
    let a = 0;
    while (a < n - 2) {
      let b = a; while (b < n - 1 && vnoise(b / 3.2, ri, 41) > 0.3) b++;
      if (b - a >= 2) { const seg = P.slice(a, b + 1), m = seg.length; core += `<path d="${ribbon(seg, seg.map((_, j) => RL.width * r[a + j].I * t(a + j) * clamp(r[a + j].q.R / 30, 0.45, 1) * Math.pow(Math.sin(PI * (j + 0.5) / m), 0.5)))}"/>`; }
      a = b + 1;
    }
  }
  const c = (pal.gold && pal.gold.mid) || RL.color;
  return `<g fill="${c}" opacity="${op2(0.4 * k)}" filter="url(#b3)">${glow}</g><g fill="${(pal.gold && pal.gold.core) || RL.color}" opacity="${op2(0.9 * Math.min(1, k))}">${core}</g>`;
}

// ---------------------------------------------------------------- layers
function bboxOf(list) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const arr of list) for (const q of arr) { x0 = Math.min(x0, q.x - q.R); x1 = Math.max(x1, q.x + q.R); y0 = Math.min(y0, q.y - q.R); y1 = Math.max(y1, q.y + q.R); }
  return [x0, y0, x1, y1];
}
const allLimbArrs = LIMBS.flatMap((l) => [l.armS, ...l.digits]);
const SIL_PATHS = [outline(PARTS.fullTube), ...allLimbArrs.map((a) => outline(a))];
const SIL_BOX = [[SIL_PATHS[0], bboxOf([PARTS.fullTube])], ...allLimbArrs.map((a, i) => [SIL_PATHS[i + 1], bboxOf([a])])];
const eyeEllipse = (e, g = 1) => `<ellipse cx="${f1(e.c[0])}" cy="${f1(e.c[1])}" rx="${f1(e.r * g)}" ry="${f1(e.r * e.squash * g)}" transform="rotate(${f1(e.ang)} ${f1(e.c[0])} ${f1(e.c[1])})"/>`;
const CREATURE_BBOX = (() => { const b = bboxOf([PARTS.fullTube, ...allLimbArrs]); return b.map((v, i) => (i < 2 ? Math.floor(v - 2) : Math.ceil(v + 2))); })();

const COMMON_DEFS = (pal) => `
<filter id="bq" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="2.6"/></filter>
<filter id="bq2" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="1.4"/></filter>
<filter id="b1" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="0.7"/></filter>
<filter id="b3" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.4"/></filter>
<filter id="b6" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5"/></filter>
${wartGrad(pal)}
<radialGradient id="shd"><stop offset="0" stop-color="#000" stop-opacity=".7"/><stop offset=".55" stop-color="#000" stop-opacity=".35"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>`;
// 疣粒的共用漸層：左上透一點亮、右下一圈暗、邊緣淡出（每顆小圓各自套用，向量）
function wartGrad(pal) {
  if (pal.metal) return `<radialGradient id="wg" cx=".36" cy=".32" r=".72"><stop offset="0" stop-color="#fff6d8" stop-opacity=".55"/><stop offset=".35" stop-color="#e8b458" stop-opacity=".25"/><stop offset=".72" stop-color="#3a1c04" stop-opacity=".5"/><stop offset="1" stop-color="#3a1c04" stop-opacity="0"/></radialGradient>`;
  const lt = pal.skin[0][0] > 0.3;
  return `<radialGradient id="wg" cx=".36" cy=".32" r=".72"><stop offset="0" stop-color="${lt ? '#ffffff' : '#a8b8d8'}" stop-opacity="${lt ? 0.5 : 0.3}"/><stop offset=".42" stop-color="${lt ? '#ffffff' : '#9fb0d0'}" stop-opacity=".04"/><stop offset=".74" stop-color="#000" stop-opacity="${lt ? 0.22 : 0.42}"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>`;
}

// 一個部位（管子）上色：底色＋明暗格＋（軸線才有）細節＋高光，夾在自己的外形裡
function paintTube(arr, pal, part, cid, extra = '', opt = {}) {
  const d = outline(arr);
  const hl = opt.hl === false ? '' : goldFlow(arr, pal, opt.hl || {});
  const base = toHex(shade(nrm([0, 0.7, 0.7]), ALB(pal)(arr[Math.floor(arr.length / 2)].s, 0.5, part), pal));
  return {
    pid: `${cid}p`,
    defs: `<path id="${cid}p" d="${d}"/><clipPath id="${cid}"><use href="#${cid}p"/></clipPath>`,
    body: `<g clip-path="url(#${cid})"><use href="#${cid}p" fill="${base}"/><g filter="url(#bq)">${tubeQuads(arr, pal, part, opt.q || {})}</g>${extra}${hl}${opt.after || ''}</g>`,
  };
}

function limbAlb(pal, lb) {
  const alb = ALB(pal);
  return (q, th, u) => mul(alb(q.s + 400 + lb.palm[0], th, 'limb'), pal.metal || pal.skin[0][0] > 0.3 ? 1 : 0.7);
}
function digitAlbFn(pal) {
  const alb = ALB(pal);
  return (q, th, u) => {
    const c = alb(q.s * 3 + 900, th, 'limb');
    return mix(c, pal.pad, 0.85 * smooth(0.68, 0.9, u) * (1 - 0.6 * smooth(0.97, 1, u)));
  };
}
function paintLimb(lb, pal0) {
  let defs = '', body = '';
  const pal = { ...pal0, F0: pal0.F0 * (pal0.metal ? 1 : 0.6) };
  // 指頭在臂下面先畫（掌心蓋住指根）
  const parts = [];
  lb.digits.forEach((dg, j) => {
    const cid = `cl${++UID}`;
    const r = paintTube(dg, pal, 'limb', cid, '', { q: { M: 6, stride: 2, ext: 2, albFn: digitAlbFn(pal) }, hl: { exp: 14, gain: 0.8, coreThr: 0.55, noHot: true, k: 0.75, seed: j + 3 } });
    // 趾尖肉墊的小亮點
    const tip = dg[Math.floor(dg.length * 0.78)];
    const pp = pointAt(tip, 0.3);
    const pad = `<ellipse cx="${f1(pp[0])}" cy="${f1(pp[1])}" rx="${f1(tip.R * 0.42)}" ry="${f1(tip.R * 0.26)}" fill="${pal.gold ? pal.gold.core : LT.gold.core}" opacity=".55"/>`;
    parts.push({ defs: r.defs, pid: r.pid, body: r.body.replace(/<\/g>$/, pad + '</g>') });
  });
  const cid = `cl${++UID}`;
  const ar = paintTube(lb.armS, pal, 'limb', cid, '', { q: { M: 8, stride: 2, ext: 3, albFn: limbAlb(pal, lb) }, hl: { exp: 9, gain: 2.0, coreThr: 0.5, hotThr: 0.8, hotGap: 40, k: 0.9, seed: 9 } });
  // 指根接到掌上的暗縫
  const occl = lb.digits.map((dg) => `<path d="${outline(dg.slice(0, Math.max(3, Math.floor(dg.length * 0.3))), 1.2)}"/>`).join('');
  defs += parts.map((p) => p.defs).join('') + ar.defs;
  body += `<g opacity=".55" filter="url(#b3)" fill="#000">${occl}</g>` + parts.map((p) => p.body).join('') + ar.body;
  return { defs, body, ids: [...parts.map((p) => p.pid), ar.pid] };
}
// 近側四肢貼到身上的接觸陰影（夾在身體裡）
function limbContact(lb, clipId) {
  return `<g clip-path="url(#${clipId})" filter="url(#b6)" opacity=".7" fill="#000"><path d="${outline(lb.armS, 3)}"/></g>`;
}

// 軸線上的細節：赤紋、肋溝、腺體、嘴、鼻孔、水珠、疣粒
function inRange(s, a, b) { return s >= a && s <= b; }
const a0Seed = (st, a) => (st.seed % 97) + Math.floor(a / 50);
function stripesSVG(pal, sA, sB) {
  let halo = '', main = '', hiL = '', dkL = '', bumps = '';
  for (const st of STRIPES) for (const [a, b] of st.segs) {
    if (b < sA || a > sB) continue;
    const i0 = idxAtS(AS, a), i1 = idxAtS(AS, b);
    if (i1 - i0 < 2) continue;
    const E1 = [], E2 = [], H1 = [], H2 = [];
    for (let i = i0; i <= i1; i++) {
      const q = AS[i], s = q.s;
      const u = clamp((i - i0 + 0.5) / (i1 - i0 + 1));
      // 兩端收得不對稱（像顏料自己停住），邊緣各自抖
      const t = Math.sin(PI * Math.pow(u, lerp(0.8, 1.25, vnoise(a / 9, 1, st.seed))));
      const tp = Math.pow(t, 0.38);
      const ws = vnoise(a / 13, 11, st.seed), wu = vnoise(a / 7, 13, st.seed);
      const waist = ws > 0.55 ? (ws - 0.55) * 1.3 * Math.exp(-Math.pow((u - (0.3 + 0.4 * wu)) / 0.13, 2)) : 0;
      const c = st.th(s), w = st.hw(s) * tp * (1 - waist);
      const wa = w * (1 + 0.24 * (vnoise(s / 4.5, 7, st.seed) - 0.5)), wb = w * (1 + 0.24 * (vnoise(s / 4.5, 9, st.seed) - 0.5));
      E1.push(pointAt(q, clamp(sigmaOf(q, c - wa)))); E2.push(pointAt(q, clamp(sigmaOf(q, c + wb))));
      const wh = st.hw(s) * 1.6 * Math.pow(t, 0.25);
      const h1 = clamp(Math.min(sigmaOf(q, c - wh), sigmaOf(q, c + wh)), 0, 1), h2 = clamp(Math.max(sigmaOf(q, c - wh), sigmaOf(q, c + wh)), 0, 1);
      H1.push(pointAt(q, h1)); H2.push(pointAt(q, h2));
    }
    const dS = polyD(E1.concat(E2.slice().reverse())), dH = polyD(H1.concat(H2.slice().reverse()));
    halo += `<path d="${dH}"/>`;
    // 赤紋本身用小格上色（同一套光），跨寬 3 格
    let quads = ''; const qb = {};
    for (let i = i0; i < i1; i += 2) {
      const q = AS[i], q2 = AS[Math.min(i1, i + 2)], s = q.s;
      const c = st.th(s), w = st.hw(s);
      for (let k = 0; k < 3; k++) {
        const ta = c - w + 2 * w * k / 3, tb = c - w + 2 * w * (k + 1) / 3;
        const qa = [pointAt(q, clamp(sigmaOf(q, ta))), pointAt(q2, clamp(sigmaOf(q2, ta))), pointAt(q2, clamp(sigmaOf(q2, tb))), pointAt(q, clamp(sigmaOf(q, tb)))];
        const N = normal3(q, (ta + tb) / 2);
        const edge = k === 1 ? 0 : 0.55;
        const nz = vnoise(s / 9, k, st.seed);
        let alb = mix(pal.stripe, pal.stripeEdge, edge * 0.8 + 0.25 * nz);
        const col = toHex(shade(N, alb, { ...pal, F0: pal.F0 * 0.55 }, q));
        const cq = hexQ(col, 3); (qb[cq] ||= []).push(`M${PI0(qa[0])}L${PI0(qa[1])} ${PI0(qa[2])} ${PI0(qa[3])}Z`);
      }
    }
    for (const [c, ds] of Object.entries(qb)) quads += `<path fill="${c}" d="${ds.join('')}"/>`;
    const cid = `cs${++UID}`;
    main += `<clipPath id="${cid}"><path d="${dS}"/></clipPath><g clip-path="url(#${cid})"><g filter="url(#bq2)">${quads}</g></g>`;
    bumps += `<path d="${dS}"/>`;
    // 赤紋向光那一緣一道金色反光、背光那一緣一道暗線＝有厚度
    const qm = AS[Math.floor((i0 + i1) / 2)], cm = st.th(qm.s), wm = st.hw(qm.s);
    const la = lum(shade(normal3(qm, cm - wm), [0.5, 0.5, 0.5], pal, qm)), lb = lum(shade(normal3(qm, cm + wm), [0.5, 0.5, 0.5], pal, qm));
    const [Lit, Dk] = la >= lb ? [E1, E2] : [E2, E1];
    const n = Lit.length;
    // 背光那一緣：一道暗紅轉黑的厚度邊（寬淡＋窄濃兩層，向量）
    dkL += `<path d="${ribbon(Dk, Dk.map((_, k) => 3.4 * Math.pow(Math.sin(PI * (k + 0.5) / n), 0.7)))}" opacity=".45"/><path d="${ribbon(Dk, Dk.map((_, k) => 1.3 * Math.pow(Math.sin(PI * (k + 0.5) / n), 0.7)))}"/>`;
    // 向光那一緣：金色反光，斷成幾截（濕面被小凹凸打斷），每截兩端收尖
    let ia = 0;
    while (ia < n - 2) {
      let ib = ia; while (ib < n - 1 && vnoise(ib / 2.6, a0Seed(st, a), 23) > 0.28) ib++;
      if (ib - ia >= 2) { const seg = Lit.slice(ia, ib + 1), m = seg.length, i0b = ia; hiL += `<path d="${ribbon(seg, seg.map((_, j) => 2.1 * Math.pow(Math.sin(PI * (i0b + j + 0.5) / n), 0.6) * Math.pow(Math.sin(PI * (j + 0.5) / m), 0.45)))}"/>`; }
      ia = ib + 1;
    }
  }
  return { halo, main, hiL, dkL, bumps };
}
function groovesSVG(pal, sA, sB) {
  const g = SPEC.grooves; let d = '', dl = '';
  const r = rng(SPEC.seed + 5);
  for (let k = 0; k < g.n; k++) {
    const x = lerp(g.fromX, g.toX, (k + 0.5 + (r() - 0.5) * 0.5) / g.n), i = idxAtX(AS, x), q = AS[i];
    if (!inRange(q.s, sA, sB)) continue;
    const P = [], Pl = [];
    const t0 = lerp(g.theta0, g.theta1, r() * 0.3), t1 = lerp(g.theta1, g.theta0, r() * 0.25), lean = 0.3 + r() * 0.7;
    for (let m = 0; m <= 8; m++) {
      const th = lerp(t0, t1, m / 8) * D2R;
      const ii = Math.min(AS.length - 1, i + Math.round(m * lean));
      const qq = AS[ii], sg = sigmaOf(qq, th);
      if (sg < 0 || sg > 1) continue;
      P.push(pointAt(qq, sg));
      const p2 = pointAt(AS[Math.max(0, ii - 1)], sg); Pl.push(p2);
    }
    if (P.length < 3) continue;
    d += `<path d="${openPath(P)}"/>`; dl += `<path d="${openPath(Pl)}"/>`;
  }
  return { d, dl };
}
function glandsSVG(pal) {
  let paint = '', bumps = '', pores = '', poreHi = '';
  const r = rng(91);
  for (const gl of SPEC.glands) {
    const i = idxAtX(AS, gl.x), q = AS[i];
    const Q = [];
    for (let k = 0; k < 28; k++) {
      const a = k / 28 * 2 * PI;
      const s = q.s + Math.cos(a) * gl.len / 2, th = (gl.theta + Math.sin(a) * gl.half) * D2R;
      const qq = AS[idxAtS(AS, s)]; const sg = clamp(sigmaOf(qq, th), 0.01, 0.99);
      Q.push(pointAt(qq, sg));
    }
    const d = closedPath(Q);
    const N = normal3(q, gl.theta * D2R);
    const Nb = nrm(add(N, mul(K, 0.5)));
    const cA = toHex(shade(Nb, mix(pal.skin[0], pal.skin[2], 0.5), pal, q));
    const cB = toHex(shade(nrm(sub(N, mul(K, 0.6))), pal.skin[0], pal, q));
    const gid = `gg${++UID}`;
    paint += `<radialGradient id="${gid}" cx=".36" cy=".3" r=".75"><stop offset="0" stop-color="${cA}"/><stop offset=".7" stop-color="${cB}" stop-opacity=".5"/><stop offset="1" stop-color="${cB}" stop-opacity="0"/></radialGradient><path d="${d}" fill="url(#${gid})" opacity=".6"/>`;
    const gs = `gs${++UID}`;
    paint += `<linearGradient id="${gs}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pal.goldEdge}" stop-opacity=".75"/><stop offset=".42" stop-color="${pal.goldEdge}" stop-opacity="0"/></linearGradient><linearGradient id="${gs}d" x1="0" y1="0" x2="0" y2="1"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".65"/></linearGradient>`
      + `<path d="${d}" fill="url(#${gs})" opacity=".4"/>`;
    const p0 = pores.length;
    for (let k = 0; k < 16; k++) {
      const a = r() * 2 * PI, rr = Math.sqrt(r()) * 0.75;
      const s = q.s + Math.cos(a) * rr * gl.len / 2, th = (gl.theta + Math.sin(a) * rr * gl.half) * D2R;
      const qq = AS[idxAtS(AS, s)], sg = sigmaOf(qq, th); if (sg < 0.02 || sg > 0.98) continue;
      const p = pointAt(qq, sg);
      const pr = 1.0 + r() * 1.3;
      pores += `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(pr)}"/>`;
      poreHi += `<circle cx="${f1(p[0] + pr * 0.45)}" cy="${f1(p[1] + pr * 0.5)}" r="${f1(pr * 0.4)}"/>`;
    }
  }
  return { paint, bumps, pores, poreHi };
}
function mouthSVG(pal) {
  const m = SPEC.mouth, i0 = idxAtX(AS, m.from), i1 = idxAtX(AS, m.to), P = [], PL = [], ws = [];
  for (let i = i0; i <= i1; i += 2) {
    const t = (i - i0) / (i1 - i0), q = AS[i];
    const th = lerp(m.theta0, m.theta1, t) * D2R;
    const sg = clamp(sigmaOf(q, th));
    const p = pointAt(q, sg); p[1] += m.drop * smooth(0.75, 1, t);
    P.push(p); PL.push([p[0], p[1] - 2.2]); ws.push(2.4 * Math.sin(PI * clamp(t * 0.96 + 0.04)) + 0.4);
  }
  return `<path fill="#000" opacity=".35" d="${ribbon(P, ws.map((w) => w * 1.8))}"/><path fill="#000" opacity=".8" d="${ribbon(P, ws)}"/><path fill="${pal.glint}" opacity=".3" d="${ribbon(PL, ws.map((w) => w * 0.45))}"/>`;
}
function nostrilsSVG() {
  return SPEC.nostrils.map((n) => {
    const q = AS[idxAtX(AS, n.x)], sg = clamp(sigmaOf(q, n.theta * D2R), 0.05, 0.95), p = pointAt(q, sg);
    return `<ellipse cx="${f1(p[0])}" cy="${f1(p[1])}" rx="2.6" ry="1.7" fill="#000" opacity=".85" transform="rotate(-20 ${f1(p[0])} ${f1(p[1])})"/><ellipse cx="${f1(p[0] - 1.6)}" cy="${f1(p[1] - 1.8)}" rx="1.6" ry=".9" fill="#fff" opacity=".35"/>`;
  }).join('');
}
function dropletsSVG(pal, sA, sB) {
  let s = '';
  for (const dp of SPEC.droplets) {
    const q = AS[idxAtX(AS, dp.x)]; if (!inRange(q.s, sA, sB)) continue;
    const sg = clamp(sigmaOf(q, dp.theta * D2R)), p = pointAt(q, sg), r = dp.r, gid = `dg${++UID}`;
    s += `<radialGradient id="${gid}" cx=".5" cy=".62" r=".55"><stop offset="0" stop-color="#ffffff" stop-opacity=".0"/><stop offset=".72" stop-color="#ffffff" stop-opacity=".1"/><stop offset=".93" stop-color="#000" stop-opacity=".35"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>`
      + `<ellipse cx="${f1(p[0] + 0.6)}" cy="${f1(p[1] + r * 0.45)}" rx="${f1(r * 1.25)}" ry="${f1(r * 0.75)}" fill="url(#shd)" opacity=".6"/>`
      + `<ellipse cx="${f1(p[0])}" cy="${f1(p[1])}" rx="${f1(r)}" ry="${f1(r * 0.82)}" fill="url(#${gid})"/>`
      + `<path d="M${f1(p[0] - r * 0.6)} ${f1(p[1] + r * 0.35)}Q${f1(p[0])} ${f1(p[1] + r * 0.85)} ${f1(p[0] + r * 0.62)} ${f1(p[1] + r * 0.3)}" fill="none" stroke="${pal.glint}" stroke-opacity=".45" stroke-width="${f1(Math.max(0.6, r * 0.18))}"/>`
      + `<ellipse cx="${f1(p[0] - r * 0.36)}" cy="${f1(p[1] - r * 0.34)}" rx="${f1(r * 0.3)}" ry="${f1(r * 0.22)}" fill="#fff" opacity=".95"/>`
      + `<circle cx="${f1(p[0] + r * 0.28)}" cy="${f1(p[1] - r * 0.12)}" r="${f1(r * 0.08 + 0.3)}" fill="#fff" opacity=".7"/>`;
  }
  return s;
}
// 金箔：一張張方形金箔，順著身體的格子貼，每張的亮度略有不同（向量，邊緣清楚）
function leafTiles(pal, sA, sB) {
  const r = rng(808), step = 28; let lt = '', dk = '';
  for (let s = Math.max(0, sA); s < Math.min(AX.total - 8, sB); s += step) {
    const i0 = idxAtS(AS, s), i1 = idxAtS(AS, Math.min(AX.total - 4, s + step));
    const q0 = AS[i0], q1 = AS[i1]; if (q0.R < 8) continue;
    const nT = Math.max(2, Math.round(q0.R * 2 / step) + 1), off = r() * 0.5 / nT;
    for (let k = -1; k < nT; k++) {
      const a = clamp(off + k / nT), b = clamp(off + (k + 1) / nT); if (b - a < 0.02) continue;
      const d = `M${PI0(pointAt(q0, a))}L${PI0(pointAt(q1, a))} ${PI0(pointAt(q1, b))} ${PI0(pointAt(q0, b))}Z`;
      const v = r(); if (v < 0.4) dk += d; else if (v > 0.62) lt += d;
    }
  }
  return `<path d="${dk}" fill="#3a1c04" opacity=".09"/><path d="${lt}" fill="#fff0c0" opacity=".07"/>`;
}
// 金箔：一張張金箔貼上去的接縫（只在金箔異色用），順著身體的格子、斷斷續續
function leafSeams(sA, sB) {
  const r = rng(404); let d = '', dl = '';
  const step = 36;
  for (let s = Math.max(0, sA); s < Math.min(AX.total, sB); s += step + (r() - 0.5) * 8) {
    const q = AS[idxAtS(AS, s)]; if (q.R < 9) continue;
    const a0 = r() * 0.3, a1 = 0.55 + r() * 0.45;
    const P = []; for (let k = 0; k <= 8; k++) P.push(pointAt(q, lerp(a0, a1, k / 8)));
    d += openPath(P);
  }
  for (let k = 1; k < 5; k++) {
    let s = sA + r() * step;
    while (s < Math.min(AX.total - 20, sB)) {
      const len = step * (0.6 + r() * 1.2), P = [];
      for (let t = s; t < Math.min(s + len, AX.total - 10); t += 6) { const q = AS[idxAtS(AS, t)]; P.push(pointAt(q, k / 5 + (r() - 0.5) * 0.01)); }
      if (P.length > 2) dl += openPath(P);
      s += len + step * (0.4 + r());
    }
  }
  return `<g fill="none"><path d="${d}${dl}" stroke="#6a3c0c" stroke-opacity=".38" stroke-width=".9"/><path d="${d}${dl}" stroke="#fff4c8" stroke-opacity=".28" stroke-width=".7" transform="translate(-.8 -.8)"/></g>`;
}
// 疣粒（向量）：每顆一個小圓套共用漸層；鏡面點用法線算——主光（暖金）一顆、天光（冷）一顆，位置在小圓丘上「法線＝半向量」的那一點
function wartsVec(pal, sA, sB) {
  const G = LT.gold, gp = pal.gold || G, fo = G.falloff;
  let body = '';
  const bag = dotBag();
  for (const w of WARTS) {
    if (!inRange(w.s, sA, sB)) continue;
    body += `<circle cx="${f1(w.p[0])}" cy="${f1(w.p[1])}" r="${f1(w.r * 1.2)}"/>`;
    const q = AS[w.i], N = normal3(q, thetaOf(q, w.sg));
    const fall = lerp(1, fo[2], smooth(fo[0], fo[1], q.x));
    const hk = dot(N, HK), hs = dot(N, HS);
    const at = (H, h, g) => { const o = proj(sub(H, mul(N, h))); return [w.p[0] + o[0] * w.r * g, w.p[1] + o[1] * w.r * g]; };
    const Ik = smooth(0.5, 0.93, hk) * fall;
    if (Ik > 0.1) {
      const [x, y] = at(HK, hk, 0.85), sz = Math.max(0.7, w.r * (0.38 + 0.4 * Ik));
      bag.add(`${Ik > 0.6 ? 'k2' : 'k1'}|${f1(sz)}`, x, y);
      if (Ik > 0.55 && w.r > 2) bag.add(`h|${f1(sz * 0.45)}`, x - 0.2, y - 0.2);
    }
    const Is = smooth(0.1, 0.7, hs) * (1 - 0.7 * smooth(0.3, 0.7, Ik));
    if (Is > 0.45 && w.r > 2.4) { const [x, y] = at(HS, hs, 0.8); bag.add(`s|${f1(Math.max(0.6, w.r * 0.42))}`, x, y); }
  }
  const sky = pal.skyGlint || (pal.metal ? '#fff2c8' : '#c6d6f2');
  const cmap = { k1: [pal.glint, 0.5], k2: [gp.core, 0.9], h: ['#ffffff', 0.9], s: [sky, 0.22] };
  const dots = bag.out((key, d) => { const [c, wd] = key.split('|'); return `<path d="${d}" stroke="${cmap[c][0]}" stroke-opacity="${cmap[c][1]}" stroke-width="${wd}"/>`; });
  return { body: `<g fill="url(#wg)">${body}</g>`, dots: `<g fill="none" stroke-linecap="round">${dots}</g>` };
}
// 皮膚細粒（向量）：很小的暗點＋左上錯開的亮點，只在近看時讀得到；亮點只落在受光那一側
const GRAINS = (() => {
  const r = rng(SPEC.seed + 77), out = [], n = SPEC.grain?.count ?? 1300;
  for (let k = 0; k < n; k++) {
    const s = r() * AX.total, i = idxAtS(AS, s), q = AS[i], sg = 0.03 + 0.94 * r();
    if (q.R < 6) continue;
    out.push({ s, i, sg, p: pointAt(q, sg), r: 0.6 + r() * 0.8 });
  }
  return out;
})();
function grainsVec(pal, sA, sB) {
  const bag = dotBag(), lt = pal.skin[0][0] > 0.3;
  for (const g of GRAINS) {
    if (!inRange(g.s, sA, sB)) continue;
    const q = AS[g.i], N = normal3(q, thetaOf(q, g.sg)), w = g.r > 1.0 ? 'b' : 'a', hk = dot(N, HK);
    if ((lt && !pal.metal) || hk > 0.3) bag.add(`d${w}`, Math.round(g.p[0] + 0.5), Math.round(g.p[1] + 0.5));
    if (hk > 0.6) bag.add(`l${w}`, Math.round(g.p[0] - 0.5), Math.round(g.p[1] - 0.5));
  }
  const W = { a: 1.4, b: 2.1 };
  return `<g fill="none" stroke-linecap="round">` + bag.out((k, d) => k[0] === 'd'
    ? `<path d="${d}" stroke="#000" stroke-opacity="${lt ? 0.12 : 0.3}" stroke-width="${W[k[1]]}"/>`
    : `<path d="${d}" stroke="${pal.glint}" stroke-opacity="${pal.metal ? 0.45 : 0.18}" stroke-width="${f1(W[k[1]] * 0.6)}"/>`) + `</g>`;
}
// 眼窩：眼睛周圍一圈暗縫與上眼瞼的亮邊（在頭那一層）
function socketSVG(pal) {
  return EYES.map((e) => {
    const [cx, cy] = e.c, rx = e.r * 1.18, ry = e.r * e.squash * 1.18;
    const tr = `transform="rotate(${f1(e.ang)} ${f1(cx)} ${f1(cy)})"`;
    // 眼丘：眼睛坐在一圈鼓起的皮上——外圈向光側亮（金）、背光側暗，貼眼處一道暗縫
    const R1 = 1.42, gid = `mo${++UID}`;
    const cL = toHex(shade(nrm(add(e.N, mul(K, 0.9))), mix(pal.skin[0], pal.skin[2], 0.5), pal, e.q));
    const cD = toHex(shade(nrm(sub(e.N, mul(K, 0.8))), pal.skin[0], pal, e.q));
    return `<radialGradient id="${gid}" cx=".3" cy=".28" r=".75"><stop offset="0" stop-color="${cL}" stop-opacity=".9"/><stop offset=".55" stop-color="${cL}" stop-opacity=".25"/><stop offset=".8" stop-color="${cD}" stop-opacity=".5"/><stop offset="1" stop-color="${cD}" stop-opacity="0"/></radialGradient>`
      + `<ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="${f1(e.r * R1)}" ry="${f1(e.r * e.squash * R1)}" fill="url(#${gid})" ${tr}/>`
      + `<ellipse cx="${f1(cx + 2.5)}" cy="${f1(cy + 3.5)}" rx="${f1(rx * 1.22)}" ry="${f1(ry * 1.22)}" fill="url(#shd)" opacity=".8" ${tr}/>`
      + `<path d="M${f1(cx - e.r * 1.3)} ${f1(cy)}A${f1(e.r * 1.3)} ${f1(e.r * e.squash * 1.3)} 0 0 1 ${f1(cx + e.r * 0.4)} ${f1(cy - e.r * e.squash * 1.24)}" fill="none" stroke="${pal.goldEdge}" stroke-opacity=".42" stroke-width="1.4" stroke-linecap="round" ${tr}/>`;
  }).join('');
}

// 眼睛：金色虹膜＋放射紋＋橫向瞳孔＋窗形眼神光
function eyeSVG(e, pal, open = true) {
  const [cx, cy] = e.c, r = e.r, sq = e.squash, gid = `ir${++UID}`, cid = `ec${++UID}`;
  const far = e.name === 'far';
  const ir = r * 0.88, icx = far ? 0.06 * r : -0.06 * r, icy = far ? -0.16 * r : 0.02 * r;
  const rr = rng(e.r * 100 + 7);
  let rays = '';
  for (let k = 0; k < 64; k++) {
    const a = k / 64 * 2 * PI + rr() * 0.05, l0 = ir * (0.32 + rr() * 0.08), l1 = ir * (0.66 + rr() * 0.3);
    const light = k % 2 === 0;
    rays += `<path d="M${f1(icx + Math.cos(a) * l0)} ${f1(icy + Math.sin(a) * l0)}L${f1(icx + Math.cos(a) * l1)} ${f1(icy + Math.sin(a) * l1)}" stroke="${light ? pal.iris[0] : pal.iris[3]}" stroke-opacity="${light ? 0.55 : 0.5}" stroke-width="${f1(0.5 + rr() * 0.8)}"/>`;
  }
  let flecks = '';
  for (let k = 0; k < 26; k++) {
    const a = rr() * 2 * PI, d = ir * (0.45 + rr() * 0.45);
    flecks += `<circle cx="${f1(icx + Math.cos(a) * d)}" cy="${f1(icy + Math.sin(a) * d)}" r="${f1(0.5 + rr() * 1.1)}" fill="${pal.iris[4]}" opacity=".55"/>`;
  }
  const pw = ir * 0.6, ph = ir * 0.24;
  const pupil = `<path d="M${f1(icx - pw)} ${f1(icy)}C${f1(icx - pw * 0.6)} ${f1(icy - ph * 1.15)} ${f1(icx + pw * 0.6)} ${f1(icy - ph * 1.15)} ${f1(icx + pw)} ${f1(icy)}C${f1(icx + pw * 0.6)} ${f1(icy + ph * 1.25)} ${f1(icx - pw * 0.6)} ${f1(icy + ph * 1.25)} ${f1(icx - pw)} ${f1(icy)}Z" fill="${pal.pupil}"/>`;
  // 窗形眼神光（四格窗）
  const wx = -0.5 * r, wy = -0.52 * r, ww = r * 0.42, wh = r * 0.38, g = r * 0.05;
  const pane = (x, y, w, h) => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${f1(r * 0.04)}"/>`;
  const win = far ? `<ellipse cx="${f1(-0.2 * r)}" cy="${f1(-0.5 * r)}" rx="${f1(r * 0.34)}" ry="${f1(r * 0.2)}" fill="#fff" opacity=".9"/>`
    : `<g transform="rotate(-14 ${f1(wx + ww / 2)} ${f1(wy + wh / 2)})"><g fill="#fff8ec" opacity=".22">${pane(wx - g * 1.6, wy - g * 1.6, ww + 3.2 * g, wh + 3.2 * g)}</g><g fill="#fffaf2">${pane(wx, wy, ww / 2 - g / 2, wh / 2 - g / 2)}${pane(wx + ww / 2 + g / 2, wy, ww / 2 - g / 2, wh / 2 - g / 2)}${pane(wx, wy + wh / 2 + g / 2, ww / 2 - g / 2, wh / 2 - g / 2)}${pane(wx + ww / 2 + g / 2, wy + wh / 2 + g / 2, ww / 2 - g / 2, wh / 2 - g / 2)}</g></g>`;
  // 上眼瞼：一片皮蓋住眼球上緣（遠側那顆蓋得多），邊上一道金、貼眼處一道暗
  const RL = r * 1.1, yE = -r * (1 - 2 * (e.lid ?? 0.2)), xo = Math.sqrt(Math.max(1, RL * RL - yE * yE));
  const lidEdge = `M${f1(-xo)} ${f1(yE)}Q0 ${f1(yE + r * 0.3)} ${f1(xo)} ${f1(yE)}`;
  const lidD = `M${f1(-xo)} ${f1(yE)}A${f1(RL)} ${f1(RL)} 0 ${yE > 0 ? 1 : 0} 1 ${f1(xo)} ${f1(yE)}Q0 ${f1(yE + r * 0.3)} ${f1(-xo)} ${f1(yE)}Z`;
  const lg = `lg${++UID}`;
  const cT = toHex(shade(nrm(add(e.N, mul(K, 1.0))), mix(pal.skin[0], pal.skin[2], 0.5), pal, e.q)), cBt = toHex(shade(e.N, pal.skin[0], pal, e.q));
  const upperLid = `<defs><linearGradient id="${lg}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${cT}"/><stop offset="1" stop-color="${cBt}"/></linearGradient></defs><path d="${lidD}" fill="url(#${lg})"/>`
    + `<path d="M${f1(-xo * 0.9)} ${f1(yE - r * 0.08)}A${f1(RL)} ${f1(RL)} 0 0 1 ${f1(xo * 0.3)} ${f1(-RL * 0.97)}" fill="none" stroke="${pal.goldEdge}" stroke-opacity=".6" stroke-width="${f1(r * 0.07)}" stroke-linecap="round"/>`
    + `<path d="M${f1(-xo * 0.8)} ${f1(yE + r * 0.04)}Q0 ${f1(yE + r * 0.33)} ${f1(xo * 0.8)} ${f1(yE + r * 0.04)}" fill="none" stroke="#e8eef6" stroke-opacity=".35" stroke-width="${f1(r * 0.04)}" stroke-linecap="round"/>`;
  const body = `<g transform="translate(${f1(cx)} ${f1(cy)}) rotate(${f1(e.ang + 180)}) scale(1 ${sq})">
<defs><radialGradient id="${gid}" cx="${f1(0.5 + icx / (2 * ir))}" cy="${f1(0.5 + icy / (2 * ir))}" r=".5"><stop offset="0" stop-color="${pal.iris[0]}"/><stop offset=".38" stop-color="${pal.iris[1]}"/><stop offset=".76" stop-color="${pal.iris[2]}"/><stop offset=".93" stop-color="${pal.iris[3]}"/><stop offset="1" stop-color="${pal.iris[4]}"/></radialGradient>
<clipPath id="${cid}"><circle r="${f1(r)}"/></clipPath>
<radialGradient id="${gid}s" cx=".5" cy=".0" r=".75"><stop offset="0" stop-color="#000" stop-opacity=".85"/><stop offset=".55" stop-color="#000" stop-opacity=".25"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<radialGradient id="${gid}o"><stop offset="${f1((r - 0.5) / (r + 2.6) * 100) / 100}" stop-color="#020203"/><stop offset="1" stop-color="#020203" stop-opacity="0"/></radialGradient><linearGradient id="${gid}l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".85"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>
<radialGradient id="${gid}c" cx=".3" cy=".25" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
<circle r="${f1(r + 2.6)}" fill="url(#${gid}o)"/><circle r="${f1(r + 0.3)}" fill="#020203"/>
<g clip-path="url(#${cid})"><circle r="${f1(r)}" fill="${pal.sclera}"/>
<circle cx="${f1(icx)}" cy="${f1(icy)}" r="${f1(ir)}" fill="url(#${gid})"/>${rays}${flecks}${pupil}
<circle cx="${f1(icx)}" cy="${f1(icy)}" r="${f1(ir)}" fill="none" stroke="${pal.iris[4]}" stroke-width="${f1(r * 0.07)}" opacity=".8"/>
<circle r="${f1(r)}" fill="url(#${gid}s)"/><circle r="${f1(r)}" fill="url(#${gid}c)"/>
${win}<circle cx="${f1(0.42 * r)}" cy="${f1(0.4 * r)}" r="${f1(r * 0.07)}" fill="#ffe9c8" opacity=".75"/>
<path d="M${f1(-0.82 * r)} ${f1(0.42 * r)}A${f1(r * 0.95)} ${f1(r * 0.95)} 0 0 0 ${f1(0.8 * r)} ${f1(0.46 * r)}" fill="none" stroke="#dfe7f2" stroke-opacity=".38" stroke-width="${f1(r * 0.05)}" stroke-linecap="round"/>
<path d="M${f1(-xo)} ${f1(yE - r * 0.05)}Q0 ${f1(yE + r * 0.25)} ${f1(xo)} ${f1(yE - r * 0.05)}L${f1(xo)} ${f1(yE + r * 0.3)}Q0 ${f1(yE + r * 0.6)} ${f1(-xo)} ${f1(yE + r * 0.3)}Z" fill="url(#${gid}l)"/></g>
${upperLid}
</g>`;
  return body;
}
// 閉眼的眼皮：蓋住整顆眼，皮膚色、中間一條闔縫
function lidSVG(e, pal) {
  const [cx, cy] = e.c, r = e.r * 1.1, sq = e.squash, gid = `ld${++UID}`;
  const q = e.q, N = e.N;
  const cTop = toHex(shade(nrm(add(N, mul(K, 0.8))), mix(pal.skin[0], pal.skin[2], 0.5), pal, q));
  const cMid = toHex(shade(N, pal.skin[0], pal, q));
  const cBot = toHex(shade(nrm(sub(N, mul(K, 0.7))), pal.skin[0], pal, q));
  return `<g transform="translate(${f1(cx)} ${f1(cy)}) rotate(${f1(e.ang + 180)}) scale(1 ${sq})">
<defs><radialGradient id="${gid}" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="${cTop}"/><stop offset=".55" stop-color="${cMid}"/><stop offset="1" stop-color="${cBot}"/></radialGradient></defs>
<circle r="${f1(r + 2.4)}" fill="url(#shd)" opacity=".85"/><circle r="${f1(r)}" fill="url(#${gid})"/>
<path d="M${f1(-r * 0.95)} ${f1(r * 0.1)}C${f1(-r * 0.4)} ${f1(r * 0.42)} ${f1(r * 0.4)} ${f1(r * 0.42)} ${f1(r * 0.95)} ${f1(r * 0.08)}" fill="none" stroke="#000" stroke-width="${f1(r * 0.11)}" opacity=".85"/>
<path d="M${f1(-r * 0.8)} ${f1(r * 0.02)}C${f1(-r * 0.35)} ${f1(r * 0.3)} ${f1(r * 0.35)} ${f1(r * 0.3)} ${f1(r * 0.8)} ${f1(0)}" fill="none" stroke="${pal.glint}" stroke-opacity=".35" stroke-width="${f1(r * 0.05)}" stroke-linecap="round"/>
<ellipse cx="${f1(-r * 0.35)}" cy="${f1(-r * 0.45)}" rx="${f1(r * 0.32)}" ry="${f1(r * 0.16)}" fill="${pal.glint}" opacity=".45" transform="rotate(-18 ${f1(-r * 0.35)} ${f1(-r * 0.45)})"/>
</g>`;
}

// 一段軸線（頭、身、尾）完整上色
function axisLayer(name, arr, sA, sB, pal, opts) {
  const cid = `c${name}${++UID}`;
  const st = stripesSVG(pal, sA, sB), gr = groovesSVG(pal, sA, sB);
  const gl = name === 'head' ? glandsSVG(pal) : { paint: '', bumps: '', pores: '' };
  const wv = wartsVec(pal, sA, sB);
  const extra = `<g fill="${toHex(had(pal.halo, [1, 1, 1]))}" opacity=".55" filter="url(#b3)">${st.halo}</g>`
    + `<g fill="none" stroke="#000" stroke-width="1.6" stroke-linecap="round" opacity=".12">${gr.d}</g>`
    + (pal.leaf ? leafTiles(pal, sA, sB) : '')
    + st.main
    + `<g fill="${toHex(mul(pal.stripeEdge, 0.25))}" opacity=".5">${st.dkL}</g>`
    + grainsVec(pal, sA, sB) + wv.body
    + gl.paint + `<g fill="#000" opacity=".5">${gl.pores}</g><g fill="${pal.goldEdge}" opacity=".4">${gl.poreHi || ''}</g>`
    + (pal.leaf ? leafSeams(sA, sB) : '')
    + (name === 'head' ? mouthSVG(pal) + nostrilsSVG() + socketSVG(pal) : '');
  const after = `<g fill="${pal.goldEdge}" opacity=".85">${st.hiL}</g>` + wv.dots + dropletsSVG(pal, sA, sB);
  const r = paintTube(arr, pal, 'axis', cid, extra, { q: { M: 11, stride: 4, ext: 6 }, hl: { seed: name.length * 7 }, after });
  return { ...r, clipId: cid, stripeBumps: st.bumps, gland: gl.bumps, grooves: gr.d };
}

function fadeMask(mid, i0, i1, dirSign) {
  // 沿軸線方向的漸層：i0 處全顯，i1 處全隱
  const a = AS[i0], b = AS[i1];
  return `<mask id="${mid}" maskUnits="userSpaceOnUse" x="0" y="0" width="${VW}" height="${VH}"><linearGradient id="${mid}g" gradientUnits="userSpaceOnUse" x1="${f1(a.x)}" y1="${f1(a.y)}" x2="${f1(b.x)}" y2="${f1(b.y)}"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient><rect width="${VW}" height="${VH}" fill="url(#${mid}g)"/></mask>`;
}

function buildLayers(pal) {
  UID = 0;
  const L = {};
  const pad = 40;
  // --- head
  {
    const arr = PARTS.headTube, sA = -50, sB = AS[iHeadEnd].s;
    const ax = axisLayer('head', arr, sA, sB, pal);
    const box = bboxOf([arr]).map((v, i) => v + (i < 2 ? -pad : pad));
    const fid = 'rh';
    const mid = 'mh';
    L.head = {
      defs: ax.defs + fadeMask(mid, idxAtS(AS, sNeck - (ov.fadeBefore ?? 4)), iHeadEnd - 2),
      body: `<g mask="url(#${mid})">${ax.body}</g>`,
    };
  }
  // --- body (far limbs, trunk, near limbs)
  {
    const arr = PARTS.bodyTube, sA = AS[iBodyStart].s - 10, sB = AS[iBodyEnd].s;
    let defs = '', body = '';
    const limbIds = [];
    for (const lb of farLimbs) { const r = paintLimb(lb, pal); defs += r.defs; body += r.body; limbIds.push(...r.ids); }
    const ax = axisLayer('body', arr, sA, sB, pal);
    defs += ax.defs; body += ax.body;
    for (const lb of nearLimbs) { body += limbContact(lb, ax.clipId); const r = paintLimb(lb, pal); defs += r.defs; body += r.body; limbIds.push(...r.ids); }
    const limbArrs = LIMBS.flatMap((l) => [l.armS, ...l.digits]);
    const box = bboxOf([arr, ...limbArrs]).map((v, i) => v + (i < 2 ? -pad : pad));
    defs += fadeMask('mb', idxAtS(AS, sTail - (ov.fadeBefore ?? 4)), iBodyEnd - 2);
    L.body = { defs, body: `<g mask="url(#mb)">${body}</g>` };
  }
  // --- tail
  {
    const arr = PARTS.tailTube, sA = AS[iTailStart].s - 10, sB = AX.total + 10;
    const ax = axisLayer('tail', arr, sA, sB, pal);
    const box = bboxOf([arr]).map((v, i) => v + (i < 2 ? -pad : pad));
    L.tail = { defs: ax.defs, body: ax.body };
  }
  // --- eyes & lids
  L.eyes = { defs: '', body: EYES.slice().reverse().map((e) => eyeSVG(e, pal)).join('') };
  L.lids = { defs: '', body: EYES.slice().reverse().map((e) => lidSVG(e, pal)).join('') };
  L.shadow = shadowLayer(pal);
  return L;
}

// ---------------------------------------------------------------- shadow & wet stone
function shadowLayer(pal) {
  const G = SPEC.ground, r = rng(SPEC.seed + 3);
  // 不規則的石面
  const Q = [];
  for (let k = 0; k < 36; k++) {
    const a = k / 36 * 2 * PI, j = 1 + 0.08 * (vnoise(k * 0.7, 1, 5) - 0.5) * 2;
    Q.push([G.cx + Math.cos(a) * G.rx * j, G.cy + Math.sin(a) * G.ry * j]);
  }
  const stoneD = closedPath(Q);
  const sil = SIL_PATHS.map((d) => `<path d="${d}"/>`).join('');
  const [ox, oy] = G.shadowOffset;
  const sh = pal.shadow;
  const shc = toHex(sh);
  let drops = '';
  for (const [x, y, rr] of G.drops) {
    drops += `<ellipse cx="${x + 1}" cy="${y + rr * 0.5}" rx="${f1(rr * 1.1)}" ry="${f1(rr * 0.6)}" fill="url(#shd)" opacity=".5"/><ellipse cx="${x}" cy="${y}" rx="${rr}" ry="${f1(rr * 0.75)}" fill="#fff" opacity=".1"/><ellipse cx="${f1(x - rr * 0.35)}" cy="${f1(y - rr * 0.3)}" rx="${f1(rr * 0.32)}" ry="${f1(rr * 0.22)}" fill="#fff" opacity=".9"/>`;
  }
  const defs = `
<filter id="stone" filterUnits="userSpaceOnUse" x="0" y="0" width="${VW}" height="${VH}" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency="0.012 0.03" numOctaves="4" seed="9" result="n1"/>
<feColorMatrix in="n1" values="0.45 0 0 0 0.17 0.42 0 0 0 0.15 0.38 0 0 0 0.13 0 0 0 0 1" result="col"/>
<feTurbulence type="fractalNoise" baseFrequency="0.11 0.2" numOctaves="3" seed="21" result="n2"/>
<feDiffuseLighting in="n2" surfaceScale="1.1" diffuseConstant="1.25" lighting-color="#fff2dc" result="dl"><feDistantLight azimuth="225" elevation="50"/></feDiffuseLighting>
<feComposite in="col" in2="dl" operator="arithmetic" k1="1.15" result="lit"/>
<feComposite in="lit" in2="SourceGraphic" operator="arithmetic" k1="2.4" result="tint"/>
<feComposite in="tint" in2="SourceAlpha" operator="in"/>
</filter>
<radialGradient id="gfadeG" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff"/><stop offset=".62" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<mask id="gfade" maskUnits="userSpaceOnUse" x="0" y="0" width="${VW}" height="${VH}"><path d="${stoneD}" fill="url(#gfadeG)" filter="url(#b6)"/></mask>
<radialGradient id="sheen" cx=".3" cy=".3" r=".5"><stop offset="0" stop-color="#ffd98e" stop-opacity=".5"/><stop offset=".5" stop-color="#e8b060" stop-opacity=".14"/><stop offset="1" stop-color="#e8b060" stop-opacity="0"/></radialGradient>
<radialGradient id="pud" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#14110e" stop-opacity=".55"/><stop offset=".8" stop-color="#14110e" stop-opacity=".4"/><stop offset="1" stop-color="#14110e" stop-opacity="0"/></radialGradient>
<radialGradient id="pudG" cx=".42" cy=".5" r=".5"><stop offset="0" stop-color="#f7e2a2" stop-opacity=".9"/><stop offset=".35" stop-color="#d9a443" stop-opacity=".65"/><stop offset=".7" stop-color="#8a5418" stop-opacity=".3"/><stop offset="1" stop-color="#8a5418" stop-opacity="0"/></radialGradient>
<radialGradient id="wetG" cx=".5" cy=".42" r=".5"><stop offset="0" stop-color="#000" stop-opacity=".32"/><stop offset=".7" stop-color="#000" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<filter id="b14" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="14"/></filter>
<filter id="b9" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="8"/></filter>
<g id="silAll">${sil}</g>`;
  const col = toHex(G.color);
  // 石面上的砂粒（向量）：暗點＋左上錯開的亮點，濾鏡只留很淡的底紋
  let grit = '';
  {
    const bag = dotBag(), gr = rng(SPEC.seed + 99);
    for (let k = 0; k < (G.grit ?? 900); k++) {
      const a = gr() * 2 * PI, rr = Math.sqrt(gr()) * 0.95, x = G.cx + Math.cos(a) * G.rx * rr, y = G.cy + Math.sin(a) * G.ry * rr;
      const w = gr() < 0.75 ? 'a' : 'b';
      bag.add('d' + w, x + 0.5, y + 0.6); if (gr() < 0.6) bag.add('l' + w, x - 0.4, y - 0.5);
    }
    const W = { a: 1.5, b: 2.6 };
    grit = `<g fill="none" stroke-linecap="round">` + bag.out((k, d) => k[0] === 'd'
      ? `<path d="${d}" stroke="#000" stroke-opacity=".35" stroke-width="${W[k[1]]}"/>`
      : `<path d="${d}" stroke="#fff0d4" stroke-opacity=".28" stroke-width="${f1(W[k[1]] * 0.6)}"/>`) + `</g>`;
  }
  // 倒影感：身體下緣貼地處，濕石面反出一兩道斷續的暖光
  let sheenLines = '';
  {
    const parts = [PARTS.fullTube, ...nearLimbs.map((l) => l.armS)];
    for (const arr of parts) {
      const P = []; const W = [];
      for (const q of thin(arr, 3)) { if (q.cap || q.R < 8) continue; const p = pointAt(q, 1); P.push([p[0], p[1] + 7]); }
      let run = [];
      const flush = () => { if (run.length > 4) sheenLines += `<path d="${ribbon(run, run.map((_, j) => 2.4 * Math.sin(PI * (j + 0.5) / run.length)))}"/>`; run = []; };
      P.forEach((p, j) => { if (vnoise(j / 5, 3, 9) > 0.45) run.push(p); else flush(); });
      flush();
    }
    sheenLines = `<g fill="#f0cf86" opacity=".35" filter="url(#b3)">${sheenLines}</g>`;
  }
  let puddle = '';
  if (G.puddle) {
    const [px, py, prx, pry] = G.puddle;
    // 水窪：暗的水面＋一道熔金的倒影（漸層，向量）＋倒影裡碎成幾段的亮紋
    const pr = rng(5150); let rip = '';
    for (let k = 0; k < 14; k++) {
      const t = (k + pr()) / 14, yy = py - pry * 0.18 + (pr() - 0.5) * pry * 0.35, half = prx * 0.62 * Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.5) * 2, 2)));
      const x0 = px - prx * 0.12 - half + pr() * half, len = 3 + pr() * 12;
      rip += `M${f1(x0)} ${f1(yy)}h${f1(len)}`;
    }
    puddle = `<ellipse cx="${px}" cy="${py}" rx="${prx}" ry="${pry}" fill="url(#pud)"/>`
      + `<ellipse cx="${f1(px - prx * 0.12)}" cy="${f1(py - pry * 0.18)}" rx="${f1(prx * 0.62)}" ry="${f1(pry * 0.24)}" fill="url(#pudG)" opacity=".75"/>`
      + `<path d="${rip}" fill="none" stroke="#fff3cc" stroke-opacity=".7" stroke-width="1.2" stroke-linecap="round"/>`
      + `<path d="M${f1(px - prx * 0.85)} ${f1(py - pry * 0.5)}Q${px} ${f1(py - pry * 1.15)} ${f1(px + prx * 0.85)} ${f1(py - pry * 0.5)}" fill="none" stroke="#f3d68e" stroke-opacity=".45" stroke-width="1" stroke-linecap="round"/>`;
  }
  const body = `<g opacity="${G.opacity}" mask="url(#gfade)">
<path d="${stoneD}" fill="${col}" filter="url(#stone)"/>
${grit}
<ellipse cx="${G.cx}" cy="${G.cy - 10}" rx="${G.rx * 0.82}" ry="${G.ry * 0.78}" fill="url(#wetG)"/>
<ellipse cx="${G.cx - 60}" cy="${G.cy - 50}" rx="${G.rx * 0.9}" ry="${G.ry * 0.85}" fill="url(#sheen)"/>
${puddle}
${sheenLines}
${drops}
</g>
<g transform="translate(${ox} ${oy})" opacity=".5" filter="url(#b14)" fill="${shc}"><use href="#silAll"/></g>
<g transform="translate(3 8)" opacity=".62" filter="url(#b3)" fill="#000"><use href="#silAll"/></g>`;
  return { defs, body };
}

// ---------------------------------------------------------------- SVG wrap
const svg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VW} ${VH}" width="${VW}" height="${VH}">${inner}</svg>\n`;
function layerSVG(L, pal) { return svg(`<defs>${COMMON_DEFS(pal)}${L.defs}</defs>${L.body}`); }
function compositeSVG(Ls, pal, order) {
  const defs = order.map((k) => Ls[k].defs).join('');
  return svg(`<defs>${COMMON_DEFS(pal)}${defs}</defs>${order.map((k) => `<g>${Ls[k].body}</g>`).join('')}`);
}

// ---------------------------------------------------------------- silhouette
function silhouetteSVG() {
  return svg(`<g fill="#000">${SIL_PATHS.map((d) => `<path d="${d}"/>`).join('')}${EYES.map((e) => eyeEllipse(e, 1.05)).join('')}</g>`);
}

// ---------------------------------------------------------------- 線稿共用：遮擋與畫的順序
// 由後往前排：遠側肢（先指後臂）→ 軀幹 → 近側肢（先指後臂）。畫每一件時，把在它前面的外形挖掉。
function lineStack() {
  const limbT = (l) => [...l.digits.map((d) => ({ arr: d, part: 'limb' })), { arr: l.armS, part: 'limb' }];
  return [...farLimbs.flatMap(limbT), { arr: PARTS.fullTube, part: 'axis' }, ...nearLimbs.flatMap(limbT)];
}
function occlude(stack, draw, pre) {
  let defs = stack.map((t, i) => `<path id="${pre}o${i}" d="${outline(t.arr, 0.7)}"/>`).join('');
  let s = '';
  for (let i = 0; i < stack.length; i++) {
    const front = stack.map((_, j) => j).filter((j) => j > i);
    const body = draw(stack[i], i);
    if (!front.length) { s += body; continue; }
    defs += `<mask id="${pre}m${i}" maskUnits="userSpaceOnUse" x="0" y="0" width="${VW}" height="${VH}"><rect width="${VW}" height="${VH}" fill="#fff"/>${front.map((j) => `<use href="#${pre}o${j}" fill="#000"/>`).join('')}</mask>`;
    s += `<g mask="url(#${pre}m${i})">${body}</g>`;
  }
  return { defs, body: s };
}

// ---------------------------------------------------------------- sketch（鉛筆速寫：輪廓＋鬆的排線，沒有顏色）
function sketchSVG() {
  const r = rng(SPEC.seed + 11);
  const jit = (P, a) => { const o1 = (r() - 0.5) * a, o2 = (r() - 0.5) * a; return P.map((p, i) => [p[0] + o1 + Math.sin(i * 0.7 + o2) * a * 0.3, p[1] + o2 + Math.cos(i * 0.5 + o1) * a * 0.3]); };
  const ang = 58 * D2R, dx = Math.cos(ang), dy = Math.sin(ang);
  const hatchFor = (arr, sg0) => {
    const P = arr.flatMap((q) => [pointAt(q, sg0), pointAt(q, 1)]);
    const x0 = Math.min(...P.map((p) => p[0])), x1 = Math.max(...P.map((p) => p[0])), y0 = Math.min(...P.map((p) => p[1])), y1 = Math.max(...P.map((p) => p[1]));
    let h = '';
    for (let c = -(y1 - y0) - 40; c < x1 - x0 + 40; c += 6 + r() * 1.5) {
      let t = 0; const L = (y1 - y0 + 60) / dy;
      while (t < L) {
        const len = 8 + r() * 30, gap = 3 + r() * 16;
        const ax = x0 + c + dx * t, ay = y0 - 30 + dy * t;
        h += `M${f1(ax)} ${f1(ay)}L${f1(ax + dx * len + (r() - 0.5) * 1.4)} ${f1(ay + dy * len)}`;
        t += len + gap;
      }
    }
    return h;
  };
  const stack = lineStack();
  const oc = occlude(stack, (tb, i) => {
    const A = thin(tb.arr, 2);
    const top = A.map((q) => pointAt(q, 0)), bot = A.map((q) => pointAt(q, 1));
    const shadeD = polyD(A.map((q) => pointAt(q, 0.52)).concat(A.map((q) => pointAt(q, 1, 1)).reverse()));
    const cid = `skc${i}`;
    const hatch = bboxOf([tb.arr]).slice(2).some((v, k) => false) || tb.arr.length < 30 ? '' : `<clipPath id="${cid}"><path d="${shadeD}"/></clipPath><g clip-path="url(#${cid})"><path d="${hatchFor(tb.arr, 0.52)}" stroke-width=".85" opacity=".42"/></g>`;
    return hatch
      + `<g stroke-width="1.35" opacity=".8"><path d="${openPath(jit(top, 1.1))}"/><path d="${openPath(jit(top, 2.2))}" opacity=".45"/></g>`
      + `<g stroke-width="1.9" opacity=".85"><path d="${openPath(jit(bot, 1.1))}"/><path d="${openPath(jit(bot, 2.4))}" opacity=".5"/></g>`;
  }, 'sk');
  // 赤紋、嘴、腺體、眼睛的輕線
  let detail = '';
  for (const st of STRIPES) for (const [a, b] of st.segs) {
    const i0 = idxAtS(AS, a), i1 = idxAtS(AS, b); if (i1 - i0 < 3) continue;
    const E1 = [], E2 = [];
    for (let i = i0; i <= i1; i += 2) { const q = AS[i], c = st.th(q.s), w = st.hw(q.s) * Math.pow(Math.sin(PI * clamp((i - i0 + 0.5) / (i1 - i0 + 1))), 0.4); E1.push(pointAt(q, clamp(sigmaOf(q, c - w)))); E2.push(pointAt(q, clamp(sigmaOf(q, c + w)))); }
    detail += `<path d="${closedPath(jit(E1.concat(E2.reverse()), 0.8))}"/>`;
  }
  const m = SPEC.mouth; const Pm = [];
  for (let i = idxAtX(AS, m.from); i <= idxAtX(AS, m.to); i += 3) { const q = AS[i], t = (q.x - m.from) / (m.to - m.from); const p = pointAt(q, clamp(sigmaOf(q, lerp(m.theta0, m.theta1, t) * D2R))); p[1] += m.drop * smooth(0.75, 1, t); Pm.push(p); }
  detail += `<path d="${openPath(Pm)}" stroke-width="1.5" opacity="1"/>`;
  for (const gl of SPEC.glands) {
    const q = AS[idxAtX(AS, gl.x)], Q = [];
    for (let k = 0; k < 20; k++) { const a = k / 20 * 2 * PI, s = q.s + Math.cos(a) * gl.len / 2, th = (gl.theta + Math.sin(a) * gl.half) * D2R; const qq = AS[idxAtS(AS, s)]; Q.push(pointAt(qq, clamp(sigmaOf(qq, th), 0.01, 0.99))); }
    detail += `<path d="${closedPath(jit(Q, 1))}" opacity=".6"/>`;
  }
  let eyes = '';
  for (const e of EYES) {
    const lidY = -e.r * (1 - 2 * (e.lid ?? 0.2));
    eyes += `<g transform="translate(${f1(e.c[0])} ${f1(e.c[1])}) rotate(${f1(e.ang + 180)}) scale(1 ${e.squash})"><circle r="${e.r}" stroke-width="1.6"/><circle r="${f1(e.r * 1.35)}" stroke-width=".7" opacity=".35"/><path d="M${f1(-e.r)} ${f1(lidY)}Q0 ${f1(lidY + e.r * 0.3)} ${f1(e.r)} ${f1(lidY)}" stroke-width="1.2"/><path d="M${f1(-e.r * 0.5)} 0Q0 ${f1(-e.r * 0.3)} ${f1(e.r * 0.5)} 0Q0 ${f1(e.r * 0.3)} ${f1(-e.r * 0.5)} 0Z" fill="#2a2a2e" fill-opacity=".8"/><circle cx="${f1(-e.r * 0.4)}" cy="${f1(-e.r * 0.35)}" r="${f1(e.r * 0.15)}" fill="#efe6d2" stroke="none" opacity=".9"/></g>`;
  }
  // 構圖輔助線：軸線與幾個橫截面
  let cons = `<path d="${openPath(thin(AS, 6).map((q) => [q.x, q.y]))}" stroke-dasharray="14 9"/>`;
  for (const x of [290, 470, 600, 700]) {
    const q = AS[idxAtX(AS, x)];
    cons += `<ellipse cx="${f1(q.x)}" cy="${f1(q.y)}" rx="${f1(q.R * 0.42)}" ry="${f1(q.R)}" transform="rotate(${f1(Math.atan2(q.ty, q.tx) / D2R)} ${f1(q.x)} ${f1(q.y)})"/>`;
  }
  // 地上的陰影：幾筆短橫線，靠近身體密
  let ground = '';
  for (let k = 0; k < 30; k++) {
    const y = 470 + k * 6 + r() * 3, spread = 1 - k / 30;
    let x = 330 + k * 9 + r() * 40;
    const end = 900 - k * 5 - r() * 60;
    while (x < end) { const len = 12 + r() * 40 * spread + 8; ground += `M${f1(x)} ${f1(y)}L${f1(Math.min(end, x + len))} ${f1(y + (r() - 0.5) * 2)}`; x += len + 4 + r() * 18; }
  }
  const sil = SIL_PATHS.map((d) => `<path d="${d}" fill="#000"/>`).join('');
  const defs = `<defs>
<mask id="sknot" maskUnits="userSpaceOnUse" x="0" y="0" width="${VW}" height="${VH}"><rect width="${VW}" height="${VH}" fill="#fff"/>${sil}</mask>${oc.defs}</defs>`;
  return svg(`${defs}<g fill="none" stroke="#2b2b30" stroke-linecap="round" stroke-dasharray="11 1.4 5 1.1 17 1.8 3 1 8 1.3">
<g stroke-width=".7" opacity=".2">${cons}</g>
<g mask="url(#sknot)"><path d="${ground}" stroke-width=".9" opacity=".3"/></g>
${oc.body}
<g stroke-width=".9" opacity=".5">${detail}</g>${eyes}</g>`);
}

// ---------------------------------------------------------------- engraving（銅版：墨線、沒有顏色）
function engravingSVG() {
  const r = rng(SPEC.seed + 21);
  const Le = nrm([-0.5, 0.72, 0.45]);
  const tone = (q, sg, part) => {
    const th = thetaOf(q, sg), N = normal3(q, th);
    const d = Math.max(0, dot(N, Le));
    let t = 0.46 + 0.54 * (1 - Math.pow(d, 0.85));
    const { Kp } = kproj(q), R = sub(mul(N, 2 * dot(N, V)), V);
    t *= 1 - 0.9 * Math.pow(Math.max(0, dot(R, Kp)), 16);
    if (part === 'axis') t *= 1 - 0.72 * stripeCover(q.s, th, 1.05);
    return clamp(t);
  };
  const W = (t) => 0.12 + 2.1 * Math.pow(t, 1.35);
  const stack = lineStack();
  const oc = occlude(stack, (tb) => {
    const { arr, part } = tb; const gap = part === 'axis' ? 4.4 : 3;
    let cross = '', along = '';
    let acc = gap;
    for (let i = 1; i < arr.length; i++) {
      acc += Math.hypot(arr[i].x - arr[i - 1].x, arr[i].y - arr[i - 1].y);
      if (acc < gap) continue; acc = 0;
      const q = arr[i]; if (q.R < 1.2) continue;
      const P = [], Wd = [];
      for (let k = 0; k <= 12; k++) { const sg = k / 12; P.push(pointAt(q, sg)); Wd.push(W(tone(q, sg, part))); }
      let run = [], rw = [];
      const flush = () => { if (run.length >= 2) { const n = run.length; cross += ribbon(run, rw.map((w, k) => w * Math.min(1, Math.sin(PI * (k + 0.5) / n) * 2.4))); } run = []; rw = []; };
      for (let k = 0; k < P.length; k++) { if (Wd[k] < 0.3) flush(); else { run.push(P[k]); rw.push(Wd[k]); } }
      flush();
    }
    // 暗處第二層：順著身體走的線
    for (let k = 1; k < 10; k++) {
      const sg = k / 10, P = [], Wd = [];
      for (let i = 0; i < arr.length; i += 3) { const q = arr[i]; P.push(pointAt(q, sg)); const t = tone(q, sg, part); Wd.push(t > 0.7 ? 0.15 + 1.1 * (t - 0.7) / 0.3 : 0); }
      let run = [], rw = [];
      const flush = () => { if (run.length >= 3) { const n = run.length; along += ribbon(run, rw.map((w, j) => w * Math.min(1, Math.sin(PI * (j + 0.5) / n) * 2))); } run = []; rw = []; };
      for (let i = 0; i < P.length; i++) { if (Wd[i] < 0.22) flush(); else { run.push(P[i]); rw.push(Wd[i]); } }
      flush();
    }
    const A = thin(arr, 2), n = A.length;
    const top = A.map((q) => pointAt(q, 0)), bot = A.map((q) => pointAt(q, 1));
    const contour = ribbon(top, top.map((_, k) => 0.45 + 0.6 * Math.sin(PI * (k + 0.5) / n))) + ribbon(bot, bot.map((_, k) => 0.9 + 1.5 * Math.sin(PI * (k + 0.5) / n)));
    return `<path d="${cross}${along}${contour}"/>`;
  }, 'en');
  // 赤紋：細輪廓＋裡面兩三條細線（顏色淡的地方線就少）
  let stripes = '';
  for (const st of STRIPES) for (const [a, b] of st.segs) {
    const i0 = idxAtS(AS, a), i1 = idxAtS(AS, b); if (i1 - i0 < 3) continue;
    const E1 = [], E2 = [], M1 = [];
    for (let i = i0; i <= i1; i += 2) {
      const q = AS[i], c = st.th(q.s), w = st.hw(q.s) * Math.pow(Math.sin(PI * clamp((i - i0 + 0.5) / (i1 - i0 + 1))), 0.4);
      E1.push(pointAt(q, clamp(sigmaOf(q, c - w)))); E2.push(pointAt(q, clamp(sigmaOf(q, c + w)))); M1.push(pointAt(q, clamp(sigmaOf(q, c + w * 0.4))));
    }
    const n = E1.length, tw = (k, a) => a * Math.sin(PI * (k + 0.5) / n);
    stripes += ribbon(E1, E1.map((_, k) => tw(k, 0.7))) + ribbon(E2, E2.map((_, k) => tw(k, 0.9))) + ribbon(M1, M1.map((_, k) => tw(k, 0.45)));
  }
  // 疣粒點刻
  let dots = '';
  for (const w of WARTS) { const q = AS[w.i]; const t = tone(q, w.sg, 'axis'); if (t > 0.8 || t < 0.08) continue; dots += `<circle cx="${f0(w.p[0])}" cy="${f0(w.p[1])}" r="${f1(0.4 + w.r * 0.2)}"/>`; }
  // 眼睛
  let eyes = '';
  for (const e of EYES) {
    let rays = '';
    for (let k = 0; k < 40; k++) { const a = k / 40 * 2 * PI; if (Math.cos(a + 0.9) > 0.75) continue; rays += `M${f1(Math.cos(a) * e.r * 0.32)} ${f1(Math.sin(a) * e.r * 0.32)}L${f1(Math.cos(a) * e.r * 0.86)} ${f1(Math.sin(a) * e.r * 0.86)}`; }
    const lidY = -e.r * (1 - 2 * (e.lid ?? 0.2));
    eyes += `<g transform="translate(${f1(e.c[0])} ${f1(e.c[1])}) rotate(${f1(e.ang + 180)}) scale(1 ${e.squash})"><circle r="${f1(e.r * 1.05)}" fill="#fff" fill-opacity="0" stroke="#15110d" stroke-width="1.8"/><path d="${rays}" stroke="#15110d" stroke-width=".55"/><path d="M${f1(-e.r * 0.52)} 0Q0 ${f1(-e.r * 0.3)} ${f1(e.r * 0.52)} 0Q0 ${f1(e.r * 0.32)} ${f1(-e.r * 0.52)} 0Z" fill="#15110d"/><path d="M${f1(-e.r)} ${f1(lidY)}Q0 ${f1(lidY + e.r * 0.32)} ${f1(e.r)} ${f1(lidY)}" fill="none" stroke="#15110d" stroke-width="1.4"/><circle cx="${f1(-e.r * 0.4)}" cy="${f1(-e.r * 0.4)}" r="${f1(e.r * 0.17)}" fill="#fff"/></g>`;
  }
  // 地上的陰影：一組平行橫線，夾在「往右下拖開的剪影」裡，再挖掉身體
  let ground = '';
  for (let y = 380; y < 720; y += 3.4) {
    let x = 180 + r() * 10;
    while (x < 1040) { const len = 30 + r() * 140; ground += `M${f1(x)} ${f1(y)}L${f1(x + len)} ${f1(y + (r() - 0.5) * 0.6)}`; x += len + 2 + r() * 6; }
  }
  const [ox, oy] = SPEC.ground.shadowOffset;
  const shClip = [0.35, 0.6, 0.85, 1.1, 1.35].map((k) => SIL_PATHS.map((d) => `<path transform="translate(${f1(ox * k)} ${f1(oy * k)})" d="${d}"/>`).join('')).join('');
  const defs = `<defs><clipPath id="gsh">${shClip}</clipPath>
<mask id="gnot" maskUnits="userSpaceOnUse" x="0" y="0" width="${VW}" height="${VH}"><rect width="${VW}" height="${VH}" fill="#fff"/>${SIL_PATHS.map((d) => `<path d="${d}" fill="#000"/>`).join('')}</mask>${oc.defs}</defs>`;
  return svg(`${defs}<g mask="url(#gnot)"><g clip-path="url(#gsh)"><path d="${ground}" fill="none" stroke="#15110d" stroke-width=".6"/></g></g><g fill="#15110d">${oc.body}<path d="${stripes}"/>${dots}</g>${eyes}`);
}

// ---------------------------------------------------------------- write
function write(name, content) { fs.writeFileSync(path.join(OUT, name), content); return Buffer.byteLength(content); }
const bytes = {}, gz = {};
const files = {};
const pal0 = SPEC.palettes.plate;
const L0 = buildLayers(pal0);
for (const k of ['shadow', 'tail', 'body', 'head', 'eyes', 'lids']) files[`${k}.svg`] = layerSVG(L0[k], pal0);
files['plate.svg'] = compositeSVG(L0, pal0, ['shadow', 'tail', 'body', 'head', 'eyes']);
for (const [nm, key] of [['shiny-moon.svg', 'moon'], ['shiny-gold.svg', 'gold'], ['shiny-blue.svg', 'blue']]) {
  const pal = SPEC.palettes[key]; const L = buildLayers(pal);
  files[nm] = compositeSVG(L, pal, ['shadow', 'tail', 'body', 'head', 'eyes']);
}
files['silhouette.svg'] = silhouetteSVG();
files['sketch.svg'] = sketchSVG();
files['engraving.svg'] = engravingSVG();
for (const [nm, c] of Object.entries(files)) { bytes[nm] = write(nm, c); gz[nm] = zlib.gzipSync(Buffer.from(c), { level: 9 }).length; }
const manifest = {
  viewBox: [VW, VH],
  pivots: SPEC.pivots,
  eye: EYES[0].c.map((v) => Math.round(v * 10) / 10),
  bbox: CREATURE_BBOX,
  derived: SPEC.derived || {
    silhouette: '同一原稿', plate: '同一原稿', 'shiny-moon': '同一原稿', 'shiny-gold': '同一原稿', 'shiny-blue': '同一原稿',
    sketch: '同一原稿', engraving: '同一原稿',
  },
  layers: { order: ['shadow', 'tail', 'body', 'head', 'eyes', 'lids'], moving: { tail: 'tail', body: null, head: 'head', eyes: 'head', lids: 'head' }, lidsHidden: true },
  bytes,
  gzip9: gz,
};
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1) + '\n');
console.log(JSON.stringify({ out: OUT, bytes, gz, warts: WARTS.length, stripes: STRIPES.map((s) => s.segs.length) }, null, 0));

