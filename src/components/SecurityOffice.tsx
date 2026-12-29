import { useCallback, useEffect, useRef, useState } from 'react';
import { Lightbulb, Lock, LockOpen } from 'lucide-react';
import { GAME_ASSETS } from '../game/assets';
import { LocationId } from '../game/types';
import { AnimatronicFigure } from './AnimatronicFigure';

interface SecurityOfficeProps {
  leftDoorClosed: boolean;
  rightDoorClosed: boolean;
  leftLightOn: boolean;
  rightLightOn: boolean;
  leftButtonJammed: boolean;
  rightButtonJammed: boolean;
  pipLoc: LocationId;
  margaLoc: LocationId;
  brunoLoc: LocationId;
  goldenInOffice: boolean;
  powerOut: boolean;
  powerOutEyesVisible: boolean;
  panDisabled: boolean;
  roccoSprinting?: boolean;
  onToggleLeftDoor: () => void;
  onToggleRightDoor: () => void;
  onToggleLeftLight: () => void;
  onToggleRightLight: () => void;
  onNoseHonk: () => void;
  onPanChange?: (panX: number) => void;
}

const DUST_MOTES = [
  { left: '42%', top: '62%', delay: '0s', size: '3px' },
  { left: '45%', top: '54%', delay: '2.1s', size: '2px' },
  { left: '48%', top: '66%', delay: '4.4s', size: '2.5px' },
  { left: '40%', top: '50%', delay: '6.2s', size: '2px' },
  { left: '51%', top: '58%', delay: '3.3s', size: '3px' },
  { left: '46%', top: '46%', delay: '1.2s', size: '2px' },
];

/** Heavy bolted steel corner screws rendered inside each industrial control panel */
function PanelScrews() {
  return (
    <>
      <span aria-hidden="true" className="absolute top-1.5 left-1.5 w-1.5 h-1.5 rounded-full bg-neutral-500 shadow-[inset_0_1px_1px_rgba(0,0,0,0.9)]" />
      <span aria-hidden="true" className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-neutral-500 shadow-[inset_0_1px_1px_rgba(0,0,0,0.9)]" />
      <span aria-hidden="true" className="absolute bottom-1.5 left-1.5 w-1.5 h-1.5 rounded-full bg-neutral-500 shadow-[inset_0_1px_1px_rgba(0,0,0,0.9)]" />
      <span aria-hidden="true" className="absolute bottom-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-neutral-500 shadow-[inset_0_1px_1px_rgba(0,0,0,0.9)]" />
    </>
  );
}

interface SwitchPanelProps {
  side: 'left' | 'right';
  doorClosed: boolean;
  lightOn: boolean;
  jammed: boolean;
  doorKey: string;
  lightKey: string;
  onToggleDoor: () => void;
  onToggleLight: () => void;
}

