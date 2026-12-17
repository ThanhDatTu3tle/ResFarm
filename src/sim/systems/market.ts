import { randRange } from '../../core/rng';
import { seasonPriceFactor } from '../calendar';
import { addItem, countryOf, spend } from '../helpers';
import { siteCuisine, stageRecipes } from '../../data';
import type { Content } from '../../data';
import { fail, ok, type SimContext, type System } from '../types';

/** Chợ: mua nguyên liệu ở các sạp; giá dao động theo ngày. */
export const marketSystem: System = {
  id: 'market',
  init: rollPrices,
  onDayStart: rollPrices,
  commands: {
    'market/buy'(ctx, cmd) {
      if (!ctx.content.stalls.has(cmd.stallId)) return fail('Không có sạp này.');
      if (!ctx.content.stalls.get(cmd.stallId).items.includes(cmd.itemId)) return fail('Sạp không bán món này.');
      if (!stallItems(ctx, cmd.stallId).includes(cmd.itemId)) return fail('Chưa mua được: quán cần lên hạng, hoặc chưa có món nào học được dùng tới nguyên liệu này.');
      if (!Number.isInteger(cmd.qty) || cmd.qty <= 0) return fail('Số lượng không hợp lệ.');
      if (!spend(ctx, priceOf(ctx, cmd.stallId, cmd.itemId) * cmd.qty)) return fail('Không đủ tiền.');
      addItem(ctx, cmd.itemId, cmd.qty);
      return ok();
    },
  },
};

/**
 * Hạng quán (thử nghiệm): 1 = quán lề đường (xe đẩy, Quán Ốc), 2 = quán ăn có tường, 3 = nhà hàng (tạm: hạng quán ≥ 4,
 * chờ chốt thiết kế hạng Nhà hàng). Sạp chợ chỉ bày hàng có ItemDef.rank ≤ hạng này.
 */
export function shopRank(ctx: SimContext): 1 | 2 | 3 {
  if (siteCuisine(ctx.state) === 'oc') return 1;
  return ctx.state.restaurant.tier >= 4 ? 3 : 2;
}

/** Có anh shipper không: quán lề đường (xe đẩy, Quán Ốc) chưa có, từ quán ăn trở lên mới có (giao đơn hàng nguyên liệu, giao tận nơi). */
export function hasShipper(ctx: SimContext): boolean {
  return shopRank(ctx) >= 2;
}

/** Số loại hàng tối thiểu mỗi sạp nguyên liệu luôn bày (dù chưa món nào cần). */
const MIN_STOCK = 3;

/** Nguyên liệu mà ít nhất một công thức (bất kỳ quán nào) dùng tới - nguyên liệu chưa món nào dùng thì không bị lọc theo món. */
const usedAnywhere = new WeakMap<Content, Set<string>>();
function usedItems(content: Content): Set<string> {
  let set = usedAnywhere.get(content);
  if (!set) {
    set = new Set(content.recipes.all().flatMap((r) => r.ingredients.map((i) => i.item)));
    usedAnywhere.set(content, set);
  }
  return set;
}

/** Nguyên liệu của các món người chơi đã học hoặc đủ cấp để học (chưa cần bấm học; xe đẩy chỉ tính món của xe). */
function learnableItems(ctx: SimContext): Set<string> {
  const { state, content } = ctx;
  const out = new Set<string>();
  for (const r of stageRecipes(content, state)) {
    if (state.level < r.unlock.level && !state.menu.unlocked.includes(r.id)) continue;
    for (const ing of r.ingredients) out.add(ing.item);
  }
  return out;
}

/**
 * Hàng sạp đang bày bán: theo hạng quán (ItemDef.rank) VÀ theo món - sạp nguyên liệu chỉ bày thứ mà một món đã học hoặc đủ cấp học
 * đang cần (xe đẩy chỉ tính món của xe), nên lên đủ cấp là chợ mở thêm hàng. Sạp thịt (butcher) chỉ theo hạng.
 */
export function stallItems(ctx: SimContext, stallId: string): string[] {
  const rank = shopRank(ctx);
  const country = countryOf(ctx);
  const stall = ctx.content.stalls.get(stallId);
  // Butcher chỉ theo hạng; người chơi đã đủ cấp học MỌI món của thực đơn hiện tại thì sạp bày đủ hàng (kể cả đồ chưa món nào dùng)
  const allLearnable = ctx.state.level >= Math.max(...stageRecipes(ctx.content, ctx.state).map((r) => r.unlock.level));
  // Lề đường (hạng 1) chỉ bày đúng thứ món của xe cần (kể cả khi đủ cấp học hết món - không bày thêm đồ thừa); từ Quán ăn (hạng 2) sạp bày đủ hàng của hạng
  const strict = rank === 1 && stall.interior !== 'butcher';
  const wanted = stall.interior === 'butcher' || (!strict && (allLearnable || rank >= 2)) ? null : learnableItems(ctx);
  const used = usedItems(ctx.content);
  const sellable = stall.items.filter((id) => {
    const it = ctx.content.items.get(id);
    return (it.rank ?? 1) <= rank && (!it.countries || it.countries.includes(country));
  });
  const base = strict && country === 'vn' ? stall.cocItems ?? [] : []; // hàng mặc định của chợ cóc (ván Việt)
  const shown = sellable.filter((id) => !wanted || wanted.has(id) || base.includes(id) || (!strict && !used.has(id)));
  // Sạp không bao giờ trống trơn: chưa món nào cần thì vẫn bày vài loại đầu của sạp (ví dụ cá, tôm, mực ở sạp hải sản)
  if (wanted && shown.length < MIN_STOCK) for (const id of sellable) if (shown.length < MIN_STOCK && !shown.includes(id)) shown.push(id);
  return stall.items.filter((id) => shown.includes(id));
}

/** Giá 1 đơn vị hôm nay tại sạp. */
export function priceOf(ctx: SimContext, stallId: string, itemId: string): number {
  const base = ctx.content.items.get(itemId).basePrice * ctx.content.stalls.get(stallId).markup;
  return Math.max(1, Math.round(base * (ctx.state.market.priceFactor[itemId] ?? 1) * seasonPriceFactor(ctx, itemId)));
}

function rollPrices(ctx: SimContext): void {
  const [min, max] = ctx.content.balance.marketSwing;
  const factors: Record<string, number> = {};
  for (const item of ctx.content.items.all()) {
    if (!item.infinite) factors[item.id] = randRange(ctx.state.rng, min, max);
  }
  ctx.state.market.priceFactor = factors;
}
