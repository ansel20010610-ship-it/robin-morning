// 羽毛（樂禽共用，三、7 試畫 nacht2 時寫）：羽片基元 vane()，和原稿直接掛的兩種排法——
//   尾羽扇   { "use": "feather", "what": "tail", … }   收攏的尾羽，外側先畫、中央最後畫（中央那對蓋在最上面）
//   體羽     { "use": "feather", "what": "tract", … }  沿主幹表面一排排鋪小羽片，前一片壓住後一片的根（像覆瓦）
// 羽片＝核心的扁片（ctx.flat）：羽軸＋順著羽枝斜走的細排線＋細外框；要羽緣淡邊就在底下墊一片稍大的淺色片（fringe），
//   露在外面的那一圈就是羽緣（銅版上是一道跟外緣平行的細線，中間留白）。
// 參數只到「換顏色、換片數、換大小」；別的鳥的特殊羽形（冠羽、孔雀眼斑、叉尾…）之後再加，不要改既有參數的意思。
// 顏色都寫調色盤的鍵（原稿 palette 要有，shinies／forms 可以各自改）。

// 羽片外形：[沿羽軸的位置 0 根～1 尖, 半寬的比例]
export const SHAPES = {
  flight: [[0, 0.28], [0.1, 0.74], [0.32, 0.96], [0.7, 1], [0.86, 0.9], [0.95, 0.62], [0.99, 0.28], [1, 0]],
  covert: [[0, 0.3], [0.16, 0.78], [0.45, 1], [0.72, 0.94], [0.88, 0.7], [0.97, 0.34], [1, 0]],
  tail: [[0, 0.36], [0.08, 0.8], [0.4, 0.97], [0.86, 1], [0.94, 0.86], [0.985, 0.5], [1, 0]],
  contour: [[0, 0.4], [0.25, 0.9], [0.55, 1], [0.8, 0.8], [0.94, 0.45], [1, 0]],
  lens: [[0, 0], [0.07, 0.55], [0.28, 0.92], [0.58, 1], [0.84, 0.76], [0.96, 0.38], [1, 0]], // 兩頭都圓：根露在外面的那一排（小覆羽、肩羽）用，免得根部像一根刺
};

// 線法：羽片（quill：外框中等）、羽緣墊片（fringe：外框很細，不畫羽枝）
// 翅、尾、體羽幾個模組都會登記這兩種：核心規定同名 kind 只能一個模組登記，別的模組已登記過（定義相同）就略過。
export function kinds(ctx) {
  const reg = (n, d) => { try { ctx.kind(n, d); } catch (e) { if (!/已經有了（(feather|wing|beak)）/.test(e.message)) throw e; } };
  reg('quill', { flat: true, outw: [0.45, 1.15], glow: false, gilt: false, fill: 'vane', alpha: 'vaneA', wet: 0 });
  reg('fringe', { flat: true, outw: [0.25, 0.45], glow: false, gilt: false, fill: 'fringe', alpha: 'fringeA', wet: 0 });
}

// 畫面座標 → 世界座標（跟這隻生靈同一個深度平面 y0，dy＝往遠處加多少）。給枝條、外物這類用畫面量的東西。
export function screenPt(ctx, X, Y, dy = 0) {
  const se = ctx.V[2], ce = -ctx.V[1], y0 = ctx.m.main.C[0][1], y = y0 + dy;
  return [X, y, (900 - Y - y * se) / ce];
}

