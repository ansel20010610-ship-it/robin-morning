// 花紋（parts/pattern.mjs，三、7 frosch2 試畫時寫；只做這隻用得到的兩樣，別的花紋之後再加，改先在接力單提）
// 1. line：沿主幹兩側的一道深色線（青瓷雨蛙的眼後線：鼻孔→眼→鼓膜上→沿體側→後腿根）。
//    底色＝核心的底色分區（一串短分區接起來，角度跟寬度沿身體慢慢變）；
//    排線＝把這道線當成核心的「花紋」（主幹的 stripe 明暗），線裡的排線與點刻自然變密，銅版沒有顏色也看得出那道線。
//    edge：線上緣一道細淡邊（雨蛙的淡色鑲邊），只換底色。
// 2. patches：背上幾塊暗斑（核心分區 round），通常寫 onlyIn 只在某個形態出現（灰衣 ["form-grey"]）。
// 原稿寫法：
//   "parts": [{ "use": "pattern",
//     "line": { "pts": [[s, 中心角, 半寬]…], "fill": "eyeline", "soft": 3, "dark": 1, "sub": 2,
//               "edge": { "fill": "lineEdge", "w": 0.05, "from": 0.12, "to": 0.8 } },
//     "patches": { "n": 5, "seed": 3, "s": [0.3, 0.75], "th": [-0.7, 0.7], "ds": [0.05, 0.08], "dth": [0.22, 0.4],
//                  "fill": "patch", "soft": 4, "onlyIn": ["form-grey"] } }]
// - 角度：0 背中線、π 腹中線；line 兩側對稱（寫正數），patches 照正負（負＝近側）。s＝主幹 0 吻端～1 尾端。
// - 調色盤要有 line.fill、edge.fill、patches.fill 那幾鍵（形態、異色各自可改）。
export default function pattern(ctx, spec) {
  const { m, R, L, mix, clamp, smooth, rng } = ctx;
  const { abs, max, min } = Math;
  const zones = [];

  const LN = spec.line;
  if (LN) {
    const P = LN.pts;
    const at = (s) => { // 線在 s 處的中心角與半寬（線性內插；範圍外＝沒有）
      if (s < P[0][0] || s > P[P.length - 1][0]) return null;
      let i = 0; while (i < P.length - 2 && s > P[i + 1][0]) i++;
      const q = (s - P[i][0]) / (P[i + 1][0] - P[i][0]);
      return [mix(P[i][1], P[i + 1][1], q), mix(P[i][2], P[i + 1][2], q)];
    };
    // 底色：每兩點之間切 sub 段，各段一個分區（段與段重疊一點，柔邊接起來看不出接縫）
    const sub = LN.sub ?? 2, soft = LN.soft ?? 3;
    const E = LN.edge;
    for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < sub; k++) {
      const s0 = mix(P[i][0], P[i + 1][0], k / sub), s1 = mix(P[i][0], P[i + 1][0], (k + 1) / sub), c = at((s0 + s1) / 2);
      if (!c || c[1] <= 0) continue;
      const pad = (s1 - s0) * 0.15;
      if (E && (s0 + s1) / 2 >= (E.from ?? 0) && (s0 + s1) / 2 <= (E.to ?? 1)) zones.push({ fill: E.fill, th: [max(0, c[0] - c[1] - E.w), c[0] - c[1] + 0.005], s: [s0 - pad, s1 + pad], soft: E.soft ?? 2 });
      zones.push({ fill: LN.fill, th: [max(0, c[0] - c[1]), c[0] + c[1]], s: [s0 - pad, s1 + pad], soft });
    }
    // 排線：線當成主幹的花紋（核心 stripe 明暗 0～1），dark＝多深
    const st0 = m.main.stripe, dark = LN.dark ?? 1;
    m.main.stripe = (u, th) => {
      const c = at(u / L), base = st0 ? st0(u, th) : 0;
      if (!c) return base;
      const rho = m.main.rho(u), d = (c[1] - abs(abs(th) - c[0])) * rho; // 離線邊多遠（世界單位，正＝在線裡）
      return max(base, dark * clamp(d / 1.6 + 0.5));
    };
  }

  const PA = spec.patches;
  if (PA) {
    const r = rng(PA.seed ?? 1), [sa, sb] = PA.s, [ta, tb] = PA.th, ds = PA.ds || [0.05, 0.08], dt = PA.dth || [0.22, 0.4];
    for (let i = 0; i < PA.n; i++) {
      const s = mix(sa, sb, (i + 0.2 + 0.6 * r()) / PA.n), th = mix(ta, tb, r()), hs = mix(ds[0], ds[1], r()) / 2, ht = mix(dt[0], dt[1], r()) / 2;
      zones.push({ fill: PA.fill || 'patch', round: true, signed: true, th: [th - ht, th + ht], s: [s - hs, s + hs], soft: PA.soft ?? 4, ...(PA.onlyIn ? { onlyIn: PA.onlyIn } : {}) });
    }
  }

  // 分區交給核心（跟原稿 zones 同一套）：加在原稿 zones 後面，後寫的蓋前面的
  if (zones.length) R.zones = (R.zones || []).concat(zones);
  return { units: [] };
}
