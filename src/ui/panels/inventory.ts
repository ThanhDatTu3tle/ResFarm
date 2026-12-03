import { itemIcon } from '../three/itemicons';
import { categoryNames } from '../../data/items';
import type { ItemCategory } from '../../data';
import { stockOf } from '../../sim/helpers';
import { sellPrice } from '../../sim/systems/contracts';
import { cmd, esc, ui as uiAttr } from '../dom';
import { coins, qty } from '../format';
import type { Panel } from './types';
import { shopCard } from './shop';

/**
 * Bảng Kho: mọi nguyên liệu theo nhóm. Món đang có trong kho bán lại được (nửa giá gốc, theo mùa) - tiện khi nông trại
 * thu nhiều hơn quán dùng. Đồ có sẵn (gạo, nước, gia vị) không bán.
 */
export const inventoryPanel: Panel = {
  id: 'inventory',
  modal: true,
  label: 'Kho',
  icon: '📦',
  // Có quà / đồ trang trí đang cất trong kho chưa bày
  badge(game) {
    return game.state.restaurant.props.filter((p) => p.stored).length;
  },
  render(game, ui) {
    const { content, ctx } = game;
    // Quà khách quen tặng + đồ trang trí đã cất: bày ra quán (tự tìm chỗ trống), rồi kéo tới chỗ muốn ở chế độ sắp xếp
    const stored = game.state.restaurant.props.filter((p) => p.stored);
    const pic = (inner: string) => `<div class="dc-pic inv-pic">${inner}</div>`;
    const gifts = stored
      .map((p) => {
        const def = content.props.get(p.def);
        return shopCard({
          key: 'gift-' + p.uid,
          pic: pic(`<span class="dc-emoji">${def.icon}</span>`),
          name: def.name,
          price: '',
          info: 'Bày ra quán rồi dùng ✋ Sắp xếp để kéo tới chỗ muốn đặt.',
          btns: `<button${cmd({ type: 'prop/place', uid: p.uid })}>Bày ra quán</button>`,
        });
      })
      .join('');
    // Mỗi nhóm nguyên liệu một tab (đỡ phải cuộn dài); số trên tab = số loại đang có trong kho
    const tabs: { id: string; label: string; count: number; html: string }[] = [];
    if (gifts) tabs.push({ id: 'gifts', label: '🎁 Quà cất kho', count: stored.length, html: gifts });
    (Object.keys(categoryNames) as ItemCategory[]).forEach((category) => {
      const items = content.items.all().filter((i) => i.category === category);
      if (!items.length) return;
      // Thẻ giấy như Thực đơn / Siêu thị: đang có lên trước, hết hàng xếp sau (mờ)
      const rank = (i: (typeof items)[number]) => (i.infinite ? 1 : stockOf(ctx, i.id) > 0 ? 0 : 2);
      const cards = [...items]
        .sort((x, y) => rank(x) - rank(y))
        .map((i) => {
          const have = stockOf(ctx, i.id);
          if (i.infinite) return shopCard({ key: i.id, pic: pic(itemIcon(i)), name: i.name, price: '', side: '<span class="pill">∞</span>', info: 'Luôn có sẵn, không bán lại', btns: '' });
          const price = sellPrice(ctx, i.id);
          const sell = (n: number, label: string) => `<button${cmd({ type: 'market/sell', itemId: i.id, qty: n })}>${label}</button>`;
          return shopCard({
            key: i.id,
            cls: have > 0 ? '' : 'off',
            pic: pic(itemIcon(i)),
            name: i.name,
            price: coins(price),
            side: `<span class="pill${have > 0 ? '' : ' bad'}">Có ${qty(have)}</span>`,
            info: have > 0 ? 'Giá bán lại / 1' : 'Hết hàng',
            btns: have > 0 ? `${sell(1, 'Bán 1')}${have > 5 ? sell(5, 'Bán 5') : ''}${sell(have, 'Bán hết')}` : '',
          });
        })
        .join('');
      const count = items.filter((i) => !i.infinite && stockOf(ctx, i.id) > 0).length;
      tabs.push({ id: category, label: categoryNames[category], count, html: cards });
    });
    const cur = tabs.find((t) => t.id === ui.invTab) ?? tabs.find((t) => t.count) ?? tabs[0];
    const tabBar = `<div class="menu-tabs inv-tabs">${tabs.map((t) => `<button class="${t.id === cur.id ? 'on' : ''}"${uiAttr(`invTab:${t.id}`)}>${esc(t.label)}${t.count ? `<span class="tab-count">${t.count}</span>` : ''}</button>`).join('')}</div>`;
    return `${tabBar}<p class="muted inv-note">Kho thừa hàng thì bán lại cho chợ bằng nửa giá gốc (rau đúng mùa rẻ hơn). Có đơn đặt hàng thì giao ở bảng Đơn hàng sẽ lời hơn.</p><div class="dish-scroll" data-key="inv-scroll"><div class="dish-page shop-page inv-page" data-key="inv-${cur?.id}">${cur?.html ?? ''}</div></div>`;
  },
};