// 一片羽：回一到兩個扁片單元（有 fringe 時先墊羽緣片）。
//   root：羽根（3D）；dir：羽軸方向；normal：片面朝外的法向（決定明暗）；len、w：長與最寬處的半寬（世界單位）
//   shape：SHAPES 的名字或自訂表；asym：左側（cross(normal, dir) 那側）佔全寬的比例（0.5＝對稱）；bend：羽軸往左側彎，尖端偏移＝len×bend
//   barbs：{ step, angle, W }（畫面 px、度、最粗）；rachis：羽軸粗；fill／alpha：調色盤鍵
//   fringe：{ w:淡邊寬（世界）, fill, alpha?, side?:'both'|'left'|'right' } 或 null；其餘（layer、after、before、name、shadow、silhouette、onlyIn）照抄給單元
export function vane(ctx, o) {
  const { add, mul, norm, cross, flat } = ctx;
  const prof = typeof o.shape === 'string' || !o.shape ? SHAPES[o.shape || 'covert'] : o.shape;
  const dir = norm(o.dir), N = norm(o.normal), side = norm(cross(N, dir));
  const len = o.len, W = o.w, bend = o.bend || 0;
  const a = o.asym ?? 0.5, kl = 2 * a, kr = 2 * (1 - a);
  const P = (s, ext = 0) => add(add(o.root, mul(dir, len * s + ext)), mul(side, bend * len * s * s));
  const pts = [P(0), P(0.5), P(1)];
  const pass = {};
  for (const k of ['layer', 'after', 'before', 'shadow', 'silhouette', 'onlyIn', 'wet']) if (o[k] !== undefined) pass[k] = o[k];
  const out = [];
  if (o.fringe && o.fringe.w > 0) {
    const F = o.fringe, fl = F.side === 'right' ? 0 : F.w, fr = F.side === 'left' ? 0 : F.w;
    out.push(flat({
      ...pass, name: (o.name || 'vane') + 'F', kind: 'fringe', normal: N,
      pts: [P(0), P(0.5), P(1, F.w * 0.9)],
      w: prof.map(([s, h]) => [s, s === 0 ? h * W * kl : h * W * kl + fl * Math.min(1, s * 6), s === 0 ? h * W * kr : h * W * kr + fr * Math.min(1, s * 6)])
        .map((r, i, A) => (i === A.length - 1 ? [1, 0, 0] : r)),
      barbs: { side: 'none' }, rachis: 0, fill: F.fill || 'fringe', alpha: F.alpha || 'fringeA', silhouette: false, shadow: false,
    }));
  }
  out.push(flat({
    ...pass, name: o.name || 'vane', kind: 'quill', normal: N, pts,
    w: prof.map(([s, h]) => [s, h * W * kl, h * W * kr]),
    barbs: { step: 2.6, angle: 34, W: 0.95, ...(o.barbs || {}) }, rachis: o.rachis ?? 1.2,
    fill: o.fill || 'vane', alpha: o.alpha || 'vaneA',
  }));
  return out;
}

// 在主幹表面 (s, th) 的切面框：點、外法向、往尾巴方向的切線、另一條切線
export function surfFrame(ctx, s, th) {
  const { m, norm, sub, mul, dot, cross } = ctx, t = m.main, u = s * t.L;
  const P = t.S(u, th), N = t.Ng(u, th), T0 = t.fr(u).T;
  const T = norm(sub(T0, mul(N, dot(T0, N))));
  return { P, N, T, Sd: norm(cross(N, T)), f: t.fr(u) };
}
const rot = (ctx, v, axis, deg) => { // 繞 axis 轉 deg 度（右手）
  const { add, mul, cross, dot } = ctx, a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return add(add(mul(v, c), mul(cross(axis, v), s)), mul(axis, dot(axis, v) * (1 - c)));
};
export { rot };

export default function feather(ctx, spec) {
  kinds(ctx);
  if (spec.what === 'tail') return tailFan(ctx, spec);
  if (spec.what === 'tract') return tract(ctx, spec);
  throw new Error(`feather 的 what 要是 tail 或 tract（現在是 ${spec.what}）`);
}

