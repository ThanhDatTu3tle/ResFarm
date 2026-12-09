import * as THREE from 'three';

/**
 * Luật §3.1 của `docs/10-ART-BIBLE.md`: độ bão hoà / độ sáng theo diện tích bề mặt.
 * Mặt lớn (tường, sàn) dịu nhất, đồ vừa (bàn ghế, xe, mái bạt) dịu vừa, điểm nhấn nhỏ được rực hơn.
 * Đang THỬ trên cảnh Xe bánh mì (`CALM_CARTS`) để so ảnh trước khi áp cho cả game.
 */
export const SURFACE = {
  large: { s: 0.35, lMin: 0.55, lMax: 0.8 },
  medium: { s: 0.45, lMin: 0.4, lMax: 0.75 },
  accent: { s: 0.75, lMin: 0, lMax: 1 },
} as const;

export type SurfaceSize = keyof typeof SURFACE;

/** Những xe đẩy đang thử bảng màu dịu. */
export const CALM_CARTS: readonly string[] = ['banhmi'];

const tmp = new THREE.Color();
const hsl = { h: 0, s: 0, l: 0 };

/** Kẹp một màu hex (sRGB) vào giới hạn của loại bề mặt; màu đã đủ dịu thì giữ nguyên. */
export function calm(hex: number, size: SurfaceSize): number {
  const r = SURFACE[size];
  tmp.setHex(hex).getHSL(hsl, THREE.SRGBColorSpace);
  const s = Math.min(hsl.s, r.s);
  const l = Math.min(Math.max(hsl.l, r.lMin), r.lMax);
  if (s === hsl.s && l === hsl.l) return hex;
  return tmp.setHSL(hsl.h, s, l, THREE.SRGBColorSpace).getHex();
}

/** `calm` khi `on`, ngược lại trả nguyên màu - tiện cho hàm dựng có cờ thử. */
export function calmIf(on: boolean, hex: number, size: SurfaceSize): number {
  return on ? calm(hex, size) : hex;
}
