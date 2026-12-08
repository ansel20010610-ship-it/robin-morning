// 百靈誌接線層 game.js 的單元測（三、10，2026-12-08，編輯部自訂）。跑法：bun scripts/bailing/game.test.mjs（全過 exit 0）
// 用一個假的 localStorage、假的 fetch（species.json 從磁碟讀、天氣用固定檔 fixtures/wx_2026-12-08.json，可以切成沒網路）、
// 假的 window（只放 __blNow／__blWx／__blForce 覆寫點）。時間一律用 __blNow 定住，結果每次一樣。
import { readFileSync } from "node:fs";

const here = decodeURIComponent(new URL(".", import.meta.url).pathname);
const SPECIES = readFileSync(here + "../../assets/bailing/species.json", "utf8");
const WX = JSON.parse(readFileSync(here + "fixtures/wx_2026-12-08.json", "utf8"));

class FakeLS {
  constructor(readOnly = false) { this.m = new Map(); this.readOnly = readOnly; }
  get length() { return this.m.size; }
  key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { if (this.readOnly) throw new Error("QuotaExceededError（私密模式）"); this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}

let net = true, wxCalls = 0, spCalls = 0;
globalThis.window = {};
globalThis.localStorage = new FakeLS();
globalThis.fetch = async (url) => {
  const u = String(url);
  if (u.endsWith("/species.json")) { spCalls++; return { ok: true, status: 200, json: async () => JSON.parse(SPECIES) }; }
  if (u.startsWith("https://api.open-meteo.com/")) {
    wxCalls++;
    if (!net) throw new TypeError("Load failed");
    return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(WX)) };
  }
  throw new Error("沒想到的 fetch " + u);
};

const G = await import("../../assets/bailing/game.js");
const K = G.KEYS;

let fail = 0, pass = 0;
function ok(cond, msg) { if (cond) { pass++; console.log("  ✓ " + msg); } else { fail++; console.log("  ✗ " + msg); } }
const LS = () => globalThis.localStorage;
const at = (date, minutes) => { window.__blNow = { date, minutes }; };
const clearOv = () => { delete window.__blNow; delete window.__blWx; delete window.__blForce; delete window.__blMoon; };
const raw = () => JSON.parse(LS().getItem(K.save));
const addDays = (d, n) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10) + n)).toISOString().slice(0, 10);
const sig = (s) => JSON.stringify(s.map((x) => [x.key, x.id, x.tier, x.shiny, x.size, x.form, x.habitat, x.temper, x.legend]));

async function fresh(device, { readOnly = false, keep = false } = {}) {
  clearOv();
  if (!keep) globalThis.localStorage = new FakeLS(readOnly);
  if (device) { const r = LS().readOnly; LS().readOnly = false; LS().setItem(K.device, device); LS().readOnly = r; }
  G.reload();
  await G.ready();
}
async function reopen() { G.reload(); await G.ready(); }

// 每個時辰挑一刻（12-08 台中日出 06:28、日落 17:09：晨 05:58–10:00、晝 10:00–16:24、暮 16:24–17:54、夜 17:54–隔天 05:58）
const MOMENTS = [420, 720, 1030, 1200];
const START = "2026-12-07";
let cursor = 0; // 往後找動靜時從哪一格接著找（每格＝一天的一個時辰）
const momentOf = (k) => ({ date: addDays(START, Math.floor(k / 4)), minutes: MOMENTS[k % 4] });

/** 從 cursor 往後一個時辰一個時辰打開，直到有還在等的動靜；回 { sc, s, date, minutes }。 */
async function nextWaiting(limit = 400) {
  for (let j = 0; j < limit; j++) {
    const m = momentOf(cursor++);
    at(m.date, m.minutes);
    const sc = await G.look();
    const s = sc.stirs.find((x) => x.status === "wait");
    if (s) return { sc, s, ...m };
  }
  throw new Error("找不到動靜");
}

/** 一次完整遭遇（拿 item、抓準時機）直到收到或逃走。回最後一拋的結果。 */
function playOut(uid, item, nectar = 0) {
  const m = G.meet(uid, { nectar });
  if (!m) throw new Error("meet 回 null");
  let r, guard = 0;
  do r = G.throwBell(uid, { item, timing: true }); while (r.result === "stay" && ++guard < 200);
  return { m, r };
}

