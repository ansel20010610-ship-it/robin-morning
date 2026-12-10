// 發光 lumen（三、8 共用部位，編輯部自訂 12-08；社長 12-08 挑 R1 甲「向量暈光」，從 r8r1 搬甲那一種，乙 night／丙 lit 沒挑不搬）。
// 原稿寫 "lumen" 才載入（build.mjs 寫檔那段）；沒寫逐位不變。全部是向量放射漸層，不用濾鏡（iPhone 規矩）。
//   兩層自己的層：halo＝墊在身體下（植物之上）的大淡暈＋小亮芯；bloom＝最上層，光溢出發光那段的外框。
//   R1 的毛病「bloom 把腹節左緣洗白、外框斷掉」→ bloom 用罩把底下各單元的外框線挖掉：光照樣溢出，外框留在上面。
// 原稿：
//   "lumen": 一個或一串光源 [{
//      s:[0.6,1]（主幹那一段發光；預設）| at:[X,Y,z] 世界點＋r（世界單位半徑，圓光：燈、圓盤、鈴心）| unit:"<單元名>"（那個單元的外形框）,
//      halo:{ inner:1.9, outer:4.2, alphaB:0.6, ratioB:0.8, across?（亮芯橫向＝發光段半寬×across）} 或 false,
//      bloom:{ r:1.15, alpha:0.72, across?（橫向＝半寬×across）, ratio?, outlineMin:0.9（跟 bloom 同層的單元外框在光上再描，最細 px；0＝不描）} 或 false,
//      sparks:{ n:0, spread:2.2, r:[0.8,2.2], seed:3 }（光點：星塵、火花，畫在 bloom 層，向量小圓）,
//      fill:"lumen", core:"lumenCore"（調色盤鍵，異色照換）, shift:[dx,dy] } …]
//   layers 要有 "halo"、"bloom"（stack 也要），follow 讓它們跟著發光那層動（例 { halo:"tail", bloom:"tail" }）。
//   parts/glow.mjs 會把模組算出的光源（光尾、發光節、圓盤）加進這一串，原稿不用自己算世界點。
const { sin, cos, sqrt, min, max, PI, atan2, hypot, round } = Math;

