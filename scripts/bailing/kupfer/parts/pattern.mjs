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
// ---- 三、7 共用部位（12-08）加的變體（寫完凍結，之後只給參數；上面 line／patches 的意思不變）----
// 每一樣都可以只上色（fill＝分區，每塊約 5 KB）、只刻線（dark＝把那塊當花紋，排線與點刻變密，銅版沒顏色也看得出；不加檔案大小），或兩樣都要。
// 分區的欄位（soft、alpha、onlyIn、tone）照核心 zones。
// 3. bands   橫帶／領圈：{ "at":[[s0,s1]…] 或 { "from":0.3, "to":0.7, "n":5, "width":0.02 }, "th":[0,3.1416], "fill":"band", "dark":0.6, "soft":3 }
//            th＝帶子繞身體的範圍（兩側對稱；[0,π]＝整圈）。frosch3 的淡金刻度紋、natter 的領圈、kuckuck 的細橫紋（細的只刻線，不上色）。
// 4. spots   斑點、點列：{ "pts":[[s, th, r]…] 或 "row":{ "from":[s,th], "to":[s,th], "n":5, "r":[3,7] }, "fill":"spot", "dark":0, "soft":2 }
//            th 帶號（負＝近側）、r＝半徑（世界單位）；row 由小到大（fuenfton2 胸前五個金點）。
// 5. streaks 縱紋（只刻線；要上色寫 fill，但每條一塊分區很貴）：{ "n":30, "seed":1, "s":[0.2,0.8], "th":[0.2,1.4], "len":[0.03,0.08], "w":2, "dark":0.8 }
//            兩側對稱各 n 條；len 是 s 的長度；w＝半寬（世界單位）。lerche、wachtel、waldkauz 的細縱紋。
// 6. rings   同心圈（貓頭鷹的臉盤）：{ "at":[s, th], "r":[34, 26, 18, 10], "fills":["disc1","disc2"], "dark":0.5, "lw":1.4, "soft":3 }
//            r 由大到小；fills 輪流上色（大圈先畫、小圈蓋上去）；dark＝每一圈邊上刻一道細線（lw 寬，世界單位）。
// 7. gradient 沿身一段一段換色（虹帶）：{ "s":[0.05,0.95], "th":[0.6,1.5], "fills":["r1","r2","r3","r4","r5"], "soft":14, "signed":false }
// 8. scales  鱗（不上色，改表面起伏，排線自己會畫出一片片鱗）：{ "s":[0.1,0.95], "th":[-3.1416,3.1416], "size":18, "depth":2 }
//            size 小於約 15（世界單位）排線解析不出來，只會像雜點。
// 刻線（dark）的深淺跟著原稿 tone.stripe 走：核心把花紋處的明度從 tone.skin 拉向 tone.stripe。tone.stripe 比 skin 小＝刻深（例 0.3），比 skin 大＝反而變淺。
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

  extra(ctx, spec, zones);

  // 分區交給核心（跟原稿 zones 同一套）：加在原稿 zones 後面，後寫的蓋前面的
  if (zones.length) R.zones = (R.zones || []).concat(zones);
  return { units: [] };
}

