import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Check, Users, X, Play, Wifi, WifiOff, Trash2, RefreshCw } from 'lucide-react';
import type { SalottoRejoinInfo } from '../hooks/useSalottoHost';
import {
  SALOTTO_GAME_MODES,
  SALOTTO_MAX_PLAYERS,
  type SalottoGameMode,
  type SalottoRoomPublicState,
} from '../shared/salotto';

interface SalottoLobbyModalProps {
  open: boolean;
  connected: boolean;
  room: SalottoRoomPublicState | null;
  rejoinInfo: SalottoRejoinInfo | null;
  error: string;
  onClose: () => void;
  onCloseRoom: () => void;
  onCreateRoom: () => void;
  onKick: (playerId: string) => void;
  onAllowRejoin: (playerId: string) => void;
  onClearRejoinInfo: () => void;
  onSettings: (cpuCount: number, cpuDiff: 0 | 1 | 2, mode?: SalottoGameMode) => void;
  onStart: () => void;
}

export function SalottoLobbyModal({
  open,
  connected,
  room,
  rejoinInfo,
  error,
  onClose,
  onCloseRoom,
  onCreateRoom,
  onKick,
  onAllowRejoin,
  onClearRejoinInfo,
  onSettings,
  onStart,
}: SalottoLobbyModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const isRejoinMode = Boolean(rejoinInfo && room && rejoinInfo.code === room.code);
  const joinUrl =
    room && typeof window !== 'undefined'
      ? isRejoinMode && rejoinInfo
        ? `${window.location.origin}/join/${room.code}?rejoin=${encodeURIComponent(rejoinInfo.rejoinToken)}`
        : `${window.location.origin}/join/${room.code}`
      : '';

  useEffect(() => {
    if (!joinUrl) {
      setQrDataUrl('');
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(joinUrl, {
      width: 240,
      margin: 2,
      color: { dark: '#120d2e', light: '#ffffff' },
    })
      .then(url => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [joinUrl]);

  if (!open) return null;

  const maxCpu = Math.max(0, SALOTTO_MAX_PLAYERS - (room?.players.length || 0));
  const onlineCount = room?.players.filter(p => p.connected).length || 0;
  const isPlaying = room?.status === 'playing';

  const handleCopy = async () => {
    if (!joinUrl) return;
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Sala amici Salotto"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-amber-400/50 bg-[#150f36] text-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#1e154c] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <Users className="h-5 w-5 text-amber-300" />
            <div>
              <h2 className="text-base font-bold leading-tight text-amber-300 sm:text-lg">
                Sala amici · Modalità Salotto
              </h2>
              <p className="text-xs text-slate-300">
                {connected
                  ? 'Inquadra il QR con il telefono per usare la pulsantiera'
                  : 'Connessione al server in corso…'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi finestra sala amici"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 transition hover:bg-white/15"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {error && (
            <div className="mb-3 rounded-xl border border-rose-400/40 bg-rose-950/60 px-3 py-2 text-sm text-rose-100">
              {error}
            </div>
          )}

          {!room ? (
            <div className="flex flex-col items-center justify-center gap-4 py-10 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-300/40 bg-amber-400/10 text-amber-300">
                {connected ? <Wifi className="h-7 w-7" /> : <WifiOff className="h-7 w-7 animate-pulse" />}
              </div>
              <p className="max-w-sm text-sm text-slate-200">
                Crea una stanza e mostra il codice QR: ogni amico si collega dal proprio smartphone per girare la ruota, scegliere lettere e prenotarsi.
              </p>
              <button
                type="button"
                onClick={onCreateRoom}
                className="cursor-pointer rounded-xl bg-gradient-to-b from-amber-400 to-amber-500 px-6 py-3 text-sm font-extrabold text-[#150f36] shadow-lg transition hover:from-amber-300 hover:to-amber-400 active:scale-95"
              >
                Crea stanza
              </button>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-[240px_1fr]">
              {/* Left: QR + Room Code */}
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-4">
                <div className="text-center">
                  <span className="text-[11px] font-semibold tracking-wider text-slate-300 uppercase">
                    {isRejoinMode && rejoinInfo ? `Rientro per ${rejoinInfo.playerName}` : 'Codice sala'}
                  </span>
                  <div
                    data-testid="salotto-room-code"
                    className="mt-0.5 font-mono text-4xl font-black tracking-[0.22em] text-amber-300"
                  >
                    {room.code}
                  </div>
                </div>

                <div className="overflow-hidden rounded-xl bg-white p-2 shadow-md">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={
                        isRejoinMode && rejoinInfo
                          ? `QR di rientro per ${rejoinInfo.playerName}`
                          : `Codice QR per entrare nella sala ${room.code}`
                      }
                      className="h-44 w-44"
                    />
                  ) : (
                    <div className="flex h-44 w-44 items-center justify-center text-xs text-slate-500">
                      Generazione QR…
                    </div>
                  )}
                </div>

                {isRejoinMode && rejoinInfo && (
                  <p className="text-center text-[11px] leading-snug text-emerald-200">
                    Fai inquadrare questo QR a <b>{rejoinInfo.playerName}</b> per farlo rientrare subito nel suo posto con i suoi punti.
                  </p>
                )}

                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-bold text-white transition hover:bg-white/20"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-300" />
                      Link copiato!
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      {isRejoinMode ? 'Copia link rientro' : 'Copia link invito'}
                    </>
                  )}
                </button>

                {isRejoinMode && (
                  <button
                    type="button"
                    onClick={onClearRejoinInfo}
                    className="w-full cursor-pointer rounded-xl px-2 py-1 text-[11px] font-semibold text-slate-300 underline hover:text-white"
                  >
                    Mostra QR generale della sala
                  </button>
                )}
              </div>

              {/* Right: Players & Settings */}
              <div className="flex flex-col gap-4">
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-amber-200">
                      Amici collegati ({onlineCount}/{SALOTTO_MAX_PLAYERS})
                    </h3>
                    <span className="text-xs text-slate-400">
                      {isPlaying ? 'Partita in corso' : 'In attesa'}
                    </span>
                  </div>

                  {room.players.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-white/20 bg-white/5 px-4 py-6 text-center text-sm text-slate-300">
                      In attesa del primo amico… Inquadra il QR oppure apri <span className="font-mono text-amber-200">/join/{room.code}</span> sul telefono.
                    </div>
                  ) : (
                    <ul data-testid="salotto-player-list" className="flex max-h-56 flex-col gap-2 overflow-y-auto pr-1">
                      {room.players.map(player => (
                        <li
                          key={player.id}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                            player.connected
                              ? 'border-white/10 bg-white/5'
                              : 'border-amber-400/45 bg-amber-950/30'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className={`h-4 w-4 shrink-0 rounded-full border border-white/40 ${
                                player.connected ? '' : 'opacity-50'
                              }`}
                              style={{ backgroundColor: player.color }}
                            />
                            <div className="min-w-0">
                              <span className="block truncate text-sm font-bold text-white">{player.name}</span>
                              {!player.connected && (
                                <span className="block text-[11px] font-semibold text-amber-300">
                                  {player.rejoinAllowed
                                    ? 'Rientro abilitato · in attesa'
                                    : 'Disconnesso'}
                                </span>
                              )}
                            </div>
                          </div>
                          {!isPlaying ? (
                            <button
                              type="button"
                              onClick={() => onKick(player.id)}
                              aria-label={`Rimuovi ${player.name}`}
                              className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/20 hover:text-rose-200"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          ) : !player.connected ? (
                            <button
                              type="button"
                              onClick={() => onAllowRejoin(player.id)}
                              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-amber-300/60 bg-amber-400/15 px-2.5 py-1.5 text-xs font-extrabold text-amber-200 transition hover:bg-amber-400/25"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              Fai rientrare
                            </button>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Mode & Optional CPU */}
                {!isPlaying && (
                  <div className="flex flex-col gap-2.5 rounded-xl border border-white/10 bg-white/5 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label htmlFor="salotto-mode" className="text-xs font-bold text-slate-200">
                        Modalità di gioco
                      </label>
                      <select
                        id="salotto-mode"
                        value={room.mode || 'full'}
                        onChange={e => onSettings(room.cpuCount, room.cpuDiff, e.target.value as SalottoGameMode)}
                        className="rounded-lg border border-amber-300/40 bg-[#120d2e] px-2.5 py-1.5 text-xs font-bold text-amber-200"
                      >
                        {SALOTTO_GAME_MODES.map(m => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    {room.mode && room.mode !== 'full' && (
                      <p className="text-[11px] leading-snug text-amber-200/90">
                        Partita rapida: le frasi già giocate vengono evitate automaticamente.
                      </p>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label htmlFor="salotto-cpu" className="text-xs font-bold text-slate-200">
                        Giocatori CPU aggiuntivi
                      </label>
                      <select
                        id="salotto-cpu"
                        value={Math.min(room.cpuCount, maxCpu)}
                        onChange={e => onSettings(Number(e.target.value), room.cpuDiff)}
                        className="rounded-lg border border-white/20 bg-[#120d2e] px-2.5 py-1.5 text-xs font-bold text-white"
                      >
                        {Array.from({ length: maxCpu + 1 }, (_, i) => (
                          <option key={i} value={i}>
                            {i === 0 ? 'Nessuna CPU' : `${i} CPU`}
                          </option>
                        ))}
                      </select>
                    </div>
                    {room.cpuCount > 0 && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-slate-300">Difficoltà CPU</span>
                        <div className="flex gap-1.5">
                          {([0, 1, 2] as const).map(d => (
                            <button
                              key={d}
                              type="button"
                              onClick={() => onSettings(room.cpuCount, d)}
                              className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                                room.cpuDiff === d
                                  ? 'bg-pink-600 text-white'
                                  : 'bg-white/10 text-slate-200 hover:bg-white/20'
                              }`}
                            >
                              {d === 0 ? 'Facile' : d === 1 ? 'Media' : 'Difficile'}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Actions */}
                <div className="mt-auto flex flex-col gap-2 pt-1">
                  {!isPlaying ? (
                    <button
                      type="button"
                      disabled={room.players.length === 0}
                      onClick={onStart}
                      className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-amber-400 to-amber-500 px-5 py-3 text-sm font-extrabold text-[#150f36] shadow-lg transition hover:from-amber-300 hover:to-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      AVVIA PARTITA IN SALOTTO
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onClose}
                      className="w-full cursor-pointer rounded-xl bg-gradient-to-b from-amber-400 to-amber-500 px-5 py-3 text-sm font-extrabold text-[#150f36] shadow-lg transition hover:from-amber-300 hover:to-amber-400"
                    >
                      Torna al tabellone
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onCloseRoom}
                    className="w-full cursor-pointer rounded-xl border border-rose-400/30 bg-rose-950/30 px-4 py-2 text-xs font-bold text-rose-200 transition hover:bg-rose-950/60"
                  >
                    Chiudi sala amici
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
