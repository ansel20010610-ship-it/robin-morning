// 正面蹲坐的鳥的收攏翅（三、7 禽二 waldkauz 線專屬；共用的 wing.mjs 凍結，不改它，只包一層）。
// 為什麼要包：waldkauz 是正面蹲坐（主幹從頭頂直直往下，臉＝主幹的背側 th 0 朝鏡頭），
//   wing.mjs 的翅面一律從肩往「腹側」（－Up）展開；這種擺法的腹側在後面，翅會從體側往後豎起來、從前面看成一片薄邊。
// 做法：把主幹的截面框架 Lat、Up 都反過來（＝截面角度加 π）再交給 wing.mjs，翅就從體側往前（鏡頭這邊）蓋住脅部。
// 原稿寫法跟 wing 一樣：{ "use": "owlwing", "at", "th", "len", "depth", … }；th 是「反過來的框架」裡的角度
//   （真正的位置＝th＋π；例：th −1.75 ⇒ 真正 1.39，主幹 Lat 那一側的前脅）。
import wing from './wing.mjs';

export default function owlwing(ctx, spec) {
  const t = ctx.m.main, fr0 = t.fr.bind(t);
  const t2 = Object.create(t);
  t2.fr = (u) => { const f = fr0(u); return { ...f, Lat: ctx.mul(f.Lat, -1), Up: ctx.mul(f.Up, -1) }; };
  return wing({ ...ctx, m: { ...ctx.m, main: t2 } }, spec);
}
