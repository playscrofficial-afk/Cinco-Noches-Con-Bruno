import { useEffect, useState } from 'react';
import { GAME_ASSETS } from '../game/assets';
import { ANIMATRONIC_INFO, AnimatronicId } from '../game/types';
import { StaticNoiseCanvas } from './StaticNoiseCanvas';

export function NightIntroOverlay({ night }: { night: number }) {
  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center text-white text-center px-6">
      <p className="font-crt text-6xl sm:text-7xl tracking-widest">12:00 AM</p>
      <p className="font-crt text-4xl sm:text-5xl tracking-wider text-neutral-300 mt-3">
        {night === 7 ? 'Noche Personalizada' : `Noche ${night}`}
      </p>
      <div aria-hidden="true" className="crt-scanlines fixed inset-0" />
    </div>
  );
}

const SCARE_IMAGES: Record<AnimatronicId, string> = {
  bruno: GAME_ASSETS.jumpscareBruno,
  pip: GAME_ASSETS.jumpscarePip,
  marga: GAME_ASSETS.jumpscareMarga,
  rocco: GAME_ASSETS.jumpscareRocco,
  dorado: GAME_ASSETS.jumpscareGoldenBruno,
};

export function JumpscareOverlay({ attacker }: { attacker: AnimatronicId }) {
  const isGolden = attacker === 'dorado';
  const [frame, setFrame] = useState(0);
  const [cutStatic, setCutStatic] = useState(false);

  useEffect(() => {
    const strobe = window.setInterval(() => {
      setFrame((f) => f + 1);
    }, 64);
    const ending = window.setTimeout(() => {
      setCutStatic(true);
    }, 1320);
    return () => {
      window.clearInterval(strobe);
      window.clearTimeout(ending);
    };
  }, []);

  const src = SCARE_IMAGES[attacker];
  const flashInvert = isGolden ? frame % 6 === 2 : frame % 11 === 4;
  const flashRed = !isGolden && frame % 6 === 1;

  return (
    <div className="fixed inset-0 z-50 bg-black overflow-hidden flex items-center justify-center">
      {/* Subtle strobing rim flash backing */}
      <div
        aria-hidden="true"
        className="absolute inset-0 animate-jumpscare-strobe"
        style={{
          background: isGolden
            ? 'radial-gradient(ellipse at center, rgba(255,215,90,0.3), rgba(0,0,0,0.96) 76%)'
            : 'radial-gradient(ellipse at center, rgba(210,28,28,0.28), rgba(16,0,0,0.96) 76%)',
        }}
      />

      {/* Full-bleed dead-center lunging jumpscare container with violent nested shake */}
      <div className="relative w-full h-full animate-jumpscare-lunge flex items-center justify-center origin-center">
        <div className="relative w-full h-full animate-jumpscare origin-center">
          {/* Tight chromatic red split layer (left offset) */}
          <img
            src={src}
            alt=""
            aria-hidden="true"
            decoding="sync"
            loading="eager"
            referrerPolicy="no-referrer"
            draggable={false}
            className="absolute inset-0 w-full h-full object-cover object-center opacity-30 mix-blend-screen pointer-events-none"
            style={{
              transform: 'translateX(-8px) scale(1.015)',
              filter: 'brightness(1.2) contrast(1.85) sepia(1) saturate(3.5) hue-rotate(-38deg)',
            }}
          />

          {/* Tight chromatic cyan split layer (right offset) */}
          <img
            src={src}
            alt=""
            aria-hidden="true"
            decoding="sync"
            loading="eager"
            referrerPolicy="no-referrer"
            draggable={false}
            className="absolute inset-0 w-full h-full object-cover object-center opacity-22 mix-blend-screen pointer-events-none"
            style={{
              transform: 'translateX(8px) scale(1.015)',
              filter: 'brightness(1.15) contrast(1.75) sepia(1) saturate(2.8) hue-rotate(155deg)',
            }}
          />

          {/* Primary razor-sharp dead-center full-bleed jumpscare face */}
          <img
            src={src}
            alt={`Ataque de ${ANIMATRONIC_INFO[attacker].name}`}
            decoding="sync"
            loading="eager"
            referrerPolicy="no-referrer"
            draggable={false}
            className="relative w-full h-full object-cover object-center"
            style={{
              filter: flashInvert
                ? 'invert(0.88) contrast(2.1) brightness(1.1)'
                : isGolden
                  ? 'contrast(1.38) brightness(1.12) saturate(1.2)'
                  : flashRed
                    ? 'contrast(1.55) brightness(1.18) sepia(0.22) hue-rotate(-14deg) saturate(1.55)'
                    : 'contrast(1.38) brightness(1.14)',
            }}
          />
        </div>
      </div>

      {/* Golden Bruno subliminal SOY YO crash overlay */}
      {isGolden && frame % 3 === 0 && (
        <div
          aria-hidden="true"
          className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none"
        >
          <span className="font-display text-7xl sm:text-[10rem] font-bold tracking-[0.22em] text-white/85 drop-shadow-[0_0_28px_rgba(255,210,70,0.85)] -rotate-2">
            ¡SOY YO!
          </span>
        </div>
      )}

      {/* Tight horror vignette keeping eyes & jaws unobstructed */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none z-10"
        style={{
          background:
            'radial-gradient(ellipse at center, transparent 48%, rgba(0,0,0,0.86) 98%)',
        }}
      />

      {/* Clean initial impact into escalating analog VHS tear before Game Over */}
      <StaticNoiseCanvas
        opacity={cutStatic ? 0.94 : isGolden ? 0.22 : 0.14}
        intensity={cutStatic ? 1.55 : 1.15}
        className="z-30"
      />
      <div aria-hidden="true" className="crt-scanlines fixed inset-0 z-40" />
    </div>
  );
}

export function Win6AMOverlay({
  night,
  onContinue,
  onMenu,
}: {
  night: number;
  onContinue: () => void;
  onMenu: () => void;
}) {
  const [switched, setSwitched] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setSwitched(true), 1200);
    return () => window.clearTimeout(t);
  }, []);

  const hasNextNight = night < 6;

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center text-white text-center px-6">
      <div className="overflow-hidden h-24 sm:h-28 flex items-center justify-center">
        <p
          className={`font-crt text-7xl sm:text-8xl tracking-widest transition-transform duration-700 ${
            switched ? 'translate-y-0 opacity-100' : 'translate-y-12 opacity-40'
          }`}
        >
          {switched ? '6:00 AM' : '5:59 AM'}
        </p>
      </div>

      {switched && (
        <div className="mt-8 flex flex-col items-center gap-6">
          <p className="font-mono text-sm sm:text-base text-amber-200/90 tracking-wide">
            {night === 5
              ? '¡Sobreviviste las cinco noches! Cheque semanal desbloqueado.'
              : night === 6
                ? '¡Completaste la Noche 6!'
                : night === 7
                  ? '¡Completaste la Noche Personalizada!'
                  : `¡Noche ${night} superada!`}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            {hasNextNight && (
              <button
                type="button"
                onClick={onContinue}
                className="push-btn-3d relative px-6 sm:px-7 py-3 bg-gradient-to-b from-white to-neutral-300 text-black font-crt text-2xl sm:text-3xl tracking-wider border border-white hover:brightness-105 cursor-pointer touch-manipulation"
              >
                Siguiente noche
              </button>
            )}
            <button
              type="button"
              onClick={onMenu}
              className="push-btn-3d relative px-6 sm:px-7 py-3 bg-gradient-to-b from-[#3d4349] to-[#1f2326] border border-white/40 text-white font-crt text-2xl sm:text-3xl tracking-wider hover:brightness-115 cursor-pointer touch-manipulation"
            >
              Menú principal
            </button>
          </div>
        </div>
      )}

      <div aria-hidden="true" className="crt-scanlines fixed inset-0 pointer-events-none" />
    </div>
  );
}

