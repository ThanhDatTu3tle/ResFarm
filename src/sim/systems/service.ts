import { randInt } from '../../core/rng';
import { siteCuisine } from '../../data';
import { hasAll } from '../helpers';
import { nextWaypoint, walkable } from '../pathing';
import { activeTables, clutterRectOf, footprint, roomOf, stallEnabled, stallRectOf, serviceSpot, tableById, tablePos, type Point } from '../layout';
import type { HelperState, Order, Party, WaiterState, WaiterTask } from '../state';
import { fail, ok, type Command, type SimContext, type System } from '../types';
import { awayReason, dropWork, tire } from './crew';
import { clearDirty, placeOrders, startBrowsing } from './customers';
import { checkPacked } from './takeout';
import { hasUmbrella, isOpenAir, maxUmbrellas, needsUmbrella, roofed, stallOfUmbrellaId, stallRainedOut, umbrellaSpot, umbrellaStash, umbrellasOf } from './umbrellas';
import { spend } from '../helpers';

/**
 * PHỤC VỤ - người chơi đóng vai bồi bàn. Bấm vào khách / quầy line / bàn dơ / vết bẩn là giao việc; bồi bàn làm lần lượt:
 * đi tới nơi (tốc độ balance.service.waiterSpeed, theo toạ độ mặt bằng) rồi mới mang menu / ghi món / bưng món / dọn / lau.
 *  - Bưng món (người chơi): bấm quầy line → `service/pickup`: ra quầy lấy món ra quầy sớm nhất, tối đa `carryMax` món;
 *    rồi bấm bàn → `service/serve`: giao những món đang cầm của bàn đó (món mang màu bàn - xem `Party.color`).
 *  - Nhân viên thuê / test: `service/deliver` (lấy đúng các món của một bàn ở quầy rồi giao một lượt).
 *  - Rảnh việc thì bồi bàn đứng yên tại chỗ (không chạy về quầy).
 * Vị trí bồi bàn nằm trong state nên cảnh 3D chỉ việc vẽ theo, và mọi thứ vẫn tất định.
 */

/** Mọi người phục vụ: bồi bàn (người chơi) + nhân viên thuê đang ở quán. */
export function workers(ctx: SimContext): WaiterState[] {
  const r = ctx.state.restaurant;
  return [r.waiter, ...r.helpers.filter((h) => !h.sick)];
}

/** Đã có ai nhận việc giống vậy chưa (để hai người không cùng chạy tới một việc). */
export function taskTaken(ctx: SimContext, match: (t: WaiterTask) => boolean): boolean {
  return workers(ctx).some((w) => w.tasks.some(match));
}

/** Đơn đã có người nhận bưng (đang trong hàng việc hoặc trên khay của ai đó). */
export function isReserved(ctx: SimContext, orderId: number): boolean {
  return workers(ctx).some((w) => w.carrying.includes(orderId) || w.tasks.some((t) => (t.kind === 'deliver' || t.kind === 'handoff') && t.orderIds.includes(orderId)));
}

/** Món đang nằm ở quầy ra món và chưa ai nhận bưng - thứ người chơi chọn được. */
export function readyOrders(ctx: SimContext): Order[] {
  return ctx.state.restaurant.orders.filter((o) => o.status === 'ready' && !isReserved(ctx, o.id));
}

/** Đơn món `recipeId` của nhóm còn chưa lên bàn và chưa ai bưng (nhóm này nhận được món đó). `skip` = đơn đã chọn cho khay này. */
export function wantedOrder(ctx: SimContext, party: Party, recipeId: string, skip: number[] = []): Order | undefined {
  return ctx.state.restaurant.orders.find((o) => o.partyId === party.id && o.recipeId === recipeId && o.status !== 'served' && o.status !== 'carrying' && !isReserved(ctx, o.id) && !skip.includes(o.id));
}

/** Các món nhóm còn chờ (chưa lên bàn, chưa ai bưng) - một khay "đủ bộ" phải khớp đúng số món này. */
export function pendingOrders(ctx: SimContext, party: Party): Order[] {
  return ctx.state.restaurant.orders.filter((o) => o.partyId === party.id && o.status !== 'served' && o.status !== 'carrying' && !isReserved(ctx, o.id));
}

/**
 * Khay món có giao đủ bộ cho một nhóm không: mỗi món trong khay ứng với một món nhóm còn chờ (cùng món thì đổi chủ được)
 * và số món bằng đúng số món nhóm còn chờ. Trả nhóm khớp đầu tiên, hoặc null.
 */
export function partyForTray(ctx: SimContext, orderIds: number[]): Party | null {
  const orders = orderIds.map((id) => ctx.state.restaurant.orders.find((o) => o.id === id));
  if (!orders.length || orders.some((o) => !o || o.status !== 'ready' || isReserved(ctx, o.id))) return null;
  for (const party of ctx.state.restaurant.parties) {
    if (party.phase !== 'waitingFood') continue;
    const need = pendingOrders(ctx, party).map((o) => o.recipeId).sort();
    const have = orders.map((o) => o!.recipeId).sort();
    if (need.length === have.length && need.every((r, i) => r === have[i])) return party;
  }
  return null;
}

