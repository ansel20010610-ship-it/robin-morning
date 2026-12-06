// 紀念章 (the owner's pick, 2026-11-19: sample A, the velvet box): a month in which every issue was read through (its
// stamp earned) is a gold medal. A month counts once it is over (or on its last day, read through).
//
// #/medals/box (宮殿穿堂 錢幣陳列室; the owner 2026-11-30: 「我房間每個點進去的子畫面都要重新設計 也要是流暢查看」, and for this
// page 「一起重做，直接最好的」): the case in the coin room, looked at closely. Every picture here is the room's own camera
// (muenzkabinett.case) rendered again at two and a half times its resolution, only the part this page shows (共同底子/blender with
// render_box.py; the room's model, light and materials untouched): the same cherry boxes standing open, the ivory silk of the lids
// with the gilt robin, Medaillen and the year, the wine velvet with its twelve hollows, the gold medals, the same lamps and glass,
// the same seven hours. So pushing in from the case lands exactly here, and nothing on the page is drawn by the page.
// - First sight: this year's box, all of it, in the middle of what the phone shows (below the status bar, above the player).
// - Another year: drag sideways and the eye moves along the case to the next box (older to the left, as the case is filled);
//   it is one picture underneath, so the case itself slides. Between the shelves (the third year to the fourth) the view
//   dissolves down to the other shelf. A year that has not come has no box: its place stands empty on its brass ledge, as in the room.
// - One medal: tap it and the eye goes close, 3.3 times nearer (the medal rendered again from the same camera at 825 %, the box
//   behind it darkened); tap, swipe up or the back key to step back; sideways while close, the next medal earned in that box.
//   The lid the same way, 1.7 times nearer (rendered at 500 %): Medaillen and the year in Roman figures, too small to read otherwise.
// - Back (the key bottom left, as in the rooms, or a swipe up — 走路規格 第二節: 社長 12-05「退回上一個房間我要往上滑」, so up steps
//   back everywhere in the palace, as the shelf's close look in 書房 does): to the case in the room. A swipe down does nothing here:
//   the page is the palace's, so no 下拉更新 (its touchstart stops at the page, before pull.js's listener on document).
// Leaving the page lets go of its pictures (the canvases, the sharp medal, the decoded pictures) and its listeners at once.
// Only transform and opacity move, on canvases made before anything moves. Months before the first issue are blank (the
// velvet there has no name pressed into it); each box's count is read out (aria). Nothing is stored.
import { esc, twNow } from "./util.js";
import { slotMix } from "./enfilade.js";
import { sunTimes } from "./wetter.js";
import { calm } from "./motion.js";

const ZH = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十", "十一", "十二"];

// The months earned: `issues` the published issues ({date}), `done` the dates read through, `today` YYYY-MM-DD.
export function medalMonths(issues, done, today) {
  const by = new Map();
  for (const i of issues) { const m = i.date.slice(0, 7); if (!by.has(m)) by.set(m, []); by.get(m).push(i.date); }
  const out = [];
  for (const [m, dates] of by) {
    const [y, mo] = m.split("-").map(Number), last = `${m}-${String(new Date(Date.UTC(y, mo, 0)).getUTCDate()).padStart(2, "0")}`;
    if (today < last || (today === last && !done.has(last))) continue; // the month is not over yet
    if (dates.every((d) => done.has(d))) out.push({ month: m, days: dates.length });
  }
  return out;
}

