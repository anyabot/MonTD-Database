import type { Shop, ShopItem } from './data';
import { walletOf } from './rewards';

type Wallets = Record<string, [string, string | null]>;

/** What a shop takes, from its currency's wallet kind. */
export type ShopKind = 'event' | 'gachamedal' | 'selectbox' | 'other';
export const SHOP_KIND: Record<ShopKind, string> = {
  event: 'Event currency',
  gachamedal: 'Gacha medals',
  selectbox: 'Select tickets',
  other: 'Other',
};
export const shopKind = (s: Shop): ShopKind => {
  const k = s.currency?.[0];
  return k === 'event' || k === 'gachamedal' || k === 'selectbox' ? k : 'other';
};

/** The picture a shop row shows: its own (packs), else its first reward's. */
export function itemIcon(it: ShopItem, wallets: Wallets | undefined): string | null {
  if (it.icon) {
    const w = walletOf(wallets, it.icon[0], it.icon[1]);
    if (w.icon) return w.icon;
  }
  const r = it.items?.[0];
  return r ? walletOf(wallets, r[0], r[1]).icon : null;
}

/** Item groups for the shop page's filter, from the first reward's kind. */
export const ITEM_KIND: Record<string, string> = {
  unit: 'Characters',
  item: 'Items',
  equip: 'Equipment',
  attachable: 'Sub skills',
  unit_exp: 'Awakening',
  ticket: 'Tickets',
  point: 'Gold & crystals',
  charm: 'Charms',
  bom: 'Divine Beasts',
  lootbox: 'Boxes',
  selectbox: 'Boxes',
};
export const itemKind = (it: ShopItem) => ITEM_KIND[it.items?.[0]?.[0] ?? ''] ?? 'Other';
