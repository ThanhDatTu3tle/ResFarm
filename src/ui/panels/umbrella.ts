import { activeTables } from '../../sim/systems/customers';
import { isOpenAir, needsUmbrella, umbrellasOf } from '../../sim/systems/umbrellas';
import { cmd, esc } from '../dom';
import { coins } from '../format';
import type { Panel } from './types';

/** Bảng nhỏ bên phải: dù che mưa của quán lề đường - mua dù, chọn bàn để đẩy dù ra, hết mưa thì thu dù về. */
export const umbrellaPanel: Panel = {
  id: 'umbrella',
  label: 'Dù che mưa',
  icon: '⛱️',
  render(game) {
    const { state, content, ctx } = game;
    if (!isOpenAir(ctx)) return '<p class="muted">Quán có mái che, không cần dù.</p>';
    const u = umbrellasOf(state.restaurant);
    const tables = activeTables(ctx).filter((t) => !t.takeaway);
    const raining = needsUmbrella(ctx);
    const price = content.balance.umbrella.price;
    const queued = state.restaurant.waiter.tasks.filter((t) => t.kind === 'umbrella');
    const out = u.open.length + queued.filter((t) => t.kind === 'umbrella' && t.open).length;
    const canBuy = u.owned < tables.length;
    const intro = raining
      ? '🌧️ Trời đang mưa: khách chỉ ghé bàn có dù. Bấm <b>Đẩy dù ra</b> ở bàn muốn che.'
      : u.open.length
        ? '⛅ Tạnh mưa rồi: thu dù về chỗ cất cho gọn.'
        : '☀️ Trời không mưa. Mua sẵn dù để mưa còn kịp che bàn.';
    const rows = tables
      .map((t) => {
        const open = u.open.includes(t.id);
        const busy = queued.some((q) => q.kind === 'umbrella' && q.tableId === t.id);
        const btn = open
          ? `<button class="mini"${cmd({ type: 'umbrella/close', tableId: t.id })}${busy ? ' disabled' : ''}>Thu dù</button>`
          : `<button class="mini"${cmd({ type: 'umbrella/open', tableId: t.id })}${busy || !raining || out >= u.owned ? ' disabled' : ''}>Đẩy dù ra</button>`;
        return `<div class="row" data-key="um-${t.id}"><span class="big">${open ? '⛱️' : '🪑'}</span><div class="grow"><b>${esc(t.name)}</b><div class="muted">${open ? 'Có dù' : busy ? 'Đang đẩy dù ra…' : 'Chưa có dù'}</div></div>${btn}</div>`;
      })
      .join('');
    return `<div class="lot-panel">
      <div class="card" data-key="um-head"><div class="muted">${intro}</div>
        <div class="rp-line"><span>⛱️ Dù đã mua</span><b>${u.owned}/${tables.length}</b></div>
        <button${cmd({ type: 'umbrella/buy' })}${canBuy && state.money >= price ? '' : ' disabled'}>${canBuy ? `Mua thêm 1 dù · ${coins(price)}` : 'Đủ dù cho mọi bàn'}</button>
      </div>
      ${rows}
    </div>`;
  },
};
