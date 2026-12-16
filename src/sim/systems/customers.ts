import { bumpQuest } from './quests';
import { criticDone } from './events';
import { festivalOf, seasonalPrice } from '../calendar';
import { tutorialHoldsGuests, tutorialLunch } from './tutorial';
import { rand, randInt, randRange, weightedIndex } from '../../core/rng';
import { addReputation, addXp, earn, hasAll, lampFactor, lampRepFactor, modifier, removeAll } from '../helpers';
import { activeTables, occupiedSeats, roomOf, tableById, tablePos, takeawayStands } from '../layout';
import { canAcceptGuests, hasUmbrella, needsUmbrella, roofed } from './umbrellas';
import type { Party } from '../state';
import { favoriteOf, pickRegular, regularPaid, regularTipBonus } from './regulars';

export { activeTables, occupiedSeats };
import type { LeaveReason, SimContext, System } from '../types';

/** Số kiểu ngoại hình khách mà scene biết vẽ. */
export const LOOK_COUNT = 8;

/** Bốn bậc tâm trạng khi chờ món: 0 vui vẻ, 1 bình thường, 2 chán nản, 3 tức giận. */
export type Mood = 0 | 1 | 2 | 3;

/** Tâm trạng hiện tại của nhóm (chỉ tụt khi món đã ra quầy mà người chơi chưa mang tới). */
export function moodOf(_ctx: SimContext, party: Party): Mood {
  // Theo thanh kiên nhẫn: xanh (trên 50%) vui / bình thường, vàng (25–50%) sốt ruột, đỏ (dưới 25%) tức giận
  const f = party.patienceMax > 0 ? party.patience / party.patienceMax : 1;
  return f > 0.75 ? 0 : f > 0.5 ? 1 : f > 0.25 ? 2 : 3;
}

/** Tổng kiên nhẫn của một lượt ăn (một thanh chạy liền: chờ menu + chờ ghi món + chờ bưng món; mua mang về không có menu). */
export function patiencePool(ctx: SimContext, size: number, takeaway = false): number {
  const b = ctx.content.balance;
  return ((takeaway ? 0 : b.service.menuPatience) + b.service.orderPatience + b.service.servePatience + b.foodPatiencePerGuest * size) * modifier(ctx, 'patience');
}

/** Quán dơ (bàn còn chén dĩa, vết bẩn trên sàn) thì thanh kiên nhẫn của khách tụt nhanh hơn: 1 = sạch. */
export function messRate(ctx: SimContext): number {
  const r = ctx.state.restaurant;
  const c = ctx.content.balance.service.cleanliness;
  const dirtyTables = Object.values(r.dirty).filter((seats) => seats.length).length;
  const stainLevels = r.stains.reduce((a, s) => a + s.level, 0);
  return 1 + Math.min(c.maxExtra, c.perDirtyTable * dirtyTables + c.perStainLevel * stainLevels);
}

/** Dọn xong bàn: hết chén dĩa dơ, khách đang ngồi ở đó không còn đòi dọn nữa. */
export function clearDirty(ctx: SimContext, tableId: string): void {
  delete ctx.state.restaurant.dirty[tableId];
  for (const p of ctx.state.restaurant.parties) if (p.tableId === tableId) p.dirty = false;
}

/**
 * Vòng đời khách: tới -> xếp hàng -> ngồi bàn (chờ menu) -> xem menu -> chờ ghi món -> chờ món -> ăn -> trả tiền.
 * Mang menu, ghi món, bưng món là việc của bồi bàn (người chơi) - xem systems/service.ts.
 */
