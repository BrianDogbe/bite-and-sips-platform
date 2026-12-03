import Link from 'next/link';
import Image from 'next/image';
import { getStorefront, getMenuForStorefront, publicZones } from '@/server/storefront';
import { summarizeHours } from '@/components/shop/HoursList';
import { formatGHS } from '@/lib/money';
import { formatLocalDateTime } from '@/lib/time';
import { FaqAccordion } from '@/components/shop/FaqAccordion';
import { Icon } from '@/components/Icon';
import { categoryIcon } from '@/components/shop/categoryIcon';
import { PopularDishes } from '@/components/shop/PopularDishes';
import { Marquee } from '@/components/shop/Marquee';
import type { ClientMenuItem } from '@/components/shop/types';

export const dynamic = 'force-dynamic';

/** Page width and side padding shared by every home section. */
const WRAP = 'mx-auto w-full max-w-[var(--maxw)] px-[var(--gutter)]';
const SECTION_H2 = 'm-0 text-[length:clamp(2.1rem,4vw,2.9rem)] font-normal leading-[1.08] text-charcoal';
const CARD = 'rounded-[24px] border border-[var(--border)] bg-white';

/** Lowest price of a dish (its cheapest size when it has sizes). */
const lowest = (i: ClientMenuItem) => (i.variants.length ? Math.min(...i.variants.map((v) => v.pricePesewas)) : i.basePricePesewas);

