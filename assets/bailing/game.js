// 百靈誌的接線層（三、10 第一波，2026-12-08，編輯部自訂）。畫面（觀測鏡、遭遇、圖鑑）只呼叫這一支：
// 存檔、時鐘、天氣、世界、遭遇、圖鑑查詢都在這裡；規則一律呼叫 world.js（不重寫、不改它）。
// 不碰 DOM；只用 localStorage、fetch 與 window 的幾個覆寫點（都先判斷存不存在）。瀏覽器與 bun 都跑得動。
// 測試：bun scripts/bailing/game.test.mjs（假 localStorage＋固定天氣檔 scripts/bailing/fixtures/wx_2026-12-08.json）。
//
// ══════════════ 怎麼用（第二波只看這一段） ══════════════
// import * as G from "./game.js";
//
// await G.ready()              先等它：抓 species.json（整個 app 只抓一次）、prepare 一次、讀存檔、裝置 id。
//                              下面除了 look() 以外都是同步的，ready() 之前呼叫會丟錯。
// await G.look()               「打開一次」：此刻的台灣時間與天氣 → 那天第一次開就 beginDay、每次 openAt、
//                              這個時辰新出的每一處動靜 drawStir 一次、存檔、更新首頁「一眼」。重開只讀存檔、不重抽。
//                              回 Scene：
//   { date: 遊戲日期 "YYYY-MM-DD"（夜算傍晚那一天）, t: 那天 00:00 起的分鐘（過午夜的夜 >1440）, slot: dawn|day|dusk|night,
//     until: 這個時辰結束的分鐘（同 t 的算法）, cal: { date, minutes }＝真的日曆日期與分鐘,
//     wx: { cat: clear|cloudy|fog|rain|storm, temp, code, rise, set, moonAge, source: live|cache|stale|offline,
//           offline: bool（一筆天氣都沒有，用保守天氣：陰、20°C）, filled: 補了幾個整點 },
//     stirs: [Stir…] 這個時辰的每一處（含已收到、逃走的；畫面照 status 畫）, waiting: 還沒處理的處數,
//     items: { nectar, silver, shards, gold }, fx: [那天第一次開才有：egg、new(via amber)…（三、11／12 的事，照存即可）] }
//   Stir＝{ uid: "日期|key"（meet 用它）, key, kind: base|weather|legend, status: wait|caught|fled,
//           id, tier: common|uncommon|rare|legendary, legend: bool, shiny: null|"moon"|"gold"|"blue"（art.js 的異色鍵）,
//           size: null|"giant"|"palm", form: 形態 key|null, habitat: eaves|edge|terrace|null, temper: 一句脾氣,
//           music, fork: 曲子招來／音叉一線, forced: 被 __blForce 改過, isNew: 還沒收過這一種, seen: 遇過或收過這一種,
//           trace: { kind, text, known }（蹤跡先行，規則見下）}
// G.clock()                    此刻 { cal, date, t, slot, until }（不抓網路；天氣沒載過就用天文算的日出日落）。
//
// ── 遭遇（一處動靜從開始到結束）──
// const m = G.meet(uid, { nectar: 0..2 })   開始遭遇、撒幾口花蜜（封頂 rules.catch.nectarMax 與手上的）。
//   回 { uid, id, tier, legend, isNew, shiny, size, form, nectar: 真的撒了幾口, meetIdx, last, item: 預設拿哪一樣,
//        items, fx: [legend_meet…] } 或 null（這處已經收到／逃走／不存在）。存檔（花蜜用掉、遇見記上）。
// const r = G.throwBell(uid, { item?: bronze|silver|gold, timing: bool })   拋一次。timing＝畫面判的「最亮那一刻放手」。
//   item 不給就用 pickItem 的預設；手上沒有那一樣自動換銅鈴。
//   回 { result: caught|fled|stay, caught, fled, shakes, item: 真的用了哪一樣, p, throws, done, next, fx, made, indiv }
//     shakes：收到＝3（搖三下）；沒收到＝1 或 2（第幾下掙脫；差越多越早，v0 第 5 節）。
//     stay：牠還在，next＝下一拋的預設道具，可以再拋。caught／fled：done=true，這處標成收到／逃走、存檔、更新「一眼」，
//     fx＝這一拋的事件（每拋各一串，畫面照它播）；all＝done 時才有：這次遭遇從第一拋到結束的整串（含前幾拋的 silver_used／gold_used，見下）；
//     made＝這次多出來的個體（收到的、孵出的…），indiv＝收到的那一隻。
// G.leave(uid)                 不拋了、走開：牠留在原處（status 仍是 wait），下次 meet 重新開始。
// G.suggestItem(uid)           進行中的遭遇此刻預設拿哪一樣。
//
// ── fx（事件，依發生順序；world.js 推的＋這裡補的，補的帶 g:true）──
//   world.js：caught{id,tier,isNew,shiny,size,indiv}、new{id,via,rarity,skill}、form{id,key}、gold_got{src}、silver_made、
//     silver_used／gold_used{id}、legend_meet{id,idx,last,isNew,gold}、trace{id,n}（傳說留蹤跡）、letter_done{id}、
//     amber_found{due}、egg、hatch{id}。三、10 畫 caught、new、evolve、form、gold_got、silver_made 與異色；
//     legend_meet、trace、amber_found、letter_done、egg、hatch 是三、11／12 的畫面，這裡照存（存檔不丟），畫面現在可以不理。
//   這裡補：drop{line,id,n,need,ready}（重複收到變一滴靈露；n＝現在幾滴，need＝下一次進化要幾滴，ready＝可以進化成的 id）、
//     nectar_got{n}、shard_got{n}（碎片；湊滿換銀環時另有 silver_made）。
//
// ── 圖鑑 ──
// G.dex(id) / G.dexAll()       一種／全部（species.json 的順序）。每一種：
//   { id, zh, family, rarity, line, step: 第幾階|null, view: silhouette|sketch|engraving|plate（art.js 的看法：沒遇過／遇過＝速寫／
//     收到＝銅版／研究滿＝典藏，研究滿照 world.js researchFull）, seen, got, count: 收到幾次（含重複、進化、孵蛋、琥珀）,
//     weathers: 遇過的天氣類別, drops: 這條線的靈露, need: 這一種進化要幾滴|null, evolveTo: 現在就能進化成的 id|null,
//     next／prev: 進化線的下一階／上一階 id, forms: { all, got }, rep: 代表那一隻|null, keep: 留著的其他個體, shiny: [異色個體],
//     research: { count, weathers, trace, forms, full }（trace／forms 不適用時 null）, trace: { kind, text, known },
//     follows: [生態鏈：先要收到其中一種牠才會來], followsMet: bool, brings: [收到牠以後才會來的], legendTraces: 傳說留的蹤跡數 }
//   個體＝{ uid, id, via: catch|evolve|hatch|amber, date, hm, wx, temp（郵戳：真的日期、時刻、收到那一刻台中的天氣類別與氣溫）,
//           gd: 遊戲日期, size, shiny, form, temper, name? }
// G.canEvolve(id)              這一頁現在能不能進化：回要進化成的 id 或 null（world.js evolveReady）。
// G.evolveNow(id)              長按進化：回 { to, fx, made } 或 null。新的一頁＝dex(to)。
// G.setRep(id, uid)            換代表（rep、keep、shiny 裡的任一隻）；換過以後不再自動換。
// G.rename(id, name)           給代表那一隻取名（去頭尾空白、去控制字元，最多 NAME_MAX＝12 個字；空字串＝拿掉名字）。回存下的名字或 null。
// G.items()                    { nectar, silver, shards, gold }。
// G.species(id) / G.speciesData() / G.world()   種類表那一筆／整份 species.json／prepare 好的 W（給 world.js 純函式用，例如 catchProbability(G.world(), …)）。
// G.status()                   { ready, device, saved: 最後一次寫得進去, blocked: 存檔壞了不寫回, wx: 天氣來源, engine, game }。
// G.reload()                   丟掉記憶體裡的存檔與天氣，下一次 ready() 從 localStorage 重讀（測試、別的分頁改過時用）。
//
// ── 一次打開到收服（呼叫範例）──
//   await G.ready();
//   const sc = await G.look();                                  // 畫窗外：sc.wx、sc.slot；動靜＝sc.stirs 裡 status==="wait" 的
//   const s = sc.stirs.find((x) => x.status === "wait");        // 玩家點了這一處（先看 s.trace：蹤跡先行）
//   const m = G.meet(s.uid, { nectar: 1 });                    // 現身、撒一口花蜜；m.item＝預設道具
//   let r;
//   do r = G.throwBell(s.uid, { item: r?.next ?? m.item, timing: 玩家放手時環最亮 });  // 每拋一次：r.shakes 下、r.result
//   while (r.result === "stay");
//   for (const e of r.fx) 播動畫(e);                             // caught → new → form → gold_got → drop…；r.indiv＝收到的那一隻
//   G.dex(s.id).view                                            // "engraving"（收到了，銅版）
//
// ══════════════ 規則（編輯部自訂，寫在這裡；數字從 species.json rules 讀） ══════════════
// 時鐘：台灣時間（UTC+8，不看手機時區）；window.__blNow = { date, minutes } 就用它。遊戲日期照 rules.slots：
//   日出前 30 分（dawnStartMin）以前算前一天的夜，t＝分鐘＋1440（world.js makeCtx 吃得下 >1440 的 t，逐時天氣照 hours[24+h] 取）。
//   日出日落用天氣回應的 daily（台中），沒有就 astro.sunRiseSet。
// 天氣：抓 WX_URL（Open-Meteo，台中；比 brief 多抓一天 past_days=2：過午夜的夜屬於前一天，要那天的「昨天」逐時）；
//   切出遊戲日期的前一天 00:00 起 72 筆給 dayWorld；rainDays3＝今天、明天、後天的 daily weather_code 是雨或雷雨
//   （world.js 檔頭：app 用每日預報），daily 沒有那天才看逐時有沒有雨。快取 rm.bailing.wx = { at: 抓取時刻 ms, for: 遊戲日期, data }。
//   重抓：沒有快取、或已經 60 分鐘（WX_MAX_AGE_MIN）、或遊戲日期換了（for 不同）。抓不到：用最後一份快取（source=stale），
//   5 分鐘內不再試；一份都沒有＝每個整點都用保守天氣（陰、20°C、不下雨；source=offline，offline=true），觀測鏡照樣開。
//   快取缺的整點也補保守天氣（filled 記幾個）。window.__blWx 蓋掉此刻這個整點的類別（只改那一個整點，不會因此多一處「天氣一變」）；
//   window.__blMoon 蓋掉月齡（此刻的 ctx 與看月相的傳說窗口）。不動 assets/wetter.js。
// 動靜：每個時辰第一次打開，把 openAt 給的每一處 drawStir 的結果（種、級別、大小、異色、形態、棲地、脾氣、是不是傳說）與抽的那一刻的 ctx
//   存進 rm.bailing.save 的 slots；之後只讀存檔。同一時辰天氣一變多的那一處照 openAt 加（已存的不重抽）；預報更新讓「天氣一變」的時刻移動時，
//   一個時辰最多照 rules.stirs.weatherChangeMaxPerSlot 處（多的跳過）。異色是哪一種、脾氣哪一句：用同一處的種子另抽（world.js 沒抽）。
//   遭遇、收服、形態、委託信都用那一處抽的時候的 ctx（畫的跟收到的是同一個形態）；郵戳用收到那一刻。
//   時辰過了沒處理的就不再出現（一處一次遭遇，等下一個時辰）。存檔只留今天與昨天的時辰紀錄。
// window.__blForce = { tier, shiny, id? }：只改下一處新抽的動靜（同一個物件只用一次；驗收台要再用就給一個新物件）。
//   有 id 照 id（琥珀種不收）；只有 tier 就從這一刻出得來的那一級抽，沒有就那一級任一種；legendary 走傳說那一套。
// 個體（v0 第 4、7 節）：每次收到（含進化、孵蛋、琥珀）都是一隻個體。每種留「代表」一隻＋最新一隻，其他只記數量；異色全部另外留。
//   代表：第一隻；之後自動換成比較好的（有「巨型／掌心」的勝過沒有的；異色不自動當代表，除非只有異色）；setRep 或取名以後不再自動換。
// 蹤跡先行認不認得：那一種收到過至少一隻就認得（known=true）；之前只看得到痕跡、不知道是誰。
// 生態鏈：species.drawnBy 裡任一種收到過，牠才出得來（world.js dynOk）；follows＝drawnBy，brings＝反查。
// 遭遇的亂數：同一處、第幾次 meet 一個種子（重開 app 重新遭遇＝新的一串）；那天第一次的 beginDay 用（裝置、日期、"begin"）。
// 存檔：rm.bailing.save = { v: SAVE_V, game, created, state: world.js 的 state（整份，三、11／12 的欄位照存）, slots, dex, seq }。
//   讀不出來（JSON 壞、v 不認得、沒有 state）：原字串另存 rm.bailing.save.bad.<台灣時間 YYYYMMDD-HHMMSS>（同內容只存一份），
//   這次當新玩家玩、絕不寫回 rm.bailing.save（status().blocked）。寫不進去（私密模式、滿了）照玩，只是不記（status().saved=false）。
//   每次存檔都更新 rm.bailing.glance = { date, slot, until, waiting, rise, set }（brief 的格式；date＝遊戲日期，until 跟 t 同算法：
//   夜的 until 會 >1440，例如 1798＝隔天 05:58；首頁要比，日曆日期＝date 就用此刻分鐘，＝date 隔天就用分鐘＋1440）。
//   rise／set＝date 那一天台中日出日落（午夜後分鐘，同 riseSet）：首頁小鏡 lens.js 紀錄過期時拿它算時辰（主線 12-08）。
//   這個時辰還沒打開過（沒抽）就不寫，舊的那份過了 until 自然作廢。
// 今日曲目：musicKey 一律 null（三、11 才接）。world.js 對 null 的處理是夜裡第一處由音叉一線回應，接上之前會變成「每晚第一處都是音叉」，
//   所以三、10 先在 beginDay 後把 today.music 標成用過（夜裡不出曲子招來的那一處；樂靈本來就是「其中一處是牠、不多加」，總數不變）。
//   三、11 接今日曲目時拿掉 MUSIC_HOLD（編輯部自訂 12-08，窗 3）。