// 尾羽扇（收攏、側上方看）：
//   at：羽根在主幹的 s；up：羽根往背側抬多少（主幹半高的比例）；n：看得到的尾羽數；len、w：中央尾羽的長與半寬
//   droop：尾軸比主幹往下壓幾度；spread：扇開的總角度；roll：尾面往看的人轉幾度（收攏的尾是平的，側看幾乎只剩一條邊，轉一點才看得到層次）
//   round：外側尾羽短多少（比例，圓尾）；fill／alpha、fringe、barbs、rachis：照 vane
//   coverts：{ n, len, w, fill, alpha?, fringe?, shape? } 尾上覆羽（蓋在尾羽根上）；under：{ n, len, w, fill, shape? } 尾下覆羽（在尾羽下面）
//   layer（預設 tail）；尾羽與尾下覆羽畫在 before（預設 'tail'＝主幹尾段之前），尾上覆羽畫在主幹尾段之後
function tailFan(ctx, sp) {
  const { m, add, mul, norm, cross, hash } = ctx, t = m.main, L = t.L;
  const u = (sp.at ?? 0.93) * L, f = t.fr(u);
  const layer = sp.layer || 'tail', before = sp.before || 'tail';
  const root = add(f.C, mul(f.Up, f.b * (sp.up ?? 0.25)));
  const A = rot(ctx, f.T, f.Lat, sp.droop ?? 0);                // 尾軸（往後）
  let Nrm = norm(cross(A, f.Lat)); if (Nrm[2] < 0) Nrm = mul(Nrm, -1); // 尾面朝上的法向
  const toward = mul(f.Lat, -1);                                   // 近側（朝看的人）
  const Nr = rot(ctx, Nrm, A, 0); const roll = sp.roll ?? 40;
  const NR = norm(add(mul(Nrm, Math.cos(roll * Math.PI / 180)), mul(toward, Math.sin(roll * Math.PI / 180)))); // 轉過的尾面法向
  const Lr = norm(cross(NR, A)); const nearSide = Lr[1] < 0 ? Lr : mul(Lr, -1); // 尾面裡指向近側的那個方向
  void Nr;
  const n = sp.n ?? 6, len = sp.len ?? 300, W = sp.w ?? 16, spread = sp.spread ?? 16, units = [];
  const items = [];
  for (let i = 0; i < n; i++) {
    const q = n === 1 ? 0 : i / (n - 1) * 2 - 1;                  // -1 遠側外緣 … +1 近側外緣
    const ang = q * spread / 2;
    const d = rot(ctx, A, NR, -ang * (nearSide[1] < 0 ? 1 : -1));
    items.push({ q, i, d, ang });
  }
  // 尾下覆羽：在尾羽下面（最先畫）
  if (sp.under && sp.under.n) {
    const U = sp.under;
    for (let k = U.n - 1; k >= 0; k--) {
      const q = U.n === 1 ? 0.5 : k / (U.n - 1);
      const r0 = add(add(f.C, mul(f.Up, -f.b * (0.55 - 0.25 * q))), mul(A, -24 + 30 * q));
      units.push(...vane(ctx, {
        name: `utc${k}`, layer, before, root: r0, dir: rot(ctx, A, f.Lat, 8 + 6 * q), normal: rot(ctx, NR, A, -20),
        len: U.len * (0.8 + 0.2 * q), w: U.w, shape: U.shape || 'covert', fill: U.fill, alpha: U.alpha, barbs: { step: 3.2, W: 0.7 }, rachis: 0.6, shadow: false,
      }));
    }
  }
  // 尾羽：外側先畫（兩側由外往內），中央最後
  items.sort((a, b) => Math.abs(b.q) - Math.abs(a.q) || a.q - b.q);
  for (const it of items) {
    const l = len * (1 - (sp.round ?? 0.1) * it.q * it.q);
    const r0 = add(root, mul(nearSide, it.q * W * 0.9));
    const nn = rot(ctx, NR, it.d, (hash(it.i, 3, 7) - 0.5) * 10 - it.q * 6);
    units.push(...vane(ctx, {
      name: `rect${it.i}`, layer, before, root: r0, dir: it.d, normal: nn, len: l, w: W, shape: 'tail',
      asym: it.q >= 0 ? 0.42 : 0.58, bend: (sp.bend ?? 0.012) * (it.q >= 0 ? 1 : -1),
      fill: sp.fill || 'tailF', alpha: sp.alpha || 'tailFA', fringe: sp.fringe, barbs: { step: 2.4, angle: 30, W: 1, ...(sp.barbs || {}) }, rachis: sp.rachis ?? 1.5,
    }));
  }
  // 尾上覆羽：蓋在尾羽根上（主幹尾段之後畫）
  if (sp.coverts && sp.coverts.n) {
    const C = sp.coverts;
    for (let k = C.n - 1; k >= 0; k--) { // 後面的先畫，前面的壓住後面的根
      const q = C.n === 1 ? 0.5 : k / (C.n - 1);
      const uu = u - 46 + 40 * q, ff = t.fr(uu);
      const r0 = add(ff.C, mul(ff.Up, ff.b * 0.72));
      for (const side of [1, -1]) {
        const lat = add(mul(ff.Lat, side * ff.a * 0.35), mul(nearSide, 0));
        units.push(...vane(ctx, {
          name: `uptc${k}${side > 0 ? 'f' : 'n'}`, layer, after: 'tail', root: add(r0, lat), dir: rot(ctx, A, f.Lat, -6 + 4 * q), normal: rot(ctx, NR, A, side * 12),
          len: C.len * (0.75 + 0.35 * q), w: C.w, shape: C.shape || 'covert', fill: C.fill || sp.fill || 'tailF', alpha: C.alpha || sp.alpha || 'tailFA',
          fringe: C.fringe, barbs: { step: 2.8, W: 0.8 }, rachis: 0.8,
        }));
      }
    }
  }
  return { units, pivots: { tail: root } };
}