export const customerSystem: System = {
  id: 'customers',
  init: rollTraffic,
  onDayStart: rollTraffic,
  update(ctx, dt) {
    const { state, content } = ctx;
    const b = content.balance;
    const r = state.restaurant;

    // Quá giờ khách phải về (12:30 / 22:00): khách đang ăn trả tiền luôn, còn lại mời về (không trừ uy tín)
    if (r.parties.length && !inSeating(ctx)) {
      for (const p of [...r.parties]) {
        if (p.phase === 'eating') pay(ctx, p);
        else leave(ctx, p, 'closed');
      }
    }

    if (state.clock.phase === 'open' && !acceptingGuests(ctx)) {
      // Ngoài giờ nhận khách (nghỉ trưa, sau giờ chót): mở ca lại là có khách ngay, không phải chờ hết lượt cũ
      r.spawnTimer = b.firstGuest;
    } else if (state.clock.phase === 'open' && !tutorialHoldsGuests(ctx)) {
      r.spawnTimer -= dt;
      if (r.spawnTimer <= 0) {
        r.spawnTimer = nextSpawnDelay(ctx);
        // Trời mưa ở quán lề đường: chưa dựng dù bàn nào thì không khách nào ghé
        if (canAcceptGuests(ctx) && r.parties.filter((p) => p.phase === 'queue').length < b.maxQueue) spawnParty(ctx, { takeaway: takeawayRoll(ctx) });
      }
    }

    updatePeeker(ctx, dt);

    // Duyệt bản sao vì party có thể bị xoá trong lúc duyệt. Thứ tự mảng = thứ tự tới => xếp bàn FIFO.
    for (const p of [...r.parties]) {
      switch (p.phase) {
        case 'queue': {
          // Còn đang đi bộ tới / gửi xe ngoài bãi: chưa vào quán
          if ((p.walking ?? 0) > 0) {
            p.walking = Math.max(0, p.walking! - dt);
            break;
          }
          // Hết ca (đóng cửa) mà khách vẫn còn chờ ngoài cửa: mời về luôn, không xếp bàn nữa (kẻo vào ngồi rồi bị mời về)
          if (!inShift(ctx)) {
            leave(ctx, p, 'closed');
            break;
          }
          const spot = findSeats(ctx, p.size);
          if (spot) {
            p.tableId = spot.tableId;
            p.seats = spot.seats;
            p.phase = 'seated';
            p.called = false;
            p.patience = p.patienceMax = patiencePool(ctx, p.size);
            // Khách vào ngồi luôn dù bàn chưa dọn: đòi dọn bàn, dọn xong mới được mang menu
            p.dirty = spot.seats.some((s) => (r.dirty[spot.tableId] ?? []).includes(s));
            // Từ cửa đi vào ghế mất một lúc: tới chỗ ngồi rồi mới cần menu (nhân viên không chạy tới trước khách)
            p.walking = walkToSeat(ctx, spot.tableId);
            ctx.bus.emit('party/seated', { partyId: p.id, tableId: spot.tableId });
            if (!p.walking) ctx.bus.emit('party/needs', { partyId: p.id, need: 'menu' });
          } else {
            p.patience -= dt;
            if (p.patience <= 0) leave(ctx, p, 'queueTimeout');
          }
          break;
        }
        case 'seated':
        case 'readyToOrder':
          // Đang đi vào chỗ: chưa tính kiên nhẫn; ngồi xuống rồi mới gọi menu
          if ((p.walking ?? 0) > 0) {
            p.walking = Math.max(0, p.walking! - dt);
            if (!p.walking) ctx.bus.emit('party/needs', { partyId: p.id, need: p.takeaway ? 'order' : 'menu' });
            if (inShift(ctx)) break;
          }
          // Đóng cửa mà khách chưa gọi món: mời khách về (không trừ uy tín) để cả đội nghỉ
          if (!inShift(ctx)) {
            leave(ctx, p, 'closed');
            break;
          }
          // Bồi bàn đang tới thì khách chờ được, không mất kiên nhẫn
          if (!p.called) {
            p.patience -= dt * messRate(ctx);
            if (p.patience <= 0) leave(ctx, p, 'serviceTimeout');
          }
          break;
        case 'browsing':
          p.timer -= dt;
          if (p.timer <= 0) {
            p.phase = 'readyToOrder';
            p.called = false;
            ctx.bus.emit('party/needs', { partyId: p.id, need: 'order' });
          }
          break;
        case 'waitingFood': {
          const mine = r.orders.filter((o) => o.partyId === p.id);
          if (mine.length && mine.every((o) => o.status === 'served')) {
            p.phase = 'eating';
            // Khách mua mang về nhận túi rồi đi luôn (không ngồi ăn)
            p.timer = p.takeaway ? b.takeaway.pack : eatMinutes(ctx, p.size);
            break;
          }
          // Thanh kiên nhẫn tụt đủ khi có món đã ra quầy mà chưa mang tới (việc của người chơi); bếp còn đang nấu thì tụt chậm
          const waitingOnWaiter = mine.some((o) => o.status === 'ready' || o.status === 'carrying');
          p.patience -= dt * messRate(ctx) * (waitingOnWaiter ? 1 : b.service.kitchenDrain);
          if (p.patience <= 0) leave(ctx, p, 'foodTimeout');
          break;
        }
        case 'eating':
          p.timer -= dt;
          if (p.timer <= 0) pay(ctx, p);
          break;
      }
    }
  },
};

