// 小小的巢（三、7 禽二 kuckuck 線專屬的道具；照 perch.mjs 前例自成一層：不投影、不進剪影、不進適配畫框、#gold 不錘成金屬）。
// 種類表 kuckuck1：「身形比旁邊的小鳥大上一倍，還硬擠在小小的巢裡」。巢是一只草莖編的淺杯：
//   後緣（rimBack）一段弧畫在雛鳥後面（layer nestBack）；前壁由上到下幾圈越收越小的箍（band）疊成碗，畫在雛鳥身體前面（layer nest），
//   每一圈上再用細節墨線刻斜斜交錯的草莖（受光處挑白），杯緣外翹出幾根散草。
// 原稿：{ "use":"kuckuck_nest", "c":[X, Y], "dy":0, "r":120, "h":90, "thick":15, "bands":2, "strands":2, "seed":5, "straws":10, "twigs":6, "fibers":64,
//         "fill":"nest", "alpha":"nestA", "lift":"straw", "layer":"nest", "backLayer":"nestBack", "before":"head", "backBefore":"tail" }
//   c：杯緣那一圈的圓心（畫面座標，適配畫框之前，跟 spine 同一套）；dy：往遠處挪（世界）。r：杯緣半徑；h：杯深；thick：杯緣草把的粗（半徑）。
//   bands：杯緣以下再疊幾圈；taper：最底那圈比杯緣收小多少（0.42）；fat：各圈的高（0.75，大一點圈與圈之間的溝淺）；
//   strands：杯緣（前半）由幾股草把纏成（1＝一根光滑的管；2～3 股各自起伏，比較像編的，但一股約多 40 KB）；
//   straws：杯緣外翹的散草根數；twigs：斜插在前壁上的細枝根數（5）；fibers：每圈刻幾根草莖（後緣 0.4 倍、杯緣每股 0.7／strands 倍）。
//   巢不進適配畫框：view.fit 要留位置給它。回 pivots.nest＝杯緣圓心。
import { screenPt } from './feather.mjs';

