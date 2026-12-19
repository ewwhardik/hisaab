import { useEffect, useRef, type ReactNode } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useSpring,
  useTransform,
} from 'motion/react';

export const EASE_OUT_EXPO = [0.22, 1, 0.36, 1] as const;
export const EASE_MACHINED = [0.32, 0.72, 0, 1] as const;

export const SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 34,
  mass: 0.72,
};

export const SPRING_SOFT = {
  type: 'spring' as const,
  stiffness: 260,
  damping: 28,
  mass: 0.9,
};

/**
 * Spring-interpolated odometer counter for KPI rupee figures, percentages, and scores.
 * Uses GPU-friendly direct text updates without re-rendering React subtrees every frame.
 */
export function AnimatedNumber({
  value,
  format = (n) => Math.round(n).toLocaleString('en-IN'),
  className = '',
}: {
  value: number;
  format?: (n: number) => string;
  className?: string;
}) {
  const spring = useSpring(value, { stiffness: 130, damping: 24, mass: 0.75 });
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    spring.set(value);
  }, [value, spring]);

  useEffect(() => {
    const unsub = spring.on('change', (latest) => {
      if (ref.current) {
        ref.current.textContent = format(latest);
      }
    });
    if (ref.current) ref.current.textContent = format(value);
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spring]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {format(value)}
    </span>
  );
}

/**
 * Machined Double-Bezel container with optional cursor-tracking ambient radial sheen.
 * Mouse tracking runs strictly via MotionValues (zero React re-renders).
 */
export function SpotlightBezel({
  children,
  className = '',
  innerClassName = '',
  spotlight = false,
  dark = false,
}: {
  children: ReactNode;
  className?: string;
  innerClassName?: string;
  spotlight?: boolean;
  dark?: boolean;
}) {
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const sheenOpacity = useMotionValue(0);
  const bgGradient = useMotionTemplate`radial-gradient(360px circle at ${mouseX}px ${mouseY}px, ${
    dark ? 'rgba(110, 231, 183, 0.16)' : 'rgba(13, 104, 71, 0.08)'
  }, transparent 68%)`;

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!spotlight) return;
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
    sheenOpacity.set(1);
  };

  return (
    <div
      className={`rounded-[18px] p-1 ${
        dark ? 'bg-[#0C1813]/25 ring-1 ring-[#0C1813]/15' : 'bezel-shell'
      } ${className}`}
      onMouseMove={handleMove}
      onMouseLeave={() => spotlight && sheenOpacity.set(0)}
    >
      <div
        className={`relative overflow-hidden rounded-[14px] ${
          dark ? 'bezel-hero-dark text-white' : 'bezel-core'
        } ${innerClassName}`}
      >
        {spotlight && (
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 transition-opacity duration-300"
            style={{ background: bgGradient, opacity: sheenOpacity }}
          />
        )}
        <div className="relative z-10">{children}</div>
      </div>
    </div>
  );
}

/**
 * Hand-crafted animated SVG semi-circular radial Leak Index gauge.
 * Interpolates arc length & endpoint position smoothly with spring physics.
 */
export function LeakGaugeArc({
  score,
  grade,
  size = 132,
}: {
  score: number;
  grade: string;
  size?: number;
}) {
  const clamped = Math.max(0, Math.min(100, score));
  const strokeColor =
    clamped >= 72 ? '#B42318' : clamped >= 45 ? '#B45309' : '#0D6847';
  const trackColor =
    clamped >= 72 ? '#F7D7D4' : clamped >= 45 ? '#F6E2BE' : '#D5E9DE';

  const progressSpring = useSpring(clamped / 100, { stiffness: 100, damping: 20 });
  useEffect(() => {
    progressSpring.set(clamped / 100);
  }, [clamped, progressSpring]);

  // Semi-circle centered at (70, 74) with radius 54
  const r = 54;
  const cx = 70;
  const cy = 74;
  const angleRad = useTransform(progressSpring, (p) => Math.PI * (1 - p));
  const knobX = useTransform(angleRad, (a) => cx + r * Math.cos(a));
  const knobY = useTransform(angleRad, (a) => cy - r * Math.sin(a));

  const ticks = [0, 25, 50, 75, 100];

  return (
    <div className="relative inline-flex flex-col items-center shrink-0" style={{ width: size }}>
      <svg
        viewBox="0 0 140 90"
        className="w-full overflow-visible"
        role="img"
        aria-label={`Silent Leak Index ${clamped} out of 100, ${grade}`}
      >
        {/* Subtle tick marks */}
        {ticks.map((t) => {
          const a = Math.PI * (1 - t / 100);
          const x1 = cx + 44 * Math.cos(a);
          const y1 = cy - 44 * Math.sin(a);
          const x2 = cx + 48 * Math.cos(a);
          const y2 = cy - 48 * Math.sin(a);
          return (
            <line
              key={t}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="#B8C7BE"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          );
        })}

        {/* Track */}
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke={trackColor}
          strokeWidth="10"
          strokeLinecap="round"
        />

        {/* Animated Value Arc */}
        <motion.path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke={strokeColor}
          strokeWidth="10"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: clamped / 100 }}
          transition={{ duration: 0.9, ease: EASE_OUT_EXPO }}
        />

        {/* Animated Knob */}
        <motion.circle
          cx={knobX}
          cy={knobY}
          r="5.5"
          fill="#FFFFFF"
          stroke={strokeColor}
          strokeWidth="3"
        />
      </svg>
      <div className="absolute bottom-0.5 inset-x-0 text-center leading-none">
        <div className="font-mono text-[17px] font-bold text-ink tabular-nums">
          <AnimatedNumber value={clamped} format={(n) => `${Math.round(n)}`} />
          <span className="text-[10px] font-medium text-ink-muted">/100</span>
        </div>
        <p
          className="mt-1 text-[9.5px] font-semibold uppercase tracking-[0.14em]"
          style={{ color: strokeColor }}
        >
          {grade}
        </p>
      </div>
    </div>
  );
}

/**
 * GPU-only scaleX animated progress bar (never animates width).
 */
export function ProgressTrack({
  pct,
  colorClass = 'bg-brand',
  heightClass = 'h-2',
}: {
  pct: number;
  colorClass?: string;
  heightClass?: string;
}) {
  const safeRatio = Math.max(0, Math.min(1, pct / 100));
  return (
    <div className={`${heightClass} w-full overflow-hidden rounded-full bg-subtle`}>
      <motion.div
        className={`h-full w-full origin-left rounded-full ${colorClass}`}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: safeRatio }}
        transition={{ duration: 0.72, ease: EASE_OUT_EXPO }}
      />
    </div>
  );
}

/**
 * Living equilibrium indicator dot for Dr = Cr verified ledger.
 */
export function EquilibriumPulse({ balanced = true }: { balanced?: boolean }) {
  return (
    <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
      <span
        className={`absolute inline-flex h-full w-full rounded-full opacity-75 animate-ping ${
          balanced ? 'bg-brand-bright' : 'bg-danger'
        }`}
      />
      <span
        className={`relative inline-flex h-2 w-2 rounded-full ${
          balanced ? 'bg-brand' : 'bg-danger'
        }`}
      />
    </span>
  );
}

/**
 * Lightweight staggered reveal container for view sections.
 */
export function StaggerItem({
  children,
  delay = 0,
  className = '',
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.42, delay, ease: EASE_OUT_EXPO }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
