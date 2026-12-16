import { lampsOf } from '../../sim/helpers';
import { stallEnabled } from '../../sim/layout';
import { cmd } from '../dom';
import { coins } from '../format';
import type { Panel } from './types';

/** Bảng nhỏ bên phải khi bấm bóng đèn của quán: số bóng đang sáng, mua thêm bóng (chiều tối khách ghé nhiều hơn). */
export const lampPanel: Panel = {
  id: 'lamp',
  label: 'Bóng đèn quán',
  icon: '',
  render(game) {
    const { state, content, ctx } = game;
    const b = content.balance.lamps;
    const have = lampsOf(ctx);
    const full = have >= b.max;
    const price = b.prices[have - b.base] ?? b.prices[b.prices.length - 1];
    const bonus = Math.round(b.bonus * (have - b.base) * 100);
    const next = Math.round(b.bonus * (have + 1 - b.base) * 100);
    const from = `${Math.floor(b.eveningFrom / 60)}:00`;
    const bulbs = Array.from({ length: b.max }, (_, i) => `<span class="lamp-bulb${i < have ? ' on' : ''}"></span>`).join('');
    if (stallEnabled(ctx)) return '<div class="lot-panel"><div class="card" data-key="lamp-shop"><b>💡 Đèn quán</b><div class="muted">Chọn 1 trong 2: 3 đèn treo tường hoặc dây đèn giăng sân. Mua ở Siêu thị → tab Đèn.</div></div></div>';
    const lightsPrice = content.balance.stringLights.cost;
    const strings = !stallEnabled(ctx) ? '' : state.restaurant.stringLights
      ? '<div class="card" data-key="lights"><div class="muted">🏮 Dây đèn treo đã giăng quanh sân.</div></div>'
      : `<div class="card" data-key="lights"><div class="muted">Xe ốc chưa có dây đèn treo. Giăng dây đèn vàng cho sân ăn rực rỡ buổi tối (chỉ để đẹp, không đổi số khách).</div><button${cmd({ type: 'lights/buy' })}${state.money >= lightsPrice ? '' : ' disabled'}>🏮 Giăng dây đèn · ${coins(lightsPrice)}</button></div>`;
    return `<div class="lot-panel">${strings}
      <div class="card" data-key="lamp-head">
        <div class="muted">Đèn sáng thì buổi tối khách dễ thấy quán mà ghé hơn. Từ ${from} chiều, mỗi bóng mua thêm cộng +${Math.round(b.bonus * 100)}% khách và +${Math.round(b.repBonus * 100)}% điểm uy tín từ khách ăn tối. Lên 4★ cần ít nhất ${content.balance.reputation.requires[4]?.lamps ?? 0} bóng.</div>
        <div class="lamp-row" data-key="lamp-row">${bulbs}</div>
        <div class="rp-line"><span>Bóng đang sáng</span><b>${have}/${b.max}</b></div>
        <div class="rp-line"><span>Khách buổi tối</span><b>${bonus > 0 ? `+${bonus}%` : 'như thường'}</b></div>
        <button${cmd({ type: 'lamp/buy' })}${!full && state.money >= price ? '' : ' disabled'}>${full ? 'Quán đủ đèn rồi' : `Mua thêm 1 bóng · ${coins(price)} (khách tối +${next}%)`}</button>
      </div>
    </div>`;
  },
};
