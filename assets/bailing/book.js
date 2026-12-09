// 百靈誌圖鑑（#/bailing/book 開目錄，#/bailing/book/<id> 直接開那一種；三、4 的三隻示範頁 → 三、10 照存檔走；編輯部自訂，2026-12-08）。
// 資料只經 game.js（await G.ready() 後 G.dex／G.canEvolve／G.evolveNow／G.setRep／G.rename），字從 species.json 讀，這裡不抄字；
// 生靈的圖一律經 art.js 讀（沒有自己圖的種借 molch2；替身不借剪影）。
// 一種一頁，照圖鑑三階（v0 晚加選）：
//   沒遇過＝空的頁框（什麼都不放，連剪影都不借）；只遇過＝鉛筆速寫頁（速寫、名字、遇見過的天氣）；
//   收到＝銅版畫頁（試玩頁那張圖鑑紙：正面＝四籤、形態、名字／身長／脾氣、郵戳蠟印、名字三行、族、稀有度、出沒、進化；
//   往下捲是同一張紙的背面＝出處、球探報告、蹤跡、生態）；研究滿＝同一頁預設換成手工上色（典藏籤這時才開）。
//   異色籤只在收過異色時出（點一次換一色，只輪收過的色）；收過的形態可以切（art.js 只有典藏、異色帶形態）。
// 代表那一隻：郵戳（日期、時刻、台中天氣）、大小、脾氣、名字。郵戳疊成一疊＝不只一隻，點那一疊換下一隻當代表；點名字原地改。
// 靈露：水滴圖示，滴滿就在正面長按當場進化（G.evolveNow），翻到新的那一頁。
// 異色會閃：異色那頁傾斜手機，光從牠身上滑過（照 motion.js tiltGrant 的做法；iPhone 在一次點擊裡問；沒有感測器就不閃）。
// 翻頁：左右滑或兩邊銅鈕換一種（目錄＝第 0 頁，之後照 species.json 的順序）；左上銅鈕回目錄；目錄六族各一張紙，點小格跳過去。
// 頁只畫此刻這一頁與左右各一頁（120 種不一次畫完），遠的從畫面拿下、記幾頁在手邊。
// 三、11（學會員）：目錄之後兩頁——「傳說」（#/bailing/book/legends：一隻傳說一張紙，金框橢圓裡是牠（沒遇過＝空框、名字？？？），
//   底下一句出現的時候，再底下牠留下的蹤跡一根一根擺著，不寫數字）與「古生靈」（#/bailing/book/amber：學會寄回來復原的那幾種，
//   一個玻璃面的標本木盒，一種一格；沒復原的格子空著、標籤空白）。遇過的傳說、復原過的古生靈點了翻到牠那一頁。資料照 G.legends()／G.amber()／G.dex()。
// 不放計數、百分比、提示小字（v0 第 12 節）。只有這個檔、book.css 屬於這頁；class 前綴 bl-bk-。動畫只動 transform 與 opacity；
// prefers-reduced-motion 時直接切換、不閃。離開這頁（app.js 的 cleanup）時拆掉所有監聽、計時器、動畫與 blob 網址。
import { defsSvg, sealSvg, laurelSvg, postmarkSvg, closeSvg, plaqueSvg, WOOD, VIEWS, UNDER } from "./try.js";
import { artInfo, artEl, artSrcs, decodeUrls, decodeEl, SHINY } from "./art.js";
import * as G from "./game.js";

const SIL = { molch3: "kupfer/molch3/silhouette.svg" }; // 畫好剪影、還沒有 manifest 的（art.js 讀不到，下一階的橢圓框照舊直接指檔）
// 中文：棲地與時辰照《百靈誌_系統設計_v0》第 3 節；天氣、季節、月相、郵戳天氣、大小是編輯部自訂（species.json 沒寫中文）
const HAB = { eaves: "窗簷", edge: "溫室林緣", terrace: "露台" };
const SLOT = { dawn: "晨", day: "晝", dusk: "暮", night: "夜" };
const WEA = { clear: "晴天", cloudy: "陰天", fog: "霧天", rain: "雨天", storm: "雷雨天" };
const SEA = { spring: "春", summer: "夏", autumn: "秋", winter: "冬" };
const MOON = { full: "滿月前後", new: "新月前後", crescent: "彎月的時候" };
const RAR = { common: "常見", uncommon: "少見", rare: "稀有", legendary: "傳說", amber: "琥珀" };
const WX1 = { clear: "晴", cloudy: "陰", fog: "霧", rain: "雨", storm: "雷雨" }; // 郵戳、速寫頁的天氣
const CATS = ["clear", "cloudy", "fog", "rain", "storm"];
const SIZE = { giant: "巨型", palm: "掌心" };
const SHINY_KEYS = ["moon", "gold", "blue"]; // 異色籤點一次換一色的順序（art.js 的順序）
const PM_INK = { moon: "#66708a", gold: "#94661a", blue: "#2F5597" }; // 異色那隻的郵戳墨色

