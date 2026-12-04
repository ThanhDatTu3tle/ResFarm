import { stageRecipes } from '../data';
import { farmUnlocked } from '../sim/helpers';
import type { Game } from '../sim/game';
import { countryOf } from '../sim/helpers';
import { shopRank } from '../sim/systems/market';
import { dishIconUrl, itemIcon } from './three/itemicons';
import { esc, ui as uiAttr } from './dom';

/**
 * Thông báo "vừa mở khóa" khi lên cấp người chơi / lên cấp bếp / lên hạng quán (nhà mới): chỉ đọc state, không sửa gì.
 * Mỗi thông báo liệt kê những thứ mới dùng được; có món mới học được thì có nút "Xem thử" mở Thực đơn và nhấn các món đó.
 */
/** Nhóm theo nơi dùng thứ vừa mở: mỗi nhóm có nút "Xem thử" mở đúng bảng đó (info = chỉ để biết). */
export type NoticeGroup = 'menu' | 'shop' | 'farm' | 'market' | 'crew' | 'contracts' | 'info';

export const GROUPS: Record<NoticeGroup, { label: string; icon: string; drawer?: string }> = {
  menu: { label: 'Thực đơn', icon: '📖', drawer: 'menu' },
  shop: { label: 'Siêu thị', icon: '🛒', drawer: 'shop' },
  farm: { label: 'Nông trại', icon: '🌱', drawer: 'farm' },
  market: { label: 'Chợ', icon: '🧺', drawer: 'market' },
  crew: { label: 'Nhân viên', icon: '🧑‍🍳', drawer: 'crew' },
  contracts: { label: 'Đơn hàng', icon: '📦', drawer: 'contracts' },
  info: { label: 'Quán', icon: '🏠' },
};

export interface NoticeItem {
  group: NoticeGroup;
  /** Id công thức (nhóm menu): nhấn món này trong Thực đơn khi Xem thử. */
  recipe?: string;
  /** Emoji (hoặc ảnh món / nguyên liệu qua `html`). */
  icon: string;
  html?: string;
  name: string;
  desc: string;
}

export interface Notice {
  icon: string;
  title: string;
  sub: string;
  items: NoticeItem[];
}

interface Gated {
  id: string;
  name: string;
  icon: string;
  level: number;
  cuisine?: string;
  cuisines?: string[];
}

const MAX_OTHERS = 4;

/** Cấp người chơi vừa lên `level`: món mới học được + hàng / cây trồng / nâng cấp vừa đủ cấp. */
export function levelNotice(game: Game, level: number): Notice | null {
  const { content, state } = game;
  const recipes = stageRecipes(content, state).filter((r) => r.unlock.level === level && !state.menu.unlocked.includes(r.id));
  const items: NoticeItem[] = recipes.map((r) => {
    const url = dishIconUrl(r.id);
    return { group: 'menu', recipe: r.id, icon: r.icon, html: url ? `<img src="${url}" alt="">` : undefined, name: r.name, desc: `Món mới có thể học · ${r.unlock.cost} xu` };
  });
  const others: [string, NoticeGroup, Gated[]][] = [
    // Cây trồng / vật nuôi chỉ nhắc khi nông trại đã mở
    ...(farmUnlocked(game.ctx) ? ([['Cây trồng / vật nuôi', 'farm', content.producers.all() as unknown as Gated[]]] as [string, NoticeGroup, Gated[]][]) : []),
    ['Nâng cấp quán', 'shop', content.upgrades.all() as unknown as Gated[]],
    ['Bàn mới', 'shop', content.tableKinds.all() as unknown as Gated[]],
  ];
  const extra: NoticeItem[] = [];
  for (const [label, group, list] of others) {
    for (const d of list) {
      if (d.level !== level) continue;
      if (d.cuisine && d.cuisine !== state.cuisine) continue;
      if (d.cuisines && !d.cuisines.includes(state.cuisine)) continue;
      extra.push({ group, icon: d.icon, name: d.name, desc: `${label} · đã đủ cấp để mua` });
    }
  }
  items.push(...extra.slice(0, MAX_OTHERS));
  if (extra.length > MAX_OTHERS) items.push({ group: 'shop', icon: '➕', name: `Và ${extra.length - MAX_OTHERS} thứ khác`, desc: 'Xem trong Siêu thị' });
  if (!items.length) return null;
  return {
    icon: '🎉',
    title: `Lên cấp ${level}!`,
    sub: recipes.length ? `Bạn đã mở khóa ${recipes.length} món mới có thể học:` : 'Bạn đã mở khóa:',
    items,
  };
}

/** Nguyên liệu ở chợ vừa được bày thêm khi hạng quán đổi từ `from` lên `to` (1 lề đường, 2 quán, 3 nhà hàng). */
function marketItems(game: Game, from: number, to: number): NoticeItem[] {
  const { content, ctx } = game;
  const country = countryOf(ctx);
  const sold = new Set(content.stalls.all().flatMap((s) => s.items));
  return content.items
    .all()
    .filter((it) => sold.has(it.id) && (it.rank ?? 1) > from && (it.rank ?? 1) <= to && (!it.countries || it.countries.includes(country)))
    .map((it) => ({ group: 'market' as const, icon: it.icon, html: itemIcon(it), name: it.name, desc: 'Nguyên liệu mới ở chợ' }));
}