/** 給存檔加道具（測試的佈置：改 localStorage 再重開）。 */
async function grant(itemsAdd) {
  if (!LS().getItem(K.save)) { at(START, 300); await G.look(); } // 還沒存過：先開一次（12-07 05:00 屬於 12-06 的夜，不占後面要找的時辰）
  const s = raw();
  for (const [k, v] of Object.entries(itemsAdd)) s.state.items[k] = (s.state.items[k] || 0) + v;
  LS().setItem(K.save, JSON.stringify(s));
  await reopen();
}

/** 收到一隻指定的種（__blForce 指定 id，金笛＋時機；逃走就再找下一處）。回那一拋的結果。 */
async function catchOne(id) {
  for (let k = 0; k < 20; k++) {
    window.__blForce = { id };
    const { s } = await nextWaiting();
    if (s.id !== id) throw new Error(`__blForce 沒作用：要 ${id}，抽到 ${s.id}`);
    const { r } = playOut(s.uid, "gold");
    if (r.caught) return r;
  }
  throw new Error("收不到 " + id);
}

console.log("1 同一個時辰重開，動靜一樣（存檔裡讀，不重抽）");
{
  await fresh("test-dev-0001");
  const { sc, date, minutes } = await nextWaiting();
  const a = sig(sc.stirs);
  at(date, minutes + 15);
  const b = sig((await G.look()).stirs);
  await reopen();
  at(date, minutes + 25);
  const c = sig((await G.look()).stirs);
  ok(a === b && b === c, `${date} ${sc.slot}：${sc.stirs.length} 處，同一個時辰再開兩次（含重開 app）一模一樣`);
  ok(spCalls === 1, `species.json 只抓了 ${spCalls} 次（重開 app 不重抓）`);
  const s0 = raw().slots[`${sc.date}|${sc.slot}`];
  ok(s0 && s0.stirs.every((x) => x.status !== "wait" || (x.id && x.tier && x.ctx && "shiny" in x && "size" in x && "form" in x && "habitat" in x && "legend" in x)),
    "存檔裡每一處都記了種、級別、大小、異色、形態、棲地、是不是傳說與抽的那一刻");
}

console.log("1b 同一個時辰中途天氣變了：已存的不變");
{
  await fresh("test-dev-0002");
  const { sc, date, minutes } = await nextWaiting();
  const before = sig(sc.stirs);
  const other = sc.wx.cat === "rain" ? "clear" : "rain";
  window.__blWx = other;
  at(date, minutes + 20);
  const sc2 = await G.look();
  ok(sc2.wx.cat === other, `__blWx＝${other}：此刻的天氣類別變了（原本 ${sc.wx.cat}）`);
  ok(sig(sc2.stirs.slice(0, sc.stirs.length)) === before, `原本的 ${sc.stirs.length} 處一處都沒換（種、大小、異色、形態、脾氣）`);
  // 對照：同一處拿雨天的 ctx 重抽，有時候會換成別隻（world.test 1b）——所以不能靠重抽，這裡驗的是「讀存檔」
}

console.log("2 存檔壞了不被蓋掉");
{
  for (const bad of ["{壞掉的 JSON", JSON.stringify({ v: 99, state: {} }), "[]"]) {
    await fresh("test-dev-0003");
    LS().setItem(K.save, bad);
    await reopen();
    const { s } = await nextWaiting();
    playOut(s.uid, "bronze");
    await G.look();
    await reopen();
    await G.look();
    const backups = [...LS().m.keys()].filter((k) => k.startsWith(K.bad));
    ok(LS().getItem(K.save) === bad && G.status().blocked && backups.length === 1 && LS().getItem(backups[0]) === bad,
      `${bad.slice(0, 18)}…：原鍵沒被改、備份一份（${backups[0]}）、照玩、重開兩次備份還是一份`);
  }
  // 舊存檔少了 world.js 後來的欄位：補上，原有的照留
  await fresh("test-dev-0004");
  await nextWaiting();
  const s = raw();
  delete s.state.legend; s.state.eggs = [2]; s.state.letter = { key: "2026-49", prog: 1, done: false }; s.future = { keep: 1 };
  LS().setItem(K.save, JSON.stringify(s));
  await reopen();
  await G.look();
  const s2 = raw();
  ok(!G.status().blocked && s2.state.legend && s2.state.eggs[0] === 2 && s2.state.letter.prog === 1 && s2.future && s2.future.keep === 1,
    "少了 legend 的舊存檔照讀：補上預設，蛋、委託信進度、不認得的欄位照留");
}

