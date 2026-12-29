import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { WebSocketServer, WebSocket } from 'ws';

type CoopRole = 'p1' | 'p2';
type AnimatronicId = 'bruno' | 'pip' | 'marga' | 'rocco' | 'dorado';
type CameraId = '1A' | '1B' | '1C' | '2A' | '2B' | '3' | '4A' | '4B' | '5' | '6' | '7';
type LocationId = CameraId | 'LEFT_DOOR' | 'RIGHT_DOOR' | 'OFFICE';
type CoopLobbyPhase =
  | 'LOBBY'
  | 'NIGHT_INTRO'
  | 'PLAYING'
  | 'POWER_OUT'
  | 'JUMPSCARE'
  | 'WIN_6AM'
  | 'SECRET_INTERMISSION'
  | 'GAME_OVER';

interface AILevels {
  bruno: number;
  pip: number;
  marga: number;
  rocco: number;
}

interface PartnerPresence {
  connected: boolean;
  cameraOpen: boolean;
  activeCam: CameraId;
  panX: number;
  label: string;
}

interface CoopRoomSnapshot {
  roomCode: string;
  phase: CoopLobbyPhase;
  night: number;
  isSecretNight: boolean;
  baseAI: AILevels;
  elapsedSec: number;
  secondsPerHour: number;
  power: number;
  leftDoorClosed: boolean;
  rightDoorClosed: boolean;
  leftLightOn: boolean;
  rightLightOn: boolean;
  leftButtonJammed: boolean;
  rightButtonJammed: boolean;
  brunoLoc: LocationId;
  pipLoc: LocationId;
  margaLoc: LocationId;
  roccoStage: number;
  roccoSprinting: boolean;
  roccoSprintStartedAt: number | null;
  goldenPoster: boolean;
  goldenInOffice: boolean;
  powerOutEyesVisible: boolean;
  attacker: AnimatronicId;
  interferenceSeq: number;
  nextNightAfterSecret: number | null;
  secretIntermissionQueued: boolean;
  players: {
    p1: PartnerPresence | null;
    p2: PartnerPresence | null;
  };
  serverNow: number;
}

type CoopSfxType =
  | 'door_slam'
  | 'door_bang'
  | 'button_error'
  | 'rocco_sprint'
  | 'window_scare'
  | 'kitchen'
  | 'footsteps'
  | 'bruno_laugh'
  | 'power_down'
  | 'jumpscare'
  | 'static_burst'
  | 'win_6am'
  | 'nose_honk';

interface RoomPlayer {
  ws: WebSocket;
  role: CoopRole;
  cameraOpen: boolean;
  activeCam: CameraId;
  panX: number;
  lastPanBroadcast: number;
}

interface RoomTimers {
  pipAccum: number;
  margaAccum: number;
  brunoAccum: number;
  roccoAccum: number;
  roccoLockUntil: number;
  roccoSprintTimer: number;
  roccoSprintActive: boolean;
  roccoSprintThreshold: number;
  roccoBangCount: number;
  doorWaitPip: number;
  doorWaitMarga: number;
  doorWaitBruno: number;
  officeWaitPip: number;
  officeWaitMarga: number;
  goldenTimer: number;
  pipScarePlayed: boolean;
  margaScarePlayed: boolean;
}

interface GameRoom {
  code: string;
  p1: RoomPlayer | null;
  p2: RoomPlayer | null;
  phase: CoopLobbyPhase;
  night: number;
  baseAI: AILevels;
  elapsedSec: number;
  power: number;
  leftDoorClosed: boolean;
  rightDoorClosed: boolean;
  leftLightOn: boolean;
  rightLightOn: boolean;
  leftButtonJammed: boolean;
  rightButtonJammed: boolean;
  brunoLoc: LocationId;
  pipLoc: LocationId;
  margaLoc: LocationId;
  roccoStage: number;
  roccoSprinting: boolean;
  roccoSprintStartedAt: number | null;
  goldenPoster: boolean;
  goldenInOffice: boolean;
  powerOutEyesVisible: boolean;
  attacker: AnimatronicId;
  interferenceSeq: number;
  nextNightAfterSecret: number | null;
  secretIntermissionQueued: boolean;
  timers: RoomTimers;
  tickInterval: ReturnType<typeof setInterval> | null;
  powerOutInterval: ReturnType<typeof setInterval> | null;
  pendingTimeouts: ReturnType<typeof setTimeout>[];
  lastActiveAt: number;
}

const VALID_CAMERAS = new Set<CameraId>([
  '1A', '1B', '1C', '2A', '2B', '3', '4A', '4B', '5', '6', '7',
]);

const PIP_PATH: LocationId[] = ['1A', '1B', '5', '2A', '2B', '3', 'LEFT_DOOR'];
const MARGA_PATH: LocationId[] = ['1A', '1B', '7', '6', '4A', '4B', 'RIGHT_DOOR'];
const BRUNO_PATH: LocationId[] = ['1A', '1B', '7', '6', '4A', '4B', 'RIGHT_DOOR'];

const SECRET_NIGHT_ID = 8;
const REGULAR_SECONDS_PER_HOUR = 48;
const SECRET_SECONDS_PER_HOUR = 26;