// 傳說出現的時候：給社長看的一句（編輯部自訂；規則的寫法在 species.json windows[].zh，這裡沒有的就用那一句去掉括號）
const WIN_LINE = {
  fullMoon: "月亮最圓的那幾夜", newMoon: "看不見月亮的那幾夜", summerStorm: "盛夏，雷雨的黃昏與夜裡",
  coldWave: "寒流南下、冷到十度以下的夜與清晨", downpour: "颱風或豪雨，雨下了一整夜", plumRain: "梅雨季，一連三天都是雨的夜",
  meteor: "流星雨最盛的那一夜：一月初、八月中、十二月中", equinox: "春分前後的清晨與黃昏", solstice: "冬至，一年最長的那一夜",
  christmasEve: "平安夜的黃昏，到聖誕節的清晨", easterDawn: "復活節的清晨", newYear: "除夕的黃昏，到元旦的清晨",
};
const winLine = (lg) => WIN_LINE[lg.window] || String(lg.windowZh || "").replace(/（[^）]*）/g, "").trim();
// 蹤跡：照 species.json trace.kind 畫（24×60，描金）；不在表上的畫成羽毛
const TRACE_SHAPE = { 月羽: "feather", 火羽: "feather", 金羽: "feather", 星鱗: "scale", 鱗片: "scale", 落鞘: "sheath", 鬚: "whisker", 鹿角: "antler", 根鬚: "root", 鬃毛: "mane", 霜毛: "mane", 鐘銅: "shard" };
const TR_ROT = [-14, 9, -5, 15, -10, 4, -16, 11, -3, 13, -8, 6];
function traceGlyph(kind) {
  const sh = TRACE_SHAPE[kind] || "feather", ink = "#6f420c", hi = "#fff6dc";
  const line = (d, w) => `<path d="${d}" fill="none" stroke="#3b2306" stroke-opacity=".55" stroke-width="${w + 0.9}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="url(#bl-giltLine)" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  let g = "";
  if (sh === "feather") {
    let barbs = ""; for (let i = 0; i < 10; i++) { const y = 11 + i * 4; barbs += `M12 ${y}L${f1(17.6 - i * 0.12)} ${y - 3.4}M12 ${y}L${f1(6.4 + i * 0.12)} ${y - 3.4}`; }
    g = `<path d="M12 5C17.6 11 19.6 23 18.6 35C17.8 43 15 48.6 12 51C9 48.6 6.2 43 5.4 35C4.4 23 6.4 11 12 5Z" fill="url(#bl-giltA)" stroke="${ink}" stroke-width=".55"/>`
      + `<path d="${barbs}" stroke="${ink}" stroke-width=".38" opacity=".75"/><path d="M5.6 31L9.4 32.6M18.2 24L14.8 25.8" stroke="#f3e6c6" stroke-width=".9"/>`
      + `<path d="M12.9 8.4C15.6 14 16.7 24 16 34" fill="none" stroke="${hi}" stroke-width=".55" opacity=".75"/>${line("M12 6V58", 0.9)}`;
  } else if (sh === "scale") {
    g = `<path d="M12 12C18.6 12 21.6 19 21.2 27C20.8 36 16.6 43.4 12 47C7.4 43.4 3.2 36 2.8 27C2.4 19 5.4 12 12 12Z" fill="url(#bl-giltA)" stroke="${ink}" stroke-width=".6"/>`
      + `<path d="M5 22C9 19.6 15 19.6 19 22M5.6 29C9.6 26.6 14.4 26.6 18.4 29M7.2 36C10 34 14 34 16.8 36M12 14V45" fill="none" stroke="${ink}" stroke-width=".45" opacity=".7"/>`
      + `<path d="M6.6 17.6C8.6 14.8 11.6 14 14.4 14.4" fill="none" stroke="${hi}" stroke-width=".7" stroke-linecap="round" opacity=".8"/>`;
  } else if (sh === "sheath") {
    let dots = ""; for (let r = 0; r < 7; r++) for (let c = 0; c < 2; c++) dots += `<circle cx="${f1(12.4 + c * 2.8 - r * 0.1)}" cy="${16 + r * 5}" r=".55"/>`;
    g = `<path d="M10 8C16.8 8 19.4 18 18.8 32C18.2 44 14.6 52 11 54C8.6 50 7 40 7.2 28C7.4 16 8 9 10 8Z" fill="url(#bl-giltA)" stroke="${ink}" stroke-width=".6"/>`
      + `<g fill="${ink}" opacity=".6">${dots}</g><path d="M10.4 9C9 24 9.6 42 11 53" fill="none" stroke="${ink}" stroke-width=".6"/><path d="M15.6 12C17.4 18 17.8 26 17.4 32" fill="none" stroke="${hi}" stroke-width=".6" opacity=".7"/>`;
  } else if (sh === "whisker") {
    g = `<path d="M6 56C9 46 16 40 15 28C14 18 8 14 11 4L12.6 4.4C10.2 14 16.4 18 17.2 28C18.2 40 11.2 47 7.6 56.4Z" fill="url(#bl-giltA)" stroke="${ink}" stroke-width=".5"/><path d="M11.8 6C10.8 14 15.4 18 16 27" fill="none" stroke="${hi}" stroke-width=".45" opacity=".75"/>`;
  } else if (sh === "antler") {
    g = line("M8 57C9.4 45 11.4 33 9.4 19C8.6 13 7 8.6 5 4.6M10.4 41C14 37 17 34.4 19 28.6M9.8 28.6C13.2 24.6 15.2 20.4 15.6 14.2M8.6 15.6C10.4 12 12 9.6 12.6 6", 1.9)
      + `<path d="M7.6 56C8.6 52 9.4 49 9.6 46" fill="none" stroke="${ink}" stroke-width=".5" stroke-dasharray="1 1.2" opacity=".7"/>`;
  } else if (sh === "root") {
    g = line("M12 4C12 18 11 26 9 34C7.6 41 5 48 4 56M11 22C14 28 17 32 19 40M9.4 32C11 38 12 46 13 55M10 40C7.4 44 6.2 48 6.4 52M17 35C19 37 20.4 37.4 21.6 37", 1.15)
      + `<ellipse cx="12" cy="5" rx="2.6" ry="1.8" fill="url(#bl-giltA)" stroke="${ink}" stroke-width=".5"/>`;
  } else if (sh === "mane") {
    g = line("M12 54C10 42 5.6 28 7.8 6M12 54C12.2 40 11 24 13 4.6M12 54C14.2 42 18.4 28 16.2 7.6M12 54C11 45 8.8 35 10 19M12 54C13 45 15.2 36 14.2 22", 1.05)
      + `<rect x="9.4" y="50" width="5.2" height="6.4" rx="1.2" fill="url(#bl-giltA)" stroke="${ink}" stroke-width=".5"/><path d="M9.6 52.4H14.4" stroke="${ink}" stroke-width=".4"/>`;
  } else {
    g = `<path d="M5 14L17 8.4L21 22L18.4 40L8 46.4L3 30Z" fill="url(#bl-brassV)" stroke="${ink}" stroke-width=".6" stroke-linejoin="round"/>`
      + `<path d="M4.4 24C9 22 15 20.4 20.2 20.4M3.8 32C9 31 14 30 19.4 29.2" fill="none" stroke="#3b2306" stroke-width=".7" opacity=".7"/><path d="M4.6 24.8C9 23 15 21.4 20 21.4" fill="none" stroke="${hi}" stroke-width=".4" opacity=".6"/>`
      + `<path d="M6.4 15.6L16.4 10.8" stroke="${hi}" stroke-width=".7" stroke-linecap="round" opacity=".7"/>`;
  }
  return `<svg viewBox="0 0 24 60" aria-hidden="true">${g}</svg>`;
}
// 傳說的金框（160×188）：兩圈描金、一圈珠、頂上一顆星、底下兩枝月桂
let medalC = "";
const medalSvg = () => medalC || (medalC = (() => {
  let beads = ""; for (let i = 0; i < 56; i++) { const a = (i / 56) * Math.PI * 2; beads += `<circle cx="${f1(80 + 70.4 * Math.cos(a))}" cy="${f1(92 + 83.4 * Math.sin(a))}" r=".9"/>`; }
  let leaves = "";
  for (const side of [-1, 1]) for (let i = 0; i < 6; i++) {
    const a = Math.PI / 2 + side * (0.16 + i * 0.13), x = 80 + 78 * Math.cos(a), y = 92 + 92 * Math.sin(a), r = (a * 180) / Math.PI + (side > 0 ? 90 : -90);
    for (const k of [-1, 1]) leaves += `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="6" ry="2.1" transform="rotate(${f1(r + k * 38)} ${f1(x)} ${f1(y)}) translate(${f1(k * 4.4)} 0)"/>`;
  }
  return `<svg class="bl-bk-medal" viewBox="0 0 160 188" aria-hidden="true">
<ellipse cx="81.6" cy="95" rx="77" ry="90" fill="#2a1805" opacity=".3"/>
<ellipse cx="80" cy="92" rx="76" ry="89" fill="url(#bl-bk-night)"/>
<ellipse cx="80" cy="92" rx="66" ry="79" fill="url(#bl-bk-parch)"/>
<ellipse cx="80" cy="92" rx="76" ry="89" fill="none" stroke="url(#bl-giltA)" stroke-width="5.6"/>
<ellipse cx="80" cy="92" rx="72.4" ry="85.4" fill="none" stroke="#6f420c" stroke-width=".6"/>
<g fill="url(#bl-giltA)">${beads}</g>
<ellipse cx="80" cy="92" rx="66" ry="79" fill="none" stroke="url(#bl-giltLine)" stroke-width="1.3"/>
<ellipse cx="80" cy="92" rx="63.4" ry="76.4" fill="none" stroke="#a8741f" stroke-width=".4" opacity=".7"/>
<g fill="url(#bl-giltA)" stroke="#6f420c" stroke-width=".3">${leaves}</g>
<path d="M80 -6.4L83 2.2L92 2.4L84.8 7.8L87.4 16.4L80 11.2L72.6 16.4L75.2 7.8L68 2.4L77 2.2Z" fill="url(#bl-giltA)" stroke="#6f420c" stroke-width=".5"/>
<circle cx="80" cy="5.6" r="1.6" fill="#fff6dc" opacity=".8"/>
</svg>`;
})());
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
const labelDate = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || "")); return m ? `Taichung, ${+m[3]}. ${ROMAN[+m[2] - 1]}. ${m[1]}` : ""; };

const W0 = 402; // 社長的 iPhone 寬
const SW = 372; // 紙寬（跟試玩頁的圖鑑頁一樣）
const GAP = 10; // 一張紙與下一張之間
const HOLD = 750; // 長按進化要按住多久（毫秒）
const KEEP = 9; // 手邊最多留幾頁（畫好、拿下畫面的）
const RM = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

const f1 = (v) => Math.round(v * 10) / 10;
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
// 段落最後四個字綁在一起：末行不會只剩一兩個字（WebKit 的 text-wrap: pretty 會把整段排短、兩端對齊後字被拉開，所以不用它）
const tail = (s) => { const a = [...String(s ?? "")]; return a.length <= 6 ? esc(a.join("")) : `${esc(a.slice(0, -4).join(""))}<span class="bl-bk-nb">${esc(a.slice(-4).join(""))}</span>`; };
const url = (p) => new URL(p, import.meta.url).href;
const join = (a, last) => (a.length < 2 ? a[0] || "" : `${a.slice(0, -1).join("、")}${last}${a[a.length - 1]}`);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// 動作感應（照 assets/motion.js 的 tiltGrant）：iPhone 只在一次點擊裡問得到，問過就記著；別的手機不用問；電腦沒得傾斜。
// 不 import motion.js：子資料夾 import ../ 的檔，正式站版本化後會載成兩份（踩過的坑「發佈」）。
let tiltOk = null;
async function tiltGrant() {
  if (tiltOk !== null) return tiltOk;
  const E = typeof window !== "undefined" ? window.DeviceOrientationEvent : null;
  if (!E || RM || !matchMedia("(pointer: coarse)").matches) return (tiltOk = false);
  if (typeof E.requestPermission !== "function") return (tiltOk = true);
  try { return (tiltOk = (await E.requestPermission()) === "granted"); } catch { return false; } // 不在點擊裡：還不知道，下次點再問
}

// 出沒條件寫成一句話
function whereText(sp, D) {
  if (sp.window) { const w = D.windows?.[sp.window]; return w?.zh ? `${w.zh}。` : ""; } // 傳說：windows 表的那個窗口
  const w = sp.where;
  if (!w) return "";
  const we = w.weather || [];
  const wea = ["clear", "cloudy", "rain"].every((k) => we.includes(k)) ? "不論晴雨" : join(we.map((k) => WEA[k]).filter(Boolean), "或");
  const slots = (w.slot || []).map((k) => SLOT[k]).filter(Boolean);
  const when = slots.length >= 4 ? "任何時辰" : slots.join("、");
  const star = sp.star && D.stars?.[sp.star]?.zh;
  const sky = [star ? `${star}升到頭頂時` : "", MOON[sp.moon] ? `只在${MOON[sp.moon]}` : ""].filter(Boolean).join("，");
  const hab = join((w.habitat || []).map((k) => HAB[k]).filter(Boolean), "或");
  const sea = (w.season || []).map((k) => SEA[k]).filter(Boolean);
  return `${wea}的${when}${sky ? `，${sky}` : ""}，在${hab}；${sea.length >= 4 ? "一年四季都有" : `${sea.join("、")}才有`}。`;
}

// 潛力星：五顆，0.5 一級
function starsSvg(p, id) {
  const s = 13, g = 3, n = 5, w = n * s + (n - 1) * g, v = Math.max(0, Math.min(5, Number(p) || 0));
  const fill = Math.floor(v) * (s + g) + (v % 1 ? s / 2 : 0);
  const star = (cx) => { let d = ""; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? s * 0.22 : s * 0.5; d += `${i ? "L" : "M"}${f1(cx + r * Math.cos(a))} ${f1(s / 2 + 0.6 + r * Math.sin(a))}`; } return `<path d="${d}Z"/>`; };
  let all = ""; for (let i = 0; i < n; i++) all += star(s / 2 + i * (s + g));
  return `<svg class="bl-bk-stars" viewBox="0 0 ${w} ${s}" width="${w}" height="${s}" role="img" aria-label="${v} 顆星，滿分 5 顆"><defs><clipPath id="bl-bk-sc-${id}"><rect width="${f1(fill)}" height="${s + 2}"/></clipPath></defs><g fill="none" stroke="#a8741f" stroke-width=".8" stroke-linejoin="round">${all}</g><g fill="#b8862e" stroke="#7a4c10" stroke-width=".4" stroke-linejoin="round" clip-path="url(#bl-bk-sc-${id})">${all}</g></svg>`;
}

// 圓銅鈕（試玩頁關閉鈕的那一圈）刻上不同的記號
const brass = closeSvg.split("\n")[0]; // 關閉鈕的第一行＝銅圈本身
const arrowSvg = (dir) => {
  const d = dir < 0 ? "M19.4 11L13.4 17L19.4 23" : "M14.6 11L20.6 17L14.6 23";
  return `${brass.replace('class="bl-x-svg"', 'class="bl-bk-arrow-svg"')}<path d="${d}" fill="none" stroke="#fff3c8" stroke-opacity=".55" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" transform="translate(.4 .6)"/><path d="${d}" fill="none" stroke="#2a1704" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
};
const tocSvg = (() => { // 目錄：九個小方格
  let sq = ""; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) sq += `<rect x="${f1(11.6 + c * 4)}" y="${f1(11.6 + r * 4)}" width="2.8" height="2.8" rx=".4"/>`;
  return `${brass}<g fill="#fff3c8" fill-opacity=".55" transform="translate(.4 .6)">${sq}</g><g fill="#2a1704">${sq}</g></svg>`;
})();

