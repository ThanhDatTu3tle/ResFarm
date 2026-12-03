/**
 * Bộ "cọ" dùng chung để vẽ icon (khung 64×64): viền nâu đậm, mảng sáng, và các khuôn hình hay lặp lại
 * (mặt cười, trái cây tròn, tô / đĩa đồ ăn, người bán thân, nhà, ký hiệu nét đậm). Giữ mọi icon cùng một nét.
 */
export const INK = '#4a2c17';
/** Viền chính. */
export const S = `stroke="${INK}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"`;
/** Nét chi tiết (không tô). */
export const T = `stroke="${INK}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" fill="none"`;
/** Mảng sáng. */
export const HL = `fill="#ffffff" opacity=".55"`;
/** Nét trắng sáng (vệt bóng). */
export const SHINE = `stroke="#fff" stroke-width="3.5" stroke-linecap="round" fill="none" opacity=".7"`;

/** Ký hiệu nét đậm: viền nâu dày phía dưới, nét màu phía trên (dấu tích, mũi tên, dấu cộng...). */
export function bold(d: string, color: string, w = 7): string {
  return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w + 6}" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

// ---------- Mặt ----------
export const EYES = {
  dot: `<circle cx="24" cy="30" r="3.2" fill="${INK}"/><circle cx="40" cy="30" r="3.2" fill="${INK}"/>`,
  happy: `<path d="M19 31c2-4 8-4 10 0M35 31c2-4 8-4 10 0" ${T} stroke-width="3"/>`,
  closed: `<path d="M19 30h10M35 30h10" ${T} stroke-width="3"/>`,
  x: `<path d="M20 26l7 7m0-7l-7 7M37 26l7 7m0-7l-7 7" ${T} stroke-width="3"/>`,
  angry: `<path d="M18 24l10 4M46 24l-10 4" ${T} stroke-width="3.2"/><circle cx="24" cy="32" r="3" fill="${INK}"/><circle cx="40" cy="32" r="3" fill="${INK}"/>`,
  sad: `<path d="M18 26l9-3M46 26l-9-3" ${T}/><circle cx="24" cy="32" r="3" fill="${INK}"/><circle cx="40" cy="32" r="3" fill="${INK}"/>`,
  flat: `<path d="M19 30h9M36 30h9" ${T} stroke-width="3.4"/><path d="M18 25l10 0M36 25l10 0" ${T} opacity=".6"/>`,
};
export const MOUTH = {
  smile: `<path d="M22 40c5 6 15 6 20 0" ${T} stroke-width="3"/>`,
  grin: `<path d="M20 38h24c0 8-6 12-12 12s-12-4-12-12z" fill="#c0392b" ${T} stroke-width="2.6"/><path d="M24 44c4 3 12 3 16 0" stroke="#ff9a8a" stroke-width="3" fill="none"/>`,
  frown: `<path d="M23 46c4-5 14-5 18 0" ${T} stroke-width="3"/>`,
  flat: `<path d="M24 44h16" ${T} stroke-width="3"/>`,
  o: `<ellipse cx="32" cy="45" rx="4" ry="5" fill="${INK}"/>`,
  tongue: `<path d="M22 40c5 6 15 6 20 0" ${T} stroke-width="3"/><path d="M34 43c0 6 8 6 8 0" fill="#ff7a8a" ${T} stroke-width="2.2"/>`,
  wavy: `<path d="M22 45c3-3 5 3 8 0s5 3 8 0 4 2 4 2" ${T} stroke-width="2.6"/>`,
};
/** Mặt tròn: màu da, mắt, miệng, thêm chi tiết (má hồng, mồ hôi...). */
export function face(eyes: string, mouth: string, extra = '', fill = '#ffd45c'): string {
  return `<circle cx="32" cy="34" r="25" fill="${fill}" ${S}/><path d="M16 22c4-6 10-9 16-9" ${SHINE}/>${eyes}${mouth}${extra}`;
}
export const BLUSH = `<ellipse cx="17" cy="40" rx="4" ry="2.5" fill="#ff8a7a" opacity=".6"/><ellipse cx="47" cy="40" rx="4" ry="2.5" fill="#ff8a7a" opacity=".6"/>`;

