export function generateCrowdWavDataUrl(cueId: string): { data: string; dur: number } {
  const sr = 22050;
  const dur = cueId === 'crowd_applause_big' ? 4.5 : cueId === 'crowd_ooh' ? 2.2 : 3.2;
  const len = Math.round(sr * dur);
  const pcm = new Float32Array(len);
  let seed = (cueId.length * 9301 + 49297) | 0;
  const rnd = (): number => {
    seed = (seed * 1664525 + 1013904223) | 0;
    return ((seed >>> 0) / 4294967296) * 2 - 1;
  };

  if (cueId === 'crowd_ooh') {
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
    const big = cueId === 'crowd_applause_big';
    let lp = 0;
    let bp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const env =
        Math.min(1, t / 0.18) *
        Math.pow(Math.max(0, 1 - Math.max(0, t - dur * 0.55) / (dur * 0.45)), 1.5);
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
  ws(0, 'RIFF');
  dv.setUint32(4, 36 + len * 2, true);
  ws(8, 'WAVEfmt ');
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, 1, true);
  dv.setUint32(24, sr, true);
  dv.setUint32(28, sr * 2, true);
  dv.setUint16(32, 2, true);
  dv.setUint16(34, 16, true);
  ws(36, 'data');
  dv.setUint32(40, len * 2, true);
  for (let i = 0; i < len; i++) {
    const x = Math.tanh(pcm[i] * 1.15);
    dv.setInt16(44 + i * 2, Math.max(-32768, Math.min(32767, Math.round(x * 32767))), true);
  }
  let bin = '';
  for (let i = 0; i < buf.length; i += 4096) {
    bin += String.fromCharCode(...buf.subarray(i, Math.min(buf.length, i + 4096)));
  }
  const b64 = typeof btoa === 'function' ? btoa(bin) : Buffer.from(buf).toString('base64');
  return { data: 'data:audio/wav;base64,' + b64, dur };
}

export function buildWavSlugName(text: string, voiceName: string): string {
  const slug = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 38);
  return `${slug || 'audio'}-${voiceName.toLowerCase()}.wav`;
}
