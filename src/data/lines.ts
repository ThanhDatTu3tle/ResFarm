import type { CountryDef, CuisineId, ShopLineDef } from './types';

/**
 * Quốc gia và dòng quán (lộ trình "khổ luyện": xe đẩy → quán). Dòng nào có `cart.ready` thì ván mới bắt đầu bằng
 * xe đẩy vỉa hè (mặt bằng như quán ốc, chỉ bán món của xe); đủ cấp + tiền thì lên quán (mặt bằng, thực đơn đầy đủ).
 * Dòng chưa có cảnh xe đẩy thì vào thẳng giai đoạn quán như trước. Cả 3 xe Việt (hạng lề đường) thăng hạng đều lên
 * Quán Việt (hạng quán ăn): cấp 10 + 2000 xu; món của xe vẫn bán tiếp ở quán (lineRecipes).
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
      kind: 'hutieu',
      sign: 'Hủ tiếu · Phở · Bún bò',
      free: ['mi_go', 'mi_goi_trung'],
      menu: ['hu_tieu_go', 'mi_go', 'mi_goi_trung', 'hu_tieu_kho', 'mi_kho'],
      startInventory: [{ item: 'hu_tieu_noodle', qty: 24 }, { item: 'fresh_noodle', qty: 24 }, { item: 'pork', qty: 30 }, { item: 'bean_sprout', qty: 30 }, { item: 'scallion', qty: 24 }, { item: 'fried_garlic', qty: 18 }, { item: 'fried_shallot', qty: 18 }, { item: 'meatball', qty: 24 }, { item: 'instant_noodle', qty: 6 }, { item: 'egg', qty: 18 }],
    },
    shop: { name: 'Quán Việt', cuisine: 'vn' },
    shopLevel: 10,
    shopCost: 2000,
  },
  {
    id: 'vn_banhmi',
    country: 'vn',
    cart: {
      name: 'Xe bánh mì',
      icon: '🥖',
      ready: true,
      blurb: 'Tủ kính đầy ổ bánh mì giòn rụm, xửng bánh bao bốc khói - bán từ sáng sớm cho khách đi làm.',
      kind: 'banhmi',
      sign: 'Bánh mì · Bánh bao · Xôi',
      free: ['banh_bao', 'xoi_man'],
      menu: ['banh_mi', 'banh_bao', 'xoi_man', 'ha_cao'],
      startInventory: [{ item: 'bread', qty: 24 }, { item: 'pork', qty: 30 }, { item: 'cucumber', qty: 24 }, { item: 'cha_lua', qty: 24 }, { item: 'pate', qty: 24 }, { item: 'flour', qty: 18 }, { item: 'quail_egg', qty: 30 }, { item: 'lap_xuong', qty: 12 }],
    },
    shop: { name: 'Quán Việt', cuisine: 'vn' },
    shopLevel: 10,
    shopCost: 2000,
  },
  {
    id: 'vn_oc',
    country: 'vn',
    cart: {
      name: 'Xe ốc dạo',
      icon: '🐚',
      ready: true,
      blurb: 'Xe đẩy chở rổ ốc, nghêu, sò với bếp than đỏ lửa - ghé góc phố nào là thơm mùi mỡ hành góc đó.',
      kind: 'oc',
      sign: 'Ốc · Nghêu · Sò nướng',
      menu: ['tom_nuong', 'ngheu_hap_thai', 'hau_nuong_mo_hanh', 'mi_xao_oc_mong_tay', 'oc_bu_nhoi_thit', 'so_diep_nuong_mo_hanh', 'hau_nuong_pho_mai', 'so_diep_nuong_pho_mai', 'oc_huong_sot_pho_mai'],
      startInventory: [{ item: 'ngheu', qty: 36 }, { item: 'shrimp', qty: 27 }, { item: 'hau', qty: 27 }, { item: 'scallion', qty: 24 }, { item: 'chili', qty: 18 }, { item: 'wheat_noodle', qty: 12 }, { item: 'oc_mong_tay', qty: 12 }, { item: 'oc_bu', qty: 18 }, { item: 'pork', qty: 12 }, { item: 'onion', qty: 12 }, { item: 'cabbage', qty: 12 }],
    },
    shop: { name: 'Quán Việt', cuisine: 'vn' },
    shopLevel: 10,
    shopCost: 2000,
  },
  { id: 'jp_ramen', country: 'jp', cart: { name: 'Xe mì ramen', icon: '🍥', blurb: '', menu: [], startInventory: [] }, shop: { name: 'Quán Nhật', cuisine: 'jp' }, shopLevel: 10, shopCost: 800 },
  { id: 'kr_bbq', country: 'kr', cart: { name: 'Xe tokbokki', icon: '🌶️', blurb: '', menu: [], startInventory: [] }, shop: { name: 'Quán Hàn', cuisine: 'kr' }, shopLevel: 10, shopCost: 800 },
];

/** Dòng quán mặc định cho một phong cách quán (ván cũ chỉ lưu `cuisine`). */
export const DEFAULT_LINE: Record<CuisineId, string> = { vn: 'vn_pho', oc: 'vn_oc', jp: 'jp_ramen', kr: 'kr_bbq' };
