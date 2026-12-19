import type { MarketplaceItem, MarketplaceListingType } from '../types';

export const LISTING_TYPE_META: Record<
  MarketplaceListingType,
  { label: string; badgeClass: string; icon: string }
> = {
  venda: {
    label: 'Venda',
    badgeClass: 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300',
    icon: 'fas fa-tag',
  },
  doacao: {
    label: 'Doação',
    badgeClass: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300',
    icon: 'fas fa-hand-holding-heart',
  },
  troca: {
    label: 'Troca',
    badgeClass: 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300',
    icon: 'fas fa-right-left',
  },
  leilao: {
    label: 'Leilão',
    badgeClass: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300',
    icon: 'fas fa-gavel',
  },
};

export function getListingType(item: MarketplaceItem): MarketplaceListingType {
  return item.listingType || 'venda';
}

/** Registra um novo lance no leilão de forma segura e determinística. */
export function placeAuctionBid(
  items: MarketplaceItem[],
  itemId: string,
  bidderId: string,
  increment = 20
): MarketplaceItem[] {
  const safeIncrement = increment > 0 ? increment : 20;
  return items.map((item) => {
    if (item.id !== itemId || getListingType(item) !== 'leilao') return item;
    const base = Math.max(item.price, item.currentBid ?? item.price);
    return {
      ...item,
      currentBid: base + safeIncrement,
      bidCount: (item.bidCount || 0) + 1,
      highestBidderId: bidderId,
    };
  });
}
