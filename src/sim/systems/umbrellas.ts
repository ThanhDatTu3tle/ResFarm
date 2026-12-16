import { siteCuisine } from '../../data';
import { activeTables, clutterRectOf, roomOf, stallEnabled, stallRectOf, tableById, tablePos, type Point, type Rect, type StallUnit } from '../layout';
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

/** Mái sạp dù của xe ốc dạo phủ hết chiều ngang quán, từ tường sau tới hàng này (toạ độ 2D); phần dưới mái không bị mưa. */
const CANOPY_DEPTH = 135;

/** Xe ốc dạo có mái sạp dù che sẵn: bàn / quầy nằm dưới mái không cần dù. Các xe khác: null. */
export function canopyRect(ctx: SimContext): Rect | null {
  return stallEnabled(ctx) ? { x1: 0, y1: 0, x2: roomOf(ctx).width, y2: CANOPY_DEPTH } : null;
}

/** Điểm này nằm dưới mái sạp dù không. */
export function underCanopy(ctx: SimContext, p: Point): boolean {
  const c = canopyRect(ctx);
  return !!c && p.x >= c.x1 && p.x <= c.x2 && p.y >= c.y1 && p.y <= c.y2;
}

/** Mã "chỗ" dựng dù cho quầy bếp / quầy line (cùng danh sách `umbrellas.open` với id bàn). */
export const stallUmbrellaId = (u: StallUnit) => `stall:${u}`;
export function stallOfUmbrellaId(id: string): StallUnit | null {
  return id === 'stall:kitchen' ? 'kitchen' : id === 'stall:line' ? 'line' : null;
}

/** Tâm một chỗ dựng dù (bàn hoặc quầy bếp / quầy line); null nếu không có. */
export function umbrellaSpot(ctx: SimContext, id: string): Point | null {
  const u = stallOfUmbrellaId(id);
  if (u) {
    const r = stallRectOf(ctx, u);
    return r ? { x: (r.x1 + r.x2) / 2, y: (r.y1 + r.y2) / 2 } : null;
  }
  const t = tableById(ctx, id);
  return t && !t.takeaway ? tablePos(ctx, t) : null;
}

/** Chỗ này (bàn / quầy) nằm dưới mái sạp dù nên không cần dù. */
export function roofed(ctx: SimContext, id: string): boolean {
  const p = umbrellaSpot(ctx, id);
  return !!p && underCanopy(ctx, p);
}

/** Số dù tối đa mua được: xe ốc dạo 4 cây (cho bàn ngoài mái + quầy bếp / line), quán lề đường khác mỗi bàn một cây. */
export const OC_MAX_UMBRELLAS = 4;
export function maxUmbrellas(ctx: SimContext): number {
  return stallEnabled(ctx) ? OC_MAX_UMBRELLAS : activeTables(ctx).filter((t) => !t.takeaway).length;
}

/** Đang mưa mà quầy bếp / quầy line của xe ốc nằm ngoài mái và chưa dựng dù: bếp ngừng nấu / không lấy món được. */
export function stallRainedOut(ctx: SimContext, unit: StallUnit): boolean {
  if (!needsUmbrella(ctx)) return false;
  const id = stallUmbrellaId(unit);
  const p = umbrellaSpot(ctx, id);
  return !!p && !underCanopy(ctx, p) && !hasUmbrella(ctx, id);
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
  return clutterRectOf(ctx);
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
  return !needsUmbrella(ctx) || activeTables(ctx).some((t) => !t.takeaway && (roofed(ctx, t.id) || hasUmbrella(ctx, t.id)));
}

/** Nhóm khách này đang ngồi bàn có dù hoặc trời không mưa. */
export function sheltered(ctx: SimContext, p: Party): boolean {
  return !needsUmbrella(ctx) || p.tableId == null || hasUmbrella(ctx, p.tableId) || roofed(ctx, p.tableId);
}