/** Còn nhận khách mới không (trong ca và chưa tới giờ ngưng nhận khách lastCall). */
export function acceptingGuests(ctx: SimContext, minute = ctx.state.clock.minute): boolean {
  return ctx.content.balance.shifts.some((s) => minute >= s.from && minute < s.lastCall);
}

/** Còn cho khách ngồi không (từ đầu ca tới giờ khách phải về `kickOut`; ngày hướng dẫn ca sáng về lúc 12:00). */
export function inSeating(ctx: SimContext, minute = ctx.state.clock.minute): boolean {
  return ctx.content.balance.shifts.some((s, i) => minute >= s.from && minute < (i === 0 && tutorialLunch(ctx) ? s.to : s.kickOut));
}

/** Thời gian ngồi ăn của nhóm `size` người (ngẫu nhiên trong khoảng `balance.eatTime`). */
function eatMinutes(ctx: SimContext, size: number): number {
  const table = ctx.content.balance.eatTime;
  const [lo, hi] = table[Math.max(0, Math.min(table.length - 1, size - 1))];
  return randRange(ctx.state.rng, lo, hi);
}

/** Lưu lượng khách mỗi sáng: ngày thường / ngày lễ (ngày hướng dẫn giữ 1). */
export function rollTraffic(ctx: SimContext): void {
  const { state, content } = ctx;
  const t = content.balance.traffic;
  const [lo, hi] = festivalOf(state.clock.day) ? t.festival : t.normal;
  state.traffic = state.tutorial ? 1 : Math.round(randRange(state.rng, lo, hi) * 100) / 100;
}

/** Đang trong một ca mở cửa (balance.shifts) không. */
export function inShift(ctx: SimContext, minute = ctx.state.clock.minute): boolean {
  return ctx.content.balance.shifts.some((s) => minute >= s.from && minute < s.to);
}

/** Tìm chỗ cho nhóm `size` người: ưu tiên bàn ít ghế thừa nhất; bàn còn chén dĩa dơ vẫn xếp khách (khách đòi dọn bàn, nên dọn kịp). */
export function findSeats(ctx: SimContext, size: number): { tableId: string; seats: number[] } | null {
  let best: { tableId: string; seats: number[]; waste: number } | null = null;
  const rainy = needsUmbrella(ctx);
  for (const t of activeTables(ctx)) {
    if (size > (t.maxParty ?? (t.shared ? 1 : t.seats))) continue;
    if (rainy && !hasUmbrella(ctx, t.id) && !roofed(ctx, t.id)) continue; // trời mưa: chỉ ngồi bàn có dù
    const taken = occupiedSeats(ctx, t.id);
    if (!t.shared && taken.length > 0) continue;
    const free = Array.from({ length: t.seats }, (_, i) => i).filter((i) => !taken.includes(i));
    if (free.length < size) continue;
    const waste = t.shared ? 0 : t.seats - size;
    if (!best || waste < best.waste) best = { tableId: t.id, seats: free.slice(0, size), waste };
  }
  return best && { tableId: best.tableId, seats: best.seats };
}

/**
 * Khách mới tới có là người mua mang về không (hạng lề đường, còn chỗ đứng): xác suất `balance.takeaway.chance`.
 * Chỉ tung xúc xắc khi có chỗ đứng để ván không đổi kết quả ở các quán khác.
 */
function takeawayRoll(ctx: SimContext): boolean {
  if (!freeStand(ctx)) return false;
  return rand(ctx.state.rng) < ctx.content.balance.takeaway.chance;
}

