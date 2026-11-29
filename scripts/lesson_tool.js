// A reading aid for whoever writes or checks a 每日一課 lesson: the boards drawn as text, where every man stands, the answer in words, and small
// questions about a position (who attacks a square, the legal moves). The positions come from scripts/pick_lessons.js; nobody types a move.
// bun scripts/lesson_tool.js show <picks.json> <n>            the lesson's seven boards (its own, two practice, four review)
// bun scripts/lesson_tool.js attacks "<fen>" <square>         who attacks that square, and what the man on it attacks
// bun scripts/lesson_tool.js moves "<fen>"                    every legal move, in words, marked 將軍／將死
// bun scripts/lesson_tool.js play "<fen>" <uci> [<uci>…]      the board after those moves
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
import { readFileSync } from "node:fs";
const { LESSON_ENGINE: E } = await import("../assets/games.js");
const NAME = { k: "王", q: "后", r: "車", b: "象", n: "馬", p: "兵" }, ZHC = (c) => (c === "w" ? "白" : "黑");
const SQ = (s) => "abcdefgh"[s & 7] + (8 - (s >> 3)), unSq = (u) => (8 - Number(u[1])) * 8 + u.charCodeAt(0) - 97;
const side = (p) => (p === "." ? null : p === p.toUpperCase() ? "w" : "b");
// fromFen in the app may not read the en-passant square yet: read it here.
function pos(fen) { const P = E.fromFen(fen), f = fen.split(" ")[3]; if (f && f !== "-") P.ep = unSq(f); return P; }
const KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]], KG = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
function attacksFrom(b, s) {
  const p = b[s], t = p.toLowerCase(), f = s & 7, r = s >> 3, out = [], on = (x, y) => x >= 0 && y >= 0 && x < 8 && y < 8;
  if (t === "p") { const d = side(p) === "w" ? -1 : 1; for (const dx of [-1, 1]) if (on(f + dx, r + d)) out.push((r + d) * 8 + f + dx); }
  else if (t === "n" || t === "k") for (const [dx, dy] of t === "n" ? KN : KG) { if (on(f + dx, r + dy)) out.push((r + dy) * 8 + f + dx); }
  else for (const [dx, dy] of t === "r" ? KG.slice(0, 4) : t === "b" ? KG.slice(4) : KG) for (let k = 1; on(f + dx * k, r + dy * k); k++) { const q = (r + dy * k) * 8 + f + dx * k; out.push(q); if (b[q] !== ".") break; }
  return out;
}
const attackers = (b, sq, by) => b.map((p, s) => (side(p) === by && attacksFrom(b, s).includes(sq) ? s : -1)).filter((s) => s >= 0);
const man = (b, s) => `${ZHC(side(b[s]))}${NAME[b[s].toLowerCase()]} ${SQ(s)}`;
function board(P) {
  const rows = []; for (let y = 0; y < 8; y++) rows.push(`${8 - y} ${P.b.slice(y * 8, y * 8 + 8).map((p) => (p === "." ? ((y + (rows.length)) % 2 ? "·" : "·") : p)).join(" ")}`);
  rows.push("  a b c d e f g h"); return rows.join("\n");
}
function men(P) {
  return ["w", "b"].map((c) => `${ZHC(c)}：${["k", "q", "r", "b", "n", "p"].map((t) => { const ss = P.b.map((p, s) => (side(p) === c && p.toLowerCase() === t ? SQ(s) : null)).filter(Boolean); return ss.length ? `${NAME[t]} ${ss.join("、")}` : ""; }).filter(Boolean).join("；")}`).join("\n");
}
function word(P, m) {
  const p = P.b[m[0]], t = p.toLowerCase(), cap = P.b[m[1]] !== "." ? P.b[m[1]].toLowerCase() : t === "p" && m[1] === P.ep ? "p" : null, N = E.play(P, m);
  const castle = t === "k" && Math.abs(m[1] - m[0]) === 2, promo = t === "p" && (m[1] < 8 || m[1] > 55), ep = t === "p" && m[1] === P.ep && P.b[m[1]] === ".";
  const mate = E.inCheck(N) && !E.legal(N).length, chk = E.inCheck(N), checkers = chk ? attackers(N.b, N.b.indexOf(N.turn === "w" ? "K" : "k"), P.turn) : [];
  const how = checkers.length >= 2 ? "雙將" : checkers.length && !checkers.includes(m[1]) ? "閃將" : "將軍";
  return `${ZHC(P.turn)}${castle ? `王車易位（王從 ${SQ(m[0])} 到 ${SQ(m[1])}）` : `${NAME[t]}從 ${SQ(m[0])} ${cap ? `吃掉 ${SQ(ep ? m[1] + (P.turn === "w" ? 8 : -8) : m[1])} 的${NAME[cap]}${ep ? "（吃過路兵，落在 " + SQ(m[1]) + "）" : ""}` : `走到 ${SQ(m[1])}`}`}${promo ? "，升變成后" : ""}${mate ? `，將死${how !== "將軍" ? `（${how}）` : ""}` : chk ? `，${how}` : ""}`;
}
const find = (P, u) => E.legal(P).find((x) => E.uci(x) === u);
function answer(q) {
  const P = pos(q.fen);
  if (q.mate) return `一步將死的走法（任何一步都算對）：${E.legal(P).filter((m) => { const n = E.play(P, m); return E.inCheck(n) && !E.legal(n).length; }).map((m) => word(P, m)).join("；")}`;
  let Q = P; const out = [];
  for (const [j, u] of q.line.entries()) { const m = find(Q, u); out.push(`${j % 2 ? "　對方：" : `第 ${j / 2 + 1} 步：`}${word(Q, m)}`); Q = E.play(Q, m); }
  return out.join("\n");
}
function show(q, label) {
  const P = pos(q.fen);
  return `### ${label}${q.id ? `（Lichess ${q.id}${q.rating ? `，難度 ${q.rating}` : ""}）` : ""}\n輪到：${ZHC(P.turn)}（解題的一方）　題目：${q.goal}${q.themes ? `　Lichess 標籤：${q.themes.join(" ")}` : ""}\nFEN：${q.fen}\n\`\`\`\n${board(P)}\n\`\`\`\n${men(P)}\n${P.turn === "w" ? "" : "（手機上輪到黑時棋盤會翻過來，黑在下方）\n"}解答：\n${answer(q)}\n`;
}
const [cmd, ...a] = process.argv.slice(2);
if (cmd === "show") {
  const L = JSON.parse(readFileSync(a[0], "utf8")).find((x) => x.n === Number(a[1]));
  const own = L.own || L.keptOwn;
  console.log(`# 第 ${L.n} 課　${L.title}（${L.stage}）\n要教的：${L.note}\n\n${own ? show(own, "課本身的局面（課文、提示 hint、完成 done 都講這一盤）") : "（這一課的局面沿用 11-28 寫好的）"}\n${L.practice.map((q, i) => show(q, `練習 ${i + 1}（提示 tip 要對它也成立）`)).join("\n")}\n${L.review.map((q, i) => show(q, `複習 ${i + 1}（提示 tip 要對它也成立）`)).join("\n")}`);
} else if (cmd === "attacks") {
  const P = pos(a[0]), s = unSq(a[1]);
  console.log(`${a[1]} 上：${P.b[s] === "." ? "空" : man(P.b, s)}\n白方攻擊這一格的：${attackers(P.b, s, "w").map((x) => man(P.b, x)).join("、") || "沒有"}\n黑方攻擊這一格的：${attackers(P.b, s, "b").map((x) => man(P.b, x)).join("、") || "沒有"}${P.b[s] !== "." ? `\n這個子打得到：${attacksFrom(P.b, s).map((x) => (P.b[x] === "." ? SQ(x) : `${SQ(x)}（${man(P.b, x)}）`)).join("、")}` : ""}`);
} else if (cmd === "moves") {
  const P = pos(a[0]); console.log(E.legal(P).map((m) => word(P, m)).join("\n"));
} else if (cmd === "play") {
  let P = pos(a[0]); for (const u of a.slice(1)) { const m = find(P, u); if (!m) { console.log(`${u} 不合法`); process.exit(1); } console.log(word(P, m)); P = E.play(P, m); }
  console.log(`\n${board(P)}\n${men(P)}\n輪到：${ZHC(P.turn)}${E.inCheck(P) ? (E.legal(P).length ? "（被將軍）" : "（被將死）") : ""}`);
} else console.log("用法見檔頭");
