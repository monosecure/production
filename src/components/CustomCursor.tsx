import React, { useEffect, useRef, useState } from 'react';
import { subscribeToPowerStatus, shouldSkipAnimationsSynchronously } from '../lib/deviceCapability';
import './CustomCursor.css';

/* ─────────────────────────────────────────────────────────────────
   Selector lists — ordered from MOST to LEAST specific.
   The first matching zone wins, so put narrow elements before
   their parent sections.
───────────────────────────────────────────────────────────────── */
const DARK_SELECTORS = [
  // Individual dark elements
  '.hero__btn-primary',
  '.hero__title',          // large black headline text sitting on orange
  '.navbar__cta',
  '.contact__submit',
  '.contact__info-icon',
  // Broad dark sections / components
  '.service-card--dark',
  '.marquee',
  '.footer',
];

const YELLOW_SELECTORS = [
  '.hero__title-mono',
  '.hero__title-secure',
  '.hero__btn-primary',
  '.navbar__logo',
  '.navbar__cta',
  '.contact__submit',
  '.service-card--amber',
];

/* ─────────────────────────────────────────────────────────────────
   Helpers
───────────────────────────────────────────────────────────────── */

interface CachedRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Resolve all elements matching a list of selectors, return flat array */
function resolveElements(selectors: string[]): HTMLElement[] {
  const result: HTMLElement[] = [];
  for (const sel of selectors) {
    const matches = document.querySelectorAll<HTMLElement>(sel);
    for (const el of Array.from(matches)) {
      result.push(el);
    }
  }
  return result;
}

/** Read bounding rects for a list of elements */
function readRects(elements: HTMLElement[]): CachedRect[] {
  return elements.map((el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
  });
}

/** Point-in-rect hit-test against cached rects */
function hitTestRects(x: number, y: number, rects: CachedRect[]): boolean {
  for (const r of rects) {
    if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
      return true;
    }
  }
  return false;
}

/* ─────────────────────────────────────────────────────────────────
   Component
───────────────────────────────────────────────────────────────── */
const CustomCursor: React.FC = () => {
  // Determine once at mount whether to skip — never re-evaluated
  const [skip, setSkip] = useState(() => shouldSkipAnimationsSynchronously());

  const dotRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsubscribe = subscribeToPowerStatus((isLow) => {
      if (isLow) setSkip(true);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (skip) return; // No RAF loop, no listeners, nothing

    // Hide native cursor only when custom cursor is active
    document.body.classList.add('custom-cursor-active');

    /* ── Mutable state ─────────────────────────────────── */
    let mouseX = 0, mouseY = 0;
    let dotX = 0, dotY = 0;
    let mouseMoved = false;
    let lastBorderColor = '#000000';
    let rafId: number;

    const LERP_FACTOR = 0.5;

    /* ── Cached elements & rects ───────────────────────── */
    let darkElements: HTMLElement[] = [];
    let darkRects: CachedRect[] = [];
    let yellowElements: HTMLElement[] = [];
    let yellowRects: CachedRect[] = [];

    function refreshElementCaches() {
      darkElements = resolveElements(DARK_SELECTORS);
      yellowElements = resolveElements(YELLOW_SELECTORS);
      refreshRectCaches();
      observeResizes();
    }

    function refreshRectCaches() {
      darkRects = readRects(darkElements);
      yellowRects = readRects(yellowElements);
    }

    /* ── ResizeObserver — re-read rects when elements resize ── */
    let resizeObserver: ResizeObserver | null = null;

    function observeResizes() {
      resizeObserver?.disconnect();
      resizeObserver = new ResizeObserver(() => {
        refreshRectCaches();
      });
      const allElements = [...darkElements, ...yellowElements];
      const seen = new Set<HTMLElement>();
      for (const el of allElements) {
        if (!seen.has(el)) {
          seen.add(el);
          resizeObserver.observe(el);
        }
      }
    }

    /* ── MutationObserver — re-resolve elements if DOM changes ── */
    const mutationObserver = new MutationObserver(() => {
      refreshElementCaches();
    });
    mutationObserver.observe(document.body, { childList: true, subtree: true });

    /* ── Initial cache build ──────────────────────────── */
    refreshElementCaches();

    /* ── Scroll / resize → refresh rects (RAF-throttled) ─ */
    let rectRefreshScheduled = false;

    function scheduleRectRefresh() {
      if (rectRefreshScheduled) return;
      rectRefreshScheduled = true;
      requestAnimationFrame(() => {
        refreshRectCaches();
        rectRefreshScheduled = false;
      });
    }

    window.addEventListener('scroll', scheduleRectRefresh, { passive: true });
    window.addEventListener('resize', scheduleRectRefresh, { passive: true });

    /* ── Mouse move ──────────────────────────────────── */
    const onMove = (e: MouseEvent) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      mouseMoved = true;
    };
    document.addEventListener('mousemove', onMove);

    /* ── Animation loop ──────────────────────────────── */
    const animate = () => {
      const dot = dotRef.current;
      if (dot) {
        // Smooth lerp — runs every frame (compositor-only transform)
        dotX += (mouseX - dotX) * LERP_FACTOR;
        dotY += (mouseY - dotY) * LERP_FACTOR;
        dot.style.transform = `translate(${dotX}px, ${dotY}px)`;

        // Hit-test only when the mouse actually moved
        if (mouseMoved) {
          mouseMoved = false;

          const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

          if (isDark) {
            lastBorderColor = hitTestRects(mouseX, mouseY, yellowRects) ? '#000000' : '#ffffff';
          } else {
            lastBorderColor = hitTestRects(mouseX, mouseY, darkRects) ? '#ffffff' : '#000000';
          }
        }

        dot.style.borderColor = lastBorderColor;
      }

      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    /* ── Cleanup ─────────────────────────────────────── */
    return () => {
      document.body.classList.remove('custom-cursor-active');
      document.removeEventListener('mousemove', onMove);
      window.removeEventListener('scroll', scheduleRectRefresh);
      window.removeEventListener('resize', scheduleRectRefresh);
      cancelAnimationFrame(rafId);
      mutationObserver.disconnect();
      resizeObserver?.disconnect();
    };
  }, [skip]);

  if (skip) return null;

  return <div ref={dotRef} className="cursor-dot" />;
};

export default CustomCursor;