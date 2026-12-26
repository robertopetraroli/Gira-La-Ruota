export const SALOTTO_WS_PATH = '/ws/salotto';
export const SALOTTO_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const SALOTTO_CODE_LENGTH = 4;
export const SALOTTO_MAX_PLAYERS = 10;
export const SALOTTO_MAX_NAME_LEN = 14;
export const SALOTTO_MAX_SOLUTION_LEN = 120;

export type SalottoGameMode = 'full' | 'm0' | 'a' | 'e' | 'f' | 'u' | 'final';

export const SALOTTO_GAME_MODES: ReadonlyArray<{ id: SalottoGameMode; label: string }> = [
  { id: 'full', label: '🏆 Partita completa' },
  { id: 'm0', label: '🎯 1 Manche classica' },
  { id: 'a', label: '🦁 Regno animale' },
  { id: 'e', label: '⚡ Round Express' },
  { id: 'f', label: '⏱ Round veloce (3 frasi)' },
  { id: 'u', label: '🔥 Ultimo round' },
  { id: 'final', label: '🌟 Finale' },
];

export function isValidSalottoMode(raw: unknown): raw is SalottoGameMode {
  return typeof raw === 'string' && SALOTTO_GAME_MODES.some(m => m.id === raw);
}

export const SALOTTO_PLAYER_COLORS = [
  '#e0189a',
  '#e8930c',
  '#1f5fe0',
  '#18a05a',
  '#7a3fd0',
  '#d0342c',
  '#0e9bb0',
  '#8a8f1a',
  '#c04080',
  '#555fa0',
] as const;

export type SalottoPlayerInfo = {
  id: string;
  name: string;
  color: string;
  connected: boolean;
  seatIndex: number; // -1 before match starts, 0..n-1 during match
  rejoinAllowed?: boolean;
};

export type SalottoGameSnapshot = {
  inGame: boolean;
  phase: string;
  lab: string;
  cur: number;
  n: number;
  names: string[];
  cp: boolean[];
  rs: number[];
  bank: number[];
  val: number;
  used: string[];
  pend: string[];
  fq: { c: number; v: number } | null;
  canBuyVowel: boolean;
  canSolve: boolean;
  solUsed: boolean;
  last: boolean;
  fast: boolean;
  ult: boolean;
  expRun: boolean;
  final: boolean;
  fi: number;
  jh: number;
  out: number[];
  tie: number[] | null;
  done: boolean;
  sv: boolean[];
  rev: number[];
  cho: number | null;
  pz: number[];
  msg: string;
  conLeft: boolean;
  vowLeft: boolean;
  boardMask: string[][];
  lang?: 'it' | 'en';
};

export type SalottoRoomPublicState = {
  code: string;
  status: 'lobby' | 'playing';
  players: SalottoPlayerInfo[];
  cpuCount: number;
  cpuDiff: 0 | 1 | 2;
  mode: SalottoGameMode;
  game: SalottoGameSnapshot | null;
};

export type SalottoCommandPayload =
  | { action: 'spin' }
  | { action: 'pickLetter'; letter: string }
  | { action: 'buyVowel' }
  | { action: 'solveStart' }
  | { action: 'solveSubmit'; text: string }
  | { action: 'solveCancel' }
  | { action: 'pass' }
  | { action: 'jolly'; use: boolean }
  | { action: 'buzz' }
  | { action: 'prizePick'; index: number }
  | { action: 'prizeKeep' }
  | { action: 'next' };

export type SalottoClientMsg =
  | { type: 'host:create' }
  | { type: 'host:reconnect'; code: string; hostToken: string }
  | { type: 'host:settings'; cpuCount?: number; cpuDiff?: number; mode?: SalottoGameMode }
  | { type: 'host:kick'; playerId: string }
  | { type: 'host:allowRejoin'; playerId: string }
  | { type: 'host:start' }
  | { type: 'host:backToLobby' }
  | { type: 'host:state'; state: SalottoGameSnapshot }
  | { type: 'host:close' }
  | { type: 'player:join'; code: string; name: string; clientId?: string; rejoinToken?: string }
  | { type: 'player:cmd'; cmd: SalottoCommandPayload }
  | { type: 'player:leave' }
  | { type: 'ping' };

export type SalottoServerMsg =
  | { type: 'host:created'; code: string; hostToken: string; room: SalottoRoomPublicState }
  | { type: 'host:rejoinReady'; playerId: string; playerName: string; code: string; rejoinToken: string }
  | { type: 'host:startGame'; names: string[]; cpuCount: number; cpuDiff: 0 | 1 | 2; mode: SalottoGameMode }
  | { type: 'host:playerCmd'; seatIndex: number; playerName: string; cmd: SalottoCommandPayload }
  | { type: 'host:playerLeft'; seatIndex: number; playerName: string }
  | { type: 'player:joined'; playerId: string; clientId: string; seatIndex: number; room: SalottoRoomPublicState }
  | { type: 'room:state'; room: SalottoRoomPublicState }
  | { type: 'room:closed'; reason: string }
  | { type: 'player:kicked' }
  | { type: 'player:left' }
  | { type: 'error'; message: string }
  | { type: 'pong' };

