import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';

interface WelcomeScreenProps {
  open: boolean;
  onGetStarted: () => void;
}

export function WelcomeScreen({ open, onGetStarted }: WelcomeScreenProps) {
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    if (!open) {
      setEntered(false);
      return;
    }
    const raf = window.requestAnimationFrame(() => setEntered(true));
    return () => window.cancelAnimationFrame(raf);
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col justify-between overflow-hidden select-none text-white"
      style={{
        background: 'linear-gradient(155deg, #040B1A 0%, #07142C 48%, #0D2247 100%)',
        paddingTop: 'max(var(--native-safe-top, 0px), env(safe-area-inset-top, 0px))',
        paddingBottom: 'max(var(--native-safe-bottom, 0px), env(safe-area-inset-bottom, 0px))',
      }}
      role="region"
      aria-label="Welcome to HAZIRA KHATA"
    >
      {/* Light blue glowing rays radiating softly from behind the center */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        {/* Subtle volumetric conic rays masked smoothly toward edges */}
        <div
          className="absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 w-[180vmax] h-[180vmax] opacity-40"
          style={{
            background:
              'repeating-conic-gradient(from -12deg, rgba(89,196,255,0.28) 0deg 6deg, rgba(42,174,255,0.0) 11deg 24deg, rgba(120,210,255,0.16) 29deg 33deg, rgba(42,174,255,0.0) 39deg 52deg)',
            maskImage:
              'radial-gradient(circle, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.55) 26%, rgba(0,0,0,0.12) 48%, transparent 66%)',
            WebkitMaskImage:
              'radial-gradient(circle, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.55) 26%, rgba(0,0,0,0.12) 48%, transparent 66%)',
            filter: 'blur(6px)',
          }}
        />

        {/* Overhead soft cyan bloom */}
        <div
          className="absolute left-1/2 top-[36%] -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(89,196,255,0.34) 0%, rgba(36,158,255,0.16) 36%, rgba(13,34,70,0) 72%)',
            filter: 'blur(18px)',
          }}
        />

        {/* Soft bottom ambient rim */}
        <div
          className="absolute left-1/2 -bottom-40 -translate-x-1/2 w-[640px] h-[340px] rounded-full"
          style={{
            background:
              'radial-gradient(ellipse, rgba(56,184,255,0.18) 0%, rgba(7,20,44,0) 70%)',
            filter: 'blur(24px)',
          }}
        />
      </div>

      {/* Top breathing space */}
      <div className="relative z-10 h-12" />

      {/* Center hero brand & copy */}
      <div
        className={`relative z-10 flex flex-col items-center text-center px-8 transition-all duration-700 ease-out ${
          entered ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
        }`}
      >
        {/* Glowing app icon mark matching the Android launcher icon */}
        <div
          className="mb-8 w-24 h-24 rounded-[28px] overflow-hidden ring-1 ring-[#59C4FF]/35"
          style={{
            boxShadow:
              '0 0 42px rgba(89,196,255,0.38), 0 12px 32px rgba(4,11,26,0.65)',
          }}
        >
          <img
            src="/app-icon.svg"
            alt="HAZIRA KHATA icon"
            className="w-full h-full object-cover"
          />
        </div>

        <p className="font-display font-medium text-lg sm:text-xl tracking-wide text-[#9BD9FF]">
          Welcome to
        </p>

        <h1
          className="mt-1.5 font-display font-extrabold text-4xl sm:text-5xl tracking-tight text-white"
          style={{
            textShadow: '0 0 28px rgba(89,196,255,0.32)',
          }}
        >
          HAZIRA KHATA
        </h1>

        <p className="mt-3 text-base sm:text-lg text-[#C2DCF3] max-w-[30ch] leading-relaxed">
          Your personal shift tracking app.
        </p>
      </div>

      {/* Bottom CTA */}
      <div
        className={`relative z-10 px-6 pb-8 pt-6 w-full max-w-md mx-auto transition-all duration-700 delay-150 ease-out ${
          entered ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
        }`}
      >
        <button
          type="button"
          onClick={onGetStarted}
          className="w-full min-h-[56px] px-7 rounded-full bg-[#59C4FF] text-[#051226] font-display font-bold text-base inline-flex items-center justify-center gap-2.5 m3-press hover:brightness-105 cursor-pointer"
          style={{
            boxShadow: '0 10px 30px rgba(89,196,255,0.35)',
          }}
        >
          <span>Get Started</span>
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
