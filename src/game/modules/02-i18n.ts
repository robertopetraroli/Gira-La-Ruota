function TR(s: string): string {
  if (LANG !== "en" || typeof s !== "string") return s;
  for (const [k, v] of ENP) if (s.includes(k)) s = s.split(k).join(v);
  return s;
}

function trNode(n: Node): void {
  if (n.nodeType === 3) {
    const t = TR(n.nodeValue || "");
    if (t !== n.nodeValue) n.nodeValue = t;
  } else if (n.nodeType === 1) {
    const el = n as Element;
    if (el.tagName !== "SCRIPT" && el.tagName !== "STYLE") {
      if (el.getAttribute) {
        for (const a of ["placeholder", "title", "aria-label"]) {
          const v = el.getAttribute(a);
          if (v) {
            const tv = TR(v);
            if (tv !== v) el.setAttribute(a, tv);
          }
        }
      }
      if (n.childNodes) n.childNodes.forEach(trNode);
    }
  }
}

function togLang(): void {
  try {
    localStorage.setItem("rb_lang_v1", LANG === "it" ? "en" : "it");
  } catch (e) {}
  location.reload();
}

function initLang(): void {
  document.documentElement.lang = LANG;
  if (LANG === "en") {
    trNode(document.body);
    document.title = "Spin the Wheel";
    new MutationObserver(ms => ms.forEach(m => {
      if (m.type === "characterData") trNode(m.target);
      else m.addedNodes.forEach(trNode);
    })).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  $<HTMLInputElement>("ans").placeholder = TR("Scrivi o detta con il microfono della tastiera");
  $("bLang").textContent = "🌐 " + LANG.toUpperCase();
}
