import type { Metadata } from 'next';
import { getMenuForStorefront, getStorefront } from '@/server/storefront';
import { MenuBrowser } from '@/components/shop/MenuBrowser';
import type { ClientMenuItem } from '@/components/shop/types';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Menu' };

export default async function MenuPage({ searchParams }: { searchParams: Promise<{ item?: string }> }) {
  const [menu, sf, sp] = await Promise.all([getMenuForStorefront(), getStorefront(), searchParams]);
  const now = new Date();
  const activeClosure = sf.closures.find((c) => new Date(c.startsAt) <= now);
  const notice =
    activeClosure || !sf.ordering.acceptingOrders || !sf.openNow
      ? activeClosure
        ? `Temporarily closed${activeClosure.reason ? `: ${activeClosure.reason}` : ''}. You can still browse the menu.`
        : !sf.ordering.acceptingOrders
          ? `${sf.ordering.pauseMessage} You can still browse the menu.`
          : 'We’re closed right now. You can still schedule an order for later at checkout.'
      : null;
  return (
    <MenuBrowser
      categories={menu.categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug, description: c.description }))}
      items={menu.items as unknown as ClientMenuItem[]}
      bestsellerIds={menu.bestsellerIds}
      maxQty={sf.ordering.maxItemQuantity}
      initialItem={sp.item ?? null}
      notice={notice}
    />
  );
}
