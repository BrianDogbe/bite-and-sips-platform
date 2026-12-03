'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { DishCard } from './DishCard';
import { ItemSheet } from './ItemSheet';
import { Icon } from '../Icon';
import type { ClientMenuItem } from './types';

const ARROW =
  'grid size-11 flex-none cursor-pointer place-items-center rounded-full border-[1.5px] border-[var(--line-strong)] bg-white text-charcoal transition-colors duration-200 hover:border-sage hover:bg-ivory disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none';

/**
 * Home page "Popular dishes" carousel: a scroll-snap row (swipe, trackpad or arrow keys once focused) with
 * previous/next buttons. Smooth scrolling only when the visitor has not asked for reduced motion.
 */
export function PopularDishes({ items, maxQty, heading }: { items: ClientMenuItem[]; maxQty: number; heading: React.ReactNode }) {
  const [open, setOpen] = useState<ClientMenuItem | null>(null);
  const track = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });

  const sync = useCallback(() => {
    const t = track.current;
    if (!t) return;
    setEdge({ start: t.scrollLeft <= 4, end: t.scrollLeft + t.clientWidth >= t.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    const t = track.current;
    if (!t) return;
    sync();
    t.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);
    return () => {
      t.removeEventListener('scroll', sync);
      window.removeEventListener('resize', sync);
    };
  }, [sync]);

  const go = (dir: 1 | -1) => {
    const t = track.current;
    const card = t?.querySelector('li');
    if (!t || !card) return;
    const step = card.getBoundingClientRect().width + parseFloat(getComputedStyle(t).columnGap || '0');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    t.scrollBy({ left: dir * step, behavior: reduce ? 'auto' : 'smooth' });
  };

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>{heading}</div>
        <div className="flex gap-2.5">
          <button type="button" className={ARROW} onClick={() => go(-1)} disabled={edge.start} aria-label="Previous dishes" aria-controls="popular-track">
            <Icon name="chevron" size={20} className="rotate-90" />
          </button>
          <button type="button" className={ARROW} onClick={() => go(1)} disabled={edge.end} aria-label="Next dishes" aria-controls="popular-track">
            <Icon name="chevron" size={20} className="-rotate-90" />
          </button>
        </div>
      </div>
      <ul
        id="popular-track"
        ref={track}
        tabIndex={0}
        aria-label="Popular dishes, scroll sideways for more"
        className="m-0 flex list-none snap-x snap-mandatory gap-5 overflow-x-auto overscroll-x-contain rounded-[18px] p-0 pb-1 [scrollbar-width:none] max-[640px]:gap-3 [&::-webkit-scrollbar]:hidden"
      >
        {items.map((i) => (
          <li key={i.id} className="flex-none snap-start basis-[calc((100%-60px)/4)] max-[1000px]:basis-[calc((100%-20px)/2.3)] max-[640px]:basis-[calc((100%-12px)/1.3)]">
            <DishCard item={i} onOpen={setOpen} action="choose" sizes="(max-width: 640px) 77vw, (max-width: 1000px) 43vw, 25vw" />
          </li>
        ))}
      </ul>
      <ItemSheet item={open} onClose={() => setOpen(null)} maxQty={maxQty} />
    </>
  );
}
