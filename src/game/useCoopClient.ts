import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio';
import {
  CoopClientMessage,
  CoopRole,
  CoopRoomSnapshot,
  CoopServerMessage,
  CoopSfxType,
} from './multiplayerTypes';
import { AILevels, CameraId } from './types';

function playCoopSfx(sound: CoopSfxType, msg: Extract<CoopServerMessage, { type: 'sfx' }>): void {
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
      soundEngine.playRoccoSprintFootsteps(msg.durationSec ?? 2.4);
      break;
    case 'window_scare':
      soundEngine.playWindowScare();
      break;
    case 'kitchen':
      soundEngine.playKitchenClatter();
      break;
    case 'footsteps':
      soundEngine.playFootsteps(msg.count ?? 2, Boolean(msg.rightSide));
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
  const wsRef = useRef<WebSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [role, setRole] = useState<CoopRole | null>(null);
  const [roomState, setRoomState] = useState<CoopRoomSnapshot | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const prevPhaseRef = useRef<string | null>(null);
  const prevPowerEyesRef = useRef<boolean>(false);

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

  const disconnect = useCallback(() => {
    const ws = wsRef.current;
    wsRef.current = null;
    if (ws) {
      try {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'leave_room' } satisfies CoopClientMessage));
        }
        ws.close();
      } catch {
        // ignore
      }
    }
    soundEngine.stopOfficeAmbience();
    soundEngine.stopMusicBox();
    soundEngine.setLightBuzz(false);
    setConnected(false);
    setConnecting(false);
    setRole(null);
    setRoomState(null);
    setErrorMsg(null);
    prevPhaseRef.current = null;
    prevPowerEyesRef.current = false;
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
      const ws = wsRef.current;
      if (ws) {
        try {
          ws.close();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const ensureSocket = useCallback((): Promise<WebSocket> => {
    const existing = wsRef.current;
    if (existing && existing.readyState === WebSocket.OPEN) {
      return Promise.resolve(existing);
    }

    if (existing) {
      try {
        existing.close();
      } catch {
        // ignore
      }
    }

    setConnecting(true);
    setErrorMsg(null);

    return new Promise((resolve, reject) => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${protocol}//${window.location.host}/ws`;
      const ws = new WebSocket(url);
      wsRef.current = ws;

      const handleOpen = () => {
        setConnected(true);
        setConnecting(false);
        resolve(ws);
      };

      const handleError = () => {
        setConnecting(false);
        setConnected(false);
        setErrorMsg('No se pudo conectar al servidor online.');
        reject(new Error('WebSocket connection failed'));
      };

      ws.addEventListener('open', handleOpen, { once: true });
      ws.addEventListener('error', handleError, { once: true });

      ws.addEventListener('message', (event) => {
        let msg: CoopServerMessage;
        try {
          msg = JSON.parse(String(event.data)) as CoopServerMessage;
        } catch {
          return;
        }

        if (msg.type === 'error') {
          setErrorMsg(msg.message);
          return;
        }

        if (msg.type === 'sfx') {
          playCoopSfx(msg.sound, msg);
          return;
        }

        if (msg.type === 'partner_joined') {
          showNotice('Tu compañero entró a la oficina');
          return;
        }

        if (msg.type === 'partner_left') {
          showNotice('Tu compañero salió de la sala');
          return;
        }

        if (msg.type === 'room_created' || msg.type === 'room_joined') {
          setErrorMsg(null);
          setRole(msg.role);
          setClockOffsetMs(msg.state.serverNow - Date.now());
          setRoomState(msg.state);
          prevPhaseRef.current = msg.state.phase;
          return;
        }

        if (msg.type === 'state') {
          const next = msg.state;
          setClockOffsetMs(next.serverNow - Date.now());
          setRoomState(next);

          // Manage continuous ambient loops cleanly on phase transitions
          const prevPhase = prevPhaseRef.current;
          if (next.phase !== prevPhase) {
            if (next.phase === 'PLAYING') {
              soundEngine.stopMusicBox();
              soundEngine.startOfficeAmbience();
            } else if (next.phase === 'LOBBY' || next.phase === 'NIGHT_INTRO') {
              soundEngine.stopOfficeAmbience();
              soundEngine.stopMusicBox();
              soundEngine.setLightBuzz(false);
            }
            prevPhaseRef.current = next.phase;
          }

          // Power-out glowing Bruno eyes -> music box audio sync
          if (next.phase === 'POWER_OUT') {
            if (next.powerOutEyesVisible && !prevPowerEyesRef.current) {
              soundEngine.startMusicBox();
            } else if (!next.powerOutEyesVisible && prevPowerEyesRef.current) {
              soundEngine.stopMusicBox();
            }
          }
          prevPowerEyesRef.current = next.powerOutEyesVisible;

          // Keep ambient light buzz in sync with office lights
          if (next.phase === 'PLAYING') {
            soundEngine.setLightBuzz(next.leftLightOn || next.rightLightOn);
          }
        }
      });

      ws.addEventListener('close', () => {
        if (wsRef.current === ws) {
          wsRef.current = null;
          setConnected(false);
          setConnecting(false);
          setErrorMsg((prev) => prev ?? 'Se perdió la conexión con la sala.');
        }
      });
    });
  }, [showNotice]);

  const clearError = useCallback(() => setErrorMsg(null), []);

  const send = useCallback((msg: CoopClientMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }, []);

  const createRoom = useCallback(async () => {
    soundEngine.unlock();
    try {
      const ws = await ensureSocket();
      ws.send(JSON.stringify({ type: 'create_room' } satisfies CoopClientMessage));
    } catch {
      // error already displayed
    }
  }, [ensureSocket]);

  const joinRoom = useCallback(
    async (code: string) => {
      soundEngine.unlock();
      const cleaned = code.trim().toUpperCase();
      if (cleaned.length < 4) {
        setErrorMsg('Escribe el código de 4 letras o números.');
        return;
      }
      try {
        const ws = await ensureSocket();
        ws.send(JSON.stringify({ type: 'join_room', code: cleaned } satisfies CoopClientMessage));
      } catch {
        // error already displayed
      }
    },
    [ensureSocket],
  );

  const startGame = useCallback(
    (night: number, customAI?: AILevels) => {
      soundEngine.unlock();
      send({ type: 'start_game', night, customAI });
    },
    [send],
  );

  const startSecretNight = useCallback(
    (returnToNight?: number | null) => {
      soundEngine.unlock();
      send({ type: 'start_secret_night', returnToNight });
    },
    [send],
  );

  const continueNext = useCallback(() => {
    soundEngine.unlock();
    send({ type: 'continue_next' });
  }, [send]);

  const retryNight = useCallback(() => {
    soundEngine.unlock();
    send({ type: 'retry_night' });
  }, [send]);

  const returnToLobby = useCallback(() => {
    send({ type: 'return_to_lobby' });
  }, [send]);

  const toggleDoor = useCallback(
    (side: 'left' | 'right') => {
      soundEngine.unlock();
      send({ type: 'toggle_door', side });
    },
    [send],
  );

  const toggleLight = useCallback(
    (side: 'left' | 'right') => {
      soundEngine.unlock();
      send({ type: 'toggle_light', side });
    },
    [send],
  );

  const setCamera = useCallback(
    (open: boolean) => {
      soundEngine.unlock();
      soundEngine.playMonitorFlip(open);
      send({ type: 'set_camera', open });
    },
    [send],
  );

  const selectCam = useCallback(
    (cam: CameraId) => {
      soundEngine.unlock();
      soundEngine.playCameraBlip();
      send({ type: 'select_cam', cam });
    },
    [send],
  );

  const setPan = useCallback(
    (panX: number) => {
      send({ type: 'set_pan', panX });
    },
    [send],
  );

  const noseHonk = useCallback(() => {
    soundEngine.unlock();
    send({ type: 'nose_honk' });
  }, [send]);

  const myPresence = roomState && role ? roomState.players[role] : null;
  const partnerPresence =
    roomState && role ? (role === 'p1' ? roomState.players.p2 : roomState.players.p1) : null;

  // Convert server epoch ms into local clock space for smooth 5-frame Rocco sprint sync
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
