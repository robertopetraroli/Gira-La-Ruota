let VOICE_CAT = "Tutte";
let V_REC: MediaRecorder | null = null;
let V_STRM: MediaStream | null = null;
let V_REC_ID = "";
let V_REC_T0 = 0;
let V_REC_IV = 0;
let V_REC_CAP = 0;
let V_PREV_ID = "";
let V_WAS_MUS = false;
let V_AI_VOICE = "Fenrir";
let V_AI_BUSY = false;
let V_AI_CANCEL = false;
let V_AI_ID = "";
let V_AI_MODE: "" | "single" | "batch" | "commit" = "";
let V_AI_CUR = 0;
let V_AI_TOT = 0;
let V_AI_DONE = 0;
let V_AI_LABEL = "";
let V_AI_CAT = "";
let V_AI_TEXT = "";
let V_AI_T0 = 0;
let V_AI_CUE_T0 = 0;
let V_AI_IV = 0;
let V_AI_ABORT: AbortController | null = null;
let V_AI_WAIT_TXT = "";
let V_AI_CAN_COMMIT = false;
let V_AI_CONFIGURED: boolean | null = null;
let V_AI_CHECKED = false;
let V_CARD_ERR_ID = "";
let V_CARD_ERR_MSG = "";

function voiceFmtSec(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 60) return s + "s";
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m + "m " + (r < 10 ? "0" : "") + r + "s";
}

function voiceUpdateTick(): void {
  const el = $("voiceAiTick");
  if (!el || !V_AI_BUSY) return;
  const now = Date.now();
  const cueMs = now - (V_AI_CUE_T0 || now);
  const totMs = now - (V_AI_T0 || now);
  el.textContent =
    V_AI_MODE === "batch"
      ? "⏱ " + voiceFmtSec(cueMs) + " · tot " + voiceFmtSec(totMs)
      : "⏱ " + voiceFmtSec(totMs);
}

function voiceSetSubText(txt: string): void {
  V_AI_WAIT_TXT = txt;
  const sub = $("voiceAiSub");
  if (sub && txt) sub.textContent = txt;
}

function voiceStartTicker(): void {
  clearInterval(V_AI_IV);
  V_AI_IV = 0;
  if (typeof setInterval === "function") {
    V_AI_IV = setInterval(() => {
      if (!V_AI_BUSY) {
        clearInterval(V_AI_IV);
        V_AI_IV = 0;
        return;
      }
      voiceUpdateTick();
    }, 500);
  }
}

function voiceResetAiState(): void {
  clearInterval(V_AI_IV);
  V_AI_IV = 0;
  V_AI_BUSY = false;
  V_AI_CANCEL = false;
  V_AI_ID = "";
  V_AI_MODE = "";
  V_AI_CUR = 0;
  V_AI_TOT = 0;
  V_AI_DONE = 0;
  V_AI_LABEL = "";
  V_AI_CAT = "";
  V_AI_TEXT = "";
  V_AI_WAIT_TXT = "";
  V_AI_T0 = 0;
  V_AI_CUE_T0 = 0;
  V_AI_ABORT = null;
}

async function voiceSleepAbortable(ms: number): Promise<boolean> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (V_AI_CANCEL) return false;
    await new Promise(resolve => setTimeout(resolve, Math.min(250, Math.max(20, end - Date.now()))));
  }
  return !V_AI_CANCEL;
}

let V_STUDIO_MODE: "host" | "samira" = "host";

function voiceBoxEl(): HTMLElement | null {
  return $(V_STUDIO_MODE === "samira" ? "samiraBox" : "voiceBox");
}

function voiceStudioCues(): VoiceCue[] {
  return VOICE_CUES.filter(c =>
    V_STUDIO_MODE === "samira" ? (c.grp || "host") !== "host" : (c.grp || "host") === "host",
  );
}

async function voiceCheckAiStatus(): Promise<void> {
  try {
    if (typeof fetch !== "function" || (typeof location !== "undefined" && location.protocol === "file:")) return;
    const res = await fetch("/api/tts/status");
    if (!res.ok) return;
    const info = (await res.json()) as { configured?: boolean; canCommit?: boolean; defaultVoice?: string };
    V_AI_CONFIGURED = !!info.configured;
    V_AI_CAN_COMMIT = !!info.canCommit;
    V_AI_CHECKED = true;
    const b = voiceBoxEl();
    if (b && !b.classList.contains("hid") && !V_AI_BUSY && !V_REC) renderVoiceEd();
  } catch (e) {}
}

function openVoiceStudio(mode: "host" | "samira"): void {
  const target = $(mode === "samira" ? "samiraBox" : "voiceBox");
  const other = $(mode === "samira" ? "voiceBox" : "samiraBox");
  if (!target) return;
  const isSame = V_STUDIO_MODE === mode;
  const open = target.classList.contains("hid");
  if (!open && isSame) {
    V_AI_CANCEL = true;
    try {
      V_AI_ABORT?.abort();
    } catch (e) {}
    voiceResetAiState();
    voiceRecStop(true);
    voiceStop();
    V_PREV_ID = "";
    target.classList.add("hid");
    return;
  }
  if (other && !other.classList.contains("hid")) {
    V_AI_CANCEL = true;
    try {
      V_AI_ABORT?.abort();
    } catch (e) {}
    voiceResetAiState();
    voiceRecStop(true);
    voiceStop();
    V_PREV_ID = "";
    other.classList.add("hid");
  }
  V_STUDIO_MODE = mode;
  VOICE_CAT = "Tutte";
  if (mode === "samira" && V_AI_VOICE === "Fenrir") V_AI_VOICE = "Zephyr";
  else if (mode === "host" && V_AI_VOICE === "Zephyr") V_AI_VOICE = "Fenrir";
  target.classList.remove("hid");
  if (!V_AI_CHECKED) void voiceCheckAiStatus();
  void voiceLoadDB().then(() => {
    if (!V_AI_BUSY && !V_REC) renderVoiceEd();
  });
  renderVoiceEd();
}

function togVoiceEd(): void {
  openVoiceStudio("host");
}

function togSamiraEd(): void {
  openVoiceStudio("samira");
}

function voicePickMime(): string {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") return "";
  const list = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/ogg;codecs=opus"];
  for (const m of list) {
    try {
      if (MediaRecorder.isTypeSupported(m)) return m;
    } catch (e) {}
  }
  return "";
}

