// 每日開局的走法檢查：用手機上同一套棋規（assets/games.js LESSON_ENGINE）從初始局面重下 assets/openings-data.js 的每一條線，
// 每一步都要合法，寫在旁邊的 SAN 要跟真的走法對得上（含 x、+、#、易位）。標了 ! 或 ? 的不算進比對。
// 主線的想法標記（main.ideas）：一步一格、1 起算、最多 2 個不重複、只有這個開局那一方的步可以標。
// bun scripts/check_openings.js            全部檢查，有錯就以 1 結束
// bun scripts/check_openings.js show 1     第 1 天每一步的 SAN 與最後局面的 FEN
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const { LESSON_ENGINE: E } = await import("../assets/games.js");
const DATA = process.env.DATA ? (await import("node:path")).resolve(process.env.DATA) : new URL("../assets/openings-data.js", import.meta.url).pathname;
const { default: OPENINGS } = await import(DATA);
const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const L = { n: "N", b: "B", r: "R", q: "Q", k: "K" };
function san(P, m) {
  const p = P.b[m[0]], t = p.toLowerCase(), to = E.sqName(m[1]), N = E.play(P, m);
  const tail = E.inCheck(N) ? (E.legal(N).length ? "+" : "#") : "";
  if (t === "k" && Math.abs(m[1] - m[0]) === 2) return (m[1] > m[0] ? "O-O" : "O-O-O") + tail;
  const cap = P.b[m[1]] !== "." || (t === "p" && m[1] === P.ep);
  if (t === "p") return `${cap ? E.sqName(m[0])[0] + "x" : ""}${to}${m[1] < 8 || m[1] > 55 ? "=" + (m[2] || "q").toUpperCase() : ""}${tail}`;
  const rivals = E.legal(P).filter((x) => x[1] === m[1] && x[0] !== m[0] && P.b[x[0]] === p);
  const from = E.sqName(m[0]);
  const dis = !rivals.length ? "" : rivals.every((x) => E.sqName(x[0])[0] !== from[0]) ? from[0] : rivals.every((x) => E.sqName(x[0])[1] !== from[1]) ? from[1] : from;
  return `${L[t]}${dis}${cap ? "x" : ""}${to}${tail}`;
}
// 重下一條線：line 是 [[uci, san?], …] 或只有 uci 的陣列；回傳 { P, errs, sans }
function replay(line, P = E.fromFen(START), label = "") {
  const errs = [], sans = [];
  for (const [j, it] of line.entries()) {
    const u = Array.isArray(it) ? it[0] : it, want = Array.isArray(it) ? it[1] : null;
    const m = E.legal(P).find((x) => E.uci(x) === u);
    if (!m) { errs.push(`${label} 第 ${j + 1} 步 ${u} 不合法`); break; }
    const s = san(P, m); sans.push(s);
    if (want && want.replace(/[!?]+$/, "") !== s) errs.push(`${label} 第 ${j + 1} 步寫 ${want}，實際是 ${s}`);
    P = E.play(P, m);
  }
  return { P, errs, sans };
}
const toFen = (P) => { let s = ""; for (let r = 0; r < 8; r++) { let e = 0; for (let f = 0; f < 8; f++) { const c = P.b[r * 8 + f]; if (c === ".") e++; else { if (e) s += e; e = 0; s += c; } } if (e) s += e; if (r < 7) s += "/"; } return `${s} ${P.turn}`; };
const [cmd, arg] = process.argv.slice(2);
let bad = 0;
for (const o of OPENINGS) {
  if (cmd === "show" && o.n !== Number(arg)) continue;
  const errs = [];
  const main = replay(o.main.moves, undefined, `第 ${o.n} 天 主線`); errs.push(...main.errs);
  if (!(o.card.at >= 1 && o.card.at <= o.main.moves.length)) errs.push(`第 ${o.n} 天 小卡停在第 ${o.card.at} 步，主線只有 ${o.main.moves.length} 步`);
  if (o.main.moves.some((m) => !m[2])) errs.push(`第 ${o.n} 天 主線有一步沒有白話`);
  const I = o.main.ideas;
  if (!Array.isArray(I) || I.length !== o.main.moves.length) errs.push(`第 ${o.n} 天 主線的想法標記有 ${Array.isArray(I) ? I.length : 0} 格，主線 ${o.main.moves.length} 步`);
  else I.forEach((x, i) => {
    if (!Array.isArray(x) || x.length > 2 || new Set(x).size !== x.length || x.some((k) => !Number.isInteger(k) || k < 1 || k > o.idea.points.length)) errs.push(`第 ${o.n} 天 主線第 ${i + 1} 步的想法標記 ${JSON.stringify(x)} 不對`);
    else if ((i % 2 ? "b" : "w") !== o.side && x.length) errs.push(`第 ${o.n} 天 主線第 ${i + 1} 步是對方的步，不標想法`);
  });
  const card = replay(o.main.moves.slice(0, o.card.at));
  for (const r of o.idea.replies) errs.push(...replay(r.at, undefined, `第 ${o.n} 天 回應 ${r.name}`).errs);
  const pre = replay(o.trap.from, undefined, `第 ${o.n} 天 陷阱起點`); errs.push(...pre.errs);
  const trap = replay(o.trap.moves, pre.P, `第 ${o.n} 天 陷阱`); errs.push(...trap.errs);
  bad += errs.length;
  console.log(errs.length ? errs.join("\n") : `第 ${o.n} 天 ${o.zh}：主線 ${o.main.moves.length} 步、兩種回應、陷阱 ${o.trap.moves.length} 步，全部合法，SAN 都對得上`);
  if (cmd === "show") {
    console.log(`主線：${main.sans.map((s, i) => (i % 2 ? s : `${i / 2 + 1}.${s}`)).join(" ")}\n  最後局面：${toFen(main.P)}\n小卡局面：${toFen(card.P)}`);
    console.log(`陷阱：${[...pre.sans, ...trap.sans].map((s, i) => (i % 2 ? s : `${i / 2 + 1}.${s}`)).join(" ")}\n  最後局面：${toFen(trap.P)}${E.inCheck(trap.P) ? "（將軍中）" : ""}`);
  }
}
process.exit(bad ? 1 : 0);
