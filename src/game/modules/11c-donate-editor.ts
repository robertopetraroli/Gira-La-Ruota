function donSet(list: DonationMethod[]): boolean {
  return jSet(DONK, cleanDonList(list));
}

let DON_ED_OPEN = false;

function togDonEd(): void {
  DON_ED_OPEN = !DON_ED_OPEN;
  renderDon();
}

const donIn = (val: string, ph: string, max: number): HTMLInputElement => mkIn("text", val, ph, "", max);

function donSel(cur: string): HTMLSelectElement {
  const s = mkEl("select");
  DON_PRESETS.forEach(([pk, pem, plab]) => {
    const o = mkEl("option", "", pem + " " + TR(plab));
    o.value = pk;
    if (pk === cur) o.selected = true;
    s.appendChild(o);
  });
  return s;
}

function renderDonEditor(box: HTMLElement, list: DonationMethod[]): void {
  const tog = mkBtn(TR("⚙ Configura metodi"), togDonEd, "alt wide");
  tog.style.marginTop = "8px";
  box.appendChild(tog);

  const ed = mkEl("div", DON_ED_OPEN ? "" : "hid");
  ed.id = "donEd";
  if (DON_ED_OPEN) {
    const phVal = TR("Link https://... oppure IBAN / @tag / email");
    const phNm = TR("Nome metodo (es. PayPal)");
    const phNote = TR("Nota o intestatario (opzionale)");
    const msgEmpty = TR("Inserisci prima un link o recapito valido.");
    const msgBad = TR("Link non consentito: usa https:// oppure un recapito testuale.");

    const syncPreset = (s: HTMLSelectElement, lbl: HTMLInputElement, val: HTMLInputElement): void => {
      const p = DON_PRESETS.find(x => x[0] === s.value);
      if (p) {
        lbl.value = TR(p[2]);
        val.placeholder = p[3];
      }
    };

    list.forEach((m, idx) => {
      const row = mkEl("div", "don-erow");
      const top = mkEl("div", "don-top");
      const sel = donSel(m.kind);
      const nmIn = donIn(m.label, phNm, 60);
      const del = mkBtn("🗑", () => {
        donSet(donGet().filter((_, j) => j !== idx));
        renderDon();
      }, "alt", TR("Rimuovi metodo"));
      top.append(sel, nmIn, del);

      const valIn = donIn(m.value, phVal, 300);
      const noteIn = donIn(m.note || "", phNote, 140);
      const saveRow = (): void => {
        const v = valIn.value.trim();
        if (!v) return renderDon(msgEmpty, true);
        if (isBadDonUrl(v)) return renderDon(msgBad, true);
        const next = donGet();
        if (!next[idx]) return;
        next[idx] = { ...next[idx], kind: sel.value, label: nmIn.value.trim() || "Donazione", value: v, note: noteIn.value.trim() };
        donSet(next);
        renderDon();
      };
      sel.onchange = () => {
        syncPreset(sel, nmIn, valIn);
        saveRow();
      };
      nmIn.onchange = valIn.onchange = noteIn.onchange = saveRow;
      row.append(top, valIn, noteIn);
      ed.appendChild(row);
    });

    const addBox = mkEl("div", "don-add");
    const topN = mkEl("div", "don-top");
    const nSel = donSel("paypal");
    const nLbl = donIn("PayPal", phNm, 60);
    topN.append(nSel, nLbl);
    const nVal = donIn("", DON_PRESETS[0][3], 300);
    const nNote = donIn("", phNote, 140);
    nSel.onchange = () => syncPreset(nSel, nLbl, nVal);
    const addBtn = mkBtn(TR("➕ Aggiungi"), () => {
      const val = nVal.value.trim();
      if (!val) {
        renderDon(msgEmpty, true);
        nVal.focus();
        return;
      }
      if (isBadDonUrl(val)) {
        renderDon(msgBad, true);
        nVal.focus();
        return;
      }
      const next = donGet();
      next.push({ id: "don_" + Date.now(), kind: nSel.value, label: nLbl.value.trim() || "Donazione", value: val, note: nNote.value.trim() });
      donSet(next);
      renderDon();
    });
    addBox.append(
      mkEl("b", "", TR("➕ Aggiungi metodo di donazione")),
      topN,
      nVal,
      nNote,
      addBtn,
      mkEl("small", "ref", TR("I metodi salvati restano nel dispositivo e vengono inclusi quando scarichi l'HTML.")),
    );
    ed.appendChild(addBox);
  }
  box.appendChild(ed);
}