export default async function Home() {
  const [sf, menu, zones] = await Promise.all([getStorefront(), getMenuForStorefront(), publicZones()]);
  const r = sf.restaurant;
  const tz = r.timezone;
  const items = menu.items as unknown as ClientMenuItem[];
  const orderable = items.filter((i) => i.orderable);

  // Categories with what's in them and where prices start.
  const groups = menu.categories
    .map((c) => {
      const inCat = orderable.filter((i) => i.categoryId === c.id);
      return {
        id: c.id,
        name: c.name,
        count: inCat.length,
        from: inCat.length ? Math.min(...inCat.map(lowest)) : 0,
        icon: categoryIcon(c.name),
      };
    })
    .filter((g) => g.count > 0);

  // Favourites: real best sellers first, then other dishes that have a photo, up to eight.
  const seen = new Set<number>();
  const favourites: ClientMenuItem[] = [];
  const addFav = (i: ClientMenuItem | undefined) => {
    if (i && i.orderable && !seen.has(i.id) && favourites.length < 8) {
      seen.add(i.id);
      favourites.push(i);
    }
  };
  menu.bestsellerIds.forEach((id) => addFav(items.find((i) => i.id === id)));
  orderable.filter((i) => i.imageUrl).forEach(addFav);
  orderable.forEach(addFav);

  const tagline = (r.tagline || 'Good food. Good mood.').split(/(?<=[.!])\s+/).map((s) => s.replace(/[.!]$/, '')).filter(Boolean);
  const marqueeWords = [...tagline, ...groups.map((g) => g.name)];
  const now = new Date();
  const activeClosure = sf.closures.find((c) => new Date(c.startsAt) <= now);
  const upcomingClosure = sf.closures.find((c) => new Date(c.startsAt) > now);
  const hours = summarizeHours(sf.hours);
  const telHref = r.phone ? `tel:${r.phone.replace(/\s/g, '')}` : '';
  const zoneRate = (z: (typeof zones)[number]) =>
    `${z.perKmPesewas ? `${formatGHS(z.feePesewas)} + ${formatGHS(z.perKmPesewas)}/km` : formatGHS(z.feePesewas)}${z.minOrderPesewas ? `, minimum order ${formatGHS(z.minOrderPesewas)}` : ''}`;
  const payWays = [sf.ordering.onlinePayments && 'Mobile Money or card online', (sf.ordering.cashOnPickup || sf.ordering.cashOnDelivery) && 'cash where shown at checkout'].filter(Boolean).join(', or ');

  const FAQ: { q: string; a: React.ReactNode }[] = [
    { q: 'How do I order?', a: <p>Pick your food from the menu, choose pickup or delivery, add your details and pay. You don’t need an account.</p> },
    { q: 'How can I pay?', a: <p>{payWays ? `${payWays[0].toUpperCase()}${payWays.slice(1)}.` : 'Payment options are shown at checkout.'}</p> },
    {
      q: 'Do you deliver to me?',
      a: !sf.ordering.deliveryEnabled ? (
        <p>Delivery is paused at the moment. Pickup is still open.</p>
      ) : (
        <>
          <p>We deliver within our delivery area. The fee depends on how far you are from us and is confirmed at checkout once we know where you are.</p>
          {zones.length > 0 && (
            <ul className="m-0 mt-2 grid list-none gap-1 p-0">
              {zones.map((z) => (
                <li key={z.id}>
                  <strong className="text-charcoal">{z.name}:</strong> <span className="tabular-nums">{zoneRate(z)}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      ),
    },
    {
      q: 'What are your opening hours?',
      a: (
        <>
          <dl className="m-0 grid gap-1">
            {hours.map((g) => (
              <div key={g.days} className="flex gap-4">
                <dt className="min-w-[78px] font-semibold text-charcoal">{g.days}</dt>
                <dd className="m-0 tabular-nums">{g.time}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2">When we’re closed, you can still schedule an order for later at checkout.</p>
        </>
      ),
    },
    { q: 'Can I order for later?', a: <p>Yes, choose a time at checkout.</p> },
    { q: 'How do I track my order?', a: <p>Use the link we show after you order, or the <Link href="/track" className="font-semibold text-charcoal underline">Track page</Link>, to see each stage live.</p> },
    { q: 'What if my order is late or something is wrong?', a: <p>Call us from the tracking page or use the <Link href="/help" className="font-semibold text-charcoal underline">help page</Link>, and we’ll call you back.</p> },
    {
      q: 'Can I cancel or get a refund?',
      a: (
        <>
          <p>{sf.ordering.cancellationPolicy}</p>
          <p className="mt-2">{sf.ordering.refundPolicy}</p>
        </>
      ),
    },
  ];

  const steps = [
    { title: 'Pick your food', text: 'Choose sizes and extras. You don’t need an account.' },
    {
      title: sf.ordering.pickupEnabled && sf.ordering.deliveryEnabled ? 'Pickup or delivery' : sf.ordering.deliveryEnabled ? 'Delivery' : 'Pickup',
      text: sf.ordering.deliveryEnabled ? 'Pick a time, or share your location for delivery.' : 'Pick a time that suits you.',
    },
    {
      title: 'Pay and track',
      text: `${sf.ordering.onlinePayments ? 'Mobile Money or card' : 'Pay'}${sf.ordering.cashOnPickup || sf.ordering.cashOnDelivery ? (sf.ordering.onlinePayments ? ', or cash' : ' in cash') : ''}. Then follow your order live.`,
    },
  ];

  return (
    <>
      {/* Hero (the original design) */}
      <section className="relative flex min-h-svh items-center [--font-display:var(--font-dm-serif)] [&_.btn]:rounded-[12px] overflow-hidden border-b border-[var(--border)] bg-oat text-charcoal max-[860px]:flex-col max-[860px]:items-stretch [@media(max-height:480px)_and_(orientation:landscape)]:py-4" aria-labelledby="hero-title">
        <Image src="/brand/hero-bg.jpg" alt="" fill priority sizes="100vw" className="object-cover object-[right_center] max-[860px]:relative! max-[860px]:order-2 max-[860px]:block max-[860px]:h-auto! max-[860px]:min-h-60 max-[860px]:flex-1 max-[860px]:object-[78%_center]" />
        <div className="relative block w-full max-w-none px-[clamp(20px,5vw,80px)] pb-[clamp(40px,6vw,80px)] pt-24 max-[860px]:pb-6 max-[860px]:pt-[92px]">
          <div className="max-w-[min(40%,540px)] text-left max-[860px]:max-w-none">
            <h1 id="hero-title" className="mb-[0.35em] text-[length:clamp(2.8rem,6.2vw,5.6rem)] font-normal leading-[0.98] tracking-[-0.015em] text-charcoal [-webkit-text-stroke:0.6px_var(--charcoal)] min-[861px]:text-[length:clamp(2.8rem,5.2vw,5rem)]">
              Every Bite,
              <br />
              Pure Delight
            </h1>
            <p className="m-0 mb-6 max-w-[36ch] text-[length:clamp(1.05rem,1.8vw,1.25rem)] text-[var(--charcoal)] min-[861px]:max-w-[30ch]">{`Freshly made sandwiches, salads, wraps and sips from ${r.name}. Order for pickup or have it delivered.`}</p>
            {(activeClosure || !sf.ordering.acceptingOrders || !sf.openNow) && (
              <p className="alert warn m-0 mb-4 max-w-[460px]" role="status">
                {activeClosure
                  ? `Temporarily closed${activeClosure.reason ? `: ${activeClosure.reason}` : ''}`
                  : !sf.ordering.acceptingOrders
                    ? sf.ordering.pauseMessage
                    : 'We’re closed right now. You can still schedule an order for later at checkout.'}
              </p>
            )}
            <div className="mb-[clamp(28px,5vw,56px)] mt-2 flex flex-wrap gap-3">
              <Link href="/menu" className="btn primary lg">
                Order now <span aria-hidden="true">→</span>
              </Link>
              <Link href="/about" className="btn lg">
                About us
              </Link>
            </div>
            <ul className="m-0 flex list-none flex-wrap gap-x-0 gap-y-[18px] p-0 text-charcoal max-[600px]:flex-col max-[600px]:gap-y-3.5">
              <li className="flex items-center gap-2.5 border-r border-[var(--charcoal-2)] pr-[22px] mr-[22px] last:mr-0 last:border-r-0 last:pr-0 max-[860px]:mr-3.5 max-[860px]:pr-3.5 max-[600px]:border-r-0 max-[600px]:pr-0">
                <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 19c0-8 5-14 15-14 0 9-5 15-13 15" />
                  <path d="M5 19c3-5 6-8 10-10" />
                </svg>
                <span className="grid leading-[1.25] text-charcoal">
                  <strong className="text-[0.9rem]">Fresh ingredients</strong>
                  <small className="text-[0.78rem] text-muted">Always</small>
                </span>
              </li>
              <li className="flex items-center gap-2.5 border-r border-[var(--charcoal-2)] pr-[22px] mr-[22px] last:mr-0 last:border-r-0 last:pr-0 max-[860px]:mr-3.5 max-[860px]:pr-3.5 max-[600px]:border-r-0 max-[600px]:pr-0">
                <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 10h13v4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5v-4Z" />
                  <path d="M17 11h1.5a2.5 2.5 0 0 1 0 5H17" />
                  <path d="M8 3c-1 1.5 1 2.5 0 4M12 3c-1 1.5 1 2.5 0 4" />
                </svg>
                <span className="grid leading-[1.25] text-charcoal">
                  <strong className="text-[0.9rem]">Great taste</strong>
                  <small className="text-[0.78rem] text-muted">Every time</small>
                </span>
              </li>
              <li className="flex items-center gap-2.5 border-r border-[var(--charcoal-2)] pr-[22px] mr-[22px] last:mr-0 last:border-r-0 last:pr-0 max-[860px]:mr-3.5 max-[860px]:pr-3.5 max-[600px]:border-r-0 max-[600px]:pr-0">
                <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 12V4h8l10 10-8 8L3 12Z" />
                  <circle cx="7.5" cy="8.5" r="1.3" />
                </svg>
                <span className="grid leading-[1.25] text-charcoal">
                  <strong className="text-[0.9rem]">Order direct</strong>
                  <small className="text-[0.78rem] text-muted">No app commission</small>
                </span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Scrolling band, attached under the hero */}
      <Marquee className="group flex select-none overflow-hidden border-b border-[var(--border)] bg-oat py-4 text-charcoal [--font-display:var(--font-dm-serif)]">
        {[0, 1].map((n) => (
          <div className="flex min-w-full shrink-0 animate-marquee justify-around [animation-duration:48s] group-hover:[animation-play-state:paused] group-data-held:[animation-play-state:paused] motion-reduce:animate-none" key={n}>
            {marqueeWords.map((t) => (
              <span key={t} className="inline-flex items-center whitespace-nowrap px-6 font-[family-name:var(--font-display)] text-[length:clamp(1.3rem,2.4vw,1.85rem)] after:ml-12 after:size-1.5 after:rounded-full after:bg-charcoal after:content-['']">
                {t}
              </span>
            ))}
          </div>
        ))}
      </Marquee>

      {upcomingClosure && (
        <div className={`${WRAP} mb-8`}>
          <p className="alert info m-0">
            Heads up: {upcomingClosure.scope === 'all' ? 'we’re closed' : `${upcomingClosure.scope} is unavailable`} from {formatLocalDateTime(upcomingClosure.startsAt, tz)} to{' '}
            {formatLocalDateTime(upcomingClosure.endsAt, tz)} ({upcomingClosure.reason}).
          </p>
        </div>
      )}

      {/* Categories */}
      <section className="bg-oat py-[clamp(56px,7vw,88px)]" aria-labelledby="cats-title">
        <div className={WRAP}>
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <h2 id="cats-title" className={SECTION_H2}>
              What are you craving?
            </h2>
            <Link href="/menu" className="inline-flex min-h-11 items-center gap-1.5 font-extrabold text-charcoal no-underline hover:underline hover:underline-offset-4">
              Full menu <span aria-hidden="true">→</span>
            </Link>
          </div>
          {groups.length ? (
            <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 min-[761px]:grid-cols-[repeat(auto-fit,minmax(190px,1fr))] min-[761px]:gap-3.5">
              {groups.map((g) => (
                <li key={g.id} className="min-w-0 max-[760px]:odd:last:col-span-2">
                  <Link href={`/menu#cat-${g.id}`} className="group flex h-full min-h-11 flex-col gap-3 rounded-[24px] bg-white p-[22px] text-charcoal max-[760px]:gap-2 max-[760px]:p-4 no-underline outline-offset-2 transition-shadow duration-200 hover:shadow-[0_8px_24px_rgba(41,45,41,0.10)] motion-reduce:transition-none">
                    <span className="grid size-12 place-items-center rounded-full bg-sage-tint text-sage-deep" aria-hidden="true">
                      <Icon name={g.icon} size={24} strokeWidth={1.75} />
                    </span>
                    <span className="font-[family-name:var(--font-display)] text-[1.65rem] leading-[1.1] max-[760px]:text-[1.35rem]">{g.name}</span>
                    <span className="mt-auto text-[0.95rem] text-muted max-[760px]:text-[0.85rem]">
                      {g.count} {g.count === 1 ? 'dish' : 'dishes'} · <span className="tabular-nums">{formatGHS(g.from)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="empty panel">
              <h3>The menu is coming soon</h3>
              <p>We haven’t published any dishes yet.</p>
            </div>
          )}
        </div>
      </section>

      {/* Favourites */}
      {favourites.length >= 3 && (
        <section className={`${WRAP} py-[clamp(64px,8vw,104px)]`} aria-labelledby="popular-title">
          <PopularDishes
            items={favourites}
            maxQty={sf.ordering.maxItemQuantity}
            heading={
              <h2 id="popular-title" className={SECTION_H2}>
                Customer favourites
              </h2>
            }
          />
        </section>
      )}

      {/* How it works */}
      <section className={`${WRAP} ${favourites.length >= 3 ? '' : 'pt-[clamp(64px,8vw,104px)]'} pb-[clamp(64px,8vw,104px)]`} aria-labelledby="how-title">
        <div className="grid gap-[clamp(28px,4vw,48px)] rounded-[32px] bg-sage p-[clamp(28px,5vw,56px)] text-white min-[901px]:grid-cols-[minmax(0,0.8fr)_minmax(0,2fr)]">
          <h2 id="how-title" className="m-0 text-[length:clamp(2rem,3.6vw,2.8rem)] font-normal leading-[1.1] text-white">
            Order in three easy steps
          </h2>
          <ol className="m-0 grid list-none gap-7 p-0 min-[641px]:grid-cols-3">
            {steps.map((s, n) => (
              <li key={s.title}>
                <span className="font-[family-name:var(--font-display)] text-[2.6rem] leading-none" aria-hidden="true">
                  {n + 1}
                </span>
                <h3 className="m-0 mb-1.5 mt-2.5 font-[family-name:var(--font-body)] text-[1.15rem] font-extrabold text-white">{s.title}</h3>
                <p className="m-0 leading-[1.55] text-white">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* FAQ */}
      <section className={`${WRAP} pb-[clamp(64px,8vw,104px)]`} aria-labelledby="faq-title">
        <div className="grid items-start gap-[clamp(24px,4vw,64px)] min-[901px]:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <div>
            <h2 id="faq-title" className={`${SECTION_H2} mb-4`}>
              Good to know
            </h2>
            <p className="m-0 max-w-[40ch] leading-[1.6] text-muted">
              {r.phone ? (
                <>
                  Can’t find your answer? Call us on{' '}
                  <a href={telHref} className="whitespace-nowrap font-semibold text-charcoal underline underline-offset-[3px]">
                    {r.phone}
                  </a>{' '}
                  or use the{' '}
                </>
              ) : (
                'Can’t find your answer? Use the '
              )}
              <Link href="/help" className="font-semibold text-charcoal underline underline-offset-[3px]">
                help page
              </Link>
              .
            </p>
          </div>
          <FaqAccordion items={FAQ} />
        </div>
      </section>

      {/* Find us */}
      <section className={`${WRAP} grid gap-[22px] pb-[clamp(72px,9vw,120px)] min-[761px]:grid-cols-3`} aria-labelledby="visit-title">
        <div className={`${CARD} p-8`}>
          <h2 id="visit-title" className="m-0 mb-4 text-[1.9rem] font-normal">
            Find us
          </h2>
          <p className="m-0 mb-1.5 font-extrabold">{r.addressLine ? [r.addressLine, r.city].filter(Boolean).join(', ') : 'Address coming soon'}</p>
          <p className="m-0 mb-5 text-muted">{r.pickupInstructions || 'Show your order number at the counter.'}</p>
          {r.phone && (
            <a href={telHref} className="inline-flex min-h-11 items-center gap-2 font-extrabold text-charcoal underline underline-offset-4">
              <Icon name="phone" size={18} /> {r.phone}
            </a>
          )}
        </div>
        <div className={`${CARD} p-8`}>
          <h2 className="m-0 mb-4 text-[1.9rem] font-normal">Opening hours</h2>
          {hours.length ? (
            <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
              {hours.map((g) => (
                <div key={g.days} className="contents">
                  <dt className="font-bold">{g.days}</dt>
                  <dd className="m-0 tabular-nums">{g.time}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="m-0 text-muted">Opening hours coming soon.</p>
          )}
        </div>
        <div className="flex flex-col gap-3.5 rounded-[24px] bg-charcoal p-8 text-white">
          <h2 className="m-0 text-[1.9rem] font-normal text-white">Questions?</h2>
          <p className="m-0 leading-[1.55] text-on-dark-muted">Delivery areas, payments, a problem with an order: we’re happy to help.</p>
          <Link href="/help" className="btn mt-auto border-white bg-white text-charcoal hover:bg-oat focus-visible:shadow-[0_0_0_3px_var(--charcoal),0_0_0_5px_var(--white)]">
            Get help
          </Link>
        </div>
      </section>
    </>
  );
}