const CODE_REGEX = new RegExp(`^[${SALOTTO_CODE_ALPHABET}]{${SALOTTO_CODE_LENGTH}}$`);

export function normalizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, SALOTTO_CODE_LENGTH);
}

export function isValidRoomCode(raw: unknown): boolean {
  return typeof raw === 'string' && CODE_REGEX.test(raw);
}

export function generateRoomCode(existing?: ReadonlySet<string>, rng: () => number = Math.random): string {
  for (let attempt = 0; attempt < 200; attempt++) {
    let code = '';
    for (let i = 0; i < SALOTTO_CODE_LENGTH; i++) {
      const idx = Math.floor(rng() * SALOTTO_CODE_ALPHABET.length) % SALOTTO_CODE_ALPHABET.length;
      code += SALOTTO_CODE_ALPHABET[idx];
    }
    if (!existing || !existing.has(code)) return code;
  }
  throw new Error('Could not generate a unique room code');
}

export function sanitizePlayerName(raw: unknown, fallback = 'Giocatore'): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, SALOTTO_MAX_NAME_LEN);
  return cleaned || fallback;
}

export function sanitizeSolutionText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, SALOTTO_MAX_SOLUTION_LEN);
}

export function sanitizeClientId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim();
  return /^[a-zA-Z0-9_-]{8,64}$/.test(cleaned) ? cleaned : '';
}

export function sanitizeGameSnapshot(raw: unknown): SalottoGameSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  const asStr = (v: unknown, max = 260) => (typeof v === 'string' ? v.slice(0, max) : '');
  const asNum = (v: unknown, def = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : def);
  const asBool = (v: unknown) => Boolean(v);
  const asStrArr = (v: unknown, maxItems = 30, maxLen = 24) =>
    Array.isArray(v) ? v.slice(0, maxItems).map(x => asStr(x, maxLen)) : [];
  const asNumArr = (v: unknown, maxItems = 12) =>
    Array.isArray(v) ? v.slice(0, maxItems).map(x => asNum(x)) : [];
  const asBoolArr = (v: unknown, maxItems = 12) =>
    Array.isArray(v) ? v.slice(0, maxItems).map(Boolean) : [];

  const boardMask: string[][] = Array.isArray(s.boardMask)
    ? s.boardMask
        .slice(0, 8)
        .map(row =>
          Array.isArray(row)
            ? row.slice(0, 16).map(cell => (typeof cell === 'string' ? cell.slice(0, 2) : ''))
            : [],
        )
    : [];

  const fqRaw = s.fq && typeof s.fq === 'object' ? (s.fq as Record<string, unknown>) : null;
  const fq = fqRaw ? { c: asNum(fqRaw.c), v: asNum(fqRaw.v) } : null;

  return {
    inGame: asBool(s.inGame),
    phase: asStr(s.phase, 24),
    lab: asStr(s.lab, 90),
    cur: Math.max(0, Math.floor(asNum(s.cur))),
    n: Math.max(0, Math.min(SALOTTO_MAX_PLAYERS, Math.floor(asNum(s.n)))),
    names: asStrArr(s.names, SALOTTO_MAX_PLAYERS, 24),
    cp: asBoolArr(s.cp, SALOTTO_MAX_PLAYERS),
    rs: asNumArr(s.rs, SALOTTO_MAX_PLAYERS),
    bank: asNumArr(s.bank, SALOTTO_MAX_PLAYERS),
    val: asNum(s.val),
    used: asStrArr(s.used, 30, 2),
    pend: asStrArr(s.pend, 10, 2),
    fq,
    canBuyVowel: asBool(s.canBuyVowel),
    canSolve: asBool(s.canSolve),
    solUsed: asBool(s.solUsed),
    last: asBool(s.last),
    fast: asBool(s.fast),
    ult: asBool(s.ult),
    expRun: asBool(s.expRun),
    final: asBool(s.final),
    fi: Math.floor(asNum(s.fi, -1)),
    jh: Math.floor(asNum(s.jh, -1)),
    out: asNumArr(s.out, SALOTTO_MAX_PLAYERS),
    tie: Array.isArray(s.tie) ? s.tie.slice(0, SALOTTO_MAX_PLAYERS).map(x => Math.floor(asNum(x))) : null,
    done: asBool(s.done),
    sv: asBoolArr(s.sv, 3),
    rev: asNumArr(s.rev, 3),
    cho: typeof s.cho === 'number' && Number.isFinite(s.cho) ? Math.floor(s.cho) : null,
    pz: asNumArr(s.pz, 3),
    msg: asStr(s.msg, 260),
    conLeft: asBool(s.conLeft),
    vowLeft: asBool(s.vowLeft),
    boardMask,
    ...(s.lang === 'en' || s.lang === 'it' ? { lang: s.lang } : {}),
  };
}

