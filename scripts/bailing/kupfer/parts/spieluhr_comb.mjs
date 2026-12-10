// spieluhr_comb（三、9 器一，spieluhr 專屬，編輯部自訂 12-08）：八音盒刺蝟背上的鋼片音梳。
// 借共用 scale（shape "comb"）排片，只多做一件事：鋼片是金屬，單元寫 grain:false（不上紙紋）。
// scale 的 kind scaleFlake 是共用的、原稿 parts 那一項寫 grain 也不會傳到單元，所以在這裡逐片補上。
// 原稿：照 scale 的參數（shape 預設 "comb"），另可寫 "grain"（預設 false）。
import scale from './scale.mjs';
export default function spieluhrComb(ctx, spec) {
  const r = scale(ctx, { shape: 'comb', ...spec });
  const g = spec.grain ?? false;
  for (const u of r.units) u.grain = g;
  return r;
}