// ——— the pictures (written by 07_muenzkabinett/子畫面/程式/tools/medalbox_cut.py; never by hand) ———
// Pixels of the case station at k times its size (the room's 804 × 1748 picture, so 2010 × 4370). `tiles`: the case as the room
// furnishes it (2026's box in place, the other places empty); `boxes`: each later year's box; `years[y]`: the box's middle `c`, its
// twelve hollows `cells` [month, x, y, radius, before the first issue], the medals `med` (alpha round each disc) and the same medals
// `big` at `zoom` times that again. Each picture once for each of the seven hours, as every station.
// BOX-BEGIN
const BOX = {"dir":"assets/palace/muenzkabinett.mdb/","k":2.5,"zoom":3.3,"first":"2026-10","area":[0,530,2010,3450],"tiles":[{"r":[0,530,670,1503],"s":{"sunrise":"case-0-530.sunrise.2485645e.webp","morning":"case-0-530.morning.3f413eda.webp","noon":"case-0-530.noon.8162afda.webp","afternoon":"case-0-530.afternoon.9d66d20d.webp","golden":"case-0-530.golden.3b4e0a5f.webp","dusk":"case-0-530.dusk.c2d7aad6.webp","night":"case-0-530.night.fafecd67.webp"}},{"r":[670,530,1340,1503],"s":{"sunrise":"case-670-530.sunrise.998346f8.webp","morning":"case-670-530.morning.8d7e5d17.webp","noon":"case-670-530.noon.da616936.webp","afternoon":"case-670-530.afternoon.0621edfd.webp","golden":"case-670-530.golden.e6d7c475.webp","dusk":"case-670-530.dusk.d18440e6.webp","night":"case-670-530.night.4b175409.webp"}},{"r":[1340,530,2010,1503],"s":{"sunrise":"case-1340-530.sunrise.e29ac0ed.webp","morning":"case-1340-530.morning.8bd18243.webp","noon":"case-1340-530.noon.9630a801.webp","afternoon":"case-1340-530.afternoon.2dbac2e4.webp","golden":"case-1340-530.golden.7ffb457d.webp","dusk":"case-1340-530.dusk.733c8d3f.webp","night":"case-1340-530.night.3c79daca.webp"}},{"r":[0,1503,670,2476],"s":{"sunrise":"case-0-1503.sunrise.b8ee3fcd.webp","morning":"case-0-1503.morning.5e4901c9.webp","noon":"case-0-1503.noon.21d37907.webp","afternoon":"case-0-1503.afternoon.a45a9d67.webp","golden":"case-0-1503.golden.fe3e4889.webp","dusk":"case-0-1503.dusk.db6c61d3.webp","night":"case-0-1503.night.026e7091.webp"}},{"r":[670,1503,1340,2476],"s":{"sunrise":"case-670-1503.sunrise.0512ad45.webp","morning":"case-670-1503.morning.e0d91968.webp","noon":"case-670-1503.noon.14d56a6d.webp","afternoon":"case-670-1503.afternoon.daca0a36.webp","golden":"case-670-1503.golden.65b68ee5.webp","dusk":"case-670-1503.dusk.db67904d.webp","night":"case-670-1503.night.569619f7.webp"}},{"r":[1340,1503,2010,2476],"s":{"sunrise":"case-1340-1503.sunrise.7c5fa526.webp","morning":"case-1340-1503.morning.1316694f.webp","noon":"case-1340-1503.noon.8cc506ec.webp","afternoon":"case-1340-1503.afternoon.6f03f8b7.webp","golden":"case-1340-1503.golden.74fcf4cc.webp","dusk":"case-1340-1503.dusk.36f95700.webp","night":"case-1340-1503.night.50fc8624.webp"}},{"r":[0,2476,670,3450],"s":{"sunrise":"case-0-2476.sunrise.869b3bc1.webp","morning":"case-0-2476.morning.fd085e67.webp","noon":"case-0-2476.noon.2a6622fd.webp","afternoon":"case-0-2476.afternoon.73c53c59.webp","golden":"case-0-2476.golden.4c1321ed.webp","dusk":"case-0-2476.dusk.c62b5a6b.webp","night":"case-0-2476.night.990fd21f.webp"}},{"r":[670,2476,1340,3450],"s":{"sunrise":"case-670-2476.sunrise.a1adbef7.webp","morning":"case-670-2476.morning.8ae55425.webp","noon":"case-670-2476.noon.559ae06a.webp","afternoon":"case-670-2476.afternoon.b52e2bda.webp","golden":"case-670-2476.golden.733e902c.webp","dusk":"case-670-2476.dusk.41eeb25d.webp","night":"case-670-2476.night.6220444e.webp"}},{"r":[1340,2476,2010,3450],"s":{"sunrise":"case-1340-2476.sunrise.f580304d.webp","morning":"case-1340-2476.morning.a35e891d.webp","noon":"case-1340-2476.noon.4760c53c.webp","afternoon":"case-1340-2476.afternoon.04bcc896.webp","golden":"case-1340-2476.golden.fc18f10d.webp","dusk":"case-1340-2476.dusk.c85f3cd4.webp","night":"case-1340-2476.night.d174f030.webp"}}],"boxes":{"2027":{"r":[759,778,1252,2039],"s":{"sunrise":"box2027.sunrise.d658c0b9.webp","morning":"box2027.morning.780fd4d4.webp","noon":"box2027.noon.afab6639.webp","afternoon":"box2027.afternoon.28c879af.webp","golden":"box2027.golden.c90e7db0.webp","dusk":"box2027.dusk.8a3e1b6a.webp","night":"box2027.night.65281295.webp"}},"2028":{"r":[1252,821,1821,2039],"s":{"sunrise":"box2028.sunrise.8b0097a6.webp","morning":"box2028.morning.b1cfbd62.webp","noon":"box2028.noon.62b103e2.webp","afternoon":"box2028.afternoon.03a027ce.webp","golden":"box2028.golden.53d1db48.webp","dusk":"box2028.dusk.c8f5a55c.webp","night":"box2028.night.94c69af0.webp"}},"2029":{"r":[190,2038,764,3314],"s":{"sunrise":"box2029.sunrise.39806b20.webp","morning":"box2029.morning.7d294f76.webp","noon":"box2029.noon.ad2d728b.webp","afternoon":"box2029.afternoon.3b0ef54a.webp","golden":"box2029.golden.aed2bfb8.webp","dusk":"box2029.dusk.70a72eb6.webp","night":"box2029.night.527a1705.webp"}},"2030":{"r":[764,2039,1247,3314],"s":{"sunrise":"box2030.sunrise.e6e131b7.webp","morning":"box2030.morning.0e3c5b0b.webp","noon":"box2030.noon.7498bdb6.webp","afternoon":"box2030.afternoon.d1c02ecd.webp","golden":"box2030.golden.6bb7944e.webp","dusk":"box2030.dusk.92924c6e.webp","night":"box2030.night.78cc5be3.webp"}},"2031":{"r":[1247,2038,1821,3314],"s":{"sunrise":"box2031.sunrise.6a8ee8bf.webp","morning":"box2031.morning.6cac1272.webp","noon":"box2031.noon.36aee1bb.webp","afternoon":"box2031.afternoon.5daea202.webp","golden":"box2031.golden.6d732167.webp","dusk":"box2031.dusk.80809560.webp","night":"box2031.night.2b4e7f80.webp"}}},"years":{"2026":{"c":[510.2,1417.7],"q":[[304.0,862.2],[736.5,862.2],[725.5,1973.2],[275.0,1973.2]],"cells":[[1,380.8,1505.6,57.7,1],[2,511.9,1505.6,57.7,1],[3,643.0,1505.6,57.7,1],[4,377.9,1632.8,58.0,1],[5,509.6,1632.8,58.0,1],[6,641.3,1632.8,58.0,1],[7,375.0,1761.2,58.3,1],[8,507.3,1761.2,58.3,1],[9,639.6,1761.2,58.3,1],[10,372.0,1890.8,58.5,0],[11,505.0,1890.8,58.5,0],[12,637.9,1890.8,58.5,0]],"med":{"r":[316,1835,693,1947],"s":{"sunrise":"med2026.sunrise.72fb5616.webp","morning":"med2026.morning.b7362ee0.webp","noon":"med2026.noon.8e14761f.webp","afternoon":"med2026.afternoon.5b9cb0e9.webp","golden":"med2026.golden.e1b41166.webp","dusk":"med2026.dusk.789716c2.webp","night":"med2026.night.6c8972dc.webp"}},"big":{"r":[310.0,1830.0,700.0,1950.0],"s":{"sunrise":"big2026.sunrise.46cae072.webp","morning":"big2026.morning.2042f3eb.webp","noon":"big2026.noon.13a3efce.webp","afternoon":"big2026.afternoon.ade126f5.webp","golden":"big2026.golden.1f045d43.webp","dusk":"big2026.dusk.78870a8b.webp","night":"big2026.night.21c14a90.webp"}},"lid":{"r":[270.0,850.0,750.0,1420.0],"z":1.7,"c":[515.4,1134.3],"w":[289.8,862.2,736.6,1406.4],"s":{"sunrise":"lid2026.sunrise.694ee3ea.webp","morning":"lid2026.morning.f83d9e91.webp","noon":"lid2026.noon.2b38b009.webp","afternoon":"lid2026.afternoon.b9da6a80.webp","golden":"lid2026.golden.d24f34ab.webp","dusk":"lid2026.dusk.111f9169.webp","night":"lid2026.night.7acff3c0.webp"}}},"2027":{"c":[1005.0,1417.7],"q":[[788.7,862.2],[1221.3,862.2],[1230.2,1973.2],[779.8,1973.2]],"cells":[[1,873.9,1505.6,57.7,0],[2,1005.0,1505.6,57.7,0],[3,1136.1,1505.6,57.7,0],[4,873.3,1632.8,58.0,0],[5,1005.0,1632.8,58.0,0],[6,1136.7,1632.8,58.0,0],[7,872.7,1761.2,58.3,0],[8,1005.0,1761.2,58.3,0],[9,1137.3,1761.2,58.3,0],[10,872.1,1890.8,58.5,0],[11,1005.0,1890.8,58.5,0],[12,1137.9,1890.8,58.5,0]],"med":{"r":[817,1453,1195,1948],"s":{"sunrise":"med2027.sunrise.86cbe746.webp","morning":"med2027.morning.c7a57202.webp","noon":"med2027.noon.661ca988.webp","afternoon":"med2027.afternoon.009026bb.webp","golden":"med2027.golden.cef10991.webp","dusk":"med2027.dusk.1904815e.webp","night":"med2027.night.607ff3b2.webp"}},"big":{"r":[810.0,1450.0,1199.7,1950.0],"s":{"sunrise":"big2027.sunrise.13ad1d0a.webp","morning":"big2027.morning.798c5d18.webp","noon":"big2027.noon.afad171a.webp","afternoon":"big2027.afternoon.44c0bd18.webp","golden":"big2027.golden.f4894f45.webp","dusk":"big2027.dusk.aa710c51.webp","night":"big2027.night.a256435f.webp"}},"lid":{"r":[770.0,850.0,1240.0,1420.0],"z":1.7,"c":[1005.0,1134.3],"w":[784.3,862.2,1225.7,1406.4],"s":{"sunrise":"lid2027.sunrise.7a0e62aa.webp","morning":"lid2027.morning.5f61c085.webp","noon":"lid2027.noon.85cb6519.webp","afternoon":"lid2027.afternoon.3f8ec11b.webp","golden":"lid2027.golden.41601f0d.webp","dusk":"lid2027.dusk.f9e10eda.webp","night":"lid2027.night.b50d4c13.webp"}}},"2028":{"c":[1499.8,1417.7],"q":[[1273.5,862.2],[1706.0,862.2],[1735.0,1973.2],[1284.6,1973.2]],"cells":[[1,1367.0,1505.6,57.7,0],[2,1498.1,1505.6,57.7,0],[3,1629.2,1505.6,57.7,0],[4,1368.7,1632.8,58.0,0],[5,1500.4,1632.8,58.0,0],[6,1632.1,1632.8,58.0,0],[7,1370.4,1761.2,58.3,0],[8,1502.7,1761.2,58.3,0],[9,1635.0,1761.2,58.3,0],[10,1372.1,1890.8,58.5,0],[11,1505.0,1890.8,58.5,0],[12,1638.0,1890.8,58.5,0]],"med":{"r":[1311,1453,1693,1948],"s":{"sunrise":"med2028.sunrise.ad5aaf2e.webp","morning":"med2028.morning.d4a3d6a6.webp","noon":"med2028.noon.1ad76a8a.webp","afternoon":"med2028.afternoon.42e75fac.webp","golden":"med2028.golden.a6030f69.webp","dusk":"med2028.dusk.c302d514.webp","night":"med2028.night.ebde8a94.webp"}},"big":{"r":[1300.0,1450.0,1700.0,1950.0],"s":{"sunrise":"big2028.sunrise.a6326ded.webp","morning":"big2028.morning.41b94431.webp","noon":"big2028.noon.3528c998.webp","afternoon":"big2028.afternoon.dc898680.webp","golden":"big2028.golden.2f6164eb.webp","dusk":"big2028.dusk.5961870a.webp","night":"big2028.night.e9e28366.webp"}},"lid":{"r":[1260.0,850.0,1740.0,1420.0],"z":1.7,"c":[1494.6,1134.3],"w":[1273.4,862.2,1720.2,1406.4],"s":{"sunrise":"lid2028.sunrise.53beb507.webp","morning":"lid2028.morning.0857be0a.webp","noon":"lid2028.noon.6e23105b.webp","afternoon":"lid2028.afternoon.a4ad97aa.webp","golden":"lid2028.golden.cd9025c1.webp","dusk":"lid2028.dusk.728b9c69.webp","night":"lid2028.night.7c1231e0.webp"}}},"2029":{"c":[519.4,2666.7],"q":[[330.6,2104.4],[746.8,2104.4],[725.5,3228.9],[275.0,3228.9]],"cells":[[1,391.1,2738.5,56.8,0],[2,520.0,2738.5,56.8,0],[3,648.9,2738.5,56.8,0],[4,385.5,2868.5,57.3,0],[5,515.6,2868.5,57.3,0],[6,645.7,2868.5,57.3,0],[7,379.8,3000.9,57.8,0],[8,511.1,3000.9,57.8,0],[9,642.4,3000.9,57.8,0],[10,374.0,3135.7,58.4,0],[11,506.5,3135.7,58.4,0],[12,639.0,3135.7,58.4,0]],"med":{"r":[320,2686,703,3194],"s":{"sunrise":"med2029.sunrise.c834087b.webp","morning":"med2029.morning.49e2c694.webp","noon":"med2029.noon.c882e95f.webp","afternoon":"med2029.afternoon.731afb1a.webp","golden":"med2029.golden.4b3f4570.webp","dusk":"med2029.dusk.bbaf1fa2.webp","night":"med2029.night.29ebc3e3.webp"}},"big":{"r":[310.0,2680.0,710.0,3200.0],"s":{"sunrise":"big2029.sunrise.1e9e37b7.webp","morning":"big2029.morning.d726d7ce.webp","noon":"big2029.noon.4d6b1534.webp","afternoon":"big2029.afternoon.388ee4ea.webp","golden":"big2029.golden.5cb9d401.webp","dusk":"big2029.dusk.7578649a.webp","night":"big2029.night.28dbc5ba.webp"}},"lid":{"r":[290.0,2090.0,760.0,2660.0],"z":1.7,"c":[529.4,2374.4],"w":[303.9,2104.4,746.8,2644.4],"s":{"sunrise":"lid2029.sunrise.3bb386a5.webp","morning":"lid2029.morning.cc902cd7.webp","noon":"lid2029.noon.fbe05d10.webp","afternoon":"lid2029.afternoon.cdfd76e3.webp","golden":"lid2029.golden.2f3a9323.webp","dusk":"lid2029.dusk.e82981d7.webp","night":"lid2029.night.b5475339.webp"}}},"2030":{"c":[1005.0,2666.7],"q":[[796.9,2104.4],[1213.1,2104.4],[1230.2,3228.9],[779.8,3228.9]],"cells":[[1,876.1,2738.5,56.8,0],[2,1005.0,2738.5,56.8,0],[3,1133.9,2738.5,56.8,0],[4,874.9,2868.5,57.3,0],[5,1005.0,2868.5,57.3,0],[6,1135.1,2868.5,57.3,0],[7,873.7,3000.9,57.8,0],[8,1005.0,3000.9,57.8,0],[9,1136.3,3000.9,57.8,0],[10,872.5,3135.7,58.4,0],[11,1005.0,3135.7,58.4,0],[12,1137.5,3135.7,58.4,0]],"med":{"r":[817,2686,1193,3194],"s":{"sunrise":"med2030.sunrise.786d63e4.webp","morning":"med2030.morning.23940193.webp","noon":"med2030.noon.ea537dfe.webp","afternoon":"med2030.afternoon.c9eeb1b5.webp","golden":"med2030.golden.37184886.webp","dusk":"med2030.dusk.600c4e90.webp","night":"med2030.night.6af063b2.webp"}},"big":{"r":[810.0,2680.0,1199.7,3200.0],"s":{"sunrise":"big2030.sunrise.62d5a644.webp","morning":"big2030.morning.ec7c00e0.webp","noon":"big2030.noon.fa945aac.webp","afternoon":"big2030.afternoon.d8e82d39.webp","golden":"big2030.golden.d8a4a3d0.webp","dusk":"big2030.dusk.6ce32b61.webp","night":"big2030.night.aa47bee1.webp"}},"lid":{"r":[770.0,2090.0,1240.0,2660.0],"z":1.7,"c":[1005.0,2374.4],"w":[788.7,2104.4,1221.3,2644.4],"s":{"sunrise":"lid2030.sunrise.c09a4849.webp","morning":"lid2030.morning.97b9fe1d.webp","noon":"lid2030.noon.b4cfad9c.webp","afternoon":"lid2030.afternoon.0002e7e8.webp","golden":"lid2030.golden.5ac5d103.webp","dusk":"lid2030.dusk.65113e49.webp","night":"lid2030.night.8d10bf34.webp"}}},"2031":{"c":[1490.6,2666.7],"q":[[1263.2,2104.4],[1679.4,2104.4],[1735.0,3228.9],[1284.6,3228.9]],"cells":[[1,1361.1,2738.5,56.8,0],[2,1490.0,2738.5,56.8,0],[3,1618.9,2738.5,56.8,0],[4,1364.3,2868.5,57.3,0],[5,1494.4,2868.5,57.3,0],[6,1624.5,2868.5,57.3,0],[7,1367.6,3000.9,57.8,0],[8,1498.9,3000.9,57.8,0],[9,1630.2,3000.9,57.8,0],[10,1371.0,3135.7,58.4,0],[11,1503.5,3135.7,58.4,0],[12,1636.0,3135.7,58.4,0]],"med":{"r":[1308,2686,1690,3194],"s":{"sunrise":"med2031.sunrise.dc1a51bd.webp","morning":"med2031.morning.b24b49ed.webp","noon":"med2031.noon.ad2245a9.webp","afternoon":"med2031.afternoon.eeeeb090.webp","golden":"med2031.golden.6bc8d7b9.webp","dusk":"med2031.dusk.c70a2a99.webp","night":"med2031.night.8eef4c51.webp"}},"big":{"r":[1300.0,2680.0,1700.0,3200.0],"s":{"sunrise":"big2031.sunrise.a6d42091.webp","morning":"big2031.morning.81947b08.webp","noon":"big2031.noon.d776443b.webp","afternoon":"big2031.afternoon.8c7f78a9.webp","golden":"big2031.golden.1270e09f.webp","dusk":"big2031.dusk.02d094be.webp","night":"big2031.night.00604daf.webp"}},"lid":{"r":[1250.0,2090.0,1720.0,2660.0],"z":1.7,"c":[1480.6,2374.4],"w":[1263.2,2104.5,1706.1,2644.4],"s":{"sunrise":"lid2031.sunrise.a727f008.webp","morning":"lid2031.morning.f16dd982.webp","noon":"lid2031.noon.f38b4d70.webp","afternoon":"lid2031.afternoon.56d2bfbb.webp","golden":"lid2031.golden.6c2df091.webp","dusk":"lid2031.dusk.7a5e5688.webp","night":"lid2031.night.a3a8c54a.webp"}}}}};
// BOX-END

