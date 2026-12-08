// 圓號蝸牛的殼（horn 這條線專屬，三、9 器二 12-08 寫）：一把盤成圓圈的自然圓號（莫札特那時候的 Waldhorn，沒有活塞）。
//   盤管＝借 schnecke 的 shell.mjs（對數螺線的管、自己切段，不改它）；外圈的管口接一段越張越大的喇叭（另一根管，cap:true 平切出口），
//   喇叭口裡墊一片暗色、口緣一圈描金的捲邊；殼頂最細那一圈的末端是吹嘴（一小截管＋小杯）；接頭各一道箍（ferrule）。
// 盤繞自我遮擋（核心缺口 C6）用擺法與次序繞：盤管平面正對看的人、圈與圈不相碰（cr 小），所以盤管自己不疊；
//   喇叭在盤管前面（朝看的人），所以次序是：盤管→吹嘴→喇叭→箍→口裡暗片→整圈口緣，都畫在身體前（layer，before body）；
//   身體從喇叭口出來：口緣朝看的人那段再畫一次在身體後（front 層）＝身體從口裡探出。
// 原稿：{ "use":"horn_shell",
//   "coil":{ shell.mjs 的參數：at, axis, turns, W, r, cr, ca, spire, phase, hand, order, lines, growth, hatchW, diag … },
//   "bell":{ len:150, r:80（口緣半徑）, dir:[x,y,z]（喇叭口朝哪，世界方向）, bend:0.5（從盤管切線轉到 dir 用多少長度）, flare:[[s,倍數]…]（管徑沿喇叭的倍數，1＝盤管末端管徑）,
//            mouth:"mouth"（口裡暗片的調色盤鍵）, rim:{ r:0.07（口緣捲邊粗＝口緣半徑的幾倍）, near:200（前半圈幾度）, fill:"rim" } },
//   "piece":{ len:26, r:4.5, cup:11, depth:12, dir?:[x,y,z] }（吹嘴：從最細那端往外，預設順著管的反方向）,
//   "ferrules":[{ at:"bell"|"piece"|數字（盤管弧長比例 0～1）, w:10, r:1.25（管徑的幾倍）}],
//   "layer":"shell"（盤管、吹嘴、喇叭、口裡、整圈口緣，畫在 body 前）, "front":"rim"（口緣前段，畫在 body 後）, fill／alpha（預設 shell／shellA） }
// 回 pivots.shell＝盤繞中心。
import shell from './shell.mjs';

