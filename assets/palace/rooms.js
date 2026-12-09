// 宮殿穿堂：每一間房自己的 DOM（assets/rooms/<key>.js）。每個房間視窗只在自己的副本加一行；收尾視窗把各行合起來。
// 一個房間模組可以 export：overlay(stationId, d, ctx) → 疊在圖上的 HTML（圖的像素座標，ctx.quadMatrix 把方框貼到四角），
//                        wire(root, stationId, d, ctx) → 綁事件，回傳清掉的函式。
import * as bibliothek from "../rooms/bibliothek.js"; // 書房（派工 02）
import * as musikzimmer from "../rooms/musikzimmer.js"; // 音樂廳（派工 03）
import * as vorzimmer from "../rooms/vorzimmer.js";
import * as galerie from "../rooms/galerie.js"; // 長廊畫廊（派工 04）
import * as kupferstich from "../rooms/kupferstich.js"; // 版畫室（派工 05）
import * as muenzkabinett from "../rooms/muenzkabinett.js"; // 錢幣陳列室（派工 07）
import * as kartenzimmer from "../rooms/kartenzimmer.js"; // 地圖室（派工 08）
import * as garten from "../rooms/garten.js"; // 許願池（派工 11）
import * as ballsaal from "../rooms/ballsaal.js"; // 棕櫚溫室（派工 10；百靈誌三、12）
export const ROOMS = {
  bibliothek,
  musikzimmer,
  vorzimmer,
  galerie,
  kupferstich,
  muenzkabinett,
  kartenzimmer,
  garten,
  ballsaal,
};