/** Nhóm đang chờ người chơi làm gì (để hiện bong bóng / gợi ý). */
export function needOf(party: Party): 'menu' | 'order' | null {
  if (party.called) return null;
  // Khách chưa ngồi xuống (đang đi từ cửa vào ghế): chưa ai được tới mang menu
  if ((party.walking ?? 0) > 0) return null;
  // Ngồi vào bàn chưa dọn: phải dọn bàn trước (cleanNeed), chưa ai mang menu được
  if (party.phase === 'seated') return party.dirty ? null : 'menu';
  if (party.phase === 'readyToOrder') return 'order';
  return null;
}

/** Khách đã ngồi xuống bàn còn chén dĩa dơ và đang đòi dọn bàn. */
export function cleanNeed(party: Party): boolean {
  return party.phase === 'seated' && !!party.dirty && !(party.walking ?? 0);
}

function partySpot(ctx: SimContext, party: Party): Point | null {
  if (!party.tableId) return null;
  const t = tableById(ctx, party.tableId);
  if (!t) return null;
  return serviceSpot(t, tablePos(ctx, t), party.seats);
}

/** Chỗ đứng trước quầy ra món. */
export function passSpot(ctx: SimContext): Point {
  const room = roomOf(ctx);
  return room.passStand ?? { x: room.pass.x, y: room.pass.y + 30 };
}

/** Điểm đứng được gần `p` nhất (xoắn ra dần): chỗ đích nằm trong bàn / quầy thì người phục vụ không bao giờ "tới nơi" và đứng kẹt mãi. */
function nearWalkable(ctx: SimContext, p: Point): Point {
  if (walkable(ctx, p, 2)) return p;
  const room = roomOf(ctx);
  for (let r = 12; r <= 150; r += 12) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const q = { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r };
      if (q.x > 10 && q.x < room.width - 10 && q.y > 10 && q.y < room.height - 10 && walkable(ctx, q, 2)) return q;
    }
  }
  return p;
}

/** Chỗ bồi bàn đứng dựng dù cho một quầy: thử phía trước, hai bên, phía sau, xa dần - lấy chỗ đầu tiên đi tới được (không nằm trong bàn / quầy khác). */
function stallStandSpot(ctx: SimContext, r: { x1: number; y1: number; x2: number; y2: number }): Point {
  const cx = (r.x1 + r.x2) / 2;
  const cy = (r.y1 + r.y2) / 2;
  const room = roomOf(ctx);
  for (const gap of [26, 45, 70]) {
    const cands: Point[] = [
      { x: cx, y: r.y2 + gap },
      { x: r.x1 - gap, y: cy },
      { x: r.x2 + gap, y: cy },
      { x: r.x1 - gap, y: r.y2 + gap },
      { x: r.x2 + gap, y: r.y2 + gap },
      { x: cx, y: r.y1 - gap },
    ];
    for (const p of cands) if (p.x > 10 && p.x < room.width - 10 && p.y > 10 && p.y < room.height - 10 && walkable(ctx, p, 4)) return p;
  }
  return nearWalkable(ctx, { x: cx, y: r.y2 + 26 });
}

function targetOf(ctx: SimContext, task: WaiterTask, w: WaiterState): Point | null {
  const r = ctx.state.restaurant;
  if (task.kind === 'pickup') return passSpot(ctx);
  if (task.kind === 'handoff') {
    // Chưa cầm món (nhân viên thuê nhận việc từ quầy line): ra quầy line lấy trước, rồi tới quầy cashier
    if (!task.orderIds.every((id) => w.carrying.includes(id))) return passSpot(ctx);
    return roomOf(ctx).cashier?.stand ?? null;
  }
  if (task.kind === 'umbrella') {
    // Dựng dù: lấy ở chỗ cất rồi đẩy tới bàn; thu dù: tới bàn gấp lại rồi đẩy về chỗ cất
    const atTable = task.open === !!task.got;
    if (!atTable) return nearWalkable(ctx, umbrellaStash(ctx));
    const unit = stallOfUmbrellaId(task.tableId);
    if (unit) {
      // Quầy bếp / quầy line: bồi bàn đứng phía trước quầy
      const r = stallRectOf(ctx, unit);
      return r ? stallStandSpot(ctx, r) : null;
    }
    const t = tableById(ctx, task.tableId);
    return t ? serviceSpot(t, tablePos(ctx, t), [0]) : null;
  }
  if (task.kind === 'clean') {
    if (task.got) return nearWalkable(ctx, umbrellaStash(ctx)); // đang bưng chén dĩa dơ tới đống chén cần rửa
    const t = tableById(ctx, task.tableId);
    return t && r.dirty[t.id]?.length ? serviceSpot(t, tablePos(ctx, t), r.dirty[t.id]) : null;
  }
  if (task.kind === 'mop') {
    const s = r.stains.find((x) => x.id === task.stainId);
    return s ? { x: s.x + 22, y: s.y } : null;
  }
  const party = r.parties.find((p) => p.id === task.partyId);
  if (!party) return null;
  if (task.kind === 'deliver' && !task.orderIds.every((id) => w.carrying.includes(id))) return passSpot(ctx);
  return partySpot(ctx, party);
}

