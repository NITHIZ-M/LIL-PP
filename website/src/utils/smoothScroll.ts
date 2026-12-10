// Smooth damped page scroll controller + critically damped spring helpers.
// Keeps native scrollbar dragging, touch scrolling, keyboard navigation, and
// inner scrollable containers working naturally while smoothing wheel ticks and
// programmatic jumps without feedback-loop jitter on high-DPI displays.

export interface ScrollMotionState {
  /** Normalized showcase progress (0..1) */
  progress: number;
  /** Signed scroll direction: 1 = down/disassembling, -1 = up/reassembling */
  direction: 1 | -1;
}

export interface SpringState {
  value: number;
  velocity: number;
}

/**
 * Advances a critically-damped (or near-critically-damped) 2nd-order spring
 * toward `target` with C1 velocity continuity and sub-stepping stability.
 */
export function stepSpring(
  state: SpringState,
  target: number,
  dt: number,
  omega = 9.5,
  dampingRatio = 0.98
): number {
  const safeDt = Math.min(Math.max(dt, 0.0001), 0.05);
  const disp = state.value - target;
  if (Math.abs(disp) < 1e-5 && Math.abs(state.velocity) < 1e-4) {
    state.value = target;
    state.velocity = 0;
    return state.value;
  }
  const accel = -omega * omega * disp - 2 * dampingRatio * omega * state.velocity;
  state.velocity += accel * safeDt;
  state.value += state.velocity * safeDt;
  return state.value;
}

function getMaxScrollY(): number {
  return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
}

function canElementScroll(el: HTMLElement, deltaY: number): boolean {
  const style = window.getComputedStyle(el);
  const overflowY = style.overflowY;
  if (overflowY !== 'auto' && overflowY !== 'scroll' && overflowY !== 'overlay') {
    return false;
  }
  if (el.scrollHeight <= el.clientHeight + 1) return false;
  if (deltaY < 0) return el.scrollTop > 0;
  if (deltaY > 0) return el.scrollTop + el.clientHeight < el.scrollHeight - 1;
  return false;
}

function hasScrollableAncestor(target: EventTarget | null, deltaY: number): boolean {
  let node = target instanceof HTMLElement ? target : null;
  while (node && node !== document.body && node !== document.documentElement) {
    if (canElementScroll(node, deltaY)) return true;
    node = node.parentElement;
  }
  return false;
}

function normalizeWheelDelta(e: WheelEvent): number {
  let dy = e.deltaY;
  if (e.deltaMode === 1) {
    dy *= 32; // DOM_DELTA_LINE
  } else if (e.deltaMode === 2) {
    dy *= window.innerHeight * 0.85; // DOM_DELTA_PAGE
  }
  return dy;
}

export interface SmoothScrollController {
  scrollTo: (targetY: number, immediate?: boolean) => void;
  destroy: () => void;
}

const SCROLL_KEYS = new Set([
  'Space',
  ' ',
  'PageUp',
  'PageDown',
  'End',
  'Home',
  'ArrowUp',
  'ArrowDown',
]);

/**
 * Installs a sleek momentum-damped wheel & anchor scroll controller on `window`.
 * Immune to async `scroll` event subpixel lag on high-DPI Windows displays.
 */
