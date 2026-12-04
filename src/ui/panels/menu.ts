import { dishIconUrl, itemIcon } from '../three/itemicons';
import { stageRecipes, type RecipeDef } from '../../data';
import type { Game } from '../../sim/game';
import { craftableCount, stockOf } from '../../sim/helpers';
import { cmd, esc, ui as uiAttr } from '../dom';
import { itemTipHtml } from '../sources';
import { coins, qty } from '../format';
import type { Panel, UiState } from './types';
import { isSeasonalDish, seasonalPrice, seasonNames } from '../../sim/calendar';

/** Tag nguyên liệu của món - bấm để xem nguyên liệu đó kiếm ở đâu (chợ / trồng / nuôi / chế biến), tooltip ngay dưới. */
function ingredients(game: Game, recipe: RecipeDef, ui: UiState): string {
  const prefix = `m-${recipe.id}:`;
  const chips = recipe.ingredients
    .map((ing) => {
      const item = game.content.items.get(ing.item);
      const have = stockOf(game.ctx, ing.item);
      const label = item.infinite ? '' : ` ${have}/${ing.qty}`;
      const key = prefix + ing.item;
      return `<button class="chip item-chip ${have >= ing.qty ? '' : 'bad'}${ui.itemTip === key ? ' on' : ''}" title="Bấm để xem ${esc(item.name)} kiếm ở đâu"${uiAttr(`itemTip:${key}`)}>${itemIcon(item)}${label}</button>`;
    })
    .join('');
  const tipItem = ui.itemTip?.startsWith(prefix) ? ui.itemTip.slice(prefix.length) : null;
  return `<div class="dc-ings"><div class="chips">${chips}</div>${tipItem && game.content.items.has(tipItem) ? itemTipHtml(game, tipItem) : ''}</div>`;
}

export const menuPanel: Panel = {
  id: 'menu',
  label: 'Thực đơn',
  icon: '📖',
  // Số món đang bán sắp hết nguyên liệu
  badge(game) {
    const { state, content, ctx } = game;
    return state.menu.active.filter((id) => craftableCount(ctx, content.recipes.get(id).ingredients) < content.balance.lowStockPortions).length;
  },
  modal: true,
  render(game, ui) {
    const { state, content, ctx } = game;
    const recipes = stageRecipes(content, state);
    // Món đang bán sắp hết nguyên liệu lên đầu (ít phần nhất trước), khỏi phải lướt tìm; còn lại giữ thứ tự cũ
    const lowRank = (r: RecipeDef) => {
      const n = state.menu.active.includes(r.id) ? craftableCount(ctx, r.ingredients) : Infinity;
      return n < content.balance.lowStockPortions ? n : Infinity;
    };
    const have = recipes.filter((r) => state.menu.unlocked.includes(r.id)).sort((a, b) => (lowRank(a) === lowRank(b) ? 0 : lowRank(a) < lowRank(b) ? -1 : 1));
    // Món chưa học: học được ngay lên trước, rồi theo cấp
    const learn = recipes.filter((r) => !state.menu.unlocked.includes(r.id)).sort((a, b) => Number(ui.menuFocus?.includes(b.id) ?? 0) - Number(ui.menuFocus?.includes(a.id) ?? 0) || a.unlock.level - b.unlock.level);
    const tab = ui.menuTab === 'learn' && learn.length ? 'learn' : 'have';

    const haveCard = (r: RecipeDef) => {
      const active = state.menu.active.includes(r.id);
      const can = craftableCount(ctx, r.ingredients);
      const low = active && can < content.balance.lowStockPortions;
      return `<div class="dish-card ${active ? '' : 'off'}${low ? ' low-stock' : ''}${ui.itemTip?.startsWith(`m-${r.id}:`) ? ' tip-open' : ''}" data-key="${r.id}">
        ${dishTop(game, r, active ? '' : 'Tạm ngưng', `<span class="${can ? '' : 'bad-text'}" title="Còn nấu được">🍽 <b>${qty(can)}</b> phần</span>`)}
        ${low ? `<div class="low-note">⚠️ Thiếu: ${missingText(game, r)}</div>` : ''}
        ${ingredients(game, r, ui)}
        <button class="dc-btn ${active ? 'on' : ''}"${cmd({ type: 'menu/setActive', recipeId: r.id, active: !active })}>${active ? 'Đang bán' : 'Bán lại'}</button>
      </div>`;
    };
    const learnCard = (r: RecipeDef) => {
      const levelOk = state.level >= r.unlock.level;
      const canBuy = levelOk && state.money >= r.unlock.cost;
      return `<div class="dish-card locked${levelOk ? '' : ' far'}${ui.menuFocus?.includes(r.id) ? ' focus' : ''}${ui.itemTip?.startsWith(`m-${r.id}:`) ? ' tip-open' : ''}" data-key="${r.id}">
        ${dishTop(game, r, levelOk ? '' : `🔒 Cấp ${r.unlock.level}`, '')}
        ${ingredients(game, r, ui)}
        <button class="dc-btn${canBuy ? '' : ' cant'}" aria-disabled="${!canBuy}" title="${canBuy ? '' : esc(lackText(state.level, state.money, r))}"${cmd({ type: 'menu/unlock', recipeId: r.id })}>${levelOk ? `Học món · ${coins(r.unlock.cost)}` : `🔒 Cấp ${r.unlock.level}`}</button>
      </div>`;
    };
    const ready = learn.filter((r) => state.level >= r.unlock.level).length;
    const tabs = `<div class="menu-tabs">
      <button class="${tab === 'have' ? 'on' : ''}"${uiAttr('menuTab:have')}>Món đang có<span class="tab-count">${have.length}</span></button>
      <button class="${tab === 'learn' ? 'on' : ''}"${uiAttr('menuTab:learn')}${learn.length ? '' : ' disabled'}>Món chưa học<span class="tab-count" title="${ready} món đủ cấp để học">${learn.length}</span></button>
    </div>`;
    const list = tab === 'have' ? have.map(haveCard) : learn.map(learnCard);
    // Lưới 4 thẻ mỗi hàng (đọc từ trái sang phải), nhiều món thì cuộn dọc
    return tabs + `<div class="dish-row dish-scroll" data-key="row-${tab}"><div class="dish-page">${list.join('') || '<p class="muted">Chưa có món nào.</p>'}</div></div>`;
  },
};

