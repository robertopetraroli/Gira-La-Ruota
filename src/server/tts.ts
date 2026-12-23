import { GoogleGenAI } from '@google/genai';

export const ALLOWED_TTS_VOICES = ['Fenrir', 'Kore', 'Puck', 'Charon', 'Zephyr'] as const;
export type TtsVoiceName = (typeof ALLOWED_TTS_VOICES)[number];

export const DEFAULT_TTS_VOICE: TtsVoiceName = 'Fenrir';
export const DEFAULT_TTS_STYLE =
  'Conduttore televisivo italiano brillante, caldo, chiaro ed espressivo, tono da game show serale.';
export const FEMALE_TTS_STYLE =
  'Co-conduttrice televisiva italiana calda, sorridente, chiara ed espressiva, tono brillante da game show serale.';

export function defaultStyleForVoice(voiceName: TtsVoiceName): string {
  return voiceName === 'Zephyr' || voiceName === 'Kore' ? FEMALE_TTS_STYLE : DEFAULT_TTS_STYLE;
}

export function normalizeVoiceName(voice: unknown): TtsVoiceName {
  if (typeof voice === 'string') {
    const found = ALLOWED_TTS_VOICES.find(v => v.toLowerCase() === voice.trim().toLowerCase());
    if (found) return found;
  }
  return DEFAULT_TTS_VOICE;
}

export function validateTtsInput(body: unknown): {
  ok: true;
  text: string;
  voiceName: TtsVoiceName;
  style: string;
} | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Richiesta JSON non valida.' };
  }
  const raw = body as { text?: unknown; voiceName?: unknown; style?: unknown };
  const text = typeof raw.text === 'string' ? raw.text.replace(/\s+/g, ' ').trim() : '';
  if (!text) {
    return { ok: false, error: 'Inserisci il testo della frase prima di generare l’audio.' };
  }
  if (text.length > 350) {
    return { ok: false, error: 'Testo troppo lungo (massimo 350 caratteri per battuta).' };
  }
  const voiceName = normalizeVoiceName(raw.voiceName);
  const styleRaw = typeof raw.style === 'string' ? raw.style.replace(/\s+/g, ' ').trim() : '';
  const style = (styleRaw || defaultStyleForVoice(voiceName)).slice(0, 180);
  return { ok: true, text, voiceName, style };
}

export function isValidWavBuffer(buf: Buffer): boolean {
  return (
    buf.length >= 44 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WAVE'
  );
}

const VOICE_MIME_EXT: Record<string, 'wav' | 'mp3' | 'm4a' | 'ogg' | 'webm'> = {
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/wave': 'wav',
  'audio/vnd.wave': 'wav',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/x-mp3': 'mp3',
  'audio/x-mpeg': 'mp3',
  'audio/mpeg3': 'mp3',
  'audio/x-mpeg-3': 'mp3',
  'audio/mp4': 'm4a',
  'audio/m4a': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/aac': 'm4a',
  'audio/x-aac': 'm4a',
  'audio/mp4a-latm': 'm4a',
  'audio/ogg': 'ogg',
  'audio/webm': 'webm',
};

export function parseAudioDataUrl(
  dataUrl: unknown,
  maxBytes = 5 * 1024 * 1024,
): { ext: 'wav' | 'mp3' | 'm4a' | 'ogg' | 'webm'; buf: Buffer } | null {
  if (typeof dataUrl !== 'string') return null;
  const m = dataUrl.match(/^data:(audio\/[a-z0-9.+-]+)(?:;[^,]*)?;base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!m) return null;
  const ext = VOICE_MIME_EXT[m[1].toLowerCase()];
  if (!ext) return null;
  const buf = Buffer.from(m[2], 'base64');
  if (!buf.length || buf.length > maxBytes) return null;
  if (ext === 'wav' && !isValidWavBuffer(buf)) return null;
  if (ext === 'ogg' && (buf.length < 4 || buf.toString('ascii', 0, 4) !== 'OggS')) return null;
  if (ext === 'webm' && (buf.length < 4 || buf[0] !== 0x1a || buf[1] !== 0x45 || buf[2] !== 0xdf || buf[3] !== 0xa3)) {
    return null;
  }
  if (ext === 'mp3') {
    const isId3 = buf.length >= 3 && buf.toString('ascii', 0, 3) === 'ID3';
    let hasSync = false;
    const scanMax = Math.min(buf.length - 1, 4096);
    for (let i = 0; i < scanMax; i++) {
      if (buf[i] === 0xff && (buf[i + 1] & 0xe0) === 0xe0) {
        hasSync = true;
        break;
      }
    }
    if (!isId3 && !hasSync) return null;
  }
  if (ext === 'm4a') {
    const isFtyp = buf.length >= 12 && buf.toString('ascii', 4, 8) === 'ftyp';
    const isAdts = buf.length >= 2 && buf[0] === 0xff && (buf[1] & 0xf0) === 0xf0;
    if (!isFtyp && !isAdts) return null;
  }
  return { ext, buf };
}

