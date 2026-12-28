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
  bruno: GAME_ASSETS.bruno,
  pip: GAME_ASSETS.pip,
  marga: GAME_ASSETS.marga,
  rocco: GAME_ASSETS.rocco,
  dorado: GAME_ASSETS.jumpscareGoldenBruno,
};

export function JumpscareOverlay({ attacker }: { attacker: AnimatronicId }) {
  const isGolden = attacker === 'dorado';
  const [frame, setFrame] = useState(0);
  const [cutStatic, setCutStatic] = useState(false);

  useEffect(() => {
    const strobe = window.setInterval(() => {
      setFrame((f) => f + 1);
    }, 68);
    const ending = window.setTimeout(() => {
      setCutStatic(true);
    }, 1220);
    return () => {
      window.clearInterval(strobe);
      window.clearTimeout(ending);
    };
  }, []);

  const src = SCARE_IMAGES[attacker];
  const flashInvert = isGolden ? frame % 5 === 2 : frame % 7 === 3;
  const flashRed = !isGolden && frame % 4 === 1;

  return (
    <div className="fixed inset-0 z-50 bg-black overflow-hidden flex items-center justify-center">
      {/* Violent strobing impact flash backing */}
      <div
        aria-hidden="true"
        className="absolute inset-0 animate-jumpscare-strobe"
        style={{
          background: isGolden
            ? 'radial-gradient(ellipse at center, rgba(255,215,90,0.45), rgba(0,0,0,0.96) 72%)'
            : 'radial-gradient(ellipse at center, rgba(220,35,35,0.45), rgba(20,0,0,0.96) 72%)',
        }}
      />

      {/* Full-bleed lunging jumpscare container with violent nested shake */}
      <div className="relative w-full h-full animate-jumpscare-lunge flex items-center justify-center">
        <div className="relative w-full h-full animate-jumpscare">
          {/* Chromatic red ghost split layer (left offset) */}
          <img
            src={src}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            draggable={false}
            className="absolute inset-0 w-full h-full object-cover object-top opacity-45 mix-blend-screen pointer-events-none"
            style={{
              transform: 'translateX(-14px) scale(1.03)',
              filter: 'brightness(1.3) contrast(2) sepia(1) saturate(4) hue-rotate(-38deg)',
            }}
          />

          {/* Chromatic cyan ghost split layer (right offset) */}
          <img
            src={src}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            draggable={false}
            className="absolute inset-0 w-full h-full object-cover object-top opacity-35 mix-blend-screen pointer-events-none"
            style={{
              transform: 'translateX(14px) scale(1.03)',
              filter: 'brightness(1.25) contrast(1.9) sepia(1) saturate(3) hue-rotate(155deg)',
            }}
          />

          {/* Primary razor-sharp full-bleed jumpscare face */}
          <img
            src={src}
            alt={`Ataque de ${ANIMATRONIC_INFO[attacker].name}`}
            referrerPolicy="no-referrer"
            draggable={false}
            className="relative w-full h-full object-cover object-top"
            style={{
              filter: flashInvert
                ? 'invert(0.92) contrast(2.3) brightness(1.15)'
                : isGolden
                  ? 'contrast(1.48) brightness(1.16) saturate(1.25)'
                  : flashRed
                    ? 'contrast(1.85) brightness(1.28) sepia(0.35) hue-rotate(-18deg) saturate(1.9)'
                    : 'contrast(1.58) brightness(1.18)',
            }}
          />
        </div>
      </div>

      {/* Golden Bruno subliminal SOY YO crash overlay */}
      {isGolden && frame % 2 === 0 && (
        <div
          aria-hidden="true"
          className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none"
        >
          <span className="font-display text-7xl sm:text-[10rem] font-bold tracking-[0.22em] text-white/90 drop-shadow-[0_0_28px_rgba(255,210,70,0.8)] -rotate-2">
            ¡SOY YO!
          </span>
        </div>
      )}

      {/* Heavy horror vignette framing the snapping jaws */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none z-10"
        style={{
          background:
            'radial-gradient(ellipse at center, transparent 36%, rgba(0,0,0,0.88) 96%)',
        }}
      />

      {/* Escalating analog VHS tear leading straight into Game Over */}
      <StaticNoiseCanvas
        opacity={cutStatic ? 0.92 : isGolden ? 0.34 : 0.24}
        intensity={cutStatic ? 1.55 : 1.3}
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
          <div className="flex items-center gap-4">
            {hasNextNight && (
              <button
                type="button"
                onClick={onContinue}
                className="push-btn-3d relative px-7 py-3 bg-gradient-to-b from-white to-neutral-300 text-black font-crt text-3xl tracking-wider border border-white hover:brightness-105 cursor-pointer"
              >
                Siguiente noche
              </button>
            )}
            <button
              type="button"
              onClick={onMenu}
              className="push-btn-3d relative px-7 py-3 bg-gradient-to-b from-[#3d4349] to-[#1f2326] border border-white/40 text-white font-crt text-3xl tracking-wider hover:brightness-115 cursor-pointer"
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
