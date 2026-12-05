const VOICE_CUES: VoiceCue[] = [
  { id: "intro_welcome", cat: "Intro & Gioco", lab: "Benvenuto iniziale", txt: "Benvenuti a Gira la ruota!", rx: /^benvenuti a gira la ruota/i },
  { id: "round_end", cat: "Intro & Gioco", lab: "Fine round singolo", txt: "Round concluso!", rx: /^round concluso/i },
  { id: "tie_start", cat: "Intro & Gioco", lab: "Spareggio in testa", txt: "Parità in testa: si va allo spareggio!", rx: /si va allo spareggio/i },
  { id: "no_winner", cat: "Intro & Gioco", lab: "Nessuno ha indovinato", txt: "Nessuno ha indovinato: nessuno si aggiudica il premio!", rx: /nessuno ha indovinato:/i },
  { id: "no_cons_wheel", cat: "Intro & Gioco", lab: "Consonanti esaurite", txt: "Consonanti esaurite sul tabellone: la ruota è disattivata!", rx: /^consonanti esaurite sul tabellone/i },

  { id: "wheel_pass", cat: "Ruota & Imprevisti", lab: "Spicchio Passa", txt: "Passa! Che peccato.", rx: /(?:^|,\s*)passa!\s*che peccato/i },
  { id: "wheel_bankrupt", cat: "Ruota & Imprevisti", lab: "Spicchio Bancarotta", txt: "Bancarotta! Che peccato.", rx: /(?:^|,\s*)bancarotta!\s*che peccato/i },
  { id: "wheel_jolly", cat: "Ruota & Imprevisti", lab: "Spicchio Jolly", txt: "Jolly!", rx: /(?:^|,\s*)jolly!/i },
  { id: "wheel_express", cat: "Ruota & Imprevisti", lab: "Spicchio Express", txt: "Express! Hai il tabellone tutto per te: chiama una lettera o risolvi!", rx: /(?:^|,\s*)express!|ha il tabellone tutto per s[eé]/i },
  { id: "wheel_5000", cat: "Ruota & Imprevisti", lab: "Ultimo round: 5.000", txt: "È uscito cinquemila! Ogni consonante vale cinquemila punti.", rx: /^è uscito 5\.?000!/i },

  { id: "fast_intro", cat: "Manche Speciali", lab: "Intro Round Veloce", txt: "Round veloce! Le lettere compaiono una alla volta, una ogni due secondi. Tocca il tuo nome per risolvere!", rx: /^round veloce!\s*le lettere compaiono/i },
  { id: "ult_intro", cat: "Manche Speciali", lab: "Intro Ultimo Round", txt: "Ultimo round! La conduttrice gira la ruota!", rx: /^ultimo round!/i },
  { id: "ult_5s", cat: "Manche Speciali", lab: "5 secondi per risolvere", txt: "Cinque secondi per premere Do la soluzione!", rx: /5 secondi per premere/i },
  { id: "exp_hit", cat: "Manche Speciali", lab: "Express: lettera esatta", txt: "Esatto! Chiama un'altra lettera o risolvi!", rx: /chiama un[’']altra lettera o risolvi/i },
  { id: "exp_miss", cat: "Manche Speciali", lab: "Express: errore", txt: "Che peccato! Perde tutto il montepremi!", rx: /perde tutto il montepremi!/i },

  { id: "fin_b1", cat: "Ruota delle Meraviglie", lab: "Finale Tabellone 1", txt: "Tabellone uno: la CPU scopre erre, esse, ti ed e. Scegli tre consonanti e una vocale!", rx: /^tabellone 1:/i },
  { id: "fin_b2", cat: "Ruota delle Meraviglie", lab: "Finale Tabellone 2", txt: "Tabellone due: la CPU scopre la prima e l'ultima lettera di ogni parola!", rx: /^tabellone 2:/i },
  { id: "fin_b3", cat: "Ruota delle Meraviglie", lab: "Finale Tabellone 3", txt: "Tabellone tre: chiama le lettere una alla volta. Ogni lettera sbagliata toglie tre secondi!", rx: /^tabellone 3:/i },
  { id: "fin_timer_go", cat: "Ruota delle Meraviglie", lab: "Via al cronometro Finale", txt: "Il tempo parte ora! Premi Do la soluzione prima che scada.", rx: /^il tempo parte ora!/i },
  { id: "fin_pick_env", cat: "Ruota delle Meraviglie", lab: "Scelta busta", txt: "Scegli una busta!", rx: /^scegli una busta!|scegli una delle buste sbloccate/i },
  { id: "fin_see_found", cat: "Ruota delle Meraviglie", lab: "Suspense 1ª busta", txt: "Vediamo cosa ha trovato!", rx: /^vediamo cosa ha trovato/i },
  { id: "fin_swap_same", cat: "Ruota delle Meraviglie", lab: "Suspense 2ª busta (≤5.000)", txt: "Avrà fatto bene a cambiare?", rx: /^avrà fatto bene a cambiare/i },
  { id: "fin_swap_better", cat: "Ruota delle Meraviglie", lab: "Suspense 2ª busta (>5.000)", txt: "Vediamo se migliora la situazione, quanto ci sarà?", rx: /^vediamo se migliora la situazione/i },
  { id: "fin_see_find", cat: "Ruota delle Meraviglie", lab: "Suspense 3ª busta", txt: "Vediamo cosa troverà!", rx: /^vediamo cosa troverà/i },
  { id: "fin_keep_left", cat: "Ruota delle Meraviglie", lab: "Buste rimaste", txt: "Vediamo cosa lascia qua…", rx: /^vediamo cosa lascia qua/i },
  { id: "fin_keep_ok", cat: "Ruota delle Meraviglie", lab: "Verifica scelta tenuta", txt: "Avrà fatto bene ad accettare?", rx: /^avrà fatto bene ad accettare/i },
  { id: "fin_win_good", cat: "Ruota delle Meraviglie", lab: "2ª busta migliore", txt: "Bravo! Hai fatto bene!", rx: /^bravo\/a, hai fatto bene!/i, note: "Sostituisce l'annuncio della 2ª busta migliore" },
  { id: "fin_win_low", cat: "Ruota delle Meraviglie", lab: "2ª busta più bassa", txt: "Peccato, hai trovato una cifra più bassa!", rx: /^peccato, hai trovato una cifra più bassa!/i, note: "Sostituisce l'annuncio della 2ª busta più bassa" },
  { id: "fin_win_top", cat: "Ruota delle Meraviglie", lab: "3ª busta migliore", txt: "Bravissimo! Hai fatto benissimo. Complimenti!", rx: /^bravissimo\/a, hai fatto benissimo/i, note: "Sostituisce l'annuncio della 3ª busta migliore" },
  { id: "fin_lose", cat: "Ruota delle Meraviglie", lab: "3ª busta peggiore", txt: "Peccato, non è stata la scelta migliore. Ma ti aspettiamo alla prossima puntata per riprovarci!", rx: /^peccato, non è stata la scelta migliore\./i },
  { id: "fin_outro", cat: "Ruota delle Meraviglie", lab: "Saluto finale", txt: "Grazie a tutti per aver seguito il programma, vi aspettiamo alla prossima partita!", rx: /^grazie a tutti per aver seguito il programma/i },

  { id: "samira_next_phrase", grp: "samira", cat: "Samira · Attuali", lab: "Passaggio frase successiva (attuale)", txt: "Andiamo alla prossima frase.", rx: /^andiamo alla prossima frase/i, note: "Attuale · Dopo 5s a fine manche se non si preme il tasto" },
  { id: "fin_reveal_letters", grp: "samira", cat: "Samira · Attuali", lab: "Scoperta lettere Finale (attuale)", txt: "Ora scopro le lettere scelte…", rx: /^ora scopro le lettere scelte/i, note: "Attuale · Finale Tabellone 1 (già con audio Zephyr)" },
  { id: "samira_buy_or_solve", grp: "samira", cat: "Samira · Attuali", lab: "Consiglio vocale o soluzione (attuale)", txt: "Compra una vocale o dai la soluzione!", rx: /^compra una vocale o dai la soluzione/i, note: "Attuale · Quando restano solo vocali sul tabellone" },
  { id: "samira_no_vowels", grp: "samira", cat: "Samira · Attuali", lab: "Vocali o crediti esauriti (attuale)", txt: "Vocali finite o crediti esauriti: dai la soluzione o passa.", rx: /^vocali finite o crediti esauriti/i, note: "Attuale · Quando non ci sono più vocali acquistabili" },
  { id: "samira_minus_3s", grp: "samira", cat: "Samira · Attuali", lab: "Errore Tabellone 3 Finale (attuale)", txt: "Lettera assente: meno tre secondi!", rx: /^lettera assente:\s*meno tre secondi/i, note: "Attuale · Penalità −3 secondi in Finale" },

  { id: "samira_your_turn", grp: "samira", cat: "Samira · Suggerite", lab: "Cambio turno neutro (suggerita)", txt: "È il tuo turno, gira la ruota!", rx: /^è il tuo turno,\s*gira la ruota/i, note: "Suggerita · Neutrale senza nomi variabili" },
  { id: "samira_great_call", grp: "samira", cat: "Samira · Suggerite", lab: "Ottima chiamata (suggerita)", txt: "Ottima chiamata! Continua così.", rx: /^ottima chiamata!/i, note: "Suggerita · Consonanti multiple (max 1 ogni 3)" },
  { id: "samira_no_letter", grp: "samira", cat: "Samira · Suggerite", lab: "Lettera assente neutra (suggerita)", txt: "Peccato, questa lettera non c'è.", rx: /^peccato,\s*questa lettera non c'[eè]/i, note: "Suggerita · Alternativa WAV su lettera assente" },
  { id: "samira_time_low", grp: "samira", cat: "Samira · Suggerite", lab: "Avviso tempo finale < 20s (suggerita)", txt: "Attenzione, il tempo sta per scadere!", rx: /^attenzione,\s*il tempo sta per scadere/i, note: "Suggerita · A 20 secondi dalla fine in Finale" },
  { id: "samira_compliments", grp: "samira", cat: "Samira · Suggerite", lab: "Complimenti vittoria manche (suggerita)", txt: "Bravissimo! Ottima soluzione!", rx: /^bravissimo!\s*ottima soluzione/i, note: "Suggerita · Esultanza su soluzione indovinata" },

  { id: "crowd_applause_win", grp: "crowd", cat: "Pubblico & Applausi", lab: "👏 Applauso vittoria tabellone", txt: "Applauso caldo da studio TV (3.2s) su tabellone indovinato o 2ª busta migliore.", rx: /$^/, note: "Si sovrappone a voce e fanfara senza interrompere" },
  { id: "crowd_applause_big", grp: "crowd", cat: "Pubblico & Applausi", lab: "🎉 Grande ovazione & tifo", txt: "Grande ovazione con applausi ed esultanza (4.5s) per premi >= 5.000 e Finale.", rx: /$^/, note: "Premi >= 5.000, 3ª busta migliore e vincitore finale" },
  { id: "crowd_ooh", grp: "crowd", cat: "Pubblico & Applausi", lab: "😮 Reazione «Oooh» pubblico", txt: "Reazione di stupore del pubblico (2.2s) su Bancarotta, Express perso o busta peggiore.", rx: /$^/, note: "Bancarotta, Express perso e busta peggiore in Finale" },
];

const isVoiceAudioSrc = (s: unknown): s is string =>
  typeof s === "string" &&
  (s.startsWith("data:audio/") || /^(\/|\.\/)assets\/[^\s"']+\.(wav|mp3|m4a|ogg|webm)$/i.test(s));

const VDB_NAME = "rb_voice_v1";
const VDB_STORE = "clips";
const VOICE_MEM: Record<string, VoiceClip> = (() => {
  const m: Record<string, VoiceClip> = {};
  try {
    if (typeof VOICE_INIT !== "undefined" && VOICE_INIT && typeof VOICE_INIT === "object") {
      Object.entries(VOICE_INIT).forEach(([k, v]) => {
        if (v && isVoiceAudioSrc(v.data)) m[k] = v;
      });
    }
  } catch (e) {}
  return m;
})();

let V_AUD: HTMLAudioElement | null = null;
let V_SHARED_AUD: HTMLAudioElement | null = null;
let V_SHARED_UNLOCKED = false;
let V_TID = 0;
let V_OBJ_URL = "";
const V_BUF: Record<string, AudioBuffer> = {};
const V_PENDING: Record<string, Promise<AudioBuffer | null>> = {};
let V_SRC: AudioBufferSourceNode | null = null;
let V_GAIN: GainNode | null = null;
let V_GAIN_AC: AudioContext | null = null;
let V_PLAY_SEQ = 0;

function voiceUnlockEl(): void {
  try {
    if (typeof Audio === "undefined" || V_SHARED_UNLOCKED) return;
    if (!V_SHARED_AUD) {
      V_SHARED_AUD = new Audio("data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA");
      V_SHARED_AUD.setAttribute("playsinline", "");
    }
    if (!V_AUD) {
      V_SHARED_AUD.muted = false;
      const p = V_SHARED_AUD.play();
      if (p && typeof p.then === "function") {
        p.then(() => {
          V_SHARED_UNLOCKED = true;
        }).catch(() => {});
      } else {
        V_SHARED_UNLOCKED = true;
      }
    }
  } catch (e) {}
}

function voiceCacheKey(src: string): string {
  return src.length <= 160 ? src : src.slice(0, 64) + "#" + src.length + "#" + src.slice(-48);
}

function normalizeAudioDataUrl(dataUrl: string, fileName = ""): string {
  const s = String(dataUrl || "");
  if (!s.startsWith("data:")) return s;
  const m = s.match(/^data:([^;,]*)(;[^,]*)?,([\s\S]*)$/);
  if (!m) return s;
  const rawMime = (m[1] || "").trim().toLowerCase();
  const params = m[2] || ";base64";
  const payload = m[3] || "";
  const ext = (fileName.split(".").pop() || "").toLowerCase();
  const mimeByExt: Record<string, string> = {
    wav: "audio/wav",
    wave: "audio/wav",
    mp3: "audio/mpeg",
    m4a: "audio/mp4",
    mp4: "audio/mp4",
    aac: "audio/aac",
    ogg: "audio/ogg",
    oga: "audio/ogg",
    opus: "audio/ogg",
    webm: "audio/webm",
    flac: "audio/flac",
  };
  const aliasMap: Record<string, string> = {
    "audio/x-wav": "audio/wav",
    "audio/wave": "audio/wav",
    "audio/vnd.wave": "audio/wav",
    "audio/x-m4a": "audio/mp4",
    "audio/m4a": "audio/mp4",
    "audio/mp4a-latm": "audio/mp4",
    "audio/mp3": "audio/mpeg",
    "audio/x-mp3": "audio/mpeg",
    "audio/x-mpeg": "audio/mpeg",
    "audio/x-aac": "audio/aac",
    "video/mp4": ext === "m4a" || ext === "mp4" || !ext ? "audio/mp4" : "video/mp4",
    "video/webm": "audio/webm",
    "video/ogg": "audio/ogg",
  };
  let nextMime = rawMime;
  if (!nextMime || nextMime === "application/octet-stream" || nextMime === "binary/octet-stream") {
    nextMime = mimeByExt[ext] || "";
  } else if (aliasMap[nextMime]) {
    nextMime = aliasMap[nextMime];
  }
  if (!nextMime) return s;
  return `data:${nextMime}${params},${payload}`;
}

function dataUrlToBlob(dataUrl: string): Blob | null {
  try {
    if (typeof Blob === "undefined" || typeof atob !== "function") return null;
    if (!dataUrl.startsWith("data:")) return null;
    const commaIdx = dataUrl.indexOf(",");
    if (commaIdx < 5) return null;
    const header = dataUrl.slice(5, commaIdx);
    const rawPayload = dataUrl.slice(commaIdx + 1);
    if (!/(?:^|;)base64(?:$|;)/i.test(header)) return null;
    const mime = header.split(";")[0].trim() || "audio/wav";
    const b64 = rawPayload.replace(/\s+/g, "");
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  } catch (e) {
    return null;
  }
}

function dataUrlToBlobUrl(src: string): { url: string; revoke: boolean } {
  if (src.startsWith("data:") && typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
    const blob = dataUrlToBlob(src);
    if (blob && blob.size > 0) {
      try {
        return { url: URL.createObjectURL(blob), revoke: true };
      } catch (e) {}
    }
  }
  return { url: src, revoke: false };
}

function revokeVoiceObjUrl(): void {
  if (V_OBJ_URL) {
    try {
      if (typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
        URL.revokeObjectURL(V_OBJ_URL);
      }
    } catch (e) {}
    V_OBJ_URL = "";
  }
}

function voiceDecodeClip(src: string): Promise<AudioBuffer | null> {
  try {
    if (!AC || !isVoiceAudioSrc(src)) return Promise.resolve(null);
    const key = voiceCacheKey(src);
    if (V_BUF[key]) return Promise.resolve(V_BUF[key]);
    if (key in V_PENDING) return V_PENDING[key];

    let arrPromise: Promise<ArrayBuffer>;
    if (src.startsWith("data:") && typeof atob === "function") {
      const blob = dataUrlToBlob(src);
      if (blob && typeof blob.arrayBuffer === "function") {
        arrPromise = blob.arrayBuffer();
      } else if (typeof fetch === "function") {
        arrPromise = fetch(src).then(res => (res && res.ok ? res.arrayBuffer() : Promise.reject(new Error("HTTP"))));
      } else {
        return Promise.resolve(null);
      }
    } else if (typeof fetch === "function") {
      arrPromise = fetch(src).then(res => (res && res.ok ? res.arrayBuffer() : Promise.reject(new Error("HTTP"))));
    } else {
      return Promise.resolve(null);
    }

    const p = arrPromise
      .then(
        buf =>
          new Promise<AudioBuffer>((resolve, reject) => {
            if (!AC) return reject(new Error("no AC"));
            const pr = AC.decodeAudioData(buf, resolve, reject);
            if (pr && typeof (pr as Promise<AudioBuffer>).then === "function") {
              (pr as Promise<AudioBuffer>).then(resolve, reject);
            }
          }),
      )
      .then(decoded => {
        V_BUF[key] = decoded;
        delete V_PENDING[key];
        return decoded;
      })
      .catch(() => {
        delete V_PENDING[key];
        return null;
      });
    V_PENDING[key] = p;
    return p;
  } catch (e) {
    return Promise.resolve(null);
  }
}

function voiceWarmup(): void {
  try {
    if (!AC) return;
    const w = voiceGet("intro_welcome");
    if (w && isVoiceAudioSrc(w.data)) void voiceDecodeClip(w.data);
  } catch (e) {}
}

function voiceOpenDB(): Promise<IDBDatabase | null> {
  return new Promise(resolve => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      let settled = false;
      const done = (db: IDBDatabase | null): void => {
        if (settled) return;
        settled = true;
        clearTimeout(tid);
        resolve(db);
      };
      const tid = setTimeout(() => done(null), 2000);
      const req = indexedDB.open(VDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(VDB_STORE)) db.createObjectStore(VDB_STORE);
      };
      req.onsuccess = () => done(req.result);
      req.onerror = () => done(null);
      req.onblocked = () => done(null);
    } catch (e) {
      resolve(null);
    }
  });
}

async function voiceLoadDB(): Promise<void> {
  const db = await voiceOpenDB();
  if (!db) return;
  try {
    await new Promise<void>(resolve => {
      const tx = db.transaction(VDB_STORE, "readonly");
      const st = tx.objectStore(VDB_STORE);
      const req = st.openCursor();
      req.onsuccess = () => {
        const cur = req.result;
        if (cur) {
          const val = cur.value as VoiceClip | undefined;
          if (val && typeof val.data === "string") {
            const normData = normalizeAudioDataUrl(val.data);
            if (normData.startsWith("data:audio/")) {
              const keyStr = String(cur.key);
              VOICE_MEM[keyStr] = normData === val.data ? val : { ...val, data: normData };
              if (keyStr === "intro_welcome" && AC) voiceWarmup();
            }
          }
          cur.continue();
        } else {
          resolve();
        }
      };
      req.onerror = () => resolve();
    });
  } catch (e) {}
  try {
    db.close();
  } catch (e) {}
}

async function voiceSet(id: string, clip: VoiceClip): Promise<boolean> {
  if (!clip || typeof clip.data !== "string" || !clip.data.startsWith("data:audio/")) return false;
  VOICE_MEM[id] = clip;
  const db = await voiceOpenDB();
  if (!db) return true;
  let ok = false;
  try {
    ok = await new Promise<boolean>(resolve => {
      const tx = db.transaction(VDB_STORE, "readwrite");
      tx.objectStore(VDB_STORE).put(clip, id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch (e) {}
  try {
    db.close();
  } catch (e) {}
  return ok;
}

async function voiceDel(id: string): Promise<boolean> {
  delete VOICE_MEM[id];
  const db = await voiceOpenDB();
  if (!db) return true;
  let ok = false;
  try {
    ok = await new Promise<boolean>(resolve => {
      const tx = db.transaction(VDB_STORE, "readwrite");
      tx.objectStore(VDB_STORE).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch (e) {}
  try {
    db.close();
  } catch (e) {}
  return ok;
}

async function voiceClearAll(): Promise<boolean> {
  Object.keys(VOICE_MEM).forEach(k => delete VOICE_MEM[k]);
  try {
    if (typeof VOICE_INIT !== "undefined" && VOICE_INIT && typeof VOICE_INIT === "object") {
      Object.entries(VOICE_INIT).forEach(([k, v]) => {
        if (v && isVoiceAudioSrc(v.data)) VOICE_MEM[k] = v;
      });
    }
  } catch (e) {}
  const db = await voiceOpenDB();
  if (!db) return true;
  let ok = false;
  try {
    ok = await new Promise<boolean>(resolve => {
      const tx = db.transaction(VDB_STORE, "readwrite");
      tx.objectStore(VDB_STORE).clear();
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch (e) {}
  try {
    db.close();
  } catch (e) {}
  return ok;
}

function voiceGet(id: string): VoiceClip | undefined {
  return VOICE_MEM[id];
}

function voiceMatch(rawTxt: string): string | null {
  const s = String(rawTxt || "").replace(/\s+/g, " ").trim();
  if (!s) return null;
  for (const cue of VOICE_CUES) {
    if (cue.rx.test(s)) return cue.id;
  }
  return null;
}

function voiceStop(): void {
  V_PLAY_SEQ++;
  clearTimeout(V_TID);
  V_TID = 0;
  if (V_SRC) {
    try {
      V_SRC.onended = null;
      V_SRC.stop();
      V_SRC.disconnect();
    } catch (e) {}
    V_SRC = null;
  }
  if (V_AUD) {
    try {
      V_AUD.onended = null;
      V_AUD.onerror = null;
      V_AUD.onloadedmetadata = null;
      V_AUD.pause();
      V_AUD.currentTime = 0;
    } catch (e) {}
    V_AUD = null;
  }
  revokeVoiceObjUrl();
}

function voicePlayClip(
  clip: VoiceClip,
  onDone: () => void,
  onFail: () => void,
  opts?: { preferElement?: boolean },
): boolean {
  try {
    const canWebAudio = !!(AC && (clip.data.startsWith("data:") || typeof fetch === "function"));
    if (!canWebAudio && typeof Audio === "undefined") return false;
    voiceStop();
    const mySeq = V_PLAY_SEQ;
    let settled = false;
    let triedFallback = false;
    const estMs = Math.max(1600, Math.round((clip.dur || 3.5) * 1000) + 1200);
    const finish = (failed?: boolean): void => {
      if (settled) return;
      settled = true;
      clearTimeout(V_TID);
      V_TID = 0;
      if (V_SRC) {
        try {
          V_SRC.onended = null;
          V_SRC.stop();
          V_SRC.disconnect();
        } catch (e) {}
        V_SRC = null;
      }
      if (V_AUD) {
        try {
          V_AUD.onended = null;
          V_AUD.onerror = null;
          V_AUD.onloadedmetadata = null;
          V_AUD.pause();
        } catch (e) {}
        V_AUD = null;
      }
      revokeVoiceObjUrl();
      duck(false);
      talkFx(false);
      SAY_END = 0;
      if (failed) onFail();
      else onDone();
    };
    V_TID = setTimeout(() => finish(false), Math.max(estMs + 1500, 5000));

    const playBuffer = (buf: AudioBuffer, allowElFallback = true): boolean => {
      if (settled || mySeq !== V_PLAY_SEQ || !AC) return false;
      try {
        const startNow = (): void => {
          if (settled || mySeq !== V_PLAY_SEQ || !AC) return;
          const src = AC.createBufferSource();
          src.buffer = buf;
          if (!V_GAIN || V_GAIN_AC !== AC) {
            V_GAIN = AC.createGain();
            V_GAIN.connect(AC.destination);
            V_GAIN_AC = AC;
          }
          V_GAIN.gain.setValueAtTime(1.2, AC.currentTime);
          src.connect(V_GAIN);
          V_SRC = src;
          const ms = Math.round((buf.duration || clip.dur || 3.5) * 1000) + 450;
          SAY_END = Date.now() + ms;
          talkFx(true, Math.min(30000, ms + 400));
          clearTimeout(V_TID);
          V_TID = setTimeout(() => finish(false), ms + 1200);
          src.onended = () => {
            if (settled || V_SRC !== src) return;
            clearTimeout(V_TID);
            V_TID = setTimeout(() => finish(false), 260);
          };
          duck(true);
          src.start(0);
        };
        if (AC.state !== "running") {
          let resDone = false;
          const fallbackElOrFail = (): void => {
            if (!settled && mySeq === V_PLAY_SEQ && (!allowElFallback || !playAudioEl())) finish(true);
          };
          const resGuard = setTimeout(() => {
            if (!resDone && !settled && mySeq === V_PLAY_SEQ) {
              resDone = true;
              fallbackElOrFail();
            }
          }, 450);
          void AC.resume()
            .then(() => {
              if (resDone) return;
              resDone = true;
              clearTimeout(resGuard);
              if (!settled && mySeq === V_PLAY_SEQ) {
                if (AC && AC.state === "running") startNow();
                else fallbackElOrFail();
              }
            })
            .catch(() => {
              if (resDone) return;
              resDone = true;
              clearTimeout(resGuard);
              fallbackElOrFail();
            });
        } else {
          startNow();
        }
        return true;
      } catch (e) {
        return false;
      }
    };

    const tryWebAudioFallback = (): void => {
      if (triedFallback || settled || mySeq !== V_PLAY_SEQ || !canWebAudio) {
        finish(true);
        return;
      }
      triedFallback = true;
      void voiceDecodeClip(clip.data).then(buf => {
        if (settled || mySeq !== V_PLAY_SEQ) return;
        if (!buf || !playBuffer(buf, false)) finish(true);
      });
    };

    const playAudioEl = (): boolean => {
      if (settled || mySeq !== V_PLAY_SEQ || typeof Audio === "undefined") {
        if (!settled) finish(true);
        return false;
      }
      const resolved = dataUrlToBlobUrl(clip.data);
      revokeVoiceObjUrl();
      if (resolved.revoke) V_OBJ_URL = resolved.url;
      const onMeta = (): void => {
        if (settled || V_AUD !== a) return;
        if (Number.isFinite(a.duration) && a.duration > 0) {
          const ms = Math.round(a.duration * 1000) + 450;
          SAY_END = Date.now() + ms;
          talkFx(true, Math.min(30000, ms + 400));
          clearTimeout(V_TID);
          V_TID = setTimeout(() => finish(false), ms + 1200);
        }
      };
      const onEnd = (): void => {
        if (settled || V_AUD !== a) return;
        clearTimeout(V_TID);
        V_TID = setTimeout(() => finish(false), 260);
      };
      const onErr = (): void => {
        if (settled || V_AUD !== a) return;
        tryWebAudioFallback();
      };
      let a: HTMLAudioElement;
      if (V_SHARED_AUD) {
        a = V_SHARED_AUD;
        V_AUD = a;
        a.onended = null;
        a.onerror = null;
        a.onloadedmetadata = null;
        try {
          a.pause();
          a.currentTime = 0;
        } catch (e) {}
        a.onloadedmetadata = onMeta;
        a.onended = onEnd;
        a.onerror = onErr;
        a.src = resolved.url;
        if (typeof a.load === "function") {
          try {
            a.load();
          } catch (e) {}
        }
      } else {
        a = new Audio(resolved.url);
        V_SHARED_AUD = a;
        V_AUD = a;
        a.onloadedmetadata = onMeta;
        a.onended = onEnd;
        a.onerror = onErr;
      }
      a.setAttribute("playsinline", "");
      a.preload = "auto";
      a.volume = 1;
      a.muted = false;
      duck(true);
      const pr = a.play();
      if (pr && typeof pr.catch === "function") {
        pr.catch(() => {
          if (settled || V_AUD !== a) return;
          tryWebAudioFallback();
        });
      }
      return true;
    };

    const cKey = voiceCacheKey(clip.data);
    if (canWebAudio && AC && AC.state === "running" && V_BUF[cKey]) {
      if (playBuffer(V_BUF[cKey])) return true;
    }

    if (opts?.preferElement || !canWebAudio || !AC || AC.state !== "running") {
      if (canWebAudio && AC && !V_BUF[cKey]) void voiceDecodeClip(clip.data);
      return playAudioEl();
    }

    duck(true);
    void voiceDecodeClip(clip.data).then(buf => {
      if (settled || mySeq !== V_PLAY_SEQ) return;
      if (!buf || !playBuffer(buf)) playAudioEl();
    });
    return true;
  } catch (e) {
    return false;
  }
}

const VTXT_KEY = "rb_vtxt_v1";

function voiceTxtMap(): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    if (typeof VOICE_TXT_INIT !== "undefined" && VOICE_TXT_INIT && typeof VOICE_TXT_INIT === "object") {
      Object.entries(VOICE_TXT_INIT).forEach(([k, v]) => {
        if (typeof v === "string" && v.trim()) out[k] = v.trim();
      });
    }
  } catch (e) {}
  if (!isAppLocked()) {
    const saved = jGet<Record<string, string>>(VTXT_KEY, {});
    Object.entries(saved).forEach(([k, v]) => {
      if (typeof v === "string" && v.trim()) out[k] = v.trim();
    });
  }
  return out;
}

function voiceTxtGet(id: string): string {
  const map = voiceTxtMap();
  if (map[id]) return map[id];
  const cue = VOICE_CUES.find(c => c.id === id);
  return cue ? cue.txt : "";
}

function voiceTxtIsEdited(id: string): boolean {
  const cue = VOICE_CUES.find(c => c.id === id);
  const cur = voiceTxtMap()[id];
  return !!(cue && cur && cur !== cue.txt);
}

function voiceTxtSet(id: string, txt: string): boolean {
  if (isAppLocked()) return false;
  const cue = VOICE_CUES.find(c => c.id === id);
  const saved = jGet<Record<string, string>>(VTXT_KEY, {});
  const clean = String(txt || "").replace(/\s+/g, " ").trim();
  if (!clean || (cue && clean === cue.txt)) delete saved[id];
  else saved[id] = clean.slice(0, 260);
  return jSet(VTXT_KEY, saved);
}

function voiceTxtForSpeech(id: string, rawMsg: string): string {
  const ovr = voiceTxtMap()[id];
  if (!ovr) return "";
  if (/^wheel_(pass|bankrupt|jolly|express)$/.test(id)) {
    const pm = String(rawMsg || "").match(/^([^,]{1,40}),\s+/);
    if (pm && !ovr.toLowerCase().startsWith(pm[1].toLowerCase())) return pm[1] + ", " + ovr;
  }
  return ovr;
}

function voiceExportPack(): { v: number; ts: number; clips: Record<string, VoiceClip>; texts: Record<string, string> } {
  const clips: Record<string, VoiceClip> = {};
  VOICE_CUES.forEach(c => {
    const v = VOICE_MEM[c.id];
    if (v && typeof v.data === "string" && v.data.startsWith("data:audio/")) {
      clips[c.id] = { data: v.data, dur: v.dur || 0, ts: v.ts || Date.now() };
    }
  });
  return { v: 1, ts: Date.now(), clips, texts: voiceTxtMap() };
}

async function voiceImportPack(raw: unknown): Promise<number> {
  if (!raw || typeof raw !== "object") return 0;
  const obj = raw as { clips?: Record<string, VoiceClip>; texts?: Record<string, string> };
  const map = obj.clips && typeof obj.clips === "object" ? obj.clips : (raw as Record<string, VoiceClip>);
  const validIds = new Set(VOICE_CUES.map(c => c.id));
  let count = 0;
  for (const [k, v] of Object.entries(map)) {
    if (!validIds.has(k) || !v || typeof v.data !== "string" || !v.data.startsWith("data:audio/")) continue;
    await voiceSet(k, { data: v.data, dur: Number(v.dur) || 0, ts: Number(v.ts) || Date.now() });
    count++;
  }
  if (obj.texts && typeof obj.texts === "object") {
    for (const [k, v] of Object.entries(obj.texts)) {
      if (validIds.has(k) && typeof v === "string") {
        voiceTxtSet(k, v);
      }
    }
  }
  return count;
}

let C_AUD: HTMLAudioElement | null = null;
let C_SRC: AudioBufferSourceNode | null = null;
let C_GAIN: GainNode | null = null;
let C_GAIN_AC: AudioContext | null = null;
let C_TID = 0;
let C_OBJ_URL = "";
let C_SEQ = 0;

function crowdStop(): void {
  C_SEQ++;
  clearTimeout(C_TID);
  C_TID = 0;
  if (C_SRC) {
    try {
      C_SRC.onended = null;
      C_SRC.stop();
      C_SRC.disconnect();
    } catch (e) {}
    C_SRC = null;
  }
  if (C_AUD) {
    try {
      C_AUD.onended = null;
      C_AUD.onerror = null;
      C_AUD.pause();
      C_AUD.currentTime = 0;
    } catch (e) {}
    C_AUD = null;
  }
  if (C_OBJ_URL) {
    try {
      if (typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") URL.revokeObjectURL(C_OBJ_URL);
    } catch (e) {}
    C_OBJ_URL = "";
  }
}

function crowdPlay(id: string): boolean {
  try {
    if (!snd || LANG !== "it") return false;
    const clip = voiceGet(id);
    if (!clip || !isVoiceAudioSrc(clip.data)) return false;
    crowdStop();
    const mySeq = C_SEQ;
    const estMs = Math.max(1200, Math.round((clip.dur || 3.5) * 1000) + 600);
    C_TID = setTimeout(() => {
      if (mySeq === C_SEQ) crowdStop();
    }, estMs + 1000);

    const playViaEl = (): boolean => {
      if (mySeq !== C_SEQ || typeof Audio === "undefined") return false;
      const resolved = dataUrlToBlobUrl(clip.data);
      if (resolved.revoke) C_OBJ_URL = resolved.url;
      const a = new Audio(resolved.url);
      a.setAttribute("playsinline", "");
      a.preload = "auto";
      a.volume = 0.52;
      a.muted = false;
      C_AUD = a;
      a.onended = a.onerror = () => {
        if (C_AUD === a) crowdStop();
      };
      const pr = a.play();
      if (pr && typeof pr.catch === "function") pr.catch(() => {
        if (C_AUD === a) crowdStop();
      });
      return true;
    };

    if (AC && (clip.data.startsWith("data:") || typeof fetch === "function")) {
      const startBuf = (buf: AudioBuffer): boolean => {
        if (mySeq !== C_SEQ || !AC) return false;
        const src = AC.createBufferSource();
        src.buffer = buf;
        if (!C_GAIN || C_GAIN_AC !== AC) {
          C_GAIN = AC.createGain();
          C_GAIN.connect(AC.destination);
          C_GAIN_AC = AC;
        }
        C_GAIN.gain.setValueAtTime(0.48, AC.currentTime);
        src.connect(C_GAIN);
        C_SRC = src;
        src.onended = () => {
          if (C_SRC === src) crowdStop();
        };
        src.start(0);
        return true;
      };
      const cKey = voiceCacheKey(clip.data);
      if (AC.state === "running" && V_BUF[cKey]) {
        if (startBuf(V_BUF[cKey])) return true;
      }
      if (AC.state === "running") {
        void voiceDecodeClip(clip.data).then(buf => {
          if (mySeq !== C_SEQ) return;
          if (!buf || !startBuf(buf)) playViaEl();
        });
        return true;
      }
    }
    return playViaEl();
  } catch (e) {
    return false;
  }
}

void voiceLoadDB();
