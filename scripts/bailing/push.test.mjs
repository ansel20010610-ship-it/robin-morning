// 稀有現身推播（三、13，2026-12-10，編輯部自訂）：game.js pushPlan 與釘子的單元測。跑法：bun scripts/bailing/push.test.mjs（全過 exit 0）
// 假 localStorage／fetch／window 照 game.test.mjs（天氣用固定檔 fixtures/wx_2026-12-08.json）。很多支裝置各跑一次，
// 驗：沒玩過的不算；登記的時辰沒打開過、時刻在 07:00–23:30 的整點半點；偷看不動存檔（釘子以外）；
// 推了之後在那個時辰打開（推的那一刻、更晚、更早、天氣改了）一定遇到推的那一隻；釘子＝不釘時在推的那一刻真的打開會抽到的。
import { readFileSync } from "node:fs";

const here = decodeURIComponent(new URL(".", import.meta.url).pathname);
const SPECIES = readFileSync(here + "../../assets/bailing/species.json", "utf8");
const WX = JSON.parse(readFileSync(here + "fixtures/wx_2026-12-08.json", "utf8"));

class FakeLS {
  constructor() { this.m = new Map(); }
  get length() { return this.m.size; }
  key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}
globalThis.window = {};
globalThis.localStorage = new FakeLS();
globalThis.fetch = async (url) => {
  const u = String(url);
  if (u.endsWith("/species.json")) return { ok: true, status: 200, json: async () => JSON.parse(SPECIES) };
  if (/\/content\/issues\/\d{4}-\d{2}-\d{2}\/music\.json$/.test(u)) return { ok: false, status: 404, json: async () => ({}) };
  if (u.startsWith("https://api.open-meteo.com/")) return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(WX)) };
  throw new Error("沒想到的 fetch " + u);
};

const G = await import("../../assets/bailing/game.js");
const E = await import("../../assets/bailing/world.js");
const K = G.KEYS;

let fail = 0, pass = 0;
function ok(cond, msg) { if (cond) { pass++; console.log("  ✓ " + msg); } else { fail++; console.log("  ✗ " + msg); } }
const LS = () => globalThis.localStorage;
const at = (date, minutes) => { window.__blNow = { date, minutes }; };
const clearOv = () => { for (const k of ["__blNow", "__blWx", "__blForce", "__blMoon", "__blMusic", "__blMig"]) delete window[k]; };
const raw = () => JSON.parse(LS().getItem(K.save));
const DATE = "2026-12-08";
const toMin = (m) => +m.slice(0, 2) * 60 + +m.slice(2);
const sig = (x) => JSON.stringify([x.key, x.id, x.tier, x.legend, x.shiny, x.size, x.form, x.habitat, x.temper]);

async function device(id, ls = new FakeLS()) {
  clearOv();
  globalThis.localStorage = ls;
  LS().setItem(K.device, id);
  G.reload();
  await G.ready();
}
const snapshot = () => { const s = raw(); delete s.pins; delete s.at; return JSON.stringify(s); };
const cloneLS = () => { const n = new FakeLS(); for (const [k, v] of LS().m) n.m.set(k, v); return n; };

console.log("1. 沒玩過（沒有存檔）不算、不建存檔");
await device("push-none");
at(DATE, 450);
ok((await G.pushPlan()) === null && LS().getItem(K.save) === null, "pushPlan 回 null，也沒寫存檔");

