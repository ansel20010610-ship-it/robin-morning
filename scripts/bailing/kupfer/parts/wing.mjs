// 收攏的翅（樂禽共用，三、7 試畫 nacht2 時寫）：近側一片，貼在主幹側面，自己一層、一個樞軸（wing）。
// 原稿：{ "use": "wing", "at": 0.34, "th": -0.62, "len": 300, "depth": 130, … }
// 由下往上疊（先畫的在下面）：初級飛羽 → 次級飛羽 → 三級飛羽 → 大覆羽（含初級覆羽）→ 中覆羽 → 小覆羽 → 小翼羽 → 肩羽。
// 每一排都由外（下）往內（上）畫：上一片壓住下一片的上緣，跟真的收翅一樣。羽片用 feather.mjs 的 vane()（核心扁片）。
// 位置都寫在「翅面座標」(a, b)：a＝從翅前緣往後（0～1 乘 len），b＝從上緣往下（0～1 乘 depth）。
//   at／th：肩（翅前上角）在主幹的 s 與截面角度（帶號，負＝近側）；out：離體表多遠；droop：翅軸比主幹往下壓幾度；
//   tilt：翅面朝上仰幾度（決定明暗）；wrap：下緣往身體裡彎的量（0～1）；
//   各排：primaries／secondaries／tertials／greater／median／lesser／alula／scapulars＝{ n, len（比例）, w（世界）, fill, alpha?, fringe? }，
//   pocket＝蓋住翅前下緣的脅羽（體色）。寫 false 就不畫那一排。before：翅插在哪個核心單元前（預設 head；銅版、速寫照單元次序畫）。顏色都是調色盤的鍵。layer 預設 wing（原稿 layers 要有）。
// ---- 三、7 共用部位（12-08）加的（寫完凍結，之後只給參數；收攏翅既有參數意思不變）----
//   收攏翅的尖翅：primaries 加 reach（初級飛羽露出多長，1＝原樣，1.4＝燕、雲雀的長尖翅）、fan（翅尖幾根往上下散開幾度，0＝原樣）、shape（預設 flight）。
//   pose："folded"（預設，上面那套）／"spread"（張開）／"blur"（懸停振翅，半透明的一片扇）。
//   spread：{ "use":"wing", "pose":"spread", "at":0.32, "th":-0.74, "len":420, "raise":25, "hand":30, "arm":0.4, "tilt":10,
//             "primLen":0.5, "secLen":0.3, "far":{ "scale":0.85, "fill":"flightFar", "layer":"body", "before":"body" } }
//     raise＝翅前緣從直立（天）往後倒幾度（0＝直直舉起、60＝往後平伸）；hand＝手部（翅尖那段）比臂部再往後掃幾度；arm＝臂部占翅長幾成；
//     primLen／secLen＝初級／次級飛羽長（乘 len）；各排 primaries／secondaries／greater／median／lesser／alula 照收攏翅那套寫 n、w、fill、alpha、fringe（len 不用；
//     張開時的預設片數與寬比收攏翅多、寬：見 SP_DEF）；base＝墊在羽下的翅膜（預設畫、飛羽色；{ fill, alpha } 或 false）；
//     far＝也畫遠側那隻翅（在身體後面，預設畫在 body 層 body 單元前；scale 縮小、fill 可另給深一點的色）。翅面朝看的人，tilt 決定明暗。
//   blur：{ "pose":"blur", "raise":10, "sweep":34, "copies":4, "alpha":"blurA", … spread 的參數 }
//     同一隻張開的翅在 raise±sweep 之間畫 copies 片，只畫飛羽、羽枝稀，alpha 寫調色盤的鍵（0.2～0.35），疊起來像拍得太快的一片扇（蜂鳥）。
import { vane, kinds, rot } from './feather.mjs';

