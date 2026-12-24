const DONK = "rb_don_v1";
const DON_ENABLED = false;

const DON_PRESETS: Array<[string, string, string, string]> = [
  ["paypal", "💙", "PayPal", "https://paypal.me/tuonome"],
  ["kofi", "☕", "Ko-fi", "https://ko-fi.com/tuonome"],
  ["bmc", "🍵", "Buy Me a Coffee", "https://buymeacoffee.com/tuonome"],
  ["satispay", "📱", "Satispay", "https://www.satispay.com/... oppure numero/tag"],
  ["revolut", "💳", "Revolut", "https://revolut.me/tuonome"],
  ["iban", "🏦", "Bonifico / IBAN", "IT00 X000 0000 0000 0000 0000 000"],
  ["other", "✨", "Altro metodo", "https://... oppure email / recapito"],
];

function donIcon(kind: string): string {
  const f = DON_PRESETS.find(p => p[0] === kind);
  return f ? f[1] : "✨";
}

function safeDonUrl(raw: string): string {
  const v = String(raw || "").trim();
  if (!/^https?:\/\//i.test(v)) return "";
  try {
    const u = new URL(v);
    return u.protocol === "http:" || u.protocol === "https:" ? u.href : "";
  } catch (e) {
    return "";
  }
}

function isBadDonUrl(raw: string): boolean {
  return /^(javascript|data|vbscript|file):/i.test(String(raw || "").trim());
}

function cleanDonList(raw: unknown): DonationMethod[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x): x is Partial<DonationMethod> => !!x && typeof x === "object")
    .map((x, idx) => ({
      id: String(x.id || "don_" + idx),
      kind: String(x.kind || "other").slice(0, 20),
      label: String(x.label || "Donazione").trim().slice(0, 60) || "Donazione",
      value: String(x.value || "").trim().slice(0, 300),
      note: String(x.note || "").trim().slice(0, 140),
    }))
    .filter(x => x.value && !isBadDonUrl(x.value));
}

function donGet(): DonationMethod[] {
  if (!DON_ENABLED) return [];
  if (!isAppLocked()) {
    try {
      const stored = localStorage.getItem(DONK);
      if (stored != null) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return cleanDonList(parsed);
      }
    } catch (e) {}
  }
  return typeof DON_INIT !== "undefined" ? cleanDonList(DON_INIT) : [];
}

function copyDonVal(val: string, stEl: HTMLElement, btn: HTMLButtonElement): void {
  const orig = btn.textContent || "";
  const ok = (): void => {
    btn.textContent = TR("✅ Copiato!");
    stSet(stEl, TR("✅ Copiato negli appunti!"));
    setTimeout(() => { btn.textContent = orig; }, 1800);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(val).then(ok).catch(() => stSet(stEl, val, true));
  } else stSet(stEl, val);
}

function renderDon(statusMsg?: string, isErr?: boolean): void {
  const box = $("donBox");
  if (!box) return;
  box.innerHTML = "";
  if (!DON_ENABLED) {
    box.classList.add("hid");
    return;
  }
  box.classList.remove("hid");

  const head = mkEl("div", "don-head");
  head.append(
    mkEl("b", "", TR("☕ Sostieni il gioco")),
    mkEl("small", "ref", TR("Se il gioco ti piace e vuoi sostenere sviluppo e aggiornamenti (senza pubblicità né costi), puoi fare una donazione libera:")),
  );
  box.appendChild(head);

  const st = mkEl("small", "edst" + (statusMsg ? (isErr ? " err" : " ok") : ""), statusMsg);
  const list = donGet();
  const wrap = mkEl("div", "don-list");
  if (list.length) {
    list.forEach(m => {
      const card = mkEl("div", "don-card");
      const info = mkEl("div", "don-info");
      info.appendChild(mkEl("div", "don-lbl", donIcon(m.kind) + " " + TR(m.label)));
      const url = safeDonUrl(m.value);
      if (!url) info.appendChild(mkEl("code", "don-val", m.value));
      if (m.note) info.appendChild(mkEl("small", "don-note", m.note));

      const acts = mkEl("div", "don-acts");
      if (url) {
        const a = mkEl("a", "don-go", TR("Apri ↗"));
        a.href = url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        acts.appendChild(a);
      }
      const cp = mkBtn(TR("📋 Copia"), () => copyDonVal(m.value, st, cp), "alt don-cp");
      acts.appendChild(cp);
      card.append(info, acts);
      wrap.appendChild(card);
    });
  } else {
    wrap.appendChild(
      mkEl(
        "small",
        "ref",
        isAppLocked()
          ? TR("Nessun metodo di donazione configurato.")
          : TR("Nessun metodo configurato. Usa «⚙ Configura metodi» qui sotto per aggiungere PayPal, Ko-fi, Satispay, IBAN o altri recapiti."),
      ),
    );
  }
  box.append(wrap, st);

  if (!isAppLocked() && typeof renderDonEditor === "function") {
    renderDonEditor(box, list);
  }
}

