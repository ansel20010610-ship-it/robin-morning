// 細長附肢（共用，三、7 共用部位 12-08 寫；寫完凍結，之後只給參數）：觸角、觸手、長鬚、外鰓。
// 一個 parts 項目＝一種附肢（side:"both" 就左右各一）。type 兩種：
//   feeler  一根漸細的管（觸角、觸手、龍的長鬚、水黽的觸角），尖端可加一顆小球（蝸牛的黑眼點）。
//     { "use":"appendage", "type":"feeler", "at":0.02, "th":0.7, "side":"both", "joints":[[往前, 往外, 往上]…], "r":2.4, "tip":0.35,
//       "wave":0, "waves":2, "knob":{ "r":4, "fill":"eyeDot" } }
//     joints＝從根起每一節的位移（世界單位；往前＝頭的方向、往外＝離開身體那側、往上＝天）；r＝根部半徑；tip＝尖端半徑是根部的幾倍；
//     wave／waves＝沿途左右擺的幅度與幾個彎（觸手、長鬚）；knob＝尖端小球（沒寫＝收尖）。
//   gill    外鰓：每側 n 根羽狀的鰓（羽軸＋兩側細鰓絲，就是一片小羽）。
//     { "type":"gill", "at":0.1, "th":1.2, "side":"both", "n":3, "len":42, "w":7, "spread":60, "lift":25, "back":35, "bend":0.12 }
//     n 根從同一處長出，扇開 spread 度；lift＝往上翹幾度、back＝往尾巴倒幾度；len、w＝鰓長與鰓絲半寬；bend＝鰓軸彎多少。
// 根的位置：at／th＝主幹的 s 與截面角度（th 寫正數，遠近側自動加號；0 背、π 腹）；或寫 root:[X, Y, 離地高 z]（畫面座標，跟 spine 同一套，
//   不在主幹上的東西用，例如水母傘緣的觸手），這時「往外」＝離開看的人那側為正（far），近側自動反號。
// 共用：fill／alpha（feeler 預設 feeler／feelerA，gill 預設 gill／gillA）、layer（預設 head）、遠側畫在 before（預設 head）前、近側畫在 after（預設 head）後；
//   wet（feeler 預設 0.5、gill 0.3）；onlyIn、shadow、silhouette 照核心；name 前綴（同一份原稿掛兩次要不同名）。
export default function appendage(ctx, spec) {
  const { m, Tube, add, sub, mul, norm, cross, dot, mix, swell, flat, fromScreen, V } = ctx;
  const { PI, sin, cos } = Math;
  const t = m.main, L = m.L, type = spec.type || 'feeler', units = [];
  const sides = spec.side === 'near' ? [-1] : spec.side === 'far' ? [1] : [1, -1];
  const layer = spec.layer || 'head', nm = spec.name || type;
  const pass = (o) => { for (const k of ['onlyIn', 'shadow', 'silhouette']) if (spec[k] !== undefined) o[k] = spec[k]; return o; };
  const place = (sd) => (sd > 0 ? { before: spec.before || 'head' } : { after: spec.after || 'head' });
  // 根與局部框：fwd 往前、lat 往外、up 往上、out 表面法向
  const frame = (sd) => {
    if (spec.root) { const P = fromScreen(spec.root); return { P, fwd: [-1, 0, 0], lat: [0, sd, 0], up: [0, 0, 1], out: [0, sd, 0] }; }
    const u = (spec.at ?? 0.05) * L, th = sd * (spec.th ?? 0.8), f = t.fr(u);
    const T2 = norm([f.T[0], f.T[1], 0]), fwd = mul(T2, -1), lat = mul(norm(cross([0, 0, 1], T2)), sd);
    return { P: t.S(u, th), fwd, lat, up: [0, 0, 1], out: t.Ng(u, th) };
  };

  if (type === 'feeler') {
    ctx.kind('feeler', {
      hatch: { ring: { h: 2.4, W: 1.0, g: (s) => swell(s.D, 0.3, 0.92) } },
      outw: [0.5, 1.7], stipple: 3.2, blur: 0.8, glow: false, gilt: false, fill: 'feeler', alpha: 'feelerA', wet: 0.5,
    }, { shared: true });
    for (const sd of sides) {
      const F = frame(sd), J = spec.joints || [[20, 10, 30], [10, 6, 30]];
      const pts = [add(F.P, mul(F.out, -1.2))]; let p = F.P;
      for (const j of J) { p = add(p, add(add(mul(F.fwd, j[0]), mul(F.lat, j[1])), mul(F.up, j[2] || 0))); pts.push(p); }
      // 擺動：沿途往「側」擺（垂直於大方向與上），兩端不動
      const amp = spec.wave || 0, nw = spec.waves ?? 2;
      let P2 = pts;
      if (amp) {
        const dense = []; const N = 6 * (pts.length - 1);
        for (let i = 0; i <= N; i++) { const q = i / N, k = Math.min(pts.length - 2, Math.floor(q * (pts.length - 1))), f = q * (pts.length - 1) - k; dense.push(add(mul(pts[k], 1 - f), mul(pts[k + 1], f))); }
        const dir = norm(sub(pts[pts.length - 1], pts[0])); let side = norm(cross(dir, [0, 0, 1])); if (side[0] !== side[0] || Math.hypot(...side) < 0.1) side = [1, 0, 0]; // 直上直下的（垂掛的觸手）：往畫面左右擺
        P2 = dense.map((q, i) => { const s = i / N; return add(q, mul(side, amp * sin(PI * nw * s) * sin(PI * s))); });
      }
      const r = spec.r ?? 2.4, rt = r * (spec.tip ?? 0.35), kn = spec.knob;
      const prof = kn ? [[0, r, r], [0.5, mix(r, rt, 0.55), mix(r, rt, 0.55)], [1, rt, rt]] : [[0, r, r], [0.5, mix(r, rt, 0.55), mix(r, rt, 0.55)], [0.93, rt, rt], [1, 0, 0]];
      const tb = new Tube({ name: `${nm}${sd > 0 ? 'F' : 'N'}`, pts: P2, prof, frame: 'pt', step: 0.7 });
      units.push(pass({ name: tb.name, layer, kind: 'feeler', t: tb, ...place(sd), fill: spec.fill || 'feeler', alpha: spec.alpha || 'feelerA', rampIn: 2, rampOut: 2, ...(spec.wet !== undefined ? { wet: spec.wet } : {}) }));
      if (kn) { // 尖端小球（軸放橫的，免得輪廓塌成 V）
        const c = P2[P2.length - 1], kr = kn.r ?? r * 1.6, X = [kr, 0, 0];
        const kp = [0, 0.12, 0.3, 0.5, 0.7, 0.88, 1].map((q) => { const y = Math.sqrt(Math.max(0, 1 - (2 * q - 1) ** 2)) * kr; return [q, y, y]; });
        const kt = new Tube({ name: `${nm}${sd > 0 ? 'F' : 'N'}K`, pts: [sub(c, X), c, add(c, X)], prof: kp, frame: 'pt', step: 0.4 });
        units.push(pass({ name: kt.name, layer, kind: 'knob', t: kt, ...(sd > 0 ? { before: spec.before || 'head' } : { after: tb.name }), fill: kn.fill || 'eyeDot', rampIn: 2, rampOut: 2, shadow: false }));
      }
    }
    return { units };
  }

  if (type === 'gill') {
    ctx.kind('gillVane', { flat: true, outw: [0.3, 0.8], glow: false, gilt: false, fill: 'gill', alpha: 'gillA', wet: 0.3 }, { shared: true });
    const n = spec.n ?? 3, l0 = spec.len ?? 42, W = spec.w ?? 7, spread = (spec.spread ?? 60) * PI / 180;
    for (const sd of sides) {
      const F = frame(sd), back = mul(F.fwd, -1);
      const lift = (spec.lift ?? 25) * PI / 180, bk = (spec.back ?? 35) * PI / 180;
      const order = [...Array(n).keys()]; // 遠側：上面那根先畫；近側：下面那根先畫（上面那根壓住）
      if (sd < 0) order.reverse();
      for (const i of order) {
        const q = n === 1 ? 0 : i / (n - 1) - 0.5, a = lift - q * spread; // i 小＝往上
        const base = add(mul(F.lat, cos(bk)), mul(back, sin(bk)));
        const dir = norm(add(mul(base, cos(a)), mul(F.up, sin(a))));
        const Nrm = norm(sub(V, mul(dir, dot(V, dir)))); // 鰓片盡量正對看的人（不會只剩一條邊）
        const l = l0 * (1 - 0.18 * Math.abs(q) * 2), root = add(F.P, add(mul(F.out, -1.5), mul(F.up, q * -6)));
        const bend = (spec.bend ?? 0.12) * l;
        const pts = [root, add(add(root, mul(dir, l * 0.5)), mul(back, bend * 0.5)), add(add(root, mul(dir, l)), mul(back, bend))];
        units.push(pass(flat({
          name: `${nm}${sd > 0 ? 'F' : 'N'}${i}`, kind: 'gillVane', layer, ...place(sd), pts, normal: Nrm,
          w: [[0, W * 0.3], [0.15, W * 0.8], [0.6, W], [0.9, W * 0.7], [1, 0]],
          barbs: { step: spec.step ?? 2.2, angle: 52, W: 0.8, side: 'both' }, rachis: spec.rachis ?? 1.6,
          fill: spec.fill || 'gill', alpha: spec.alpha || 'gillA', ...(spec.wet !== undefined ? { wet: spec.wet } : {}),
        })));
      }
    }
    return { units };
  }
  throw new Error(`appendage 的 type 要是 feeler 或 gill（現在是 ${type}）`);
}
