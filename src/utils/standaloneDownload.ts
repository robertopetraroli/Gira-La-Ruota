export function safeJsonForScript(val: unknown): string {
  return JSON.stringify(val).replace(
    /[<>&\u2028\u2029]/g,
    ch => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'),
  );
}

export function readSavedVoiceClips(): Promise<Record<string, { data: string; dur: number; ts: number }>> {
  return new Promise(resolve => {
    try {
      if (typeof indexedDB === 'undefined') return resolve({});
      const req = indexedDB.open('rb_voice_v1', 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('clips')) db.createObjectStore('clips');
      };
      req.onsuccess = () => {
        const db = req.result;
        const out: Record<string, { data: string; dur: number; ts: number }> = {};
        try {
          const tx = db.transaction('clips', 'readonly');
          const curReq = tx.objectStore('clips').openCursor();
          curReq.onsuccess = () => {
            const cur = curReq.result;
            if (cur) {
              const v = cur.value as { data?: unknown; dur?: unknown; ts?: unknown } | undefined;
              if (v && typeof v.data === 'string' && v.data.startsWith('data:audio/')) {
                out[String(cur.key)] = {
                  data: v.data,
                  dur: Number(v.dur) || 0,
                  ts: Number(v.ts) || Date.now(),
                };
              }
              cur.continue();
            } else {
              try {
                db.close();
              } catch {}
              resolve(out);
            }
          };
          curReq.onerror = () => {
            try {
              db.close();
            } catch {}
            resolve(out);
          };
        } catch {
          try {
            db.close();
          } catch {}
          resolve({});
        }
      };
      req.onerror = () => resolve({});
    } catch {
      resolve({});
    }
  });
}

export async function injectSavedCustomizations(html: string): Promise<string> {
  let out = html;
  try {
    const raw = localStorage.getItem('rb_don_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const clean = parsed
          .filter(
            (m: unknown): m is { id?: unknown; kind?: unknown; label?: unknown; value?: unknown; note?: unknown } =>
              !!m && typeof m === 'object' && typeof (m as { value?: unknown }).value === 'string',
          )
          .map(m => ({
            id: String(m.id || ''),
            kind: String(m.kind || 'other').slice(0, 20),
            label: String(m.label || 'Donazione').trim().slice(0, 60) || 'Donazione',
            value: String(m.value || '').trim().slice(0, 300),
            note: String(m.note || '').trim().slice(0, 140),
          }))
          .filter(m => m.value && !/^(javascript|data|vbscript|file):/i.test(m.value));
        if (clean.length) {
          out = out.replace(/const DON_INIT=\[.*?\];/, () => `const DON_INIT=${safeJsonForScript(clean)};`);
        }
      }
    }
  } catch {}
  try {
    const mVoice = out.match(/const VOICE_INIT=(\{.*?\});/);
    const baseClips: Record<string, { data: string; dur: number; ts: number }> = mVoice
      ? JSON.parse(mVoice[1])
      : {};
    const savedClips = await readSavedVoiceClips();
    const merged: Record<string, { data: string; dur: number; ts: number }> = { ...baseClips, ...savedClips };
    for (const [k, clip] of Object.entries(merged)) {
      if (clip && typeof clip.data === 'string' && clip.data.startsWith('/assets/')) {
        try {
          const resp = await fetch(clip.data);
          if (resp.ok) {
            const blob = await resp.blob();
            const dataUri = await new Promise<string>(resolve => {
              const fr = new FileReader();
              fr.onload = () => resolve(String(fr.result || ''));
              fr.onerror = () => resolve('');
              fr.readAsDataURL(blob);
            });
            if (dataUri.startsWith('data:audio/')) merged[k] = { ...clip, data: dataUri };
          }
        } catch {}
      }
    }
    if (Object.keys(merged).length) {
      out = out.replace(/const VOICE_INIT=\{.*?\};/, () => `const VOICE_INIT=${safeJsonForScript(merged)};`);
    }
  } catch {}
  try {
    const rawTxt = localStorage.getItem('rb_vtxt_v1');
    if (rawTxt) {
      const parsedTxt = JSON.parse(rawTxt);
      if (parsedTxt && typeof parsedTxt === 'object' && Object.keys(parsedTxt).length) {
        out = out.replace(/const VOICE_TXT_INIT=\{.*?\};/, () => `const VOICE_TXT_INIT=${safeJsonForScript(parsedTxt)};`);
      }
    }
  } catch {}
  return out;
}

export async function downloadStandaloneGameHtml(
  path = '/assets/aistudio/Gira_la_ruota.html',
  filename = 'Gira_la_ruota.html',
): Promise<void> {
  const res = await fetch(path);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const text = await injectSavedCustomizations(await res.text());
  const blob = new Blob([text], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