console.log("2. 很多支手機：07:30 開過觀測鏡，再登記今天其餘時辰");
let planned = 0, slotsPlanned = 0, legends = 0, lie = 0, mismatch = 0, laterLie = 0, earlyLie = 0, wxLie = 0, badTick = 0, touched = 0, openedListed = 0;
const N = 400;
for (let k = 0; k < N; k++) {
  const id = `push-dev-${k}`;
  await device(id);
  at(DATE, 450);
  await G.look(); // 晨開過
  const before = snapshot();
  const p = await G.pushPlan();
  if (snapshot() !== before) touched++;
  if (!p || !p.at.length) continue;
  planned++;
  const pins = raw().pins;
  for (const a of p.at) {
    slotsPlanned++;
    if (a.legend) legends++;
    const t = toMin(a.m);
    if (t < 420 || t > 1410 || t % 30 !== 0) badTick++;
    if (a.slot === "dawn") openedListed++;
    const want = pins.slots[a.slot].recs;
    const base = cloneLS();
    const hit = async (ls, minutes, wx) => {
      await device(id, ls);
      at(DATE, minutes);
      if (wx) window.__blWx = wx;
      const sc = await G.look();
      if (sc.slot !== a.slot) return null; // 已經不在那個時辰：不算
      return want.every((w) => sc.stirs.some((s) => s.id === w.id && s.key === w.key));
    };
    // 甲：推的那一刻打開
    if ((await hit(copyLS(base), t)) !== true) lie++;
    // 乙：晚 20 分鐘才開（還在同一個時辰才算）
    if ((await hit(copyLS(base), t + 20)) === false) laterLie++;
    // 乙之二：推之前 20 分鐘就自己開了（同一個時辰才算）
    if ((await hit(copyLS(base), t - 20)) === false) earlyLie++;
    // 丙：推的那一刻、天氣整個改了（晴↔雨）
    if ((await hit(copyLS(base), t, want.some((w) => w.ctx && (w.ctx.cat === "rain" || w.ctx.cat === "storm")) ? "clear" : "rain")) !== true) wxLie++;
    // 丁：釘子＝不釘時在推的那一刻真的打開抽到的（偷看跟真的一樣）
    const bare = copyLS(base);
    const s0 = JSON.parse(bare.getItem(K.save)); delete s0.pins; bare.setItem(K.save, JSON.stringify(s0));
    await device(id, bare);
    at(DATE, t);
    await G.look();
    for (const w of want) { const s = raw().slots[`${DATE}|${a.slot}`].stirs.find((x) => x.key === w.key); if (!s || sig(s) !== sig(w)) mismatch++; }
  }
}
function copyLS(src) { const n = new FakeLS(); for (const [k, v] of src.m) n.m.set(k, v); return n; }
console.log(`   ${N} 支：${planned} 支有登記、共 ${slotsPlanned} 個時辰（傳說 ${legends}）`);
ok(planned > 0, "至少有幾支手機今天有可推的稀有（不然下面等於沒驗）");
ok(touched === 0, "偷看不動存檔（釘子以外逐字相同）");
ok(badTick === 0, "推的時刻都在 07:00–23:30 的整點半點");
ok(openedListed === 0, "已經打開過的時辰（晨）不登記");
ok(lie === 0, `推的那一刻打開，一定遇到推的那一隻（${lie} 次不是）`);
ok(laterLie === 0, `晚 20 分鐘才開也一樣（${laterLie} 次不是）`);
ok(earlyLie === 0, `推之前 20 分鐘就自己開了也一樣（${earlyLie} 次不是）`);
ok(wxLie === 0, `天氣改了也一樣（${wxLie} 次不是）`);
ok(mismatch === 0, `釘子跟「不釘、推的那一刻真的打開」抽到的一模一樣（${mismatch} 處不同）`);

console.log("3. 自己先打開那個時辰：下次登記就不列；舊釘子照留");
{
  let found = null;
  for (let k = 0; k < N && !found; k++) {
    const id = `push-dev-${k}`;
    await device(id);
    at(DATE, 450);
    await G.look();
    const p = await G.pushPlan();
    if (p && p.at.length) found = { id, a: p.at[0], ls: cloneLS() };
  }
  if (!found) ok(false, "找不到有登記的手機");
  else {
    await device(found.id, found.ls);
    at(DATE, toMin(found.a.m) - 10); // 推之前十分鐘就自己開了（推播那一格前一刻）
    const sc = await G.look();
    if (sc.slot !== found.a.slot) { at(DATE, toMin(found.a.m)); await G.look(); }
    const p2 = await G.pushPlan();
    ok(!p2.at.some((x) => x.slot === found.a.slot), "那個時辰開過以後不再登記");
    ok(!!raw().pins.slots[found.a.slot], "開過的那個時辰，釘子還在（之後天氣一變多的那一處要用）");
  }
}

console.log("4. 過了 23:30 沒有可推的格");
{
  await device("push-dev-late");
  at(DATE, 450); await G.look();
  at(DATE, 1415);
  const p = await G.pushPlan();
  ok(p && p.at.length === 0, "23:35 登記：一格都沒有");
}

console.log(`\n${pass} 過、${fail} 沒過`);
process.exit(fail ? 1 : 0);
