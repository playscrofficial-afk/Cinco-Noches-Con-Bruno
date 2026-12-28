import { GAME_ASSETS } from '../game/assets';
import { AnimatronicId } from '../game/types';

export type LightingMood =
  | 'stage'
  | 'dining'
  | 'hallCool'
  | 'hallWarm'
  | 'doorLeft'
  | 'doorRight'
  | 'darkShadow'
  | 'spotlight'
  | 'golden';

interface AnimatronicFigureProps {
  id: AnimatronicId;
  alt: string;
  mood?: LightingMood;
  className?: string;
  imgClassName?: string;
  /** Enables eerie mechanical head twitching */
  twitch?: boolean;
  /** Shows grounded shadow ellipse under figure */
  showGroundShadow?: boolean;
  /** Shows subtle glowing pinpoint eye glint */
  eyeGlint?: boolean;
  /** Softly dims figure into far hallway darkness */
  depth?: 'far' | 'mid' | 'close';
  /** Horizontal flip for doorway / corner perspective */
  flipX?: boolean;
}

const IMAGE_MAP: Record<AnimatronicId, string> = {
  bruno: GAME_ASSETS.bruno,
  pip: GAME_ASSETS.pip,
  marga: GAME_ASSETS.marga,
  rocco: GAME_ASSETS.rocco,
  dorado: GAME_ASSETS.jumpscareGoldenBruno,
};

const MOOD_FILTERS: Record<LightingMood, string> = {
  stage: 'contrast(1.24) brightness(0.92) saturate(0.85)',
  dining: 'contrast(1.28) brightness(0.76) saturate(0.6) hue-rotate(-4deg)',
  hallCool: 'contrast(1.32) brightness(0.82) saturate(0.55) hue-rotate(12deg)',
  hallWarm: 'contrast(1.3) brightness(0.86) saturate(0.75) sepia(0.18)',
  doorLeft: 'contrast(1.34) brightness(1.06) saturate(0.78)',
  doorRight: 'contrast(1.34) brightness(1.08) saturate(0.85) sepia(0.12)',
  darkShadow: 'contrast(1.42) brightness(0.58) saturate(0.45)',
  spotlight: 'contrast(1.25) brightness(1.08) saturate(0.92)',
  golden: 'sepia(1) hue-rotate(10deg) saturate(3.6) contrast(1.52) brightness(0.96)',
};

const DEPTH_OPACITY: Record<'far' | 'mid' | 'close', string> = {
  far: 'opacity-75',
  mid: 'opacity-90',
  close: 'opacity-100',
};

const RIM_COLORS: Record<LightingMood, string> = {
  stage: 'radial-gradient(ellipse at 50% 24%, rgba(255,220,175,0.22), transparent 60%)',
  dining: 'radial-gradient(ellipse at 50% 18%, rgba(190,210,235,0.16), transparent 60%)',
  hallCool: 'radial-gradient(ellipse at 50% 15%, rgba(205,225,245,0.26), transparent 58%)',
  hallWarm: 'radial-gradient(ellipse at 50% 18%, rgba(245,220,180,0.22), transparent 60%)',
  doorLeft: 'radial-gradient(ellipse at 65% 32%, rgba(220,235,215,0.32), transparent 60%)',
  doorRight: 'radial-gradient(ellipse at 35% 32%, rgba(245,225,188,0.32), transparent 60%)',
  darkShadow: 'radial-gradient(ellipse at 50% 22%, rgba(160,175,195,0.12), transparent 58%)',
  spotlight: 'radial-gradient(ellipse at 50% 12%, rgba(255,242,212,0.28), transparent 62%)',
  golden: 'radial-gradient(ellipse at 50% 28%, rgba(255,215,100,0.3), transparent 62%)',
};

// Eye positions tuned to each generated character portrait (% inside frame)
const EYE_POSITIONS: Record<AnimatronicId, Array<{ top: string; left: string }>> = {
  bruno: [
    { top: '34.5%', left: '41.5%' },
    { top: '35%', left: '61.5%' },
  ],
  pip: [],
  marga: [],
  rocco: [{ top: '28%', left: '63.5%' }],
  dorado: [],
};

/**
 * Volumetric animatronic renderer with feathered radial edge masking,
 * directional rim lighting, grounded contact shadow, eye glint pinpoints,
 * and subtle mechanical breathing / twitch animations.
 */
export function AnimatronicFigure({
  id,
  alt,
  mood = 'stage',
  className = '',
  imgClassName = '',
  twitch = false,
  showGroundShadow = true,
  eyeGlint = false,
  depth = 'mid',
  flipX = false,
}: AnimatronicFigureProps) {
  const isDoor = mood === 'doorLeft' || mood === 'doorRight';
  const src = IMAGE_MAP[id];

  const hasExplicitPosition = /\b(absolute|fixed|sticky|relative)\b/.test(className);

  return (
    <div
      className={`${hasExplicitPosition ? '' : 'relative '}pointer-events-none select-none ${DEPTH_OPACITY[depth]} ${className}`}
      style={{
        transform: flipX ? 'scaleX(-1)' : undefined,
      }}
    >
      {/* Grounded contact shadow anchoring the animatronic onto the floor plane */}
      {showGroundShadow && (
        <div
          aria-hidden="true"
          className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-[78%] h-[12%] rounded-full bg-black/85 blur-[10px]"
        />
      )}

      {/* Subtle overhead directional volumetric rim light halo */}
      <div
        aria-hidden="true"
        className="absolute -inset-x-[18%] -inset-y-[10%] rounded-full pointer-events-none mix-blend-screen"
        style={{ background: RIM_COLORS[mood] }}
      />

      {/* Servo breathing + optional erratic head twitch wrapper */}
      <div
        className={`relative w-full h-full ${twitch ? 'animate-servo-twitch' : 'animate-servo-breath'}`}
      >
        {/* Main character blended seamlessly with feathered edge mask */}
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          draggable={false}
          className={`w-full h-full object-contain mix-blend-lighten ${
            isDoor ? 'anim-door-mask' : 'anim-edge-mask'
          } ${imgClassName}`}
          style={{
            filter: MOOD_FILTERS[mood],
          }}
        />

        {/* Lower depth-fog shadow wrapping knees/feet into room darkness */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[28%] bg-gradient-to-t from-black/80 via-black/30 to-transparent pointer-events-none"
        />

        {/* Eerie pinpoint eye glints in deep shadow */}
        {eyeGlint &&
          EYE_POSITIONS[id].map((pos, idx) => (
            <span
              key={idx}
              aria-hidden="true"
              className="absolute w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full pointer-events-none -translate-x-1/2 -translate-y-1/2 animate-rec-blink"
              style={{
                top: pos.top,
                left: pos.left,
                backgroundColor: id === 'rocco' ? '#ffaa2b' : '#ffffff',
                boxShadow:
                  id === 'rocco'
                    ? '0 0 12px 3px rgba(255,170,43,0.95)'
                    : '0 0 10px 2px rgba(255,255,255,0.9)',
              }}
            />
          ))}
      </div>
    </div>
  );
}
