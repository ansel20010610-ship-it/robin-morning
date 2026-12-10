// dome（三、8 共用部位，編輯部自訂 12-08）：旋轉殼——菌帽、鈴花、杯、半顆椰殼、石殼；可帶柄、白點、一圈小蘑菇。
// 一個殼＝一根沿旋轉軸的管（核心 cap:true：頂端不裂、開口那端平切畫成橢圓＝帽底／鈴口／杯口），從頂點走到殼緣。
// 管是「從頂點沿軸往開口」：菌帽、鈴花的軸朝下（頂點在上），杯、椰殼的軸朝上（頂點在下）。開口沒有內側（只看得到端面橢圓）。
// 原稿：{ "use":"dome", "items":[{                                   一個 parts 項目可以放好幾個殼（pilz3 腳邊一圈小蘑菇）
//     at:[X,Y,z]（頂點；畫面座標＋離地，跟 spine 同寫法）或 on:{ s, th, lift? }（長在主幹表面）,
//     axis:[x,y,z]（世界方向，頂點→開口；預設 [0,0,-1] 朝下）, lean:12（軸往遠處仰幾度：直立的管往後仰最乾淨，見 README C 節）,
//     shape:"cap"（菌帽，扁圓）| "bell"（鈴花，長鐘）| "cup"（杯、椰殼，碗）| "hemi"（半球，石殼）, h:40, r:60（殼高、殼緣半徑，世界單位）,
//     prof?:[[s, 半徑比例]…]（自己給輪廓，s 0 頂點～1 殼緣）, flare?:0（殼緣往外翻，0.1～0.3＝鈴花裙、喇叭）,
//     stem?:{ len:60, r:10, r1?:8, bend?:[x,y,z] }（菌柄、花梗：從開口中心往軸的方向長；鈴花的梗寫 up:true 從頂點往上）,
//     spots?:{ n:8, r:0.12, fill:"spot", alpha?, seed:3, s:[0.1,0.85] }（殼面圓點＝核心 zones round，每點約 5 KB）,
//     bands?:[{ s:[s0,s1], fill, alpha? }]（殼面一圈色帶：鈴花內瓣綠點、杯的釉線）,
//     fill:"cap", alpha:"capA", stemFill:"stalk", stemAlpha:"stalkA", name? }],
//   "layer":"body", "before"/"after"?, "wet":0.3?, "shadow"?, "silhouette"? }
// 線法：dome（環線＋長線，啞光～半濕；殼的端面照環線畫成同心圈）。殼一個約 25～45 KB、柄約 10～20 KB。
export default function dome(ctx, sp) {
  const { Tube, swell, fromScreen, add, sub, mul, norm, cross, m, hash } = ctx;
  const { PI, sin, cos, max } = Math;
  ctx.kind('dome', {
    hatch: { ring: { h: 3.4, W: 1.3, g: (s) => swell(s.D, 0.3, 0.92) }, long: { h: 4.6, W: 1.0, c: 0.1, g: (s) => swell(s.D, 0.55, 0.96, 1) } },
    outw: [0.7, 2.6], stipple: 3.4, blur: 1.8, glow: false, gilt: false, fill: 'cap', alpha: 'capA', wet: 0.3, hammer: true,
  }, { shared: true });
  ctx.kind('stalk', {
    hatch: { ring: { h: 3.2, W: 1.3, g: (s) => swell(s.D, 0.26, 0.92) }, long: { h: 4.4, W: 1.0, c: 0.1, g: (s) => swell(s.D, 0.5, 0.95, 1) } },
    outw: [0.6, 2.2], stipple: 3.2, blur: 1.4, glow: false, gilt: false, fill: 'stalk', alpha: 'stalkA', wet: 0.15, hammer: false,
  }, { shared: true });
  const SHAPES = {
    cap: [[0, 0], [0.04, 0.3], [0.15, 0.6], [0.35, 0.83], [0.6, 0.95], [0.85, 1], [1, 0.97]],
    bell: [[0, 0], [0.05, 0.32], [0.2, 0.55], [0.45, 0.7], [0.7, 0.82], [0.9, 0.95], [1, 1]],
    cup: [[0, 0], [0.05, 0.45], [0.2, 0.75], [0.45, 0.92], [0.75, 0.99], [1, 1]],
    hemi: [[0, 0], [0.04, 0.38], [0.15, 0.68], [0.35, 0.88], [0.6, 0.97], [0.85, 1], [1, 1]],
  };
  const layer = sp.layer || 'body', units = [];
  const ord = sp.before ? { before: sp.before } : sp.after ? { after: sp.after } : {};
  for (const [i, D] of (sp.items || [sp]).entries()) {
    const nm = D.name || `dome${i}`, h = D.h ?? 40, r = D.r ?? 60, shape = D.shape || 'cap';
    let apex;
    if (D.at) apex = fromScreen(D.at);
    else { const o = D.on || { s: 0.1, th: 0 }, t = m.main, u = (o.s ?? 0.1) * t.L, th = o.th ?? 0; apex = add(t.S(u, th), mul(t.Ng(u, th), o.lift ?? 0)); }
    const lean = (D.lean ?? 12) * PI / 180, ax0 = norm(D.axis || [0, 0, -1]);
    // 往遠處仰：軸朝上的（杯）頂端往 +y 倒；軸朝下的（帽）開口往 −y（帽頂往遠處）
    const ax = norm(add(mul(ax0, cos(lean)), mul([0, ax0[2] >= 0 ? 1 : -1, 0], sin(lean))));
    const pr = D.prof || SHAPES[shape]; if (!pr) throw new Error(`dome 的 shape 要是 cap／bell／cup／hemi（現在是 ${shape}）`);
    const fl = D.flare ?? 0, prof = pr.map(([s, k]) => { const kk = k * (1 + fl * Math.max(0, (s - 0.7) / 0.3) ** 2); return [s, r * kk, r * kk]; });
    const pts = [0, 0.33, 0.66, 1].map((q) => add(apex, mul(ax, h * q)));
    const t = new Tube({ name: nm, pts, prof, frame: 'z', step: 1, cap: true });
    const zones = [];
    if (D.spots) { const S = D.spots, n = S.n ?? 8, sd = S.seed ?? 3, [s0, s1] = S.s || [0.1, 0.85];
      for (let k = 0, tries = 0; k < n && tries < n * 30; tries++) { // 只撒在朝看的人那面（看不到的白撒）
        const s = s0 + (s1 - s0) * hash(tries, sd, 1), th = (hash(tries, sd, 2) - 0.5) * 2 * PI * 0.92, rr = (S.r ?? 0.12) * (0.7 + 0.6 * hash(tries, sd, 3));
        if (ctx.dot(t.Ng(s * t.L, th), ctx.V) < 0.25) continue; k++;
        const u = s * t.L, Rw = rr * r, P = t.S(u, th), dTh = Rw * 0.01 / Math.max(1e-3, ctx.len(sub(t.S(u, th + 0.01), P))), dS = Rw / Math.max(1e-3, ctx.len(sub(t.S(Math.min(t.L, u + 1), th), P))) / t.L; // 圓點半徑＝殼緣半徑×r（世界單位），換成 th、s 的寬
        zones.push({ fill: S.fill || 'spot', ...(S.alpha ? { alpha: S.alpha } : {}), round: true, signed: true, th: [th - dTh, th + dTh], s: [s - dS, s + dS], soft: 2, tone: 1.2 }); } }
    for (const B of D.bands || []) zones.push({ fill: B.fill, ...(B.alpha ? { alpha: B.alpha } : {}), th: [0, 3.1416], s: B.s, soft: B.soft ?? 3 });
    units.push({ name: nm, layer, kind: 'dome', t, ...ord, fill: D.fill || 'cap', alpha: D.alpha || 'capA', rampIn: 3, rampOut: 3, ...(zones.length ? { zones } : {}) });
    if (D.stem) {
      const S = D.stem, up = !!S.up, base = up ? apex : add(apex, mul(ax, h * 0.9)), dir = up ? mul(ax, -1) : ax, len = S.len ?? 60, bend = S.bend || [0, 0, 0];
      const sp3 = [base, add(add(base, mul(dir, len * 0.5)), mul(bend, 0.5)), add(add(base, mul(dir, len)), bend)];
      const r0 = S.r ?? 10, r1 = S.r1 ?? r0 * 0.85;
      const st = new Tube({ name: nm + 'Stem', pts: sp3, prof: [[0, r0, r0], [0.5, (r0 + r1) / 2, (r0 + r1) / 2], [1, r1, r1]], frame: 'z', step: 1, cap: true });
      const su = { name: st.name, layer, kind: 'stalk', t: st, fill: D.stemFill || 'stalk', alpha: D.stemAlpha || 'stalkA', rampIn: 2, rampOut: 2 };
      if (up) units.push({ ...su, ...ord }); else units.splice(units.length - 1, 0, { ...su, ...ord }); // 菌柄在帽之前畫（帽蓋住柄頂）
    }
  }
  return { units };
}