const COOP_NIGHT_PRESETS: Record<number, AILevels> = {
  1: { bruno: 0, pip: 3, marga: 2, rocco: 2 },
  2: { bruno: 1, pip: 5, marga: 4, rocco: 4 },
  3: { bruno: 2, pip: 5, marga: 7, rocco: 6 },
  4: { bruno: 4, pip: 6, marga: 8, rocco: 8 },
  5: { bruno: 5, pip: 9, marga: 10, rocco: 10 },
  6: { bruno: 7, pip: 13, marga: 15, rocco: 16 },
  8: { bruno: 0, pip: 0, marga: 0, rocco: 20 },
};

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const rooms = new Map<string, GameRoom>();

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return Math.random().toString(36).slice(2, 6).toUpperCase();
}

function getSecondsPerHour(night: number): number {
  return night === SECRET_NIGHT_ID ? SECRET_SECONDS_PER_HOUR : REGULAR_SECONDS_PER_HOUR;
}

function getEffectiveCoopAI(night: number, baseAI: AILevels, hour: number): AILevels {
  if (night === SECRET_NIGHT_ID) {
    return { bruno: 0, pip: 0, marga: 0, rocco: 20 };
  }
  if (night === 7) return baseAI;
  const next: AILevels = { ...baseAI };
  if (hour >= 1) {
    next.pip += 1;
    next.marga += 1;
  }
  if (hour >= 2) {
    next.rocco += 1;
    next.pip += 1;
    next.marga += 1;
  }
  if (hour >= 3) {
    next.rocco += 2;
    next.bruno += 1;
  }
  if (hour >= 4) {
    next.pip += 2;
    next.marga += 2;
    next.rocco += 2;
    next.bruno += 1;
  }
  return {
    bruno: Math.min(20, next.bruno),
    pip: Math.min(20, next.pip),
    marga: Math.min(20, next.marga),
    rocco: Math.min(20, next.rocco),
  };
}

function createFreshTimers(isSecret: boolean): RoomTimers {
  return {
    pipAccum: 0,
    margaAccum: 0,
    brunoAccum: 0,
    roccoAccum: 0,
    roccoLockUntil: 0,
    roccoSprintTimer: 0,
    roccoSprintActive: false,
    roccoSprintThreshold: isSecret ? 3.5 + Math.random() * 2.2 : 9.5,
    roccoBangCount: 0,
    doorWaitPip: 0,
    doorWaitMarga: 0,
    doorWaitBruno: 0,
    officeWaitPip: 0,
    officeWaitMarga: 0,
    goldenTimer: 0,
    pipScarePlayed: false,
    margaScarePlayed: false,
  };
}

function createRoom(code: string): GameRoom {
  return {
    code,
    p1: null,
    p2: null,
    phase: 'LOBBY',
    night: 1,
    baseAI: { ...COOP_NIGHT_PRESETS[1] },
    elapsedSec: 0,
    power: 100,
    leftDoorClosed: false,
    rightDoorClosed: false,
    leftLightOn: false,
    rightLightOn: false,
    leftButtonJammed: false,
    rightButtonJammed: false,
    brunoLoc: '1A',
    pipLoc: '1A',
    margaLoc: '1A',
    roccoStage: 0,
    roccoSprinting: false,
    roccoSprintStartedAt: null,
    goldenPoster: false,
    goldenInOffice: false,
    powerOutEyesVisible: false,
    attacker: 'bruno',
    interferenceSeq: 0,
    nextNightAfterSecret: null,
    secretIntermissionQueued: false,
    timers: createFreshTimers(false),
    tickInterval: null,
    powerOutInterval: null,
    pendingTimeouts: [],
    lastActiveAt: Date.now(),
  };
}

function clearRoomTimers(room: GameRoom): void {
  if (room.tickInterval) {
    clearInterval(room.tickInterval);
    room.tickInterval = null;
  }
  if (room.powerOutInterval) {
    clearInterval(room.powerOutInterval);
    room.powerOutInterval = null;
  }
  for (const t of room.pendingTimeouts) {
    clearTimeout(t);
  }
  room.pendingTimeouts = [];
}

function scheduleRoomTimeout(room: GameRoom, fn: () => void, ms: number): void {
  const id = setTimeout(() => {
    room.pendingTimeouts = room.pendingTimeouts.filter((t) => t !== id);
    fn();
  }, ms);
  room.pendingTimeouts.push(id);
}

function serializePresence(p: RoomPlayer | null, label: string): PartnerPresence | null {
  if (!p) return null;
  return {
    connected: p.ws.readyState === WebSocket.OPEN,
    cameraOpen: p.cameraOpen,
    activeCam: p.activeCam,
    panX: p.panX,
    label,
  };
}

function buildSnapshot(room: GameRoom): CoopRoomSnapshot {
  return {
    roomCode: room.code,
    phase: room.phase,
    night: room.night,
    isSecretNight: room.night === SECRET_NIGHT_ID,
    baseAI: room.baseAI,
    elapsedSec: room.elapsedSec,
    secondsPerHour: getSecondsPerHour(room.night),
    power: room.power,
    leftDoorClosed: room.leftDoorClosed,
    rightDoorClosed: room.rightDoorClosed,
    leftLightOn: room.leftLightOn,
    rightLightOn: room.rightLightOn,
    leftButtonJammed: room.leftButtonJammed,
    rightButtonJammed: room.rightButtonJammed,
    brunoLoc: room.brunoLoc,
    pipLoc: room.pipLoc,
    margaLoc: room.margaLoc,
    roccoStage: room.roccoStage,
    roccoSprinting: room.roccoSprinting,
    roccoSprintStartedAt: room.roccoSprintStartedAt,
    goldenPoster: room.goldenPoster,
    goldenInOffice: room.goldenInOffice,
    powerOutEyesVisible: room.powerOutEyesVisible,
    attacker: room.attacker,
    interferenceSeq: room.interferenceSeq,
    nextNightAfterSecret: room.nextNightAfterSecret,
    secretIntermissionQueued: room.secretIntermissionQueued,
    players: {
      p1: serializePresence(room.p1, 'Jugador 1'),
      p2: serializePresence(room.p2, 'Jugador 2'),
    },
    serverNow: Date.now(),
  };
}