// 靈露：need 顆水滴，前 n 顆是滿的（不寫「2／3」）
function dropsHtml(n, need, ready) {
  const w = 11, h = 15, g = 5, full = Math.min(n, need);
  let s = "";
  for (let j = 0; j < need; j++) {
    const x = j * (w + g), c = x + w / 2;
    const d = `M${f1(c)} .8C${f1(c + 1.6)} 3.8 ${f1(x + w - 0.6)} 6.8 ${f1(x + w - 0.6)} 9.6C${f1(x + w - 0.6)} 12.6 ${f1(c + 2.6)} 14.4 ${f1(c)} 14.4C${f1(c - 2.6)} 14.4 ${f1(x + 0.6)} 12.6 ${f1(x + 0.6)} 9.6C${f1(x + 0.6)} 6.8 ${f1(c - 1.6)} 3.8 ${f1(c)} .8Z`;
    s += j < full
      ? `<path d="${d}" fill="url(#bl-bk-dew)" stroke="#2c4a6e" stroke-width=".7"/><path d="M${f1(x + 3.1)} 10C${f1(x + 3)} 8.2 ${f1(x + 3.8)} 6.6 ${f1(x + 4.8)} 5.4" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width=".9" stroke-linecap="round"/>`
      : `<path d="${d}" fill="none" stroke="#a8741f" stroke-width=".8" stroke-dasharray="1.6 1.2"/>`;
  }
  const vw = need * (w + g) - g;
  return `<span class="bl-bk-dropwrap${ready ? " is-ready" : ""}"><svg class="bl-bk-drops" viewBox="0 0 ${vw} ${h}" width="${vw}" height="${h}" role="img" aria-label="靈露 ${full} 滴，要 ${need} 滴">${s}</svg></span>`;
}

// 速寫頁的天氣：鉛筆畫的小圖
function wxGlyph(c) {
  const cloud = (y) => `<path d="M5.4 ${14.6 + y}H14.8A3.2 3.2 0 0 0 15 ${8.2 + y}A4.6 4.6 0 0 0 6.2 ${9.3 + y}A2.7 2.7 0 0 0 5.4 ${14.6 + y}Z"/>`;
  let g = "";
  if (c === "clear") { g = `<circle cx="10" cy="10" r="3.6"/>`; for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; g += `<path d="M${f1(10 + 5.6 * Math.cos(a))} ${f1(10 + 5.6 * Math.sin(a))}L${f1(10 + 7.8 * Math.cos(a))} ${f1(10 + 7.8 * Math.sin(a))}"/>`; } }
  else if (c === "cloudy") g = cloud(0);
  else if (c === "fog") g = `<path d="M3 7.5C5 6 7 9 9.5 7.5S14 6 17 7.5M3 11.5C5 10 7 13 9.5 11.5S14 10 17 11.5M4 15.5C6 14 8 17 10.5 15.5S15 14 16.5 15.5"/>`;
  else if (c === "rain") g = `${cloud(-3.4)}<path d="M7 14.4L6 17.4M10.4 14.4L9.4 17.4M13.8 14.4L12.8 17.4"/>`;
  else g = `${cloud(-3.4)}<path d="M10.8 12.2L8.6 15.4H11.2L9.6 18.6"/>`;
  return `<svg viewBox="0 0 20 20" aria-hidden="true"><g fill="none" stroke="#55514b" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round">${g}</g></svg>`;
}

// 背面的紙：同一張 paper.svg，拿掉 manifest 寫的橢圓框（next.frame 一圈）與兩條分隔線（rules）上的線段。
// 判斷照每一段路徑起點（paper.svg 的路徑都用絕對座標 M 開頭）；拿不到原檔就用原本那張。
function stripPaper(svg, pm, { oval, rules }) {
  const fi = pm.frame?.inner, nf = pm.next?.frame, ys = [pm.rules?.underCreature, pm.rules?.underTitle].filter(Number.isFinite);
  if (!Array.isArray(fi) || !nf) return svg;
  const [x0, , x1] = fi;
  return svg.replace(/(<path\b[^>]*?\sd=")([^"]*)"/g, (all, head, d) => {
    const keep = d.split(/(?=M)/).filter((sub) => {
      const m = /^M\s*(-?[\d.]+)[\s,]*(-?[\d.]+)/.exec(sub);
      if (!m) return true;
      const x = Number(m[1]), y = Number(m[2]);
      if (rules && x > x0 + 70 && x < x1 - 70 && ys.some((ry) => Math.abs(y - ry) <= 15)) return false;
      if (oval && x < x1 + 20) { const e = ((x - nf.cx) / nf.rx) ** 2 + ((y - nf.cy) / nf.ry) ** 2; if (e >= 0.6 && e <= 1.5) return false; }
      return true;
    });
    return `${head}${keep.join("")}"`;
  });
}

// 代表那一隻＋留著的＋異色的，一隻一次（郵戳疊的順序）
function individuals(d) {
  const seen = new Set(), out = [];
  for (const x of [d.rep, ...(d.keep || []), ...(d.shiny || [])]) if (x && !seen.has(x.uid)) { seen.add(x.uid); out.push(x); }
  return out;
}

