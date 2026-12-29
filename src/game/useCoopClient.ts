import { useCallback, useEffect, useRef, useState } from 'react';
import {
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  updateDoc,
  Unsubscribe,
} from 'firebase/firestore';
import { soundEngine } from './audio';
import { db } from './firebase';
import {
  CoopLobbyPhase,
  CoopRole,
  CoopRoomSnapshot,
  CoopSfxType,
} from './multiplayerTypes';
import {
  AILevels,
  AnimatronicId,
  CameraId,
  LocationId,
  SECRET_NIGHT_ID,
} from './types';

interface FirestorePlayer {
  id: string;
  connected: boolean;
  cameraOpen: boolean;
  activeCam: CameraId;
  panX: number;
  label: string;
  lastSeen: number;
}

interface FirestoreRoomDoc {
  code: string;
  hostId: string;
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
  sfxSeq: number;
  sfxType: string;
  sfxDurationSec: number;
  sfxCount: number;
  sfxRightSide: boolean;
  p1: FirestorePlayer;
  p2: FirestorePlayer | null;
  serverNow: number;
}

interface HostTimers {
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
  lastSyncAt: number;
}

const PIP_PATH: LocationId[] = ['1A', '1B', '5', '2A', '2B', '3', 'LEFT_DOOR'];
const MARGA_PATH: LocationId[] = ['1A', '1B', '7', '6', '4A', '4B', 'RIGHT_DOOR'];
const BRUNO_PATH: LocationId[] = ['1A', '1B', '7', '6', '4A', '4B', 'RIGHT_DOOR'];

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
const ROOM_COLLECTION = 'rooms';

function getClientId(): string {
  try {
    const key = 'cinco_noches_coop_pid_v1';
    const existing = window.sessionStorage.getItem(key);
    if (existing) return existing;
    const created = `p_${Math.random().toString(36).slice(2, 12)}_${Date.now().toString(36)}`;
    window.sessionStorage.setItem(key, created);
    return created;
  } catch {
    return `p_${Math.random().toString(36).slice(2, 12)}`;
  }
}

function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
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

function createFreshTimers(isSecret: boolean): HostTimers {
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
    lastSyncAt: Date.now(),
  };
}

function toSnapshot(d: FirestoreRoomDoc): CoopRoomSnapshot {
  return {
    roomCode: d.code,
    phase: d.phase,
    night: d.night,
    isSecretNight: d.isSecretNight,
    baseAI: d.baseAI,
    elapsedSec: d.elapsedSec,
    secondsPerHour: d.secondsPerHour,
    power: d.power,
    leftDoorClosed: d.leftDoorClosed,
    rightDoorClosed: d.rightDoorClosed,
    leftLightOn: d.leftLightOn,
    rightLightOn: d.rightLightOn,
    leftButtonJammed: d.leftButtonJammed,
    rightButtonJammed: d.rightButtonJammed,
    brunoLoc: d.brunoLoc,
    pipLoc: d.pipLoc,
    margaLoc: d.margaLoc,
    roccoStage: d.roccoStage,
    roccoSprinting: d.roccoSprinting,
    roccoSprintStartedAt: d.roccoSprintStartedAt,
    goldenPoster: d.goldenPoster,
    goldenInOffice: d.goldenInOffice,
    powerOutEyesVisible: d.powerOutEyesVisible,
    attacker: d.attacker,
    interferenceSeq: d.interferenceSeq,
    nextNightAfterSecret: d.nextNightAfterSecret,
    secretIntermissionQueued: d.secretIntermissionQueued,
    players: {
      p1: d.p1
        ? {
            connected: d.p1.connected,
            cameraOpen: d.p1.cameraOpen,
            activeCam: d.p1.activeCam,
            panX: d.p1.panX,
            label: d.p1.label,
          }
        : null,
      p2: d.p2
        ? {
            connected: d.p2.connected,
            cameraOpen: d.p2.cameraOpen,
            activeCam: d.p2.activeCam,
            panX: d.p2.panX,
            label: d.p2.label,
          }
        : null,
    },
    serverNow: d.serverNow,
  };
}

function playCoopSfx(sound: CoopSfxType, durationSec: number, count: number, rightSide: boolean): void {
  switch (sound) {
    case 'door_slam':
      soundEngine.playDoorSlam();
      break;
    case 'door_bang':
      soundEngine.playDoorBang();
      break;
    case 'button_error':
      soundEngine.playButtonError();
      break;
    case 'rocco_sprint':
      soundEngine.playRoccoSprintFootsteps(durationSec || 2.4);
      break;
    case 'window_scare':
      soundEngine.playWindowScare();
      break;
    case 'kitchen':
      soundEngine.playKitchenClatter();
      break;
    case 'footsteps':
      soundEngine.playFootsteps(count || 2, rightSide);
      break;
    case 'bruno_laugh':
      soundEngine.playBrunoLaugh();
      break;
    case 'power_down':
      soundEngine.stopOfficeAmbience();
      soundEngine.setLightBuzz(false);
      soundEngine.playPowerDown();
      break;
    case 'jumpscare':
      soundEngine.stopOfficeAmbience();
      soundEngine.stopMusicBox();
      soundEngine.setLightBuzz(false);
      soundEngine.playJumpscare();
      break;
    case 'static_burst':
      soundEngine.playStaticBurst(0.6);
      break;
    case 'win_6am':
      soundEngine.stopOfficeAmbience();
      soundEngine.stopMusicBox();
      soundEngine.setLightBuzz(false);
      soundEngine.play6AMChime();
      break;
    case 'nose_honk':
      soundEngine.playNoseHonk();
      break;
  }
}