function voiceMeasureDur(dataUrl: string, fallbackSec: number): Promise<{ dur: number; playable: boolean }> {
  return new Promise(resolve => {
    let objUrl = "";
    const cleanup = (): void => {
      if (objUrl) {
        try {
          if (typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") URL.revokeObjectURL(objUrl);
        } catch (e) {}
        objUrl = "";
      }
    };
    try {
      if (typeof Audio === "undefined") return resolve({ dur: fallbackSec, playable: true });
      const resolved = typeof dataUrlToBlobUrl === "function" ? dataUrlToBlobUrl(dataUrl) : { url: dataUrl, revoke: false };
      if (resolved.revoke) objUrl = resolved.url;
      const a = new Audio(resolved.url);
      let done = false;
      const fin = (d: number, playable: boolean): void => {
        if (done) return;
        done = true;
        clearTimeout(t);
        cleanup();
        resolve({ dur: d > 0 && Number.isFinite(d) ? +d.toFixed(1) : fallbackSec, playable });
      };
      const t = setTimeout(() => fin(fallbackSec, true), 1500);
      a.onloadedmetadata = () => fin(a.duration, true);
      a.onerror = () => {
        if (done) return;
        clearTimeout(t);
        if (typeof voiceDecodeClip === "function" && AC) {
          void voiceDecodeClip(dataUrl).then(buf => {
            if (buf) fin(buf.duration || fallbackSec, true);
            else fin(fallbackSec, false);
          });
        } else {
          fin(fallbackSec, false);
        }
      };
    } catch (e) {
      cleanup();
      resolve({ dur: fallbackSec, playable: true });
    }
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result || ""));
    fr.onerror = () => reject(new Error("read_err"));
    fr.readAsDataURL(blob);
  });
}

function voiceRecCleanup(): void {
  clearInterval(V_REC_IV);
  clearTimeout(V_REC_CAP);
  V_REC_IV = 0;
  V_REC_CAP = 0;
  V_REC = null;
  V_REC_ID = "";
  if (V_STRM) {
    try {
      V_STRM.getTracks().forEach(tr => tr.stop());
    } catch (e) {}
    V_STRM = null;
  }
  if (V_WAS_MUS && mus) {
    V_WAS_MUS = false;
    mm = undefined;
    music("calm");
  }
}

function voiceRecStop(discard?: boolean): void {
  if (!V_REC) {
    voiceRecCleanup();
    return;
  }
  const mr = V_REC;
  if (discard) (mr as MediaRecorder & { _discard?: boolean })._discard = true;
  try {
    if (mr.state !== "inactive") mr.stop();
  } catch (e) {
    voiceRecCleanup();
  }
}

async function voiceRecStart(cueId: string): Promise<void> {
  if (V_REC && V_REC_ID === cueId) {
    voiceRecStop(false);
    return;
  }
  if (V_REC) voiceRecStop(true);
  voiceStop();
  V_PREV_ID = "";
  if (typeof navigator === "undefined" || !navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function" || typeof MediaRecorder === "undefined") {
    renderVoiceEd(TR("Microfono non disponibile in questo browser: usa 📁 Carica Audio (Opzione B)."), true);
    return;
  }
  try {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
    } catch (ce) {
      const cname = String((ce as { name?: string })?.name || "");
      if (cname === "OverconstrainedError" || cname === "ConstraintNotSatisfiedError") {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } else {
        throw ce;
      }
    }
    V_WAS_MUS = !!mus;
    if (mus) music(null);
    V_STRM = stream;
    const mime = voicePickMime();
    const opts: MediaRecorderOptions = mime ? { mimeType: mime, audioBitsPerSecond: 36000 } : { audioBitsPerSecond: 36000 };
    let mr: MediaRecorder;
    try {
      mr = new MediaRecorder(stream, opts);
    } catch (e) {
      mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
    }
    const chunks: BlobPart[] = [];
    V_REC = mr;
    V_REC_ID = cueId;
    V_REC_T0 = Date.now();
    mr.ondataavailable = ev => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };
    mr.onstop = async () => {
      const disc = !!(mr as MediaRecorder & { _discard?: boolean })._discard;
      const sec = Math.max(0.4, +((Date.now() - V_REC_T0) / 1000).toFixed(1));
      const mt = mr.mimeType || mime || "audio/webm";
      voiceRecCleanup();
      if (disc || !chunks.length) {
        renderVoiceEd();
        return;
      }
      try {
        const blob = new Blob(chunks, { type: mt });
        const data = await blobToDataUrl(blob);
        if (!data.startsWith("data:audio/")) {
          renderVoiceEd(TR("Formato audio non riconosciuto. Usa 📁 Carica Audio."), true);
          return;
        }
        const { dur } = await voiceMeasureDur(data, sec);
        await voiceSet(cueId, { data, dur, ts: Date.now() });
        renderVoiceEd(TR("✅ Frase registrata e salvata (") + dur + "s)!");
      } catch (err) {
        renderVoiceEd(TR("Errore nel salvataggio della registrazione."), true);
      }
    };
    V_CARD_ERR_ID = "";
    V_CARD_ERR_MSG = "";
    mr.start(250);
    renderVoiceEd(TR("🎙️ Registrazione in corso… leggi la frase e premi Stop."));
    V_REC_IV = setInterval(() => {
      const btn = document.querySelector(`[data-vrec="${cueId}"]`) as HTMLButtonElement | null;
      if (btn) {
        const s = Math.max(0, Math.floor((Date.now() - V_REC_T0) / 1000));
        btn.textContent = "⏹ Stop (" + s + "s)";
      }
    }, 300);
    V_REC_CAP = setTimeout(() => {
      if (V_REC && V_REC_ID === cueId) voiceRecStop(false);
    }, 25000);
  } catch (e) {
    voiceRecCleanup();
    const ename = String((e as { name?: string })?.name || "");
    const inNestedFrame = typeof window !== "undefined" && window.top !== window.self;
    const msg =
      ename === "NotFoundError" || ename === "DevicesNotFoundError"
        ? "Nessun microfono rilevato: usa ✨ Genera AI o 📁 Carica."
        : typeof location !== "undefined" && location.protocol === "file:"
          ? "Su file:// il microfono è bloccato: usa l'app online o 📁 Carica."
          : inNestedFrame
            ? "Microfono bloccato nel riquadro: apri in nuova scheda o usa 📁 Carica."
            : "Permesso microfono bloccato: abilitalo o usa 📁 Carica.";
    V_CARD_ERR_ID = cueId;
    V_CARD_ERR_MSG = TR(msg);
    renderVoiceEd(V_CARD_ERR_MSG, true);
  }
}

