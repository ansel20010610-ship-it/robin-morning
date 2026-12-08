// cluster（三、9 器二 plejaden 專屬，編輯部自訂 12-08）：一張圖裡好幾個小身體（C7 多身體）。
// 核心只有一根主幹（主角那隻）；其餘幾隻由這個模組自己造管：身體、耳（借共用 ear，換成這隻的管）、眼珠、額星（借共用 star 的十字芒＋glow 圓光）、
// 小腳、尾巴（好幾條纏在一起由原稿的產生器算好點）。座標一律世界座標 [x, y, z]（x＝畫面右、y＝遠、z＝上；跟 vierbeiner 一樣）。
// 原稿：{ "use":"cluster",
//   "bodies":[{ "name":"m3", "pts":[[x,y,z]…]（鼻尖→臀）, "prof":[[q,半寬,半高]…], "belly":1, "before"|"after":單元名, "layer":"body",
//     "zones":[…]（s 照這根管）, "eye":{ "q":0.13, "th":0.95, "r":4.6, "lids":true }（兩側都試，朝看的人才畫；lids＝閉眼片，被別隻擋住的寫 false）,
//     "ears":[{ side, q, th, h, w, t, lean:[前,外], sink, fill:"ear", zones }]（鼠的圓耳，這個模組自己造；主角的耳寫在 mainEars）,
//     "star":{ "q":0.16, "th":0.25, "r":2.6, "fill":"star", "op":1, "spark":{len,w}|false, "halo":{ r, fill, core } |false } }],
//   "tubes":[{ "name", "pts":[[x,y,z]…], "prof":[[q,r]…]（圓截面）, "kind":"mouseTail"|"leg", "fill", "alpha", "layer", "before"|"after", "shadow" }] }
// 次序：陣列次序＝畫的次序（後面的蓋前面）；寫 before／after 的照它插。
// 大小：一隻小身體（含兩耳、眼、星）約 60～90 KB（實測見 plejaden 紀錄）。
import star from './star.mjs';
import glow from './glow.mjs';