export default function lumen(C) {
  const { R, P2, m, L, CAM, UNITS_D, paint, strokesQ, QG, rng, fmt } = C;
  const f1 = (x) => String(round(x * 10) / 10);
  const list = [].concat(R.lumen).filter(Boolean);
  const srcs = list.map((cfg0, k) => {
    const cfg = { s: [0.6, 1], ...cfg0 }, N = 24, src = [];
    let half, rad, c, ang;
    if (cfg.at) { // 圓光：世界點＋半徑
      c = P2(cfg.at); rad = half = (cfg.r ?? 20) * CAM.k; ang = 0;
    } else if (cfg.unit) { // 某個單元的外形框
      const U = UNITS_D.find((x) => x.name === cfg.unit); if (!U) throw new Error(`lumen 的 unit「${cfg.unit}」找不到（單元名見模組）`);
      const xs = U.poly.map((p) => p[0]), ys = U.poly.map((p) => p[1]), w = max(...xs) - min(...xs), h = max(...ys) - min(...ys);
      c = [(max(...xs) + min(...xs)) / 2, (max(...ys) + min(...ys)) / 2]; half = max(w, h) / 2; rad = min(w, h) / 2; ang = w >= h ? 0 : 90;
    } else { // 主幹 s0～s1 那一段：光源中線用「看到的身體外形」的中點
      const sh = cfg.shift || [0, 0];
      for (let i = 0; i <= N; i++) { const p = P2(m.main.fr((cfg.s[0] + (cfg.s[1] - cfg.s[0]) * i / N) * L).C); src.push([p[0] + sh[0], p[1] + sh[1]]); }
      const a0 = src[0], a1 = src[N], al = hypot(a1[0] - a0[0], a1[1] - a0[1]) || 1, nr = [-(a1[1] - a0[1]) / al, (a1[0] - a0[0]) / al];
      let hw = null;
      for (let i = 0; i <= N; i++) {
        const u = (cfg.s[0] + (cfg.s[1] - cfg.s[0]) * i / N) * L; let lo = 1e9, hi = -1e9;
        for (let j = 0; j < 36; j++) { const q = P2(m.main.S(u, 2 * PI * j / 36)), d = (q[0] - src[i][0]) * nr[0] + (q[1] - src[i][1]) * nr[1]; lo = min(lo, d); hi = max(hi, d); }
        if (hi > lo) { const mid = (lo + hi) / 2; src[i] = [src[i][0] + nr[0] * mid, src[i][1] + nr[1] * mid]; if (i === N >> 1) hw = (hi - lo) / 2; }
      }
      c = src.reduce((a, p) => [a[0] + p[0] / src.length, a[1] + p[1] / src.length], [0, 0]);
      const ax = [src[N][0] - src[0][0], src[N][1] - src[0][1]], len = hypot(...ax);
      ang = atan2(ax[1], ax[0]) * 180 / PI; rad = cfg.halfW ? cfg.halfW * CAM.k : hw || 50 * CAM.k; half = len / 2 + rad;
    }
    return { cfg, c, half, rad, ang, k, fill: cfg.fill || 'lumen', core: cfg.core || 'lumenCore' };
  });
  // 沿光源拉長的放射漸層（gradientTransform 轉到光源的方向）
  const grad = (S, id, r, ratio, stops) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${f1(S.c[0])}" cy="${f1(S.c[1])}" r="${f1(r)}"${S.ang || ratio !== 1 ? ` gradientTransform="translate(${f1(S.c[0])} ${f1(S.c[1])}) rotate(${f1(S.ang)}) scale(1 ${fmt(ratio)}) translate(${f1(-S.c[0])} ${f1(-S.c[1])})"` : ''}>`
    + stops.map(([o, key, a]) => `<stop offset="${o}"${paint({ 'stop-color': key })} stop-opacity="${a}"/>`).join('') + `</radialGradient>`;
  const ell = (S, id, r, ratio) => `<ellipse cx="${f1(S.c[0])}" cy="${f1(S.c[1])}" rx="${f1(r)}" ry="${f1(r * ratio)}"${S.ang ? ` transform="rotate(${f1(S.ang)} ${f1(S.c[0])} ${f1(S.c[1])})"` : ''} fill="url(#${id})"/>`;
  const a2 = (x) => +x.toFixed(2);

  const owns = {
    halo: () => {
      let defs = '', s = '';
      for (const S of srcs) {
        const H = S.cfg.halo; if (H === false) continue;
        const h = H || {}, r1 = S.half * (h.inner ?? 1.9), r2 = S.half * (h.outer ?? 4.2), ob = h.alphaB ?? 0.6, rB = h.ratioB ?? 0.8, rA = h.across ? (S.rad * h.across) / r1 : h.ratioA ?? 0.62;
        defs += grad(S, `lhB${S.k}`, r2, rB, [[0, S.fill, ob], [0.25, S.fill, a2(ob * 0.6)], [0.55, S.fill, a2(ob * 0.22)], [1, S.fill, 0]])
          + grad(S, `lhA${S.k}`, r1, rA, [[0, S.core, 0.9], [0.22, S.core, 0.6], [0.5, S.fill, 0.3], [0.78, S.fill, 0.1], [1, S.fill, 0]]);
        s += ell(S, `lhB${S.k}`, r2, rB) + ell(S, `lhA${S.k}`, r1, rA);
      }
      return { defs, s };
    },
    bloom: () => {
      let defs = '', s = '', box = [1e9, 1e9, -1e9, -1e9];
      for (const S of srcs) {
        const B = S.cfg.bloom; if (B === false) continue;
        const b = B || {}, r = S.half * (b.r ?? 1.15), ratio = b.across ? (S.rad * b.across) / r : b.ratio ?? (S.rad * 1.35) / S.half, a = b.alpha ?? 0.72;
        defs += grad(S, `lbl${S.k}`, r, ratio, [[0, S.core, a], [0.5, S.core, a2(a * 0.62)], [0.8, S.fill, a2(a * 0.2)], [1, S.fill, 0]]);
        s += ell(S, `lbl${S.k}`, r, ratio);
        box = [min(box[0], S.c[0] - r), min(box[1], S.c[1] - r), max(box[2], S.c[0] + r), max(box[3], S.c[1] + r)];
      }
      // 外框留在光上面：發光範圍裡各單元的外框線從 bloom 挖掉（外擴約 1 px）
      if (s) {
        const hit = UNITS_D.filter((U) => U.out && U.out.length && (() => { const xs = U.poly.map((p) => p[0]), ys = U.poly.map((p) => p[1]); return !(max(...xs) < box[0] || min(...xs) > box[2] || max(...ys) < box[1] || min(...ys) > box[3]); })());
        const d = hit.map((U) => strokesQ(U.out, 2.6)).join('');
        if (d) { defs += `<mask id="lbm" maskUnits="userSpaceOnUse" x="0" y="0" width="1200" height="900"><rect width="1200" height="900" fill="#fff"/>${QG(`<path d="${d}" fill="#000" stroke="#000" stroke-width="5" stroke-linejoin="round"/>`)}</mask>`; s = `<g mask="url(#lbm)">${s}</g>`; }
        // 受光那側外框本來就細，光一疊就看不出：跟 bloom 同一層動的單元，外框在光上面再描一道（至少 outlineMin px）
        const fl = (R.follow || {}).bloom, own = hit.filter((U) => U.layer === fl), om = list.reduce((a, x) => max(a, (x.bloom && x.bloom.outlineMin) ?? 0.9), 0);
        const d2 = own.map((U) => strokesQ(U.out, 2.6)).join('');
        if (d2 && om > 0) s += QG(`<path d="${d2}"${C.inkAs ? C.inkAs('fill', 'stroke') : C.inkA ? C.inkA('fill') + C.inkA('stroke') : ' fill="#291f17" stroke="#291f17"'} stroke-width="${fmt(om * 4)}" stroke-linejoin="round" fill-opacity=".9" stroke-opacity=".8"/>`);
      }
      // 光點（星塵、火花）：向量小圓，核心色＋外圈淡
      for (const S of srcs) {
        const P = S.cfg.sparks; if (!P || !(P.n > 0)) continue;
        const r = rng(P.seed ?? 3), [r0, r1] = P.r || [0.8, 2.2], sp = P.spread ?? 2.2; let g = '';
        for (let i = 0; i < P.n; i++) {
          const th = r() * 2 * PI, q = sqrt(r()) * sp, x = q * S.half * cos(th), y = q * S.rad * 1.4 * sin(th), ca = cos(S.ang * PI / 180), sa = sin(S.ang * PI / 180);
          const px = S.c[0] + x * ca - y * sa, py = S.c[1] + x * sa + y * ca, rr = r0 + (r1 - r0) * r() ** 2;
          g += `<circle cx="${f1(px)}" cy="${f1(py)}" r="${f1(rr * 2.2)}"${paint({ fill: S.fill })} fill-opacity=".35"/><circle cx="${f1(px)}" cy="${f1(py)}" r="${f1(rr)}"${paint({ fill: S.core })}/>`;
        }
        s += g;
      }
      return { defs, s };
    },
  };
  return { owns: (n) => !!owns[n], layer: (n) => owns[n]() };
}
