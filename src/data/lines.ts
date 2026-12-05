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
      menu: ['hu_tieu_go', 'mi_go', 'mi_goi_trung', 'hu_tieu_kho', 'mi_kho', 'hoanh_thanh_nuoc', 'hoanh_thanh_kho'],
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
      menu: ['banh_mi', 'banh_bao', 'xoi_man', 'ha_cao', 'banh_mi_thit_nuong', 'banh_day_kep_cha'],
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
      menu: ['ngheu_hap_thai', 'mi_xao_oc_mong_tay', 'oc_len_xao_dua', 'oc_bu_nhoi_thit', 'so_diep_nuong_mo_hanh', 'so_diep_nuong_pho_mai', 'hau_nuong_pho_mai', 'hau_nuong_mo_hanh', 'oc_huong_sot_pho_mai', 'tom_nuong', 'ca_nuong_moi'],
      startInventory: [{ item: 'ngheu', qty: 36 }, { item: 'chili', qty: 18 }, { item: 'wheat_noodle', qty: 12 }, { item: 'oc_mong_tay', qty: 12 }, { item: 'oc_bu', qty: 18 }, { item: 'oc_len', qty: 18 }, { item: 'coconut_milk', qty: 6 }, { item: 'pork', qty: 12 }, { item: 'onion', qty: 12 }, { item: 'cabbage', qty: 12 }],
    },
    shop: { name: 'Quán Việt', cuisine: 'vn' },
    shopLevel: 10,
    shopCost: 2000,
  },
    {
    id: 'jp_ramen',
    country: 'jp',
    cart: {
      name: 'Xe mì ramen',
      icon: '🍥',
      ready: true,
      blurb: 'Xe yatai gỗ mái ngói thanh, đèn lồng giấy và rèm noren - nồi nước dùng ninh xương nghi ngút, múc từng tô ramen nóng hổi.',
      kind: 'ramen',
      sign: 'Ramen · Udon · Cơm nắm',
      free: ['ramen'],
      menu: ['miso_soup', 'onigiri', 'tamagoyaki', 'ramen', 'shoyu_ramen', 'tonkotsu_ramen', 'udon', 'gyoza', 'oden', 'karaage', 'zaru_soba'],
      startInventory: [{ item: 'wheat_noodle', qty: 30 }, { item: 'pork', qty: 30 }, { item: 'egg', qty: 36 }, { item: 'tofu', qty: 18 }, { item: 'seaweed', qty: 30 }, { item: 'scallion', qty: 24 }, { item: 'flour', qty: 18 }, { item: 'cabbage', qty: 12 }, { item: 'daikon', qty: 12 }, { item: 'chicken', qty: 12 }, { item: 'mushroom', qty: 12 }],
    },
    shop: { name: 'Quán Nhật', cuisine: 'jp' },
    shopLevel: 10,
    shopCost: 2000,
  },
  {
    id: 'jp_yakitori',
    country: 'jp',
    cart: {
      name: 'Xe xiên nướng',
      icon: '🍢',
      ready: true,
      blurb: 'Quầy gỗ đen đèn ô cửa sáng rực, thẻ menu treo lủng lẳng - khay xiên bày kín mặt quầy, than hồng xèo xèo khói thơm.',
      kind: 'yakitori',
      sign: 'Yakitori · Xiên nướng · Xiên chiên',
      free: ['negima', 'tsukune'],
      menu: ['yasai_kushi', 'negima', 'tsukune', 'yaki_onigiri', 'tako_sausage', 'butabara', 'ebi_kushi', 'ika_yaki', 'kushikatsu', 'sake_kushi', 'gyu_kushi'],
      startInventory: [{ item: 'chicken', qty: 36 }, { item: 'scallion', qty: 24 }, { item: 'mushroom', qty: 18 }, { item: 'onion', qty: 18 }, { item: 'egg', qty: 18 }, { item: 'flour', qty: 18 }, { item: 'sausage', qty: 12 }, { item: 'pork', qty: 12 }],
    },
    shop: { name: 'Quán Nhật', cuisine: 'jp' },
    shopLevel: 10,
    shopCost: 2000,
  },
  {
    id: 'jp_takoyaki',
    country: 'jp',
    cart: {
      name: 'Xe takoyaki',
      icon: '🐙',
      ready: true,
      blurb: 'Xe yatai đỏ mái ngói xanh, chú bạch tuộc đội khăn trên nóc - khuôn gang lỗ tròn xèo xèo, bánh xèo okonomiyaki trên chảo phẳng.',
      kind: 'takoyaki',
      sign: 'Takoyaki · Okonomiyaki · Yakisoba',
      free: ['takoyaki', 'okonomiyaki'],
      menu: ['yakisoba', 'takoyaki', 'okonomiyaki', 'yakisoba_pan', 'tonpeiyaki', 'negi_takoyaki', 'cheese_takoyaki', 'seafood_okonomi', 'modanyaki', 'mochi_okonomi'],
      startInventory: [{ item: 'octopus', qty: 30 }, { item: 'flour', qty: 36 }, { item: 'egg', qty: 36 }, { item: 'cabbage', qty: 30 }, { item: 'pork', qty: 24 }, { item: 'katsuobushi', qty: 18 }, { item: 'wheat_noodle', qty: 18 }, { item: 'carrot', qty: 12 }],
    },
    shop: { name: 'Quán Nhật', cuisine: 'jp' },
    shopLevel: 10,
    shopCost: 2000,
  },
  {
    id: 'kr_bbq',
    country: 'kr',
    cart: {
      name: 'Xe tokbokki',
      icon: '🌶️',
      ready: true,
      blurb: 'Xe inox dưới bảng gỗ 떡볶이 김밥 sáng đèn - chảo tokbokki đỏ au sôi sùng sục, nồi chả cá xiên nghi ngút, khay đồ chiên vàng giòn bày kín quầy.',
      kind: 'tteokbokki',
      sign: 'Tokbokki · Kimbap · Đồ chiên',
      free: ['tteokbokki', 'kimbap'],
      menu: ['eomuk_guk', 'tteokbokki', 'kimbap', 'sotteok', 'rabokki', 'twigim_ebi', 'gimmari', 'gun_mandu', 'gochu_twigim', 'corn_dog', 'dakkochi'],
      startInventory: [{ item: 'rice_cake', qty: 36 }, { item: 'eomuk', qty: 36 }, { item: 'onion', qty: 18 }, { item: 'seaweed', qty: 24 }, { item: 'carrot', qty: 18 }, { item: 'egg', qty: 24 }, { item: 'danmuji', qty: 18 }, { item: 'daikon', qty: 12 }],
    },
    shop: { name: 'Quán Hàn', cuisine: 'kr' },
    shopLevel: 10,
    shopCost: 2000,
  },
];

/** Dòng quán mặc định cho một phong cách quán (ván cũ chỉ lưu `cuisine`). */
export const DEFAULT_LINE: Record<CuisineId, string> = { vn: 'vn_pho', oc: 'vn_oc', jp: 'jp_ramen', kr: 'kr_bbq' };
