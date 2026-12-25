import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { WifiOff, Hand, RotateCw, ArrowLeft, Mic, MicOff, RefreshCw, LogOut } from 'lucide-react';
import {
  isValidRoomCode,
  normalizeRoomCode,
  SALOTTO_MAX_NAME_LEN,
  SALOTTO_WS_PATH,
  type SalottoCommandPayload,
  type SalottoRoomPublicState,
  type SalottoServerMsg,
} from '../shared/salotto';

const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);

interface SpeechRecResultLike {
  0: { transcript: string };
}
interface SpeechRecEventLike {
  results: ArrayLike<SpeechRecResultLike>;
}
interface SpeechRecLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechRecEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type SpeechRecCtor = new () => SpeechRecLike;

function getSpeechRecognitionCtor(): SpeechRecCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecCtor;
    webkitSpeechRecognition?: SpeechRecCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

interface SalottoControllerViewProps {
  initialCode: string | null;
  initialRejoinToken: string | null;
  onExit: () => void;
}

function getWsUrl(): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}${SALOTTO_WS_PATH}`;
}

export function SalottoControllerView({
  initialCode,
  initialRejoinToken,
  onExit,
}: SalottoControllerViewProps) {
  const [codeInput, setCodeInput] = useState(initialCode || '');
  const [nameInput, setNameInput] = useState(() => {
    try {
      return localStorage.getItem('rb_salotto_name') || '';
    } catch {
      return '';
    }
  });
  const [connected, setConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [joined, setJoined] = useState(false);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [seatIndex, setSeatIndex] = useState<number>(-1);
  const [room, setRoom] = useState<SalottoRoomPublicState | null>(null);
  const [error, setError] = useState('');
  const [closedMsg, setClosedMsg] = useState('');
  const [solutionText, setSolutionText] = useState('');
  const [joining, setJoining] = useState(false);
  const [listening, setListening] = useState(false);
  const [micNote, setMicNote] = useState('');
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const clientIdRef = useRef<string>('');
  const sessionRef = useRef<{ code: string; name: string; rejoinToken?: string } | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const unmountedRef = useRef(false);
  const autoRejoinTriedRef = useRef(false);
  const speechRecRef = useRef<SpeechRecLike | null>(null);
  const playerIdRef = useRef<string | null>(null);
  const leftFromGameRef = useRef(false);

  useEffect(() => {
    playerIdRef.current = playerId;
  }, [playerId]);

  const stopMic = useCallback(() => {
    const rec = speechRecRef.current;
    speechRecRef.current = null;
    if (rec) {
      try {
        rec.abort();
      } catch {}
    }
    setListening(false);
  }, []);

  const clearReconnect = () => {
    if (reconnectTimerRef.current != null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  };

  const connectAndSendJoin = useCallback((code: string, name: string, rejoinToken?: string) => {
    if (unmountedRef.current) return;
    if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)) {
      try {
        wsRef.current.close();
      } catch {}
    }

    const ws = new WebSocket(getWsUrl());
    wsRef.current = ws;

    ws.onopen = () => {
      if (unmountedRef.current) {
        ws.close();
        return;
      }
      setConnected(true);
      setReconnecting(false);
      setError('');
      ws.send(
        JSON.stringify({
          type: 'player:join',
          code,
          name,
          ...(clientIdRef.current ? { clientId: clientIdRef.current } : {}),
          ...(rejoinToken ? { rejoinToken } : {}),
        }),
      );
    };

    ws.onmessage = event => {
      let msg: SalottoServerMsg;
      try {
        msg = JSON.parse(String(event.data)) as SalottoServerMsg;
      } catch {
        return;
      }
      if (msg.type === 'player:joined') {
        setJoining(false);
        setJoined(true);
        setReconnecting(false);
        setClosedMsg('');
        setError('');
        setPlayerId(msg.playerId);
        clientIdRef.current = msg.clientId;
        setSeatIndex(msg.seatIndex);
        setRoom(msg.room);
        if (sessionRef.current) {
          sessionRef.current = { code: msg.room.code, name: sessionRef.current.name };
        }
        // Strip single-use rejoin token from URL after reclaiming the seat
        try {
          if (window.location.search.includes('rejoin=')) {
            window.history.replaceState({}, '', `/join/${msg.room.code}`);
          }
        } catch {}
      } else if (msg.type === 'room:state') {
        setRoom(msg.room);
        const me = msg.room.players.find(p => p.id === playerIdRef.current);
        if (me) setSeatIndex(me.seatIndex);
      } else if (msg.type === 'player:kicked') {
        sessionRef.current = null;
        setJoined(false);
        setRoom(null);
        setReconnecting(false);
        setLeaveConfirmOpen(false);
        stopMic();
        setClosedMsg('Sei stato rimosso dalla sala dall’host.');
      } else if (msg.type === 'player:left') {
        const fromGame = leftFromGameRef.current;
        leftFromGameRef.current = false;
        sessionRef.current = null;
        setJoined(false);
        setRoom(null);
        setPlayerId(null);
        setSeatIndex(-1);
        setReconnecting(false);
        setLeaveConfirmOpen(false);
        stopMic();
        setClosedMsg(
          fromGame
            ? 'Hai abbandonato la partita. Gli eventuali punti accumulati sono stati azzerati.'
            : 'Hai lasciato la sala.',
        );
      } else if (msg.type === 'room:closed') {
        sessionRef.current = null;
        setJoined(false);
        setRoom(null);
        setReconnecting(false);
        setLeaveConfirmOpen(false);
        stopMic();
        setClosedMsg(msg.reason || 'La sala è stata chiusa.');
      } else if (msg.type === 'error') {
        setJoining(false);
        setError(msg.message);
      }
    };

    ws.onclose = () => {
      if (unmountedRef.current) return;
      setConnected(false);
      if (sessionRef.current) {
        setReconnecting(true);
        clearReconnect();
        reconnectTimerRef.current = window.setTimeout(() => {
          if (sessionRef.current && !unmountedRef.current) {
            connectAndSendJoin(sessionRef.current.code, sessionRef.current.name);
          }
        }, 2000);
      } else {
        setJoining(false);
      }
    };

    ws.onerror = () => {
      setJoining(false);
    };
  }, [stopMic]);

  // Automatic one-tap rejoin when opening /join/<CODE>?rejoin=<TOKEN>
  useEffect(() => {
    if (autoRejoinTriedRef.current) return;
    if (initialCode && initialRejoinToken && isValidRoomCode(initialCode)) {
      autoRejoinTriedRef.current = true;
      setJoining(true);
      sessionRef.current = {
        code: initialCode,
        name: nameInput.trim().slice(0, SALOTTO_MAX_NAME_LEN) || 'Giocatore',
        rejoinToken: initialRejoinToken,
      };
      connectAndSendJoin(initialCode, sessionRef.current.name, initialRejoinToken);
    }
  }, [initialCode, initialRejoinToken, nameInput, connectAndSendJoin]);

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      clearReconnect();
      stopMic();
      try {
        wsRef.current?.close();
      } catch {}
    };
  }, [stopMic]);

  const gamePhase = room?.game?.phase || '';
  useEffect(() => {
    if (gamePhase !== 'sol') {
      stopMic();
      setMicNote('');
    }
  }, [gamePhase, stopMic]);

  const handleManualReconnect = () => {
    if (!sessionRef.current) return;
    clearReconnect();
    setReconnecting(true);
    setError('');
    connectAndSendJoin(sessionRef.current.code, sessionRef.current.name);
  };

  const sendCmd = (cmd: SalottoCommandPayload) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      setReconnecting(true);
      setError('Connessione assente: premi «Riconnetti ora».');
      return;
    }
    setError('');
    ws.send(JSON.stringify({ type: 'player:cmd', cmd }));
  };

  const handleConfirmLeave = () => {
    leftFromGameRef.current = Boolean(room?.status === 'playing' && game?.inGame);
    stopMic();
    setLeaveConfirmOpen(false);
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'player:leave' }));
      return;
    }
    sessionRef.current = null;
    setJoined(false);
    setRoom(null);
    setPlayerId(null);
    setSeatIndex(-1);
    setReconnecting(false);
    setClosedMsg(
      leftFromGameRef.current
        ? 'Hai abbandonato la partita. Gli eventuali punti accumulati sono stati azzerati.'
        : 'Hai lasciato la sala.',
    );
    leftFromGameRef.current = false;
  };

  const handleHeaderBack = () => {
    if (joined && room?.status === 'playing' && game?.inGame) {
      setLeaveConfirmOpen(true);
      return;
    }
    if (joined) {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(JSON.stringify({ type: 'player:leave' }));
        } catch {}
      }
      sessionRef.current = null;
    }
    onExit();
  };

  const handleJoinSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanCode = normalizeRoomCode(codeInput);
    const cleanName = nameInput.trim().slice(0, SALOTTO_MAX_NAME_LEN);
    if (!isValidRoomCode(cleanCode)) {
      setError('Inserisci un codice sala valido di 4 caratteri.');
      return;
    }
    if (!cleanName) {
      setError('Scrivi il tuo nome per entrare.');
      return;
    }
    try {
      localStorage.setItem('rb_salotto_name', cleanName);
    } catch {}
    setError('');
    setClosedMsg('');
    setJoining(true);
    sessionRef.current = { code: cleanCode, name: cleanName };
    connectAndSendJoin(cleanCode, cleanName);
  };

  const handleSolveSubmit = (e: FormEvent) => {
    e.preventDefault();
    stopMic();
    const clean = solutionText.trim();
    if (!clean) return;
    sendCmd({ action: 'solveSubmit', text: clean });
    setSolutionText('');
    setMicNote('');
  };

  const toggleDictation = () => {
    if (listening) {
      try {
        speechRecRef.current?.stop();
      } catch {}
      stopMic();
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setMicNote('Microfono diretto non disponibile su questo browser: usa il tasto 🎤 della tastiera del telefono.');
      return;
    }
    setMicNote('');
    try {
      const rec = new Ctor();
      speechRecRef.current = rec;
      rec.lang = room?.game?.lang === 'en' ? 'en-US' : 'it-IT';
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.onresult = (event: SpeechRecEventLike) => {
        let txt = '';
        for (let i = 0; i < event.results.length; i++) {
          txt += event.results[i][0].transcript + ' ';
        }
        setSolutionText(txt.trim());
      };
      rec.onerror = () => {
        setListening(false);
        speechRecRef.current = null;
        setMicNote('Accesso al microfono negato o non disponibile: usa il tasto 🎤 della tastiera.');
      };
      rec.onend = () => {
        setListening(false);
        speechRecRef.current = null;
      };
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
      speechRecRef.current = null;
      setMicNote('Impossibile avviare il microfono: usa il tasto 🎤 della tastiera del telefono.');
    }
  };

  const me = room?.players.find(p => p.id === playerId) || null;
  const game = room?.game || null;
  const activeSeat = seatIndex >= 0 ? seatIndex : me?.seatIndex ?? -1;
  const isMyTurn = Boolean(game && game.inGame && game.cur === activeSeat && !game.cp[activeSeat]);
  const myRoundScore = game && activeSeat >= 0 ? game.rs[activeSeat] || 0 : 0;
  const myBankScore = game && activeSeat >= 0 ? game.bank[activeSeat] || 0 : 0;
  const myOut = Boolean(game && activeSeat >= 0 && game.out.includes(activeSeat));
  const canBuzz = Boolean(
    game &&
      game.phase === 'fastrun' &&
      !myOut &&
      (!game.tie || game.tie.includes(activeSeat)),
  );
  const currentName = game ? game.names[game.cur] || '—' : '';

  const p = game?.phase || '';
  const showKeyboard = isMyTurn && ['cons', 'vow', 'finalPick', 'ultPick', 'expPick'].includes(p);

  return (
    <div className="flex min-h-[100dvh] w-full flex-col bg-[#0d0a24] pt-[env(safe-area-inset-top,0px)] pr-[env(safe-area-inset-right,0px)] pb-[env(safe-area-inset-bottom,0px)] pl-[env(safe-area-inset-left,0px)] text-white">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#150f36] px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={handleHeaderBack}
            aria-label="Torna al gioco"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-200 hover:bg-white/15"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <span className="truncate text-sm font-extrabold text-amber-300">✦ Gira la ruota</span>
        </div>
        {joined && room && (
          <div className="flex shrink-0 items-center gap-1.5">
            <span className="rounded-lg border border-amber-300/40 bg-amber-400/10 px-2 py-0.5 font-mono text-xs font-bold text-amber-200">
              {room.code}
            </span>
            {me && (
              <span
                className="max-w-[92px] truncate rounded-lg px-2 py-0.5 text-xs font-bold text-white"
                style={{ backgroundColor: me.color }}
              >
                {me.name}
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                if (room.status === 'playing' && game?.inGame) {
                  setLeaveConfirmOpen(true);
                } else {
                  handleConfirmLeave();
                }
              }}
              aria-label="Abbandona partita"
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-rose-400/50 bg-rose-600/20 px-2 text-xs font-bold text-rose-200 transition hover:bg-rose-600/35 active:scale-95"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden min-[360px]:inline">Esci</span>
            </button>
          </div>
        )}
      </header>

      {(reconnecting || (joined && !connected)) && (
        <div className="flex flex-wrap items-center justify-center gap-2 bg-amber-500/20 px-3 py-2 text-xs font-bold text-amber-100">
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>Connessione persa</span>
          <button
            type="button"
            onClick={handleManualReconnect}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1 text-xs font-extrabold text-[#150f36] shadow hover:bg-amber-300 active:scale-95"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Riconnetti ora
          </button>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 p-4">
        {!joined ? (
          <div className="my-auto rounded-2xl border border-amber-400/35 bg-[#1a1440] p-5 shadow-xl">
            <h1 className="text-center text-xl font-extrabold text-amber-300">
              Entra nella sala
            </h1>
            <p className="mt-1 text-center text-xs text-slate-300">
              Usa il telefono come pulsantiera mentre guardi il tabellone sullo schermo grande.
            </p>

            {closedMsg && (
              <div className="mt-3 rounded-xl border border-amber-400/40 bg-amber-950/50 px-3 py-2 text-center text-xs text-amber-100">
                {closedMsg}
              </div>
            )}
            {error && (
              <div className="mt-3 rounded-xl border border-rose-400/40 bg-rose-950/60 px-3 py-2 text-center text-xs text-rose-100">
                {error}
              </div>
            )}

            <form onSubmit={handleJoinSubmit} className="mt-4 flex flex-col gap-3">
              <div>
                <label htmlFor="join-code" className="mb-1 block text-xs font-bold text-slate-200">
                  Codice sala (4 caratteri)
                </label>
                <input
                  id="join-code"
                  type="text"
                  value={codeInput}
                  onChange={e => setCodeInput(normalizeRoomCode(e.target.value))}
                  placeholder="ES. K7MP"
                  maxLength={4}
                  autoCapitalize="characters"
                  autoComplete="off"
                  className="w-full rounded-xl border border-white/25 bg-[#0d0a24] px-3 py-3 text-center font-mono text-2xl font-black tracking-[0.25em] text-amber-300 uppercase focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="join-name" className="mb-1 block text-xs font-bold text-slate-200">
                  Il tuo nome
                </label>
                <input
                  id="join-name"
                  type="text"
                  value={nameInput}
                  onChange={e => setNameInput(e.target.value.slice(0, SALOTTO_MAX_NAME_LEN))}
                  placeholder="Es. Marco"
                  maxLength={SALOTTO_MAX_NAME_LEN}
                  autoComplete="given-name"
                  className="w-full rounded-xl border border-white/25 bg-[#0d0a24] px-3.5 py-3 text-base font-bold text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={joining}
                className="mt-1 w-full cursor-pointer rounded-xl bg-gradient-to-b from-amber-400 to-amber-500 px-4 py-3.5 text-base font-extrabold text-[#150f36] shadow-lg transition hover:from-amber-300 hover:to-amber-400 active:scale-[0.98] disabled:opacity-50"
              >
                {joining ? 'Connessione…' : 'ENTRA IN SALA'}
              </button>
            </form>
          </div>
        ) : room?.status !== 'playing' || !game || !game.inGame ? (
          /* Lobby Waiting View */
          <div className="my-auto flex flex-col gap-4 rounded-2xl border border-white/15 bg-[#1a1440] p-5 text-center shadow-xl">
            <div
              className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl text-2xl font-black shadow-lg"
              style={{ backgroundColor: me?.color || '#e0189a' }}
            >
              {(me?.name || '?').charAt(0).toUpperCase()}
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-amber-300">Ciao {me?.name}!</h1>
              <p className="mt-1 text-sm text-slate-200">
                Sei dentro la sala <span className="font-mono font-bold text-white">{room?.code}</span>.
                In attesa che l’host avvii la partita…
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/20 p-3 text-left">
              <div className="mb-2 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                Giocatori presenti ({room?.players.length || 0})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {room?.players.map(pl => (
                  <span
                    key={pl.id}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold text-white"
                    style={{ backgroundColor: pl.color }}
                  >
                    {pl.name}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* Active Game Controller View */
          <div className="flex flex-1 flex-col gap-3">
            {/* Personal Score Card */}
            <div
              className="flex items-center justify-between rounded-2xl border-2 px-4 py-2.5 shadow-md transition"
              style={{
                backgroundColor: me?.color || '#2f2670',
                borderColor: isMyTurn || canBuzz ? '#ffd400' : 'rgba(255,255,255,0.25)',
              }}
            >
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-white/90 uppercase">
                  {isMyTurn ? '▶ È il tuo turno!' : canBuzz ? '⚡ Round veloce!' : `Turno di ${currentName}`}
                  {game.jh === activeSeat ? ' 🃏' : ''}
                </div>
                <div className="font-mono text-2xl font-black leading-tight text-white tabular-nums">
                  {myRoundScore.toLocaleString('it-IT')}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] font-semibold text-white/80">Totale partita</div>
                <div className="font-mono text-base font-extrabold text-amber-200 tabular-nums">
                  {myBankScore.toLocaleString('it-IT')}
                </div>
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-400/40 bg-rose-950/60 px-3 py-2 text-center text-xs text-rose-100">
                {error}
              </div>
            )}

            {/* Topic + Mini Masked Board */}
            {game.lab && (
              <div className="rounded-2xl border border-white/15 bg-[#150f36] p-3">
                <div className="mb-2 truncate text-center text-[11px] font-extrabold tracking-wide text-amber-300 uppercase">
                  {game.lab}
                </div>
                {game.boardMask.length > 0 && (
                  <div className="flex flex-col items-center gap-1 font-mono text-xs font-black">
                    {game.boardMask.map((row, ri) => (
                      <div key={ri} className="flex flex-wrap justify-center gap-0.5">
                        {row.map((cell, ci) =>
                          cell === ' ' ? (
                            <span key={ci} className="w-2.5" />
                          ) : (
                            <span
                              key={ci}
                              className={`flex h-6 w-5 items-center justify-center rounded-sm text-[11px] ${
                                cell === '_'
                                  ? 'border border-blue-400/40 bg-blue-900/70 text-transparent'
                                  : 'bg-white text-slate-900'
                              }`}
                            >
                              {cell === '_' ? '·' : cell}
                            </span>
                          ),
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Interactive Controller Zone */}
            <div className="flex flex-1 flex-col justify-center gap-2.5">
              {/* Round Veloce Buzzer */}
              {game.phase === 'fastrun' && (
                canBuzz ? (
                  <button
                    type="button"
                    onClick={() => sendCmd({ action: 'buzz' })}
                    className="flex min-h-[140px] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl border-4 border-amber-300 bg-gradient-to-b from-pink-500 to-rose-700 p-6 text-center shadow-2xl transition active:scale-95"
                  >
                    <Hand className="h-12 w-12 text-amber-200" />
                    <span className="text-2xl font-black tracking-wide text-white">
                      PRENOTA!
                    </span>
                    <span className="text-xs font-bold text-amber-100">
                      Tocca subito appena sai la frase
                    </span>
                  </button>
                ) : (
                  <div className="rounded-2xl border border-white/15 bg-white/5 p-5 text-center text-sm text-slate-300">
                    {myOut
                      ? 'Sei fuori da questa frase. Attendi il prossimo tabellone!'
                      : 'Osserva il tabellone sullo schermo…'}
                  </div>
                )
              )}

              {/* Classic Spin Phase */}
              {isMyTurn && p === 'spin' && !game.done && (
                <>
                  {game.conLeft && !game.last && !game.ult && (
                    <button
                      type="button"
                      onClick={() => sendCmd({ action: 'spin' })}
                      className="flex min-h-[112px] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl border-4 border-amber-300 bg-gradient-to-b from-amber-400 to-amber-500 p-5 text-[#150f36] shadow-2xl transition hover:from-amber-300 active:scale-95"
                    >
                      <RotateCw className="h-9 w-9" />
                      <span className="text-xl font-black tracking-wide">GIRA LA RUOTA</span>
                    </button>
                  )}
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={!game.canBuyVowel}
                      onClick={() => sendCmd({ action: 'buyVowel' })}
                      className="min-h-[54px] cursor-pointer rounded-2xl border border-white/20 bg-indigo-700 px-3 py-3 text-sm font-extrabold text-white shadow transition hover:bg-indigo-600 disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      VOCALE (−250)
                    </button>
                    <button
                      type="button"
                      disabled={!game.canSolve}
                      onClick={() => sendCmd({ action: 'solveStart' })}
                      className="min-h-[54px] cursor-pointer rounded-2xl border border-pink-300/40 bg-pink-600 px-3 py-3 text-sm font-extrabold text-white shadow transition hover:bg-pink-500 disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      {game.solUsed ? 'TENTATIVO USATO' : 'RISOLVI'}
                    </button>
                  </div>
                </>
              )}

              {/* Letter Selection Keyboard */}
              {showKeyboard && (
                <div className="rounded-2xl border border-white/15 bg-[#1a1440] p-3">
                  <div className="mb-2 text-center text-xs font-bold text-amber-200">
                    {p === 'cons' && `Scegli una consonante (${game.val} pt ciascuna)`}
                    {p === 'vow' && 'Scegli una vocale'}
                    {p === 'expPick' && 'EXPRESS! Chiama una lettera o risolvi'}
                    {p === 'ultPick' && `Ultimo round: chiama una lettera (${game.val} pt)`}
                    {p === 'finalPick' &&
                      (game.fq
                        ? game.fi === 0
                          ? `Scegli ${game.fq.c} cons. e ${game.fq.v} voc.`
                          : `Chiama una lettera (${game.fq.v} vocale rimasta)`
                        : 'Scegli una lettera')}
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {ALPHA.filter(l => {
                      const isV = VOWELS.has(l);
                      if (p === 'cons' && isV) return false;
                      if (p === 'vow' && !isV) return false;
                      return true;
                    }).map(l => {
                      const isV = VOWELS.has(l);
                      const disabled =
                        game.used.includes(l) ||
                        game.pend.includes(l) ||
                        (p === 'finalPick' && game.fq ? (isV ? game.fq.v <= 0 : game.fq.c <= 0) : false);
                      return (
                        <button
                          key={l}
                          type="button"
                          disabled={disabled}
                          onClick={() => sendCmd({ action: 'pickLetter', letter: l })}
                          className="flex h-12 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-[#2f2670] text-lg font-extrabold text-white transition active:scale-90 disabled:cursor-not-allowed disabled:opacity-25"
                        >
                          {l}
                        </button>
                      );
                    })}
                  </div>
                  {(p === 'expPick' || (p === 'finalPick' && game.fi === 2)) && game.canSolve && (
                    <button
                      type="button"
                      onClick={() => sendCmd({ action: 'solveStart' })}
                      className="mt-3 min-h-[48px] w-full cursor-pointer rounded-xl bg-pink-600 px-4 py-2.5 text-sm font-extrabold text-white shadow"
                    >
                      DO LA SOLUZIONE
                    </button>
                  )}
                </div>
              )}

              {/* Private Solution Form with Microphone Dictation */}
              {isMyTurn && p === 'sol' && (
                <form
                  onSubmit={handleSolveSubmit}
                  className="flex flex-col gap-2.5 rounded-2xl border border-amber-300/40 bg-[#1a1440] p-4 shadow-lg"
                >
                  <label htmlFor="salotto-sol" className="text-center text-xs font-bold text-amber-200">
                    Scrivi o detta la soluzione (solo tu la vedi finché confermi)
                  </label>
                  <input
                    id="salotto-sol"
                    type="text"
                    value={solutionText}
                    onChange={e => setSolutionText(e.target.value)}
                    placeholder="Scrivi o premi «Detta»…"
                    autoComplete="off"
                    autoFocus
                    className="w-full rounded-xl border border-white/25 bg-[#0d0a24] px-3 py-3 text-base font-bold text-white focus:border-amber-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={toggleDictation}
                    aria-pressed={listening}
                    className={`inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-extrabold transition active:scale-[0.98] ${
                      listening
                        ? 'animate-pulse border-rose-300 bg-rose-600 text-white'
                        : 'border-sky-300/40 bg-sky-700 text-white hover:bg-sky-600'
                    }`}
                  >
                    {listening ? (
                      <>
                        <MicOff className="h-4 w-4" />
                        Ascolto… tocca per fermare
                      </>
                    ) : (
                      <>
                        <Mic className="h-4 w-4" />
                        Detta con il microfono
                      </>
                    )}
                  </button>
                  {micNote && (
                    <p className="text-center text-[11px] leading-snug text-amber-200">{micNote}</p>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="submit"
                      className="min-h-[48px] cursor-pointer rounded-xl bg-gradient-to-b from-amber-400 to-amber-500 px-3 py-2.5 text-sm font-extrabold text-[#150f36]"
                    >
                      CONFERMA
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        stopMic();
                        setSolutionText('');
                        setMicNote('');
                        sendCmd({ action: 'solveCancel' });
                      }}
                      className="min-h-[48px] cursor-pointer rounded-xl bg-white/10 px-3 py-2.5 text-sm font-bold text-white"
                    >
                      {game.final ? 'Salta ▶' : 'Annulla'}
                    </button>
                  </div>
                </form>
              )}

              {/* Last Consonants Phase */}
              {isMyTurn && p === 'last' && (
                <div className="flex flex-col gap-2.5">
                  <button
                    type="button"
                    disabled={!game.canSolve}
                    onClick={() => sendCmd({ action: 'solveStart' })}
                    className="min-h-[56px] w-full cursor-pointer rounded-2xl bg-pink-600 px-4 py-3 text-base font-extrabold text-white shadow disabled:opacity-35"
                  >
                    {game.solUsed ? 'TENTATIVO USATO' : 'DO LA SOLUZIONE'}
                  </button>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={!game.canBuyVowel}
                      onClick={() => sendCmd({ action: 'buyVowel' })}
                      className="min-h-[50px] cursor-pointer rounded-2xl bg-indigo-700 px-3 py-2.5 text-sm font-bold text-white disabled:opacity-35"
                    >
                      VOCALE (−250)
                    </button>
                    <button
                      type="button"
                      onClick={() => sendCmd({ action: 'pass' })}
                      className="min-h-[50px] cursor-pointer rounded-2xl bg-white/10 px-3 py-2.5 text-sm font-bold text-white"
                    >
                      PASSO
                    </button>
                  </div>
                </div>
              )}

              {/* Jolly Choice */}
              {isMyTurn && p === 'pen' && (
                <div className="flex flex-col gap-2.5 rounded-2xl border border-amber-300/40 bg-[#1a1440] p-4">
                  <p className="text-center text-sm font-bold text-amber-200">
                    Vuoi usare il tuo Jolly per salvare il turno?
                  </p>
                  <button
                    type="button"
                    onClick={() => sendCmd({ action: 'jolly', use: true })}
                    className="min-h-[54px] w-full cursor-pointer rounded-2xl bg-gradient-to-b from-amber-400 to-amber-500 text-base font-extrabold text-[#150f36]"
                  >
                    🃏 USA IL JOLLY
                  </button>
                  <button
                    type="button"
                    onClick={() => sendCmd({ action: 'jolly', use: false })}
                    className="min-h-[48px] w-full cursor-pointer rounded-2xl bg-white/10 text-sm font-bold text-white"
                  >
                    NO, ACCETTO
                  </button>
                </div>
              )}

              {/* Final Solve Button */}
              {isMyTurn && (p === 'finalWait' || p === 'ultSolve') && (
                <button
                  type="button"
                  onClick={() => sendCmd({ action: 'solveStart' })}
                  className="min-h-[92px] w-full cursor-pointer rounded-3xl border-4 border-amber-300 bg-gradient-to-b from-pink-500 to-pink-700 p-5 text-xl font-black text-white shadow-2xl active:scale-95"
                >
                  DO LA SOLUZIONE
                </button>
              )}

              {/* Final Prize Envelopes */}
              {isMyTurn && p === 'prize' && (
                <div className="flex flex-col gap-2.5">
                  <p className="text-center text-sm font-bold text-amber-200">
                    Scegli una busta premio!
                  </p>
                  {[0, 1, 2].map(k => {
                    const unlocked = Boolean(game.sv[k]);
                    const revealed = game.rev.includes(k);
                    return (
                      <button
                        key={k}
                        type="button"
                        disabled={!unlocked || revealed}
                        onClick={() => sendCmd({ action: 'prizePick', index: k })}
                        className="min-h-[56px] w-full cursor-pointer rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 px-4 py-3 text-base font-extrabold text-[#2a1a00] shadow disabled:opacity-40"
                      >
                        {unlocked ? '🎁 ' : '🔒 '}Busta {k + 1}
                        {revealed && game.pz[k] != null ? `: ${game.pz[k].toLocaleString('it-IT')}` : ''}
                      </button>
                    );
                  })}
                  {game.cho != null && (
                    <button
                      type="button"
                      onClick={() => sendCmd({ action: 'prizeKeep' })}
                      className="min-h-[50px] w-full cursor-pointer rounded-2xl border border-emerald-400/50 bg-emerald-700 px-4 py-2.5 text-sm font-extrabold text-white"
                    >
                      ✅ TIENI LA BUSTA {game.cho + 1}
                    </button>
                  )}
                </div>
              )}

              {/* Advance Button */}
              {((p === 'review' && isMyTurn) || p === 'end') && (
                <button
                  type="button"
                  onClick={() => sendCmd({ action: 'next' })}
                  className="min-h-[56px] w-full cursor-pointer rounded-2xl bg-gradient-to-b from-amber-400 to-amber-500 px-4 py-3 text-base font-extrabold text-[#150f36] shadow-lg"
                >
                  {p === 'review' ? 'AVANTI ▶' : 'PROSSIMA FRASE ▶'}
                </button>
              )}

              {/* Waiting for another player / animation */}
              {!isMyTurn && game.phase !== 'fastrun' && game.phase !== 'end' && (
                <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-6 text-center">
                  <p className="text-sm font-bold text-slate-200">
                    {game.phase === 'end2'
                      ? 'Partita conclusa! Guarda la classifica sullo schermo.'
                      : `Sta giocando ${currentName}…`}
                  </p>
                  {game.msg && (
                    <p className="mt-2 text-xs leading-relaxed text-slate-400">{game.msg}</p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {leaveConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Conferma abbandono partita"
          onClick={e => {
            if (e.target === e.currentTarget) setLeaveConfirmOpen(false);
          }}
        >
          <div className="w-full max-w-sm rounded-2xl border border-rose-400/45 bg-[#1a1440] p-5 text-white shadow-2xl">
            <div className="flex items-center gap-2.5 text-rose-300">
              <LogOut className="h-5 w-5 shrink-0" />
              <h2 className="text-base font-extrabold">Abbandonare la partita?</h2>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-200">
              Uscendo perderai tutti i punti accumulati
              {myBankScore > 0 || myRoundScore > 0 ? (
                <>
                  {' '}
                  (<b className="text-amber-300">{myBankScore.toLocaleString('it-IT')}</b> totali
                  {myRoundScore > 0 ? `, ${myRoundScore.toLocaleString('it-IT')} in questo round` : ''})
                </>
              ) : null}{' '}
              e lascerai la sala. Gli altri giocatori continueranno normalmente.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleConfirmLeave}
                className="min-h-[46px] w-full cursor-pointer rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-extrabold text-white shadow transition hover:bg-rose-500 active:scale-[0.98]"
              >
                Abbandona e perdi punti
              </button>
              <button
                type="button"
                onClick={() => setLeaveConfirmOpen(false)}
                className="min-h-[44px] w-full cursor-pointer rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-sm font-bold text-slate-100 transition hover:bg-white/20"
              >
                Resta in partita
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
