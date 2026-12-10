// 百靈誌的天文小函式（三、5，2026-12-08，編輯部自訂）。照 評估_1207/sim.py 第 121–205 行逐條改寫成 JS。
// 純函式：不碰 DOM、時鐘、亂數；瀏覽器（ES module）與 bun 共用。world.js 用它算月齡、星座高度、復活節；
// 日出日落是模擬用的預設算法，app 之後可以改餵 wetter.js sunTimes 的真值（換算成午夜後的分鐘）。
//
// 日期一律用 "YYYY-MM-DD" 字串或 {y, m, d}；儒略日（JD）一律是 UT。

const RAD = Math.PI / 180;
const mod = (x, m) => ((x % m) + m) % m;

/** "YYYY-MM-DD" → {y, m, d} */
export function parseDate(s) {
  return { y: +s.slice(0, 4), m: +s.slice(5, 7), d: +s.slice(8, 10) };
}

/** 跟 Python date.toordinal() 一樣（0001-01-01 是 1）。 */
export function ordinal(dateStr) {
  const { y, m, d } = parseDate(dateStr);
  return Date.UTC(y, m - 1, d) / 86400000 + 719163;
}

/** 那一天是一年的第幾天（1 起算）。 */
export function dayOfYear(dateStr) {
  const { y, m, d } = parseDate(dateStr);
  return (Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 86400000 + 1;
}

/** 加減天數，回 "YYYY-MM-DD"。 */
export function addDays(dateStr, n) {
  const { y, m, d } = parseDate(dateStr);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** 當地午夜（tz 小時）的儒略日。台北 tz=8。 */
export function jdLocalMidnight(dateStr, tz = 8) {
  return ordinal(dateStr) + 1721424.5 - tz / 24;
}

/** ISO 時刻（例如 "2000-01-06T18:14:00Z"）的儒略日。 */
export function jdOfIso(iso) {
  return Date.parse(iso) / 86400000 + 2440587.5;
}

/** NOAA 太陽計算（Meeus）：回 [日出, 日落]，當地午夜後的分鐘（含大氣折射 90.833°）。 */
export function sunRiseSet(dateStr, lat, lon, tz = 8) {
  const jd = ordinal(dateStr) + 1721424.5 + (12 - tz) / 24;
  const T = (jd - 2451545.0) / 36525;
  const L0 = mod(280.46646 + T * (36000.76983 + 0.0003032 * T), 360);
  const M = RAD * (357.52911 + T * (35999.05029 - 0.0001537 * T));
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const C = Math.sin(M) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(2 * M) * (0.019993 - 0.000101 * T) + Math.sin(3 * M) * 0.000289;
  const om = RAD * (125.04 - 1934.136 * T);
  const lam = RAD * (L0 + C - 0.00569 - 0.00478 * Math.sin(om));
  const eps0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60;
  const eps = RAD * (eps0 + 0.00256 * Math.cos(om));
  const decl = Math.asin(Math.sin(eps) * Math.sin(lam));
  const y = Math.tan(eps / 2) ** 2;
  const L0r = RAD * L0;
  const eqt = 4 / RAD * (y * Math.sin(2 * L0r) - 2 * e * Math.sin(M) + 4 * e * y * Math.sin(M) * Math.cos(2 * L0r)
    - 0.5 * y * y * Math.sin(4 * L0r) - 1.25 * e * e * Math.sin(2 * M));
  const la = RAD * lat;
  const ha = Math.acos(Math.cos(RAD * 90.833) / (Math.cos(la) * Math.cos(decl)) - Math.tan(la) * Math.tan(decl)) / RAD;
  const noon = 720 - 4 * lon - eqt + tz * 60;
  return [noon - 4 * ha, noon + 4 * ha];
}

/** 月齡（天）：從 epochJd（一次新月）起算，模 synodicDays。 */
export function moonAge(jd, epochJd, synodicDays) {
  return mod(jd - epochJd, synodicDays);
}

/** 月相判斷（kind：new／full／crescent／waxing／waning），moonRules＝species.json rules.moon。 */
export function moonIs(kind, age, moonRules) {
  const syn = moonRules.synodicDays;
  if (kind === "new") return age <= moonRules.newWithin || age >= syn - moonRules.newWithin;
  if (kind === "full") return Math.abs(age - syn / 2) <= moonRules.fullWithin;
  const [wx, wn] = moonRules.crescentAge;
  if (kind === "crescent") return (wx[0] <= age && age <= wx[1]) || (wn[0] <= age && age <= wn[1]);
  if (kind === "waxing") return wx[0] <= age && age <= wx[1];
  if (kind === "waning") return wn[0] <= age && age <= wn[1];
  throw new Error("moon kind " + kind);
}

/** 星座中心的地平高度（度）。raH＝赤經（時）、decDeg＝赤緯（度）。 */
export function starAltitude(raH, decDeg, jd, lat, lon) {
  const gmst = mod(18.697374558 + 24.06570982441908 * (jd - 2451545.0), 24);
  const ha = RAD * mod(gmst + lon / 15 - raH, 24) * 15;
  const sd = Math.sin(RAD * decDeg), cd = Math.cos(RAD * decDeg);
  return Math.asin(Math.sin(RAD * lat) * sd + Math.cos(RAD * lat) * cd * Math.cos(ha)) / RAD;
}

/** 復活節（feasts.js easter() 同一個算法：Meeus/Jones/Butcher），回 "YYYY-MM-DD"。 */
export function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100;
  const d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${y}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