/** Người phục vụ `w` tới nơi: làm việc đầu hàng. Trả true nếu xong việc đó (bỏ khỏi hàng). */
function act(ctx: SimContext, task: WaiterTask, w: WaiterState): boolean {
  const { state, bus } = ctx;
  const r = state.restaurant;
  if (task.kind === 'umbrella') {
    const u = umbrellasOf(r);
    if (!task.got) {
      // Dựng: nhận dù ở chỗ cất · thu: gấp dù lại ở bàn (dù không còn che bàn nữa)
      task.got = true;
      if (!task.open) u.open = u.open.filter((id) => id !== task.tableId);
      return false;
    }
    if (task.open && !u.open.includes(task.tableId)) u.open.push(task.tableId);
    bus.emit('waiter/done', { kind: 'umbrella', partyId: null });
    return true;
  }
  if (task.kind === 'clean') {
    if (!task.got) {
      // Tới bàn: gom chén dĩa dơ (bàn sạch ngay, khách ngồi đó được mang menu); có đống chén cần rửa thì bưng tới đó
      clearDirty(ctx, task.tableId);
      if (clutterRectOf(ctx)) {
        task.got = true;
        return false;
      }
    }
    bus.emit('waiter/done', { kind: 'clean', partyId: null });
    return true;
  }
  if (task.kind === 'mop') {
    r.stains = r.stains.filter((s) => s.id !== task.stainId);
    bus.emit('waiter/done', { kind: 'mop', partyId: null });
    return true;
  }
  if (task.kind === 'pickup') {
    // Tới quầy: lấy món ra quầy sớm nhất cho đủ tay
    const room = ctx.content.balance.service.carryMax - w.carrying.length;
    for (const o of passQueue(ctx).slice(0, Math.max(0, room))) {
      o.status = 'carrying';
      w.carrying.push(o.id);
    }
    bus.emit('waiter/done', { kind: 'pickup', partyId: null });
    return true;
  }
  if (task.kind === 'handoff') {
    const orders = task.orderIds.map((id) => r.orders.find((o) => o.id === id)).filter((o): o is Order => !!o);
    if (!orders.length) return true;
    if (!orders.every((o) => w.carrying.includes(o.id))) {
      // Tới quầy line: xếp các món còn ở quầy lên tay rồi đi tiếp tới quầy cashier
      for (const o of orders) {
        if (o.status !== 'ready' || w.carrying.includes(o.id)) continue;
        o.status = 'carrying';
        w.carrying.push(o.id);
      }
      task.orderIds = orders.filter((o) => w.carrying.includes(o.id)).map((o) => o.id);
      bus.emit('waiter/done', { kind: 'pickup', partyId: null });
      return !task.orderIds.length;
    }
    // Tới quầy cashier: đặt món vào túi; đủ món của đơn thì đóng gói chờ shipper
    for (const o of orders) {
      o.status = 'served';
      bus.emit('order/served', { orderId: o.id, recipeId: o.recipeId });
    }
    w.carrying = w.carrying.filter((id) => !task.orderIds.includes(id));
    for (const id of new Set(orders.map((o) => o.takeoutId!))) checkPacked(ctx, id);
    bus.emit('waiter/done', { kind: 'handoff', partyId: null });
    return true;
  }
  const party = r.parties.find((p) => p.id === task.partyId);
  if (!party) return true;
  if (task.kind === 'menu') {
    if (party.phase === 'seated') startBrowsing(ctx, party);
    bus.emit('waiter/done', { kind: 'menu', partyId: party.id });
    return true;
  }
  if (task.kind === 'takeOrder') {
    if (party.phase === 'readyToOrder') placeOrders(ctx, party);
    bus.emit('waiter/done', { kind: 'takeOrder', partyId: party.id });
    return true;
  }
  const orders = task.orderIds.map((id) => r.orders.find((o) => o.id === id)).filter((o): o is Order => !!o);
  if (!orders.length) return true;
  if (!orders.every((o) => w.carrying.includes(o.id))) {
    // Tới quầy: xếp cả khay lên tay rồi đi tiếp tới bàn
    for (const o of orders) {
      if (o.status !== 'ready' || w.carrying.includes(o.id)) continue;
      o.status = 'carrying';
      w.carrying.push(o.id);
    }
    task.orderIds = orders.filter((o) => w.carrying.includes(o.id)).map((o) => o.id);
    bus.emit('waiter/done', { kind: 'pickup', partyId: party.id });
    return !task.orderIds.length;
  }
  for (const o of orders) {
    o.status = 'served';
    bus.emit('order/served', { orderId: o.id, recipeId: o.recipeId });
  }
  w.carrying = w.carrying.filter((id) => !task.orderIds.includes(id));
  bus.emit('waiter/done', { kind: 'deliver', partyId: party.id });
  return true;
}

/** Đổi chủ hai đơn cùng món: món đã nấu xong `a` sang nhóm của `b`, đơn `b` (chưa xong) về nhóm cũ của `a`. */
function swapOwners(ctx: SimContext, a: Order, b: Order): void {
  const parties = ctx.state.restaurant.parties;
  const pa = parties.find((p) => p.id === a.partyId);
  const pb = parties.find((p) => p.id === b.partyId);
  [a.partyId, b.partyId] = [b.partyId, a.partyId];
  if (pa) pa.orderIds = pa.orderIds.map((id) => (id === a.id ? b.id : id));
  if (pb) pb.orderIds = pb.orderIds.map((id) => (id === b.id ? a.id : id));
  // Món ruột đi theo người gọi
  [a.fav, b.fav] = [b.fav, a.fav];
}

