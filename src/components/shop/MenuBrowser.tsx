'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { DishCard, lowestPrice } from './DishCard';
import { ItemSheet } from './ItemSheet';
import { Icon } from '../Icon';
import { useCart } from '@/lib/cart';
import { formatGHS } from '@/lib/money';
import type { ClientCategory, ClientMenuItem } from './types';

type Sort = 'popular' | 'price-asc' | 'price-desc';
const WRAP = 'mx-auto w-full max-w-[var(--maxw)] px-[var(--gutter)]';
const CHIP =
  'inline-flex min-h-11 flex-none cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border-0 bg-oat px-[18px] font-[family-name:var(--font-body)] text-[0.95rem] font-bold text-charcoal transition-colors duration-150 hover:bg-[#e2ddd1] aria-pressed:bg-charcoal aria-pressed:text-white motion-reduce:transition-none';

/**
 * The full menu: a title band (with the open/closed notice), search, one row of category chips, sort, and the
 * dish grid. Tapping a dish opens its options sheet; on phones a bar at the bottom leads to checkout.
 */
export function MenuBrowser({
  categories,
  items,
  bestsellerIds,
  maxQty,
  initialItem,
  notice,
}: {
  categories: ClientCategory[];
  items: ClientMenuItem[];
  bestsellerIds: number[];
  maxQty: number;
  initialItem?: string | null;
  notice?: string | null;
}) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<number | null>(null);
  const [sort, setSort] = useState<Sort>('popular');
  const [open, setOpen] = useState<ClientMenuItem | null>(null);
  const results = useRef<HTMLDivElement>(null);
  const { count, estimatePesewas, ready } = useCart();

  useEffect(() => {
    if (initialItem) {
      const it = items.find((i) => i.slug === initialItem);
      if (it) setOpen(it);
    }
  }, [initialItem, items]);

  // Links like /menu#cat-5 open on that category.
  useEffect(() => {
    const pick = () => {
      const m = /^#cat-(\d+)$/.exec(window.location.hash);
      if (m && categories.some((c) => c.id === Number(m[1]))) setCat(Number(m[1]));
    };
    pick();
    window.addEventListener('hashchange', pick);
    return () => window.removeEventListener('hashchange', pick);
  }, [categories]);

  const catName = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);
  const catCount = useMemo(() => {
    const m = new Map<number, number>();
    for (const i of items) m.set(i.categoryId, (m.get(i.categoryId) ?? 0) + 1);
    return m;
  }, [items]);
  const shownCats = categories.filter((c) => (catCount.get(c.id) ?? 0) > 0);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const catRank = new Map(categories.map((c, n) => [c.id, n]));
    const bestRank = new Map(bestsellerIds.map((id, n) => [id, n]));
    const popularKey = (i: ClientMenuItem) => bestRank.get(i.id) ?? (i.isFeatured ? 100 : 200);
    return items
      .map((i, n) => ({ i, n }))
      .filter(({ i }) => (cat === null || i.categoryId === cat) && (!needle || i.name.toLowerCase().includes(needle) || i.description.toLowerCase().includes(needle)))
      .sort((a, b) => {
        if (sort === 'price-asc') return lowestPrice(a.i) - lowestPrice(b.i) || a.n - b.n;
        if (sort === 'price-desc') return lowestPrice(b.i) - lowestPrice(a.i) || a.n - b.n;
        // "Popular" keeps each category together, in menu order, best sellers first within it.
        return (catRank.get(a.i.categoryId) ?? 99) - (catRank.get(b.i.categoryId) ?? 99) || popularKey(a.i) - popularKey(b.i) || a.n - b.n;
      })
      .map((x) => x.i);
  }, [items, q, cat, categories, sort, bestsellerIds]);

  const choose = (id: number | null) => {
    setCat(id);
    const url = id === null ? window.location.pathname + window.location.search : `#cat-${id}`;
    window.history.replaceState(window.history.state, '', url);
  };

  return (
    <>
      <header className="border-b border-[var(--border)] bg-oat">
        <div className={`${WRAP} pb-[clamp(28px,4vw,44px)] pt-[clamp(36px,5vw,64px)]`}>
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
            <div>
              <h1 className="m-0 mb-2 text-[length:clamp(2.6rem,5.4vw,4.2rem)] font-normal leading-[1.02] text-charcoal">Menu</h1>
              <p className="m-0 text-[1.05rem] text-muted">
                {items.length} {items.length === 1 ? 'dish' : 'dishes'} · made when you order
              </p>
            </div>
            {items.length > 0 && (
              <form
                role="search"
                className="flex w-[min(460px,100%)] gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  results.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
                }}
              >
                <label className="relative min-w-0 flex-1">
                  <span className="sr-only">Search the menu</span>
                  <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted">
                    <Icon name="search" size={18} />
                  </span>
                  <input className="input rounded-full! bg-white pl-11" type="search" placeholder="Search shawarma, salad, milk…" value={q} onChange={(e) => setQ(e.target.value)} />
                </label>
                <button type="submit" className="btn primary flex-none">
                  Search
                </button>
              </form>
            )}
          </div>
          {notice && (
            <p className="alert warn m-0 mt-5 max-w-[640px]" role="status">
              {notice}
            </p>
          )}
        </div>
      </header>

      <div className={`${WRAP} pb-28 pt-6`}>
        {items.length === 0 ? (
          <div className="empty panel mt-6">
            <h3>The menu is being prepared</h3>
            <p>Check back soon — we haven’t published any dishes yet.</p>
          </div>
        ) : (
          <>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
              <nav aria-label="Categories" className="-mx-[var(--gutter)] min-w-0 flex-1 basis-[420px] overflow-x-auto px-[var(--gutter)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <ul className="m-0 flex list-none gap-2 p-0 py-1">
                  <li>
                    <button type="button" className={CHIP} aria-pressed={cat === null} onClick={() => choose(null)}>
                      All
                    </button>
                  </li>
                  {shownCats.map((c) => (
                    <li key={c.id}>
                      <button type="button" className={CHIP} aria-pressed={cat === c.id} onClick={() => choose(c.id)}>
                        {c.name}
                        <span className="text-[0.85rem] font-semibold tabular-nums opacity-75">{catCount.get(c.id)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </nav>
              <label className="flex items-center gap-2 text-[0.95rem] font-semibold">
                Sort by
                <select className="select min-h-11 w-auto bg-white py-2" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                  <option value="popular">Popular</option>
                  <option value="price-asc">Price: low to high</option>
                  <option value="price-desc">Price: high to low</option>
                </select>
              </label>
            </div>

            <div ref={results} className="min-w-0 scroll-mt-[88px]">
              <p className="sr-only" aria-live="polite">
                {filtered.length} {filtered.length === 1 ? 'dish' : 'dishes'} shown
              </p>
              {filtered.length === 0 ? (
                <div className="empty">
                  <h3>No dishes match</h3>
                  <p>Try a different search or category.</p>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setQ('');
                      choose(null);
                    }}
                  >
                    Show everything
                  </button>
                </div>
              ) : (
                <ul className="m-0 grid list-none grid-cols-1 gap-[22px] p-0 min-[561px]:grid-cols-2 min-[901px]:grid-cols-3 min-[1240px]:grid-cols-4">
                  {filtered.map((i) => (
                    <li key={i.id} className="min-w-0">
                      <DishCard item={i} onOpen={setOpen} categoryName={catName.get(i.categoryId) ?? ''} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </div>

      <ItemSheet item={open} onClose={() => setOpen(null)} maxQty={maxQty} />
      {ready && count > 0 && (
        <div className="fixed inset-x-3 bottom-[calc(12px+env(safe-area-inset-bottom))] z-[25] hidden max-[860px]:block">
          <Link href="/checkout" className="btn lg block justify-between! border-charcoal bg-charcoal text-white hover:bg-charcoal-2">
            <span>
              {count} {count === 1 ? 'item' : 'items'} · <span className="tabular-nums">{formatGHS(estimatePesewas)}</span>
            </span>
            <span>
              Checkout <span aria-hidden="true">→</span>
            </span>
          </Link>
        </div>
      )}
    </>
  );
}
