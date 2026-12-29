import React, { useRef, useState } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'framer-motion';

interface TiltCardProps {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
  glow?: boolean;
  lift?: number;
}

/**
 * Zero-re-render 3D perspective tilt + cursor-tracked electric-blue sheen.
 * Automatically disabled on touch devices and when prefers-reduced-motion is set.
 */
export function TiltCard({
  children,
  className = '',
  maxTilt = 4.5,
  glow = true,
  lift = 3,
}: TiltCardProps) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState(false);

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rawY = useMotionValue(0);
  const spotX = useMotionValue(50);
  const spotY = useMotionValue(50);

  const rotateX = useSpring(rawRotateX, { stiffness: 300, damping: 24, mass: 0.55 });
  const rotateY = useSpring(rawRotateY, { stiffness: 300, damping: 24, mass: 0.55 });
  const translateY = useSpring(rawY, { stiffness: 320, damping: 26, mass: 0.6 });

  const sheenBackground = useMotionTemplate`radial-gradient(300px circle at ${spotX}% ${spotY}%, rgba(40, 120, 255, 0.16), rgba(40, 120, 255, 0.04) 42%, transparent 72%)`;
  const rimBackground = useMotionTemplate`radial-gradient(240px circle at ${spotX}% ${spotY}%, rgba(88, 166, 255, 0.55), transparent 68%)`;

  const canTilt =
    !reduced &&
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canTilt || e.pointerType !== 'mouse' || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    rawRotateY.set((px - 0.5) * maxTilt * 2);
    rawRotateX.set((0.5 - py) * maxTilt * 2);
    spotX.set(px * 100);
    spotY.set(py * 100);
  };

  const handleEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canTilt || e.pointerType !== 'mouse') return;
    setHovered(true);
    rawY.set(-lift);
  };

  const handleLeave = () => {
    setHovered(false);
    rawRotateX.set(0);
    rawRotateY.set(0);
    rawY.set(0);
  };

  return (
    <div
      ref={ref}
      onPointerMove={handleMove}
      onPointerEnter={handleEnter}
      onPointerLeave={handleLeave}
      style={{ perspective: 960 }}
      className="h-full"
    >
      <motion.div
        style={
          canTilt
            ? {
                rotateX,
                rotateY,
                y: translateY,
                transformStyle: 'preserve-3d',
              }
            : undefined
        }
        className={`relative h-full will-change-transform ${className}`}
      >
        {children}
        {glow && canTilt && (
          <>
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
              style={{
                opacity: hovered ? 1 : 0,
                background: sheenBackground,
              }}
            />
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-px rounded-[inherit] transition-opacity duration-300"
              style={{
                opacity: hovered ? 1 : 0,
                padding: '1px',
                background: rimBackground,
                WebkitMask:
                  'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
                WebkitMaskComposite: 'xor',
                maskComposite: 'exclude',
              }}
            />
          </>
        )}
      </motion.div>
    </div>
  );
}