/**
 * Dọn món mồ côi: đơn mà nhóm khách đã không còn trong quán (giận bỏ về, save cũ, đổi chủ món…) thì bỏ đi, và món nào
 * trên tay bồi bàn / nhân viên không còn đơn thì đổ luôn - nếu không người phục vụ cầm mãi, không giao được cho ai.
 * Việc "giao" chỉ còn món đã mất thì cũng bỏ.
 */
function dropOrphans(ctx: SimContext): void {
  const r = ctx.state.restaurant;
  // Chỉ dọn món đã nấu xong (ở quầy / trên tay): món mồ côi ở quầy mà để lại thì bồi bàn lấy lên lại rồi kẹt tiếp
  const cooking = new Set(ctx.state.takeout.orders.filter((t) => t.status === 'cooking').map((t) => t.id));
  const orphan = (o: Order) =>
    (o.status === 'ready' || o.status === 'carrying') && (o.takeoutId != null ? !cooking.has(o.takeoutId) : !r.parties.some((p) => p.id === o.partyId));
  if (r.orders.some(orphan)) {
    const gone = new Set(r.orders.filter(orphan).map((o) => o.id));
    r.orders = r.orders.filter((o) => !gone.has(o.id));
    for (const s of r.staff) if (s.orderId != null && gone.has(s.orderId)) s.orderId = null;
  }
  for (const w of [r.waiter, ...r.helpers]) {
    if (w.carrying.some((id) => !r.orders.some((o) => o.id === id))) w.carrying = w.carrying.filter((id) => r.orders.some((o) => o.id === id));
    for (const t of w.tasks) if (t.kind === 'deliver' || t.kind === 'handoff') t.orderIds = t.orderIds.filter((id) => r.orders.some((o) => o.id === id));
    if (w.tasks.some((t) => (t.kind === 'deliver' || t.kind === 'handoff') && !t.orderIds.length)) w.tasks = w.tasks.filter((t) => (t.kind !== 'deliver' && t.kind !== 'handoff') || t.orderIds.length);
  }
}

/** Món đang chờ ở quầy line chưa ai nhận, xếp theo lúc ra quầy (sớm trước). */
export function passQueue(ctx: SimContext): Order[] {
  if (stallRainedOut(ctx, 'line')) return []; // quầy line dầm mưa: món không lấy ra được
  return readyOrders(ctx).sort((a, b) => (a.readyAt ?? 0) - (b.readyAt ?? 0) || a.id - b.id);
}

/** Hết ca: sàn có thêm vết bẩn ở khu ăn uống, vết cũ chưa lau thì bẩn thêm một bậc. */
export function addStains(ctx: SimContext): void {
  const { state, content } = ctx;
  const s = content.balance.stains;
  const r = state.restaurant;
  for (const old of r.stains) old.level = Math.min(s.maxLevel, old.level + 1);
  const d = roomOf(ctx).dining;
  for (let i = 0; i < s.perShift && r.stains.length < s.max; i++) {
    r.stains.push({ id: state.nextId++, x: randInt(state.rng, d.x1 + 30, d.x2 - 30), y: randInt(state.rng, d.y1 + 20, d.y2 - 20), level: 1 });
  }
}