export function calcWavDurationSec(buf: Buffer, fallback = 3.2): number {
  try {
    if (!isValidWavBuffer(buf)) return fallback;
    const byteRate = buf.readUInt32LE(28);
    if (!byteRate) return fallback;
    let off = 12;
    while (off + 8 <= buf.length) {
      const id = buf.toString('ascii', off, off + 4);
      const sz = buf.readUInt32LE(off + 4);
      if (id === 'data') {
        const usable = Math.min(sz, Math.max(0, buf.length - (off + 8)));
        const sec = usable / byteRate;
        return sec > 0 && Number.isFinite(sec) ? Number(sec.toFixed(1)) : fallback;
      }
      off += 8 + sz + (sz % 2);
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export interface VoiceCueCatalogItem {
  id: string;
  grp: 'host' | 'samira' | 'crowd';
  cat: string;
  lab: string;
  txt: string;
  note?: string;
}

export function extractValidCueIds(voiceModuleSource: string): Set<string> {
  const ids = new Set<string>();
  const rx = /\{\s*id:\s*["']([a-z0-9_]+)["']/g;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(voiceModuleSource)) !== null) {
    ids.add(m[1]);
  }
  return ids;
}

export function extractVoiceCueCatalog(voiceModuleSource: string): VoiceCueCatalogItem[] {
  const mBlock = voiceModuleSource.match(/const VOICE_CUES:\s*VoiceCue\[\]\s*=\s*\[([\s\S]*?)\n\];/);
  if (!mBlock) return [];
  const lines = mBlock[1].split('\n');
  const readStr = (line: string, key: string): string => {
    const m = line.match(new RegExp(`\\b${key}:\\s*("(?:[^"\\\\]|\\\\.)*"|'(?:[^'\\\\]|\\\\.)*')`));
    if (!m) return '';
    try {
      if (m[1].startsWith('"')) return JSON.parse(m[1]) as string;
      return m[1].slice(1, -1).replace(/\\'/g, "'");
    } catch {
      return m[1].slice(1, -1);
    }
  };
  const items: VoiceCueCatalogItem[] = [];
  for (const line of lines) {
    const id = readStr(line, 'id');
    if (!id) continue;
    const rawGrp = readStr(line, 'grp');
    const grp: 'host' | 'samira' | 'crowd' =
      rawGrp === 'samira' || rawGrp === 'crowd' ? rawGrp : 'host';
    const cat = readStr(line, 'cat');
    const lab = readStr(line, 'lab');
    const txt = readStr(line, 'txt');
    const note = readStr(line, 'note');
    items.push({ id, grp, cat, lab, txt, ...(note ? { note } : {}) });
  }
  return items;
}

function getApiErrorStatus(err: unknown): number {
  const e = err as { status?: unknown; name?: unknown; message?: unknown };
  if (typeof e?.status === 'number' && e.status >= 400 && e.status < 600) return e.status;
  if (e?.name === 'TimeoutError') return 504;
  if (e?.name === 'AbortError') return 499;
  const msg = String(e?.message || '');
  if (/PERMISSION_DENIED|403/i.test(msg)) return 403;
  if (/API_KEY_INVALID|INVALID_ARGUMENT|400/i.test(msg)) return 400;
  if (/RESOURCE_EXHAUSTED|429/i.test(msg)) return 429;
  if (/NOT_FOUND|404/i.test(msg)) return 404;
  if (/timed?\s*out|DEADLINE_EXCEEDED/i.test(msg)) return 504;
  return 502;
}

function isRetryableStatus(status: number): boolean {
  return status === 504 || (status >= 500 && status < 600);
}

export type TtsQuotaKind = 'rpm' | 'daily' | 'zero';

export function classifyRateLimitError(err: unknown): {
  quotaKind: TtsQuotaKind;
  retryAfter: number;
} {
  const msg = String((err as { message?: unknown })?.message || '');
  const isZero = /"quotaValue"\s*:\s*"0"|limit:\s*0\b/i.test(msg);
  const isDaily = /PerDay|RequestsPerDay|\bRPD\b|daily/i.test(msg);
  const retryAfter = parseRetryAfterSec(err, 15);
  return {
    quotaKind: isZero ? 'zero' : isDaily ? 'daily' : 'rpm',
    retryAfter,
  };
}

export function parseRetryAfterSec(err: unknown, fallback = 15): number {
  const e = err as { retryAfter?: unknown; message?: unknown };
  if (typeof e?.retryAfter === 'number' && Number.isFinite(e.retryAfter)) {
    return Math.min(75, Math.max(5, Math.ceil(e.retryAfter)));
  }
  const msg = String(e?.message || '');
  const mDelay = msg.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/i);
  if (mDelay) return Math.min(75, Math.max(5, Math.ceil(Number(mDelay[1]))));
  const mText = msg.match(/retry\s+in\s+(\d+(?:\.\d+)?)s/i);
  if (mText) return Math.min(75, Math.max(5, Math.ceil(Number(mText[1]))));
  return fallback;
}

const waitMs = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const TTS_ATTEMPT_TIMEOUT_MS = 30_000;

export async function synthesizeTtsWav(opts: {
  apiKey: string;
  text: string;
  voiceName: TtsVoiceName;
  style: string;
  externalSignal?: AbortSignal;
}): Promise<{ base64Audio: string; mimeType: string; dur: number }> {
  const ai = new GoogleGenAI({
    apiKey: opts.apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (opts.externalSignal?.aborted) {
      throw Object.assign(new Error('Richiesta annullata.'), { status: 499 });
    }
    const ctrl = new AbortController();
    let timedOut = false;
    const tid = setTimeout(() => {
      timedOut = true;
      ctrl.abort(new DOMException('TTS timeout', 'TimeoutError'));
    }, TTS_ATTEMPT_TIMEOUT_MS);
    const onExtAbort = () => ctrl.abort(opts.externalSignal?.reason);
    opts.externalSignal?.addEventListener('abort', onExtAbort, { once: true });

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: opts.text,
                speechMetadata: {
                  style: opts.style,
                },
              } as { text: string; speechMetadata?: { style: string } },
            ],
          },
        ],
        config: {
          abortSignal: ctrl.signal,
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: opts.voiceName },
            },
          },
        },
      });
      clearTimeout(tid);
      opts.externalSignal?.removeEventListener('abort', onExtAbort);

      const parts = response.candidates?.[0]?.content?.parts || [];
      const audioPart = parts.find(p => p.inlineData && typeof p.inlineData.data === 'string');
      const base64Audio = audioPart?.inlineData?.data;
      if (!base64Audio) {
        throw Object.assign(new Error('Risposta audio vuota dal modello TTS.'), { status: 502 });
      }
      const mimeType = audioPart?.inlineData?.mimeType || 'audio/wav';
      const wavBuf = Buffer.from(base64Audio, 'base64');
      const dur = calcWavDurationSec(wavBuf, Math.max(1.2, Number((opts.text.length * 0.065).toFixed(1))));
      return { base64Audio, mimeType, dur };
    } catch (err) {
      clearTimeout(tid);
      opts.externalSignal?.removeEventListener('abort', onExtAbort);
      lastErr = err;
      if (opts.externalSignal?.aborted) {
        throw Object.assign(new Error('Generazione annullata.'), { status: 499 });
      }
      const status = timedOut ? 504 : getApiErrorStatus(err);
      if (attempt < 1 && isRetryableStatus(status)) {
        await waitMs(800);
        continue;
      }
      const errMsg =
        status === 504
          ? 'Timeout del servizio vocale AI (nessuna risposta entro 30s). Riprova tra qualche istante.'
          : String((err as Error)?.message || 'Errore TTS');
      const extra = status === 429 ? classifyRateLimitError(err) : {};
      throw Object.assign(new Error(errMsg), { status, ...extra });
    }
  }
  throw lastErr;
}
