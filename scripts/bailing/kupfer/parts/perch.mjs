// 棲枝與抓枝的趾（三、7 試畫 nacht2 時寫；派工要「側立在一截細枝上」，喙／翅／羽三個模組放不下，另開這一檔）。
// 原稿：{ "use": "perch", "pts": [[X, Y, dy]…], "r": [[s, 半徑]…], "toes": {…}, "stub": {…}, "layer": "branch" }
//   pts：枝的中軸，寫畫面座標（適配畫框之前的，跟 spine 同一套）＋往遠處的深度 dy（世界單位；0＝跟生靈同一個平面）；
//   r：沿枝 0～1 的半徑；cut：左端是剪口（畫一片淺色斷面）；stub：{ at, len, dir:[dX,dY,ddy], r } 一根短側枝；
//   toes：{ front:[長…], hind:長, r:趾粗, wrap:前趾繞枝多少度, spread:前趾沿枝散開（世界）, fill?（預設 toe）, claw?（爪色鍵） }
//     趾從核心 limbs 那兩條腿的末端長出來：前趾往前、順著枝的近側繞下去；後趾往後、在枝的遠側（畫在枝下面，只露出枝上緣那一截）。
//   fill／alpha：枝色（預設 twig／twigA）；wood：斷面色（預設 wood）；layer：枝所在的層（預設 branch）；toeLayer：前趾的層（預設 body）。
//   原稿 parts 裡 perch 要寫在第一個（銅版、速寫照單元次序畫，枝才會在最底下）；before：枝插在哪個核心單元前（預設 tail）。
//   枝不進剪影、不進適配畫框（silhouette:false），所以枝要自己畫在畫框裡；趾進剪影。
import { screenPt, rot } from './feather.mjs';

