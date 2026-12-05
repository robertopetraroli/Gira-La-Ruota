function clearT(): void {
  clearInterval(TI);
  visIds(["tm", "tt"]);
  try { RC && RC.abort(); } catch (e) {}
}

let FI = 0, RT = 0;

function ftBar(): void {
  if (!g || g.tl == null) return;
  const pct = Math.max(0, g.tl) / 1200;
  $("tb").style.width = pct + "%";
  $("tb").classList.toggle("low", g.tl <= 30000);
  $("tt").textContent =
    (g.tOn ? "⏱ " : "⏸ ") +
    Math.ceil(Math.max(0, g.tl) / 1000) +
    " s" +
    (g.tOn ? "" : " · tempo fermo");
}

function ftStart(): void {
  clearInterval(FI);
  if (!g || (g.tl || 0) <= 0) {
    if (g) g.tl = 0;
    return;
  }
  g.tOn = true;
  visIds(["tm", "tt"], 1);
  ftBar();
  FI = setInterval(() => ftTick(100), 100);
}

function ftPause(): void {
  clearInterval(FI);
  if (g && g.tOn) {
    g.tOn = false;
    ftBar();
  }
}

function ftTick(d: number): void {
  if (!g.tOn) return;
  g.tl = (g.tl || 0) - d;
  if (g.tl <= 20000 && g.tl > 0 && !g.lowTimeSpoken) {
    g.lowTimeSpoken = true;
    if (typeof voiceGet === "function" && voiceGet("samira_time_low") && !sayRem()) {
      say("Attenzione, il tempo sta per scadere!", "S");
    }
  }
  if (g.tl <= 0) {
    g.tl = 0;
    ftBar();
    ftPause();
    timeUp();
    return;
  }
  ftBar();
}

function ftHit(s: number): void {
  if (!g.tOn) return;
  g.tl = (g.tl || 0) - s * 1000;
  $("tt").classList.add("hit");
  setTimeout(() => $("tt").classList.remove("hit"), 600);
  if (g.tl <= 0) {
    g.tl = 0;
    ftBar();
    ftPause();
    timeUp();
    return;
  }
  ftBar();
}

function timeUp(): void {
  if (g.final && ph !== "prize" && ph !== "end2" && ph !== "review" && ph !== "reveal") {
    fx.bk();
    g.ending = true;
    review(false, "", "time");
  }
}

function startT(s: number, cb: () => void): void {
  clearInterval(TI);
  const N = s * 10;
  let t = N;
  TC = cb;
  visIds(["tm", "tt"], 1);
  $("tb").style.width = "100%";
  $("tb").classList.toggle("low", s <= 3);
  $("tt").textContent = "⏱ " + s + " s";
  music("susp");
  TI = setInterval(() => {
    t--;
    $("tb").style.width = ((t / N) * 100) + "%";
    $("tt").textContent = "⏱ " + Math.ceil(Math.max(0, t) / 10) + " s";
    if (t <= 0) {
      clearT();
      if (TC) TC();
    }
  }, 100);
}
