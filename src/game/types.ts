export type GamePhase =
  | 'TITLE_MENU'
  | 'NIGHT_INTRO'
  | 'PLAYING'
  | 'POWER_OUT'
  | 'JUMPSCARE'
  | 'WIN_6AM'
  | 'SECRET_INTERMISSION'
  | 'GAME_OVER';

export type AnimatronicId = 'bruno' | 'pip' | 'marga' | 'rocco' | 'dorado';

export type CameraId =
  | '1A'
  | '1B'
  | '1C'
  | '2A'
  | '2B'
  | '3'
  | '4A'
  | '4B'
  | '5'
  | '6'
  | '7';

export type LocationId = CameraId | 'LEFT_DOOR' | 'RIGHT_DOOR' | 'OFFICE';

export interface CameraDef {
  id: CameraId;
  code: string;
  name: string;
  /** Percentage coordinates on the minimap box (0-100) */
  mapX: number;
  mapY: number;
  mapW: number;
  mapH: number;
  audioOnly?: boolean;
}

export interface AILevels {
  bruno: number;
  pip: number;
  marga: number;
  rocco: number;
}

export interface SaveProgress {
  unlockedNight: number; // 1..5
  completedNight5: boolean;
  completedNight6: boolean;
  completed420: boolean;
}

export interface AnimatronicInfo {
  id: AnimatronicId;
  name: string;
  role: string;
  side: 'left' | 'right' | 'special';
}

export const ANIMATRONIC_INFO: Record<AnimatronicId, AnimatronicInfo> = {
  bruno: {
    id: 'bruno',
    name: 'Bruno el Tejón',
    role: 'Líder del escenario · Pasillo Este',
    side: 'right',
  },
  pip: {
    id: 'pip',
    name: 'Pip el Coyote',
    role: 'Guitarrista · Pasillo Oeste',
    side: 'left',
  },
  marga: {
    id: 'marga',
    name: 'Marga la Lechuza',
    role: 'Corista · Cocina y Pasillo Este',
    side: 'right',
  },
  rocco: {
    id: 'rocco',
    name: 'Rocco el Caimán',
    role: 'Cueva del Pantano · Corredor veloz',
    side: 'left',
  },
  dorado: {
    id: 'dorado',
    name: 'Bruno Dorado',
    role: 'Aparición desconocida',
    side: 'special',
  },
};

export const CAMERAS: CameraDef[] = [
  { id: '1A', code: 'CAM 1A', name: 'Escenario Principal', mapX: 33, mapY: 6, mapW: 20, mapH: 11 },
  { id: '1B', code: 'CAM 1B', name: 'Comedor', mapX: 29, mapY: 22, mapW: 22, mapH: 11 },
  { id: '1C', code: 'CAM 1C', name: 'Cueva del Pantano', mapX: 19, mapY: 39, mapW: 20, mapH: 11 },
  { id: '5', code: 'CAM 5', name: 'Partes y Servicios', mapX: 2, mapY: 24, mapW: 20, mapH: 11 },
  { id: '7', code: 'CAM 7', name: 'Baños', mapX: 74, mapY: 24, mapW: 20, mapH: 11 },
  { id: '6', code: 'CAM 6', name: 'Cocina', mapX: 72, mapY: 56, mapW: 20, mapH: 11, audioOnly: true },
  { id: '3', code: 'CAM 3', name: 'Cuarto de Suministros', mapX: 6, mapY: 66, mapW: 19, mapH: 11 },
  { id: '2A', code: 'CAM 2A', name: 'Pasillo Oeste', mapX: 28, mapY: 64, mapW: 18, mapH: 11 },
  { id: '2B', code: 'CAM 2B', name: 'Esquina Oeste', mapX: 28, mapY: 79, mapW: 18, mapH: 11 },
  { id: '4A', code: 'CAM 4A', name: 'Pasillo Este', mapX: 52, mapY: 64, mapW: 18, mapH: 11 },
  { id: '4B', code: 'CAM 4B', name: 'Esquina Este', mapX: 52, mapY: 79, mapW: 18, mapH: 11 },
];