export default function perch(ctx, spec) {
  const { m, Tube, add, sub, mul, norm, cross, dot, len, swell, hash, surfaceLine, K, V, Z } = ctx;
  ctx.kind('twig', {
    hatch: {
      ring: { h: 3.4, W: 1.45, g: (s) => swell(s.D, 0.24, 0.9) },
      long: { h: 4.6, W: 1.05, c: 0.1, g: (s) => swell(s.D, 0.5, 0.94, 1) },
    },
    outw: [0.7, 2.6], stipple: 3.2, blur: 1.4, glow: false, gilt: false, fill: 'twig', alpha: 'twigA', wet: 0,
    details: bark,
  });
  const layer = spec.layer || 'branch', toeLayer = spec.toeLayer || 'body', units = [];
  // 銅版、速寫是照單元次序一張畫完（不分層）：枝要排在最前面＝原稿 parts 裡 perch 寫第一個，枝的單元都 before 主幹尾段（預設 'tail'）
  const first = spec.before ?? 'tail';
  const pts = spec.pts.map(([X, Y, dy]) => screenPt(ctx, X, Y, dy || 0));
  const rp = spec.r || [[0, 10], [1, 7]];
  const br = new Tube({ name: 'twig', pts, frame: 'z', step: 1.2, prof: rp.map(([s, r]) => [s, r, r]) });
  units.push({ name: 'twig', layer, kind: 'twig', t: br, silhouette: false, shadow: false, rampIn: 2, rampOut: 2 });
  if (spec.stub) {
    const S = spec.stub, u = S.at * br.L, f = br.fr(u);
    const p0 = add(f.C, mul(f.Up, -f.b * 0.2)), se = V[2], ce = -V[1];
    const X0 = p0[0], Y0 = 900 - (p0[1] * se + p0[2] * ce), dy0 = p0[1] - m.main.C[0][1];
    const e2 = screenPt(ctx, X0 + S.dir[0], Y0 + S.dir[1], dy0 + (S.dir[2] || 0));
    const st = new Tube({ name: 'twigStub', pts: [p0, add(mul(p0, 0.5), mul(e2, 0.5)), e2], frame: 'z', step: 1, prof: [[0, S.r, S.r], [0.7, S.r * 0.8, S.r * 0.8], [0.93, S.r * 0.62, S.r * 0.62], [1, 0, 0]] });
    units.unshift({ name: 'twigStub', layer, kind: 'twig', t: st, silhouette: false, shadow: false, rampIn: 2, rampOut: 2 });
  }
  if (spec.cut) { // 剪口：枝左端一片淺色橢圓
    const f = br.fr(0.6), r = br.a[0] || rp[0][1];
    const ax = mul(f.T, -1), s1 = f.Up;
    const n = 9, ring = [];
    for (let i = 0; i < n; i++) { const q = i / (n - 1) * 2 - 1; ring.push([q, Math.sqrt(Math.max(0, 1 - q * q)) * r]); }
    units.push(ctx.flat({
      name: 'twigCut', layer, kind: 'flat', pts: [add(f.C, mul(s1, -r)), f.C, add(f.C, mul(s1, r))],
      w: ring.map(([q, h]) => [(q + 1) / 2, h * 0.98, h * 0.98]), normal: ax, barbs: { side: 'none' }, rachis: 0,
      fill: spec.wood || 'wood', alpha: spec.woodA, silhouette: false, shadow: false,
    }));
  }

  // 趾
  const T = spec.toes;
  if (T) for (const l of m.limbs) {
    const foot = l.leg.C[l.leg.C.length - 1];
    let best = 0, bd = 1e9; br.C.forEach((c, i) => { const d = len(sub(c, foot)); if (d < bd) { bd = d; best = i; } });
    const f = br.fr(best * br.du), rb = (f.a + f.b) / 2, Bx = f.T;
    const Ub = norm(sub(Z, mul(Bx, dot(Z, Bx))));
    let Nb = norm(cross(Bx, Ub)); if (dot(Nb, V) < 0) Nb = mul(Nb, -1);
    const fwd = dot(Bx, [-1, 0, 0]) > 0 ? Bx : mul(Bx, -1); // 往畫面左（鳥面朝左）
    const rt = (T.r ?? 3.2), R = rb + rt * 0.75;
    const c0 = f.C, side = l.sd < 0 ? 0 : 1;
    const toe = (name, Lt, alongK, wrapDeg, lay, before, seed) => {
      const pts = []; const n = 7;
      for (let i = 0; i < n; i++) {
        const q = i / (n - 1), ph = (wrapDeg * Math.PI / 180) * Math.pow(q, 1.25);
        const along = Lt * alongK * q;
        const off = add(mul(Ub, Math.cos(ph)), mul(Nb, Math.sin(ph)));
        pts.push(add(add(add(c0, mul(fwd, along + (foot[0] - c0[0]) * 0)), mul(off, R)), mul(Bx, dot(sub(foot, c0), Bx))));
      }
      pts[0] = foot;
      const tb = new Tube({ name, pts, frame: 'pt', step: 0.5, prof: [[0, rt * 1.1, rt * 1.1], [0.3, rt, rt * 0.95], [0.7, rt * 0.8, rt * 0.75], [0.86, rt * 0.55, rt * 0.5], [1, rt * 0.12, rt * 0.12]] });
      const U = { name, layer: lay, kind: 'toe', t: tb, rampIn: 3, rampOut: 2, shadow: false, fill: T.fill, zones: T.claw ? [{ fill: T.claw, th: [0, Math.PI], s: [0.8, 1], soft: 1.5 }] : undefined };
      if (before) U.before = before;
      void seed;
      return U;
    };
    (T.front || [24, 30, 22]).forEach((Lt, i) => {
      const k = [-0.55, 0.05, 0.5][i] ?? 0;
      units.push(toe(`toe${side}${i}`, Lt, 0.55 + k * 0.5, (T.wrap ?? 110) * (0.85 + 0.15 * (1 - Math.abs(k))), toeLayer, null, i));
    });
    // 後趾：往後、繞到枝的遠側（在枝的那一層、畫在枝前面＝被枝蓋住，只露出上緣）
    units.unshift(toe(`toe${side}h`, T.hind ?? 22, -0.8, -(T.hindWrap ?? 70), layer, null, 9));
  }
  for (const U of units) if (U.layer === layer && first) U.before = first;
  return { units };

  // 樹皮：零星的皮孔（短橫紋）與縱裂
  function bark(U) {
    const tt = U.t, strokes = [], dots = [];
    const n = Math.round(tt.L / 26);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.3 + 0.4 * hash(i, 1, 81)) * tt.L / n, th = -2.2 + 3.2 * hash(i, 2, 81), wl = 0.12 + 0.1 * hash(i, 3, 81);
      strokes.push(...surfaceLine(tt, (x) => [u, x], th - wl, th + wl, 0.04, (x) => 0.9 * Math.sin(Math.PI * (x - th + wl) / (2 * wl))));
    }
    for (let i = 0; i < n * 1.4; i++) {
      const u0 = hash(i, 5, 83) * tt.L, l = 10 + 22 * hash(i, 6, 83), th = -2.4 + 3.6 * hash(i, 7, 83);
      strokes.push(...surfaceLine(tt, (x) => [x, th + 0.04 * Math.sin(x / 5)], u0, Math.min(tt.L, u0 + l), 1.4 / K(), (x) => 0.8 * Math.sin(Math.PI * (x - u0) / l)));
    }
    return { strokes, dots };
  }
}
