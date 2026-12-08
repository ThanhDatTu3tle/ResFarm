import type { CountryId, StallDef } from '../../data';

/** Tên trên bảng hiệu sạp theo nước của ván: ván Nhật đổi sang tiếng Nhật, giữ lại tên riêng của chủ sạp (Bủm, Ba, Nhung). */
const JP: Record<string, string> = {
  meat: '肉の Bủm',
  produce: '八百屋 Ba',
  seafood: '魚屋 Tuyết Nhung',
  dry: '乾物屋',
};

export function stallSignName(def: StallDef, country: CountryId): string {
  return (country === 'jp' && JP[def.id]) || def.name;
}
