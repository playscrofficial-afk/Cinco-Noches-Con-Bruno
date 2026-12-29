import { AILevels, AnimatronicId, CameraId, GamePhase, LocationId } from './types';

export type CoopRole = 'p1' | 'p2';

export interface PartnerPresence {
  connected: boolean;
  cameraOpen: boolean;
  activeCam: CameraId;
  /** 0 = looking left, 0.5 = center, 1 = looking right */
  panX: number;
  label: string;
}

export type CoopLobbyPhase = 'LOBBY' | Exclude<GamePhase, 'TITLE_MENU'>;

export interface CoopRoomSnapshot {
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
  /** Server epoch ms when Rocco started sprinting (clients sync animation smoothly) */
  roccoSprintStartedAt: number | null;
  goldenPoster: boolean;
  goldenInOffice: boolean;
  powerOutEyesVisible: boolean;
  attacker: AnimatronicId;
  /** Incremented whenever camera static burst should trigger */
  interferenceSeq: number;
  /** Next regular night to resume after completing a secret intermission */
  nextNightAfterSecret: number | null;
  /** Completed a regular night 1-4 and about to trigger secret intermission */
  secretIntermissionQueued: boolean;
  players: {
    p1: PartnerPresence | null;
    p2: PartnerPresence | null;
  };
  /** Server timestamp when snapshot was created */
  serverNow: number;
}

export type CoopSfxType =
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

export type CoopClientMessage =
  | { type: 'create_room' }
  | { type: 'join_room'; code: string }
  | { type: 'start_game'; night: number; customAI?: AILevels }
  | { type: 'start_secret_night'; returnToNight?: number | null }
  | { type: 'continue_next' }
  | { type: 'retry_night' }
  | { type: 'return_to_lobby' }
  | { type: 'leave_room' }
  | { type: 'toggle_door'; side: 'left' | 'right' }
  | { type: 'toggle_light'; side: 'left' | 'right' }
  | { type: 'set_camera'; open: boolean }
  | { type: 'select_cam'; cam: CameraId }
  | { type: 'set_pan'; panX: number }
  | { type: 'nose_honk' };

export type CoopServerMessage =
  | { type: 'room_created'; code: string; role: CoopRole; state: CoopRoomSnapshot }
  | { type: 'room_joined'; code: string; role: CoopRole; state: CoopRoomSnapshot }
  | { type: 'state'; state: CoopRoomSnapshot }
  | { type: 'sfx'; sound: CoopSfxType; durationSec?: number; count?: number; rightSide?: boolean }
  | { type: 'error'; message: string }
  | { type: 'partner_joined'; role: CoopRole }
  | { type: 'partner_left'; role: CoopRole };
