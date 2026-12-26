import crypto from 'node:crypto';
import type { IncomingMessage, Server as HttpServer } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import {
  canSeatExecuteCommand,
  generateRoomCode,
  isValidRoomCode,
  isValidSalottoMode,
  normalizeRoomCode,
  SALOTTO_MAX_PLAYERS,
  SALOTTO_PLAYER_COLORS,
  SALOTTO_WS_PATH,
  sanitizeClientId,
  sanitizeGameSnapshot,
  sanitizePlayerName,
  sanitizeRejoinToken,
  validateCommand,
  type SalottoClientMsg,
  type SalottoGameMode,
  type SalottoGameSnapshot,
  type SalottoPlayerInfo,
  type SalottoRoomPublicState,
  type SalottoServerMsg,
} from '../shared/salotto.ts';

const MAX_ROOMS = 200;
const ROOM_IDLE_TTL_MS = 2 * 60 * 60 * 1000;
const RATE_WINDOW_MS = 2000;
const RATE_MAX_MSGS = 28;
const MAX_PAYLOAD_BYTES = 16 * 1024;
const HEARTBEAT_MS = 25_000;

interface ConnectedClient {
  ws: WebSocket;
  role: 'none' | 'host' | 'player';
  roomCode: string | null;
  playerId: string | null;
  isAlive: boolean;
  msgTimes: number[];
}

interface RoomPlayer {
  id: string;
  clientId: string;
  rejoinToken: string;
  rejoinAllowed: boolean;
  name: string;
  color: string;
  connected: boolean;
  seatIndex: number;
  ws: WebSocket | null;
}

interface Room {
  code: string;
  hostToken: string;
  hostWs: WebSocket | null;
  status: 'lobby' | 'playing';
  players: RoomPlayer[];
  cpuCount: number;
  cpuDiff: 0 | 1 | 2;
  mode: SalottoGameMode;
  game: SalottoGameSnapshot | null;
  lastActivity: number;
}

function sendJson(ws: WebSocket | null | undefined, msg: SalottoServerMsg): void {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(msg));
  } catch {}
}

function toPublicPlayer(p: RoomPlayer): SalottoPlayerInfo {
  return {
    id: p.id,
    name: p.name,
    color: p.color,
    connected: p.connected,
    seatIndex: p.seatIndex,
    ...(p.rejoinAllowed ? { rejoinAllowed: true } : {}),
  };
}

function toPublicRoom(room: Room): SalottoRoomPublicState {
  return {
    code: room.code,
    status: room.status,
    players: room.players.map(toPublicPlayer),
    cpuCount: room.cpuCount,
    cpuDiff: room.cpuDiff,
    mode: room.mode,
    game: room.game,
  };
}

function broadcastRoom(room: Room): void {
  const payload: SalottoServerMsg = { type: 'room:state', room: toPublicRoom(room) };
  sendJson(room.hostWs, payload);
  for (const p of room.players) {
    if (p.ws && p.connected) sendJson(p.ws, payload);
  }
}

function checkRateLimit(client: ConnectedClient, now: number): boolean {
  client.msgTimes = client.msgTimes.filter(t => now - t < RATE_WINDOW_MS);
  if (client.msgTimes.length >= RATE_MAX_MSGS) return false;
  client.msgTimes.push(now);
  return true;
}

function isOriginAllowed(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin) return true; // non-browser clients / same-origin fallback
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const fwdHost = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim().toLowerCase();
    const host = String(req.headers.host || '').trim().toLowerCase();
    return originHost === host || (Boolean(fwdHost) && originHost === fwdHost);
  } catch {
    return false;
  }
}

