// 雲團（parts/meiyu_cloud.mjs，三、7 鱗一 meiyu 線專屬；編輯部自訂 12-08）
// 梅霖白龍「盤著的時候一圈一圈像雲，從不整隻露出來」：身體有幾段藏在雲後。
// 一團雲＝幾顆橫放的橢球（短管，軸朝畫面左右），後放的蓋前面的，外緣自然一圈圈鼓起；排線以沿軸的橫線為主、只在暗面出現，像銅版圖譜裡的雲。
// 原稿寫法：
//   { "use": "meiyu_cloud", "name": "cfront", "layer": "cloud", "puffs": [[X, Y, z, r]…] }
//   puffs＝畫面座標（跟 spine 同一套）＋離地高 z＋半徑（世界單位）＋可省的拉長倍數；陣列次序＝畫的次序（後面的蓋前面的）。
//   或 banks：[{ "at":[X, Y, z], "w":寬, "h":高, "n":頂上幾團, "r":[小, 大], "seed":1 }]＝一團積雲：頂上一排圓團（中間高、兩頭低），
//   底下兩三塊扁長的雲腳蓋在前面（畫面單位約等於世界單位）。puffs 與 banks 可以並用，banks 畫在後。
//   fill／alpha＝調色盤的鍵（預設 cloud／cloudA）；layer 預設 cloud；after／before 照核心。
//   edge＝外框粗細倍數（預設 1；0＝不描外框，只靠排線與白底分出雲團，像銅版圖譜的雲）。
//   long＝雲團沿橫向拉長幾倍（預設 1.5）；flat＝前後方向壓扁多少（預設 0.75）。
// 不投影、不進剪影（剪影只給這隻龍本身）、不錘金箔。
export default function meiyuCloud(ctx, spec) {
  const { Tube, fromScreen, add, mul, swell, mix, rng } = ctx;
  const { sqrt, max, sin, PI } = Math;
  ctx.kind('mcloud', {
    hatch: {
      ring: { h: 9, W: 0.6, g: (s) => swell(s.D, 0.8, 0.99) },
      long: { h: 5.0, W: 1.0, c: 0.3, g: (s) => swell(s.D, 0.38, 0.95, 1) },
    },
    outw: [0.35 * (spec.edge || 1), 1.6 * (spec.edge || 1)], stipple: 0, blur: 1.4, glow: false, gilt: spec.gilt ?? true, hammer: false, wet: 0,
  });
  const units = [], nm = spec.name || 'cloud', fl = spec.flat ?? 0.75;
  const puffs = [...(spec.puffs || [])];
  for (const B of spec.banks || []) {
    const [X, Y, z] = B.at, w = B.w ?? 160, h = B.h ?? 50, n = B.n ?? 5, [r0, r1] = B.r || [16, 28], R = rng(B.seed ?? 1);
    for (let i = 0; i < n; i++) { // 頂上一排：中間高、兩頭低，左右輪流往前一點
      const q = n === 1 ? 0.5 : i / (n - 1), k = sin(PI * (0.1 + 0.8 * q));
      const r = mix(r0, r1, k) * (0.85 + 0.3 * R());
      puffs.push([X + w * (q - 0.5) + (R() - 0.5) * 8, Y - h * k * (0.75 + 0.25 * R()) + r * 0.6, z, r, 1.05 + 0.25 * R()]);
    }
    const nb = w > 200 ? 3 : 2; // 雲腳：扁長的幾塊，蓋在頂上那排前面
    for (let j = 0; j < nb; j++) { const q = (j + 0.5) / nb; puffs.push([X + w * (q - 0.5) * 0.9, Y + (j % 2 ? 4 : -2), z, r0 * 0.95, (w / nb) / (2 * r0) * 1.1]); }
  }
  puffs.forEach(([X, Y, z, r, lg], i) => {
    const P = fromScreen([X, Y, z]);
    const prof = [0, 0.08, 0.2, 0.35, 0.5, 0.65, 0.8, 0.92, 1].map((q) => { const y = sqrt(max(0, 1 - (2 * q - 1) ** 2)) * r; return [q, y * fl, y]; });
    const A = [r * (lg ?? spec.long ?? 1.5), 0, 0]; // 軸放橫的（跟看的方向垂直，輪廓才不塌成 V）；沿軸的線＝一道道橫線
    const t = new Tube({ name: `${nm}${i}`, pts: [add(P, mul(A, -1)), P, add(P, A)], prof, frame: 'pt', step: 0.6 });
    units.push({ name: t.name, layer: spec.layer || 'cloud', kind: 'mcloud', t, u0: 0, u1: t.L,
      ...(spec.before ? { before: spec.before } : spec.after ? { after: spec.after } : {}),
      fill: spec.fill || 'cloud', alpha: spec.alpha || 'cloudA', shadow: false, silhouette: false, rampIn: 4, rampOut: 4, ...(spec.edge === 0 ? { outline: [] } : {}) });
  });
  return { units };
}
