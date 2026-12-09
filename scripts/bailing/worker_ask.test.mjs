// 三、13 問博物學家：scripts/nest-worker.js 的 POST /{code}/bl-ask。假的 KV、假的報館網站、假的 Anthropic，不連網。
// 跑法：bun scripts/bailing/worker_ask.test.mjs
import { readFileSync } from "node:fs";

const here = new URL(".", import.meta.url);
const SPECIES = readFileSync(new URL("../../assets/bailing/species.json", here), "utf8");
const W = (await import("../nest-worker.js")).default;

let pass = 0, fail = 0;
const ok = (c, name) => { if (c) pass++; else { fail++; console.log("沒過：" + name); } };

const CODE = "NEST-AB23-CD45", ME = "ABCDEFGH";
function kv(init = {}) {
  const m = new Map(Object.entries(init));
  return { m, async get(k, t) { const v = m.get(k); return v == null ? null : t === "json" ? JSON.parse(v) : v; }, async put(k, v) { m.set(k, v); } };
}
const env0 = (o = {}) => ({ OWNER_YARDS: CODE, ANTHROPIC_API_KEY: "test-key", NEST: kv({ [CODE]: JSON.stringify({ members: { [ME]: {} } }) }), ...o });

// 假網路：只認報館網站的 species.json 與 Anthropic；別的主機一律記下來當錯
const hosts = [], sent = [];
let reply = { status: 200, body: { content: [{ type: "text", text: "這個問題問得好。" }], stop_reason: "end_turn" } };
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(String(url));
  hosts.push(u.host);
  if (u.pathname === "/assets/bailing/species.json") return new Response(SPECIES, { status: 200, headers: { "content-type": "application/json" } });
  if (u.host === "api.anthropic.com") { sent.push(JSON.parse(init.body)); return new Response(JSON.stringify(reply.body), { status: reply.status }); }
  throw new Error("連到不該連的地方：" + u.host);
};
const post = (env, body, code = CODE) => W.fetch(new Request(`https://w.example/${code}/bl-ask`, { method: "POST", body: JSON.stringify(body) }), env);
const day = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);