import * as E from "./world.js";
const MUSIC_HOLD = true; // 見檔頭「今日曲目」
import * as A from "./astro.js";

export const GAME = "game.js 2026-12-08 v1";
export const SAVE_V = 1;
export const KEYS = { save: "rm.bailing.save", bad: "rm.bailing.save.bad.", device: "rm.bailing.device", wx: "rm.bailing.wx", glance: "rm.bailing.glance" };
export const WX_URL = "https://api.open-meteo.com/v1/forecast?latitude=24.1477&longitude=120.6736&hourly=weather_code,temperature_2m,precipitation,precipitation_probability,visibility,cape&daily=sunrise,sunset,weather_code,precipitation_sum&timezone=Asia%2FTaipei&past_days=2&forecast_days=3";
export const WX_MAX_AGE_MIN = 60;
export const NAME_MAX = 12;
const WX_RETRY_MIN = 5;
const WX_TIMEOUT_MS = 8000;
const CATS = ["clear", "cloudy", "fog", "rain", "storm"];
const FORCE_TIERS = ["common", "uncommon", "rare", "legendary"];
const SHINY_ART = { moonwhite: "moon", goldleaf: "gold", blueware: "blue" }; // species.json rules.shiny.kinds → art.js 的異色鍵
const OFF_HOUR = { code: 3, temp: 20, precip: 0, precipProb: 0, visibility: 20000, cape: 0 }; // 保守天氣：陰、20°C（不會觸發寒流、雷雨、霧）
const MUSIC_KEY = null; // 今日曲目：三、11 才接
const SPECIES_URL = new URL("./species.json", import.meta.url).href;

