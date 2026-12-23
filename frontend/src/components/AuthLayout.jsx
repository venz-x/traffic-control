import { motion } from 'framer-motion';
import useAmbientCycle from '../hooks/useAmbientCycle';

/** Shared shell for the sign in / sign up pages. */
export default function AuthLayout({ children }) {
  useAmbientCycle();
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 pb-16 pt-28">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            'repeating-linear-gradient(46deg, transparent 0 74px, rgba(255,255,255,0.035) 74px 75px)',
          WebkitMaskImage: 'radial-gradient(60% 55% at 50% 45%, #000, transparent 75%)',
          maskImage: 'radial-gradient(60% 55% at 50% 45%, #000, transparent 75%)',
        }}
      />
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="relative flex w-full justify-center"
      >
        {children}
      </motion.div>
    </main>
  );
}