// 體羽一片片疊：在主幹 s∈[s0,s1]、th∈[th0,th1]（帶號：負＝近側）鋪 rows×cols 片小羽，每排錯開半格。
//   len、w：羽片長與半寬；lift：羽尖翹離表面幾度；fill／alpha；barbs、rachis；layer、after
//   後面（靠尾）的先畫、同一排由下往上畫：前一片壓住後一片的根、上一片壓住下一片的上緣。
function tract(ctx, sp) {
  const { add, mul, norm, hash } = ctx;
  const [s0, s1] = sp.s, [t0, t1] = sp.th, rows = sp.rows ?? 4, cols = sp.cols ?? 6, units = [], cells = [];
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
    const sj = (hash(c, r, 41) - 0.5) * 0.3, tj = (hash(c, r, 43) - 0.5) * 0.3;
    const s = s0 + (s1 - s0) * ((c + (r % 2 ? 0.5 : 0) + sj) / cols);
    const th = t0 + (t1 - t0) * ((r + 0.5 + tj) / rows);
    if (s > s1 || s < s0) continue;
    cells.push({ s, th, c, r });
  }
  cells.sort((a, b) => b.s - a.s || Math.abs(b.th) - Math.abs(a.th));
  for (const k of cells) {
    const F = surfFrame(ctx, k.s, k.th);
    const lift = (sp.lift ?? 10) + (hash(k.c, k.r, 47) - 0.5) * 6;
    const dir = norm(add(mul(F.T, Math.cos(lift * Math.PI / 180)), mul(F.N, Math.sin(lift * Math.PI / 180))));
    const dr = rot(ctx, dir, F.N, (sp.turn ?? 0) + (hash(k.c, k.r, 49) - 0.5) * 12);
    const l = (sp.len ?? 40) * (0.85 + 0.3 * hash(k.c, k.r, 51));
    units.push(...vane(ctx, {
      name: `${sp.name || 'tract'}${k.c}_${k.r}`, layer: sp.layer || 'body', after: sp.after, before: sp.before,
      root: add(F.P, mul(F.N, sp.out ?? 0.6)), dir: dr, normal: rot(ctx, F.N, F.Sd, -lift * 0.6),
      len: l, w: sp.w ?? 12, shape: sp.shape || 'contour', fill: sp.fill || 'body', alpha: sp.alpha || 'bodyA',
      fringe: sp.fringe, barbs: { step: 3, angle: 32, W: 0.7, ...(sp.barbs || {}) }, rachis: sp.rachis ?? 0.5, shadow: false,
      silhouette: sp.silhouette ?? false,
    }));
  }
  return { units };
}
