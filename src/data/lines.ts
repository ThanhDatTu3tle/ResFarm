import type { CountryDef, CuisineId, ShopLineDef } from './types';

/**
 * Quốc gia và dòng quán (lộ trình "khổ luyện": xe đẩy → quán). Dòng nào có `cart.ready` thì ván mới bắt đầu bằng
 * xe đẩy vỉa hè (mặt bằng như quán ốc, chỉ bán món của xe); đủ cấp + tiền thì lên quán (mặt bằng, thực đơn đầy đủ).
 * Dòng chưa có cảnh xe đẩy thì vào thẳng giai đoạn quán như trước. Cả 3 xe Việt (hạng lề đường) thăng hạng đều lên
 * Quán Việt (hạng quán ăn): cấp 5 + 2000 xu; món của xe vẫn bán tiếp ở quán (lineRecipes).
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
      menu: ['hu_tieu_go', 'mi_goi_trung', 'hu_tieu', 'pho', 'bun_bo'],
      startInventory: [{ item: 'hu_tieu_noodle', qty: 30 }, { item: 'pork', qty: 30 }, { item: 'bean_sprout', qty: 30 }, { item: 'egg', qty: 18 }],
    },
    shop: { name: 'Quán Việt', cuisine: 'vn' },
    shopLevel: 5,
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
      sign: 'Bánh mì · Bánh bao',
      menu: ['banh_mi', 'banh_mi_cha_lua', 'banh_mi_cha_bong', 'banh_bao'],
      startInventory: [{ item: 'bread', qty: 30 }, { item: 'pork', qty: 24 }, { item: 'cucumber', qty: 30 }],
    },
    shop: { name: 'Quán Việt', cuisine: 'vn' },
    shopLevel: 5,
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
      startInventory: [{ item: 'ngheu', qty: 36 }, { item: 'shrimp', qty: 27 }, { item: 'hau', qty: 27 }, { item: 'scallion', qty: 24 }, { item: 'chili', qty: 18 }],
    },
    shop: { name: 'Quán Việt', cuisine: 'vn' },
    shopLevel: 5,
    shopCost: 2000,
  },
  { id: 'jp_ramen', country: 'jp', cart: { name: 'Xe mì ramen', icon: '🍥', blurb: '', menu: [], startInventory: [] }, shop: { name: 'Quán Nhật', cuisine: 'jp' }, shopLevel: 4, shopCost: 800 },
  { id: 'kr_bbq', country: 'kr', cart: { name: 'Xe tokbokki', icon: '🌶️', blurb: '', menu: [], startInventory: [] }, shop: { name: 'Quán Hàn', cuisine: 'kr' }, shopLevel: 4, shopCost: 800 },
];

/** Dòng quán mặc định cho một phong cách quán (ván cũ chỉ lưu `cuisine`). */
export const DEFAULT_LINE: Record<CuisineId, string> = { vn: 'vn_pho', oc: 'vn_oc', jp: 'jp_ramen', kr: 'kr_bbq' };
