// 鰭（共用，三、7 共用部位 12-08 寫；寫完凍結，之後只給參數）：鰭膜＝核心扁片（ctx.flat），鰭條＝扁片的羽枝（從鰭根往鰭緣斜出去的細線）。
// 一個 parts 項目一片（或一排）鰭，type 三種：
//   crest  沿主幹一道長鰭：背鰭、腹鰭、蝌蚪／幼螈尾巴上下那圈薄鰭、利維坦背上一排浪頭。
//          { "use":"fin", "type":"crest", "from":0.55, "to":0.98, "th":0, "height":40, "lean":60, "edge":"smooth"|"scallop"|"spiky", "teeth":6, "depth":0.35 }
//          from／to＝主幹 s；th＝長在截面哪個角度（0 背中線、3.1416 腹中線）；height＝鰭高（世界單位，數字或 [[s,高]…]，s 是這片鰭自己的 0～1）；
//          lean＝鰭條往尾巴斜幾度（90＝直立，60 預設）；edge＝鰭緣：smooth 平滑、scallop 波浪、spiky 尖齒（teeth 幾個、depth 凹多深 0～1）；
//          scallop／spiky 的齒：toothLean＝齒往後倒幾度（spiky 預設 35、scallop 10）、curl＝齒尖往後捲多少（spiky 預設 0.35，像翻起的浪頭）；
//          seg＝切幾段（彎的尾巴要多切，每段一個法向；預設照彎曲自動，1～6）。th 大於 π/2 的（腹側）畫在主幹那段前面（被身體擋），其他畫在後面。
//   paired 一小片：胸鰭、腹鰭、臀鰭。{ "type":"paired", "at":0.3, "th":2.0, "side":"both"|"near"|"far", "len":46, "w":20, "back":40, "down":30 }
//          at／th＝鰭根在主幹的 s 與截面角度（正數，遠近側自動加號）；len、w＝長與最寬處半寬；back＝往尾巴倒幾度、down＝往下（腹側）幾度。
//   caudal 尾鰭：主幹尾端（s＝1）往後長。{ "type":"caudal", "len":70, "w":46, "fork":0.5, "spread":28 }
//          fork 0＝一片圓扇，>0＝上下兩葉（分叉越深越大，0～1）；spread＝兩葉張開的角度。
// 共用參數：rays＝{ step:鰭條間距（畫面 px，預設 4）, W:最粗（0.8）, angle?:覆寫鰭條角度 }；fill／alpha（預設調色盤 fin／finA）；
//   layer（預設＝那個位置的主幹單元所在的層）、after／before（預設照上面）；wet（預設 0.6）；onlyIn、shadow、silhouette 照核心。
// 調色盤要有 fin、finA（半透明，0.4～0.6）。
export default function fin(ctx, spec) {
  const { m, R, L, uN, uT, add, sub, mul, norm, cross, dot, len, mix, clamp, flat } = ctx;
  const { PI, sin, cos, max, min, abs, round } = Math;
  ctx.kind('finMem', { flat: true, outw: [0.35, 1.0], glow: false, gilt: false, fill: 'fin', alpha: 'finA', wet: 0.6 }, { shared: true });
  const t = m.main, type = spec.type || 'crest', units = [];
  const fill = spec.fill || 'fin', alpha = spec.alpha || 'finA';
  const R0 = spec.rays || {};
  // 這個位置的主幹單元（沒有 seams＝body）
  const unitAt = (u) => (!R.seams ? 'body' : u < uN ? 'head' : u > uT ? 'tail' : 'body');
  const pass = (o) => { for (const k of ['onlyIn', 'shadow', 'silhouette', 'wet']) if (spec[k] !== undefined) o[k] = spec[k]; return o; };

  if (type === 'crest') {
    const s0 = spec.from ?? 0.6, s1 = spec.to ?? 0.95, th = spec.th ?? 0, lean = spec.lean ?? 60;
    const Hs = spec.height ?? 40, H = Array.isArray(Hs) ? Hs : [[0, 0], [0.15, Hs * 0.8], [0.5, Hs], [0.85, Hs * 0.8], [1, 0]];
    const hAt = (q) => { let i = 0; while (i < H.length - 2 && q > H[i + 1][0]) i++; const a = H[i], b = H[i + 1]; return mix(a[1], b[1], clamp((q - a[0]) / ((b[0] - a[0]) || 1))); };
    // 鰭緣：smooth 就是一片；scallop／spiky＝底下一片矮膜（高×(1−depth)）＋上面一排小片（圓瓣／往後倒的尖齒），每個齒一片
    const edge = spec.edge || 'smooth', teeth = spec.teeth ?? 6, depth = edge === 'smooth' ? 0 : spec.depth ?? 0.35;
    // 切段：主幹切線轉超過約 25° 才多切一段（每段一個法向）
    const T0 = t.fr(s0 * L).T, T1 = t.fr(s1 * L).T, turn = Math.acos(clamp(dot(T0, T1), -1, 1)) * 180 / PI;
    const nseg = spec.seg ?? clamp(round((turn - 10) / 28) + 1, 1, 6);
    const below = abs(th) > PI / 2, ref = {};
    const placeOf = (u) => spec.after || spec.before ? { after: spec.after, before: spec.before } : below ? { before: unitAt(u) } : { after: unitAt(u) };
    for (let k = 0; k < nseg; k++) {
      const ov = nseg > 1 ? 0.012 : 0; // 段與段疊一點，接縫不露紙
      const qa = max(0, k / nseg - ov), qb = min(1, (k + 1) / nseg + ov), pts = [], w = [];
      const um = mix(s0, s1, (qa + qb) / 2) * L, out = t.Ng(um, th), Tm = t.fr(um).T;
      const N = norm(cross(Tm, out)); // 片面法向：讓扁片的「左側」正好朝外（離開身體）
      const n = 6;
      for (let i = 0; i <= n; i++) {
        const q = mix(qa, qb, i / n), u = mix(s0, s1, q) * L;
        pts.push(add(t.S(u, th), mul(t.Ng(u, th), -0.8))); // 往身體裡埋 0.8，鰭根不露縫
        w.push([i / n, hAt(q) * (1 - depth) + 0.8, 0]);
      }
      const nm = `fin${spec.name || ''}${k}`;
      ref.unit = unitAt(mix(s0, s1, 0.5) * L);
      units.push(pass(flat({
        name: nm, kind: 'finMem', pts, w, normal: N, layer: spec.layer || ref.unit, ...placeOf(mix(s0, s1, 0.5) * L),
        barbs: { step: R0.step ?? 4, angle: R0.angle ?? lean, W: R0.W ?? 0.8, side: 'left' }, rachis: 0, fill, alpha, step: 1,
      })));
    }
    if (depth > 0) for (let i = 0; i < teeth; i++) { // 齒：從矮膜的緣（往下埋一點）長出去，往尾巴倒
      const q = (i + 0.5) / teeth, u = mix(s0, s1, q) * L, hq = hAt(q); if (hq < 2) continue;
      const out = t.Ng(u, th), Tm = t.fr(u).T, N = norm(cross(Tm, out)), side = norm(cross(N, Tm));
      const base = add(add(t.S(u, th), mul(out, -0.8)), mul(side, hq * (1 - depth) * 0.82));
      const wd = (s1 - s0) * L / teeth * 0.55, hh = hq * depth + hq * (1 - depth) * 0.18, lb = (90 - (spec.toothLean ?? (edge === 'spiky' ? 35 : 10))) * PI / 180;
      const dir = norm(add(mul(side, sin(lb)), mul(Tm, cos(lb)))), curl = spec.curl ?? (edge === 'spiky' ? 0.35 : 0); // curl：齒尖往後捲（浪頭）
      const shape = edge === 'spiky' ? [[0, wd], [0.35, wd * 0.62], [0.75, wd * 0.24], [1, 0]] : [[0, wd * 0.9], [0.3, wd], [0.7, wd * 0.8], [0.92, wd * 0.45], [1, 0]];
      units.push(pass(flat({
        name: `fin${spec.name || ''}T${i}`, kind: 'finMem', pts: [base, add(add(base, mul(dir, hh * 0.5)), mul(Tm, hh * curl * 0.2)), add(add(base, mul(dir, hh)), mul(Tm, hh * curl))], w: shape, normal: N,
        layer: spec.layer || unitAt(u), ...placeOf(u), barbs: { step: R0.step ?? 4, angle: 8, W: R0.W ?? 0.8, side: 'both' }, rachis: 0.6, fill, alpha, step: 1,
      })));
    }
    return { units };
  }

  if (type === 'paired') {
    const sides = spec.side === 'near' ? [-1] : spec.side === 'far' ? [1] : [1, -1];
    for (const sd of sides) {
      const u = (spec.at ?? 0.3) * L, th = sd * (spec.th ?? 2.0), f = t.fr(u);
      const out = t.Ng(u, th), back = f.T, down = [0, 0, -1];
      const lat = norm(sub(out, mul(back, dot(out, back))));
      const b = (spec.back ?? 40) * PI / 180, d = (spec.down ?? 30) * PI / 180;
      const dir = norm(add(add(mul(back, sin(b)), mul(lat, cos(b) * cos(d))), mul(down, cos(b) * sin(d))));
      const N = norm(cross(dir, norm(cross(lat, dir))));
      const root = add(t.S(u, th), mul(out, -1.5)), l = spec.len ?? 46, W = spec.w ?? 20;
      const unit = unitAt(u), far = sd > 0;
      units.push(pass(flat({
        name: `fin${spec.name || ''}${far ? 'F' : 'N'}`, kind: 'finMem', pts: [root, add(root, mul(dir, l * 0.5)), add(root, mul(dir, l))],
        w: [[0, W * 0.35], [0.35, W * 0.9], [0.7, W], [0.9, W * 0.75], [1, 0]], normal: N,
        layer: spec.layer || unit, ...(far ? { before: spec.before || unit } : { after: spec.after || unit }),
        barbs: { step: R0.step ?? 3.4, angle: R0.angle ?? 22, W: R0.W ?? 0.75, side: 'both' }, rachis: 0.9, fill, alpha, step: 1,
      })));
    }
    return { units };
  }

  if (type === 'caudal') {
    const f = t.fr(L), back = f.T, root = add(f.C, mul(back, -6));
    const up = norm(sub([0, 0, 1], mul(back, dot([0, 0, 1], back))));
    const N = norm(cross(back, up)); // 尾鰭面：豎著、朝側面
    const l = spec.len ?? 70, W = spec.w ?? 46, fork = spec.fork ?? 0, sp = (spec.spread ?? 28) * PI / 180;
    const unit = spec.layer || unitAt(L), place = spec.before ? { before: spec.before } : { after: spec.after || unitAt(L) };
    const rays = { step: R0.step ?? 3.6, angle: R0.angle ?? 14, W: R0.W ?? 0.8, side: 'both' };
    if (fork <= 0) {
      units.push(pass(flat({ name: `caudal${spec.name || ''}`, kind: 'finMem', pts: [root, add(root, mul(back, l * 0.5)), add(root, mul(back, l))],
        w: [[0, W * 0.12], [0.3, W * 0.55], [0.7, W * 0.92], [0.9, W], [0.97, W * 0.8], [1, W * 0.3]], normal: N, layer: unit, ...place, barbs: rays, rachis: 0.8, fill, alpha, step: 1 })));
    } else for (const sg of [1, -1]) { // 上下兩葉
      const dir = norm(add(mul(back, cos(sp / 2)), mul(up, sg * sin(sp / 2)))), ll = l * (1 + 0.25 * fork);
      units.push(pass(flat({ name: `caudal${spec.name || ''}${sg > 0 ? 'U' : 'D'}`, kind: 'finMem', pts: [root, add(root, mul(dir, ll * 0.5)), add(root, mul(dir, ll))],
        w: [[0, W * 0.1], [0.3, W * 0.38], [0.75, W * 0.34 * (1 - 0.4 * fork)], [1, 0]], normal: N, layer: unit, ...place,
        barbs: rays, rachis: 0.8, fill, alpha, step: 1 })));
    }
    return { units };
  }
  throw new Error(`fin 的 type 要是 crest／paired／caudal（現在是 ${type}）`);
}
