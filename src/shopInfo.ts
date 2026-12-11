import type { Shop, ShopItem } from './data';
import { walletOf } from './rewards';
import { tx } from './i18n';

type Wallets = Record<string, [string, string | null]>;

/** What a shop takes, from its currency's wallet kind. */
export type ShopKind = 'event' | 'gachamedal' | 'selectbox' | 'other';
export const SHOP_KIND: Record<ShopKind, string> = {
  event: tx('Event currency', 'イベント通貨'),
  gachamedal: tx('Gacha medals', 'ガチャメダル'),
  selectbox: tx('Select tickets', 'セレクトチケット'),
  other: tx('Other', 'その他'),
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
  unit: tx('Characters', 'キャラクター'),
  item: tx('Items', 'アイテム'),
  equip: tx('Equipment', '装備'),
  attachable: tx('Sub skills', 'サブスキル'),
  unit_exp: tx('Awakening', '覚醒'),
  ticket: tx('Tickets', 'チケット'),
  point: tx('Gold & crystals', 'ゴールド・クリスタル'),
  charm: tx('Charms', 'チャーム'),
  bom: tx('Divine Beasts', '獣神'),
  lootbox: tx('Boxes', 'ボックス'),
  selectbox: tx('Boxes', 'ボックス'),
};
export const itemKind = (it: ShopItem) => ITEM_KIND[it.items?.[0]?.[0] ?? ''] ?? tx('Other', 'その他');