async function voiceUploadFile(cueId: string, file: File): Promise<void> {
  if (!file) return;
  V_CARD_ERR_ID = "";
  V_CARD_ERR_MSG = "";
  if (file.size > 5_000_000) {
    V_CARD_ERR_ID = cueId;
    V_CARD_ERR_MSG = TR("File troppo grande (max 5 MB per singola battuta).");
    renderVoiceEd(V_CARD_ERR_MSG, true);
    return;
  }
  try {
    let data = await blobToDataUrl(file);
    if (typeof normalizeAudioDataUrl === "function") {
      data = normalizeAudioDataUrl(data, file.name);
    }
    if (!data.startsWith("data:audio/")) {
      V_CARD_ERR_ID = cueId;
      V_CARD_ERR_MSG = TR("Seleziona un file audio valido (MP3, M4A, WAV, OGG).");
      renderVoiceEd(V_CARD_ERR_MSG, true);
      return;
    }
    const measured = await voiceMeasureDur(data, 3.5);
    if (!measured.playable) {
      V_CARD_ERR_ID = cueId;
      V_CARD_ERR_MSG = TR("Formato audio non supportato dal browser. Usa WAV, MP3 o M4A (AAC).");
      renderVoiceEd(V_CARD_ERR_MSG, true);
      return;
    }
    const uploadedClip: VoiceClip = { data, dur: measured.dur, ts: Date.now() };
    await voiceSet(cueId, uploadedClip);
    if (AC && typeof voiceDecodeClip === "function") void voiceDecodeClip(data);
    const canAutoCommit =
      typeof fetch === "function" &&
      (typeof location === "undefined" || location.protocol !== "file:") &&
      (!V_AI_CHECKED || V_AI_CAN_COMMIT) &&
      !V_AI_BUSY;
    if (canAutoCommit) {
      try {
        const res = await fetch("/api/voices/commit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ clips: { [cueId]: uploadedClip }, texts: voiceTxtMap() }),
        });
        const body = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          committedClips?: Record<string, VoiceClip>;
          savedIds?: string[];
        };
        if (res.ok && body.ok) {
          const savedClip = body.committedClips?.[cueId];
          if (savedClip && isVoiceAudioSrc(savedClip.data)) {
            VOICE_MEM[cueId] = savedClip;
            await voiceDelIdbOnly([cueId]);
          }
          renderVoiceEd(TR("✅ Audio caricato e salvato nel gioco (") + measured.dur + "s)!");
          return;
        }
      } catch (e) {}
    }
    renderVoiceEd(TR("✅ Audio caricato per questa frase (") + measured.dur + "s)!");
  } catch (e) {
    V_CARD_ERR_ID = cueId;
    V_CARD_ERR_MSG = TR("Impossibile leggere il file audio.");
    renderVoiceEd(V_CARD_ERR_MSG, true);
  }
}

function voicePreview(cueId: string): void {
  if (V_PREV_ID === cueId) {
    voiceStop();
    V_PREV_ID = "";
    renderVoiceEd();
    return;
  }
  const clip = voiceGet(cueId);
  if (!clip) return;
  AUD(true);
  V_CARD_ERR_ID = "";
  V_CARD_ERR_MSG = "";
  V_PREV_ID = cueId;
  renderVoiceEd();
  const onDone = (): void => {
    if (V_PREV_ID === cueId) {
      V_PREV_ID = "";
      renderVoiceEd();
    }
  };
  const onFail = (): void => {
    if (V_PREV_ID === cueId) {
      V_PREV_ID = "";
      V_CARD_ERR_ID = cueId;
      V_CARD_ERR_MSG = TR("Impossibile riprodurre questo file audio su questo dispositivo.");
      renderVoiceEd(V_CARD_ERR_MSG, true);
    }
  };
  const started = voicePlayClip(clip, onDone, onFail, { preferElement: !clip.data.startsWith("/assets/") });
  if (!started) onFail();
}

function voiceBuildScriptTxt(): string {
  const cues = voiceStudioCues();
  const isSamira = V_STUDIO_MODE === "samira";
  const lines = [
    isSamira ? "COPIONE SAMIRA & PUBBLICO — GIRA LA RUOTA" : "COPIONE FRASI — GIRA LA RUOTA",
    isSamira
      ? "Genera con voce Zephyr (AI) o registra/carica file WAV per Samira e gli applausi del pubblico."
      : "Leggi con tono da conduttore TV e salva in MP3/M4A/WAV o registra dal gioco.",
    "",
  ];
  let lastCat = "";
  cues.forEach((c, idx) => {
    if (c.cat !== lastCat) {
      lastCat = c.cat;
      lines.push("=== " + lastCat.toUpperCase() + " ===");
    }
    lines.push(`${idx + 1}. [${c.id}] ${c.lab}:`);
    lines.push(`   "${voiceTxtGet(c.id)}"`);
    lines.push("");
  });
  return lines.join("\n");
}

function voiceDownloadScript(): void {
  const txt = voiceBuildScriptTxt();
  const blob = new Blob([txt], { type: "text/plain;charset=utf-8" });
  const a = mkEl("a");
  a.href = URL.createObjectURL(blob);
  a.download = "copione-gira-la-ruota.txt";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  stSet("voiceSt", TR("📄 Copione scaricato!"));
}

async function voiceCopyScript(): Promise<void> {
  const txt = voiceBuildScriptTxt();
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(txt);
      stSet("voiceSt", TR("📋 Copione copiato negli appunti!"));
      return;
    }
  } catch (e) {}
  voiceDownloadScript();
}

function voiceDownloadPack(): void {
  const pack = voiceExportPack();
  const count = Object.keys(pack.clips).length;
  const tCount = Object.keys(pack.texts).length;
  if (!count && !tCount) {
    stSet("voiceSt", TR("Registra o modifica almeno una frase prima di esportare."), true);
    return;
  }
  const blob = new Blob([JSON.stringify(pack)], { type: "application/json" });
  const a = mkEl("a");
  a.href = URL.createObjectURL(blob);
  a.download = "gira-la-ruota-voci.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  stSet("voiceSt", TR("📤 Pacchetto voci esportato (") + count + TR(" audio, ") + tCount + TR(" testi)!"));
}

function voiceStyleFor(voiceName: string): string {
  return voiceName === "Zephyr" || voiceName === "Kore" || V_STUDIO_MODE === "samira"
    ? "Co-conduttrice televisiva italiana calda, sorridente, chiara ed espressiva, tono brillante da game show serale."
    : "Conduttore televisivo italiano brillante, caldo, chiaro ed espressivo, tono da game show serale.";
}