const DEF = {
  primaries: { n: 8, len: 0.78, w: 7.5, fill: 'flight' },
  secondaries: { n: 6, len: 0.4, w: 9, fill: 'flight' },
  tertials: { n: 3, len: 0.46, w: 15, fill: 'tertial' },
  greater: { n: 8, len: 0.2, w: 10, fill: 'covert' },
  median: { n: 6, len: 0.12, w: 8, fill: 'covert' },
  lesser: { n: 7, len: 0.075, w: 6, fill: 'covert' },
  alula: { n: 2, len: 0.12, w: 4.5, fill: 'flight' },
  scapulars: { n: 4, len: 0.17, w: 16, fill: 'body', alpha: 'bodyA' },
  pocket: null, // 預設不畫（試過：淺色小羽蓋在深色翅上像貼了幾片葉子）
};

export default function wing(ctx, spec) {
  kinds(ctx);
  if (spec.pose === 'spread' || spec.pose === 'blur') return spreadWing(ctx, spec);
  const { m, add, mul, norm, cross, dot, sub, hash, mix } = ctx, t = m.main, L = t.L;
  const cfg = {}; for (const k of Object.keys(DEF)) cfg[k] = spec[k] === false || (!DEF[k] && !spec[k]) ? null : { n: 4, len: 0.1, w: 13, fill: 'flank', alpha: 'flankA', ...(DEF[k] || {}), ...(spec[k] || {}) };
  const u = (spec.at ?? 0.34) * L, th = spec.th ?? -0.62, f = t.fr(u);
  const len = spec.len ?? 300, D = spec.depth ?? 130, layer = spec.layer || 'wing';
  // 銅版、速寫照單元次序畫（不分層）：翅要在頭之前（預設 before 'head'）
  const before = spec.before === undefined ? 'head' : spec.before;
  const out = mul(f.Lat, th < 0 ? -1 : 1);                              // 近側朝外
  const N0 = norm(add(mul(out, Math.cos((spec.tilt ?? 16) * Math.PI / 180)), mul(f.Up, Math.sin((spec.tilt ?? 16) * Math.PI / 180))));
  // 繞朝外軸轉正角是往上，所以取負：droop 正＝往下
  let A = rot(ctx, f.T, out, -(spec.droop ?? 0)); A = norm(sub(A, mul(N0, dot(A, N0))));
  let B = norm(cross(N0, A)); if (dot(B, f.Up) > 0) B = mul(B, -1);   // 往下（腹側）
  // 翅前上角（肩）落在主幹表面外一點
  const O = add(t.S(u, th), mul(t.Ng(u, th), spec.out ?? 4));
  const wrap = spec.wrap ?? 0.4;
  const P = (a, b, h = 0) => add(add(add(O, mul(A, a * len)), mul(B, b * D)), mul(N0, h - wrap * D * 0.5 * Math.max(0, b) ** 2 * (1 - 0.6 * Math.min(1, Math.max(0, a - 0.5) * 2))));
  const dirAB = (da, db) => norm(add(mul(A, da * len), mul(B, db * D)));
  const nrm = (b, k, j) => rot(ctx, N0, A, -(b - 0.35) * (spec.bendShade ?? 38) + (hash(k, j, 5) - 0.5) * 8); // 越下面越朝下（越暗）
  const units = [];
  const put = (row, k, j, a0, b0, a1, b1, h, extra = {}) => {
    const c = cfg[row];
    units.push(...vane(ctx, {
      name: `${row}${j}`, layer, before: before || undefined, root: P(a0, b0, h), dir: dirAB(a1 - a0, b1 - b0), normal: nrm(b0, k, j),
      len: Math.hypot((a1 - a0) * len, (b1 - b0) * D), w: c.w, fill: c.fill, alpha: c.alpha, fringe: c.fringe,
      barbs: c.barbs, rachis: c.rachis, shape: extra.shape || 'covert', asym: extra.asym, bend: extra.bend, shadow: false,
    }));
  };
  const span = (c) => (c.n === 1 ? [0.5] : [...Array(c.n).keys()].map((i) => i / (c.n - 1)));

  // 初級飛羽：根藏在覆羽下（a≈0.16），尖端一階一階露出；最長的（翅尖）先畫在最底下，往上一片比一片短
  if (cfg.primaries) span(cfg.primaries).forEach((q, j) => {
    const P0 = cfg.primaries; let ta = mix(1.0, 0.66, q ** 0.9), tb = mix(0.34, 0.3, q);
    if (P0.reach !== undefined) ta = 0.15 + (ta - 0.15) * P0.reach;                       // 尖翅：飛羽露出更長
    if (P0.fan) tb += Math.tan(P0.fan * Math.PI / 180) * (ta - 0.15) * len / D * (0.5 - q) * (q < 0.5 ? 1 : 0.4); // 翅尖散開
    put('primaries', 1, j, 0.15 + 0.03 * q, mix(0.58, 0.48, q), ta, tb, 1 + j * 0.3, { shape: P0.shape || 'flight', asym: 0.36, bend: 0.01 });
  });
  // 次級飛羽：由下（外）往上（內）
  if (cfg.secondaries) span(cfg.secondaries).forEach((q, j) => {
    const b0 = mix(0.86, 0.32, q), a1 = mix(0.6, 0.64, q) * (cfg.secondaries.len / 0.4) ** 0.3, b1 = b0 + mix(0.06, 0.02, q);
    put('secondaries', 2, j, 0.24, b0, a1, b1, 4 + j * 0.3, { shape: 'flight', asym: 0.4 });
  });
  // 三級飛羽：蓋住上半的次級飛羽，最上面那片最長
  if (cfg.tertials) span(cfg.tertials).forEach((q, j) => {
    const b0 = mix(0.36, 0.06, q), l = cfg.tertials.len * mix(0.86, 1.04, q);
    put('tertials', 3, j, 0.2, b0, 0.2 + l, b0 + 0.04, 7 + j * 0.4, { shape: 'covert', asym: 0.5 });
  });
  // 大覆羽：一排斜的（上緣靠後、下緣靠前），蓋住飛羽的根；最下面兩三片是初級覆羽
  if (cfg.greater) span(cfg.greater).forEach((q, j) => {
    const a0 = mix(0.1, 0.2, q), b0 = mix(0.86, 0.1, q), l = cfg.greater.len * mix(0.8, 1.05, q);
    put('greater', 4, j, a0, b0, a0 + l, b0 + mix(0.1, 0.04, q), 10 + j * 0.3);
  });
  if (cfg.median) span(cfg.median).forEach((q, j) => {
    const a0 = mix(0.05, 0.13, q), b0 = mix(0.74, 0.08, q), l = cfg.median.len * mix(0.85, 1.05, q);
    put('median', 5, j, a0, b0, a0 + l, b0 + 0.05, 12 + j * 0.3);
  });
  if (cfg.lesser) span(cfg.lesser).forEach((q, j) => {
    const a0 = mix(0.01, 0.07, q), b0 = mix(0.62, 0.04, q), l = cfg.lesser.len * mix(0.9, 1.1, q);
    put('lesser', 6, j, a0, b0, a0 + l, b0 + 0.04, 14 + j * 0.3, { shape: 'lens' });
  });
  if (cfg.alula) span(cfg.alula).forEach((q, j) => {
    put('alula', 7, j, 0.03 + 0.02 * q, 0.74 - 0.05 * q, 0.03 + cfg.alula.len + 0.02 * q, 0.8 - 0.04 * q, 16 + j * 0.3, { shape: 'flight', asym: 0.4 });
  });
  // 肩羽：從背上蓋下來，壓住翅的上緣（靠後的先畫）
  if (cfg.scapulars) span(cfg.scapulars).reverse().forEach((q, j) => {
    const a0 = mix(-0.08, 0.14, q), b0 = mix(-0.14, -0.06, q), l = cfg.scapulars.len * mix(0.85, 1.1, q);
    put('scapulars', 8, j, a0, b0, a0 + l, b0 + 0.1, 18 + j * 0.3, { shape: 'lens' });
  });
  // 脅羽：腹側的體羽蓋住翅的前下緣（翅彎收在「翅袋」裡），最後畫
  if (cfg.pocket) span(cfg.pocket).forEach((q, j) => {
    const a0 = mix(-0.02, 0.2, q), b0 = mix(0.5, 0.78, q), l = cfg.pocket.len * mix(0.9, 1.15, q);
    put('pocket', 9, j, a0, b0, a0 + l, b0 + 0.06, 20 + j * 0.3, { shape: 'contour' });
  });
  return { units, pivots: { wing: O } };
}

