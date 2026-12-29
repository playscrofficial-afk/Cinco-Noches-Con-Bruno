import { useState } from 'react';
import { ChevronLeft, ChevronRight, Flame, Maximize, Minimize, Star, Users, Volume2, VolumeX } from 'lucide-react';
import { GAME_ASSETS } from '../game/assets';
import { AILevels, SaveProgress } from '../game/types';
import { StaticNoiseCanvas } from './StaticNoiseCanvas';

interface TitleScreenProps {
  save: SaveProgress;
  muted: boolean;
  isFullscreen: boolean;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onStartNight: (night: number, customAI?: AILevels) => void;
  onOpenCoop: () => void;
  onStartSecretNight: () => void;
}

const CUSTOM_ROSTER: Array<{
  key: keyof AILevels;
  name: string;
  image: string;
}> = [
  { key: 'bruno', name: 'Bruno', image: GAME_ASSETS.bruno },
  { key: 'pip', name: 'Pip', image: GAME_ASSETS.pip },
  { key: 'marga', name: 'Marga', image: GAME_ASSETS.marga },
  { key: 'rocco', name: 'Rocco', image: GAME_ASSETS.rocco },
];

export function TitleScreen({
  save,
  muted,
  isFullscreen,
  onToggleMute,
  onToggleFullscreen,
  onStartNight,
  onOpenCoop,
  onStartSecretNight,
}: TitleScreenProps) {
  const [showCustom, setShowCustom] = useState(false);
  const [customAI, setCustomAI] = useState<AILevels>({
    bruno: 1,
    pip: 3,
    marga: 3,
    rocco: 1,
  });

  const adjustAI = (key: keyof AILevels, delta: number) => {
    setCustomAI((prev) => ({
      ...prev,
      [key]: Math.min(20, Math.max(0, prev[key] + delta)),
    }));
  };

  const starCount =
    (save.completedNight5 ? 1 : 0) +
    (save.completedNight6 ? 1 : 0) +
    (save.completed420 ? 1 : 0);

  if (showCustom) {
    return (
      <div className="relative w-full h-full bg-black text-white flex flex-col items-center justify-between pt-[max(12px,env(safe-area-inset-top))] pb-[max(12px,env(safe-area-inset-bottom))] px-4 sm:py-8 sm:px-6 overflow-hidden">
        <div
          aria-hidden="true"
          className="fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(120,30,30,0.22),transparent_60%)] pointer-events-none"
        />

        <div className="text-center z-10">
          <h1 className="font-display text-2xl sm:text-5xl [@media(max-height:460px)]:text-2xl font-bold tracking-wider uppercase text-white drop-shadow-[0_4px_20px_rgba(0,0,0,0.9)]">
            Noche Personalizada
          </h1>
          <p className="font-mono text-[11px] sm:text-sm text-neutral-400 mt-0.5 sm:mt-2 [@media(max-height:460px)]:hidden">
            Ajusta el nivel de actividad de cada animatrónico (0 a 20)
          </p>
        </div>

        <div className="grid grid-cols-4 gap-2.5 sm:gap-7 w-full max-w-4xl my-2 sm:my-6 [@media(max-height:460px)]:my-1.5 z-10">
          {CUSTOM_ROSTER.map((item) => (
            <div
              key={item.key}
              className="control-box-metal flex flex-col items-center p-2 sm:p-4 rounded-md"
            >
              <div className="relative w-full aspect-[3/4] [@media(max-height:460px)]:aspect-[4/4] overflow-hidden bg-black border-2 border-white/25 mb-1.5 sm:mb-3 shadow-[inset_0_0_30px_rgba(0,0,0,0.9)]">
                <img
                  src={item.image}
                  alt={item.name}
                  referrerPolicy="no-referrer"
                  draggable={false}
                  className="w-full h-full object-cover object-top transition-transform duration-300 hover:scale-105"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(0,0,0,0.8)_100%)] pointer-events-none"
                />
              </div>
              <span className="font-display text-base sm:text-xl [@media(max-height:460px)]:text-sm tracking-wider text-white mb-1 sm:mb-2">
                {item.name}
              </span>
              <div className="flex items-center justify-between w-full max-w-[148px]">
                <button
                  type="button"
                  onClick={() => adjustAI(item.key, -1)}
                  aria-label={`Reducir ${item.name}`}
                  className="push-btn-3d relative w-9 h-9 sm:w-10 sm:h-10 [@media(max-height:460px)]:w-8 [@media(max-height:460px)]:h-8 flex items-center justify-center bg-gradient-to-b from-[#495159] to-[#23282d] border border-white/40 hover:brightness-115 cursor-pointer touch-manipulation"
                >
                  <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
                <span className="font-crt text-3xl sm:text-4xl [@media(max-height:460px)]:text-2xl tabular-nums text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.4)]">
                  {customAI[item.key]}
                </span>
                <button
                  type="button"
                  onClick={() => adjustAI(item.key, 1)}
                  aria-label={`Aumentar ${item.name}`}
                  className="push-btn-3d relative w-9 h-9 sm:w-10 sm:h-10 [@media(max-height:460px)]:w-8 [@media(max-height:460px)]:h-8 flex items-center justify-center bg-gradient-to-b from-[#495159] to-[#23282d] border border-white/40 hover:brightness-115 cursor-pointer touch-manipulation"
                >
                  <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between w-full max-w-4xl z-10 gap-3 sm:gap-4">
          <button
            type="button"
            onClick={() => setShowCustom(false)}
            className="push-btn-3d relative px-5 sm:px-6 py-2 sm:py-3 font-crt text-2xl sm:text-3xl tracking-wider text-neutral-100 bg-gradient-to-b from-[#3d4349] to-[#1f2326] border border-white/35 hover:brightness-115 cursor-pointer touch-manipulation"
          >
            Volver
          </button>
          <button
            type="button"
            onClick={() =>
              setCustomAI({ bruno: 20, pip: 20, marga: 20, rocco: 20 })
            }
            className="push-btn-3d relative px-4 sm:px-5 py-2 sm:py-3 font-mono text-xs sm:text-sm font-semibold tracking-wider text-amber-200 bg-gradient-to-b from-[#5e4414] to-[#302108] border border-amber-400/55 hover:brightness-115 cursor-pointer touch-manipulation"
          >
            Modo 4/20
          </button>
          <button
            type="button"
            onClick={() => onStartNight(7, customAI)}
            className="push-btn-3d relative px-6 sm:px-8 py-2 sm:py-3 font-crt text-2xl sm:text-3xl tracking-wider bg-gradient-to-b from-white to-neutral-300 text-black border border-white hover:brightness-105 cursor-pointer font-semibold touch-manipulation"
          >
            Jugar
          </button>
        </div>

        <div className="crt-scanlines fixed inset-0 z-20" />
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-black text-white overflow-hidden">
      {/* Subtle warm volumetric spotlight behind Bruno on the right */}
      <div
        aria-hidden="true"
        className="absolute right-[4%] top-1/2 -translate-y-1/2 w-[56vw] h-[90vh] rounded-full blur-3xl opacity-35 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 50% 42%, rgba(195,125,65,0.45), rgba(90,25,20,0.2) 55%, transparent 75%)',
        }}
      />

      {/* Right-aligned iconic twitching Bruno animatronic */}
      <div className="absolute inset-0 flex justify-end items-center pointer-events-none">
        <img
          src={GAME_ASSETS.bruno}
          alt="Bruno el Tejón"
          referrerPolicy="no-referrer"
          draggable={false}
          className="h-[114%] w-auto max-w-[78vw] object-cover object-top sm:mr-[4%] opacity-90 animate-title-twitch anim-edge-mask"
        />
      </div>

      {/* Left-to-right dark gradient scrim guaranteeing crisp contrast */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-black via-black/84 to-black/10 pointer-events-none"
      />

      {/* Floating ambient dust motes */}
      <div aria-hidden="true" className="fixed inset-0 pointer-events-none z-10 overflow-hidden">
        {['18%', '34%', '52%', '68%', '82%'].map((left, i) => (
          <span
            key={i}
            className="absolute bottom-[10%] w-1 h-1 rounded-full bg-amber-100/50 animate-dust"
            style={{ left, animationDelay: `${i * 1.7}s` }}
          />
        ))}
      </div>

      {/* Analog CRT Static & Scanlines */}
      <StaticNoiseCanvas opacity={0.18} intensity={0.95} className="z-10" />
      <div aria-hidden="true" className="crt-scanlines fixed inset-0 z-10" />
      <div aria-hidden="true" className="crt-vignette fixed inset-0 z-10" />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-0 right-0 h-16 bg-gradient-to-b from-transparent via-white/10 to-transparent animate-crt-bar z-10"
      />

      {/* Tactile Fullscreen & Audio controls top-right */}
      <div className="fixed top-[max(14px,env(safe-area-inset-top))] right-[max(14px,env(safe-area-inset-right))] sm:top-6 sm:right-6 z-30 flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
          className="push-btn-3d relative flex items-center gap-2 font-mono text-xs text-white/85 bg-gradient-to-b from-[#33383e] to-[#191d20] hover:brightness-115 cursor-pointer px-3 py-2 sm:px-3.5 border border-white/30 touch-manipulation"
        >
          {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          <span className="hidden md:inline">{isFullscreen ? 'Salir' : 'Pantalla completa'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
          className="push-btn-3d relative flex items-center gap-2 font-mono text-xs text-white/85 bg-gradient-to-b from-[#33383e] to-[#191d20] hover:brightness-115 cursor-pointer px-3 py-2 sm:px-3.5 border border-white/30 touch-manipulation"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          <span className="hidden md:inline">{muted ? 'Sin sonido' : 'Sonido'}</span>
        </button>
      </div>

      {/* Main Left-Aligned Classic FNaF Title & Menu (locked, zero scrollbar) */}
      <div className="relative z-20 h-full overflow-hidden flex flex-col justify-between px-6 sm:px-16 pt-[max(18px,env(safe-area-inset-top))] pb-[max(16px,env(safe-area-inset-bottom))] sm:py-10 [@media(max-height:460px)]:py-2.5 max-w-2xl">
        <div>
          <h1 className="font-display font-bold text-5xl sm:text-7xl [@media(max-height:460px)]:text-[34px] [@media(max-height:460px)]:leading-[0.9] leading-[0.94] tracking-tight text-white [text-wrap:balance] drop-shadow-[0_6px_26px_rgba(0,0,0,0.95)]">
            Cinco
            <br />
            Noches
            <br />
            con
            <br />
            Bruno
          </h1>

          {/* Earned progress stars */}
          {starCount > 0 && (
            <div className="flex items-center gap-2 mt-4 sm:mt-5 [@media(max-height:460px)]:mt-1.5" aria-label={`${starCount} estrellas conseguidas`}>
              {Array.from({ length: starCount }).map((_, idx) => (
                <Star
                  key={idx}
                  className="w-5 h-5 sm:w-6 sm:h-6 text-amber-300 fill-amber-300 drop-shadow-[0_0_10px_rgba(252,211,77,0.8)]"
                />
              ))}
            </div>
          )}
        </div>

        {/* Clean Unboxed Classic Menu Links with crisp hover & tap highlights */}
        <nav className="flex flex-col items-start gap-2 sm:gap-2.5 [@media(max-height:460px)]:gap-0.5 my-4 sm:my-8 [@media(max-height:460px)]:my-1" aria-label="Menú principal">
          <button
            type="button"
            onClick={() => onStartNight(1)}
            className="group flex items-center gap-3 font-crt text-4xl sm:text-5xl [@media(max-height:460px)]:text-[24px] [@media(max-height:460px)]:leading-tight tracking-wider text-white/95 hover:text-white active:text-amber-200 cursor-pointer transition-all hover:translate-x-1 touch-manipulation py-0.5 [@media(max-height:460px)]:py-0"
          >
            <span className="hidden sm:inline opacity-0 group-hover:opacity-100 transition-opacity text-amber-200">
              &gt;&gt;
            </span>
            <span>Nueva Partida</span>
          </button>

          <button
            type="button"
            onClick={() => onStartNight(save.unlockedNight)}
            className="group flex flex-col items-start cursor-pointer transition-transform hover:translate-x-1 touch-manipulation py-0.5 [@media(max-height:460px)]:py-0"
          >
            <span className="flex items-center gap-3 font-crt text-4xl sm:text-5xl [@media(max-height:460px)]:text-[24px] [@media(max-height:460px)]:leading-tight tracking-wider text-white/95 group-hover:text-white group-active:text-amber-200 transition-colors">
              <span className="hidden sm:inline opacity-0 group-hover:opacity-100 transition-opacity text-amber-200">
                &gt;&gt;
              </span>
              <span>Continuar</span>
            </span>
            <span className="font-mono text-xs sm:text-sm [@media(max-height:460px)]:text-[10px] text-neutral-400 sm:pl-10 -mt-1">
              Noche {save.unlockedNight}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onStartNight(6)}
            className="group flex items-center gap-3 font-crt text-4xl sm:text-5xl [@media(max-height:460px)]:text-[24px] [@media(max-height:460px)]:leading-tight tracking-wider text-white/85 hover:text-white active:text-amber-200 cursor-pointer transition-all hover:translate-x-1 mt-0.5 [@media(max-height:460px)]:mt-0 touch-manipulation py-0.5 [@media(max-height:460px)]:py-0"
          >
            <span className="hidden sm:inline opacity-0 group-hover:opacity-100 transition-opacity text-amber-200">
              &gt;&gt;
            </span>
            <span>Noche 6</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCustom(true)}
            className="group flex items-center gap-3 font-crt text-4xl sm:text-5xl [@media(max-height:460px)]:text-[26px] [@media(max-height:460px)]:leading-tight tracking-wider text-white/85 hover:text-white active:text-amber-200 cursor-pointer transition-all hover:translate-x-1 touch-manipulation py-0.5 [@media(max-height:460px)]:py-0"
          >
            <span className="hidden sm:inline opacity-0 group-hover:opacity-100 transition-opacity text-amber-200">
              &gt;&gt;
            </span>
            <span>Noche Personalizada</span>
          </button>

          <button
            type="button"
            onClick={onOpenCoop}
            className="group flex items-center gap-2.5 sm:gap-3 font-crt text-4xl sm:text-5xl [@media(max-height:460px)]:text-[26px] [@media(max-height:460px)]:leading-tight tracking-wider text-amber-200 hover:text-amber-100 active:text-white cursor-pointer transition-all hover:translate-x-1 touch-manipulation py-0.5 [@media(max-height:460px)]:py-0 mt-0.5 [@media(max-height:460px)]:mt-0"
          >
            <span className="hidden sm:inline opacity-0 group-hover:opacity-100 transition-opacity text-amber-300">
              &gt;&gt;
            </span>
            <Users className="w-5 h-5 sm:w-6 sm:h-6 text-amber-300 shrink-0" aria-hidden="true" />
            <span>Dúo Online</span>
          </button>
        </nav>

        {/* Subtle secret night trigger tucked bottom-right */}
        <button
          type="button"
          onClick={onStartSecretNight}
          title="Noche Secreta: Furia de Rocco"
          aria-label="Noche Secreta: Furia de Rocco"
          className="fixed bottom-[max(14px,env(safe-area-inset-bottom))] right-[max(14px,env(safe-area-inset-right))] sm:bottom-6 sm:right-6 z-30 flex items-center gap-1.5 px-2.5 py-1.5 bg-[#23090b]/80 hover:bg-[#3f1114] border border-red-500/45 text-red-200/85 hover:text-red-100 font-mono text-xs tracking-widest cursor-pointer touch-manipulation"
        >
          <Flame className="w-3.5 h-3.5" aria-hidden="true" />
          <span>???</span>
        </button>

        {/* Quiet device-aware control hint */}
        <div className="font-mono text-[11px] sm:text-xs text-neutral-400 leading-relaxed">
          <span className="[@media(pointer:coarse)]:hidden">
            Controles: A / D puertas · Z / C luces · Espacio cámaras
          </span>
          <span className="hidden [@media(pointer:coarse)]:inline">
            Desliza para mirar · Toca puertas, luces y cámaras
          </span>
        </div>
      </div>
    </div>
  );
}