function IndustrialSwitchPanel({
  side,
  doorClosed,
  lightOn,
  jammed,
  doorKey,
  lightKey,
  onToggleDoor,
  onToggleLight,
}: SwitchPanelProps) {
  const isLeft = side === 'left';
  // Mounted flush on the angled concrete pillars between each window and doorway
  const posStyle: React.CSSProperties = isLeft
    ? {
        top: '36%',
        left: '5.8%',
        transform: 'perspective(460px) rotateY(42deg) skewY(-2.5deg)',
        transformOrigin: 'left center',
      }
    : {
        top: '36%',
        right: '5.4%',
        transform: 'perspective(460px) rotateY(-42deg) skewY(2.5deg)',
        transformOrigin: 'right center',
      };

  return (
    <div
      className="absolute z-20 will-change-transform"
      style={posStyle}
    >
      {/* Vertical steel conduit pipe rising up along the wall */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-2 h-28 bg-gradient-to-r from-[#181b1d] via-[#4a5258] to-[#111315] opacity-80"
      />

      {/* Real cast shadow projected onto the angled wall behind the metal box */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 rounded-md bg-black/75 blur-[6px] -z-10 ${
          isLeft ? 'translate-x-2 translate-y-2' : '-translate-x-2 translate-y-2'
        }`}
      />

      {/* Wall light bleed behind the active illuminated buttons */}
      {!jammed && (doorClosed || lightOn) && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-8 rounded-full blur-2xl -z-10 opacity-50"
          style={{
            background: lightOn
              ? 'radial-gradient(circle, rgba(205,228,255,0.6), transparent 70%)'
              : 'radial-gradient(circle, rgba(40,210,95,0.5), transparent 70%)',
          }}
        />
      )}

      {/* Extruded 3D metal chassis side thickness facing toward the player */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute top-[2px] bottom-[-2px] w-3 bg-gradient-to-b from-[#2b3035] via-[#171a1d] to-[#0a0c0e] border-y border-black/80 ${
          isLeft ? '-right-2.5 skew-y-[26deg]' : '-left-2.5 -skew-y-[26deg]'
        }`}
      />

      {/* Main bolted cast-iron switch box face */}
      <div className="control-box-metal relative flex flex-col gap-2 p-2 sm:p-2.5 rounded-md">
        <PanelScrews />

        {/* Engraved top metal plate */}
        <div className="text-center font-mono text-[9px] tracking-[0.18em] text-neutral-400 border-b border-white/10 pb-1">
          {isLeft ? 'OESTE' : 'ESTE'}
        </div>

        {/* 3D Illuminated DOOR Push Button */}
        <button
          type="button"
          onClick={onToggleDoor}
          aria-pressed={doorClosed}
          className={`push-btn-3d relative w-12 h-14 sm:w-[60px] sm:h-[66px] flex flex-col items-center justify-center gap-0.5 cursor-pointer border-2 focus-visible:outline-2 focus-visible:outline-white ${
            jammed
              ? 'bg-gradient-to-b from-[#3d2626] to-[#1e1212] border-[#663636] text-red-400/60 cursor-not-allowed animate-jammed-flicker'
              : doorClosed
                ? 'bg-gradient-to-b from-[#34d161] via-[#1ea846] to-[#0f6b2a] border-[#a8ffc1] text-white shadow-[0_0_24px_rgba(38,209,90,0.75)]'
                : 'bg-gradient-to-b from-[#df3838] via-[#b51d1d] to-[#6e0e0e] border-[#ff9999] text-white shadow-[0_0_18px_rgba(220,40,40,0.65)] hover:brightness-110'
          }`}
        >
          {doorClosed ? (
            <Lock className="w-4 h-4 drop-shadow" aria-hidden="true" />
          ) : (
            <LockOpen className="w-4 h-4 drop-shadow" aria-hidden="true" />
          )}
          <span className="font-display font-bold text-[10px] sm:text-[11px] tracking-wider leading-none">
            PUERTA
          </span>
          <span className="font-mono text-[7.5px] sm:text-[8.5px] leading-none opacity-90">
            {jammed ? 'TRABADA' : doorClosed ? 'CERRADA' : 'ABIERTA'}
          </span>
          <span className="hidden sm:inline [@media(pointer:coarse)]:hidden absolute -bottom-2 right-1 text-[8px] font-mono bg-black/90 border border-white/25 px-1 text-neutral-300 leading-tight">
            {doorKey}
          </span>
        </button>

        {/* 3D Illuminated LIGHT Push Button */}
        <button
          type="button"
          onClick={onToggleLight}
          aria-pressed={lightOn}
          className={`push-btn-3d relative w-12 h-14 sm:w-[60px] sm:h-[66px] flex flex-col items-center justify-center gap-0.5 cursor-pointer border-2 focus-visible:outline-2 focus-visible:outline-white mt-0.5 ${
            jammed
              ? 'bg-gradient-to-b from-[#3d2626] to-[#1e1212] border-[#663636] text-red-400/60 cursor-not-allowed animate-jammed-flicker'
              : lightOn
                ? 'bg-gradient-to-b from-[#ffffff] via-[#d7e8ff] to-[#8cb5f0] border-white text-[#0d1c33] shadow-[0_0_26px_rgba(215,232,255,0.9)]'
                : 'bg-gradient-to-b from-[#67737e] via-[#454f59] to-[#282e34] border-[#9aa7b3] text-neutral-100 hover:brightness-115'
          }`}
        >
          <Lightbulb className="w-4 h-4 drop-shadow" aria-hidden="true" />
          <span className="font-display font-bold text-[10px] sm:text-[11px] tracking-wider leading-none">
            LUZ
          </span>
          <span className="font-mono text-[7.5px] sm:text-[8.5px] leading-none opacity-90">
            {jammed ? 'ERROR' : lightOn ? 'ON' : 'OFF'}
          </span>
          <span className="hidden sm:inline [@media(pointer:coarse)]:hidden absolute -bottom-2 right-1 text-[8px] font-mono bg-black/90 border border-white/25 px-1 text-neutral-300 leading-tight">
            {lightKey}
          </span>
        </button>
      </div>
    </div>
  );
}

/**
 * Corrugated armored blast door rendered as a pixel-exact perspective SVG.
 * Every rib, cross-beam, rivet, and hazard stripe interpolates directly between
 * the exact left/right doorway frame corners so there are ZERO gaps at any angle.
 */
function BlastDoor({ closed, side }: { closed: boolean; side: 'left' | 'right' }) {
  const isLeft = side === 'left';

  // Normalized 0..100 coordinates matching the exact outer clip-path trapezoid corners:
  // Left clipPath:  polygon(0.5% 0%, 99% 9.2%, 97% 84%, 3.5% 100%)
  // Right clipPath: polygon(1.5% 9.4%, 99.5% 0%, 96.5% 100%, 3% 84%)
  const tl = isLeft ? { x: 0.5, y: 0 } : { x: 1.5, y: 9.4 };
  const tr = isLeft ? { x: 99, y: 9.2 } : { x: 99.5, y: 0 };
  const br = isLeft ? { x: 97, y: 84 } : { x: 96.5, y: 100 };
  const bl = isLeft ? { x: 3.5, y: 100 } : { x: 3, y: 84 };

  const pt = (u: number, v: number) => {
    // Bilinear interpolation across the exact 4 doorway corners (u: left->right, v: top->bottom)
    const lx = tl.x + (bl.x - tl.x) * v;
    const ly = tl.y + (bl.y - tl.y) * v;
    const rx = tr.x + (br.x - tr.x) * v;
    const ry = tr.y + (br.y - tr.y) * v;
    return {
      x: lx + (rx - lx) * u,
      y: ly + (ry - ly) * u,
    };
  };

  const quad = (u0: number, v0: number, u1: number, v1: number) => {
    const a = pt(u0, v0);
    const b = pt(u1, v0);
    const c = pt(u1, v1);
    const d = pt(u0, v1);
    return `${a.x.toFixed(2)},${a.y.toFixed(2)} ${b.x.toFixed(2)},${b.y.toFixed(2)} ${c.x.toFixed(2)},${c.y.toFixed(2)} ${d.x.toFixed(2)},${d.y.toFixed(2)}`;
  };

  const slatCount = 20;
  const rivetCount = 5;
  const stripeCount = 8;

  return (
    <div
      className="absolute inset-0 transition-transform duration-[190ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
      style={{
        transform: closed ? 'translateY(0%)' : 'translateY(-102%)',
      }}
    >
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="w-full h-full block drop-shadow-[0_10px_20px_rgba(0,0,0,0.9)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`doorMetal-${side}`} x1="0%" y1="0%" x2={isLeft ? '100%' : '0%'} y2="0%">
            <stop offset="0%" stopColor={isLeft ? '#535b62' : '#24292d'} />
            <stop offset="50%" stopColor="#3c4348" />
            <stop offset="100%" stopColor={isLeft ? '#23282c' : '#535b62'} />
          </linearGradient>
          <linearGradient id={`doorShade-${side}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#000000" stopOpacity="0.62" />
            <stop offset="28%" stopColor="#000000" stopOpacity="0.1" />
            <stop offset="72%" stopColor="#000000" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.68" />
          </linearGradient>
          <linearGradient id={`beamMetal-${side}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#1d2124" />
            <stop offset="35%" stopColor="#5c656e" />
            <stop offset="75%" stopColor="#31373d" />
            <stop offset="100%" stopColor="#121417" />
          </linearGradient>
        </defs>

        {/* Full base armored plate sealing 100% of the trapezoid frame */}
        <polygon points={quad(0, 0, 1, 1)} fill={`url(#doorMetal-${side})`} />

        {/* Corrugated horizontal steel slats matched to the exact perspective slope */}
        {Array.from({ length: slatCount }).map((_, i) => {
          const vTop = i / slatCount;
          const vMid = (i + 0.45) / slatCount;
          const vBot = (i + 1) / slatCount;
          return (
            <g key={i}>
              <polygon
                points={quad(0, vTop, 1, vMid)}
                fill="rgba(255,255,255,0.06)"
              />
              <polygon
                points={quad(0, vBot - 0.008, 1, vBot)}
                fill="rgba(0,0,0,0.62)"
              />
            </g>
          );
        })}

        {/* Heavy bolted cross-beam sloping cleanly edge-to-edge */}
        <polygon points={quad(0, 0.42, 1, 0.485)} fill={`url(#beamMetal-${side})`} />
        {Array.from({ length: rivetCount }).map((_, i) => {
          // Slight perspective spacing across beam
          const raw = (i + 0.5) / rivetCount;
          const u = isLeft ? Math.pow(raw, 0.88) : 1 - Math.pow(1 - raw, 0.88);
          const p = pt(u, 0.453);
          const rX = isLeft ? 2.1 - u * 0.6 : 1.5 + u * 0.6;
          return (
            <g key={i}>
              <ellipse cx={p.x} cy={p.y} rx={rX} ry="1.05" fill="#181b1e" />
              <ellipse cx={p.x - 0.25} cy={p.y - 0.25} rx={rX * 0.55} ry="0.55" fill="#8b959e" opacity="0.7" />
            </g>
          );
        })}

        {/* Bottom warning bumper & angled hazard stripes */}
        <polygon points={quad(0, 0.915, 1, 0.975)} fill="#151719" />
        {Array.from({ length: stripeCount }).map((_, i) => {
          const u0 = i / stripeCount;
          const u1 = u0 + 0.55 / stripeCount;
          const a = pt(u0, 0.922);
          const b = pt(Math.min(1, u1), 0.922);
          const c = pt(Math.min(1, u1 - 0.03), 0.97);
          const d = pt(Math.max(0, u0 - 0.03), 0.97);
          return (
            <polygon
              key={i}
              points={`${a.x.toFixed(2)},${a.y.toFixed(2)} ${b.x.toFixed(2)},${b.y.toFixed(2)} ${c.x.toFixed(2)},${c.y.toFixed(2)} ${d.x.toFixed(2)},${d.y.toFixed(2)}`}
              fill="#d49d17"
              opacity="0.9"
            />
          );
        })}
        {/* Rubber bottom floor seal */}
        <polygon points={quad(0, 0.975, 1, 1)} fill="#090a0c" />

        {/* Left & right vertical steel hydraulic guide rails */}
        <polygon points={quad(0, 0, 0.045, 1)} fill="rgba(0,0,0,0.68)" />
        <polygon points={quad(0.955, 0, 1, 1)} fill="rgba(0,0,0,0.68)" />
        <polygon points={quad(0.045, 0, 0.06, 1)} fill="rgba(255,255,255,0.12)" />
        <polygon points={quad(0.94, 0, 0.955, 1)} fill="rgba(255,255,255,0.1)" />

        {/* Ceiling & floor ambient shading matching room light */}
        <polygon points={quad(0, 0, 1, 1)} fill={`url(#doorShade-${side})`} />
      </svg>
    </div>
  );
}

export function SecurityOffice({
  leftDoorClosed,
  rightDoorClosed,
  leftLightOn,
  rightLightOn,
  leftButtonJammed,
  rightButtonJammed,
  pipLoc,
  margaLoc,
  brunoLoc,
  goldenInOffice,
  powerOut,
  powerOutEyesVisible,
  panDisabled,
  roccoSprinting = false,
  onToggleLeftDoor,
  onToggleRightDoor,
  onToggleLeftLight,
  onToggleRightLight,
  onNoseHonk,
  onPanChange,
}: SecurityOfficeProps) {
  const [panX, setPanX] = useState(0.5); // 0 = full left, 1 = full right
  const targetPanRef = useRef(0.5);
  const currentPanRef = useRef(0.5);
  const lastReportedPanRef = useRef(0.5);
  const onPanChangeRef = useRef(onPanChange);
  onPanChangeRef.current = onPanChange;
  const [honkFlash, setHonkFlash] = useState(false);
  const [impactShake, setImpactShake] = useState(false);

  const prevLeftDoor = useRef(leftDoorClosed);
  const prevRightDoor = useRef(rightDoorClosed);

  // Trigger micro impact shake when a steel blast door slams down!
  useEffect(() => {
    if (
      (leftDoorClosed && !prevLeftDoor.current) ||
      (rightDoorClosed && !prevRightDoor.current)
    ) {
      setImpactShake(true);
      const t = window.setTimeout(() => setImpactShake(false), 230);
      prevLeftDoor.current = leftDoorClosed;
      prevRightDoor.current = rightDoorClosed;
      return () => window.clearTimeout(t);
    }
    prevLeftDoor.current = leftDoorClosed;
    prevRightDoor.current = rightDoorClosed;
  }, [leftDoorClosed, rightDoorClosed]);

  // Smooth RAF camera panning mimicking FNaF 1 mouse-edge look & responsive touch drag
  useEffect(() => {
    let raf = 0;
    const step = () => {
      const diff = targetPanRef.current - currentPanRef.current;
      if (Math.abs(diff) > 0.0005) {
        currentPanRef.current += diff * 0.14;
        setPanX(currentPanRef.current);
        if (
          onPanChangeRef.current &&
          Math.abs(currentPanRef.current - lastReportedPanRef.current) >= 0.18
        ) {
          lastReportedPanRef.current = currentPanRef.current;
          onPanChangeRef.current(currentPanRef.current);
        }
      }
      raf = window.requestAnimationFrame(step);
    };
    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (panDisabled) return;
      if (typeof window !== 'undefined' && !window.matchMedia('(hover: hover)').matches) {
        return;
      }
      const ratio = e.clientX / Math.max(1, window.innerWidth);
      if (ratio < 0.34) {
        targetPanRef.current = Math.max(0, (ratio / 0.34) * 0.25);
      } else if (ratio > 0.66) {
        targetPanRef.current = Math.min(1, 0.75 + ((ratio - 0.66) / 0.34) * 0.25);
      } else {
        targetPanRef.current = 0.25 + ((ratio - 0.34) / 0.32) * 0.5;
      }
    },
    [panDisabled],
  );

  // Touch drag panning for phones & tablets
  const touchStartXRef = useRef<number | null>(null);
  const touchStartPanRef = useRef(0.5);

  const handleTouchStart = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (panDisabled || e.touches.length === 0) return;
      const target = e.target as HTMLElement | null;
      if (target && target.closest('button')) return;
      touchStartXRef.current = e.touches[0].clientX;
      touchStartPanRef.current = currentPanRef.current;
    },
    [panDisabled],
  );

  const handleTouchMove = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (panDisabled || touchStartXRef.current === null || e.touches.length === 0) return;
      const dx = e.touches[0].clientX - touchStartXRef.current;
      const dragRange = Math.max(220, window.innerWidth * 0.72);
      const next = Math.min(1, Math.max(0, touchStartPanRef.current - dx / dragRange));
      targetPanRef.current = next;
    },
    [panDisabled],
  );

  const handleTouchEnd = useCallback(() => {
    touchStartXRef.current = null;
  }, []);

  const honkTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (honkTimerRef.current !== null) {
        window.clearTimeout(honkTimerRef.current);
      }
    };
  }, []);

  const handleNoseClick = () => {
    onNoseHonk();
    setHonkFlash(true);
    if (honkTimerRef.current !== null) {
      window.clearTimeout(honkTimerRef.current);
    }
    honkTimerRef.current = window.setTimeout(() => {
      setHonkFlash(false);
      honkTimerRef.current = null;
    }, 220);
  };

  const stageRef = useRef<HTMLDivElement | null>(null);
  const [maxPanPx, setMaxPanPx] = useState(0);

  // Measure overflow width with ResizeObserver & orientationchange so panoramic panning never reveals black borders
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    let orientTimer: number | null = null;
    const updateBounds = () => {
      const stageW = el.getBoundingClientRect().width;
      setMaxPanPx(Math.max(0, stageW - window.innerWidth));
    };
    const onOrient = () => {
      updateBounds();
      if (orientTimer !== null) window.clearTimeout(orientTimer);
      orientTimer = window.setTimeout(updateBounds, 180);
    };
    updateBounds();
    const ro = new ResizeObserver(updateBounds);
    ro.observe(el);
    window.addEventListener('resize', updateBounds);
    window.addEventListener('orientationchange', onOrient);
    return () => {
      if (orientTimer !== null) window.clearTimeout(orientTimer);
      ro.disconnect();
      window.removeEventListener('resize', updateBounds);
      window.removeEventListener('orientationchange', onOrient);
    };
  }, []);

  const pipAtLeft = pipLoc === 'LEFT_DOOR';
  const margaAtRight = margaLoc === 'RIGHT_DOOR';
  const brunoAtRight = brunoLoc === 'RIGHT_DOOR';

  return (
    <div
      className={`relative w-full h-full overflow-hidden bg-black select-none touch-none ${
        impactShake ? 'animate-door-impact' : roccoSprinting && !powerOut ? 'animate-rocco-cam-shake' : ''
      }`}
      onMouseMove={handleMouseMove}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
    >
      {/* Subtle touch/hover edge look zones */}
      {!panDisabled && (
        <>
          <button
            type="button"
            aria-label="Mirar a la izquierda"
            onClick={() => {
              targetPanRef.current = 0;
            }}
            onMouseEnter={() => {
              if (window.matchMedia('(hover: hover)').matches) {
                targetPanRef.current = 0;
              }
            }}
            className="fixed left-0 top-[26%] bottom-[92px] sm:top-1/4 sm:bottom-24 w-12 sm:w-14 z-20 opacity-55 sm:opacity-20 hover:opacity-75 active:opacity-95 focus-visible:opacity-90 transition-opacity flex items-center justify-center bg-gradient-to-r from-black/75 to-transparent cursor-pointer touch-manipulation"
          >
            <span className="text-white font-mono text-3xl drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">&lsaquo;</span>
          </button>
          <button
            type="button"
            aria-label="Mirar a la derecha"
            onClick={() => {
              targetPanRef.current = 1;
            }}
            onMouseEnter={() => {
              if (window.matchMedia('(hover: hover)').matches) {
                targetPanRef.current = 1;
              }
            }}
            className="fixed right-0 top-[26%] bottom-[92px] sm:top-1/4 sm:bottom-24 w-12 sm:w-14 z-20 opacity-55 sm:opacity-20 hover:opacity-75 active:opacity-95 focus-visible:opacity-90 transition-opacity flex items-center justify-center bg-gradient-to-l from-black/75 to-transparent cursor-pointer touch-manipulation"
          >
            <span className="text-white font-mono text-3xl drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">&rsaquo;</span>
          </button>
        </>
      )}

      {/* Pixel-locked 16:9 Panoramic Office Stage (guarantees doors/panels stay flush at all resolutions) */}
      <div
        ref={stageRef}
        className="absolute top-1/2 left-0 will-change-transform"
        style={{
          width: 'max(126vw, calc(100dvh * 16 / 9))',
          aspectRatio: '16 / 9',
          minHeight: '100dvh',
          transform: `translate3d(${-(panX * maxPanPx)}px, -50%, 0)`,
        }}
      >
        {/* Base photorealistic office render (swaps directly to 3D slumped Golden Bruno — zero cutout box!) */}
        <img
          src={
            goldenInOffice && !powerOut
              ? GAME_ASSETS.sceneOfficeGoldenBruno
              : GAME_ASSETS.officeMain
          }
          alt={
            goldenInOffice && !powerOut
              ? 'Oficina de seguridad con Bruno Dorado desplomado frente al escritorio'
              : 'Oficina de seguridad del Palacio de Bruno'
          }
          decoding="sync"
          loading="eager"
          referrerPolicy="no-referrer"
          draggable={false}
          className={`w-full h-full object-fill transition-[filter] duration-300 ${
            powerOut
              ? 'brightness-[0.06] contrast-150 saturate-0'
              : goldenInOffice
                ? 'brightness-[0.94] contrast-[1.24] saturate-[0.9]'
                : 'brightness-[0.9] contrast-[1.14]'
          }`}
        />

        {/* Subtle warm ambient desk-lamp glow + ceiling shadow vignette */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: powerOut
              ? 'radial-gradient(ellipse at 18% 48%, rgba(255,210,140,0.03), rgba(0,0,0,0.96) 58%)'
              : 'radial-gradient(ellipse at 47% 44%, rgba(255,205,130,0.08) 0%, transparent 38%, rgba(0,0,0,0.68) 100%)',
          }}
        />

        {/* Floating warm dust motes near desk lamp */}
        {!powerOut &&
          DUST_MOTES.map((m, idx) => (
            <span
              key={idx}
              aria-hidden="true"
              className="absolute rounded-full bg-amber-100/70 blur-[0.5px] pointer-events-none animate-dust"
              style={{
                left: m.left,
                top: m.top,
                width: m.size,
                height: m.size,
                animationDelay: m.delay,
              }}
            />
          ))}

        {/* Live subtle CRT monitor glow flicker over center desk screens */}
        {!powerOut && (
          <>
            <div
              aria-hidden="true"
              className="absolute top-[55.5%] left-[41.2%] w-[5.8%] h-[8.5%] bg-slate-200/20 mix-blend-screen animate-light-flicker pointer-events-none rounded-[2px]"
            />
            <div
              aria-hidden="true"
              className="absolute top-[51.5%] left-[48.2%] w-[6.8%] h-[11%] bg-sky-200/15 mix-blend-screen animate-light-flicker pointer-events-none rounded-[2px]"
              style={{ animationDelay: '0.35s' }}
            />
            <div
              aria-hidden="true"
              className="absolute top-[55%] left-[56.8%] w-[5.2%] h-[8%] bg-emerald-300/20 mix-blend-screen animate-light-flicker pointer-events-none rounded-[2px]"
              style={{ animationDelay: '0.15s' }}
            />
          </>
        )}

        {/* ================= LEFT DOORWAY (EXACT TRAPEZOID PERSPECTIVE) ================= */}
        <div
          className="absolute overflow-hidden pointer-events-none"
          style={{
            top: '20.0%',
            left: '11.0%',
            width: '12.2%',
            height: '67.4%',
            clipPath: 'polygon(0.5% 0%, 99% 9.2%, 97% 84%, 3.5% 100%)',
            boxShadow: 'inset 0 0 42px rgba(0,0,0,0.96)',
          }}
        >
          {/* Fluorescent hall beam cone */}
          <div
            className={`absolute inset-0 transition-opacity duration-75 ${
              leftLightOn && !powerOut
                ? 'bg-[radial-gradient(ellipse_at_45%_20%,rgba(220,235,205,0.44),rgba(130,145,120,0.18)_55%,rgba(0,0,0,0.95)_100%)] animate-light-flicker'
                : 'bg-black/78'
            }`}
          />

          {/* Subtle urgent red flicker in the left hallway when Rocco is actively sprinting! */}
          {roccoSprinting && !powerOut && !leftDoorClosed && (
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_40%,rgba(220,38,38,0.42),rgba(120,0,0,0.18)_60%,transparent_90%)] animate-rocco-strobe pointer-events-none"
            />
          )}

          {/* Volumetric Pip el Coyote peering into the left doorway */}
          {leftLightOn && !powerOut && !leftDoorClosed && pipAtLeft && (
            <div className="absolute inset-0 flex items-end justify-center animate-light-flicker">
              <AnimatronicFigure
                id="pip"
                alt="Pip en el pasillo izquierdo"
                mood="doorLeft"
                depth="close"
                twitch
                eyeGlint
                className="w-[152%] h-[104%] translate-x-[6%]"
              />
            </div>
          )}

          {/* Power Outage: Bruno's haunting face glowing in Left Doorway */}
          {powerOut && powerOutEyesVisible && (
            <div className="absolute inset-0 flex items-center justify-center animate-power-out-glow">
              <AnimatronicFigure
                id="bruno"
                alt="Bruno en la oscuridad"
                mood="spotlight"
                eyeGlint
                showGroundShadow={false}
                className="w-[138%] h-[82%]"
              />
            </div>
          )}

          {/* Left Armored Steel Blast Door in matching 3D wall perspective */}
          <BlastDoor closed={leftDoorClosed} side="left" />
        </div>

        {/* Left Observation Window (angled trapezoid matching wall) */}
        <div
          className="absolute overflow-hidden pointer-events-none"
          style={{
            top: '28.0%',
            left: '0%',
            width: '6.4%',
            height: '30.0%',
            clipPath: 'polygon(0% 0%, 100% 7%, 100% 94%, 0% 100%)',
          }}
        >
          {leftLightOn && !powerOut && (
            <div className="w-full h-full bg-[#cbd5b8]/22 animate-light-flicker flex items-center justify-center">
              {pipAtLeft && (
                <AnimatronicFigure
                  id="pip"
                  alt="Sombra de Pip en la ventana izquierda"
                  mood="doorLeft"
                  eyeGlint
                  showGroundShadow={false}
                  className="w-[150%] h-[126%] translate-y-2"
                />
              )}
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-br from-white/10 via-transparent to-black/30 pointer-events-none" />
        </div>

        {/* ================= RIGHT DOORWAY (EXACT TRAPEZOID PERSPECTIVE) ================= */}
        <div
          className="absolute overflow-hidden pointer-events-none"
          style={{
            top: '20.0%',
            left: '77.2%',
            width: '12.6%',
            height: '67.6%',
            clipPath: 'polygon(1.5% 9.4%, 99.5% 0%, 96.5% 100%, 3% 84%)',
            boxShadow: 'inset 0 0 42px rgba(0,0,0,0.96)',
          }}
        >
          {/* Fluorescent hall beam cone */}
          <div
            className={`absolute inset-0 transition-opacity duration-75 ${
              rightLightOn && !powerOut
                ? 'bg-[radial-gradient(ellipse_at_55%_20%,rgba(242,226,192,0.44),rgba(145,130,105,0.18)_55%,rgba(0,0,0,0.95)_100%)] animate-light-flicker'
                : 'bg-black/78'
            }`}
          />

          {/* Volumetric Marga la Lechuza peering inside Right Door */}
          {rightLightOn && !powerOut && !rightDoorClosed && margaAtRight && (
            <div className="absolute inset-0 flex items-end justify-center animate-light-flicker">
              <AnimatronicFigure
                id="marga"
                alt="Marga en el pasillo derecho"
                mood="doorRight"
                depth="close"
                twitch
                eyeGlint
                className="w-[152%] h-[96%] -translate-x-[6%]"
              />
            </div>
          )}

          {/* Bruno looming if Right Light is hit while he waits */}
          {rightLightOn && !powerOut && !rightDoorClosed && brunoAtRight && !margaAtRight && (
            <div className="absolute inset-0 flex items-end justify-center animate-light-flicker">
              <AnimatronicFigure
                id="bruno"
                alt="Bruno en la puerta derecha"
                mood="doorRight"
                depth="close"
                twitch
                eyeGlint
                className="w-[140%] h-[96%]"
              />
            </div>
          )}

          {/* Right Armored Steel Blast Door in matching 3D wall perspective */}
          <BlastDoor closed={rightDoorClosed} side="right" />
        </div>

        {/* Right Observation Window (angled trapezoid matching wall) */}
        <div
          className="absolute overflow-hidden pointer-events-none"
          style={{
            top: '28.0%',
            right: '0%',
            width: '6.0%',
            height: '30.0%',
            clipPath: 'polygon(0% 7%, 100% 0%, 100% 100%, 0% 94%)',
          }}
        >
          {rightLightOn && !powerOut && (
            <div className="w-full h-full bg-[#dbd0b4]/22 animate-light-flicker flex items-center justify-center">
              {margaAtRight && (
                <AnimatronicFigure
                  id="marga"
                  alt="Marga mirando por la ventana derecha"
                  mood="doorRight"
                  eyeGlint
                  showGroundShadow={false}
                  className="w-[162%] h-[128%] translate-y-2"
                />
              )}
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-bl from-white/10 via-transparent to-black/30 pointer-events-none" />
        </div>

        {/* ================= 3D INDUSTRIAL SWITCH PANELS ================= */}
        {!powerOut && (
          <>
            <IndustrialSwitchPanel
              side="left"
              doorClosed={leftDoorClosed}
              lightOn={leftLightOn}
              jammed={leftButtonJammed}
              doorKey="A"
              lightKey="Z"
              onToggleDoor={onToggleLeftDoor}
              onToggleLight={onToggleLeftLight}
            />
            <IndustrialSwitchPanel
              side="right"
              doorClosed={rightDoorClosed}
              lightOn={rightLightOn}
              jammed={rightButtonJammed}
              doorKey="D"
              lightKey="C"
              onToggleDoor={onToggleRightDoor}
              onToggleLight={onToggleRightLight}
            />
          </>
        )}

        {/* Poster Nose Honk Easter Egg Hotspot */}
        <button
          type="button"
          onClick={handleNoseClick}
          aria-label="Tocar la nariz del póster"
          className={`absolute top-[28%] left-[47.2%] w-[5.5%] h-[9%] z-10 cursor-pointer rounded-full focus-visible:outline-1 focus-visible:outline-white/40 transition-transform ${
            honkFlash ? 'scale-125 bg-white/15' : 'bg-transparent'
          }`}
        />

        {/* Animated spinning desk fan blur */}
        {!powerOut && (
          <div
            aria-hidden="true"
            className="absolute top-[55.5%] left-[62.2%] w-[7%] aspect-square rounded-full pointer-events-none opacity-45"
          >
            <div className="w-full h-full animate-fan-spin rounded-full bg-[conic-gradient(from_0deg,transparent_0deg,rgba(10,12,14,0.85)_40deg,transparent_90deg,rgba(10,12,14,0.85)_130deg,transparent_180deg,rgba(10,12,14,0.85)_220deg,transparent_270deg,rgba(10,12,14,0.85)_310deg,transparent_360deg)]" />
          </div>
        )}

        {/* Subtle dark flicker over desk lamp when Golden Bruno appears */}
        {goldenInOffice && !powerOut && (
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none bg-black/25 animate-light-flicker"
          />
        )}
      </div>

      {/* Intense FNaF 1 style SOY YO subliminal hallucination flash (zero black box!) */}
      {goldenInOffice && !powerOut && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-30 pointer-events-none flex items-center justify-center animate-hallucination overflow-hidden"
        >
          <img
            src={GAME_ASSETS.jumpscareGoldenBruno}
            alt=""
            decoding="sync"
            loading="eager"
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-full h-full object-cover object-center opacity-75 mix-blend-screen"
            style={{
              filter: 'grayscale(0.75) contrast(2.2) brightness(0.9)',
            }}
          />
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/35">
            <span className="font-display text-7xl sm:text-[9.5rem] font-bold tracking-[0.24em] text-white/95 drop-shadow-[0_0_24px_rgba(255,255,255,0.75)] -rotate-1">
              SOY YO
            </span>
            <span className="font-crt text-3xl sm:text-5xl tracking-[0.35em] text-amber-200/80 drop-shadow-[0_2px_12px_rgba(0,0,0,0.95)] translate-x-6">
              SOY YO · SOY YO
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
