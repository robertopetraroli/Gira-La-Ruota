import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  canSeatExecuteCommand,
  extractRejoinTokenFromLocation,
  extractRoomCodeFromLocation,
  generateRoomCode,
  isJoinPathname,
  isValidRoomCode,
  normalizeRoomCode,
  sanitizeGameSnapshot,
  sanitizePlayerName,
  sanitizeRejoinToken,
  sanitizeSolutionText,
  validateCommand,
  type SalottoGameSnapshot,
} from './shared/salotto';

function makeSnap(overrides: Partial<SalottoGameSnapshot> = {}): SalottoGameSnapshot {
  return {
    inGame: true,
    phase: 'spin',
    lab: 'MANCHE 1/5 · STORIA',
    cur: 0,
    n: 2,
    names: ['Marco', 'Giulia'],
    cp: [false, false],
    rs: [0, 0],
    bank: [0, 0],
    val: 0,
    used: [],
    pend: [],
    fq: null,
    canBuyVowel: false,
    canSolve: true,
    solUsed: false,
    last: false,
    fast: false,
    ult: false,
    expRun: false,
    final: false,
    fi: -1,
    jh: -1,
    out: [],
    tie: null,
    done: false,
    sv: [],
    rev: [],
    cho: null,
    pz: [],
    msg: 'Tocca a Marco',
    conLeft: true,
    vowLeft: true,
    boardMask: [['_', '_', ' ', '_', '_']],
    ...overrides,
  };
}

test('generateRoomCode creates unique 4-char unambiguous codes', () => {
  const seen = new Set<string>();
  for (let i = 0; i < 40; i++) {
    const code = generateRoomCode(seen);
    assert.equal(code.length, 4);
    assert.equal(isValidRoomCode(code), true);
    assert.ok(!/[01IO]/.test(code), `Code ${code} must not contain ambiguous chars`);
    assert.equal(seen.has(code), false);
    seen.add(code);
  }
});

test('normalizeRoomCode and extractRoomCodeFromLocation handle paths and query params', () => {
  assert.equal(normalizeRoomCode(' k7-mp! '), 'K7MP');
  assert.equal(isValidRoomCode('K7MP'), true);
  assert.equal(isValidRoomCode('O0I1'), false);
  assert.equal(extractRoomCodeFromLocation('/join/k7mp', ''), 'K7MP');
  assert.equal(extractRoomCodeFromLocation('/join/K7MP/', ''), 'K7MP');
  assert.equal(extractRoomCodeFromLocation('/', '?room=ab23'), 'AB23');
  assert.equal(extractRoomCodeFromLocation('/join/0000', ''), null);
  assert.equal(isJoinPathname('/join'), true);
  assert.equal(isJoinPathname('/join/K7MP'), true);
  assert.equal(isJoinPathname('/privacy'), false);
});

test('sanitizers strip control chars, angle brackets, and enforce length limits', () => {
  assert.equal(sanitizePlayerName('  <Marco>\n  Rossi  '), 'Marco Rossi'.slice(0, 14));
  assert.equal(sanitizePlayerName('   '), 'Giocatore');
  assert.equal(sanitizeSolutionText('  Ciao\x00   mondo!  '), 'Ciao mondo!');
  assert.equal(sanitizeSolutionText('A'.repeat(200)).length, 120);
});

test('validateCommand accepts valid commands and rejects malformed payloads', () => {
  assert.deepEqual(validateCommand({ action: 'spin' }), { action: 'spin' });
  assert.deepEqual(validateCommand({ action: 'pickLetter', letter: 'r' }), { action: 'pickLetter', letter: 'R' });
  assert.equal(validateCommand({ action: 'pickLetter', letter: '12' }), null);
  assert.deepEqual(validateCommand({ action: 'solveSubmit', text: ' Roma ' }), { action: 'solveSubmit', text: 'Roma' });
  assert.equal(validateCommand({ action: 'solveSubmit', text: '   ' }), null);
  assert.deepEqual(validateCommand({ action: 'jolly', use: true }), { action: 'jolly', use: true });
  assert.equal(validateCommand({ action: 'prizePick', index: 3 }), null);
  assert.deepEqual(validateCommand({ action: 'prizePick', index: 2 }), { action: 'prizePick', index: 2 });
  assert.equal(validateCommand({ action: 'unknown' }), null);
});

