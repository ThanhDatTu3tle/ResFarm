/**
 * Bộ icon 2D riêng của game (thay emoji hệ thống - mỗi máy vẽ emoji một kiểu).
 * Phong cách: hoạt hình phẳng, viền nâu đậm dày, góc bo tròn, mảng sáng, bảng màu ấm như "Sổ menu" (cọ chung ở kit.ts).
 * Khoá = emoji cũ (data vẫn ghi emoji) - iconify / drawIcon (icons/index.ts) tự đổi. Nhóm: set-ui, set-food, set-place.
 */
import { FOOD_ICONS } from './set-food';
import { PLACE_ICONS } from './set-place';
import { UI_ICONS } from './set-ui';

export { INK } from './kit';

/**
 * Gộp thuộc tính trùng trong từng thẻ, giữ cái viết SAU (vd `${T} stroke-width="3"` = nét chi tiết nhưng dày 3).
 * HTML tự giữ cái đầu (mất ý đồ), còn ảnh SVG vẽ lên canvas cảnh 3D thì lỗi hẳn vì XML không cho trùng thuộc tính.
 */
function dedupe(body: string): string {
  return body.replace(/<([a-zA-Z]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>/g, (_m, tag: string, attrs: string, close: string) => {
    const map = new Map<string, string>();
    for (const a of attrs.matchAll(/([\w:-]+)="([^"]*)"/g)) {
      map.delete(a[1]);
      map.set(a[1], a[2]);
    }
    return `<${tag}${[...map].map(([k, v]) => ` ${k}="${v}"`).join('')}${close ? '/' : ''}>`;
  });
}

export const ICONS: Record<string, string> = Object.fromEntries(
  Object.entries({ ...UI_ICONS, ...FOOD_ICONS, ...PLACE_ICONS }).map(([k, v]) => [k, dedupe(v)]),
);

/** Bọc nội dung icon thành thẻ <svg> hoàn chỉnh (trang xem icon). */
export function iconSvg(key: string, size = 64): string | null {
  const body = ICONS[key] ?? ICONS[key.replace(/\uFE0F/g, '')] ?? ICONS[key + '\uFE0F'];
  if (!body) return null;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}">${body}</svg>`;
}