export function useCoopClient() {
  const clientIdRef = useRef<string>(getClientId());
  const unsubRef = useRef<Unsubscribe | null>(null);
  const roomDocRef = useRef<FirestoreRoomDoc | null>(null);
  const roleRef = useRef<CoopRole | null>(null);
  const activeCodeRef = useRef<string | null>(null);
  const timersRef = useRef<HostTimers>(createFreshTimers(false));
  const pendingTimeoutsRef = useRef<number[]>([]);
  const simIntervalRef = useRef<number | null>(null);
  const powerOutIntervalRef = useRef<number | null>(null);
  const lastPanSentRef = useRef<number>(0);

  const lastPlayedSfxSeqRef = useRef<number>(0);
  const prevPhaseRef = useRef<string | null>(null);
  const prevPowerEyesRef = useRef<boolean>(false);
  const prevPartnerConnectedRef = useRef<boolean>(false);
  const noticeTimerRef = useRef<number | null>(null);

  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [role, setRole] = useState<CoopRole | null>(null);
  const [roomState, setRoomState] = useState<CoopRoomSnapshot | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const showNotice = useCallback((text: string) => {
    setNoticeMsg(text);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setNoticeMsg(null);
      noticeTimerRef.current = null;
    }, 3200);
  }, []);

  const clearHostTimers = useCallback(() => {
    if (simIntervalRef.current !== null) {
      window.clearInterval(simIntervalRef.current);
      simIntervalRef.current = null;
    }
    if (powerOutIntervalRef.current !== null) {
      window.clearInterval(powerOutIntervalRef.current);
      powerOutIntervalRef.current = null;
    }
    for (const t of pendingTimeoutsRef.current) {
      window.clearTimeout(t);
    }
    pendingTimeoutsRef.current = [];
  }, []);

  const scheduleHostTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      pendingTimeoutsRef.current = pendingTimeoutsRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    pendingTimeoutsRef.current.push(id);
  }, []);

  const patchRoom = useCallback(async (patch: Record<string, unknown>) => {
    const code = activeCodeRef.current;
    if (!code) return;
    try {
      await updateDoc(doc(db, ROOM_COLLECTION, code), {
        ...patch,
        serverNow: Date.now(),
      });
    } catch (err) {
      console.error('Firestore coop update error:', err);
    }
  }, []);

  const makeSfxPatch = useCallback(
    (
      sound: CoopSfxType,
      opts?: { durationSec?: number; count?: number; rightSide?: boolean },
    ) => {
      const nextSeq = (roomDocRef.current?.sfxSeq ?? 0) + 1;
      if (roomDocRef.current) {
        roomDocRef.current.sfxSeq = nextSeq;
      }
      return {
        sfxSeq: nextSeq,
        sfxType: sound,
        sfxDurationSec: opts?.durationSec ?? 0,
        sfxCount: opts?.count ?? 0,
        sfxRightSide: Boolean(opts?.rightSide),
      };
    },
    [],
  );

  // Trigger host-authoritative jumpscare
  const hostTriggerJumpscare = useCallback(
    (who: AnimatronicId) => {
      const d = roomDocRef.current;
      if (!d || roleRef.current !== 'p1') return;
      if (
        d.phase === 'JUMPSCARE' ||
        d.phase === 'GAME_OVER' ||
        d.phase === 'WIN_6AM' ||
        d.phase === 'LOBBY'
      ) {
        return;
      }
      clearHostTimers();
      timersRef.current.roccoSprintActive = false;
      void patchRoom({
        phase: 'JUMPSCARE',
        attacker: who,
        leftLightOn: false,
        rightLightOn: false,
        goldenInOffice: false,
        roccoSprinting: false,
        roccoSprintStartedAt: null,
        'p1.cameraOpen': false,
        ...(d.p2 ? { 'p2.cameraOpen': false } : {}),
        ...makeSfxPatch('jumpscare'),
      });
      scheduleHostTimeout(() => {
        if (roomDocRef.current?.phase !== 'JUMPSCARE') return;
        void patchRoom({
          phase: 'GAME_OVER',
          ...makeSfxPatch('static_burst'),
        });
      }, 1550);
    },
    [clearHostTimers, makeSfxPatch, patchRoom, scheduleHostTimeout],
  );

  // Trigger host-authoritative 6 AM win
  const hostTriggerWin6AM = useCallback(() => {
    const d = roomDocRef.current;
    if (!d || roleRef.current !== 'p1') return;
    if (
      d.phase === 'WIN_6AM' ||
      d.phase === 'JUMPSCARE' ||
      d.phase === 'GAME_OVER' ||
      d.phase === 'LOBBY'
    ) {
      return;
    }
    clearHostTimers();
    timersRef.current.roccoSprintActive = false;
    const queueSecret = d.night >= 1 && d.night <= 4;
    void patchRoom({
      phase: 'WIN_6AM',
      leftLightOn: false,
      rightLightOn: false,
      goldenInOffice: false,
      roccoSprinting: false,
      roccoSprintStartedAt: null,
      secretIntermissionQueued: queueSecret,
      'p1.cameraOpen': false,
      ...(d.p2 ? { 'p2.cameraOpen': false } : {}),
      ...makeSfxPatch('win_6am'),
    });
  }, [clearHostTimers, makeSfxPatch, patchRoom]);

  // Host launches Rocco left-door sprint
  const hostLaunchRoccoSprint = useCallback(() => {
    const d = roomDocRef.current;
    if (!d || roleRef.current !== 'p1' || d.phase !== 'PLAYING') return;
    if (timersRef.current.roccoSprintActive || d.roccoSprinting) return;
    const isSecret = d.night === SECRET_NIGHT_ID;
    const startedAt = Date.now();
    timersRef.current.roccoSprintActive = true;
    timersRef.current.roccoSprintTimer = 0;
    d.roccoSprinting = true;
    d.roccoSprintStartedAt = startedAt;

    void patchRoom({
      roccoSprinting: true,
      roccoSprintStartedAt: startedAt,
      ...makeSfxPatch('rocco_sprint', { durationSec: 2.4 }),
    });

    scheduleHostTimeout(() => {
      timersRef.current.roccoSprintActive = false;
      const cur = roomDocRef.current;
      if (!cur || cur.phase !== 'PLAYING') return;
      if (cur.leftDoorClosed) {
        const drain = isSecret
          ? 2 + Math.min(timersRef.current.roccoBangCount, 5) * 0.5
          : 2 + Math.min(timersRef.current.roccoBangCount, 3) * 3;
        timersRef.current.roccoBangCount += 1;
        const nextPower = Math.max(0, cur.power - drain);
        cur.power = nextPower;
        cur.roccoSprinting = false;
        cur.roccoSprintStartedAt = null;
        if (nextPower <= 0) {
          hostStartPowerOut();
          return;
        }
        const nextStage = isSecret
          ? Math.random() < 0.45
            ? 1
            : 2
          : Math.random() < 0.5
            ? 0
            : 1;
        if (isSecret) {
          timersRef.current.roccoSprintThreshold = 3.4 + Math.random() * 2.4;
          timersRef.current.roccoAccum = 0;
        }
        cur.roccoStage = nextStage;
        void patchRoom({
          power: nextPower,
          roccoSprinting: false,
          roccoSprintStartedAt: null,
          roccoStage: nextStage,
          ...makeSfxPatch('door_bang'),
        });
      } else {
        hostTriggerJumpscare('rocco');
      }
    }, 2400);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hostTriggerJumpscare, makeSfxPatch, patchRoom, scheduleHostTimeout]);

  // Host triggers Power Outage sequence
  const hostStartPowerOut = useCallback(() => {
    const d = roomDocRef.current;
    if (!d || roleRef.current !== 'p1') return;
    clearHostTimers();
    timersRef.current.roccoSprintActive = false;
    void patchRoom({
      phase: 'POWER_OUT',
      power: 0,
      leftDoorClosed: false,
      rightDoorClosed: false,
      leftLightOn: false,
      rightLightOn: false,
      goldenInOffice: false,
      roccoSprinting: false,
      roccoSprintStartedAt: null,
      powerOutEyesVisible: false,
      'p1.cameraOpen': false,
      ...(d.p2 ? { 'p2.cameraOpen': false } : {}),
      ...makeSfxPatch('power_down'),
    });

    scheduleHostTimeout(() => {
      if (roomDocRef.current?.phase !== 'POWER_OUT') return;
      void patchRoom({ powerOutEyesVisible: true });
    }, 2600);

    const musicDuration = 6500 + Math.random() * 5500;
    scheduleHostTimeout(() => {
      if (roomDocRef.current?.phase !== 'POWER_OUT') return;
      void patchRoom({ powerOutEyesVisible: false });
    }, 2600 + musicDuration);

    scheduleHostTimeout(() => {
      if (roomDocRef.current?.phase !== 'POWER_OUT') return;
      hostTriggerJumpscare('bruno');
    }, 2600 + musicDuration + 1800);

    const secPerHour = getSecondsPerHour(d.night);
    powerOutIntervalRef.current = window.setInterval(() => {
      const cur = roomDocRef.current;
      if (!cur || cur.phase !== 'POWER_OUT') return;
      cur.elapsedSec += 1;
      if (Math.floor(cur.elapsedSec / secPerHour) >= 6) {
        hostTriggerWin6AM();
        return;
      }
      void patchRoom({ elapsedSec: cur.elapsedSec });
    }, 1000);
  }, [clearHostTimers, hostTriggerJumpscare, hostTriggerWin6AM, makeSfxPatch, patchRoom, scheduleHostTimeout]);

  // Host simulation tick loop (250ms local cadence, synced cleanly on events + ~1.1s heartbeat)
  const startHostLoop = useCallback(() => {
    if (simIntervalRef.current !== null) {
      window.clearInterval(simIntervalRef.current);
    }
    const dt = 0.25;

    simIntervalRef.current = window.setInterval(() => {
      const d = roomDocRef.current;
      if (!d || roleRef.current !== 'p1' || d.phase !== 'PLAYING') return;

      const isSecret = d.night === SECRET_NIGHT_ID;
      const secPerHour = getSecondsPerHour(d.night);
      const t = timersRef.current;
      const patch: Record<string, unknown> = {};
      let sfxArgs: { sound: CoopSfxType; durationSec?: number; count?: number; rightSide?: boolean } | null = null;
      let dirty = false;

      d.elapsedSec = Math.min(600, d.elapsedSec + dt);
      const currentHour = Math.min(6, Math.floor(d.elapsedSec / secPerHour));
      if (currentHour >= 6) {
        hostTriggerWin6AM();
        return;
      }

      // Steeper co-op power drain
      const anyCam = Boolean(d.p1?.cameraOpen || d.p2?.cameraOpen);
      const bothCams = Boolean(d.p1?.cameraOpen && d.p2?.cameraOpen);
      const bars =
        1 +
        (d.leftDoorClosed ? 1 : 0) +
        (d.rightDoorClosed ? 1 : 0) +
        (d.leftLightOn ? 1 : 0) +
        (d.rightLightOn ? 1 : 0) +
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

      d.power = Math.max(0, d.power - drainPerSec * dt);
      if (d.power <= 0) {
        hostStartPowerOut();
        return;
      }

      if (d.goldenInOffice) {
        t.goldenTimer -= dt;
        if (t.goldenTimer <= 0) {
          hostTriggerJumpscare('dorado');
          return;
        }
      }

      const ai = getEffectiveCoopAI(d.night, d.baseAI, currentHour);
      const anyWatches = (cam: CameraId) =>
        Boolean((d.p1?.cameraOpen && d.p1.activeCam === cam) || (d.p2?.cameraOpen && d.p2.activeCam === cam));

      if (!anyCam && d.goldenPoster) {
        d.goldenPoster = false;
        d.goldenInOffice = true;
        t.goldenTimer = 3.2;
        patch.goldenPoster = false;
        patch.goldenInOffice = true;
        sfxArgs = { sound: 'window_scare' };
        dirty = true;
      }

      if (!isSecret) {
        // Pip
        t.pipAccum += dt;
        if (d.pipLoc === 'OFFICE') {
          t.officeWaitPip += dt;
          if (t.officeWaitPip >= Math.max(3.2, 6.2 - ai.pip * 0.16)) {
            t.officeWaitPip = 0;
            hostTriggerJumpscare('pip');
            return;
          }
        } else if (d.pipLoc === 'LEFT_DOOR') {
          t.doorWaitPip += dt;
          if (t.doorWaitPip >= 4.0) {
            t.doorWaitPip = 0;
            if (d.leftDoorClosed) {
              d.pipLoc = Math.random() < 0.5 ? '1B' : '5';
              patch.pipLoc = d.pipLoc;
              t.pipScarePlayed = false;
              sfxArgs = { sound: 'footsteps', count: 2, rightSide: false };
              dirty = true;
            } else if (anyCam) {
              d.leftButtonJammed = true;
              d.pipLoc = 'OFFICE';
              patch.leftButtonJammed = true;
              patch.pipLoc = 'OFFICE';
              patch.interferenceSeq = d.interferenceSeq + 1;
              d.interferenceSeq += 1;
              t.officeWaitPip = 0;
              sfxArgs = { sound: 'footsteps', count: 3, rightSide: false };
              dirty = true;
            } else if (Math.random() < 0.58 + ai.pip * 0.024) {
              hostTriggerJumpscare('pip');
              return;
            }
          }
        } else if (t.pipAccum >= 3.9) {
          t.pipAccum = 0;
          if (ai.pip > 0 && Math.floor(Math.random() * 20) + 1 <= ai.pip) {
            const idx = PIP_PATH.indexOf(d.pipLoc);
            if (idx >= 0 && idx < PIP_PATH.length - 1) {
              const prev = d.pipLoc;
              const next = PIP_PATH[idx + 1];
              d.pipLoc = next;
              patch.pipLoc = next;
              if (anyWatches(prev as CameraId) || anyWatches(next as CameraId)) {
                d.interferenceSeq += 1;
                patch.interferenceSeq = d.interferenceSeq;
              }
              if (next === 'LEFT_DOOR') {
                t.doorWaitPip = 0;
                t.pipScarePlayed = false;
                sfxArgs = { sound: 'footsteps', count: 2, rightSide: false };
              }
              dirty = true;
            }
          }
        }

        // Marga
        t.margaAccum += dt;
        if (d.margaLoc === 'OFFICE') {
          t.officeWaitMarga += dt;
          if (t.officeWaitMarga >= Math.max(3.2, 6.2 - ai.marga * 0.16)) {
            t.officeWaitMarga = 0;
            hostTriggerJumpscare('marga');
            return;
          }
        } else if (d.margaLoc === 'RIGHT_DOOR') {
          t.doorWaitMarga += dt;
          if (t.doorWaitMarga >= 4.0) {
            t.doorWaitMarga = 0;
            if (d.rightDoorClosed) {
              d.margaLoc = Math.random() < 0.5 ? '4A' : '7';
              patch.margaLoc = d.margaLoc;
              t.margaScarePlayed = false;
              sfxArgs = { sound: 'footsteps', count: 2, rightSide: true };
              dirty = true;
            } else if (anyCam) {
              d.rightButtonJammed = true;
              d.margaLoc = 'OFFICE';
              patch.rightButtonJammed = true;
              patch.margaLoc = 'OFFICE';
              d.interferenceSeq += 1;
              patch.interferenceSeq = d.interferenceSeq;
              t.officeWaitMarga = 0;
              sfxArgs = { sound: 'footsteps', count: 3, rightSide: true };
              dirty = true;
            } else if (Math.random() < 0.58 + ai.marga * 0.024) {
              hostTriggerJumpscare('marga');
              return;
            }
          }
        } else if (t.margaAccum >= 4.0) {
          t.margaAccum = 0;
          if (ai.marga > 0 && Math.floor(Math.random() * 20) + 1 <= ai.marga) {
            const idx = MARGA_PATH.indexOf(d.margaLoc);
            if (idx >= 0 && idx < MARGA_PATH.length - 1) {
              const prev = d.margaLoc;
              const next = MARGA_PATH[idx + 1];
              d.margaLoc = next;
              patch.margaLoc = next;
              if (next === '6') sfxArgs = { sound: 'kitchen' };
              if (anyWatches(prev as CameraId) || anyWatches(next as CameraId)) {
                d.interferenceSeq += 1;
                patch.interferenceSeq = d.interferenceSeq;
              }
              if (next === 'RIGHT_DOOR') {
                t.doorWaitMarga = 0;
                t.margaScarePlayed = false;
                sfxArgs = { sound: 'footsteps', count: 2, rightSide: true };
              }
              dirty = true;
            }
          }
        }

        // Bruno
        const brunoWatched =
          d.brunoLoc !== 'LEFT_DOOR' &&
          d.brunoLoc !== 'RIGHT_DOOR' &&
          d.brunoLoc !== 'OFFICE' &&
          anyWatches(d.brunoLoc as CameraId);
        t.brunoAccum += dt;
        if (d.brunoLoc === 'RIGHT_DOOR') {
          t.doorWaitBruno += dt;
          if (t.doorWaitBruno >= 3.9 && !d.rightDoorClosed && !brunoWatched) {
            t.doorWaitBruno = 0;
            if (anyCam || Math.random() < 0.4 + ai.bruno * 0.025) {
              hostTriggerJumpscare('bruno');
              return;
            }
          } else if (t.doorWaitBruno >= 4.8 && d.rightDoorClosed) {
            t.doorWaitBruno = 0;
            d.brunoLoc = '4A';
            patch.brunoLoc = '4A';
            sfxArgs = { sound: 'bruno_laugh' };
            dirty = true;
          }
        } else if (t.brunoAccum >= 2.75) {
          t.brunoAccum = 0;
          const canLeaveStage =
            d.brunoLoc !== '1A' || (d.pipLoc !== '1A' && d.margaLoc !== '1A');
          if (
            canLeaveStage &&
            !brunoWatched &&
            ai.bruno > 0 &&
            Math.floor(Math.random() * 20) + 1 <= ai.bruno
          ) {
            const idx = BRUNO_PATH.indexOf(d.brunoLoc);
            if (idx >= 0 && idx < BRUNO_PATH.length - 1) {
              const prev = d.brunoLoc;
              const next = BRUNO_PATH[idx + 1];
              d.brunoLoc = next;
              patch.brunoLoc = next;
              sfxArgs = { sound: 'bruno_laugh' };
              if (anyWatches(prev as CameraId) || anyWatches(next as CameraId)) {
                d.interferenceSeq += 1;
                patch.interferenceSeq = d.interferenceSeq;
              }
              if (next === 'RIGHT_DOOR') t.doorWaitBruno = 0;
              dirty = true;
            }
          }
        }
      }

      // Rocco (Pirate Cove -> CAM 2A -> strictly LEFT_DOOR!)
      const watchingCove = anyWatches('1C');
      if (t.roccoLockUntil > 0) {
        t.roccoLockUntil = Math.max(0, t.roccoLockUntil - dt);
      }
      if (d.roccoStage === 3 && !d.roccoSprinting) {
        t.roccoSprintTimer += dt;
        if (anyWatches('2A') || t.roccoSprintTimer >= t.roccoSprintThreshold) {
          hostLaunchRoccoSprint();
          return;
        }
      } else if (d.roccoStage < 3) {
        t.roccoAccum += dt;
        const roccoInterval = isSecret ? 1.15 : 3.2;
        if (t.roccoAccum >= roccoInterval) {
          t.roccoAccum = 0;
          const canAdvance = isSecret
            ? t.roccoLockUntil <= 0 && (!watchingCove || Math.random() < 0.55)
            : !watchingCove &&
              t.roccoLockUntil <= 0 &&
              ai.rocco > 0 &&
              Math.floor(Math.random() * 20) + 1 <= ai.rocco;
          if (canAdvance) {
            d.roccoStage = Math.min(3, d.roccoStage + 1);
            patch.roccoStage = d.roccoStage;
            if (d.roccoStage === 3) {
              t.roccoSprintTimer = 0;
              t.roccoSprintThreshold = isSecret ? 3.4 + Math.random() * 2.4 : 9.2;
            }
            dirty = true;
          }
        }
      }

      const now = Date.now();
      if (dirty || now - t.lastSyncAt >= 1100) {
        t.lastSyncAt = now;
        patch.elapsedSec = d.elapsedSec;
        patch.power = d.power;
        if (sfxArgs) {
          Object.assign(patch, makeSfxPatch(sfxArgs.sound, sfxArgs));
        }
        void patchRoom(patch);
      }
    }, dt * 1000);
  }, [
    hostLaunchRoccoSprint,
    hostStartPowerOut,
    hostTriggerJumpscare,
    hostTriggerWin6AM,
    makeSfxPatch,
    patchRoom,
  ]);

  // Subscribe to Firestore room document in real time
  const subscribeToRoom = useCallback(
    (code: string, myRole: CoopRole) => {
      if (unsubRef.current) {
        unsubRef.current();
        unsubRef.current = null;
      }
      activeCodeRef.current = code;
      roleRef.current = myRole;
      setRole(myRole);

      const ref = doc(db, ROOM_COLLECTION, code);
      unsubRef.current = onSnapshot(
        ref,
        (snap) => {
          if (!snap.exists()) {
            setErrorMsg('La sala fue cerrada.');
            setRoomState(null);
            setRole(null);
            setConnected(false);
            activeCodeRef.current = null;
            roleRef.current = null;
            roomDocRef.current = null;
            clearHostTimers();
            return;
          }
          const prev = roomDocRef.current;
          const data = snap.data() as FirestoreRoomDoc;
          if (myRole === 'p1' && prev && prev.phase === 'PLAYING' && data.phase === 'PLAYING') {
            data.elapsedSec = Math.max(prev.elapsedSec, data.elapsedSec);
            data.power = Math.min(prev.power, data.power);
            if (timersRef.current.roccoSprintActive && !data.roccoSprinting) {
              data.roccoSprinting = true;
              data.roccoSprintStartedAt = prev.roccoSprintStartedAt;
            }
          }
          roomDocRef.current = data;
          setConnected(true);
          setConnecting(false);
          setClockOffsetMs(data.serverNow - Date.now());
          setRoomState(toSnapshot(data));

          // Play discrete SFX once per monotonic sfxSeq bump
          if (data.sfxSeq > lastPlayedSfxSeqRef.current && data.sfxType) {
            lastPlayedSfxSeqRef.current = data.sfxSeq;
            playCoopSfx(
              data.sfxType as CoopSfxType,
              data.sfxDurationSec,
              data.sfxCount,
              data.sfxRightSide,
            );
          }

          // Partner join/leave notices
          const partner = myRole === 'p1' ? data.p2 : data.p1;
          const partnerNow = Boolean(partner?.connected);
          if (partnerNow && !prevPartnerConnectedRef.current && data.phase !== 'LOBBY') {
            showNotice('Tu compañero entró a la oficina');
          } else if (!partnerNow && prevPartnerConnectedRef.current) {
            showNotice('Tu compañero salió de la sala');
          }
          prevPartnerConnectedRef.current = partnerNow;

          // Continuous audio loops synced on phase change
          if (data.phase !== prevPhaseRef.current) {
            if (data.phase === 'PLAYING') {
              soundEngine.stopMusicBox();
              soundEngine.startOfficeAmbience();
              if (myRole === 'p1') startHostLoop();
            } else if (data.phase === 'LOBBY' || data.phase === 'NIGHT_INTRO') {
              soundEngine.stopOfficeAmbience();
              soundEngine.stopMusicBox();
              soundEngine.setLightBuzz(false);
              if (data.phase === 'LOBBY') clearHostTimers();
            } else if (data.phase === 'WIN_6AM' || data.phase === 'GAME_OVER') {
              clearHostTimers();
            }
            prevPhaseRef.current = data.phase;
          }

          // Power-out music box sync
          if (data.phase === 'POWER_OUT') {
            if (data.powerOutEyesVisible && !prevPowerEyesRef.current) {
              soundEngine.startMusicBox();
            } else if (!data.powerOutEyesVisible && prevPowerEyesRef.current) {
              soundEngine.stopMusicBox();
            }
          }
          prevPowerEyesRef.current = data.powerOutEyesVisible;

          // Hallway fluorescent buzz sync
          if (data.phase === 'PLAYING') {
            soundEngine.setLightBuzz(data.leftLightOn || data.rightLightOn);
          }
        },
        (err) => {
          console.error('Firestore onSnapshot error:', err);
          setConnected(false);
          setConnecting(false);
          setErrorMsg('No se pudo conectar con la sala online.');
        },
      );
    },
    [clearHostTimers, showNotice, startHostLoop],
  );

  const disconnect = useCallback(() => {
    const code = activeCodeRef.current;
    const myRole = roleRef.current;
    const cur = roomDocRef.current;
    clearHostTimers();

    if (unsubRef.current) {
      unsubRef.current();
      unsubRef.current = null;
    }

    if (code && myRole) {
      const ref = doc(db, ROOM_COLLECTION, code);
      if (myRole === 'p1' && (!cur?.p2 || !cur.p2.connected)) {
        void deleteDoc(ref).catch(() => {});
      } else if (myRole === 'p2') {
        void updateDoc(ref, { p2: null, serverNow: Date.now() }).catch(() => {});
      } else if (myRole === 'p1') {
        void updateDoc(ref, { 'p1.connected': false, serverNow: Date.now() }).catch(() => {});
      }
    }

    soundEngine.stopOfficeAmbience();
    soundEngine.stopMusicBox();
    soundEngine.setLightBuzz(false);

    activeCodeRef.current = null;
    roleRef.current = null;
    roomDocRef.current = null;
    prevPhaseRef.current = null;
    prevPowerEyesRef.current = false;
    prevPartnerConnectedRef.current = false;
    lastPlayedSfxSeqRef.current = 0;

    setConnected(false);
    setConnecting(false);
    setRole(null);
    setRoomState(null);
    setErrorMsg(null);
  }, [clearHostTimers]);

  useEffect(() => {
    return () => {
      clearHostTimers();
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
      if (unsubRef.current) unsubRef.current();
    };
  }, [clearHostTimers]);

  const clearError = useCallback(() => setErrorMsg(null), []);

  const createRoom = useCallback(async () => {
    soundEngine.unlock();
    setConnecting(true);
    setErrorMsg(null);
    try {
      let code = '';
      for (let i = 0; i < 8; i++) {
        const candidate = generateRoomCode();
        const existing = await getDoc(doc(db, ROOM_COLLECTION, candidate));
        if (!existing.exists()) {
          code = candidate;
          break;
        }
      }
      if (!code) {
        throw new Error('No se pudo generar un código libre.');
      }

      const now = Date.now();
      const myId = clientIdRef.current;
      const initialDoc: FirestoreRoomDoc = {
        code,
        hostId: myId,
        phase: 'LOBBY',
        night: 1,
        isSecretNight: false,
        baseAI: { ...COOP_NIGHT_PRESETS[1] },
        elapsedSec: 0,
        secondsPerHour: REGULAR_SECONDS_PER_HOUR,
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
        sfxSeq: 0,
        sfxType: '',
        sfxDurationSec: 0,
        sfxCount: 0,
        sfxRightSide: false,
        p1: {
          id: myId,
          connected: true,
          cameraOpen: false,
          activeCam: '1A',
          panX: 0.5,
          label: 'Jugador 1',
          lastSeen: now,
        },
        p2: null,
        serverNow: now,
      };

      await setDoc(doc(db, ROOM_COLLECTION, code), initialDoc);
      lastPlayedSfxSeqRef.current = 0;
      prevPartnerConnectedRef.current = false;
      subscribeToRoom(code, 'p1');
    } catch (err) {
      console.error('createRoom error:', err);
      setConnecting(false);
      setErrorMsg('No se pudo crear la sala online. Revisa tu conexión.');
    }
  }, [subscribeToRoom]);

  const joinRoom = useCallback(
    async (rawCode: string) => {
      soundEngine.unlock();
      const code = rawCode.trim().toUpperCase();
      if (code.length !== 4) {
        setErrorMsg('Escribe el código de 4 letras o números.');
        return;
      }
      setConnecting(true);
      setErrorMsg(null);
      try {
        const ref = doc(db, ROOM_COLLECTION, code);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          setConnecting(false);
          setErrorMsg('Sala no encontrada. Revisa el código.');
          return;
        }
        const data = snap.data() as FirestoreRoomDoc;
        const myId = clientIdRef.current;

        if (data.p1?.id === myId) {
          await updateDoc(ref, {
            'p1.connected': true,
            'p1.lastSeen': Date.now(),
            serverNow: Date.now(),
          });
          lastPlayedSfxSeqRef.current = data.sfxSeq;
          prevPartnerConnectedRef.current = Boolean(data.p2?.connected);
          subscribeToRoom(code, 'p1');
          return;
        }

        if (data.p2 && data.p2.connected && data.p2.id !== myId) {
          setConnecting(false);
          setErrorMsg('La sala ya está llena (2 jugadores).');
          return;
        }

        const p2: FirestorePlayer = {
          id: myId,
          connected: true,
          cameraOpen: false,
          activeCam: data.night === SECRET_NIGHT_ID ? '1C' : '1A',
          panX: 0.5,
          label: 'Jugador 2',
          lastSeen: Date.now(),
        };
        await updateDoc(ref, {
          p2,
          serverNow: Date.now(),
        });
        lastPlayedSfxSeqRef.current = data.sfxSeq;
        prevPartnerConnectedRef.current = Boolean(data.p1?.connected);
        subscribeToRoom(code, 'p2');
      } catch (err) {
        console.error('joinRoom error:', err);
        setConnecting(false);
        setErrorMsg('No se pudo entrar a la sala. Revisa el código.');
      }
    },
    [subscribeToRoom],
  );

  const startGameInternal = useCallback(
    (targetNight: number, customAI?: AILevels, returnToNight?: number | null) => {
      const d = roomDocRef.current;
      if (!d) return;
      clearHostTimers();
      const isSecret = targetNight === SECRET_NIGHT_ID;
      timersRef.current = createFreshTimers(isSecret);

      const patch: Record<string, unknown> = {
        phase: 'NIGHT_INTRO',
        night: targetNight,
        isSecretNight: isSecret,
        baseAI:
          targetNight === 7 && customAI
            ? { ...customAI }
            : { ...(COOP_NIGHT_PRESETS[targetNight] ?? COOP_NIGHT_PRESETS[1]) },
        elapsedSec: 0,
        secondsPerHour: getSecondsPerHour(targetNight),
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
        roccoStage: isSecret ? 1 : 0,
        roccoSprinting: false,
        roccoSprintStartedAt: null,
        goldenPoster: false,
        goldenInOffice: false,
        powerOutEyesVisible: false,
        secretIntermissionQueued: false,
        'p1.cameraOpen': false,
        'p1.activeCam': isSecret ? '2A' : '1A',
      };
      if (d.p2) {
        patch['p2.cameraOpen'] = false;
        patch['p2.activeCam'] = isSecret ? '1C' : '1A';
      }
      if (returnToNight !== undefined) {
        patch.nextNightAfterSecret = returnToNight;
      } else if (!isSecret) {
        patch.nextNightAfterSecret = null;
      }

      void patchRoom(patch);

      scheduleHostTimeout(() => {
        if (roomDocRef.current?.phase !== 'NIGHT_INTRO') return;
        void patchRoom({ phase: 'PLAYING' });
      }, isSecret ? 2100 : 2400);
    },
    [clearHostTimers, patchRoom, scheduleHostTimeout],
  );

  const startGame = useCallback(
    (night: number, customAI?: AILevels) => {
      soundEngine.unlock();
      startGameInternal(night, customAI, null);
    },
    [startGameInternal],
  );

  const startSecretNight = useCallback(
    (returnToNight?: number | null) => {
      soundEngine.unlock();
      startGameInternal(SECRET_NIGHT_ID, undefined, returnToNight ?? roomDocRef.current?.nextNightAfterSecret ?? null);
    },
    [startGameInternal],
  );

  const continueNext = useCallback(() => {
    const d = roomDocRef.current;
    if (!d) return;
    soundEngine.unlock();
    if (d.phase === 'WIN_6AM' && d.secretIntermissionQueued) {
      void patchRoom({
        nextNightAfterSecret: d.night + 1,
        secretIntermissionQueued: false,
        phase: 'SECRET_INTERMISSION',
        ...makeSfxPatch('static_burst'),
      });
    } else if (d.phase === 'WIN_6AM' && d.night === SECRET_NIGHT_ID && d.nextNightAfterSecret) {
      startGameInternal(d.nextNightAfterSecret, undefined, null);
    } else if (d.phase === 'WIN_6AM' && d.night < 6) {
      startGameInternal(d.night + 1, undefined, null);
    }
  }, [makeSfxPatch, patchRoom, startGameInternal]);

  const retryNight = useCallback(() => {
    const d = roomDocRef.current;
    if (!d) return;
    soundEngine.unlock();
    startGameInternal(
      d.night,
      d.night === 7 ? d.baseAI : undefined,
      d.nextNightAfterSecret,
    );
  }, [startGameInternal]);

  const returnToLobby = useCallback(() => {
    const d = roomDocRef.current;
    if (!d) return;
    clearHostTimers();
    const patch: Record<string, unknown> = {
      phase: 'LOBBY',
      leftLightOn: false,
      rightLightOn: false,
      roccoSprinting: false,
      roccoSprintStartedAt: null,
      'p1.cameraOpen': false,
    };
    if (d.p2) patch['p2.cameraOpen'] = false;
    void patchRoom(patch);
  }, [clearHostTimers, patchRoom]);

  const toggleDoor = useCallback(
    (side: 'left' | 'right') => {
      const d = roomDocRef.current;
      if (!d || d.phase !== 'PLAYING') return;
      soundEngine.unlock();
      if (side === 'left') {
        if (d.leftButtonJammed) {
          soundEngine.playButtonError();
          return;
        }
        const next = !d.leftDoorClosed;
        d.leftDoorClosed = next;
        void patchRoom({ leftDoorClosed: next, ...makeSfxPatch('door_slam') });
      } else {
        if (d.rightButtonJammed) {
          soundEngine.playButtonError();
          return;
        }
        const next = !d.rightDoorClosed;
        d.rightDoorClosed = next;
        void patchRoom({ rightDoorClosed: next, ...makeSfxPatch('door_slam') });
      }
    },
    [makeSfxPatch, patchRoom],
  );

  const toggleLight = useCallback(
    (side: 'left' | 'right') => {
      const d = roomDocRef.current;
      if (!d || d.phase !== 'PLAYING') return;
      soundEngine.unlock();
      if (side === 'left') {
        if (d.leftButtonJammed) {
          soundEngine.playButtonError();
          return;
        }
        const next = !d.leftLightOn;
        d.leftLightOn = next;
        d.rightLightOn = false;
        const patch: Record<string, unknown> = { leftLightOn: next, rightLightOn: false };
        if (next && d.pipLoc === 'LEFT_DOOR' && !timersRef.current.pipScarePlayed) {
          timersRef.current.pipScarePlayed = true;
          Object.assign(patch, makeSfxPatch('window_scare'));
        }
        void patchRoom(patch);
      } else {
        if (d.rightButtonJammed) {
          soundEngine.playButtonError();
          return;
        }
        const next = !d.rightLightOn;
        d.rightLightOn = next;
        d.leftLightOn = false;
        const patch: Record<string, unknown> = { rightLightOn: next, leftLightOn: false };
        if (
          next &&
          (d.margaLoc === 'RIGHT_DOOR' || d.brunoLoc === 'RIGHT_DOOR') &&
          !timersRef.current.margaScarePlayed
        ) {
          timersRef.current.margaScarePlayed = true;
          Object.assign(patch, makeSfxPatch('window_scare'));
        }
        void patchRoom(patch);
      }
    },
    [makeSfxPatch, patchRoom],
  );

  const setCamera = useCallback(
    (open: boolean) => {
      const d = roomDocRef.current;
      const myRole = roleRef.current;
      if (!d || !myRole || d.phase !== 'PLAYING') return;
      soundEngine.unlock();
      soundEngine.playMonitorFlip(open);
      const myPlayer = myRole === 'p1' ? d.p1 : d.p2;
      if (!myPlayer) return;
      myPlayer.cameraOpen = open;

      const patch: Record<string, unknown> = {
        [`${myRole}.cameraOpen`]: open,
        [`${myRole}.lastSeen`]: Date.now(),
      };

      if (open) {
        if (d.goldenInOffice) {
          d.goldenInOffice = false;
          patch.goldenInOffice = false;
          timersRef.current.goldenTimer = 0;
        }
        d.interferenceSeq += 1;
        patch.interferenceSeq = d.interferenceSeq;

        if (myPlayer.activeCam === '2A' && d.roccoStage === 3 && !d.roccoSprinting) {
          void patchRoom(patch);
          if (myRole === 'p1') hostLaunchRoccoSprint();
          return;
        }
        if (
          d.night !== SECRET_NIGHT_ID &&
          myPlayer.activeCam === '2B' &&
          d.night >= 2 &&
          d.elapsedSec >= REGULAR_SECONDS_PER_HOUR * 2 &&
          !d.goldenPoster &&
          Math.random() < 0.1
        ) {
          d.goldenPoster = true;
          patch.goldenPoster = true;
          Object.assign(patch, makeSfxPatch('window_scare'));
        }
      } else {
        const isSecret = d.night === SECRET_NIGHT_ID;
        timersRef.current.roccoLockUntil =
          myPlayer.activeCam === '1C'
            ? isSecret
              ? 0.45 + Math.random() * 0.45
              : 1.6 + Math.random() * 2.8
            : isSecret
              ? 0.15 + Math.random() * 0.3
              : 0.4 + Math.random() * 0.9;

        const otherOpen = myRole === 'p1' ? Boolean(d.p2?.cameraOpen) : Boolean(d.p1?.cameraOpen);
        if (!otherOpen && myRole === 'p1') {
          if (d.leftButtonJammed) {
            scheduleHostTimeout(() => {
              if (roomDocRef.current?.phase === 'PLAYING') hostTriggerJumpscare('pip');
            }, 320);
          } else if (d.rightButtonJammed) {
            scheduleHostTimeout(() => {
              if (roomDocRef.current?.phase === 'PLAYING') hostTriggerJumpscare('marga');
            }, 320);
          } else if (d.goldenPoster) {
            d.goldenPoster = false;
            d.goldenInOffice = true;
            patch.goldenPoster = false;
            patch.goldenInOffice = true;
            timersRef.current.goldenTimer = 3.2;
            Object.assign(patch, makeSfxPatch('window_scare'));
          }
        }
      }
      void patchRoom(patch);
    },
    [hostLaunchRoccoSprint, hostTriggerJumpscare, makeSfxPatch, patchRoom, scheduleHostTimeout],
  );

  const selectCam = useCallback(
    (cam: CameraId) => {
      const d = roomDocRef.current;
      const myRole = roleRef.current;
      if (!d || !myRole || d.phase !== 'PLAYING') return;
      const myPlayer = myRole === 'p1' ? d.p1 : d.p2;
      if (!myPlayer || !myPlayer.cameraOpen) return;
      soundEngine.unlock();
      soundEngine.playCameraBlip();
      myPlayer.activeCam = cam;
      d.interferenceSeq += 1;

      const patch: Record<string, unknown> = {
        [`${myRole}.activeCam`]: cam,
        [`${myRole}.lastSeen`]: Date.now(),
        interferenceSeq: d.interferenceSeq,
      };

      if (cam === '2A' && d.roccoStage === 3 && !d.roccoSprinting) {
        void patchRoom(patch);
        if (myRole === 'p1') hostLaunchRoccoSprint();
        return;
      }

      if (
        d.night !== SECRET_NIGHT_ID &&
        cam === '2B' &&
        d.night >= 2 &&
        d.elapsedSec >= REGULAR_SECONDS_PER_HOUR * 2 &&
        !d.goldenPoster &&
        Math.random() < 0.09
      ) {
        d.goldenPoster = true;
        patch.goldenPoster = true;
        Object.assign(patch, makeSfxPatch('window_scare'));
      }

      if (cam === '6' && d.margaLoc === '6') {
        Object.assign(patch, makeSfxPatch('kitchen'));
      }

      void patchRoom(patch);
    },
    [hostLaunchRoccoSprint, makeSfxPatch, patchRoom],
  );

  const setPan = useCallback(
    (panX: number) => {
      const myRole = roleRef.current;
      if (!myRole || !activeCodeRef.current) return;
      const now = Date.now();
      if (now - lastPanSentRef.current < 320) return;
      lastPanSentRef.current = now;
      const safePan = Number.isFinite(panX) ? panX : 0.5;
      const clamped = Math.min(1, Math.max(0, safePan));
      void patchRoom({ [`${myRole}.panX`]: clamped });
    },
    [patchRoom],
  );

  const noseHonk = useCallback(() => {
    soundEngine.unlock();
    void patchRoom(makeSfxPatch('nose_honk'));
  }, [makeSfxPatch, patchRoom]);

  const myPresence = roomState && role ? roomState.players[role] : null;
  const partnerPresence =
    roomState && role ? (role === 'p1' ? roomState.players.p2 : roomState.players.p1) : null;

  const localRoccoSprintStartedAt =
    roomState?.roccoSprintStartedAt != null
      ? roomState.roccoSprintStartedAt - clockOffsetMs
      : null;

  return {
    connected,
    connecting,
    role,
    roomState,
    myPresence,
    partnerPresence,
    localRoccoSprintStartedAt,
    errorMsg,
    noticeMsg,
    clearError,
    createRoom,
    joinRoom,
    startGame,
    startSecretNight,
    continueNext,
    retryNight,
    returnToLobby,
    disconnect,
    toggleDoor,
    toggleLight,
    setCamera,
    selectCam,
    setPan,
    noseHonk,
  };
}
