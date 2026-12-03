'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { BrandMark } from '../BrandMark';
import { Icon } from '../Icon';
import { useCart } from '@/lib/cart';

/** The order in progress on this device (written by the tracking page), so customers can get back to it if they closed that page. */
export const ACTIVE_ORDER_STORE = 'bs_active_order';
export const ACTIVE_ORDER_EVENT = 'bs-active-order';
const ACTIVE_ORDER_MAX_AGE = 24 * 60 * 60 * 1000;

function readActiveOrder(): { token: string; orderNumber: string } | null {
  try {
    const v = JSON.parse(localStorage.getItem(ACTIVE_ORDER_STORE) || 'null') as { token?: string; orderNumber?: string; savedAt?: number } | null;
    if (!v?.token || !v.orderNumber) return null;
    if (!v.savedAt || Date.now() - v.savedAt > ACTIVE_ORDER_MAX_AGE) {
      localStorage.removeItem(ACTIVE_ORDER_STORE);
      return null;
    }
    return { token: v.token, orderNumber: v.orderNumber };
  } catch {
    return null;
  }
}

export function ShopHeader({ name }: { name: string }) {
  const path = usePathname();
  const { count, ready } = useCart();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [active, setActive] = useState<{ token: string; orderNumber: string } | null>(null);
  useEffect(() => {
    const sync = () => setActive(readActiveOrder());
    sync();
    window.addEventListener(ACTIVE_ORDER_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(ACTIVE_ORDER_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, [path]);
  // No need for the shortcut on the order's own page.
  const showActive = active && path !== `/track/${active.token}`;
  useEffect(() => {
    // Read scroll position at most once per frame and only set state when "scrolled" actually flips.
    let last: boolean | null = null;
    let frame = 0;
    const check = () => {
      frame = 0;
      const now = window.scrollY > 24;
      if (now !== last) {
        last = now;
        setScrolled(now);
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    check();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);
  const router = useRouter();
  const pending = useRef(false);
  const focusAfterNav = useRef(false);
  /** Keyboard focus to the top of the page content: its first h1 or h2, or <main> itself. Returns true when a heading got focus. */
  const focusContent = () => {
    const main = document.getElementById('main');
    const heading = main?.querySelector('h1, h2') as HTMLElement | null;
    const target = heading ?? main;
    if (!target) return false;
    if (!target.hasAttribute('tabindex')) {
      target.setAttribute('tabindex', '-1');
      target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
    }
    target.focus({ preventScroll: true });
    return !!heading;
  };
  useEffect(() => {
    setMenuOpen(false);
    pending.current = false;
    if (focusAfterNav.current) {
      requestAnimationFrame(() => {
        // No heading yet (e.g. a page that redirects): keep the request briefly so the page it lands on gets focus.
        if (focusContent()) focusAfterNav.current = false;
        else window.setTimeout(() => (focusAfterNav.current = false), 1500);
      });
    }
  }, [path]);
  /**
   * Header links scroll up smoothly instead of the page just appearing. Same page: glide to the top. Other page:
   * glide up first (at most ~400ms, skipped when already near the top), then navigate. Modified and middle clicks
   * keep the browser default; with prefers-reduced-motion there is no animation.
   */
  const navClick = (href: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    setMenuOpen(false);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (href === path) {
      window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
      if (window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
      focusContent();
      return;
    }
    if (pending.current) return;
    pending.current = true;
    focusAfterNav.current = true;
    if (reduce || window.scrollY < 80) {
      router.push(href);
      return;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const start = performance.now();
    const wait = () => {
      if (window.scrollY < 4 || performance.now() - start > 400) router.push(href);
      else requestAnimationFrame(wait);
    };
    requestAnimationFrame(wait);
  };
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);
  const cur = (p: string) => (path === p || (p !== '/' && path.startsWith(p)) ? 'page' : undefined);

  // On the home page the header floats see-through over the hero photo (white text on a soft dark band) and turns
  // solid ivory once the page scrolls. Every other page has the solid, sticky header.
  const home = path === '/';
  const overHero = home && !scrolled;
  const headerCls = [
    'z-30 border-b transition-[background-color,box-shadow,border-color] duration-[250ms] motion-reduce:transition-none',
    home ? 'fixed inset-x-0 top-0' : 'sticky top-0',
    overHero
      ? "isolate border-transparent bg-transparent before:pointer-events-none before:absolute before:inset-[0_0_-56px_0] before:-z-10 before:bg-gradient-to-b before:from-[rgba(41,45,41,0.62)] before:via-[rgba(41,45,41,0.62)] before:via-55% before:to-[rgba(41,45,41,0)] before:content-['']"
      : `border-line bg-[rgba(248,246,240,0.97)] ${scrolled ? 'shadow-[0_6px_20px_rgba(41,45,41,0.08)]' : ''}`,
  ].join(' ');
  const innerCls = [
    'flex min-h-[68px] w-full items-center gap-4 max-[640px]:gap-2',
    home ? 'max-w-none px-[clamp(20px,5vw,80px)]' : 'mx-auto max-w-[var(--maxw)] px-[var(--gutter)]',
  ].join(' ');
  const brandCls = [
    'inline-flex items-center gap-2.5 whitespace-nowrap font-[family-name:var(--font-display)] text-[1.55rem] font-semibold tracking-[-0.01em] no-underline max-[400px]:text-[1.3rem]',
    overHero ? 'text-white [text-shadow:0_1px_6px_rgba(0,0,0,0.35)]' : 'text-charcoal',
  ].join(' ');
  const linkCls = [
    'rounded-full px-4 py-2.5 font-bold no-underline max-[640px]:hidden',
    overHero
      ? 'text-white [text-shadow:0_1px_6px_rgba(0,0,0,0.35)] hover:bg-[rgba(255,255,255,0.18)] aria-[current=page]:bg-[rgba(255,255,255,0.18)]'
      : 'text-charcoal hover:bg-oat aria-[current=page]:bg-oat',
  ].join(' ');
  const panelLinkCls =
    'block border-b border-[var(--border)] px-1 py-3.5 font-[family-name:var(--font-display)] text-[1.35rem] text-charcoal no-underline last:border-b-0 aria-[current=page]:text-sage-deep';

  return (
    <header className={headerCls}>
      <div className={innerCls}>
        <Link
          href="/"
          className={brandCls}
          aria-label={`${name} home`}
          onClick={navClick('/')}
        >
          <BrandMark />
          <span>{name}</span>
        </Link>
        <nav className="ml-auto flex items-center gap-1.5" aria-label="Main">
          <Link href="/menu" aria-current={cur('/menu')} className={linkCls} onClick={navClick('/menu')}>
            Menu
          </Link>
          <Link href="/about" aria-current={cur('/about')} className={linkCls} onClick={navClick('/about')}>
            About us
          </Link>
          <Link href="/track" aria-current={cur('/track')} className={linkCls} onClick={navClick('/track')}>
            Track order
          </Link>
          <Link href="/account" aria-current={cur('/account')} className={linkCls} onClick={navClick('/account')}>
            Account
          </Link>
          <button
            type="button"
            className={`hidden size-11 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-[1.4rem] max-[640px]:inline-grid ${overHero ? 'text-white hover:bg-[rgba(255,255,255,0.18)]' : 'text-charcoal hover:bg-oat'}`}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setMenuOpen((o) => !o)}
          >
            <span aria-hidden="true">{menuOpen ? '✕' : '☰'}</span>
          </button>
          {showActive && (
            <Link
              href={`/track/${active.token}`}
              onClick={navClick(`/track/${active.token}`)}
              className={`inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-full border-[1.5px] px-3.5 font-bold no-underline max-[400px]:px-2.5 ${overHero ? 'border-[rgba(255,255,255,0.75)] text-white hover:bg-[rgba(255,255,255,0.18)]' : 'border-charcoal text-charcoal hover:bg-oat'}`}
              aria-label={`Your order ${active.orderNumber} is in progress. Track it`}
            >
              <span className="size-2 rounded-full bg-sage motion-safe:animate-pulse" aria-hidden="true" />
              <span className="max-[400px]:hidden">Your order</span>
              <span className="hidden max-[400px]:inline">Order</span>
              <span className="tnum font-semibold max-[900px]:hidden">{active.orderNumber}</span>
            </Link>
          )}
          <Link
            href="/checkout"
            className={`inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full px-[18px] font-extrabold no-underline max-[400px]:px-3.5 ${overHero ? 'bg-white text-charcoal hover:bg-ivory' : 'bg-charcoal text-white hover:bg-charcoal-2'}`}
            aria-label={`Cart, ${ready ? count : 0} items`}
            onClick={navClick('/checkout')}
          >
            <Icon name="cart" size={18} />
            <span aria-hidden="true">
              <span className="max-[400px]:hidden">Cart · </span>
              <span className="tabular-nums">{ready ? count : 0}</span>
            </span>
          </Link>
        </nav>
      </div>
      {menuOpen && (
        <nav
          id="mobile-nav"
          className="absolute inset-x-0 top-full hidden border-b border-[var(--border)] bg-ivory px-[var(--gutter)] pb-3.5 pt-2 shadow-[0_12px_28px_rgba(41,45,41,0.14)] max-[640px]:grid"
          aria-label="Mobile"
        >
          <Link href="/menu" aria-current={cur('/menu')} className={panelLinkCls} onClick={navClick('/menu')}>
            Menu
          </Link>
          <Link href="/about" aria-current={cur('/about')} className={panelLinkCls} onClick={navClick('/about')}>
            About us
          </Link>
          <Link href="/track" aria-current={cur('/track')} className={panelLinkCls} onClick={navClick('/track')}>
            Track an order
          </Link>
          <Link href="/account" aria-current={cur('/account')} className={panelLinkCls} onClick={navClick('/account')}>
            Account
          </Link>
          <Link href="/help" className={panelLinkCls} onClick={navClick('/help')}>
            Help
          </Link>
        </nav>
      )}
    </header>
  );
}
