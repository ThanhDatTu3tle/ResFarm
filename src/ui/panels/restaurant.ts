import { activeTables, furnitureLocked, occupiedSeats } from '../../sim/systems/customers';
import { FULL_KIT_DISCOUNT, fullKitPlan, lotsCleared, type FullKitPlan } from '../../sim/systems/home';
import type { Game } from '../../sim/game';
import { kitchenTierOf, passSlots } from '../../sim/systems/kitchen';
import { bar, cmd, esc, ui } from '../dom';
import { bonusText } from './shop';
import { coins } from '../format';
import type { Panel } from './types';

/** Máy ảnh vẽ tay kiểu game: thân kem viền nâu, ống kính cam, đèn flash vàng. */
const CAMERA_SVG = `<svg viewBox="0 0 40 32" width="38" height="30" aria-hidden="true"><rect x="9" y="4" width="11" height="7" rx="2" fill="#f2c14e" stroke="#5e3416" stroke-width="2.2"/><rect x="2.5" y="8" width="35" height="21" rx="5" fill="#fff3dc" stroke="#5e3416" stroke-width="2.5"/><rect x="2.5" y="8" width="35" height="6" rx="3" fill="#e2703a" opacity=".9"/><circle cx="20" cy="18.5" r="7.5" fill="#b94f22" stroke="#5e3416" stroke-width="2.5"/><circle cx="20" cy="18.5" r="3.6" fill="#4a2a18"/><circle cx="18.4" cy="16.9" r="1.3" fill="#fff"/><circle cx="32" cy="12.5" r="1.6" fill="#fff" stroke="#5e3416" stroke-width="1.2"/></svg>`;

export const restaurantPanel: Panel = {
  id: 'restaurant',
  modal: true,
  label: 'Quán',
  icon: '🏠',
  render(game) {
    const { state, content, ctx } = game;
    const { orders, staff, parties } = state.restaurant;

    const chefs = staff
      .map((s) => {
        const def = content.staff.get(s.id);
        const order = orders.find((o) => o.id === s.orderId);
        const recipe = order && content.recipes.get(order.recipeId);
        return `<div class="row" data-key="${s.id}">
          <span class="big">${def.icon}</span>
          <div class="grow"><b>${esc(def.name)}</b>
            <div class="muted">${recipe ? `${recipe.icon} ${esc(recipe.name)}` : 'Đang rảnh'}</div>
            ${order && recipe ? bar(order.progress / recipe.cookTime) : ''}
          </div></div>`;
      })
      .join('');

    const queued = orders.filter((o) => o.status === 'queued');
    const atPass = orders.filter((o) => o.status === 'ready');
    const tables = activeTables(ctx)
      .map((t) => {
        const used = occupiedSeats(ctx, t.id).length;
        return `<div class="chip ${used ? 'on' : ''}">${esc(t.name)} <b>${used}/${t.seats}</b></div>`;
      })
      .join('');

    const today = state.stats.today;
    const waiting = parties.filter((p) => p.phase === 'queue').length;
    // Quán của riêng mình: tên, hạng quán, thú cưng, đồ trang trí đang cất kho
    const tiers = content.room.tiers;
    const tier = tiers[state.restaurant.tier - 1];
    const cartDef = state.stage === 'cart' ? content.lines.get(state.line).cart : null;
    const pets = state.profile.petsOut.map((id) => content.pets.get(id));
    const stored = state.restaurant.props.filter((p) => p.stored);
    const storage = stored.length
      ? `<h3>Kho đồ trang trí</h3>${stored
          .map((p) => {
            const def = content.props.get(p.def);
            return `<div class="row" data-key="st-${p.uid}"><span class="big">${def.icon}</span><div class="grow"><b>${esc(def.name)}</b><div class="muted">${bonusText(def.modifiers) || 'Chỉ để đẹp'}</div></div><button class="mini"${cmd({ type: 'prop/place', uid: p.uid })}>Bày ra</button></div>`;
          })
          .join('')}`
      : '';
    // Bố cục 3 cột (dialog rộng): [Quán + Hôm nay] [Nâng hạng + Gian bếp] [Bàn ăn + Quầy + Kho đồ]
    const pass = atPass.length ? atPass.map((o) => content.recipes.get(o.recipeId).icon).join(' ') : '<span class="muted">trống</span>';
    const queue = queued.length ? queued.map((o) => content.recipes.get(o.recipeId).icon).join(' ') : '<span class="muted">trống</span>';
    const stat = (icon: string, label: string, value: string, cls = '') => `<div class="rp-stat ${cls}"><span>${icon} ${label}</span><b>${value}</b></div>`;
    return `<div class="rp-grid">
      <section class="rp-col">
        <div class="rp-box rp-profile" data-key="profile">
          <div class="rp-id">
            <div class="grow"><b class="shop-name">${esc(state.profile.name)}</b><div class="muted">${cartDef ? esc(cartDef.name) : `Hạng: ${esc(tier.name)}`}${pets.map((p) => ` · ${p.icon} ${esc(p.name)}`).join('')}</div></div>
            <button class="mini rp-photo"${ui('photo')} title="Chụp ảnh quán" aria-label="Chụp ảnh quán">${CAMERA_SVG}</button></div>
          <div class="rp-actions"><button class="mini"${ui('rename')}>Đổi tên quán</button><button class="mini${furnitureLocked(game.ctx) ? ' cant' : ''}"${ui('edit')}${furnitureLocked(game.ctx) ? ' title="Chỉ sắp xếp quán ngoài giờ làm việc"' : ''}>Sắp xếp quán</button></div>
        </div>
        <div class="rp-box" data-key="today"><h4 class="rp-tape">Hôm nay</h4>
          <div class="rp-stats">
            ${stat('💰', 'Doanh thu', coins(today.revenue), 'big')}
            ${stat('💸', 'Đã chi', coins(today.spent))}
            ${stat('💝', 'Tiền tip', coins(today.tips))}
            ${stat('🍳', 'Món đã nấu', String(today.dishes))}
            ${stat('😠', 'Khách bỏ về', String(today.guestsLost), today.guestsLost ? 'bad' : '')}
          </div></div>
      </section>
      <section class="rp-col">
        <div class="rp-box" data-key="tables"><h4 class="rp-tape">Bàn ăn</h4>
          <div class="chips">${tables}</div>
          <div class="rp-line"><span>👥 Đang xếp hàng</span><b>${waiting} nhóm</b></div>
          <div class="rp-line"><span>🔔 Quầy ra món</span><b>${pass}</b></div>
          <div class="rp-line"><span>📝 Đơn chờ nấu</span><b>${queue}</b></div>
        </div>
      </section>
      <section class="rp-col">
        <div class="rp-box" data-key="kitchen"><h4 class="rp-tape">Gian bếp</h4>${kitchenCard(game)}<div class="rp-chefs">${chefs}</div></div>
        ${stored.length ? `<div class="rp-box" data-key="storage">${storage.replace('<h3>Kho đồ trang trí</h3>', '<h4 class="rp-tape">Kho đồ trang trí</h4>')}</div>` : ''}
      </section>
    </div>`;
  },
};

