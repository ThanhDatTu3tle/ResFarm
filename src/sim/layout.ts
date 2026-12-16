import { CURB_CART, curbCart, roomFor, siteCuisine, TAKEAWAY_IDS, type PropDef, type RoomDef, type StreetCartKind, type TableDef } from '../data';
import type { PropState } from './state';
import type { SimContext } from './types';

/**
 * Hình học mặt bằng quán (toạ độ 2D của RoomDef/TableDef): kích thước phòng theo hạng, các bàn đang có
 * (bàn gốc + bàn mua thêm, có thể xoay 90°), đồ trang trí đặt tự do, chỗ ngồi, luật đặt.
 * Dùng chung cho sim (kiểm tra lệnh) và UI (vẽ bàn ghế, khách, xem trước khi kéo).
 */

export interface Point {
  x: number;
  y: number;
}

/** Vị trí một ghế và chỗ đặt đĩa của ghế đó. */
export interface Spot extends Point {
  dishX: number;
  dishY: number;
}

export interface Rect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * Bước lưới khi dời bàn / đồ trang trí = 1 ô sắp xếp = 0,5 m (55 đơn vị / mét). Chế độ sắp xếp vẽ lưới ô này trên sàn
 * (RestaurantArea.updateGrid), vật kéo thả hít vào giao điểm lưới.
 */
export const LAYOUT_GRID = 27.5;
// Ghế chiếm chỗ quanh điểm ngồi (giai đoạn 15: 15 → 12 cho khớp ghế thật trong cảnh, đỡ bị "vướng" khi còn khe trống)
const SEAT_RADIUS = 12;

/**
 * Mặt bằng quán theo hạng hiện tại: phòng sâu thêm về phía cửa, khu ăn uống giãn theo.
 * Mỗi phong cách quán có thể có mặt bằng riêng (room.variants - quán Nhật quầy chữ L, quán Việt bếp sát cửa);
 * hạng quán cộng thêm phần chênh so với hạng 1 của mặt bằng chung.
 */
export function roomOf(ctx: SimContext): RoomDef {
  const def = ctx.content.room;
  const base = cartRoom(ctx, roomFor(ctx.content, siteCuisine(ctx.state)));
  const tier = def.tiers[ctx.state.restaurant.tier - 1] ?? def.tiers[0];
  const extra = widthExtra(ctx);
  const dh = tier.height - def.height;
  if (!dh && !extra) return withCashier(ctx, base);
  const plan = base.plan ?? 'back';
  // Bếp dọc tường sau (mặc định): nới về phía Đông thì quầy ra món, chỗ bồi bàn đứng dời sang phải theo phần rộng thêm.
  // Bếp sát cửa (quán Việt): phòng sâu thêm thì bếp + quầy ra món đi theo mặt tiền.
  const dx = plan === 'back' ? kitchenExtra(ctx) : 0;
  // Bếp sát cửa: đi theo mặt tiền, mỗi hạng dài thêm kitchenGrow về phía sau (quầy ra món ở đầu trong của bếp lùi theo)
  const grow = plan === 'front' ? (base.kitchenGrow ?? 0) * (ctx.state.restaurant.tier - 1) : 0;
  const dy = plan === 'front' ? dh - grow : 0;
  const move = (p: Point): Point => ({ x: p.x + dx, y: p.y + dy });
  return withCashier(ctx, {
    ...base,
    width: base.width + extra,
    height: base.height + dh,
    dining: { ...base.dining, x2: base.dining.x2 + extra, y2: base.dining.y2 + dh },
    pass: move(base.pass),
    passStand: base.passStand && move(base.passStand),
    waiterHome: move(base.waiterHome),
    walls: base.walls?.map((w) => ({ ...w, y1: w.y1 + dy, y2: w.y2 + dy + grow })),
  });
}

/**
 * Xe hủ tiếu / xe bánh mì (giai đoạn xe đẩy): xe ra sát vỉa hè, quầy line (bàn nhựa) ngay sau lưng 2 đầu bếp, bồi bàn đứng
 * lấy món phía trong quầy; dãy bàn lùi vào hàng sau. Xe + đầu bếp + quầy là khối cố định (walls): khách, bồi bàn đi vòng.
 * Xe ốc dạo dùng sạp ốc nên giữ mặt bằng quán ốc.
 */
/** Vị trí + góc xoay xe đẩy (toạ độ 2D, góc = số bước 45°; 0 = mặt bán quay ra vỉa hè). */
export interface CartPlace {
  x: number;
  y: number;
  rot: number;
}

/** Tâm xe mặc định (đáy mép trước khu quán) - xe mặc định không xoay. */
function cartDefaultCenter(room: RoomDef, kind: StreetCartKind): Point {
  const U = CURB_CART.unit;
  return { x: room.width / 2 + CURB_CART.x[kind]! * U, y: room.height + 0.4 * U - CURB_CART.back * U };
}

const round2 = (v: number) => Math.round(v * 100) / 100;

/** Phép đổi điểm "toạ độ xe mặc định" → toạ độ thật theo chỗ người chơi đặt xe (dời + xoay quanh tâm xe). */
export function cartTransform(def: Point, pl: CartPlace): (p: Point) => Point {
  const a = (pl.rot * Math.PI) / 4;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return (p) => ({ x: round2(pl.x + c * (p.x - def.x) - s * (p.y - def.y)), y: round2(pl.y + s * (p.x - def.x) + c * (p.y - def.y)) });
}

/** Hình chữ nhật bao (AABB) của một khối xe sau khi dời + xoay (xoay 45° thì bao rộng hơn khối thật). */
function transformRect(f: (p: Point) => Point, r: Rect): Rect {
  const pts = [f({ x: r.x1, y: r.y1 }), f({ x: r.x2, y: r.y1 }), f({ x: r.x1, y: r.y2 }), f({ x: r.x2, y: r.y2 })];
  return { x1: Math.min(...pts.map((p) => p.x)), y1: Math.min(...pts.map((p) => p.y)), x2: Math.max(...pts.map((p) => p.x)), y2: Math.max(...pts.map((p) => p.y)) };
}

/** Xe chỉ được đứng ở rìa quán: ít nhất một cạnh của khối xe cách mép quán không quá chừng này (mét × 55). */
const CART_RIM = 2.4 * 55;

/**
 * Kiểm tra có đặt xe đẩy ở `place` được không: nằm trong quán (kể cả vỉa hè sát cửa), ở rìa quán (không giữa khu ăn),
 * không đè bàn / đồ trang trí, chỗ bồi bàn đứng lấy món và chỗ khách mua mang về không bị bàn / xe chặn. Trả lý do hoặc null.
 */
/**
 * Cột cố định của bối cảnh (cột đèn đường, cột điện) - không dời được; xe / ghế đá không được đè lên.
 * Vị trí khớp `buildStreetKitchen` (street.ts): xe bánh mì / Nhật / Hàn: cột đèn ngay sau bảng tên ở góc trái-trước quán;
 * xe hủ tiếu: cột điện bê tông + cột đèn sát trái xe mặc định.
 */
export function fixedPoles(ctx: SimContext): Rect[] {
  const kind = curbCart(ctx.content, ctx.state);
  if (!kind) return [];
  const room = roomFor(ctx.content, siteCuisine(ctx.state));
  const U = CURB_CART.unit;
  const box = (x: number, y: number, r: number): Rect => ({ x1: x - r, y1: y - r, x2: x + r, y2: y + r });
  if (kind === 'hutieu') {
    const d = cartDefaultCenter(room, kind);
    return [box(d.x - 1.95 * U, d.y - 0.15 * U, 13), box(d.x - 2.65 * U, d.y - 0.05 * U, 9)];
  }
  return [box(0.2 * U, room.height - 0.1 * U, 10)];
}