function sendJson(ws: WebSocket | undefined, payload: unknown): void {
  if (ws && ws.readyState === WebSocket.OPEN) {
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // ignore closed socket write error
    }
  }
}

function broadcastState(room: GameRoom): void {
  const msg = JSON.stringify({ type: 'state', state: buildSnapshot(room) });
  if (room.p1 && room.p1.ws.readyState === WebSocket.OPEN) room.p1.ws.send(msg);
  if (room.p2 && room.p2.ws.readyState === WebSocket.OPEN) room.p2.ws.send(msg);
}

function broadcastSfx(
  room: GameRoom,
  sound: CoopSfxType,
  extra?: { durationSec?: number; count?: number; rightSide?: boolean },
): void {
  const msg = JSON.stringify({ type: 'sfx', sound, ...extra });
  if (room.p1 && room.p1.ws.readyState === WebSocket.OPEN) room.p1.ws.send(msg);
  if (room.p2 && room.p2.ws.readyState === WebSocket.OPEN) room.p2.ws.send(msg);
}

function anyPlayerWatchingCam(room: GameRoom, cam: CameraId): boolean {
  const p1Watches = Boolean(room.p1 && room.p1.cameraOpen && room.p1.activeCam === cam);
  const p2Watches = Boolean(room.p2 && room.p2.cameraOpen && room.p2.activeCam === cam);
  return p1Watches || p2Watches;
}

function anyPlayerHasCameraOpen(room: GameRoom): boolean {
  return Boolean((room.p1 && room.p1.cameraOpen) || (room.p2 && room.p2.cameraOpen));
}

function closeAllCameras(room: GameRoom): void {
  if (room.p1) room.p1.cameraOpen = false;
  if (room.p2) room.p2.cameraOpen = false;
}

function triggerJumpscare(room: GameRoom, who: AnimatronicId): void {
  if (
    room.phase === 'JUMPSCARE' ||
    room.phase === 'GAME_OVER' ||
    room.phase === 'WIN_6AM' ||
    room.phase === 'LOBBY'
  ) {
    return;
  }
  clearRoomTimers(room);
  closeAllCameras(room);
  room.leftLightOn = false;
  room.rightLightOn = false;
  room.goldenInOffice = false;
  room.roccoSprinting = false;
  room.roccoSprintStartedAt = null;
  room.timers.roccoSprintActive = false;
  room.attacker = who;
  room.phase = 'JUMPSCARE';
  broadcastSfx(room, 'jumpscare');
  broadcastState(room);

  scheduleRoomTimeout(
    room,
    () => {
      if (room.phase !== 'JUMPSCARE') return;
      room.phase = 'GAME_OVER';
      broadcastSfx(room, 'static_burst');
      broadcastState(room);
    },
    1550,
  );
}

function triggerWin6AM(room: GameRoom): void {
  if (
    room.phase === 'WIN_6AM' ||
    room.phase === 'JUMPSCARE' ||
    room.phase === 'GAME_OVER' ||
    room.phase === 'LOBBY'
  ) {
    return;
  }
  clearRoomTimers(room);
  closeAllCameras(room);
  room.leftLightOn = false;
  room.rightLightOn = false;
  room.goldenInOffice = false;
  room.roccoSprinting = false;
  room.roccoSprintStartedAt = null;
  room.timers.roccoSprintActive = false;
  room.phase = 'WIN_6AM';

  // Between regular nights 1-4, queue the secret Rocco Rush night automatically!
  room.secretIntermissionQueued = room.night >= 1 && room.night <= 4;
  broadcastSfx(room, 'win_6am');
  broadcastState(room);
}

function launchRoccoSprint(room: GameRoom): void {
  if (room.timers.roccoSprintActive || room.roccoSprinting || room.phase !== 'PLAYING') return;
  const isSecret = room.night === SECRET_NIGHT_ID;
  room.timers.roccoSprintActive = true;
  room.roccoSprinting = true;
  room.roccoSprintStartedAt = Date.now();
  room.timers.roccoSprintTimer = 0;
  broadcastSfx(room, 'rocco_sprint', { durationSec: 2.4 });
  broadcastState(room);

  scheduleRoomTimeout(
    room,
    () => {
      room.timers.roccoSprintActive = false;
      if (room.phase !== 'PLAYING') return;
      if (room.leftDoorClosed) {
        broadcastSfx(room, 'door_bang');
        // Secret Night has ~14-16 left-door rushes across 156s: keep drain tense (~3-4.5% each) yet mathematically winnable with sharp timing
        const drain = isSecret
          ? 2 + Math.min(room.timers.roccoBangCount, 5) * 0.5
          : 2 + Math.min(room.timers.roccoBangCount, 3) * 3;
        room.timers.roccoBangCount += 1;
        room.power = Math.max(0, room.power - drain);
        room.roccoSprinting = false;
        room.roccoSprintStartedAt = null;
        if (room.power <= 0) {
          startPowerOutSequence(room);
          return;
        }
        if (isSecret) {
          // Relentless left-door rush: reset straight to 1 or 2 and sprint again fast!
          room.roccoStage = Math.random() < 0.45 ? 1 : 2;
          room.timers.roccoSprintThreshold = 3.4 + Math.random() * 2.4;
          room.timers.roccoAccum = 0;
        } else {
          room.roccoStage = Math.random() < 0.5 ? 0 : 1;
        }
        broadcastState(room);
      } else {
        triggerJumpscare(room, 'rocco');
      }
    },
    2400,
  );
}