async function voiceRequestAiWav(text: string, voiceName: string): Promise<{ data: string; dur: number }> {
  if (typeof location !== "undefined" && location.protocol === "file:") {
    throw new Error(TR("Generazione AI disponibile solo dall'app online/anteprima (non su file:// locale)."));
  }
  if (typeof fetch !== "function") {
    throw new Error(TR("Funzione di rete non disponibile."));
  }
  const ac = typeof AbortController !== "undefined" ? new AbortController() : null;
  V_AI_ABORT = ac;
  let timedOut = false;
  const tid = ac
    ? setTimeout(() => {
        timedOut = true;
        try {
          ac.abort();
        } catch (e) {}
      }, 45000)
    : 0;
  try {
    const reqInit: RequestInit = {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, voiceName, style: voiceStyleFor(voiceName) }),
    };
    if (ac) reqInit.signal = ac.signal;
    const res = await fetch("/api/tts", reqInit);
    let body: { data?: string; dur?: number; error?: string; retryAfter?: number; quotaKind?: string } = {};
    try {
      body = (await res.json()) as { data?: string; dur?: number; error?: string; retryAfter?: number; quotaKind?: string };
    } catch (e) {}
    if (!res.ok || !body.data || !body.data.startsWith("data:audio/")) {
      const err = new Error(body.error || TR("Errore nella generazione vocale AI.")) as Error & {
        status?: number;
        retryAfter?: number;
        quotaKind?: string;
      };
      err.status = res.status;
      if (typeof body.retryAfter === "number") err.retryAfter = body.retryAfter;
      if (typeof body.quotaKind === "string") err.quotaKind = body.quotaKind;
      throw err;
    }
    return { data: body.data, dur: Number(body.dur) || 3.2 };
  } catch (err) {
    if (V_AI_CANCEL) {
      throw new Error("__AI_CANCELLED__");
    }
    if (timedOut) {
      throw new Error(TR("Tempo scaduto per questa frase (45s). Controlla la rete o riprova."));
    }
    throw err;
  } finally {
    if (tid) clearTimeout(tid);
    if (V_AI_ABORT === ac) V_AI_ABORT = null;
  }
}

async function voiceRequestWithCooldown(text: string, voiceName: string, maxCycles = 5): Promise<{ data: string; dur: number }> {
  for (let cycle = 0; cycle <= maxCycles; cycle++) {
    try {
      V_AI_WAIT_TXT = "";
      return await voiceRequestAiWav(text, voiceName);
    } catch (err) {
      const e = err as Error & { status?: number; retryAfter?: number; quotaKind?: string };
      if (e.status !== 429 || e.quotaKind === "daily" || e.quotaKind === "zero" || cycle >= maxCycles || V_AI_CANCEL) {
        throw err;
      }
      const waitSec = Math.min(75, Math.max(5, Math.ceil(Number(e.retryAfter) || 15)));
      for (let rem = waitSec; rem > 0; rem--) {
        if (V_AI_CANCEL) throw new Error("__AI_CANCELLED__");
        const msg = TR("⏳ Limite richieste Gemini: riprendo automaticamente tra ") + rem + "s…";
        voiceSetSubText(msg);
        stSet("voiceSt", msg);
        const ok = await voiceSleepAbortable(1000);
        if (!ok) throw new Error("__AI_CANCELLED__");
      }
      V_AI_WAIT_TXT = "";
      V_AI_CUE_T0 = Date.now();
      const retryMsg =
        V_AI_MODE === "batch"
          ? TR("⏳ Generazione AI ") + V_AI_CUR + "/" + V_AI_TOT + ": " + V_AI_LABEL + "…"
          : TR("✨ Generazione audio AI (") + V_AI_VOICE + "): " + V_AI_LABEL + "…";
      renderVoiceEd(retryMsg);
    }
  }
  throw new Error(TR("Limite richieste Gemini TTS raggiunto."));
}

async function voiceGenSingle(cueId: string, draftTxt?: string): Promise<void> {
  if (V_AI_BUSY) return;
  V_CARD_ERR_ID = "";
  V_CARD_ERR_MSG = "";
  if (typeof draftTxt === "string") voiceTxtSet(cueId, draftTxt);
  const txt = voiceTxtGet(cueId);
  if (!txt) {
    V_CARD_ERR_ID = cueId;
    V_CARD_ERR_MSG = TR("Inserisci prima il testo della frase.");
    renderVoiceEd(V_CARD_ERR_MSG, true);
    return;
  }
  const cueMeta = VOICE_CUES.find(c => c.id === cueId);
  V_AI_BUSY = true;
  V_AI_CANCEL = false;
  V_AI_ID = cueId;
  V_AI_MODE = "single";
  V_AI_CUR = 1;
  V_AI_TOT = 1;
  V_AI_DONE = 0;
  V_AI_LABEL = cueMeta ? cueMeta.lab : cueId;
  V_AI_CAT = cueMeta ? cueMeta.cat : "";
  V_AI_TEXT = txt;
  V_AI_WAIT_TXT = "";
  V_AI_T0 = Date.now();
  V_AI_CUE_T0 = V_AI_T0;
  voiceStartTicker();
  renderVoiceEd(TR("✨ Generazione audio AI (") + V_AI_VOICE + "): " + V_AI_LABEL + "…");
  try {
    const out = await voiceRequestWithCooldown(txt, V_AI_VOICE, 2);
    await voiceSet(cueId, { data: out.data, dur: out.dur, ts: Date.now() });
    const label = V_AI_LABEL;
    voiceResetAiState();
    renderVoiceEd(TR("✅ Audio AI generato per \"") + label + "\" (" + out.dur + "s)!");
  } catch (e) {
    const cancelled = V_AI_CANCEL || String((e as Error)?.message) === "__AI_CANCELLED__";
    const errText = cancelled ? TR("⏹ Generazione interrotta.") : String((e as Error)?.message || TR("Errore generazione AI."));
    if (!cancelled) {
      V_CARD_ERR_ID = cueId;
      V_CARD_ERR_MSG = errText;
    }
    voiceResetAiState();
    renderVoiceEd(errText, !cancelled);
  }
}