function withMarket(items: NoticeItem[], market: NoticeItem[]): NoticeItem[] {
  const shown = market.slice(0, MAX_OTHERS);
  const rest = market.length - shown.length;
  return [...items, ...shown, ...(rest > 0 ? [{ group: 'market' as const, icon: '➕', name: `Và ${rest} nguyên liệu khác`, desc: 'Xem ở chợ' }] : [])];
}

/** Bếp vừa lên hạng `tier`. */
export function kitchenNotice(game: Game, tier: number): Notice | null {
  const t = game.content.balance.kitchen.tiers[tier - 1];
  if (!t || tier <= 1) return null;
  const items: NoticeItem[] = [
    { group: 'crew', icon: '🧑‍🍳', name: `Thuê được ${t.chefs} đầu bếp`, desc: 'Giao món cho từng người ở bảng Nhân viên' },
    { group: 'info', icon: '🍽️', name: `Quầy line ${t.passSlots} đĩa`, desc: 'Nhiều món chờ bưng hơn cùng lúc' },
  ];
  if (t.helpers) items.push({ group: 'crew', icon: '🙋', name: `Thêm ${t.helpers} chỗ cho nhân viên phục vụ`, desc: 'Thuê thêm người bưng món' });
  return { icon: t.icon, title: `Bếp lên hạng: ${t.name}!`, sub: t.desc, items };
}

/** Quán vừa nới lên hạng `tier` (phòng mới): nguyên liệu mới, đơn giao tận nơi, nhân viên phục vụ. */
export function tierNotice(game: Game, tier: number): Notice | null {
  const { content } = game;
  const room = content.room.tiers[tier - 1];
  if (!room || tier <= 1) return null;
  const rankOf = (t: number) => (t >= 4 ? 3 : 2);
  const items: NoticeItem[] = [{ group: 'info', icon: '🪑', name: 'Mặt bằng rộng hơn', desc: 'Có chỗ cho thêm bàn ghế và đồ trang trí' }];
  if (tier === content.balance.takeout.tier) items.push({ group: 'contracts', icon: '📞', name: 'Đơn giao tận nơi', desc: 'Có quầy cashier ở cửa nhận điện thoại, shipper chở món đi' });
  items.push({ group: 'crew', icon: '🙋', name: 'Thêm một chỗ cho nhân viên phục vụ', desc: 'Thuê thêm người bưng món ở bảng Nhân viên' });
  const market = rankOf(tier) > rankOf(tier - 1) ? marketItems(game, rankOf(tier - 1), rankOf(tier)) : [];
  return { icon: room.icon, title: `Quán lên hạng: ${room.name}!`, sub: 'Bạn đã mở khóa:', items: withMarket(items, market) };
}

/** Xe đẩy vừa lên quán thật. */
export function shopNotice(game: Game): Notice {
  const { content, state } = game;
  const line = content.lines.get(state.line);
  const items: NoticeItem[] = [
    { group: 'contracts', icon: '🛵', name: 'Anh shipper', desc: 'Chở nguyên liệu về quán, nhận đơn đặt hàng ở bảng Đơn hàng' },
    { group: 'info', icon: '🪑', name: 'Mặt bằng quán có tường, có cửa', desc: 'Khách vào ngồi trong nhà' },
  ];
  const market = marketItems(game, 1, shopRank(game.ctx));
  return { icon: '🏠', title: `${line.shop.name} khai trương!`, sub: `Từ ${line.cart.name} giờ đã có quán thật. Bạn đã mở khóa:`, items: withMarket(items, market) };
}

/** HTML dialog Thông báo (một thông báo một lần, theo kiểu sổ menu: biển gỗ + thẻ giấy). */
export function noticeHtml(n: Notice | undefined, more: number): string {
  if (!n) return '';
  const card = (it: NoticeItem) => `<div class="notice-card"><div class="nc-pic">${it.html ?? `<span class="nc-emoji">${it.icon}</span>`}</div>
        <div class="nc-text"><b>${esc(it.name)}</b><span>${esc(it.desc)}</span></div></div>`;
  const order = Object.keys(GROUPS) as NoticeGroup[];
  const cards = order
    .map((g) => {
      const list = n.items.filter((it) => it.group === g);
      if (!list.length) return '';
      const meta = GROUPS[g];
      const head = `<div class="notice-group-head"><b>${meta.icon} ${esc(meta.label)}</b>${meta.drawer ? `<button class="primary small"${uiAttr(`noticeTry:${g}`)}>👀 Xem thử</button>` : ''}</div>`;
      return `<section class="notice-group">${head}${list.map(card).join('')}</section>`;
    })
    .join('');
  return `<div class="backdrop"><div class="dialog notice" role="dialog" aria-label="Thông báo">
    <div class="notice-plank"><b class="plank">Thông báo</b></div>
    <div class="notice-body">
      <h2>${n.icon} ${esc(n.title)}</h2>
      <p class="notice-sub">${esc(n.sub)}</p>
      <div class="notice-list">${cards}</div>
    </div>
    <div class="notice-foot">
      <button class="primary"${uiAttr('noticeClose')}>${more > 0 ? `Đã hiểu! (còn ${more} thông báo)` : 'Đã hiểu!'}</button>
    </div>
  </div></div>`;
}