export const serviceSystem: System = {
  id: 'service',
  update(ctx, dt) {
    dropOrphans(ctx);
    if (ctx.state.crew.restaurantAway) return; // cả đội đang ở chợ
    for (const w of workers(ctx)) if (!w.fainted) stepWorker(ctx, w, dt);
  },
  commands: {
    'service/menu'(ctx, cmd) {
      const blocked = waiterBlocked(ctx);
      if (blocked) return fail(blocked);
      const party = ctx.state.restaurant.parties.find((p) => p.id === cmd.partyId);
      if (!party || party.phase !== 'seated') return fail('Bàn này chưa cần menu.');
      if ((party.walking ?? 0) > 0) return fail('Khách đang đi vào chỗ, chờ khách ngồi xuống đã.');
      if (party.dirty) return fail('Bàn còn chén dĩa dơ - dọn bàn trước rồi mới mang menu được.');
      if (party.called) return fail('Đang mang menu tới bàn này rồi.');
      party.called = true;
      ctx.state.restaurant.waiter.tasks.push({ kind: 'menu', partyId: party.id });
      return ok();
    },
    'service/takeOrder'(ctx, cmd) {
      const blocked = waiterBlocked(ctx);
      if (blocked) return fail(blocked);
      const party = ctx.state.restaurant.parties.find((p) => p.id === cmd.partyId);
      if (!party || party.phase !== 'readyToOrder') return fail('Khách chưa chọn xong món.');
      if ((party.walking ?? 0) > 0) return fail('Khách đang đi tới chỗ đứng, chờ khách tới nơi đã.');
      if (party.called) return fail('Đang tới ghi món cho bàn này rồi.');
      if (party.want && !hasAll(ctx, ctx.content.recipes.get(party.want).ingredients)) return fail(`Khách muốn ${ctx.content.recipes.get(party.want).name} nhưng quán đang thiếu nguyên liệu - ra Chợ mua trước đã.`);
      party.called = true;
      ctx.state.restaurant.waiter.tasks.push({ kind: 'takeOrder', partyId: party.id });
      return ok();
    },
    'service/pickup'(ctx) {
      const blocked = waiterBlocked(ctx);
      if (blocked) return fail(blocked);
      const w = ctx.state.restaurant.waiter;
      const max = ctx.content.balance.service.carryMax;
      if (w.tasks.some((t) => t.kind === 'pickup')) return fail('Đang ra quầy lấy món rồi.');
      if (w.carrying.length >= max) return fail(`Đang cầm ${max} món rồi - bấm bàn cùng màu để giao.`);
      if (stallRainedOut(ctx, 'line')) return fail('Quầy line đang dầm mưa - dựng dù che quầy line trước (bảng ⛱️ Dù che mưa).');
      if (!passQueue(ctx).length) return fail('Quầy line chưa có món nào nấu xong.');
      w.tasks.push({ kind: 'pickup' });
      return ok();
    },
    'service/serve'(ctx, cmd) {
      const blocked = waiterBlocked(ctx);
      if (blocked) return fail(blocked);
      const r = ctx.state.restaurant;
      const w = r.waiter;
      const party = r.parties.find((p) => p.id === cmd.partyId);
      if (!party || party.phase !== 'waitingFood') return fail('Bàn này không chờ món.');
      // Món đang cầm chưa hứa giao cho bàn nào
      const promised = new Set(w.tasks.flatMap((t) => (t.kind === 'deliver' ? t.orderIds : [])));
      const free = w.carrying.map((id) => r.orders.find((o) => o.id === id)).filter((o): o is Order => !!o && !promised.has(o.id));
      if (!free.length) return fail(w.tasks.some((t) => t.kind === 'pickup') ? 'Đợi lấy món ở quầy xong đã.' : 'Chưa cầm món nào - bấm quầy line để lấy món.');
      // Chỉ giao đúng món mang màu bàn này (món của bàn khác dù cùng loại cũng không đổi chủ)
      const mine = free.filter((o) => o.partyId === party.id);
      if (!mine.length) return fail('Món đang cầm không phải của bàn này - giao cho bàn có bong bóng cùng màu nhé.');
      w.tasks.push({ kind: 'deliver', orderIds: mine.map((o) => o.id), partyId: party.id });
      return ok();
    },
    'service/deliver'(ctx, cmd) {
      const blocked = waiterBlocked(ctx);
      if (blocked) return fail(blocked);
      const r = ctx.state.restaurant;
      if (!cmd.orderIds.length) return fail('Chưa chọn món nào.');
      const party = r.parties.find((p) => p.id === cmd.partyId);
      if (!party || party.phase !== 'waitingFood') return fail('Bàn này không chờ món.');
      const orders: Order[] = [];
      for (const id of cmd.orderIds) {
        const order = r.orders.find((o) => o.id === id);
        if (!order || order.status !== 'ready') return fail('Món này chưa có ở quầy.');
        if (isReserved(ctx, order.id) || orders.includes(order)) return fail('Món này đang được bưng đi rồi.');
        orders.push(order);
      }
      // Mỗi món phải ứng với một món bàn này còn chờ (cùng món của bàn khác thì đổi chủ cho nhau)
      // Món vốn của bàn này giữ nguyên; món của bàn khác thì ghép với một món cùng loại bàn này còn chờ
      const picked = orders.filter((o) => o.partyId === party.id).map((o) => o.id);
      const swaps: [Order, Order][] = [];
      for (const order of orders) {
        if (order.partyId === party.id) continue;
        const target = wantedOrder(ctx, party, order.recipeId, picked);
        if (!target) return fail(`Bàn này không gọi ${ctx.content.recipes.get(order.recipeId).name}.`);
        picked.push(target.id);
        swaps.push([order, target]);
      }
      for (const [order, target] of swaps) swapOwners(ctx, order, target);
      r.waiter.tasks.push({ kind: 'deliver', orderIds: orders.map((o) => o.id), partyId: party.id });
      return ok();
    },
    'service/handoff'(ctx) {
      const blocked = waiterBlocked(ctx);
      if (blocked) return fail(blocked);
      const r = ctx.state.restaurant;
      const w = r.waiter;
      if (!roomOf(ctx).cashier) return fail('Quán chưa có quầy cashier.');
      const promised = new Set(w.tasks.flatMap((t) => (t.kind === 'deliver' || t.kind === 'handoff' ? t.orderIds : [])));
      const mine = w.carrying.filter((id) => !promised.has(id) && r.orders.find((o) => o.id === id)?.takeoutId != null);
      if (!mine.length) {
        if (w.carrying.length) return fail('Món đang cầm là của khách trong quán - bấm bàn cùng màu để giao.');
        return fail(w.tasks.some((t) => t.kind === 'pickup') ? 'Đợi lấy món ở quầy xong đã.' : 'Chưa cầm món giao tận nơi nào - lấy món 🛍️ ở quầy line trước.');
      }
      w.tasks.push({ kind: 'handoff', orderIds: mine });
      return ok();
    },
    'service/clean'(ctx, cmd) {
      const blocked = waiterBlocked(ctx);
      if (blocked) return fail(blocked);
      const r = ctx.state.restaurant;
      if (!r.dirty[cmd.tableId]?.length) return fail('Bàn này sạch rồi.');
      if (taskTaken(ctx, (t) => t.kind === 'clean' && t.tableId === cmd.tableId)) return fail('Đang có người tới dọn bàn này rồi.');
      r.waiter.tasks.push({ kind: 'clean', tableId: cmd.tableId });
      return ok();
    },
    'umbrella/buy'(ctx) {
      const r = ctx.state.restaurant;
      if (!isOpenAir(ctx)) return fail('Quán có mái che rồi, không cần dù.');
      const u = umbrellasOf(r);
      if (u.owned >= maxUmbrellas(ctx)) return fail(stallEnabled(ctx) ? 'Xe ốc chỉ mua tối đa 4 cây dù.' : 'Mỗi bàn một cây dù là đủ rồi.');
      const price = ctx.content.balance.umbrella.price;
      if (!spend(ctx, price)) return fail(`Chưa đủ ${price} xu mua dù.`);
      u.owned++;
      return ok();
    },
    'umbrella/open'(ctx, cmd) {
      const blocked = waiterBlocked(ctx);
      if (blocked) return fail(blocked);
      const r = ctx.state.restaurant;
      const u = umbrellasOf(r);
      if (!isOpenAir(ctx)) return fail('Quán có mái che rồi, không cần dù.');
      if (!needsUmbrella(ctx)) return fail('Trời không mưa, cứ để dù cất gọn nhé.');
      if (!umbrellaSpot(ctx, cmd.tableId)) return fail('Không có chỗ này để dựng dù.');
      if (roofed(ctx, cmd.tableId)) return fail('Chỗ này nằm dưới mái sạp dù rồi, không cần dựng dù.');
      if (hasUmbrella(ctx, cmd.tableId) || taskTaken(ctx, (t) => t.kind === 'umbrella' && t.tableId === cmd.tableId)) return fail('Bàn này có dù rồi.');
      const queued = r.waiter.tasks.filter((t) => t.kind === 'umbrella' && t.open).length;
      if (u.open.length + queued >= u.owned) return fail(u.owned ? 'Dù đã đem ra hết rồi - mua thêm dù nếu cần.' : 'Quán chưa có cây dù nào - mua dù trước nhé (50 xu / cây).');
      r.waiter.tasks.push({ kind: 'umbrella', tableId: cmd.tableId, open: true });
      return ok();
    },
    'umbrella/close'(ctx, cmd) {
      const blocked = waiterBlocked(ctx);
      if (blocked) return fail(blocked);
      const r = ctx.state.restaurant;
      if (!hasUmbrella(ctx, cmd.tableId)) return fail('Bàn này chưa dựng dù.');
      if (needsUmbrella(ctx) && r.parties.some((p) => p.tableId === cmd.tableId)) return fail('Bàn đang có khách ngồi dưới dù.');
      if (needsUmbrella(ctx) && stallOfUmbrellaId(cmd.tableId)) return fail('Đang mưa, quầy cần dù che - đợi tạnh mưa rồi thu nhé.');
      if (taskTaken(ctx, (t) => t.kind === 'umbrella' && t.tableId === cmd.tableId)) return fail('Đang có người lo cây dù này rồi.');
      r.waiter.tasks.push({ kind: 'umbrella', tableId: cmd.tableId, open: false });
      return ok();
    },
    'service/mop'(ctx, cmd) {
      const blocked = waiterBlocked(ctx);
      if (blocked) return fail(blocked);
      const r = ctx.state.restaurant;
      if (!r.stains.some((s) => s.id === cmd.stainId)) return fail('Chỗ này sạch rồi.');
      if (taskTaken(ctx, (t) => t.kind === 'mop' && t.stainId === cmd.stainId)) return fail('Đang có người tới lau chỗ này rồi.');
      r.waiter.tasks.push({ kind: 'mop', stainId: cmd.stainId });
      return ok();
    },
  },
};

