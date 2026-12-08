// 蝸牛殼（schnecke 這條線專屬，三、7 鱗一 12-08 寫）：一根沿對數螺線盤起來、越盤越粗的管，切成好幾段自己排前後（核心缺口 15：管自己盤繞不會自己遮擋）。
// 原稿：{ "use":"shell", "at":[X, Y, z], "axis":[x, y, z], "turns":3.4, "W":2.2, "r":120, "cr":0.5, "ca":0.42, "spire":0, "phase":200, "hand":1, … }
//   at：殼口那一圈盤繞的中心（畫面座標，跟 spine 同一套，適配畫框之前）；axis：盤繞軸往螺塔尖的方向（世界：x 往右、y 往遠、z 往上）。
//   turns：從殼尖到殼口一共幾圈；W：每圈放大幾倍（鸚鵡螺約 3，花園蝸牛約 2）；r：殼口那一圈中軸離盤繞軸多遠（世界單位）。
//   cr／ca：管的截面半徑是 r 的幾倍（cr＝往外那一向、ca＝沿盤繞軸那一向；ca 小＝殼扁）。cr 大過約 (W-1)/(W+1) 外圈就會包住內圈。
//   spire：殼尖比殼口那圈高多少（沿 axis，世界單位；0＝平盤的鸚鵡螺）；phase：殼口在盤繞面上的角度（度，0＝往下）；hand：1／-1 盤繞方向。
//   切段自動（接縫放在管側著看的人的地方，約半圈一段）；minSeg：一段至少幾圈（預設 0.3）；overlap：上面那段越過接縫多少（預設 6）；
//   order："u"（內圈先畫、外圈蓋上去，平盤用）／"-u"（外圈先畫、螺塔尖蓋上去，螺塔朝看的人時用）。
//   lines：{ th:[…], w:1.1, from:0.1 } 順著盤繞的細紋（墨線；th＝截面角度，0＝殼的外緣、π＝貼著內圈那側，正負＝兩個側面）。
//   rays：{ every:24, w:0.42, from:0.25, to:0.92, fill:"ray", dark:0.7, soft:2, wave:0.25 } 從中心往外的放射紋：每 every 度一道、佔間距的 w；
//     沿殼從 from 到 to（0 殼尖～1 殼口）；fill＝上色（每道一塊分區，約 5 KB）、dark＝刻線（排線變密，銅版也看得到）；wave＝紋路歪扭幾分。
//   growth：{ step:5, w:0.5 } 生長線（橫過殼面的細墨線，畫面 px 間距）；lip：{ fill:"lip", r:0.09, alpha?, mouth?:"調色盤鍵", mouthA? } 殼口一圈唇（r＝管徑的幾倍），mouth＝殼口裡面墊一片暗色。
//     lip 另可：near:度數（只畫朝看的人那段弧）；edge:圈數＋wrap:度數（唇沿殼外緣從殼口往回走 edge 圈、再繞殼口近側 wrap 度，殼疊在身體上、身體從殼底下出來時用，schnecke2）、
//     push（唇往殼外推，唇粗的幾倍，預設 0.3）、hatchW（唇排線粗細）、glow（唇加亮光）。
//   umbilicus：{ r:12, fill:"mouth" } 臍孔（盤繞中心墊一小片暗色，平盤的殼用）。
//   fill／alpha（預設 shell／shellA）、wet（預設 0.7）、layer（預設 shell）、before／after。
// 回 pivots.shell＝盤繞中心（動畫時殼繞它轉）。
export default function shell(ctx, spec) {
  const { Tube, fromScreen, add, sub, mul, dot, cross, norm, len, swell, hash, surfaceLine, P2, K, V, R } = ctx;
  const { PI, sin, cos, pow, max, min, abs, round } = Math;
  const TAU = 2 * PI;
  const hw = spec.hatchW ?? 1; // 排線粗細倍數（半透明的殼排線細一點）
  ctx.kind('shell', {
    hatch: {
      ring: { h: 3.6, W: 1.9 * hw, g: (s) => swell(s.D, 0.22, 0.9) },
      long: { h: 4.6, W: 1.5 * hw, c: 0.3, g: (s) => swell(s.D, 0.56, 0.92, 1) },
      ...(spec.diag === false ? {} : { diag: { h: 6.4, W: 1.2 * hw, c: -1.0, g: (s) => swell(s.D, 0.8, 0.96, 1) } }), // diag:false＝不要第三層斜線（省大小）
    },
    outw: [0.8, 3.6], stipple: 3.6, blur: spec.blur ?? 0.7, glow: true, gilt: true, leaf: true, fill: 'shell', alpha: 'shellA', wet: 0.7,
    details: shellDetails, sketchDetails: true,
  });
  const O = fromScreen(spec.at), e3 = norm(spec.axis || [0, -1, 0]);
  // e1＝盤繞面上「往下」那一向（phase 0），e2＝e3×e1
  let d0 = sub([0, 0, -1], mul(e3, dot([0, 0, -1], e3)));
  if (len(d0) < 0.2) d0 = sub([-1, 0, 0], mul(e3, -e3[0]));
  const e1 = norm(d0), e2 = cross(e3, e1);
  const turns = spec.turns ?? 3.2, W = spec.W ?? 2.2, r1 = spec.r ?? 120, cr = spec.cr ?? 0.5, ca = spec.ca ?? 0.42;
  const H = spec.spire ?? 0, hand = spec.hand ?? 1, ph = (spec.phase ?? 0) * PI / 180;
  const Th = TAU * turns, k = Math.log(W) / TAU;
  const gOf = (q) => Math.exp(k * (q - Th)); // q＝從殼尖算起的轉角
  const at = (q) => { const g = gOf(q), f = ph + hand * (q - Th); return add(add(O, mul(e3, H * (1 - g))), mul(add(mul(e1, cos(f)), mul(e2, sin(f))), r1 * g)); };
  const N = Math.max(60, round(turns * 48));
  const pts = [], gs = [];
  for (let i = 0; i <= N; i++) { const q = Th * i / N; pts.push(at(q)); gs.push(gOf(q)); }
  // 截面表：照弧長算 s
  const acc = [0]; for (let i = 1; i <= N; i++) acc.push(acc[i - 1] + len(sub(pts[i], pts[i - 1])));
  const Ltot = acc[N], prof = [];
  for (let i = 0; i <= N; i += 4) { const s = acc[i] / Ltot, g = gs[i], tip = min(1, s / 0.012); prof.push([s, ca * r1 * g * tip, cr * r1 * g * tip]); }
  if (prof[prof.length - 1][0] < 1) prof.push([1, ca * r1, cr * r1]);
  prof[0] = [0, 0, 0];
  const t = new Tube({ name: spec.name || 'shell', pts, prof, frame: 'pt', step: spec.step ?? 1 });
  // 截面框改成「Up＝離開盤繞軸往外、Lat＝沿盤繞軸」，a 就是沿軸的半徑、b 是往外的半徑（核心的平行移動框在螺線上會轉掉）
  for (let i = 0; i < t.n; i++) {
    const Ti = t.T[i], q = sub(t.C[i], O), rad = sub(q, mul(e3, dot(q, e3)));
    let up = sub(rad, mul(Ti, dot(rad, Ti))); if (len(up) < 1e-6) up = t.Up[i]; up = norm(up);
    t.Up[i] = up; t.Lat[i] = norm(cross(up, Ti));
  }
  t.computeArcs();
  const sOfTurn = (q) => { // 轉角 q（從殼尖算）→ 弧長 u
    const x = q / Th * N, i = min(N - 1, Math.floor(x)), f = x - i; return acc[i] + (acc[i + 1] - acc[i]) * f;
  };
  // 放射紋（在管上是一段一段橫過去的帶子）：每 every 度一道
  const units = [];
  const RY = spec.rays, rays = [];
  if (RY) {
    const step = (RY.every ?? 24) * PI / 180, from = (RY.from ?? 0.25) * Th, to = (RY.to ?? 0.92) * Th, wq = RY.w ?? 0.42;
    for (let q = from, i = 0; q < to; q += step, i++) {
      const j = 0.25 * (hash(i, 1, 51) - 0.5) * step;
      rays.push({ u0: sOfTurn(q + j), u1: sOfTurn(min(Th, q + j + step * wq * (0.8 + 0.4 * hash(i, 2, 51)))), lean: (RY.wave ?? 0.25) * (hash(i, 3, 51) - 0.5) });
    }
    if (RY.dark) {
      const dk = RY.dark;
      t.stripe = (u, th) => {
        let w = 0;
        for (const r of rays) {
          const sh = r.lean * (r.u1 - r.u0) * Math.cos(th) * 2; // 帶子往外緣那側歪一點（不是死板的橫條）
          const a = r.u0 + sh, b = r.u1 + sh;
          if (u < a - 2 || u > b + 2) continue;
          w = max(w, min(1, min(u - a, b - u) / 1.5 + 0.5));
        }
        return dk * max(0, min(1, w));
      };
    }
  }
  // 切段（核心缺口 15：一根管盤起來自己不會遮自己）：約半圈一段，接縫放在管「側著」看的人的地方（T·V＝0）：
  //   那裡管口的斷面是側面、只剩一條線，蓋在鄰段上才不會露出一塊沒排線的月牙（試過放在 T·V 極值，月牙最大）。
  //   內外圈的前後：order "-u"＝內圈蓋外圈（螺塔朝看的人）、"u"＝外圈蓋內圈（平盤）。
  const ord = spec.order || 'u', ov = spec.overlap ?? 6;
  const tv = (q) => { const e = 0.02, d = sub(at(q + e), at(q - e)); return dot(norm(d), V); };
  const cuts = []; { const M = Math.ceil(turns * 64); let p0 = tv(0.3), p1 = tv(0.3 + Th / M);
    for (let j = 2; j <= M; j++) { const q = 0.3 + (Th - 0.3) * j / M, p2 = tv(q); if (p1 * p2 < 0) cuts.push(q - (Th - 0.3) / M * p2 / (p2 - p1)); p0 = p1; p1 = p2; } }
  const minQ = (spec.minSeg ?? 0.3) * TAU, qs = []; let qPrev = 0;
  for (const c of cuts) { if (c - qPrev >= minQ && Th - c >= minQ) { qs.push([qPrev, c]); qPrev = c; } }
  qs.push([qPrev, Th]);
  const nS = qs.length, seam = qs.map(([, qb]) => sOfTurn(qb));
  const isTop = qs.map(() => true);
  const layer = spec.layer || 'shell', fill = spec.fill || 'shell', alpha = spec.alpha || 'shellA', segs = [];
  qs.forEach(([qa, qb], i) => {
    const last = i === nS - 1, sa = i === 0 ? 0 : seam[i - 1], sb = last ? t.L : seam[i];
    const u0 = i === 0 ? 0 : max(0, sa - (isTop[i] ? ov : 2)), u1 = last ? t.L : min(t.L, sb + (isTop[i] ? ov : 2));
    const U = { name: `${t.name}${i}`, layer, kind: 'shell', t, u0, u1, fill, alpha };
    // 外框：兩側各一條、只畫到接縫、兩頭不封（核心 head／body 接縫同一個做法）；殼口那段照核心（管口封一道）
    if (!last) U.outline = ['A', 'B'].map((sd) => ({ pts: () => ctx.contourSide(t, sa, sb, sd), rampIn: i === 0 ? 3 : 4, rampOut: 4 }));
    else U.outline = [{ pts: () => ctx.contourSide(t, sa, t.L, 'A').concat(ctx.contourSide(t, t.L, sa, 'B')), rampIn: 4, rampOut: 4 }];
    if (RY && RY.fill) {
      const z = rays.filter((r) => r.u1 > u0 && r.u0 < u1).map((r) => ({ fill: RY.fill, ...(RY.alpha ? { alpha: RY.alpha } : {}), th: [0, PI], s: [r.u0 / t.L, r.u1 / t.L], soft: RY.soft ?? 2 }));
      if (z.length) U.zones = z;
    }
    if (spec.wet !== undefined) U.wet = spec.wet;
    segs.push(U);
  });
  if (spec.umbilicus) { // 臍孔：盤繞中心墊一小片暗色（平盤的殼中心是空的，不然會看穿到紙）
    const UM = spec.umbilicus, ur = UM.r ?? 12, n = 11, w = [];
    for (let i = 0; i < n; i++) { const q = i / (n - 1) * 2 - 1, h = Math.sqrt(Math.max(0, 1 - q * q)); w.push([(q + 1) / 2, ur * h, ur * h]); }
    units.push(ctx.flat({ name: `${t.name}Umb`, layer, pts: [add(O, mul(e1, -ur)), O, add(O, mul(e1, ur))], w, normal: e3,
      barbs: { side: 'none' }, rachis: 0, fill: UM.fill || 'mouth', alpha: UM.alpha, shadow: false, silhouette: false }));
  }
  const byOrd = (list) => (ord === '-u' ? list.slice().reverse() : list);
  units.push(...byOrd(segs.filter((U, i) => !isTop[i])), ...byOrd(segs.filter((U, i) => isTop[i])));
  // 殼口的唇：繞著管口一圈的細管
  if (spec.lip) {
    const LP = spec.lip, f = t.fr(t.L - 0.01), rr = (LP.r ?? 0.09) * (f.a + f.b) / 2, ring = [];
    // near：只畫朝看的人那半圈（度數＝弧長，例 200），兩頭收尖——殼口朝下、身體從裡面出來時，遠側那半圈藏在殼壁後面（schnecke2 12-08 改）
    let th0 = 0, span = TAU;
    if (LP.near || LP.edge) { const vp = sub(V, mul(f.T, dot(V, f.T))); th0 = Math.atan2(f.a * dot(f.Lat, vp), f.b * dot(f.Up, vp)); span = LP.near * PI / 180; }
    const po = LP.edge ? (LP.push ?? 0.3) : 0.3, rimPt = (F, th) => add(F.C, add(mul(F.Lat, (F.a + rr * po) * sin(th)), mul(F.Up, (F.b + rr * po) * cos(th)))); // push：唇往殼外推多少（唇粗的幾倍）
    if (LP.edge) { // edge：唇沿殼外緣（th 0）從殼口往回走 edge 圈，再繞過殼口近側 wrap 度收尖——一道「(」包住從殼底下出來的身體根部
      const ua = sOfTurn(Th - LP.edge * TAU), ne = 16;
      for (let i = 0; i <= ne; i++) ring.push(rimPt(t.fr(ua + (t.L - 0.01 - ua) * i / ne), 0));
      const sg = Math.sign(th0) || 1, nw = max(2, round((LP.wrap ?? 60) / 10));
      if ((LP.wrap ?? 60) > 0) for (let i = 1; i <= nw; i++) ring.push(rimPt(f, sg * (LP.wrap ?? 60) * PI / 180 * i / nw));
    } else for (let i = 0; i <= 24; i++) { const th = LP.near ? th0 + span * (i / 24 - 0.5) : TAU * i / 24; ring.push(rimPt(f, th)); }
    if (LP.mouth) { // 殼口裡面（暗的一片扁片，免得從唇圈裡看穿到紙）
      const n = 11, w = [];
      for (let i = 0; i < n; i++) { const q = i / (n - 1) * 2 - 1, h = Math.sqrt(Math.max(0, 1 - q * q)); w.push([(q + 1) / 2, f.a * h, f.a * h]); }
      units.push(ctx.flat({ name: `${t.name}Mouth`, layer, pts: [add(f.C, mul(f.Up, -f.b)), f.C, add(f.C, mul(f.Up, f.b))], w, normal: f.T,
        barbs: { side: 'none' }, rachis: 0, fill: LP.mouth, alpha: LP.mouthA, shadow: false, silhouette: false }));
    }
    const lt = new Tube({ name: `${t.name}Lip`, pts: ring, prof: LP.edge ? [[0, rr * 0.05, rr * 0.05], [0.2, rr, rr], [0.8, rr, rr], [1, rr * 0.05, rr * 0.05]] : LP.near ? [[0, rr * 0.3, rr * 0.3], [0.1, rr, rr], [0.9, rr, rr], [1, rr * 0.3, rr * 0.3]] : [[0, rr, rr], [1, rr, rr]], frame: 'pt', step: 0.8 });
    ctx.kind('shellLip', { hatch: { ring: { h: 2.6, W: LP.hatchW ?? 1.0, g: (s) => swell(s.D, 0.3, 0.92) } }, outw: [0.5, 2.0], stipple: 4, blur: 1, glow: !!LP.glow, gilt: true, fill: 'lip', alpha: 'lipA', wet: 1 });
    units.push({ name: lt.name, layer, kind: 'shellLip', t: lt, fill: LP.fill || 'lip', alpha: LP.alpha || 'lipA', rampIn: 0, rampOut: 0, shadow: false });
  }
  if (spec.before) for (const U of units) U.before = spec.before;
  else if (spec.after) for (const U of units) U.after = spec.after;
  return { units, pivots: { [layer]: add(O, mul(e3, H * 0.3)) } };

  // 順著盤繞的細紋＋生長線
  function shellDetails(U) {
    const tt = U.t, strokes = [], dots = [];
    const LN = spec.lines;
    if (LN) for (const th of LN.th || []) {
      const ua = max(U.u0, (LN.from ?? 0.08) * tt.L);
      if (ua >= U.u1) continue;
      strokes.push(...surfaceLine(tt, (x) => [x, th], ua, U.u1, 0.9 / K(), (x, q) => (LN.w ?? 1.1) * min(1, (tt.rho(q[0]) * K()) / 10) * (0.75 + 0.5 * tt.shade(q[0], q[1]).D)));
    }
    const GW = spec.growth;
    if (GW) {
      const stp = (GW.step ?? 5) / K();
      for (let u = U.u0 + stp * 0.5; u < U.u1; u += stp * (0.7 + 0.6 * hash(round(u), 4, 52))) {
        const a = tt.arcAt(u); if (!a) continue;
        const k0 = 0.15 * hash(round(u), 5, 52);
        strokes.push(...surfaceLine(tt, (x) => [u + 0.6 * sin(x * 3), x], a[0] + k0, a[1] - 0.05, 0.05, (x, q) => (GW.w ?? 0.5) * (0.6 + 0.8 * tt.shade(q[0], q[1]).D) * sin(PI * (x - a[0]) / (a[1] - a[0])) ** 0.4));
      }
    }
    return { strokes, dots };
  }
}