export function cartBlocker(ctx: SimContext, place: CartPlace): string | null {
  if (!curbCart(ctx.content, ctx.state)) return 'Quán này không có xe đẩy để dời.';
  const room = roomFor(ctx.content, siteCuisine(ctx.state));
  const U = CURB_CART.unit;
  const polys = cartPolys(ctx, place);
  const hits = (r: Rect) => polys.some((p) => polyHitsRect(p, r));
  const corners = polys.flat();
  const bound = { x1: 0, y1: 0, x2: room.width, y2: room.height + 1.2 * U };
  const all = { x1: Math.min(...corners.map((p) => p.x)), y1: Math.min(...corners.map((p) => p.y)), x2: Math.max(...corners.map((p) => p.x)), y2: Math.max(...corners.map((p) => p.y)) };
  if (all.x1 < bound.x1 || all.y1 < bound.y1 || all.x2 > bound.x2 || all.y2 > bound.y2) return 'Xe nằm ngoài khu quán.';
  if (all.x1 > CART_RIM && all.y1 > CART_RIM && all.x2 < room.width - CART_RIM && all.y2 < room.height - CART_RIM) return 'Xe chỉ đặt được ở rìa quán, không đặt giữa khu ăn uống.';
  const f = cartFrame(ctx, place)!;
  const local = cartBlocksLocal(room, curbCart(ctx.content, ctx.state)!);
  const stand = f.map(local.passStand);
  const spots = [stand];
  const clearOf = (pt: Point, r: number): string | null => {
    const box = { x1: pt.x - r, y1: pt.y - r, x2: pt.x + r, y2: pt.y + r };
    if (pt.x < 0 || pt.x > room.width || pt.y < 0 || pt.y > room.height + 1.4 * U) return 'Chỗ bồi bàn đứng lấy món nằm ngoài quán.';
    for (const t of activeTables(ctx)) if (overlaps(box, footprint(t, tablePos(ctx, t)))) return 'Chỗ bồi bàn đứng lấy món bị bàn chặn.';
    return null;
  };
  for (const s of spots) {
    const why = clearOf(s, 14);
    if (why) return why;
  }
  for (const t of activeTables(ctx)) if (hits(footprint(t, tablePos(ctx, t)))) return `Xe vướng ${t.name}.`;
  for (const p of placedProps(ctx)) {
    const def = ctx.content.props.get(p.def);
    if (hits(propRect(def, p.x, p.y, p.rot))) return `Xe vướng ${def.name}.`;
  }
  const clutter = clutterRectOf(ctx);
  if (clutter && hits(clutter)) return 'Xe vướng chồng bàn ghế cũ phía sau.';
  const bench = benchRectOf(ctx);
  if (bench && hits(bench)) return 'Xe vướng ghế đá chờ.';
  // Chỗ mặc định (do thiết kế) được miễn; dời đi chỗ khác thì không được đè cột đèn / cột điện (kể cả chỗ vỉ nướng sẽ mua)
  const def = cartDefaultCenter(room, curbCart(ctx.content, ctx.state)!);
  if (!(place.rot === 0 && place.x === def.x && place.y === def.y) && fixedPoles(ctx).some(hits)) return 'Xe vướng cột đèn / cột điện (kể cả chỗ vỉ nướng sau này).';
  return null;
}

/** Ghế đá chờ bàn dài 2,2 m x sâu 0,7 m (quán lề đường). */
export const BENCH_SIZE = { w: 121, h: 38 };

/** Tâm mặc định của ghế đá: bãi cỏ sát mép trái quán (ngoài khu ăn uống). */
export function benchDefaultCenter(ctx: SimContext): Point {
  const room = roomFor(ctx.content, siteCuisine(ctx.state));
  return { x: -63.25, y: room.height - 49.5 };
}

/** Khối ghế đá theo chỗ hiện tại; null nếu quán không có (chỉ quán lề đường). */
export function benchRectOf(ctx: SimContext, at?: Point, rot?: number): Rect | null {
  if (siteCuisine(ctx.state) !== 'oc') return null;
  const c = at ?? ctx.state.restaurant.benchPlace ?? benchDefaultCenter(ctx);
  const turned = (rot ?? benchRotOf(ctx)) % 2 === 1; // xoay 90° / 270°: dài theo chiều dọc
  const w = turned ? BENCH_SIZE.h : BENCH_SIZE.w;
  const h = turned ? BENCH_SIZE.w : BENCH_SIZE.h;
  return { x1: c.x - w / 2, y1: c.y - h / 2, x2: c.x + w / 2, y2: c.y + h / 2 };
}

/** Hai khối dời được của xe ốc dạo: quầy bếp (bàn ốc + bếp nướng + đầu bếp, đứng sát tường sau) và quầy line (bàn nhựa đỏ). */
export type StallUnit = 'kitchen' | 'line';

/** Xe ốc dạo (kind 'oc', không phải xe sát vỉa hè): quầy bếp và quầy line dời được, không xoay. Không áp dụng cho ngày hướng dẫn. */
export function stallEnabled(ctx: SimContext): boolean {
  return siteCuisine(ctx.state) === 'oc' && !curbCart(ctx.content, ctx.state) && !ctx.state.tutorial;
}

/** Cỡ khối quầy bếp: bàn ốc (dài theo hạng bếp) + bếp nướng + thùng đá + chỗ 4 đầu bếp. */
const KITCHEN_RECT = { x1: 120, y1: 0, x2: 420, y2: 85 };

/** Rộng quầy line (đơn vị 2D) theo sức chứa quầy của hạng bếp hiện tại. */
function lineWidthOf(ctx: SimContext): number {
  const tiers = ctx.content.balance.kitchen.tiers;
  const slots = tiers[Math.min(tiers.length, ctx.state.restaurant.kitchenTier) - 1].passSlots;
  return Math.max(1.1, 0.5 * (slots / 2) + 0.2) * CURB_CART.unit;
}

/** Chỗ mặc định lệch sang trái so với chỗ dựng cảnh: quầy bếp sát sân cỏ, quầy line liền bên cạnh bếp nướng. */
const STALL_SHIFT = -100;
/** Quầy line mặc định chừa khe với bếp nướng và lùi sát tường sau hơn (lệch x, y so với chỗ dựng cảnh). */
const LINE_SHIFT = { x: -70, y: -50 };

/** Tâm khối ở chỗ cảnh 3D dựng sẵn (độ dời của khối tính từ đây). */
export function stallBuildCenter(ctx: SimContext, unit: StallUnit): Point {
  if (unit === 'kitchen') return { x: (KITCHEN_RECT.x1 + KITCHEN_RECT.x2) / 2, y: (KITCHEN_RECT.y1 + KITCHEN_RECT.y2) / 2 };
  const base = roomFor(ctx.content, siteCuisine(ctx.state)).pass;
  // Bàn line dài thêm về phía trái theo hạng bếp (mép phải giữ nguyên)
  return { x: base.x - (lineWidthOf(ctx) - 1.7 * CURB_CART.unit) / 2, y: base.y };
}

/** Tâm mặc định của một khối (chưa người chơi dời). */
export function stallDefaultCenter(ctx: SimContext, unit: StallUnit): Point {
  const b = stallBuildCenter(ctx, unit);
  return unit === 'kitchen' ? { x: b.x + STALL_SHIFT, y: b.y } : { x: b.x + LINE_SHIFT.x, y: b.y + LINE_SHIFT.y };
}

/** Khối chiếm chỗ của quầy bếp / quầy line theo chỗ hiện tại (hoặc chỗ `at`); null nếu quán không có. */
export function stallRectOf(ctx: SimContext, unit: StallUnit, at?: Point, rot?: number): Rect | null {
  if (!stallEnabled(ctx)) return null;
  const c = at ?? ctx.state.restaurant.stallPlace?.[unit] ?? stallDefaultCenter(ctx, unit);
  const w = (unit === 'kitchen' ? KITCHEN_RECT.x2 - KITCHEN_RECT.x1 : lineWidthOf(ctx)) / 2;
  const h = (unit === 'kitchen' ? KITCHEN_RECT.y2 - KITCHEN_RECT.y1 : 0.95 * CURB_CART.unit) / 2;
  // Quầy line xoay từng 45°: khối chiếm chỗ là hình bao ngang dọc của hình chữ nhật đã xoay
  const a = unit === 'line' ? ((rot ?? lineRotOf(ctx)) * Math.PI) / 4 : 0;
  const ew = Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a));
  const eh = Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a));
  return { x1: c.x - ew, y1: c.y - eh, x2: c.x + ew, y2: c.y + eh };
}

