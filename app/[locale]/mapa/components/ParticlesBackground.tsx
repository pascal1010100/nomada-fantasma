'use client';

import { motion, useReducedMotion } from 'framer-motion';

// Fixed values produce the same layout on every render.
const particles = Array.from({ length: 8 }, (_, i) => ({
  size: 4 + (i * 7 % 8),
  left: (i * 37 + 11) % 100,
  top: (i * 53 + 17) % 100,
  x: (i * 13 % 40) - 20,
  y: (i * 19 % 40) - 20,
  duration: 10 + (i * 7 % 10),
}));

export default function ParticlesBackground() {
  const reduced = useReducedMotion();
  return (
    <div aria-hidden="true" className="absolute inset-0 pointer-events-none -z-10">
      {particles.map((p, i) => (
        <motion.div key={i}
          className="absolute rounded-full bg-primary/10"
          style={{ width: p.size, height: p.size, left: `${p.left}%`, top: `${p.top}%`, opacity: 0.7 }}
          animate={reduced ? { x: 0, y: 0, opacity: 0.5 } : { x: [0, p.x], y: [0, p.y], opacity: [0.3, 0.8, 0.3] }}
          transition={reduced ? { duration: 0 } : { duration: p.duration, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }}
        />
      ))}
    </div>
  );
}