/** Bấm bãi đất hoang cạnh quán: camera lướt tới lô đất, bảng nhỏ bên phải hiện thẻ dọn lô / nâng hạng / lên quán (không che màn hình). */
export const lotPanel: Panel = {
  id: 'lot',
  label: 'Mở rộng quán',
  icon: '🏗️',
  render(game) {
    return `<div class="lot-panel">${upgradeCards(game)}</div>`;
  },
};

/**
 * Giai đoạn xe đẩy: thẻ "Lên quán" - đủ cấp + tiền thuê mặt bằng thì dọn từ xe đẩy vào quán (mặt bằng, thực đơn đầy đủ,
 * nâng hạng, thuê thêm người). Phải đợi khách về hết mới dọn được.
 */
function openShopCard(game: Game): string {
  const { state, content } = game;
  const line = content.lines.get(state.line);
  const shop = content.cuisines.get(line.shop.cuisine);
  const ready = state.level >= line.shopLevel;
  const busy = state.restaurant.parties.length > 0;
  const btn = !ready ? `🔒 Cấp ${line.shopLevel}` : busy ? 'Đợi khách về' : coins(line.shopCost);
  return `<div class="card upgrade-card" data-key="open-shop"><div class="row"><span class="big">🏠</span>
      <div class="grow"><b>Lên quán: ${esc(line.shop.name)}</b>
        <div class="muted">Đang bán ${line.cart.icon} ${esc(line.cart.name)} bên lề đường. Đủ cấp ${line.shopLevel} và có ${coins(line.shopCost)} tiền thuê mặt bằng là dọn vào quán: ${esc(shop.blurb)}</div></div>
      <button${cmd({ type: 'line/openShop' })}${ready && !busy && state.money >= line.shopCost ? '' : ' disabled'}>${btn}</button></div></div>`;
}

/** Hạng bếp hiện tại + nút nâng hạng (bếp + quầy line). */
function kitchenCard(game: Game): string {
  const { state, content, ctx } = game;
  if (state.stage === 'cart') return `<div class="muted">${content.lines.get(state.line).cart.icon} Bếp xe đẩy: ${state.restaurant.staff.length} người đứng bếp. Lên quán mới mở rộng bếp được.</div>`;
  const tiers = content.balance.kitchen.tiers;
  const cur = kitchenTierOf(ctx);
  const next = tiers[state.restaurant.kitchenTier];
  const now = `<div class="muted">${cur.icon} <b>${esc(cur.name)}</b> · ${state.restaurant.staff.length}/${cur.chefs} đầu bếp · quầy line ${passSlots(ctx)} đĩa</div>`;
  const up = next
    ? `<div class="card" data-key="kitchen-next"><div class="row"><span class="big">${next.icon}</span>
        <div class="grow"><b>Mở rộng bếp: ${esc(next.name)}</b><div class="muted">${esc(next.desc)}</div></div>
        <button${cmd({ type: 'kitchen/upgrade' })}${state.level >= next.level && state.money >= next.cost ? '' : ' disabled'}>${state.level >= next.level ? coins(next.cost) : `🔒 Cấp ${next.level}`}</button></div></div>`
    : '<div class="muted">🏅 Bếp đã ở hạng cao nhất.</div>';
  return now + up;
}