const SUBK = "rb_sub_v1";
const SUB_TO = "wgiralaruota@gmail.com";
const isSubEmail = (v: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
const subMailto = (em: string): string =>
  "mailto:" +
  SUB_TO +
  "?subject=" +
  encodeURIComponent(TR("Iscrizione aggiornamenti")) +
  "&body=" +
  encodeURIComponent(TR("Vorrei iscrivermi agli aggiornamenti.") + (em ? "\nEmail: " + em : ""));

function subGet(): string {
  try {
    const v = (localStorage.getItem(SUBK) || "").trim();
    return isSubEmail(v) ? v : "";
  } catch (e) {
    return "";
  }
}

function renderSub(msg?: string, isErr?: boolean): void {
  const box = $("subBox");
  if (!box) return;
  box.innerHTML = "";
  const saved = subGet();

  const lbl = mkEl("label", "sub-lbl") as HTMLLabelElement;
  lbl.htmlFor = "subEmail";
  lbl.append(
    document.createTextNode("📬 " + TR("Iscriviti per rimanere aggiornato sugli sviluppi su:") + " "),
    Object.assign(mkEl("a", "sub-addr", SUB_TO), { href: "mailto:" + SUB_TO }),
  );

  const form = mkEl("form");
  form.noValidate = true;
  const row = mkEl("div", "sub-row");
  const inp = mkIn("email", saved, TR("La tua email"), "", 120);
  inp.id = "subEmail";
  inp.autocomplete = "email";

  const btn = mkEl("button", "", TR("✉️ Invia email"));
  btn.id = "subBtn";
  btn.type = "submit";
  row.append(inp, btn);

  const st = mkEl(
    "small",
    "edst" + (msg ? (isErr ? " err" : " ok") : saved ? " ok" : ""),
    msg || (saved ? TR("✅ Salvata: ") + saved : ""),
  );
  const mailLink = mkEl("a", "sub-link", TR("Apri email ↗")) as HTMLAnchorElement;
  mailLink.id = "subMailLink";
  mailLink.href = subMailto(saved);

  const foot = mkEl("div", "sub-foot");
  foot.append(st, mailLink);

  inp.oninput = () => {
    const cur = inp.value.trim();
    mailLink.href = subMailto(isSubEmail(cur) ? cur : "");
  };

  form.onsubmit = e => {
    e.preventDefault();
    const em = inp.value.trim();
    if (!isSubEmail(em)) {
      stSet(st, TR("Email non valida."), true);
      inp.focus();
      return;
    }
    try {
      localStorage.setItem(SUBK, em);
    } catch (err) {}
    const href = subMailto(em);
    stSet(st, TR("✅ Invio pronto verso ") + SUB_TO);
    mailLink.href = href;
    mailLink.click();
  };

  form.append(lbl, row, foot);
  box.appendChild(form);
}