/** Hướng quầy line: số bước xoay 45° (0 = mặt quầy quay về phía khách, +y), 0..7. */
export function lineRotOf(ctx: SimContext): number {
  return ctx.state.restaurant.stallPlace?.line?.rot ?? 0;
}

/** Chỗ bồi bàn đứng lấy món trước quầy line (cách tâm 48 đơn vị về phía khách). */
export function lineStandOf(c: Point, rot = 0): Point {
  const a = (rot * Math.PI) / 4;
  return { x: c.x + 48 * Math.sin(a), y: c.y + 48 * Math.cos(a) };
}

export function stallSnap(ctx: SimContext, unit: StallUnit, x: number, y: number, rot?: number): Point {
  const r = stallRectOf(ctx, unit, { x: 0, y: 0 }, rot);
  return r ? snapCorner(r, x, y) : { x, y };
}

/** Đặt quầy bếp / quầy line tâm (x, y) được không: trong sàn quán, không đè bàn / đồ / ghế đá / khối kia / lối vào; quầy line chừa chỗ bồi bàn đứng. Null = được. */
export function stallBlocker(ctx: SimContext, unit: StallUnit, x: number, y: number, rot?: number): string | null {
  const r = stallRectOf(ctx, unit, { x, y }, rot);
  if (!r) return 'Quán này không có quầy dời được.';
  const d = stallDefaultCenter(ctx, unit);
  if (x === d.x && y === d.y && (unit === 'kitchen' || (rot ?? lineRotOf(ctx)) === 0)) return null;
  const room = roomFor(ctx.content, siteCuisine(ctx.state));
  const name = unit === 'kitchen' ? 'Quầy bếp' : 'Quầy line';
  if (r.x1 < 0 || r.y1 < 0 || r.x2 > room.width || r.y2 > room.height + 0.4 * CURB_CART.unit) return `${name} phải nằm trong khu quán.`;
  const sp = unit === 'line' ? lineStandOf({ x, y }, rot ?? lineRotOf(ctx)) : null;
  const stand = sp ? { x1: sp.x - 30, y1: sp.y - 21, x2: sp.x + 30, y2: sp.y + 21 } : null;
  const hit = (b: Rect) => overlaps(r, b) || (!!stand && overlaps(stand, b));
  if (hit(entranceOf(ctx))) return `${name} vướng lối ra vào.`;
  for (const t of activeTables(ctx)) if (hit(footprint(t, tablePos(ctx, t)))) return `${name} vướng ${t.name}.`;
  for (const p of placedProps(ctx)) {
    const def = ctx.content.props.get(p.def);
    if (hit(propRect(def, p.x, p.y, p.rot))) return `${name} vướng ${def.name}.`;
  }
  const bench = benchRectOf(ctx);
  if (bench && hit(bench)) return `${name} vướng ghế đá chờ.`;
  const clutter = clutterRectOf(ctx);
  if (clutter && hit(clutter)) return `${name} vướng góc chất đồ.`;
  const other = stallRectOf(ctx, unit === 'kitchen' ? 'line' : 'kitchen');
  if (other && hit(other)) return unit === 'kitchen' ? 'Quầy bếp vướng quầy line.' : 'Quầy line vướng quầy bếp.';
  return null;
}

/** Hướng ghế đá: số bước xoay 90° (0 = mặt ghế quay ra đường, +z). */
export function benchRotOf(ctx: SimContext): number {
  return ctx.state.restaurant.benchPlace?.rot ?? 0;
}

/** Mép trái sân cỏ bên trái quán (toạ độ 2D): 0,4 m + MOTO_X1 5,8 m + MOTO_W 4,7 m tính từ mép quán - khớp `buildGrassLot` ở curbside.ts. */
export const GRASS_LEFT = -10.9 * 55;

/** Đặt ghế đá tâm (x, y) được không: chỗ mặc định luôn được; còn lại phải trong quán hoặc trên sân cỏ, không đè bàn / đồ / xe / góc chất đồ / lối vào. Null = được. */
export function benchBlocker(ctx: SimContext, x: number, y: number, rot?: number): string | null {
  const r = benchRectOf(ctx, { x, y }, rot);
  if (!r) return 'Quán này không có ghế đá chờ.';
  const d = benchDefaultCenter(ctx);
  if (x === d.x && y === d.y && (rot ?? benchRotOf(ctx)) === 0) return null;
  const room = roomFor(ctx.content, siteCuisine(ctx.state));
  // Được ở trong quán hoặc trên sân cỏ bên trái; không được ra vỉa hè (từ mép trước quán trở ra) hay lòng đường
  if (r.x1 < GRASS_LEFT || r.y1 < 0 || r.x2 > room.width || r.y2 > room.height + 0.4 * CURB_CART.unit) return 'Ghế đá chỉ đặt được trong quán hoặc trên sân cỏ, không đặt ra vỉa hè / lòng đường.';
  if (overlaps(r, entranceOf(ctx))) return 'Ghế đá vướng lối ra vào.';
  for (const u of ['kitchen', 'line'] as const) {
    const sr = stallRectOf(ctx, u);
    if (sr && overlaps(r, sr)) return 'Ghế đá vướng quầy bếp / quầy line.';
  }
  for (const t of activeTables(ctx)) if (overlaps(r, footprint(t, tablePos(ctx, t)))) return `Ghế đá vướng ${t.name}.`;
  for (const p of placedProps(ctx)) {
    const def = ctx.content.props.get(p.def);
    if (overlaps(r, propRect(def, p.x, p.y, p.rot))) return `Ghế đá vướng ${def.name}.`;
  }
  const cl = clutterRectOf(ctx);
  if (cl && overlaps(r, cl)) return 'Ghế đá vướng góc chất đồ.';
  const cp = cartPlaceOf(ctx);
  if (cp && cartPolys(ctx, cp).some((q) => polyHitsRect(q, r))) return 'Ghế đá vướng xe.';
  if (room.walls?.some((w) => overlaps(r, w))) return 'Ghế đá vướng quầy bếp.';
  if (fixedPoles(ctx).some((p) => overlaps(r, p))) return 'Ghế đá vướng cột đèn.';
  return null;
}

/** Góc chất đồ mặc định của xe ốc dạo: sát tường sau, bên phải quầy line (chỗ trống cạnh hàng rào tôn). */
const OC_CLUTTER = { x1: 490, y1: 4, x2: 606, y2: 84 };

/** Hộp góc chất đồ ở chỗ mặc định: xe sát vỉa hè theo `CURB_CART.clutter`, xe ốc dạo theo `OC_CLUTTER`; null nếu quán không có. */
function clutterDef(ctx: SimContext): { x1: number; y1: number; x2: number; y2: number } | null {
  const kind = curbCart(ctx.content, ctx.state);
  if (kind) return CURB_CART.clutter[kind] ?? null;
  return stallEnabled(ctx) ? OC_CLUTTER : null;
}

/** Khối góc chất đồ sau xe (chồng bàn ghế, chén dĩa, chỗ cất dù) theo chỗ hiện tại; null nếu quán không có. */
export function clutterRectOf(ctx: SimContext, at?: Point): Rect | null {
  const d = clutterDef(ctx);
  if (!d) return null;
  const c = at ?? ctx.state.restaurant.clutterPlace ?? { x: (d.x1 + d.x2) / 2, y: (d.y1 + d.y2) / 2 };
  const w = (d.x2 - d.x1) / 2;
  const h = (d.y2 - d.y1) / 2;
  return { x1: c.x - w, y1: c.y - h, x2: c.x + w, y2: c.y + h };
}