function startPowerOutSequence(room: GameRoom): void {
  clearRoomTimers(room);
  room.leftDoorClosed = false;
  room.rightDoorClosed = false;
  room.leftLightOn = false;
  room.rightLightOn = false;
  closeAllCameras(room);
  room.goldenInOffice = false;
  room.roccoSprinting = false;
  room.roccoSprintStartedAt = null;
  room.timers.roccoSprintActive = false;
  room.powerOutEyesVisible = false;
  room.phase = 'POWER_OUT';
  broadcastSfx(room, 'power_down');
  broadcastState(room);

  scheduleRoomTimeout(
    room,
    () => {
      if (room.phase !== 'POWER_OUT') return;
      room.powerOutEyesVisible = true;
      broadcastState(room);
    },
    2600,
  );

  const musicDuration = 6500 + Math.random() * 5000;
  scheduleRoomTimeout(
    room,
    () => {
      if (room.phase !== 'POWER_OUT') return;
      room.powerOutEyesVisible = false;
      broadcastState(room);
    },
    2600 + musicDuration,
  );

  scheduleRoomTimeout(
    room,
    () => {
      if (room.phase !== 'POWER_OUT') return;
      triggerJumpscare(room, 'bruno');
    },
    2600 + musicDuration + 1800,
  );

  const secPerHour = getSecondsPerHour(room.night);
  room.powerOutInterval = setInterval(() => {
    if (room.phase !== 'POWER_OUT') return;
    room.elapsedSec += 1;
    if (Math.floor(room.elapsedSec / secPerHour) >= 6) {
      triggerWin6AM(room);
      return;
    }
    broadcastState(room);
  }, 1000);
}