/**
 * Đầu thẻ món: ảnh món to (chụp từ model 3D trong quán, chưa có model thì emoji) bên trái, cột phải là giá bán (nhãn
 * như mác giá), thời gian nấu, thông tin thêm; dưới là tên món + nhãn mùa.
 */
function dishTop(game: Game, r: RecipeDef, stamp: string, extra: string): string {
  const url = dishIconUrl(r.id);
  const pic = url ? `<img src="${url}" alt="">` : `<span class="dc-emoji">${r.icon}</span>`;
  return `<div class="dc-top"><div class="dc-pic">${pic}${stamp ? `<span class="dc-stamp">${stamp}</span>` : ''}</div>
      <div class="dc-side"><div class="dc-price">${priceText(game, r)}</div>${extra ? `<div class="dc-extra">${extra}</div>` : ''}${seasonBadge(game, r)}</div></div>
    <div class="dc-name dc-tape">${esc(r.name)}</div>`;
}

/** Nhãn món hợp mùa: đúng mùa thì nổi bật (bán đắt hơn), khác mùa thì ghi mùa của món. */
function seasonBadge(game: Game, r: RecipeDef): string {
  if (!r.seasons) return '';
  return isSeasonalDish(game.ctx, r)
    ? `<span class="season-tag ok" title="Đang đúng mùa: giá bán cao hơn">Món hợp mùa +${Math.round((game.content.balance.seasons.dishBonus - 1) * 100)}%</span>`
    : `<span class="season-tag" title="Bán đắt hơn vào mùa này">Hợp mùa ${seasonNames(r.seasons)}</span>`;
}

/** Giá bán hôm nay (đúng mùa thì gạch giá gốc). */
function priceText(game: Game, r: RecipeDef): string {
  const now = seasonalPrice(game.ctx, r);
  return now !== r.price ? `<s>${r.price}</s> <b class="good-text">${coins(now)}</b>` : coins(r.price);
}

/** Điều kiện còn thiếu để học món (nút vẫn bấm được để game báo lý do, nhưng trông như bị khoá). */
function lackText(level: number, money: number, r: RecipeDef): string {
  const miss: string[] = [];
  if (level < r.unlock.level) miss.push(`cấp ${r.unlock.level}`);
  if (money < r.unlock.cost) miss.push(`${r.unlock.cost - money} xu`);
  return `Còn thiếu: ${miss.join(', ')}`;
}

/** Nguyên liệu đang thiếu cho 3 phần nữa (để biết cần mua gì). */
function missingText(game: Game, r: RecipeDef): string {
  const want = game.content.balance.lowStockPortions;
  const miss = r.ingredients
    .map((ing) => ({ item: game.content.items.get(ing.item), need: ing.qty * want - stockOf(game.ctx, ing.item) }))
    .filter((m) => !m.item.infinite && m.need > 0);
  return miss.map((m) => `${itemIcon(m.item)} ${esc(m.item.name)} ×${m.need}`).join(', ') || 'đủ';
}
