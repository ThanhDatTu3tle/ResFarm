import { lineRecipes, siteCuisine } from '../../data';
import { spend } from '../helpers';
import { fail, ok, type System } from '../types';
import { lockReason } from './decor';

/** Thực đơn (mở khoá món, bật/tắt món đang bán) và nâng cấp quán. */
export const progressionSystem: System = {
  id: 'progression',
  commands: {
    'menu/unlock'(ctx, cmd) {
      const { state, content } = ctx;
      if (!lineRecipes(content, state).some((r) => r.id === cmd.recipeId)) return fail('Quán mình không bán món này.');
      if (state.stage === 'cart' && !content.lines.get(state.line).cart.menu.includes(cmd.recipeId)) return fail('Xe đẩy không bán món này - lên quán mới bán được.');
      if (state.menu.unlocked.includes(cmd.recipeId)) return fail('Món đã được mở.');
      const { unlock } = content.recipes.get(cmd.recipeId);
      // Nói đủ mọi điều kiện còn thiếu để người chơi biết cần làm gì
      const missing: string[] = [];
      if (state.level < unlock.level) missing.push(`lên cấp ${unlock.level} (đang cấp ${state.level})`);
      if (state.money < unlock.cost) missing.push(`thêm ${unlock.cost - state.money} xu (học món tốn ${unlock.cost} xu)`);
      if (missing.length) return fail(`Chưa học được món này, còn thiếu: ${missing.join(' và ')}.`);
      if (!spend(ctx, unlock.cost)) return fail('Không đủ tiền.');
      state.menu.unlocked.push(cmd.recipeId);
      state.menu.active.push(cmd.recipeId);
      return ok();
    },
    'menu/setActive'(ctx, cmd) {
      const { menu } = ctx.state;
      if (!menu.unlocked.includes(cmd.recipeId)) return fail('Món chưa được mở.');
      menu.active = menu.active.filter((id) => id !== cmd.recipeId);
      if (cmd.active) menu.active.push(cmd.recipeId);
      return ok();
    },
    'upgrade/buy'(ctx, cmd) {
      const { state, content } = ctx;
      if (!content.upgrades.has(cmd.upgradeId)) return fail('Không có nâng cấp này.');
      if (siteCuisine(state) === 'oc') return fail('Lên hạng Quán ăn mới mua được trang thiết bị.');
      if (state.upgrades.includes(cmd.upgradeId)) return fail('Đã mua rồi.');
      const def = content.upgrades.get(cmd.upgradeId);
      const lock = lockReason(state, def);
      if (lock) return fail(`Cần ${lock} mới mua được.`);
      if (def.requires && !state.upgrades.includes(def.requires)) return fail(`Cần mua "${content.upgrades.get(def.requires).name}" trước.`);
      if (!spend(ctx, def.cost)) return fail('Không đủ tiền.');
      state.upgrades.push(cmd.upgradeId);
      return ok();
    },
  },
};
