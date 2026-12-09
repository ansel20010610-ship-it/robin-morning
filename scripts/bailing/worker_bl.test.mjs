// 百靈誌火漆信的 Worker 路由（三、13）：bun scripts/bailing/worker_bl.test.mjs
// 假 KV（記到期秒數）；不連網、不上線。照晚安提醒包 tests/worker_test.mjs 的寫法。
const mod = (await import(new URL("../nest-worker.js", import.meta.url).href)).default;
const kv = new Map(), ttl = new Map(); let writes = 0;
const env = { NEST: {
  async get(k, t) { const v = kv.get(k); return v === undefined ? null : t === "json" ? JSON.parse(v) : v; },
  async put(k, v, o) { writes++; kv.set(k, v); ttl.set(k, o?.expirationTtl ?? null); },
  async delete(k) { kv.delete(k); } } };
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("沒過", m); } };
const req = (method, path, body) => mod.fetch(new Request("https://w.example" + path, { method, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body), headers: { "Content-Type": "text/plain" } }), env);
const SHINY = { id: "nacht1", shiny: "gold", size: "palm", form: null, temper: "愛在屋簷下打盹", name: "小金", date: "2026-12-09", hm: "21:14", wx: "clear", temp: 17.2, gd: "2026-12-09", uid: "i7", extra: "丟掉" };

// 封
let r = await req("POST", "/bl/seal", { k: "egg", it: { n: 3 }, from: "  阿德  " }); let j = await r.json();
ok(r.status === 200 && /^[A-Z2-9]{10}$/.test(j.id), "封蛋 " + JSON.stringify(j));
const egg = j.id, L0 = JSON.parse(kv.get("bl:L:" + egg));
ok(L0.k === "egg" && L0.it.n === 3 && L0.from === "阿德" && L0.open === null, "蛋信的內容");
ok(ttl.get("bl:L:" + egg) === 365 * 86400, "信留一年");
r = await req("POST", "/bl/seal", { k: "shiny", it: SHINY, from: "社長" }); j = await r.json();
const sh = j.id, L1 = JSON.parse(kv.get("bl:L:" + sh));
ok(r.status === 200 && L1.it.name === "小金" && L1.it.size === "palm" && !("uid" in L1.it) && !("extra" in L1.it), "異色信只留該留的欄位");
ok(kv.get("bl:cap:" + new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10)) === "2", "今天封了兩封");

// 封不進去的
for (const [b, m] of [
  [{ k: "egg", it: { n: -1 }, from: "甲" }, "蛋 n 負的"],
  [{ k: "egg", it: { n: 1.5 }, from: "甲" }, "蛋 n 不是整數"],
  [{ k: "cat", it: { n: 1 }, from: "甲" }, "不認得的種類"],
  [{ k: "egg", it: { n: 1 }, from: "   " }, "沒寫名字"],
  [{ k: "egg", it: { n: 1 } }, "沒有 from"],
  [{ k: "shiny", it: { ...SHINY, shiny: "red" }, from: "甲" }, "異色鍵不對"],
  [{ k: "shiny", it: { ...SHINY, id: "Bad Id" }, from: "甲" }, "id 不對"],
  [{ k: "shiny", it: { ...SHINY, name: "一二三四五六七八九十一二三" }, from: "甲" }, "名字太長"],
  [{ k: "shiny", it: { ...SHINY, date: "昨天" }, from: "甲" }, "日期不對"],
  [{ k: "shiny", it: { ...SHINY, temp: 999 }, from: "甲" }, "氣溫不合理"],
]) { r = await req("POST", "/bl/seal", b); ok(r.status === 400, m + " → " + r.status); }
r = await req("POST", "/bl/seal", "{bad"); ok(r.status === 400, "壞 json");
r = await req("GET", "/bl/seal"); ok(r.status === 405, "封只收 POST");
r = await req("POST", "/bl/seal", { k: "egg", it: { n: 0 }, from: "一二三四五六七八九十一二三四" }); j = await r.json();
ok(JSON.parse(kv.get("bl:L:" + j.id)).from === "一二三四五六七八九十一二", "名字截到 12 字");

// 看信封
r = await req("GET", "/bl/" + sh); j = await r.json();
ok(r.status === 200 && j.k === "shiny" && j.from === "社長" && j.opened === false && j.it.id === "nacht1", "看信封");
r = await req("GET", "/bl/AAAAAAAAAA"); ok(r.status === 404, "沒有這封");
r = await req("GET", "/bl/abc"); ok(r.status === 400, "id 格式不對");
r = await req("GET", "/bl/" + sh + "/x"); ok(r.status === 404, "不認得的子路徑");

// 拆
r = await req("POST", "/bl/" + sh + "/open"); j = await r.json();
ok(r.status === 200 && j.it.name === "小金" && j.from === "社長", "拆開拿到內容");
const after = JSON.parse(kv.get("bl:L:" + sh));
ok(after.open && ttl.get("bl:L:" + sh) > 364 * 86400 && ttl.get("bl:L:" + sh) <= 365 * 86400, "拆了照原本到期日");
r = await req("POST", "/bl/" + sh + "/open"); j = await r.json();
ok(r.status === 409 && j.opened === true && j.at === after.open, "第二次拆 409");
r = await req("GET", "/bl/" + sh); j = await r.json(); ok(j.opened === true, "信封上看得出拆過了");
r = await req("GET", "/bl/" + sh + "/open"); ok(r.status === 405, "拆只收 POST");
ok(!JSON.stringify([...kv.values()]).match(/device|ip|member/i), "不存裝置與誰拆的");

// 一天的上限
const day = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
kv.set("bl:cap:" + day, "100");
r = await req("POST", "/bl/seal", { k: "egg", it: { n: 0 }, from: "甲" }); ok(r.status === 429, "一天 100 封以後 429");

// 原本的路不受影響
r = await req("GET", "/gnh?n=bad&h=0123456789abcdef"); ok(r.status === 400, "gnh 照舊");
r = await req("GET", "/NEST-ABCD-EFGH"); ok(r.status === 404, "後院唯讀照舊");
r = await req("OPTIONS", "/bl/seal"); ok(r.status === 204, "OPTIONS");
r = await req("GET", "/bl/" + egg); ok(r.headers.get("Access-Control-Allow-Origin") === "*", "CORS");

console.log(`${pass} 過、${fail} 沒過`);
if (fail) process.exit(1);
