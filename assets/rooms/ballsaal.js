// 棕櫚溫室 Palmenhaus（宮殿穿堂 10 號房，派工 10 的檔名 ballsaal；三、12，2026-12-09，編輯部自訂）。
// 三、6 蓋了房間；三、12 粗版曾讓生靈住在棲位上，社長 12-09 22:5x 改：溫室不住生靈（拿掉住客、作息、躲雨、溜出），
// 池邊點水池開圖鑑；23:2x 再說蛋、燈、銅章、族印也「搬進圖鑑」（原話在接力單「依據」；圖鑑那邊在 assets/bailing/book.js 的「溫室」紙與族印）。
// 兩站：ballsaal.axis（門檻，#/ballsaal）、ballsaal.pool（池邊，#/ballsaal/pool）。
// 這個模組只剩一件事：池邊站點池水 → 圖鑑（#/bailing/book；圖鑑的關閉鈕照 app.js 交的「從哪裡來」回到池邊）。
// 圖上不再疊東西（overlay 回空字串）；不載入 game.js。只動 transform 與 opacity；不用 filter、blend mode。

if (typeof document !== "undefined" && !document.querySelector('link[data-room="ballsaal"]')) {
  const l = document.createElement("link"); l.rel = "stylesheet"; l.href = new URL("./ballsaal.css", import.meta.url).href; l.dataset.room = "ballsaal"; document.head.append(l);
}

const K = "pl-ballsaal";
const POOL = "ballsaal.pool";
const W = 804, H = 1748, SAFE = [24, 130, 780, 1560], TAP_Y = 1404; // 熱區在 CSS y 702 以上（播放列＋home 條）
const f = (n) => (Math.round(n * 100) / 100).toString();
const bb = (q) => { const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
const pc = ([x0, y0, x1, y1]) => `left:${f((x0 / W) * 100)}%;top:${f((y0 / H) * 100)}%;width:${f(((x1 - x0) / W) * 100)}%;height:${f(((y1 - y0) / H) * 100)}%`;
const item = (st, id) => (st?.items || []).find((a) => a.id === id && a.quad) || null;

export function overlay() { return ""; }

// ═══════════ 池水 → 圖鑑 ═══════════
// 點的範圍：兩個池緣錨點（ballsaal.perch.rim_n／rim_s）左右各放寬一點，上到池緣、下到熱區線
function poolRect(st) {
  const n = item(st, "ballsaal.perch.rim_n"), s = item(st, "ballsaal.perch.rim_s");
  if (!n || !s) return null;
  const [nx0, ny0] = bb(n.quad), [, sy0, sx1] = bb(s.quad);
  return [Math.max(SAFE[0], nx0 - 50), Math.max(SAFE[1], Math.min(ny0, sy0) + 10), Math.min(SAFE[2], sx1 + 50), TAP_Y];
}

export function wire(root, id, d, c) {
  if (id !== POOL) return null;
  const rc = poolRect(c.st);
  if (!rc) return null;
  const tap = document.createElement("div"); tap.className = `${K}-tap`;
  tap.innerHTML = `<a class="${K}-pool" href="#/bailing/book" style="${pc(rc)}" aria-label="打開圖鑑"></a>`;
  tap.addEventListener("click", (e) => { if (root.classList.contains("moving")) e.preventDefault(); });
  root.querySelector(".pl-hot")?.after(tap);
  return () => { tap.remove(); };
}
