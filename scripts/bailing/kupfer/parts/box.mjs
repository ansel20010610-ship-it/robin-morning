// 硬面方塊（parts/box.mjs，三、9 共用部位 12-08，編輯部自訂；社長 12-08 挑 R3 丙「線刻＋晶面」）
// 方糖、節拍器、鐘樓、八音盒的盒。用核心三、9 的方截面管（square：超橢圓截面＋roll 轉角），排線、點刻、外框、投影、剪影、銅版、速寫全照核心，不用扁片拼面。
// 兩種掛法：
//   1. 另造一塊（主幹以外的部位）：
//      { "use":"box", "at":[X,Y,z]（底面中心，畫面座標＋離地，跟 spine 同寫法）或 "on":{ "s", "th", "sink":0 }（主幹表面往裡埋 sink）,
//        "axis":[0,0,1]（世界方向，底→頂，預設朝上）, "h":120（高）, "w":30 或 [底, 頂]（半寬）, "d":20 或 [底, 頂]（半深）＝上下不等寬就是梯形（節拍器）,
//        "p":10（2＝橢圓，7～12＝圓角方塊，越大角越利）, "roll":0（度，截面繞軸轉：30 上下＝看得到兩個側面）, "round":0.03（頂邊圓角，佔高的比例；0＝利角）,
//        "fill":"box", "alpha":"boxA", "kind":"box", "hammer":true, "wet", "grain", "zones", "name":"box", "layer":"body", "after"／"before", "facets"? }
//   2. 主幹本身就是方塊（zucker1）：主幹寫 "square":{ "p":12, "roll":32 }、"caps":true，這裡只掛晶面：{ "use":"box", "main":true, "facets":{…} }
// - on 掛在主幹上：方塊畫在主幹之後（整塊壓在身上），埋進去的那截也會畫出來，所以 sink 寫 0～2（試過 10：底邊浮在背上）。
// - 端面一律 cap（平切的端面畫成面，不裂 V）。直立的軸離垂直 11.5° 以內時截面框會換算法（th 0 朝遠處），roll 照畫面調到看得到想要的面就好。
// - 線法：預設 kind "box"（照主幹的排線表）。要三個面三種排線（R3 甲／丙：頂面留白、正面細橫線、暗面加交叉）就在原稿 "hatch":{ "box":{…} } 覆寫（主幹方塊寫 "main"）；
//   R3 丙的值：{ "ring":{ "h":4.8, "W":1.9, "d":[0.36,0.95] }, "long":{ "h":5.6, "W":1.3, "c":0, "d":[0.66,0.96], "gam":1 }, "diag":false }。
//   同一隻要兩種不同的 hammer（金屬件與木件），第二塊寫自己的 kind 名。
// - facets（晶面，R3 丙）：在看得到的側面與頂面撒小菱形扁片，每片法向對表面亂斜 tilt 度、自己一個明暗＝一顆顆白閃晶片：
//   { "n":110（側面片數）, "top":40（頂面）, "size":[4,8], "tilt":38, "seed":3, "fill":"facet", "alpha":"facetA", "outw":[0.3,0.6] }
//   調色盤要有 facet、facetA（R3 丙：#ffffff、1）。R3 丙 zucker1＝n 320、top 120、size [3.5,8]、tilt 50、outw [0.4,0.7]（主幹方塊這樣寫，跟樣張逐位相同）。
//   每片約 1.3 KB（實測：R3 丙同一隻去掉 440 片 649,833 → 1,207,032 B，+557 KB）。**402 寬只看得到暗面的白點**，亮面上的晶片放大才讀得到：片多了只是變胖，看不出差別。
// - 大小：另造的一塊方管沒單獨量過（加一塊會改適配比例，相減不準）。
export default function box(ctx, spec) {
  const { m, Tube, add, mul, norm, cross, dot, rng, flat, V, fromScreen, HATCH, R } = ctx;
  const PI = Math.PI, units = [];
  let t, host, after;
  if (spec.main) {
    if (!R.square) throw new Error('box 的 main:true 要原稿主幹寫 "square":{ p, roll }');
    t = m.main; host = spec.layer || 'body'; after = spec.after || 'body';
  } else {
    const pair = (v, d) => (Array.isArray(v) ? v : [v ?? d, v ?? d]);
    const [wb, wt] = pair(spec.w, 30), [db, dt] = pair(spec.d, 20), h = spec.h ?? 120, ax = norm(spec.axis || [0, 0, 1]);
    let base;
    if (spec.at) base = fromScreen(spec.at);
    else { const o = spec.on || { s: 0.5, th: 0 }, u = (o.s ?? 0.5) * m.main.L, th = o.th ?? 0; base = add(m.main.S(u, th), mul(m.main.Ng(u, th), -(o.sink ?? 0))); }
    const top = add(base, mul(ax, h)), rd = spec.round ?? 0.03, k = 0.92;
    const name = spec.name || 'box', kind = spec.kind || 'box';
    ctx.kind(kind, { hatch: HATCH.main, outw: [0.9, 4.8], stipple: 3.5, glow: false, gilt: false, hammer: spec.hammer ?? true }, { shared: true });
    const prof = rd > 0 ? [[0, wt * k, dt * k], [rd * 0.4, wt * 0.98, dt * 0.98], [rd, wt, dt], [1, wb, db]] : [[0, wt, dt], [1, wb, db]];
    t = new Tube({ name, pts: [top, add(base, mul(ax, h * 0.5)), base], prof, frame: 'z', sq: spec.p ?? 10, roll: (spec.roll ?? 0) * PI / 180, cap: true, step: 0.6 });
    host = spec.layer || 'body';
    const U = { name, layer: host, kind, t, fill: spec.fill || 'box', alpha: spec.alpha || 'boxA' };
    if (spec.before) U.before = spec.before; else U.after = spec.after || 'body';
    for (const kk of ['wet', 'grain', 'zones', 'onlyIn', 'shadow', 'silhouette', 'stipple']) if (spec[kk] !== undefined) U[kk] = spec[kk];
    units.push(U); after = name;
  }
  const F = spec.facets;
  if (F) {
    const L = t.L, r = rng(F.seed ?? 3), [z0, z1] = F.size || [4, 8], tilt = (F.tilt ?? 38) * PI / 180, pre = spec.main ? '' : (spec.name || 'box');
    ctx.kind('facet', { flat: true, outw: F.outw || [0.3, 0.6], glow: false, gilt: false }, { shared: true });
    const T0 = norm(mul(t.fr(0).T, -1)), Ttop = Math.abs(T0[2]) > 0.999 ? [0, 0, Math.sign(T0[2])] : T0; // 頂面的法向（管從頂往底長；近直立就取正上，跟 R3 樣張逐位相同）
    let i = 0;
    const one = (P, N) => {
      let a = norm(cross(N, [0.3 + r(), r() - 0.5, r() - 0.5])); const b = norm(cross(N, a));
      const tw = (r() - 0.5) * 2 * tilt, ph = r() * 2 * PI; // 法向亂斜
      const axv = add(mul(a, Math.cos(ph)), mul(b, Math.sin(ph)));
      const Nf = norm(add(mul(N, Math.cos(tw)), mul(cross(axv, N), Math.sin(tw))));
      const sz = z0 + (z1 - z0) * r() * r(), dir = norm(cross(Nf, axv)), b0 = add(P, mul(N, 0.6));
      const tip = add(b0, mul(dir, sz)), mid = add(b0, mul(dir, sz * 0.5)), wd = sz * (0.32 + 0.3 * r());
      units.push(flat({
        name: `${pre}facet${i++}`, kind: 'facet', layer: F.layer || host, after: F.after || after,
        pts: [b0, mid, tip], w: [[0, 0.2], [0.45, wd, wd * (0.7 + 0.5 * r())], [1, 0.2]], normal: Nf, res: 4,
        barbs: { side: 'none' }, rachis: 0, fill: F.fill || 'facet', alpha: F.alpha || 'facetA', shadow: false, silhouette: false,
        ...(spec.onlyIn ? { onlyIn: spec.onlyIn } : {}),
      }));
    };
    for (let k = 0, tries = 0; k < (F.n ?? 110) && tries < 4000; tries++) { // 側面
      const u = (0.07 + 0.86 * r()) * L, th = -PI + 2 * PI * r(), N = t.Ng(u, th);
      if (dot(N, V) < 0.2 || Math.abs(dot(N, Ttop)) > 0.3) continue;
      one(t.S(u, th), N); k++;
    }
    if (dot(Ttop, V) > 0.05) for (let k = 0; k < (F.top ?? 40); k++) { // 頂面（u＝0 的端面，往內縮）
      const th = -PI + 2 * PI * r(), q = 0.9 * Math.sqrt(r());
      one(t.S(0, th, q), Ttop);
    }
  }
  return { units };
}