const STYLE = `
.pl-muenzkabinett-mdb { position: relative; overflow: hidden; outline: none; background: #120a07; touch-action: none; -webkit-user-select: none; user-select: none; contain: strict;
  height: calc(100vh - var(--nav-h) - var(--dock-h) - env(safe-area-inset-bottom)); }
@supports (height: 100svh) { .pl-muenzkabinett-mdb { height: calc(100svh - var(--nav-h) - var(--dock-h) - env(safe-area-inset-bottom)); } }
html:has(.pl-muenzkabinett-mdb), html:has(.pl-muenzkabinett-mdb) body { background: #120a07; }
.pl-muenzkabinett-mdb-st { position: absolute; left: 0; top: 0; width: 0; height: 0; transform-origin: 0 0; transform: translate(calc(201px - var(--cx) * .5px), calc(418px - var(--cy) * .5px)) scale(.5); }
.pl-muenzkabinett-mdb-cv, .pl-muenzkabinett-mdb-v { position: absolute; display: block; }
.pl-muenzkabinett-mdb-v i { position: absolute; overflow: hidden; }
.pl-muenzkabinett-mdb-v img, .pl-muenzkabinett-mdb-big img { position: absolute; max-width: none; }
.pl-muenzkabinett-mdb-yr { position: absolute; left: 0; top: 0; }
.pl-muenzkabinett-mdb-m, .pl-muenzkabinett-mdb-c, .pl-muenzkabinett-mdb-lid { position: absolute; display: block; margin: 0; padding: 0; border: 0; border-radius: 50%; background: none; -webkit-tap-highlight-color: transparent; }
.pl-muenzkabinett-mdb-c { pointer-events: none; }
.pl-muenzkabinett-mdb-m:focus-visible, .pl-muenzkabinett-mdb-lid:focus-visible { outline: 6px solid rgba(233, 198, 108, .85); outline-offset: 8px; }
.pl-muenzkabinett-mdb-dim { position: absolute; inset: 0; background: #0a0503; opacity: 0; pointer-events: none; }
.pl-muenzkabinett-mdb-lid { border-radius: 2px; }
.pl-muenzkabinett-mdb-big { position: absolute; left: 0; top: 0; width: 0; height: 0; overflow: hidden; opacity: 0; transform-origin: 0 0; pointer-events: none; }
.pl-muenzkabinett-mdb-back { z-index: 3; }
.pl-muenzkabinett-mdb-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
`;
if (typeof document !== "undefined" && !document.querySelector("style[data-pl-muenzkabinett-mdb]")) {
  const s = document.createElement("style"); s.setAttribute("data-pl-muenzkabinett-mdb", ""); s.textContent = STYLE; document.head.append(s);
}