console.log("3 首頁「一眼」紀錄");
{
  await fresh("test-dev-0005");
  const { sc, s } = await nextWaiting();
  const g = JSON.parse(LS().getItem(K.glance));
  ok(JSON.stringify(Object.keys(g)) === JSON.stringify(["date", "slot", "until", "waiting", "rise", "set"]) && g.date === sc.date && g.slot === sc.slot && g.until === sc.until && g.waiting === sc.waiting
    && g.rise === Math.round(sc.wx.rise) && g.set === Math.round(sc.wx.set),
    `glance＝${JSON.stringify(g)}，跟這次打開一致（rise／set＝那天日出日落）`);
  playOut(s.uid, "bronze");
  const g2 = JSON.parse(LS().getItem(K.glance));
  ok(g2.waiting === sc.waiting - 1, `處理完一處：waiting ${sc.waiting}→${g2.waiting}`);
  at("2026-12-09", 120); // 過午夜：屬於 12-08 的夜
  const sn = await G.look();
  const gn = JSON.parse(LS().getItem(K.glance));
  ok(sn.date === "2026-12-08" && sn.slot === "night" && sn.t === 1560 && gn.date === "2026-12-08" && gn.until === 1440 + 388 - 30,
    `12-09 02:00 → 遊戲日期 ${sn.date}、${sn.slot}、t=${sn.t}；glance.until=${gn.until}（12-09 日出 06:28 前 30 分＝1440＋358）`);
}

console.log("4 __blNow：時鐘與時辰");
{
  await fresh("test-dev-0006");
  const cases = [["2026-12-08", 720, "2026-12-08", "day", 720], ["2026-12-08", 360, "2026-12-08", "dawn", 360], ["2026-12-08", 350, "2026-12-07", "night", 1790], ["2026-12-08", 1000, "2026-12-08", "dusk", 1000], ["2026-12-08", 1100, "2026-12-08", "night", 1100]];
  for (const [d, m, gd, slot, t] of cases) {
    at(d, m);
    const sc = await G.look();
    ok(sc.date === gd && sc.slot === slot && sc.t === t && sc.cal.date === d && sc.cal.minutes === m, `${d} ${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")} → ${sc.date} ${sc.slot} t=${sc.t}`);
  }
  at("2026-12-08", 720);
  const ck = G.clock();
  ok(ck.date === "2026-12-08" && ck.slot === "day" && ck.until === 984, `clock()：${ck.slot} 到 ${ck.until}（日落 17:09 前 45 分＝16:24）`);
}

console.log("5 __blWx：蓋掉此刻這個整點的天氣");
{
  await fresh("test-dev-0007");
  at("2026-12-08", 720);
  const real = (await G.look()).wx.cat;
  window.__blWx = "storm";
  at("2026-12-08", 1200);
  const sc = await G.look();
  const rec = raw().slots[`2026-12-08|night`];
  ok(sc.wx.cat === "storm" && rec.stirs.every((x) => !x.ctx || x.ctx.cat === "storm"), `中午是 ${real}；設 storm 後此刻 ${sc.wx.cat}，這個時辰抽的每一處都用 storm 抽`);
  window.__blMoon = 14.8;
  at("2026-12-08", 1205);
  const sm = await G.look();
  ok(Math.abs(sm.wx.moonAge - 14.8) < 1e-9, `__blMoon＝14.8：此刻月齡 ${sm.wx.moonAge}`);
  delete window.__blMoon;
  delete window.__blWx;
  at("2026-12-08", 1210);
  const sc2 = await G.look();
  ok(sc2.wx.cat !== "storm" || real === "storm", `拿掉 __blWx 回到真的（${sc2.wx.cat}）`);
}

