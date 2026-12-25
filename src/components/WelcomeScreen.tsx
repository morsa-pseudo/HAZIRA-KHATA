import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, UserRound } from 'lucide-react';
import type { UserProfile } from '../types/attendance';
import { AutoProfileField } from './AutoProfileField';

interface WelcomeScreenProps {
  open: boolean;
  initialProfile?: UserProfile | null;
  onComplete: (profile: UserProfile) => void;
}

const ONBOARDING_FIELD_CLASS =
  'mt-1.5 block w-full min-h-[48px] px-4 py-3 rounded-2xl bg-[#0B1B36]/85 border border-[#59C4FF]/28 focus:border-[#59C4FF] focus:outline-none text-sm leading-6 text-white placeholder:text-[#9BD9FF]/45 resize-none overflow-hidden transition-colors';

export function WelcomeScreen({
  open,
  initialProfile = null,
  onComplete,
}: WelcomeScreenProps) {
  const [entered, setEntered] = useState(false);
  const [step, setStep] = useState<0 | 1>(0);
  const [name, setName] = useState(initialProfile?.name ?? '');
  const [staffId, setStaffId] = useState(initialProfile?.staffId ?? '');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) {
      setEntered(false);
      setStep(0);
      setError('');
      return;
    }
    setName(initialProfile?.name ?? '');
    setStaffId(initialProfile?.staffId ?? '');
    setError('');
    const raf = window.requestAnimationFrame(() => setEntered(true));
    return () => window.cancelAnimationFrame(raf);
  }, [open, initialProfile]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedId = staffId.trim();
    if (!trimmedName) {
      setError('Please enter your name.');
      return;
    }
    setError('');
    onComplete({ name: trimmedName, staffId: trimmedId });
  };

  return (
    <div
      className="fixed inset-0 z-[70] overflow-hidden text-white"
      style={{
        background: 'linear-gradient(155deg, #040B1A 0%, #07142C 48%, #0D2247 100%)',
        paddingTop: 'max(var(--native-safe-top, 0px), env(safe-area-inset-top, 0px))',
        paddingBottom: 'max(var(--native-safe-bottom, 0px), env(safe-area-inset-bottom, 0px))',
      }}
      role="region"
      aria-label="HAZIRA KHATA onboarding"
    >
      {/* Shared deep-navy glowing rays backdrop across both onboarding screens */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className={`absolute top-[38%] -translate-x-1/2 -translate-y-1/2 w-[180vmax] h-[180vmax] opacity-40 transition-all duration-700 ease-out ${
            step === 0 ? 'left-1/2' : 'left-[62%] opacity-28'
          }`}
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

        <div
          className={`absolute top-[36%] -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] rounded-full transition-all duration-700 ease-out ${
            step === 0 ? 'left-1/2' : 'left-[65%]'
          }`}
          style={{
            background:
              'radial-gradient(circle, rgba(89,196,255,0.34) 0%, rgba(36,158,255,0.16) 36%, rgba(13,34,70,0) 72%)',
            filter: 'blur(18px)',
          }}
        />

        <div
          className="absolute left-1/2 -bottom-40 -translate-x-1/2 w-[640px] h-[340px] rounded-full"
          style={{
            background:
              'radial-gradient(ellipse, rgba(56,184,255,0.18) 0%, rgba(7,20,44,0) 70%)',
            filter: 'blur(24px)',
          }}
        />
      </div>

      {/* Horizontal 2-screen slider track */}
      <div
        className="relative z-10 flex w-[200%] h-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
        style={{
          transform: step === 0 ? 'translateX(0%)' : 'translateX(-50%)',
        }}
      >
        {/* SCREEN 1: Welcome */}
        <section
          aria-hidden={step !== 0}
          className="w-1/2 h-full flex flex-col justify-between select-none"
        >
          <div className="h-14" />

          <div
            className={`flex flex-col items-center text-center px-8 transition-all duration-700 ease-out ${
              entered ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
            }`}
          >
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

          <div
            className={`px-6 pb-8 pt-6 w-full max-w-md mx-auto space-y-5 transition-all duration-700 delay-150 ease-out ${
              entered ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
            }`}
          >
            <div className="flex items-center justify-center gap-2" aria-label="Step 1 of 2">
              <span className="h-1.5 w-6 rounded-full bg-[#59C4FF]" />
              <span className="h-1.5 w-1.5 rounded-full bg-[#59C4FF]/30" />
            </div>

            <button
              type="button"
              onClick={() => setStep(1)}
              className="w-full min-h-[56px] px-7 rounded-full bg-[#59C4FF] text-[#051226] font-display font-bold text-base inline-flex items-center justify-center gap-2.5 m3-press hover:brightness-105 cursor-pointer"
              style={{
                boxShadow: '0 10px 30px rgba(89,196,255,0.35)',
              }}
            >
              <span>Get Started</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </section>

        {/* SCREEN 2 (to the right): Information Form */}
        <section
          aria-hidden={step !== 1}
          className="w-1/2 h-full flex flex-col justify-between overflow-y-auto"
        >
          {/* Top navigation bar with Back arrow */}
          <div className="px-4 sm:px-6 pt-3 pb-2 flex items-center justify-between w-full max-w-md mx-auto shrink-0">
            <button
              type="button"
              onClick={() => setStep(0)}
              tabIndex={step === 1 ? 0 : -1}
              aria-label="Back to welcome screen"
              className="min-h-[44px] min-w-[44px] rounded-full inline-flex items-center justify-center text-[#C2DCF3] hover:text-white hover:bg-white/10 m3-press cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <span className="text-xs font-medium tracking-wide text-[#9BD9FF]">
              Step 2 of 2
            </span>
            <div className="w-[44px]" aria-hidden="true" />
          </div>

          <form
            id="onboarding-profile-form"
            onSubmit={handleSubmit}
            className="flex-1 flex flex-col justify-center px-6 py-4 w-full max-w-md mx-auto"
          >
            <div className="rounded-[32px] bg-[#091833]/72 backdrop-blur-md border border-[#59C4FF]/20 p-6 sm:p-7 shadow-2xl">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-[#59C4FF]/15 ring-1 ring-[#59C4FF]/35 text-[#59C4FF] flex items-center justify-center shrink-0">
                  <UserRound className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="font-display font-bold text-2xl text-white leading-tight">
                    Your Information
                  </h2>
                  <p className="text-xs sm:text-sm text-[#B3CBE5] mt-0.5">
                    Displayed on your attendance home card
                  </p>
                </div>
              </div>

              <div className="mt-6 space-y-4">
                <label className="block">
                  <span className="text-xs font-medium text-[#9BD9FF]">Full Name</span>
                  <AutoProfileField
                    value={name}
                    placeholder="e.g. Ikhtiyar Uddin Muhammad bin Bakhtiyar Khilji"
                    className={ONBOARDING_FIELD_CLASS}
                    onChange={(next) => {
                      setName(next);
                      if (error) setError('');
                    }}
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-[#9BD9FF]">Optional note</span>
                  <AutoProfileField
                    value={staffId}
                    placeholder="e.g. Commander of Eastern campaign, Ghurid Empire"
                    className={ONBOARDING_FIELD_CLASS}
                    onChange={(next) => {
                      setStaffId(next);
                      if (error) setError('');
                    }}
                  />
                </label>

                {error && (
                  <p className="text-xs font-medium text-[#FFB4AB]" role="alert">
                    {error}
                  </p>
                )}
              </div>
            </div>
          </form>

          <div className="px-6 pb-8 pt-4 w-full max-w-md mx-auto space-y-5 shrink-0">
            <div className="flex items-center justify-center gap-2" aria-label="Step 2 of 2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#59C4FF]/30" />
              <span className="h-1.5 w-6 rounded-full bg-[#59C4FF]" />
            </div>

            <button
              type="submit"
              form="onboarding-profile-form"
              tabIndex={step === 1 ? 0 : -1}
              className="w-full min-h-[56px] px-7 rounded-full bg-[#59C4FF] text-[#051226] font-display font-bold text-base inline-flex items-center justify-center gap-2.5 m3-press hover:brightness-105 cursor-pointer"
              style={{
                boxShadow: '0 10px 30px rgba(89,196,255,0.35)',
              }}
            >
              <span>Update information</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