export function attachSalottoWs(httpServer: HttpServer): { close: () => void } {
  const rooms = new Map<string, Room>();
  const clients = new Map<WebSocket, ConnectedClient>();

  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_PAYLOAD_BYTES,
  });

  const cleanupRooms = () => {
    const now = Date.now();
    for (const [code, room] of rooms.entries()) {
      const anyPlayerConnected = room.players.some(p => p.connected);
      const idleMs = now - room.lastActivity;
      if (idleMs > ROOM_IDLE_TTL_MS || (!room.hostWs && !anyPlayerConnected && idleMs > 10 * 60 * 1000)) {
        for (const p of room.players) {
          sendJson(p.ws, { type: 'room:closed', reason: 'Sala scaduta per inattività.' });
        }
        rooms.delete(code);
      }
    }
  };

  const heartbeatTimer = setInterval(() => {
    cleanupRooms();
    for (const [ws, client] of clients.entries()) {
      if (!client.isAlive) {
        try {
          ws.terminate();
        } catch {}
        continue;
      }
      client.isAlive = false;
      try {
        ws.ping();
      } catch {}
    }
  }, HEARTBEAT_MS);
  heartbeatTimer.unref?.();

  const onUpgrade = (req: IncomingMessage, socket: import('node:stream').Duplex, head: Buffer) => {
    let pathname = '';
    try {
      const url = new URL(req.url || '/', 'http://localhost');
      pathname = url.pathname;
    } catch {
      return;
    }
    if (pathname !== SALOTTO_WS_PATH) return;

    if (!isOriginAllowed(req)) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, ws => {
      wss.emit('connection', ws, req);
    });
  };

  httpServer.on('upgrade', onUpgrade);

  const detachFromPrevious = (client: ConnectedClient, ws: WebSocket) => {
    if (!client.roomCode) return;
    const prevRoom = rooms.get(client.roomCode);
    if (!prevRoom) {
      client.role = 'none';
      client.roomCode = null;
      client.playerId = null;
      return;
    }
    if (client.role === 'host' && prevRoom.hostWs === ws) {
      prevRoom.hostWs = null;
    } else if (client.role === 'player' && client.playerId) {
      const p = prevRoom.players.find(x => x.id === client.playerId);
      if (p && p.ws === ws) {
        p.ws = null;
        p.connected = false;
        broadcastRoom(prevRoom);
      }
    }
    client.role = 'none';
    client.roomCode = null;
    client.playerId = null;
  };

  const closeRoom = (room: Room, reason: string) => {
    const notice: SalottoServerMsg = { type: 'room:closed', reason };
    sendJson(room.hostWs, notice);
    for (const p of room.players) {
      sendJson(p.ws, notice);
    }
    rooms.delete(room.code);
  };

  wss.on('connection', (ws: WebSocket) => {
    const client: ConnectedClient = {
      ws,
      role: 'none',
      roomCode: null,
      playerId: null,
      isAlive: true,
      msgTimes: [],
    };
    clients.set(ws, client);

    ws.on('pong', () => {
      client.isAlive = true;
    });

    ws.on('message', rawData => {
      const now = Date.now();
      if (!checkRateLimit(client, now)) {
        sendJson(ws, { type: 'error', message: 'Troppi comandi rapidi, attendi un istante.' });
        return;
      }

      let msg: SalottoClientMsg;
      try {
        const text = typeof rawData === 'string' ? rawData : rawData.toString('utf8');
        msg = JSON.parse(text) as SalottoClientMsg;
      } catch {
        sendJson(ws, { type: 'error', message: 'Messaggio non valido.' });
        return;
      }

      if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') {
        sendJson(ws, { type: 'error', message: 'Formato messaggio non valido.' });
        return;
      }

      if (msg.type === 'ping') {
        sendJson(ws, { type: 'pong' });
        return;
      }

      if (msg.type === 'host:create') {
        cleanupRooms();
        if (rooms.size >= MAX_ROOMS) {
          sendJson(ws, { type: 'error', message: 'Troppe sale attive al momento. Riprova tra poco.' });
          return;
        }
        detachFromPrevious(client, ws);
        const existingCodes = new Set(rooms.keys());
        const code = generateRoomCode(existingCodes);
        const hostToken = crypto.randomBytes(16).toString('hex');
        const room: Room = {
          code,
          hostToken,
          hostWs: ws,
          status: 'lobby',
          players: [],
          cpuCount: 0,
          cpuDiff: 1,
          mode: 'full',
          game: null,
          lastActivity: now,
        };
        rooms.set(code, room);
        client.role = 'host';
        client.roomCode = code;
        sendJson(ws, { type: 'host:created', code, hostToken, room: toPublicRoom(room) });
        return;
      }

      if (msg.type === 'host:reconnect') {
        const code = normalizeRoomCode(msg.code);
        const token = typeof msg.hostToken === 'string' ? msg.hostToken : '';
        const room = isValidRoomCode(code) ? rooms.get(code) : undefined;
        if (!room || !token || token.length !== room.hostToken.length) {
          sendJson(ws, { type: 'error', message: 'Sala non trovata o sessione scaduta.' });
          return;
        }
        const ok = crypto.timingSafeEqual(Buffer.from(token), Buffer.from(room.hostToken));
        if (!ok) {
          sendJson(ws, { type: 'error', message: 'Accesso host non autorizzato.' });
          return;
        }
        detachFromPrevious(client, ws);
        room.hostWs = ws;
        room.lastActivity = now;
        client.role = 'host';
        client.roomCode = code;
        sendJson(ws, { type: 'host:created', code: room.code, hostToken: room.hostToken, room: toPublicRoom(room) });
        broadcastRoom(room);
        return;
      }

      if (msg.type === 'player:join') {
        const code = normalizeRoomCode(msg.code);
        if (!isValidRoomCode(code)) {
          sendJson(ws, { type: 'error', message: 'Codice sala non valido (4 caratteri).' });
          return;
        }
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'error', message: `Sala "${code}" non trovata. Controlla il codice sullo schermo.` });
          return;
        }
        const cleanName = sanitizePlayerName(msg.name, '');
        const incomingRejoinToken = sanitizeRejoinToken(msg.rejoinToken);
        const incomingClientId = sanitizeClientId(msg.clientId);

        let player =
          (incomingRejoinToken
            ? room.players.find(p => !p.connected && p.rejoinToken === incomingRejoinToken)
            : undefined) ||
          (incomingClientId ? room.players.find(p => p.clientId === incomingClientId) : undefined);

        // Also allow reclaiming a disconnected seat if the host explicitly enabled rejoin and name matches
        if (!player && room.status === 'playing' && cleanName) {
          const lower = cleanName.toLowerCase();
          player = room.players.find(
            p => !p.connected && p.rejoinAllowed && p.name.toLowerCase() === lower,
          );
        }

        if (!player && !cleanName) {
          sendJson(ws, { type: 'error', message: 'Inserisci il tuo nome prima di entrare.' });
          return;
        }

        if (player) {
          // Idempotent reconnect into existing seat
          detachFromPrevious(client, ws);
          if (player.ws && player.ws !== ws) {
            try {
              player.ws.close();
            } catch {}
          }
          player.ws = ws;
          player.connected = true;
          player.rejoinAllowed = false;
          // Rotate single-use rejoin token after successful reclaim
          if (incomingRejoinToken) {
            player.rejoinToken = crypto.randomBytes(12).toString('hex');
          }
          if (room.status === 'lobby' && cleanName) {
            player.name = cleanName;
          }
        } else {
          if (room.status === 'playing') {
            sendJson(ws, {
              type: 'error',
              message:
                'La partita è già iniziata. Se eri collegato, chiedi all’host di premere «Fai rientrare» accanto al tuo nome.',
            });
            return;
          }
          if (room.players.length >= SALOTTO_MAX_PLAYERS) {
            sendJson(ws, { type: 'error', message: 'La sala è al completo (massimo 10 giocatori).' });
            return;
          }
          detachFromPrevious(client, ws);
          const color = SALOTTO_PLAYER_COLORS[room.players.length % SALOTTO_PLAYER_COLORS.length];
          const clientId = incomingClientId || crypto.randomBytes(12).toString('base64url');
          const id = crypto.randomBytes(8).toString('hex');
          const rejoinToken = crypto.randomBytes(12).toString('hex');
          player = {
            id,
            clientId,
            rejoinToken,
            rejoinAllowed: false,
            name: cleanName,
            color,
            connected: true,
            seatIndex: -1,
            ws,
          };
          room.players.push(player);
          const maxCpu = Math.max(0, SALOTTO_MAX_PLAYERS - room.players.length);
          if (room.cpuCount > maxCpu) room.cpuCount = maxCpu;
        }

        room.lastActivity = now;
        client.role = 'player';
        client.roomCode = code;
        client.playerId = player.id;

        sendJson(ws, {
          type: 'player:joined',
          playerId: player.id,
          clientId: player.clientId,
          seatIndex: player.seatIndex,
          room: toPublicRoom(room),
        });
        broadcastRoom(room);
        return;
      }

      // Authenticated room actions below
      if (!client.roomCode) {
        sendJson(ws, { type: 'error', message: 'Non sei connesso ad alcuna sala.' });
        return;
      }
      const room = rooms.get(client.roomCode);
      if (!room) {
        client.role = 'none';
        client.roomCode = null;
        client.playerId = null;
        sendJson(ws, { type: 'room:closed', reason: 'La sala è stata chiusa.' });
        return;
      }
      room.lastActivity = now;

      if (client.role === 'host' && room.hostWs === ws) {
        switch (msg.type) {
          case 'host:settings': {
            const maxCpu = Math.max(0, SALOTTO_MAX_PLAYERS - room.players.length);
            if (typeof msg.cpuCount === 'number' && Number.isInteger(msg.cpuCount)) {
              room.cpuCount = Math.max(0, Math.min(maxCpu, msg.cpuCount));
            }
            if (msg.cpuDiff === 0 || msg.cpuDiff === 1 || msg.cpuDiff === 2) {
              room.cpuDiff = msg.cpuDiff;
            }
            if (isValidSalottoMode(msg.mode)) {
              room.mode = msg.mode;
            }
            broadcastRoom(room);
            return;
          }
          case 'host:kick': {
            const idx = room.players.findIndex(p => p.id === msg.playerId);
            if (idx === -1) return;
            const [removed] = room.players.splice(idx, 1);
            sendJson(removed.ws, { type: 'player:kicked' });
            if (removed.ws) {
              const targetClient = clients.get(removed.ws);
              if (targetClient) {
                targetClient.role = 'none';
                targetClient.roomCode = null;
                targetClient.playerId = null;
              }
            }
            if (room.status === 'lobby') {
              room.players.forEach((p, i) => {
                p.color = SALOTTO_PLAYER_COLORS[i % SALOTTO_PLAYER_COLORS.length];
              });
            }
            broadcastRoom(room);
            return;
          }
          case 'host:allowRejoin': {
            const player = room.players.find(p => p.id === msg.playerId);
            if (!player) return;
            player.rejoinAllowed = true;
            player.rejoinToken = crypto.randomBytes(12).toString('hex');
            sendJson(room.hostWs, {
              type: 'host:rejoinReady',
              playerId: player.id,
              playerName: player.name,
              code: room.code,
              rejoinToken: player.rejoinToken,
            });
            broadcastRoom(room);
            return;
          }
          case 'host:start': {
            if (room.players.length === 0) {
              sendJson(ws, { type: 'error', message: 'Aspetta che entri almeno un amico prima di iniziare.' });
              return;
            }
            room.status = 'playing';
            const maxCpu = Math.max(0, SALOTTO_MAX_PLAYERS - room.players.length);
            room.cpuCount = Math.max(0, Math.min(maxCpu, room.cpuCount));
            const names: string[] = [];
            room.players.forEach((p, i) => {
              p.seatIndex = i;
              names.push(p.name);
            });
            sendJson(room.hostWs, {
              type: 'host:startGame',
              names,
              cpuCount: room.cpuCount,
              cpuDiff: room.cpuDiff,
              mode: room.mode,
            });
            broadcastRoom(room);
            return;
          }
          case 'host:backToLobby': {
            room.status = 'lobby';
            room.game = null;
            room.players.forEach(p => {
              p.seatIndex = -1;
            });
            broadcastRoom(room);
            return;
          }
          case 'host:state': {
            const snap = sanitizeGameSnapshot(msg.state);
            if (!snap) return;
            room.game = snap;
            if (!snap.inGame && room.status === 'playing') {
              room.status = 'lobby';
              room.players.forEach(p => {
                p.seatIndex = -1;
              });
            }
            broadcastRoom(room);
            return;
          }
          case 'host:close': {
            closeRoom(room, 'L’host ha chiuso la sala.');
            return;
          }
          default:
            return;
        }
      }

      if (client.role === 'player' && client.playerId && msg.type === 'player:leave') {
        const idx = room.players.findIndex(p => p.id === client.playerId);
        if (idx === -1) return;
        const [removed] = room.players.splice(idx, 1);
        const removedSeat = removed.seatIndex;
        client.role = 'none';
        client.roomCode = null;
        client.playerId = null;

        if (room.status === 'lobby') {
          room.players.forEach((p, i) => {
            p.color = SALOTTO_PLAYER_COLORS[i % SALOTTO_PLAYER_COLORS.length];
          });
          const maxCpu = Math.max(0, SALOTTO_MAX_PLAYERS - room.players.length);
          if (room.cpuCount > maxCpu) room.cpuCount = maxCpu;
        } else if (removedSeat >= 0) {
          room.players.forEach(p => {
            if (p.seatIndex > removedSeat) p.seatIndex -= 1;
          });
          sendJson(room.hostWs, {
            type: 'host:playerLeft',
            seatIndex: removedSeat,
            playerName: removed.name,
          });
        }
        sendJson(ws, { type: 'player:left' });
        broadcastRoom(room);
        return;
      }

      if (client.role === 'player' && client.playerId && msg.type === 'player:cmd') {
        const player = room.players.find(p => p.id === client.playerId);
        if (!player || player.seatIndex < 0) return;
        const cmd = validateCommand(msg.cmd);
        if (!cmd) {
          sendJson(ws, { type: 'error', message: 'Comando non valido.' });
          return;
        }
        if (!canSeatExecuteCommand(room.game, player.seatIndex, cmd)) {
          sendJson(ws, { type: 'error', message: 'Non è possibile eseguire questa azione adesso.' });
          return;
        }
        sendJson(room.hostWs, {
          type: 'host:playerCmd',
          seatIndex: player.seatIndex,
          playerName: player.name,
          cmd,
        });
      }
    });

    ws.on('close', () => {
      detachFromPrevious(client, ws);
      clients.delete(ws);
    });

    ws.on('error', () => {
      detachFromPrevious(client, ws);
      clients.delete(ws);
    });
  });

  return {
    close: () => {
      clearInterval(heartbeatTimer);
      httpServer.off('upgrade', onUpgrade);
      for (const ws of clients.keys()) {
        try {
          ws.close();
        } catch {}
      }
      wss.close();
    },
  };
}
