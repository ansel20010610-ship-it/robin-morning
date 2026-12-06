// 真點導覽列「收藏」（touchstart／touchend＋click，不叫 rushHome／walkTo）：每種情況重新載入頁面（真的冷開），記有沒有走回前廳。
// go=rush_real&t=705&h=medals  （情況一個接一個：sessionStorage rr.i 記到第幾個，做完一個換網址重載）
// 每行：情況｜走了沒（看到 .pl-walk）｜宮殿重畫了沒（.pl 換了一個元素）｜起步、整趟 ms｜畫法｜data-at 的變化｜引擎的 console.warn
(async () => {
  const { post, sleep } = window.__probe, q = new URLSearchParams(location.search);
  const CASES = [
    { name: "冷開 #/medals", h: "medals", target0: "muenzkabinett.case" },
    { name: "#/saved 走到 #/medals 走完再點", h: "saved", via: "#/medals", target0: "muenzkabinett.case" },
    { name: "冷開 #/records", h: "records", target0: "musikzimmer.crate" },
    { name: "冷開 #/prints", h: "prints", target0: "kupferstich.easel" },
    { name: "冷開 #/shelf", h: "shelf", target0: "bibliothek.shelf" },
    { name: "冷開 #/museum", h: "museum", target0: "galerie.wall0" },
  ];
  const i = Number(sessionStorage.getItem("rr.i") || 0), C = CASES[i], res = JSON.parse(sessionStorage.getItem("rr.res") || "[]");
  const warns = [];
  const w0 = console.warn.bind(console);
  console.warn = (...a) => { warns.push(a.map(String).join(" ").slice(0, 80)); w0(...a); };
  addEventListener("error", (e) => warns.push("ERR " + e.message));
  const pl = () => document.querySelector(".pl");
  const at = () => pl()?.dataset.at;
  const still = (id) => at() === id && !document.querySelector(".pl.moving, .pl-walk");
  const until = async (f, max = 20000) => { const t = performance.now(); while (performance.now() - t < max) { if (f()) return true; await sleep(16); } return false; };
  const next = () => {
    sessionStorage.setItem("rr.res", JSON.stringify(res));
    if (i + 1 < CASES.length) { sessionStorage.setItem("rr.i", String(i + 1)); const n = CASES[i + 1]; location.href = `pl.html?go=rush_real&t=${q.get("t") || 705}&h=${n.h}#/${n.h}`; }
    else post(`END ${res.join("\n")}`);
  };
  if (!C) { post("END 沒有情況"); return; }
  await until(() => still(C.h === "saved" ? "vorzimmer.axis" : C.target0), 15000);
  if (C.via) { location.hash = C.via; await until(() => still(C.target0), 20000); }
  await sleep(5000); // 等 5 秒（站定後預抓也做完）
  const pl0 = pl(), at0 = at();
  if (!pl0 || at0 !== C.target0) { res.push(`紅 ${C.name}：點之前不在 ${C.target0}（在 ${at0}，網址 ${location.hash}）`); next(); return; }
  const a = document.querySelector('#nav a[href="#/saved"]'), r = a.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const touch = (type, k) => { const e = new Event(type, { bubbles: true, cancelable: true }); Object.defineProperty(e, k, { value: [{ clientX: x, clientY: y, identifier: 7, target: a }] }); if (k !== "touches") Object.defineProperty(e, "touches", { value: [] }); a.dispatchEvent(e); };
  const t0 = performance.now(), ats = [[0, at0]], kinds = [];
  let began = 0, ended = 0, lastW = null, redrawn = 0;
  const id = setInterval(() => {
    const now = performance.now() - t0, p = pl(), ws = document.querySelectorAll(".pl-walk"), w = ws[ws.length - 1] || null;
    if (p && p !== pl0 && !redrawn) redrawn = now;
    if (p && ats[ats.length - 1][1] !== p.dataset.at) ats.push([now, p.dataset.at]);
    if (w && !began) began = now;
    if (w && w !== lastW) { kinds.push(w.classList.contains("pl-glw") ? "gl" : "2d"); lastW = w; }
    if (!ended && at() === "vorzimmer.axis" && !document.querySelector(".pl.moving, .pl-walk") && now > 30) ended = now;
  }, 4);
  touch("touchstart", "touches"); await sleep(60); touch("touchend", "changedTouches"); a.click();
  await until(() => ended > 0, 15000);
  await sleep(300); clearInterval(id);
  const walked = kinds.length > 0;
  res.push(`${walked && !redrawn ? "走" : "跳"} ${C.name.padEnd(22)}｜${walked ? "有走" : "沒走"}｜${redrawn ? `宮殿重畫（${redrawn.toFixed(0)} ms）` : "宮殿沒重畫"}｜起步 ${began.toFixed(0)} ms 整趟 ${ended ? ended.toFixed(0) : "沒到"} ms｜[${kinds.join(">") || "none"}]｜${ats.map(([t, s]) => `${t.toFixed(0)}:${s}`).join(" → ")}｜warn ${warns.length ? warns.join(" / ") : "無"}`);
  next();
})();
