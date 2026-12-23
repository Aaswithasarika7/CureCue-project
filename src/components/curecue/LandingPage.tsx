import {
  Activity,
  BellRing,
  ClipboardCheck,
  HeartPulse,
  ShieldCheck,
  Stethoscope,
  UserCog,
} from 'lucide-react';
import { UserRole } from '../../types/curecue';

interface LandingPageProps {
  onSelectRoleLogin: (role: UserRole) => void;
}

export function LandingPage({ onSelectRoleLogin }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-[#E9E8F8] text-[#1E2A4A] flex flex-col overflow-x-clip">
      {/* Minimal Luxury Brand Header — CureCue branding only */}
      <header className="sticky top-0 z-30 bg-[#E9E8F8]/95 backdrop-blur-md border-b border-[#1E2A4A]/8">
        <div className="max-w-[1320px] mx-auto px-5 lg:px-8 h-14 flex items-center justify-between">
          <a
            href="#top"
            className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#1E2A4A] whitespace-nowrap shrink-0"
          >
            <span className="w-8 h-8 rounded-xl bg-[#1E2A4A] flex items-center justify-center shadow-sm">
              <Activity className="w-4 h-4 text-white" />
            </span>
            <span>CureCue</span>
          </a>
          <span className="hidden sm:inline text-xs font-medium text-[#465475] tracking-wide">
            Detect Early. Alert Instantly. Care Better.
          </span>
        </div>
      </header>

      {/* Unified Hero Section featuring CureCue branding, 3 neat role cards, and motion-animated illustration */}
      <section id="top" className="relative">
        <div className="max-w-[1320px] w-full mx-auto px-5 lg:px-8 pt-4 pb-3 lg:pt-5 lg:pb-4">
          <div className="relative rounded-[24px] overflow-hidden bg-[#E9E8F8] border border-white/75 shadow-[0_20px_50px_-24px_rgba(30,42,74,0.16)] grid grid-cols-1 lg:grid-cols-12 items-center p-5 sm:p-7 lg:p-8 gap-6 lg:gap-8">
            {/* Soft decorative ambient accents */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-[#8DB9F0]/22 blur-3xl animate-halo-breathe"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -right-16 w-72 h-72 rounded-full bg-[#F5B69E]/22 blur-3xl animate-halo-breathe"
            />

            {/* Foreground Hero Copy + 3 Neatly Arranged Role Login Cards */}
            <div className="relative z-10 lg:col-span-7 space-y-4 animate-fade-up min-w-0">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 text-[11px] font-semibold text-[#1E2A4A]/80 tracking-wide uppercase">
                  <span className="w-2 h-2 rounded-full bg-[#8DB9F0]" />
                  Early-Warning System for Patient Deterioration
                </div>

                <h1
                  className="text-4xl sm:text-5xl lg:text-[58px] font-bold tracking-tight text-[#1E2A4A] leading-[1.02]"
                  style={{ textWrap: 'balance' }}
                >
                  CureCue
                </h1>

                <p className="text-base sm:text-lg lg:text-xl font-semibold text-[#1E2A4A]/90 leading-snug max-w-lg">
                  Detect Early. Alert Instantly. Care Better.
                </p>
              </div>

              {/* Three Role Cards Arranged Neatly */}
              <div className="grid grid-cols-1 gap-2.5 max-w-xl">
                <div className="curecue-card curecue-card-interactive animate-stagger-1 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-[#8DB9F0] flex items-center justify-center shrink-0 shadow-xs">
                      <UserCog className="w-5 h-5 text-[#1E2A4A]" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-sm sm:text-[15px] font-bold text-[#1E2A4A] leading-tight">
                        Hospital Admin
                      </h2>
                      <p className="text-xs text-[#465475] mt-0.5 leading-snug">
                        Patients, wards, ICU monitoring, transfers & assistance dispatch.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectRoleLogin('admin')}
                    className="curecue-btn px-4 py-2 text-xs font-semibold bg-[#1E2A4A] hover:bg-[#141D35] text-white rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Admin Login
                  </button>
                </div>

                <div className="curecue-card curecue-card-interactive animate-stagger-2 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#DCE8FA] border-[#8DB9F0]/60">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-white flex items-center justify-center shrink-0 shadow-xs">
                      <BellRing className="w-5 h-5 text-[#C62828]" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-sm sm:text-[15px] font-bold text-[#1E2A4A] leading-tight">
                        Nurse Duty
                      </h2>
                      <p className="text-xs text-[#1E2A4A]/80 mt-0.5 leading-snug">
                        Critical ward alarms, assistance requests & quiet warning review.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectRoleLogin('nurse')}
                    className="curecue-btn px-4 py-2 text-xs font-semibold bg-[#8DB9F0] hover:bg-[#77A8E8] text-[#1E2A4A] border border-[#1E2A4A]/15 rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Nurse Login
                  </button>
                </div>

                <div className="curecue-card curecue-card-interactive animate-stagger-3 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FCE5DC] border-[#F5B69E]/60">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-white flex items-center justify-center shrink-0 shadow-xs">
                      <Stethoscope className="w-5 h-5 text-[#1E2A4A]" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-sm sm:text-[15px] font-bold text-[#1E2A4A] leading-tight">
                        Doctor Review
                      </h2>
                      <p className="text-xs text-[#1E2A4A]/80 mt-0.5 leading-snug">
                        Assigned patients, escalated alerts, ICU trends & discharge clearance.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectRoleLogin('doctor')}
                    className="curecue-btn px-4 py-2 text-xs font-semibold bg-[#F5B69E] hover:bg-[#EFA284] text-[#1E2A4A] border border-[#1E2A4A]/15 rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Doctor Login
                  </button>
                </div>
              </div>
            </div>

            {/* Motion-Animated Illustration Stage */}
            <div className="relative z-10 lg:col-span-5 flex items-center justify-center animate-pop-in">
              <div className="relative w-full max-w-[360px] aspect-square flex items-center justify-center group">
                {/* Soft breathing glow behind illustration */}
                <div
                  aria-hidden="true"
                  className="absolute inset-6 rounded-full bg-gradient-to-tr from-[#8DB9F0]/30 via-[#DCE8FA]/20 to-[#F5B69E]/30 blur-2xl animate-halo-breathe"
                />

                {/* Animated stage wrapping the user's flat illustration */}
                <div className="relative w-full h-full animate-hero-stage transition-transform duration-500 group-hover:scale-[1.02]">
                  <img
                    src="/assets/aistudio/image_a6bc0e95.png"
                    alt="Elderly patient standing beside a smartphone displaying an emergency SOS button, nurse notification alerts, ambulance dispatch icon, and wireless signal waves"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain rounded-[24px] select-none pointer-events-none"
                  />

                  {/* Animated expanding signal-wave arcs echoing above the smartphone */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute left-[65.5%] top-[12.5%] w-[26%] h-[18%]"
                  >
                    <svg
                      viewBox="0 0 100 70"
                      className="absolute left-1/2 top-1/2 w-full h-full overflow-visible animate-signal-arc"
                      fill="none"
                    >
                      <path
                        d="M 18 52 A 42 42 0 0 1 82 52"
                        stroke="#6EE7B7"
                        strokeWidth="4.5"
                        strokeLinecap="round"
                      />
                    </svg>
                    <svg
                      viewBox="0 0 100 70"
                      className="absolute left-1/2 top-1/2 w-full h-full overflow-visible animate-signal-arc-delay"
                      fill="none"
                    >
                      <path
                        d="M 8 56 A 54 54 0 0 1 92 56"
                        stroke="#8DB9F0"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>

                  {/* Staggered pulsing emergency halo radiating from the SOS button */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-[65.5%] top-[55.5%] w-[20%] aspect-square rounded-full border-2 border-[#C62828]/60 animate-sos-pulse"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-[65.5%] top-[55.5%] w-[20%] aspect-square rounded-full border-2 border-[#C62828]/45 animate-sos-pulse-delay"
                  />

                  {/* Subtle drifting ambient spark dot matching brand palette */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-[12%] top-[18%] w-3 h-3 rounded-full bg-[#8DB9F0]/70 animate-subtle-drift"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute right-[8%] bottom-[16%] w-2.5 h-2.5 rounded-full bg-[#F5B69E]/80 animate-subtle-drift"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Subtle ICU Monitoring Visual Card */}
      <section className="max-w-[1320px] w-full mx-auto px-5 lg:px-8 pt-2 pb-8">
        <div className="curecue-card p-6 lg:p-7 grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
          <div className="space-y-4">
            <div className="text-xs font-semibold text-[#465475] uppercase tracking-wide">
              Focused Clinical Care
            </div>
            <h2 className="text-2xl lg:text-3xl font-bold tracking-tight text-[#1E2A4A] leading-tight">
              ICU Continuous Monitoring & Ward Coordination
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 text-xs font-semibold text-[#1E2A4A]">
              <div className="py-2.5 px-3.5 rounded-xl bg-[#E9E8F8]">Heart Rate (BPM)</div>
              <div className="py-2.5 px-3.5 rounded-xl bg-[#DCE8FA]">Oxygen SpO₂ (%)</div>
              <div className="py-2.5 px-3.5 rounded-xl bg-[#FCE5DC]">Blood Pressure</div>
              <div className="py-2.5 px-3.5 rounded-xl bg-[#DCE8FA]">Respiratory Rate</div>
              <div className="py-2.5 px-3.5 rounded-xl bg-[#E9E8F8]">Body Temp (°C)</div>
              <div className="py-2.5 px-3.5 rounded-xl bg-[#FCE5DC]">Blood Sugar</div>
            </div>
          </div>

          <div className="rounded-2xl bg-[#1E2A4A] p-6 space-y-5 shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/85">
              <span className="inline-flex items-center gap-2 font-medium">
                <HeartPulse className="w-4 h-4 text-[#8DB9F0]" />
                ICU Live Vital-Sign Waveform
              </span>
              <span className="font-mono tabular-nums text-[#F5B69E]">Demo Stream</span>
            </div>

            <svg viewBox="0 0 640 120" className="w-full h-24 overflow-visible" aria-hidden="true">
              <path
                d="M0 64 L50 64 L68 64 L80 42 L92 86 L106 16 L120 100 L132 58 L146 64 L210 64 L228 64 L240 46 L252 82 L266 20 L280 96 L292 58 L306 64 L370 64 L388 64 L400 40 L412 88 L426 14 L440 102 L452 58 L466 64 L530 64 L548 64 L560 44 L572 84 L586 18 L600 98 L612 58 L640 64"
                fill="none"
                stroke="#8DB9F0"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="animate-ecg"
              />
            </svg>

            <div className="grid grid-cols-3 gap-3 pt-2 border-t border-white/10 text-xs font-mono tabular-nums">
              <div>
                <div className="text-white/65 text-[11px] font-sans">Heart Rate</div>
                <div className="text-white text-lg font-semibold mt-0.5">82 bpm</div>
              </div>
              <div>
                <div className="text-white/65 text-[11px] font-sans">SpO₂</div>
                <div className="text-[#8DB9F0] text-lg font-semibold mt-0.5">97%</div>
              </div>
              <div>
                <div className="text-white/65 text-[11px] font-sans">Unit</div>
                <div className="text-[#F5B69E] text-lg font-semibold mt-0.5">ICU Live</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-[#1E2A4A]/10 bg-white/70 backdrop-blur-sm">
        <div className="max-w-[1320px] mx-auto px-5 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#465475]">
          <div className="flex items-center gap-2 font-semibold text-[#1E2A4A]">
            <ClipboardCheck className="w-4 h-4" />
            CureCue — Detect Early. Alert Instantly. Care Better.
          </div>
          <div className="flex items-center gap-2 text-[11px] text-center sm:text-right">
            <ShieldCheck className="w-3.5 h-3.5 text-[#1E2A4A] shrink-0" />
            <span>
              Clinical decision-support prototype using simulated readings. Not clinically validated for diagnosis or treatment.
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
