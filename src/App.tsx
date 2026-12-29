import { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize, Minimize, Users, Video, Volume2, VolumeX } from 'lucide-react';
import { CameraMonitor } from './components/CameraMonitor';
import { CoopLobbyModal } from './components/CoopLobbyModal';
import {
  GameOverOverlay,
  JumpscareOverlay,
  NightIntroOverlay,
  SecretIntermissionOverlay,
  Win6AMOverlay,
} from './components/GameOverlays';
import { RotateToLandscapeOverlay } from './components/RotateToLandscapeOverlay';
import { SecurityOffice } from './components/SecurityOffice';
import { TitleScreen } from './components/TitleScreen';
import { preloadGameAssets } from './game/assets';
import { soundEngine } from './game/audio';
import {
  enterFullscreenAndLandscape,
  isFullscreenActive,
  toggleFullscreen,
} from './game/fullscreen';
import {
  AILevels,
  AnimatronicId,
  CameraId,
  GamePhase,
  LocationId,
  NIGHT_PRESETS,
  SECRET_NIGHT_ID,
  SECONDS_PER_HOUR,
  SaveProgress,
  getEffectiveAI,
  getNightLabel,
  getNightSecondsPerHour,
  loadSaveProgress,
  saveProgressToStorage,
} from './game/types';
import { useCoopClient } from './game/useCoopClient';

// Exact FNaF-faithful movement paths
const PIP_PATH: LocationId[] = ['1A', '1B', '5', '2A', '2B', '3', 'LEFT_DOOR'];
const MARGA_PATH: LocationId[] = ['1A', '1B', '7', '6', '4A', '4B', 'RIGHT_DOOR'];
const BRUNO_PATH: LocationId[] = ['1A', '1B', '7', '6', '4A', '4B', 'RIGHT_DOOR'];