function voiceMakeCrowdWav(cueId: string): { data: string; dur: number } {
  const sr = 22050;
  const dur = cueId === "crowd_applause_big" ? 4.5 : cueId === "crowd_ooh" ? 2.2 : 3.2;
  const len = Math.round(sr * dur);
  const pcm = new Float32Array(len);
  let seed = (cueId.length * 9301 + 49297) | 0;
  const rnd = (): number => {
    seed = (seed * 1664525 + 1013904223) | 0;
    return ((seed >>> 0) / 4294967296) * 2 - 1;
  };
  if (cueId === "crowd_ooh") {
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const env = Math.min(1, t / 0.25) * Math.pow(Math.max(0, 1 - t / dur), 1.4);
      const f1 = 390 - 150 * (t / dur);
      const f2 = f1 * 1.92;
      const v1 = Math.sin(2 * Math.PI * f1 * t) + 0.45 * Math.sin(2 * Math.PI * f2 * t);
      const v2 = Math.sin(2 * Math.PI * (f1 * 0.985) * t + 1.1) + 0.35 * Math.sin(2 * Math.PI * (f2 * 1.01) * t);
      lp = lp * 0.86 + rnd() * 0.14;
      pcm[i] = env * (0.28 * (v1 + v2) * 0.5 + 0.55 * lp);
    }
  } else {
    const big = cueId === "crowd_applause_big";
    let lp = 0;
    let bp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const env = Math.min(1, t / 0.18) * Math.pow(Math.max(0, 1 - Math.max(0, t - dur * 0.55) / (dur * 0.45)), 1.5);
      const n = rnd();
      lp = lp * 0.72 + n * 0.28;
      bp = bp * 0.6 + (n - lp) * 0.4;
      let s = env * ((big ? 0.34 : 0.28) * bp + 0.14 * lp);
      if (big) {
        const cheerEnv = Math.sin(Math.PI * Math.min(1, t / 3.2)) * (0.7 + 0.3 * Math.sin(t * 7));
        s += cheerEnv * 0.12 * (Math.sin(2 * Math.PI * 310 * t) + 0.6 * Math.sin(2 * Math.PI * 640 * t));
      }
      pcm[i] = s;
    }
    const claps = big ? 340 : 185;
    for (let c = 0; c < claps; c++) {
      const t0 = 0.03 + Math.abs(rnd()) * (dur - 0.35);
      const idx0 = Math.floor(t0 * sr);
      const cLen = Math.floor((0.02 + Math.abs(rnd()) * 0.025) * sr);
      const f = 700 + Math.abs(rnd()) * 1400;
      const amp = 0.22 + Math.abs(rnd()) * 0.48;
      const dec = 4.5 + Math.abs(rnd()) * 3;
      for (let k = 0; k < cLen && idx0 + k < len; k++) {
        const u = k / cLen;
        pcm[idx0 + k] += amp * Math.exp(-dec * u) * rnd() * (0.6 + 0.4 * Math.cos((2 * Math.PI * f * k) / sr));
      }
    }
  }
  const buf = new Uint8Array(44 + len * 2);
  const dv = new DataView(buf.buffer);
  const ws = (o: number, s: string): void => {
    for (let i = 0; i < s.length; i++) buf[o + i] = s.charCodeAt(i);
  };
  ws(0, "RIFF");
  dv.setUint32(4, 36 + len * 2, true);
  ws(8, "WAVEfmt ");
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, 1, true);
  dv.setUint32(24, sr, true);
  dv.setUint32(28, sr * 2, true);
  dv.setUint16(32, 2, true);
  dv.setUint16(34, 16, true);
  ws(36, "data");
  dv.setUint32(40, len * 2, true);
  for (let i = 0; i < len; i++) {
    const x = Math.tanh(pcm[i] * 1.15);
    dv.setInt16(44 + i * 2, Math.max(-32768, Math.min(32767, Math.round(x * 32767))), true);
  }
  let bin = "";
  for (let i = 0; i < buf.length; i += 4096) {
    bin += String.fromCharCode(...buf.subarray(i, Math.min(buf.length, i + 4096)));
  }
  return { data: "data:audio/wav;base64," + btoa(bin), dur };
}

async function voiceGenCrowdSingle(cueId: string): Promise<void> {
  if (V_AI_BUSY) return;
  V_CARD_ERR_ID = "";
  V_CARD_ERR_MSG = "";
  const out = voiceMakeCrowdWav(cueId);
  await voiceSet(cueId, { data: out.data, dur: out.dur, ts: Date.now() });
  renderVoiceEd(TR("✅ Audio WAV pubblico creato (") + out.dur + "s)!");
}

async function voiceGenBatch(regenAll?: boolean, onlyCrowd?: boolean): Promise<void> {
  if (V_AI_BUSY) return;
  V_CARD_ERR_ID = "";
  V_CARD_ERR_MSG = "";
  const pool = onlyCrowd ? voiceStudioCues().filter(c => c.grp === "crowd") : voiceStudioCues();
  const targets = regenAll ? pool.slice() : pool.filter(c => !voiceGet(c.id));
  if (!targets.length) {
    renderVoiceEd(TR("✅ Tutte le frasi hanno già un audio salvato!"));
    return;
  }
  const hasSpeech = targets.some(c => c.grp !== "crowd");
  if (!hasSpeech) {
    for (const c of targets) {
      const out = voiceMakeCrowdWav(c.id);
      await voiceSet(c.id, { data: out.data, dur: out.dur, ts: Date.now() });
    }
    renderVoiceEd(TR("✅ Creati ") + targets.length + TR(" WAV del pubblico!"));
    return;
  }
  V_AI_BUSY = true;
  V_AI_CANCEL = false;
  V_AI_MODE = "batch";
  V_AI_TOT = targets.length;
  V_AI_DONE = 0;
  V_AI_WAIT_TXT = "";
  V_AI_T0 = Date.now();
  voiceStartTicker();

  let done = 0;
  for (let i = 0; i < targets.length; i++) {
    if (V_AI_CANCEL) break;
    const cue = targets[i];
    if (cue.grp === "crowd") {
      const out = voiceMakeCrowdWav(cue.id);
      await voiceSet(cue.id, { data: out.data, dur: out.dur, ts: Date.now() });
      done++;
      V_AI_DONE = done;
      continue;
    }
    const cueTxt = voiceTxtGet(cue.id);
    V_AI_ID = cue.id;
    V_AI_CUR = i + 1;
    V_AI_DONE = done;
    V_AI_LABEL = cue.lab;
    V_AI_CAT = cue.cat;
    V_AI_TEXT = cueTxt;
    V_AI_WAIT_TXT = "";
    V_AI_CUE_T0 = Date.now();
    renderVoiceEd(
      TR("⏳ Generazione AI ") + (i + 1) + "/" + targets.length + ": " + cue.lab + "…",
    );
    try {
      const out = await voiceRequestWithCooldown(cueTxt, V_AI_VOICE, 5);
      await voiceSet(cue.id, { data: out.data, dur: out.dur, ts: Date.now() });
      done++;
      V_AI_DONE = done;
    } catch (e) {
      const cancelled = V_AI_CANCEL || String((e as Error)?.message) === "__AI_CANCELLED__";
      const errMsg =
        TR("Interrotto a ") +
        (i + 1) +
        "/" +
        targets.length +
        " (" +
        cue.lab +
        "): " +
        String((e as Error)?.message || "Errore AI.");
      voiceResetAiState();
      if (cancelled) {
        renderVoiceEd(TR("⏹ Generazione interrotta (") + done + "/" + targets.length + TR(" audio salvati)."));
      } else {
        V_CARD_ERR_ID = cue.id;
        V_CARD_ERR_MSG = String((e as Error)?.message || "Errore AI.");
        renderVoiceEd(errMsg, true);
      }
      return;
    }
    if (i + 1 < targets.length && !V_AI_CANCEL) {
      const ok = await voiceSleepAbortable(1800);
      if (!ok) break;
    }
  }
  const cancelled = V_AI_CANCEL;
  voiceResetAiState();
  renderVoiceEd(
    cancelled
      ? TR("⏹ Generazione interrotta (") + done + "/" + targets.length + TR(" audio salvati).")
      : TR("✅ Generati ") + done + TR(" audio AI con voce ") + V_AI_VOICE + "!",
  );
}