export default function kuckuckNest(ctx, spec) {
  const { Tube, add, sub, mul, norm, dot, cross, swell, clamp, rng, hash, LGT, P2 } = ctx;
  const { sin, cos, PI, max, min, abs } = Math;
  const R0 = spec.r ?? 120, H = spec.h ?? 90, th = spec.thick ?? 15, nb = spec.bands ?? 3, rnd = rng(spec.seed ?? 5);
  const nFib = spec.fibers ?? 34;
  ctx.kind('nest', {
    hatch: {
      ring: { h: 5.6, W: 1.1, g: (s) => swell(s.D, 0.35, 0.92) },
      long: { h: 6.4, W: 0.9, c: 0.12, g: (s) => swell(s.D, 0.55, 0.95, 1) },
    },
    outw: [0.6, 2.4], stipple: 3.4, blur: 1.2, glow: false, gilt: false, fill: spec.fill || 'nest', alpha: spec.alpha || 'nestA', wet: 0, hammer: false,
    details: fibers, sketchDetails: true,
  });
  ctx.kind('nestStraw', {
    hatch: { ring: { h: 2.6, W: 0.8, g: (s) => swell(s.D, 0.3, 0.9) } },
    outw: [0.4, 1.3], stipple: 99, blur: 0.6, glow: false, gilt: false, fill: spec.lift || 'straw', alpha: spec.alpha || 'nestA', wet: 0, hammer: false,
  });
  const C = screenPt(ctx, spec.c[0], spec.c[1], spec.dy || 0);
  // wob：[徑向起伏, 上下起伏, 圈數, 相位]——杯緣好幾股草把互相纏，每股各自起伏
  const ring = (r, z, a0, a1, n = 24, wob) => { const p = []; for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * PI / 180, w = wob ? sin(wob[2] * a + wob[3]) : 0;
    p.push(add(C, [(r + (wob ? wob[0] * w : 0)) * cos(a), (r + (wob ? wob[0] * w : 0)) * sin(a), z + (wob ? wob[1] * cos(wob[2] * a + wob[3] * 1.7) : 0)])); } return p; };
  const NS = spec.strands ?? 1, wobOf = (j) => (NS > 1 ? [th * 0.3, th * 0.38, 3 + j * 2, j * 2.1 + 0.4] : null), tS = NS > 1 ? th * 0.62 : th;
  // 方位角：0°＝畫面右，270°＝朝看的人（y 小＝近），90°＝遠
  const pass = { shadow: false, silhouette: false, rampIn: 2, rampOut: 2 };
  const units = [];
  const end = (a, b) => [[0, a * 0.7, b * 0.7], [0.05, a, b], [0.95, a, b], [1, a * 0.7, b * 0.7]];
  // 後緣
  { // 後緣：大半被雛鳥擋住，只露兩側，一股就好（略起伏）
    const back = new Tube({ name: 'nestRimBack', pts: ring(R0, 0, -8, 188, 36, NS > 1 ? [th * 0.2, th * 0.3, 4, 1.1] : null), frame: 'z', step: 1.2, prof: end(th * 1.05, th) });
    back.band = { r: R0, z: 0, a: th * 1.05, b: th, k: 10, back: true };
    units.push({ ...pass, name: 'nestRimBack', layer: spec.backLayer || 'nestBack', kind: 'nest', t: back, before: spec.backBefore ?? 'tail' });
  }
  // 前壁：由下往上（上面的箍壓住下面的）
  const front = [];
  for (let k = nb; k >= 0; k--) {
    const q = k / nb, r = R0 * (1 - (spec.taper ?? 0.42) * q ** 1.4), z = -H * 0.82 * q ** 0.9;
    const a = k === 0 ? th * 1.05 : th * 1.15, b = k === 0 ? th : H * 0.82 / nb * (spec.fat ?? 0.75);
    if (k === 0 && NS > 1) { for (let j = 0; j < NS; j++) {
      const t = new Tube({ name: `nestRim${j}`, pts: ring(r, z, 172, 368, 36, wobOf(j)), frame: 'z', step: 1.2, prof: end(tS * 1.05, tS) });
      t.band = { r, z, a: tS * 1.05, b: tS, k: 20 + j };
      front.push({ ...pass, name: `nestRim${j}`, layer: spec.layer || 'nest', kind: 'nest', t, before: spec.before ?? 'head' });
    } continue; }
    const t = new Tube({ name: `nestBand${k}`, pts: ring(r, z, 172, 368), frame: 'z', step: 1.2, prof: end(a, b) });
    t.band = { r, z, a, b, k };
    front.push({ ...pass, name: `nestBand${k}`, layer: spec.layer || 'nest', kind: 'nest', t, before: spec.before ?? 'head' });
  }
  // 散草：從杯緣往外翹出去
  for (let i = 0; i < (spec.straws ?? 7); i++) {
    const az = (190 + 160 * (i + 0.3 + 0.4 * rnd()) / (spec.straws ?? 7)) * PI / 180, zz = -H * (0.05 + 0.5 * rnd());
    const rr = R0 * (1 - 0.25 * (-zz / H));
    const p0 = add(C, [rr * cos(az) * 0.95, rr * sin(az) * 0.95, zz]);
    const out = [cos(az + (rnd() - 0.5) * 0.9), sin(az + (rnd() - 0.5) * 0.9), (rnd() - 0.35) * 0.9];
    const L = 40 + 50 * rnd();
    const p1 = add(p0, mul(out, L * 0.5)), p2 = add(add(p0, mul(out, L)), [0, 0, -L * 0.15 * rnd()]);
    const t = new Tube({ name: `nestStraw${i}`, pts: [p0, p1, p2], frame: 'z', step: 0.8, prof: [[0, 1.8, 1.8], [0.8, 1.4, 1.4], [1, 0.3, 0.3]] });
    front.push({ ...pass, name: `nestStraw${i}`, layer: spec.layer || 'nest', kind: 'nestStraw', t, before: spec.before ?? 'head' });
  }
  // 斜插在前壁上的幾根細枝（打破圓滑的杯形）
  for (let i = 0; i < (spec.twigs ?? 5); i++) {
    const a0 = (200 + 140 * (i + 0.2 + 0.6 * rnd()) / (spec.twigs ?? 5)) * PI / 180, da = (rnd() < 0.5 ? 1 : -1) * (0.45 + 0.35 * rnd());
    const z0 = -H * (0.05 + 0.25 * rnd()), z1 = -H * (0.45 + 0.35 * rnd()), pts = [];
    for (let j = 0; j <= 6; j++) { const q = j / 6, a = a0 + da * q, zz = z0 + (z1 - z0) * q, rr = R0 * (1 - 0.42 * (-zz / H / 0.82) ** 1.4) + th * 0.9;
      pts.push(add(C, [rr * cos(a), rr * sin(a), zz])); }
    const t = new Tube({ name: `nestTwig${i}`, pts, frame: 'z', step: 0.8, prof: [[0, 2.6, 2.6], [0.7, 2.2, 2.2], [1, 1.2, 1.2]] });
    front.push({ ...pass, name: `nestTwig${i}`, layer: spec.layer || 'nest', kind: 'nestStraw', t, before: spec.before ?? 'head' });
  }
  units.push(...front);
  return { units, pivots: { nest: C } };

  // 草莖：在每一圈箍的表面刻斜斜交錯的細線（只畫朝著看的人那面），受光處挑白
  function fibers(U) {
    const t = U.t, B = t.band; if (!B) return { strokes: [], dots: [], lifts: [], liftDots: [], gold: [] };
    const strokes = [], lifts = [];
    const n = B.back ? Math.round(nFib * 0.4) : B.k >= 20 ? Math.round(nFib * 0.7 / NS) : nFib;
    const V = ctx.V;
    for (let i = 0; i < n; i++) {
      const u0 = hash(B.k, i, 61) * t.L, du = (0.06 + 0.1 * hash(B.k, i, 62)) * t.L * (hash(B.k, i, 63) < 0.5 ? 1 : -1);
      const p0 = (hash(B.k, i, 64) - 0.5) * PI * 1.5, dp = (hash(B.k, i, 65) - 0.5) * PI * 1.1;
      const s = { p: [], w: [] }, lf = { p: [], w: [] }, m = 14;
      let any = false;
      for (let j = 0; j <= m; j++) {
        const q = j / m, u = clamp(u0 + du * q, 0, t.L), f = t.fr(u), ph = p0 + dp * q;
        const nrm = norm(add(mul(f.Lat, cos(ph)), mul(f.Up, sin(ph))));
        const P = add(f.C, add(mul(f.Lat, cos(ph) * f.a * 1.02), mul(f.Up, sin(ph) * f.b * 1.02)));
        const vis = dot(nrm, V) > 0.05;
        const lit = clamp(dot(nrm, LGT));
        const taper = sin(PI * q) ** 0.6;
        s.p.push(P2(P)); s.w.push(vis ? (0.6 + 1.3 * (1 - lit)) * taper : 0);
        lf.p.push(P2(P)); lf.w.push(vis && lit > 0.45 ? 1.1 * swell(lit, 0.45, 0.85) * taper : 0);
        if (vis) any = true;
      }
      if (any) { strokes.push(s); if (hash(B.k, i, 66) < 0.6) lifts.push(lf); }
    }
    return { strokes, dots: [], lifts, liftDots: [], gold: [] };
  }
}
