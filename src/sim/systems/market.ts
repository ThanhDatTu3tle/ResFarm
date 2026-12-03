import { randRange } from '../../core/rng';
import { seasonPriceFactor } from '../calendar';
import { addItem, countryOf, spend } from '../helpers';
import { siteCuisine } from '../../data';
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
      if (!stallItems(ctx, cmd.stallId).includes(cmd.itemId)) return fail('Quán cần lên hạng mới mua được món này.');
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

/** Hàng sạp đang bày bán theo hạng quán. */
export function stallItems(ctx: SimContext, stallId: string): string[] {
  const rank = shopRank(ctx);
  const country = countryOf(ctx);
  return ctx.content.stalls.get(stallId).items.filter((id) => {
    const it = ctx.content.items.get(id);
    return (it.rank ?? 1) <= rank && (!it.countries || it.countries.includes(country));
  });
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
