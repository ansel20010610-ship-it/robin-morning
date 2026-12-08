// 飛馬星駒的收攏翅（三、9 星二 pegasus 線專屬，編輯部自訂 12-08；共用 wing.mjs 凍結不改，只包一層）。
// 為什麼要包：look 寫「翼羽末端各是一顆星」，但共用 star 只畫在主幹上（grains 不認模組單元）。
// 做法：照常交給 wing.mjs 畫收攏翅，再到每片初級飛羽（單元名 primaries<j>）的羽尖，各加一顆四芒星＝兩片交叉的細菱形扁片（長芒順羽軸、短芒橫過），
//   星心一顆小圓片；都是 ctx.flat，彩稿、銅版、異色都有，不投影、不進剪影。
// 原稿：{ "use":"pegasus_wing", …照 wing（at、th、len、depth、各排…）, "stars":{ "rows":["primaries"], "len":9, "w":2.2, "cross":0.7, "core":2.4,
//          "fill":"star", "alpha":"starA", "back":0.15, "lift":2, "skip":[] } }
//   len＝長芒半長（世界）、cross＝橫芒對長芒的比、w＝芒最寬（半寬）、core＝星心半徑；back＝星心從羽尖往回退幾成羽長（0＝正在尖上）；
//   lift＝往片面外浮幾單位（蓋在羽片上）；skip＝不放星的片號。
import wing from './wing.mjs';

export default function pegasusWing(ctx, spec) {
  const { add, mul, sub, norm, cross, flat } = ctx;
  const res = wing(ctx, spec);
  const S = spec.stars; if (!S) return res;
  // 星的線法：細外框（共用 flat 的外框 0.5～1.4 在細芒上畫成一根根黑刺），不描金、不發光
  ctx.kind('pegStar', { hatch: null, outw: S.outw || [0.15, 0.35], glow: false, gilt: false, flat: true, hammer: false });
  const rows = S.rows || ['primaries'], skip = new Set(S.skip || []);
  const L1 = S.len ?? 9, W = S.w ?? 2.2, k = S.cross ?? 0.7, core = S.core ?? 2.4;
  const layer = spec.layer || 'wing', extra = [];
  for (const U of res.units) {
    const mm = /^([a-z]+)(\d+)$/.exec(U.name || '');
    if (!mm || !rows.includes(mm[1]) || !U.flat || skip.has(+mm[2])) continue;
    const C = U.flat.C, n = C.length, N = U.flat.N;
    const tip = C[n - 1], back = C[Math.max(0, Math.round((n - 1) * (1 - (S.back ?? 0.15))))];
    const dir = norm(sub(tip, back)), side = norm(cross(N, dir));
    const c0 = add(back, mul(N, S.lift ?? 2));
    const ray = (d, l, w, nm) => flat({
      name: `${U.name}Star${nm}`, layer, after: U.name, pts: [sub(c0, mul(d, l)), c0, add(c0, mul(d, l))],
      w: [[0, 0, 0], [0.38, w * 0.35, w * 0.35], [0.5, w, w], [0.62, w * 0.35, w * 0.35], [1, 0, 0]], normal: N,
      barbs: { side: 'none' }, rachis: 0, fill: S.fill || 'star', alpha: S.alpha || 'starA', shadow: false, silhouette: false, res: 8, kind: 'pegStar',
    });
    // 後放的蓋前面：長芒 → 橫芒 → 星心
    extra.push(ray(dir, L1, W, 'A'), ray(side, L1 * k, W, 'B'));
    extra.push(flat({
      name: `${U.name}StarC`, layer, after: U.name, pts: [sub(c0, mul(dir, core)), c0, add(c0, mul(dir, core))],
      w: [[0, 0, 0], [0.15, core * 0.62, core * 0.62], [0.5, core, core], [0.85, core * 0.62, core * 0.62], [1, 0, 0]], normal: N,
      barbs: { side: 'none' }, rachis: 0, fill: S.coreFill || S.fill || 'star', alpha: S.alpha || 'starA', shadow: false, silhouette: false, res: 6, kind: 'pegStar',
    }));
  }
  // 星要蓋在所有羽片上面（後一排的覆羽會壓住前一排的羽尖，星不能被壓）：放在陣列最後
  return { ...res, units: [...res.units, ...extra.map((u) => ({ ...u, after: undefined, before: spec.before === undefined ? 'head' : (spec.before || undefined) }))] };
}
