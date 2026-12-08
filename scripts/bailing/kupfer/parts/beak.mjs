// 喙（樂禽共用，三、7 試畫 nacht2 時寫）：上下喙兩根管，掛在主幹最前端；可以微張（gape），張開處墊一片口內色。
// 原稿：{ "use": "beak", "at": 0.02, "len": 80, "width": 12, "depth": 14, "gape": 7, "pitch": -4, … }
//   at：喙根在主幹的 s；drop：喙根比頭的中軸低多少（頭半高的比例）；len：上喙長；width／depth：喙根的半寬／半高；
//   pitch：喙比頭的前方往上（負）或往下（正）偏幾度；gape：下喙往下張幾度（0＝閉著）；hook：上喙尖下彎（len 的比例）；
//   lower：下喙長比上喙短多少（比例）；fill／alpha（預設 beak／beakA）；pale：下喙根的淺色（調色盤鍵，沒寫＝不分）；
//   mouth：口內色（調色盤鍵，有 gape 才畫）；layer（預設 head）、after（預設 head）。
//   oneEye：true＝側視時把遠側那隻眼拿掉（核心目前兩隻眼都畫、不判斷被頭擋住；側立的鳥遠側眼會疊在近側眼上）。
export default function beak(ctx, spec) {
  const { m, Tube, add, mul, norm, cross, dot, sub, mix, swell, surfaceLine, P2, K } = ctx, t = m.main, L = t.L;
  ctx.kind('beak', {
    hatch: {
      ring: { h: 2.7, W: 1.25, g: (s) => swell(s.D, 0.26, 0.92) },
      long: { h: 3.6, W: 0.95, c: 0.35, g: (s) => swell(s.D, 0.6, 0.96, 1) },
    },
    outw: [0.6, 2.3], stipple: 3, blur: 1, glow: false, gilt: false, fill: 'beak', alpha: 'beakA', wet: spec.wet ?? 0.3,
    details: (U) => U.name === 'beakUpper' ? nostril(U) : { strokes: [] },
  });
  if (spec.oneEye) for (let i = m.eyes.length - 1; i >= 0; i--) if (m.eyes[i].sd > 0) m.eyes.splice(i, 1);

  const u0 = (spec.at ?? 0.02) * L, f = t.fr(u0);
  const rot = (v, axis, deg) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return add(add(mul(v, c), mul(cross(axis, v), s)), mul(axis, dot(axis, v) * (1 - c))); };
  // 前方＝主幹在喙根處的反切線；pitch 繞側向轉（Lat 指遠側：正角＝往下）
  const F = norm(rot(mul(f.T, -1), f.Lat, -(spec.pitch ?? 0)));
  let Up = norm(sub(f.Up, mul(F, dot(f.Up, F))));
  const base = add(f.C, mul(f.Up, -(spec.drop ?? 0.2) * f.b));
  const len = spec.len ?? 80, W = spec.width ?? 12, H = spec.depth ?? 14, hook = spec.hook ?? 0.05, gape = spec.gape ?? 0;
  const Fl = norm(rot(F, f.Lat, -gape)); // 下喙往下張（繞遠側軸轉正角是往上，所以取負）
  const Ul = norm(sub(Up, mul(Fl, dot(Up, Fl))));
  const back = -0.3 * H; // 喙根往頭裡埋一點，免得接縫露紙
  const up0 = add(base, mul(Up, H * 0.3)), lo0 = add(base, mul(Ul, -H * 0.42));
  const upPts = [add(up0, mul(F, back)), add(up0, mul(F, len * 0.35)), add(add(up0, mul(F, len * 0.75)), mul(Up, -H * 0.12)), add(add(up0, mul(F, len)), mul(Up, -H * 0.3 - hook * len))];
  const ll = len * (1 - (spec.lower ?? 0.08));
  const loPts = [add(lo0, mul(Fl, back)), add(lo0, mul(Fl, ll * 0.4)), add(add(lo0, mul(Fl, ll)), mul(Ul, H * 0.12))];
  const upper = new Tube({ name: 'beakUpper', pts: upPts, frame: 'z', step: 0.6,
    prof: [[0, W, H * 0.78], [0.12, W * 0.92, H * 0.7], [0.4, W * 0.62, H * 0.5], [0.72, W * 0.34, H * 0.3], [0.92, W * 0.14, H * 0.13], [1, 0, 0]] });
  const lower = new Tube({ name: 'beakLower', pts: loPts, frame: 'z', step: 0.6,
    prof: [[0, W * 0.9, H * 0.5], [0.15, W * 0.84, H * 0.44], [0.5, W * 0.52, H * 0.3], [0.85, W * 0.2, H * 0.14], [1, 0, 0]] });
  const layer = spec.layer || 'head', after = spec.after || 'head', units = [];
  // 口內：張開的楔形，在兩片喙後面
  if (gape > 0.5 && spec.mouth) {
    const Fm = norm(add(F, Fl)), side = norm(cross(Fm, f.Lat));
    const lm = len * 0.72, open = Math.tan(gape * Math.PI / 180) * lm * 0.5 + H * 0.2;
    units.push(ctx.flat({
      name: 'beakMouth', layer, after, kind: 'flat', pts: [add(base, mul(Fm, -4)), add(base, mul(Fm, lm * 0.5)), add(base, mul(Fm, lm))],
      w: [[0, H * 0.5, H * 0.5], [0.5, open * 0.75, open * 0.75], [0.85, open * 0.5, open * 0.5], [1, 0, 0]],
      normal: mul(f.Lat, -1), barbs: { side: 'none' }, rachis: 0, fill: spec.mouth, alpha: spec.mouthA, shadow: false, silhouette: false,
    }));
    void side;
  }
  units.push({ name: 'beakLower', layer, after, kind: 'beak', t: lower, rampIn: 3, rampOut: 2, zones: spec.pale ? [{ fill: spec.pale, th: [0, Math.PI], s: [0, 0.55], soft: 5 }] : undefined });
  units.push({ name: 'beakUpper', layer, after, kind: 'beak', t: upper, rampIn: 3, rampOut: 2 });
  return { units };

  // 鼻孔：上喙根部側面一道短縫；嘴角：上下喙的接線
  function nostril(U) {
    const tt = U.t, strokes = [];
    strokes.push(...surfaceLine(tt, (x) => [x, -1.05 + 0.15 * (x / tt.L)], tt.L * 0.14, tt.L * 0.3, 1 / K(), (x) => 1.3 * Math.sin(Math.PI * (x - tt.L * 0.14) / (tt.L * 0.16))));
    strokes.push(...surfaceLine(tt, (x) => [x, -1.9], tt.L * 0.05, tt.L * 0.97, 1.2 / K(), (x) => 0.5 + 1.0 * Math.sin(Math.PI * Math.min(1, x / tt.L * 1.05))));
    return { strokes };
  }
}
