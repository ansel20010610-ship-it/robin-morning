// 喉下小銅鈴（三、7 禽二 kuckuck 線專屬的道具；照 perch.mjs 前例自成一層：不投影、不進剪影、不進適配畫框、#gold 不錘成金屬）。
// 種類表 kuckuck2：「喉下掛一枚小銅鈴，叫的時候跟著晃」。一條細繩從喉下羽毛裡垂出來，繫著一枚手搖鈴形的小銅鈴，鈴口下露出一點鈴舌。
// 原稿：{ "use":"kuckuck_bell", "top":[X, Y], "dy":0, "cord":34, "h":40, "r":17, "tilt":6,
//         "fill":"brass", "alpha":"brassA", "cordFill":"cord", "cordA":"cordA", "layer":"bell" }
//   top：繩從羽毛裡出來的那一點（畫面座標，適配畫框之前，跟 spine 同一套）；dy：往遠處挪多少（世界）。
//   cord：繩長（世界）；h：鈴身高（頂到鈴口）；r：鈴口半徑；tilt：整串往畫面右擺幾度（晃到一半的樣子）。
//   回 pivots.bell＝繩頂（鈴從這裡晃）。
import { screenPt } from './feather.mjs';

export default function kuckuckBell(ctx, spec) {
  const { Tube, add, mul, swell } = ctx;
  const { sin, cos, PI } = Math;
  ctx.kind('bell', {
    hatch: {
      ring: { h: 2.6, W: 1.25, g: (s) => swell(s.D, 0.22, 0.9) },
      long: { h: 3.4, W: 0.95, c: 0.25, g: (s) => swell(s.D, 0.55, 0.94, 1) },
    },
    outw: [0.6, 2.2], stipple: 2.2, blur: 0.9, glow: true, gilt: true, fill: spec.fill || 'brass', alpha: spec.alpha || 'brassA', wet: 0.95, hammer: false,
  });
  ctx.kind('bellCord', {
    hatch: { ring: { h: 2.4, W: 0.8, g: (s) => swell(s.D, 0.3, 0.9) } },
    outw: [0.4, 1.2], stipple: 99, blur: 0.6, glow: false, gilt: false, fill: spec.cordFill || 'cord', alpha: spec.cordA || 'cordA', wet: 0.2, hammer: false,
  });
  const layer = spec.layer || 'bell';
  const t = (spec.tilt ?? 6) * PI / 180, d = [sin(t), 0, -cos(t)]; // 往下（略往右擺）
  const top = screenPt(ctx, spec.top[0], spec.top[1], spec.dy || 0);
  const cl = spec.cord ?? 34, h = spec.h ?? 40, r = spec.r ?? 17;
  const at = (k) => add(top, mul(d, k));
  const pass = { layer, shadow: false, silhouette: false, rampIn: 1, rampOut: 1 };
  const units = [];
  // 繩：頂端藏在羽毛下（從 top 往上多 6 起頭）
  const cord = new Tube({ name: 'bellCord', pts: [at(-6), at(cl * 0.5), at(cl + 3)], frame: 'z', step: 0.8, prof: [[0, 1.5, 1.5], [1, 1.3, 1.3]] });
  units.push({ ...pass, name: 'bellCord', kind: 'bellCord', t: cord });
  // 鈴頂的小環（一段半圓，套著繩）
  const c0 = at(cl + 2), lr = r * 0.26, loop = [];
  for (let i = 0; i <= 8; i++) { const a = PI * i / 8; loop.push(add(c0, add(mul([cos(t), 0, sin(t)], lr * cos(a)), mul(d, -lr * sin(a) * 0.9)))); }
  units.push({ ...pass, name: 'bellLoop', kind: 'bell', t: new Tube({ name: 'bellLoop', pts: loop, frame: 'z', step: 0.6, prof: [[0, 1.6, 1.6], [1, 1.6, 1.6]] }) });
  // 鈴舌：鈴口下露出一小顆
  const k0 = cl + h * 0.7, k1 = cl + h + r * 0.34;
  units.push({ ...pass, name: 'bellClapper', kind: 'bell', t: new Tube({ name: 'bellClapper', pts: [at(k0), at((k0 + k1) / 2), at(k1)], frame: 'z', step: 0.6,
    prof: [[0, 0, 0], [0.55, r * 0.12, r * 0.12], [0.8, r * 0.3, r * 0.3], [0.93, r * 0.26, r * 0.26], [1, 0, 0]] }) });
  // 鈴身：手搖鈴形，鈴口外翻一圈厚緣
  const b0 = cl + 3, b1 = cl + 3 + h;
  const prof = [[0, 0, 0], [0.05, 0.36, 0.36], [0.14, 0.5, 0.5], [0.4, 0.55, 0.55], [0.62, 0.64, 0.64], [0.8, 0.82, 0.82], [0.9, 0.98, 0.98], [0.95, 1.04, 1.04], [0.985, 1.0, 1.0], [1, 0.0, 0.0]]
    .map(([s, a, b]) => [s, a * r, b * r]);
  units.push({ ...pass, name: 'bellBody', kind: 'bell', t: new Tube({ name: 'bellBody', pts: [at(b0), at((b0 + b1) / 2), at(b1)], frame: 'z', step: 0.6, prof }) });
  return { units, pivots: { bell: top } };
}
