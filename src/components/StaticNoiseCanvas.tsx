import { useEffect, useRef } from 'react';

interface StaticNoiseCanvasProps {
  opacity?: number;
  intensity?: number;
  showBars?: boolean;
  className?: string;
}

/**
 * Low-overhead analog CRT static noise renderer using a downscaled offscreen buffer.
 */
export function StaticNoiseCanvas({
  opacity = 0.2,
  intensity = 1,
  showBars = true,
  className = '',
}: StaticNoiseCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const configRef = useRef({ intensity, showBars });
  configRef.current = { intensity, showBars };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 384;
    const h = 216;
    canvas.width = w;
    canvas.height = h;
    const imgData = ctx.createImageData(w, h);
    const buf = imgData.data;

    let raf = 0;
    let lastTick = 0;

    const render = (now: number) => {
      if (now - lastTick >= 55) {
        lastTick = now;
        const { intensity: curIntensity, showBars: curShowBars } = configRef.current;
        for (let i = 0; i < buf.length; i += 4) {
          const v = Math.floor(Math.random() * 255 * curIntensity);
          buf[i] = v;
          buf[i + 1] = v;
          buf[i + 2] = v;
          buf[i + 3] = Math.random() > 0.35 ? 190 : 75;
        }
        ctx.putImageData(imgData, 0, 0);

        // Occasional subtle horizontal VHS tracking tear line
        if (curShowBars && Math.random() < 0.18) {
          const y = Math.floor(Math.random() * h);
          const barH = 1 + Math.floor(Math.random() * 3);
          ctx.fillStyle = `rgba(255,255,255,${0.2 + Math.random() * 0.35})`;
          ctx.fillRect(0, y, w, barH);
        }
      }
      raf = window.requestAnimationFrame(render);
    };

    raf = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 w-full h-full object-cover ${className}`}
      style={{ opacity }}
    />
  );
}
