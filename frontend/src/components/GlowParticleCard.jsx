import { useEffect, useMemo, useRef } from 'react';
import { cn, hexToRgb } from '../lib/utils';
import { useTrafficSignalStore, SIGNAL_META } from '../store/useTrafficSignalStore';

const MARGIN = 72; // how far the particle halo extends beyond the card (px)

function ParticleField({ colorRef, count, margin }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let w = 0;
    let h = 0;
    let raf = 0;
    let visible = true;
    let particles = [];
    let t = 0;
    let last = performance.now();

    const spawn = (initial) => ({
      x: Math.random() * w,
      y: initial ? Math.random() * h : h + 8,
      r: 0.6 + Math.random() * 1.3,
      vx: (Math.random() - 0.5) * 5,
      vy: -(4 + Math.random() * 9),
      ph: Math.random() * Math.PI * 2,
      sp: 0.4 + Math.random() * 1.1,
      a: 0.25 + Math.random() * 0.55,
      white: Math.random() < 0.55,
    });

    const draw = (dt) => {
      ctx.clearRect(0, 0, w, h);
      const [r, g, b] = colorRef.current;
      for (const p of particles) {
        p.x += (p.vx + Math.sin(t * p.sp + p.ph) * 5) * dt;
        p.y += p.vy * dt;
        if (p.y < -8) Object.assign(p, spawn(false));
        if (p.x < -4) p.x = w + 4;
        if (p.x > w + 4) p.x = -4;

        // brighter near the card perimeter, fading out into the halo
        const dx = Math.max(margin - p.x, 0, p.x - (w - margin));
        const dy = Math.max(margin - p.y, 0, p.y - (h - margin));
        const fall = Math.exp(-Math.hypot(dx, dy) / (margin * 0.8));
        const twinkle = 0.55 + 0.45 * Math.sin(t * p.sp * 2 + p.ph);
        const alpha = p.a * fall * twinkle;
        if (alpha < 0.02) continue;

        ctx.fillStyle = p.white ? `rgba(255,255,255,${alpha})` : `rgba(${r},${g},${b},${alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(clampCount((count * (w * h)) / (900 * 600)));
      particles = Array.from({ length: n }, () => spawn(true));
      if (reduced) draw(0);
    };

    const clampCount = (n) => Math.min(150, Math.max(28, n));

    const frame = (now) => {
      if (!visible) {
        raf = 0;
        return;
      }
      raf = requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      t += dt;
      draw(dt);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const io = new IntersectionObserver(
      (entries) => {
        visible = entries[0].isIntersecting;
        if (visible && !raf && !reduced) {
          last = performance.now();
          raf = requestAnimationFrame(frame);
        }
      },
      { threshold: 0 }
    );
    io.observe(canvas);

    if (!reduced) raf = requestAnimationFrame(frame);

    return () => {
      visible = false;
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, [colorRef, count, margin]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute"
      style={{
        left: -margin,
        top: -margin,
        width: `calc(100% + ${margin * 2}px)`,
        height: `calc(100% + ${margin * 2}px)`,
      }}
    />
  );
}

/**
 * Dark glass panel with a 1px gradient border, inner top highlight, a soft
 * ambient bloom and a drifting-particle halo.
 *
 * glow: hex colour string, or 'signal' to follow the active traffic signal.
 */
export default function GlowParticleCard({
  children,
  className,
  innerClassName,
  glow = 'signal',
  intensity = 1,
  particles = 64,
  radius = 28,
}) {
  const signal = useTrafficSignalStore((s) => s.activeSignal);
  const hex = glow === 'signal' ? SIGNAL_META[signal].hex : glow;
  const rgb = useMemo(() => hexToRgb(hex), [hex]);
  const colorRef = useRef(rgb);

  useEffect(() => {
    colorRef.current = rgb;
  }, [rgb]);

  const glowStyle = { backgroundColor: hex, transition: 'background-color 900ms ease' };

  return (
    <div className={cn('relative isolate', className)}>
      {/* ambient bloom */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10" style={{ opacity: intensity }}>
        <div
          className="absolute left-1/2 top-full h-44 w-[72%] -translate-x-1/2 -translate-y-1/2 rounded-[100%] opacity-50 blur-[80px]"
          style={glowStyle}
        />
        <div
          className="absolute -inset-3 opacity-[0.16] blur-3xl"
          style={{ ...glowStyle, borderRadius: radius + 8 }}
        />
        <div
          className="absolute left-1/2 top-0 h-24 w-[46%] -translate-x-1/2 -translate-y-1/2 rounded-[100%] opacity-25 blur-[60px]"
          style={glowStyle}
        />
      </div>

      {/* particle halo (behind the card) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <ParticleField colorRef={colorRef} count={particles} margin={MARGIN} />
      </div>

      {/* 1px gradient border */}
      <div
        className="relative p-px"
        style={{
          borderRadius: radius,
          background:
            'linear-gradient(180deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.07) 38%, rgba(255,255,255,0.04) 70%, rgba(255,255,255,0.09) 100%)',
        }}
      >
        <div
          className={cn(
            'relative overflow-hidden bg-[rgba(18,19,24,0.75)] shadow-[inset_0_1px_0_rgba(255,255,255,0.07)] backdrop-blur-xl',
            innerClassName
          )}
          style={{ borderRadius: radius - 1 }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent"
          />
          {children}
        </div>
      </div>
    </div>
  );
}
