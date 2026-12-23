import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import SignalSwitcher from './SignalSwitcher';
import { VERT, FRAG } from '../lib/heroShader';
import { clamp } from '../lib/utils';
import {
  useTrafficSignalStore,
  SIGNAL_META,
  NEXT_SIGNAL,
  SIGNAL_HOLD,
} from '../store/useTrafficSignalStore';

// Timeline (seconds since mount)
const REVEAL_START = 0.7; // Phase 1 -> 2: light begins bleeding into the centre ribs
const REVEAL_DUR = 4.2; // Phase 2: mask expands outward across the ribs
const IGNITE_START = 2.6; // Phase 3: lenses ignite red -> amber -> green
const IGNITE_STEP = 0.8;
const LIVE_START = IGNITE_START + IGNITE_STEP * 2 + 1.4; // Phase 4: ambient loop

const norm = (rgb) => rgb.map((c) => c / 255);
const RGBN = {
  red: norm(SIGNAL_META.red.rgb),
  amber: norm(SIGNAL_META.amber.rgb),
  green: norm(SIGNAL_META.green.rgb),
};
const LAMP_INDEX = { red: 0, amber: 1, green: 2 };

function CssFallback() {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0"
      style={{
        backgroundColor: '#07080A',
        backgroundImage:
          'radial-gradient(40% 45% at 50% 48%, rgba(255,59,59,0.22), transparent 70%), repeating-linear-gradient(46deg, transparent 0 74px, rgba(120,140,200,0.18) 74px 76px)',
      }}
    />
  );
}