async function voiceDelIdbOnly(ids: string[]): Promise<void> {
  if (!ids.length) return;
  const db = await voiceOpenDB();
  if (!db) return;
  try {
    await new Promise<void>(resolve => {
      const tx = db.transaction(VDB_STORE, "readwrite");
      const st = tx.objectStore(VDB_STORE);
      ids.forEach(id => st.delete(id));
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch (e) {}
  try {
    db.close();
  } catch (e) {}
}

function voiceExtFromSrc(src: string): string {
  const clean = String(src || "").split("?")[0].split("#")[0];
  if (clean.startsWith("data:audio/")) {
    const mime = clean.slice(5, clean.indexOf(";")).toLowerCase();
    if (mime === "audio/mpeg" || mime === "audio/mp3") return "mp3";
    if (mime === "audio/mp4" || mime === "audio/m4a" || mime === "audio/x-m4a" || mime === "audio/aac") return "m4a";
    if (mime === "audio/ogg") return "ogg";
    if (mime === "audio/webm") return "webm";
    return "wav";
  }
  const ext = (clean.split(".").pop() || "").toLowerCase();
  return /^(wav|mp3|m4a|ogg|webm)$/.test(ext) ? ext : "wav";
}

async function voiceCommitToProject(): Promise<void> {
  if (V_AI_BUSY || typeof fetch !== "function") return;
  if (V_AI_CHECKED && !V_AI_CAN_COMMIT) {
    renderVoiceEd(TR("Disponibile solo in anteprima prima di Publish."), true);
    return;
  }
  const pack = voiceExportPack();
  const entries = Object.entries(pack.clips).filter(
    ([, v]) => v && typeof v.data === "string" && v.data.startsWith("data:audio/"),
  );
  const cnt = entries.length;
  if (!cnt && !Object.keys(pack.texts).length) {
    renderVoiceEd(TR("Carica, registra o genera almeno un audio prima di salvare."), true);
    return;
  }
  V_AI_BUSY = true;
  V_AI_MODE = "commit";
  V_AI_LABEL = TR("Salvataggio nel gioco (") + cnt + " audio)";
  V_AI_T0 = Date.now();
  V_AI_CUE_T0 = V_AI_T0;
  voiceStartTicker();
  renderVoiceEd(TR("💾 Salvataggio audio e aggiornamento del gioco in corso…"));
  try {
    const BATCH_SIZE = 4;
    const chunks: Array<Array<[string, VoiceClip]>> = [];
    for (let i = 0; i < entries.length; i += BATCH_SIZE) {
      chunks.push(entries.slice(i, i + BATCH_SIZE));
    }
    if (!chunks.length) chunks.push([]);
    let totalSaved = 0;
    let totalClips = 0;
    for (let idx = 0; idx < chunks.length; idx++) {
      const chunk = chunks[idx];
      const isLast = idx === chunks.length - 1;
      const res = await fetch("/api/voices/commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clips: Object.fromEntries(chunk),
          texts: isLast ? pack.texts : {},
        }),
      });
      const body = (await res.json()) as {
        ok?: boolean;
        savedCount?: number;
        savedIds?: string[];
        committedClips?: Record<string, VoiceClip>;
        totalClips?: number;
        error?: string;
      };
      if (!res.ok || !body.ok) {
        voiceResetAiState();
        renderVoiceEd(body.error || TR("Impossibile salvare nel gioco."), true);
        return;
      }
      const savedIds = Array.isArray(body.savedIds) ? body.savedIds : chunk.map(([k]) => k);
      if (savedIds.length) {
        await voiceDelIdbOnly(savedIds);
        savedIds.forEach(id => {
          const savedClip = body.committedClips?.[id];
          if (savedClip && isVoiceAudioSrc(savedClip.data)) VOICE_MEM[id] = savedClip;
        });
      }
      totalSaved += body.savedCount || 0;
      if (typeof body.totalClips === "number") totalClips = body.totalClips;
    }
    voiceResetAiState();
    renderVoiceEd(
      TR("💾 Salvate ") + totalSaved + TR(" voci nel gioco (totale ") + totalClips + TR("). Ora premi Publish!"),
    );
  } catch (e) {
    voiceResetAiState();
    renderVoiceEd(TR("Errore durante il salvataggio nei file del gioco."), true);
  }
}