/** Một người phục vụ đi tới việc đầu hàng rồi làm; còn quãng đường thì làm luôn việc kế. */
function stepWorker(ctx: SimContext, w: WaiterState, dt: number): void {
  // Nhân viên thuê đi chậm hơn bồi bàn (người chơi kịp theo dõi, kịp tranh việc)
  const speed = ctx.content.balance.service.waiterSpeed * (w === ctx.state.restaurant.waiter ? 1 : ctx.content.balance.helpers.speedMul);
  let budget = speed * dt;
  // Một bước có thể đi tới nơi rồi làm luôn việc kế tiếp nếu còn quãng đường
  for (let guard = 0; guard < 16 && budget > 0; guard++) {
    const task = w.tasks[0];
    if (!task) return stepAside(ctx, w, budget); // rảnh: đứng yên tại chỗ vừa làm xong (lỡ đứng trong bàn thì bước ra)
    if (task.kind !== 'mop') delete w.work;
    const target = targetOf(ctx, task, w);
    if (!target) {
      w.tasks.shift();
      continue;
    }
    // Đi vòng qua bàn: tới từng điểm rẽ (pathing.ts), tới đúng chỗ mới làm việc
    const step = outsideStep(ctx, w, target) ?? nextWaypoint(ctx, w, target);
    const dx = step.x - w.x;
    const dy = step.y - w.y;
    const dist = Math.hypot(dx, dy);
    if (dist > budget) {
      w.x += (dx / dist) * budget;
      w.y += (dy / dist) * budget;
      return;
    }
    w.x = step.x;
    w.y = step.y;
    budget -= dist;
    if (step !== target) continue;
    // Lau sàn: đứng lau một lúc rồi mới xong
    if (task.kind === 'mop') {
      if (w.work == null) w.work = ctx.content.balance.service.mopTime;
      const used = Math.min(w.work, budget / speed);
      w.work -= used;
      budget -= used * speed;
      if (w.work > 1e-9) return;
      delete w.work;
    }
    // Xoá đúng việc vừa làm (không dùng shift): làm việc có thể khiến khách bỏ về và leave() đã lọc lại hàng việc,
    // shift() lúc đó sẽ xoá nhầm việc kế tiếp của bàn khác
    if (act(ctx, task, w)) {
      const i = w.tasks.indexOf(task);
      if (i >= 0) w.tasks.splice(i, 1);
      // Mang menu, dọn bàn không tốn sức; ghi món, bưng, lau sàn, dựng / thu dù mỗi việc tốn 1
      if (task.kind !== 'clean' && task.kind !== 'menu' && spendEnergy(ctx, w)) return;
    }
  }
}

