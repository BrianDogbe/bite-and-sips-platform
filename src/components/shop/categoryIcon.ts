import type { IconName } from '../Icon';

/** Line icon for a menu category (or a dish in it) when there is no approved photo. Matched by name, with a neutral fallback. */
export function categoryIcon(name: string): IconName {
  const n = name.toLowerCase();
  if (/shawarma|wrap/.test(n)) return 'wrap';
  if (/salad/.test(n)) return 'leaf';
  if (/drink|sip|juice|milk|smoothie/.test(n)) return 'cup';
  if (/combo|box|package/.test(n)) return 'box';
  return 'utensils';
}
