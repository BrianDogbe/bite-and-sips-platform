'use client';
import { useEffect, useRef, useState } from 'react';

/**
 * Decorative "BITE & SIPS" signature at the foot of the page: sage italic wordmark over a hatched offset shadow.
 * The shadow drifts a few pixels (transform only), but only while the wordmark is on screen and the tab is visible;
 * otherwise the animation is paused so nothing repaints. No motion at all with prefers-reduced-motion.
 */
export function FooterWordmark() {
  const ref = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let onScreen = false;
    const update = () => setLive(onScreen && document.visibilityState === 'visible');
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      update();
    });
    io.observe(el);
    document.addEventListener('visibilitychange', update);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  return (
    <div ref={ref} aria-hidden="true" className="select-none overflow-hidden px-[clamp(12px,3vw,48px)] pb-[clamp(6px,1.4vw,18px)] pt-[clamp(20px,3vw,40px)]">
      <div className="relative mx-auto w-fit whitespace-nowrap pb-[0.06em] pr-[0.06em] font-[family-name:var(--font-display)] text-[length:clamp(2.6rem,18.4vw,26rem)] italic leading-[1] tracking-[-0.01em]">
        <span
          className={`absolute left-[0.05em] top-[0.05em] animate-hatch-drift bg-[repeating-linear-gradient(135deg,var(--sage)_0_2px,transparent_2px_7px)] bg-clip-text text-transparent motion-reduce:animate-none ${live ? '' : '[animation-play-state:paused]'}`}
        >
          BITE &amp; SIPS
        </span>
        <span className="relative text-sage [-webkit-text-stroke:0.012em_var(--sage)]">BITE &amp; SIPS</span>
      </div>
    </div>
  );
}