// ——— the hour: the room's two pictures around the minute (enfilade.js slotMix), so the light is the room's ———
const minutes = () => (Number.isFinite(window.__efMinutes) ? window.__efMinutes : twNow().minutes);
const nowMix = () => { const { rise, set } = sunTimes(); return slotMix(minutes(), rise, set); };

const YEARS = BOX ? Object.keys(BOX.years).map(Number).sort((a, b) => a - b) : [];
const f = (n) => (Math.round(n * 100) / 100).toString();
const url = (p) => BOX.dir + p;
const cut = (a, b) => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
const none = (r) => r[2] <= r[0] || r[3] <= r[1];
const mm = (y, mo) => `${y}-${String(mo).padStart(2, "0")}`;

// The boxes: one a year from the first issue's to this one (the case holds the years it was rendered with: a year past its
// last place is not shown, as in the room).
function yearsOf(first, today) {
  const y0 = Number(String(first).slice(0, 4)), y1 = Number(String(today).slice(0, 4));
  return YEARS.filter((y) => y >= y0 && y <= y1);
}
const countIn = (got, y) => [...got].filter((m) => m.startsWith(`${y}-`)).length;

// One year's view: the region of the case round its box, with room to slide a little past it.
const VIEW = [482, 880, 482, 780]; // left, up, right, down of the box's middle (picture pixels)
const regionOf = (y) => { const c = BOX.years[y].c; return cut([Math.round(c[0] - VIEW[0]), Math.round(c[1] - VIEW[1]), Math.round(c[0] + VIEW[2]), Math.round(c[1] + VIEW[3])], BOX.area); };

