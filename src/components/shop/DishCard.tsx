'use client';
import Image from 'next/image';
import { Icon } from '../Icon';
import { formatGHS } from '@/lib/money';
import { approvedPhoto } from '@/lib/brand-photos';
import { categoryIcon } from './categoryIcon';
import type { ClientMenuItem } from './types';

/** The dish's price: its lowest size price when it comes in sizes. */
export function fromPrice(item: ClientMenuItem) {
  if (item.variants.length) {
    const prices = item.variants.map((v) => v.pricePesewas);
    const min = Math.min(...prices);
    return formatGHS(min);
  }
  return formatGHS(item.basePricePesewas);
}

/** Lowest price in pesewas, used for price filtering and sorting. */
export function lowestPrice(item: ClientMenuItem) {
  return item.variants.length ? Math.min(...item.variants.map((v) => v.pricePesewas)) : item.basePricePesewas;
}

const TAG_LABELS: Record<string, string> = { vegetarian: 'Vegetarian', vegan: 'Vegan', spicy: 'Spicy', gluten_free: 'Gluten-free', halal: 'Halal' };
export const tagLabel = (t: string) => TAG_LABELS[t] ?? t;

/**
 * The one dish card, shared by the menu grid and the home page "Popular dishes" carousel.
 * The action button is the card's only control; its ::after stretches over the card so the whole card is tappable.
 * `action="plus"` is the round sage + (menu grid); `action="choose"` is a labelled "Choose" button (carousel).
 */
export function DishCard({
  item,
  onOpen,
  categoryName = '',
  action = 'plus',
  sizes = '(max-width: 640px) 100vw, (max-width: 1000px) 50vw, (max-width: 1439px) 30vw, 22vw',
}: {
  item: ClientMenuItem;
  onOpen: (i: ClientMenuItem) => void;
  categoryName?: string;
  action?: 'plus' | 'choose';
  sizes?: string;
}) {
  const photo = approvedPhoto(item.imageUrl);
  const label = `Choose options for ${item.name}`;
  const stretch = "after:absolute after:inset-0 after:rounded-[24px] after:content-['']";
  // In the menu grid (round + button) phones get a compact row: a small square picture beside the text.
  const row = action === 'plus';
  return (
    <article className={`group relative flex h-full flex-col overflow-hidden rounded-[24px] ${row ? 'max-[560px]:flex-row' : ''} border border-[var(--border)] bg-white text-charcoal transition-[border-color,box-shadow] duration-200 has-[button:hover]:border-sage has-[button:hover]:shadow-[0_8px_24px_rgba(41,45,41,0.10)] motion-reduce:transition-none`}>
      <div className={`relative aspect-[4/3] flex-none overflow-hidden bg-oat ${row ? 'max-[560px]:m-3 max-[560px]:mr-0 max-[560px]:aspect-square max-[560px]:w-[104px] max-[560px]:self-start max-[560px]:rounded-[16px]' : ''}`}>
        {photo ? (
          <Image src={photo} alt={item.imageAlt ?? ''} fill sizes={sizes} className="object-cover" />
        ) : (
          <div className="grid size-full place-items-center bg-sage-tint text-sage-deep" aria-hidden="true">
            <Icon name={categoryIcon(categoryName || item.name)} size={row ? 36 : 44} strokeWidth={1.5} />
          </div>
        )}
      </div>
      <div className={`flex min-w-0 flex-1 flex-col gap-1.5 px-5 pb-5 pt-[18px] ${row ? 'max-[560px]:gap-1 max-[560px]:px-3.5 max-[560px]:pb-3 max-[560px]:pt-3' : ''}`}>
        <h3 className={`m-0 line-clamp-2 font-[family-name:var(--font-body)] text-[1.15rem] font-extrabold leading-[1.25] ${row ? 'max-[560px]:text-[1.02rem]' : ''}`}>{item.name}</h3>
        {item.description && <p className={`m-0 line-clamp-2 text-[0.92rem] leading-[1.45] text-muted ${row ? 'max-[560px]:text-[0.85rem]' : ''}`}>{item.description}</p>}
        <div className={`mt-auto flex min-h-11 gap-3 pt-2 ${row ? 'max-[560px]:pt-0.5' : ''} ${action === 'choose' && item.orderable ? 'flex-col items-stretch' : 'items-center justify-between'}`}>
          <span className="whitespace-nowrap text-[1.1rem] font-extrabold tabular-nums">{fromPrice(item)}</span>
          {!item.orderable ? (
            <span className="text-[0.9rem] font-bold text-muted">Unavailable</span>
          ) : action === 'plus' ? (
            <button type="button" className={`grid size-11 flex-none cursor-pointer place-items-center rounded-full border-0 bg-sage text-white transition-colors duration-200 hover:bg-sage-hover motion-reduce:transition-none ${stretch}`} onClick={() => onOpen(item)} aria-label={label}>
              <Icon name="plus" size={20} />
            </button>
          ) : (
            <button type="button" className={`btn primary min-h-11 w-full ${stretch}`} onClick={() => onOpen(item)} aria-label={label}>
              <Icon name="plus" size={18} /> Choose
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