let kitCache: { key: string; plan: FullKitPlan | null } | null = null;

/** Gói nâng hạng + đủ bàn (tính lại khi bố cục / hạng / cấp đổi - chạy thử trên bản sao state nên không tính mỗi khung hình). */
function cachedKit(game: Game): FullKitPlan | null {
  const r = game.state.restaurant;
  const key = JSON.stringify([r.tier, game.state.level, r.layout, r.extraTables, r.storedTables, r.props.length]);
  if (kitCache?.key !== key) kitCache = { key, plan: fullKitPlan(game.ctx) };
  return kitCache.plan;
}

/** Thẻ nâng hạng quán: nâng thường + gói "nâng hạng + trang bị đủ bàn" giảm giá (dùng ở bảng Quán và Siêu thị). */
export function upgradeCards(game: Game): string {
  const { state, content } = game;
  if (state.stage === 'cart') return openShopCard(game);
  const next = content.room.tiers[state.restaurant.tier];
  if (!next) return '<div class="muted">🏆 Quán đã lên hạng cao nhất.</div>';
  const unlocked = state.level >= next.level;
  // Bãi đất hoang bên Đông: phải dọn xong lô kế bên mới nâng hạng được
  const lot = next.id - 1;
  if (lotsCleared(state) < lot && next.clear) {
    const clearing = state.restaurant.lots?.clearing;
    const pct = clearing ? Math.round((1 - clearing.left / next.clear.minutes) * 100) : 0;
    const left = clearing ? Math.ceil(clearing.left / 60 * 10) / 10 : 0;
    const btn = clearing
      ? '<button disabled>🚧 Đang dọn</button>'
      : `<button${cmd({ type: 'lot/clear' })}${unlocked && state.money >= next.clear.cost ? '' : ' disabled'}>${unlocked ? coins(next.clear.cost) : `🔒 Cấp ${next.level}`}</button>`;
    return `<div class="card" data-key="lot-${lot}"><div class="row"><span class="big">🚧</span>
    <div class="grow"><b>Dọn lô đất hoang số ${lot}</b>
    <div class="muted">${clearing
      ? `Đội thợ đang dọn xà bần, cỏ dại… ${pct}% - còn khoảng ${left} giờ.`
      : `Bãi đất bỏ hoang cạnh quán. Thuê đội thợ dọn sạch (${next.clear.minutes / 60} giờ) để mở rộng lên ${esc(next.name)}.`}</div>
    ${clearing ? `<div class="bar green"><i style="width:${pct}%"></i></div>` : ''}</div>
    ${btn}</div></div>`;
  }
  const plain = `<div class="card" data-key="tier-next"><div class="row"><span class="big">${next.icon}</span>
    <div class="grow"><b>Nâng lên ${esc(next.name)}</b><div class="muted">${esc(next.desc)}</div></div>
    <button${cmd({ type: 'restaurant/upgrade' })}${unlocked && state.money >= next.cost ? '' : ' disabled'}>${unlocked ? coins(next.cost) : `🔒 Cấp ${next.level}`}</button></div></div>`;
  const kit = unlocked ? cachedKit(game) : null;
  if (!kit || !kit.tables.length) return plain;
  const counts = new Map<string, number>();
  for (const t of kit.tables) counts.set(t.kind, (counts.get(t.kind) ?? 0) + 1);
  const list = [...counts].map(([k, n]) => `${n} ${esc(content.tableKinds.get(k).name.toLowerCase())}`).join(', ');
  const combo = `<div class="card" data-key="tier-full"><div class="row"><span class="big">🎁</span>
    <div class="grow"><b>Nâng hạng + trang bị đủ bàn (giảm ${Math.round(FULL_KIT_DISCOUNT * 100)}%)</b>
    <div class="muted">Lên ${esc(next.name)} và mua luôn ${list} - bàn tự xếp vào chỗ đẹp. Mua lẻ: nâng hạng ${coins(kit.upgradeCost)} + bàn ${coins(kit.full - kit.upgradeCost)} = <s>${coins(kit.full)}</s>, tiết kiệm ${coins(kit.full - kit.price)}.</div></div>
    <button${cmd({ type: 'restaurant/upgradeFull' })}${state.money >= kit.price ? '' : ' disabled'}>${coins(kit.price)}</button></div></div>`;
  return plain + combo;
}