/** Người phục vụ làm xong một việc thì mất năng lượng; cạn thì xỉu (bỏ hết việc). Trả true nếu vừa xỉu. */
function spendEnergy(ctx: SimContext, w: WaiterState): boolean {
  const who = w === ctx.state.restaurant.waiter ? 'waiter' : (w as HelperState).id;
  if (!tire(ctx, who, w, ctx.content.balance.crew.waiterPerTask)) return false;
  dropWork(ctx, w);
  return true;
}

/** Bồi bàn (người chơi) chưa nhận việc được: cả đội đang ở chợ, hoặc đang xỉu. */
export function waiterBlocked(ctx: SimContext): string | null {
  const away = awayReason(ctx, 'restaurant');
  if (away) return away;
  if (ctx.state.restaurant.waiter.fainted) return '😵 Bồi bàn kiệt sức rồi - bồi dưỡng ở bảng Nhân viên.';
  return null;
}

/**
 * "Bồi bàn tự động": các lệnh một người chơi chăm chỉ sẽ bấm lúc này (mang menu, ghi món, bưng đủ món cho bàn, dọn bàn dơ).
 * Dùng cho test và script cân bằng; về sau có thể dùng cho nhân viên phục vụ thuê thêm.
 */
export function autoServeCommands(ctx: SimContext): Command[] {
  const commands: Command[] = [];
  const r = ctx.state.restaurant;
  for (const p of r.parties) {
    const need = needOf(p);
    if (need === 'menu') commands.push({ type: 'service/menu', partyId: p.id });
    else if (need === 'order') commands.push({ type: 'service/takeOrder', partyId: p.id });
  }
  // Bưng theo bàn: món nào đã ra quầy của bàn nào thì giao luôn (khay có thể chưa đủ bộ)
  const byParty = new Map<number, number[]>();
  for (const o of readyOrders(ctx)) if (o.takeoutId == null) byParty.set(o.partyId, [...(byParty.get(o.partyId) ?? []), o.id]);
  for (const [partyId, orderIds] of byParty) commands.push({ type: 'service/deliver', orderIds, partyId });
  for (const id of Object.keys(r.dirty)) if (!taskTaken(ctx, (t) => t.kind === 'clean' && t.tableId === id)) commands.push({ type: 'service/clean', tableId: id });
  return commands;
}

/** Điểm (x, y) nằm trong chỗ của bàn nào (mặt bàn + ghế) - vd người chơi vừa kéo bàn đè lên chỗ nhân viên đang đứng. */
function insideTable(ctx: SimContext, x: number, y: number): boolean {
  return activeTables(ctx).some((t) => {
    const r = footprint(t, tablePos(ctx, t));
    return x > r.x1 && x < r.x2 && y > r.y1 && y < r.y2;
  });
}

