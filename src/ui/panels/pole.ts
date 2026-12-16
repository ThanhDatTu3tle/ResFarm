import { cmd } from '../dom';
import { coins } from '../format';
import type { Panel } from './types';

/** Bảng nhỏ bên phải khi bấm cột điện có dán giấy: trả tiền để điện lực dời cột đi (chỉ cho gọn mắt, không ảnh hưởng chơi). */
export const polePanel: Panel = {
  id: 'pole',
  label: 'Cột điện',
  icon: '',
  render(game) {
    const { state, content } = game;
    const price = content.balance.pole.cost;
    if (state.restaurant.poleMoved) return '<div class="lot-panel"><div class="card" data-key="pole-done"><div class="muted">⚡ Cột điện đã được dời đi rồi.</div></div></div>';
    return `<div class="lot-panel">
      <div class="card" data-key="pole-head">
        <div class="muted">Cột điện này cản tầm nhìn bên phải quán (nhất là khi đã mở rộng quán ra bãi đất hoang). Thuê điện lực dời cột sang chỗ khác: chỉ gọn mắt hơn, không ảnh hưởng gì tới việc bán hàng.</div>
        <button${cmd({ type: 'pole/move' })}${state.money >= price ? '' : ' disabled'}>⚡ Dời cột điện · ${coins(price)}</button>
      </div>
    </div>`;
  },
};
