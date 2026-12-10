// 水母的傘（三、7 鱗一 qualle 線專屬，12-08 寫；照 perch.mjs 的模組寫法）。
// 做法：原稿的主幹（spine）就是傘本身——中軸直立（傘頂→傘底中心），radius 是圓截面（半寬＝半高），
//   核心的環形排線成了緯線、縱向排線成了經線；傘腰的深溝用 radius 剖面縮進去（輪廓也會凹），這支模組再補上溝裡的明暗。
//   這支模組只加「傘上與傘邊的東西」，全部用核心的管（ctx.Tube）與扁片（ctx.flat），不寫 SVG：
// 原稿：{ "use":"bell", "rim":0.8, "axis":"flat"?,          傘緣在主幹的 s（沒寫＝下半段最寬處）；axis 見下面 FLAT
//   （axis:"flat" 時 canals.s 與 lines[].s 是「離傘心多遠」：0 傘頂～1 傘緣）
//   "canals":  { "n":8, "s":[0.08,0.97], "w":1.1, "fill":"canal", "phase":0, "lift":0.4 }   放射水管：沿經線的細刻線（只畫朝著看的人那面）
//   "lines":   [{ "s":0.55, "w":2.2, "fill":"groove" }…]                                 沿緯線的一道刻線（傘緣、傘腰深溝的溝底）
//   "groove":  { "s":0.55, "w":0.035, "depth":5 }                                         溝的明暗（改主幹表面起伏，排線自己變密）
//   "ribs":    { "n":16, "s":[0.58,0.96], "depth":2.4, "phase":0 }                        下層一條條隆起（冠水母的瓣足）
//   "lobes":   { "n":8, "len":60, "w":0.86, "thick":3.5, "droop":58, "curl":40, "tip":"round"|"point", "inset":0.98,
//                "fill":"lobe", "alpha":"lobeA", "phase":0, "behind":false, "drop":0, "knob"?, "gapKnob"?, "tipFill"?（尖端換色）, "tipFrom":0.72 }                     傘緣的瓣／冠齒（扁的管，寬的那面順著傘緣）
//   "teeth":   同 lobes（第二圈，冠水母的尖角用）
//   "moons":   { "n":4, "d":0.42, "r":0.22, "z":0.55, "k":[0.55,0.15,-0.35,-0.7], "fill":"gonad", "alpha":"gonadA", "phase":45 }
//              傘頂透出的半月（生殖腺）：水平躺在傘裡的扁片，k＝月相（1 沒有、0 半月、-1 滿月）；d／r 是傘緣半徑的幾倍、z 是在傘頂到傘緣之間的高度比
//   "core":    { "s":0.5, "r":26, "fill":"core", "alpha":"coreA", "rings":[1,0.72,0.46], "glint":0.6 }   傘心一點光（面向看的人的同心淡彩，中心一點亮）
//   "fog":     { "at":[dx, dz], "r":[rx, rz], "n":9, "seed":3, "fill":"fog", "alpha":"fogA", "glint":0.16, "layer":"fog", "onlyIn"? }
//              霧團：好幾片疊起來的淡彩（沒有外框、沒有排線），相對傘頂的位置（世界單位）；"under":true＝畫在觸手與傘後面（光暈）；"round":true＝同心；"ringAt":0.95＝一團團繞著傘緣排；"lumpy":true＝大小不一散在橢圓裡（雲）
//              半月畫在霧後面的單元之後（霧紗形態只看得清那四個半月）；lobes／teeth 寫 "noLobe":true＝只要缺口上的感覺點
//   "tentacles": [{ "n":8, "len":220, "r":1, "tip":0.3, "amp":8, "waves":2, "splay":0.15, "inset":0.9, "seed":1, "drift":0（度，正＝往畫面右飄）,
//                   "fill":"feeler", "alpha":"feelerA", "layer":"tail", "onlyIn"?, "silhouette"? }…]
//              觸手：每根呼叫凍結的 appendage feeler（root 寫畫面座標），這裡只排根的位置與沿途的彎；遠側先畫
// }
// 各項的 onlyIn／silhouette 寫在那一項裡。單元的層：傘上的東西在 body，觸手在 tentacles[].layer（預設 tail），霧在 fog.layer。
import appendage from './appendage.mjs';