// ───────────── 模組狀態 ─────────────
let D = null, W = null, SPD = null, BRINGS = null; // 種類表、prepare 好的、id → 那一筆、生態鏈反查
let loadP = null; // species.json 抓取中（只抓一次）
let dev = null, S = null; // 裝置 id、存檔
let blocked = false, saved = true;
let wxMem = null, wxP = null, wxSrc = "offline", wxFailAt = -Infinity;
const live = new Map(); // 進行中的遭遇：uid → { enc, rng, stir, throws }
const forceUsed = new WeakSet();

// ───────────── 小工具 ─────────────
const pad = (n) => String(n).padStart(2, "0");
const hhmm = (m) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
const numOr = (v, d) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const dayN = (date) => Math.round(Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)) / 864e5);
const copy = (o) => (o == null ? o : JSON.parse(JSON.stringify(o)));
const rainy = (c) => c === "rain" || c === "storm";
function need() { if (!W || !S) throw new Error("game.js：先 await ready()"); }

function ov(k) {
  try { return typeof window !== "undefined" && window ? window[k] : undefined; } catch { return undefined; }
}
function store() {
  try { return typeof localStorage !== "undefined" && localStorage ? localStorage : null; } catch { return null; }
}
function lsGet(k) { const s = store(); if (!s) return null; try { return s.getItem(k); } catch { return null; } }
function lsSet(k, v) { const s = store(); if (!s) return false; try { s.setItem(k, v); return true; } catch { return false; } }
function lsKeys(prefix) {
  const s = store(), out = [];
  if (!s) return out;
  try { for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k && k.startsWith(prefix)) out.push(k); } } catch { /* 讀不到就當沒有 */ }
  return out;
}

// ───────────── 載入 ─────────────
function loadSpecies() {
  if (!loadP) {
    loadP = (async () => {
      if (typeof fetch !== "function") throw new Error("game.js：沒有 fetch，讀不到 species.json");
      const r = await fetch(SPECIES_URL);
      if (!r.ok) throw new Error("game.js：species.json HTTP " + r.status);
      const data = await r.json();
      D = data;
      W = E.prepare(data, { autoEvolve: false }); // app 是長按進化
      SPD = Object.fromEntries(data.species.map((s) => [s.id, s]));
      BRINGS = {};
      for (const s of data.species) for (const x of s.drawnBy || []) (BRINGS[x] ||= []).push(s.id);
    })().catch((e) => { loadP = null; throw e; });
  }
  return loadP;
}

/** 先等它：species.json、prepare、裝置 id、存檔。可以重複呼叫。 */
export async function ready() {
  await loadSpecies();
  if (!S) { dev = deviceId(); S = loadSave(); }
  return true;
}

/** 丟掉記憶體裡的存檔、天氣、進行中的遭遇；下一次 ready() 從 localStorage 重讀。種類表不重抓。 */
export function reload() {
  S = null; dev = null; blocked = false; saved = true;
  wxMem = null; wxP = null; wxSrc = "offline"; wxFailAt = -Infinity;
  live.clear();
}

