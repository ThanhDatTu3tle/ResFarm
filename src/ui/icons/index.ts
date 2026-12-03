/**
 * Đổi emoji hệ thống sang bộ icon riêng (icons/set.ts) để máy nào cũng hiện giống nhau.
 *  - HTML: `iconify(html)` thay emoji trong phần chữ (không đụng thuộc tính, <option>, <textarea>) bằng
 *    `<svg class="ic"><use href="#ic-N"/></svg>` trỏ vào sprite cài một lần (`installIconSprite`). morph() tự gọi nên
 *    mọi bảng / HUD vẽ qua morph đều được đổi, data vẫn giữ emoji làm khoá.
 *  - Canvas (cảnh 3D): `drawIcon` vẽ ảnh SVG đã nạp; chưa nạp xong thì vẽ tạm emoji và báo để vẽ lại.
 * Emoji chưa có icon thì giữ nguyên emoji (không bao giờ trống hình).
 */
import { ICONS } from './set';

/** Một emoji (kể cả chuỗi ghép ZWJ, biến thể FE0F, màu da). */
export const EMOJI_RE = /\p{Extended_Pictographic}(?:️|⃣|[\u{1F3FB}-\u{1F3FF}]|‍\p{Extended_Pictographic}️?)*/gu;

/** Khoá tra cứu: bỏ FE0F để '🍽️' và '🍽' là một. */
const norm = (e: string) => e.replace(/️/g, '');

const ids = new Map<string, number>();
Object.keys(ICONS).forEach((k, i) => ids.set(norm(k), i));
const bodies = Object.values(ICONS);

export function hasIcon(emoji: string): boolean {
  return ids.has(norm(emoji));
}

/** Thẻ SVG của một emoji (trỏ sprite); null nếu chưa có icon. */
export function iconTag(emoji: string): string | null {
  const i = ids.get(norm(emoji));
  return i == null ? null : `<svg class="ic" viewBox="0 0 64 64" aria-hidden="true"><use href="#ic-${i}"/></svg>`;
}

/** Cài sprite chứa mọi icon (gọi một lần lúc khởi động). */
export function installIconSprite(): void {
  if (document.getElementById('ic-sprite')) return;
  const symbols = bodies.map((b, i) => `<symbol id="ic-${i}" viewBox="0 0 64 64">${b}</symbol>`).join('');
  document.body.insertAdjacentHTML('afterbegin', `<svg id="ic-sprite" xmlns="http://www.w3.org/2000/svg" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true">${symbols}</svg>`);
}

/** Thay emoji trong phần chữ của một chuỗi HTML. */
export function iconify(html: string): string {
  if (!EMOJI_RE.test(html)) return html;
  EMOJI_RE.lastIndex = 0;
  let skip = 0; // đang ở trong <option> / <textarea> / <title>: không chèn svg
  return html.replace(/(<[^>]*>)|([^<]+)/g, (_m, tag: string | undefined, text: string | undefined) => {
    if (tag) {
      const t = /^<(\/?)(option|textarea|title)\b/i.exec(tag);
      if (t) skip += t[1] ? -1 : 1;
      return tag;
    }
    if (skip > 0) return text!;
    return text!.replace(EMOJI_RE, (e) => iconTag(e) ?? e);
  });
}

// ---------- Canvas ----------
const images = new Map<string, HTMLImageElement>();
const waiting: (() => void)[] = [];
let pending = 0;

function imageOf(emoji: string): HTMLImageElement | null {
  const key = norm(emoji);
  let img = images.get(key);
  if (!img) {
    const i = ids.get(key);
    if (i == null) return null;
    img = new Image();
    pending++;
    img.onload = img.onerror = () => {
      if (--pending === 0) waiting.splice(0).forEach((f) => f());
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="128" height="128">${bodies[i]}</svg>`);
    images.set(key, img);
  }
  return img;
}

/** Nạp sẵn ảnh mọi icon (cảnh 3D dựng xong là có ngay, đỡ vẽ lại). */
export function preloadIcons(): void {
  for (const k of ids.keys()) imageOf(k);
}

/** Lần vẽ canvas gần nhất có icon chưa nạp xong (canvasTexture dùng để hẹn vẽ lại). */
export let iconMissed = false;
export function resetIconMissed(): void {
  iconMissed = false;
}
/** Gọi `f` khi mọi ảnh icon đang nạp đã xong. */
export function whenIconsReady(f: () => void): void {
  if (pending === 0) f();
  else waiting.push(f);
}

/**
 * Vẽ emoji `emoji` vào canvas, tâm (cx, cy), cỡ `size` px. Có icon thì vẽ ảnh, không thì vẽ chữ emoji bằng `font`.
 * Trả false nếu ảnh chưa nạp (đã vẽ tạm emoji).
 */
export function drawIcon(c: CanvasRenderingContext2D, emoji: string, cx: number, cy: number, size: number, font: string): boolean {
  const img = imageOf(emoji);
  if (img && img.complete && img.naturalWidth) {
    c.drawImage(img, cx - size / 2, cy - size / 2, size, size);
    return true;
  }
  const save = c.font;
  c.font = `${Math.round(size * 0.9)}px ${font}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(emoji, cx, cy + size * 0.05);
  c.font = save;
  if (img) iconMissed = true;
  return !img;
}

/**
 * Vẽ một dòng chữ có lẫn emoji (bong bóng thoại, bảng chữ): chữ vẽ bằng font hiện tại, emoji có icon vẽ bằng ảnh
 * cao bằng cỡ chữ. Căn theo `align` như fillText. Trả bề rộng đã vẽ.
 */
export function fillTextIcons(c: CanvasRenderingContext2D, text: string, x: number, y: number, px: number, fallbackFont: string): number {
  const parts = text.split(/(\p{Extended_Pictographic}(?:️|[\u{1F3FB}-\u{1F3FF}]|‍\p{Extended_Pictographic}️?)*)/u).filter((p) => p);
  const widthOf = (p: string) => (hasIcon(p) ? px * 1.15 : c.measureText(p).width);
  const total = parts.reduce((s, p) => s + widthOf(p), 0);
  const align = c.textAlign;
  let at = align === 'center' ? x - total / 2 : align === 'right' || align === 'end' ? x - total : x;
  c.textAlign = 'left';
  for (const p of parts) {
    const w = widthOf(p);
    if (hasIcon(p)) drawIcon(c, p, at + w / 2, y, px * 1.1, fallbackFont);
    else c.fillText(p, at, y);
    at += w;
  }
  c.textAlign = align;
  return total;
}

/** Danh sách khoá đã có icon (trang xem icon). */
export const iconKeys = (): string[] => Object.keys(ICONS);
