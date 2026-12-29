import React, { useEffect, useRef, useState } from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';

export const CV_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const CV_SPRING = {
  type: 'spring' as const,
  stiffness: 400,
  damping: 32,
  mass: 0.85,
};

export const CV_SPRING_SOFT = {
  type: 'spring' as const,
  stiffness: 260,
  damping: 26,
  mass: 0.95,
};

/**
 * Snappy page transition: fast exit (0.14s) + crisp eased entrance (0.26s)
 * so route changes feel immediate while never blocking back/forward navigation.
 */
export function PageTransition({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={reduced ? { opacity: 1 } : { opacity: 0, y: 12, scale: 0.994 }}
      animate={{
        opacity: 1,
        y: 0,
        scale: 1,
        transition: { duration: reduced ? 0.1 : 0.28, ease: CV_EASE },
      }}
      exit={
        reduced
          ? { opacity: 0, transition: { duration: 0.08 } }
          : {
              opacity: 0,
              y: -8,
              scale: 0.996,
              transition: { duration: 0.14, ease: CV_EASE },
            }
      }
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Scroll-triggered reveal using amount: 'some' so tall sections on mobile
 * never remain permanently invisible.
 */
export function RevealSection({
  children,
  className = '',
  delay = 0,
  y = 20,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={reduced ? { opacity: 1 } : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{ duration: reduced ? 0.1 : 0.44, delay, ease: CV_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerGrid({
  children,
  className = '',
  stagger = 0.05,
  inView = true,
}: {
  children: React.ReactNode;
  className?: string;
  stagger?: number;
  inView?: boolean;
}) {
  const reduced = useReducedMotion();
  const variants = {
    hidden: {},
    show: {
      transition: {
        staggerChildren: reduced ? 0 : stagger,
        delayChildren: reduced ? 0 : 0.02,
      },
    },
  };

  if (inView) {
    return (
      <motion.div
        variants={variants}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, amount: 'some' }}
        className={className}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      variants={variants}
      initial="hidden"
      animate="show"
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className = '',
  y = 16,
}: {
  children: React.ReactNode;
  className?: string;
  y?: number;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      variants={{
        hidden: reduced ? { opacity: 1 } : { opacity: 0, y },
        show: {
          opacity: 1,
          y: 0,
          transition: { duration: reduced ? 0.1 : 0.36, ease: CV_EASE },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Smooth eased counter for KPI metrics & stats. Respects prefers-reduced-motion.
 */
export function AnimatedNumber({
  value,
  formatter = (v: number) => String(Math.round(v)),
  duration = 0.75,
  className = '',
}: {
  value: number;
  formatter?: (v: number) => string;
  duration?: number;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const motionVal = useMotionValue(reduced ? value : 0);
  const rounded = useTransform(motionVal, (latest) => formatter(latest));
  const [display, setDisplay] = useState(() => formatter(reduced ? value : 0));
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);
  const fromRef = useRef<number>(reduced ? value : 0);

  useEffect(() => {
    const unsub = rounded.on('change', (v) => setDisplay(v));
    return () => unsub();
  }, [rounded]);

  useEffect(() => {
    if (reduced || !Number.isFinite(value)) {
      motionVal.set(value);
      setDisplay(formatter(value));
      return;
    }

    const from = fromRef.current;
    fromRef.current = value;
    startRef.current = performance.now();
    const totalMs = Math.max(150, duration * 1000);

    const step = (now: number) => {
      const t = Math.min(1, (now - startRef.current) / totalMs);
      // Cubic ease-out for crisp numeric settle
      const eased = 1 - Math.pow(1 - t, 3);
      motionVal.set(from + (value - from) * eased);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        motionVal.set(value);
      }
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [value, duration, reduced, motionVal, formatter]);

  return <span className={className}>{display}</span>;
}

/**
 * Hairline electric-blue scroll progress bar fixed to the very top edge.
 */
export function ScrollProgressBar() {
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 32,
    restDelta: 0.001,
  });

  if (reduced) return null;
  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="fixed top-0 left-0 right-0 h-[2px] z-50 origin-left bg-gradient-to-r from-[#2878FF] via-[#5EA1FF] to-[#2878FF] pointer-events-none shadow-[0_0_8px_rgba(40,120,255,0.65)]"
    />
  );
}

/**
 * Subtle section header slide-in with optional electric-blue eyebrow accent line.
 */
export function PageHeaderReveal({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={reduced ? { opacity: 1 } : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0.1 : 0.34, ease: CV_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function HardwareSkeleton({
  className = '',
}: {
  className?: string;
}) {
  return <div className={`cv-shimmer rounded-md ${className}`} aria-hidden="true" />;
}

export function AiScanBar({ className = '' }: { className?: string }) {
  return (
    <div
      className={`relative h-0.5 w-full overflow-hidden rounded-full bg-[#2878FF]/15 ${className}`}
      aria-hidden="true"
    >
      <div className="cv-scan-line absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-[#2878FF] to-transparent" />
    </div>
  );
}

export function AmbientBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <div className="cv-ambient-grid absolute inset-0 opacity-[0.18]" />
      <div className="cv-ambient-glow absolute -top-40 left-1/4 h-[34rem] w-[34rem] rounded-full bg-[#2878FF]/[0.08] blur-[110px]" />
      <div className="cv-ambient-glow-slow absolute top-1/2 -right-32 h-[28rem] w-[28rem] rounded-full bg-[#2878FF]/[0.05] blur-[120px]" />
    </div>
  );
}
