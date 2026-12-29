import { useEffect, useState } from 'react';
import { Maximize, Smartphone } from 'lucide-react';
import { enterFullscreenAndLandscape } from '../game/fullscreen';

/**
 * Full-screen horror-styled prompt requiring narrow portrait phones to rotate
 * into landscape orientation so the game runs identically to desktop.
 */
export function RotateToLandscapeOverlay() {
  const [needsRotate, setNeedsRotate] = useState(false);

  useEffect(() => {
    const check = () => {
      const portrait = window.innerHeight > window.innerWidth;
      const mobileWidth = window.innerWidth < 900;
      setNeedsRotate(portrait && mobileWidth);
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  if (!needsRotate) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Gira tu celular en horizontal"
      className="fixed inset-0 z-[999] bg-black flex flex-col items-center justify-center text-white text-center px-8 select-none"
    >
      <div className="mb-7 flex items-center justify-center">
        <div className="p-5 rounded-2xl border-2 border-white/25 bg-[#121518] shadow-[0_0_40px_rgba(255,255,255,0.08)]">
          <Smartphone
            className="w-16 h-16 text-amber-200 animate-rotate-phone"
            aria-hidden="true"
          />
        </div>
      </div>

      <h2 className="font-display text-4xl font-bold tracking-wider uppercase drop-shadow">
        Gira tu celular
      </h2>
      <p className="font-mono text-sm text-neutral-300 mt-3 max-w-xs leading-relaxed">
        Este juego solo funciona en modo <strong className="text-white">horizontal</strong> y a pantalla completa.
      </p>

      <button
        type="button"
        onClick={() => {
          void enterFullscreenAndLandscape();
        }}
        className="push-btn-3d relative mt-8 px-7 py-3.5 bg-gradient-to-b from-white to-neutral-300 text-black font-crt text-2xl tracking-wider border border-white flex items-center gap-2.5 cursor-pointer touch-manipulation"
      >
        <Maximize className="w-5 h-5" aria-hidden="true" />
        <span>Pantalla completa</span>
      </button>

      <div aria-hidden="true" className="crt-scanlines fixed inset-0 pointer-events-none" />
    </div>
  );
}