export default function App() {
  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [save, setSave] = useState<SaveProgress>(() => loadSaveProgress());
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [night, setNight] = useState(1);
  const [baseAI, setBaseAI] = useState<AILevels>(NIGHT_PRESETS[1]);
  const [showCoopLobby, setShowCoopLobby] = useState(false);
  const [soloNextAfterSecret, setSoloNextAfterSecret] = useState<number | null>(null);
  const [soloSecretQueued, setSoloSecretQueued] = useState(false);

  const coop = useCoopClient();
  const isCoopActive = Boolean(coop.roomState && coop.roomState.phase !== 'LOBBY');
  const prevCoopInterferenceRef = useRef<number>(0);

  // Core game clocks & power
  const [elapsedSec, setElapsedSec] = useState(0);
  const [power, setPower] = useState(100);

  // Office controls
  const [leftDoorClosed, setLeftDoorClosed] = useState(false);
  const [rightDoorClosed, setRightDoorClosed] = useState(false);
  const [leftLightOn, setLeftLightOn] = useState(false);
  const [rightLightOn, setRightLightOn] = useState(false);
  const [leftButtonJammed, setLeftButtonJammed] = useState(false);
  const [rightButtonJammed, setRightButtonJammed] = useState(false);

  // Camera tablet
  const [cameraOpen, setCameraOpen] = useState(false);
  const [activeCam, setActiveCam] = useState<CameraId>('1A');
  const [interferenceBurst, setInterferenceBurst] = useState(false);

  // Animatronic states
  const [brunoLoc, setBrunoLoc] = useState<LocationId>('1A');
  const [pipLoc, setPipLoc] = useState<LocationId>('1A');
  const [margaLoc, setMargaLoc] = useState<LocationId>('1A');
  const [roccoStage, setRoccoStage] = useState(0); // 0..3
  const [roccoSprinting, setRoccoSprinting] = useState(false);
  const [roccoSprintStartedAt, setRoccoSprintStartedAt] = useState<number | null>(null);
  const [goldenPoster, setGoldenPoster] = useState(false);
  const [goldenInOffice, setGoldenInOffice] = useState(false);

  // Special sequence states
  const [powerOutEyesVisible, setPowerOutEyesVisible] = useState(false);
  const [attacker, setAttacker] = useState<AnimatronicId>('bruno');

  // Refs for clean interval callbacks without stale closures
  const stateRef = useRef({
    phase,
    night,
    baseAI,
    elapsedSec,
    power,
    leftDoorClosed,
    rightDoorClosed,
    leftLightOn,
    rightLightOn,
    leftButtonJammed,
    rightButtonJammed,
    cameraOpen,
    activeCam,
    brunoLoc,
    pipLoc,
    margaLoc,
    roccoStage,
    roccoSprinting,
    goldenPoster,
    goldenInOffice,
  });

  stateRef.current = {
    phase,
    night,
    baseAI,
    elapsedSec,
    power,
    leftDoorClosed,
    rightDoorClosed,
    leftLightOn,
    rightLightOn,
    leftButtonJammed,
    rightButtonJammed,
    cameraOpen,
    activeCam,
    brunoLoc,
    pipLoc,
    margaLoc,
    roccoStage,
    roccoSprinting,
    goldenPoster,
    goldenInOffice,
  };

  // Extra mutable timers not requiring immediate React re-render
  const timersRef = useRef({
    pipAccum: 0,
    margaAccum: 0,
    brunoAccum: 0,
    roccoAccum: 0,
    roccoLockUntil: 0, // seconds remaining before Rocco can move after camera closes
    roccoSprintTimer: 0, // counts down when Rocco has left cove (auto-triggers sprint)
    roccoSprintActive: false, // sync guard preventing same-tick double sprint audio/timeouts
    roccoSprintThreshold: 11,
    roccoBangCount: 0,
    doorWaitPip: 0,
    doorWaitMarga: 0,
    doorWaitBruno: 0,
    officeWaitPip: 0,
    officeWaitMarga: 0,
    goldenTimer: 0,
    pipScarePlayed: false,
    margaScarePlayed: false,
  });

  const pendingTimeoutsRef = useRef<number[]>([]);
  const interferenceTimerRef = useRef<number | null>(null);

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      pendingTimeoutsRef.current = pendingTimeoutsRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    pendingTimeoutsRef.current.push(id);
    return id;
  }, []);

  const clearPendingTimeouts = useCallback(() => {
    pendingTimeoutsRef.current.forEach((id) => window.clearTimeout(id));
    pendingTimeoutsRef.current = [];
    if (interferenceTimerRef.current !== null) {
      window.clearTimeout(interferenceTimerRef.current);
      interferenceTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    preloadGameAssets();
    const syncFs = () => setIsFullscreen(isFullscreenActive());
    syncFs();
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
    return () => {
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs);
      clearPendingTimeouts();
    };
  }, [clearPendingTimeouts]);

  const handleToggleFullscreen = useCallback(() => {
    void toggleFullscreen().then((active) => setIsFullscreen(active));
  }, []);

  const triggerInterference = useCallback(() => {
    if (interferenceTimerRef.current !== null) {
      window.clearTimeout(interferenceTimerRef.current);
    }
    setInterferenceBurst(true);
    interferenceTimerRef.current = window.setTimeout(() => {
      setInterferenceBurst(false);
      interferenceTimerRef.current = null;
    }, 120);
  }, []);

  // Trigger camera static burst when server bumps interferenceSeq in co-op (and reset between rooms!)
  useEffect(() => {
    if (!coop.roomState || coop.roomState.phase === 'LOBBY') {
      prevCoopInterferenceRef.current = 0;
      return;
    }
    const seq = coop.roomState.interferenceSeq;
    if (seq > 0 && seq !== prevCoopInterferenceRef.current) {
      prevCoopInterferenceRef.current = seq;
      triggerInterference();
    }
  }, [coop.roomState, triggerInterference]);

  // Enter fullscreen automatically when co-op transitions into a live night on touch devices
  useEffect(() => {
    if (coop.roomState?.phase === 'NIGHT_INTRO') {
      if (
        typeof window !== 'undefined' &&
        (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 900)
      ) {
        void enterFullscreenAndLandscape();
      }
      setShowCoopLobby(false);
    }
  }, [coop.roomState?.phase]);

  const triggerJumpscare = useCallback((who: AnimatronicId) => {
    if (
      stateRef.current.phase === 'JUMPSCARE' ||
      stateRef.current.phase === 'GAME_OVER' ||
      stateRef.current.phase === 'WIN_6AM'
    ) {
      return;
    }
    clearPendingTimeouts();
    setCameraOpen(false);
    setLeftLightOn(false);
    setRightLightOn(false);
    setGoldenInOffice(false);
    setAttacker(who);
    setPhase('JUMPSCARE');
    soundEngine.playJumpscare();
    scheduleTimeout(() => {
      setPhase('GAME_OVER');
      soundEngine.playStaticBurst(0.6);
    }, 1550);
  }, [clearPendingTimeouts, scheduleTimeout]);

  const triggerWin6AM = useCallback((completedNight: number, customAI?: AILevels) => {
    if (
      stateRef.current.phase === 'WIN_6AM' ||
      stateRef.current.phase === 'JUMPSCARE' ||
      stateRef.current.phase === 'GAME_OVER'
    ) {
      return;
    }
    clearPendingTimeouts();
    soundEngine.play6AMChime();
    setCameraOpen(false);
    setLeftLightOn(false);
    setRightLightOn(false);
    setGoldenInOffice(false);
    setSoloSecretQueued(completedNight >= 1 && completedNight <= 4);
    setPhase('WIN_6AM');

    setSave((prev) => {
      const next: SaveProgress = { ...prev };
      if (completedNight >= prev.unlockedNight && completedNight < 5) {
        next.unlockedNight = completedNight + 1;
      }
      if (completedNight === 5) next.completedNight5 = true;
      if (completedNight === 6) next.completedNight6 = true;
      if (
        completedNight === 7 &&
        customAI &&
        customAI.bruno === 20 &&
        customAI.pip === 20 &&
        customAI.marga === 20 &&
        customAI.rocco === 20
      ) {
        next.completed420 = true;
      }
      saveProgressToStorage(next);
      return next;
    });
  }, [clearPendingTimeouts]);

  const startNight = useCallback(
    (targetNight: number, customAI?: AILevels, returnToNight?: number | null) => {
      clearPendingTimeouts();
      soundEngine.unlock();
      if (
        typeof window !== 'undefined' &&
        (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 900)
      ) {
        void enterFullscreenAndLandscape();
      }
      soundEngine.stopMusicBox();
      soundEngine.stopOfficeAmbience();
      soundEngine.setLightBuzz(false);

      const isSecret = targetNight === SECRET_NIGHT_ID;
      setNight(targetNight);
      setBaseAI(customAI ?? NIGHT_PRESETS[targetNight] ?? NIGHT_PRESETS[1]);
      setElapsedSec(0);
      setPower(100);
      setLeftDoorClosed(false);
      setRightDoorClosed(false);
      setLeftLightOn(false);
      setRightLightOn(false);
      setLeftButtonJammed(false);
      setRightButtonJammed(false);
      setCameraOpen(false);
      setActiveCam(isSecret ? '2A' : '1A');
      setBrunoLoc('1A');
      setPipLoc('1A');
      setMargaLoc('1A');
      setRoccoStage(isSecret ? 1 : 0);
      setRoccoSprinting(false);
      setRoccoSprintStartedAt(null);
      setGoldenPoster(false);
      setGoldenInOffice(false);
      setPowerOutEyesVisible(false);
      setSoloSecretQueued(false);
      if (returnToNight !== undefined) {
        setSoloNextAfterSecret(returnToNight);
      } else if (!isSecret) {
        setSoloNextAfterSecret(null);
      }

      timersRef.current = {
        pipAccum: 0,
        margaAccum: 0,
        brunoAccum: 0,
        roccoAccum: 0,
        roccoLockUntil: 0,
        roccoSprintTimer: 0,
        roccoSprintActive: false,
        roccoSprintThreshold: isSecret ? 3.5 + Math.random() * 2.2 : 11,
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

      setPhase('NIGHT_INTRO');
      scheduleTimeout(() => {
        setPhase('PLAYING');
        soundEngine.startOfficeAmbience();
      }, isSecret ? 2100 : 2400);
    },
    [clearPendingTimeouts, scheduleTimeout],
  );

  const returnToMenu = useCallback(() => {
    clearPendingTimeouts();
    soundEngine.stopOfficeAmbience();
    soundEngine.stopMusicBox();
    soundEngine.setLightBuzz(false);
    setCameraOpen(false);
    setLeftLightOn(false);
    setRightLightOn(false);
    setRoccoSprinting(false);
    setRoccoSprintStartedAt(null);
    timersRef.current.roccoSprintActive = false;
    setPhase('TITLE_MENU');
  }, [clearPendingTimeouts]);

  const handleToggleMute = useCallback(() => {
    soundEngine.unlock();
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  // Door & light controls
  const toggleLeftDoor = useCallback(() => {
    if (stateRef.current.phase !== 'PLAYING') return;
    soundEngine.unlock();
    if (stateRef.current.leftButtonJammed) {
      soundEngine.playButtonError();
      return;
    }
    soundEngine.playDoorSlam();
    setLeftDoorClosed((v) => !v);
  }, []);

  const toggleRightDoor = useCallback(() => {
    if (stateRef.current.phase !== 'PLAYING') return;
    soundEngine.unlock();
    if (stateRef.current.rightButtonJammed) {
      soundEngine.playButtonError();
      return;
    }
    soundEngine.playDoorSlam();
    setRightDoorClosed((v) => !v);
  }, []);

  const toggleLeftLight = useCallback(() => {
    if (stateRef.current.phase !== 'PLAYING') return;
    soundEngine.unlock();
    if (stateRef.current.leftButtonJammed) {
      soundEngine.playButtonError();
      return;
    }
    setRightLightOn(false);
    setLeftLightOn((prev) => {
      const next = !prev;
      soundEngine.setLightBuzz(next);
      if (next && stateRef.current.pipLoc === 'LEFT_DOOR' && !timersRef.current.pipScarePlayed) {
        timersRef.current.pipScarePlayed = true;
        soundEngine.playWindowScare();
      }
      return next;
    });
  }, []);

  const toggleRightLight = useCallback(() => {
    if (stateRef.current.phase !== 'PLAYING') return;
    soundEngine.unlock();
    if (stateRef.current.rightButtonJammed) {
      soundEngine.playButtonError();
      return;
    }
    setLeftLightOn(false);
    setRightLightOn((prev) => {
      const next = !prev;
      soundEngine.setLightBuzz(next);
      if (
        next &&
        (stateRef.current.margaLoc === 'RIGHT_DOOR' || stateRef.current.brunoLoc === 'RIGHT_DOOR') &&
        !timersRef.current.margaScarePlayed
      ) {
        timersRef.current.margaScarePlayed = true;
        soundEngine.playWindowScare();
      }
      return next;
    });
  }, []);

  const launchRoccoSprint = useCallback(() => {
    if (timersRef.current.roccoSprintActive || stateRef.current.roccoSprinting) return;
    const isSecret = stateRef.current.night === SECRET_NIGHT_ID;
    timersRef.current.roccoSprintActive = true;
    setRoccoSprinting(true);
    setRoccoSprintStartedAt(Date.now());
    timersRef.current.roccoSprintTimer = 0;
    soundEngine.playRoccoSprintFootsteps(2.4);

    scheduleTimeout(() => {
      timersRef.current.roccoSprintActive = false;
      if (stateRef.current.phase !== 'PLAYING') return;
      if (stateRef.current.leftDoorClosed) {
        soundEngine.playDoorBang();
        const drain = isSecret
          ? 2 + Math.min(timersRef.current.roccoBangCount, 5) * 0.5
          : 1 + timersRef.current.roccoBangCount * 5;
        timersRef.current.roccoBangCount += 1;
        setPower((p) => Math.max(0, p - drain));
        setRoccoSprinting(false);
        setRoccoSprintStartedAt(null);
        if (isSecret) {
          setRoccoStage(Math.random() < 0.45 ? 1 : 2);
          timersRef.current.roccoSprintThreshold = 3.4 + Math.random() * 2.4;
          timersRef.current.roccoAccum = 0;
        } else {
          setRoccoStage(Math.random() < 0.5 ? 0 : 1);
        }
      } else {
        triggerJumpscare('rocco');
      }
    }, 2400);
  }, [scheduleTimeout, triggerJumpscare]);

  const toggleCamera = useCallback(() => {
    if (stateRef.current.phase !== 'PLAYING') return;
    soundEngine.unlock();
    const opening = !stateRef.current.cameraOpen;

    if (opening) {
      // Opening camera dismisses Golden Bruno!
      if (stateRef.current.goldenInOffice) {
        setGoldenInOffice(false);
        timersRef.current.goldenTimer = 0;
      }
      setLeftLightOn(false);
      setRightLightOn(false);
      soundEngine.setLightBuzz(false);
      soundEngine.playMonitorFlip(true);
      triggerInterference();
      setCameraOpen(true);

      // Check immediate triggers when opening onto CAM 2A or CAM 2B
      if (stateRef.current.activeCam === '2A' && stateRef.current.roccoStage === 3) {
        launchRoccoSprint();
      }
      if (
        stateRef.current.activeCam === '2B' &&
        stateRef.current.night !== SECRET_NIGHT_ID &&
        stateRef.current.night >= 2 &&
        stateRef.current.elapsedSec >= SECONDS_PER_HOUR * 2 &&
        Math.random() < 0.1
      ) {
        setGoldenPoster(true);
        soundEngine.playWindowScare();
      }
    } else {
      // Closing camera!
      soundEngine.playMonitorFlip(false);
      setCameraOpen(false);
      // Stall Rocco briefly after closing monitor — much shorter in Secret Rocco Rush!
      const isSecret = stateRef.current.night === SECRET_NIGHT_ID;
      timersRef.current.roccoLockUntil =
        stateRef.current.activeCam === '1C'
          ? isSecret
            ? 0.4 + Math.random() * 0.45
            : 2 + Math.random() * 4
          : isSecret
            ? 0.15 + Math.random() * 0.3
            : 0.6 + Math.random() * 1.4;

      // If Pip or Marga jammed the office while player watched cameras, jumpscare!
      if (stateRef.current.leftButtonJammed) {
        scheduleTimeout(() => {
          if (stateRef.current.phase === 'PLAYING') triggerJumpscare('pip');
        }, 320);
        return;
      }
      if (stateRef.current.rightButtonJammed) {
        scheduleTimeout(() => {
          if (stateRef.current.phase === 'PLAYING') triggerJumpscare('marga');
        }, 320);
        return;
      }

      // If player saw the Golden Bruno poster, summon him into the office!
      if (stateRef.current.goldenPoster) {
        setGoldenPoster(false);
        setGoldenInOffice(true);
        timersRef.current.goldenTimer = 3.2;
        soundEngine.playWindowScare();
      }
    }
  }, [launchRoccoSprint, scheduleTimeout, triggerInterference, triggerJumpscare]);

  const handleSelectCam = useCallback(
    (cam: CameraId) => {
      if (stateRef.current.phase !== 'PLAYING') return;
      soundEngine.unlock();
      soundEngine.playCameraBlip();
      triggerInterference();
      setActiveCam(cam);

      if (cam === '2A' && stateRef.current.roccoStage === 3 && !stateRef.current.roccoSprinting) {
        launchRoccoSprint();
      }

      if (
        cam === '2B' &&
        stateRef.current.night !== SECRET_NIGHT_ID &&
        stateRef.current.night >= 2 &&
        stateRef.current.elapsedSec >= SECONDS_PER_HOUR * 2 &&
        !stateRef.current.goldenPoster &&
        Math.random() < 0.09
      ) {
        setGoldenPoster(true);
        soundEngine.playWindowScare();
      }

      if (cam === '6' && stateRef.current.margaLoc === '6') {
        soundEngine.playKitchenClatter();
      }
    },
    [launchRoccoSprint, triggerInterference],
  );

  // Keep latest co-op controls in refs so keyboard listener never rebinds every server tick
  const coopKeyRef = useRef({
    active: isCoopActive,
    phase: coop.roomState?.phase,
    camOpen: Boolean(coop.myPresence?.cameraOpen),
    toggleDoor: coop.toggleDoor,
    toggleLight: coop.toggleLight,
    setCamera: coop.setCamera,
  });
  coopKeyRef.current = {
    active: isCoopActive,
    phase: coop.roomState?.phase,
    camOpen: Boolean(coop.myPresence?.cameraOpen),
    toggleDoor: coop.toggleDoor,
    toggleLight: coop.toggleLight,
    setCamera: coop.setCamera,
  };

  // Keyboard shortcuts (routes to server in Online Co-op mode!)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const ck = coopKeyRef.current;
      const currentPhase = ck.active ? ck.phase : stateRef.current.phase;
      if (currentPhase !== 'PLAYING') {
        if (e.key.toLowerCase() === 'm') handleToggleMute();
        return;
      }
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === 'a' || k === 'q') {
        if (ck.active) ck.toggleDoor('left');
        else toggleLeftDoor();
      } else if (k === 'z') {
        if (ck.active) ck.toggleLight('left');
        else toggleLeftLight();
      } else if (k === 'd' || k === 'e') {
        if (ck.active) ck.toggleDoor('right');
        else toggleRightDoor();
      } else if (k === 'c') {
        if (ck.active) ck.toggleLight('right');
        else toggleRightLight();
      } else if (k === ' ' || k === 's') {
        e.preventDefault();
        if (ck.active) ck.setCamera(!ck.camOpen);
        else toggleCamera();
      } else if (k === 'm') handleToggleMute();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleToggleMute,
    toggleCamera,
    toggleLeftDoor,
    toggleLeftLight,
    toggleRightDoor,
    toggleRightLight,
  ]);

  // Usage bar count (1 base + active doors/lights/camera)
  const usageBars =
    1 +
    (leftDoorClosed ? 1 : 0) +
    (rightDoorClosed ? 1 : 0) +
    (leftLightOn ? 1 : 0) +
    (rightLightOn ? 1 : 0) +
    (cameraOpen ? 1 : 0);

  // Main Solo Simulation Tick (runs every 200ms while PLAYING in solo mode)
  useEffect(() => {
    if (isCoopActive || phase !== 'PLAYING') return;

    const dt = 0.2;
    const interval = window.setInterval(() => {
      const s = stateRef.current;
      if (s.phase !== 'PLAYING') return;

      const isSecret = s.night === SECRET_NIGHT_ID;
      const secPerHour = getNightSecondsPerHour(s.night);

      // 1. Advance Night Clock
      const nextElapsed = s.elapsedSec + dt;
      setElapsedSec(nextElapsed);
      const currentHour = Math.min(6, Math.floor(nextElapsed / secPerHour));
      if (currentHour >= 6) {
        triggerWin6AM(s.night, s.baseAI);
        return;
      }

      // 2. Drain Power faithfully according to Usage bars
      const bars =
        1 +
        (s.leftDoorClosed ? 1 : 0) +
        (s.rightDoorClosed ? 1 : 0) +
        (s.leftLightOn ? 1 : 0) +
        (s.rightLightOn ? 1 : 0) +
        (s.cameraOpen ? 1 : 0);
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
          ? 0.11
          : bars === 2
            ? 0.24
            : bars === 3
              ? 0.4
              : bars === 4
                ? 0.6
                : 0.85;
      const nextPower = Math.max(0, s.power - drainPerSec * dt);
      setPower(nextPower);

      if (nextPower <= 0) {
        setLeftDoorClosed(false);
        setRightDoorClosed(false);
        setLeftLightOn(false);
        setRightLightOn(false);
        setCameraOpen(false);
        setGoldenInOffice(false);
        setRoccoSprinting(false);
        setRoccoSprintStartedAt(null);
        timersRef.current.roccoSprintActive = false;
        setPhase('POWER_OUT');
        soundEngine.playPowerDown();
        return;
      }

      // 3. Golden Bruno office timeout
      if (s.goldenInOffice) {
        timersRef.current.goldenTimer -= dt;
        if (timersRef.current.goldenTimer <= 0) {
          triggerJumpscare('dorado');
          return;
        }
      }

      const ai = getEffectiveAI(s.night, s.baseAI, currentHour);
      const t = timersRef.current;

      // 4. Pip el Coyote movement opportunity (every 4.5s)
      t.pipAccum += dt;
      if (s.pipLoc === 'OFFICE') {
        t.officeWaitPip += dt;
        // Force-pull the camera monitor down and jumpscare if player keeps staring at cameras
        const forceScareDelay = Math.max(3.5, 6.8 - ai.pip * 0.18);
        if (t.officeWaitPip >= forceScareDelay) {
          t.officeWaitPip = 0;
          triggerJumpscare('pip');
          return;
        }
      } else if (s.pipLoc === 'LEFT_DOOR') {
        t.doorWaitPip += dt;
        if (t.doorWaitPip >= 4.4) {
          t.doorWaitPip = 0;
          if (s.leftDoorClosed) {
            // Blocked by closed Left Door → retreats!
            setPipLoc(Math.random() < 0.5 ? '1B' : '5');
            t.pipScarePlayed = false;
            soundEngine.playFootsteps(2, false);
          } else if (s.cameraOpen) {
            // Slips inside while distracted → jams left buttons and prepares forced jumpscare!
            setLeftButtonJammed(true);
            setPipLoc('OFFICE');
            t.officeWaitPip = 0;
            soundEngine.playFootsteps(3, false);
            triggerInterference();
          } else if (Math.random() < 0.55 + ai.pip * 0.025) {
            triggerJumpscare('pip');
            return;
          }
        }
      } else if (t.pipAccum >= 4.5) {
        t.pipAccum = 0;
        if (ai.pip > 0 && Math.floor(Math.random() * 20) + 1 <= ai.pip) {
          const idx = PIP_PATH.indexOf(s.pipLoc);
          if (idx >= 0 && idx < PIP_PATH.length - 1) {
            const next = PIP_PATH[idx + 1];
            setPipLoc(next);
            if (s.cameraOpen && (s.activeCam === s.pipLoc || s.activeCam === next)) {
              triggerInterference();
            }
            if (next === 'LEFT_DOOR') {
              t.doorWaitPip = 0;
              t.pipScarePlayed = false;
              soundEngine.playFootsteps(2, false);
            }
          }
        }
      }

      // 5. Marga la Lechuza movement opportunity (every 4.6s)
      t.margaAccum += dt;
      if (s.margaLoc === 'OFFICE') {
        t.officeWaitMarga += dt;
        // Force-pull the camera monitor down and jumpscare if player keeps staring at cameras
        const forceScareDelay = Math.max(3.5, 6.8 - ai.marga * 0.18);
        if (t.officeWaitMarga >= forceScareDelay) {
          t.officeWaitMarga = 0;
          triggerJumpscare('marga');
          return;
        }
      } else if (s.margaLoc === 'RIGHT_DOOR') {
        t.doorWaitMarga += dt;
        if (t.doorWaitMarga >= 4.4) {
          t.doorWaitMarga = 0;
          if (s.rightDoorClosed) {
            setMargaLoc(Math.random() < 0.5 ? '4A' : '7');
            t.margaScarePlayed = false;
            soundEngine.playFootsteps(2, false);
          } else if (s.cameraOpen) {
            setRightButtonJammed(true);
            setMargaLoc('OFFICE');
            t.officeWaitMarga = 0;
            soundEngine.playFootsteps(3, false);
            triggerInterference();
          } else if (Math.random() < 0.55 + ai.marga * 0.025) {
            triggerJumpscare('marga');
            return;
          }
        }
      } else if (t.margaAccum >= 4.6) {
        t.margaAccum = 0;
        if (ai.marga > 0 && Math.floor(Math.random() * 20) + 1 <= ai.marga) {
          const idx = MARGA_PATH.indexOf(s.margaLoc);
          if (idx >= 0 && idx < MARGA_PATH.length - 1) {
            const next = MARGA_PATH[idx + 1];
            setMargaLoc(next);
            if (next === '6') {
              soundEngine.playKitchenClatter();
            }
            if (s.cameraOpen && (s.activeCam === s.margaLoc || s.activeCam === next)) {
              triggerInterference();
            }
            if (next === 'RIGHT_DOOR') {
              t.doorWaitMarga = 0;
              t.margaScarePlayed = false;
              soundEngine.playFootsteps(2, false);
            }
          }
        }
      }

      // 6. Bruno el Tejón movement opportunity (every 3.02s — stalled when watched on cameras!)
      const brunoWatched = s.cameraOpen && s.activeCam === s.brunoLoc;
      t.brunoAccum += dt;
      if (s.brunoLoc === 'RIGHT_DOOR') {
        t.doorWaitBruno += dt;
        if (t.doorWaitBruno >= 4.2 && !s.rightDoorClosed && !brunoWatched) {
          t.doorWaitBruno = 0;
          if (s.cameraOpen || Math.random() < 0.35 + ai.bruno * 0.025) {
            triggerJumpscare('bruno');
            return;
          }
        } else if (t.doorWaitBruno >= 5.2 && s.rightDoorClosed) {
          t.doorWaitBruno = 0;
          setBrunoLoc('4A');
          soundEngine.playBrunoLaugh();
        }
      } else if (t.brunoAccum >= 3.02) {
        t.brunoAccum = 0;
        const canLeaveStage =
          s.brunoLoc !== '1A' || (s.pipLoc !== '1A' && s.margaLoc !== '1A');
        if (
          canLeaveStage &&
          !brunoWatched &&
          ai.bruno > 0 &&
          Math.floor(Math.random() * 20) + 1 <= ai.bruno
        ) {
          const idx = BRUNO_PATH.indexOf(s.brunoLoc);
          if (idx >= 0 && idx < BRUNO_PATH.length - 1) {
            const next = BRUNO_PATH[idx + 1];
            setBrunoLoc(next);
            soundEngine.playBrunoLaugh();
            if (s.cameraOpen && (s.activeCam === s.brunoLoc || s.activeCam === next)) {
              triggerInterference();
            }
            if (next === 'RIGHT_DOOR') {
              t.doorWaitBruno = 0;
            }
          }
        }
      }

      // 7. Rocco el Caimán (Pirate Cove / Cueva del Pantano -> strictly LEFT_DOOR!)
      const watchingCove = s.cameraOpen && s.activeCam === '1C';
      if (t.roccoLockUntil > 0) {
        t.roccoLockUntil = Math.max(0, t.roccoLockUntil - dt);
      }
      if (s.roccoStage === 3 && !s.roccoSprinting) {
        t.roccoSprintTimer += dt;
        if (t.roccoSprintTimer >= t.roccoSprintThreshold) {
          launchRoccoSprint();
        }
      } else if (s.roccoStage < 3) {
        t.roccoAccum += dt;
        const roccoInterval = isSecret ? 1.15 : 3.8;
        if (t.roccoAccum >= roccoInterval) {
          t.roccoAccum = 0;
          const canAdvance = isSecret
            ? t.roccoLockUntil <= 0 && (!watchingCove || Math.random() < 0.52)
            : !watchingCove &&
              t.roccoLockUntil <= 0 &&
              ai.rocco > 0 &&
              Math.floor(Math.random() * 20) + 1 <= ai.rocco;
          if (canAdvance) {
            setRoccoStage((prev) => {
              const next = Math.min(3, prev + 1);
              if (next === 3) {
                timersRef.current.roccoSprintTimer = 0;
                timersRef.current.roccoSprintThreshold = isSecret ? 3.4 + Math.random() * 2.4 : 11;
              }
              return next;
            });
          }
        }
      }
    }, dt * 1000);

    return () => window.clearInterval(interval);
  }, [isCoopActive, launchRoccoSprint, phase, triggerInterference, triggerJumpscare, triggerWin6AM]);

  // Power Outage Sequence (Bruno's music box glowing in left doorway → blackout → jumpscare)
  useEffect(() => {
    if (phase !== 'POWER_OUT') return;

    const showEyesTimer = window.setTimeout(() => {
      setPowerOutEyesVisible(true);
      soundEngine.startMusicBox();
    }, 2600);

    const musicDuration = 6500 + Math.random() * 5500;
    const blackoutTimer = window.setTimeout(() => {
      soundEngine.stopMusicBox();
      setPowerOutEyesVisible(false);
    }, 2600 + musicDuration);

    const scareTimer = window.setTimeout(() => {
      triggerJumpscare('bruno');
    }, 2600 + musicDuration + 1800);

    // Subtle chance to reach 6 AM during power out!
    const hourTick = window.setInterval(() => {
      const next = stateRef.current.elapsedSec + 1;
      setElapsedSec(next);
      if (Math.floor(next / getNightSecondsPerHour(stateRef.current.night)) >= 6) {
        window.clearTimeout(showEyesTimer);
        window.clearTimeout(blackoutTimer);
        window.clearTimeout(scareTimer);
        window.clearInterval(hourTick);
        triggerWin6AM(stateRef.current.night, stateRef.current.baseAI);
      }
    }, 1000);

    return () => {
      window.clearTimeout(showEyesTimer);
      window.clearTimeout(blackoutTimer);
      window.clearTimeout(scareTimer);
      window.clearInterval(hourTick);
      soundEngine.stopMusicBox();
    };
  }, [phase, triggerJumpscare, triggerWin6AM]);

  // Unified view-model seamlessly switching between Solo and authoritative Online Co-op
  const coopState = coop.roomState;
  const viewPhase: GamePhase =
    isCoopActive && coopState && coopState.phase !== 'LOBBY'
      ? (coopState.phase as GamePhase)
      : phase;
  const viewNight = isCoopActive && coopState ? coopState.night : night;
  const viewElapsedSec = isCoopActive && coopState ? coopState.elapsedSec : elapsedSec;
  const viewSecPerHour = isCoopActive && coopState
    ? coopState.secondsPerHour
    : getNightSecondsPerHour(night);
  const viewPower = isCoopActive && coopState ? coopState.power : power;
  const viewLeftDoorClosed = isCoopActive && coopState ? coopState.leftDoorClosed : leftDoorClosed;
  const viewRightDoorClosed = isCoopActive && coopState ? coopState.rightDoorClosed : rightDoorClosed;
  const viewLeftLightOn = isCoopActive && coopState ? coopState.leftLightOn : leftLightOn;
  const viewRightLightOn = isCoopActive && coopState ? coopState.rightLightOn : rightLightOn;
  const viewLeftJammed = isCoopActive && coopState ? coopState.leftButtonJammed : leftButtonJammed;
  const viewRightJammed = isCoopActive && coopState ? coopState.rightButtonJammed : rightButtonJammed;
  const viewCameraOpen = isCoopActive ? Boolean(coop.myPresence?.cameraOpen) : cameraOpen;
  const viewActiveCam: CameraId = isCoopActive ? (coop.myPresence?.activeCam ?? '1A') : activeCam;
  const viewBrunoLoc = isCoopActive && coopState ? coopState.brunoLoc : brunoLoc;
  const viewPipLoc = isCoopActive && coopState ? coopState.pipLoc : pipLoc;
  const viewMargaLoc = isCoopActive && coopState ? coopState.margaLoc : margaLoc;
  const viewRoccoStage = isCoopActive && coopState ? coopState.roccoStage : roccoStage;
  const viewRoccoSprinting = isCoopActive && coopState ? coopState.roccoSprinting : roccoSprinting;
  const viewRoccoSprintStartedAt = isCoopActive
    ? coop.localRoccoSprintStartedAt
    : roccoSprintStartedAt;
  const viewGoldenPoster = isCoopActive && coopState ? coopState.goldenPoster : goldenPoster;
  const viewGoldenInOffice = isCoopActive && coopState ? coopState.goldenInOffice : goldenInOffice;
  const viewPowerOutEyes = isCoopActive && coopState ? coopState.powerOutEyesVisible : powerOutEyesVisible;
  const viewAttacker = isCoopActive && coopState ? coopState.attacker : attacker;

  const anyCoopCam = Boolean(
    coopState?.players.p1?.cameraOpen || coopState?.players.p2?.cameraOpen,
  );
  const bothCoopCams = Boolean(
    coopState?.players.p1?.cameraOpen && coopState?.players.p2?.cameraOpen,
  );
  const viewUsageBars = isCoopActive
    ? 1 +
      (viewLeftDoorClosed ? 1 : 0) +
      (viewRightDoorClosed ? 1 : 0) +
      (viewLeftLightOn ? 1 : 0) +
      (viewRightLightOn ? 1 : 0) +
      (anyCoopCam ? 1 : 0) +
      (bothCoopCams ? 1 : 0)
    : usageBars;

  const displayHour = Math.floor(viewElapsedSec / viewSecPerHour);
  const hourLabel = displayHour === 0 ? '12 AM' : `${displayHour} AM`;

  const partnerTag = coop.role === 'p1' ? 'J2' : 'J1';
  const partnerCam =
    isCoopActive && coop.partnerPresence?.connected && coop.partnerPresence.cameraOpen
      ? coop.partnerPresence.activeCam
      : null;
  const partnerStatusLabel = (() => {
    if (!isCoopActive) return null;
    const p = coop.partnerPresence;
    if (!p || !p.connected) return `${partnerTag}: esperando`;
    if (p.cameraOpen) return `${partnerTag}: CAM ${p.activeCam}`;
    if (p.panX < 0.34) return `${partnerTag}: mirando izq`;
    if (p.panX > 0.66) return `${partnerTag}: mirando der`;
    return `${partnerTag}: oficina`;
  })();

  return (
    <main
      className="relative w-screen h-[100dvh] overflow-hidden bg-black text-white select-none"
      onTouchStart={() => soundEngine.unlock()}
    >
      {/* ========== TITLE MENU ========== */}
      {viewPhase === 'TITLE_MENU' && (
        <TitleScreen
          save={save}
          muted={muted}
          isFullscreen={isFullscreen}
          onToggleMute={handleToggleMute}
          onToggleFullscreen={handleToggleFullscreen}
          onStartNight={(n, ai) => startNight(n, ai)}
          onOpenCoop={() => setShowCoopLobby(true)}
          onStartSecretNight={() => startNight(SECRET_NIGHT_ID, undefined, null)}
        />
      )}

      {/* ========== ONLINE CO-OP LOBBY MODAL ========== */}
      {(showCoopLobby || (coop.roomState && coop.roomState.phase === 'LOBBY')) && (
        <CoopLobbyModal
          connecting={coop.connecting}
          role={coop.role}
          roomState={coop.roomState}
          errorMsg={coop.errorMsg}
          onClearError={coop.clearError}
          onCreateRoom={() => void coop.createRoom()}
          onJoinRoom={(code) => void coop.joinRoom(code)}
          onStartGame={(n) => coop.startGame(n)}
          onStartSecretNight={() => coop.startSecretNight(null)}
          onClose={() => {
            setShowCoopLobby(false);
            coop.disconnect();
          }}
        />
      )}

      {/* ========== ACTIVE SECURITY OFFICE (PLAYING / POWER_OUT) ========== */}
      {(viewPhase === 'PLAYING' || viewPhase === 'POWER_OUT') && (
        <>
          <SecurityOffice
            leftDoorClosed={viewLeftDoorClosed}
            rightDoorClosed={viewRightDoorClosed}
            leftLightOn={viewLeftLightOn}
            rightLightOn={viewRightLightOn}
            leftButtonJammed={viewLeftJammed}
            rightButtonJammed={viewRightJammed}
            pipLoc={viewPipLoc}
            margaLoc={viewMargaLoc}
            brunoLoc={viewBrunoLoc}
            goldenInOffice={viewGoldenInOffice}
            powerOut={viewPhase === 'POWER_OUT'}
            powerOutEyesVisible={viewPowerOutEyes}
            panDisabled={viewCameraOpen}
            roccoSprinting={viewRoccoSprinting}
            onToggleLeftDoor={() =>
              isCoopActive ? coop.toggleDoor('left') : toggleLeftDoor()
            }
            onToggleRightDoor={() =>
              isCoopActive ? coop.toggleDoor('right') : toggleRightDoor()
            }
            onToggleLeftLight={() =>
              isCoopActive ? coop.toggleLight('left') : toggleLeftLight()
            }
            onToggleRightLight={() =>
              isCoopActive ? coop.toggleLight('right') : toggleRightLight()
            }
            onNoseHonk={() =>
              isCoopActive ? coop.noseHonk() : soundEngine.playNoseHonk()
            }
            onPanChange={isCoopActive ? coop.setPan : undefined}
          />

          {/* ========== CCTV CAMERA TABLET ========== */}
          {viewCameraOpen && viewPhase === 'PLAYING' && (
            <CameraMonitor
              activeCam={viewActiveCam}
              onSelectCam={(cam) =>
                isCoopActive ? coop.selectCam(cam) : handleSelectCam(cam)
              }
              brunoLoc={viewBrunoLoc}
              pipLoc={viewPipLoc}
              margaLoc={viewMargaLoc}
              roccoStage={viewRoccoStage}
              roccoSprinting={viewRoccoSprinting}
              roccoSprintStartedAt={viewRoccoSprintStartedAt}
              goldenPoster={viewGoldenPoster}
              interferenceBurst={interferenceBurst}
              partnerCam={partnerCam}
              partnerTag={partnerTag}
            />
          )}

          {/* Subtle CRT scanlines beneath HUD and minimap */}
          <div aria-hidden="true" className="crt-scanlines fixed inset-0 z-30 pointer-events-none opacity-35" />

          {/* ========== MINIMAL DIEGETIC HUD (Hidden during Power Outage) ========== */}
          {viewPhase === 'PLAYING' && (
            <>
              {/* Top-Right Clock & Night Number */}
              <div className="fixed top-[max(10px,env(safe-area-inset-top))] right-[max(14px,env(safe-area-inset-right))] sm:top-6 sm:right-8 z-40 text-right pointer-events-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
                <p className="font-crt text-4xl sm:text-6xl [@media(max-height:460px)]:text-4xl leading-none tabular-nums tracking-wider text-white">
                  {hourLabel}
                </p>
                <p
                  className={`font-crt text-xl sm:text-3xl [@media(max-height:460px)]:text-lg leading-none tracking-wide mt-0.5 sm:mt-1 ${
                    viewNight === SECRET_NIGHT_ID ? 'text-red-300 animate-light-flicker' : 'text-neutral-200'
                  }`}
                >
                  {getNightLabel(viewNight, true)}
                </p>
              </div>

              {/* Tactile Audio, Fullscreen & Co-op Partner Status Top-Left */}
              <div
                className={`fixed top-[max(12px,env(safe-area-inset-top))] sm:top-5 z-40 flex flex-col items-start gap-1.5 ${
                  viewCameraOpen
                    ? 'left-[max(106px,calc(96px+env(safe-area-inset-left)))] sm:left-40'
                    : 'left-[max(12px,env(safe-area-inset-left))] sm:left-5'
                }`}
              >
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
                    className="push-btn-3d relative flex items-center gap-1.5 font-mono text-xs text-white/85 bg-gradient-to-b from-[#33383e] to-[#191d20] hover:brightness-115 border border-white/30 p-2 sm:px-3 sm:py-1.5 cursor-pointer touch-manipulation"
                  >
                    {muted ? <VolumeX className="w-4 h-4 sm:w-3.5 sm:h-3.5" /> : <Volume2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />}
                    <span className="hidden md:inline">{muted ? 'Mudo' : 'Audio'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleFullscreen}
                    aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
                    className="push-btn-3d relative flex items-center gap-1.5 font-mono text-xs text-white/85 bg-gradient-to-b from-[#33383e] to-[#191d20] hover:brightness-115 border border-white/30 p-2 sm:px-3 sm:py-1.5 cursor-pointer touch-manipulation"
                  >
                    {isFullscreen ? <Minimize className="w-4 h-4 sm:w-3.5 sm:h-3.5" /> : <Maximize className="w-4 h-4 sm:w-3.5 sm:h-3.5" />}
                  </button>
                </div>

                {/* Compact Online Co-op Partner Status */}
                {isCoopActive && partnerStatusLabel && (
                  <div className="pointer-events-none flex items-center gap-1.5 px-2 py-0.5 bg-black/75 border border-sky-400/50 text-sky-200 font-mono text-[10px] sm:text-xs shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
                    <Users className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span className="font-bold text-amber-200">{coopState?.roomCode}</span>
                    <span aria-hidden="true" className="opacity-45">·</span>
                    <span>{partnerStatusLabel}</span>
                  </div>
                )}
              </div>

              {/* Brief co-op join/leave notification */}
              {coop.noticeMsg && (
                <div className="fixed top-[max(14px,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-50 pointer-events-none px-3.5 py-1.5 bg-black/88 border border-amber-300/60 font-mono text-[11px] sm:text-xs text-amber-100 shadow-lg">
                  {coop.noticeMsg}
                </div>
              )}

              {/* Bottom-Left Power Percentage & Beveled Usage Bars */}
              <div className="fixed bottom-[max(12px,env(safe-area-inset-bottom))] left-[max(14px,env(safe-area-inset-left))] sm:bottom-6 sm:left-8 z-40 pointer-events-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
                <p className="font-crt text-2xl sm:text-4xl [@media(max-height:460px)]:text-2xl leading-none tabular-nums text-white">
                  Energía:{' '}
                  <span className={viewPower <= 15 ? 'text-red-400 animate-pulse' : 'text-white'}>
                    {Math.ceil(viewPower)}%
                  </span>
                </p>
                <div className="flex items-center gap-1.5 sm:gap-2 mt-1 sm:mt-1.5">
                  <span className="font-crt text-lg sm:text-3xl [@media(max-height:460px)]:text-lg leading-none text-white">
                    Uso:
                  </span>
                  <div className="flex items-center gap-1 sm:gap-1.5" aria-label={`Uso energético nivel ${viewUsageBars}`}>
                    {[1, 2, 3, 4, 5].map((lvl) => {
                      const active = lvl <= viewUsageBars;
                      const barStyle =
                        lvl <= 1
                          ? 'bg-gradient-to-b from-[#55eb7c] to-[#1a963b] shadow-[0_0_10px_rgba(37,196,79,0.75)]'
                          : lvl === 2
                            ? 'bg-gradient-to-b from-[#f7ee54] to-[#b5ab12] shadow-[0_0_10px_rgba(217,207,38,0.7)]'
                            : lvl === 3
                              ? 'bg-gradient-to-b from-[#ffb44d] to-[#c46b0c] shadow-[0_0_10px_rgba(237,139,33,0.75)]'
                              : 'bg-gradient-to-b from-[#ff5e5e] to-[#a61414] shadow-[0_0_12px_rgba(217,38,38,0.85)]';
                      return (
                        <span
                          key={lvl}
                          className={`w-3 sm:w-[18px] h-4 sm:h-7 [@media(max-height:460px)]:w-3 [@media(max-height:460px)]:h-4 rounded-[2px] border border-white/40 transition-opacity ${
                            active ? barStyle : 'bg-white/10 opacity-25'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Compact Tactile Camera Monitor Flip Bar */}
              <button
                type="button"
                onClick={() =>
                  isCoopActive
                    ? coop.setCamera(!viewCameraOpen)
                    : toggleCamera()
                }
                aria-pressed={viewCameraOpen}
                className="push-btn-3d fixed bottom-[max(10px,env(safe-area-inset-bottom))] sm:bottom-4 [@media(max-height:460px)]:bottom-[max(8px,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-40 w-[34vw] min-w-[190px] sm:w-[52vw] max-w-[440px] [@media(max-height:460px)]:w-[34vw] [@media(max-height:460px)]:max-w-[260px] h-11 sm:h-[52px] [@media(max-height:460px)]:h-10 bg-gradient-to-b from-[#494f56]/92 via-[#2e3338]/92 to-[#1c2024]/95 hover:brightness-115 border-2 border-white/80 flex items-center justify-center gap-2 sm:gap-3 cursor-pointer backdrop-blur-[2px] touch-manipulation focus-visible:outline-2 focus-visible:outline-white"
              >
                <span aria-hidden="true" className="hidden sm:inline [@media(max-height:460px)]:hidden font-mono text-xs text-white/60 tracking-widest">
                  {viewCameraOpen ? '▼▼' : '▲▲'}
                </span>
                <Video className="w-4 h-4 sm:w-5 sm:h-5 text-white drop-shadow" aria-hidden="true" />
                <span className="font-crt text-xl sm:text-3xl [@media(max-height:460px)]:text-xl tracking-widest text-white drop-shadow whitespace-nowrap">
                  {viewCameraOpen ? 'BAJAR CÁMARAS' : 'CÁMARAS'}
                </span>
                <span aria-hidden="true" className="hidden sm:inline [@media(max-height:460px)]:hidden font-mono text-xs text-white/60 tracking-widest">
                  {viewCameraOpen ? '▼▼' : '▲▲'}
                </span>
              </button>
            </>
          )}
        </>
      )}

      {/* ========== FULLSCREEN STATE OVERLAYS ========== */}
      {viewPhase === 'NIGHT_INTRO' && <NightIntroOverlay night={viewNight} />}
      {viewPhase === 'SECRET_INTERMISSION' && (
        <SecretIntermissionOverlay
          isCoop={isCoopActive}
          onEnter={() => {
            if (isCoopActive) {
              coop.startSecretNight(coopState?.nextNightAfterSecret);
            } else {
              startNight(SECRET_NIGHT_ID, undefined, soloNextAfterSecret);
            }
          }}
          onSkip={() => {
            if (isCoopActive) {
              const target = coopState?.nextNightAfterSecret;
              if (target) coop.startGame(target);
              else coop.returnToLobby();
            } else {
              const target = soloNextAfterSecret;
              setSoloNextAfterSecret(null);
              if (target) startNight(target);
              else returnToMenu();
            }
          }}
        />
      )}
      {viewPhase === 'JUMPSCARE' && <JumpscareOverlay attacker={viewAttacker} />}
      {viewPhase === 'WIN_6AM' && (
        <Win6AMOverlay
          night={viewNight}
          hasNextNight={
            isCoopActive
              ? Boolean(
                  coopState?.secretIntermissionQueued ||
                    (viewNight === SECRET_NIGHT_ID && coopState?.nextNightAfterSecret) ||
                    viewNight < 6,
                )
              : Boolean(
                  soloSecretQueued ||
                    (viewNight === SECRET_NIGHT_ID && soloNextAfterSecret) ||
                    viewNight < 6,
                )
          }
          continueLabel={
            isCoopActive
              ? coopState?.secretIntermissionQueued
                ? 'Continuar'
                : viewNight === SECRET_NIGHT_ID && coopState?.nextNightAfterSecret
                  ? `Noche ${coopState.nextNightAfterSecret}`
                  : 'Siguiente noche'
              : viewNight === SECRET_NIGHT_ID && soloNextAfterSecret
                ? `Noche ${soloNextAfterSecret}`
                : 'Siguiente noche'
          }
          menuLabel={isCoopActive ? 'Volver a sala' : 'Menú principal'}
          onContinue={() => {
            if (isCoopActive) {
              coop.continueNext();
            } else if (soloSecretQueued) {
              setSoloNextAfterSecret(night + 1);
              setSoloSecretQueued(false);
              soundEngine.playStaticBurst(0.5);
              setPhase('SECRET_INTERMISSION');
            } else if (night === SECRET_NIGHT_ID && soloNextAfterSecret) {
              startNight(soloNextAfterSecret, undefined, null);
            } else {
              startNight(night + 1);
            }
          }}
          onMenu={() => {
            if (isCoopActive) {
              coop.returnToLobby();
            } else {
              returnToMenu();
            }
          }}
        />
      )}
      {viewPhase === 'GAME_OVER' && (
        <GameOverOverlay
          attacker={viewAttacker}
          night={viewNight}
          menuLabel={isCoopActive ? 'Sala' : 'Menú'}
          onRetry={() => {
            if (isCoopActive) {
              coop.retryNight();
            } else {
              startNight(night, night === 7 ? baseAI : undefined, soloNextAfterSecret);
            }
          }}
          onMenu={() => {
            if (isCoopActive) {
              coop.returnToLobby();
            } else {
              returnToMenu();
            }
          }}
        />
      )}

      {/* Enforce horizontal orientation on vertical phones */}
      <RotateToLandscapeOverlay />
    </main>
  );
}