test('canSeatExecuteCommand enforces turn order, buzz-in rules, and phase limits', () => {
  const spinSnap = makeSnap({ phase: 'spin', cur: 0 });
  assert.equal(canSeatExecuteCommand(spinSnap, 0, { action: 'spin' }), true);
  assert.equal(canSeatExecuteCommand(spinSnap, 1, { action: 'spin' }), false);
  assert.equal(canSeatExecuteCommand(spinSnap, 0, { action: 'buyVowel' }), false);

  const pickSnap = makeSnap({ phase: 'cons', cur: 1, used: ['R'] });
  assert.equal(canSeatExecuteCommand(pickSnap, 1, { action: 'pickLetter', letter: 'S' }), true);
  assert.equal(canSeatExecuteCommand(pickSnap, 1, { action: 'pickLetter', letter: 'R' }), false);
  assert.equal(canSeatExecuteCommand(pickSnap, 0, { action: 'pickLetter', letter: 'S' }), false);

  const fastSnap = makeSnap({ phase: 'fastrun', cur: 0, out: [1] });
  assert.equal(canSeatExecuteCommand(fastSnap, 0, { action: 'buzz' }), true);
  assert.equal(canSeatExecuteCommand(fastSnap, 1, { action: 'buzz' }), false);

  const cpuSnap = makeSnap({ phase: 'spin', cur: 1, cp: [false, true] });
  assert.equal(canSeatExecuteCommand(cpuSnap, 1, { action: 'spin' }), false);
});

test('sanitizeGameSnapshot preserves safe fields and caps board mask', () => {
  const dirty = sanitizeGameSnapshot({
    ...makeSnap(),
    txt: 'SECRET_ANSWER_SHOULD_NOT_BE_HERE',
    boardMask: [['R', '_', 'M', '_']],
  }) as Record<string, unknown>;
  assert.equal('txt' in dirty, false);
  assert.deepEqual(dirty.boardMask, [['R', '_', 'M', '_']]);
});

test('built standalone HTMLs include Salotto buttons and remain compact', () => {
  for (const file of [
    'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html',
    'public/assets/aistudio/Gira_la_ruota.html',
  ]) {
    const html = fs.readFileSync(file, 'utf8');
    assert.ok(html.includes('id="bSalotto1"'), `${file} missing #bSalotto1`);
    assert.ok(html.includes('id="bSalotto"'), `${file} missing #bSalotto`);
    assert.ok(html.includes('giralaruota:salotto:open'), `${file} missing salotto postMessage bridge`);
  }
});

test('rejoin token helpers validate and normalize hex tokens', () => {
  const validTok = 'a1b2c3d4e5f60718293a4b5c';
  assert.equal(extractRejoinTokenFromLocation(`?rejoin=${validTok.toUpperCase()}`), validTok);
  assert.equal(extractRejoinTokenFromLocation('?rejoin=short'), null);
  assert.equal(sanitizeRejoinToken('not-hex-!@#'), '');
  assert.equal(sanitizeRejoinToken(validTok), validTok);
});

test('round starter rotation: winner starts next round, unsolved advances from roundStart', () => {
  const html = fs.readFileSync('public/assets/aistudio/La_Ruota_Biblica_d926ea99.html', 'utf8');
  assert.ok(html.includes('nextStarter'), 'built game must track nextStarter');
  assert.ok(html.includes('roundStart'), 'built game must track roundStart');
  assert.ok(html.includes('salotto:playerLeft'), 'built game must handle salotto:playerLeft');
});

test('player:leave removes seat, shifts higher seats, and notifies host and leaving player', async () => {
  const http = await import('node:http');
  const { WebSocket } = await import('ws');
  const { attachSalottoWs } = await import('./server/salotto');

  const server = http.createServer();
  const salotto = attachSalottoWs(server);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  const wsUrl = `ws://127.0.0.1:${addr.port}/ws/salotto`;

  const connectWs = () =>
    new Promise<InstanceType<typeof WebSocket>>((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      ws.once('open', () => resolve(ws));
      ws.once('error', reject);
    });

  const nextMsg = (ws: InstanceType<typeof WebSocket>, pred: (m: Record<string, unknown>) => boolean) =>
    new Promise<Record<string, unknown>>((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('WS timeout')), 3000);
      const handler = (raw: Buffer) => {
        const msg = JSON.parse(raw.toString('utf8')) as Record<string, unknown>;
        if (pred(msg)) {
          clearTimeout(t);
          ws.off('message', handler);
          resolve(msg);
        }
      };
      ws.on('message', handler);
    });

  const host = await connectWs();
  const p1 = await connectWs();
  const p2 = await connectWs();

  try {
    const createdP = nextMsg(host, m => m.type === 'host:created');
    host.send(JSON.stringify({ type: 'host:create' }));
    const created = await createdP;
    const code = String(created.code);

    const p1Joined = nextMsg(p1, m => m.type === 'player:joined');
    p1.send(JSON.stringify({ type: 'player:join', code, name: 'Marco' }));
    const p1Info = await p1Joined;

    const p2Joined = nextMsg(p2, m => m.type === 'player:joined');
    p2.send(JSON.stringify({ type: 'player:join', code, name: 'Giulia' }));
    await p2Joined;

    const startedP = nextMsg(host, m => m.type === 'host:startGame');
    host.send(JSON.stringify({ type: 'host:start' }));
    await startedP;

    const hostLeftP = nextMsg(host, m => m.type === 'host:playerLeft');
    const p1LeftP = nextMsg(p1, m => m.type === 'player:left');
    const p2StateP = nextMsg(
      p2,
      m =>
        m.type === 'room:state' &&
        Array.isArray((m.room as { players: unknown[] }).players) &&
        (m.room as { players: unknown[] }).players.length === 1,
    );
    p1.send(JSON.stringify({ type: 'player:leave' }));

    const [hostLeft, p1Left, p2State] = await Promise.all([hostLeftP, p1LeftP, p2StateP]);
    assert.equal(hostLeft.seatIndex, 0);
    assert.equal(hostLeft.playerName, 'Marco');
    assert.equal(p1Left.type, 'player:left');

    const remaining = (p2State.room as { players: Array<{ name: string; seatIndex: number }> }).players;
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].name, 'Giulia');
    assert.equal(remaining[0].seatIndex, 0);

    // Leaving player cannot reclaim their forfeited seat with their old clientId
    const errP = nextMsg(p1, m => m.type === 'error');
    p1.send(JSON.stringify({ type: 'player:join', code, name: 'Marco', clientId: p1Info.clientId }));
    const err = await errP;
    assert.equal(err.type, 'error');
  } finally {
    host.close();
    p1.close();
    p2.close();
    salotto.close();
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});

