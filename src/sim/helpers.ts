import type { CountryId, ItemStack, ModifierKey, ShopLineDef } from '../data';
import { eventEffect } from './systems/events';
import { festivalOf } from './calendar';
import type { SimContext } from './types';

/** Các hàm dùng chung giữa nhiều system: kho, tiền, kinh nghiệm, uy tín, modifier. */

// ---------- Kho ----------

export function stockOf(ctx: SimContext, itemId: string): number {
  if (ctx.content.items.get(itemId).infinite) return Infinity;
  return ctx.state.inventory[itemId] ?? 0;
}

export function hasAll(ctx: SimContext, stacks: ItemStack[]): boolean {
  return stacks.every((s) => stockOf(ctx, s.item) >= s.qty);
}

export function addItem(ctx: SimContext, itemId: string, qty: number): void {
  if (ctx.content.items.get(itemId).infinite) return;
  ctx.state.inventory[itemId] = (ctx.state.inventory[itemId] ?? 0) + qty;
}

/** Trừ nguyên liệu. Người gọi phải kiểm tra hasAll trước. */
export function removeAll(ctx: SimContext, stacks: ItemStack[]): void {
  for (const s of stacks) addItem(ctx, s.item, -s.qty);
}

/** Số phần tối đa nấu được từ kho hiện tại. */
export function craftableCount(ctx: SimContext, stacks: ItemStack[]): number {
  return Math.min(...stacks.map((s) => Math.floor(stockOf(ctx, s.item) / s.qty)));
}

// ---------- Tiền, kinh nghiệm, uy tín ----------

export function earn(ctx: SimContext, amount: number): void {
  const { state } = ctx;
  state.money += amount;
  state.stats.today.revenue += amount;
  state.stats.total.revenue += amount;
}

/** Trả tiền; false nếu không đủ (không trừ gì). */
/** Chi được khoản này không (được nợ tới balance.debtLimit). */
export function canAfford(ctx: SimContext, amount: number): boolean {
  return ctx.state.money - amount >= -ctx.content.balance.debtLimit;
}

export function spend(ctx: SimContext, amount: number): boolean {
  const { state } = ctx;
  if (!canAfford(ctx, amount)) return false;
  state.money -= amount;
  state.stats.today.spent += amount;
  state.stats.total.spent += amount;
  return true;
}

/** Cấp không có trần. XP cần cho cấp 1, và hệ số tăng mỗi cấp (đổi 1.5 thành 2 nếu muốn đúng "gấp đôi": cấp 20 sẽ cần hơn 50 triệu XP). */
export const XP_BASE = 100;
export const XP_GROWTH = 1.5;

/** XP cần để lên cấp kế tiếp: cấp sau cần XP_GROWTH lần cấp trước (100, 150, 225, 338, 506…). */
export function xpForLevel(level: number): number {
  return Math.round(XP_BASE * Math.pow(XP_GROWTH, level - 1));
}

/** Nông trại đã mở chưa (cấp + hạng quán đủ mốc balance.farmUnlock). Chưa mở: khu, bác nông dân, nhiệm vụ nông trại ẩn hết. */
export function farmUnlocked(ctx: SimContext): boolean {
  const u = ctx.content.balance.farmUnlock;
  return ctx.state.level >= u.level && ctx.state.restaurant.tier >= u.tier;
}

export function addXp(ctx: SimContext, amount: number): void {
  const { state } = ctx;
  state.xp += amount;
  while (state.xp >= xpForLevel(state.level)) {
    state.xp -= xpForLevel(state.level);
    state.level++;
    ctx.bus.emit('level/up', { level: state.level });
  }
}

/**
 * Cộng / trừ uy tín. Lên sao chậm dần: dưới 3 sao giữ nhịp cũ, 3–4 sao còn 35%, trên 4 sao còn 15% (mất uy tín thì giữ nguyên).
 */
/** Điểm uy tín cần để đi hết sao thứ `star` (1..4 → sao kế tiếp): gấp đôi mỗi sao. */
export function starCost(ctx: SimContext, star: number): number {
  return ctx.content.balance.reputation.starCost * 2 ** (Math.max(1, Math.min(4, star)) - 1);
}

/** Điều kiện kèm còn thiếu để vào sao `star` (null = đủ hoặc không đòi). */
export function starBlock(ctx: SimContext, star: number): string | null {
  const need = ctx.content.balance.reputation.requires[star];
  if (!need) return null;
  if (need.lamps != null && lampsOf(ctx) < need.lamps) return `Cần ${need.lamps} bóng đèn trong quán`;
  if (need.kitchen != null && ctx.state.restaurant.kitchenTier < need.kitchen) return `Cần bếp hạng ${need.kitchen}`;
  return null;
}

/** Uy tín tối đa đạt được lúc này: dừng sát dưới sao đầu tiên còn thiếu điều kiện kèm. */
export function reputationCap(ctx: SimContext): number {
  for (let star = 2; star <= 5; star++) if (starBlock(ctx, star)) return star - 0.001;
  return 5;
}