/** Chỗ đứng mua mang về còn trống (chưa khách nào đứng). */
function freeStand(ctx: SimContext): string | null {
  const used = new Set(ctx.state.restaurant.parties.map((p) => p.tableId));
  return takeawayStands(ctx).find((t) => !used.has(t.id))?.id ?? null;
}

function nextSpawnDelay(ctx: SimContext): number {
  const { state, content } = ctx;
  const b = content.balance;
  const repFactor = b.reputation.trafficPerStar ** (state.reputation - 1);
  const rush = b.rushHours.find((h) => state.clock.minute >= h.from && state.clock.minute < h.to)?.factor ?? 1;
  const delay = (b.spawnInterval * randRange(state.rng, 0.6, 1.4)) / (repFactor * rush * state.traffic * modifier(ctx, 'spawnRate') * lampFactor(ctx));
  // Ngày vắng (uy tín thấp, mưa, lưu lượng thấp) vẫn không để quá `spawnMaxGap` phút không có ai
  return Math.min(delay, b.spawnMaxGap * randRange(state.rng, 0.7, 1));
}

/** Sức chứa nhỏ nhất của bàn vừa nhóm `size` người (bàn ghép / quầy không tính). */
function smallestFit(ctx: SimContext, size: number): number {
  const caps = activeTables(ctx).filter((t) => !t.shared).map((t) => t.maxParty ?? t.seats).filter((c) => c >= size);
  return caps.length ? Math.min(...caps) : Infinity;
}

/** Đã đủ (số bàn ≥ `fit` + 1) nhóm đang chờ / ngồi cần loại bàn từ `fit` chỗ trở lên chưa. */
function bigGroupsFull(ctx: SimContext, size: number): boolean {
  const fit = smallestFit(ctx, size);
  if (!Number.isFinite(fit)) return false;
  const tables = activeTables(ctx).filter((t) => !t.shared && (t.maxParty ?? t.seats) >= fit).length;
  const groups = ctx.state.restaurant.parties.filter((p) => p.size > 2 && smallestFit(ctx, p.size) >= fit).length;
  return groups >= tables + 1;
}

/**
 * Đoàn khách du lịch: mỗi bàn còn trống (không khách, không chén dĩa dơ) một nhóm đúng cỡ bàn, mỗi ghế quầy trống một khách lẻ -
 * ngồi kín 100% bàn. Trả số nhóm.
 */
export function spawnTour(ctx: SimContext): number {
  let n = 0;
  for (const t of activeTables(ctx)) {
    const taken = new Set([...occupiedSeats(ctx, t.id), ...(ctx.state.restaurant.dirty[t.id] ?? [])]);
    if (t.shared) {
      for (let i = 0; i < t.seats; i++) if (!taken.has(i)) (spawnParty(ctx, { size: 1, tour: true }), n++);
    } else if (!taken.size) {
      spawnParty(ctx, { size: t.maxParty ?? t.seats, tour: true });
      n++;
    }
  }
  return n;
}

/** Cách nhóm khách tới quán (tất định theo id nhóm - cảnh trước cửa vẽ theo đây): ~40% đi bộ, ~40% xe máy, ~20% ô tô. */
export function arrivalMode(partyId: number): 'walk' | 'moto' | 'car' {
  const h = (partyId * 7919 + 13) % 20;
  return h < 8 ? 'walk' : h < 16 ? 'moto' : 'car';
}

/** Phút đi từ cửa quán tới bàn `tableId`. */
function walkToSeat(ctx: SimContext, tableId: string): number {
  const room = roomOf(ctx);
  const t = tableById(ctx, tableId);
  if (!t) return 0;
  const at = tablePos(ctx, t);
  // Nhân 1.8 + 0.75 phút: đường đi thật vòng qua bàn ghế, có khi chờ người đi trước - ước dư để nhân viên không tới bàn trước khách
  return (Math.hypot(at.x - room.width / 2, at.y - room.height) * 1.8) / ctx.content.balance.arrival.seatUnitsPerMinute + 0.75;
}