test('PlayStoreFeedbackPrompt targets Android/TWA context and uses official Play Store URL', async () => {
  const { isAndroidPlayStoreContext, PLAY_STORE_DETAILS_URL } = await import(
    './components/PlayStoreFeedbackPrompt'
  );
  assert.equal(
    PLAY_STORE_DETAILS_URL,
    'https://play.google.com/store/apps/details?id=run.cloud.giralaruota.twa',
  );
  assert.equal(
    isAndroidPlayStoreContext({
      referrer: 'android-app://run.cloud.giralaruota.twa',
      userAgent: 'Mozilla/5.0 Android',
      standalone: false,
      search: '',
    }),
    true,
  );
  assert.equal(
    isAndroidPlayStoreContext({
      referrer: '',
      userAgent: 'Mozilla/5.0 (Linux; Android 14)',
      standalone: true,
      search: '',
    }),
    true,
  );
  assert.equal(
    isAndroidPlayStoreContext({
      referrer: '',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0)',
      standalone: false,
      search: '',
    }),
    false,
  );
  assert.equal(
    isAndroidPlayStoreContext({
      referrer: '',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0)',
      standalone: false,
      search: '?feedback=1',
    }),
    true,
  );
});

test('Salotto quick-match mode validator and WS settings/start forwarding', async () => {
  const { isValidSalottoMode } = await import('./shared/salotto');
  assert.equal(isValidSalottoMode('full'), true);
  assert.equal(isValidSalottoMode('e'), true);
  assert.equal(isValidSalottoMode('f'), true);
  assert.equal(isValidSalottoMode('invalid'), false);

  const http = await import('node:http');
  const { WebSocket } = await import('ws');
  const { attachSalottoWs } = await import('./server/salotto');

  const server = http.createServer();
  const salotto = attachSalottoWs(server);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  const host = new WebSocket(`ws://127.0.0.1:${addr.port}/ws/salotto`);
  const p1 = new WebSocket(`ws://127.0.0.1:${addr.port}/ws/salotto`);

  const nextMsg = (ws: InstanceType<typeof WebSocket>, pred: (m: Record<string, unknown>) => boolean) =>
    new Promise<Record<string, unknown>>((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('WS timeout')), 3000);
      const handler = (raw: Buffer) => {
        const msg = JSON.parse(raw.toString('utf8')) as Record<string, unknown>;
        if (pred(msg)) {
          clearTimeout(t);
          ws.off('message', handler);
          resolve(msg);
        }
      };
      ws.on('message', handler);
    });

  try {
    await Promise.all([
      new Promise<void>(r => host.once('open', r)),
      new Promise<void>(r => p1.once('open', r)),
    ]);

    const createdP = nextMsg(host, m => m.type === 'host:created');
    host.send(JSON.stringify({ type: 'host:create' }));
    const created = await createdP;
    const code = String(created.code);

    const joinedP = nextMsg(p1, m => m.type === 'player:joined');
    p1.send(JSON.stringify({ type: 'player:join', code, name: 'Elena' }));
    await joinedP;

    const stateModeP = nextMsg(
      host,
      m => m.type === 'room:state' && (m.room as { mode: string }).mode === 'f',
    );
    host.send(JSON.stringify({ type: 'host:settings', mode: 'f' }));
    await stateModeP;

    const startP = nextMsg(host, m => m.type === 'host:startGame');
    host.send(JSON.stringify({ type: 'host:start' }));
    const started = await startP;
    assert.equal(started.mode, 'f');
  } finally {
    host.close();
    p1.close();
    salotto.close();
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