function startSimulationLoop(room: GameRoom): void {
  const dt = 0.2;
  room.tickInterval = setInterval(() => {
    if (room.phase !== 'PLAYING') return;

    const isSecret = room.night === SECRET_NIGHT_ID;
    const secPerHour = getSecondsPerHour(room.night);
    let dirty = false;

    room.elapsedSec += dt;
    const currentHour = Math.min(6, Math.floor(room.elapsedSec / secPerHour));
    if (currentHour >= 6) {
      triggerWin6AM(room);
      return;
    }

    // Power usage (steeper in co-op so teamwork matters!)
    const anyCam = anyPlayerHasCameraOpen(room);
    const bothCams = Boolean(room.p1?.cameraOpen && room.p2?.cameraOpen);
    const bars =
      1 +
      (room.leftDoorClosed ? 1 : 0) +
      (room.rightDoorClosed ? 1 : 0) +
      (room.leftLightOn ? 1 : 0) +
      (room.rightLightOn ? 1 : 0) +
      (anyCam ? 1 : 0) +
      (bothCams ? 1 : 0);

    const drainPerSec = isSecret
      ? bars === 1
        ? 0.08
        : bars === 2
          ? 0.2
          : bars === 3
            ? 0.34
            : bars === 4
              ? 0.52
              : 0.72
      : bars === 1
        ? 0.12
        : bars === 2
          ? 0.27
          : bars === 3
            ? 0.46
            : bars === 4
              ? 0.69
              : bars === 5
                ? 0.96
                : 1.16;

    room.power = Math.max(0, room.power - drainPerSec * dt);
    if (room.power <= 0) {
      startPowerOutSequence(room);
      return;
    }

    // Golden Bruno office timeout
    if (room.goldenInOffice) {
      room.timers.goldenTimer -= dt;
      if (room.timers.goldenTimer <= 0) {
        triggerJumpscare(room, 'dorado');
        return;
      }
    }

    const ai = getEffectiveCoopAI(room.night, room.baseAI, currentHour);
    const t = room.timers;

    if (!isSecret) {
      // Pip (faster in co-op: 3.9s)
      t.pipAccum += dt;
      if (room.pipLoc === 'OFFICE') {
        t.officeWaitPip += dt;
        const forceScareDelay = Math.max(3.2, 6.2 - ai.pip * 0.16);
        if (t.officeWaitPip >= forceScareDelay) {
          t.officeWaitPip = 0;
          triggerJumpscare(room, 'pip');
          return;
        }
      } else if (room.pipLoc === 'LEFT_DOOR') {
        t.doorWaitPip += dt;
        if (t.doorWaitPip >= 4.0) {
          t.doorWaitPip = 0;
          if (room.leftDoorClosed) {
            room.pipLoc = Math.random() < 0.5 ? '1B' : '5';
            t.pipScarePlayed = false;
            broadcastSfx(room, 'footsteps', { count: 2, rightSide: false });
            dirty = true;
          } else if (anyCam) {
            room.leftButtonJammed = true;
            room.pipLoc = 'OFFICE';
            t.officeWaitPip = 0;
            broadcastSfx(room, 'footsteps', { count: 3, rightSide: false });
            room.interferenceSeq += 1;
            dirty = true;
          } else if (Math.random() < 0.58 + ai.pip * 0.024) {
            triggerJumpscare(room, 'pip');
            return;
          }
        }
      } else if (t.pipAccum >= 3.9) {
        t.pipAccum = 0;
        if (ai.pip > 0 && Math.floor(Math.random() * 20) + 1 <= ai.pip) {
          const idx = PIP_PATH.indexOf(room.pipLoc);
          if (idx >= 0 && idx < PIP_PATH.length - 1) {
            const prev = room.pipLoc;
            const next = PIP_PATH[idx + 1];
            room.pipLoc = next;
            if (anyPlayerWatchingCam(room, prev as CameraId) || anyPlayerWatchingCam(room, next as CameraId)) {
              room.interferenceSeq += 1;
            }
            if (next === 'LEFT_DOOR') {
              t.doorWaitPip = 0;
              t.pipScarePlayed = false;
              broadcastSfx(room, 'footsteps', { count: 2, rightSide: false });
            }
            dirty = true;
          }
        }
      }

      // Marga (faster in co-op: 4.0s)
      t.margaAccum += dt;
      if (room.margaLoc === 'OFFICE') {
        t.officeWaitMarga += dt;
        const forceScareDelay = Math.max(3.2, 6.2 - ai.marga * 0.16);
        if (t.officeWaitMarga >= forceScareDelay) {
          t.officeWaitMarga = 0;
          triggerJumpscare(room, 'marga');
          return;
        }
      } else if (room.margaLoc === 'RIGHT_DOOR') {
        t.doorWaitMarga += dt;
        if (t.doorWaitMarga >= 4.0) {
          t.doorWaitMarga = 0;
          if (room.rightDoorClosed) {
            room.margaLoc = Math.random() < 0.5 ? '4A' : '7';
            t.margaScarePlayed = false;
            broadcastSfx(room, 'footsteps', { count: 2, rightSide: true });
            dirty = true;
          } else if (anyCam) {
            room.rightButtonJammed = true;
            room.margaLoc = 'OFFICE';
            t.officeWaitMarga = 0;
            broadcastSfx(room, 'footsteps', { count: 3, rightSide: true });
            room.interferenceSeq += 1;
            dirty = true;
          } else if (Math.random() < 0.58 + ai.marga * 0.024) {
            triggerJumpscare(room, 'marga');
            return;
          }
        }
      } else if (t.margaAccum >= 4.0) {
        t.margaAccum = 0;
        if (ai.marga > 0 && Math.floor(Math.random() * 20) + 1 <= ai.marga) {
          const idx = MARGA_PATH.indexOf(room.margaLoc);
          if (idx >= 0 && idx < MARGA_PATH.length - 1) {
            const prev = room.margaLoc;
            const next = MARGA_PATH[idx + 1];
            room.margaLoc = next;
            if (next === '6') broadcastSfx(room, 'kitchen');
            if (anyPlayerWatchingCam(room, prev as CameraId) || anyPlayerWatchingCam(room, next as CameraId)) {
              room.interferenceSeq += 1;
            }
            if (next === 'RIGHT_DOOR') {
              t.doorWaitMarga = 0;
              t.margaScarePlayed = false;
              broadcastSfx(room, 'footsteps', { count: 2, rightSide: true });
            }
            dirty = true;
          }
        }
      }

      // Bruno (faster in co-op: 2.75s)
      const brunoWatched =
        room.brunoLoc !== 'LEFT_DOOR' &&
        room.brunoLoc !== 'RIGHT_DOOR' &&
        room.brunoLoc !== 'OFFICE' &&
        anyPlayerWatchingCam(room, room.brunoLoc as CameraId);

      t.brunoAccum += dt;
      if (room.brunoLoc === 'RIGHT_DOOR') {
        t.doorWaitBruno += dt;
        if (t.doorWaitBruno >= 3.9 && !room.rightDoorClosed && !brunoWatched) {
          t.doorWaitBruno = 0;
          if (anyCam || Math.random() < 0.4 + ai.bruno * 0.025) {
            triggerJumpscare(room, 'bruno');
            return;
          }
        } else if (t.doorWaitBruno >= 4.8 && room.rightDoorClosed) {
          t.doorWaitBruno = 0;
          room.brunoLoc = '4A';
          broadcastSfx(room, 'bruno_laugh');
          dirty = true;
        }
      } else if (t.brunoAccum >= 2.75) {
        t.brunoAccum = 0;
        const canLeaveStage =
          room.brunoLoc !== '1A' || (room.pipLoc !== '1A' && room.margaLoc !== '1A');
        if (
          canLeaveStage &&
          !brunoWatched &&
          ai.bruno > 0 &&
          Math.floor(Math.random() * 20) + 1 <= ai.bruno
        ) {
          const idx = BRUNO_PATH.indexOf(room.brunoLoc);
          if (idx >= 0 && idx < BRUNO_PATH.length - 1) {
            const prev = room.brunoLoc;
            const next = BRUNO_PATH[idx + 1];
            room.brunoLoc = next;
            broadcastSfx(room, 'bruno_laugh');
            if (anyPlayerWatchingCam(room, prev as CameraId) || anyPlayerWatchingCam(room, next as CameraId)) {
              room.interferenceSeq += 1;
            }
            if (next === 'RIGHT_DOOR') t.doorWaitBruno = 0;
            dirty = true;
          }
        }
      }
    }

    // Rocco el Caimán (Pirate Cove -> CAM 2A -> LEFT_DOOR!)
    const watchingCove = anyPlayerWatchingCam(room, '1C');
    if (t.roccoLockUntil > 0) {
      t.roccoLockUntil = Math.max(0, t.roccoLockUntil - dt);
    }

    if (room.roccoStage === 3 && !room.roccoSprinting) {
      t.roccoSprintTimer += dt;
      if (t.roccoSprintTimer >= t.roccoSprintThreshold) {
        launchRoccoSprint(room);
        return;
      }
    } else if (room.roccoStage < 3) {
      t.roccoAccum += dt;
      const roccoCheckInterval = isSecret ? 1.1 : 3.2;
      if (t.roccoAccum >= roccoCheckInterval) {
        t.roccoAccum = 0;
        const canAdvance = isSecret
          ? t.roccoLockUntil <= 0 && (!watchingCove || Math.random() < 0.55)
          : !watchingCove &&
            t.roccoLockUntil <= 0 &&
            ai.rocco > 0 &&
            Math.floor(Math.random() * 20) + 1 <= ai.rocco;
        if (canAdvance) {
          room.roccoStage = Math.min(3, room.roccoStage + 1);
          if (room.roccoStage === 3) {
            t.roccoSprintTimer = 0;
            t.roccoSprintThreshold = isSecret ? 3.4 + Math.random() * 2.4 : 9.2;
          }
          dirty = true;
        }
      }
    }

    // Broadcast regular snapshot ~1x/sec or immediately on state change
    if (dirty || Math.abs(Math.round(room.elapsedSec * 5) % 5) === 0) {
      broadcastState(room);
    }
  }, dt * 1000);
}

