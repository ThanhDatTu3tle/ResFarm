import { decorAllowed, siteCuisine, stateCountry, type DecorDef, type UpgradeDef } from '../../data';
import type { GameState } from '../state';
import { spend } from '../helpers';
import { canPlaceTable, benchBlocker, cartBlocker, cartSnap, clutterBlocker, clutterSnap, stallBlocker, stallSnap, benchSnap, benchRotOf, lineRotOf, nearestPlaceable, tableSnap } from '../layout';
import { resolveOverlaps } from './home';
import { furnitureLocked } from './customers';
import { fail, ok, type System } from '../types';

/** Điều kiện cấp quán / cấp bếp của món: ghi rõ ở `need`, không thì suy từ cấp người chơi (quán lề đường không đòi cấp quán). */
export function needOf(state: GameState, d: DecorDef | UpgradeDef): { tier: number; kitchen: number } {
  const explicit = d.need;
  const street = siteCuisine(state) === 'oc';
  const derived = street || !('slot' in d) ? 1 : d.level >= 4 ? 3 : d.level >= 3 ? 2 : 1;
  return { tier: explicit?.tier ?? derived, kitchen: explicit?.kitchen ?? 1 };
}

/** Còn thiếu điều kiện nào để mở món, viết gọn: "cấp 2" (người chơi), "quán cấp 2", "bếp cấp 2"; null = đủ hết. */
export function lockReason(state: GameState, d: DecorDef | UpgradeDef): string | null {
  const need = needOf(state, d);
  const miss: string[] = [];
  if (state.level < d.level) miss.push(`cấp ${d.level}`);
  if (state.restaurant.tier < need.tier) miss.push(`quán cấp ${need.tier}`);
  if (state.restaurant.kitchenTier < need.kitchen) miss.push(`bếp cấp ${need.kitchen}`);
  return miss.length ? miss.join(', ') : null;
}

/**
 * Trang trí quán: mua/đổi nội thất (sàn, tường, bàn ghế) và sắp xếp lại vị trí bàn.
 * Hiệu ứng gameplay của nội thất đang dùng được gộp trong modifier() ở helpers.ts.
 */
export const decorSystem: System = {
  id: 'decor',
  commands: {
    'decor/buy'(ctx, cmd) {
      const { state, content } = ctx;
      if (!content.decor.has(cmd.decorId)) return fail('Không có món nội thất này.');
      if (!decorAllowed(content.decor.get(cmd.decorId), siteCuisine(state), stateCountry(content, state), state.line)) return fail('Món này không hợp phong cách quán.');
      if (state.decor.owned.includes(cmd.decorId)) return fail('Đã mua rồi.');
      const def = content.decor.get(cmd.decorId);
      const lock = lockReason(state, def);
      if (lock) return fail(`Cần ${lock} mới mua được.`);
      if (!spend(ctx, def.cost)) return fail('Không đủ tiền.');
      state.decor.owned.push(def.id);
      state.decor.equipped[def.slot] = def.id;
      return ok();
    },
    'decor/equip'(ctx, cmd) {
      const { state, content } = ctx;
      if (!state.decor.owned.includes(cmd.decorId) || !content.decor.has(cmd.decorId)) return fail('Chưa mua món này.');
      state.decor.equipped[content.decor.get(cmd.decorId).slot] = cmd.decorId;
      return ok();
    },
    'layout/moveTable'(ctx, cmd) {
      const locked = furnitureLocked(ctx);
      if (locked) return fail(locked);
      const { x, y } = tableSnap(ctx, cmd.tableId, cmd.x, cmd.y);
      const problem = canPlaceTable(ctx, cmd.tableId, x, y);
      if (problem) return fail(problem);
      const rot = ctx.state.restaurant.layout[cmd.tableId]?.rot;
      ctx.state.restaurant.layout[cmd.tableId] = rot != null ? { x, y, rot } : { x, y };
      return ok();
    },
    'cart/place'(ctx, cmd) {
      const locked = furnitureLocked(ctx);
      if (locked) return fail(locked);
      const rot = ((Math.round(cmd.rot) % 8) + 8) % 8;
      const place = { ...cartSnap(ctx, cmd.x, cmd.y, rot), rot };
      const problem = cartBlocker(ctx, place);
      if (problem) return fail(problem);
      ctx.state.restaurant.cartPlace = place;
      return ok();
    },
    'clutter/place'(ctx, cmd) {
      const locked = furnitureLocked(ctx);
      if (locked) return fail(locked);
      const { x, y } = clutterSnap(ctx, cmd.x, cmd.y);
      const problem = clutterBlocker(ctx, x, y);
      if (problem) return fail(problem);
      ctx.state.restaurant.clutterPlace = { x, y };
      return ok();
    },
    'bench/place'(ctx, cmd) {
      const locked = furnitureLocked(ctx);
      if (locked) return fail(locked);
      const turned = cmd.rot != null;
      const rot = (((Math.round(cmd.rot ?? benchRotOf(ctx))) % 4) + 4) % 4;
      let { x, y } = benchSnap(ctx, cmd.x, cmd.y, rot);
      let problem = benchBlocker(ctx, x, y, rot);
      if (problem && turned) {
        // Xoay tại chỗ bị vướng: dịch sang chỗ trống gần nhất
        const fit = nearestPlaceable((px, py) => benchBlocker(ctx, px, py, rot), x, y);
        if (fit) ({ x, y } = fit), (problem = null);
      }
      if (problem) return fail(problem);
      ctx.state.restaurant.benchPlace = rot ? { x, y, rot } : { x, y };
      return ok();
    },
    'stall/place'(ctx, cmd) {
      const locked = furnitureLocked(ctx);
      if (locked) return fail(locked);
      const line = cmd.unit === 'line';
      const turned = line && cmd.rot != null;
      const rot = line ? (((Math.round(cmd.rot ?? lineRotOf(ctx))) % 8) + 8) % 8 : 0;
      // Xoay tại chỗ: giữ nguyên tâm (không hít lưới lại, tránh quầy nhích khi xoay)
      let { x, y } = turned ? { x: cmd.x, y: cmd.y } : stallSnap(ctx, cmd.unit, cmd.x, cmd.y, rot);
      let problem = stallBlocker(ctx, cmd.unit, x, y, rot);
      if (problem && turned) {
        // Xoay tại chỗ bị vướng: dịch sang chỗ trống gần nhất
        const fit = nearestPlaceable((px, py) => stallBlocker(ctx, cmd.unit, px, py, rot), x, y);
        if (fit) ({ x, y } = fit), (problem = null);
      }
      if (problem) return fail(problem);
      const r = ctx.state.restaurant;
      r.stallPlace = { ...(r.stallPlace ?? {}), [cmd.unit]: line && rot ? { x, y, rot } : { x, y } };
      return ok();
    },
    'layout/reset'(ctx) {
      if (ctx.state.restaurant.parties.some((p) => p.tableId)) return fail('Chờ khách về hết rồi mới xếp lại mặc định được.');
      // Bàn gốc về chỗ + bỏ xoay; bàn mua thêm giữ vị trí (bị bàn gốc đè thì dời sang chỗ trống)
      const r = ctx.state.restaurant;
      for (const t of ctx.content.tables.all()) delete r.layout[t.id];
      delete r.cartPlace;
      delete r.clutterPlace;
      delete r.benchPlace;
      delete r.stallPlace;
      resolveOverlaps(ctx);
      return ok();
    },
  },
};