console.log("6 __blForce：只改下一處新抽的");
{
  await fresh("test-dev-0008");
  const f = { tier: "rare", shiny: true };
  window.__blForce = f;
  const a = await nextWaiting();
  const first = a.sc.stirs[0];
  ok(first.tier === "rare" && first.shiny && first.forced, `下一處：${first.id}（${first.tier}，異色 ${first.shiny}）`);
  ok(a.sc.stirs.slice(1).every((x) => !x.forced), `同一次打開的其他 ${a.sc.stirs.length - 1} 處沒被改`);
  const b = await nextWaiting();
  ok(b.sc.stirs.every((x) => !x.forced), "同一個 __blForce 物件不再用第二次");
  window.__blForce = { id: "schwan" };
  const c = await nextWaiting();
  ok(c.sc.stirs[0].id === "schwan" && c.sc.stirs[0].legend && c.sc.stirs[0].tier === "legendary", "給 id（傳說滿月鵝）：照 id，走傳說");
  window.__blForce = { tier: "uncommon", shiny: false };
  const d = await nextWaiting();
  ok(d.sc.stirs[0].tier === "uncommon" && d.sc.stirs[0].shiny === null, `只給 tier：${d.sc.stirs[0].id}（少見、不異色）`);
}

console.log("7 一次完整遭遇 → 收到 → 圖鑑變銅版");
{
  await fresh("test-dev-0009");
  cursor = 0;
  await grant({ gold: 60, nectar: 4 });
  const id = "fuenfton1";
  ok(G.dex(id).view === "silhouette", "還沒遇過：剪影");
  window.__blForce = { id };
  const { s } = await nextWaiting();
  ok(s.trace && s.trace.known === false && s.isNew, `蹤跡先行：${s.trace.kind}（還不認得）`);
  const m = G.meet(s.uid, { nectar: 2 });
  ok(m && m.nectar === 2 && G.items().nectar === 2 && G.dex(id).view === "sketch", "開始遭遇、撒兩口花蜜：圖鑑變速寫（遇過）");
  let r, n = 0;
  do r = G.throwBell(s.uid, { item: "gold", timing: true }); while (r.result === "stay" && ++n < 50);
  ok(r.done && (r.caught ? r.shakes === 3 : r.shakes === 1 || r.shakes === 2), `拋到結束：${r.result}，搖 ${r.shakes} 下，拋了 ${r.throws} 次`);
  let rr = r;
  if (!r.caught) rr = await catchOne(id); // 逃走了就再找一隻
  const d = G.dex(id);
  ok(d.view === "engraving" && d.got && d.count === 1, `收到：圖鑑變銅版（count ${d.count}）`);
  ok(rr.fx.some((e) => e.t === "caught" && e.indiv) && rr.fx.some((e) => e.t === "new" && e.id === id), "fx 有 caught（帶個體）與 new");
  ok(rr.indiv && /^\d{4}-\d{2}-\d{2}$/.test(rr.indiv.date) && /^\d{2}:\d{2}$/.test(rr.indiv.hm) && rr.indiv.wx && typeof rr.indiv.temper === "string" && d.rep && d.rep.uid === rr.indiv.uid,
    `個體：郵戳 ${rr.indiv.date} ${rr.indiv.hm} ${rr.indiv.wx} ${rr.indiv.temp}°C、脾氣「${rr.indiv.temper}」、大小 ${rr.indiv.size}；是代表`);
  ok(G.dex(id).trace.known === true, "收到以後蹤跡認得了");
  ok(Object.values(raw().slots).some((rec) => rec.stirs.some((x) => x.status === "caught" && x.id === id)), "那一處在存檔裡標成收到");
}

