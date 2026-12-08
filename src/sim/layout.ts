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

/** Bước lưới khi dời bàn / đồ trang trí. */
export const LAYOUT_GRID = 5;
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
function cartRoom(ctx: SimContext, room: RoomDef): RoomDef {
  const kind = curbCart(ctx.content, ctx.state);
  if (!kind) return room;
  const U = CURB_CART.unit;
  const cx = room.width / 2 + CURB_CART.x[kind]! * U;
  const cartY = room.height + 0.4 * U - CURB_CART.back * U;
  const passY = cartY - (CURB_CART.chef + CURB_CART.pass) * U;
  const [l, r] = CURB_CART.span[kind]!;
  const side = CURB_CART.side[kind];
  if (side) {
    // Quầy line dọc cạnh phải xe (0.8 m x 1.2 m): khối xe + chỗ đầu bếp, khối quầy riêng (bồi bàn đứng bên phải quầy)
    const p = { x: cx + side[0] * U, y: cartY - side[1] * U };
    const chefY = cartY - CURB_CART.chef * U;
    const clutter = CURB_CART.clutter[kind];
    const walls = [
      ...(clutter ? [clutter] : []),
      { x1: cx - l * U, y1: chefY - 24, x2: p.x - 0.4 * U, y2: cartY + 0.5 * U },
      { x1: p.x - 0.4 * U, y1: p.y - 0.6 * U - 6, x2: p.x + 0.4 * U + 4, y2: cartY + 0.5 * U },
    ];
    return {
      ...room,
      pass: p,
      passStand: { x: p.x + 0.4 * U + 40, y: p.y },
      // Đứng chờ phía trước quầy line (phía vỉa hè), xa hai chỗ đứng của khách mua mang về bên trái xe
      waiterHome: { x: p.x, y: cartY + 0.5 * U + 40 },
      walls: [...(room.walls ?? []), ...walls],
    };
  }
  const block = { x1: cx - l * U, y1: passY - 24, x2: cx + r * U, y2: cartY + 0.5 * U };
  return {
    ...room,
    dining: { ...room.dining, y1: 15, y2: passY - 45 },
    pass: { x: cx, y: passY },
    passStand: { x: cx, y: passY - 46 },
    waiterHome: { x: cx + 70, y: passY - 50 },
    walls: [...(room.walls ?? []), block],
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
    // Trước mặt xe, ngoài khối xe (walls): hàng đứng trên vỉa hè
    const cartY = room.height + 0.4 * U - CURB_CART.back * U;
    const y = cartY + 0.5 * U + 26;
    const cx = room.width / 2 + CURB_CART.x[kind]! * U;
    // Xe hủ tiếu: cột điện cách tâm xe -1.95 m; xe bánh mì: cột đèn sát mép trái khu quán (cách mép trái 8)
    at = kind === 'hutieu' ? [{ x: cx - 2.5 * U, y }, { x: cx - 1.3 * U, y }] : [{ x: 24, y }, { x: 90, y }]; // cách nhau ≥ 1,2 m để hai khách không đứng chồng lên nhau
  } else {
    // Quán Ốc: bảng tên ở (W/2 - 4.75 m, kitchenDepth - 0.35 m): khách đứng phía dưới bảng, sát bãi cỏ bên trái
    at = [{ x: 10, y: room.kitchenDepth + 28 }, { x: 80, y: room.kitchenDepth + 28 }];
  }
  return TAKEAWAY_IDS.map((id, i) => ({ id, name: 'Khách mua mang về', seats: 1, takeaway: true, fixed: true, x: at[i].x, y: at[i].y, w: 20, h: 20 }));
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
  return { x1: room.width / 2 - 50, y1: room.dining.y2 - 48, x2: room.width / 2 + 240, y2: room.height + 100 };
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
export function blockerOf(ctx: SimContext, rect: Rect, skip: string): string | null {
  const room = roomOf(ctx);
  const area = room.dining;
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
export function nearestPlaceable(check: (x: number, y: number) => string | null, x: number, y: number, radius = 45): Point | null {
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
  const problem = blockerOf(ctx, footprint(table, { x, y }), tableId);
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