export default function HeroTrafficReveal() {
  const canvasRef = useRef(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const gl = canvas.getContext('webgl', {
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
    });
    if (!gl) {
      setFallback(true);
      return undefined;
    }

    const compile = (type, src) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error(gl.getShaderInfoLog(shader));
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) {
      setFallback(true);
      return undefined;
    }

    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(program));
      setFallback(true);
      return undefined;
    }
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const U = {};
    ['uRes', 'uDpr', 'uTime', 'uReveal', 'uMouse', 'uLamp', 'uTint'].forEach((name) => {
      U[name] = gl.getUniformLocation(program, name);
    });

    // ---- sizing (DPR capped for 60fps) ----
    let dpr = 1;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(2, Math.round(canvas.clientWidth * dpr));
      const h = Math.max(2, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
    };
    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);

    // ---- initial store state ----
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const initial = useTrafficSignalStore.getState();
    initial.setRevealProgress(0);
    initial.setPhase('dark');
    initial.setActiveSignal('red');
    if (reduced) initial.setAutoCycle(false);

    // ---- pointer parallax ----
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    const onPointer = (e) => {
      mouse.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      mouse.ty = -(e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('pointermove', onPointer, { passive: true });

    // ---- animation state ----
    let tt = reduced ? LIVE_START + 2 : 0;
    let sigTime = 0;
    let lastSig = 'red';
    let last = performance.now();
    let raf = 0;
    let visible = true;
    const lamp = [0, 0, 0];
    const tint = [...RGBN.red];

    const frame = (now) => {
      if (!visible) {
        raf = 0;
        return;
      }
      raf = requestAnimationFrame(frame);

      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      tt += dt;

      const st = useTrafficSignalStore.getState();

      // Phase 2: eased reveal progress
      const raw = clamp((tt - REVEAL_START) / REVEAL_DUR);
      const reveal = raw * raw * (3 - 2 * raw);
      const quant = Math.round(reveal * 100) / 100;
      if (quant !== st.revealProgress) st.setRevealProgress(quant);

      const phase =
        tt < REVEAL_START
          ? 'dark'
          : tt < IGNITE_START
          ? 'revealing'
          : tt < LIVE_START
          ? 'igniting'
          : 'live';
      if (phase !== st.phase) st.setPhase(phase);

      // Lamp targets: Phase 3 sequential ignition, Phase 4 single active lamp
      const target = [0, 0, 0];
      let tintTarget = RGBN.red;
      if (phase === 'igniting') {
        target[0] = tt >= IGNITE_START ? 1 : 0;
        target[1] = tt >= IGNITE_START + IGNITE_STEP ? 1 : 0;
        target[2] = tt >= IGNITE_START + IGNITE_STEP * 2 ? 1 : 0;
        tintTarget = target[2] ? RGBN.green : target[1] ? RGBN.amber : RGBN.red;
      } else if (phase === 'live') {
        target[LAMP_INDEX[st.activeSignal]] = 1;
        tintTarget = RGBN[st.activeSignal];
      }
      for (let i = 0; i < 3; i += 1) {
        const rate = target[i] > lamp[i] ? 9 : 4;
        lamp[i] += (target[i] - lamp[i]) * (1 - Math.exp(-dt * rate));
      }
      const tk = 1 - Math.exp(-dt * 2.5);
      for (let i = 0; i < 3; i += 1) tint[i] += (tintTarget[i] - tint[i]) * tk;

      // Phase 4: auto-cycle red -> green -> amber
      if (st.activeSignal !== lastSig) {
        lastSig = st.activeSignal;
        sigTime = 0;
      }
      if (phase === 'live') {
        sigTime += dt;
        if (st.autoCycle && sigTime > SIGNAL_HOLD[st.activeSignal]) {
          st.setActiveSignal(NEXT_SIGNAL[st.activeSignal]);
        }
      } else {
        sigTime = 0;
      }

      // smooth pointer parallax
      const mk = 1 - Math.exp(-dt * 4);
      mouse.x += (mouse.tx - mouse.x) * mk;
      mouse.y += (mouse.ty - mouse.y) * mk;

      gl.uniform2f(U.uRes, canvas.width, canvas.height);
      gl.uniform1f(U.uDpr, dpr);
      gl.uniform1f(U.uTime, tt);
      gl.uniform1f(U.uReveal, reveal);
      gl.uniform2f(U.uMouse, mouse.x, mouse.y);
      gl.uniform3f(U.uLamp, lamp[0], lamp[1], lamp[2]);
      gl.uniform3f(U.uTint, tint[0], tint[1], tint[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    // pause rendering while the hero is off-screen
    const io = new IntersectionObserver(
      (entries) => {
        visible = entries[0].isIntersecting;
        if (visible && !raf) {
          last = performance.now();
          raf = requestAnimationFrame(frame);
        }
      },
      { threshold: 0 }
    );
    io.observe(canvas);

    raf = requestAnimationFrame(frame);

    return () => {
      visible = false;
      if (raf) cancelAnimationFrame(raf);
      io.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', onPointer);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  return (
    <section className="relative h-[100svh] min-h-[720px] w-full overflow-hidden bg-[#07080A]">
      {fallback ? (
        <CssFallback />
      ) : (
        <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full" />
      )}

      {/* blend into the page below */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-b from-transparent to-[#07080A]"
      />

      {/* typography */}
      <div className="relative z-10 flex h-full flex-col items-center justify-center px-6 pb-24 pt-20 text-center">
        <motion.h1
          initial={{ opacity: 0, y: 16, filter: 'blur(12px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ delay: 1.3, duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
          className="hero-text-shadow text-[clamp(2.75rem,7.2vw,5.5rem)] font-semibold leading-[1.02] tracking-[-0.035em] text-white"
        >
          Every light,
          <br />
          perfectly in sync.
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.8, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          className="hero-text-shadow mt-7 max-w-[34rem] text-[clamp(1rem,1.5vw,1.2rem)] leading-snug text-[#8A8F98]"
        >
          Intelligent traffic control that reads live vehicle density and retimes every signal in
          real time. Fast, safe and reliable.
        </motion.p>
      </div>

      <div className="absolute inset-x-0 bottom-20 z-10 flex justify-center px-6 sm:bottom-14">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 2.3, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col items-center"
        >
          <Link
            to="/signup"
            className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-gradient-to-b from-white to-[#E4E6EA] px-5 text-[15px] font-semibold text-[#0B0C10] shadow-[inset_0_-1px_0_rgba(0,0,0,0.12),0_0_0_1px_rgba(255,255,255,0.3),0_8px_30px_rgba(255,255,255,0.1)] transition-transform hover:scale-[1.03] active:scale-[0.98]"
          >
            Get started <ArrowRight size={16} />
          </Link>
          <p className="mt-5 font-mono text-[11px] tracking-wide text-[#6B7079]">
            Works with NTCIP and MQTT signal controllers
          </p>
          <p className="mt-2 font-mono text-[11px] tracking-wide text-[#6B7079]">
            <a
              href="#dashboard"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById('dashboard')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="transition-colors hover:text-white"
            >
              View live demo
            </a>
            <span className="mx-2 text-[#3A3D44]">|</span>
            <Link to="/signin" className="transition-colors hover:text-white">
              Log in
            </Link>
          </p>
        </motion.div>
      </div>

      <SignalSwitcher className="absolute bottom-5 right-4 z-20 sm:bottom-6 sm:right-6" />
    </section>
  );
}