export function validateCommand(raw: unknown): SalottoCommandPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const c = raw as Record<string, unknown>;
  switch (c.action) {
    case 'spin':
    case 'buyVowel':
    case 'solveStart':
    case 'solveCancel':
    case 'pass':
    case 'buzz':
    case 'prizeKeep':
    case 'next':
      return { action: c.action };
    case 'pickLetter': {
      if (typeof c.letter !== 'string') return null;
      const letter = c.letter.toUpperCase().trim();
      if (!/^[A-Z]$/.test(letter)) return null;
      return { action: 'pickLetter', letter };
    }
    case 'solveSubmit': {
      const text = sanitizeSolutionText(c.text);
      if (!text) return null;
      return { action: 'solveSubmit', text };
    }
    case 'jolly': {
      if (typeof c.use !== 'boolean') return null;
      return { action: 'jolly', use: c.use };
    }
    case 'prizePick': {
      if (typeof c.index !== 'number' || !Number.isInteger(c.index) || c.index < 0 || c.index > 2) return null;
      return { action: 'prizePick', index: c.index };
    }
    default:
      return null;
  }
}

export function canSeatExecuteCommand(
  game: SalottoGameSnapshot | null,
  seatIndex: number,
  cmd: SalottoCommandPayload,
): boolean {
  if (!game || !game.inGame || seatIndex < 0 || seatIndex >= game.n) return false;
  if (game.cp[seatIndex]) return false;

  const isTurn = game.cur === seatIndex;
  const p = game.phase;

  if (cmd.action === 'buzz') {
    if (p !== 'fastrun') return false;
    if (game.out.includes(seatIndex)) return false;
    if (game.tie && !game.tie.includes(seatIndex)) return false;
    return true;
  }

  if (cmd.action === 'next') {
    return p === 'end' || (p === 'review' && isTurn);
  }

  if (!isTurn) return false;

  switch (cmd.action) {
    case 'spin':
      return p === 'spin' && !game.done && !game.last && !game.ult && game.conLeft;
    case 'pickLetter':
      return ['cons', 'vow', 'finalPick', 'ultPick', 'expPick'].includes(p) && !game.used.includes(cmd.letter);
    case 'buyVowel':
      return ((p === 'spin' && game.canBuyVowel) || (p === 'last' && game.canBuyVowel));
    case 'solveStart':
      return (
        p === 'spin' ||
        p === 'last' ||
        p === 'finalWait' ||
        p === 'ultSolve' ||
        p === 'expPick' ||
        (p === 'finalPick' && game.fi === 2)
      ) && game.canSolve;
    case 'solveSubmit':
    case 'solveCancel':
      return p === 'sol';
    case 'pass':
      return p === 'last';
    case 'jolly':
      return p === 'pen';
    case 'prizePick':
      return p === 'prize' && Boolean(game.sv[cmd.index]) && !game.rev.includes(cmd.index);
    case 'prizeKeep':
      return p === 'prize' && game.cho != null;
    default:
      return false;
  }
}

export function extractRoomCodeFromLocation(pathname: string, search: string): string | null {
  const m = pathname.match(/^\/join\/([a-zA-Z0-9]{1,8})\/?$/i);
  if (m) {
    const code = normalizeRoomCode(m[1]);
    return isValidRoomCode(code) ? code : null;
  }
  try {
    const params = new URLSearchParams(search || '');
    const roomParam = params.get('room');
    if (roomParam) {
      const code = normalizeRoomCode(roomParam);
      return isValidRoomCode(code) ? code : null;
    }
  } catch {}
  return null;
}

export function isJoinPathname(pathname: string): boolean {
  return /^\/join(\/[a-zA-Z0-9]{1,8})?\/?$/i.test(pathname);
}

export function extractRejoinTokenFromLocation(search: string): string | null {
  try {
    const params = new URLSearchParams(search || '');
    const tok = params.get('rejoin');
    if (tok && /^[a-f0-9]{16,64}$/i.test(tok.trim())) return tok.trim().toLowerCase();
  } catch {}
  return null;
}

export function sanitizeRejoinToken(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim().toLowerCase();
  return /^[a-f0-9]{16,64}$/.test(cleaned) ? cleaned : '';
}