// ---------- Trái cây / củ tròn ----------
export function fruit(color: string, opts: { leaf?: string; stem?: boolean; rx?: number; ry?: number; extra?: string } = {}): string {
  const rx = opts.rx ?? 22;
  const ry = opts.ry ?? 21;
  return `<ellipse cx="32" cy="37" rx="${rx}" ry="${ry}" fill="${color}" ${S}/>
    <path d="M${32 - rx + 8} ${37 - ry / 3}c2-6 6-9 11-10" ${SHINE}/>
    ${opts.stem !== false ? `<path d="M32 17c0-4 1-7 3-9" ${T} stroke-width="3.2"/>` : ''}
    ${opts.leaf ? `<path d="M34 14c6-6 14-6 18-2-5 6-12 6-18 2z" fill="${opts.leaf}" ${S} stroke-width="2.6"/>` : ''}
    ${opts.extra ?? ''}`;
}

// ---------- Tô / đĩa ----------
/** Tô đồ ăn: `food` = màu phần nổi trên miệng tô, `top` = chi tiết vẽ thêm phía trên, `bowl` = màu tô. */
export function bowl(food: string, top = '', bowlColor = '#fff8ea', band = '#e55a4e'): string {
  return `<path d="M10 32c4-10 40-10 44 0" fill="${food}" ${S}/>${top}
    <path d="M8 32h48c0 13-10 22-24 22S8 45 8 32z" fill="${bowlColor}" ${S}/>
    <path d="M12 38h40" stroke="${band}" stroke-width="3.5"/>
    <path d="M24 54h16l-2 4H26z" fill="${band}" ${S} stroke-width="2.6"/>
    <path d="M14 36c2 6 6 10 12 12" ${SHINE}/>`;
}
/** Đĩa bầu dục nhìn nghiêng + đồ ăn vẽ trong `food` (nằm trên đĩa, khoảng y 20..44). */
export function plate(food: string, color = '#fff8ea'): string {
  return `<ellipse cx="32" cy="46" rx="27" ry="10" fill="${color}" ${S}/><ellipse cx="32" cy="45" rx="18" ry="5.5" fill="#efe0c0"/>${food}`;
}

// ---------- Người (bán thân) ----------
/** Người bán thân: màu da, màu áo, tóc / mũ (svg vẽ đè lên đầu, đầu tâm 32,26 bán kính 14). */
export function bust(shirt: string, hair: string, opts: { skin?: string; extra?: string; face?: string } = {}): string {
  const skin = opts.skin ?? '#ffd2a8';
  return `<path d="M8 60c0-14 10-20 24-20s24 6 24 20z" fill="${shirt}" ${S}/>
    <circle cx="32" cy="27" r="14" fill="${skin}" ${S}/>
    ${hair}
    ${opts.face ?? `<circle cx="27" cy="28" r="2" fill="${INK}"/><circle cx="37" cy="28" r="2" fill="${INK}"/><path d="M28 34c2 2 6 2 8 0" ${T} stroke-width="2.2"/>`}
    ${opts.extra ?? ''}`;
}
export const HAIR = {
  short: (c: string) => `<path d="M18 26c0-10 6-15 14-15s14 5 14 15c-4-4-10-6-14-6s-10 2-14 6z" fill="${c}" ${S} stroke-width="3"/>`,
  bun: (c: string) => `<circle cx="32" cy="10" r="6" fill="${c}" ${S} stroke-width="3"/><path d="M18 26c0-10 6-14 14-14s14 4 14 14c-3-5-9-7-14-7s-11 2-14 7z" fill="${c}" ${S} stroke-width="3"/>`,
  long: (c: string) => `<path d="M17 40V25c0-9 7-14 15-14s15 5 15 14v15l-5-3V24c-4-3-16-3-20 0v13z" fill="${c}" ${S} stroke-width="3"/>`,
  bald: (c: string) => `<path d="M18 30c-2-4-1-6 1-6M46 30c2-4 1-6-1-6" ${T} stroke="${c}" stroke-width="4"/>`,
};

// ---------- Nhà ----------
/** Nhà: màu tường, màu mái, chi tiết thêm. Thân nhà x 12..52, y 26..58. */
export function house(wall: string, roof: string, extra = '', door = '#c98a4b'): string {
  return `<rect x="12" y="26" width="40" height="32" fill="${wall}" ${S}/>
    <path d="M6 28L32 8l26 20z" fill="${roof}" ${S}/>
    <rect x="27" y="42" width="10" height="16" fill="${door}" ${S} stroke-width="2.8"/>${extra}`;
}
/** Cửa sổ xanh nhỏ. */
export const win = (x: number, y: number, w = 8, h = 8) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#9fd3f0" ${S} stroke-width="2.4"/>`;

/** Ô vuông màu (mẫu màu, gạch). */
export const swatch = (c: string, extra = '') => `<rect x="8" y="8" width="48" height="48" rx="9" fill="${c}" ${S}/><path d="M15 18c2-4 5-5 9-5" ${SHINE}/>${extra}`;
