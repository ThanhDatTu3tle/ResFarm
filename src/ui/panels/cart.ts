import { CART_PRICE, CART_SLOTS, cartSlotsOf, cartSwatchesOf, cartCost, cartOwns, type CartStyle } from '../../data/cartstyle';
import { cmd, esc, ui } from '../dom';
import { coins } from '../format';
import type { Panel } from './types';

const hex = (c: number): string => '#' + c.toString(16).padStart(6, '0');

/**
 * Bảng bên phải khi bấm vào xe: chọn màu từng phần để XEM THỬ ngay trên xe (chưa tốn xu); hài lòng thì bấm Mua & dùng.
 * Mẫu đã mua đổi lại miễn phí; mẫu gốc luôn miễn phí.
 */
export const cartPanel: Panel = {
  id: 'cart',
  label: 'Tuỳ chỉnh xe',
  icon: '',
  render(game, uiState) {
    const { state } = game;
    const kind = game.content.lines.get(state.line).cart.kind;
    const slots = CART_SLOTS.filter((s) => cartSlotsOf(kind).includes(s.id));
    if (!slots.length) return '<p class="muted">Xe này chưa có gì để tuỳ chỉnh.</p>';
    const applied = state.profile.cartStyle ?? {};
    const owned = state.profile.cartOwned;
    const preview: CartStyle = uiState.cartPreview ?? {};
    const picks: CartStyle = {};
    for (const slot of slots) picks[slot.id] = preview[slot.id] ?? applied[slot.id] ?? 0;
    const changed = slots.filter((s) => (picks[s.id] ?? 0) !== (applied[s.id] ?? 0));
    const cost = cartCost(owned, picks);
    const sections = slots.map((slot) => {
      const sel = picks[slot.id] ?? 0;
      const cur = applied[slot.id] ?? 0;
      const tiles = cartSwatchesOf(kind, slot.id)
        .map((sw, i) => {
          const free = cartOwns(owned, slot.id, i);
          const tag = i === cur ? 'Đang dùng' : free ? 'Đã có' : coins(CART_PRICE[slot.id]);
          return `<button class="cart-tile${i === sel ? ' sel' : ''}${i === cur ? ' cur' : ''}" data-key="ct-${slot.id}-${i}"${ui(`cartPick:${slot.id}:${i}`)}>
            <span class="ct-chip" style="background:${hex(sw.color)}"><i style="background:${hex(sw.accent)}"></i></span>
            <span class="ct-name">${esc(sw.name)}</span><span class="ct-tag">${tag}</span></button>`;
        })
        .join('');
      return `<div class="cart-sec" data-key="cs-${slot.id}"><div class="cart-sec-h">${esc(slot.name)}</div><div class="cart-tiles">${tiles}</div></div>`;
    }).join('');
    const canBuy = changed.length > 0 && state.money >= cost;
    const label = !changed.length ? 'Chọn màu để xem thử' : cost > 0 ? `Mua &amp; dùng · ${coins(cost)}` : 'Dùng (miễn phí)';
    return `<div class="cart-panel">
      <div class="muted cart-hint">Bấm màu để xem thử ngay trên xe, thoải mái đổi qua đổi lại. Chỉ tốn xu khi bấm <b>Mua &amp; dùng</b>.</div>
      ${sections}
      <div class="cart-foot" data-key="cart-foot">
        <button class="ghost"${ui('cartReset:')}${changed.length ? '' : ' disabled'}>Hoàn tác</button>
        <button class="primary"${cmd({ type: 'cart/buy', picks })}${canBuy ? '' : ' disabled'}>${label}</button>
      </div>
      ${changed.length && state.money < cost ? '<div class="muted">Chưa đủ xu cho lựa chọn này.</div>' : ''}
    </div>`;
  },
};
