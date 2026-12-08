// einhorn_horn（三、9 einhorn 專屬，編輯部自訂 12-08）：獨角獸額上一支螺旋紋的長角。
// 一根漸細的管（額頭→角尖，微彎），細節線＝沿管繞的螺旋溝（墨線）＋溝旁一道提白稜（lifts），溝裡撒幾顆細碎提白點（星光，liftDots）。
// 點只是這根管自己的細節（不是 star 模組；star 只畫在主幹上）；角尖的星光另掛 glow dust（原稿）。
// 原稿：{ "use":"einhorn_horn",
//   "at":0.1, "th":0,             根在主幹哪裡（s、截面角；0＝背中線＝額頂）
//   "dir":[-0.7,0,0.7],           角的方向（世界：x 正＝畫面右、y 正＝遠側、z 正＝上）
//   "len":150, "r":7, "tip":0.08, 長、根部半徑、尖端半徑倍數
//   "bend":0.06,                  往上彎多少（長的倍數）
//   "sink":3,                     根埋進頭裡多深
//   "turns":7, "starts":1,        螺紋繞幾圈（根→尖）、幾道溝並行（一角鯨牙是一道；多道＝斜紋密）
//   "groove":{ "w":1.4 }, "ridge":{ "w":1.6 } 或 false, "glints":{ "n":14, "r":[0.6,1.2], "seed":5 } 或 false,
//   "fill":"horn", "alpha":"hornA", "wet":0.5, "layer":"head", "after":"head" }
export default function einhornHorn(ctx, sp) {
  const { m, Tube, add, mul, norm, swell, surfaceLine, P2, K, hash } = ctx;
  const t = m.main, L = t.L, { PI, sin, max, min } = Math;
  const u0 = (sp.at ?? 0.1) * L, th0 = sp.th ?? 0;
  const len = sp.len ?? 150, r = sp.r ?? 7, rt = r * (sp.tip ?? 0.08), bend = sp.bend ?? 0.06;
  const dir = norm(sp.dir || [-0.7, 0, 0.7]);
  const up = norm(add([0, 0, 1], mul(dir, -dir[2]))); // 垂直於角、偏上：往上彎的方向
  const P0 = add(t.S(u0, th0), mul(t.Ng(u0, th0), -(sp.sink ?? 3)));
  const pts = [];
  for (let i = 0; i <= 6; i++) { const q = i / 6; pts.push(add(add(P0, mul(dir, len * q)), mul(up, len * bend * 4 * q * (1 - q) * 0.5 + len * bend * q * q * 0.5))); }
  const prof = [[0, r, r], [0.08, r * 0.97, r * 0.97], [0.35, r * 0.78, r * 0.78], [0.65, r * 0.52, r * 0.52], [0.9, max(rt * 1.6, r * 0.24), max(rt * 1.6, r * 0.24)], [0.985, rt, rt], [1, 0, 0]];
  const turns = sp.turns ?? 7, NS = sp.starts ?? 1, G = sp.groove || {}, RG = sp.ridge === undefined ? {} : sp.ridge, GL = sp.glints === undefined ? {} : sp.glints;
  ctx.kind('einhornHorn', {
    hatch: { ring: { h: 2.2, W: 0.95, g: (s) => swell(s.D, 0.3, 0.9) }, long: { h: 3.4, W: 0.7, g: (s) => swell(s.D, 0.5, 0.95) } },
    outw: [0.5, 1.9], stipple: 3.4, blur: 0.8, glow: false, gilt: false, fill: sp.fill || 'horn', alpha: sp.alpha || 'hornA', wet: sp.wet ?? 0.5,
    sketchDetails: true,
    details: (U) => {
      const tt = U.t, LL = tt.L, strokes = [], lifts = [], liftDots = [];
      const thAt = (x) => (x / LL) * turns * 2 * PI;
      const ua = LL * 0.03, ub = LL * 0.94, step = 0.8 / K();
      for (let k = 0; k < NS; k++) { const o = (2 * PI * k) / NS;
      // 溝：墨線，越往尖越細；亮處斷
      strokes.push(...surfaceLine(tt, (x) => [x, thAt(x) + o], ua, ub, step, (x, q) => (G.w ?? 1.4) * min(1, (tt.rho ? tt.rho(q[0]) : 1) * K() / 6 + 0.35) * (0.45 + 0.75 * tt.shade(q[0], q[1]).D) * min(1, (ub - x) / 10)));
      // 稜：溝旁一道提白（往尖錯一點）
      if (RG) lifts.push(...surfaceLine(tt, (x) => [x, thAt(x) + o + 0.55 * 3 / Math.max(3, NS * 1.5)], ua, ub, step, (x, q) => (RG.w ?? 1.6) * (1 - 0.6 * x / LL) * (1.1 - tt.shade(q[0], q[1]).D)));
      }
      // 溝裡的星光：細碎提白點
      if (GL) {
        const n = GL.n ?? 14, [r0, r1] = GL.r || [0.6, 1.2], sd = GL.seed ?? 5;
        for (let i = 0; i < n; i++) {
          const x = ua + (ub - ua) * (0.04 + 0.92 * hash(i, sd, 1)), th = thAt(x) + 0.12 + (2 * PI * (i % NS)) / NS, a = tt.arcAt(x);
          if (!a || !tt.inArc(th, a, 0.05)) continue;
          liftDots.push({ p: P2(tt.S(x, th)), r: r0 + (r1 - r0) * hash(i, sd, 2) });
        }
      }
      return { strokes, lifts, liftDots };
    },
  });
  const tb = new Tube({ name: sp.name || 'horn', pts, prof, frame: 'pt', step: 0.7, ...(ctx.R.caps ? { cap: true } : {}) });
  const unit = { name: tb.name, layer: sp.layer || 'head', kind: 'einhornHorn', t: tb, fill: sp.fill || 'horn', alpha: sp.alpha || 'hornA', rampIn: 2, rampOut: 2 };
  if (sp.before) unit.before = sp.before; else unit.after = sp.after || 'head';
  for (const k of ['onlyIn', 'shadow', 'silhouette', 'wet']) if (sp[k] !== undefined) unit[k] = sp[k];
  return { units: [unit], tip: pts[pts.length - 1] };
}
