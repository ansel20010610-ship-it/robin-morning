// hund_ear（三、9 星一 hund 線專屬，編輯部自訂 12-08）：垂耳。共用 ear 是往上立的錐管（h 寫負往下掛時，耳根露出一塊方端面）；
// 這裡一隻耳＝一片前後寬、左右薄的扁管：耳根埋進頭頂側邊 → 翻出頭外一點（折處）→ 往下、往後掛在頰旁，耳尖圓。管框用平移（pt），彎下來不扭。
//   { "use":"hund_ear", "side":"near"|"far", "at":0.06, "th":0.8, "sink":8, "rise":6, "out":[4, 9, 7], "h":48, "back":8,
//     "w":18, "t":3.5, "flare":1.2, "tip":0.55, "fill":"body", "alpha":"bodyA", "zones":[…], "layer", "before"|"after" }
// - at／th：主幹 s 與截面角度（th 正數，近側自動反號；0＝頭頂、1.57＝正側面）。sink 耳根埋多深。
// - rise：折處高過耳根表面多少；out：[折處, 中段, 耳尖] 離頭側表面往外多少；h：耳尖比折處低多少；back：耳尖往後多少（負＝往前）。
// - w：耳根前後半寬；flare：中段寬幾倍（垂耳下半較寬）；tip：耳尖寬（0.4～0.7 圓）；t：半厚。
// - 次序：遠耳 before head；近耳 after head（蓋在頰上）。管的端面不畫（cap:false），耳根那段跟頭一起被看成接在頭上。
// - 大小：一隻約 12～18 KB（四套顏色都算，同 ear）。
export default function hundEar(ctx, spec) {
  const { m, Tube, add, mul, norm, cross, R } = ctx;
  const t = m.main, L = m.L, sd = spec.side === 'near' ? -1 : 1;
  const host = R.seams ? 'head' : 'body';
  const u = (spec.at ?? 0.06) * L, th = sd * (spec.th ?? 0.8), f = t.fr(u);
  const T2 = norm([f.T[0], f.T[1], 0]), fwd = mul(T2, -1), lat = mul(norm(cross([0, 0, 1], T2)), sd);
  const S = t.S(u, th), N = t.Ng(u, th);
  const [o1, o2, o3] = spec.out || [4, 9, 7];
  const H = spec.h ?? 48, bk = spec.back ?? 8, rise = spec.rise ?? 6;
  const p0 = add(S, mul(N, -(spec.sink ?? 8)));
  const p1 = add(add(S, mul(lat, o1)), [0, 0, rise]);
  const p2 = add(add(add(S, mul(lat, o2)), mul(fwd, -bk * 0.4)), [0, 0, rise - H * 0.45]);
  const p3 = add(add(add(S, mul(lat, o3)), mul(fwd, -bk)), [0, 0, rise - H]);
  const W = spec.w ?? 18, TT = spec.t ?? 3.5, fl = spec.flare ?? 1.2, tp = spec.tip ?? 0.55;
  const name = (spec.name || 'flopEar') + (sd < 0 ? 'Near' : 'Far');
  const prof = [[0, 0, 0], [0.1, W * 0.75, TT], [0.22, W, TT], [0.45, W * fl, TT], [0.72, W * fl * 0.95, TT * 0.9], [0.9, W * tp, TT * 0.7], [1, 0, 0]];
  const tube = new Tube({ name, pts: [p0, p1, p2, p3], prof, frame: 'pt', step: 0.6, cap: false });
  const U = { name, layer: spec.layer || host, kind: spec.kind || 'leg', t: tube, fill: spec.fill || 'body', alpha: spec.alpha || 'bodyA', rampIn: 4, rampOut: 4 };
  if (spec.before) U.before = spec.before; else if (spec.after) U.after = spec.after;
  else if (sd > 0) U.before = host; else U.after = host;
  if (spec.zones) U.zones = spec.zones;
  return { units: [U] };
}