export default function bell(ctx, spec) {
  const { m, Tube, add, sub, mul, norm, cross, dot, mix, clamp, swell, rng, flat, V, LGT } = ctx;
  const { PI, sin, cos, atan2, exp, max, abs } = Math;
  const t = m.main, L = m.L, Z = [0, 0, 1];
  const se = V[2], ce = -V[1];
  const toScreen = (p) => [p[0], 900 - (p[1] * se + p[2] * ce), p[2]];
  const HV = norm(add(LGT, V));
  const units = [], early = [], late = [], under = [];
  const mix3 = (a, b, k) => add(mul(a, 1 - k), mul(b, k));
  const pass = (o, S) => { for (const k of ['onlyIn', 'silhouette', 'shadow', 'wet']) if (S && S[k] !== undefined) o[k] = S[k]; return o; };

  // 傘緣
  let uR = (spec.rim ?? -1) * L;
  if (uR < 0) { let best = 0; for (let i = Math.floor(t.n * 0.4); i < t.n; i++) if (t.a[i] > t.a[best]) best = i; uR = best * t.du; }
  // axis:"flat"＝主幹橫躺（沿畫面左右穿過傘的直徑，截面＝半寬是傘的平面圓、半高是傘的高，belly 小＝傘底淺），
  //   從斜上方看（elev 大）也不會在傘頂收出怪輪廓；不寫＝主幹直立（傘頂→傘底中心），適合從側面看
  const FLAT = spec.axis === 'flat';
  const fR = FLAT ? t.fr(L / 2) : t.fr(uR), Rr = FLAT ? fR.a : (fR.a + fR.b) / 2, rimC = fR.C;
  const apexP = FLAT ? t.S(L / 2, 0) : t.C[0];
  // 傘自己的框：Ax＝沿中軸往下（傘頂→傘緣），E1／E2＝跟中軸垂直的兩個方向（E1 偏畫面右、E2 偏遠處）；中軸可以斜
  const Ax = norm(sub(rimC, apexP)), E1 = norm(sub([1, 0, 0], mul(Ax, Ax[0]))), E2 = norm(cross(Ax, E1));
  const E2f = dot(E2, [0, 1, 0]) < 0 ? mul(E2, -1) : E2;
  const radial = (phi) => add(mul(E1, cos(phi)), mul(E2f, sin(phi)));
  const depth = (d) => dot(d, V); // 負＝遠（先畫）
  const thOf = (u, phi) => { const f = t.fr(u), d = radial(phi); return atan2(dot(d, f.Lat), dot(d, f.Up)); };
  const rad = (d) => d * PI / 180;
  // 橫躺的主幹：傘面上（平面座標 p 正上方）那一點的 u、th
  const T0 = t.T[0], flatUT = (p) => { const u = clamp(dot(sub(p, t.C[0]), T0), 0, L), f = t.fr(u); return { u, th: Math.asin(clamp(dot(sub(p, f.C), f.Lat) / max(1e-6, f.a), -1, 1)) }; };

  ctx.kind('bellLine', { flat: true, outw: [0, 0], glow: false, gilt: false, fill: 'canal', alpha: 'canalA', wet: 0.5 });
  ctx.kind('bellWash', { flat: true, outw: [0, 0], glow: false, gilt: false, fill: 'core', alpha: 'coreA', wet: 1, hammer: false });
  ctx.kind('bellMoon', { flat: true, outw: [0.35, 0.8], glow: false, gilt: true, fill: 'gonad', alpha: 'gonadA', wet: 0.5 });
  ctx.kind('bellLobe', {
    hatch: {
      ring: { h: 3.4, W: 1.35, g: (s) => swell(s.D, 0.28, 0.92) },
      long: { h: 4.4, W: 1.0, c: 0.3, g: (s) => swell(s.D, 0.6, 0.94, 1) },
    },
    outw: [0.5, 2.6], stipple: 3.6, blur: 1.2, glow: true, gilt: true, leaf: true, fill: 'lobe', alpha: 'lobeA', wet: 0.85,
  });

  // 沿主幹表面的一串點 → 只留朝著看的人的那幾段（每段一片扁片，羽軸＝刻線）
  const visRuns = (samples) => {
    const runs = []; let cur = null;
    for (const q of samples) {
      const N = t.Ng(q.u, q.th), ok = dot(N, V) > 0.06;
      if (ok) { if (!cur) { cur = []; runs.push(cur); } cur.push({ ...q, N }); } else cur = null;
    }
    return runs.filter((r) => r.length >= 3);
  };
  const lineFlat = (run, o, name, lift = 0.4) => {
    const pts = run.map((q) => add(t.S(q.u, q.th), mul(q.N, lift)));
    const N = norm(run.reduce((a, q) => add(a, q.N), [0, 0, 0]));
    return pass(flat({
      name, kind: 'bellLine', layer: 'body', pts, normal: N, w: [[0, o.halfW ?? 0.5], [1, o.halfW ?? 0.5]],
      barbs: { side: 'none' }, rachis: o.w ?? 1.1, fill: o.fill || 'canal', alpha: o.alpha || 'canalA',
      inner: true, step: 1.2,
    }), o);
  };

  // 表面起伏：溝、瓣足
  const b0 = t.bump;
  const G = spec.groove, RB = spec.ribs;
  if (G || RB) {
    t.bump = (u, th) => {
      let h = b0 ? b0(u, th) : 0;
      if (G) { const ug = G.s * L, wg = (G.w ?? 0.035) * L; h -= (G.depth ?? 5) * exp(-(((u - ug) / wg) ** 2)); }
      if (RB) {
        const [s0, s1] = RB.s || [0.58, 0.96];
        if (u > s0 * L && u < s1 * L) {
          const k = (u - s0 * L) / ((s1 - s0) * L), env = sin(PI * clamp(k * 1.2)) ** 0.6;
          const phi = th + rad(RB.phase ?? 0), c = cos((RB.n ?? 16) * phi / 2);
          h += (RB.depth ?? 2.4) * env * (c * c) ** 2;
        }
      }
      return h;
    };
  }

  // 放射水管（經線）
  for (const [ci, CN] of (spec.canals ? [].concat(spec.canals) : []).entries()) {
    const n = CN.n ?? 8, [s0, s1] = CN.s || [0.08, 0.97], N = 70;
    for (let k = 0; k < n; k++) {
      const phi = rad(CN.phase ?? 0) + 2 * PI * k / n, samples = [];
      for (let i = N; i >= 0; i--) { if (FLAT) { samples.push(flatUT(add(rimC, mul(radial(phi), Rr * mix(s0, s1, i / N))))); continue; } const u = mix(s0, s1, i / N) * L; samples.push({ u, th: thOf(u, phi) }); } // 從傘緣往傘頂：刻線在傘緣粗、往傘頂漸細
      visRuns(samples).forEach((run, j) => late.push(lineFlat(run, CN, `canal${ci}_${k}_${j}`, CN.lift ?? 0.4)));
    }
  }
  // 緯線刻線（傘緣、溝底）
  for (const [li, LN] of (spec.lines || []).entries()) {
    const u = LN.s * L, N = 120, samples = [];
    for (let i = 0; i <= N; i++) { const phi = -PI / 2 + 2 * PI * i / N; samples.push(FLAT ? flatUT(add(rimC, mul(radial(phi), Rr * LN.s))) : { u, th: thOf(u, phi) }); } // 從正後方繞一圈
    visRuns(samples).forEach((run, j) => late.push(lineFlat(run, { ...LN, w: LN.w ?? 1.8 }, `line${li}_${j}`, LN.lift ?? 0.6)));
  }

  // 傘緣的瓣／冠齒
  const ring = (S, tag) => {
    const n = S.n ?? 8, len = S.len ?? 60, inset = S.inset ?? 0.98, uA = (S.s != null ? S.s * L : uR);
    const fA = t.fr(uA), RA = (FLAT ? Rr : (fA.a + fA.b) / 2) * inset, cA = FLAT ? rimC : fA.C;
    const wHalf = (S.w ?? 0.86) * PI * RA / n, thick = S.thick ?? 3.5;
    const droop = rad(S.droop ?? 58), curl = rad(S.curl ?? 40);
    const list = [];
    for (let k = 0; k < n; k++) {
      const phi = rad(S.phase ?? 0) + 2 * PI * (k + 0.5) / n, r = radial(phi);
      const root = add(cA, add(mul(r, RA), mul(Ax, -(S.drop ?? 0))));
      const pts = [root]; let p = root, a = droop;
      const seg = 4;
      for (let i = 1; i <= seg; i++) {
        const q = i / seg, ang = droop + curl * q * q;
        const d = add(mul(r, cos(ang)), mul(Ax, sin(ang)));
        p = add(p, mul(d, len / seg)); pts.push(p); a = ang;
      }
      void a;
      const pt = S.tip === 'point';
      const prof = pt
        ? [[0, wHalf * 0.92, thick], [0.25, wHalf, thick], [0.55, wHalf * 0.62, thick * 0.8], [0.85, wHalf * 0.18, thick * 0.5], [1, 0, 0]]
        : [[0, wHalf * 0.8, thick], [0.35, wHalf, thick], [0.7, wHalf * 0.8, thick * 0.9], [0.9, wHalf * 0.46, thick * 0.7], [1, 0, 0]];
      if (S.noLobe) continue; // 只要缺口上的感覺點（傘緣已經長成平滑的一圈）
      const tb = new Tube({ name: `${tag}${k}`, pts, prof, frame: 'pt', step: 0.8 });
      list.push({ y: depth(r), U: pass({ name: tb.name, layer: S.layer || 'body', kind: 'bellLobe', t: tb, fill: S.fill || 'lobe', alpha: S.alpha || 'lobeA', rampIn: 3, rampOut: 2, shadow: false, ...(S.tipFill ? { zones: [{ fill: S.tipFill, th: [0, PI], s: [S.tipFrom ?? 0.72, 1], soft: 2 }] } : {}) }, S) });
      if (S.knob) { // 瓣尖一顆小感覺棍（幼水母的眼點）
        const c = pts[pts.length - 1], kr = S.knob.r ?? 2.2, X = [kr, 0, 0];
        const kp = [0, 0.12, 0.3, 0.5, 0.7, 0.88, 1].map((q) => { const y = Math.sqrt(max(0, 1 - (2 * q - 1) ** 2)) * kr; return [q, y, y]; });
        const kt = new Tube({ name: `${tag}${k}K`, pts: [sub(c, X), c, add(c, X)], prof: kp, frame: 'pt', step: 0.4 });
        list.push({ y: depth(r) + 0.001, U: pass({ name: kt.name, layer: S.layer || 'body', kind: 'knob', t: kt, fill: S.knob.fill || 'knob', rampIn: 2, rampOut: 2, shadow: false }, S) });
      }
    }
    if (S.gapKnob) for (let k = 0; k < n; k++) { // 瓣與瓣的缺口上一顆小感覺棍（幼水母緣上的眼點，描金）
      const phi = rad(S.phase ?? 0) + 2 * PI * k / n, r = radial(phi), kr = S.gapKnob.r ?? 2.4;
      const c = add(cA, add(mul(r, RA + kr * 0.6), mul(Ax, kr * (S.gapKnob.down ?? 1.2)))), X = [kr, 0, 0];
      const kp = [0, 0.12, 0.3, 0.5, 0.7, 0.88, 1].map((q) => { const y = Math.sqrt(max(0, 1 - (2 * q - 1) ** 2)) * kr; return [q, y, y]; });
      const kt = new Tube({ name: `${tag}Gap${k}`, pts: [sub(c, X), c, add(c, X)], prof: kp, frame: 'pt', step: 0.4 });
      list.push({ y: depth(r) + 0.002, U: pass({ name: kt.name, layer: S.layer || 'body', kind: 'knob', t: kt, fill: S.gapKnob.fill || 'knob', rampIn: 2, rampOut: 2, shadow: false }, S) });
    }
    list.sort((A, B) => A.y - B.y); // 遠的先畫
    for (const { y, U } of list) { if (y < -0.05 || (S.behind && U.kind !== 'knob')) { U.before = 'body'; early.push(U); } else late.push(U); } // behind：全部畫在傘後面（瓣根被傘遮住）
  };
  if (spec.lobes) ring(spec.lobes, 'lobe');
  if (spec.teeth) ring(spec.teeth, 'tooth');

  // 傘心一點光
  const CO = spec.core;
  if (CO) {
    const u = (CO.s ?? 0.5) * L, c = FLAT ? mix3(apexP, rimC, CO.s ?? 0.5) : t.fr(u).C, R0 = CO.r ?? 26;
    const a1 = norm(cross(V, Z)), disc = (rr, normal, fill, alpha, wet, name) => {
      const round = [[0, 0], [0.06, 0.48], [0.2, 0.8], [0.5, 1], [0.8, 0.8], [0.94, 0.48], [1, 0]];
      return pass(flat({ name, kind: 'bellWash', layer: 'body', pts: [add(c, mul(a1, -rr)), c, add(c, mul(a1, rr))], normal,
        w: round.map(([s, h]) => [s, h * rr]), barbs: { side: 'none' }, rachis: 0, fill, alpha, wet, inner: true, step: 0.6 }), CO);
    };
    (CO.rings || [1, 0.72, 0.46]).forEach((k, i) => late.push(disc(R0 * k, V, CO.fill || 'core', CO.alpha || 'coreA', 0, `core${i}`)));
    if (CO.glint !== 0) late.push(disc(R0 * 0.3, HV, CO.fill || 'core', 'nilA', CO.glint ?? 0.6, 'coreGlint'));
  }

  // 霧團
  const fogs = spec.fog ? (Array.isArray(spec.fog) ? spec.fog : [spec.fog]) : [];
  fogs.forEach((F, fi) => {
    const r = rng(F.seed ?? 3), top = apexP, [dx, dz] = F.at || [0, 0], [rx, rz] = F.r || [Rr, Rr * 0.5];
    const c = add(top, [dx, 0, dz]), a1 = norm(cross(V, Z)), up = norm(cross(a1, V)), list = [];
    const n = F.n ?? 9;
    for (let i = 0; i < n; i++) {
      const q = i / max(1, n - 1), big = 1 - (F.round ? 0.5 : 0.55) * q; // 先大後小，小的疊在中間（越往中間越濃）；round＝同心的光暈
      const ox = F.round ? 0 : (r() * 2 - 1) * rx * (0.55 * q + 0.15), oz = F.round ? 0 : (r() * 2 - 1) * rz * (0.4 * q + 0.1);
      const wx = rx * big * (F.round ? 1 : 0.75 + 0.35 * r()), wz = rz * big * (F.round ? 1 : 0.7 + 0.4 * r());
      let cc = add(c, add(mul(a1, ox), mul(up, oz)));
      let wx2 = wx, wz2 = wz;
      if (F.lumpy) { // 一團團大小不一、散在橢圓裡（雲的樣子），中間那幾團先畫大的
        const ang = r() * 2 * PI, rr = Math.sqrt(r()) * (1 - 0.5 * (1 - q));
        cc = add(c, add(mul(a1, cos(ang) * rr * rx * 0.75), mul(up, sin(ang) * rr * rz * 0.55)));
        const k = 0.2 + 0.24 * r() + 0.14 * (1 - q); wx2 = rx * k; wz2 = wx2 * (0.62 + 0.3 * r()); // 一團團近圓
      }
      if (F.ringAt) { const ph = 2 * PI * (i + r() * 0.4) / n; cc = add(rimC, add(mul(radial(ph), Rr * F.ringAt), [0, 0, dz])); } // ringAt：一團團排在傘緣一圈（霧紗：邊緣糊成一片）
      const lob = [[0, 0], [0.05, 0.42], [0.18, 0.78], [0.4, 0.97], [0.6, 0.95], [0.82, 0.75], [0.95, 0.4], [1, 0]];
      const sk = F.round ? 1 : 0.7 + 0.6 * r(); // 上下不對稱：霧底平、頂上鼓
      list.push(pass(flat({ name: `fog${fi}_${i}`, kind: 'bellWash', layer: F.layer || 'fog', pts: [add(cc, mul(a1, -wx2)), cc, add(cc, mul(a1, wx2))], normal: HV,
        w: (F.round ? [[0, 0], [0.04, 0.39], [0.15, 0.71], [0.3, 0.92], [0.5, 1], [0.7, 0.92], [0.85, 0.71], [0.96, 0.39], [1, 0]] : lob).map(([s, h]) => [s, h * wz2 * sk, h * wz2 * (F.round ? 1 : (2 - sk) * 0.7)]), barbs: { side: 'none' }, rachis: 0,
        fill: F.fill || 'fog', alpha: F.alpha || 'fogA', wet: F.glint ?? 0.16, inner: true, silhouette: false, step: 1 }), F));
    }
    if (F.under) { for (const U of list) U.before = 'body'; under.push(...list); return; } // under：畫在觸手與傘的後面（傘外一圈光暈）
    if (F.before) for (const U of list) U.before = F.before; else if (F.after) for (const U of list) U.after = F.after;
    (F.layer && F.layer !== 'body' ? units : late).push(...list);
  });

  // 半月（生殖腺）：水平躺在傘裡
  const MO = spec.moons;
  if (MO) {
    const n = MO.n ?? 4, ks = MO.k || [0.55, 0.15, -0.35, -0.7];
    const c0 = mix3(apexP, rimC, MO.z ?? 0.55);
    for (let i = 0; i < n; i++) {
      const phi = rad(MO.phase ?? 45) + 2 * PI * i / n, rd = radial(phi), tg = norm(cross(Ax, rd));
      const cen = add(c0, mul(rd, Rr * (MO.d ?? 0.42))), r = Rr * (MO.r ?? 0.22), k = ks[i % ks.length];
      // 月相：外緣＝半圓，明暗交界＝壓扁的半橢圓（k）；中線與半寬
      const M = 16, pts = [], hw = [];
      for (let j = 0; j <= M; j++) {
        const y = -r + 2 * r * j / M, h = Math.sqrt(max(0, r * r - y * y));
        pts.push(add(cen, add(mul(rd, (1 + k) / 2 * h), mul(tg, y)))); hw.push((1 - k) / 2 * h);
      }
      const acc = [0]; for (let j = 1; j < pts.length; j++) acc.push(acc[j - 1] + Math.hypot(...sub(pts[j], pts[j - 1])));
      const w = hw.map((h, j) => [acc[j] / acc[acc.length - 1], max(0.01, h)]);
      late.push(pass(flat({
        name: `moon${i}`, kind: 'bellMoon', layer: 'body', pts, normal: mul(Ax, -1), w,
        barbs: { step: MO.step ?? 2.6, angle: 89, W: 0.7, side: "both" }, rachis: 0, fill: MO.fill || 'gonad', alpha: MO.alpha || 'gonadA',
        inner: true, step: 0.6,
      }), MO));
    }
  }

  // 觸手：排根與沿途的彎，管本身交給凍結的 appendage feeler（root 畫面座標、side far＝畫在傘前面的單元之前）
  const tents = [];
  for (const [si, S] of (spec.tentacles || []).entries()) {
    const r = rng(S.seed ?? 1 + si), n = S.n ?? 8, len = S.len ?? 220, seg = S.seg ?? 8;
    for (let k = 0; k < n; k++) {
      const phi = rad(S.phase ?? 0) + 2 * PI * (k + 0.5 + (r() - 0.5) * (S.jit ?? 0.5)) / n, rd = radial(phi);
      const root = add(rimC, add(mul(rd, Rr * (S.inset ?? 0.9)), mul(Z, S.drop ?? -2)));
      const L1 = len * (1 - (S.vary ?? 0.25) * r()), amp = (S.amp ?? 8) * (0.6 + 0.8 * r()) * (r() < 0.5 ? -1 : 1);
      const wv = (S.waves ?? 2) * (0.75 + 0.5 * r()), ph = r() * 2 * PI, spl = (S.splay ?? 0.15) * Rr;
      const dr = rad(S.drift ?? 0) * (1 + (S.driftVary ?? 0.2) * (r() - 0.5)); // 隨風往一邊飄：越往尾端越斜
      const P = (q) => add(root, add(add(mul(rd, spl * Math.sqrt(q)), [amp * sin(2 * PI * wv * q + ph) * q ** 0.8 * cos(dr), 0, 0]), [L1 * sin(dr) * q ** 1.5, 0, -L1 * q * (1 - 0.35 * sin(abs(dr)) * q)]));
      const J = []; let prev = P(0);
      for (let i = 1; i <= seg; i++) { const p = P(i / seg), d = sub(p, prev); J.push([-d[0], d[1], d[2]]); prev = p; }
      const res = appendage(ctx, {
        type: 'feeler', root: toScreen(root), side: 'far', joints: J, r: S.r ?? 1, tip: S.tip ?? 0.3, wave: 0,
        name: `tent${si}_${k}`, layer: S.layer || 'tail', before: 'body', fill: S.fill || 'feeler', alpha: S.alpha || 'feelerA',
        shadow: false, ...(S.onlyIn ? { onlyIn: S.onlyIn } : {}), ...(S.silhouette !== undefined ? { silhouette: S.silhouette } : {}), ...(S.wet !== undefined ? { wet: S.wet } : {}),
      });
      for (const U of res.units) tents.push({ y: depth(rd), U });
    }
  }
  tents.sort((A, B) => A.y - B.y);

  void abs; void HV;
  const mid = FLAT ? mix3(apexP, rimC, 0.5) : t.fr(L * 0.5).C;
  return { units: [...under, ...tents.map((x) => x.U), ...early, ...late, ...units], pivots: { tail: rimC, body: mid } };
}
