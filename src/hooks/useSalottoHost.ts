import { useCallback, useEffect, useRef, useState } from 'react';
import {
  SALOTTO_WS_PATH,
  type SalottoCommandPayload,
  type SalottoGameMode,
  type SalottoGameSnapshot,
  type SalottoRoomPublicState,
  type SalottoServerMsg,
} from '../shared/salotto';

interface UseSalottoHostOptions {
  iframeRef: React.RefObject<HTMLIFrameElement | null>;
}

function getWsUrl(): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}${SALOTTO_WS_PATH}`;
}

export interface SalottoRejoinInfo {
  playerId: string;
  playerName: string;
  code: string;
  rejoinToken: string;
}

export function useSalottoHost({ iframeRef }: UseSalottoHostOptions) {
  const [modalOpen, setModalOpen] = useState(false);
  const [connected, setConnected] = useState(false);
  const [room, setRoom] = useState<SalottoRoomPublicState | null>(null);
  const [rejoinInfo, setRejoinInfo] = useState<SalottoRejoinInfo | null>(null);
  const [error, setError] = useState('');

  const wsRef = useRef<WebSocket | null>(null);
  const hostTokenRef = useRef<string>('');
  const roomCodeRef = useRef<string>('');
  const pendingCreateRef = useRef(false);
  const reconnectTimerRef = useRef<number | null>(null);
  const activeRef = useRef(false);

  const postToIframe = useCallback(
    (payload: Record<string, unknown>) => {
      const win = iframeRef.current?.contentWindow;
      if (!win) return;
      try {
        win.postMessage(payload, window.location.origin);
      } catch {}
    },
    [iframeRef],
  );

  const clearReconnect = () => {
    if (reconnectTimerRef.current != null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  };

  const sendWs = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  const connect = useCallback(() => {
    if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)) {
      return;
    }
    const ws = new WebSocket(getWsUrl());
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      setError('');
      if (roomCodeRef.current && hostTokenRef.current) {
        ws.send(
          JSON.stringify({
            type: 'host:reconnect',
            code: roomCodeRef.current,
            hostToken: hostTokenRef.current,
          }),
        );
      } else if (pendingCreateRef.current) {
        pendingCreateRef.current = false;
        ws.send(JSON.stringify({ type: 'host:create' }));
      }
    };

    ws.onmessage = event => {
      let msg: SalottoServerMsg;
      try {
        msg = JSON.parse(String(event.data)) as SalottoServerMsg;
      } catch {
        return;
      }
      if (msg.type === 'host:created') {
        roomCodeRef.current = msg.code;
        hostTokenRef.current = msg.hostToken;
        setRoom(msg.room);
        setError('');
        activeRef.current = true;
        postToIframe({ type: 'salotto:requestState' });
      } else if (msg.type === 'host:rejoinReady') {
        setRejoinInfo({
          playerId: msg.playerId,
          playerName: msg.playerName,
          code: msg.code,
          rejoinToken: msg.rejoinToken,
        });
      } else if (msg.type === 'room:state') {
        setRoom(msg.room);
        setRejoinInfo(prev => {
          if (!prev) return null;
          const p = msg.room.players.find(pl => pl.id === prev.playerId);
          return !p || p.connected ? null : prev;
        });
      } else if (msg.type === 'host:startGame') {
        setModalOpen(false);
        postToIframe({
          type: 'salotto:startMatch',
          names: msg.names,
          cpuCount: msg.cpuCount,
          cpuDiff: msg.cpuDiff,
          mode: msg.mode,
        });
      } else if (msg.type === 'host:playerCmd') {
        postToIframe({
          type: 'salotto:cmd',
          seatIndex: msg.seatIndex,
          playerName: msg.playerName,
          cmd: msg.cmd as SalottoCommandPayload,
        });
      } else if (msg.type === 'host:playerLeft') {
        postToIframe({
          type: 'salotto:playerLeft',
          seatIndex: msg.seatIndex,
          playerName: msg.playerName,
        });
      } else if (msg.type === 'room:closed') {
        activeRef.current = false;
        roomCodeRef.current = '';
        hostTokenRef.current = '';
        setRoom(null);
        setRejoinInfo(null);
      } else if (msg.type === 'error') {
        setError(msg.message);
      }
    };

    ws.onclose = () => {
      setConnected(false);
      wsRef.current = null;
      if (activeRef.current && roomCodeRef.current && hostTokenRef.current) {
        clearReconnect();
        reconnectTimerRef.current = window.setTimeout(() => {
          if (activeRef.current) connect();
        }, 2000);
      }
    };

    ws.onerror = () => {
      setError('Connessione alla sala non riuscita.');
    };
  }, [postToIframe]);

  const openLobby = useCallback(() => {
    setModalOpen(true);
    setError('');
    if (!roomCodeRef.current) {
      pendingCreateRef.current = true;
    }
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      connect();
    } else if (!roomCodeRef.current) {
      pendingCreateRef.current = false;
      sendWs({ type: 'host:create' });
    }
  }, [connect, sendWs]);

  const createRoom = useCallback(() => {
    setError('');
    if (sendWs({ type: 'host:create' })) return;
    pendingCreateRef.current = true;
    connect();
  }, [connect, sendWs]);

  const closeRoom = useCallback(() => {
    activeRef.current = false;
    clearReconnect();
    sendWs({ type: 'host:close' });
    roomCodeRef.current = '';
    hostTokenRef.current = '';
    setRoom(null);
    setModalOpen(false);
    try {
      wsRef.current?.close();
    } catch {}
    wsRef.current = null;
  }, [sendWs]);

  const kickPlayer = useCallback(
    (playerId: string) => {
      sendWs({ type: 'host:kick', playerId });
    },
    [sendWs],
  );

  const allowRejoin = useCallback(
    (playerId: string) => {
      sendWs({ type: 'host:allowRejoin', playerId });
    },
    [sendWs],
  );

  const clearRejoinInfo = useCallback(() => {
    setRejoinInfo(null);
  }, []);

  const updateSettings = useCallback(
    (cpuCount: number, cpuDiff: 0 | 1 | 2, mode?: SalottoGameMode) => {
      sendWs({ type: 'host:settings', cpuCount, cpuDiff, ...(mode ? { mode } : {}) });
    },
    [sendWs],
  );

  const startMatch = useCallback(() => {
    sendWs({ type: 'host:start' });
  }, [sendWs]);

  // Listen to messages from the game iframe
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      if (e.source !== iframeRef.current?.contentWindow) return;
      const d = e.data;
      if (!d || typeof d !== 'object') return;
      if (d.type === 'giralaruota:salotto:open') {
        openLobby();
      } else if (d.type === 'giralaruota:salotto:state' && activeRef.current) {
        const snap = d.state as SalottoGameSnapshot;
        sendWs({ type: 'host:state', state: snap });
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [iframeRef, openLobby, sendWs]);

  useEffect(() => {
    return () => {
      activeRef.current = false;
      clearReconnect();
      try {
        wsRef.current?.close();
      } catch {}
    };
  }, []);

  return {
    modalOpen,
    setModalOpen,
    connected,
    room,
    rejoinInfo,
    error,
    openLobby,
    createRoom,
    closeRoom,
    kickPlayer,
    allowRejoin,
    clearRejoinInfo,
    updateSettings,
    startMatch,
  };
}