function renderVoiceEd(msg?: string, err?: boolean): void {
  const box = voiceBoxEl();
  if (!box) return;
  const prevList = box.querySelector ? (box.querySelector(".v-list") as HTMLElement | null) : null;
  const prevScroll = prevList && typeof prevList.scrollTop === "number" ? prevList.scrollTop : 0;
  box.innerHTML = "";

  const isSamira = V_STUDIO_MODE === "samira";
  const allStudioCues = voiceStudioCues();
  const recCount = allStudioCues.filter(c => !!voiceGet(c.id)).length;
  const hd = mkEl("div", "v-hd");
  const title = mkEl("b", "", TR(isSamira ? "🎭 Studio Samira & Pubblico" : "🎙️ Studio Voci · Conduttore"));
  const badge = mkEl("span", "v-cnt", recCount + " / " + allStudioCues.length);
  hd.append(title, badge);
  box.appendChild(hd);

  box.appendChild(
    mkEl(
      "small",
      "ref",
      TR(
        isSamira
          ? "Frasi di Samira (Zephyr AI / registra / carica) e ovazioni del pubblico (crea WAV o carica file). Premi 💾 Salva nel gioco prima di Publish."
          : "Modifica i testi, genera voci AI, registra (A) o carica MP3/M4A/WAV (B). Premi 💾 Salva nel gioco prima di Publish.",
      ),
    ),
  );

  const localAudioCount = VOICE_CUES.filter(c => {
    const cl = voiceGet(c.id);
    return !!(cl && typeof cl.data === "string" && cl.data.startsWith("data:audio/"));
  }).length;
  const bar = mkEl("div", "edphr-bar v-bar");
  const impIn = mkIn("file", "", "", "hid");
  impIn.accept = ".json,application/json";
  impIn.onchange = async () => {
    const fl = impIn.files && impIn.files[0];
    if (!fl) return;
    try {
      const txt = await fl.text();
      const added = await voiceImportPack(JSON.parse(txt));
      renderVoiceEd(added ? TR("📥 Importate ") + added + TR(" registrazioni vocali!") : TR("Nessuna voce valida trovata nel file."), !added);
    } catch (e) {
      renderVoiceEd(TR("File pacchetto voci non valido."), true);
    }
  };
  const showCommit = (typeof location === "undefined" || location.protocol !== "file:") && (!V_AI_CHECKED || V_AI_CAN_COMMIT);
  if (showCommit) {
    const commitBtn = mkBtn(
      TR("💾 Salva nel gioco") + (localAudioCount ? " (" + localAudioCount + ")" : "") + TR(" · per Publish"),
      () => {
        void voiceCommitToProject();
      },
      "v-save-btn",
    );
    commitBtn.id = "bVoiceCommit";
    commitBtn.disabled = V_AI_BUSY;
    bar.append(commitBtn);
  }
  bar.append(
    mkBtn(TR("📄 Scarica copione"), voiceDownloadScript, "alt"),
    mkBtn(TR("📋 Copia copione"), () => {
      void voiceCopyScript();
    }, "alt"),
    mkBtn(TR("📤 Esporta voci (.json)"), voiceDownloadPack, "alt"),
    mkBtn(TR("📥 Importa voci"), () => impIn.click(), "alt"),
    impIn,
    mkBtn(TR("🗑 Azzera tutte"), () => {
      openConfirm("Vuoi cancellare tutte le registrazioni vocali salvate?", () => {
        voiceRecStop(true);
        voiceStop();
        void voiceClearAll().then(() => renderVoiceEd(TR("Tutte le registrazioni sono state rimosse.")));
      });
    }, "alt"),
  );
  box.appendChild(bar);

  const aiBar = mkEl("div", "v-aibar");
  const aiLbl = mkEl("label", "", "✨ AI (WAV):");
  const voiceSel = mkEl("select", "v-sel");
  const defVoice = isSamira ? "Zephyr" : "Fenrir";
  ["Fenrir", "Kore", "Puck", "Charon", "Zephyr"].forEach(vn => {
    const opt = mkEl("option", "", vn === defVoice ? vn + " (predefinita)" : vn);
    opt.value = vn;
    if (vn === V_AI_VOICE) opt.selected = true;
    voiceSel.appendChild(opt);
  });
  voiceSel.disabled = V_AI_BUSY;
  voiceSel.onchange = () => {
    V_AI_VOICE = voiceSel.value || defVoice;
  };
  aiBar.append(aiLbl, voiceSel);
  if (V_AI_BUSY) {
    aiBar.append(
      mkBtn(TR("⏹ Ferma AI"), () => {
        V_AI_CANCEL = true;
        try {
          V_AI_ABORT?.abort();
        } catch (e) {}
        stSet("voiceSt", TR("⏹ Arresto in corso…"));
      }, ""),
    );
  } else {
    const missCount = allStudioCues.filter(c => !voiceGet(c.id)).length;
    const genMissBtn = mkBtn(
      missCount ? TR("✨ Genera mancanti (") + missCount + ")" : TR("✨ Tutte pronte"),
      () => {
        void voiceGenBatch(false);
      },
      "v-ai-btn",
    );
    genMissBtn.id = "bVoiceGenMiss";
    genMissBtn.disabled = !missCount;
    const genAllBtn = mkBtn(TR("🔄 Rigenera tutte"), () => {
      openConfirm(
        (isSamira ? "Rigenerare frasi Samira (voce AI " : "Rigenerare tutte le frasi del conduttore con la voce AI ") +
          V_AI_VOICE +
          (isSamira ? ") e WAV pubblico?" : "?"),
        () => {
          void voiceGenBatch(true);
        },
      );
    }, "alt");
    aiBar.append(genMissBtn, genAllBtn);
    if (isSamira) {
      const missCrowd = allStudioCues.filter(c => c.grp === "crowd" && !voiceGet(c.id)).length;
      if (missCrowd > 0) {
        const crowdBtn = mkBtn(TR("👏 Crea WAV Pubblico (") + missCrowd + ")", () => {
          void voiceGenBatch(false, true);
        }, "alt");
        crowdBtn.id = "bCrowdGenAll";
        aiBar.append(crowdBtn);
      }
    }
  }
  box.appendChild(aiBar);
  if (V_AI_BUSY) {
    const prog = mkEl("div", "v-aiprog");
    prog.id = "voiceAiProg";
    const pHd = mkEl("div", "v-aiprog-hd");
    const pct = V_AI_MODE === "batch" && V_AI_TOT > 0 ? Math.round((V_AI_DONE / V_AI_TOT) * 100) : 0;
    const curTitle =
      V_AI_MODE === "batch"
        ? TR("In lavorazione: ") + V_AI_CUR + "/" + V_AI_TOT + " — " + V_AI_LABEL + " (" + pct + "%)"
        : V_AI_MODE === "commit"
          ? V_AI_LABEL
          : TR("In lavorazione: ") + V_AI_LABEL;
    const curEl = mkEl("span", "v-ai-cur");
    curEl.append(mkEl("span", "v-ai-dot"), mkEl("span", "", curTitle));
    const tickEl = mkEl("span", "v-ai-tick");
    tickEl.id = "voiceAiTick";
    pHd.append(curEl, tickEl);
    prog.appendChild(pHd);

    const pBar = mkEl("div", "v-pbar");
    const pFill = mkEl("div", "v-pfill" + (V_AI_MODE === "batch" ? "" : " indet"));
    if (V_AI_MODE === "batch") {
      pFill.style.width = Math.max(4, pct) + "%";
    }
    pBar.appendChild(pFill);
    prog.appendChild(pBar);

    const txtPrev = V_AI_TEXT.length > 72 ? V_AI_TEXT.slice(0, 72) + "…" : V_AI_TEXT;
    const defaultSubTxt =
      V_AI_MODE === "batch"
        ? TR("Voce ") +
          V_AI_VOICE +
          (V_AI_CAT ? " · " + V_AI_CAT : "") +
          " · \"" +
          txtPrev +
          "\" · " +
          TR("Rimangono ") +
          Math.max(0, V_AI_TOT - V_AI_DONE)
        : V_AI_MODE === "commit"
          ? TR("Scrittura dei file .wav su disco e ricompilazione HTML in corso…")
          : TR("Voce ") + V_AI_VOICE + (V_AI_CAT ? " · " + V_AI_CAT : "") + " · \"" + txtPrev + "\"";
    const subEl = mkEl("div", "v-psub", V_AI_WAIT_TXT || defaultSubTxt);
    subEl.id = "voiceAiSub";
    prog.appendChild(subEl);
    box.appendChild(prog);
    voiceUpdateTick();
  }
  if (V_AI_CONFIGURED === false && !msg) {
    msg = TR("Nota: imposta GEMINI_API_KEY in Settings > Secrets di AI Studio per usare il generatore AI.");
    err = false;
  }

  const cats = ["Tutte", ...Array.from(new Set(allStudioCues.map(c => c.cat)))];
  const tabs = mkEl("div", "lbt");
  cats.forEach(cat => {
    tabs.appendChild(
      mkBtn(
        TR(cat),
        () => {
          VOICE_CAT = cat;
          renderVoiceEd();
        },
        "chip" + (VOICE_CAT === cat ? " on" : ""),
      ),
    );
  });
  box.appendChild(tabs);

  const st = mkEl("small", "edst" + (msg ? (err ? " err" : " ok") : ""), msg || "");
  st.id = "voiceSt";
  box.appendChild(st);

  const list = mkEl("div", "edphr-list v-list");
  let activeCard: HTMLElement | null = null;
  const cues = VOICE_CAT === "Tutte" ? allStudioCues : allStudioCues.filter(c => c.cat === VOICE_CAT);
  cues.forEach(cue => {
    const clip = voiceGet(cue.id);
    const isRec = V_REC_ID === cue.id;
    const isPrev = V_PREV_ID === cue.id;
    const isAiCur = V_AI_BUSY && V_AI_ID === cue.id;
    const isCrowd = cue.grp === "crowd";

    const card = mkEl("div", "edph v-card" + (clip ? " has" : "") + (isRec ? " rec" : "") + (isAiCur ? " ai-work" : ""));
    if (isAiCur || isRec || V_CARD_ERR_ID === cue.id) activeCard = card;
    const top = mkEl("div", "edph-hd");
    const statusBadge = isAiCur
      ? mkEl("span", "aiw", "⏳ " + (V_AI_MODE === "batch" ? V_AI_CUR + "/" + V_AI_TOT + " · " : "") + TR("In lavorazione…"))
      : mkEl("span", clip ? "okw" : "", clip ? "✅ " + (clip.dur ? clip.dur + "s" : TR("Salvata")) : cue.cat);
    top.append(mkEl("b", "", cue.lab), statusBadge);
    card.appendChild(top);

    let txtIn: HTMLTextAreaElement | null = null;
    if (isCrowd) {
      card.appendChild(mkEl("small", "ref", cue.txt));
    } else {
      const curTxt = voiceTxtGet(cue.id);
      const isEdited = voiceTxtIsEdited(cue.id);
      const txtRow = mkEl("div", "v-trow");
      txtIn = mkEl("textarea", "v-edit");
      txtIn.rows = 2;
      txtIn.maxLength = 260;
      txtIn.value = curTxt;
      txtIn.onchange = () => {
        voiceTxtSet(cue.id, txtIn!.value);
        renderVoiceEd(TR("✏️ Testo frase aggiornato!"));
      };
      txtRow.appendChild(txtIn);
      if (isEdited) {
        const rstBtn = mkBtn("↺", () => {
          voiceTxtSet(cue.id, cue.txt);
          renderVoiceEd(TR("↺ Testo ripristinato all'originale."));
        }, "alt", TR("Ripristina testo originale"));
        txtRow.appendChild(rstBtn);
      }
      card.appendChild(txtRow);
    }
    if (cue.note) card.appendChild(mkEl("small", "ref", cue.note));
    if (V_CARD_ERR_ID === cue.id && V_CARD_ERR_MSG) {
      card.appendChild(mkEl("small", "edst err", V_CARD_ERR_MSG));
    }

    const acts = mkEl("div", "edph-act v-acts");
    if (!isCrowd && txtIn) {
      acts.appendChild(
        mkBtn("💾 Salva testo", () => {
          voiceTxtSet(cue.id, txtIn!.value);
          renderVoiceEd(TR("✏️ Testo frase salvato!"));
        }, "alt"),
      );
    }
    const recBtn = mkBtn(isRec ? "⏹ Stop" : "🎙️ Registra", () => {
      void voiceRecStart(cue.id);
    }, isRec ? "" : "alt");
    recBtn.dataset.vrec = cue.id;
    if (isRec) recBtn.style.background = "#e11d48";

    const upIn = mkIn("file", "", "", "hid");
    upIn.accept = "audio/*";
    upIn.onchange = () => {
      const fl = upIn.files && upIn.files[0];
      upIn.value = "";
      if (fl) void voiceUploadFile(cue.id, fl);
    };
    const upBtn = mkBtn("📁 Carica", () => {
      AUD(true);
      upIn.click();
    }, "alt");
    const aiBtn = isCrowd
      ? mkBtn("✨ Crea WAV", () => {
          void voiceGenCrowdSingle(cue.id);
        }, "v-ai-btn")
      : mkBtn(isAiCur ? "⏳ Generazione…" : "✨ Genera AI", () => {
          void voiceGenSingle(cue.id, txtIn ? txtIn.value : "");
        }, "v-ai-btn");
    aiBtn.disabled = V_AI_BUSY;

    acts.append(aiBtn, recBtn, upBtn, upIn);

    if (clip) {
      const playBtn = mkBtn(isPrev ? "⏹ Ferma" : "▶ Ascolta", () => voicePreview(cue.id), "");
      const ext = voiceExtFromSrc(clip.data);
      const dlBtn = mkBtn("⬇ ." + ext, () => {
        const a = mkEl("a");
        a.href = clip.data;
        a.download = cue.id + "." + ext;
        try {
          document.body.appendChild(a);
          a.click();
          a.remove();
        } catch (e) {
          a.click();
        }
      }, "alt", TR("Scarica file audio"));
      const delBtn = mkBtn("🗑", () => {
        if (V_PREV_ID === cue.id) {
          voiceStop();
          V_PREV_ID = "";
        }
        void voiceDel(cue.id).then(() => renderVoiceEd(TR("Registrazione rimossa.")));
      }, "alt", TR("Elimina audio"));
      acts.append(playBtn, dlBtn, delBtn);
    }

    card.appendChild(acts);
    list.appendChild(card);
  });
  box.appendChild(list);
  if (activeCard) {
    const acEl = activeCard as HTMLElement;
    if (typeof acEl.offsetTop === "number" && typeof list.offsetTop === "number") {
      list.scrollTop = Math.max(0, acEl.offsetTop - list.offsetTop - 8);
    }
  } else if (prevScroll > 0) {
    list.scrollTop = prevScroll;
  }
}
