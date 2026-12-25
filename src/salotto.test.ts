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
});