export default function cluster(ctx, sp) {
  const { Tube, HATCH, add, sub, mul, norm, cross, dot, V, flat, R } = ctx;
  const MB = { ring: { ...HATCH.main.ring, h: 6.0 }, long: { ...HATCH.main.long, h: 7.0 }, diag: { ...HATCH.main.diag, h: 8.2 } }; // 小身體七隻：排線比主幹疏一成多（1600 KB 內）
  ctx.kind('mouseBody', { hatch: MB, outw: [0.7, 3.4], stipple: 4.6, seed: 307, leaf: true }, { shared: true });
  ctx.kind('mouseTail', { hatch: { ring: { ...HATCH.toe.ring, h: 9 }, long: false }, outw: [0.45, 1.6], stipple: 14, glow: false, gilt: false }, { shared: true }); // 尾巴細長：環線疏一點（七條共約 4000 px 長）
  ctx.kind('mouseLid', { flat: true, outw: [0.35, 0.7], glow: false, gilt: false, wet: 0 }, { shared: true });
  ctx.kind('starSpark', { flat: true, outw: [0, 0], glow: false, gilt: false, wet: 0, hammer: false }, { shared: true });
  const toScreen = (p) => [p[0], 900 - p[1] * Math.sin(R.view.elev * Math.PI / 180) - p[2] * Math.cos(R.view.elev * Math.PI / 180), p[2]];
  const units = [];
  const place = (U, o) => { if (o.before) U.before = o.before; else if (o.after) U.after = o.after; return U; };
  const disc = (name, kind, c, nrm, r, fill, alpha, layer, o) => {
    const up = Math.abs(nrm[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], d = norm(cross(nrm, up));
    return place(flat({ name, kind, layer, pts: [add(c, mul(d, -r)), c, add(c, mul(d, r))], normal: nrm, res: 10,
      w: [[0, 0], [0.08, r * 0.54], [0.22, r * 0.83], [0.5, r], [0.78, r * 0.83], [0.92, r * 0.54], [1, 0]],
      barbs: { side: 'none' }, rachis: 0, fill, alpha, shadow: false, silhouette: false }), o);
  };
  // 鼠耳：圓盤（根細、中段最寬、頂圓），掛法照 ear.mjs（前後寬、左右薄；s＝q×管長、th 正數近側自動反號）。共用 ear 的外形是錐（根最寬），鼠耳要的是圓扇，所以這裡自己造。
  const roundEar = (t, E, nm, layer, host) => {
    const L = t.L, sd = E.side === 'near' ? -1 : 1, u = E.q * L, f = t.fr(u);
    const T2 = norm([f.T[0], f.T[1], 0]), fwd = mul(T2, -1), lat0 = norm(cross([0, 0, 1], T2)), lat = mul(lat0, sd);
    const P = add(t.S(u, sd * E.th), mul(t.Ng(u, sd * E.th), -(E.sink ?? 5)));
    const H = E.h ?? 30, [lf, lo] = E.lean || [0, 8], W = E.w ?? 15, TT = E.t ?? 2.2;
    const pts = [P, add(P, add(add(mul(fwd, lf * 0.45), mul(lat, lo * 0.45)), [0, 0, H * 0.5])), add(P, add(add(mul(fwd, lf), mul(lat, lo)), [0, 0, H]))];
    const et = new Tube({ name: nm + (sd < 0 ? 'Near' : 'Far'), pts, prof: [[0, 0, 0], [0.05, W * 0.42, TT], [0.24, W * 0.8, TT], [0.48, W, TT * 0.9], [0.72, W * 0.92, TT * 0.8], [0.88, W * 0.66, TT * 0.65], [0.96, W * 0.36, TT * 0.45], [1, 0, 0]], frame: 'z', step: 0.5, cap: false });
    const U = { name: et.name, layer, kind: E.kind || 'leg', t: et, fill: E.fill || 'ear', alpha: E.alpha || 'earA', rampIn: 3, rampOut: 3 };
    if (E.front) U.after = host; else U.before = host; // front＝近耳畫在頭前面（耳根閉合，不露端面）
    if (E.zones) U.zones = E.zones;
    return U;
  };
  for (const E of sp.mainEars || []) units.push(roundEar(ctx.m.main, E, 'mainEar', 'body', 'body'));
  for (const B of sp.bodies || []) {
    const name = B.name, layer = B.layer || 'body';
    const t = new Tube({ name, pts: B.pts, prof: B.prof, frame: 'z', step: B.step || 0.8, belly: B.belly ?? 1, cap: true });
    const L = t.L, own = { after: name };
    const fake = { ...ctx, m: { ...ctx.m, main: t, L }, R: { ...R, seams: null, grains: [] } };
    const T0 = t.fr(0.15 * L).T, lat = norm(cross([0, 0, 1], T0)), nearSign = lat[1] < 0 ? 1 : -1; // th 正＝lat 那側；lat 朝 −y（看的人）＝近側
    const BU = { name, layer, kind: B.kind || 'mouseBody', t, fill: B.fill || 'body', alpha: B.alpha || 'bodyA', rampIn: 3, rampOut: 3 };
    if (B.zones) BU.zones = B.zones;
    if (B.stipple != null) BU.stipple = B.stipple;
    units.push(place(BU, B));
    // 耳（插在這隻身體之前：耳根被身體蓋住，照 ear 的 behind；核心照陣列次序插，所以身體要先進陣列）
    for (const E of B.ears || []) units.push(roundEar(t, E, name + (E.name || 'Ear'), layer, name));
    // 眼珠：兩側都試，朝看的人的才畫
    if (B.eye) {
      const Ey = B.eye, r = Ey.r ?? 4.6, u = Ey.q * L;
      for (const sg of [1, -1]) {
        const th = sg * (Ey.th ?? 0.95), N = t.Ng(u, th);
        if (dot(N, V) < (Ey.vis ?? 0.08)) continue;
        const c = add(t.S(u, th), mul(N, -r * 0.35));
        const bt = new Tube({ name: name + 'Eye' + (sg > 0 ? 'A' : 'B'), pts: [add(c, [0, 0, r]), c, add(c, [0, 0, -r])], prof: [[0, 0, 0], [0.12, r * 0.62, r * 0.62], [0.5, r, r], [0.88, r * 0.62, r * 0.62], [1, 0, 0]], frame: 'z', step: 0.3, cap: true });
        units.push({ name: bt.name, layer, kind: 'knob', t: bt, fill: Ey.fill || 'eyeBead', alpha: 'eyeBeadA', rampIn: 2, rampOut: 2, wet: 1, after: name, shadow: false, silhouette: false });
        if (Ey.lids !== false) units.push(disc(bt.name + 'Lid', 'mouseLid', add(c, mul(N, r * 0.55)), norm(add(N, mul(V, 0.6))), r * 1.12, Ey.lidFill || 'body', 'bodyA', 'lids', {}));
      }
    }
    // 額星：圓點＋十字芒（借 star 的 bright，換成這隻的管）＋圓光（glow point）
    if (B.star) {
      const S = B.star, th = nearSign * (S.th ?? 0.2), u = S.q * L, N = t.Ng(u, th), P = add(t.S(u, th), mul(N, 0.6));
      units.push(disc(name + 'StarDot', 'starSpark', P, norm(add(N, V)), S.r ?? 2.6, S.fill || 'star', S.alpha || 'starA', layer, own));
      if (S.spark !== false) {
        const r = star(fake, { name: name + 'Star', bright: { pts: [[S.q, th, S.r ?? 2.6]], fill: S.fill || 'star', spark: S.spark || {}, layer, after: name + 'StarDot' } });
        for (const U of r.units) { if (S.alpha) U.alpha = S.alpha; units.push(U); }
      }
      if (S.halo) glow(ctx, { type: 'point', at: toScreen(add(P, mul(N, 1))), r: 18, ...S.halo });
    }
  }
  for (const Tb of sp.tubes || []) {
    const t = new Tube({ name: Tb.name, pts: Tb.pts, prof: Tb.prof.map(([q, r, h]) => [q, r, h ?? r]), frame: 'z', step: Tb.step || 0.8, cap: Tb.cap ?? true });
    const U = { name: Tb.name, layer: Tb.layer || 'tail', kind: Tb.kind || 'mouseTail', t, fill: Tb.fill || 'tailC', alpha: Tb.alpha || 'tailCA', rampIn: 2, rampOut: 2 };
    if (Tb.wet != null) U.wet = Tb.wet;
    if (Tb.shadow === false) U.shadow = false;
    if (Tb.zones) U.zones = Tb.zones;
    units.push(place(U, Tb));
  }
  return { units };
}
