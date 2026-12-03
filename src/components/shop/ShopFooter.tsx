import { SocialIcon } from './SocialIcon';
import Link from 'next/link';
import { HoursSummary } from './HoursList';
import type { getStorefront, getMenuForStorefront } from '@/server/storefront';

type Storefront = Awaited<ReturnType<typeof getStorefront>>;
type Menu = Awaited<ReturnType<typeof getMenuForStorefront>>;

const inner = 'mx-auto w-full max-w-[var(--maxw)] px-[var(--gutter)]';
const para = 'm-0 mb-3.5 leading-[1.6] text-on-dark-muted';
const h3 = 'mb-5 mt-0 font-[family-name:var(--font-body)] text-[0.8rem] font-extrabold uppercase tracking-[0.14em] text-white';
const list = 'm-0 grid list-none gap-1 p-0';
const contactList = 'm-0 grid list-none gap-3.5 p-0';
const link =
  'inline-flex min-h-11 items-center text-on-dark-muted no-underline hover:text-white hover:underline hover:underline-offset-4';
const plain = 'text-on-dark-muted no-underline hover:text-white';
const soc =
  'grid size-11 place-items-center rounded-full bg-white text-[0.95rem] text-charcoal no-underline hover:bg-oat hover:text-charcoal focus-visible:rounded-full focus-visible:shadow-[0_0_0_3px_var(--charcoal),0_0_0_5px_var(--white)]';
const ico = 'grid size-9 flex-none place-items-center rounded-full bg-sage text-white';

export function ShopFooter({ sf, menu }: { sf: Storefront; menu: Menu }) {
  const r = sf.restaurant;
  return (
    <footer className="bg-charcoal pt-[clamp(64px,8vw,104px)] text-on-dark-muted">

        <div className={inner}>
          <div className="grid grid-cols-1 gap-[clamp(40px,5vw,80px)] pb-[clamp(56px,7vw,96px)] min-[561px]:grid-cols-2 min-[1001px]:grid-cols-[1.4fr_1fr_1fr_1.3fr]">
            <div>
              <p className="m-0 mb-2 font-[family-name:var(--font-display)] text-[1.9rem] leading-[1.1] text-white">{r.name}</p>
              <p className={para}>{r.tagline || 'Good food. Good mood.'}</p>
              <p className={`${para} max-w-[34ch] text-[0.92rem]`}>Sandwiches, shawarma, salads, combos and drinks, made fresh. Order for pickup or delivery.</p>
              <div className="mt-6 flex gap-3">
                {r.social.instagram && (
                  <a href={r.social.instagram} className={soc} rel="noopener noreferrer" target="_blank" aria-label="Instagram">
                    <SocialIcon brand="instagram" />
                  </a>
                )}
                {r.social.facebook && (
                  <a href={r.social.facebook} className={soc} rel="noopener noreferrer" target="_blank" aria-label="Facebook">
                    <SocialIcon brand="facebook" />
                  </a>
                )}
                {r.social.tiktok && (
                  <a href={r.social.tiktok} className={soc} rel="noopener noreferrer" target="_blank" aria-label="TikTok">
                    <SocialIcon brand="tiktok" />
                  </a>
                )}
                {r.social.x && (
                  <a href={r.social.x} className={soc} rel="noopener noreferrer" target="_blank" aria-label="X">
                    <SocialIcon brand="x" />
                  </a>
                )}
                {r.whatsapp && (
                  <a className={soc} href={`https://wa.me/${r.whatsapp.replace(/[^\d]/g, '')}`} rel="noopener noreferrer" target="_blank" aria-label="WhatsApp">
                    <SocialIcon brand="whatsapp" />
                  </a>
                )}
              </div>
            </div>

            <div>
              <h3 className={h3}>Our Menu</h3>
              <ul className={list}>
                {menu.categories.map((c) => (
                  <li key={c.id}>
                    <Link className={link} href={`/menu#cat-${c.id}`}>{c.name}</Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className={h3}>Useful Links</h3>
              <ul className={list}>
                <li>
                  <Link className={link} href="/about">About us</Link>
                </li>
                <li>
                  <Link className={link} href="/track">Track an order</Link>
                </li>
                <li>
                  <Link className={link} href="/account">My account</Link>
                </li>
                <li>
                  <Link className={link} href="/help">Get help with an order</Link>
                </li>
                <li>
                  <Link className={link} href="/policies">Terms, privacy and refunds</Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className={h3}>Contact Us</h3>
              <ul className={contactList}>
                {r.phone && (
                  <li className="flex items-start gap-4 text-base leading-[1.45]">
                    <span className={ico} aria-hidden="true">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.6 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.6 3.6a1 1 0 0 1-.25 1Z" /></svg>
                    </span>
                    <a className={plain} href={`tel:${r.phone.replace(/\s/g, '')}`}>{r.phone}</a>
                  </li>
                )}
                {r.email && (
                  <li className="flex items-start gap-4 text-base leading-[1.45]">
                    <span className={ico} aria-hidden="true">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>
                    </span>
                    <a className={plain} href={`mailto:${r.email}`}>{r.email}</a>
                  </li>
                )}
                <li className="flex items-start gap-4 text-base leading-[1.45]">
                  <span className={ico} aria-hidden="true">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z" /></svg>
                  </span>
                  <span>{r.addressLine ? [r.addressLine, r.city].filter(Boolean).join(', ') : 'Address coming soon'}</span>
                </li>
                <li className="flex items-start gap-4 text-base leading-[1.45]">
                  <span className={ico} aria-hidden="true">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
                  </span>
                  <span className="m-0 grid gap-0.5">
                    <HoursSummary hours={sf.hours} />
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>
        <div className={`${inner} flex flex-wrap justify-between gap-3 border-t border-[rgba(255,255,255,0.14)] py-6 text-[0.9rem]`}>
          <p className="m-0">© {new Date().getFullYear()} {r.name}. All rights reserved.</p>
          <Link className={plain} href="/policies">Terms, privacy and refunds</Link>
        </div>
    </footer>
  );
}
