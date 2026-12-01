import React, { useEffect, useRef, useState } from 'react';
import {
  Aperture,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Fingerprint,
  Hand,
  Lock,
  Monitor,
  Moon,
  Move3d,
  RotateCcw,
  Sparkles,
  Sun,
  Unlock,
  Zap,
} from 'lucide-react';
import { GlassesCanvas, type ActivePipelineMode } from './GlassesCanvas';
import { ComponentIcon } from './ComponentIcon';
import { SensoryLogo } from './SensoryLogo';
import { HARDWARE_COMPONENTS, PROJECT_META } from '../data/projectData';

const TOTAL_CHAPTERS = 9;

export type ThemePreference = 'system' | 'light' | 'dark';

interface ScrollShowcaseProps {
  jumpRequest: { componentId: string; nonce: number } | null;
  onOpenResearch: () => void;
  paused?: boolean;
  theme: ThemePreference;
  onCycleTheme: () => void;
}

export const ScrollShowcase: React.FC<ScrollShowcaseProps> = ({
  jumpRequest,
  onOpenResearch,
  paused = false,
  theme,
  onCycleTheme,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const explodeRef = useRef<number>(0);
  const percentTextRef = useRef<HTMLSpanElement | null>(null);
  const sliderRef = useRef<HTMLInputElement | null>(null);
  const dirBadgeRef = useRef<HTMLSpanElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const prevProgressRef = useRef<number>(0);

  const [chapter, setChapter] = useState<number>(0);
  const [manualExplode, setManualExplode] = useState<number | null>(null);
  const [freeOrbit, setFreeOrbit] = useState(false);
  const [resetNonce, setResetNonce] = useState(0);
  const [pipelineMode, setPipelineMode] = useState<ActivePipelineMode>('idle');

  const manualRef = useRef<number | null>(null);
  useEffect(() => {
    manualRef.current = manualExplode;
    if (manualExplode !== null) {
      explodeRef.current = manualExplode;
      if (percentTextRef.current) {
        percentTextRef.current.textContent = `${Math.round(manualExplode * 100)}%`;
      }
      if (sliderRef.current) {
        sliderRef.current.value = String(Math.round(manualExplode * 100));
      }
    }
  }, [manualExplode]);

  const scrollToChapter = (targetChapter: number) => {
    const el = trackRef.current;
    if (!el) return;
    setManualExplode(null);
    setResetNonce((n) => n + 1);
    const scrollable = el.offsetHeight - window.innerHeight;
    let targetRatio = 0;
    if (targetChapter === 0) {
      targetRatio = 0;
    } else if (targetChapter === TOTAL_CHAPTERS - 1) {
      targetRatio = 0.94;
    } else {
      const compIdx = targetChapter - 1;
      targetRatio = 0.13 + ((compIdx + 0.5) / HARDWARE_COMPONENTS.length) * (0.88 - 0.13);
    }
    const top = el.offsetTop + targetRatio * scrollable;
    window.scrollTo({ top, behavior: 'smooth' });
  };

  useEffect(() => {
    if (!jumpRequest) return;
    const idx = HARDWARE_COMPONENTS.findIndex((c) => c.id === jumpRequest.componentId);
    if (idx >= 0) {
      scrollToChapter(idx + 1);
    } else {
      scrollToChapter(0);
    }
  }, [jumpRequest]);

  useEffect(() => {
    let ticking = false;
    let lastChapter = -1;

    const updateOnScroll = () => {
      ticking = false;
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      const progress = Math.max(0, Math.min(1, -rect.top / scrollable));

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${progress})`;
      }

      const delta = progress - prevProgressRef.current;
      prevProgressRef.current = progress;
      if (dirBadgeRef.current && Math.abs(delta) > 0.0005) {
        dirBadgeRef.current.textContent = delta >= 0 ? '↓ DISASSEMBLING' : '↑ REASSEMBLING';
      }

      let autoExplode = 0;
      if (progress <= 0.06) {
        autoExplode = 0;
      } else if (progress < 0.16) {
        const t = (progress - 0.06) / 0.1;
        autoExplode = t * t * (3 - 2 * t);
      } else {
        autoExplode = 1;
      }

      if (manualRef.current === null) {
        explodeRef.current = autoExplode;
        const pct = Math.round(autoExplode * 100);
        if (percentTextRef.current) {
          percentTextRef.current.textContent = `${pct}%`;
        }
        if (sliderRef.current) {
          sliderRef.current.value = String(pct);
        }
      }

      let nextChapter = 0;
      if (progress < 0.13) {
        nextChapter = 0;
      } else if (progress >= 0.88) {
        nextChapter = TOTAL_CHAPTERS - 1;
      } else {
        const slice = (progress - 0.13) / (0.88 - 0.13);
        const idx = Math.min(
          HARDWARE_COMPONENTS.length - 1,
          Math.max(0, Math.floor(slice * HARDWARE_COMPONENTS.length))
        );
        nextChapter = idx + 1;
      }

      if (nextChapter !== lastChapter) {
        lastChapter = nextChapter;
        setChapter(nextChapter);
      }
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(updateOnScroll);
      }
    };

    updateOnScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const isHero = chapter === 0;
  const isOverview = chapter === TOTAL_CHAPTERS - 1;
  const activeIndex = chapter >= 1 && chapter <= HARDWARE_COMPONENTS.length ? chapter - 1 : -1;
  const activeSpec = activeIndex >= 0 ? HARDWARE_COMPONENTS[activeIndex] : null;

  const themeIcon =
    theme === 'light' ? (
      <Sun className="h-3.5 w-3.5" />
    ) : theme === 'dark' ? (
      <Moon className="h-3.5 w-3.5" />
    ) : (
      <Monitor className="h-3.5 w-3.5" />
    );

  return (
    <section
      id="showcase"
      ref={trackRef}
      className="relative w-full bg-[var(--bg-stage)]"
      style={{ height: `${TOTAL_CHAPTERS * 95}vh` }}
    >
      <div className="sticky top-0 flex h-screen w-full flex-col overflow-hidden bg-[var(--bg-stage)]">
        {/* Commercial Navigation Header Bar */}
        <header className="relative z-30 flex shrink-0 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 sm:px-8">
          <div className="flex items-center gap-3">
            <SensoryLogo className="h-10 w-10 shrink-0" />
            <div>
              <div className="font-display text-base font-extrabold tracking-tight text-[var(--text-main)] sm:text-lg">
                Sensory Steps
              </div>
              <div className="hidden font-sans text-[11px] font-medium text-[var(--text-muted)] sm:block">
                Assistive AI Smart Glasses
              </div>
            </div>
          </div>

          <nav className="hidden items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-page)] p-1 text-xs font-semibold lg:flex">
            <button
              type="button"
              onClick={() => scrollToChapter(0)}
              className="rounded-full bg-[var(--bg-surface)] px-3.5 py-1.5 text-[var(--brand-blue-text)] shadow-xs transition hover:bg-[var(--bg-accent-soft)]"
            >
              3D Product
            </button>
            <a
              href="#capabilities"
              className="rounded-full px-3.5 py-1.5 text-[var(--text-muted)] transition hover:text-[var(--text-main)]"
            >
              Capabilities
            </a>
            <a
              href="#pricing"
              className="rounded-full px-3.5 py-1.5 text-[var(--text-muted)] transition hover:text-[var(--text-main)]"
            >
              Pricing
            </a>
            <a
              href="#contact"
              className="rounded-full px-3.5 py-1.5 text-[var(--text-muted)] transition hover:text-[var(--text-main)]"
            >
              Contact
            </a>
            <button
              type="button"
              onClick={onOpenResearch}
              className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-surface)] hover:text-[var(--brand-blue-text)]"
            >
              <BookOpen className="h-3.5 w-3.5" />
              Research & IP
            </button>
          </nav>

          <div className="flex items-center gap-2">
            {/* Auto System / Light / Dark Theme Switcher */}
            <button
              type="button"
              onClick={onCycleTheme}
              title={`Theme: ${theme.toUpperCase()} (click to switch Auto / Light / Dark)`}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-card)] bg-[var(--bg-surface-alt)] px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase text-[var(--text-muted)] transition hover:border-[var(--brand-blue)] hover:text-[var(--brand-blue-text)]"
            >
              {themeIcon}
              <span className="hidden sm:inline">{theme}</span>
            </button>

            <button
              type="button"
              onClick={onOpenResearch}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-card)] bg-[var(--bg-surface-alt)] px-3 py-1.5 text-xs font-semibold text-[var(--text-main)] lg:hidden"
            >
              <BookOpen className="h-3.5 w-3.5 text-[var(--brand-blue)]" />
              Research
            </button>

            <div className="flex items-center gap-2 rounded-full border border-[var(--border-card)] bg-[var(--bg-accent-soft)] px-3.5 py-1.5 text-xs">
              <span
                ref={dirBadgeRef}
                className="hidden font-mono text-[10px] font-semibold tracking-wider text-[var(--brand-blue-text)] sm:inline"
              >
                ↓ DISASSEMBLING
              </span>
              <span className="hidden h-3 w-px bg-[var(--border-accent)] sm:inline-block" />
              <span className="font-mono text-[11px] font-bold text-[var(--text-main)]">
                EXPLODE{' '}
                <span ref={percentTextRef} className="text-[var(--brand-blue-text)]">
                  0%
                </span>
              </span>
            </div>
          </div>

          <div
            ref={progressBarRef}
            className="absolute bottom-0 left-0 h-[2.5px] w-full origin-left bg-gradient-to-r from-[#0064E0] via-[#0866FF] to-[#00A8FF]"
            style={{ transform: 'scaleX(0)' }}
          />
        </header>

        {/* PHYSICALLY SEPARATED DUAL-PANEL WORKSPACE */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 p-3 sm:gap-4 sm:p-4 lg:grid-cols-12 lg:gap-5 lg:p-5">
          {/* LEFT DEDICATED PRODUCT PANEL */}
          <div className="no-scrollbar flex min-h-0 flex-col justify-center overflow-y-auto rounded-3xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-5 shadow-sm sm:p-7 lg:col-span-5">
            {isHero && (
              <div key="hero" className="animate-card-in space-y-4">
                <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-accent)] bg-[var(--bg-accent-soft)] px-3.5 py-1 font-mono text-[11px] font-semibold text-[var(--brand-blue-text)]">
                  <Sparkles className="h-3.5 w-3.5" />
                  OFFLINE WEARABLE AI · ₹{PROJECT_META.totalCostRs.toLocaleString('en-IN')} BOM
                </div>

                <h1 className="font-display text-3xl font-extrabold leading-[1.06] tracking-tight text-[var(--text-main)] sm:text-4xl xl:text-[2.95rem]">
                  Sight Turned into{' '}
                  <span className="bg-gradient-to-r from-[#0064E0] via-[#0866FF] to-[#00A8FF] bg-clip-text text-transparent">
                    Spoken Clarity.
                  </span>
                </h1>

                <p className="font-sans text-sm leading-relaxed text-[var(--text-muted)] sm:text-[15px]">
                  <span className="font-semibold text-[var(--text-main)]">
                    Offline edge-AI smart glasses
                  </span>{' '}
                  combining a{' '}
                  <span className="rounded bg-[var(--bg-green-soft)] px-1.5 py-0.5 font-semibold text-[var(--text-green)]">
                    Pi Zero 2 W
                  </span>
                  , front{' '}
                  <span className="rounded bg-[var(--bg-amber-soft)] px-1.5 py-0.5 font-semibold text-[var(--text-amber)]">
                    NoIR Camera
                  </span>
                  , silent{' '}
                  <span className="rounded bg-[var(--bg-accent-soft)] px-1.5 py-0.5 font-semibold text-[var(--brand-blue-text)]">
                    Touch & Mic
                  </span>
                  , and{' '}
                  <span className="rounded bg-[var(--bg-accent-soft)] px-1.5 py-0.5 font-semibold text-[var(--brand-blue-text)]">
                    Wireless Earbuds
                  </span>
                  .
                </p>

                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'camera', label: 'Camera' },
                    { id: 'pi', label: 'Pi Zero 2 W' },
                    { id: 'touch_mic', label: 'Touch & Mic' },
                    { id: 'battery', label: 'Battery' },
                    { id: 'earbuds', label: 'Wireless Buds' },
                  ].map((chip, idx) => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => {
                        const compIdx = HARDWARE_COMPONENTS.findIndex((c) => c.id === chip.id);
                        if (compIdx >= 0) scrollToChapter(compIdx + 1);
                        else scrollToChapter(idx + 1);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-card)] bg-[var(--bg-surface-alt)] px-3 py-1.5 text-xs font-semibold text-[var(--text-main)] transition hover:border-[var(--brand-blue)] hover:bg-[var(--bg-accent-soft)] hover:text-[var(--brand-blue-text)]"
                    >
                      <span className="text-[var(--brand-blue-text)]">
                        <ComponentIcon id={chip.id} className="h-3.5 w-3.5" />
                      </span>
                      {chip.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => scrollToChapter(1)}
                    className="inline-flex items-center gap-2 rounded-full bg-[var(--brand-blue)] px-5 py-2.5 font-sans text-sm font-semibold text-white shadow-[0_8px_24px_rgba(8,102,255,0.28)] transition hover:bg-[var(--brand-blue-hover)]"
                  >
                    Explore Hardware
                    <ChevronDown className="h-4 w-4 animate-bounce" />
                  </button>
                  <a
                    href="#contact"
                    className="inline-flex items-center gap-2 rounded-full border border-[var(--border-card)] bg-[var(--bg-surface-alt)] px-5 py-2.5 font-sans text-sm font-semibold text-[var(--text-main)] transition hover:border-[var(--brand-blue)] hover:text-[var(--brand-blue-text)]"
                  >
                    Contact Us
                  </a>
                </div>
              </div>
            )}

            {activeSpec && (
              <div key={activeSpec.id} className="animate-card-in space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider"
                      style={{
                        backgroundColor: `${activeSpec.accentColor}22`,
                        color: activeSpec.accentColor,
                      }}
                    >
                      <ComponentIcon id={activeSpec.id} className="h-3.5 w-3.5" />
                      {activeSpec.id === 'touch_mic' && <Fingerprint className="h-3.5 w-3.5" />}
                      {activeSpec.layer}
                    </span>
                    <span className="font-mono text-xs font-semibold text-[var(--text-subtle)]">
                      {activeSpec.stepNumber} / 07
                    </span>
                  </div>
                  {activeSpec.costRs > 0 && (
                    <span className="rounded-full bg-[var(--bg-green-soft)] px-2.5 py-0.5 font-mono text-xs font-bold text-[var(--text-green)]">
                      ₹{activeSpec.costRs.toLocaleString('en-IN')}
                    </span>
                  )}
                </div>

                <div>
                  <h2 className="font-display text-2xl font-bold leading-tight text-[var(--text-main)]">
                    {activeSpec.title}
                  </h2>
                  <p className="font-sans text-xs font-semibold text-[var(--brand-blue-text)]">
                    {activeSpec.subtitle}
                  </p>
                </div>

                <div className="rounded-xl border border-[var(--border-accent)] bg-[var(--bg-info-soft)] px-3 py-2 text-xs font-semibold text-[var(--brand-blue-text)]">
                  ★ {activeSpec.highlight}
                </div>

                <p className="font-sans text-sm leading-relaxed text-[var(--text-muted)]">
                  {activeSpec.description}
                </p>

                <div className="grid grid-cols-2 gap-2">
                  {activeSpec.specs.map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3 py-2"
                    >
                      <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
                        {item.label}
                      </div>
                      <div className="mt-0.5 font-sans text-xs font-semibold text-[var(--text-main)]">
                        {item.value}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="text-xs italic text-[var(--text-muted)]">
                  <span className="not-italic font-bold text-[var(--text-main)]">Design Note: </span>
                  {activeSpec.paperNote}
                </div>

                <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
                  <button
                    type="button"
                    onClick={() => scrollToChapter(activeIndex)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-muted)] transition hover:text-[var(--brand-blue-text)]"
                  >
                    <ChevronUp className="h-3.5 w-3.5" />
                    {activeIndex === 0 ? 'Reassemble' : 'Previous'}
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToChapter(activeIndex + 2)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-blue)] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[var(--brand-blue-hover)]"
                  >
                    {activeIndex < HARDWARE_COMPONENTS.length - 1 ? 'Next Part' : 'Overview'}
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            {isOverview && (
              <div key="overview" className="animate-card-in space-y-4">
                <div className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--brand-blue-text)]">
                  Complete Architecture · 7 Modules
                </div>
                <h2 className="font-display text-2xl font-bold text-[var(--text-main)] sm:text-3xl">
                  Open, Modular & Wireless
                </h2>
                <p className="font-sans text-sm leading-relaxed text-[var(--text-muted)]">
                  Eye-level camera in front, Pi Zero 2 W on the right temple, touch + Li-Po power on
                  the left, and true wireless earbuds for clear spoken cues.
                </p>
                <div className="flex flex-wrap gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => scrollToChapter(0)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-card)] bg-[var(--bg-surface-alt)] px-4 py-2 text-xs font-semibold text-[var(--text-main)] transition hover:border-[var(--brand-blue)] hover:text-[var(--brand-blue-text)]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reassemble
                  </button>
                  <a
                    href="#capabilities"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-blue)] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[var(--brand-blue-hover)]"
                  >
                    Capabilities & Pricing ↓
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT FRAMED 360° 3D STUDIO WINDOW */}
          <div className="relative min-h-[260px] overflow-hidden rounded-3xl border border-[var(--border-card)] bg-meta-studio bg-meta-grid shadow-inner lg:col-span-7">
            <div className="pointer-events-none absolute left-4 top-3.5 z-20 inline-flex items-center gap-1.5 rounded-full border border-[var(--border-card)] bg-[var(--bg-surface)] px-3 py-1 text-[11px] font-semibold text-[var(--text-muted)] shadow-2xs">
              <Move3d className="h-3.5 w-3.5 text-[var(--brand-blue-text)]" />
              <span>360° Interactive Studio · Drag to Spin</span>
            </div>

            <GlassesCanvas
              explodeRef={explodeRef}
              activeIndex={activeIndex}
              freeOrbit={freeOrbit}
              resetNonce={resetNonce}
              pipelineMode={pipelineMode}
              paused={paused}
              onSelectComponent={(idx) => scrollToChapter(idx + 1)}
            />
          </div>
        </div>

        {/* BOTTOM CONTROL BAR */}
        <div className="z-30 flex shrink-0 items-center justify-center border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5">
          <div className="flex flex-wrap items-center justify-center gap-2.5 text-xs sm:gap-3">
            <div className="flex items-center gap-1.5">
              {Array.from({ length: TOTAL_CHAPTERS }).map((_, idx) => {
                const isCur = chapter === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => scrollToChapter(idx)}
                    aria-label={`Jump to stage ${idx}`}
                    className={`h-2 rounded-full transition-all duration-300 ${
                      isCur
                        ? 'w-6 bg-[var(--brand-blue)]'
                        : 'w-2 bg-[var(--border-card)] hover:bg-[var(--text-subtle)]'
                    }`}
                  />
                );
              })}
            </div>

            <div className="hidden h-4 w-px bg-[var(--border-subtle)] sm:block" />

            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Explode
              </span>
              <input
                ref={sliderRef}
                type="range"
                min={0}
                max={100}
                defaultValue={0}
                onChange={(e) => setManualExplode(Number(e.target.value) / 100)}
                aria-label="Manual disassembly slider"
                className="h-1.5 w-24 cursor-pointer accent-[#0866FF] sm:w-28"
              />
              {manualExplode !== null && (
                <button
                  type="button"
                  onClick={() => setManualExplode(null)}
                  className="rounded-full bg-[var(--bg-accent-soft)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--brand-blue-text)]"
                >
                  Sync
                </button>
              )}
            </div>

            <div className="hidden h-4 w-px bg-[var(--border-subtle)] md:block" />

            <div className="hidden items-center gap-1.5 md:flex">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Trace:
              </span>
              {(
                [
                  { id: 'ocr', label: 'OCR', icon: <Aperture className="h-3 w-3" /> },
                  { id: 'detect', label: 'Detect', icon: <Zap className="h-3 w-3" /> },
                  { id: 'translate', label: 'Touch/Mic', icon: <Hand className="h-3 w-3" /> },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPipelineMode((prev) => (prev === m.id ? 'idle' : m.id))}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                    pipelineMode === m.id
                      ? 'bg-[var(--brand-blue)] text-white shadow-xs'
                      : 'bg-[var(--bg-pill)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  {m.icon}
                  {m.label}
                </button>
              ))}
            </div>

            <div className="hidden h-4 w-px bg-[var(--border-subtle)] sm:block" />

            <button
              type="button"
              onClick={() => setFreeOrbit((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                freeOrbit
                  ? 'bg-[var(--bg-green-soft)] text-[var(--text-green)] ring-1 ring-emerald-500/40'
                  : 'bg-[var(--bg-pill)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              {freeOrbit ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
              {freeOrbit ? 'Zoom + 360° ON' : '360° Drag ON'}
            </button>

            <button
              type="button"
              onClick={() => {
                setFreeOrbit(false);
                setResetNonce((n) => n + 1);
              }}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-card)] bg-[var(--bg-surface-alt)] px-2.5 py-1 text-[11px] font-semibold text-[var(--brand-blue-text)] transition hover:bg-[var(--bg-accent-soft)]"
            >
              <RotateCcw className="h-3 w-3" />
              Center
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