/** Thêm một nhóm khách vào hàng chờ. `opts`: nhóm đặc biệt của sự kiện (vd nhà phê bình đi một mình). */
export function spawnParty(ctx: SimContext, opts: { size?: number; vip?: string; want?: string; tutorial?: boolean; tour?: boolean; takeaway?: boolean } = {}): Party {
  const { state, content } = ctx;
  const stand = opts.takeaway ? freeStand(ctx) : null;
  const regular = opts.vip || opts.tutorial || opts.tour ? null : pickRegular(ctx);
  let size = stand ? 1 : (opts.size ?? Math.max(1, weightedIndex(state.rng, content.balance.partySizeWeights)));
  if (regular) size = Math.min(size, content.balance.regulars.maxPartySize);
  // Không có bàn đủ chỗ thì nhóm nhỏ lại cho vừa bàn lớn nhất đang có (quán nhỏ chỉ có bàn bốn)
  size = Math.min(size, Math.max(1, ...activeTables(ctx).map((t) => t.maxParty ?? (t.shared ? 1 : t.seats))));
  // Nhóm đông (3 người trở lên): cùng lúc tối đa (số bàn vừa nhóm đó + 1) nhóm cần loại bàn đó - đông hơn thì nhóm nhỏ lại
  if (!opts.size) while (size > 2 && bigGroupsFull(ctx, size)) size--;
  const patience = content.balance.queuePatience * modifier(ctx, 'patience');
  const party: Party = {
    id: state.nextId++,
    size,
    phase: 'queue',
    tableId: null,
    seats: [],
    patience,
    patienceMax: patience,
    timer: 0,
    orderIds: [],
    looks: Array.from({ length: size }, () => randInt(state.rng, 0, LOOK_COUNT - 1)),
    called: false,
    wait: 0,
    regular: regular?.id ?? null,
    ...(opts.vip ? { vip: opts.vip } : {}),
    ...(opts.want ? { want: opts.want } : {}),
  };
  // Đi bộ dọc vỉa hè / gửi xe ngoài bãi rồi mới vào hàng chờ (khách của sự kiện, ngày hướng dẫn thì vào ngay)
  if (stand) {
    // Mua mang về: không xếp hàng, tới thẳng chỗ đứng rồi gọi món (đi bộ / gửi xe xong còn bước tới chỗ đứng)
    Object.assign(party, { takeaway: true, tableId: stand, seats: [0], phase: 'readyToOrder', walking: content.balance.arrival[arrivalMode(party.id)] + 1 });
    party.patience = party.patienceMax = patiencePool(ctx, 1, true);
  } else if (opts.tour) {
    party.tour = true;
    party.walking = content.balance.arrival.bus; // cả đoàn xuống xe cùng lúc
  } else if (!opts.vip && !opts.tutorial) party.walking = content.balance.arrival[arrivalMode(party.id)];
  state.restaurant.parties.push(party);
  ctx.bus.emit('party/arrived', { partyId: party.id });
  if (regular) ctx.bus.emit('regular/arrived', { regularId: regular.id, partyId: party.id });
  return party;
}

/** Khách nhận menu: xem trong 3–7 giây thực rồi mới chọn xong. */
export function startBrowsing(ctx: SimContext, party: Party): void {
  const [min, max] = ctx.content.balance.service.browseTime;
  party.phase = 'browsing';
  party.called = false;
  party.timer = randRange(ctx.state.rng, min, max);
}

/**
 * Bồi bàn ghi món: mỗi khách gọi 1 món trong số món đang bán VÀ còn đủ nguyên liệu; nguyên liệu bị trừ ngay.
 * Không còn món nào nấu được thì cả nhóm bỏ về.
 */
