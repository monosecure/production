/* ─────────────────────────────────────────────────────────────────
   Device-capability check — Scroll-Performance Monitoring
   ─────────────────────────────────────────────────────────────────
   Measures actual frame rate DURING SCROLL, not at idle.

   Low-end devices can render the wave animation smoothly when idle,
   but stutter when scrolling (scroll + wave repaint + layout = too
   much work). So we only trigger the low-power gate after observing
   real frame drops under scroll load.

   How it works:
   1. We listen for scroll events.
   2. While scrolling is happening, we track frame timestamps.
   3. After each scroll "burst" settles (150ms of no scroll events),
      we evaluate: if we saw sustained dropped frames (< 45 fps
      over any 500ms window while scrolling), we flag as low-power.
   4. Once flagged, the `.low-power` class is added to <html>,
      CSS stops the wave animation, and subscribers (CustomCursor)
      are notified to shut down.
   5. Once flagged or after 15 seconds (enough scrolling data),
      the monitor uninstalls itself to stop all overhead.
───────────────────────────────────────────────────────────────── */

export type PowerStatusCallback = (isLowPower: boolean) => void;

let _isLowPower = false;
let _decided = false;
const _subscribers: PowerStatusCallback[] = [];

/* ── Static checks (synchronous, instant) ────────────────────── */

/** Check if this is a touch/coarse-pointer device or reduced-motion is on */
export function shouldSkipAnimationsSynchronously(): boolean {
  if (typeof window === 'undefined') return true;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
  return false;
}

/* ── Pub/sub ─────────────────────────────────────────────────── */

function markLowPower() {
  if (_isLowPower) return; // already done
  _isLowPower = true;
  _decided = true;
  document.documentElement.classList.add('low-power');
  for (const cb of _subscribers) {
    cb(true);
  }
}

/**
 * Subscribe to the power status.
 * If already decided low-power, the callback fires immediately.
 */
export function subscribeToPowerStatus(cb: PowerStatusCallback): () => void {
  _subscribers.push(cb);
  if (_isLowPower) {
    cb(true);
  }
  return () => {
    const idx = _subscribers.indexOf(cb);
    if (idx > -1) _subscribers.splice(idx, 1);
  };
}

/* ── Scroll-based FPS monitor ────────────────────────────────── */

const FPS_THRESHOLD = 45;         // below this = struggling
const WINDOW_MS = 500;            // measure over 500ms windows
const AUTO_STOP_MS = 15_000;      // stop monitoring after 15s regardless
const SCROLL_SETTLE_MS = 150;     // gap between scroll events to consider a "pause"

/**
 * Initialize the scroll-performance monitor.
 * Call once from App.tsx on mount.
 */
export function initPerformanceMonitor() {
  if (typeof window === 'undefined') return;

  // Instant gate for reduced-motion
  if (shouldSkipAnimationsSynchronously()) {
    markLowPower();
    return;
  }

  // Mobile browsers aggressively throttle requestAnimationFrame during scroll
  // on the main thread, causing false positives for low FPS.
  // Modern phones handle CSS waves fine on the compositor, so bypass the monitor.
  if (window.matchMedia('(pointer: coarse)').matches) {
    return;
  }

  if (_decided) return;

  /* ── State for the scroll monitor ─────────────────── */
  let isScrolling = false;
  let scrollFrameTimestamps: number[] = [];
  let rafId: number | null = null;
  let settleTimer: ReturnType<typeof setTimeout> | null = null;
  const monitorStart = performance.now();

  /** RAF loop that runs ONLY while the user is actively scrolling */
  function trackFrame() {
    if (!isScrolling) return; // stop loop when scroll settles
    if (document.hidden) {
      // Tab is backgrounded — browser throttles RAF, don't record
      rafId = requestAnimationFrame(trackFrame);
      return;
    }

    scrollFrameTimestamps.push(performance.now());
    rafId = requestAnimationFrame(trackFrame);
  }

  /** Evaluate the collected frame data after a scroll burst ends */
  function evaluateScrollPerformance() {
    isScrolling = false;

    if (scrollFrameTimestamps.length < 10) {
      // Too few frames to judge (very short scroll gesture)
      scrollFrameTimestamps = [];
      return;
    }

    // Slide a WINDOW_MS window across the timestamps and check if
    // any window has fewer frames than expected
    const ts = scrollFrameTimestamps;
    for (let i = 0; i < ts.length; i++) {
      const windowStart = ts[i];
      const windowEnd = windowStart + WINDOW_MS;

      // Count frames in this window
      let framesInWindow = 0;
      for (let j = i; j < ts.length && ts[j] <= windowEnd; j++) {
        framesInWindow++;
      }

      // Only evaluate if we have enough timestamps spanning the full window
      const actualSpan = (ts[Math.min(i + framesInWindow - 1, ts.length - 1)] - windowStart);
      if (actualSpan < WINDOW_MS * 0.8) continue; // window not fully covered

      const fps = (framesInWindow / actualSpan) * 1000;

      if (fps < FPS_THRESHOLD) {
        markLowPower();
        teardown();
        return;
      }
    }

    // Not low-power yet — reset for next scroll burst
    scrollFrameTimestamps = [];
  }

  /** Handle raw scroll events */
  function onScroll() {
    // Auto-stop after enough time — device is fine
    if (performance.now() - monitorStart > AUTO_STOP_MS) {
      _decided = true;
      teardown();
      return;
    }

    // Start the RAF tracking loop if not already running
    if (!isScrolling) {
      isScrolling = true;
      scrollFrameTimestamps = [];
      rafId = requestAnimationFrame(trackFrame);
    }

    // Reset the settle timer — we're still scrolling
    if (settleTimer !== null) clearTimeout(settleTimer);
    settleTimer = setTimeout(evaluateScrollPerformance, SCROLL_SETTLE_MS);
  }

  /** Remove all listeners and stop the monitor */
  function teardown() {
    window.removeEventListener('scroll', onScroll);
    if (rafId !== null) cancelAnimationFrame(rafId);
    if (settleTimer !== null) clearTimeout(settleTimer);
    isScrolling = false;
  }

  window.addEventListener('scroll', onScroll, { passive: true });
}