console.log("8 重複收到給靈露、滴數到了能進化、進化後新的一頁");
{
  const id = "fuenfton1", to = "fuenfton2";
  const drops = [];
  for (let k = 0; k < 3; k++) {
    const r = await catchOne(id);
    const e = r.fx.find((x) => x.t === "drop");
    drops.push(e ? e.n : null);
  }
  const d = G.dex(id);
  ok(JSON.stringify(drops) === "[1,2,3]" && d.drops === 3 && d.need === 3, `三次重複收到：靈露 ${drops.join("→")} 滴（要 ${d.need}）`);
  ok(G.canEvolve(id) === to && d.evolveTo === to, `能進化成 ${to}`);
  ok(G.dex(to).view === "silhouette" && G.canEvolve(to) === null, `${to} 還沒有、自己不能進化`);
  const ev = G.evolveNow(id);
  ok(ev && ev.to === to && ev.fx.some((e) => e.t === "evolve" && e.from === id && e.to === to) && ev.fx.some((e) => e.t === "new" && e.id === to), "長按進化：fx 有 evolve 與 new");
  const d2 = G.dex(to);
  ok(d2.view === "engraving" && d2.rep && d2.rep.via === "evolve" && G.dex(id).drops === 0 && G.canEvolve(id) === null, `新的一頁 ${d2.zh}：銅版，代表是進化來的；靈露歸零`);
  ok(G.dex(id).count === 4 && G.dex(id).keep.length <= 1, `原本那一種收到 ${G.dex(id).count} 次，只留代表＋最新一隻（keep ${G.dex(id).keep.length}）`);
}

console.log("9 代表、取名");
{
  const id = "fuenfton1";
  const d = G.dex(id);
  const other = d.keep[0];
  ok(other && G.setRep(id, other.uid) && G.dex(id).rep.uid === other.uid, "換代表");
  const nm = G.rename(id, "  小五音、會吹第一個音的那一隻啊啊  ");
  await reopen();
  ok(nm === "小五音、會吹第一個音的那一隻".slice(0, 12) && G.dex(id).rep.name === nm && [...nm].length === G.NAME_MAX, `取名存起來、重開還在、最多 ${G.NAME_MAX} 字：「${nm}」`);
  ok(G.rename(id, "   ") === null && G.dex(id).rep.name === undefined, "空白＝拿掉名字");
}

console.log("10 傳說逃走留蹤跡、蛋孵化、琥珀：照存、不丟例外");
{
  await fresh("test-dev-0010");
  cursor = 0;
  let traced = null;
  for (let k = 0; k < 15 && !traced; k++) {
    window.__blForce = { id: "frostwolf" };
    const { s } = await nextWaiting();
    const { m, r } = playOut(s.uid, "bronze");
    if (k === 0) ok(m.fx.some((e) => e.t === "legend_meet" && e.id === "frostwolf"), "傳說現身：fx 有 legend_meet");
    if (r.fled) traced = r;
  }
  ok(traced && traced.fx.some((e) => e.t === "trace" && e.id === "frostwolf") && raw().state.traces.frostwolf >= 1 && G.dex("frostwolf").legendTraces >= 1,
    `傳說逃走：fx 有 trace，存檔 traces.frostwolf＝${raw().state.traces.frostwolf}`);
  // 蛋：存檔裡放一顆經歷過 4 次遭遇的蛋，再一次遭遇就孵
  const s = raw(); s.state.eggs = [4]; LS().setItem(K.save, JSON.stringify(s));
  await reopen();
  const { s: st } = await nextWaiting();
  const { r } = playOut(st.uid, "bronze");
  const h = r.fx.find((e) => e.t === "hatch");
  ok(h && r.made.some((x) => x.via === "hatch" && x.id === h.id) && raw().state.eggs.length === 0 && G.dex(h.id).count >= 1, `第 5 次遭遇孵出 ${h && h.id}：做成個體（via hatch）`);
  // 琥珀：存檔裡放一塊今天到期的琥珀、今天還沒開過 → 那天第一次打開復原
  const s3 = raw();
  const m = momentOf(cursor);
  s3.state.today = null;
  s3.state.amber = [Math.round(Date.UTC(+m.date.slice(0, 4), +m.date.slice(5, 7) - 1, +m.date.slice(8, 10)) / 864e5)];
  LS().setItem(K.save, JSON.stringify(s3));
  await reopen();
  at(m.date, m.minutes);
  const sc = await G.look();
  const nw = sc.fx.find((e) => e.t === "new" && e.via === "amber");
  ok(nw && G.dex(nw.id).rep && G.dex(nw.id).rep.via === "amber", `琥珀復原：${nw && nw.id} 進圖鑑（個體 via amber）`);
  // 蛋送來（每 7 天）：把起始日往前挪 7 天、今天還沒開過
  const s4 = raw();
  const eggs0 = s4.state.eggs.length;
  s4.state.startN = s4.state.today.n - 7; s4.state.today = { ...s4.state.today, date: "1999-01-01", n: s4.state.today.n - 1 };
  LS().setItem(K.save, JSON.stringify(s4));
  await reopen();
  at(m.date, m.minutes + 5);
  const sc2 = await G.look();
  ok(sc2.fx.some((e) => e.t === "egg") && raw().state.eggs.length === eggs0 + 1, `第 7 天送來一顆蛋（fx egg，存檔 eggs ${eggs0}→${raw().state.eggs.length}）`);
}