export function createSmoothScrollController(options: {
  isPaused: () => boolean;
  shouldBypassTarget?: (target: EventTarget | null) => boolean;
  onScrollTick?: (scrollY: number) => void;
}): SmoothScrollController {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let currentY = window.scrollY;
  let targetY = window.scrollY;
  let animating = false;
  let rafId = 0;
  let lastTime = performance.now();
  let lastWrittenAt = -Infinity;

  // Programmatic glide state (for chapter jumps / anchor links)
  let glideActive = false;
  let glideStartY = 0;
  let glideEndY = 0;
  let glideStartTime = 0;
  let glideDuration = 850;

  const stopLoop = () => {
    animating = false;
    glideActive = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  // Quintic ease-in-out for cinematic programmatic transitions
  const easeInOutQuint = (t: number) =>
    t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;

  const writeScrollY = (y: number) => {
    lastWrittenAt = performance.now();
    window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior });
    options.onScrollTick?.(y);
  };

  const tick = (now: number) => {
    const dt = Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.05);
    lastTime = now;

    const maxY = getMaxScrollY();
    targetY = Math.max(0, Math.min(maxY, targetY));

    if (glideActive) {
      const elapsed = now - glideStartTime;
      const t = Math.min(1, elapsed / glideDuration);
      const eased = easeInOutQuint(t);
      currentY = glideStartY + (glideEndY - glideStartY) * eased;
      targetY = currentY;
      writeScrollY(currentY);

      if (t >= 1) {
        glideActive = false;
        currentY = glideEndY;
        targetY = glideEndY;
        animating = false;
        rafId = 0;
        writeScrollY(currentY);
        return;
      }
      rafId = requestAnimationFrame(tick);
      return;
    }

    // Exponentially damped smooth wheel glide with slower, weighted speed cap
    const diff = targetY - currentY;
    const alpha = 1 - Math.exp(-5.6 * dt);
    let step = diff * alpha;
    const maxWheelStep = 640 * dt;
    if (Math.abs(step) > maxWheelStep) {
      step = Math.sign(step) * maxWheelStep;
    }
    currentY += step;

    if (Math.abs(diff) < 0.25) {
      currentY = targetY;
      animating = false;
      rafId = 0;
      writeScrollY(currentY);
      return;
    }

    writeScrollY(currentY);
    rafId = requestAnimationFrame(tick);
  };

  const ensureLoop = () => {
    if (animating) return;
    animating = true;
    lastTime = performance.now();
    rafId = requestAnimationFrame(tick);
  };

  const onWheel = (e: WheelEvent) => {
    if (e.ctrlKey || e.metaKey) return; // Keep browser pinch-zoom intact
    if (reducedMotion.matches || options.isPaused()) return;
    if (options.shouldBypassTarget?.(e.target)) return;

    const dy = normalizeWheelDelta(e);
    if (Math.abs(dy) < 0.01) return;
    if (hasScrollableAncestor(e.target, dy)) return;

    e.preventDefault();

    if (glideActive) {
      glideActive = false;
      targetY = currentY;
    }

    const maxY = getMaxScrollY();
    if (!animating) {
      currentY = window.scrollY;
      targetY = window.scrollY;
    }

    // Scale & clamp single wheel impulse and lookahead for calm, unhurried 3D transitions
    const scaledDy = dy * 0.78;
    const clampedDy = Math.sign(scaledDy) * Math.min(Math.abs(scaledDy), 92);
    const nextTarget = targetY + clampedDy;
    const maxLookahead = 260;
    const boundedTarget = Math.max(
      currentY - maxLookahead,
      Math.min(currentY + maxLookahead, nextTarget)
    );
    targetY = Math.max(0, Math.min(maxY, boundedTarget));
    ensureLoop();
  };

  // Explicit user-driven native scroll interruptions (scrollbar drag, touch, keyboard)
  const yieldToNativeScroll = () => {
    if (!animating) return;
    stopLoop();
    currentY = window.scrollY;
    targetY = currentY;
  };

  const onPointerDown = (e: PointerEvent) => {
    // Clicking on the browser scrollbar track/thumb (outside viewport clientWidth)
    if (e.clientX >= document.documentElement.clientWidth) {
      yieldToNativeScroll();
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (SCROLL_KEYS.has(e.key)) {
      yieldToNativeScroll();
    }
  };

  const onNativeScroll = () => {
    const sy = window.scrollY;
    // Only sync from native scroll when not actively writing via RAF (or after 120ms idle)
    if (!animating && performance.now() - lastWrittenAt > 40) {
      currentY = sy;
      targetY = sy;
    }
    options.onScrollTick?.(sy);
  };

  const onAnchorClick = (e: MouseEvent) => {
    if (reducedMotion.matches || options.isPaused()) return;
    const anchor = (e.target as HTMLElement | null)?.closest('a[href^="#"]');
    if (!anchor) return;
    const href = anchor.getAttribute('href');
    if (!href || href === '#') return;
    const dest = document.querySelector(href);
    if (!(dest instanceof HTMLElement)) return;
    e.preventDefault();
    const top = dest.getBoundingClientRect().top + window.scrollY;
    scrollTo(top);
  };

  const onResize = () => {
    const maxY = getMaxScrollY();
    targetY = Math.max(0, Math.min(maxY, targetY));
    currentY = Math.max(0, Math.min(maxY, currentY));
    options.onScrollTick?.(window.scrollY);
  };

  const scrollTo = (destY: number, immediate = false) => {
    const maxY = getMaxScrollY();
    const clamped = Math.max(0, Math.min(maxY, destY));

    if (immediate || reducedMotion.matches) {
      stopLoop();
      currentY = clamped;
      targetY = clamped;
      writeScrollY(clamped);
      return;
    }

    const startY = animating ? currentY : window.scrollY;
    const distance = Math.abs(clamped - startY);
    if (distance < 1) return;

    currentY = startY;
    targetY = clamped;
    glideStartY = startY;
    glideEndY = clamped;
    glideStartTime = performance.now();
    glideDuration = Math.min(1650, Math.max(820, 700 + Math.sqrt(distance) * 13));
    glideActive = true;
    ensureLoop();
  };

  window.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('scroll', onNativeScroll, { passive: true });
  window.addEventListener('touchstart', yieldToNativeScroll, { passive: true });
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('keydown', onKeyDown, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  document.addEventListener('click', onAnchorClick);

  return {
    scrollTo,
    destroy: () => {
      stopLoop();
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('scroll', onNativeScroll);
      window.removeEventListener('touchstart', yieldToNativeScroll);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('click', onAnchorClick);
    },
  };
}