/** Tâm mặc định của góc chất đồ (để cảnh 3D tính độ dời). */
export function clutterDefaultCenter(ctx: SimContext): Point | null {
  const d = clutterDef(ctx);
  return d ? { x: (d.x1 + d.x2) / 2, y: (d.y1 + d.y2) / 2 } : null;
}

/** Đặt góc chất đồ tâm (x, y) được không: trong quán, không đè bàn / đồ / xe, chỗ cất dù (bồi bàn đứng lấy) không bị bàn chặn. Null = được. */
export function clutterBlocker(ctx: SimContext, x: number, y: number): string | null {
  const r = clutterRectOf(ctx, { x, y });
  if (!r) return 'Quán này không có góc chất đồ để dời.';
  const room = roomFor(ctx.content, siteCuisine(ctx.state));
  const U = CURB_CART.unit;
  if (r.x1 < 0 || r.y1 < 0 || r.x2 > room.width || r.y2 > room.height) return 'Góc chất đồ nằm ngoài khu quán.';
  const stash = { x1: (r.x1 + r.x2) / 2 - 14, y1: r.y2 + 8, x2: (r.x1 + r.x2) / 2 + 14, y2: r.y2 + 36 };
  if (stash.y2 > room.height + 1.4 * U) return 'Chỗ cất dù nằm ngoài quán.';
  for (const t of activeTables(ctx)) {
    const f = footprint(t, tablePos(ctx, t));
    if (overlaps(r, f)) return `Góc chất đồ vướng ${t.name}.`;
    if (overlaps(stash, f)) return 'Chỗ cất dù (bồi bàn đứng lấy) bị bàn chặn.';
  }
  for (const p of placedProps(ctx)) {
    const def = ctx.content.props.get(p.def);
    if (overlaps(r, propRect(def, p.x, p.y, p.rot))) return `Góc chất đồ vướng ${def.name}.`;
  }
  const cp = cartPlaceOf(ctx);
  if (cp && cartPolys(ctx, cp).some((q) => polyHitsRect(q, r))) return 'Góc chất đồ vướng xe.';
  for (const u of ['kitchen', 'line'] as const) {
    const sr = stallRectOf(ctx, u);
    if (sr && (overlaps(r, sr) || overlaps(stash, sr))) return 'Góc chất đồ vướng quầy bếp / quầy line.';
  }
  const bench = benchRectOf(ctx);
  if (bench && overlaps(r, bench)) return 'Góc chất đồ vướng ghế đá chờ.';
  return null;
}

/** Chỗ xe đang đứng (mặc định hoặc người chơi đã đặt); null nếu quán không phải xe đẩy sát vỉa hè. */
export function cartPlaceOf(ctx: SimContext): CartPlace | null {
  const kind = curbCart(ctx.content, ctx.state);
  if (!kind) return null;
  const d = cartDefaultCenter(roomFor(ctx.content, siteCuisine(ctx.state)), kind);
  return ctx.state.restaurant.cartPlace ?? { x: d.x, y: d.y, rot: 0 };
}

/** Tâm xe mặc định + phép đổi toạ độ theo chỗ `place` (mặc định: chỗ hiện tại). Null nếu không có xe. */
export function cartFrame(ctx: SimContext, place?: CartPlace): { def: Point; map: (p: Point) => Point } | null {
  const kind = curbCart(ctx.content, ctx.state);
  const pl = place ?? cartPlaceOf(ctx);
  if (!kind || !pl) return null;
  const def = cartDefaultCenter(roomFor(ctx.content, siteCuisine(ctx.state)), kind);
  return { def, map: cartTransform(def, pl) };
}

/** Các khối cố định của xe đẩy (xe + chỗ đầu bếp, quầy line) theo toạ độ xe mặc định - chưa dời / xoay. Không gồm góc chất đồ. */
function cartBlocksLocal(room: RoomDef, kind: StreetCartKind): { blocks: Rect[]; pass: Point; passStand: Point } {
  const U = CURB_CART.unit;
  const { x: cx, y: cartY } = cartDefaultCenter(room, kind);
  const [l, r] = CURB_CART.span[kind]!;
  const side = CURB_CART.side[kind];
  if (side) {
    const p = { x: cx + side[0] * U, y: cartY - side[1] * U };
    const chefY = cartY - CURB_CART.chef * U;
    // Xe bánh mì: chừa sẵn chỗ hai vỉ nướng (bánh mì nướng + thịt nướng, hiện khi học món) bên trái xe - xe không đặt chỗ vướng vật cố định dù chưa mua
    const grills = kind === 'banhmi' ? [{ x1: cx - 2.45 * U, y1: cartY - 0.7 * U, x2: cx - l * U, y2: cartY + 0.72 * U }] : [];
    return {
      blocks: [
        { x1: cx - l * U, y1: chefY - 24, x2: p.x - 0.4 * U, y2: cartY + 0.5 * U },
        { x1: p.x - 0.4 * U, y1: p.y - 0.6 * U - 6, x2: p.x + 0.4 * U + 4, y2: cartY + 0.5 * U },
        ...grills,
      ],
      pass: p,
      passStand: { x: p.x + 0.4 * U + 40, y: p.y },
    };
  }
  const passY = cartY - (CURB_CART.chef + CURB_CART.pass) * U;
  return { blocks: [{ x1: cx - l * U, y1: passY - 24, x2: cx + r * U, y2: cartY + 0.5 * U }], pass: { x: cx, y: passY }, passStand: { x: cx, y: passY - 46 } };
}

/** Khối xe dạng đa giác 4 đỉnh (đã dời + xoay thật, không bao AABB) - kiểm tra chỗ đặt chính xác khi xoay chéo 45°. */
function cartPolys(ctx: SimContext, place: CartPlace): Point[][] {
  const kind = curbCart(ctx.content, ctx.state);
  const f = cartFrame(ctx, place);
  if (!kind || !f) return [];
  return cartBlocksLocal(roomFor(ctx.content, siteCuisine(ctx.state)), kind).blocks.map((b) => [f.map({ x: b.x1, y: b.y1 }), f.map({ x: b.x2, y: b.y1 }), f.map({ x: b.x2, y: b.y2 }), f.map({ x: b.x1, y: b.y2 })]);
}

/** Đa giác lồi (4 đỉnh, bất kể chiều quay) có đè hình chữ nhật không (tách trục SAT). */
function polyHitsRect(poly: Point[], r: Rect): boolean {
  const rect: Point[] = [{ x: r.x1, y: r.y1 }, { x: r.x2, y: r.y1 }, { x: r.x2, y: r.y2 }, { x: r.x1, y: r.y2 }];
  const axes: Point[] = [{ x: 1, y: 0 }, { x: 0, y: 1 }];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    axes.push({ x: -(b.y - a.y), y: b.x - a.x });
  }
  const span = (pts: Point[], ax: Point): [number, number] => {
    const d = pts.map((p) => p.x * ax.x + p.y * ax.y);
    return [Math.min(...d), Math.max(...d)];
  };
  return axes.every((ax) => {
    const [a1, a2] = span(poly, ax);
    const [b1, b2] = span(rect, ax);
    return a1 < b2 - 0.01 && a2 > b1 + 0.01;
  });
}

/** Hình học xe theo toạ độ xe MẶC ĐỊNH (chưa dời / xoay) - cảnh 3D dựng xe ở đây rồi dời / xoay cả khối. Null nếu không có xe sát vỉa hè. */
export function cartLocalGeom(ctx: SimContext): { blocks: Rect[]; pass: Point; passStand: Point; def: Point } | null {
  const kind = curbCart(ctx.content, ctx.state);
  if (!kind) return null;
  const room = roomFor(ctx.content, siteCuisine(ctx.state));
  return { ...cartBlocksLocal(room, kind), def: cartDefaultCenter(room, kind) };
}

