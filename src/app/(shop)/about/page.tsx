import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { getStorefront } from '@/server/storefront';
import { existingPhoto, HERO_PHOTO } from '@/server/photos';
import { DEFAULT_STORY, VALUES, PROCESS } from '@/lib/about-story';
import { approvedPhoto } from '@/lib/brand-photos';

export const metadata: Metadata = { title: 'About us' };
export const dynamic = 'force-dynamic';

const WRAP = 'mx-auto w-full max-w-[var(--maxw)] px-[var(--gutter)]';
const EYEBROW = 'm-0 mb-3.5 text-[0.8rem] font-extrabold uppercase tracking-[0.14em] text-sage-deep';
const SECTION_H2 = 'm-0 mb-8 text-[length:clamp(2.1rem,4vw,2.9rem)] font-normal leading-[1.08] text-charcoal';

export default async function AboutPage() {
  const sf = await getStorefront();
  const r = sf.restaurant;
  const story = r.about ? r.about.split(/\n{2,}/).filter(Boolean) : DEFAULT_STORY;
  const photo = approvedPhoto('/brand/tuna-sandwich.jpg') ?? existingPhoto(HERO_PHOTO);

  return (
    <>
      {/* Story */}
      <section className={`${WRAP} grid items-center gap-[clamp(32px,5vw,64px)] py-[clamp(48px,7vw,88px)] min-[901px]:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]`} aria-labelledby="about-title">
        <div>
          <p className={EYEBROW}>Our story</p>
          <h1 id="about-title" className="m-0 mb-6 text-balance text-[length:clamp(2.5rem,5vw,4.2rem)] font-normal leading-[1.05] tracking-[-0.02em] text-charcoal">
            A good meal can turn a rushed day around.
          </h1>
          {story.map((p, i) => (
            <p key={i} className="m-0 mb-4 max-w-[60ch] text-[1.1rem] leading-[1.7] text-[#454a45]">
              {p}
            </p>
          ))}
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/menu" className="btn primary lg">
              See the menu
            </Link>
            <Link href="/help" className="btn lg border-charcoal bg-transparent">
              Contact us
            </Link>
          </div>
        </div>
        {photo && (
          <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[32px] bg-oat max-[900px]:order-first max-[900px]:aspect-[16/10]">
            <Image src={photo} alt="Freshly made food from Bite & Sips" fill priority sizes="(max-width: 900px) 100vw, 45vw" className="object-cover" />
          </div>
        )}
      </section>

      {/* Values */}
      <section className="bg-oat py-[clamp(56px,7vw,88px)]" aria-labelledby="values-title">
        <div className={WRAP}>
          <h2 id="values-title" className={SECTION_H2}>
            What we stand for
          </h2>
          <ul className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-4 p-0">
            {VALUES.map((v, i) => (
              <li key={v.title} className="rounded-[24px] bg-white p-7">
                <span className="font-[family-name:var(--font-display)] text-[2.2rem] leading-none text-sage-deep" aria-hidden="true">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <h3 className="m-0 mb-2 mt-3.5 font-[family-name:var(--font-body)] text-[1.2rem] font-extrabold text-charcoal">{v.title}</h3>
                <p className="m-0 leading-[1.6] text-[#454a45]">{v.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* After you order */}
      <section className={`${WRAP} py-[clamp(56px,7vw,88px)]`} aria-labelledby="process-title">
        <h2 id="process-title" className={SECTION_H2}>
          What happens after you order
        </h2>
        <ol className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(100%,230px),1fr))] gap-x-8 gap-y-6 p-0">
          {PROCESS.map((p, i) => (
            <li key={p.title} className="border-t-2 border-sage pt-5">
              <span className="text-[0.85rem] font-extrabold tabular-nums text-sage-deep">Step {i + 1}</span>
              <h3 className="m-0 mb-2 mt-1.5 font-[family-name:var(--font-body)] text-[1.15rem] font-extrabold text-charcoal">{p.title}</h3>
              <p className="m-0 leading-[1.6] text-[#454a45]">{p.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Call to action */}
      <section className={`${WRAP} pb-[clamp(64px,8vw,104px)]`} aria-labelledby="cta-title">
        <div className="flex flex-wrap items-center justify-between gap-7 rounded-[32px] bg-sage p-[clamp(28px,5vw,56px)] text-white">
          <h2 id="cta-title" className="m-0 max-w-[18ch] text-[length:clamp(2rem,3.6vw,2.8rem)] font-normal leading-[1.1] text-white">
            Hungry? Let’s get you sorted.
          </h2>
          <Link href="/menu" className="btn lg border-white bg-white text-charcoal hover:bg-oat focus-visible:shadow-[0_0_0_3px_var(--sage),0_0_0_5px_var(--white)]">
            See the menu <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>
    </>
  );
}
