import 'server-only';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Photos under public/brand/ are optional: a page only shows one when the file is really there, so a missing
 * stock photo falls back to the design's plain tile instead of a broken image. Other paths (uploaded menu
 * photos under /media) are served by a route and are trusted as they are.
 */
const seen = new Map<string, boolean>();

export function existingPhoto(src: string | null | undefined): string | null {
  if (!src || !src.startsWith('/')) return null;
  if (!src.startsWith('/brand/')) return src;
  let ok = seen.get(src);
  if (ok === undefined) {
    ok = existsSync(join(process.cwd(), 'public', src));
    // In development keep checking, so photos dropped into the folder show up without a restart.
    if (process.env.NODE_ENV === 'production') seen.set(src, ok);
  }
  return ok ? src : null;
}

/**
 * Stand-in stock photos for dishes that don't have their own photo yet (files in public/brand/stock/).
 * First match wins, so the more specific patterns come first.
 */
const STOCK: [RegExp, string][] = [
  [/beef/i, '/brand/stock/beef-shawarma.jpg'],
  [/shawarma|wrap/i, '/brand/stock/shawarma.jpg'],
  [/salad/i, '/brand/stock/salad.jpg'],
  [/strawberry/i, '/brand/stock/strawberry-milk.jpg'],
  [/chocolate/i, '/brand/stock/chocolate-milk.jpg'],
  [/sandwich/i, '/brand/stock/loaded-sandwich.jpg'],
  [/lunch|box|combo/i, '/brand/stock/lunch-box.jpg'],
];

export function stockPhotoFor(name: string): string | null {
  for (const [re, path] of STOCK) if (re.test(name)) return existingPhoto(path);
  return null;
}

/** Home page hero photos, in order of preference. */
export const HERO_PHOTO = '/brand/stock/hero.jpg';
