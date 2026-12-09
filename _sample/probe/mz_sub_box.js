// 二、2 整合：唱盤頁放著音樂盒時離開，音樂不停（brief「不能掉」：離開唱盤頁不能停掉正在放的音樂）。沒登入 → 點唱片走音樂盒（playRecord）。
// go=mz_sub_box&h=records/crate[&date=<日期>]#/records/crate：唱片箱頁點最前面那張（給 date＝直接換到那張的唱盤；音樂盒只有帶旋律 motif 的那幾篇才響，
// 沒有旋律的唱片只空轉 4 秒、本來就沒聲音）→ 唱盤 → 點唱片 → 返回鍵回唱片箱頁 → 返回鍵回房間站（引擎拉回）。
// 斷言：點下去 .playing、boxBusy()；離開後（唱片箱頁、房間站）boxBusy() 仍真、AudioContext 的狀態跟點下去時一樣、currentTime 在走、
// 沒有人叫 AudioContext.suspend／close 或 AudioNode.disconnect（包住這三個方法記呼叫）。harness 聽不到聲音：驗的是「沒被停掉」，不是真出聲。
(async () => {
  const { post, sleep } = window.__probe, MZ = "pl-musikzimmer";
  const rec = await import("../../assets/records.js"), nest = await import("../../assets/nest.js");
  const until = async (f, max = 8000) => { const t = performance.now(); while (performance.now() - t < max) { if (f()) return true; await sleep(30); } return false; };
  const click = (el) => el && el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
  const calls = [];
  for (const [P, m] of [[AudioContext.prototype, "suspend"], [AudioContext.prototype, "close"], [AudioNode.prototype, "disconnect"]]) {
    const f = P[m]; P[m] = function (...a) { calls.push(m); return f.apply(this, a); };
  }
  let fails = 0;
  const ok = (c, what) => { if (!c) fails++; post(`LOG 斷言 ${c ? "OK" : "紅"} ${what}`); };
  await until(() => document.querySelector(`.${MZ}-cr`));
  await sleep(1500);
  const q = new URLSearchParams(location.search);
  if (q.get("date")) location.hash = `#/records/${q.get("date")}`; else click(document.querySelector(`.${MZ}-slot:not([aria-hidden="true"])`));
  await until(() => document.querySelector(`.${MZ}-dk [data-records-disc]`), 4000);
  await sleep(1500);
  const hash = location.hash, dk = document.querySelector(`.${MZ}-dk`);
  click(dk?.querySelector("[data-records-disc]"));
  const ctx = nest.audioCtx(), busy0 = rec.boxBusy(), playing0 = dk?.classList.contains("playing");
  await sleep(300); const st0 = ctx?.state; // 點下去後 resume() 要一下子（harness 的合成點擊不算使用者手勢，可能一直是 suspended）
  ok(hash.match(/^#\/records\/\d{4}-\d\d-\d\d$/) && playing0 && busy0, `唱盤 ${hash} 點唱片：.playing ${playing0}、音樂盒在響 ${busy0}、AudioContext ${st0}`);
  const check = async (where) => {
    const t0 = ctx?.currentTime; await sleep(300); const t1 = ctx?.currentTime;
    ok(rec.boxBusy() && ctx?.state === st0 && (st0 !== "running" || t1 > t0) && !calls.length,
      `${where}（${location.hash}）：音樂盒還在響 ${rec.boxBusy()}、AudioContext ${ctx?.state}（點下去 0.3 秒後 ${st0}）、currentTime ${t0?.toFixed(2)}→${t1?.toFixed(2)}、suspend／close／disconnect 被叫 ${calls.length} 次`);
  };
  await sleep(600);
  click(document.querySelector(`.${MZ}-dk [data-sv-back]`));
  await until(() => location.hash === "#/records/crate" && document.querySelector(`.${MZ}-cr`), 4000);
  await check("離開唱盤頁、回到唱片箱頁");
  click(document.querySelector(`.${MZ}-cr [data-sv-back]`) || document.querySelector(`.${MZ}-sv [data-sv-back]`));
  await until(() => location.hash === "#/records" && document.querySelector(".pl")?.dataset.at === "musikzimmer.crate", 4000);
  await check(`再返回、回到房間站 ${document.querySelector(".pl")?.dataset.at}`);
  post(`LOG 音樂盒${fails ? `紅 ${fails} 條` : "全 OK"}`);
  post("END box");
})();
