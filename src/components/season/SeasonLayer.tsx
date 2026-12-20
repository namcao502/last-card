import { useEffect, useRef } from 'react';
import { useTheme } from 'next-themes';
import { drawParticle } from '@/lib/season/drawParticle';
import { createParticles, seasonStyles, stepParticles, windAt, type Particle, type ParticleStyle } from '@/lib/season/particles';
import type { Season } from '@/lib/season/season';
import { useSeason } from '@/lib/season/setting';

const MAX_FRAME_SECONDS = 0.1; // a hidden tab does not make the particles jump
const LIGHT_DENSITY = 0.4;
const NARROW_PX = 640;

interface Layer { readonly style: ParticleStyle; readonly particles: readonly Particle[] }

function Particles({ season, dark, contained }: { season: Season; dark: boolean; contained: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d') ?? null;
    if (!canvas || !context) return undefined;
    const styles = seasonStyles(season, dark);
    let width = 0;
    let height = 0;
    let layers: readonly Layer[] = [];
    const start = performance.now();
    let last = start;
    let frame = 0;

    const resize = () => {
      const ratio = window.devicePixelRatio || 1;
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const density = contained || width < NARROW_PX ? LIGHT_DENSITY : 1;
      layers = styles.map((style) => ({ style, particles: createParticles(style, width, height, density) }));
    };

    const tick = (now: number) => {
      const seconds = Math.min((now - last) / 1000, MAX_FRAME_SECONDS);
      last = now;
      const wind = windAt((now - start) / 1000);
      layers = layers.map((l) => ({ style: l.style, particles: stepParticles(l.particles, l.style, width, height, seconds, Math.random, wind) }));
      context.clearRect(0, 0, width, height);
      for (const l of layers) {
        const speed = l.style.speed[0] === 0 ? 1 : l.style.speed[0];
        const slant = (l.style.drift ?? 0) / speed;
        for (const p of l.particles) drawParticle(context, l.style.shape, p, slant);
      }
      frame = requestAnimationFrame(tick);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); };
  }, [season, dark, contained]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="season-canvas"
      className={`pointer-events-none h-full w-full ${contained ? 'absolute inset-0' : 'fixed inset-0 z-20'}`}
    />
  );
}

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Seasonal particles. `contained` fills the positioned parent (the table stage) instead of the viewport. */
export function SeasonLayer({ contained = false }: { contained?: boolean }) {
  const { season } = useSeason();
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === 'dark';
  if (season === null || prefersReducedMotion() || seasonStyles(season, dark).length === 0) return null;
  return <Particles key={season} season={season} dark={dark} contained={contained} />;
}
