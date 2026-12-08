import type { CountryId, StallDef } from '../../data';

/** Tên trên bảng hiệu sạp theo nước của ván: ván Nhật / Hàn đổi sang tiếng Nhật / Hàn, giữ lại tên riêng của chủ sạp (Bủm, Ba, Nhung). */
const JP: Record<string, string> = {
  meat: '肉の Bủm',
  produce: '八百屋 Ba',
  seafood: '魚屋 Tuyết Nhung',
  dry: '乾物屋',
};

const KR: Record<string, string> = {
  meat: 'Bủm 정육점',
  produce: 'Ba 야채가게',
  seafood: 'Tuyết Nhung 수산',
  dry: '건어물 식품',
};

export function stallSignName(def: StallDef, country: CountryId): string {
  return (country === 'jp' && JP[def.id]) || (country === 'kr' && KR[def.id]) || def.name;
}
