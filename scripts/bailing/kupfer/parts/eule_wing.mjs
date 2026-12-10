// 正臉直立的梟的收攏翅（三、9 星二 eule 線專屬，編輯部自訂 12-08；共用 wing.mjs 凍結不改，只包一層，跟 owlwing 同一招）。
// 為什麼要包：wing.mjs 收攏翅的翅面＝主幹的 T×Up 那一面（側看的鳥正好朝人）。主幹直立、臉（th 0）正對看的人時，那一面含著看的方向，
//   翅只剩一條邊（eule2 v1～v2 兩側只見一排黑細線；waldkauz 靠中軸往旁邊斜才看得到翅面）。
// 做法：把截面框架繞中軸轉 turn 度（Lat、Up 一起轉）再交給 wing.mjs，翅面就轉向看的人。
// 原稿：{ "use":"eule_wing", "turn":90, …其餘照 wing（at、th、len、depth、wrap、各排…） }；th 是「轉過的框架」裡的角度（試出來的，見 eule 紀錄）。
import wing from './wing.mjs';

export default function euleWing(ctx, spec) {
  const t = ctx.m.main, fr0 = t.fr.bind(t), a = ((spec.turn ?? 90) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const t2 = Object.create(t);
  t2.fr = (u) => {
    const f = fr0(u);
    return { ...f, Lat: ctx.add(ctx.mul(f.Lat, c), ctx.mul(f.Up, s)), Up: ctx.add(ctx.mul(f.Lat, -s), ctx.mul(f.Up, c)) };
  };
  return wing({ ...ctx, m: { ...ctx.m, main: t2 } }, spec);
}
