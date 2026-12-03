'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from '../Icon';

/**
 * FAQ accordion (rows split by thin lines, chevron rotates when open): real buttons (aria-expanded / aria-controls). The answer's height animates from 0fr to 1fr over
 * 250ms; with prefers-reduced-motion it opens and closes instantly. Closed answers are `inert`, so their links
 * are skipped by the keyboard and screen readers.
 * The last question opens upward: its answer is a panel anchored to the top edge of the question row and grows up
 * over the rows above (same animation), so neither the question nor anything around the FAQ moves. The panel's
 * height is rounded up to the next divider line, so its top edge never cuts through a question.
 */
export function FaqAccordion({ items }: { items: { q: string; a: React.ReactNode }[] }) {
  const base = useId();
  const [open, setOpen] = useState<Set<number>>(new Set());
  const toggle = (i: number) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });

  const list = useRef<HTMLDivElement>(null);
  const upText = useRef<HTMLDivElement>(null);
  const [upHeight, setUpHeight] = useState<number | undefined>(undefined);
  const hasUp = items.length > 1;

  // Size the upward panel to whole rows: the smallest distance from the last row up to a divider that fits the answer.
  useEffect(() => {
    const root = list.current;
    const text = upText.current;
    if (!root || !text || !hasUp) return;
    const measure = () => {
      const rows = [...root.children] as HTMLElement[];
      const last = rows[rows.length - 1];
      const card = text.parentElement;
      if (!last || !card) return;
      const cs = getComputedStyle(card);
      const need = text.offsetHeight + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + parseFloat(cs.borderTopWidth);
      const lastTop = last.getBoundingClientRect().top;
      const stops = rows
        .slice(0, -1)
        .map((r) => lastTop - r.getBoundingClientRect().top)
        .sort((a, b) => a - b);
      const fit = stops.find((d) => d >= need);
      setUpHeight(Math.round(fit ?? need));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    ro.observe(text);
    return () => ro.disconnect();
  }, [hasUp]);

  return (
    <div ref={list} className="divide-y divide-[var(--line-strong)]">
      {items.map((f, i) => {
        const isOpen = open.has(i);
        const panel = `${base}-a${i}`;
        const up = hasUp && i === items.length - 1;
        return (
          <div key={f.q} className={up ? 'relative' : undefined}>
            <h3 className="m-0 font-[family-name:var(--font-body)] text-[1.05rem] font-bold leading-[1.35]">
              <button
                type="button"
                id={`${base}-q${i}`}
                aria-expanded={isOpen}
                aria-controls={panel}
                onClick={() => toggle(i)}
                className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-4 border-0 bg-transparent px-0 py-3 text-left font-[family-name:var(--font-body)] text-[1.05rem] font-bold leading-[1.35] text-charcoal"
              >
                {f.q}
                <span className={`grid size-6 flex-none place-items-center text-charcoal transition-transform duration-[250ms] motion-reduce:transition-none ${up ? 'ease-[cubic-bezier(0.4,0,0.2,1)]' : 'ease-out'} ${isOpen !== up ? 'rotate-180' : ''}`} aria-hidden="true">
                  <Icon name="chevron" size={20} />
                </span>
              </button>
            </h3>
            {up ? (
              // Upward answer: a clip anchored to the top of the question row whose height eases from 0 to the card's
              // measured height (with a fade), so the card slides up out of the row. It is absolutely placed, so
              // nothing else moves.
              <div
                id={panel}
                role="region"
                aria-labelledby={`${base}-q${i}`}
                inert={!isOpen}
                className="absolute inset-x-0 bottom-full z-10 overflow-hidden rounded-t-[var(--r-lg)] transition-[height,opacity] duration-[250ms] ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none"
                style={{ height: isOpen ? (upHeight ?? 'auto') : 0, opacity: isOpen ? 1 : 0 }}
              >
                <div
                  className="rounded-t-[var(--r-lg)] border border-b-0 border-[var(--line-strong)] bg-ivory px-5 pb-4 pt-5"
                  style={upHeight ? { height: upHeight } : undefined}
                >
                  <div ref={upText} className="leading-[1.6] text-muted [&_p]:m-0">
                    {f.a}
                  </div>
                </div>
              </div>
            ) : (
              <div
                id={panel}
                role="region"
                aria-labelledby={`${base}-q${i}`}
                inert={!isOpen}
                className={`grid transition-[grid-template-rows] duration-[250ms] ease-out motion-reduce:transition-none ${isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
              >
                <div className="min-h-0 overflow-hidden">
                  <div className="max-w-[64ch] pb-5 pr-12 leading-[1.6] text-muted [&_p]:m-0">{f.a}</div>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
