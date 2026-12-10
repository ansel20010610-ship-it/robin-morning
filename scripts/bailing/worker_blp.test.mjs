// 三、13 稀有現身推播：scripts/nest-worker.js 的 /blp（手機登記推播時刻、接力問這一格、push.py 問哪幾台）。假的 KV，不連網。
// 跑法：bun scripts/bailing/worker_blp.test.mjs
const W = (await import("../nest-worker.js")).default;

let pass = 0, fail = 0;
const ok = (c, name) => { if (c) pass++; else { fail++; console.log("沒過：" + name); } };
function kv() {
  const m = new Map(); let puts = 0;
  return { m, get puts() { return puts; }, async get(k, t) { const v = m.get(k); return v == null ? null : t === "json" ? JSON.parse(v) : v; }, async put(k, v) { puts++; m.set(k, v); }, async delete(k) { m.delete(k); } };
}
globalThis.fetch = async (u) => { throw new Error("不該連網：" + u); };
const env = { NEST: kv() };
const day = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
const H1 = "0123456789abcdef", H2 = "fedcba9876543210";
const post = (body) => W.fetch(new Request("https://w.example/blp", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }), env);
const get = async (q) => { const r = await W.fetch(new Request("https://w.example/blp?" + q), env); return { s: r.status, j: await r.json() }; };

ok((await post({ h: H1, d: day, at: [{ m: "1330", l: 0 }, { m: "1900", l: 1 }] })).status === 200, "1 登記兩格");
ok((await post({ h: H2, d: day, at: [{ m: "1330", l: 0 }] })).status === 200, "1 另一台登記一格");
ok((await get(`d=${day}&m=1330`)).j.any === true, "2 接力問 13:30：有人要");
ok((await get(`d=${day}&m=1400`)).j.any === false, "2 接力問 14:00：沒人要");
{ const { j } = await get(`d=${day}&m=1900&h=${H1},${H2}`); ok(JSON.stringify(j.due) === JSON.stringify([{ h: H1, l: 1 }]), "3 19:00 只有第一台、是傳說"); }
{ const { j } = await get(`d=${day}&m=1330&h=${H1},${H2}`); ok(j.due.length === 2 && j.due.every((x) => x.l === 0), "3 13:30 兩台都要、稀有"); }
const before = env.NEST.puts;
await post({ h: H1, d: day, at: [{ m: "1900", l: 1 }, { m: "1330", l: 0 }] });
ok(env.NEST.puts === before, "4 一樣的內容（順序不同）不再寫 KV");
await post({ h: H1, d: day, at: [{ m: "1900", l: 1 }] }); // 13:30 那個時辰自己開過了
{ const { j } = await get(`d=${day}&m=1330&h=${H1},${H2}`); ok(JSON.stringify(j.due) === JSON.stringify([{ h: H2, l: 0 }]), "5 開過那個時辰：重新登記後不再列"); }
await post({ h: H2, d: day, at: [] });
{ const { j } = await get(`d=${day}&m=1330&h=${H2}`); ok(j.due.length === 0, "5 登記空的：取消"); }
for (const [b, why] of [[{ h: "XYZ", d: day, at: [] }, "壞的裝置"], [{ h: H1, d: "2020-01-01", at: [] }, "太舊的日期"], [{ h: H1, d: day, at: [{ m: "1315" }] }, "不是整點半點"],
  [{ h: H1, d: day, at: [{ m: "2400" }] }, "24:00"], [{ h: H1, d: day, at: [1, 2, 3, 4, 5].map(() => ({ m: "1000" })) }, "超過四格"], ["{bad", "壞 JSON"]]) {
  ok((await post(b)).status === 400, "6 擋下 " + why);
}
ok((await get(`d=${day}&m=13:30`)).s === 400 && (await get(`d=${day}&m=1330&h=bad`)).s === 400, "6 GET 壞參數 400");
ok([...env.NEST.m.keys()].every((k) => /^blp:[0-9a-f]{16}$|^blpi:\d{4}-\d\d-\d\d$/.test(k)), "7 KV 只有 blp:<裝置> 與 blpi:<日期>，不存種名");
console.log(`${pass} 過、${fail} 沒過`);
process.exit(fail ? 1 : 0);
