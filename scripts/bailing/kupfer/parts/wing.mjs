// 收攏的翅（樂禽共用，三、7 試畫 nacht2 時寫）：近側一片，貼在主幹側面，自己一層、一個樞軸（wing）。
// 原稿：{ "use": "wing", "at": 0.34, "th": -0.62, "len": 300, "depth": 130, … }
// 由下往上疊（先畫的在下面）：初級飛羽 → 次級飛羽 → 三級飛羽 → 大覆羽（含初級覆羽）→ 中覆羽 → 小覆羽 → 小翼羽 → 肩羽。
// 每一排都由外（下）往內（上）畫：上一片壓住下一片的上緣，跟真的收翅一樣。羽片用 feather.mjs 的 vane()（核心扁片）。
// 位置都寫在「翅面座標」(a, b)：a＝從翅前緣往後（0～1 乘 len），b＝從上緣往下（0～1 乘 depth）。
//   at／th：肩（翅前上角）在主幹的 s 與截面角度（帶號，負＝近側）；out：離體表多遠；droop：翅軸比主幹往下壓幾度；
//   tilt：翅面朝上仰幾度（決定明暗）；wrap：下緣往身體裡彎的量（0～1）；
//   各排：primaries／secondaries／tertials／greater／median／lesser／alula／scapulars＝{ n, len（比例）, w（世界）, fill, alpha?, fringe? }，
//   pocket＝蓋住翅前下緣的脅羽（體色）。寫 false 就不畫那一排。before：翅插在哪個核心單元前（預設 head；銅版、速寫照單元次序畫）。顏色都是調色盤的鍵。layer 預設 wing（原稿 layers 要有）。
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
    const ta = mix(1.0, 0.66, q ** 0.9), tb = mix(0.34, 0.3, q);
    put('primaries', 1, j, 0.15 + 0.03 * q, mix(0.58, 0.48, q), ta, tb, 1 + j * 0.3, { shape: 'flight', asym: 0.36, bend: 0.01 });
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
