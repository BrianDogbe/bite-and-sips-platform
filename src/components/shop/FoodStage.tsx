import Image from 'next/image';
import { Icon, type IconName } from '../Icon';

/**
 * Advert-style food presentation (the "food stage"): a warm cream stage, a faded and blurred backdrop of food behind,
 * and the dish large in front with a soft natural shadow.
 *
 * - A cut-out photo (food on a transparent background, `cutout`) floats in the middle, like a product advert.
 * - An ordinary photo is shown as a round plate, so it still reads as a styled product shot, not a rectangle in a card.
 * - With no photo, the dish's icon sits on the stage instead.
 *
 * The backdrop is either a collage of other dishes (`backdrop`, used for big stages such as the hero) or, by default,
 * the dish's own photo blown up and blurred. That re-uses the same image file, so it costs no extra download.
 * The stage fills its parent: give the parent a size or aspect ratio and `position: relative`.
 */

// Four warm tones, picked per dish so a page of cards feels consistent without every stage looking identical.
const TONES = [
  'radial-gradient(120% 90% at 50% 40%, #FBF8F1 0%, #EFE9DC 70%, #E6DFCF 100%)',
  'radial-gradient(120% 90% at 50% 40%, #FAF6EE 0%, #EDE4D6 70%, #E3D6C4 100%)',
  'radial-gradient(120% 90% at 50% 40%, #F7F8F2 0%, #E8ECE2 70%, #DCE3D6 100%)',
  'radial-gradient(120% 90% at 50% 40%, #FBF5EF 0%, #F1E4D9 70%, #E9D5C6 100%)',
];
export const toneFor = (key: number | string) => {
  const n = typeof key === 'number' ? key : [...key].reduce((a, c) => a + c.charCodeAt(0), 0);
  return Math.abs(n) % TONES.length;
};

export function FoodStage({
  src,
  alt,
  cutout = false,
  sizes,
  tone = 0,
  icon = 'utensils',
  backdrop,
  priority = false,
  compact = false,
}: {
  src: string | null;
  alt: string;
  cutout?: boolean;
  /** next/image `sizes` for the stage. */
  sizes: string;
  tone?: number;
  icon?: IconName;
  /** Other dish photos for a faded collage behind the dish (big stages only). */
  backdrop?: string[];
  priority?: boolean;
  /** Small stages (phone list rows): a tighter plate and lighter shadow. */
  compact?: boolean;
}) {
  const collage = (backdrop ?? []).filter((b) => b && b !== src).slice(0, 6);
  return (
    <div className="absolute inset-0 isolate overflow-hidden [container-type:size]" style={{ background: TONES[tone % TONES.length] }}>
      {/* Faded backdrop */}
      {collage.length >= 2 ? (
        <div className="absolute -inset-[6%] grid rotate-[-4deg] grid-cols-3 gap-2 opacity-[0.3] blur-[3px] saturate-[0.75]" aria-hidden="true">
          {[...collage, ...collage].slice(0, 9).map((b, n) => (
            <div key={`${b}-${n}`} className="relative overflow-hidden rounded-[14px]">
              <Image src={b} alt="" fill sizes="200px" className="object-cover" />
            </div>
          ))}
        </div>
      ) : src ? (
        <Image src={src} alt="" aria-hidden="true" fill sizes={sizes} className="scale-[1.35] object-cover opacity-[0.32] blur-[14px] saturate-[0.8]" />
      ) : null}
      {/* Cream wash: keeps the backdrop soft and lifts the dish forward */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_48%,rgba(248,246,240,0.25)_0%,rgba(248,246,240,0.7)_62%,rgba(248,246,240,0.88)_100%)]" aria-hidden="true" />

      {src && cutout ? (
        <>
          {/* Contact shadow on the "floor" */}
          <div className="absolute bottom-[9%] left-1/2 h-[9%] w-[62%] -translate-x-1/2 rounded-[50%] bg-[rgba(41,45,41,0.28)] blur-[14px]" aria-hidden="true" />
          <div className="absolute inset-[7%] drop-shadow-[0_16px_18px_rgba(41,45,41,0.25)]">
            <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className="object-contain" />
          </div>
        </>
      ) : src ? (
        <div
          className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full ${
            compact
              ? 'size-[min(90cqw,86cqh)] shadow-[0_8px_16px_-6px_rgba(41,45,41,0.45),0_0_0_3px_rgba(255,255,255,0.85)]'
              : 'size-[min(84cqw,80cqh)] shadow-[0_24px_40px_-14px_rgba(41,45,41,0.5),0_0_0_6px_rgba(255,255,255,0.85)]'
          }`}
        >
          <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />
        </div>
      ) : (
        <div className="absolute inset-0 grid place-items-center text-sage-deep" aria-hidden="true">
          <span className={`grid place-items-center rounded-full bg-[rgba(255,255,255,0.75)] shadow-[0_14px_30px_-14px_rgba(41,45,41,0.35)] ${compact ? 'size-[min(70cqw,62cqh)]' : 'size-[min(56cqw,52cqh)]'}`}>
            <Icon name={icon} size={compact ? 30 : 44} strokeWidth={1.5} />
          </span>
        </div>
      )}
    </div>
  );
}
