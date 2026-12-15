/**
 * Tuỳ biến màu xe đẩy (người chơi chọn ở Siêu thị → tab "Màu xe").
 * Mỗi xe có vài "ô màu"; mỗi ô là danh sách mẫu đã chỉnh sẵn theo gu game (không cho chọn màu tự do để xe luôn đẹp).
 * Mẫu đầu tiên của mỗi ô = màu gốc. Hiện chỉ xe bánh mì.
 */
export type CartSlot = 'awning' | 'body' | 'cloth';

export interface CartSwatch {
  name: string;
  /** Màu chính của ô. */
  color: number;
  /** Màu phụ đi kèm (viền mái, chân váy thân xe). */
  accent: number;
}

export const CART_SLOTS: { id: CartSlot; name: string; icon: string }[] = [
  { id: 'awning', name: 'Mái bạt', icon: '⛱️' },
  { id: 'body', name: 'Thân xe', icon: '🛒' },
  { id: 'cloth', name: 'Khăn phủ rổ', icon: '🧺' },
];

export const CART_SWATCHES: Record<CartSlot, CartSwatch[]> = {
  awning: [
    { name: 'Cam nắng', color: 0xf2862e, accent: 0xd9691c },
    { name: 'Đỏ cờ', color: 0xdc4a3a, accent: 0xa8322a },
    { name: 'Vàng chanh', color: 0xf2c43e, accent: 0xc99a1f },
    { name: 'Xanh lá', color: 0x5fae57, accent: 0x3f8a3c },
    { name: 'Xanh ngọc', color: 0x3fb3a8, accent: 0x2a8a80 },
    { name: 'Xanh dương', color: 0x4a8fd9, accent: 0x336db0 },
    { name: 'Hồng đào', color: 0xf08a9a, accent: 0xc9667a },
    { name: 'Tím khoai', color: 0x8a6ac0, accent: 0x6a4ea0 },
  ],
  body: [
    { name: 'Kem', color: 0xf0dcab, accent: 0xb9462c },
    { name: 'Bạc hà', color: 0xbfe3c8, accent: 0x3f8a6a },
    { name: 'Xanh trời', color: 0xbcdcf0, accent: 0x336db0 },
    { name: 'Hồng phấn', color: 0xf5cfd0, accent: 0xc9667a },
    { name: 'Vàng bơ', color: 0xf5e08a, accent: 0xc77d36 },
    { name: 'Trắng sữa', color: 0xf6f1e6, accent: 0x5a4a3a },
  ],
  cloth: [
    { name: 'Đỏ sậm', color: 0xa8261f, accent: 0x7a1a14 },
    { name: 'Xanh chàm', color: 0x2f4f8f, accent: 0x1f3566 },
    { name: 'Xanh rêu', color: 0x4a7a3a, accent: 0x335528 },
    { name: 'Vàng nghệ', color: 0xd9a21f, accent: 0xa87a10 },
    { name: 'Tím mận', color: 0x7a3a70, accent: 0x562850 },
    { name: 'Trắng ngà', color: 0xf0e8d4, accent: 0xc9bfa5 },
  ],
};

/** Thân xe hủ tiếu: màu chính = thân tủ, màu phụ = viền xanh quanh tủ. Mẫu đầu = màu gốc. */
const HUTIEU_BODY: CartSwatch[] = [
  { name: 'Kem trắng', color: 0xf6f0e2, accent: 0x2f7fd0 },
  { name: 'Bạc hà', color: 0xcfe9d6, accent: 0x3f8a6a },
  { name: 'Hồng phấn', color: 0xf5d8d8, accent: 0xc9667a },
  { name: 'Vàng bơ', color: 0xf5e6a0, accent: 0xc77d36 },
  { name: 'Xanh trời', color: 0xc6e0f2, accent: 0x336db0 },
  { name: 'Xám khói', color: 0xdcdcd6, accent: 0x5a4a3a },
];

/** Các ô tuỳ chỉnh được của từng loại xe (xe nào chưa có thì trả mảng rỗng). */
export function cartSlotsOf(kind: string | undefined): CartSlot[] {
  return kind === 'banhmi' ? ['awning', 'body', 'cloth'] : kind === 'hutieu' ? ['awning', 'body'] : kind === 'oc' ? ['awning'] : [];
}

/** Danh sách mẫu màu của một ô theo loại xe. */
export function cartSwatchesOf(kind: string | undefined, slot: CartSlot): CartSwatch[] {
  return kind === 'hutieu' && slot === 'body' ? HUTIEU_BODY : CART_SWATCHES[slot];
}

/** Lựa chọn đã lưu: chỉ số mẫu của từng ô (thiếu = mẫu gốc). */
export type CartStyle = Partial<Record<CartSlot, number>>;

export function cartSwatch(style: CartStyle | undefined, slot: CartSlot, kind = 'banhmi'): CartSwatch {
  const list = cartSwatchesOf(kind, slot);
  const i = style?.[slot];
  return list[i !== undefined && i >= 0 && i < list.length ? i : 0];
}

/** Giá một mẫu màu mỗi ô (mẫu gốc miễn phí; mẫu đã mua thì đổi lại miễn phí). */
export const CART_PRICE: Record<CartSlot, number> = { awning: 150, body: 120, cloth: 60 };

const ownedKey = (slot: CartSlot, index: number): string => `${slot}:${index}`;

export function cartOwns(owned: string[] | undefined, slot: CartSlot, index: number): boolean {
  return index === 0 || !!owned?.includes(ownedKey(slot, index));
}

/** Tổng tiền cho một lựa chọn (chỉ tính mẫu chưa mua). */
export function cartCost(owned: string[] | undefined, picks: CartStyle): number {
  let sum = 0;
  for (const slot of Object.keys(picks) as CartSlot[]) {
    const i = picks[slot];
    if (i !== undefined && !cartOwns(owned, slot, i)) sum += CART_PRICE[slot];
  }
  return sum;
}

export function cartMarkOwned(owned: string[], picks: CartStyle): void {
  for (const slot of Object.keys(picks) as CartSlot[]) {
    const i = picks[slot];
    if (i !== undefined && i > 0 && !owned.includes(ownedKey(slot, i))) owned.push(ownedKey(slot, i));
  }
}
