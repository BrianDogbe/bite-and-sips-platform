'use client';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { Icon } from '../Icon';

const WIDE = '(min-width: 1001px)';

/**
 * A small auto-advancing photo slideshow tile with pause/play, progress bars and a "01 / 02" counter.
 * `start` is the first photo shown; `wideStart` overrides it on wide screens, so tiles that sit next to each other
 * in a grid can start on different photos at every layout. Every tile advances on the same beat, so neighbours stay
 * different. With prefers-reduced-motion the slideshow does not auto-play.
 */
export function StepTile({ images, label, start = 0, wideStart }: { images: { src: string; alt: string }[]; label: string; start?: number; wideStart?: number }) {
  const [tick, setTick] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [wide, setWide] = useState(false);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setPlaying(false);
    const mq = window.matchMedia(WIDE);
    const sync = () => setWide(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!playing || images.length < 2) return;
    const t = setInterval(() => setTick((i) => i + 1), 4200);
    return () => clearInterval(t);
  }, [playing, images.length]);

  const n = images.length;
  const idx = n ? (tick + (wide && wideStart !== undefined ? wideStart : start)) % n : 0;
  const pad = (v: number) => String(v).padStart(2, '0');
  return (
    <div className="relative min-h-[240px] overflow-hidden bg-charcoal max-[640px]:min-h-[200px]" role="group" aria-label={label}>
      {images.map((im, i) => (
        <Image key={im.src} src={im.src} alt={i === idx ? im.alt : ''} aria-hidden={i === idx ? undefined : true} fill sizes="(max-width: 640px) 100vw, (max-width: 1000px) 50vw, 25vw" className={`object-cover transition-opacity duration-[800ms] motion-reduce:transition-none ${i === idx ? 'opacity-100' : 'opacity-0'}`} />
      ))}
      <div className="absolute bottom-3.5 left-4 flex items-center gap-3 rounded-full bg-[rgba(41,45,41,0.78)] pr-4 text-white">
        <button type="button" className="grid size-11 flex-none cursor-pointer place-items-center rounded-full border-0 bg-transparent text-white" onClick={() => setPlaying((p) => !p)} aria-label={playing ? 'Pause slideshow' : 'Play slideshow'}>
          <Icon name={playing ? 'pause' : 'play'} size={18} />
        </button>
        <span className="flex w-14 gap-1.5" aria-hidden="true">
          {images.map((_, i) => (
            <i key={i} className={`h-[3px] flex-1 rounded-full ${i === idx ? 'bg-white' : 'bg-[rgba(255,255,255,0.4)]'}`} />
          ))}
        </span>
        <span className="text-[0.85rem] font-bold tabular-nums" aria-hidden="true">
          {pad(idx + 1)} / {pad(n)}
        </span>
      </div>
    </div>
  );
}