// 張開的翅／振翅（pose spread／blur）：張開時羽片要寬、要密，底下墊一片翅膜（base，覆羽色），羽間才不露紙
const SP_DEF = {
  primaries: { n: 10, w: 13, fill: 'flight' }, secondaries: { n: 10, w: 14, fill: 'flight' },
  greater: { n: 12, w: 12, fill: 'covert' }, median: { n: 11, w: 10, fill: 'covert' }, lesser: { n: 12, w: 8, fill: 'covert' }, alula: { n: 2, w: 6, fill: 'flight' },
};
function spreadWing(ctx, spec) {
  const { m, add, mul, norm, cross, dot, sub, hash, mix, flat } = ctx, t = m.main, L = t.L;
  const cfg = {}; for (const k of Object.keys(SP_DEF)) cfg[k] = spec[k] === false ? null : { ...SP_DEF[k], ...(spec[k] || {}) };
  const blur = spec.pose === 'blur', units = [], len = spec.len ?? 400, layer = spec.layer || 'wing';
  const D2R = Math.PI / 180;
  const one = (sd, scale, tag, raise, extra) => {
    const u = (spec.at ?? 0.34) * L, th = sd * Math.abs(spec.th ?? 0.74), f = t.fr(u);
    const out = mul(f.Lat, sd > 0 ? 1 : -1);
    // raise 照天（世界的上）算，不照身體斜度：0＝直直往上舉
    const up0 = norm(sub([0, 0, 1], mul(out, out[2]))), T0 = norm(sub(f.T, add(mul(out, dot(f.T, out)), mul(up0, dot(f.T, up0)))));
    const tl = (spec.tilt ?? 10) * D2R;
    const Nw = norm(add(mul(out, Math.cos(tl)), mul(up0, Math.sin(tl))));       // 翅面法向（近側朝看的人）
    const A = norm(add(mul(up0, Math.cos(raise * D2R)), mul(T0, Math.sin(raise * D2R)))); // 翅前緣（臂）
    let B = norm(cross(Nw, A)); if (dot(B, f.T) < 0) B = mul(B, -1);              // 翅後緣方向（往尾）
    const A2 = norm(add(mul(A, Math.cos((spec.hand ?? 30) * D2R)), mul(B, Math.sin((spec.hand ?? 30) * D2R)))); // 手部
    const Ls = len * scale, arm = spec.arm ?? 0.4;
    const O = add(t.S(u, th), mul(t.Ng(u, th), spec.out ?? 2)), Wr = add(O, mul(A, Ls * arm)), Tip = add(Wr, mul(A2, Ls * (1 - arm) * 0.55));
    const lead = (p) => (p < arm ? add(O, mul(A, Ls * p)) : add(Wr, mul(A2, Ls * (p - arm) * 0.55))); // p 0～1 沿前緣
    const nrm = (k, j) => rot(ctx, Nw, A, (hash(k, j, 5) - 0.5) * 6);
    const base = { layer: extra.layer || layer, ...(extra.before ? { before: extra.before } : extra.after ? { after: extra.after } : {}), shadow: false, ...(sd > 0 ? { silhouette: false } : {}) };
    const put = (row, k, j, root, dir, l, o = {}) => {
      const c = cfg[row];
      units.push(...vane(ctx, { ...base, name: `${tag}${row}${j}`, root, dir, normal: nrm(k, j), len: l, w: c.w * scale, fill: extra.fill || c.fill,
        alpha: extra.alpha || c.alpha, fringe: blur ? undefined : c.fringe, barbs: blur ? { step: 4.5, W: 0.6 } : c.barbs, rachis: blur ? 0.5 : c.rachis,
        shape: o.shape || 'covert', asym: o.asym, bend: o.bend }));
    };
    const span = (c) => (c.n === 1 ? [0.5] : [...Array(c.n).keys()].map((i) => i / (c.n - 1)));
    const pl = (spec.primLen ?? 0.5) * Ls, sl = (spec.secLen ?? 0.3) * Ls;
    if (spec.base !== false) { // 翅膜：沿前緣一片，往後緣寬到飛羽的六七成
      const sa = arm / (arm + (1 - arm) * 0.55), toB = dot(norm(cross(Nw, A)), B) > 0, Bs = spec.base || {};
      const e = 3; // 前緣多墊一點，前緣是一條順的線（覆羽根不露成鋸齒）
      const wb = [[0, sl * 0.5], [sa * 0.6, sl * 0.6], [sa, sl * 0.6], [mix(sa, 1, 0.55), pl * 0.35], [0.94, pl * 0.12], [1, 0]].map(([q, h]) => (toB ? [q, h, q < 1 ? e : 0] : [q, q < 1 ? e : 0, h]));
      units.push({ ...flat({ ...base, name: `${tag}wingBase`, kind: 'quill', pts: [O, add(O, mul(A, Ls * arm * 0.5)), Wr, add(Wr, mul(A2, Ls * (1 - arm) * 0.3)), Tip], normal: Nw, w: wb,
        barbs: { side: 'none' }, rachis: 0, fill: extra.fill || Bs.fill || (cfg.primaries || SP_DEF.primaries).fill, ...((extra.alpha || Bs.alpha) ? { alpha: extra.alpha || Bs.alpha } : {}) }) });
    }
    // 初級飛羽：從手部長出，最外（翅尖）那根先畫、沿 A2，往內一根比一根轉向後緣
    if (cfg.primaries) span(cfg.primaries).forEach((q, j) => {
      const an = mix(0.12, 1.05, q), root = lead(mix(0.97, arm + 0.02, q)), dir = norm(add(mul(A2, Math.cos(an)), mul(B, Math.sin(an))));
      put('primaries', 1, j, add(root, mul(dir, -pl * 0.25 * Math.max(0, 1 - an / 0.9))), dir, pl * mix(1, 0.8, q), { shape: 'flight', asym: 0.36, bend: 0.01 }); // 根不伸出前緣
    });
    if (cfg.secondaries) span(cfg.secondaries).forEach((q, j) => { // 次級飛羽：沿臂部，朝後緣
      const root = lead(mix(arm - 0.01, 0.06, q)), dir = norm(add(B, mul(A, mix(0.12, -0.1, q))));
      put('secondaries', 2, j, root, dir, sl * mix(1, 0.85, q), { shape: 'flight', asym: 0.42 });
    });
    if (!blur) {
      const cov = (row, k, reach, frac, lp) => { if (cfg[row]) span(cfg[row]).forEach((q, j) => {
        const p = mix(reach, 0.04, q), root = add(lead(p), mul(B, 2.5)), dir = p > arm ? norm(add(mul(B, 0.85), mul(A2, 0.5))) : norm(add(B, mul(A, 0.15)));
        put(row, k, j, root, dir, lp * Ls * (p > arm ? 0.85 : 1), { shape: row === 'lesser' ? 'lens' : 'covert' }); }); };
      cov('greater', 4, 0.92, 0, 0.17); cov('median', 5, 0.75, 0, 0.1); cov('lesser', 6, 0.6, 0, 0.06);
      if (cfg.alula) span(cfg.alula).forEach((q, j) => put('alula', 7, j, lead(arm - 0.02 + 0.03 * q), norm(add(A2, mul(B, 0.35))), Ls * 0.11, { shape: 'flight', asym: 0.4 }));
    }
    return O;
  };
  let O;
  if (blur) {
    const n = spec.copies ?? 4, sw = spec.sweep ?? 34, r0 = spec.raise ?? 10;
    for (let i = 0; i < n; i++) { const r = n === 1 ? r0 : r0 - sw + 2 * sw * i / (n - 1);
      if (spec.far) one(1, spec.far.scale ?? 0.85, `bF${i}`, r, { layer: spec.far.layer || 'body', before: spec.far.before || 'body', alpha: spec.alpha || 'blurA', fill: spec.far.fill });
      O = one(-1, 1, `b${i}`, r, { alpha: spec.alpha || 'blurA', before: spec.before }); }
  } else {
    if (spec.far) one(1, spec.far.scale ?? 0.85, 'F', spec.raise ?? 25, { layer: spec.far.layer || 'body', before: spec.far.before || 'body', fill: spec.far.fill, alpha: spec.far.alpha });
    O = one(-1, 1, '', spec.raise ?? 25, { before: spec.before });
  }
  return { units, pivots: { wing: O } };
}
