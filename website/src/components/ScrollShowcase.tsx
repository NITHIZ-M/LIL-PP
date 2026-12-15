import React, { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  Aperture,
  BatteryCharging,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Fingerprint,
  Hand,
  Lock,
  Maximize2,
  Minimize2,
  Monitor,
  Moon,
  Move3d,
  RotateCcw,
  RotateCw,
  Sparkles,
  Sun,
  Unlock,
  Zap,
} from 'lucide-react';
import type { ActivePipelineMode } from './GlassesCanvas';
import { ComponentIcon } from './ComponentIcon';
import { SensoryLogo } from './SensoryLogo';
import { HARDWARE_COMPONENTS, PROJECT_META } from '../data/projectData';
import {
  createSmoothScrollController,
  type ScrollMotionState,
  type SmoothScrollController,
} from '../utils/smoothScroll';

const GlassesCanvas = lazy(() =>
  import('./GlassesCanvas').then((m) => ({ default: m.GlassesCanvas }))
);

const TOTAL_CHAPTERS = HARDWARE_COMPONENTS.length + 2;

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
  const studioRef = useRef<HTMLDivElement | null>(null);
  const explodeRef = useRef<number>(0);
  const scrollMotionRef = useRef<ScrollMotionState>({
    progress: 0,
    direction: 1,
  });
  const smoothScrollRef = useRef<SmoothScrollController | null>(null);
  const pausedRef = useRef<boolean>(paused);
  const isFullscreenRef = useRef<boolean>(false);
  const freeOrbitRef = useRef<boolean>(false);
  const prevFreeOrbitRef = useRef<boolean>(false);
  const percentTextRef = useRef<HTMLSpanElement | null>(null);
  const fsPercentTextRef = useRef<HTMLSpanElement | null>(null);
  const sliderRef = useRef<HTMLInputElement | null>(null);
  const fsSliderRef = useRef<HTMLInputElement | null>(null);
  const dirBadgeRef = useRef<HTMLSpanElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const fsProgressBarRef = useRef<HTMLDivElement | null>(null);
  const prevProgressRef = useRef<number>(0);
  const applyProgressRef = useRef<((p: number) => void) | null>(null);
  const startFsGlideRef = useRef<((targetP: number) => void) | null>(null);
  const fsProgressRef = useRef<number>(0);
  const fsTargetProgressRef = useRef<number>(0);
  const chapterRef = useRef<number>(0);

  const [chapter, setChapter] = useState<number>(0);
  const [scrollDir, setScrollDir] = useState<'down' | 'up'>('down');
  const [manualExplode, setManualExplode] = useState<number | null>(null);
  const [freeOrbit, setFreeOrbit] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showFsCard, setShowFsCard] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [resetNonce, setResetNonce] = useState(0);
  const [pipelineMode, setPipelineMode] = useState<ActivePipelineMode>('idle');
  const [trackHeightVh, setTrackHeightVh] = useState<number>(() =>
    typeof window !== 'undefined' && window.innerWidth < 1024 ? 250 : 340
  );

  useEffect(() => {
    const syncTrackHeight = () => {
      setTrackHeightVh(window.innerWidth < 1024 ? 250 : 340);
    };
    window.addEventListener('resize', syncTrackHeight, { passive: true });
    return () => window.removeEventListener('resize', syncTrackHeight);
  }, []);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    freeOrbitRef.current = freeOrbit;
  }, [freeOrbit]);

  useEffect(() => {
    chapterRef.current = chapter;
  }, [chapter]);

  useEffect(() => {
    isFullscreenRef.current = isFullscreen;
    if (isFullscreen) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      const curP = scrollMotionRef.current.progress;
      fsProgressRef.current = curP;
      fsTargetProgressRef.current = curP;
      const pct = String(Math.round(explodeRef.current * 100));
      if (fsSliderRef.current) fsSliderRef.current.value = pct;
      if (fsPercentTextRef.current) fsPercentTextRef.current.textContent = `${pct}%`;
      if (fsProgressBarRef.current) fsProgressBarRef.current.style.transform = `scaleX(${curP})`;
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [isFullscreen]);

  const syncPageToFsProgress = useCallback(() => {
    const el = trackRef.current;
    if (!el || !smoothScrollRef.current) return;
    const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
    const destY = el.offsetTop + fsProgressRef.current * scrollable;
    smoothScrollRef.current.scrollTo(destY, true);
  }, []);

  const enterFullscreen = useCallback(async () => {
    prevFreeOrbitRef.current = freeOrbitRef.current;
    // Start fullscreen in Scroll Tour + 360° Drag mode so scrolling glides smoothly through 3D stages
    setFreeOrbit(false);
    setShowFsCard(true);
    setIsFullscreen(true);
    const el = studioRef.current;
    if (el && typeof el.requestFullscreen === 'function' && !document.fullscreenElement) {
      try {
        await el.requestFullscreen();
      } catch {
        // Fallback viewport-fullscreen overlay remains active
      }
    }
  }, []);

  const exitFullscreen = useCallback(async () => {
    syncPageToFsProgress();
    setIsFullscreen(false);
    setAutoRotate(false);
    setFreeOrbit(prevFreeOrbitRef.current);
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // Ignore if already exited
      }
    }
  }, [syncPageToFsProgress]);

  const toggleFullscreen = () => {
    if (isFullscreen) {
      void exitFullscreen();
    } else {
      void enterFullscreen();
    }
  };

  const handleBoundedSliderChange = (rawPct: string) => {
    const num = Number(rawPct);
    const clamped = Number.isFinite(num) ? Math.max(0, Math.min(1, num / 100)) : 0;
    setManualExplode(clamped);
  };

  const scrollToChapter = useCallback((targetChapter: number) => {
    const el = trackRef.current;
    if (!el) return;
    setManualExplode(null);
    setResetNonce((n) => n + 1);
    let targetRatio = 0;
    if (targetChapter === 0) {
      targetRatio = 0;
    } else if (targetChapter === TOTAL_CHAPTERS - 1) {
      targetRatio = 0.94;
    } else {
      const compIdx = targetChapter - 1;
      targetRatio = 0.13 + ((compIdx + 0.5) / HARDWARE_COMPONENTS.length) * (0.88 - 0.13);
    }

    if (isFullscreenRef.current && startFsGlideRef.current) {
      startFsGlideRef.current(targetRatio);
      return;
    }

    const scrollable = el.offsetHeight - window.innerHeight;
    const top = el.offsetTop + targetRatio * scrollable;
    if (smoothScrollRef.current) {
      smoothScrollRef.current.scrollTo(top);
    } else {
      window.scrollTo({ top, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement && isFullscreenRef.current) {
        syncPageToFsProgress();
        setIsFullscreen(false);
        setAutoRotate(false);
        setFreeOrbit(prevFreeOrbitRef.current);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreenRef.current && !document.fullscreenElement) {
        syncPageToFsProgress();
        setIsFullscreen(false);
        setAutoRotate(false);
        setFreeOrbit(prevFreeOrbitRef.current);
        return;
      }
      if (isFullscreenRef.current && !pausedRef.current) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
          if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
            e.preventDefault();
            scrollToChapter(Math.min(TOTAL_CHAPTERS - 1, chapterRef.current + 1));
            return;
          }
          if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
            e.preventDefault();
            scrollToChapter(Math.max(0, chapterRef.current - 1));
            return;
          }
        }
      }
      if ((e.key === 'f' || e.key === 'F') && !pausedRef.current) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        e.preventDefault();
        if (isFullscreenRef.current) {
          void exitFullscreen();
        } else {
          void enterFullscreen();
        }
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [enterFullscreen, exitFullscreen, scrollToChapter, syncPageToFsProgress]);

  const manualRef = useRef<number | null>(null);
  useEffect(() => {
    manualRef.current = manualExplode;
    if (manualExplode !== null) {
      explodeRef.current = manualExplode;
      const pct = Math.round(manualExplode * 100);
      if (percentTextRef.current) {
        percentTextRef.current.textContent = `${pct}%`;
      }
      if (fsPercentTextRef.current) {
        fsPercentTextRef.current.textContent = `${pct}%`;
      }
      if (sliderRef.current) {
        sliderRef.current.value = String(pct);
      }
      if (fsSliderRef.current) {
        fsSliderRef.current.value = String(pct);
      }
    }
  }, [manualExplode]);

  useEffect(() => {
    if (!jumpRequest) return;
    const idx = HARDWARE_COMPONENTS.findIndex((c) => c.id === jumpRequest.componentId);
    if (idx >= 0) {
      scrollToChapter(idx + 1);
    } else {
      scrollToChapter(0);
    }
  }, [jumpRequest, scrollToChapter]);

  useEffect(() => {
    let lastChapter = -1;
    let pendingChapter = -1;
    let chapterTimer = 0;
    let lastDir: 'down' | 'up' = 'down';
    let lastPct = -1;
    let cachedTop = 0;
    let cachedScrollable = 1;

    const measureTrack = () => {
      const el = trackRef.current;
      if (!el) return;
      cachedTop = el.offsetTop;
      cachedScrollable = Math.max(1, el.offsetHeight - window.innerHeight);
    };

    const applyProgress = (rawProgress: number) => {
      const progress = Math.max(0, Math.min(1, rawProgress));

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${progress})`;
      }
      if (fsProgressBarRef.current) {
        fsProgressBarRef.current.style.transform = `scaleX(${progress})`;
      }

      const delta = progress - prevProgressRef.current;
      prevProgressRef.current = progress;

      if (Math.abs(delta) > 0.00015) {
        const nextDir: 'down' | 'up' = delta >= 0 ? 'down' : 'up';
        scrollMotionRef.current.direction = delta >= 0 ? 1 : -1;
        if (nextDir !== lastDir) {
          lastDir = nextDir;
          if (dirBadgeRef.current) {
            dirBadgeRef.current.textContent = delta >= 0 ? '↓ DISASSEMBLING' : '↑ REASSEMBLING';
          }
          setScrollDir(nextDir);
        }
      }

      scrollMotionRef.current.progress = progress;

      // Smoothly ramp explode between 0.04 and 0.17 for organic disassembly
      let autoExplode = 0;
      if (progress <= 0.04) {
        autoExplode = 0;
      } else if (progress < 0.17) {
        const t = (progress - 0.04) / 0.13;
        autoExplode = t * t * t * (t * (t * 6 - 15) + 10);
      } else {
        autoExplode = 1;
      }

      if (manualRef.current === null) {
        explodeRef.current = autoExplode;
        const pct = Math.round(autoExplode * 100);
        if (pct !== lastPct) {
          lastPct = pct;
          if (percentTextRef.current) {
            percentTextRef.current.textContent = `${pct}%`;
          }
          if (fsPercentTextRef.current) {
            fsPercentTextRef.current.textContent = `${pct}%`;
          }
          if (sliderRef.current) {
            sliderRef.current.value = String(pct);
          }
          if (fsSliderRef.current) {
            fsSliderRef.current.value = String(pct);
          }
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
        if (Math.abs(delta) >= 0.015) {
          // Defer intermediate React card mounts during very fast scroll flicks
          pendingChapter = nextChapter;
          if (!chapterTimer) {
            chapterTimer = window.setTimeout(() => {
              chapterTimer = 0;
              if (pendingChapter !== lastChapter) {
                lastChapter = pendingChapter;
                setChapter(pendingChapter);
              }
            }, 60);
          }
        } else {
          if (chapterTimer) {
            window.clearTimeout(chapterTimer);
            chapterTimer = 0;
          }
          lastChapter = nextChapter;
          setChapter(nextChapter);
        }
      }
    };

    applyProgressRef.current = applyProgress;

    const syncAtScrollY = (scrollY: number) => {
      if (isFullscreenRef.current) return;
      const progress = Math.max(0, Math.min(1, (scrollY - cachedTop) / cachedScrollable));
      applyProgress(progress);
    };

    measureTrack();
    syncAtScrollY(window.scrollY);

    const controller = createSmoothScrollController({
      isPaused: () => pausedRef.current || isFullscreenRef.current,
      shouldBypassTarget: (target) =>
        target instanceof HTMLElement && Boolean(target.closest('[data-orbit-zoom="true"]')),
      onScrollTick: syncAtScrollY,
    });
    smoothScrollRef.current = controller;

    const ro = new ResizeObserver(() => {
      measureTrack();
      syncAtScrollY(window.scrollY);
    });
    if (trackRef.current) ro.observe(trackRef.current);

    return () => {
      if (chapterTimer) window.clearTimeout(chapterTimer);
      applyProgressRef.current = null;
      ro.disconnect();
      controller.destroy();
      smoothScrollRef.current = null;
    };
  }, []);

  // Smooth virtual wheel scroll tour & quintic chapter glide inside Full Screen 3D Studio
  useEffect(() => {
    if (!isFullscreen) {
      startFsGlideRef.current = null;
      return;
    }

    const studioEl = studioRef.current;
    if (!studioEl) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let rafId = 0;
    let animating = false;
    let lastTime = performance.now();
    let glideActive = false;
    let glideStartP = 0;
    let glideEndP = 0;
    let glideStartTime = 0;
    let glideDuration = 720;

    const easeInOutQuint = (t: number) =>
      t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;

    const stopLoop = () => {
      animating = false;
      glideActive = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.05);
      lastTime = now;

      if (glideActive) {
        const t = Math.min(1, (now - glideStartTime) / glideDuration);
        const eased = easeInOutQuint(t);
        const curP = glideStartP + (glideEndP - glideStartP) * eased;
        fsProgressRef.current = curP;
        fsTargetProgressRef.current = curP;
        applyProgressRef.current?.(curP);

        if (t >= 1) {
          glideActive = false;
          animating = false;
          rafId = 0;
          return;
        }
        rafId = requestAnimationFrame(tick);
        return;
      }

      const diff = fsTargetProgressRef.current - fsProgressRef.current;
      const alpha = 1 - Math.exp(-5.4 * dt);
      let step = diff * alpha;
      const maxStep = 0.18 * dt;
      if (Math.abs(step) > maxStep) {
        step = Math.sign(step) * maxStep;
      }
      fsProgressRef.current = Math.max(0, Math.min(1, fsProgressRef.current + step));
      applyProgressRef.current?.(fsProgressRef.current);

      if (Math.abs(fsTargetProgressRef.current - fsProgressRef.current) < 0.00015) {
        fsProgressRef.current = fsTargetProgressRef.current;
        applyProgressRef.current?.(fsProgressRef.current);
        animating = false;
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    const ensureLoop = () => {
      if (animating) return;
      animating = true;
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    };

    startFsGlideRef.current = (targetP: number) => {
      const clamped = Math.max(0, Math.min(1, targetP));
      if (reducedMotion.matches) {
        stopLoop();
        fsProgressRef.current = clamped;
        fsTargetProgressRef.current = clamped;
        applyProgressRef.current?.(clamped);
        return;
      }
      const dist = Math.abs(clamped - fsProgressRef.current);
      if (dist < 0.001) return;
      glideStartP = fsProgressRef.current;
      glideEndP = clamped;
      glideStartTime = performance.now();
      glideDuration = Math.min(1500, Math.max(760, 680 + dist * 780));
      glideActive = true;
      ensureLoop();
    };

    const onStudioWheel = (e: WheelEvent) => {
      // When Zoom + 360° is active or user holds Ctrl/Meta, let OrbitControls handle zoom
      if (freeOrbitRef.current || e.ctrlKey || e.metaKey || pausedRef.current) return;

      let dy = e.deltaY;
      if (e.deltaMode === 1) dy *= 32;
      else if (e.deltaMode === 2) dy *= window.innerHeight * 0.85;
      if (Math.abs(dy) < 0.01) return;

      e.preventDefault();
      if (glideActive) {
        glideActive = false;
        fsTargetProgressRef.current = fsProgressRef.current;
      }

      const scaledDy = dy * 0.78;
      const clampedDy = Math.sign(scaledDy) * Math.min(Math.abs(scaledDy), 92);
      const dp = clampedDy / 5200;
      const maxLead = 0.085;
      const nextTarget = fsTargetProgressRef.current + dp;
      const bounded = Math.max(
        fsProgressRef.current - maxLead,
        Math.min(fsProgressRef.current + maxLead, nextTarget)
      );
      fsTargetProgressRef.current = Math.max(0, Math.min(1, bounded));
      ensureLoop();
    };

    studioEl.addEventListener('wheel', onStudioWheel, { passive: false });
    return () => {
      stopLoop();
      startFsGlideRef.current = null;
      studioEl.removeEventListener('wheel', onStudioWheel);
    };
  }, [isFullscreen]);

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
      style={{ height: `${trackHeightVh}vh` }}
    >
      <div className="sticky top-0 flex h-[100dvh] w-full max-w-full min-w-0 flex-col overflow-hidden bg-[var(--bg-stage)]">
        {/* Commercial Navigation Header Bar */}
        <header className="relative z-30 flex w-full min-w-0 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 px-3 py-2 backdrop-blur-md sm:px-8 sm:py-2.5">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <SensoryLogo className="h-8 w-8 shrink-0 sm:h-10 sm:w-10" />
            <div className="min-w-0">
              <div className="truncate font-display text-sm font-extrabold tracking-tight text-[var(--text-main)] sm:text-lg">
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

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Auto System / Light / Dark Theme Switcher */}
            <button
              type="button"
              onClick={onCycleTheme}
              title={`Theme: ${theme.toUpperCase()} (click to switch Auto / Light / Dark)`}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-card)] bg-[var(--bg-surface-alt)] px-2 py-1.5 font-mono text-[10px] font-semibold uppercase text-[var(--text-muted)] transition hover:border-[var(--brand-blue)] hover:text-[var(--brand-blue-text)] sm:px-2.5"
            >
              {themeIcon}
              <span className="hidden sm:inline">{theme}</span>
            </button>

            <button
              type="button"
              onClick={onOpenResearch}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-card)] bg-[var(--bg-surface-alt)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-main)] sm:px-3 sm:text-xs lg:hidden"
            >
              <BookOpen className="h-3.5 w-3.5 text-[var(--brand-blue)]" />
              Research
            </button>

            <div className="flex items-center gap-1.5 rounded-full border border-[var(--border-card)] bg-[var(--bg-accent-soft)] px-2.5 py-1 text-[11px] sm:gap-2 sm:px-3.5 sm:py-1.5 sm:text-xs">
              <span
                ref={dirBadgeRef}
                className="hidden font-mono text-[10px] font-semibold tracking-wider text-[var(--brand-blue-text)] sm:inline"
              >
                ↓ DISASSEMBLING
              </span>
              <span className="hidden h-3 w-px bg-[var(--border-accent)] sm:inline-block" />
              <span className="font-mono text-[10px] font-bold text-[var(--text-main)] sm:text-[11px]">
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
        <div className="grid min-h-0 flex-1 min-w-0 grid-cols-1 grid-rows-[auto_minmax(250px,1fr)] gap-2 p-2 sm:gap-4 sm:p-4 lg:grid-cols-12 lg:grid-rows-1 lg:gap-5 lg:p-5">
          {/* LEFT DEDICATED PRODUCT PANEL */}
          <div className="no-scrollbar flex min-h-0 min-w-0 flex-col overflow-y-auto rounded-2xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-3.5 shadow-sm sm:rounded-3xl sm:p-7 lg:col-span-5">
            <div className="w-full min-w-0 lg:my-auto">
            {isHero && (
              <div
                key="hero"
                className={`${scrollDir === 'down' ? 'animate-card-down' : 'animate-card-up'} space-y-2 sm:space-y-4`}
              >
                <div className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[var(--border-accent)] bg-[var(--bg-accent-soft)] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--brand-blue-text)] sm:gap-2 sm:px-3.5 sm:py-1 sm:text-[11px]">
                  <Sparkles className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                  <span className="truncate">
                    OFFLINE WEARABLE AI · ₹{PROJECT_META.totalCostRs.toLocaleString('en-IN')} BOM
                  </span>
                </div>

                <h1 className="font-display text-[1.45rem] font-extrabold leading-[1.08] tracking-tight text-[var(--text-main)] sm:text-4xl xl:text-[2.95rem]">
                  Sight Turned into{' '}
                  <span className="bg-gradient-to-r from-[#0064E0] via-[#0866FF] to-[#00A8FF] bg-clip-text text-transparent">
                    Spoken Clarity.
                  </span>
                </h1>

                <p className="font-sans text-xs leading-snug text-[var(--text-muted)] sm:text-[15px] sm:leading-relaxed">
                  <span className="font-semibold text-[var(--text-main)]">
                    Offline edge-AI smart glasses
                  </span>{' '}
                  combining a{' '}
                  <span className="rounded bg-[var(--bg-green-soft)] px-1 py-0.5 font-semibold text-[var(--text-green)]">
                    Pi Zero 2 W
                  </span>
                  , front{' '}
                  <span className="rounded bg-[var(--bg-amber-soft)] px-1 py-0.5 font-semibold text-[var(--text-amber)]">
                    NoIR Camera
                  </span>
                  ,{' '}
                  <span className="rounded bg-[var(--bg-accent-soft)] px-1 py-0.5 font-semibold text-[var(--brand-blue-text)]">
                    Touch & Mic
                  </span>
                  , and{' '}
                  <span className="rounded bg-[var(--bg-accent-soft)] px-1 py-0.5 font-semibold text-[var(--brand-blue-text)]">
                    Wireless Earbuds
                  </span>
                  .
                </p>

                <div className="hidden flex-wrap gap-2 sm:flex">
                  {[
                    { id: 'camera', label: 'Camera' },
                    { id: 'pi', label: 'Pi Zero 2 W' },
                    { id: 'touch_mic', label: 'Touch & Mic' },
                    { id: 'battery', label: 'Battery' },
                    { id: 'wiring', label: 'Wire Loom' },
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

                <div className="flex flex-wrap items-center gap-2 pt-0.5 sm:gap-3 sm:pt-1">
                  <button
                    type="button"
                    onClick={() => scrollToChapter(1)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-blue)] px-3.5 py-1.5 font-sans text-xs font-semibold text-white shadow-[0_8px_24px_rgba(8,102,255,0.28)] transition hover:bg-[var(--brand-blue-hover)] sm:gap-2 sm:px-5 sm:py-2.5 sm:text-sm"
                  >
                    Explore Hardware
                    <ChevronDown className="h-3.5 w-3.5 animate-bounce sm:h-4 sm:w-4" />
                  </button>
                  <a
                    href="#contact"
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-card)] bg-[var(--bg-surface-alt)] px-3.5 py-1.5 font-sans text-xs font-semibold text-[var(--text-main)] transition hover:border-[var(--brand-blue)] hover:text-[var(--brand-blue-text)] sm:gap-2 sm:px-5 sm:py-2.5 sm:text-sm"
                  >
                    Get in Touch
                  </a>
                </div>
              </div>
            )}

            {activeSpec && (
              <div
                key={activeSpec.id}
                className={`${scrollDir === 'down' ? 'animate-card-down' : 'animate-card-up'} space-y-2 sm:space-y-3`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider sm:gap-1.5 sm:px-2.5 sm:py-1 sm:text-[11px]"
                      style={{
                        backgroundColor: `${activeSpec.accentColor}22`,
                        color: activeSpec.accentColor,
                      }}
                    >
                      <ComponentIcon id={activeSpec.id} className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                      {activeSpec.id === 'touch_mic' && (
                        <Fingerprint className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                      )}
                      {activeSpec.layer}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-[var(--text-subtle)] sm:text-xs">
                      {activeSpec.stepNumber} / {String(HARDWARE_COMPONENTS.length).padStart(2, '0')}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {activeSpec.costRs > 0 && (
                      <span className="rounded-full bg-[var(--bg-green-soft)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--text-green)] sm:px-2.5 sm:text-xs">
                        ₹{activeSpec.costRs.toLocaleString('en-IN')}
                      </span>
                    )}
                    <div className="flex items-center gap-1 sm:hidden">
                      <button
                        type="button"
                        onClick={() => scrollToChapter(activeIndex)}
                        aria-label="Previous hardware part"
                        className="rounded-full border border-[var(--border-card)] bg-[var(--bg-surface-alt)] p-1 text-[var(--text-main)]"
                      >
                        <ChevronUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => scrollToChapter(activeIndex + 2)}
                        aria-label="Next hardware part"
                        className="rounded-full border border-[var(--border-card)] bg-[var(--bg-surface-alt)] p-1 text-[var(--text-main)]"
                      >
                        <ChevronDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <h2 className="font-display text-lg font-bold leading-tight text-[var(--text-main)] sm:text-2xl">
                    {activeSpec.title}
                  </h2>
                  <p className="hidden font-sans text-xs font-semibold text-[var(--brand-blue-text)] sm:block">
                    {activeSpec.subtitle}
                  </p>
                </div>

                <div className="rounded-xl border border-[var(--border-accent)] bg-[var(--bg-info-soft)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--brand-blue-text)] sm:px-3 sm:py-2 sm:text-xs">
                  ★ {activeSpec.highlight}
                </div>

                <p className="hidden font-sans text-sm leading-relaxed text-[var(--text-muted)] sm:block">
                  {activeSpec.description}
                </p>

                <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                  {activeSpec.specs.map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-2.5 py-1.5 sm:px-3 sm:py-2"
                    >
                      <div className="font-mono text-[9px] font-semibold uppercase tracking-wider text-[var(--text-subtle)] sm:text-[10px]">
                        {item.label}
                      </div>
                      <div className="mt-0.5 truncate font-sans text-[11px] font-semibold text-[var(--text-main)] sm:whitespace-normal sm:text-xs">
                        {item.value}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hidden text-xs italic text-[var(--text-muted)] lg:block">
                  <span className="not-italic font-bold text-[var(--text-main)]">Design Note: </span>
                  {activeSpec.paperNote}
                </div>

                <div className="hidden items-center justify-between border-t border-[var(--border-subtle)] pt-3 sm:flex">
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
              <div
                key="overview"
                className={`${scrollDir === 'down' ? 'animate-card-down' : 'animate-card-up'} space-y-2.5 sm:space-y-4`}
              >
                <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-accent)] bg-[var(--bg-accent-soft)] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--brand-blue-text)] sm:px-3 sm:py-1 sm:text-[11px]">
                  Complete Architecture · {HARDWARE_COMPONENTS.length} Modules
                </div>
                <h2 className="font-display text-lg font-bold text-[var(--text-main)] sm:text-3xl">
                  Open, Modular &amp; Internally Wired
                </h2>
                <p className="hidden font-sans text-sm leading-relaxed text-[var(--text-muted)] sm:block">
                  Eye-level camera in front, Pi Zero 2 W on the right temple, Li-Po 5V power +
                  touch/mic on the left connected through an internal brow-bridge wire loom, and
                  Bluetooth earbuds for clear spoken cues.
                </p>
                <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                  {[
                    { k: 'Sensing', v: 'NoIR Cam + CSI-2' },
                    { k: 'Compute', v: 'Pi Zero 2 W (Offline)' },
                    { k: 'Power Bus', v: '5V Boost + Brow Loom' },
                    { k: 'Audio & UI', v: 'TWS Buds + Touch/Mic' },
                  ].map((item) => (
                    <div
                      key={item.k}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-2.5 py-1.5 transition hover:border-[var(--border-accent)] sm:px-3 sm:py-2"
                    >
                      <div className="font-mono text-[9px] font-semibold uppercase tracking-wider text-[var(--text-subtle)] sm:text-[10px]">
                        {item.k}
                      </div>
                      <div className="mt-0.5 truncate font-sans text-[11px] font-semibold text-[var(--text-main)] sm:text-xs">
                        {item.v}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2 pt-0.5 sm:gap-3 sm:pt-1">
                  <button
                    type="button"
                    onClick={() => scrollToChapter(0)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-card)] bg-[var(--bg-surface-alt)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-main)] transition hover:border-[var(--brand-blue)] hover:text-[var(--brand-blue-text)] sm:px-4 sm:py-2"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reassemble
                  </button>
                  <a
                    href="#capabilities"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-blue)] px-3.5 py-1.5 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(8,102,255,0.24)] transition hover:bg-[var(--brand-blue-hover)] sm:px-4 sm:py-2"
                  >
                    Pricing &amp; Contact ↓
                  </a>
                </div>
              </div>
            )}
            </div>
          </div>

          {/* RIGHT FRAMED 360° 3D STUDIO WINDOW (EXPANDS SEAMLESSLY TO FULL SCREEN) */}
          <div
            ref={studioRef}
            className={
              isFullscreen
                ? 'animate-fs-in fixed inset-0 z-50 h-[100dvh] w-full overflow-hidden bg-meta-studio bg-meta-grid'
                : 'relative min-h-[250px] min-w-0 overflow-hidden rounded-2xl border border-[var(--border-card)] bg-meta-studio bg-meta-grid shadow-inner sm:rounded-3xl lg:col-span-7'
            }
          >
            {!isFullscreen && (
              <>
                <button
                  type="button"
                  onClick={() => setFreeOrbit((v) => !v)}
                  title={
                    freeOrbit
                      ? 'Switch back to Scroll Page touch mode'
                      : 'Enable free 360° finger drag & pinch zoom'
                  }
                  className={`absolute left-2.5 top-2.5 z-20 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold shadow-2xs transition sm:left-4 sm:top-3.5 sm:px-3 sm:text-[11px] ${
                    freeOrbit
                      ? 'border-emerald-500/40 bg-[var(--bg-green-soft)] text-[var(--text-green)]'
                      : 'border-[var(--border-card)] bg-[var(--bg-surface)]/95 text-[var(--text-muted)] hover:border-[var(--brand-blue)] hover:text-[var(--text-main)]'
                  }`}
                >
                  <Move3d className="h-3 w-3 text-[var(--brand-blue-text)] sm:h-3.5 sm:w-3.5" />
                  <span className="sm:hidden">
                    {freeOrbit ? '360° Spin Active' : 'Scroll Page · Tap 360°'}
                  </span>
                  <span className="hidden sm:inline">360° Interactive Studio · Drag to Spin</span>
                </button>

                <button
                  type="button"
                  onClick={toggleFullscreen}
                  title="Open Full Screen 3D View (Shortcut: F)"
                  aria-label="Open Full Screen 3D View"
                  className="absolute right-2.5 top-2.5 z-20 inline-flex items-center gap-1 rounded-full border border-[var(--border-card)] bg-[var(--bg-surface)]/95 px-2.5 py-1 text-[10px] font-semibold text-[var(--text-main)] shadow-sm backdrop-blur-md transition hover:border-[var(--brand-blue)] hover:bg-[var(--bg-accent-soft)] hover:text-[var(--brand-blue-text)] sm:right-4 sm:top-3.5 sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-[11px]"
                >
                  <Maximize2 className="h-3 w-3 text-[var(--brand-blue-text)] sm:h-3.5 sm:w-3.5" />
                  <span>Full Screen</span>
                </button>
              </>
            )}

            {isFullscreen && (
              <>
                {/* FULL SCREEN TOP SCROLL PROGRESS HAIRLINE */}
                <div className="pointer-events-none absolute left-0 top-0 z-40 h-[3px] w-full bg-[var(--border-subtle)]/35">
                  <div
                    ref={fsProgressBarRef}
                    className="h-full w-full origin-left bg-gradient-to-r from-[#0064E0] via-[#0866FF] to-[#00A8FF]"
                    style={{ transform: 'scaleX(0)' }}
                  />
                </div>

                {/* FULL SCREEN TOP HUD */}
                <div className="animate-hud-top pointer-events-none absolute inset-x-0 top-0 z-30 flex flex-col gap-2 p-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3 sm:p-6">
                  <div className="pointer-events-auto flex w-full min-w-0 items-center gap-2.5 rounded-2xl border border-[var(--border-card)] bg-[var(--bg-surface)]/90 px-3 py-1.5 shadow-lg backdrop-blur-md sm:w-auto sm:max-w-xl sm:flex-initial sm:gap-3 sm:px-4 sm:py-2.5">
                    <SensoryLogo className="h-7 w-7 shrink-0 sm:h-8 sm:w-8" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-mono text-[9px] font-bold uppercase tracking-wider text-[var(--brand-blue-text)] sm:text-[10px]">
                          {activeSpec
                            ? `Module ${activeSpec.stepNumber}/${String(HARDWARE_COMPONENTS.length).padStart(2, '0')} · ${activeSpec.layer}`
                            : isOverview
                              ? `Overview · ${HARDWARE_COMPONENTS.length} Modules`
                              : 'Full Screen 3D Studio · Scroll to Explore'}
                        </span>
                      </div>
                      <div className="truncate font-display text-xs font-bold text-[var(--text-main)] sm:text-base">
                        {activeSpec
                          ? activeSpec.title
                          : isOverview
                            ? 'Open, Modular & Internally Wired'
                            : 'Assistive AI Smart Glasses'}
                      </div>
                      <div className="hidden truncate text-[11px] text-[var(--text-muted)] sm:block">
                        {activeSpec
                          ? activeSpec.highlight
                          : freeOrbit
                            ? 'Zoom + 360° mode · Scroll to zoom, drag to orbit'
                            : 'Scroll Tour mode · Scroll smoothly to disassemble & inspect, or drag 360°'}
                      </div>
                    </div>
                  </div>

                  <div className="pointer-events-auto flex shrink-0 flex-wrap items-center gap-1.5 sm:gap-2">
                    <button
                      type="button"
                      onClick={onCycleTheme}
                      title={`Theme: ${theme.toUpperCase()} (click to switch Auto / Light / Dark)`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-card)] bg-[var(--bg-surface)]/90 px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase text-[var(--text-muted)] shadow-sm backdrop-blur-md transition hover:border-[var(--brand-blue)] hover:text-[var(--brand-blue-text)] sm:px-3 sm:py-2"
                    >
                      {themeIcon}
                      <span className="hidden sm:inline">{theme}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowFsCard((v) => !v)}
                      className="hidden items-center gap-1.5 rounded-full border border-[var(--border-card)] bg-[var(--bg-surface)]/90 px-3.5 py-2 text-xs font-semibold text-[var(--text-main)] shadow-sm backdrop-blur-md transition hover:border-[var(--brand-blue)] hover:text-[var(--brand-blue-text)] lg:inline-flex"
                    >
                      <span>{showFsCard ? 'Hide Specs' : 'Show Specs'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setAutoRotate((v) => !v)}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold shadow-sm backdrop-blur-md transition sm:gap-1.5 sm:px-3.5 sm:py-2 sm:text-xs ${
                        autoRotate
                          ? 'border-[var(--brand-blue)] bg-[var(--brand-blue)] text-white'
                          : 'border-[var(--border-card)] bg-[var(--bg-surface)]/90 text-[var(--text-main)] hover:border-[var(--brand-blue)]'
                      }`}
                    >
                      <RotateCw className={`h-3.5 w-3.5 ${autoRotate ? 'animate-spin' : ''}`} />
                      <span className="sm:hidden">{autoRotate ? 'Spinning' : 'Spin'}</span>
                      <span className="hidden sm:inline">{autoRotate ? 'Spinning 360°' : 'Auto Spin'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setAutoRotate(false);
                        setFreeOrbit(false);
                        setResetNonce((n) => n + 1);
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border-card)] bg-[var(--bg-surface)]/90 px-2.5 py-1.5 text-[11px] font-semibold text-[var(--brand-blue-text)] shadow-sm backdrop-blur-md transition hover:bg-[var(--bg-accent-soft)] sm:gap-1.5 sm:px-3.5 sm:py-2 sm:text-xs"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Center</span>
                    </button>

                    <button
                      type="button"
                      onClick={toggleFullscreen}
                      aria-label="Exit Full Screen 3D View"
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border-card)] bg-[var(--bg-surface)]/95 px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-main)] shadow-md backdrop-blur-md transition hover:border-rose-400/60 hover:text-rose-500 sm:gap-1.5 sm:px-4 sm:py-2 sm:text-xs"
                    >
                      <Minimize2 className="h-3.5 w-3.5" />
                      <span className="sm:hidden">Exit</span>
                      <span className="hidden sm:inline">Exit Full Screen</span>
                      <span className="hidden rounded bg-[var(--bg-pill)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)] sm:inline">
                        Esc
                      </span>
                    </button>
                  </div>
                </div>

                {/* FULL SCREEN COMPACT FLOATING SPEC PANEL */}
                {showFsCard && activeSpec && (
                  <div
                    key={`fs-${activeSpec.id}`}
                    className={`${
                      scrollDir === 'down' ? 'animate-card-down' : 'animate-card-up'
                    } pointer-events-auto absolute left-6 top-28 z-30 hidden w-80 rounded-2xl border border-[var(--border-card)] bg-[var(--bg-surface)]/88 p-4 shadow-xl backdrop-blur-md lg:block`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                        style={{
                          backgroundColor: `${activeSpec.accentColor}22`,
                          color: activeSpec.accentColor,
                        }}
                      >
                        <ComponentIcon id={activeSpec.id} className="h-3 w-3" />
                        {activeSpec.layer}
                      </span>
                      {activeSpec.costRs > 0 && (
                        <span className="rounded-full bg-[var(--bg-green-soft)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--text-green)]">
                          ₹{activeSpec.costRs.toLocaleString('en-IN')}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 font-sans text-xs leading-relaxed text-[var(--text-muted)]">
                      {activeSpec.description}
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-1.5">
                      {activeSpec.specs.slice(0, 4).map((item) => (
                        <div
                          key={item.label}
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)]/80 px-2.5 py-1.5"
                        >
                          <div className="font-mono text-[9px] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
                            {item.label}
                          </div>
                          <div className="truncate font-sans text-[11px] font-semibold text-[var(--text-main)]">
                            {item.value}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-[var(--border-subtle)] pt-2.5">
                      <button
                        type="button"
                        onClick={() => scrollToChapter(activeIndex)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--text-muted)] transition hover:text-[var(--brand-blue-text)]"
                      >
                        <ChevronUp className="h-3.5 w-3.5" />
                        {activeIndex === 0 ? 'Assemble' : 'Prev'}
                      </button>
                      <span className="font-mono text-[10px] text-[var(--text-subtle)]">
                        Scroll or ↑↓
                      </span>
                      <button
                        type="button"
                        onClick={() => scrollToChapter(activeIndex + 2)}
                        className="inline-flex items-center gap-1 rounded-full bg-[var(--brand-blue)] px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-[var(--brand-blue-hover)]"
                      >
                        {activeIndex < HARDWARE_COMPONENTS.length - 1 ? 'Next' : 'Overview'}
                        <ChevronDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* FULL SCREEN BOTTOM FLOATING DOCK */}
                <div className="animate-hud-bottom pointer-events-none absolute inset-x-0 bottom-0 z-30 flex flex-col items-center gap-1.5 p-2.5 sm:gap-2.5 sm:p-5">
                  <div className="no-scrollbar pointer-events-auto flex max-w-full flex-nowrap items-center justify-start gap-1.5 overflow-x-auto rounded-2xl border border-[var(--border-card)] bg-[var(--bg-surface)]/90 px-2.5 py-1.5 shadow-lg backdrop-blur-md sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-3 sm:py-2">
                    <button
                      type="button"
                      onClick={() => scrollToChapter(0)}
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition sm:px-3 ${
                        isHero
                          ? 'bg-[var(--brand-blue)] text-white shadow-xs'
                          : 'bg-[var(--bg-pill)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      Assembled
                    </button>
                    {HARDWARE_COMPONENTS.map((comp, idx) => {
                      const isSel = activeIndex === idx;
                      return (
                        <button
                          key={comp.id}
                          type="button"
                          onClick={() => {
                            setFreeOrbit(false);
                            scrollToChapter(idx + 1);
                          }}
                          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                            isSel
                              ? 'bg-[var(--brand-blue)] text-white shadow-xs'
                              : 'bg-[var(--bg-pill)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                          }`}
                        >
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: isSel ? '#FFFFFF' : comp.accentColor }}
                          />
                          <span>{comp.stepNumber}</span>
                          <span className="hidden md:inline">
                            {comp.id === 'frame'
                              ? 'Frame'
                              : comp.id === 'camera'
                                ? 'Camera'
                                : comp.id === 'ribbon'
                                  ? 'Ribbon'
                                  : comp.id === 'pi'
                                    ? 'Pi Zero'
                                    : comp.id === 'touch_mic'
                                      ? 'Touch/Mic'
                                      : comp.id === 'battery'
                                        ? 'Battery'
                                        : comp.id === 'wiring'
                                          ? 'Wire Loom'
                                          : 'Earbuds'}
                          </span>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => scrollToChapter(TOTAL_CHAPTERS - 1)}
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition sm:px-3 ${
                        isOverview
                          ? 'bg-[var(--brand-blue)] text-white shadow-xs'
                          : 'bg-[var(--bg-pill)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      Overview
                    </button>
                  </div>

                  <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-card)] bg-[var(--bg-surface)]/92 px-3 py-1.5 text-[11px] shadow-xl backdrop-blur-md sm:gap-3 sm:rounded-full sm:px-4 sm:py-2 sm:text-xs">
                    <div className="flex items-center gap-1 sm:hidden">
                      <button
                        type="button"
                        onClick={() => {
                          setFreeOrbit(false);
                          scrollToChapter(Math.max(0, chapter - 1));
                        }}
                        disabled={chapter === 0}
                        aria-label="Previous module"
                        className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-pill)] p-1 text-[var(--text-main)] disabled:opacity-40"
                      >
                        <ChevronUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFreeOrbit(false);
                          scrollToChapter(Math.min(TOTAL_CHAPTERS - 1, chapter + 1));
                        }}
                        disabled={chapter >= TOTAL_CHAPTERS - 1}
                        aria-label="Next module"
                        className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-pill)] p-1 text-[var(--text-main)] disabled:opacity-40"
                      >
                        <ChevronDown className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2">
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Explode
                      </span>
                      <input
                        ref={fsSliderRef}
                        type="range"
                        min={0}
                        max={100}
                        defaultValue={0}
                        onChange={(e) => handleBoundedSliderChange(e.target.value)}
                        aria-label="Full screen disassembly slider"
                        className="h-1.5 w-16 cursor-pointer accent-[#0866FF] sm:w-32"
                      />
                      <span
                        ref={fsPercentTextRef}
                        className="w-7 font-mono text-[10px] font-bold text-[var(--brand-blue-text)] sm:w-8 sm:text-[11px]"
                      >
                        0%
                      </span>
                      <button
                        type="button"
                        onClick={() => setManualExplode(explodeRef.current > 0.5 ? 0 : 1)}
                        className="rounded-full bg-[var(--bg-pill)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-main)] transition hover:bg-[var(--bg-accent-soft)] hover:text-[var(--brand-blue-text)] sm:px-2.5"
                      >
                        {manualExplode === 1 ? '0%' : '100%'}
                      </button>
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

                    <div className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto sm:gap-1.5 sm:overflow-visible">
                      <span className="hidden font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] md:inline">
                        Trace:
                      </span>
                      {(
                        [
                          { id: 'power', label: 'Power', icon: <BatteryCharging className="h-3 w-3" /> },
                          { id: 'ocr', label: 'OCR', icon: <Aperture className="h-3 w-3" /> },
                          { id: 'detect', label: 'Detect', icon: <Zap className="h-3 w-3" /> },
                          { id: 'translate', label: 'Touch/Mic', icon: <Hand className="h-3 w-3" /> },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setPipelineMode((prev) => (prev === m.id ? 'idle' : m.id))}
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[10px] font-semibold transition sm:px-2.5 sm:text-[11px] ${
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
                      title={
                        freeOrbit
                          ? 'Switch wheel back to Smooth Scroll Tour'
                          : 'Switch wheel to Camera Zoom + Free 360°'
                      }
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold transition sm:gap-1.5 sm:px-3 sm:text-[11px] ${
                        freeOrbit
                          ? 'bg-[var(--bg-green-soft)] text-[var(--text-green)] ring-1 ring-emerald-500/40'
                          : 'bg-[var(--bg-accent-soft)] text-[var(--brand-blue-text)] ring-1 ring-[#0866FF]/30'
                      }`}
                    >
                      {freeOrbit ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                      {freeOrbit ? 'Zoom + 360°' : 'Scroll Tour'}
                    </button>
                  </div>
                </div>
              </>
            )}

            <Suspense
              fallback={
                <div className="pointer-events-none flex h-full w-full items-center justify-center">
                  <div className="flex items-center gap-3 rounded-full border border-[var(--border-accent)] bg-[var(--bg-surface)] px-5 py-2.5 text-sm font-medium text-[var(--text-main)] shadow-lg">
                    <span className="h-2.5 w-2.5 animate-ping rounded-full bg-[var(--brand-blue)]" />
                    Initializing 3D Studio...
                  </div>
                </div>
              }
            >
              <GlassesCanvas
                explodeRef={explodeRef}
                scrollMotionRef={scrollMotionRef}
                activeIndex={activeIndex}
                freeOrbit={freeOrbit}
                resetNonce={resetNonce}
                pipelineMode={pipelineMode}
                paused={paused}
                autoRotate={autoRotate}
                isFullscreen={isFullscreen}
                onSelectComponent={(idx) => {
                  setAutoRotate(false);
                  scrollToChapter(idx + 1);
                }}
              />
            </Suspense>
          </div>
        </div>

        {/* BOTTOM CONTROL BAR */}
        <div className="z-30 flex w-full min-w-0 shrink-0 items-center justify-center border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 sm:px-4 sm:py-2.5">
          <div className="flex w-full max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-1.5 text-[11px] sm:w-auto sm:gap-3 sm:text-xs">
            <div className="flex items-center gap-1 sm:hidden">
              <button
                type="button"
                onClick={() => scrollToChapter(Math.max(0, chapter - 1))}
                disabled={chapter === 0}
                aria-label="Previous stage"
                className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-1 text-[var(--text-main)] disabled:opacity-40"
              >
                <ChevronUp className="h-3 w-3" />
              </button>
              <span className="min-w-[38px] text-center font-mono text-[10px] font-bold text-[var(--text-main)]">
                {String(chapter + 1).padStart(2, '0')}/{TOTAL_CHAPTERS}
              </span>
              <button
                type="button"
                onClick={() => scrollToChapter(Math.min(TOTAL_CHAPTERS - 1, chapter + 1))}
                disabled={chapter >= TOTAL_CHAPTERS - 1}
                aria-label="Next stage"
                className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-1 text-[var(--text-main)] disabled:opacity-40"
              >
                <ChevronDown className="h-3 w-3" />
              </button>
            </div>

            <div className="hidden items-center gap-1.5 sm:flex">
              {Array.from({ length: TOTAL_CHAPTERS }).map((_, idx) => {
                const isCur = chapter === idx;
                const stageLabel =
                  idx === 0
                    ? 'Assembled Hero'
                    : idx === TOTAL_CHAPTERS - 1
                      ? 'Full Overview'
                      : `${HARDWARE_COMPONENTS[idx - 1].stepNumber} · ${HARDWARE_COMPONENTS[idx - 1].title}`;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => scrollToChapter(idx)}
                    title={stageLabel}
                    aria-label={`Jump to ${stageLabel}`}
                    className={`h-2 rounded-full transition-all duration-300 ${
                      isCur
                        ? 'w-6 bg-[var(--brand-blue)] shadow-[0_0_10px_rgba(8,102,255,0.4)]'
                        : 'w-2 bg-[var(--border-card)] hover:bg-[var(--text-subtle)]'
                    }`}
                  />
                );
              })}
            </div>

            <div className="hidden h-4 w-px bg-[var(--border-subtle)] sm:block" />

            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Explode
              </span>
              <input
                ref={sliderRef}
                type="range"
                min={0}
                max={100}
                defaultValue={0}
                onChange={(e) => handleBoundedSliderChange(e.target.value)}
                aria-label="Manual disassembly slider"
                className="h-1.5 w-14 cursor-pointer accent-[#0866FF] sm:w-28"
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

            <div className="hidden h-4 w-px bg-[var(--border-subtle)] sm:block" />

            <button
              type="button"
              onClick={() => setFreeOrbit((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold transition sm:gap-1.5 sm:px-3 sm:text-[11px] ${
                freeOrbit
                  ? 'bg-[var(--bg-green-soft)] text-[var(--text-green)] ring-1 ring-emerald-500/40'
                  : 'bg-[var(--bg-pill)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              {freeOrbit ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
              <span className="sm:hidden">{freeOrbit ? '360° Free' : 'Spin 360°'}</span>
              <span className="hidden sm:inline">
                {freeOrbit ? 'Zoom + 360° ON' : '360° Drag ON'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setFreeOrbit(false);
                setResetNonce((n) => n + 1);
              }}
              aria-label="Center 3D view"
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-card)] bg-[var(--bg-surface-alt)] px-2 py-1 text-[10px] font-semibold text-[var(--brand-blue-text)] transition hover:bg-[var(--bg-accent-soft)] sm:px-2.5 sm:text-[11px]"
            >
              <RotateCcw className="h-3 w-3" />
              <span className="hidden sm:inline">Center</span>
            </button>

            <div className="hidden h-4 w-px bg-[var(--border-subtle)] md:block" />

            <div className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto sm:gap-1.5 sm:overflow-visible">
              <span className="hidden font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] sm:inline">
                Trace:
              </span>
              {(
                [
                  { id: 'power', label: 'Power', icon: <BatteryCharging className="h-3 w-3" /> },
                  { id: 'ocr', label: 'OCR', icon: <Aperture className="h-3 w-3" /> },
                  { id: 'detect', label: 'Detect', icon: <Zap className="h-3 w-3" /> },
                  { id: 'translate', label: 'Touch/Mic', icon: <Hand className="h-3 w-3" /> },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPipelineMode((prev) => (prev === m.id ? 'idle' : m.id))}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[10px] font-semibold transition sm:px-2.5 sm:text-[11px] ${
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

            <button
              type="button"
              onClick={toggleFullscreen}
              title="Open Full Screen 3D View (Shortcut: F)"
              className="hidden items-center gap-1 rounded-full bg-[var(--brand-blue)] px-3 py-1 text-[11px] font-semibold text-white shadow-xs transition hover:bg-[var(--brand-blue-hover)] lg:inline-flex"
            >
              <Maximize2 className="h-3 w-3" />
              Full Screen
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