{ // 1 正常問
  const env = env0();
  const r = await post(env, { member: ME, id: "fuenfton1", q: "牠為什麼只會一個音？", where: "晴天或陰天的晨、晝，在窗簷或溫室林緣；一年四季都有。" });
  const j = await r.json();
  ok(r.status === 200 && j.a === "這個問題問得好。", "1 正常問回 {a}");
  const req = sent.at(-1), sys = req.system.map((x) => x.text).join("\n");
  ok(sys.includes("阿姆澤爾博士") && sys.includes("推想"), "1 系統提示詞是博士的口氣、准推想要講明");
  ok(sys.includes("五音雛雀") && sys.includes("Pentaphonus monotonus") && sys.includes("魔笛"), "1 只帶這一種的資料（名字、學名、出處）");
  ok(!sys.includes("五音雀") && !sys.includes("fuenfton2") && !/chance|drawnBy/.test(sys), "1 不帶下一階與機率");
  ok(!sys.includes("灰喉小鶯"), "1 不帶別種");
  ok(sys.includes("出沒：晴天或陰天的晨、晝，在窗簷或溫室林緣") && !/eaves|edge|"habitat"/.test(sys), "1 出沒照頁面那一行、不送代碼");
  ok(req.messages[0].content === "牠為什麼只會一個音？", "1 問題原樣送出");
  ok(req.model === "claude-opus-5-5", "1 跟問這篇同一個模型");
  ok(env.NEST.m.get(`ask:${CODE}:${day}`) === "1", "1 記在問這篇同一個每日計數");
}
{ // 2 跟問這篇合計 40 題
  const env = env0(); await env.NEST.put(`ask:${CODE}:${day}`, "40");
  const n = sent.length, r = await post(env, { member: ME, id: "fuenfton1", q: "?" });
  ok(r.status === 429 && sent.length === n, "2 已經 40 題：429、不叫 API");
}
{ // 3 擋掉的
  ok((await post(env0({ OWNER_YARDS: "NEST-ZZZZ-ZZZZ" }), { member: ME, id: "fuenfton1", q: "?" })).status === 403, "3 不是社長的後院：403");
  ok((await post(env0({ ANTHROPIC_API_KEY: "" }), { member: ME, id: "fuenfton1", q: "?" })).status === 503, "3 沒有金鑰：503");
  ok((await post(env0(), { member: "ZZZZZZZZ", id: "fuenfton1", q: "?" })).status === 403, "3 不是院子的人：403");
  ok((await post(env0(), { member: ME, id: "../x", q: "?" })).status === 400, "3 怪 id：400");
  ok((await post(env0(), { member: ME, id: "fuenfton1", q: "" })).status === 400, "3 空問題：400");
  ok((await post(env0(), { member: ME, id: "fuenfton1", q: "字".repeat(301) })).status === 400, "3 太長：400");
  ok((await post(env0(), { member: ME, id: "nosuch1", q: "?" })).status === 404, "3 沒有這一種：404");
  const g = await W.fetch(new Request(`https://w.example/${CODE}/bl-ask`), env0());
  ok(g.status === 405, "3 GET：405");
}
{ // 4 API 出事
  reply = { status: 529, body: {} };
  ok((await (await post(env0(), { member: ME, id: "fuenfton1", q: "?" })).json()).error === "busy", "4 忙：busy");
  reply = { status: 400, body: { error: { message: "Your credit balance is too low" } } };
  ok((await (await post(env0(), { member: ME, id: "fuenfton1", q: "?" })).json()).error === "out of credit", "4 額度用完");
  reply = { status: 200, body: { content: [], stop_reason: "refusal" } };
  const j = await (await post(env0(), { member: ME, id: "fuenfton1", q: "?" })).json();
  ok(typeof j.a === "string" && j.a.length > 0, "4 拒答也回一句");
  reply = { status: 200, body: { content: [{ type: "text", text: "長".repeat(3000) }], stop_reason: "end_turn" } };
  ok((await (await post(env0(), { member: ME, id: "fuenfton1", q: "?" })).json()).a.length === 1000, "4 太長截在 1000 字");
}
{ // 4b 特別時段用種類表的中文；出沒太長截掉、換行拿掉
  await post(env0(), { member: ME, id: "schwan", q: "?", where: "甲\n乙" + "長".repeat(300) });
  const sys = sent.at(-1).system.map((x) => x.text).join("\n");
  ok(sys.includes("只在這種時候現身：滿月前後") && !sys.includes("fullMoon"), "4b 特別時段寫中文");
  const line = sys.split("\n").find((l) => l.startsWith("出沒："));
  ok(line && line.length <= 3 + 120 && line.includes("甲 乙"), "4b 出沒截在 120 字、換行拿掉");
}
{ // 5 每一種都組得出資料、都不漏下一階
  const D = JSON.parse(SPECIES), byId = Object.fromEntries(D.species.map((s) => [s.id, s]));
  let bad = 0;
  reply = { status: 200, body: { content: [{ type: "text", text: "好。" }], stop_reason: "end_turn" } };
  for (const sp of D.species) {
    const r = await post(env0(), { member: ME, id: sp.id, q: "?" });
    const sys = sent.at(-1).system.map((x) => x.text).join("\n");
    const next = sp.evolve && byId[sp.evolve.to];
    if (r.status !== 200 || !sys.includes(sp.zh) || (next && sys.includes(next.zh) && !sp.zh.includes(next.zh) && !(sp.source || "").includes(next.zh) && !(sp.look || "").includes(next.zh))) bad++;
  }
  ok(bad === 0, `5 ${D.species.length} 種都問得到、不漏下一階名字（壞 ${bad}）`);
}
ok(hosts.every((h) => h === "api.anthropic.com" || h === "wiener-morgen-private.duckdns.org"), "6 只連報館網站與 Anthropic");

console.log(`${pass} 過、${fail} 沒過`);
if (fail) process.exit(1);