/** Khối xe thật (đã dời + xoay) - dùng chung cho mặt bằng và kiểm tra chỗ đặt. */
export function cartBlocks(ctx: SimContext, place?: CartPlace): Rect[] {
  const kind = curbCart(ctx.content, ctx.state);
  const f = cartFrame(ctx, place);
  if (!kind || !f) return [];
  return cartBlocksLocal(roomFor(ctx.content, siteCuisine(ctx.state)), kind).blocks.map((b) => transformRect(f.map, b));
}

/**
 * Hít tâm xe vào lưới sao cho GÓC TRÊN-TRÁI của hình bao xe nằm đúng giao điểm lưới (không phải tâm xe) -
 * nền chọn vẽ theo ô lưới sẽ khớp mép xe. Hình bao tính ở (0, 0) vì độ lệch giữa tâm xe và góc chỉ phụ thuộc góc xoay.
 */
export function cartSnap(ctx: SimContext, x: number, y: number, rot: number): Point {
  const bs = cartBlocks(ctx, { x: 0, y: 0, rot });
  if (!bs.length) return { x, y };
  const ox = Math.min(...bs.map((b) => b.x1));
  const oy = Math.min(...bs.map((b) => b.y1));
  return { x: Math.round((x + ox) / LAYOUT_GRID) * LAYOUT_GRID - ox, y: Math.round((y + oy) / LAYOUT_GRID) * LAYOUT_GRID - oy };
}

/** Hít tâm vật vào lưới sao cho GÓC TRÊN-TRÁI của hình `r0` (hình của vật khi tâm ở (0, 0)) nằm đúng giao điểm lưới. */
export function snapCorner(r0: Rect, x: number, y: number): Point {
  return { x: Math.round((x + r0.x1) / LAYOUT_GRID) * LAYOUT_GRID - r0.x1, y: Math.round((y + r0.y1) / LAYOUT_GRID) * LAYOUT_GRID - r0.y1 };
}

/** Làm tròn hình chữ nhật ra ngoài cho khớp các ô lưới (nền chọn vẽ theo ô). */
export function gridRect(r: Rect): Rect {
  const G = LAYOUT_GRID;
  return { x1: Math.floor(r.x1 / G + 1e-6) * G, y1: Math.floor(r.y1 / G + 1e-6) * G, x2: Math.ceil(r.x2 / G - 1e-6) * G, y2: Math.ceil(r.y2 / G - 1e-6) * G };
}

/** Hít bàn vào lưới theo góc MẶT BÀN (không phải tâm), dùng kích thước bàn đang xoay. */
export function tableSnap(ctx: SimContext, tableId: string, x: number, y: number): Point {
  const t = tableById(ctx, tableId);
  if (!t) return { x, y };
  return snapCorner({ x1: -t.w / 2, y1: -t.h / 2, x2: t.w / 2, y2: t.h / 2 }, x, y);
}

/** Hít đồ trang trí vào lưới theo góc trên-trái của khối chiếm chỗ. */
export function propSnap(ctx: SimContext, defId: string, rot: number, x: number, y: number): Point {
  return snapCorner(propRect(ctx.content.props.get(defId), 0, 0, rot), x, y);
}

export function clutterSnap(ctx: SimContext, x: number, y: number): Point {
  const r = clutterRectOf(ctx, { x: 0, y: 0 });
  return r ? snapCorner(r, x, y) : { x, y };
}

export function benchSnap(ctx: SimContext, x: number, y: number, rot?: number): Point {
  const r = benchRectOf(ctx, { x: 0, y: 0 }, rot);
  return r ? snapCorner(r, x, y) : { x, y };
}

function cartRoom(ctx: SimContext, room: RoomDef): RoomDef {
  const bench = benchRectOf(ctx);
  const kind = curbCart(ctx.content, ctx.state);
  if (!kind) {
    const k = stallRectOf(ctx, 'kitchen');
    const l = stallRectOf(ctx, 'line');
    const cl = clutterRectOf(ctx);
    const walls = [...(room.walls ?? []), ...(bench ? [bench] : []), ...(k ? [k] : []), ...(l ? [l] : []), ...(cl ? [cl] : [])];
    const lc = l ? ctx.state.restaurant.stallPlace?.line : undefined;
    if (!lc) return l ? { ...room, walls, pass: { x: room.pass.x + LINE_SHIFT.x, y: room.pass.y + LINE_SHIFT.y }, passStand: room.passStand ? { x: room.passStand.x + LINE_SHIFT.x, y: room.passStand.y + LINE_SHIFT.y } : undefined } : walls.length ? { ...room, walls } : room;
    // Quầy line đã dời: chỗ lấy món + chỗ bồi bàn đứng đi theo
    return { ...room, walls, pass: { x: lc.x, y: lc.y }, passStand: lineStandOf(lc, lc.rot ?? 0) };
  }
  const U = CURB_CART.unit;
  const f = cartFrame(ctx)!;
  const local = cartBlocksLocal(room, kind);
  const { x: cx, y: cartY } = f.def;
  const passY = cartY - (CURB_CART.chef + CURB_CART.pass) * U;
  const side = CURB_CART.side[kind];
  if (side) {
    const clutter = clutterRectOf(ctx);
    return {
      ...room,
      // Hàng bàn mặc định nằm sát tường sau (y 88): khu đặt bàn phải phủ cả đó, xe / đồ / ghế đá đã là khối chặn riêng
      dining: { ...room.dining, y1: 15, y2: Math.max(room.dining.y2, room.height + 0.4 * U) },
      entranceY: room.entranceY ?? room.dining.y2 - 48,
      entranceX2: room.width / 2 + 160,
      pass: f.map(local.pass),
      passStand: f.map(local.passStand),
      // Bồi bàn / nhân viên mặc định đứng ở vỉa hè trước quán (hàng ngang - homeSpot), không dính theo xe
      waiterHome: { x: room.width / 2 + 0.6 * U, y: room.height + 0.5 * U + 40 },
      walls: [...(room.walls ?? []), ...(clutter ? [clutter] : []), ...(bench ? [bench] : []), ...cartBlocks(ctx)],
    };
  }
  const [l, r] = CURB_CART.span[kind]!;
  const block = { x1: cx - l * U, y1: passY - 24, x2: cx + r * U, y2: cartY + 0.5 * U };
  return {
    ...room,
    dining: { ...room.dining, y1: 15, y2: passY - 45 },
    pass: { x: cx, y: passY },
    passStand: { x: cx, y: passY - 46 },
    waiterHome: { x: cx + 70, y: passY - 50 },
    walls: [...(room.walls ?? []), block, ...(bench ? [bench] : [])],
  };
}

/**
 * Giai đoạn 18: từ hạng balance.takeout.tier có quầy cashier nhận đơn giao tận nơi (bồi bàn mang món tới đây đóng gói).
 *  - Quán trong nhà: quầy DỌC bên PHẢI cửa ra vào, đầu quầy sát tường trước; mặt quầy quay về phía cửa (bồi bàn đứng đó),
 *    nhân viên cashier đứng sau quầy, sau lưng nhân viên là dãy ghế chờ dọc tường trước (khách tới sau ngồi đợi bàn,
 *    đi vòng qua đầu trong của quầy - pathing.ts).
 *  - Quán ốc vỉa hè: quầy ngang ngay bên phải quầy line (bưng món), mặt quay ra khu ăn; không có ghế chờ.
 * Quầy + chỗ nhân viên + dãy ghế là khối cố định (walls): không đặt bàn đè lên, người đi vòng qua.
 */
