import { activeTables } from '../../sim/systems/customers';
import { stallEnabled, stallRectOf } from '../../sim/layout';
import { isOpenAir, maxUmbrellas, needsUmbrella, roofed, stallRainedOut, umbrellasOf } from '../../sim/systems/umbrellas';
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
    const oc = stallEnabled(ctx);
    const max = maxUmbrellas(ctx);
    const canBuy = u.owned < max;
    const intro = raining
      ? oc
        ? '🌧️ Trời đang mưa: bàn dưới mái sạp dù vẫn ngồi được; bàn ngoài mái cần dù. Quầy bếp / quầy line dời ra ngoài mái cũng phải có dù, không thì bếp ngừng nấu.'
        : '🌧️ Trời đang mưa: khách chỉ ghé bàn có dù. Bấm <b>Đẩy dù ra</b> ở bàn muốn che.'
      : u.open.length
        ? '⛅ Tạnh mưa rồi: thu dù về chỗ cất cho gọn.'
        : '☀️ Trời không mưa. Mua sẵn dù để mưa còn kịp che bàn.';
    const unitRows = oc
      ? (['kitchen', 'line'] as const)
          .filter((k) => stallRectOf(ctx, k))
          .map((k) => {
            const id = `stall:${k}`;
            const name = k === 'kitchen' ? 'Quầy bếp' : 'Quầy line';
            const open = u.open.includes(id);
            const busy = queued.some((q) => q.kind === 'umbrella' && q.tableId === id);
            if (roofed(ctx, id)) return `<div class="row" data-key="um-${id}"><span class="big">🏕️</span><div class="grow"><b>${name}</b><div class="muted">Dưới mái sạp dù - không cần dù</div></div></div>`;
            const btn = open
              ? `<button class="mini"${cmd({ type: 'umbrella/close', tableId: id })}${busy || raining ? ' disabled' : ''}>Thu dù</button>`
              : `<button class="mini"${cmd({ type: 'umbrella/open', tableId: id })}${busy || !raining || out >= u.owned ? ' disabled' : ''}>Đẩy dù ra</button>`;
            const note = open ? 'Có dù' : busy ? 'Đang đẩy dù ra…' : stallRainedOut(ctx, k) ? '⚠️ Dầm mưa - chưa có dù' : 'Ngoài mái - mưa thì cần dù';
            return `<div class="row" data-key="um-${id}"><span class="big">${open ? '⛱️' : k === 'kitchen' ? '🍳' : '🛎️'}</span><div class="grow"><b>${name}</b><div class="muted">${note}</div></div>${btn}</div>`;
          })
          .join('')
      : '';
    const rows = tables
      .map((t) => {
        if (oc && roofed(ctx, t.id)) return `<div class="row" data-key="um-${t.id}"><span class="big">🏕️</span><div class="grow"><b>${esc(t.name)}</b><div class="muted">Dưới mái sạp dù - không cần dù</div></div></div>`;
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
        <div class="rp-line"><span>⛱️ Dù đã mua</span><b>${u.owned}/${max}</b></div>
        <button${cmd({ type: 'umbrella/buy' })}${canBuy && state.money >= price ? '' : ' disabled'}>${canBuy ? `Mua thêm 1 dù · ${coins(price)}` : oc ? 'Đã đủ 4 cây dù' : 'Đủ dù cho mọi bàn'}</button>
      </div>
      ${unitRows}${rows}
    </div>`;
  },
};
