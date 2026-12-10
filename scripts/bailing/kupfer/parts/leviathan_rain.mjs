// 雨幕（parts/leviathan_rain.mjs，三、7 鱗一 leviathan 線專屬；編輯部自訂 12-08）
// 暴雨利維坦「總有一半身子藏在雨幕後面」：畫面一側一道斜斜的雨幕，蓋在身體後半上。
// 做法：全部是核心扁片（ctx.flat），不寫 SVG、不用濾鏡。
//   1. veil：幾片大扁片當雨霧。opaque:true＝墊紙底（把後面的身子遮掉，像被雨吞了），否則只相乘一層淡灰藍。
//      幾片從不同的地方起頭疊在一起＝越往裡越濃。
//   2. rain：一欄一欄的窄扁片，只畫一側的羽枝＝一道道斜的雨絲；扁片本身不上色、不描外框。
// 原稿寫法：
//   { "use":"leviathan_rain", "layer":"rain", "z":1500,
//     "veil": [{ "x":[x0,x1], "y":[y0,y1], "lean":-60, "opaque":false, "fill":"rain", "alpha":"rainA" }…],
//     "rain": { "x":[x0,x1], "y":[y0,y1], "lean":-60, "gap":14, "w":[10,18], "angle":14, "step":9, "W":0.8, "seed":3, "jag":40 } }
//   座標＝畫面座標（跟 spine 同一套，適配畫框前）；lean＝底下比頂上往左（負）或右（正）偏幾 px＝雨斜的方向；
//   rain.gap＝雨絲欄距、w＝每欄寬（世界單位，亂數在兩數之間；雨絲長≈w/tan(angle)）、step＝雨絲沿欄的間距（畫面 px）、
//   jag＝每欄頂、底各自亂縮多少（雨幕的邊不齊）；wob＝每欄左右亂擺幾 px（雨絲起點才不會排成一直線）。rain 可以是陣列（好幾塊）。
// 不投影、不進剪影、不錘金箔、不刻銅版的外框。
export default function leviathanRain(ctx, spec) {
  const { fromScreen, V, rng, mix } = ctx;
  ctx.kind('lrain', { flat: true, outw: [0, 0], glow: false, gilt: false, hammer: false, wet: 0, fill: 'rain', alpha: 'rainA' }, { shared: true });
  const units = [], layer = spec.layer || 'rain', z = spec.z ?? 0, nm = spec.name || 'rain';
  const base = (o) => ({ layer, kind: 'lrain', shadow: false, silhouette: false, wet: 0, normal: V, ...(spec.onlyIn ? { onlyIn: spec.onlyIn } : {}), ...o });
  (spec.veil || []).forEach((v, i) => {
    const [x0, x1] = v.x, [y0, y1] = v.y, lean = v.lean ?? spec.lean ?? 0, cx = (x0 + x1) / 2, hw = (x1 - x0) / 2;
    const n = 6, pts = [...Array(n + 1).keys()].map((k) => fromScreen([cx + lean * k / n, mix(y0, y1, k / n), z]));
    units.push(ctx.flat(base({ name: `${nm}V${i}`, pts, w: [[0, hw], [1, hw]], barbs: { side: 'none' }, rachis: 0,
      fill: v.fill || 'rain', alpha: v.alpha || 'rainA', inner: !v.opaque })));
  });
  const rains = Array.isArray(spec.rain) ? spec.rain : spec.rain ? [spec.rain] : [];
  rains.forEach((r, ri) => {
    const R = rng(r.seed ?? 3 + ri), [x0, x1] = r.x, [y0, y1] = r.y, lean = r.lean ?? spec.lean ?? 0, gap = r.gap ?? 14;
    const [w0, w1] = r.w || [10, 18], jag = r.jag ?? 40;
    let k = 0;
    for (let X = x0; X < x1; X += gap * (0.8 + 0.4 * R()), k++) {
      const ya = y0 + R() * jag, yb = y1 - R() * jag, wd = mix(w0, w1, R());
      const la = lean * (ya - y0) / (y1 - y0), lb = lean * (yb - y0) / (y1 - y0);
      const nk = 6, wob = r.wob ?? 6;
      const pts = [...Array(nk + 1).keys()].map((q) => fromScreen([X + mix(la, lb, q / nk) + (R() - 0.5) * 2 * wob, mix(ya, yb, q / nk), z]));
      units.push(ctx.flat(base({ name: `${nm}R${ri}_${k}`, pts, w: [[0, wd], [1, wd]], inner: true, rachis: 0,
        barbs: { side: r.side || 'left', angle: r.angle ?? 14, step: r.step ?? 9, W: r.W ?? 0.8 },
        fill: r.fill || 'rain', alpha: r.alpha || 'rainLineA' })));
    }
  });
  return { units };
}