function withCashier(ctx: SimContext, room: RoomDef): RoomDef {
  const tier = ctx.state.restaurant.tier;
  const from = Object.entries(room.buySpotsFrom ?? {}).filter(([k]) => tier >= +k).pop();
  if (from) room = { ...room, buySpots: { ...room.buySpots, ...from[1] } };
  if (ctx.state.restaurant.tier < ctx.content.balance.takeout.tier) return room;
  if (siteCuisine(ctx.state) === 'oc') {
    const x = Math.min(room.width - 45, room.pass.x + 78);
    const y = room.pass.y + 5;
    const block = { x1: x - 38, y1: y - 50, x2: x + 38, y2: y + 17 };
    return { ...room, walls: [...(room.walls ?? []), block], cashier: { x, y, stand: { x, y: y + 52 }, staff: { x, y: y - 32 }, face: 'down', seats: [] } };
  }
  const H = room.height;
  const x = room.width / 2 + 90;
  const y = H - 48; // đầu quầy chạm tường trước
  const seats: Point[] = [];
  for (let i = 0; i < 5 && x + 80 + i * 31 <= room.width - 70; i++) seats.push({ x: x + 80 + i * 31, y: H - 26 });
  const walls = [...(room.walls ?? []), { x1: x - 20, y1: H - 98, x2: x + 60, y2: H }];
  // Dãy ghế chờ: chỉ cấm đặt bàn (blockerOf), không chặn đường đi - khách phải đi tới tận ghế
  const zone = seats.length ? { x1: x + 62, y1: H - 50, x2: seats[seats.length - 1].x + 18, y2: H } : undefined;
  return { ...room, walls, cashier: { x, y, stand: { x: x - 48, y }, staff: { x: x + 38, y }, face: 'left', seats, zone } };
}

/** Phần quán rộng thêm về phía Đông so với hạng 1 (toạ độ 2D). */
export function widthExtra(ctx: SimContext): number {
  const base = ctx.content.room;
  const tier = base.tiers[ctx.state.restaurant.tier - 1] ?? base.tiers[0];
  const t = ctx.state.restaurant.tier;
  const more = Object.entries(roomFor(ctx.content, siteCuisine(ctx.state)).wider ?? {}).reduce((m, [k, v]) => (t >= +k ? v : m), 0);
  return Math.max(0, (tier.width ?? base.width) - base.width) + more;
}

/** Phần bếp dài thêm so với hạng 1 (TierDef.kitchenWidth): dãy bếp, quầy ra món, ghế quầy trước bếp theo phần này. */
export function kitchenExtra(ctx: SimContext): number {
  const base = ctx.content.room;
  const tier = base.tiers[ctx.state.restaurant.tier - 1] ?? base.tiers[0];
  return Math.max(0, (tier.kitchenWidth ?? tier.width ?? base.width) - base.width);
}

/** Quầy ghế đơn trước bếp dài theo bếp: mỗi 60 đơn vị rộng thêm có thêm 1 ghế (mép trái giữ nguyên). */
function withCounterSeats(ctx: SimContext, t: TableDef): TableDef {
  if (!t.shared || !t.fixed || (roomFor(ctx.content, siteCuisine(ctx.state)).plan ?? 'back') !== 'back') return t;
  const more = Math.floor(kitchenExtra(ctx) / 60);
  if (!more) return t;
  const seatW = t.w / t.seats;
  return { ...t, seats: t.seats + more, w: t.w + seatW * more, x: t.x + (seatW * more) / 2 };
}

/**
 * Các bàn đang có: bàn gốc (bàn cần nâng cấp chỉ khi đã mua) + bàn mua thêm.
 * Bàn đang xoay trả về với w/h đã đổi chỗ và `rotated: true`.
 */
export function activeTables(ctx: SimContext): TableDef[] {
  const { state, content } = ctx;
  const r = state.restaurant;
  const curb = curbCart(content, state);
  const base = content.tables
    .all()
    .filter((t) => (!t.requiresUpgrade || state.upgrades.includes(t.requiresUpgrade)) && (!t.cuisines || t.cuisines.includes(siteCuisine(state))) && !r.confiscated?.includes(t.id) && !r.storedTables?.includes(t.id))
    .map((t) => (t.byCuisine?.[siteCuisine(state)] ? { ...t, ...t.byCuisine[siteCuisine(state)] } : t))
    .map((t) => (curb && t.byCuisine?.oc ? curbTable(ctx, curb, t) : t))
    .map((t) => {
      // Vị trí mặc định theo hạng: lấy mốc cao nhất đã tới
      const at = (Array.isArray(t.fromTier) ? t.fromTier : t.fromTier ? [t.fromTier] : []).filter((f) => r.tier >= f.tier).pop();
      return at ? { ...t, x: at.x, y: at.y } : t;
    })
    .map((t) => (t.wall === 'east' ? alongEastWall(ctx, t) : t));
  const extra = r.extraTables.filter((e) => !r.storedTables?.includes(e.id)).map((e) => extraTableDef(ctx, e.id, e.kind));
  return [...base.map((t) => withCounterSeats(ctx, t)), ...extra].map((t) => withRotation(t, r.layout[t.id]?.rot ?? !!t.rot));
}

/** Xe sát vỉa hè: bàn lùi vào hàng sau; bàn `CURB_CART.front` ra hàng trước, sát tường tôn bên phải. */
function curbTable(ctx: SimContext, kind: StreetCartKind, t: TableDef): TableDef {
  if (CURB_CART.front[kind] !== t.id) return { ...t, y: CURB_CART.tableY };
  const W = roomFor(ctx.content, 'oc').width;
  return { ...t, x: W - 15 - t.w / 2, y: CURB_CART.frontY };
}

/** Bàn theo id (gồm cả bàn mua thêm); null nếu không có. */
export function tableById(ctx: SimContext, id: string): TableDef | null {
  return activeTables(ctx).find((t) => t.id === id) ?? takeawayStands(ctx).find((t) => t.id === id) ?? null;
}

/**
 * Chỗ đứng của khách mua mang về (chỉ hạng lề đường - xe đẩy + Quán Ốc): bàn ảo 1 chỗ nằm ngoài `activeTables` (không vẽ bàn,
 * không xếp khách ăn tại chỗ). Xe hủ tiếu: ngay trước cột điện bên trái xe; xe bánh mì: cạnh cột đèn góc trái; Quán Ốc: cạnh
 * bảng "Quán Nhà Vườn" sát bãi cỏ. Khách đứng quay mặt vào quầy bếp, bồi bàn tới giao từ phía vỉa hè (serviceSpot).
 */
export function takeawayStands(ctx: SimContext): TableDef[] {
  if (siteCuisine(ctx.state) !== 'oc' || ctx.state.tutorial) return [];
  const room = roomFor(ctx.content, 'oc');
  const kind = curbCart(ctx.content, ctx.state);
  const U = CURB_CART.unit;
  let at: Point[];
  if (kind) {
    // Trước mặt xe, ngoài khối xe (walls): hàng đứng trên vỉa hè - dính xe, dời / xoay cùng xe
    const cartY = room.height + 0.4 * U - CURB_CART.back * U;
    const y = cartY + 0.5 * U + 26;
    const cx = room.width / 2 + CURB_CART.x[kind]! * U;
    // Xe hủ tiếu: cột điện cách tâm xe -1.95 m; xe bánh mì: cột đèn sát mép trái khu quán (cách mép trái 8)
    const local = kind === 'hutieu' ? [{ x: cx - 2.5 * U, y }, { x: cx - 1.3 * U, y }] : [{ x: 24, y }, { x: 90, y }]; // cách nhau ≥ 1,2 m để hai khách không đứng chồng lên nhau
    const f = cartFrame(ctx)!;
    at = local.map((p) => f.map(p));
  } else {
    // Quán Ốc: bảng tên ở (W/2 - 4.75 m, kitchenDepth - 0.35 m): khách đứng phía dưới bảng, sát bãi cỏ bên trái
    at = [{ x: 10, y: room.kitchenDepth + 28 }, { x: 80, y: room.kitchenDepth + 28 }];
  }
  return TAKEAWAY_IDS.map((id, i) => ({ id, name: 'Khách mua mang về', seats: 1, takeaway: true, fixed: true, x: at[i].x, y: at[i].y, w: 20, h: 20 }));
}

/**
 * Chỗ đứng chờ ban đầu của người phục vụ `index` (0 = bồi bàn / nhân vật người chơi, 1.. = nhân viên thuê): quán xe đẩy xếp hàng ngang
 * ở vỉa hè trước quán, các quán khác cùng một chỗ.
 */