// 三、7 共用部位加的變體（bands／spots／streaks／rings／gradient／scales）
function extra(ctx, spec, zones) {
  const { m, L, mix, clamp, smooth, rng } = ctx;
  const { abs, max, min, exp, hypot, floor, PI } = Math;
  const t = m.main, inks = [];
  const zoneOf = (o, more) => ({ fill: o.fill, ...(o.alpha ? { alpha: o.alpha } : {}), soft: o.soft ?? 3, ...(o.tone != null ? { tone: o.tone } : {}), ...(o.onlyIn ? { onlyIn: o.onlyIn } : {}), ...more });
  const thIn = (th, lo, hi, e) => { const a = abs(th); return a < lo ? smooth(e, 0, lo - a) : a > hi ? smooth(e, 0, a - hi) : 1; }; // 兩側對稱、邊柔 e（弧度）
  const sIn = (u, a, b, e) => (u < a ? smooth(e, 0, a - u) : u > b ? smooth(e, 0, u - b) : 1);

  const BA = spec.bands;
  if (BA) {
    const list = Array.isArray(BA.at) ? BA.at : (() => { const o = [], A = BA.at || BA; for (let i = 0; i < A.n; i++) { const c = mix(A.from, A.to, A.n === 1 ? 0.5 : i / (A.n - 1)); o.push([c - A.width / 2, c + A.width / 2]); } return o; })();
    const [lo, hi] = BA.th || [0, PI];
    if (BA.fill) for (const [a, b] of list) zones.push(zoneOf(BA, { th: [lo, hi], s: [a, b] }));
    if (BA.dark) inks.push((u, th) => { const rho = max(1, t.rho(u)); let w = 0; for (const [a, b] of list) w = max(w, sIn(u, a * L, b * L, 1.2)); return w ? BA.dark * w * thIn(th, lo, hi, 1.2 / rho) : 0; });
  }
  const SP = spec.spots;
  if (SP) {
    let pts = SP.pts || [];
    if (SP.row) { const W = SP.row, [r0, r1] = W.r || [3, 6]; pts = [...Array(W.n).keys()].map((i) => { const q = W.n === 1 ? 0 : i / (W.n - 1); return [mix(W.from[0], W.to[0], q), mix(W.from[1], W.to[1], q), mix(r0, r1, q)]; }); }
    const P = pts.map(([s, th, r]) => ({ u: s * L, th, r }));
    if (SP.fill) for (const p of P) { const rho = max(1, t.rho(p.u)); zones.push(zoneOf(SP, { round: true, signed: true, th: [p.th - p.r / rho, p.th + p.r / rho], s: [(p.u - p.r) / L, (p.u + p.r) / L], soft: SP.soft ?? 2 })); }
    if (SP.dark) inks.push((u, th) => { const rho = t.rho(u); let w = 0; for (const p of P) { if (abs(u - p.u) > p.r + 2) continue; const d = hypot(u - p.u, (th - p.th) * rho) / p.r; w = max(w, clamp((1 - d) * p.r / 1.2 + 0.5)); } return SP.dark * w; });
  }
  const ST = spec.streaks;
  if (ST) {
    const r = rng(ST.seed ?? 1), [s0, s1] = ST.s || [0.2, 0.8], [t0, t1] = ST.th || [0.2, 1.4], [l0, l1] = ST.len || [0.03, 0.08], W = ST.w ?? 2;
    const list = [...Array(ST.n ?? 30).keys()].map(() => { const c = mix(s0, s1, r()), l = mix(l0, l1, r()); return { a: (c - l / 2) * L, b: (c + l / 2) * L, th: mix(t0, t1, r()), w: W * (0.6 + 0.8 * r()) }; });
    if (ST.fill) for (const q of list) { const rho = max(1, t.rho((q.a + q.b) / 2)); zones.push(zoneOf(ST, { round: true, th: [q.th - q.w / rho, q.th + q.w / rho], s: [q.a / L, q.b / L], soft: ST.soft ?? 1.5 })); }
    if (ST.dark ?? 0.8) inks.push((u, th) => { const rho = t.rho(u), at = abs(th); let w = 0; for (const q of list) { if (u < q.a || u > q.b) continue; const k = (u - q.a) / (q.b - q.a), hw = q.w * Math.sin(PI * k) ** 0.5; w = max(w, clamp((hw - abs(at - q.th) * rho) / 1.2 + 0.5)); } return (ST.dark ?? 0.8) * w; });
  }
  const RI = spec.rings;
  if (RI) {
    const [sc, tc] = RI.at, uc = sc * L, radii = RI.r || [34, 26, 18, 10], fills = RI.fills || [];
    if (fills.length) radii.forEach((rr, i) => { const rho = max(1, t.rho(uc)); zones.push(zoneOf({ ...RI, fill: fills[i % fills.length] }, { round: true, signed: true, th: [tc - rr / rho, tc + rr / rho], s: [(uc - rr) / L, (uc + rr) / L] })); });
    if (RI.dark) { const lw = RI.lw ?? 1.4; inks.push((u, th) => { const d = hypot(u - uc, (th - tc) * t.rho(u)); let w = 0; for (const rr of radii) w = max(w, exp(-(((d - rr) / lw) ** 2))); return RI.dark * w; }); }
  }
  const GR = spec.gradient;
  if (GR) {
    const [s0, s1] = GR.s || [0.05, 0.95], F = GR.fills || [], n = F.length;
    F.forEach((f, i) => zones.push(zoneOf({ ...GR, fill: f, soft: GR.soft ?? 14 }, { th: GR.th || [0.6, 1.5], s: [mix(s0, s1, i / n) - (i ? 0.01 : 0), mix(s0, s1, (i + 1) / n) + 0.01], ...(GR.signed ? { signed: true } : {}) })));
  }
  // ---- 三、8 共用部位（12-08）再加兩樣（沒寫逐位不變）----
  // 9. eyes   幾個同心圈眼紋（rings 的多個版＋亮點）：[{ "at":[s,th], "r":[16,11,6], "fills":["e1","e2","e3"], "dark":0.5, "lw":1.2, "glint"?:{ "fill":"glint", "r":2.5, "at"?:[ds,dth] } }]
  for (const E of spec.eyes || []) {
    const [sc, tc] = E.at, uc = sc * L, radii = E.r || [16, 11, 6], fills = E.fills || [], rho = max(1, t.rho(uc));
    radii.forEach((rr, i) => { if (fills.length) zones.push(zoneOf({ ...E, fill: fills[i % fills.length] }, { round: true, signed: true, th: [tc - rr / rho, tc + rr / rho], s: [(uc - rr) / L, (uc + rr) / L] })); });
    if (E.glint) { const g = E.glint, gr = g.r ?? radii[radii.length - 1] * 0.4, [ds, dt] = g.at || [-radii[0] * 0.25 / L, -radii[0] * 0.25 / rho], gu = uc + ds * L, gt = tc + dt;
      zones.push(zoneOf({ ...g, soft: g.soft ?? 1 }, { round: true, signed: true, th: [gt - gr / rho, gt + gr / rho], s: [(gu - gr) / L, (gu + gr) / L] })); }
    if (E.dark) { const lw = E.lw ?? 1.2; inks.push((u, th) => { const d = hypot(u - uc, (th - tc) * t.rho(u)); let w = 0; for (const rr of radii) w = max(w, exp(-(((d - rr) / lw) ** 2))); return E.dark * w; }); }
  }
  // 10. grains 顆粒（砂糖、粗皮、背上銀點）：{ "n":300, "s":[0.1,0.9], "th":[-2.6,2.6]（帶號）, "r":[0.8,1.6], "seed":1, "light"?:false }
  //            墨點（彩稿、銅版都有）；light:true＝提白點（照濕亮色，原稿 wet 要大於 0）。一點約 30 bytes。可寫陣列放好幾群。
  //            三、8 補件（12-08）：寫了 "fill"（調色盤鍵，預設 sheen；異色照換）或 "op"（不透明度，預設 0.9）＝自己顏色的點，不綁 wet、半徑照 r（畫面 px，不夾到 1.3），
  //            只進彩稿、裁在主幹外形裡。背上銀白細點：{ "n":900, "r":[0.7,1.3], "fill":"sheen", "op":0.85 }，再一群少而大的 { "n":60, "r":[1.8,2.6], "fill":"star", "op":1 }。
  if (spec.grains) ctx.R.grains = (ctx.R.grains || []).concat(spec.grains);
  if (inks.length) { // 刻線：把這幾樣當成主幹的花紋（核心 stripe 明暗 0～1），先存舊的、再呼叫舊的
    const st0 = m.main.stripe;
    m.main.stripe = (u, th) => { let v = st0 ? st0(u, th) : 0; for (const f of inks) v = max(v, f(u, th)); return v; };
  }
  const SC = spec.scales;
  if (SC) { // 鱗：每片一個圓頂、後緣一道淺溝；排線跟著起伏，自己畫出一片片
    const [s0, s1] = SC.s || [0.1, 0.95], [t0, t1] = SC.th || [-PI, PI], sz = SC.size ?? 18, dp = SC.depth ?? 2, b0 = m.main.bump;
    m.main.bump = (u, th) => {
      let h = b0 ? b0(u, th) : 0;
      if (u < s0 * L || u > s1 * L || th < t0 || th > t1) return h;
      const y = th * t.rho(u) / (sz * 0.8), row = floor(y), x = u / sz + (row % 2 ? 0.5 : 0), fx = x - floor(x) - 0.5, fy = y - row - 0.5;
      const r2 = min(1, fx * fx * 3.2 + fy * fy * 3.2);
      return h + dp * (1 - r2) - dp * 0.6 * smooth(0.36, 0.5, fx); // 後緣（往尾巴那邊）壓下去
    };
  }
}
