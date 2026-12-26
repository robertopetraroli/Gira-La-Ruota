if (!isAppLocked() && $("rl")) {
  RL.forEach(([k, t]) => $("rl").appendChild(mkBtn(t, () => play(k))));
  $("rl").appendChild(mkBtn("🏆 Classifica generale", showLB, "alt"));
} else if (isAppLocked() && $("qpl")) {
  ([
    ["m0", "🎯 1 Manche"],
    ["a", "🦁 Regno animale"],
    ["e", "⚡ Round Express"],
    ["f", "⏱ Round veloce"],
    ["u", "🔥 Ultimo round"],
    ["final", "🌟 Finale"],
  ] as [string, string][]).forEach(([k, t]) => $("qpl").appendChild(mkBtn(t, () => play(k), "alt")));
}

try {
  window.addEventListener("resize", fsz);
  window.addEventListener("orientationchange", fsz);
  if (typeof ResizeObserver !== "undefined" && $("board")) new ResizeObserver(fsz).observe($("board"));
} catch (e) {}

try {
  speechSynthesis.getVoices();
} catch (e) {}

initLang();
tpRender();
renderDon();
renderSub();
draw();
introRender(0);

btns("np", 1, 10, choose, 3);

(() => {
  const wb = $("disc");
  wb.addEventListener("pointerdown", e => {
    if (ph !== "spin" || (g && (g.done || g.ult || (g.cp && g.cp[g.cur])))) return;
    clearTimeout(SW.auto);
    SW = {
      on: true,
      x: e.clientX,
      y: e.clientY,
      t: performance.now(),
      hold: 0,
      skip: false,
      auto: setTimeout(() => {
        if (!SW.on) return;
        SW.on = false;
        SW.skip = true;
        SW.hold = 0;
        spin(0, 2600);
      }, 2600),
    };
  });
  const end = (e: PointerEvent): void => {
    if (!SW.on) return;
    clearTimeout(SW.auto);
    SW.on = false;
    SW.hold = Math.max(0, performance.now() - SW.t);
    const d = Math.hypot(e.clientX - SW.x, e.clientY - SW.y);
    if (d >= 24) {
      SW.skip = true;
      const h = SW.hold;
      SW.hold = 0;
      spin(Math.min(540, Math.round(d * 1.8)), h);
    }
  };
  window.addEventListener("pointerup", end);
  wb.addEventListener("pointercancel", () => {
    clearTimeout(SW.auto);
    SW.on = false;
  });
})();

document.addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (!_WA || !AC || AC.state !== "running") AUD(true);
  const ae = document.activeElement;
  if (ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA")) {
    if (ae.id === "ans" && ph === "sol") {
      if (e.key === "Enter") {
        e.preventDefault();
        solve();
      } else if (e.key === "Escape") {
        e.preventDefault();
        cancelS();
      }
    }
    return;
  }
  if (!isHid("menuDlg")) {
    if (e.key === "Escape") {
      e.preventDefault();
      closeMenuDlg();
    }
    return;
  }
  if (!isHid("start") && !isHid("sHelp")) {
    if (e.key === "Escape") {
      e.preventDefault();
      closeHelp();
    }
    return;
  }
  if (!isHid("intro")) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      startIntro();
    }
    return;
  }
  if (!g || isHid("game")) return;
  if (g.cp && g.cp[g.cur] && ph !== "fastrun") return;
  const k = e.key.toUpperCase();
  if (["cons", "vow", "finalPick", "ultPick", "expPick"].includes(ph) && /^[A-Z]$/.test(k)) {
    const L = norm(k);
    if (!ALPHA.includes(L)) return;
    const vw = "AEIOU".includes(L);
    const fq = g.fq || { c: 0, v: 0 };
    if (((ph === "cons" && !vw) || (ph === "vow" && vw)) && !g.used.has(L)) {
      e.preventDefault();
      pick(L);
    } else if (ph === "ultPick" && !g.used.has(L)) {
      e.preventDefault();
      ultPick(L);
    } else if (ph === "expPick" && !g.used.has(L)) {
      e.preventDefault();
      expPick(L);
    } else if (
      ph === "finalPick" &&
      !g.used.has(L) &&
      !(g.pend || []).includes(L) &&
      (vw ? fq.v > 0 : fq.c > 0)
    ) {
      e.preventDefault();
      fpick(L);
    }
    return;
  }
  if (ph === "spin") {
    if (e.key === " ") {
      e.preventDefault();
      tapWheel();
    } else if (k === "V" && g.can && !$<HTMLButtonElement>("bVow").disabled) {
      e.preventDefault();
      buyV();
    } else if (k === "R" && !$<HTMLButtonElement>("bSol").disabled) {
      e.preventDefault();
      solveUI();
    }
  } else if (ph === "last") {
    if (k === "V" && !$<HTMLButtonElement>("bVow").disabled) {
      e.preventDefault();
      buyV();
    } else if (k === "R" && !$<HTMLButtonElement>("bSol").disabled) {
      e.preventDefault();
      solveUI();
    } else if (k === "P") {
      e.preventDefault();
      lastPass();
    }
  } else if (ph === "pen") {
    if (k === "J") {
      e.preventDefault();
      useJ();
    } else if (k === "N") {
      e.preventDefault();
      applyPen();
    }
  } else if (((ph === "finalWait" || ph === "ultSolve") && (e.key === "Enter" || e.key === " " || k === "R")) || (ph === "expPick" && (e.key === "Enter" || e.key === " "))) {
    e.preventDefault();
    solveUI();
  } else if (ph === "review" && (e.key === "Enter" || e.key === " ")) {
    e.preventDefault();
    avanti();
  } else if (ph === "end" && !isHid("bNext") && (e.key === "Enter" || e.key === " ")) {
    e.preventDefault();
    nextP();
  } else if (
    ph === "fastrun" &&
    ((g.tie && (e.key === " " || e.key === "Enter" || k === "R") && !$<HTMLButtonElement>("bSol").classList.contains("hid")) ||
      /^[1-9]$/.test(e.key))
  ) {
    if (!/^[1-9]$/.test(e.key)) {
      e.preventDefault();
      solveUI();
    } else {
      const btn = $("fb").children[+e.key - 1] as HTMLButtonElement | undefined;
      if (btn && !btn.disabled) {
        e.preventDefault();
        btn.click();
      }
    }
  } else if (ph === "prize") {
    if (["1", "2", "3"].includes(e.key)) {
      e.preventDefault();
      pickPrize(+e.key - 1);
    } else if ((e.key === "Enter" || e.key === " ") && g.cho != null) {
      e.preventDefault();
      keepPrize();
    }
  }
});

["touchstart", "pointerdown", "click"].forEach(ev =>
  document.addEventListener(ev, () => AUD(true), { passive: true, capture: true }),
);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && AC && AC.state !== "running") AUD();
});
document.addEventListener("pointerdown", e => {
  const b = (e.target as Element | null)?.closest?.("button") as HTMLButtonElement | null;
  if (b && !b.disabled) fx.tap();
});
