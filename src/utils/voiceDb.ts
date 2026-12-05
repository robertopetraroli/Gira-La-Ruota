export interface LocalVoiceClip {
  data: string;
  dur: number;
  ts: number;
}

const VDB_NAME = 'rb_voice_v1';
const VDB_STORE = 'clips';
const VTXT_KEY = 'rb_vtxt_v1';

const MIME_BY_EXT: Record<string, string> = {
  wav: 'audio/wav',
  wave: 'audio/wav',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  aac: 'audio/aac',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  opus: 'audio/ogg',
  webm: 'audio/webm',
  flac: 'audio/flac',
};

const MIME_ALIAS: Record<string, string> = {
  'audio/x-wav': 'audio/wav',
  'audio/wave': 'audio/wav',
  'audio/vnd.wave': 'audio/wav',
  'audio/x-m4a': 'audio/mp4',
  'audio/m4a': 'audio/mp4',
  'audio/mp4a-latm': 'audio/mp4',
  'audio/mp3': 'audio/mpeg',
  'audio/x-mp3': 'audio/mpeg',
  'audio/x-mpeg': 'audio/mpeg',
  'audio/x-aac': 'audio/aac',
  'video/mp4': 'audio/mp4',
  'video/webm': 'audio/webm',
  'video/ogg': 'audio/ogg',
};

export function normalizeBrowserAudioDataUrl(dataUrl: string, fileName = ''): string {
  const s = String(dataUrl || '');
  if (!s.startsWith('data:')) return s;
  const m = s.match(/^data:([^;,]*)(;[^,]*)?,([\s\S]*)$/);
  if (!m) return s;
  const rawMime = (m[1] || '').trim().toLowerCase();
  const params = m[2] || ';base64';
  const payload = m[3] || '';
  const ext = (fileName.split('.').pop() || '').toLowerCase();
  let nextMime = rawMime;
  if (!nextMime || nextMime === 'application/octet-stream' || nextMime === 'binary/octet-stream') {
    nextMime = MIME_BY_EXT[ext] || '';
  } else if (MIME_ALIAS[nextMime]) {
    if (rawMime === 'video/mp4' && ext && ext !== 'm4a' && ext !== 'mp4') {
      nextMime = rawMime;
    } else {
      nextMime = MIME_ALIAS[nextMime];
    }
  }
  if (!nextMime) return s;
  return `data:${nextMime}${params},${payload}`;
}

export function mergeCatalogAndLocalClips(
  catalogClips: Record<string, LocalVoiceClip>,
  localIdbClips: Record<string, LocalVoiceClip>,
  inMemoryClips: Record<string, LocalVoiceClip> = {},
): Record<string, LocalVoiceClip> {
  const out: Record<string, LocalVoiceClip> = { ...catalogClips };
  for (const [k, v] of Object.entries(localIdbClips)) {
    if (v && typeof v.data === 'string' && v.data.startsWith('data:audio/')) {
      out[k] = v;
    }
  }
  for (const [k, v] of Object.entries(inMemoryClips)) {
    if (v && typeof v.data === 'string' && v.data.startsWith('data:audio/')) {
      out[k] = v;
    }
  }
  return out;
}

function openVoiceDb(): Promise<IDBDatabase | null> {
  return new Promise(resolve => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      let settled = false;
      const done = (db: IDBDatabase | null) => {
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
    } catch {
      resolve(null);
    }
  });
}

export async function readVoiceClipsFromIdb(): Promise<Record<string, LocalVoiceClip>> {
  const db = await openVoiceDb();
  if (!db) return {};
  const out: Record<string, LocalVoiceClip> = {};
  try {
    await new Promise<void>(resolve => {
      const tx = db.transaction(VDB_STORE, 'readonly');
      const curReq = tx.objectStore(VDB_STORE).openCursor();
      curReq.onsuccess = () => {
        const cur = curReq.result;
        if (cur) {
          const val = cur.value as { data?: unknown; dur?: unknown; ts?: unknown } | undefined;
          if (val && typeof val.data === 'string') {
            const norm = normalizeBrowserAudioDataUrl(val.data);
            if (norm.startsWith('data:audio/')) {
              out[String(cur.key)] = {
                data: norm,
                dur: Number(val.dur) || 0,
                ts: Number(val.ts) || Date.now(),
              };
            }
          }
          cur.continue();
        } else {
          resolve();
        }
      };
      curReq.onerror = () => resolve();
    });
  } catch {
    // ignore read failure
  }
  try {
    db.close();
  } catch {}
  return out;
}

export async function writeVoiceClipToIdb(id: string, clip: LocalVoiceClip): Promise<boolean> {
  if (!clip || typeof clip.data !== 'string' || !clip.data.startsWith('data:audio/')) return false;
  const db = await openVoiceDb();
  if (!db) return false;
  let ok = false;
  try {
    ok = await new Promise<boolean>(resolve => {
      const tx = db.transaction(VDB_STORE, 'readwrite');
      tx.objectStore(VDB_STORE).put(clip, id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch {}
  try {
    db.close();
  } catch {}
  return ok;
}

export async function removeVoiceClipsFromIdb(ids: string[]): Promise<boolean> {
  if (!ids.length) return true;
  const db = await openVoiceDb();
  if (!db) return false;
  let ok = false;
  try {
    ok = await new Promise<boolean>(resolve => {
      const tx = db.transaction(VDB_STORE, 'readwrite');
      const store = tx.objectStore(VDB_STORE);
      for (const id of ids) store.delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch {}
  try {
    db.close();
  } catch {}
  return ok;
}

export function readVoiceTextsFromStorage(): Record<string, string> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const parsed = JSON.parse(localStorage.getItem(VTXT_KEY) || '{}') as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string' && v.trim()) out[k] = v.trim();
    }
    return out;
  } catch {
    return {};
  }
}

export function writeVoiceTextToStorage(id: string, text: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const cur = readVoiceTextsFromStorage();
    const clean = text.replace(/\s+/g, ' ').trim().slice(0, 260);
    if (clean) cur[id] = clean;
    else delete cur[id];
    localStorage.setItem(VTXT_KEY, JSON.stringify(cur));
  } catch {}
}