export const CAMERA_MAP: Record<CameraId, CameraDef> = CAMERAS.reduce(
  (acc, cam) => {
    acc[cam.id] = cam;
    return acc;
  },
  {} as Record<CameraId, CameraDef>,
);

/** Classic FNaF 1 inspired AI levels tuned for 48s/hour nights (Night 1 stays peaceful) */
export const NIGHT_PRESETS: Record<number, AILevels> = {
  1: { bruno: 0, pip: 1, marga: 0, rocco: 0 },
  2: { bruno: 0, pip: 3, marga: 2, rocco: 2 },
  3: { bruno: 1, pip: 2, marga: 5, rocco: 3 },
  4: { bruno: 2, pip: 3, marga: 5, rocco: 5 },
  5: { bruno: 3, pip: 6, marga: 7, rocco: 7 },
  6: { bruno: 4, pip: 10, marga: 12, rocco: 14 },
  8: { bruno: 0, pip: 0, marga: 0, rocco: 20 }, // Noche Secreta · Furia de Rocco (solo puerta izquierda)
};

export const SECRET_NIGHT_ID = 8;

/** Exact seconds per in-game hour (48s * 6 = 4m 48s full night — tense and completable in one sitting) */
export const SECONDS_PER_HOUR = 48;

/** Secret Rocco Rush Night: 26s * 6 = 2m 36s of non-stop left-door chaos */
export const SECRET_ROCCO_SECONDS_PER_HOUR = 26;

export function getNightSecondsPerHour(night: number): number {
  return night === SECRET_NIGHT_ID ? SECRET_ROCCO_SECONDS_PER_HOUR : SECONDS_PER_HOUR;
}

export function getNightLabel(night: number, compact = false): string {
  if (night === SECRET_NIGHT_ID) {
    return compact ? 'Furia de Rocco' : 'Noche Secreta · Furia de Rocco';
  }
  if (night === 7) {
    return compact ? 'Personalizada' : 'Noche Personalizada';
  }
  return `Noche ${night}`;
}

/** Mid-night AI escalation mirroring FNaF 1 (at 2 AM / 3 AM / 4 AM) */
export function getEffectiveAI(night: number, baseAI: AILevels, hour: number): AILevels {
  if (night === SECRET_NIGHT_ID) {
    return { bruno: 0, pip: 0, marga: 0, rocco: 20 };
  }
  if (night === 7) return baseAI; // Custom night keeps exact player values
  const next: AILevels = { ...baseAI };
  if (hour >= 2) {
    next.pip += 1;
    next.marga += 1;
  }
  if (hour >= 3) {
    next.pip += 1;
    next.marga += 1;
    next.rocco += 1;
  }
  if (hour >= 4) {
    next.pip += 2;
    next.marga += 2;
    next.rocco += 2;
    if (night === 1 && baseAI.bruno === 0) {
      next.bruno = 0; // Bruno waits on Night 1 unless power runs out
    }
  }
  return {
    bruno: Math.min(20, next.bruno),
    pip: Math.min(20, next.pip),
    marga: Math.min(20, next.marga),
    rocco: Math.min(20, next.rocco),
  };
}

export const SAVE_STORAGE_KEY = 'cinco_noches_bruno_save_v1';

export function loadSaveProgress(): SaveProgress {
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) {
      return {
        unlockedNight: 1,
        completedNight5: false,
        completedNight6: false,
        completed420: false,
      };
    }
    const parsed = JSON.parse(raw) as Partial<SaveProgress>;
    return {
      unlockedNight: Math.min(5, Math.max(1, Number(parsed.unlockedNight) || 1)),
      completedNight5: Boolean(parsed.completedNight5),
      completedNight6: Boolean(parsed.completedNight6),
      completed420: Boolean(parsed.completed420),
    };
  } catch {
    return {
      unlockedNight: 1,
      completedNight5: false,
      completedNight6: false,
      completed420: false,
    };
  }
}

export function saveProgressToStorage(progress: SaveProgress): void {
  try {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // ignore storage errors
  }
}