export function placeOrders(ctx: SimContext, party: Party): void {
  const { state, content } = ctx;
  for (let i = 0; i < party.size; i++) {
    const ids = party.want && i === 0 && !state.menu.active.includes(party.want) ? [...state.menu.active, party.want] : state.menu.active;
    const options = ids.map((id) => content.recipes.get(id)).filter((r) => hasAll(ctx, r.ingredients));
    if (!options.length) break;
    // Khách quen (ghế đầu) gọi món ruột nếu quán đang bán và còn nguyên liệu
    const fav = i === 0 && party.regular ? options.find((r) => r.id === favoriteOf(ctx, party.regular!)) : undefined;
    // Ngày hướng dẫn: khách của bước "món khó" gọi đúng món đã định
    const wanted = i === 0 && party.want ? options.find((r) => r.id === party.want) : undefined;
    const recipe = wanted ?? fav ?? options[weightedIndex(state.rng, options.map((r) => r.popularity ?? 1))];
    removeAll(ctx, recipe.ingredients);
    const order = { id: state.nextId++, partyId: party.id, recipeId: recipe.id, status: 'queued' as const, progress: 0, ...(fav ? { fav: true } : {}) };
    state.restaurant.orders.push(order);
    party.orderIds.push(order.id);
    ctx.bus.emit('order/placed', { orderId: order.id, recipeId: recipe.id });
  }
  if (!party.orderIds.length) {
    leave(ctx, party, 'noFood');
    return;
  }
  // Màu bàn: màu đầu tiên chưa bàn nào đang dùng (hết màu thì quay vòng)
  if (party.color == null) {
    const used = new Set(state.restaurant.parties.filter((p) => p !== party && p.color != null).map((p) => p.color));
    const n = content.balance.service.partyColors;
    party.color = Array.from({ length: n }, (_, i) => i).find((i) => !used.has(i)) ?? party.id % n;
  }
  // Thanh kiên nhẫn chạy tiếp (không đầy lại khi ghi món)
  party.phase = 'waitingFood';
  party.called = false;
}

function pay(ctx: SimContext, party: Party): void {
  const { state, content } = ctx;
  const b = content.balance;
  const priceMul = modifier(ctx, 'dishPrice');
  let total = 0;
  for (const id of party.orderIds) {
    const order = state.restaurant.orders.find((o) => o.id === id);
    if (order) total += Math.round(seasonalPrice(ctx, content.recipes.get(order.recipeId)) * priceMul);
  }
  // Hài lòng theo tâm trạng lúc được phục vụ xong (vui vẻ = tip đủ, tức giận = không tip)
  const mood = moodOf(ctx, party);
  const satisfaction = b.service.moodTip[mood];
  // Nhà phê bình: hài lòng (vui / bình thường) thì khen, bực bội thì chê
  if (party.vip) criticDone(ctx, party, mood <= 1);
  const tip = Math.round(total * b.tipRate * satisfaction * modifier(ctx, 'tip') * regularTipBonus(ctx, party));
  earn(ctx, total + tip);
  state.stats.today.tips += tip;
  state.stats.total.tips += tip;
  addXp(ctx, Math.round(total * b.xpPerCoin));
  // Thanh kiên nhẫn còn xanh: cộng điểm đủ; xuống vàng: không được cộng; xuống đỏ: trừ nhẹ
  if (mood <= 1) addReputation(ctx, (b.reputation.paid + b.reputation.paidBonus * satisfaction) * lampRepFactor(ctx));
  else if (mood === 3) addReputation(ctx, b.reputation.angry);
  bumpQuest(ctx, 'serve');
  if (tip > 0) bumpQuest(ctx, 'happy');
  // Khách về để lại chén dĩa dơ ở chỗ ngồi: bồi bàn phải dọn mới xếp khách mới vào được
  if (party.tableId && !party.takeaway) state.restaurant.dirty[party.tableId] = [...new Set([...(state.restaurant.dirty[party.tableId] ?? []), ...party.seats])];
  const visit = regularPaid(ctx, party);
  if (visit?.fav) addReputation(ctx, b.regulars.favoriteRep);
  leave(ctx, party, 'paid', total, tip);
  if (visit) ctx.bus.emit('regular/visited', { regularId: party.regular!, ...visit });
}