export default function hornShell(ctx, spec) {
  const { Tube, add, sub, mul, dot, cross, norm, len, swell, V } = ctx;
  const { PI, sin, cos, max, min } = Math;
  const TAU = 2 * PI;
  const layer = spec.layer || 'shell', front = spec.front || 'rim';
  const fill = spec.fill || 'shell', alpha = spec.alpha || 'shellA';
  const C0 = spec.coil || {};
  const coil = shell(ctx, { ...C0, layer, fill, alpha, name: 'coil', lip: undefined, umbilicus: undefined, before: undefined, after: undefined });
  const segs = coil.units;
  const t = segs[0].t;
  const units = [], frontU = [];
  ctx.kind('hornRim', { hatch: { ring: { h: 2.6, W: spec.rimHatchW ?? 1.0, g: (s) => swell(s.D, 0.3, 0.92) } }, outw: [0.5, 2.0], stipple: 4, blur: 1, glow: true, gilt: true, fill: 'rim', alpha: 'rimA', wet: 1 }); // 口緣捲邊與箍
  units.push(...segs); // 盤管：shell 切好的段照原次序（最先畫）
  const brass = (nm, tt, extra = {}) => ({ name: nm, kind: 'shell', t: tt, fill, alpha, rampIn: 3, rampOut: 3, ...extra });

  // ---- 喇叭：從盤管外圈的管口接出去，沿 bezier 從盤管切線轉到 dir，管徑照 flare 張開
  const fE = t.fr(t.L - 0.01), r0 = (fE.a + fE.b) / 2;
  const B = spec.bell || {};
  let bell = null, mouthF = null; const mouthU = [];
  if (B) {
    const Lb = B.len ?? 150, dir = norm(B.dir || fE.T), bd = B.bend ?? 0.5;
    const P0 = fE.C, P1 = add(P0, mul(fE.T, Lb * bd)), P2 = add(P0, mul(add(mul(fE.T, bd), mul(dir, 1)), Lb * 0.55)), P3 = add(P0, add(mul(fE.T, Lb * bd * 0.5), mul(dir, Lb)));
    const bez = (q) => add(add(mul(P0, (1 - q) ** 3), mul(P1, 3 * q * (1 - q) ** 2)), add(mul(P2, 3 * q * q * (1 - q)), mul(P3, q ** 3)));
    const pts = []; for (let i = 0; i <= 12; i++) pts.push(bez(i / 12));
    const Rr = B.r ?? 80, fl = B.flare || [[0, 1], [0.35, 1.25], [0.6, 1.7], [0.78, 2.5], [0.9, 0.62 * Rr / r0], [0.97, 0.88 * Rr / r0], [1, Rr / r0]];
    const prof = fl.map(([s, k]) => [s, r0 * k, r0 * k]);
    bell = new Tube({ name: 'bell', pts, prof, frame: 'pt', step: 1, cap: true });
    units.push(brass('bell', bell, { layer }));
    mouthF = bell.fr(bell.L - 0.01);
    if (spec.debug) { const E = ctx.R.view.elev * PI / 180, sc = (p) => [p[0].toFixed(0), (900 - (p[1] * sin(E) + p[2] * cos(E))).toFixed(0), p[2].toFixed(0)];
      console.log('horn_shell 喇叭口中心（畫面 X,Y,z）', sc(mouthF.C).join(','), ' 口緣半徑', mouthF.a.toFixed(0), ' 朝向', mouthF.T.map((x) => x.toFixed(2)).join(','), ' 盤管外端', sc(fE.C).join(',')); }
    // 口裡暗片（看進喇叭裡的那一片暗，身體從這裡出來）
    if (B.mouth !== false) {
      const f = mouthF, n = 13, w = [], ra = f.a * 0.97;
      for (let i = 0; i < n; i++) { const q = i / (n - 1) * 2 - 1, h = Math.sqrt(Math.max(0, 1 - q * q)); w.push([(q + 1) / 2, ra * h, ra * h]); }
      mouthU.push(ctx.flat({ name: 'bellMouth', layer, pts: [add(f.C, mul(f.Up, -ra)), add(f.C, mul(f.T, 0.5)), add(f.C, mul(f.Up, ra))], w, normal: f.T,
        barbs: { side: 'none' }, rachis: 0, fill: B.mouth || 'mouth', alpha: B.mouthA, shadow: false, silhouette: false }));
    }
    // 口緣捲邊：整圈（back，在身體前）＋朝看的人那段（front，在身體後）
    if (B.rim !== false) {
      const RM = B.rim || {}, f = mouthF, rr = (RM.r ?? 0.07) * f.a;
      const rimPt = (th) => add(f.C, add(mul(f.Lat, (f.a + rr * 0.2) * sin(th)), mul(f.Up, (f.b + rr * 0.2) * cos(th))));
      const vp = sub(V, mul(f.T, dot(V, f.T))), th0 = Math.atan2(dot(f.Lat, vp), dot(f.Up, vp));
      const full = []; for (let i = 0; i <= 36; i++) full.push(rimPt(TAU * i / 36));
      const lt = new Tube({ name: 'bellRim', pts: full, prof: [[0, rr, rr], [1, rr, rr]], frame: 'pt', step: 0.8 });
      mouthU.push({ name: 'bellRim', layer, kind: 'hornRim', t: lt, fill: RM.fill || 'rim', alpha: RM.alpha || 'rimA', rampIn: 0, rampOut: 0, shadow: false });
      const span = (RM.near ?? 200) * PI / 180, near = [];
      for (let i = 0; i <= 24; i++) near.push(rimPt(th0 + span * (i / 24 - 0.5)));
      const nt = new Tube({ name: 'bellRimNear', pts: near, prof: [[0, rr * 0.3, rr * 0.3], [0.08, rr, rr], [0.92, rr, rr], [1, rr * 0.3, rr * 0.3]], frame: 'pt', step: 0.8 });
      frontU.push({ name: 'bellRimNear', layer: front, kind: 'hornRim', t: nt, fill: RM.fill || 'rim', alpha: RM.alpha || 'rimA', rampIn: 0, rampOut: 0, shadow: false, silhouette: false });
    }
  }


  // ---- 吹嘴：最細那端（盤繞中心附近）往外一小截管＋小杯
  const PC = spec.piece;
  if (PC) {
    const u0 = t.L * 0.02, f0 = t.fr(u0), d = norm(PC.dir || mul(f0.T, -1)), Lp = PC.len ?? 26, rp = PC.r ?? 4.5, cup = PC.cup ?? 11, dep = PC.depth ?? 12;
    const pts = [f0.C, add(f0.C, mul(d, Lp * 0.5)), add(f0.C, mul(d, Lp)), add(f0.C, mul(d, Lp + dep))];
    const tot = Lp + dep, sc = Lp / tot;
    const prof = [[0, rp * 0.9, rp * 0.9], [sc * 0.8, rp, rp], [sc, rp * 0.85, rp * 0.85], [sc + (1 - sc) * 0.45, cup * 0.7, cup * 0.7], [sc + (1 - sc) * 0.85, cup * 0.97, cup * 0.97], [1, cup, cup]];
    const pt = new Tube({ name: 'piece', pts, prof, frame: 'pt', step: 0.8, cap: true });
    units.push(brass('piece', pt, { layer }));
  }

  // ---- 箍：接頭一道略粗的短管（喇叭接盤管、吹嘴接盤管、盤管中段）
  for (const [i, FR] of (spec.ferrules || []).entries()) {
    let C, T, rad;
    if (FR.at === 'bell') { C = fE.C; T = fE.T; rad = r0; }
    else if (FR.at === 'piece') { const f = t.fr(t.L * 0.02); C = f.C; T = f.T; rad = max(f.a, (PC && PC.r) || 4.5); }
    else { const f = t.fr(t.L * FR.at); C = f.C; T = f.T; rad = (f.a + f.b) / 2; }
    const w = FR.w ?? 10, k = FR.r ?? 1.25;
    const ft = new Tube({ name: `ferrule${i}`, pts: [add(C, mul(T, -w / 2)), C, add(C, mul(T, w / 2))], prof: [[0, rad * k, rad * k], [1, rad * k, rad * k]], frame: 'pt', step: 0.5, cap: true });
    units.push({ name: `ferrule${i}`, layer, kind: 'hornRim', t: ft, fill: FR.fill || 'rim', alpha: FR.alpha || 'rimA', rampIn: 1, rampOut: 1 });
  }

  // ---- 喉（throat，三、9 器二 horn 12-08）：口裡看得到、沒被身體擋住的那片暗，畫在身體「後」（front 層），身體的尾端就藏進喇叭裡。
  //   在口緣平面上算：主幹表面在口面「前」（靠看的人）的點，沿看的方向投到口面，逐欄取最高＝身體上緣；
  //   喉＝口緣圓裡、身體上緣以上那塊。扁片只能是「一條直線上下各一寬」，所以照欄切成幾片，每片取一條上下都放得下的水平線。
  //   throat:{ fill:"mouth", alpha?, bins:72 }；要配 bell.mouth:false（口裡暗片不必再畫一次）
  const TH = spec.throat;
  if (TH && mouthF && ctx.m && ctx.m.main) {
    const f = mouthF, mt = ctx.m.main, a = f.a * 0.985, nb = TH.bins ?? 72, VT = dot(V, f.T);
    const xs = [...Array(nb + 1).keys()].map((i) => -a + 2 * a * i / nb);
    const top = xs.map((x) => Math.sqrt(Math.max(0, a * a - x * x))), low = top.map((y) => -y);
    for (let u = 0; u <= mt.L; u += 1.5) for (let k = 0; k < 48; k++) {
      const P = mt.S(u, TAU * k / 48), tt = dot(sub(P, f.C), f.T) / VT; if (tt <= 0) continue; // 在口面後的不擋
      const Q = sub(sub(P, f.C), mul(V, tt)), x = dot(Q, f.Lat), y = dot(Q, f.Up), bi = Math.round((x + a) / (2 * a) * nb);
      for (const b of [bi - 1, bi, bi + 1]) if (b >= 0 && b <= nb && y > low[b]) low[b] = Math.min(y, top[b] + 0.01);
    }
    const sg = dot(cross(f.T, f.Lat), f.Up) > 0 ? 1 : -1; // flat 的「左」＝cross(normal, 走向)
    const pieces = []; let cur = null;
    for (let i = 0; i <= nb; i++) {
      if (top[i] - low[i] < 0.5) { if (cur) pieces.push(cur); cur = null; continue; }
      if (cur && Math.max(cur.lo, low[i]) <= Math.min(cur.hi, top[i]) - 0.5) { cur.lo = Math.max(cur.lo, low[i]); cur.hi = Math.min(cur.hi, top[i]); cur.i1 = i; }
      else { if (cur) pieces.push(cur); cur = { i0: cur ? i - 1 : i, i1: i, lo: low[i], hi: top[i] }; }
    }
    if (cur) pieces.push(cur);
    for (const [pi, pc] of pieces.entries()) {
      if (pc.i1 <= pc.i0) continue;
      const u0 = (pc.lo + pc.hi) / 2, x0 = xs[pc.i0], x1 = xs[pc.i1], w = [];
      for (let i = pc.i0; i <= pc.i1; i++) { const up = Math.max(0, top[i] - u0), dn = Math.max(0, u0 - low[i]); w.push([(xs[i] - x0) / (x1 - x0), ...(sg > 0 ? [up, dn] : [dn, up])]); }
      const P = (x) => add(f.C, add(mul(f.Lat, x), mul(f.Up, u0)));
      frontU.unshift(ctx.flat({ name: `throat${pi}`, layer: front, pts: [P(x0), P((x0 + x1) / 2), P(x1)], w, normal: f.T, res: pc.i1 - pc.i0, step: 1,
        barbs: { side: 'none' }, rachis: 0, fill: TH.fill || 'mouth', alpha: TH.alpha, shadow: false, silhouette: false }));
    }
    if (spec.debug) console.log('horn_shell 喉：', pieces.length, '片', pieces.map((q) => `${q.i0}-${q.i1}`).join(' '));
  }

  // ---- 黏痕（trail）：爬過的地方亮亮的。畫面座標的地上點 [[X,Y]…]，貼地一條扁片，畫在最先
  const TR = spec.trail;
  if (TR) {
    const pts = TR.pts.map(([X, Y]) => ctx.fromScreen([X, Y, TR.z ?? 0.3]));
    units.unshift(ctx.flat({ name: 'trail', layer, pts, w: TR.w || [[0, 3], [0.2, 9], [0.8, 11], [1, 8]], normal: [0, 0, 1],
      barbs: { side: 'none' }, rachis: 0, fill: TR.fill || 'trail', alpha: TR.alpha || 'trailA', shadow: false, silhouette: false, wet: TR.wet ?? 1 }));
  }

  // ---- 腹足裙邊（foot）：貼地一圈比身體略寬的淺色扁片，從身體底下露出一道邊＝蝸牛的足。foot:{ s:[0.3,1], k:1.12, drop:0.92（貼在身體底下：截面中心往下 半高×belly×drop）, fill:"foot", alpha:"footA" }
  const FT = spec.foot;
  if (FT && ctx.m && ctx.m.main) {
    const mt = ctx.m.main, [s0, s1] = FT.s || [0.3, 1], n = 14, pts = [], w = [];
    for (let i = 0; i <= n; i++) { const q = mt.fr(mt.L * (s0 + (s1 - s0) * i / n)); pts.push([q.C[0], q.C[1], q.C[2] - q.b * (mt.belly ?? 1) * (FT.drop ?? 0.92)]); const r = q.a * (FT.k ?? 1.12) * (i === 0 ? 0.2 : 1); w.push([i / n, r]); }
    units.unshift(ctx.flat({ name: 'foot', layer, pts, w, normal: [0, 0, 1], barbs: FT.barbs || { side: 'none' }, rachis: 0, fill: FT.fill || 'foot', alpha: FT.alpha || 'footA', shadow: false, silhouette: false }));
  }

  units.push(...mouthU);
  for (const U of units) if (U.name !== 'trail' && U.name !== 'foot') U.before = 'body';
  if (spec.wet !== undefined) for (const U of [...units, ...frontU]) if (!U.flat) U.wet = spec.wet;
  return { units: [...units, ...frontU], pivots: coil.pivots };
}
