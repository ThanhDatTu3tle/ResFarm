import type { CountryDef, CuisineId, ShopLineDef } from './types';

/**
 * Quốc gia và dòng quán (lộ trình "khổ luyện": xe đẩy → quán). Dòng nào có `cart.ready` thì ván mới bắt đầu bằng
 * xe đẩy vỉa hè (mặt bằng như quán ốc, chỉ bán món của xe); đủ cấp + tiền thì lên quán (mặt bằng, thực đơn đầy đủ).
 * Dòng chưa có cảnh xe đẩy thì vào thẳng giai đoạn quán như trước.
 */
export const countries: CountryDef[] = [
  { id: 'vn', name: 'Việt Nam', flag: '🇻🇳' },
  { id: 'jp', name: 'Nhật Bản', flag: '🇯🇵' },
  { id: 'kr', name: 'Hàn Quốc', flag: '🇰🇷' },
];

export const shopLines: ShopLineDef[] = [
  {
    id: 'vn_pho',
    country: 'vn',
    cart: {
      name: 'Xe hủ tiếu gõ',
      icon: '🍜',
      ready: true,
      blurb: 'Xe đẩy nồi nước lèo nghi ngút, gõ lách cách mời khách - vài ghế nhựa bên lề đường.',
      menu: ['hu_tieu_go', 'hu_tieu', 'banh_mi', 'egg_rice'],
      startInventory: [{ item: 'rice_noodle', qty: 30 }, { item: 'pork', qty: 30 }, { item: 'egg', qty: 18 }],
    },
    shop: { name: 'Quán Việt', cuisine: 'vn' },
    shopLevel: 4,
    shopCost: 800,
  },
  { id: 'vn_oc', country: 'vn', cart: { name: 'Xe ốc dạo', icon: '🐚', blurb: '', menu: [], startInventory: [] }, shop: { name: 'Quán Ốc', cuisine: 'oc' }, shopLevel: 4, shopCost: 800 },
  { id: 'jp_ramen', country: 'jp', cart: { name: 'Xe mì ramen', icon: '🍥', blurb: '', menu: [], startInventory: [] }, shop: { name: 'Quán Nhật', cuisine: 'jp' }, shopLevel: 4, shopCost: 800 },
  { id: 'kr_bbq', country: 'kr', cart: { name: 'Xe tokbokki', icon: '🌶️', blurb: '', menu: [], startInventory: [] }, shop: { name: 'Quán Hàn', cuisine: 'kr' }, shopLevel: 4, shopCost: 800 },
];

/** Dòng quán mặc định cho một phong cách quán (ván cũ chỉ lưu `cuisine`). */
export const DEFAULT_LINE: Record<CuisineId, string> = { vn: 'vn_pho', oc: 'vn_oc', jp: 'jp_ramen', kr: 'kr_bbq' };