/**
 * Cộng / trừ uy tín. `delta` tính theo đơn vị cũ (sao), đổi ra điểm bằng `pointsPerUnit`; mỗi sao cần gấp đôi điểm của sao trước
 * (`starCost`). Trừ điểm không làm tụt khỏi mốc sao đã đạt. Điều kiện kèm (`requires`) chặn không cho vào sao cao khi còn thiếu.
 */
export function addReputation(ctx: SimContext, delta: number): void {
  let points = delta * ctx.content.balance.reputation.pointsPerUnit;
  let rep = ctx.state.reputation;
  if (points < 0) {
    ctx.state.reputation = Math.max(Math.floor(rep + 1e-9), rep + points / starCost(ctx, Math.floor(rep)));
    return;
  }
  const cap = reputationCap(ctx);
  while (points > 1e-9 && rep < cap) {
    const star = Math.max(1, Math.floor(rep + 1e-9));
    const cost = starCost(ctx, star);
    const room = (star + 1 - rep) * cost;
    if (points >= room) {
      points -= room;
      rep = Math.min(cap, star + 1);
    } else {
      rep = Math.min(cap, rep + points / cost);
      points = 0;
    }
  }
  ctx.state.reputation = Math.max(0, Math.min(5, rep));
}

/** Tiến độ tới sao kế tiếp cho giao diện: điểm hiện có / điểm cần, và điều kiện kèm còn thiếu. */
export function starProgress(ctx: SimContext): { star: number; have: number; need: number; block: string | null } {
  const rep = ctx.state.reputation;
  const star = Math.max(1, Math.min(5, Math.floor(rep + 1e-9)));
  if (star >= 5) return { star, have: 0, need: 0, block: null };
  const cost = starCost(ctx, star);
  return { star, have: Math.round((rep - star) * cost), need: cost, block: starBlock(ctx, star + 1) };
}

// ---------- Modifier từ nâng cấp ----------

/** Tích các hệ số của `key` từ thời tiết hiện tại, mọi nâng cấp đã mua và nội thất đang dùng (1 nếu không có). */
export function modifier(ctx: SimContext, key: ModifierKey): number {
  let value = ctx.content.weathers.get(ctx.state.weather.id).effects?.[key] ?? 1;
  value *= festivalOf(ctx.state.clock.day)?.effects?.[key] ?? 1;
  value *= eventEffect(ctx, key);
  for (const id of ctx.state.upgrades) value *= ctx.content.upgrades.get(id).modifiers?.[key] ?? 1;
  for (const id of Object.values(ctx.state.decor.equipped)) value *= ctx.content.decor.get(id).modifiers?.[key] ?? 1;
  // Quán của riêng mình: hạng quán, thú cưng, đồ trang trí đang bày (mỗi loại tính một lần)
  const { restaurant, profile } = ctx.state;
  value *= ctx.content.room.tiers[restaurant.tier - 1]?.modifiers?.[key] ?? 1;
  for (const id of profile.petsOut) value *= ctx.content.pets.get(id).modifiers?.[key] ?? 1;
  for (const id of new Set(restaurant.props.filter((p) => !p.stored).map((p) => p.def))) value *= ctx.content.props.get(id).modifiers?.[key] ?? 1;
  return value;
}

/** Dòng quán đang chơi (quốc gia, xe đẩy, quán). */
export function lineOf(ctx: SimContext): ShopLineDef {
  return ctx.content.lines.get(ctx.state.line);
}

/** Quốc gia của ván: quyết định phố xá, trang phục. Quán ốc thuộc Việt Nam. */
export function countryOf(ctx: SimContext): CountryId {
  return lineOf(ctx).country;
}

/** Số bóng đèn quán đang có (chưa mua thêm = `balance.lamps.base`). */
export function lampsOf(ctx: SimContext): number {
  const b = ctx.content.balance.lamps;
  // Xe ốc dạo: dây đèn giăng sân cho hiệu ứng như gói đèn treo tường
  if (ctx.state.restaurant.stringLights) return Math.min(b.max, ctx.content.balance.wallLampPack.count);
  return Math.max(b.base, Math.min(b.max, ctx.state.restaurant.lamps ?? b.base));
}

/** Hệ số lượng khách nhờ bóng đèn mua thêm: chỉ từ chiều tối (`eveningFrom`), mỗi bóng trên mặc định +`bonus`. */
export function lampFactor(ctx: SimContext): number {
  const b = ctx.content.balance.lamps;
  if (ctx.state.clock.minute < b.eveningFrom) return 1;
  return 1 + b.bonus * (lampsOf(ctx) - b.base);
}

/** Hệ số điểm uy tín từ khách chiều tối: mỗi bóng đèn trên mặc định +`repBonus`. */
export function lampRepFactor(ctx: SimContext): number {
  const b = ctx.content.balance.lamps;
  if (ctx.state.clock.minute < b.eveningFrom) return 1;
  return 1 + b.repBonus * (lampsOf(ctx) - b.base);
}