function startNightInRoom(
  room: GameRoom,
  targetNight: number,
  customAI?: AILevels,
  returnToNight?: number | null,
): void {
  clearRoomTimers(room);
  const isSecret = targetNight === SECRET_NIGHT_ID;

  room.night = targetNight;
  room.baseAI =
    targetNight === 7 && customAI
      ? { ...customAI }
      : { ...(COOP_NIGHT_PRESETS[targetNight] ?? COOP_NIGHT_PRESETS[1]) };
  room.elapsedSec = 0;
  room.power = 100;
  room.leftDoorClosed = false;
  room.rightDoorClosed = false;
  room.leftLightOn = false;
  room.rightLightOn = false;
  room.leftButtonJammed = false;
  room.rightButtonJammed = false;
  closeAllCameras(room);
  if (room.p1) room.p1.activeCam = isSecret ? '2A' : '1A';
  if (room.p2) room.p2.activeCam = isSecret ? '1C' : '1A';
  room.brunoLoc = '1A';
  room.pipLoc = '1A';
  room.margaLoc = '1A';
  room.roccoStage = isSecret ? 1 : 0;
  room.roccoSprinting = false;
  room.roccoSprintStartedAt = null;
  room.goldenPoster = false;
  room.goldenInOffice = false;
  room.powerOutEyesVisible = false;
  room.secretIntermissionQueued = false;
  if (returnToNight !== undefined) {
    room.nextNightAfterSecret = returnToNight;
  } else if (!isSecret) {
    room.nextNightAfterSecret = null;
  }
  room.timers = createFreshTimers(isSecret);
  room.phase = 'NIGHT_INTRO';
  room.lastActiveAt = Date.now();
  broadcastState(room);

  scheduleRoomTimeout(
    room,
    () => {
      if (room.phase !== 'NIGHT_INTRO') return;
      room.phase = 'PLAYING';
      broadcastState(room);
      startSimulationLoop(room);
    },
    isSecret ? 2100 : 2400,
  );
}

function handleToggleDoor(room: GameRoom, side: 'left' | 'right'): void {
  if (room.phase !== 'PLAYING') return;
  if (side === 'left') {
    if (room.leftButtonJammed) {
      broadcastSfx(room, 'button_error');
      return;
    }
    room.leftDoorClosed = !room.leftDoorClosed;
  } else {
    if (room.rightButtonJammed) {
      broadcastSfx(room, 'button_error');
      return;
    }
    room.rightDoorClosed = !room.rightDoorClosed;
  }
  broadcastSfx(room, 'door_slam');
  broadcastState(room);
}

function handleToggleLight(room: GameRoom, side: 'left' | 'right'): void {
  if (room.phase !== 'PLAYING') return;
  if (side === 'left') {
    if (room.leftButtonJammed) {
      broadcastSfx(room, 'button_error');
      return;
    }
    room.rightLightOn = false;
    room.leftLightOn = !room.leftLightOn;
    if (room.leftLightOn && room.pipLoc === 'LEFT_DOOR' && !room.timers.pipScarePlayed) {
      room.timers.pipScarePlayed = true;
      broadcastSfx(room, 'window_scare');
    }
  } else {
    if (room.rightButtonJammed) {
      broadcastSfx(room, 'button_error');
      return;
    }
    room.leftLightOn = false;
    room.rightLightOn = !room.rightLightOn;
    if (
      room.rightLightOn &&
      (room.margaLoc === 'RIGHT_DOOR' || room.brunoLoc === 'RIGHT_DOOR') &&
      !room.timers.margaScarePlayed
    ) {
      room.timers.margaScarePlayed = true;
      broadcastSfx(room, 'window_scare');
    }
  }
  broadcastState(room);
}