// The pieces drawn for region R at hour s, bottom up: the case, the boxes of the years come, the medals earned.
// [file, sx, sy, w, h, dx, dy]: w × h source pixels from (sx, sy) to (dx, dy) of the region (all at the same scale).
function pieces(R, s, years, got) {
  const out = [];
  const put = (file, fr, part) => { const p = cut(fr, part); if (none(p)) return; out.push([url(file), p[0] - fr[0], p[1] - fr[1], p[2] - p[0], p[3] - p[1], p[0] - R[0], p[1] - R[1]]); };
  for (const t of BOX.tiles) put(t.s[s], t.r, R);
  for (const y of years) { const b = BOX.boxes[y]; if (b) put(b.s[s], b.r, R); }
  for (const y of years) {
    const Y = BOX.years[y];
    if (!Y.med) continue;
    for (const [mo, cx, cy, rr, before] of Y.cells) if (!before && got.has(mm(y, mo))) put(Y.med.s[s], Y.med.r, cut(R, [Math.floor(cx - rr), Math.floor(cy - rr), Math.ceil(cx + rr), Math.ceil(cy + rr)]));
  }
  return out;
}

// ——— the page ———
// Where the stage stands for year y: its box's middle (or point `at`) at (w/2, yc) on the screen, k·z CSS px a picture pixel.
function placeOf(L, y, z = 1, at = null) { const c = at || BOX.years[y].c, k = L.k * z; return [L.w / 2 - k * c[0], L.yc - k * c[1], k]; }
const tf = ([x, y, k]) => `translate(${f(x)}px,${f(y)}px) scale(${+k.toFixed(5)})`;
// The tallest box, picture pixels: read from the index (the case station's camera decides it; medalbox_cut.py writes it).
const BOX_H = BOX ? Math.max(...Object.values(BOX.years).map(({ q }) => Math.max(...q.map((p) => p[1])) - Math.min(...q.map((p) => p[1])))) : 0;
// The frame w × h CSS px (it ends above the player and the tab bar); `top` the status bar. The box fits between them, in the
// middle. 804 is the station picture's width (camera.RES, whatever the camera): the page is BOX.k times the room's own size.
function layoutOf(w, h, top) {
  const clear = Math.max(240, h - 12 - top), boxH = BOX_H;
  const k = Math.min(0.75, w / 804, (clear - 8) / boxH);
  return { w, h, k, yc: top + clear / 2 };
}

function cellsHtml(y, got) {
  const Y = BOX.years[y];
  const cells = Y.cells.map(([mo, cx, cy, rr, before]) => {
    const st = `left:${f(cx - rr)}px;top:${f(cy - rr)}px;width:${f(2 * rr)}px;height:${f(2 * rr)}px`;
    return !before && got.has(mm(y, mo)) ? `<button class="pl-muenzkabinett-mdb-m" type="button" data-m="${mo}" style="${st}" aria-label="${ZH[mo - 1]}月，收進一枚"></button>`
      : `<span class="pl-muenzkabinett-mdb-c" role="img" style="${st}" aria-label="${ZH[mo - 1]}月"></span>`;
  }).join("");
  const L = Y.lid, lid = L ? `<button class="pl-muenzkabinett-mdb-lid" type="button" style="left:${f(L.w[0])}px;top:${f(L.w[1])}px;width:${f(L.w[2] - L.w[0])}px;height:${f(L.w[3] - L.w[1])}px" aria-label="${y} 年的盒蓋"></button>` : "";
  return `<div class="pl-muenzkabinett-mdb-yr" data-y="${y}" role="group" aria-label="${y} 年的紀念章，${countIn(got, y)} 枚">${lid}${cells}</div>`;
}
// The view as plain pictures (one hour): what shows if the page is drawn without wireMedals; wireMedals lays canvases instead.
function plainHtml(y, s, years, got) {
  const R = regionOf(y);
  return `<div class="pl-muenzkabinett-mdb-v" style="left:${R[0]}px;top:${R[1]}px;width:${R[2] - R[0]}px;height:${R[3] - R[1]}px">${pieces(R, s, years, got)
    .map(([u, sx, sy, w, h, dx, dy]) => `<i style="left:${dx}px;top:${dy}px;width:${w}px;height:${h}px"><img src="${esc(u)}" alt="" style="left:${-sx}px;top:${-sy}px"></i>`).join("")}</div>`;
}

// #/medals/box: `earned` medalMonths' list, `first` the first issue's date, `today` YYYY-MM-DD.
export function medalsHtml(earned, first, today) {
  const back = `<a class="sc-back pl-muenzkabinett-mdb-back" data-back href="#/medals" aria-label="返回"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a>`;
  const years = BOX ? yearsOf(first, today) : [];
  if (!years.length) return `<div class="pl-muenzkabinett-mdb pl-muenzkabinett-mdb-none"><h1 class="pl-muenzkabinett-mdb-sr">紀念章</h1>${back}</div>`;
  const got = new Set((earned || []).map((e) => e.month)), y = years[years.length - 1], c = BOX.years[y].c;
  const list = years.slice().reverse().map((x) => `<li>${x} 年的紀念章，${countIn(got, x)} 枚</li>`).join("");
  return `<div class="pl-muenzkabinett-mdb" data-y="${y}" tabindex="-1" aria-label="紀念章盒，左右滑換年份">
    <h1 class="pl-muenzkabinett-mdb-sr">紀念章</h1><ol class="pl-muenzkabinett-mdb-sr">${list}</ol>
    <div class="pl-muenzkabinett-mdb-st" style="--cx:${f(c[0])};--cy:${f(c[1])}">${plainHtml(y, nowMix().a, years, got)}${cellsHtml(y, got)}</div>
    <i class="pl-muenzkabinett-mdb-dim" aria-hidden="true"></i><div class="pl-muenzkabinett-mdb-big" aria-hidden="true"></div>${back}</div>`;
}

// ——— pictures, decoded before they are wanted ———
const IMG = new Map();
function image(u) {
  let p = IMG.get(u);
  if (!p) {
    const im = new Image(); im.decoding = "async"; im.src = u;
    p = (im.decode ? im.decode() : new Promise((r, j) => { im.onload = r; im.onerror = j; })).then(() => im, () => null);
    IMG.set(u, p);
    if (IMG.size > 90) IMG.delete(IMG.keys().next().value);
  }
  return p;
}
const decoded = (urls) => { const us = [...new Set(urls)]; return Promise.all(us.map(image)).then((ims) => new Map(us.map((u, i) => [u, ims[i]]))); };

// A year's view on a canvas, the hour's two pictures mixed as the room fades one into the other (`mix` {a, b, t}).
async function viewCanvas(y, mix, years, got, scratch) {
  const R = regionOf(y), w = R[2] - R[0], h = R[3] - R[1];
  const pa = pieces(R, mix.a, years, got), pb = mix.t > 0.004 && mix.b !== mix.a ? pieces(R, mix.b, years, got) : [];
  const ims = await decoded(pa.concat(pb).map((p) => p[0]));
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h; cv.className = "pl-muenzkabinett-mdb-cv";
  cv.style.cssText = `left:${R[0]}px;top:${R[1]}px;width:${w}px;height:${h}px`;
  const draw = (g, ps) => { for (const [u, sx, sy, sw, sh, dx, dy] of ps) { const im = ims.get(u); if (im) g.drawImage(im, sx, sy, sw, sh, dx, dy, sw, sh); } };
  const g = cv.getContext("2d");
  draw(g, pa);
  if (pb.length) {
    scratch.width = w; scratch.height = h;
    const s = scratch.getContext("2d"); draw(s, pb);
    g.globalAlpha = mix.t; g.drawImage(scratch, 0, 0); g.globalAlpha = 1;
    scratch.width = scratch.height = 1;
  }
  cv.dataset.y = y; cv.dataset.mix = `${mix.a}/${mix.b}/${mix.t.toFixed(3)}`;
  return cv;
}