console.log("11 沒網路也開得起來");
{
  await fresh("test-dev-0011");
  net = false;
  let sc = null, r = null, err = null;
  try { ({ sc } = await nextWaiting()); r = playOut(sc.stirs.find((x) => x.status === "wait").uid, "bronze").r; } catch (e) { err = e; }
  ok(!err && sc && sc.wx.offline === true && sc.wx.source === "offline" && sc.wx.cat === "cloudy" && sc.wx.temp === 20 && r && r.done,
    `一份天氣都沒有：照開、照抽、照收（保守天氣 ${sc && sc.wx.cat} ${sc && sc.wx.temp}°C；${sc && sc.date} ${sc && sc.slot} 的一處 ${r && r.result}）`);
  net = true;
  await fresh("test-dev-0012");
  at("2026-12-08", 720);
  await G.look();
  const c = JSON.parse(LS().getItem(K.wx));
  c.at -= 3 * 3600e3; LS().setItem(K.wx, JSON.stringify(c));
  await reopen();
  net = false;
  const calls = wxCalls;
  const sc2 = await G.look();
  ok(sc2.wx.source === "stale" && sc2.wx.offline === false && wxCalls === calls + 1, `快取舊了、沒網路：用最後一份（${sc2.wx.source}，${sc2.wx.cat}）`);
  await G.look();
  ok(wxCalls === calls + 1, "抓不到以後 5 分鐘內不再試");
  net = true;
}

console.log("12 天氣接得對：筆數、日出日落、快取");
{
  await fresh("test-dev-0013");
  at("2026-12-08", 720);
  const calls = wxCalls;
  const sc = await G.look();
  ok(sc.wx.source === "live" && sc.wx.filled === 0 && sc.wx.rise === 388 && sc.wx.set === 1029, `抓到：72 個整點都有（補 ${sc.wx.filled}）、日出 ${sc.wx.rise}、日落 ${sc.wx.set}（daily 06:28／17:09）`);
  const H = WX.hourly, i = H.time.indexOf("2026-12-08T12:00");
  ok(sc.wx.code === H.weather_code[i] && sc.wx.temp === H.temperature_2m[i], `此刻 12:00：代碼 ${sc.wx.code}、${sc.wx.temp}°C 跟固定檔同一筆`);
  at("2026-12-08", 800);
  const sc2 = await G.look();
  ok(sc2.wx.source === "cache" && wxCalls === calls + 1, "一小時內再開：用快取、不重抓");
  at("2026-12-09", 720);
  const sc3 = await G.look();
  ok(sc3.wx.source === "live" && wxCalls === calls + 2, "換日：重抓");
}

console.log("13 私密模式（寫不進去）照玩");
{
  await fresh(null, { readOnly: true });
  let err = null, r = null;
  try {
    const { s } = await nextWaiting();
    r = playOut(s.uid, "bronze").r;
  } catch (e) { err = e; }
  ok(!err && r && r.done && G.status().saved === false && LS().m.size === 0, `照玩（${r && r.result}），只是不記（saved=${G.status().saved}，localStorage 空的）`);
}

console.log(`\n${pass} 過、${fail} 沒過`);
process.exit(fail ? 1 : 0);