function handleSetCamera(room: GameRoom, player: RoomPlayer, open: boolean): void {
  if (room.phase !== 'PLAYING') return;
  if (player.cameraOpen === open) return;
  player.cameraOpen = open;

  if (open) {
    if (room.goldenInOffice) {
      room.goldenInOffice = false;
      room.timers.goldenTimer = 0;
    }
    room.interferenceSeq += 1;
    if (player.activeCam === '2A' && room.roccoStage === 3 && !room.roccoSprinting) {
      launchRoccoSprint(room);
      return;
    }
    if (
      room.night !== SECRET_NIGHT_ID &&
      player.activeCam === '2B' &&
      room.night >= 2 &&
      room.elapsedSec >= REGULAR_SECONDS_PER_HOUR * 2 &&
      !room.goldenPoster &&
      Math.random() < 0.1
    ) {
      room.goldenPoster = true;
      broadcastSfx(room, 'window_scare');
    }
  } else {
    const isSecret = room.night === SECRET_NIGHT_ID;
    room.timers.roccoLockUntil =
      player.activeCam === '1C'
        ? isSecret
          ? 0.45 + Math.random() * 0.45
          : 1.6 + Math.random() * 2.8
        : isSecret
          ? 0.15 + Math.random() * 0.3
          : 0.4 + Math.random() * 0.9;

    if (!anyPlayerHasCameraOpen(room)) {
      if (room.leftButtonJammed) {
        scheduleRoomTimeout(
          room,
          () => {
            if (room.phase === 'PLAYING') triggerJumpscare(room, 'pip');
          },
          320,
        );
      } else if (room.rightButtonJammed) {
        scheduleRoomTimeout(
          room,
          () => {
            if (room.phase === 'PLAYING') triggerJumpscare(room, 'marga');
          },
          320,
        );
      } else if (room.goldenPoster) {
        room.goldenPoster = false;
        room.goldenInOffice = true;
        room.timers.goldenTimer = 3.2;
        broadcastSfx(room, 'window_scare');
      }
    }
  }
  broadcastState(room);
}

function handleSelectCam(room: GameRoom, player: RoomPlayer, cam: CameraId): void {
  if (room.phase !== 'PLAYING' || !player.cameraOpen || !VALID_CAMERAS.has(cam)) return;
  player.activeCam = cam;
  room.interferenceSeq += 1;

  if (cam === '2A' && room.roccoStage === 3 && !room.roccoSprinting) {
    launchRoccoSprint(room);
    return;
  }

  if (
    room.night !== SECRET_NIGHT_ID &&
    cam === '2B' &&
    room.night >= 2 &&
    room.elapsedSec >= REGULAR_SECONDS_PER_HOUR * 2 &&
    !room.goldenPoster &&
    Math.random() < 0.09
  ) {
    room.goldenPoster = true;
    broadcastSfx(room, 'window_scare');
  }

  if (cam === '6' && room.margaLoc === '6') {
    broadcastSfx(room, 'kitchen');
  }
  broadcastState(room);
}

function removePlayerFromRoom(ws: WebSocket, currentRoom: GameRoom | null, role: CoopRole | null): void {
  if (!currentRoom || !role) return;
  if (currentRoom[role]?.ws !== ws) return;
  currentRoom[role] = null;

  const remaining = role === 'p1' ? currentRoom.p2 : currentRoom.p1;
  if (!remaining) {
    clearRoomTimers(currentRoom);
    rooms.delete(currentRoom.code);
    return;
  }

  // Promote p2 to p1 if host left so remaining player can still restart or wait
  sendJson(remaining.ws, { type: 'partner_left', role });
  broadcastState(currentRoom);
}