export function mountBook(startId, opts = {}) { // opts.back：從宮殿來（三、12 池邊點池水）時，關閉回那一站
  const root = document.createElement("section");
  root.className = "bl-book";
  root.setAttribute("aria-label", "百靈誌圖鑑");
  root.style.opacity = "0";
  root.innerHTML = `${defsSvg()}<svg class="bl-defs" width="0" height="0" aria-hidden="true" focusable="false"><defs><linearGradient id="bl-bk-night" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#2c4478"/><stop offset=".5" stop-color="#18284e"/><stop offset="1" stop-color="#0c1430"/></linearGradient><radialGradient id="bl-bk-parch" cx=".5" cy=".42" r=".62"><stop offset="0" stop-color="#fbf3df"/><stop offset=".7" stop-color="#efe0bd"/><stop offset="1" stop-color="#dcc595"/></radialGradient><linearGradient id="bl-bk-dew" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#e4f0fb"/><stop offset=".45" stop-color="#8fb3d8"/><stop offset="1" stop-color="#3f6894"/></linearGradient></defs></svg>
<div class="bl-bk-desk" style="background-image:url('${WOOD}')"></div><div class="bl-bk-lamp"></div>
<div class="bl-bk-view"><div class="bl-bk-track"></div></div>
<button type="button" class="bl-bk-arrow bl-bk-prev" aria-label="上一頁">${arrowSvg(-1)}</button>
<button type="button" class="bl-bk-arrow bl-bk-next" aria-label="下一頁">${arrowSvg(1)}</button>
<div class="bl-bk-top"><button type="button" class="bl-bk-tocb" aria-label="目錄" hidden>${tocSvg}</button><button type="button" class="bl-bk-x" aria-label="關閉">${closeSvg}</button></div>`;
  const $ = (s) => root.querySelector(s);
  const view = $(".bl-bk-view"), track = $(".bl-bk-track"), prev = $(".bl-bk-prev"), next = $(".bl-bk-next"), tocb = $(".bl-bk-tocb");

  // 計時器與動畫都登記起來，離開時一次拆光
  let dead = false;
  const timers = new Set(), anims = new Set(), blobs = [], ios = [];
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); if (!dead) fn(); }, ms); timers.add(id); return id; };
  const stopLater = (id) => { clearTimeout(id); timers.delete(id); };
  const capped = (p, ms) => Promise.race([p, new Promise((res) => later(res, ms))]);
  // 動畫跑完自己把最後一格寫進 style 再拿掉（試玩頁記過：WebKit 的 commitStyles() 有時寫回開始前的值）
  function play(el, kf, opt) {
    if (!el || dead) return Promise.resolve();
    const o = typeof opt === "number" ? { duration: opt } : { ...opt };
    if (RM) { o.duration = 1; o.delay = 0; o.easing = "linear"; }
    o.fill = "forwards";
    let a;
    try { a = el.animate(kf, o); } catch { return Promise.resolve(); }
    anims.add(a);
    const end = kf[kf.length - 1];
    return a.finished.then(() => {
      anims.delete(a); if (dead) return;
      for (const p in end) if (p !== "offset" && p !== "easing") el.style[p] = String(end[p]);
      a.cancel();
    }, () => { anims.delete(a); });
  }

  // ——— 資料 ———
  let D = null, SPD = {}, PM = {}, DX = {}; // 種類表、id → 那一筆、page manifest、id → G.dex(id)
  const papers = { front: "", plain: "", noOval: "" };
  let slots = []; // 第 0 頁目錄，之後一種一頁（species.json 的順序）
  const idxOf = (id) => slots.findIndex((s) => s.id === id);
  const INFO = new Map(); // id → Promise<art.js 的圖資訊>
  const info = (id) => { let p = INFO.get(id); if (!p) { p = artInfo(id).catch(() => null); INFO.set(id, p); } return p; };
  const known = (d) => !!(d && (d.seen || d.got)); // 進化、孵出來的那一種 dex 的 seen 是 false（沒「遇見」過），但收到了就算認得
  const nameOf = (id) => (known(DX[id]) ? DX[id].zh : "？？？");

  // ——— 版面量測：窄一點的手機整張紙等比縮 ———
  let cur = 0, W = W0, k = 1, vh = 600;
  const SH = SW * 1.5;
  function dims() {
    W = root.clientWidth || innerWidth;
    k = Math.min(1, (W - 30) / SW);
    vh = view.clientHeight;
  }
  const ps = SW / 1200;
  const R = (r, d) => { const o = r && [r.x, r.y, r.w, r.h].every(Number.isFinite) ? r : d; return { x: o.x * ps, y: o.y * ps, w: o.w * ps, h: o.h * ps }; };
  const box = (r) => `left:${f1(r.x)}px;top:${f1(r.y)}px;width:${f1(r.w)}px;height:${f1(r.h)}px`;
  const leafStyle = (j) => `width:${f1(SW * k)}px;height:${f1(SH * k)}px${j ? `;margin-top:${GAP}px` : ""}`;
  const sheetStyle = () => `width:${SW}px;height:${SH}px${k < 1 ? `;transform:scale(${k})` : ""}`;
  // 紙的尺寸一開始就寫進 HTML：紙是絕對定位，沒寫的那一刻停點都擠在 0，WebKit 會記成「停在背面」，量好後就捲到背面去
  const leaf = (j, paper, inner, cls = "") => `<div class="bl-bk-leaf${cls}" style="${leafStyle(j)}"><div class="bl-bk-sheet" style="${sheetStyle()}"><img class="bl-bk-paper" alt="" src="${papers[paper]}">${inner}</div></div>`;
  const tailHtml = () => `<div class="bl-bk-tail" style="height:${Math.max(0, f1(vh - SH * k))}px"></div>`;
  // 背面與目錄的內框：往內讓開四角的角花與沿邊的小枝（約 50 單位）
  const bodyBox = () => { const fi = Array.isArray(PM.frame?.inner) ? PM.frame.inner : [160, 172, 1040, 1628]; return { x: (fi[0] + 50) * ps, y: (fi[1] + 44) * ps, w: (fi[2] - fi[0] - 100) * ps, h: (fi[3] - fi[1] - 88) * ps }; };

  // ——— 一頁一個 page：{ i, kind, id, sp, d, stage, el, info, view, shinyAt, shinies, form, inds, front, seq } ———
  const built = new Map(); // i → page（畫好的；在不在畫面上看 el.isConnected）
  let pmN = 0;

  function postmarkFor(ind) {
    const n = ++pmN;
    let s = postmarkSvg(String(ind.date || "").replaceAll("-", "."))
      .replaceAll("台中・微雨", `台中・${WX1[ind.wx] || "晴"}`).replaceAll("首次收錄", esc(ind.hm || ""))
      .replaceAll("bl-pmTop", `bl-pmTop-${n}`).replaceAll("bl-pmBot", `bl-pmBot-${n}`);
    if (ind.shiny && PM_INK[ind.shiny]) s = s.replaceAll("#2b2440", PM_INK[ind.shiny]);
    return s;
  }
  const pmStackHtml = (p) => p.inds.slice(0, 3).map((x, j) => `<span class="bl-bk-pmi" style="z-index:${3 - j};transform:translate(${j * 6}px,${-j * 5}px) rotate(${j * 10}deg)${j ? ";opacity:.5" : ""}">${postmarkFor(x)}</span>`).join("");
  function capHtml(p) {
    const rep = p.d.rep || {}, nm = rep.name || "";
    return `<p class="bl-bk-nmrow"><b>名字</b><button type="button" class="bl-bk-name${nm ? "" : " is-empty"}" aria-label="${nm ? `名字：${esc(nm)}` : "取名字"}">${nm ? esc(nm) : "&#8203;"}</button></p>
<p><b>身長</b><span>${esc(p.sp.length_cm)} cm${rep.size && SIZE[rep.size] ? `<i class="bl-bk-size">${SIZE[rep.size]}</i>` : ""}</span></p>
<p><b>脾氣</b><span>${esc(rep.temper || "")}</span></p>`;
  }
  function formsHtml(p) {
    const got = p.d.forms.got;
    if (!got.length) return "";
    const zh = Object.fromEntries((p.sp.forms || []).map((f) => [f.key, f.zh]));
    return got.map((key) => `<button type="button" role="tab" class="bl-bk-form${key === p.form ? " is-on" : ""}" data-form="${esc(key)}" aria-selected="${key === p.form}">${esc(zh[key] || key)}</button>`).join("");
  }
  function ecoText(d) {
    const a = [];
    if (d.follows.length) a.push(`跟著${join(d.follows.map(nameOf), "或")}來。`);
    if (d.brings.length) a.push(`牠來了，${join(d.brings.map(nameOf), "和")}會跟來。`);
    return a.join("");
  }

  // 收到的那一頁：正面
  function frontHtml(p) {
    const sp = p.sp, d = p.d, pm = PM, i = p.i;
    const rc = R(pm.creature, { x: 150, y: 196, w: 900, h: 675 }), rt = R(pm.title, { x: 190, y: 930, w: 820, h: 250 });
    const rx = R(pm.text, { x: 190, y: 1250, w: 520, h: 380 }), rn = R(pm.next, { x: 776, y: 1300, w: 240, h: 180 });
    const fi = Array.isArray(pm.frame?.inner) ? pm.frame.inner : null, nf = pm.next?.frame, U = UNDER.kupfer;
    const evo = p.evo, nd = evo ? DX[evo.to] : null;
    if (fi) rx.h = Math.min(rx.h, (fi[3] - 62) * ps - rx.y); // 下緣停在內框左下角的角花上面（試玩頁同一條）
    if (!evo) rx.w = rt.w; // 沒有下一階：那一格沒有橢圓框，字橫跨整個內框
    const fam = D.families?.[sp.family] || {};
    const where = whereText(sp, D);
    const evoRow = evo && !nd.got; // 下一階已經收到：橢圓框裡就是牠，不再列靈露
    const ready = evoRow && !!G.canEvolve(sp.id);
    const q = evo ? { x: nf && Number.isFinite(nf.cx) ? nf.cx * ps : rn.x + rn.w / 2, y: nf && Number.isFinite(nf.cy + nf.ry) ? (nf.cy + nf.ry) * ps + 5 : rn.y + rn.h + 6 } : null;
    return `<div class="bl-bk-pg">
  <div class="bl-bk-plate" style="${box(rc)}"><img class="bl-bk-pv" data-k="a" alt="${esc(sp.zh)}"><img class="bl-bk-pv" data-k="b" alt=""><div class="bl-bk-gleam" aria-hidden="true"><i></i></div><div class="bl-bk-glow" aria-hidden="true"></div></div>
  <div class="bl-bk-tabs" role="tablist" style="left:${f1(rc.x)}px;width:${f1(rc.w)}px;top:${f1(rc.y + 8)}px">${VIEWS.map(([v, label]) => `<button type="button" role="tab" class="bl-bk-tab" data-view="${v}" hidden>${label}${v === "shiny" ? '<i class="bl-bk-swatch"></i>' : ""}</button>`).join("")}</div>
  ${d.forms.got.length ? `<div class="bl-bk-forms" role="tablist" style="left:${f1(rc.x)}px;width:${f1(rc.w)}px;top:${f1(rc.y + 37)}px">${formsHtml(p)}</div>` : ""}
  <div class="bl-bk-cap" style="left:${f1(rc.x + U.cap)}px;top:${f1(rc.y + rc.h - 47)}px">${capHtml(p)}</div>
  <button type="button" class="bl-bk-pm${p.inds.length > 1 ? " is-many" : ""}" style="left:${f1(rc.x + rc.w + U.pm[0])}px;top:${f1(rc.y + rc.h + U.pm[1])}px" aria-label="${p.inds.length > 1 ? "換一隻當代表" : "郵戳"}"${p.inds.length > 1 ? "" : " tabindex=\"-1\""}>${pmStackHtml(p)}</button>
  <div class="bl-bk-seal" style="left:${f1(rc.x + U.seal - 25)}px;top:${f1(rc.y + rc.h - 16 - 25)}px"><div class="bl-bk-laurel">${laurelSvg()}</div>${sealSvg()}</div>
  <div class="bl-bk-ttl" style="${box(rt)}"><h2 class="bl-bk-zh">${esc(sp.zh)}</h2><p class="bl-bk-de">${esc(sp.de)}</p><p class="bl-bk-la">${esc(sp.latin)}</p><p class="bl-bk-fam"><span>${esc(fam.zh)}</span><span class="bl-bk-dot">·</span><span class="bl-bk-famde">${esc(fam.de)}</span><span class="bl-bk-rar">${esc(RAR[sp.rarity] || "")}</span></p></div>
  <div class="bl-bk-txt${evo ? "" : " is-wide"}" style="${box(rx)}">${where ? `<p class="bl-bk-row"><b>出沒</b><span>${esc(where)}</span></p>` : ""}${evoRow ? `<p class="bl-bk-row bl-bk-evorow"><b>進化</b><span>${dropsHtml(d.drops, evo.drops, ready)}</span></p>` : ""}</div>
  <div class="bl-bk-matewrap" style="top:${f1(SH - MATE_H - 9)}px;height:${MATE_H}px">${mateInner(sp.id)}</div>
  ${evo ? `<div class="bl-bk-evo" style="${box(rn)}"></div><span class="bl-bk-q${known(nd) ? " is-name" : ""}" style="left:${f1(q.x)}px;top:${f1(q.y)}px">${esc(nameOf(evo.to))}</span>` : ""}
</div>`;
  }
  // 收到的那一頁：背面
  function backHtml(p) {
    const sp = p.sp, b = bodyBox(), sc = sp.scout || {}, tr = sp.trace || {}, eco = ecoText(p.d);
    return `<div class="bl-bk-body" style="${box(b)}"><div class="bl-bk-flow">
  <section class="bl-bk-sec"><h3>出處</h3><p class="bl-bk-p">${tail(sp.source)}</p></section>
  <section class="bl-bk-sec"><h3>球探報告</h3>
    <p class="bl-bk-row"><b>性格</b><span>${esc(sc.temper)}</span></p>
    <p class="bl-bk-row"><b>偏好</b><span>${esc(sc.likes)}</span></p>
    <p class="bl-bk-row bl-bk-pot"><b>潛力</b><span>${starsSvg(sc.potential, p.i)}</span></p>
    <p class="bl-bk-p">${tail(sc.report)}</p></section>
  <section class="bl-bk-sec"><h3>蹤跡</h3><p class="bl-bk-p"><b class="bl-bk-kind">${esc(tr.kind)}</b>${tail(tr.text)}</p></section>
  ${eco ? `<section class="bl-bk-sec"><h3>生態</h3><p class="bl-bk-p">${tail(eco)}</p></section>` : ""}
</div></div>`;
  }
  // 只遇過：鉛筆速寫頁（速寫、名字、遇見過的天氣）
  function sketchHtml(p) {
    const pm = PM, rc = R(pm.creature, { x: 150, y: 196, w: 900, h: 675 }), rt = R(pm.title, { x: 190, y: 930, w: 820, h: 250 });
    const rx = R(pm.text, { x: 190, y: 1250, w: 520, h: 380 }); rx.w = rt.w; rx.h = Math.min(rx.h, 110);
    const wx = CATS.filter((c) => p.d.weathers.includes(c));
    return `<div class="bl-bk-pg bl-bk-sk">
  <div class="bl-bk-plate" style="${box(rc)}"></div>
  <div class="bl-bk-ttl" style="${box(rt)}"><h2 class="bl-bk-zh">${esc(p.sp.zh)}</h2></div>
  <div class="bl-bk-txt is-wide" style="${box(rx)}">${wx.length ? `<p class="bl-bk-row bl-bk-wxrow"><b>遇見</b><span>${wx.map((c) => `<span class="bl-bk-wx">${wxGlyph(c)}<i>${WX1[c]}</i></span>`).join("")}</span></p>` : ""}</div>
</div>`;
  }
  // 目錄：六族各一張紙，每種一個小格（沒遇過＝空框，遇過＝速寫小圖，收到＝銅版小圖）
  const cellName = (zh) => { const a = [...zh]; if (a.length <= 4) return esc(zh); const h = Math.ceil(a.length / 2); return `${esc(a.slice(0, h).join(""))}<br>${esc(a.slice(h).join(""))}`; };
  function cellHtml(id) {
    const d = DX[id], st = d.got ? "got" : d.seen ? "seen" : "none";
    return `<button type="button" class="bl-bk-cell is-${st}" data-go="${esc(id)}" aria-label="${known(d) ? esc(d.zh) : "還沒遇見"}"><span class="bl-bk-cf"><span class="bl-bk-ca"></span></span><span class="bl-bk-cn">${known(d) ? cellName(d.zh) : ""}</span></button>`;
  }
  function tocHtml() {
    const b = bodyBox();
    return Object.keys(D.families || {}).map((f, j) => {
      const fam = D.families[f], ids = D.species.filter((s) => s.family === f).map((s) => s.id);
      return leaf(j + 1, "plain", `<div class="bl-bk-toc" style="${box(b)}"><div class="bl-bk-tochead"><h3>${esc(fam.zh)}</h3><p>${esc(fam.de)}</p></div><div class="bl-bk-grid">${ids.map(cellHtml).join("")}</div></div>`, " bl-bk-tocleaf");
    }).join("");
  }

  // 傳說：一隻一張紙（G.legends() 的順序）
  function legendsHtml() {
    const b = bodyBox();
    return G.legends().map((lg, j) => {
      const d = DX[lg.id] || {}, k = known(d), sp = SPD[lg.id] || {}, tk = sp.trace?.kind || "";
      let tr = ""; for (let t = 0; t < Math.min(lg.traces, 12); t++) tr += `<span class="bl-bk-tr" style="transform:rotate(${TR_ROT[t]}deg)">${traceGlyph(tk)}</span>`;
      const med = k
        ? `<button type="button" class="bl-bk-lgmed bl-bk-golink" data-go="${esc(lg.id)}" aria-label="${esc(d.zh)}">${medalSvg()}<span class="bl-bk-lgart" data-art="${esc(lg.id)}"></span></button>`
        : `<div class="bl-bk-lgmed" aria-hidden="true">${medalSvg()}</div>`;
      return leaf(j, "plain", `<div class="bl-bk-lg" style="${box(b)}"><div class="bl-bk-tochead"><h3>傳說</h3><p>Legenden</p></div>${med}
<h2 class="bl-bk-lgzh${k ? "" : " is-unknown"}">${k ? esc(d.zh) : "？？？"}</h2>${k && sp.de ? `<p class="bl-bk-lgde">${esc(sp.de)}</p>` : ""}
<p class="bl-bk-lgwin">${esc(winLine(lg))}</p>
<div class="bl-bk-lgtr"${tr ? ` role="img" aria-label="牠留下的${esc(tk)}"` : ' aria-hidden="true"'}>${tr}</div></div>`, " bl-bk-lgleaf");
    }).join("");
  }
  // 隨行（三、12；社長 12-09「要可以在單隻按 也要有總隨行可以看」）：每一種收到的那一頁正面有一顆銅鈕；
  // 目錄最前面一張紙看三隻（第一隻大框在上、兩隻在下；空的就是空金框；點牠翻到牠那一頁）。框裡的圖照圖鑑四階（d.view）。
  const MATE_H = 26; // 銅鈕夾在內框下緣與紙邊之間、置中（出沒那一格不讓位：有進化那一行的種會擠）
  function mateInner(id) {
    const pt = G.party(), on = pt.includes(id), full = !on && pt.length >= G.PARTY_MAX;
    const dots = Array.from({ length: G.PARTY_MAX }, (_, i) => `<i${i < pt.length ? ' class="is-on"' : ""}></i>`).join("");
    return `<button type="button" class="bl-bk-mate${on ? " is-on" : ""}"${full ? " disabled" : ""} aria-pressed="${on}">${on ? "不帶牠了" : full ? "已帶三隻" : "帶牠隨行"}<span class="bl-bk-matedots" aria-hidden="true">${dots}</span></button>`;
  }
  function partyHtml() {
    const b = bodyBox(), pt = G.party(), sk = D.rules?.skills || {};
    const one = (id, big) => {
      const cls = `bl-bk-ptmed${big ? " is-big" : ""}`;
      if (!id) return `<div class="bl-bk-ptone"><div class="${cls}" aria-hidden="true">${medalSvg()}</div></div>`;
      const d = DX[id] || {}, sp = SPD[id] || {}, k = sk[sp.skill] || {}, nm = d.rep?.name || d.zh || sp.zh;
      return `<div class="bl-bk-ptone"><button type="button" class="${cls} bl-bk-golink" data-go="${esc(id)}" aria-label="${esc(nm)}">${medalSvg()}<span class="bl-bk-lgart" data-art="${esc(id)}"></span></button>`
        + `<p class="bl-bk-ptnm">${esc(nm)}</p>${k.zh ? `<p class="bl-bk-ptsk">${esc(k.zh)}</p>` : ""}</div>`;
    };
    return leaf(0, "plain", `<div class="bl-bk-pt" style="${box(b)}"><div class="bl-bk-tochead"><h3>隨行</h3><p>Begleiter</p></div>`
      + `<div class="bl-bk-ptrow">${one(pt[0], true)}</div><div class="bl-bk-ptrow">${one(pt[1])}${one(pt[2])}</div></div>`, " bl-bk-ptleaf");
  }
  function updateParty() {
    const p0 = built.get(0), lf = p0?.el.querySelector(".bl-bk-ptleaf");
    if (lf) { const t = document.createElement("div"); t.innerHTML = partyHtml(); lf.replaceWith(t.firstElementChild); loadArts(p0); }
    for (const [, q] of built) q.el.querySelectorAll(".bl-bk-matewrap").forEach((w) => { if (q.id) w.innerHTML = mateInner(q.id); });
  }
  function toggleMate(id) {
    const pt = G.party(), on = pt.includes(id);
    G.setParty(on ? pt.filter((x) => x !== id) : [...pt, id]);
    updateParty();
  }
  // 古生靈：學會寄回來復原的那幾種，一個玻璃面的標本木盒（沒有紙）
  function amberHtml() {
    const kinds = G.amber().kinds;
    const cells = kinds.map((a) => {
      const d = DX[a.id] || {}, sp = SPD[a.id] || {};
      const pin = '<i class="bl-bk-ampin" aria-hidden="true"></i>';
      if (!a.got) return `<div class="bl-bk-amcell" aria-hidden="true"><span class="bl-bk-ambed"></span><span class="bl-bk-amfig"></span><span class="bl-bk-amlab is-blank">${pin}</span></div>`;
      return `<button type="button" class="bl-bk-amcell bl-bk-golink is-got" data-go="${esc(a.id)}" aria-label="${esc(d.zh || sp.zh)}"><span class="bl-bk-ambed"></span><span class="bl-bk-amfig" data-art="${esc(a.id)}"></span>`
        + `<span class="bl-bk-amlab">${pin}<b>${esc(sp.zh)}</b><i>${esc(sp.latin)}</i><em>${esc(labelDate(a.first))}</em></span></button>`;
    }).join("");
    return `<div class="bl-bk-leaf bl-bk-amleaf" style="${leafStyle(0)}"><div class="bl-bk-sheet bl-bk-ambox" style="${sheetStyle()}">
<div class="bl-bk-aminner"><div class="bl-bk-amplate">${plaqueSvg("古生靈", 156, 40)}</div><div class="bl-bk-amgrid${kinds.length > 3 ? " is-two" : ""}">${cells}</div></div>
<div class="bl-bk-amglass" aria-hidden="true"></div></div></div>`;
  }
  async function loadArts(p) {
    const els = [...p.el.querySelectorAll("[data-art]")].filter((x) => x.dataset.art && !x.dataset.on);
    await Promise.all(els.map(async (box2) => {
      box2.dataset.on = "";
      const id = box2.dataset.art, d = DX[id], A = await info(id);
      if (!A || !d || dead || p.gone) return;
      const el = artEl(A, { view: d.view === "silhouette" ? "sketch" : d.view, alt: "" }); // 遇過才有 data-art：速寫／銅版／典藏
      await decodeEl(el, { timeout: 4000 });
      if (dead || p.gone) return;
      el.style.opacity = "0";
      box2.replaceChildren(el);
      play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
    }));
  }

  function build(i) {
    const s = slots[i], p = { i, kind: s.kind, id: s.id || null, sp: s.sp || null, front: "a", seq: 0, shinyAt: 0, W };
    const el = document.createElement("div");
    el.className = "bl-bk-panel"; el.dataset.i = String(i); el.setAttribute("role", "group");
    el.style.left = `${i * W}px`; el.style.width = `${W}px`;
    p.el = el;
    if (s.kind === "toc") { el.setAttribute("aria-label", "目錄"); el.innerHTML = partyHtml() + tocHtml() + tailHtml(); }
    else if (s.kind === "legends") { el.setAttribute("aria-label", "傳說"); el.innerHTML = legendsHtml() + tailHtml(); }
    else if (s.kind === "amber") { el.setAttribute("aria-label", "古生靈"); el.innerHTML = amberHtml() + tailHtml(); }
    else {
      const d = p.d = DX[s.id];
      p.stage = d.got ? "got" : d.seen ? "sketch" : "blank";
      el.setAttribute("aria-label", known(d) ? d.zh : "還沒遇見");
      if (p.stage === "got") {
        p.evo = s.sp.evolve && SPD[s.sp.evolve.to] ? s.sp.evolve : null;
        p.inds = individuals(d);
        p.form = d.rep?.form && d.forms.got.includes(d.rep.form) ? d.rep.form : d.forms.got[0] || null;
        el.innerHTML = leaf(0, p.evo ? "front" : "noOval", frontHtml(p), " is-front") + leaf(1, "plain", backHtml(p)) + tailHtml();
      } else if (p.stage === "sketch") el.innerHTML = leaf(0, "noOval", sketchHtml(p), " is-front") + tailHtml();
      else el.innerHTML = leaf(0, "plain", "", " is-front is-blank") + tailHtml(); // 沒遇過：空的頁框
    }
    built.set(i, p);
    return p;
  }
  // 放上畫面（沒畫過就畫、接著補圖）
  function attach(i) {
    let p = built.get(i);
    if (!p) {
      p = build(i);
      track.append(p.el); p.el.scrollTop = 0;
      p.ready = hydrate(p);
      return p;
    }
    if (p.W !== W) relayout(p);
    p.el.style.left = `${i * W}px`;
    if (!p.el.isConnected) { track.append(p.el); p.el.scrollTop = 0; if (p.hydrated && !p.fitted) fitPanel(p); }
    return p;
  }
  function drop(i) { const p = built.get(i); if (!p) return; p.el.remove(); p.gone = true; if (p.io) { p.io.disconnect(); } built.delete(i); }
  // 此刻這一頁與左右各一頁在畫面上；其他拿下，手邊最多留 KEEP 頁（目錄一直留著）
  function around() {
    for (const j of [cur, cur + 1, cur - 1]) if (j >= 0 && j < slots.length) attach(j);
    for (const [j, p] of built) if (Math.abs(j - cur) > 1 && p.el.isConnected && !p.transit) p.el.remove();
    if (built.size > KEEP) {
      const far = [...built.keys()].filter((j) => j !== 0 && Math.abs(j - cur) > 1).sort((a, b) => Math.abs(b - cur) - Math.abs(a - cur));
      far.slice(0, built.size - KEEP).forEach(drop);
    }
  }

  // ——— 補圖：art.js 讀、解完碼才放上去 ———
  async function hydrate(p) {
    try {
      if (p.kind === "toc") { wireToc(p); await capped(Promise.all([loadArts(p), loadCells(p.el.querySelector(".bl-bk-tocleaf"), p)]), 3000); }
      else if (p.kind === "legends" || p.kind === "amber") await capped(loadArts(p), 3000);
      else if (p.stage === "got") {
        p.info = await info(p.id);
        if (dead || p.gone || !p.info) return;
        decideView(p);
        await Promise.all([showView(p, p.view, true), p.evo ? fillOval(p) : null]);
      } else if (p.stage === "sketch") {
        p.info = await info(p.id);
        if (dead || p.gone || !p.info) return;
        const el = artEl(p.info, { view: "sketch", alt: p.sp.zh });
        el.classList.add("bl-bk-pv");
        await decodeEl(el, { timeout: 3000 });
        if (dead || p.gone) return;
        el.style.opacity = "1";
        p.el.querySelector(".bl-bk-plate")?.append(el);
      }
    } catch { /* 圖讀不到：頁照開 */ }
    p.hydrated = true;
    if (!dead && p.el.isConnected) fitPanel(p);
  }
  async function fillOval(p) {
    const to = p.evo.to, nd = DX[to], holder = p.el.querySelector(".bl-bk-evo");
    if (!holder) return;
    let el;
    if (!known(nd) && SIL[to]) { el = document.createElement("img"); el.alt = ""; el.decoding = "async"; el.src = url(`./art/${SIL[to]}`); }
    else {
      const A = await info(to);
      if (!A) return;
      el = artEl(A, { view: nd.got ? "engraving" : nd.seen ? "sketch" : "silhouette" }); // 沒遇過：真的剪影，或替身的中性空位
    }
    await decodeEl(el, { timeout: 3000 });
    if (!dead && !p.gone) holder.replaceChildren(el);
  }

  // ——— 看法：速寫・銅版・典藏・異色（異色點一次換一色）、形態 ———
  function canViews(p) {
    const A = p.info, has = (v) => !!A && A.views.includes(v);
    return { sketch: has("sketch"), engraving: has("engraving"), plate: !!p.d.research.full && has("plate"), shiny: !!p.shinies?.length };
  }
  function defaultView(p) { const c = canViews(p); return c.plate ? "plate" : c.engraving ? "engraving" : c.sketch ? "sketch" : "engraving"; }
  function decideView(p) {
    const A = p.info, got = new Set(p.d.shiny.map((x) => x.shiny));
    p.shinies = SHINY_KEYS.filter((k2) => got.has(k2) && A.shiny.includes(k2)); // 只輪收過的色
    const rs = p.d.rep?.shiny;
    if (rs && p.shinies.includes(rs)) { p.view = "shiny"; p.shinyAt = p.shinies.indexOf(rs); } // 代表是異色：開頁就是那一色
    else p.view = defaultView(p);
  }
  // 每換一次都拿新元素換掉後面那張（同一個 <img> 只改 # 不會重畫），交叉淡入（只動 opacity）。
  async function showView(p, v, instant) {
    const A = p.info;
    if (!A || p.stage !== "got") return;
    const can = canViews(p);
    const tabs = p.el.querySelectorAll(".bl-bk-tab");
    tabs.forEach((t) => { t.hidden = !can[t.dataset.view]; });
    if (!can[v]) v = defaultView(p);
    p.view = v;
    const want = { view: v, alt: p.sp.zh };
    if (p.form) want.form = p.form;
    if (v === "shiny") { const k2 = p.shinies[p.shinyAt % p.shinies.length]; want.view = "plate"; want.shiny = k2; const sw = p.el.querySelector(".bl-bk-swatch"); if (sw) sw.style.background = SHINY[k2]; }
    tabs.forEach((t) => { const on = t.dataset.view === v; t.classList.toggle("is-on", on); t.setAttribute("aria-selected", String(on)); });
    const fr = p.el.querySelector(".bl-bk-forms"); if (fr) fr.hidden = v !== "plate"; // 形態是淡彩的顏色：只有典藏看得出來（art.js 只在典藏帶形態；異色時只帶異色）
    syncGleam();
    const backK = p.front === "a" ? "b" : "a";
    const front = p.el.querySelector(`.bl-bk-pv[data-k="${p.front}"]`), back = p.el.querySelector(`.bl-bk-pv[data-k="${backK}"]`);
    if (!front || !back) return;
    const my = p.seq = (p.seq || 0) + 1; // 還在解碼的上一次點擊就作廢
    if (front.dataset.blArt === artSrcs(A, want).join(" ")) return;
    const el = artEl(A, want);
    el.classList.add("bl-bk-pv"); el.dataset.k = instant ? p.front : backK;
    await decodeEl(el, { timeout: 4000 });
    if (dead || my !== p.seq) return;
    const still = (e) => { try { e.getAnimations?.().forEach((a) => a.cancel()); } catch { /* ignore */ } };
    if (instant) { still(front); still(back); front.replaceWith(el); el.style.opacity = "1"; back.style.opacity = "0"; return; }
    el.style.opacity = "0";
    back.replaceWith(el);
    front.setAttribute("aria-hidden", "true");
    el.removeAttribute("aria-hidden");
    play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 360 });
    play(front, [{ opacity: 1 }, { opacity: 0 }], { duration: 360 });
    p.front = backK;
  }
  function setForm(p, key) {
    if (!p.d.forms.got.includes(key) || key === p.form) return;
    p.form = key;
    p.el.querySelectorAll(".bl-bk-form").forEach((b) => { const on = b.dataset.form === key; b.classList.toggle("is-on", on); b.setAttribute("aria-selected", String(on)); });
    showView(p, p.view, false);
  }

  // ——— 異色會閃：傾斜手機，光帶從牠身上滑過（遮罩＝牠的輪廓） ———
  let sensing = false, base = null, gx = 0, gFrame = 0;
  function syncGleam() {
    for (const [, p] of built) {
      const g = p.el.querySelector(".bl-bk-gleam");
      if (!g) continue;
      const on = sensing && !RM && p.i === cur && p.view === "shiny" && !!p.info;
      if (on && !g.classList.contains("is-on")) {
        const sil = artSrcs(p.info, { view: "silhouette" }); // 真的剪影最輕；替身沒有剪影就用典藏那幾張（輪廓一樣）
        const m = (sil.length ? sil : artSrcs(p.info, { view: "plate" })).map((u) => `url("${u.split("#")[0]}")`).join(", ");
        g.style.webkitMaskImage = m; g.style.maskImage = m;
        base = null; gx = 0;
        const bar = g.firstElementChild; if (bar) bar.style.transform = "translateX(0%)";
      }
      g.classList.toggle("is-on", on);
    }
  }
  const turn = (e) => {
    if (e.gamma == null || e.beta == null) return;
    if (!base) base = [e.gamma, e.beta]; // 第一筆當「拿平」
    gx = clamp((e.gamma - base[0]) / 20 + (e.beta - base[1]) / 40, -1.3, 1.3);
    if (!gFrame) gFrame = requestAnimationFrame(() => {
      gFrame = 0;
      const bar = built.get(cur)?.el.querySelector(".bl-bk-gleam.is-on > i");
      if (bar) bar.style.transform = `translateX(${f1(gx * 40)}%)`;
    });
  };
  function sense(ok) { if (ok && !dead && !sensing) { sensing = true; window.addEventListener("deviceorientation", turn); syncGleam(); } }

  // ——— 代表與取名 ———
  function refreshCap(p) {
    const cap = p.el.querySelector(".bl-bk-cap"); if (cap) cap.innerHTML = capHtml(p);
  }
  function nextRep(p) {
    if (!p.inds || p.inds.length < 2) return;
    const order = [...p.inds.slice(1), p.inds[0]]; // 一疊郵戳輪著換，不只在兩隻之間跳
    if (!G.setRep(p.id, order[0].uid)) return;
    DX[p.id] = p.d = G.dex(p.id);
    const fresh = new Map(individuals(p.d).map((x) => [x.uid, x]));
    p.inds = order.map((x) => fresh.get(x.uid) || x);
    refreshCap(p);
    const pm = p.el.querySelector(".bl-bk-pm");
    if (pm) { pm.innerHTML = pmStackHtml(p); const top = pm.querySelector(".bl-bk-pmi"); play(top, [{ opacity: 0, transform: "translate(10px,-8px) rotate(12deg)" }, { opacity: 1, transform: "translate(0px,0px) rotate(0deg)" }], { duration: 280, easing: "cubic-bezier(.2,.8,.3,1)" }); }
    const rep = p.d.rep;
    if (rep?.form && p.d.forms.got.includes(rep.form) && rep.form !== p.form) setForm(p, rep.form);
    if (rep?.shiny && p.shinies?.includes(rep.shiny)) { p.shinyAt = p.shinies.indexOf(rep.shiny); showView(p, "shiny", false); }
    else if (p.view === "shiny") showView(p, defaultView(p), false);
  }
  function editName(p) {
    const btn = p.el.querySelector(".bl-bk-name");
    if (!btn || p.editing) return;
    p.editing = true;
    const inp = document.createElement("input");
    inp.className = "bl-bk-in"; inp.type = "text"; inp.maxLength = G.NAME_MAX; inp.value = p.d.rep?.name || "";
    inp.autocomplete = "off"; inp.spellcheck = false; inp.enterKeyHint = "done"; inp.setAttribute("aria-label", "名字");
    inp.style.left = `${f1(btn.offsetLeft - 3)}px`; inp.style.top = `${f1(btn.offsetTop + btn.offsetHeight / 2 - 11)}px`;
    btn.style.visibility = "hidden";
    btn.parentElement.append(inp);
    let done = false;
    const finish = (save) => {
      if (done) return; done = true; p.editing = false;
      if (save && !dead) { G.rename(p.id, inp.value); DX[p.id] = p.d = G.dex(p.id); p.inds = p.inds.map((x) => (x.uid === p.d.rep?.uid ? p.d.rep : x)); }
      inp.remove();
      if (!dead) refreshCap(p);
    };
    // 注音、拼音選字時的 Enter 是選字，不是送出
    inp.addEventListener("keydown", (e) => { if (e.isComposing || e.keyCode === 229) return; if (e.key === "Enter") { e.preventDefault(); inp.blur(); } else if (e.key === "Escape") { e.preventDefault(); finish(false); } });
    inp.addEventListener("blur", () => finish(true));
    inp.focus({ preventScroll: true });
    try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch { /* ignore */ }
  }

  // ——— 資料變了（進化、換代表）：重抓 dex、手邊的頁作廢重畫、目錄小格跟著換 ———
  function refresh(ids, keepCur) {
    for (const id of ids) DX[id] = G.dex(id);
    for (const [j] of built) if (j !== 0 && !(keepCur && j === cur)) drop(j);
    ids.forEach(updateCell);
  }

  // ——— 長按進化 ———
  let press = null, held = false;
  function startPress(e) {
    const t = e.target, p = pageOf(t);
    if (!p || p.i !== cur || p.stage !== "got" || !t.closest(".is-front") || t.closest("button, input")) return;
    if (!G.canEvolve(p.id)) return;
    const glow = p.el.querySelector(".bl-bk-glow");
    if (!glow) return;
    const a = RM ? null : glow.animate([{ opacity: 0 }, { opacity: 0.85 }], { duration: HOLD, easing: "ease-in", fill: "forwards" });
    if (a) anims.add(a);
    press = { id: e.pointerId, p, x: e.clientX, y: e.clientY, glow, a, timer: later(() => fire(), HOLD) };
  }
  function endPress() {
    if (!press) return;
    const { glow, a, timer } = press; press = null;
    stopLater(timer);
    if (!a) return;
    const o = Number(getComputedStyle(glow).opacity) || 0;
    a.cancel(); anims.delete(a);
    if (o > 0.01) play(glow, [{ opacity: o }, { opacity: 0 }], { duration: 180 });
  }
  async function fire() {
    const pr = press; if (!pr) return;
    press = null; held = true;
    const p = pr.p, from = p.id;
    const r = G.evolveNow(from);
    if (pr.a) { pr.a.cancel(); anims.delete(pr.a); }
    if (!r) { pr.glow.style.opacity = "0"; return; }
    await play(pr.glow, [{ opacity: 0.85 }, { opacity: 1 }], { duration: 140 });
    refresh(D.species.filter((s) => s.line && s.line === p.sp.line).map((s) => s.id).concat(r.to), true);
    const j = idxOf(r.to);
    if (j >= 0) await jump(j);
    drop(p.i); // 進化前那一頁（靈露用掉了）重畫
    around();
    const ng = built.get(j)?.el.querySelector(".bl-bk-glow");
    if (ng) { ng.style.opacity = "0.9"; play(ng, [{ opacity: 0.9 }, { opacity: 0 }], { duration: 1100, easing: "ease-out" }); }
  }

  // ——— 換頁 ———
  function arrows(n = cur) {
    prev.classList.toggle("is-off", n <= 0); next.classList.toggle("is-off", n >= slots.length - 1);
    prev.tabIndex = n <= 0 ? -1 : 0; next.tabIndex = n >= slots.length - 1 ? -1 : 0;
    tocb.hidden = n === 0;
  }
  function setHash(n) {
    try { history.replaceState(history.state, "", n === 0 ? "#/bailing/book" : `#/bailing/book/${slots[n].id}`); } catch { /* ignore */ }
  }
  let moving = false;
  // 隔壁一頁（左右滑、銅鈕）
  async function go(n, from) {
    n = clamp(n, 0, slots.length - 1);
    attach(n);
    const to = `translateX(${-n * W}px)`, start = from ?? `translateX(${-cur * W}px)`;
    if (n !== cur) setHash(n);
    cur = n; arrows(); syncGleam();
    moving = true; track.classList.add("is-moving");
    await play(track, [{ transform: start }, { transform: to }], { duration: 320, easing: "cubic-bezier(.25,.8,.3,1)" });
    if (dead) return;
    track.style.transform = to;
    track.classList.remove("is-moving"); moving = false;
    around();
  }
  // 跳到遠的一頁（目錄的小格、進化）：先把那一頁擺在隔壁滑過去，到了再在同一格換回牠真正的位置（不會飛過中間幾十頁）
  async function jump(n) {
    if (moving || n === cur || n < 0 || n >= slots.length) return;
    const from = slots[cur]?.id;
    const dir = n > cur ? 1 : -1, via = cur + dir;
    moving = true;
    if (via !== n) { const nb = built.get(via); if (nb?.el.isConnected) nb.el.remove(); }
    const p = attach(n);
    if (n === 0 && from) { const c = p.el.querySelector(`.bl-bk-cell[data-go="${CSS.escape(from)}"]`), lf = c?.closest(".bl-bk-tocleaf"); if (lf) p.el.scrollTop = lf.offsetTop; } // 回目錄：翻到剛才那一種所在的那一族
    p.transit = true; p.el.style.left = `${via * W}px`;
    arrows(n); setHash(n);
    await capped(p.ready || Promise.resolve(), 1200);
    if (dead) return;
    track.classList.add("is-moving");
    await play(track, [{ transform: `translateX(${-cur * W}px)` }, { transform: `translateX(${-via * W}px)` }], { duration: 380, easing: "cubic-bezier(.25,.8,.3,1)" });
    if (dead) return;
    p.el.style.left = `${n * W}px`; track.style.transform = `translateX(${-n * W}px)`; // 同一格換回去，畫面不動
    p.transit = false;
    cur = n;
    track.classList.remove("is-moving"); moving = false;
    around(); syncGleam();
  }
  function pageOf(t) { const el = t?.closest?.(".bl-bk-panel"); return el ? built.get(Number(el.dataset.i)) || null : null; }

  // 左右滑：只接橫向的拖（直向交給紙的捲動，panel 是 touch-action: pan-y）；按住不動＝長按
  let drag = null, dragged = false;
  function down(e) {
    held = false;
    if (moving || (e.pointerType === "mouse" && e.button !== 0)) return;
    if (e.target instanceof Element && e.target.closest(".bl-bk-in")) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), on: false, dx: 0 };
    dragged = false;
    startPress(e);
  }
  function move(e) {
    if (press && e.pointerId === press.id && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) endPress();
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.on) {
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.2) { drag.on = true; dragged = true; endPress(); track.classList.add("is-moving"); attach(cur - 1 >= 0 ? cur - 1 : cur); attach(Math.min(slots.length - 1, cur + 1)); try { view.setPointerCapture(e.pointerId); } catch { /* ignore */ } }
      else if (Math.abs(dy) > 10) { drag = null; return; }
      else return;
    }
    const edge = (dx > 0 && cur === 0) || (dx < 0 && cur === slots.length - 1);
    drag.dx = edge ? dx / 3 : dx;
    track.style.transform = `translateX(${f1(-cur * W + drag.dx)}px)`;
  }
  function up(e, cancel) {
    if (press && e.pointerId === press.id) endPress();
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (!d.on) return;
    const v = d.dx / Math.max(1, performance.now() - d.t);
    let n = cur;
    if (!cancel && (d.dx < -W * 0.18 || v < -0.45)) n = cur + 1;
    else if (!cancel && (d.dx > W * 0.18 || v > 0.45)) n = cur - 1;
    go(n, `translateX(${f1(-cur * W + d.dx)}px)`);
  }

  // ——— 目錄：看到哪一張紙才讀那一張的小圖 ———
  function wireToc(p) {
    if (typeof IntersectionObserver !== "function") { p.el.querySelectorAll(".bl-bk-tocleaf").forEach((lf) => loadCells(lf, p)); return; }
    p.io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) loadCells(e.target, p); }, { root: p.el, rootMargin: "0px 0px 60% 0px" });
    ios.push(p.io);
    p.el.querySelectorAll(".bl-bk-tocleaf").forEach((lf) => p.io.observe(lf));
  }
  function loadCells(lf, p) {
    if (!lf) return Promise.resolve();
    const cells = [...lf.querySelectorAll(".bl-bk-cell.is-seen:not([data-on]), .bl-bk-cell.is-got:not([data-on])")];
    return Promise.all(cells.map(async (c) => {
      c.dataset.on = "";
      const id = c.dataset.go, A = await info(id);
      if (!A || dead || p.gone || !c.isConnected) return;
      const el = artEl(A, { view: c.classList.contains("is-got") ? "engraving" : "sketch" });
      await decodeEl(el, { timeout: 4000 });
      if (dead || !c.isConnected) return;
      el.style.opacity = "0";
      c.querySelector(".bl-bk-ca")?.replaceChildren(el);
      play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 220 });
    }));
  }
  function updateCell(id) {
    const p = built.get(0), c = p?.el.querySelector(`.bl-bk-cell[data-go="${CSS.escape(id)}"]`);
    if (!c || !DX[id]) return;
    const t = document.createElement("div"); t.innerHTML = cellHtml(id);
    const nc = t.firstElementChild; c.replaceWith(nc);
    if (nc.classList.contains("is-none")) return;
    const lf = nc.closest(".bl-bk-tocleaf");
    if (lf) loadCells(lf, p);
  }

  // ——— 版面：寬度變了全部重擺 ———
  function relayout(p) {
    p.W = W;
    p.el.style.width = `${W}px`; p.el.style.left = `${p.i * W}px`;
    p.el.querySelectorAll(".bl-bk-leaf").forEach((el, j) => { el.style.width = `${f1(SW * k)}px`; el.style.height = `${f1(SH * k)}px`; if (j) el.style.marginTop = `${GAP}px`; });
    p.el.querySelectorAll(".bl-bk-sheet").forEach((el) => { el.style.transform = k < 1 ? `scale(${k})` : ""; });
    p.el.querySelectorAll(".bl-bk-tail").forEach((el) => { el.style.height = `${Math.max(0, f1(vh - SH * k))}px`; });
  }
  function fit() {
    dims();
    for (const [, p] of built) relayout(p);
    // 兩邊的銅鈕：圓心對紙的左右邊緣，高度在紙的正中
    const top = view.offsetTop + (SH * k) / 2 - 44, lx = (W - SW * k) / 2;
    prev.style.top = next.style.top = `${f1(top)}px`;
    prev.querySelector("svg").style.left = `${f1(lx - 15)}px`;
    next.querySelector("svg").style.right = `${f1(lx - 15)}px`;
    track.style.transform = `translateX(${-cur * W}px)`;
  }
  // 背面：段落之間的空依字數分（最多 22 px），整塊在框裡上下置中；放不下才換成 12 px 的密排
  function fitPanel(p) {
    const el = p.el;
    el.querySelectorAll(".bl-bk-body").forEach((body) => {
      const flow = body.querySelector(".bl-bk-flow");
      body.classList.remove("is-dense");
      flow.style.setProperty("--g", "0px"); flow.style.paddingTop = "0px";
      let free = body.clientHeight - flow.offsetHeight;
      if (free < 16) { body.classList.add("is-dense"); free = body.clientHeight - flow.offsetHeight; }
      const g = Math.max(6, Math.min(22, free / 4));
      flow.style.setProperty("--g", `${f1(g)}px`);
      flow.style.paddingTop = `${f1(Math.max(0, (free - 2 * g) / 2))}px`;
    });
    // 正面的出沒那一格：句子長到把「進化」擠出格子，行距收一點（字不縮）
    el.querySelectorAll(".bl-bk-txt").forEach((t) => { t.classList.remove("is-dense"); if (t.scrollHeight > t.clientHeight + 0.5) t.classList.add("is-dense"); });
    // 德文名放不下就縮一點（最小 12 px）
    el.querySelectorAll(".bl-bk-ttl").forEach((ttl) => {
      const de = ttl.querySelector(".bl-bk-de"); if (!de) return;
      let f = 13; de.style.fontSize = `${f}px`;
      while (f > 12 && de.offsetWidth > ttl.clientWidth * 0.98 + 0.5) { f -= 0.25; de.style.fontSize = `${f}px`; }
    });
    p.fitted = true;
  }

  // ——— 監聽：全部綁在這頁自己的元素上 ———
  const offs = [];
  const on = (el, ev, fn, opt) => { el.addEventListener(ev, fn, opt); offs.push(() => el.removeEventListener(ev, fn, opt)); };
  on(view, "pointerdown", down);
  on(view, "pointermove", move);
  on(view, "pointerup", (e) => up(e, false));
  on(view, "pointercancel", (e) => up(e, true));
  on(root, "click", (e) => {
    const t = e.target;
    if (!(t instanceof Element) || t.closest(".bl-bk-in")) return;
    if (t.closest(".bl-bk-x")) { location.hash = opts.back || "#/bailing"; return; }
    if (t.closest(".bl-bk-tocb")) { if (!moving) jump(0); return; }
    if (t.closest(".bl-bk-prev")) { if (!moving) go(cur - 1); return; }
    if (t.closest(".bl-bk-next")) { if (!moving) go(cur + 1); return; }
    if (dragged) { dragged = false; return; }
    if (held) { held = false; return; } // 長按進化放手的那一下
    const p = pageOf(t);
    if (!p || moving) return;
    const mb = t.closest(".bl-bk-mate"); // 三、12：帶牠隨行／不帶牠了
    if (mb) { if (!mb.disabled && p.id) toggleMate(p.id); return; }
    const cell = t.closest(".bl-bk-cell");
    if (cell) { const j = idxOf(cell.dataset.go); if (j > 0) jump(j); return; }
    const gl = t.closest(".bl-bk-golink"); // 傳說、古生靈：翻到牠那一頁
    if (gl) { const j = idxOf(gl.dataset.go); if (j > 0) jump(j); return; }
    const tab = t.closest(".bl-bk-tab");
    if (tab) {
      if (tab.dataset.view === "shiny") { if (p.view === "shiny") p.shinyAt++; tiltGrant().then(sense); } // 點擊裡才問得到 iPhone 的動作感應
      showView(p, tab.dataset.view, false);
      return;
    }
    const fm = t.closest(".bl-bk-form"); if (fm) { setForm(p, fm.dataset.form); return; }
    if (t.closest(".bl-bk-name")) { editName(p); return; }
    if (t.closest(".bl-bk-pm")) { nextRep(p); return; }
    if (p.view === "shiny" && !sensing) tiltGrant().then(sense);
  });
  // 下拉更新（pull.js 綁在 document）不要從這頁開始
  const stop = (e) => e.stopPropagation();
  on(root, "touchstart", stop, { passive: true });
  on(root, "touchmove", stop, { passive: true });
  on(root, "contextmenu", (e) => e.preventDefault());
  on(window, "resize", () => { if (slots.length) fit(); });

  // ——— 開頁：存檔、字、紙、這一頁的圖都備好、量好才淡入（版面不跳） ———
  document.documentElement.classList.add("bl-bk-on");
  document.body.append(root);
  if (!document.querySelector("link[data-bl-book]")) {
    const link = document.createElement("link"); link.rel = "stylesheet"; link.dataset.blBook = ""; link.href = url("./book.css");
    document.head.append(link);
  }
  const cssReady = () => new Promise((res) => { const l = document.querySelector("link[data-bl-book]"); if (l.sheet) res(); else { l.addEventListener("load", res, { once: true }); l.addEventListener("error", res, { once: true }); later(res, 2500); } });
  const fonts = () => (document.fonts?.load ? Promise.all([
    "600 12px 'Noto Serif TC'", "400 13px 'Noto Serif TC'", "700 22px 'Shippori Mincho B1'", "600 13px 'Cormorant SC'",
    "italic 500 14px 'Cormorant Garamond'", "400 15px 'Old Standard TT'",
  ].map((f) => document.fonts.load(f, "百靈Aa1").catch(() => {}))) : Promise.resolve());
  (async () => {
    let paperText = "";
    try {
      const [, pm, txt] = await Promise.all([
        G.ready(),
        fetch(url("./art/kupfer/page/manifest.json")).then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
        fetch(url("./art/kupfer/page/paper.svg")).then((r) => (r.ok ? r.text() : "")).catch(() => ""),
        cssReady(),
      ]);
      D = G.speciesData(); PM = pm; paperText = txt;
      SPD = Object.fromEntries(D.species.map((s) => [s.id, s]));
      for (const d of G.dexAll()) DX[d.id] = d;
    } catch { D = null; /* 讀不到種類表或存檔：只留書桌與關閉 */ }
    if (dead) return;
    if (D) {
      papers.front = url("./art/kupfer/page/paper.svg");
      const blob = (o) => { if (!paperText) return papers.front; const u = URL.createObjectURL(new Blob([stripPaper(paperText, PM, o)], { type: "image/svg+xml" })); blobs.push(u); return u; };
      papers.noOval = blob({ oval: true, rules: false });
      papers.plain = blob({ oval: true, rules: true });
      slots = [{ kind: "toc" }, { kind: "legends", id: "legends" }, { kind: "amber", id: "amber" }, ...D.species.map((sp) => ({ kind: "sp", id: sp.id, sp }))];
      cur = Math.max(0, startId ? idxOf(startId) : 0);
      await Promise.all([capped(decodeUrls(Object.values(papers)), 4000), capped(fonts(), 2500)]);
      if (dead) return;
      dims();
      fit();
      arrows();
      const p = attach(cur);
      await capped(p.ready, 4500);
      if (dead) return;
      p.el.scrollTop = 0; // 從正面（目錄從第一張）開始
      around();
      tiltGrant().then(sense); // 已經允許過（這次開著的期間）或不用問的手機：馬上就有
    }
    play(root, [{ opacity: 0 }, { opacity: 1 }], { duration: 380 });
  })();

  return function teardown() {
    dead = true; drag = null; press = null;
    timers.forEach(clearTimeout); timers.clear();
    anims.forEach((a) => { try { a.cancel(); } catch { /* ignore */ } }); anims.clear();
    offs.forEach((off) => off()); offs.length = 0;
    ios.forEach((io) => io.disconnect()); ios.length = 0;
    if (sensing) window.removeEventListener("deviceorientation", turn);
    if (gFrame) cancelAnimationFrame(gFrame);
    blobs.forEach((u) => URL.revokeObjectURL(u)); blobs.length = 0;
    root.remove();
    document.documentElement.classList.remove("bl-bk-on");
  };
}
