import { CURB_CART, curbCart, siteCuisine } from '../../data';
import { roomOf, type Point } from '../layout';
import type { Party, RestaurantState } from '../state';
import type { SimContext } from '../types';
import { isRaining } from './weather';

/**
 * DÙ CHE MƯA (quán lề đường: xe đẩy + Quán Ốc - bàn ghế ngoài trời). Người chơi mua dù cho quán (`balance.umbrella.price` mỗi cây, tối đa bằng số bàn);
 * dù cất gọn ở chỗ chồng bàn ghế (`umbrellaStash`). Trời mưa mà bàn chưa có dù thì không có khách ngồi bàn đó, và nếu không có bàn nào
 * dựng dù thì không khách nào ghé (cả mua mang về). Bồi bàn đẩy dù từ chỗ cất ra bàn rồi bung (task `umbrella` trong service.ts); hết mưa thì thu về.
 */

/** Quán này có bàn ngoài trời (cần dù lúc mưa) không. */
export function isOpenAir(ctx: SimContext): boolean {
  return siteCuisine(ctx.state) === 'oc' && !ctx.state.tutorial;
}

/** Trời đang mưa không. */
export function isRainingNow(ctx: SimContext): boolean {
  return isRaining(ctx.content.weathers.get(ctx.state.weather.id));
}

export function umbrellasOf(r: RestaurantState): { owned: number; open: string[] } {
  return (r.umbrellas ??= { owned: 0, open: [] });
}

/** Đang mưa và quán ngoài trời: tức là khách cần dù. */
export function needsUmbrella(ctx: SimContext): boolean {
  return isOpenAir(ctx) && isRainingNow(ctx);
}

/** Bàn này có dù đang dựng không. */
export function hasUmbrella(ctx: SimContext, tableId: string): boolean {
  return umbrellasOf(ctx.state.restaurant).open.includes(tableId);
}

/** Hộp chồng đồ (thùng phuy, bàn ghế) sau bếp xe đẩy: chỗ cất dù nằm sát đó. */
function clutterOf(ctx: SimContext): { x1: number; y1: number; x2: number; y2: number } | null {
  const kind = curbCart(ctx.content, ctx.state);
  return (kind && CURB_CART.clutter[kind]) || null;
}

/** Chỗ bồi bàn đứng lấy dù / trả dù: ngay trước chỗ cất (đi tới được, không đè vật cản). */
export function umbrellaStash(ctx: SimContext): Point {
  const c = clutterOf(ctx);
  if (c) return { x: (c.x1 + c.x2) / 2, y: c.y2 + 22 };
  const room = roomOf(ctx);
  return { x: room.width - 70, y: room.height - 50 };
}

/** Chỗ dù gấp dựa vào góc tường (vẽ): trong khối chồng đồ sau bếp, cạnh bãi cỏ. */
export function umbrellaRack(ctx: SimContext): Point {
  const c = clutterOf(ctx);
  if (c) return { x: (c.x1 + c.x2) / 2 - 6, y: c.y2 - 18 };
  return umbrellaStash(ctx);
}

/** Khách tới có được vào quán không: trời mưa thì phải có ít nhất một bàn dựng dù. */
export function canAcceptGuests(ctx: SimContext): boolean {
  return !needsUmbrella(ctx) || umbrellasOf(ctx.state.restaurant).open.length > 0;
}

/** Nhóm khách này đang ngồi bàn có dù hoặc trời không mưa. */
export function sheltered(ctx: SimContext, p: Party): boolean {
  return !needsUmbrella(ctx) || p.tableId == null || hasUmbrella(ctx, p.tableId);
}