let live = null; // the page on screen

// Wire the page medalsHtml drew. Everything hangs on `root`: leaving the page lets it go (the one timer, the one observer and
// the one document listener stop themselves, and the next wiring stops the last).
export function wireMedals(root, earned, first, today) {
  live?.stop();
  if (!root || !BOX || root.classList.contains("pl-muenzkabinett-mdb-none")) return;
  const years = yearsOf(first, today), got = new Set((earned || []).map((e) => e.month)), st = root.querySelector(".pl-muenzkabinett-mdb-st");
  const dim = root.querySelector(".pl-muenzkabinett-mdb-dim"), big = root.querySelector(".pl-muenzkabinett-mdb-big"), scratch = document.createElement("canvas");
  const S = { root, y: Number(root.dataset.y), mix: nowMix(), L: null, cv: new Map(), moving: false, near: null, off: false, ready: false };
  live = S;
  st.querySelector(".pl-muenzkabinett-mdb-v")?.remove(); // canvases instead, shown when they are made (no picture coming in piece by piece)
  st.style.opacity = "0";
  const probe = document.createElement("i"); probe.style.cssText = "position:absolute;top:0;height:env(safe-area-inset-top);visibility:hidden";
  root.append(probe); const TOP = Math.max(64, probe.offsetHeight + 6); probe.remove();
  const layout = () => { S.L = layoutOf(root.clientWidth || 402, root.clientHeight || 782, TOP); };
  const rest = (y = S.y) => tf(placeOf(S.L, y));
  layout();
  st.style.transform = rest();

  // the views: this year's first, its neighbours after (made while nothing moves), all at the one hour
  const key = () => `${S.mix.a}/${S.mix.b}/${S.mix.t.toFixed(3)}`;
  const pend = new Map();
  const want = (y) => {
    if (S.off) return Promise.resolve(null); // the page was left: nothing more is made
    const have = S.cv.get(y);
    if (have && have.dataset.mix === key()) return Promise.resolve(have);
    const k = `${y}|${key()}`;
    if (pend.has(k)) return pend.get(k);
    const p = viewCanvas(y, S.mix, years, got, scratch).then((cv) => {
      pend.delete(k);
      if (S.off) { cv.width = cv.height = 0; return null; } // made after the page was left: let it go
      if (cv.dataset.mix !== key()) return S.cv.get(y) || cv;
      const old = S.cv.get(y); S.cv.set(y, cv);
      cv.style.opacity = y === S.y ? "1" : "0";
      if (old) old.replaceWith(cv); else st.prepend(cv);
      return cv;
    });
    pend.set(k, p);
    return p;
  };
  const nbrs = (y) => { const i = years.indexOf(y); return [years[i - 1], years[i + 1]].filter((x) => x !== undefined); };
  const keep = () => { const k = new Set([S.y, ...nbrs(S.y)]); for (const [y, cv] of S.cv) if (!k.has(y)) { cv.remove(); S.cv.delete(y); } };
  const shown = want(S.y).then(() => { if (S.off) return; st.style.opacity = ""; S.ready = true; setTimeout(() => nbrs(S.y).forEach(want), 60); });
  S.shown = shown;

  // ——— another year ———
  const sameRow = (a, b) => Math.abs(BOX.years[a].c[1] - BOX.years[b].c[1]) < 60;
  const setCells = (y) => { const t = document.createElement("div"); t.innerHTML = cellsHtml(y, got); st.querySelector(".pl-muenzkabinett-mdb-yr").replaceWith(t.firstChild); };
  function show(y) { // at rest on year y
    for (const [x, cv] of S.cv) { cv.style.opacity = x === y ? "1" : "0"; cv.style.transform = ""; }
    S.y = y; root.dataset.y = y; layout(); st.style.transform = rest(y); setCells(y); keep(); // (the frame may have changed while moving: the player shown or put away)
    nbrs(y).forEach(want);
  }
  // s, 0..1 of the way to year `to`: on the same shelf the case slides under the eye; to the other shelf the view dissolves
  function pose(to, s) {
    const a = placeOf(S.L, S.y), b = placeOf(S.L, to), cv = S.cv.get(to), cur = S.cv.get(S.y);
    if (!cv) return;
    if (sameRow(S.y, to)) {
      st.style.transform = tf([a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2]]);
      cv.style.opacity = "1"; cv.style.transform = "";
    } else { // the other shelf's view put where it stands at rest, over this one, coming in from the side the finger goes
      const dir = years.indexOf(to) > years.indexOf(S.y) ? 1 : -1, slide = 70 / a[2];
      st.style.transform = tf(a);
      if (cur) cur.style.transform = `translate(${f(-dir * slide * s)}px,0)`;
      cv.style.transform = `translate(${f((b[0] - a[0]) / a[2] + dir * slide * (1 - s))}px,${f((b[1] - a[1]) / a[2])}px)`;
      cv.style.opacity = f(s);
    }
  }
  function run(ms, frame, done) { // a move by frames (requestAnimationFrame), transform and opacity only
    S.moving = true;
    if (!ms) { frame(1); S.moving = false; done(); return; }
    const t0 = performance.now();
    const step = (now) => {
      if (S.off) return;
      const u = Math.min(1, (now - t0) / ms);
      frame(u);
      if (u < 1) requestAnimationFrame(step); else { S.moving = false; done(); }
    };
    requestAnimationFrame(step);
  }
  function go(to, s0 = 0, v = 0) { // on to year `to`, from s0 of the way
    if (S.off || to === undefined || S.moving || S.near) return;
    if (!S.cv.get(to)) { want(to).then(() => go(to, s0, v)); return; }
    const ms = calm() ? 0 : Math.round(Math.max(200, Math.min(560, 560 * (1 - s0) / (1 + Math.abs(v)))));
    run(ms, (u) => pose(to, s0 + (1 - s0) * (1 - (1 - u) ** 3)), () => show(to));
  }
  function settle(to, s0, give = 0) { // let go short of the next year (or at the end of the case, `give` px past it): back to this one
    if (S.moving) return;
    const a = placeOf(S.L, S.y);
    run(calm() ? 0 : Math.round(140 + 240 * Math.max(s0, Math.abs(give) / 60)), (u) => { const e = (1 - u) ** 2;
      if (to !== undefined && S.cv.get(to)) pose(to, s0 * e); else st.style.transform = tf([a[0] + give * e, a[1], a[2]]); }, () => show(S.y));
  }

  // ——— one medal, close ———
  // The stage goes from place a to place b (each [x, y, k]) with the scale changing geometrically and the medal's point on the
  // screen going straight; the sharp medal (laid at its end size, screen pixels) is carried on the same path, coming in late.
  function path(a, b, at, n = 10) {
    const [cx, cy] = at, out = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n, k = a[2] * (b[2] / a[2]) ** u;
      const sx = a[0] + a[2] * cx + (b[0] + b[2] * cx - a[0] - a[2] * cx) * u, sy = a[1] + a[2] * cy + (b[1] + b[2] * cy - a[1] - a[2] * cy) * u;
      out.push([sx, sy, k]);
    }
    return out;
  }
  // What can be looked at close: a medal earned (its month) or the lid ("lid": Medaillen and the year in gilt, 1.7 times nearer).
  function target(id) {
    const Y = BOX.years[S.y];
    if (id === "lid") { const L = Y.lid; if (!L) return null; const [x0, y0, x1, y1] = L.w; return { id, at: [(x0 + x1) / 2, (y0 + y1) / 2], hw: (x1 - x0) / 2, hh: (y1 - y0) / 2, z: L.z, B: L }; }
    const c = Y.cells.find((x) => x[0] === id);
    return c && Y.big ? { id, at: [c[1], c[2]], hw: c[3], hh: c[3], z: BOX.zoom, B: Y.big } : null;
  }
  function bigOf(t) { // the sharp picture's window where the move ends (CSS px), and its pictures (the hour's two)
    const e = placeOf(S.L, S.y, t.z, t.at), sc = e[2], [cx, cy] = t.at, B = t.B;
    const x0 = e[0] + sc * (cx - t.hw), y0 = e[1] + sc * (cy - t.hh), w = 2 * t.hw * sc, h = 2 * t.hh * sc;
    const fw = (B.r[2] - B.r[0]) * sc, fh = (B.r[3] - B.r[1]) * sc, ox = (cx - t.hw - B.r[0]) * sc, oy = (cy - t.hh - B.r[1]) * sc;
    const urls = [url(B.s[S.mix.a]), ...(S.mix.t > 0.004 && S.mix.b !== S.mix.a ? [url(B.s[S.mix.b])] : [])];
    const html = urls.map((u, i) => `<img src="${esc(u)}" alt="" style="left:${f(-ox)}px;top:${f(-oy)}px;width:${f(fw)}px;height:${f(fh)}px${i ? `;opacity:${f(S.mix.t)}` : ""}">`).join("");
    return { x0, y0, w, h, sc, urls, html };
  }
  // the sharp picture carried along: at each step p ([x, y, k]: the target's point on the screen and the stage's scale) its window
  // stands round that point at scale k / (its end scale)
  const carry = (g, p) => { const s = p[2] / g.sc; return `translate(${f(p[0] - s * (g.w / 2) - g.x0)}px,${f(p[1] - s * (g.h / 2) - g.y0)}px) scale(${+s.toFixed(5)})`; };
  const DIM = 0.62;
  function nearIn(id) {
    if (S.moving || (S.near && S.near.id === id)) return;
    const t = target(id);
    if (!t) return;
    const was = S.near, g = bigOf(t), at = t.at;
    const from = was ? placeOf(S.L, S.y, was.z, was.at) : placeOf(S.L, S.y), to = placeOf(S.L, S.y, t.z, at);
    S.moving = true;
    decoded(g.urls).then(() => {
      if (S.off) return;
      const pts = path(from, to, at), ms = calm() ? 1 : was ? 420 : 600, ease = "cubic-bezier(.3,0,.15,1)";
      const fr = pts.map((p) => ({ transform: tf([p[0] - p[2] * at[0], p[1] - p[2] * at[1], p[2]]) }));
      const fb = pts.map((p, i) => { const u = i / (pts.length - 1); return { transform: carry(g, p), opacity: was ? 1 : u < 0.5 ? 0 : Math.min(1, (u - 0.5) / 0.3) }; });
      let old = null;
      if (was) { old = big.cloneNode(true); big.after(old); } // the one left behind slides away with the box
      big.innerHTML = g.html;
      big.style.cssText = `left:${f(g.x0)}px;top:${f(g.y0)}px;width:${f(g.w)}px;height:${f(g.h)}px`;
      S.near = { id, at, z: t.z }; root.classList.add("pl-muenzkabinett-mdb-near");
      const an = [st.animate(fr, { duration: ms, easing: ease, fill: "forwards" }), big.animate(fb, { duration: ms, easing: ease, fill: "forwards" })];
      if (!was) an.push(dim.animate([{ opacity: 0 }, { opacity: DIM }], { duration: ms, easing: ease, fill: "forwards" }));
      if (old) {
        const o0 = was.at, ob = pts.map((p, i) => ({ transform: `translate(${f((o0[0] - at[0]) * p[2] + p[0] - S.L.w / 2)}px,${f((o0[1] - at[1]) * p[2] + p[1] - S.L.yc)}px)`, opacity: i === pts.length - 1 ? 0 : 1 }));
        an.push(old.animate(ob, { duration: ms, easing: ease, fill: "forwards" }));
      }
      Promise.all(an.map((x) => x.finished)).then(() => {
        if (S.off) return;
        st.style.transform = tf(to); big.style.opacity = "1"; dim.style.opacity = String(DIM);
        an.forEach((x) => x.cancel()); old?.remove(); S.moving = false;
      }, () => { old?.remove(); S.moving = false; });
    });
  }
  function nearOut() {
    if (!S.near || S.moving) return;
    const t = target(S.near.id), at = S.near.at, g = bigOf(t), from = placeOf(S.L, S.y, S.near.z, at), to = placeOf(S.L, S.y);
    const pts = path(from, to, at), ms = calm() ? 1 : 460, ease = "cubic-bezier(.35,0,.2,1)";
    const fr = pts.map((p) => ({ transform: tf([p[0] - p[2] * at[0], p[1] - p[2] * at[1], p[2]]) }));
    const fb = pts.map((p, i) => { const u = i / (pts.length - 1); return { transform: carry(g, p), opacity: u > 0.45 ? 0 : 1 - u / 0.45 }; });
    S.moving = true;
    const an = [st.animate(fr, { duration: ms, easing: ease, fill: "forwards" }), big.animate(fb, { duration: ms, easing: ease, fill: "forwards" }),
      dim.animate([{ opacity: DIM }, { opacity: 0 }], { duration: ms, easing: ease, fill: "forwards" })];
    Promise.all(an.map((x) => x.finished)).then(() => {
      if (S.off) return;
      layout(); st.style.transform = rest(); big.innerHTML = ""; big.style.opacity = "0"; dim.style.opacity = "0";
      an.forEach((x) => x.cancel()); S.near = null; root.classList.remove("pl-muenzkabinett-mdb-near"); S.moving = false;
    }, () => { S.moving = false; });
  }
  function nearStep(dir) { // sideways while close on a medal: the next medal earned in this box (reading order)
    if (!S.near || S.near.id === "lid") return;
    const Y = BOX.years[S.y], have = Y.cells.filter(([mo, , , , b]) => !b && got.has(mm(S.y, mo))).map((c) => c[0]), to = have[have.indexOf(S.near.id) + dir];
    if (to !== undefined) nearIn(to);
  }

  // ——— the finger ———
  let p = null, swallow = false;
  const onDown = (e) => {
    if (e.button > 0) return;
    p = { x: e.clientX, y: e.clientY, id: e.pointerId, mode: "", to: undefined, s: 0, vx: 0, lx: e.clientX, lt: performance.now() };
  };
  const onMove = (e) => {
    if (!p || e.pointerId !== p.id) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y, now = performance.now();
    if (!p.mode) {
      if (Math.hypot(dx, dy) < 10) return;
      p.mode = S.moving ? "none" : Math.abs(dx) > Math.abs(dy) * 1.2 ? "x" : "y";
      try { root.setPointerCapture(e.pointerId); } catch { /* gone */ }
    }
    p.vx = (e.clientX - p.lx) / Math.max(1, now - p.lt); p.lx = e.clientX; p.lt = now;
    if (p.mode !== "x" || S.near || S.moving || !S.ready) return;
    const i = years.indexOf(S.y), to = years[i + (dx < 0 ? 1 : -1)];
    if (to !== p.to) { if (p.to !== undefined && S.cv.get(p.to)) { pose(p.to, 0); S.cv.get(p.to).style.opacity = "0"; } p.to = to; if (to !== undefined) want(to); }
    if (to === undefined || !S.cv.get(to)) { const a = placeOf(S.L, S.y); p.give = Math.sign(dx) * Math.min(48, Math.abs(dx) * 0.22); st.style.transform = tf([a[0] + p.give, a[1], a[2]]); p.s = 0; return; } // the end of the case gives a little
    const a = placeOf(S.L, S.y), b = placeOf(S.L, to), P = sameRow(S.y, to) ? Math.abs(b[0] - a[0]) : 260;
    p.s = Math.max(0, Math.min(1, Math.abs(dx) / P));
    pose(to, p.s);
  };
  const onUp = (e) => {
    if (!p || e.pointerId !== p.id) return;
    const q = p; p = null;
    if (!q.mode) return; // a tap: the click does it
    swallow = true; setTimeout(() => { swallow = false; }, 0);
    if (q.mode === "none") return;
    const dx = e.clientX - q.x, dy = e.clientY - q.y;
    if (q.mode === "y") { if (dy < -60 && !S.moving) { if (S.near) nearOut(); else setTimeout(() => root.querySelector("[data-back]")?.click(), 0); } return; } // up steps back (社長 12-05 退回改往上滑); after the click it swallows
    if (S.near) { if (Math.abs(dx) > 50) nearStep(dx < 0 ? 1 : -1); return; }
    if (S.moving) return;
    const fling = Math.abs(q.vx) > 0.35 && Math.sign(q.vx) === Math.sign(dx);
    if (q.to !== undefined && S.cv.get(q.to) && (q.s > 0.3 || (q.s > 0.06 && fling))) go(q.to, q.s, q.vx);
    else settle(q.to, q.s, q.give || 0);
  };
  const onCancel = (e) => { if (p && e.pointerId === p.id) { const q = p; p = null; if (q.mode === "x" && !S.near && !S.moving) settle(q.to, q.s, q.give || 0); } };
  const onClick = (e) => {
    if (swallow) { e.preventDefault(); e.stopPropagation(); return; }
    if (e.target.closest("[data-back]")) { if (S.near) { e.preventDefault(); e.stopImmediatePropagation(); nearOut(); } return; }
    e.preventDefault();
    if (S.moving) return;
    if (S.near) { nearOut(); return; }
    const m = e.target.closest(".pl-muenzkabinett-mdb-m");
    if (m) { nearIn(Number(m.dataset.m)); return; }
    if (e.target.closest(".pl-muenzkabinett-mdb-lid")) { nearIn("lid"); return; }
    // a tap on the neighbouring box at either edge: that year
    const r = root.getBoundingClientRect(), x = e.clientX - r.left, i = years.indexOf(S.y), q = BOX.years[S.y].q.map((v) => v[0]), half = ((Math.max(...q) - Math.min(...q)) / 2) * S.L.k;
    if (x < S.L.w / 2 - half - 6 && years[i - 1] !== undefined) go(years[i - 1]);
    else if (x > S.L.w / 2 + half + 6 && years[i + 1] !== undefined) go(years[i + 1]);
  };
  root.addEventListener("pointerdown", onDown);
  root.addEventListener("pointermove", onMove);
  root.addEventListener("pointerup", onUp);
  root.addEventListener("pointercancel", onCancel);
  root.addEventListener("click", onClick, true); // no keydown (踩過的坑：不用 keydown（04）)
  // A touch here goes no further up: pull.js listens on document (bubbling, no capture) and would take a swipe down for 下拉更新.
  // The page is the palace's, which pull.js leaves alone; stopped here so pull.js itself is not touched. Pointer events go on.
  root.addEventListener("touchstart", (e) => e.stopPropagation(), { passive: true });

  // ——— the hour: every two minutes (and on coming back to the page) the two pictures and the fade move on, as in the room ———
  const repaint = () => {
    if (S.off) return;
    if (!root.isConnected) { S.stop(); return; }
    if (document.hidden || S.moving || S.near || p) return;
    const m = nowMix();
    if (m.a === S.mix.a && m.b === S.mix.b && Math.abs(m.t - S.mix.t) < 0.02) return;
    S.mix = m; want(S.y).then(() => nbrs(S.y).forEach(want));
  };
  const timer = setInterval(repaint, 120000);
  const onVis = () => { if (!document.hidden) repaint(); };
  document.addEventListener("visibilitychange", onVis);
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(() => { if (!root.isConnected) { S.stop(); return; } if (S.moving || S.near) return; layout(); st.style.transform = rest(); }) : null;
  ro?.observe(root);
  // leaving (main drawn with another page): stop at once, not at the next tick of the timer
  const gone = root.parentNode && typeof MutationObserver === "function" ? new MutationObserver(() => { if (!root.isConnected) S.stop(); }) : null;
  gone?.observe(root.parentNode, { childList: true });
  S.stop = () => {
    if (S.off) return; S.off = true; clearInterval(timer); document.removeEventListener("visibilitychange", onVis); ro?.disconnect(); gone?.disconnect(); if (live === S) live = null;
    for (const cv of S.cv.values()) { cv.width = cv.height = 0; cv.remove(); } // the pictures go with the page (an iPhone keeps a canvas's pixels until it is let go)
    S.cv.clear(); big.innerHTML = ""; IMG.clear();
  };
  S.go = go; S.nearIn = nearIn; S.nearOut = nearOut; S.nearStep = nearStep; S.repaint = repaint;
  root.focus({ preventScroll: true });
}
// The page on screen, if any (the measuring probe in _sample/probe drives it).
export const medalsLive = () => live;
// Where pushing in from the case lands (for the palace engine, whose move it is): the year shown first and the part of the
// case station's picture (muenzkabinett.case, its own 804 × 1748 pixels) that fills a w × h frame, the status bar `top` high.
export function medalsLanding(first, today, w = 402, h = 782, top = 64) {
  const years = BOX ? yearsOf(first, today) : [];
  if (!years.length) return null;
  const y = years[years.length - 1], L = layoutOf(w, h, top), [tx, ty, k] = placeOf(L, y), s = k * BOX.k; // CSS px a station pixel
  return { year: y, scale: s, rect: [-tx / s, -ty / s, (w - tx) / s, (h - ty) / s].map((v) => Math.round(v * 10) / 10) };
}
