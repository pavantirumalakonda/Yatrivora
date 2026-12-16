import React, { useEffect } from 'react';
import { Compass, Sparkles, ArrowRight } from 'lucide-react';

interface SplashScreenProps {
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onComplete();
    }, 2400);
    return () => clearTimeout(timer);
  }, [onComplete]);

  return (
    <div className="min-h-screen w-full bg-[#0F1E1C] text-[#FAF8F5] flex flex-col items-center justify-center relative overflow-hidden px-6">
      {/* Warm ambient glow */}
      <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-[#E05A47]/20 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 w-96 h-96 rounded-full bg-[#1B6B5F]/30 blur-3xl pointer-events-none" />

      <div className="relative z-10 flex flex-col items-center text-center max-w-md">
        <div className="relative mb-7">
          <div className="absolute inset-0 rounded-3xl bg-[#E05A47]/40 animate-pulse-ring" />
          <div className="relative w-24 h-24 rounded-3xl bg-gradient-to-br from-[#E05A47] to-[#C84331] flex items-center justify-center shadow-2xl shadow-[#E05A47]/30 animate-float">
            <Compass className="w-12 h-12 text-white" strokeWidth={1.75} />
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs uppercase tracking-[0.2em] text-[#F4C983] mb-4">
          <Sparkles className="w-3.5 h-3.5" />
          AI Travel Studio
        </div>

        <h1 className="font-display text-5xl sm:text-6xl font-semibold tracking-tight text-white mb-3">
          Yatrivora
        </h1>
        <p className="text-[#FAF8F5]/75 text-sm sm:text-base leading-relaxed mb-8">
          Craft complete trips by budget, book safe shelters for couples, families & solo travelers, and track every transit fare.
        </p>

        {/* Progress Bar */}
        <div className="w-56 h-1.5 bg-white/15 rounded-full overflow-hidden mb-5">
          <div className="h-full bg-gradient-to-r from-[#F4C983] via-[#E05A47] to-[#4CC3B1] rounded-full animate-progress-fill" />
        </div>

        <button
          onClick={onComplete}
          className="inline-flex items-center gap-1.5 text-xs text-white/60 hover:text-white transition-colors cursor-pointer"
        >
          Redirecting to Sign In <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