/** Xoá nhóm khách khỏi quán (kèm đơn của họ) và ghi nhận kết quả. */
function leave(ctx: SimContext, party: Party, reason: LeaveReason, total = 0, tip = 0): void {
  const { state, content } = ctx;
  const r = state.restaurant;
  r.orders = r.orders.filter((o) => o.partyId !== party.id);
  for (const s of r.staff) if (s.orderId != null && party.orderIds.includes(s.orderId)) s.orderId = null;
  // Bồi bàn bỏ các việc của nhóm này; món đang bưng của họ thì coi như đổ đi
  for (const w of [r.waiter, ...r.helpers]) {
    w.tasks = w.tasks.filter((t) => !('partyId' in t) || t.partyId !== party.id);
    w.carrying = w.carrying.filter((id) => !party.orderIds.includes(id));
  }
  r.parties = r.parties.filter((p) => p.id !== party.id);
  if (party.vip && reason !== 'paid') criticDone(ctx, party, false);

  if (reason === 'closed') {
    ctx.bus.emit('party/left', { partyId: party.id, tableId: party.tableId, size: party.size, reason, total, tip });
    return;
  }
  const key = reason === 'paid' ? 'guestsServed' : 'guestsLost';
  state.stats.today[key] += party.size;
  state.stats.total[key] += party.size;
  if (reason === 'noFood') addReputation(ctx, content.balance.reputation.noFood);
  else if (reason !== 'paid') addReputation(ctx, content.balance.reputation.timeout);

  ctx.bus.emit('party/left', { partyId: party.id, tableId: party.tableId, size: party.size, reason, total, tip });
}

/** Thời lượng (phút game) mỗi bước của người ghé bệ menu, và tỉ lệ vào quán khi còn bàn trống. */
export const PEEK = { walk: 6, look: 5, enter: 1.6, leave: 6, every: [18, 34] as [number, number], joinChance: 0.6 };

/**
 * Người đi đường ghé bệ menu: chỉ khi đã có quản lý (từ 2 nhân viên thuê), quán đang nhận khách, quản lý không đi chợ.
 * Xem xong: còn bàn vừa nhóm thì PEEK.joinChance vào quán (thành một nhóm khách xếp hàng ngay cửa), không thì bỏ đi.
 */
function updatePeeker(ctx: SimContext, dt: number): void {
  const { state } = ctx;
  const r = state.restaurant;
  // Quán ốc vỉa hè không có bệ menu nên không có người ghé xem
  const on = state.cuisine !== 'oc' && r.helpers.length >= 2 && state.clock.phase === 'open' && acceptingGuests(ctx) && !state.crew.restaurantAway;
  const p = r.peeker;
  if (!p) {
    if (!on) return;
    r.peekNext = (r.peekNext ?? randRange(state.rng, ...PEEK.every)) - dt;
    if (r.peekNext > 0) return;
    r.peekNext = randRange(state.rng, ...PEEK.every);
    const size = rand(state.rng) < 0.35 ? 2 : 1;
    r.peeker = { phase: 'walk', t: PEEK.walk, size, looks: Array.from({ length: size }, () => randInt(state.rng, 0, LOOK_COUNT - 1)), side: rand(state.rng) < 0.5 ? 1 : -1 };
    return;
  }
  p.t -= dt;
  if (p.t > 0) return;
  if (p.phase === 'walk') Object.assign(p, { phase: 'look', t: PEEK.look });
  else if (p.phase === 'look') {
    const join = on && !!findSeats(ctx, p.size) && rand(state.rng) < PEEK.joinChance;
    Object.assign(p, join ? { phase: 'enter', t: PEEK.enter } : { phase: 'leave', t: PEEK.leave });
    ctx.bus.emit('peek/decided', { join });
  } else if (p.phase === 'enter') {
    const party = spawnParty(ctx, { size: p.size });
    party.looks = p.looks.slice(0, party.size);
    party.walking = 0; // đã đứng ngay cửa
    r.peeker = null;
  } else r.peeker = null;
}

/**
 * Bàn ghế chỉ sắp xếp được ngoài giờ buôn bán (đồ trang trí thì lúc nào cũng dời được): quán đang trong ca / còn khách thì khoá.
 * Trả lý do hiện cho người chơi, hoặc null nếu được sắp xếp.
 */
export function furnitureLocked(ctx: SimContext): string | null {
  const open = ctx.state.clock.phase === 'open' && inShift(ctx);
  if (open || ctx.state.restaurant.parties.length) return 'Quán đang mở cửa / còn khách - bàn ghế chỉ sắp xếp được ngoài giờ bán (đồ trang trí thì dời được bất cứ lúc nào).';
  return null;
}
