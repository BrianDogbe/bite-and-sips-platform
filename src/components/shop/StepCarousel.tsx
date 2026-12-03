'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from '../Icon';

export type Step = { title: string; text: React.ReactNode; href?: string; footer: string };

const CTRL =
  'grid size-11 flex-none cursor-pointer place-items-center rounded-full border-0 bg-transparent text-charcoal hover:bg-[rgba(41,45,41,0.08)]';

/**
 * "How it works" steps as an auto-advancing carousel: one card about every 4 seconds, sliding smoothly and looping.
 * Pauses on hover, while anything inside has focus, and while a finger is on it; a pause/play button and dots
 * give manual control. With prefers-reduced-motion it never auto-advances and is a normal scrollable row.
 * The timer only runs while the carousel is on screen and the tab is visible.
 */
export function StepCarousel({ steps, label }: { steps: Step[]; label: string }) {
  const track = useRef<HTMLOListElement>(null);
  const [playing, setPlaying] = useState(true);
  const [reduce, setReduce] = useState(false);
  const [held, setHeld] = useState(false); // hover, focus or touch
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false); // on screen and tab visible

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let onScreen = false;
    const update = () => setSeen(onScreen && document.visibilityState === 'visible');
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

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      setReduce(mq.matches);
      if (mq.matches) setPlaying(false);
    };
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const step = useCallback(() => {
    const t = track.current;
    const card = t?.querySelector('li');
    if (!t || !card) return 0;
    return card.getBoundingClientRect().width + parseFloat(getComputedStyle(t).columnGap || '0');
  }, []);

  const goTo = useCallback(
    (i: number) => {
      const t = track.current;
      if (!t) return;
      t.scrollTo({ left: i * step(), behavior: reduce ? 'auto' : 'smooth' });
    },
    [reduce, step],
  );

  // One dot per slide position: with 3 cards in view, 4 steps only have 2 positions.
  const [positions, setPositions] = useState(steps.length);
  useEffect(() => {
    const t = track.current;
    if (!t) return;
    const measure = () => {
      const s = step();
      if (!s) return;
      const gap = parseFloat(getComputedStyle(t).columnGap || "0");
      const visible = Math.max(1, Math.floor((t.clientWidth + gap) / s + 0.05));
      const n = Math.max(1, steps.length - visible + 1);
      setPositions(n);
      const atEnd = t.scrollLeft + t.clientWidth >= t.scrollWidth - 4;
      setActive(atEnd ? n - 1 : Math.min(n - 1, Math.round(t.scrollLeft / s)));
    };
    measure();
    t.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      t.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, [step, steps.length]);

  useEffect(() => {
    if (!playing || held || reduce || !seen) return;
    const id = setInterval(() => {
      const t = track.current;
      if (!t) return;
      const atEnd = t.scrollLeft + t.clientWidth >= t.scrollWidth - 4;
      if (atEnd) goTo(0);
      else goTo(Math.round(t.scrollLeft / step()) + 1);
    }, 4000);
    return () => clearInterval(id);
  }, [playing, held, reduce, seen, goTo, step]);

  return (
    <div
      ref={root}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHeld(false);
      }}
      onTouchStart={() => setHeld(true)}
      onTouchEnd={() => setHeld(false)}
      onTouchCancel={() => setHeld(false)}
    >
      <ol
        ref={track}
        className="m-0 flex list-none snap-x snap-mandatory gap-5 overflow-x-auto overscroll-x-contain p-0 pb-1 [scrollbar-width:none] max-[640px]:gap-3 [&::-webkit-scrollbar]:hidden"
      >
        {steps.map((s, i) => (
          <li
            key={s.title}
            aria-roledescription="slide"
            aria-label={`Step ${i + 1} of ${steps.length}`}
            className="flex flex-none snap-start basis-[calc((100%-40px)/3)] max-[1000px]:basis-[calc((100%-20px)/2)] max-[640px]:basis-[calc((100%-12px)/1.2)]"
          >
            <article className="flex w-full flex-col rounded-[var(--r-lg)] bg-sage p-[clamp(22px,2.6vw,32px)] text-white">
              <span className="mb-6 grid size-14 place-items-center rounded-full border border-[rgba(255,255,255,0.55)] font-[family-name:var(--font-display)] text-[1.6rem] leading-none" aria-hidden="true">
                {String(i + 1).padStart(2, '0')}
              </span>
              <h3 className="m-0 mb-2.5 font-[family-name:var(--font-display)] text-[1.7rem] font-normal leading-[1.15] text-white">{s.title}</h3>
              <p className="m-0 mb-6 text-[1rem] leading-[1.55] text-white">{s.text}</p>
              {s.href ? (
                <Link href={s.href} className="group/step mt-auto flex min-h-11 items-center justify-between gap-3 border-t border-[rgba(255,255,255,0.35)] pt-4 text-[0.8rem] font-extrabold uppercase tracking-[0.14em] text-white no-underline">
                  <span>{s.footer}</span>
                  <span className="grid size-10 flex-none place-items-center rounded-full border border-white text-[1.1rem] tracking-normal transition-colors duration-200 group-hover/step:bg-white group-hover/step:text-sage-deep motion-reduce:transition-none" aria-hidden="true">→</span>
                </Link>
              ) : (
                <div className="mt-auto flex min-h-14 items-center border-t border-[rgba(255,255,255,0.35)] pt-4 text-[0.8rem] font-extrabold uppercase tracking-[0.14em] text-white">{s.footer}</div>
              )}
            </article>
          </li>
        ))}
      </ol>
      <div className="mt-4 flex items-center gap-1">
        <button type="button" className={CTRL} onClick={() => setPlaying((p) => !p)} aria-label={playing ? 'Pause the steps' : 'Play the steps'}>
          <Icon name={playing ? 'pause' : 'play'} size={18} />
        </button>
        {steps.slice(0, positions).map((s, i) => (
          <button key={s.title} type="button" className={`${CTRL} hover:bg-transparent`} onClick={() => goTo(i)} aria-label={`Show from step ${i + 1}: ${s.title}`} aria-current={active === i ? 'true' : undefined}>
            <span className={`block h-2.5 rounded-full transition-[width,background-color] duration-200 motion-reduce:transition-none ${active === i ? 'w-6 bg-charcoal' : 'w-2.5 bg-[rgba(41,45,41,0.35)]'}`} />
          </button>
        ))}
      </div>
    </div>
  );
}