export function homeSpot(ctx: SimContext, index: number): Point {
  const h = roomOf(ctx).waiterHome;
  return curbCart(ctx.content, ctx.state) ? { x: h.x + index * 36, y: h.y } : h;
}

/** Bàn sát tường phải: dời theo tường khi quán nới về phía Đông, giữ ở giữa tường bên khi quán sâu thêm. */
function alongEastWall(ctx: SimContext, t: TableDef): TableDef {
  const def = ctx.content.room;
  const tier = def.tiers[ctx.state.restaurant.tier - 1] ?? def.tiers[0];
  return { ...t, x: t.x + widthExtra(ctx), y: t.y + (tier.height - def.height) / 2 };
}

function extraTableDef(ctx: SimContext, id: string, kind: string): TableDef {
  const k = ctx.content.tableKinds.get(kind);
  const at = ctx.state.restaurant.layout[id] ?? { x: 0, y: 0 };
  return { id, name: k.name, seats: k.seats, x: at.x, y: at.y, w: k.w, h: k.h, kind };
}

/** Bản xoay / bỏ xoay của một bàn (bàn quầy không xoay). */
export function withRotation(t: TableDef, rot: boolean): TableDef {
  if (t.shared || t.bar || t.wall || !!t.rotated === rot) return t;
  return { ...t, w: t.h, h: t.w, rotated: rot };
}

export function occupiedSeats(ctx: SimContext, tableId: string): number[] {
  return ctx.state.restaurant.parties.filter((p) => p.tableId === tableId).flatMap((p) => p.seats);
}

/** Vị trí hiện tại của tâm bàn: chỗ người chơi đã dời tới, hoặc mặc định trong TableDef. */
export function tablePos(ctx: SimContext, t: TableDef): Point {
  const at = t.fixed ? null : ctx.state.restaurant.layout[t.id];
  return at ? { x: at.x, y: at.y } : { x: t.x, y: t.y };
}

/** Xoay điểm (dx, dy) quanh tâm 90°: khớp với group.rotation.y = -π/2 ở cảnh 3D. */
const turn = (at: Point, dx: number, dy: number): Point => ({ x: at.x - dy, y: at.y + dx });

/** Vị trí các ghế quanh bàn đặt tại `at`, theo chỉ số ghế (khớp với Party.seats). */
export function seatSpots(t: TableDef, at: Point = t): Spot[] {
  // Chỗ đứng mua mang về: đứng tại chỗ, túi đồ nằm trước mặt (phía quầy bếp)
  if (t.takeaway) return [{ x: at.x, y: at.y, dishX: at.x, dishY: at.y - 14 }];
  if (t.rotated) {
    const base = withRotation(t, false);
    return seatSpots(base, { x: 0, y: 0 }).map((s) => {
      const p = turn(at, s.x, s.y);
      const d = turn(at, s.dishX, s.dishY);
      return { x: p.x, y: p.y, dishX: d.x, dishY: d.y };
    });
  }
  const along = (i: number, n: number) => at.x - t.w / 2 + (t.w * (i + 0.5)) / n;
  // Quầy dọc (quầy chữ L quán Nhật): ghế một hàng phía Đông, quay mặt vào bếp
  if (t.bar === 'east') {
    return Array.from({ length: t.seats }, (_, i) => {
      const y = at.y - t.h / 2 + (t.h * (i + 0.5)) / t.seats;
      return { x: at.x + t.w / 2 + 28, y, dishX: at.x, dishY: y };
    });
  }
  if (t.shared) {
    return Array.from({ length: t.seats }, (_, i) => ({ x: along(i, t.seats), y: at.y + t.h / 2 + 28, dishX: along(i, t.seats), dishY: at.y }));
  }
  // Bàn sát tường phải: 2 ghế cạnh dài phía trong quán, 1 ghế mỗi đầu bàn (không ai ngồi quay lưng vào tường)
  if (t.wall === 'east') {
    const down = (i: number) => at.y - t.h / 2 + (t.h * (i + 0.5)) / 2;
    return [
      { x: at.x - t.w / 2 - 24, y: down(0), dishX: at.x - t.w / 4, dishY: down(0) },
      { x: at.x - t.w / 2 - 24, y: down(1), dishX: at.x - t.w / 4, dishY: down(1) },
      { x: at.x, y: at.y - t.h / 2 - 24, dishX: at.x, dishY: at.y - t.h / 4 - 6 },
      { x: at.x, y: at.y + t.h / 2 + 24, dishX: at.x, dishY: at.y + t.h / 4 + 6 },
    ].slice(0, t.seats);
  }
  if (t.seats === 2) {
    return [-1, 1].map((side) => ({ x: at.x + side * (t.w / 2 + 26), y: at.y, dishX: at.x + (side * t.w) / 4, dishY: at.y }));
  }
  const top = Math.ceil(t.seats / 2);
  const bottom = t.seats - top;
  return Array.from({ length: t.seats }, (_, i) =>
    i < top
      ? { x: along(i, top), y: at.y - t.h / 2 - 24, dishX: along(i, top), dishY: at.y - t.h / 4 }
      : { x: along(i - top, bottom), y: at.y + t.h / 2 + 24, dishX: along(i - top, bottom), dishY: at.y + t.h / 4 },
  );
}

/** Khoảng chiếm chỗ của bàn kèm ghế. */
export function footprint(t: TableDef, at: Point): Rect {
  const rect = { x1: at.x - t.w / 2, y1: at.y - t.h / 2, x2: at.x + t.w / 2, y2: at.y + t.h / 2 };
  for (const s of seatSpots(t, at)) {
    rect.x1 = Math.min(rect.x1, s.x - SEAT_RADIUS);
    rect.y1 = Math.min(rect.y1, s.y - SEAT_RADIUS);
    rect.x2 = Math.max(rect.x2, s.x + SEAT_RADIUS);
    rect.y2 = Math.max(rect.y2, s.y + SEAT_RADIUS);
  }
  return rect;
}

/** Khoảng chiếm chỗ của đồ trang trí đặt tại (x, y), rot = 1 thì xoay 90°. */
export function propRect(def: PropDef, x: number, y: number, rot: number): Rect {
  const [w, h] = rot % 2 ? [def.h, def.w] : [def.w, def.h];
  return { x1: x - w / 2, y1: y - h / 2, x2: x + w / 2, y2: y + h / 2 };
}

const overlaps = (a: Rect, b: Rect) => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;

/** Lối ra vào trước cửa (khách xếp hàng ở đây): không đặt bàn / đồ trang trí đè lên. */
export function entranceOf(ctx: SimContext): Rect {
  const room = roomOf(ctx);
  return { x1: room.width / 2 - 50, y1: room.entranceY ?? room.dining.y2 - 48, x2: room.entranceX2 ?? room.width / 2 + 240, y2: room.height + 100 };
}

/** Đồ trang trí đang bày DƯỚI SÀN (không tính đồ cất kho, không tính tranh treo tường). */
export function placedProps(ctx: SimContext): PropState[] {
  return ctx.state.restaurant.props.filter((p) => !p.stored && !ctx.content.props.get(p.def).wall);
}

/** Tranh đang treo (PropState.x = số thứ tự khung trong roomOf(ctx).art). */
/** Quán vỉa hè (Quán Ốc, xe đẩy): không có tường, không treo tranh. */
export function hasWalls(ctx: SimContext): boolean {
  return siteCuisine(ctx.state) !== 'oc';
}

export function wallProps(ctx: SimContext): PropState[] {
  if (!hasWalls(ctx)) return [];
  return ctx.state.restaurant.props.filter((p) => !p.stored && ctx.content.props.get(p.def).wall);
}