export function GameOverOverlay({
  attacker,
  night,
  onRetry,
  onMenu,
}: {
  attacker: AnimatronicId;
  night: number;
  onRetry: () => void;
  onMenu: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center text-white text-center px-6">
      <StaticNoiseCanvas opacity={0.48} intensity={1.1} className="z-0" />
      <div aria-hidden="true" className="crt-scanlines fixed inset-0 z-10" />
      <div aria-hidden="true" className="crt-vignette fixed inset-0 z-10" />

      <div className="control-box-metal relative z-20 flex flex-col items-center max-w-md px-8 py-10 rounded-md">
        <h2 className="font-display text-5xl sm:text-6xl font-bold tracking-wider text-white drop-shadow">
          FIN DEL JUEGO
        </h2>
        <p className="font-mono text-sm text-neutral-300 mt-4">
          {ANIMATRONIC_INFO[attacker].name} te atrapó en la{' '}
          {night === 7 ? 'Noche Personalizada' : `Noche ${night}`}.
        </p>

        <div className="flex flex-col sm:flex-row items-center gap-3 mt-8 w-full">
          <button
            type="button"
            onClick={onRetry}
            className="push-btn-3d relative w-full sm:flex-1 px-6 py-3 bg-gradient-to-b from-white to-neutral-300 text-black font-crt text-3xl tracking-wider border border-white hover:brightness-105 cursor-pointer"
          >
            Reintentar
          </button>
          <button
            type="button"
            onClick={onMenu}
            className="push-btn-3d relative w-full sm:flex-1 px-6 py-3 bg-gradient-to-b from-[#3d4349] to-[#1f2326] border border-white/40 text-white font-crt text-3xl tracking-wider hover:brightness-115 cursor-pointer"
          >
            Menú
          </button>
        </div>
      </div>
    </div>
  );
}
