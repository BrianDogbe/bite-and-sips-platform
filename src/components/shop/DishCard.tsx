'use client';
import Image from 'next/image';
import { Icon } from '../Icon';
import { formatGHS } from '@/lib/money';
import type { ClientMenuItem } from './types';

/** Lowest price, prefixed "from" when the dish comes in sizes at different prices. */
export function fromPrice(item: ClientMenuItem) {
  if (item.variants.length) {
    const prices = item.variants.map((v) => v.pricePesewas);
    const min = Math.min(...prices);
    return new Set(prices).size > 1 ? `from ${formatGHS(min)}` : formatGHS(min);
  }
  return formatGHS(item.basePricePesewas);
}

const TAG_LABELS: Record<string, string> = { vegetarian: 'Vegetarian', vegan: 'Vegan', spicy: 'Spicy', gluten_free: 'Gluten-free', halal: 'Halal' };
export const tagLabel = (t: string) => TAG_LABELS[t] ?? t;

const BTN = 'mt-1.5 flex min-h-[42px] items-center justify-center gap-2 rounded-xl font-extrabold';

export function DishCard({ item, onOpen, best }: { item: ClientMenuItem; onOpen: (i: ClientMenuItem) => void; best?: boolean }) {
  const initials = item.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('');
  return (
    <button type="button" className="group flex size-full h-full cursor-pointer flex-col overflow-hidden rounded-[18px] border-0 bg-white p-0 text-left text-charcoal [font:inherit] [overflow-wrap:anywhere]" onClick={() => onOpen(item)} aria-label={`${item.name}, ${fromPrice(item)}${item.orderable ? '' : ', unavailable'}`}>
      <div className="relative aspect-[3/2] flex-none overflow-hidden bg-oat">
        {item.imageUrl ? (
          <Image src={item.imageUrl} alt={item.imageAlt ?? ''} fill sizes="(max-width: 640px) 100vw, (max-width: 1100px) 50vw, 300px" className="object-cover" />
        ) : (
          <div className="grid size-full place-items-center bg-oat font-[family-name:var(--font-display)] text-[3.4rem] font-normal tracking-[-0.04em] text-charcoal" aria-hidden="true">
            {initials}
          </div>
        )}
        {item.orderable && best && <span className="absolute left-3.5 top-3.5 rounded-lg bg-terracotta px-[11px] py-1 text-[0.72rem] font-extrabold uppercase tracking-[0.1em] text-charcoal">Popular</span>}
        {!item.orderable && <span className="absolute bottom-2.5 right-2.5 rounded-full bg-white px-2.5 py-1 text-[0.8rem] font-bold text-charcoal">{item.unavailableReason === 'sold out' || !item.unavailableReason ? 'Sold out' : 'Unavailable'}</span>}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 px-[18px] pb-[18px] pt-4">
        <span className="line-clamp-2 font-[family-name:var(--font-display)] text-[1.4rem] font-normal leading-[1.15] text-charcoal">{item.name}</span>
        {item.description && <span className="line-clamp-2 text-[0.9rem] leading-[1.4] text-charcoal">{item.description}</span>}
        <span className="mt-auto block pt-1.5 text-[1.25rem] font-extrabold tabular-nums text-charcoal">{fromPrice(item)}</span>
        {item.orderable ? (
          <span className={`${BTN} bg-sage text-white transition-colors duration-200 group-hover:bg-sage-hover motion-reduce:transition-none`} aria-hidden="true">
            <Icon name="plus" size={18} /> Choose
          </span>
        ) : (
          <span className={`${BTN} bg-[rgba(41,45,41,0.15)] text-[rgba(41,45,41,0.7)]`} aria-hidden="true">
            Unavailable
          </span>
        )}
      </div>
    </button>
  );
}