function deviceId() {
  const id = lsGet(KEYS.device);
  if (id && /^[\w-]{6,80}$/.test(id)) return id;
  let nid = null;
  try { nid = globalThis.crypto && typeof globalThis.crypto.randomUUID === "function" ? globalThis.crypto.randomUUID() : null; } catch { nid = null; }
  if (!nid) nid = "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
  lsSet(KEYS.device, nid); // 私密模式寫不進去：這一趟用記憶體裡的
  return nid;
}

function freshSave() {
  const gc = gameClock();
  return { v: SAVE_V, game: GAME, created: gc.cal.date, state: E.newState(dayN(gc.date)), slots: {}, dex: {}, seq: 0 };
}

function stampTw() {
  const d = new Date(Date.now() + 8 * 3600e3);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}-${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}`;
}

function backupBad(raw) {
  for (const k of lsKeys(KEYS.bad)) if (lsGet(k) === raw) return; // 同一份已經備份過
  let k = KEYS.bad + stampTw(), j = 1;
  while (lsGet(k) != null) k = KEYS.bad + stampTw() + "-" + j++;
  lsSet(k, raw);
}

function loadSave() {
  blocked = false;
  const raw = lsGet(KEYS.save);
  if (raw == null) return freshSave();
  let o = null;
  try { o = JSON.parse(raw); } catch { o = null; }
  if (!o || typeof o !== "object" || Array.isArray(o) || o.v !== SAVE_V || !o.state || typeof o.state !== "object") {
    backupBad(raw);
    blocked = true; // 絕不拿新存檔蓋掉原鍵
    return freshSave();
  }
  // 補欄位：world.js 之後多的欄位補上預設，原有的（含三、11／12 的蛋、琥珀、委託信、傳說追蹤）照留
  const base = E.newState(numOr(o.state.startN, 0));
  const st = o.state;
  o.state = { ...base, ...st,
    items: { ...base.items, ...(st.items || {}) },
    letter: { ...base.letter, ...(st.letter || {}) },
    legend: { ...base.legend, ...(st.legend || {}) } };
  if (!o.slots || typeof o.slots !== "object") o.slots = {};
  if (!o.dex || typeof o.dex !== "object") o.dex = {};
  o.seq = numOr(o.seq, 0);
  return o;
}

function save() {
  if (!S) return;
  S.at = Date.now();
  if (!blocked) saved = lsSet(KEYS.save, JSON.stringify(S));
  writeGlance();
}

// ───────────── 時鐘 ─────────────
function calNow() {
  const o = ov("__blNow");
  if (o && typeof o === "object" && /^\d{4}-\d{2}-\d{2}$/.test(String(o.date)) && Number.isFinite(+o.minutes)) {
    return { date: o.date, minutes: Math.min(1439, Math.max(0, Math.floor(+o.minutes))), fake: true };
  }
  const d = new Date(Date.now() + 8 * 3600e3);
  return { date: d.toISOString().slice(0, 10), minutes: d.getUTCHours() * 60 + d.getUTCMinutes(), fake: false };
}

function hmOf(s) { const m = /T(\d{2}):(\d{2})/.exec(s || ""); return m ? +m[1] * 60 + +m[2] : null; }

/** 那一天台中的 [日出, 日落]（午夜後分鐘）：天氣回應的 daily 優先，沒有就天文算。 */
function riseSet(date) {
  const dl = wxMem && wxMem.data && wxMem.data.daily;
  if (dl && Array.isArray(dl.time)) {
    const i = dl.time.indexOf(date);
    if (i >= 0) {
      const r = hmOf(dl.sunrise && dl.sunrise[i]), s = hmOf(dl.sunset && dl.sunset[i]);
      if (r != null && s != null && s > r) return [r, s];
    }
  }
  return A.sunRiseSet(date, W.lat, W.lon);
}

function gameClock(cal = calNow()) {
  const [rise] = riseSet(cal.date);
  if (cal.minutes < rise + W.dawnStart) return { date: A.addDays(cal.date, -1), t: cal.minutes + 1440, cal };
  return { date: cal.date, t: cal.minutes, cal };
}

function slotSpan(date, t) {
  const [rise, set] = riseSet(date);
  const b = E.slotBounds(W, rise, set);
  const slot = E.slotOf(b, t);
  const until = slot === "dawn" ? b[1] : slot === "day" ? b[2] : slot === "dusk" ? b[3] : 1440 + riseSet(A.addDays(date, 1))[0] + W.dawnStart;
  return { slot, until: Math.round(until) };
}

/** 此刻（不抓網路）：{ cal, date, t, slot, until }。 */
export function clock() {
  need();
  const gc = gameClock();
  return { cal: { date: gc.cal.date, minutes: gc.cal.minutes }, date: gc.date, t: gc.t, ...slotSpan(gc.date, gc.t) };
}

// ───────────── 天氣 ─────────────
function readWxCache() {
  try {
    const o = JSON.parse(lsGet(KEYS.wx) || "null");
    return o && o.data && o.data.hourly && Array.isArray(o.data.hourly.time) && Array.isArray(o.data.hourly.code) ? o : null;
  } catch { return null; }
}

function trimWx(raw) {
  const h = raw && raw.hourly, d = (raw && raw.daily) || {};
  if (!h || !Array.isArray(h.time) || !h.time.length || !Array.isArray(h.weather_code) || h.weather_code.length !== h.time.length) {
    throw new Error("天氣回應少了 hourly.time／weather_code");
  }
  const col = (a) => (Array.isArray(a) && a.length === h.time.length ? a : h.time.map(() => null));
  return {
    hourly: { time: h.time, code: h.weather_code, temp: col(h.temperature_2m), precip: col(h.precipitation), prob: col(h.precipitation_probability), vis: col(h.visibility), cape: col(h.cape) },
    daily: { time: d.time || [], sunrise: d.sunrise || [], sunset: d.sunset || [], code: d.weather_code || [] },
  };
}

async function fetchWx() {
  if (typeof fetch !== "function") throw new Error("沒有 fetch");
  const ac = typeof AbortController === "function" ? new AbortController() : null;
  const tm = ac ? setTimeout(() => ac.abort(), WX_TIMEOUT_MS) : null;
  try {
    const r = await fetch(WX_URL, ac ? { signal: ac.signal } : undefined);
    if (!r.ok) throw new Error("天氣 HTTP " + r.status);
    return trimWx(await r.json());
  } finally { if (tm) clearTimeout(tm); }
}

async function ensureWx(gd) {
  if (!wxMem) wxMem = readWxCache();
  const now = Date.now();
  const age = wxMem ? now - wxMem.at : Infinity;
  if (wxMem && wxMem.for === gd && age >= 0 && age < WX_MAX_AGE_MIN * 60e3) return (wxSrc = "cache");
  if (now - wxFailAt < WX_RETRY_MIN * 60e3) return (wxSrc = wxMem ? "stale" : "offline");
  if (!wxP) {
    wxP = fetchWx().then(
      (data) => { wxMem = { at: Date.now(), for: gd, data }; lsSet(KEYS.wx, JSON.stringify(wxMem)); return "live"; },
      () => { wxFailAt = Date.now(); return wxMem ? "stale" : "offline"; },
    );
    wxP.then(() => { wxP = null; });
  }
  wxSrc = await wxP;
  return wxSrc;
}

/** 遊戲日期 gd 的 dayInput（world.js 檔頭的形狀）＋補了幾個整點。 */
function dayInputOf(gd) {
  const data = wxMem && wxMem.data;
  const H = data && data.hourly;
  const at = new Map();
  if (H) H.time.forEach((s, i) => at.set(s, i));
  const hourAt = (date, hh) => { const i = at.get(`${date}T${pad(hh)}:00`); return i == null || !Number.isFinite(H.code[i]) ? null : i; };
  const rec = (i) => ({ code: H.code[i], temp: numOr(H.temp[i], OFF_HOUR.temp), precip: numOr(H.precip[i], 0), visibility: numOr(H.vis[i], null), cape: numOr(H.cape[i], null), precipProb: numOr(H.prob[i], null) });
  const hours = [];
  let filled = 0;
  for (let g = 0; g < 72; g++) {
    const i = H ? hourAt(A.addDays(gd, Math.floor(g / 24) - 1), g % 24) : null;
    if (i == null) { hours.push({ ...OFF_HOUR }); filled++; } else hours.push(rec(i));
  }
  const rainDays3 = [0, 1, 2].map((k) => {
    const date = A.addDays(gd, k);
    const dl = data && data.daily;
    const j = dl && Array.isArray(dl.time) ? dl.time.indexOf(date) : -1;
    if (j >= 0 && Number.isFinite(dl.code[j])) return rainy(E.catOfCode(W, dl.code[j]));
    let any = null;
    if (H) for (let hh = 0; hh < 24; hh++) { const i = hourAt(date, hh); if (i != null) any = !!any || rainy(E.classifyHour(W, rec(i))); }
    return !!any;
  });
  const [rise, set] = riseSet(gd);
  return { inp: { date: gd, n: dayN(gd), rise, set, nextRise: riseSet(A.addDays(gd, 1))[0], hours, rainDays3 }, filled };
}

function moonOv() {
  const v = ov("__blMoon");
  if (v == null || !Number.isFinite(+v)) return null;
  const syn = W.moon.synodicDays;
  return ((+v % syn) + syn) % syn;
}

/** 一天的世界（每次都新算，便宜）；__blMoon 改月相窗口的傳說。 */
function buildDay(gd) {
  const { inp, filled } = dayInputOf(gd);
  const day = E.dayWorld(W, inp);
  const mo = moonOv();
  if (mo != null) {
    for (const o of W.legends) {
      const w = W.WIN[o.window];
      if (!w || !w.moon) continue;
      day.legendSlots[o.id] = (!w.months || w.months.includes(day.month)) && A.moonIs(w.moon, mo, W.moon) ? E.SLOTS.filter((x) => (w.slot || []).includes(x)) : [];
    }
  }
  return { day, filled };
}

/** 此刻的 ctx：__blWx 蓋掉這個整點的類別、__blMoon 蓋掉月齡。 */
function ctxAt(day, t) {
  const g = 24 + Math.floor(t / 60);
  const wo = ov("__blWx");
  if (CATS.includes(wo) && g >= 0 && g < day.cat.length) day.cat[g] = wo;
  const ctx = E.makeCtx(W, day, t, { musicKey: MUSIC_KEY });
  const mo = moonOv();
  if (mo != null) ctx.moonAge = mo;
  return ctx;
}

function nowMoment() {
  const gc = gameClock();
  const { day, filled } = buildDay(gc.date);
  return { gc, day, ctx: ctxAt(day, gc.t), filled };
}

// ───────────── 動靜 ─────────────
function slotRec(date, slot, t) {
  const k = `${date}|${slot}`;
  return (S.slots[k] ||= { date, slot, at: t, wc: 0, stirs: [] });
}

function takeForce() {
  const f = ov("__blForce");
  if (!f || typeof f !== "object" || forceUsed.has(f)) return null;
  forceUsed.add(f);
  return f;
}

function forced(f, r, ctx, rng) {
  let o = typeof f.id === "string" && W.byId[f.id] && W.byId[f.id].rarity !== "amber" ? W.byId[f.id] : null;
  const tier = o ? o.rarity : FORCE_TIERS.includes(f.tier) ? f.tier : r ? r.tier : "common";
  if (!o) {
    if (tier === "legendary") o = rng.choice(W.legends);
    else if (r && r.tier === tier && !r.legend) o = W.byId[r.id];
    else {
      let c = (W.static[`${tier}|${ctx.slot}|${ctx.season}|${ctx.cat}`] || []).filter((x) => E.dynOk(W, S.state, x, ctx));
      if (!c.length) c = W.sp.filter((x) => x.rarity === tier);
      o = rng.choice(c);
    }
  }
  const I = W.R.individual, q = rng.random();
  const size = r ? r.size : q < I.giant ? "giant" : q < I.giant + I.palm ? "palm" : null;
  const habitat = o.habitat.length ? o.habitat[rng.int(o.habitat.length)] : null;
  const shiny = typeof f.shiny === "boolean" ? f.shiny : r ? !!r.shiny : false;
  return { id: o.id, tier: o.rarity, legend: o.rarity === "legendary", music: false, fork: false, shiny, size, habitat, forced: true };
}

/** 抽到的結果補上異色種類、脾氣、形態、那一刻的 ctx，成為存檔裡的一處。 */
function stirRecord(date, key, i, kind, r, ctx) {
  const o = W.byId[r.id];
  const xr = E.makeRng(E.slotSeed(dev, date, key + ":look"));
  const kinds = Object.keys(W.R.shiny.kinds || {});
  const ki = kinds.length ? xr.int(kinds.length) : 0;
  const tempers = (SPD[o.id] && SPD[o.id].tempers) || [];
  const ti = tempers.length ? xr.int(tempers.length) : 0;
  return {
    key, i, kind, status: "wait", date,
    id: o.id, tier: o.rarity, legend: o.rarity === "legendary",
    shiny: r.shiny ? SHINY_ART[kinds[ki]] || kinds[ki] || "moon" : null,
    size: r.size || null, form: o.forms.length ? E.formOf(W, o, ctx) : null, habitat: r.habitat || null,
    temper: tempers.length ? tempers[ti] : null, music: !!r.music, fork: !!r.fork, forced: !!r.forced,
    ctx: copy(ctx), tries: 0,
  };
}

function drawOne(day, ctx, s, kind) {
  const rng = E.makeRng(E.slotSeed(dev, day.date, s.key));
  let r = E.drawStir(W, S.state, ctx, rng, s);
  const f = takeForce();
  if (f) r = forced(f, r, ctx, rng);
  if (!r) return { key: s.key, i: s.i, kind, status: "none", date: day.date };
  return stirRecord(day.date, s.key, s.i, kind, r, ctx);
}

function drawLegend(day, ctx, slot, id) {
  const key = `${slot}:legend:${id}`;
  const r = E.legendStir(W, id, E.makeRng(E.slotSeed(dev, day.date, `${slot}:legend-size:${id}`)));
  return stirRecord(day.date, key, -1, "legend", r, ctx);
}

function traceOf(id) {
  const t = (SPD[id] && SPD[id].trace) || null;
  return t ? { kind: t.kind, text: t.text, known: (S.state.count[id] || 0) > 0 } : null;
}

function stirView(x) {
  return {
    uid: `${x.date}|${x.key}`, key: x.key, kind: x.kind, status: x.status,
    id: x.id, tier: x.tier, legend: x.legend, shiny: x.shiny, size: x.size, form: x.form, habitat: x.habitat, temper: x.temper,
    music: x.music, fork: x.fork, forced: x.forced,
    isNew: S.state.got[x.id] === undefined, seen: S.state.seen[x.id] !== undefined || S.state.got[x.id] !== undefined, trace: traceOf(x.id),
  };
}

const shown = (x) => x.status === "wait" || x.status === "caught" || x.status === "fled";

function prune(gd) {
  const keep = A.addDays(gd, -1);
  for (const k of Object.keys(S.slots)) if (k.slice(0, 10) < keep) delete S.slots[k];
}

/** 打開一次（見檔頭）。 */
export async function look() {
  await ready();
  const cal = calNow();
  await ensureWx(gameClock(cal).date);
  const gc = gameClock(cal); // 天氣到了以後日出可能改成 daily 的，重算一次
  const { day, filled } = buildDay(gc.date);
  const ctx = ctxAt(day, gc.t);
  const st = S.state;
  const fx = [];
  const before = snap();
  if (!st.today || st.today.date !== day.date) {
    E.beginDay(W, st, day, ctx, E.makeRng(E.slotSeed(dev, day.date, "begin")), fx);
    if (MUSIC_HOLD && st.today) st.today.music = true;
    collect(before, fx, null, ctx, gc);
  }
  const o = E.openAt(W, st, day, ctx, dev);
  const rec = slotRec(day.date, o.slot, gc.t);
  o.stirs.forEach((s, j) => {
    if (rec.stirs.some((x) => x.key === s.key)) return; // 時間倒回去（驗收台）時 openAt 會再給同一個 key：已存的不重抽
    const isBase = o.base != null && j < o.base;
    if (!isBase) {
      if (W.wcMax != null && rec.wc >= W.wcMax) { rec.stirs.push({ key: s.key, i: s.i, kind: "weather", status: "skip", date: day.date }); return; }
      rec.wc++;
    }
    rec.stirs.push(drawOne(day, ctx, s, isBase ? "base" : "weather"));
  });
  for (const id of o.legends) {
    const key = `${o.slot}:legend:${id}`;
    if (!rec.stirs.some((x) => x.key === key)) rec.stirs.push(drawLegend(day, ctx, o.slot, id));
  }
  prune(day.date);
  synth(before, fx);
  save();
  const sp = slotSpan(day.date, gc.t);
  const g = 24 + Math.floor(gc.t / 60);
  const stirs = rec.stirs.filter(shown).map(stirView);
  return {
    date: day.date, t: gc.t, slot: sp.slot, until: sp.until, cal: { date: cal.date, minutes: cal.minutes },
    wx: { cat: ctx.cat, temp: ctx.temp, code: day.hours[g] ? day.hours[g].code : null, rise: day.rise, set: day.set, moonAge: ctx.moonAge,
      source: wxSrc, offline: filled >= 72, filled },
    stirs, waiting: stirs.filter((x) => x.status === "wait").length, items: items(), fx,
  };
}

function writeGlance() {
  if (!S || !W) return;
  const gc = gameClock();
  const sp = slotSpan(gc.date, gc.t);
  const rec = S.slots[`${gc.date}|${sp.slot}`];
  if (!rec) return; // 這個時辰還沒打開過：不知道
  const waiting = rec.stirs.filter((x) => x.status === "wait").length;
  const [rise, set] = riseSet(gc.date);
  lsSet(KEYS.glance, JSON.stringify({ date: gc.date, slot: sp.slot, until: sp.until, waiting, rise: Math.round(rise), set: Math.round(set) }));
}

// ───────────── 個體與事件 ─────────────
function snap() {
  const st = S.state;
  return { count: { ...st.count }, drops: { ...st.drops }, items: { ...st.items } };
}

function score(ind) { return ind && ind.size ? 1 : 0; }

function findInd(e, uid) {
  if (!uid) return null;
  return e.keep.find((x) => x.uid === uid) || e.shiny.find((x) => x.uid === uid) || null;
}

function dexAdd(ind) {
  const e = (S.dex[ind.id] ||= { rep: null, keep: [], shiny: [], picked: false });
  if (ind.shiny) { e.shiny.push(ind); if (!e.rep) e.rep = ind.uid; return; }
  const cur = findInd(e, e.rep);
  const curNormal = cur && !cur.shiny ? cur : null;
  const best = curNormal || e.keep.reduce((a, b) => (!a || score(b) > score(a) ? b : a), null);
  e.keep = best ? [best, ind] : [ind];
  if (!cur) e.rep = ind.uid;
  else if (!e.picked && (cur.shiny || score(ind) > score(cur))) e.rep = ind.uid;
}

function makeIndiv(id, via, stir, ctx, gc) {
  S.seq = (S.seq || 0) + 1;
  const uid = "i" + S.seq;
  const o = W.byId[id];
  const now = nowWx(gc);
  let temper = stir ? stir.temper : null;
  if (!stir) {
    const tempers = (SPD[id] && SPD[id].tempers) || [];
    if (tempers.length) temper = tempers[E.makeRng(E.slotSeed(dev, gc.date, "temper:" + uid)).int(tempers.length)];
  }
  return {
    uid, id, via, date: gc.cal.date, hm: hhmm(gc.cal.minutes), wx: now.cat, temp: now.temp, gd: gc.date,
    size: stir ? stir.size : null, shiny: stir ? stir.shiny : null,
    form: stir ? stir.form : o.forms.length ? E.formOf(W, o, ctx) : null, temper,
  };
}

/** 此刻（收到那一刻）台中的天氣類別與氣溫：用記憶體裡的天氣（不抓網路）。 */
function nowWx(gc) {
  const { day } = buildDay(gc.date);
  const c = ctxAt(day, gc.t);
  return { cat: c.cat, temp: c.temp };
}

/** count 變多的每一隻都做成個體；來源照 fx 的順序（caught→catch、hatch→hatch、evolve→evolve、其餘→amber）。 */
function collect(before, fx, catchStir, ctx, gc) {
  const st = S.state;
  const src = [];
  for (const e of fx) {
    if (e.t === "caught") src.push({ id: e.id, via: "catch", e });
    else if (e.t === "hatch") src.push({ id: e.id, via: "hatch", e });
    else if (e.t === "evolve") src.push({ id: e.to, via: "evolve", e });
  }
  const made = [];
  for (const id of Object.keys(st.count)) {
    let d = (st.count[id] || 0) - (before.count[id] || 0);
    for (const s of src) {
      if (d <= 0) break;
      if (s.id !== id || s.used) continue;
      s.used = true;
      const ind = makeIndiv(id, s.via, s.via === "catch" ? catchStir : null, ctx, gc);
      dexAdd(ind);
      made.push(ind);
      if (s.via === "catch") s.e.indiv = copy(ind);
      else s.e.uid = ind.uid;
      d--;
    }
    while (d-- > 0) { const ind = makeIndiv(id, "amber", null, ctx, gc); dexAdd(ind); made.push(ind); }
  }
  return made;
}

/** 補 world.js 沒推的事件：靈露、花蜜、碎片。 */
function synth(before, fx) {
  const st = S.state;
  for (const ln of Object.keys(st.drops)) {
    const n = st.drops[ln] || 0;
    if (n > (before.drops[ln] || 0)) {
      const L = W.lines[ln] || [];
      const ready = E.evolveReady(W, st, ln);
      const from = ready ? L[L.findIndex((x) => x.id === ready) - 1] : nextEvolver(ln);
      fx.push({ t: "drop", g: true, line: ln, id: from ? from.id : null, n, need: from && from.evolve ? from.evolve.drops : null, ready });
    }
  }
  const dn = (st.items.nectar || 0) - (before.items.nectar || 0);
  if (dn > 0) fx.push({ t: "nectar_got", g: true, n: dn });
  const made = fx.filter((e) => e.t === "silver_made").length;
  const ds = (st.items.shards || 0) - (before.items.shards || 0) + made * W.R.silverRing.shards;
  if (ds > 0) fx.push({ t: "shard_got", g: true, n: ds });
}

/** 這條線下一個要進化的那一階（還沒到滴數也算）：有第二階沒第三階→第二階；有第一階沒第二階→第一階。 */
function nextEvolver(ln) {
  const L = W.lines[ln];
  if (!L) return null;
  const has = (o) => o && S.state.got[o.id] !== undefined;
  if (L[2] && has(L[1]) && !has(L[2])) return L[1];
  if (has(L[0]) && !has(L[1])) return L[0];
  return null;
}

// ───────────── 遭遇 ─────────────
function findStir(uid) {
  if (typeof uid !== "string") return null;
  const date = uid.slice(0, 10), key = uid.slice(11);
  for (const rec of Object.values(S.slots)) {
    if (rec.date !== date) continue;
    const x = rec.stirs.find((y) => y.key === key);
    if (x) return x;
  }
  return null;
}

/** 開始遭遇（見檔頭）。 */
export function meet(uid, { nectar = 0 } = {}) {
  need();
  const stir = findStir(uid);
  if (!stir || stir.status !== "wait") return null;
  stir.tries = (stir.tries || 0) + 1;
  const fx = [];
  const enc = E.startEncounter(W, S.state, { id: stir.id, shiny: !!stir.shiny, size: stir.size }, stir.ctx, { nectar: Math.max(0, Math.floor(+nectar) || 0) }, fx);
  const rng = E.makeRng(E.slotSeed(dev, stir.date, `${stir.key}:enc:${stir.tries}`));
  live.set(uid, { enc, rng, stir, throws: 0 });
  save();
  return {
    uid, id: stir.id, tier: stir.tier, legend: stir.legend, isNew: enc.isNew, shiny: stir.shiny, size: stir.size, form: stir.form,
    nectar: enc.nectar, meetIdx: enc.meetIdx, last: enc.last, item: E.pickItem(W, S.state, enc), items: items(), fx,
  };
}

/** 進行中的遭遇此刻預設拿哪一樣。 */
export function suggestItem(uid) {
  need();
  const h = live.get(uid);
  return h ? E.pickItem(W, S.state, h.enc) : null;
}

/** 走開：不拋了，牠留著。 */
export function leave(uid) {
  live.delete(uid);
}

/** 拋一次（見檔頭）。 */
export function throwBell(uid, { item, timing = false } = {}) {
  need();
  const h = live.get(uid);
  if (!h) return null;
  const { enc, rng, stir } = h;
  const st = S.state;
  let used = item || E.pickItem(W, st, enc);
  if (!["bronze", "silver", "gold"].includes(used)) used = "bronze";
  if (used !== "bronze" && !(st.items[used] > 0)) used = "bronze";
  const tm = !!timing;
  const sure = enc.legend && used === "gold" && enc.last && W.thirdWithGold >= 1;
  const p = sure ? 1 : E.catchProbability(W, { tier: enc.tier, item: used, nectar: enc.nectar, timing: tm, meetIdx: enc.meetIdx });
  const roll = E.makeRng(rng.state()).random(); // throwOnce 判收服用的下一個亂數（只為了算掙脫在第幾下）
  const before = snap();
  const fx = [];
  const res = E.throwOnce(W, st, enc, { item: used, timing: tm }, rng, fx);
  h.throws++;
  (h.fxAll || (h.fxAll = [])).push(...fx);
  const out = { result: res, caught: res === "caught", fled: res === "fled", shakes: res === "caught" ? 3 : roll - p > (1 - p) / 2 ? 1 : 2,
    item: used, p, throws: h.throws, done: false, next: null, fx, made: [], indiv: null };
  if (res === "stay") {
    out.next = E.pickItem(W, st, enc);
    save();
    return out;
  }
  const gc = gameClock();
  E.finishEncounter(W, st, enc, res === "caught", stir.ctx, rng, fx, dayN(stir.date));
  stir.status = res === "caught" ? "caught" : "fled";
  stir.end = { date: gc.cal.date, minutes: gc.cal.minutes };
  out.made = collect(before, fx, stir, stir.ctx, gc).map(copy);
  out.indiv = out.made.find((x) => x.via === "catch") || null;
  synth(before, fx);
  out.all = [...h.fxAll, ...fx.filter((e) => !h.fxAll.includes(e))]; // 整串（含前幾拋的 silver_used／gold_used）
  live.delete(uid);
  out.done = true;
  save();
  return out;
}

// ───────────── 圖鑑 ─────────────
/** 一種的圖鑑資料（見檔頭）。 */
export function dex(id) {
  need();
  const o = W.byId[id];
  if (!o) return null;
  const st = S.state, sd = SPD[id];
  const count = st.count[id] || 0;
  const got = st.got[id] !== undefined;
  const seen = st.seen[id] !== undefined || got; // 進化、孵出、琥珀來的種沒有 seen 紀錄，收到就算認得
  const weathers = [...(st.seen[id] || [])];
  const full = researchSet().has(id);
  const L = o.line ? W.lines[o.line] : null;
  const li = L ? L.findIndex((x) => x.id === id) : -1;
  const ready = o.line ? E.evolveReady(W, st, o.line) : null;
  const e = S.dex[id] || { rep: null, keep: [], shiny: [] };
  const rep = findInd(e, e.rep) || e.keep[0] || e.shiny[0] || null;
  const formsAll = o.forms.map(([k]) => k);
  return {
    id, zh: sd.zh, family: o.family, rarity: o.rarity, line: o.line, step: o.line ? o.stage : null,
    view: full ? "plate" : got ? "engraving" : seen ? "sketch" : "silhouette",
    seen, got, count, firstN: got ? st.got[id].n : null, via: got ? st.got[id].via : null, weathers,
    drops: o.line ? st.drops[o.line] || 0 : 0, need: o.evolve ? o.evolve.drops : null,
    evolveTo: ready && o.evolve && o.evolve.to === ready ? ready : null,
    next: li >= 0 && L[li + 1] ? L[li + 1].id : null, prev: li > 0 ? L[li - 1].id : null,
    forms: { all: formsAll, got: formsAll.filter((k) => st.forms[`${id}:${k}`] !== undefined) },
    rep: copy(rep), keep: copy(e.keep.filter((x) => x !== rep)), shiny: copy(e.shiny),
    research: {
      count: count >= 3, weathers: weathers.length >= 2,
      trace: o.rarity === "legendary" ? (st.traces[id] || 0) > 0 : null,
      forms: formsAll.length ? formsAll.every((k) => st.forms[`${id}:${k}`] !== undefined) : null,
      full,
    },
    trace: traceOf(id),
    follows: [...o.drawnBy], followsMet: !o.drawnBy.length || o.drawnBy.some((x) => st.got[x] !== undefined), brings: [...(BRINGS[id] || [])],
    legendTraces: o.rarity === "legendary" ? st.traces[id] || 0 : null,
  };
}

let rsCache = null;
function researchSet() {
  const k = JSON.stringify([S.state.count, S.state.seen, S.state.forms, S.state.traces]);
  if (!rsCache || rsCache.k !== k) rsCache = { k, s: new Set(E.researchFull(W, S.state)) };
  return rsCache.s;
}

/** 全部（species.json 的順序）。 */
export function dexAll() {
  need();
  return D.species.map((s) => dex(s.id));
}

/** 這一頁現在能進化成哪一種（或 null）。 */
export function canEvolve(id) {
  need();
  const o = W.byId[id];
  if (!o || !o.line || !o.evolve) return null;
  const to = E.evolveReady(W, S.state, o.line);
  return to && o.evolve.to === to ? to : null;
}

/** 長按進化（見檔頭）。 */
export function evolveNow(id) {
  need();
  if (!canEvolve(id)) return null;
  const o = W.byId[id];
  const { gc, ctx } = nowMoment();
  const before = snap();
  const fx = [];
  const rng = E.makeRng(E.slotSeed(dev, gc.date, `evolve:${o.line}:${S.seq || 0}`));
  const to = E.evolve(W, S.state, o.line, ctx, rng, fx, dayN(gc.date));
  if (!to) return null;
  const made = collect(before, fx, null, ctx, gc).map(copy);
  synth(before, fx);
  save();
  return { to, fx, made };
}

/** 換代表。 */
export function setRep(id, uid) {
  need();
  const e = S.dex[id];
  if (!e || !findInd(e, uid)) return false;
  e.rep = uid; e.picked = true;
  save();
  return true;
}

/** 給代表那一隻取名。 */
export function rename(id, name) {
  need();
  const e = S.dex[id];
  if (!e) return null;
  const rep = findInd(e, e.rep) || e.keep[0] || e.shiny[0];
  if (!rep) return null;
  const clean = Array.from(String(name ?? "").replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, "").trim()).slice(0, NAME_MAX).join("").trim();
  if (clean) rep.name = clean; else delete rep.name;
  e.rep = rep.uid; e.picked = true; // 取了名的那一隻不會被自動換掉
  save();
  return clean || null;
}

export function items() {
  need();
  const it = S.state.items;
  return { nectar: it.nectar || 0, silver: it.silver || 0, shards: it.shards || 0, gold: it.gold || 0 };
}

export function species(id) { need(); return SPD[id] || null; }
export function speciesData() { need(); return D; }
export function world() { need(); return W; }

export function status() {
  return { ready: !!(W && S), device: dev, saved, blocked, wx: wxSrc, engine: E.ENGINE, game: GAME };
}