/** Người đang rảnh mà đứng trong bàn: đi ra chỗ trống gần nhất (dò vòng quanh, mỗi vòng xa thêm 10). */
function stepAside(ctx: SimContext, w: WaiterState, budget: number): void {
  // Quản lý (người chơi, khi có từ 2 nhân viên): rảnh thì ra bệ menu trước cửa đứng chào khách
  if (w === ctx.state.restaurant.waiter && ctx.state.restaurant.helpers.length >= 2) {
    const spot = greetSpot(ctx);
    if (Math.hypot(spot.x - w.x, spot.y - w.y) > 2) {
      const step = outsideStep(ctx, w, spot) ?? nextWaypoint(ctx, w, spot);
      const d = Math.hypot(step.x - w.x, step.y - w.y);
      const k = Math.min(1, budget / Math.max(d, 1e-6));
      w.x += (step.x - w.x) * k;
      w.y += (step.y - w.y) * k;
    }
    return;
  }
  // Nhân viên có khu: rảnh thì quay về đứng giữa khu chờ khách
  const zone = (w as { zone?: Point | null }).zone;
  if (zone && Math.hypot(zone.x - w.x, zone.y - w.y) > 8 && !insideTable(ctx, zone.x, zone.y)) {
    const step = nextWaypoint(ctx, w, zone);
    const d = Math.hypot(step.x - w.x, step.y - w.y);
    const k = Math.min(1, budget / Math.max(d, 1e-6));
    w.x += (step.x - w.x) * k;
    w.y += (step.y - w.y) * k;
    return;
  }
  // Nhân viên thuê chưa có khu: rảnh thì về chỗ đứng chờ riêng, rải đều dọc phòng ăn (không túm tụm một chỗ)
  const helpers = ctx.state.restaurant.helpers;
  const hi = helpers.indexOf(w as HelperState);
  if (hi >= 0 && !zone) {
    const spot = standbySpot(ctx, hi, helpers.length);
    if (Math.hypot(spot.x - w.x, spot.y - w.y) > 3) {
      const step = nextWaypoint(ctx, w, spot);
      const d = Math.hypot(step.x - w.x, step.y - w.y);
      const k = Math.min(1, budget / Math.max(d, 1e-6));
      w.x += (step.x - w.x) * k;
      w.y += (step.y - w.y) * k;
      return;
    }
  }
  if (!insideTable(ctx, w.x, w.y)) return;
  for (let d = 10; d <= 200; d += 10) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const x = w.x + Math.cos(a) * d;
      const y = w.y + Math.sin(a) * d;
      if (insideTable(ctx, x, y)) continue;
      const dist = Math.hypot(x - w.x, y - w.y);
      const k = Math.min(1, budget / dist);
      w.x += (x - w.x) * k;
      w.y += (y - w.y) * k;
      return;
    }
  }
}

/** Bệ menu trước cửa quán (toạ độ quán): lệch sang phải cửa, ngoài vỉa hè. */
export function menuStandSpot(ctx: SimContext): Point {
  const room = roomOf(ctx);
  return { x: room.width / 2 + 120, y: room.height + 40 };
}

/** Chỗ quản lý đứng chào khách: cạnh bệ menu, phía cửa. */
export function greetSpot(ctx: SimContext): Point {
  const room = roomOf(ctx);
  return { x: room.width / 2 + 78, y: room.height + 42 };
}

/**
 * Đi ra / vào cửa quán: lối tìm đường (pathing) chỉ biết trong quán, nên đang ở ngoài mà cần vào thì đi thẳng tới
 * ngay trong cửa; đang trong quán mà cần ra thì đi tới ngay trong cửa (bằng pathing) rồi mới bước thẳng ra.
 */
function outsideStep(ctx: SimContext, w: Point, target: Point): Point | null {
  // Quán vỉa hè (Quán Ốc, giai đoạn xe đẩy): không có tường / cửa, đi thẳng theo pathing
  if (siteCuisine(ctx.state) === 'oc') return null;
  const room = roomOf(ctx);
  const inDoor = { x: room.width / 2, y: room.height - 22 };
  const out = (p: Point) => p.y > room.height - 4;
  if (out(w) && !out(target)) return inDoor;
  // Đã tới khoảng cửa (ngang cửa, sát mép trước) thì bước thẳng ra - không thì vừa rời điểm cửa 1 bước lại bị kéo về,
  // người đứng xoay qua lại mãi ở cửa
  // Bước thẳng ra theo phương dọc (chưa rẽ ngang): rẽ chéo ngay thì lệch khỏi vùng cửa khi còn trong quán, lại bị kéo về cửa -
  // người đứng xoay qua lại mãi
  const atDoor = Math.abs(w.x - inDoor.x) < 30 && w.y >= inDoor.y - 1;
  if (!out(w) && out(target)) return atDoor || Math.hypot(w.x - inDoor.x, w.y - inDoor.y) <= 1 ? { x: w.x, y: room.height } : nextWaypoint(ctx, w, inDoor);
  return out(w) && out(target) ? target : null;
}

/**
 * Chỗ đứng chờ của nhân viên thuê thứ `i` (trên tổng `n` người) khi chưa có khu: rải đều theo bề ngang phòng ăn,
 * so le hai hàng (gần cửa / giữa quán); trúng bàn thì dời ra chỗ trống gần nhất.
 */
export function standbySpot(ctx: SimContext, i: number, n: number): Point {
  const d = roomOf(ctx).dining;
  const x = d.x1 + ((i + 1) * (d.x2 - d.x1)) / (n + 1);
  const y = i % 2 ? d.y2 - 55 : d.y1 + (d.y2 - d.y1) * 0.55;
  if (!insideTable(ctx, x, y)) return { x, y };
  for (let r = 15; r <= 150; r += 15)
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const p = { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r };
      if (!insideTable(ctx, p.x, p.y)) return p;
    }
  return { x, y };
}