/** Khung tranh trống đầu tiên (dò từ `from`, vòng lại), bỏ qua tranh `skip`; null = tường hết chỗ. */
export function freeArtSlot(ctx: SimContext, skip = '', from = 0): number | null {
  if (!hasWalls(ctx)) return null;
  const n = roomOf(ctx).art?.length ?? 0;
  const used = new Set(wallProps(ctx).filter((p) => p.uid !== skip).map((p) => p.x));
  for (let k = 0; k < n; k++) {
    const i = (from + k) % n;
    if (!used.has(i)) return i;
  }
  return null;
}

/**
 * Tìm vật cản cho một khoảng chiếm chỗ: ra ngoài khu ăn uống, vướng bàn khác, vướng đồ trang trí khác.
 * `skip` = id bàn hoặc uid đồ trang trí đang được dời (không tính chính nó). Trả lý do hoặc null.
 */
export function blockerOf(ctx: SimContext, rect: Rect, skip: string, anywhere = false): string | null {
  const room = roomOf(ctx);
  // anywhere: bàn của quán ngoài trời đặt đâu cũng được trong mặt bằng (chỉ không đè quầy / đồ / lối vào)
  const area = anywhere ? { x1: 0, y1: 0, x2: Math.max(room.width, room.dining.x2), y2: Math.max(room.height, room.dining.y2) } : room.dining;
  if (rect.x1 < area.x1 || rect.y1 < area.y1 || rect.x2 > area.x2 || rect.y2 > area.y2) return 'Nằm ngoài khu vực ăn uống.';
  if (room.walls?.some((w) => overlaps(rect, w))) return 'Vướng quầy bếp.';
  if (room.cashier?.zone && overlaps(rect, room.cashier.zone)) return 'Vướng ghế chờ cạnh quầy cashier.';
  if (overlaps(rect, entranceOf(ctx))) return 'Vướng lối ra vào (chỗ khách xếp hàng).';
  for (const t of activeTables(ctx)) {
    if (t.id === skip) continue;
    if (overlaps(rect, footprint(t, tablePos(ctx, t)))) return `Vướng ${t.name}.`;
  }
  for (const p of placedProps(ctx)) {
    if (p.uid === skip) continue;
    const def = ctx.content.props.get(p.def);
    if (overlaps(rect, propRect(def, p.x, p.y, p.rot))) return `Vướng ${def.name}.`;
  }
  return null;
}

/**
 * Chỗ đặt được gần (x, y) nhất trong bán kính `radius` (dò theo lưới LAYOUT_GRID, gần trước xa sau) - dùng khi kéo thả:
 * thả hơi lệch vào khe vẫn tự hít vào chỗ trống. `check` trả lý do vướng hoặc null. Không có chỗ nào thì null.
 */
export function nearestPlaceable(check: (x: number, y: number) => string | null, x: number, y: number, radius = LAYOUT_GRID * 2): Point | null {
  if (!check(x, y)) return { x, y };
  const r = Math.floor(radius / LAYOUT_GRID);
  const cands: [number, number, number][] = [];
  for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (i || j) cands.push([i * i + j * j, i, j]);
  cands.sort((a, b) => a[0] - b[0]);
  for (const [d, i, j] of cands) {
    if (d > r * r) break;
    const px = x + i * LAYOUT_GRID;
    const py = y + j * LAYOUT_GRID;
    if (!check(px, py)) return { x: px, y: py };
  }
  return null;
}

/** Kiểm tra có đặt được bàn `tableId` tại (x, y) không (rot: thử với góc xoay khác). Trả null nếu được, ngược lại trả lý do. */
export function canPlaceTable(ctx: SimContext, tableId: string, x: number, y: number, rot?: boolean): string | null {
  let table = tableById(ctx, tableId);
  if (!table) return 'Không có bàn này.';
  if (table.fixed) return `${table.name} gắn cố định, không dời được.`;
  if (occupiedSeats(ctx, tableId).length) return 'Bàn đang có khách, chờ khách về rồi dời nhé.';
  if (rot != null) table = withRotation(table, rot);
  const problem = blockerOf(ctx, footprint(table, { x, y }), tableId, siteCuisine(ctx.state) === 'oc' && !ctx.state.tutorial);
  return problem && problem.replace('Nằm', 'Bàn nằm');
}

/** Kiểm tra có đặt được đồ trang trí `uid` tại (x, y) với góc xoay `rot` không. */
export function canPlaceProp(ctx: SimContext, uid: string, x: number, y: number, rot: number): string | null {
  const prop = ctx.state.restaurant.props.find((p) => p.uid === uid);
  if (!prop) return 'Không có món này.';
  return blockerOf(ctx, propRect(ctx.content.props.get(prop.def), x, y, rot), uid);
}

/**
 * Chỗ trống cho một vật có khoảng chiếm chỗ rectAt(x, y): trong các chỗ đặt được, chọn chỗ thoáng nhất
 * (xa bàn / đồ trang trí khác nhất, tính tối đa 80 đơn vị); bằng nhau thì lấy chỗ dò thấy trước (từ trong ra cửa).
 * Trả null nếu khu ăn uống đã kín.
 */
export function findFreeSpot(ctx: SimContext, rectAt: (x: number, y: number) => Rect, skip = '', prefer: Point[] = []): Point | null {
  for (const p of prefer) if (!blockerOf(ctx, rectAt(p.x, p.y), skip)) return p;
  const area = roomOf(ctx).dining;
  const others = [
    ...activeTables(ctx).filter((t) => t.id !== skip).map((t) => footprint(t, tablePos(ctx, t))),
    ...placedProps(ctx).filter((p) => p.uid !== skip).map((p) => propRect(ctx.content.props.get(p.def), p.x, p.y, p.rot)),
  ];
  const gap = (a: Rect, b: Rect) => Math.hypot(Math.max(0, b.x1 - a.x2, a.x1 - b.x2), Math.max(0, b.y1 - a.y2, a.y1 - b.y2));
  const step = LAYOUT_GRID * 4;
  let best: Point | null = null;
  let bestScore = -1;
  for (let y = area.y1; y <= area.y2; y += step) {
    for (let x = area.x1; x <= area.x2; x += step) {
      const rect = rectAt(x, y);
      if (blockerOf(ctx, rect, skip)) continue;
      const score = Math.min(80, ...others.map((o) => gap(rect, o)));
      if (score > bestScore) [best, bestScore] = [{ x, y }, score];
    }
  }
  return best;
}

/**
 * Chỗ bồi bàn đứng khi phục vụ một nhóm khách: quầy đơn thì đứng sau lưng khách,
 * bàn đôi (ghế hai bên) thì đứng phía trước bàn, bàn khác thì đứng ở đầu bàn bên phải.
 */
export function serviceSpot(t: TableDef, at: Point, seats: number[]): Point {
  if (t.takeaway) return { x: at.x, y: at.y + 34 };
  if (t.rotated) {
    const s = serviceSpot(withRotation(t, false), { x: 0, y: 0 }, seats);
    return turn(at, s.x, s.y);
  }
  if (t.bar === 'east') {
    const spots = seatSpots(t, at);
    const ys = seats.map((i) => spots[i]?.y ?? at.y);
    return { x: at.x + t.w / 2 + 62, y: ys.reduce((a, b) => a + b, 0) / Math.max(1, ys.length) };
  }
  if (t.shared) {
    const spots = seatSpots(t, at);
    const xs = seats.map((i) => spots[i]?.x ?? at.x);
    return { x: xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length), y: at.y + t.h / 2 + 60 };
  }
  if (t.wall === 'east') return { x: at.x - t.w / 2 - 62, y: at.y };
  if (t.seats === 2) return { x: at.x, y: at.y + t.h / 2 + 24 };
  return { x: at.x + t.w / 2 + 24, y: at.y };
}

/** Mặt bằng quán ở hạng `tier` (không đổi state) - để vẽ trước phần đất quán sẽ lấn ra khi nâng hạng. */
export function roomAtTier(ctx: SimContext, tier: number): RoomDef {
  const state = { ...ctx.state, restaurant: { ...ctx.state.restaurant, tier } };
  return roomOf({ ...ctx, state });
}