async function startServer(): Promise<void> {
  const app = express();
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let activeRoom: GameRoom | null = null;
    let activeRole: CoopRole | null = null;
    let isAlive = true;

    ws.on('pong', () => {
      isAlive = true;
    });

    const heartbeat = setInterval(() => {
      if (!isAlive) {
        clearInterval(heartbeat);
        try {
          ws.terminate();
        } catch {
          // ignore
        }
        return;
      }
      isAlive = false;
      try {
        ws.ping();
      } catch {
        // ignore
      }
    }, 25_000);

    ws.on('message', (raw) => {
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        sendJson(ws, { type: 'error', message: 'Mensaje inválido' });
        return;
      }

      const type = String(data.type ?? '');

      if (type === 'create_room') {
        if (activeRoom && activeRole) {
          removePlayerFromRoom(ws, activeRoom, activeRole);
        }
        const code = generateRoomCode();
        const room = createRoom(code);
        const player: RoomPlayer = {
          ws,
          role: 'p1',
          cameraOpen: false,
          activeCam: '1A',
          panX: 0.5,
          lastPanBroadcast: 0,
        };
        room.p1 = player;
        rooms.set(code, room);
        activeRoom = room;
        activeRole = 'p1';
        sendJson(ws, { type: 'room_created', code, role: 'p1', state: buildSnapshot(room) });
        return;
      }

      if (type === 'join_room') {
        const code = String(data.code ?? '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'error', message: 'Sala no encontrada. Revisa el código.' });
          return;
        }
        let assignedRole: CoopRole | null = null;
        if (!room.p1) assignedRole = 'p1';
        else if (!room.p2) assignedRole = 'p2';
        else {
          sendJson(ws, { type: 'error', message: 'La sala ya está llena (2 jugadores).' });
          return;
        }

        if (activeRoom && activeRole && activeRoom !== room) {
          removePlayerFromRoom(ws, activeRoom, activeRole);
        }

        const player: RoomPlayer = {
          ws,
          role: assignedRole,
          cameraOpen: false,
          activeCam: room.night === SECRET_NIGHT_ID ? '2A' : '1A',
          panX: 0.5,
          lastPanBroadcast: 0,
        };
        room[assignedRole] = player;
        room.lastActiveAt = Date.now();
        activeRoom = room;
        activeRole = assignedRole;
        sendJson(ws, {
          type: 'room_joined',
          code: room.code,
          role: assignedRole,
          state: buildSnapshot(room),
        });
        const other = assignedRole === 'p1' ? room.p2 : room.p1;
        if (other) sendJson(other.ws, { type: 'partner_joined', role: assignedRole });
        broadcastState(room);
        return;
      }

      if (!activeRoom || !activeRole) return;
      const room = activeRoom;
      const player = room[activeRole];
      if (!player) return;
      room.lastActiveAt = Date.now();

      switch (type) {
        case 'start_game': {
          const nightNum = Math.min(8, Math.max(1, Number(data.night) || 1));
          let safeCustomAI: AILevels | undefined;
          if (nightNum === 7 && data.customAI && typeof data.customAI === 'object') {
            const c = data.customAI as Record<string, unknown>;
            const clamp = (v: unknown) => Math.min(20, Math.max(0, Number(v) || 0));
            safeCustomAI = {
              bruno: clamp(c.bruno),
              pip: clamp(c.pip),
              marga: clamp(c.marga),
              rocco: clamp(c.rocco),
            };
          }
          startNightInRoom(room, nightNum, safeCustomAI, null);
          break;
        }
        case 'start_secret_night': {
          const ret =
            typeof data.returnToNight === 'number' && data.returnToNight >= 1 && data.returnToNight <= 6
              ? data.returnToNight
              : room.nextNightAfterSecret;
          startNightInRoom(room, SECRET_NIGHT_ID, undefined, ret ?? null);
          break;
        }
        case 'continue_next': {
          if (room.phase === 'WIN_6AM' && room.secretIntermissionQueued) {
            room.nextNightAfterSecret = room.night + 1;
            room.secretIntermissionQueued = false;
            room.phase = 'SECRET_INTERMISSION';
            broadcastSfx(room, 'static_burst');
            broadcastState(room);
          } else if (room.phase === 'WIN_6AM' && room.night === SECRET_NIGHT_ID && room.nextNightAfterSecret) {
            startNightInRoom(room, room.nextNightAfterSecret, undefined, null);
          } else if (room.phase === 'WIN_6AM' && room.night < 6) {
            startNightInRoom(room, room.night + 1, undefined, null);
          }
          break;
        }
        case 'retry_night': {
          startNightInRoom(
            room,
            room.night,
            room.night === 7 ? room.baseAI : undefined,
            room.nextNightAfterSecret,
          );
          break;
        }
        case 'return_to_lobby': {
          clearRoomTimers(room);
          closeAllCameras(room);
          room.leftLightOn = false;
          room.rightLightOn = false;
          room.roccoSprinting = false;
          room.roccoSprintStartedAt = null;
          room.timers.roccoSprintActive = false;
          room.phase = 'LOBBY';
          broadcastState(room);
          break;
        }
        case 'leave_room': {
          removePlayerFromRoom(ws, activeRoom, activeRole);
          activeRoom = null;
          activeRole = null;
          break;
        }
        case 'toggle_door': {
          const side = data.side === 'right' ? 'right' : 'left';
          handleToggleDoor(room, side);
          break;
        }
        case 'toggle_light': {
          const side = data.side === 'right' ? 'right' : 'left';
          handleToggleLight(room, side);
          break;
        }
        case 'set_camera': {
          handleSetCamera(room, player, Boolean(data.open));
          break;
        }
        case 'select_cam': {
          handleSelectCam(room, player, String(data.cam ?? '1A') as CameraId);
          break;
        }
        case 'set_pan': {
          const rawPan = Number(data.panX);
          if (!Number.isFinite(rawPan)) break;
          const clamped = Math.min(1, Math.max(0, rawPan));
          player.panX = clamped;
          const now = Date.now();
          if (now - player.lastPanBroadcast >= 220) {
            player.lastPanBroadcast = now;
            broadcastState(room);
          }
          break;
        }
        case 'nose_honk': {
          broadcastSfx(room, 'nose_honk');
          break;
        }
      }
    });

    ws.on('close', () => {
      clearInterval(heartbeat);
      removePlayerFromRoom(ws, activeRoom, activeRole);
      activeRoom = null;
      activeRole = null;
    });

    ws.on('error', () => {
      clearInterval(heartbeat);
      removePlayerFromRoom(ws, activeRoom, activeRole);
      activeRoom = null;
      activeRole = null;
    });
  });

  // Periodic cleanup of stale empty rooms
  setInterval(() => {
    const now = Date.now();
    for (const [code, room] of rooms.entries()) {
      const alive1 = room.p1 && room.p1.ws.readyState === WebSocket.OPEN;
      const alive2 = room.p2 && room.p2.ws.readyState === WebSocket.OPEN;
      if (!alive1 && !alive2 && now - room.lastActiveAt > 15_000) {
        clearRoomTimers(room);
        rooms.delete(code);
      }
    }
  }, 30_000);

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.use((_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
