import type { CuisineId, RecipeDef } from './types';

/**
 * Thực đơn của cả 3 phong cách quán. Mỗi món thuộc đúng một quán (`cuisine`); người chơi chỉ thấy món của quán mình.
 * Thêm món mới: thêm 1 dòng `dish(...)` ở đây. Không cần sửa code nào khác
 * (muốn có model 3D riêng thì thêm vào DISHES trong src/ui/three/models.ts, không có thì quán hiện emoji).
 *
 * dish(quán, id, tên, biểu tượng, nguyên liệu "id:số lượng ...", độ khó (8..40), giá, cấp mở, tiền mở, độ ưa chuộng?)
 * cấp 1 + tiền 0 = món có sẵn từ đầu.
 */
/**
 * Số "phút nấu" bên dưới là ĐỘ KHÓ tương đối của món (8 = dễ nhất … 40 = khó nhất, giữ từ bản cũ).
 * `cookMinutes` đổi ra phút game sao cho bếp trưởng (tốc độ 1.6, chưa nâng cấp) nấu xong trong 4 → 10 giây thực.
 */
const COOK_EASY = 8;
const COOK_HARD = 40;
const COOK_SECONDS: [number, number] = [6, 15]; // bếp trưởng (tay nghề cao nhất) nấu mất chừng này giây thực; bếp phó, bếp phụ chậm hơn theo `StaffDef.speed`
const HEAD_CHEF_SPEED = 1.6;
const MINUTES_PER_SECOND = 1080 / 1800; // = balance.minutesPerSecond (1 giờ game = 100 giây thực, 1 ngày 05:00–23:00 = 30 phút thực)
function cookMinutes(difficulty: number): number {
  const k = Math.max(0, Math.min(1, (difficulty - COOK_EASY) / (COOK_HARD - COOK_EASY)));
  const seconds = COOK_SECONDS[0] + k * (COOK_SECONDS[1] - COOK_SECONDS[0]);
  return Math.round(seconds * MINUTES_PER_SECOND * HEAD_CHEF_SPEED * 100) / 100;
}

function dish(cuisine: CuisineId, id: string, name: string, icon: string, ingredients: string, cookTime: number, price: number, level: number, cost: number, popularity?: number): RecipeDef {
  return {
    id,
    name,
    icon,
    cuisine,
    ingredients: ingredients.split(' ').map((s) => {
      const [item, qty] = s.split(':');
      return { item, qty: Number(qty ?? 1) };
    }),
    cookTime: cookMinutes(cookTime),
    price,
    unlock: { level, cost },
    ...(popularity != null ? { popularity } : {}),
  };
}

export const recipes: RecipeDef[] = [
  // ---------- 🇻🇳 Quán Việt ----------
  // Xe hủ tiếu: 3 món có sẵn ở xe (cart.menu[0] + cart.free trong lines.ts: hủ tiếu gõ, mì gõ, mì gói trứng; ở Quán Việt vẫn phải mở bằng tiền); hủ tiếu khô + mì khô mở ở cấp người chơi 2, 200 xu. Món khô kèm chén nước lèo (water). Mọi món đều có bò viên.
  // Giá vốn (1 đơn vị mỗi thứ, giá gốc): hủ tiếu gõ / mì gõ / hủ tiếu khô / mì khô = 50 (sợi 4 + heo 14 + giá 2 + hành lá 2 + tỏi phi 4 + hành phi 4 + bò viên 20); mì gói trứng = 31 (mì 3 + trứng 4 + giá 2 + hành lá 2 + bò viên 20).
  dish('vn', 'hu_tieu_go', 'Hủ tiếu gõ', '🥢', 'hu_tieu_noodle pork bean_sprout scallion fried_garlic fried_shallot meatball water', 18, 65, 1, 60, 1.2),
  dish('vn', 'mi_go', 'Mì gõ', '🍜', 'fresh_noodle pork bean_sprout scallion fried_garlic fried_shallot meatball water', 18, 65, 1, 60, 1.2),
  dish('vn', 'mi_goi_trung', 'Mì gói trứng', '🍜', 'instant_noodle egg bean_sprout scallion meatball water', 12, 40, 1, 40),
  dish('vn', 'hu_tieu_kho', 'Hủ tiếu khô', '🥢', 'hu_tieu_noodle pork bean_sprout scallion fried_garlic fried_shallot meatball water', 20, 65, 2, 200, 1.1),
  dish('vn', 'hoanh_thanh_nuoc', 'Hoành thánh nước', '🥟', 'wonton_wrapper pork shrimp scallion fried_garlic water', 20, 72, 3, 300, 1.1),
  dish('vn', 'hoanh_thanh_kho', 'Hoành thánh khô', '🥟', 'wonton_wrapper pork shrimp scallion fried_garlic fried_shallot water', 22, 72, 3, 300, 1.1),
  dish('vn', 'mi_kho', 'Mì gõ khô', '🍝', 'fresh_noodle pork bean_sprout scallion fried_garlic fried_shallot meatball water', 20, 65, 2, 200, 1.1),
  dish('vn', 'egg_rice', 'Cơm trứng chiên', '🍳', 'rice oil egg:2', 15, 21, 1, 0),
  dish('vn', 'stir_cabbage', 'Rau cải xào', '🥗', 'cabbage:2 oil salt', 12, 20, 1, 0),
  dish('vn', 'tomato_soup', 'Canh cà chua trứng', '🍲', 'tomato:2 egg water', 18, 27, 1, 0),
  dish('vn', 'chicken_rice', 'Cơm gà', '🍛', 'rice chicken onion', 25, 38, 2, 150),
  // Xe bánh mì: bánh mì thịt (có sẵn ở xe), bánh bao thịt + xôi mặn (free ở xe), há cảo mở ở cấp người chơi 2 (200 xu, xe có thêm xửng hấp há cảo).
  // Giá vốn (1 đơn vị mỗi thứ, giá gốc): bánh mì thịt 38 (bánh mì 4 + heo 14 + dưa leo 4 + chả lụa 10 + pate 6); bánh bao thịt 19 (bột 2 + heo 14 + trứng cút 3);
  // xôi mặn 31 (nếp 0 + pate 6 + lạp xưởng 12 + trứng cút 3 + chả lụa 10); há cảo 25 (bột 2 + heo 14 + nấm mèo 5 + cà rốt 4).
  dish('vn', 'banh_mi', 'Bánh mì thịt', '🥖', 'bread pork cucumber cha_lua pate', 15, 50, 1, 60, 1.3),
  dish('vn', 'banh_bao', 'Bánh bao thịt', '🥟', 'flour pork quail_egg', 20, 30, 1, 50, 1.2),
  dish('vn', 'xoi_man', 'Xôi mặn', '🍚', 'glutinous_rice pate lap_xuong quail_egg cha_lua', 16, 45, 1, 50, 1.1),
  dish('vn', 'banh_mi_thit_nuong', 'Bánh mì thịt nướng', '🥖', 'bread pork:2 cucumber carrot herbs', 18, 70, 3, 300, 1.2),
  dish('vn', 'banh_mi_nuong', 'Bánh mì nướng đường phố', '🍞', 'bread pork herbs', 16, 58, 2, 200, 1.2),
  dish('vn', 'banh_day_kep_cha', 'Bánh dày kẹp chả', '🍘', 'glutinous_rice cha_lua:2 pate herbs', 15, 58, 3, 300, 1.1),
  dish('vn', 'ha_cao', 'Há cảo', '🥟', 'flour pork wood_ear carrot', 22, 40, 2, 200, 1.1),
  dish('vn', 'com_tam', 'Cơm tấm sườn', '🍱', 'rice pork egg fish_sauce', 28, 42, 2, 180, 1.3),
  dish('vn', 'braised_pork', 'Thịt kho trứng', '🥘', 'pork egg:2 fish_sauce', 30, 44, 2, 200),
  dish('vn', 'hu_tieu', 'Hủ tiếu Nam Vang', '🍜', 'hu_tieu_noodle pork shrimp bean_sprout water', 26, 50, 2, 250),
  dish('vn', 'flan', 'Bánh flan', '🍮', 'egg:2 milk:2', 20, 38, 3, 300, 0.7),
  dish('vn', 'fruit_plate', 'Đĩa trái cây', '🍉', 'orange apple mango', 8, 34, 10, 600, 0.8),
  dish('vn', 'che_chuoi', 'Chè chuối', '🍌', 'banana:2 milk', 14, 30, 11, 650, 0.7),
  dish('vn', 'fried_fish', 'Cá chiên sốt cà', '🐠', 'fish tomato:2 oil', 28, 50, 3, 350),
  dish('vn', 'pho', 'Phở bò', '🍜', 'noodle beef onion herbs water', 30, 58, 3, 400, 1.4),
  dish('vn', 'bun_bo', 'Bún bò Huế', '🌶️', 'rice_noodle beef pork chili herbs water', 32, 60, 3, 450, 1.2),
  dish('vn', 'com_gia_dinh', 'Cơm gia đình', '🍚', 'rice pork cabbage tomato egg', 40, 78, 4, 500, 1.1),
  dish('vn', 'chili_shrimp', 'Tôm rang ớt', '🍤', 'shrimp:3 chili onion', 25, 66, 4, 600),
  dish('vn', 'stir_squid', 'Mực xào sa tế', '🦑', 'squid:2 onion chili', 25, 68, 4, 600),
  dish('vn', 'chicken_curry', 'Cà ri gà', '🫕', 'chicken potato:2 carrot milk', 35, 72, 4, 650),
  dish('vn', 'shaking_beef', 'Bò lúc lắc', '🍖', 'beef:2 potato onion', 35, 96, 5, 1000),
  // Món từ nguyên liệu sạp thịt mới (chỉ bán ở quán, không lên xe). Cấp mở ≥ 10 khi dùng nguyên liệu rank 2 (Quán ăn), ≥ 20 khi có rank 3 (Nhà hàng). Sơ đồ: notes/so-do-mo-khoa-thit.html
  dish('vn', 'gio_ham_mang', 'Giò heo hầm măng', '🍖', 'pork_trotter:2 bamboo_shoot chili scallion water', 36, 82, 10, 1500),
  dish('vn', 'thit_luoc', 'Thịt luộc chấm mắm tôm', '🥓', 'pork_shank:2 cucumber shrimp_paste', 28, 62, 11, 1600),
  dish('vn', 'suon_xao_chua_ngot', 'Sườn xào chua ngọt', '🍖', 'pork_ribs:2 tomato scallion tapioca_starch', 32, 80, 12, 1800),
  dish('vn', 'canh_suon_khoai', 'Canh sườn nấu khoai', '🍲', 'pork_ribs corn potato carrot scallion water', 34, 82, 13, 2000),
  dish('vn', 'pho_nam_gau', 'Phở bò nạm gầu', '🍜', 'noodle beef_brisket:2 onion herbs scallion lime water', 34, 96, 14, 2200),
  dish('vn', 'bun_bo_gio_heo', 'Bún bò giò heo', '🌶️', 'rice_noodle beef_brisket pork_trotter chili herbs water', 36, 110, 16, 2800),
  dish('vn', 'thit_heo_quay', 'Thịt heo quay giòn bì', '🥓', 'pork_belly_low:2 cucumber herbs chili salt', 36, 82, 18, 3200),
  // Tiệm Hủ Tiếu Nam Vang (xe hủ tiếu lên hạng quán ăn, line vn_pho): chỉ bán ở tiệm đó, dùng nguyên liệu sẵn có
  ...[
    dish('vn', 'hu_tieu_nv_db', 'Hủ tiếu Nam Vang đặc biệt', '🍜', 'hu_tieu_noodle pork shrimp quail_egg bean_sprout scallion fried_garlic water', 24, 88, 10, 1500, 1.3),
    dish('vn', 'hu_tieu_bo_kho', 'Hủ tiếu bò kho', '🍲', 'hu_tieu_noodle beef_brisket:2 carrot herbs chili water', 30, 98, 10, 1600, 1.1),
    dish('vn', 'hu_tieu_sa_te', 'Hủ tiếu sa tế tôm mực', '🌶️', 'hu_tieu_noodle shrimp:2 squid chili lime herbs water', 28, 104, 11, 1800, 1.0),
    dish('vn', 'mi_xa_xiu', 'Mì xá xíu', '🍜', 'fresh_noodle pork_belly_low:2 bean_sprout scallion fried_shallot water', 24, 86, 11, 1800, 1.1),
    dish('vn', 'banh_canh_gio_heo', 'Bánh canh giò heo', '🍥', 'fresh_noodle pork_trotter:2 scallion herbs fried_shallot water', 32, 100, 12, 2000, 1.0),
    dish('vn', 'pha_lau', 'Phá lấu lòng heo', '🍢', 'pork_belly_low pork_trotter wood_ear chili lime', 30, 82, 12, 2000, 0.9),
    dish('vn', 'chao_long', 'Cháo lòng', '🥣', 'rice pork_bone pork_belly_low scallion fried_shallot water', 26, 76, 13, 2200, 0.9),
  ].map((r) => ({ ...r, line: 'vn_pho' })),
  // Tiệm Bánh Mì & Xôi (xe bánh mì lên hạng quán ăn, line vn_banhmi)
  ...[
    dish('vn', 'banh_mi_op_la', 'Bánh mì ốp la', '🍳', 'bread egg:2 pate cucumber herbs', 14, 78, 10, 1500, 1.4),
    dish('vn', 'banh_mi_xiu_mai', 'Bánh mì xíu mại', '🥖', 'bread meatball:2 tomato cucumber herbs', 18, 84, 10, 1600, 1.2),
    dish('vn', 'xoi_thap_cam', 'Xôi mặn thập cẩm', '🍚', 'glutinous_rice cha_lua lap_xuong quail_egg fried_shallot', 18, 80, 11, 1800, 1.1),
    dish('vn', 'xoi_xeo', 'Xôi xéo', '🍚', 'glutinous_rice mung_bean:2 fried_shallot oil', 16, 70, 11, 1800, 1.0),
    dish('vn', 'banh_cuon_nong', 'Bánh cuốn nóng', '🥟', 'rice_flour pork wood_ear fried_shallot herbs', 20, 76, 12, 2000, 1.0),
    dish('vn', 'ca_phe_sua_da', 'Cà phê sữa đá', '☕', 'coffee condensed_milk', 8, 36, 12, 1500, 1.2),
  ].map((r) => ({ ...r, line: 'vn_banhmi' })),
  dish('vn', 'thit_nuong_sa', 'Cơm thịt nướng sả', '🍱', 'rice pork_collar:2 lemongrass tomato cucumber fish_sauce', 30, 104, 20, 3600),
  // Món từ rau củ / trái cây hạng 3 của Chợ đầu mối (sạp rau củ). Cấp ≥ 20 vì nguyên liệu hạng 3.
  dish('vn', 'bo_xao_sa_ot', 'Bò xào sả ớt', '🥩', 'beef:2 lemongrass chili onion', 28, 98, 20, 3600),
  dish('vn', 'bo_xao_ot_chuong', 'Bò xào ớt chuông', '🫑', 'beef:2 bell_pepper onion tomato', 30, 102, 20, 3700),
  dish('vn', 'ca_tim_nuong', 'Cà tím nướng mỡ hành', '🍆', 'eggplant:2 scallion shrimp oil', 26, 86, 21, 3800),
  dish('vn', 'canh_bi_do_tom', 'Canh bí đỏ tôm', '🍲', 'pumpkin shrimp:2 scallion water', 24, 84, 21, 3800),
  dish('vn', 'canh_chua_ca_loc', 'Canh chua cá lóc', '🍲', 'ca_loc pineapple tomato bean_sprout herbs water', 34, 108, 22, 4200),
  dish('vn', 'sinh_to_bo', 'Sinh tố bơ', '🥑', 'avocado:2 milk condensed_milk', 8, 52, 20, 3200, 0.9),
  dish('vn', 'sinh_to_dau', 'Sinh tố dâu', '🍓', 'strawberry:2 milk condensed_milk', 8, 56, 20, 3300, 0.9),
  dish('vn', 'sinh_to_thanh_long', 'Sinh tố thanh long', '🐉', 'dragon_fruit:2 milk condensed_milk', 8, 50, 21, 3300, 0.8),
  dish('vn', 'nuoc_ep_dua_hau', 'Nước ép dưa hấu', '🍉', 'watermelon:2 lime', 6, 44, 20, 3000, 0.9),
  dish('vn', 'nuoc_ep_nho', 'Nước ép nho', '🍇', 'grape:2 lime', 6, 48, 21, 3100, 0.8),
  dish('vn', 'trai_cay_thap_cam', 'Đĩa trái cây thập cẩm', '🍍', 'pineapple watermelon dragon_fruit grape strawberry', 10, 90, 22, 3800, 0.8),
  // Món từ đồ khô hạng 3 của Chợ đầu mối (vang đỏ, bánh tráng, miến dong, nấm hương khô, hạt sen)
  dish('vn', 'bo_sot_vang', 'Bò sốt vang', '🍷', 'beef:2 red_wine carrot onion bread', 36, 128, 22, 4300),
  dish('vn', 'goi_cuon_tom_thit', 'Gỏi cuốn tôm thịt', '🥬', 'rice_paper shrimp pork rice_noodle herbs lettuce', 18, 84, 20, 3500),
  dish('vn', 'cha_gio', 'Chả giò', '🥟', 'rice_paper pork vermicelli wood_ear carrot oil', 26, 88, 20, 3600),
  dish('vn', 'mien_ga', 'Miến gà', '🍜', 'vermicelli chicken shiitake scallion herbs water', 28, 96, 21, 3900),
  dish('vn', 'ga_ham_nam_huong', 'Gà hầm nấm hương', '🍲', 'chicken:2 shiitake carrot scallion water', 32, 112, 22, 4200),
  dish('vn', 'canh_nam_thap_cam', 'Canh nấm thập cẩm', '🍲', 'shiitake mushroom wood_ear tofu scallion water', 22, 78, 21, 3700),
  dish('vn', 'che_hat_sen', 'Chè hạt sen', '🍮', 'lotus_seed:2 coconut_milk condensed_milk', 16, 56, 21, 3400, 0.8),
  dish('vn', 'ga_ham_hat_sen', 'Gà hầm hạt sen', '🍲', 'chicken:2 lotus_seed carrot scallion water', 30, 114, 23, 4400),
  dish('vn', 'bo_kho_banh_mi', 'Bò kho bánh mì', '🥘', 'bread beef_brisket beef_oxtail carrot onion herbs scallion', 40, 150, 22, 4200),
  dish('vn', 'duoi_bo_ham_vang', 'Đuôi bò hầm vang', '🍲', 'beef_oxtail:2 red_wine carrot potato scallion', 42, 160, 24, 4800),

  // ---------- 🇯🇵 Quán Nhật ----------
  dish('jp', 'onigiri', 'Cơm nắm onigiri', '🍙', 'rice seaweed salt', 12, 16, 1, 0, 1.2),
  dish('jp', 'tamagoyaki', 'Trứng cuộn tamagoyaki', '🍳', 'egg:2 soy_sauce oil', 15, 20, 1, 0),
  dish('jp', 'fruit_sando', 'Sandwich trái cây', '🥪', 'bread orange apple milk', 10, 32, 10, 600, 0.8),
  dish('jp', 'miso_soup', 'Súp miso', '🥣', 'tofu seaweed miso water', 15, 20, 1, 0),
  dish('jp', 'maki', 'Cơm cuộn maki', '🍣', 'rice seaweed cucumber fish', 22, 36, 2, 150, 1.2),
  dish('jp', 'teriyaki', 'Gà teriyaki', '🍗', 'chicken soy_sauce rice', 25, 40, 2, 200),
  dish('jp', 'katsu_sando', 'Sandwich heo chiên xù', '🥪', 'bread pork flour', 22, 50, 3, 300),
  dish('jp', 'sushi_salmon', 'Sushi cá hồi', '🍣', 'rice salmon', 20, 48, 3, 300, 1.4),
  dish('jp', 'tempura', 'Tôm tempura', '🍤', 'shrimp:2 flour oil', 24, 50, 3, 350),
  dish('jp', 'ramen', 'Mì ramen', '🍜', 'wheat_noodle pork egg miso water', 32, 58, 3, 400, 1.4),
  dish('jp', 'udon', 'Mì udon nấm', '🍲', 'wheat_noodle mushroom soy_sauce water', 26, 46, 3, 350),
  // Xe mì ramen (cart.menu trong lines.ts). Giá vốn (1 đơn vị mỗi thứ): miso ramen 22 (mì 4 + heo 14 + trứng 4); ramen shoyu 24 (mì 4 + heo 14 + trứng 4 + hành lá 2);
  // ramen tonkotsu 38 (mì 4 + heo 28 + trứng 4 + hành lá 2); gyoza 20 (bột 2 + heo 14 + cải 4); oden 11 (củ cải 3 + đậu phụ 4 + trứng 4); karaage 14 (gà 12 + bột 2); soba lạnh 7 (mì 4 + rong biển 3).
  dish('jp', 'shoyu_ramen', 'Ramen shoyu', '🍜', 'wheat_noodle pork egg soy_sauce scallion water', 28, 52, 2, 200, 1.2),
  dish('jp', 'tonkotsu_ramen', 'Ramen tonkotsu', '🍜', 'wheat_noodle pork:2 egg scallion water', 34, 68, 3, 400, 1.3),
  dish('jp', 'gyoza', 'Há cảo gyoza', '🥟', 'flour pork cabbage oil', 22, 40, 2, 150, 1.1),
  dish('jp', 'oden', 'Oden nồi nóng', '🍢', 'daikon tofu egg soy_sauce water', 20, 36, 2, 150),
  dish('jp', 'karaage', 'Gà chiên karaage', '🍗', 'chicken flour oil soy_sauce', 22, 44, 3, 300, 1.2),
  // Xe xiên nướng (yakitori). Giá vốn: xiên rau 8 (nấm 5 + hành tây 3); negima 14 (gà 12 + hành lá 2); tsukune 18 (gà 12 + trứng 4 + bột 2);
  // xúc xích bạch tuộc 12; butabara 16 (heo 14 + hành lá 2); xiên tôm 18; mực nướng 13; kushikatsu 20 (heo 14 + bột 2 + trứng 4); xiên cá hồi 18; xiên bò 23 (bò 20 + hành tây 3).
  dish('jp', 'yasai_kushi', 'Xiên rau củ nướng', '🍄', 'mushroom onion salt', 12, 22, 1, 50),
  dish('jp', 'negima', 'Xiên gà hành negima', '🍢', 'chicken scallion soy_sauce', 16, 32, 1, 60, 1.3),
  dish('jp', 'tsukune', 'Xiên gà viên tsukune', '🍡', 'chicken egg flour soy_sauce', 18, 36, 1, 60, 1.2),
  dish('jp', 'butabara', 'Xiên ba chỉ heo', '🥓', 'pork scallion salt', 18, 38, 2, 150, 1.2),
  dish('jp', 'ebi_kushi', 'Xiên tôm nướng', '🍤', 'shrimp:2 salt', 16, 40, 2, 200),
  dish('jp', 'ika_yaki', 'Mực nướng nước tương', '🦑', 'squid soy_sauce', 20, 42, 2, 200, 1.1),
  dish('jp', 'kushikatsu', 'Xiên chiên xù kushikatsu', '🍢', 'pork flour egg oil', 24, 46, 3, 300, 1.1),
  dish('jp', 'sake_kushi', 'Xiên cá hồi nướng', '🐟', 'salmon salt', 18, 46, 3, 300),
  dish('jp', 'gyu_kushi', 'Xiên bò nướng', '🥩', 'beef onion soy_sauce', 24, 58, 3, 400, 1.2),
  dish('jp', 'zaru_soba', 'Mì lạnh zaru soba', '🍝', 'wheat_noodle seaweed soy_sauce water', 14, 34, 2, 120, 0.9),
  dish('jp', 'takoyaki', 'Bánh takoyaki', '🐙', 'flour octopus egg', 24, 54, 4, 500, 1.1),
  // Xe takoyaki / okonomiyaki. Giá vốn: yakisoba 26 (mì 4 + heo 14 + cải 4 + cà rốt 4); takoyaki 20 (bột 2 + bạch tuộc 14 + trứng 4);
  // okonomiyaki 29 (bột 2 + cải 4 + trứng 4 + heo 14 + cá bào 5); bánh mì kẹp yakisoba 12; tonpeiyaki 26;
  // takoyaki phô mai 28; okonomiyaki hải sản 32; modanyaki 33; okonomiyaki mochi phô mai 27.
  dish('jp', 'yakisoba', 'Mì xào yakisoba', '🍝', 'wheat_noodle pork cabbage carrot oil', 22, 48, 1, 60, 1.2),
  dish('jp', 'okonomiyaki', 'Bánh xèo okonomiyaki', '🥞', 'flour cabbage egg pork katsuobushi', 28, 58, 1, 80, 1.2),
  dish('jp', 'yakisoba_pan', 'Bánh mì kẹp yakisoba', '🌭', 'bread wheat_noodle cabbage', 12, 30, 2, 100),
  dish('jp', 'tonpeiyaki', 'Trứng cuộn ba chỉ tonpeiyaki', '🍳', 'pork egg:2 cabbage', 18, 46, 2, 150),
  dish('jp', 'cheese_takoyaki', 'Takoyaki phô mai', '🧀', 'flour octopus egg cheese', 26, 64, 2, 200, 1.2),
  dish('jp', 'seafood_okonomi', 'Okonomiyaki hải sản', '🦐', 'flour cabbage egg shrimp squid', 30, 68, 3, 300),
  dish('jp', 'modanyaki', 'Okonomiyaki kẹp mì modanyaki', '🥞', 'flour cabbage egg pork wheat_noodle katsuobushi', 32, 72, 3, 350, 1.1),
  dish('jp', 'mochi_okonomi', 'Okonomiyaki mochi phô mai', '🍡', 'flour cabbage egg rice_cake cheese', 30, 66, 3, 350),
  dish('jp', 'katsudon', 'Cơm heo chiên xù', '🍛', 'rice pork egg flour', 32, 66, 4, 600),
  dish('jp', 'sashimi', 'Sashimi thập cẩm', '🐟', 'salmon:2 fish', 22, 84, 4, 700),
  dish('jp', 'gyudon', 'Cơm bò gyudon', '🥩', 'rice beef:2 onion soy_sauce', 32, 92, 5, 1000),
  // Món từ nguyên liệu sạp thịt mới (xem ghi chú ở phần Việt)
  dish('jp', 'tonkatsu', 'Tonkatsu heo chiên xù', '🍖', 'pork_loin flour egg cabbage', 30, 78, 10, 1500),
  dish('jp', 'buta_kakuni', 'Ba chỉ om buta kakuni', '🥘', 'pork_belly_low:2 soy_sauce scallion', 38, 92, 14, 2200),
  dish('jp', 'niku_udon', 'Udon thịt bò niku', '🍜', 'wheat_noodle beef_brisket onion scallion soy_sauce water', 34, 96, 17, 2800),
  dish('jp', 'shogayaki', 'Heo xào gừng shogayaki', '🍛', 'rice pork_collar cabbage cucumber soy_sauce', 28, 104, 20, 3600),
  dish('jp', 'gyu_steak', 'Bò áp chảo gyu steak', '🥩', 'beef_striploin cabbage soy_sauce', 30, 170, 23, 4500),

  // ---------- 🇰🇷 Quán Hàn ----------
  dish('kr', 'kimbap', 'Cơm cuộn kimbap', '🍙', 'rice seaweed carrot egg danmuji', 18, 28, 1, 0, 1.2),
  dish('kr', 'kimchi', 'Kimchi cải thảo', '🥬', 'cabbage:2 chili gochujang', 12, 21, 1, 0),
  dish('kr', 'gyeran_jjim', 'Trứng hấp gyeran-jjim', '🥚', 'egg:2 water salt', 15, 20, 1, 0),
  dish('kr', 'hwachae', 'Trà trái cây hwachae', '🍹', 'apple orange banana water', 8, 33, 12, 700, 0.8),
  dish('kr', 'tteokbokki', 'Tokbokki', '🍢', 'rice_cake:2 eomuk gochujang onion', 20, 38, 2, 150, 1.4),
  // Xe tokbokki (dòng kr_bbq). Giá vốn: canh chả cá 15 (eomuk 12 + củ cải 3); tokbokki 17 (bánh gạo 8 + eomuk 6 + hành tây 3); kimbap 14;
  // xiên xúc xích bánh gạo 16; rabokki 17 (bánh gạo 4 + mì gói 3 + eomuk 6 + trứng 4); tôm chiên 20; rong biển cuộn miến 8; ớt chiên nhồi thịt 19;
  // há cảo chiên 20; corn dog 22; gà xiên dakkochi 14.
  dish('kr', 'eomuk_guk', 'Chả cá xiên nước dùng', '🍢', 'eomuk:2 daikon water', 12, 30, 1, 50, 1.2),
  dish('kr', 'sotteok', 'Xiên xúc xích bánh gạo', '🍡', 'sausage rice_cake gochujang oil', 14, 34, 1, 60, 1.2),
  dish('kr', 'rabokki', 'Rabokki (tokbokki mì gói)', '🍜', 'rice_cake instant_noodle eomuk egg gochujang', 22, 42, 2, 150, 1.2),
  dish('kr', 'twigim_ebi', 'Tôm chiên twigim', '🍤', 'shrimp:2 flour oil', 18, 44, 2, 150),
  dish('kr', 'gimmari', 'Rong biển cuộn miến chiên', '🌯', 'seaweed glass_noodle flour oil', 16, 26, 2, 120),
  dish('kr', 'gun_mandu', 'Há cảo chiên gun-mandu', '🥟', 'flour pork cabbage oil', 20, 40, 2, 150, 1.1),
  dish('kr', 'corn_dog', 'Corn dog phô mai', '🌭', 'sausage cheese flour oil', 20, 50, 3, 300, 1.3),
  dish('kr', 'dakkochi', 'Gà xiên nướng dakkochi', '🍢', 'chicken scallion gochujang', 22, 46, 3, 300, 1.1),
  dish('kr', 'kr_fried_chicken', 'Gà rán Hàn Quốc', '🍗', 'chicken flour oil gochujang', 28, 46, 2, 250, 1.4),
  dish('kr', 'gilgeori_toast', 'Bánh mì nướng đường phố', '🍞', 'bread egg cabbage', 15, 30, 2, 150, 1.2),
  dish('kr', 'ramyeon', 'Mì cay ramyeon', '🍜', 'wheat_noodle egg chili water', 22, 38, 2, 200),
  dish('kr', 'kimchi_stew', 'Canh kimchi jjigae', '🍲', 'cabbage pork tofu gochujang', 30, 50, 3, 350),
  dish('kr', 'bibimbap', 'Cơm trộn bibimbap', '🥗', 'rice egg carrot mushroom beef', 30, 58, 3, 400, 1.2),
  dish('kr', 'sundubu', 'Canh đậu phụ non cay', '🥘', 'tofu:2 shrimp egg gochujang', 28, 54, 3, 400),
  dish('kr', 'bulgogi', 'Bò nướng bulgogi', '🥩', 'beef onion soy_sauce', 32, 72, 4, 600, 1.1),
  dish('kr', 'samgyeopsal', 'Ba chỉ nướng', '🥓', 'pork:2 cabbage', 30, 66, 4, 550),
  dish('kr', 'pajeon', 'Bánh xèo hải sản pajeon', '🥞', 'flour squid shrimp egg', 30, 80, 5, 900),
  dish('kr', 'galbijjim', 'Sườn bò om galbi-jjim', '🍖', 'beef:2 carrot potato soy_sauce', 40, 98, 5, 1100),
  // Món từ nguyên liệu sạp thịt mới (xem ghi chú ở phần Việt)
  dish('kr', 'bossam', 'Heo luộc cuốn bossam', '🥬', 'pork_shank:2 lettuce cabbage gochujang', 30, 86, 10, 1500),
  dish('kr', 'dwaeji_galbi', 'Sườn heo nướng dwaeji galbi', '🍖', 'pork_ribs:2 gochujang lettuce', 32, 90, 12, 1800),
  dish('kr', 'jokbal', 'Giò heo om jokbal', '🐖', 'pork_trotter:2 soy_sauce scallion chili', 38, 96, 15, 2400),
  dish('kr', 'galbi_tang', 'Canh sườn galbi-tang', '🍲', 'pork_ribs pork_bone daikon scallion water', 36, 92, 18, 3200),
  dish('kr', 'jeyuk_bokkeum', 'Heo xào cay jeyuk bokkeum', '🌶️', 'pork_collar:2 gochujang onion scallion', 30, 110, 20, 3600),
  dish('kr', 'kkori_gomtang', 'Canh đuôi bò kkori gomtang', '🍲', 'beef_oxtail:2 daikon scallion water', 44, 165, 24, 4800),

  // ---------- 🐚 Quán Ốc (vỉa hè) ----------
  dish('oc', 'tom_nuong', 'Tôm nướng', '🍤', 'shrimp:4 chili salt', 16, 62, 3, 300),
  dish('oc', 'ngheu_hap_thai', 'Nghêu hấp thái', '🍲', 'ngheu:4 chili water', 16, 48, 1, 0),
  dish('oc', 'hau_nuong_mo_hanh', 'Hàu nướng mỡ hành', '🦪', 'hau:3 scallion oil', 15, 58, 2, 200),
  dish('oc', 'mi_xao_oc_mong_tay', 'Mì xào ốc móng tay', '🍝', 'wheat_noodle oc_mong_tay:2 cabbage oil', 22, 46, 1, 0),
  dish('oc', 'oc_bu_nhoi_thit', 'Ốc bươu nhồi thịt', '🐌', 'oc_bu:3 pork onion', 30, 60, 1, 0),
  dish('oc', 'so_diep_nuong_mo_hanh', 'Sò điệp nướng mỡ hành', '🐚', 'so_diep:3 scallion oil', 18, 66, 2, 200),
  dish('oc', 'hau_nuong_pho_mai', 'Hàu nướng phô mai', '🧀', 'hau:3 cheese', 20, 66, 2, 200),
  dish('oc', 'so_diep_nuong_pho_mai', 'Sò điệp nướng phô mai', '🧀', 'so_diep:3 cheese', 22, 74, 2, 200),
  dish('oc', 'oc_len_xao_dua', 'Ốc len xào dừa', '🐌', 'oc_len:3 coconut_milk chili', 22, 56, 1, 0),
  dish('oc', 'ca_nuong_moi', 'Cá nướng mọi', '🐟', 'ca_loc:2 scallion chili salt', 30, 84, 3, 300),
  dish('oc', 'oc_huong_sot_pho_mai', 'Ốc hương sốt phô mai', '🐚', 'oc_huong:3 cheese milk', 28, 78, 3, 300),
];

/**
 * Món hợp mùa (0 Xuân, 1 Hạ, 2 Thu, 3 Đông): đúng mùa bán đắt hơn (`balance.seasons.dishBonus`).
 * Xuân món tươi mát, Hạ món lạnh / trái cây, Thu món nướng / om, Đông món nước nóng.
 */
const SEASONAL: Record<string, number[]> = {
  // Quán Việt
  banh_mi: [0], banh_day_kep_cha: [0], banh_mi_thit_nuong: [2], banh_mi_nuong: [2], hoanh_thanh_kho: [1], hoanh_thanh_nuoc: [3], stir_cabbage: [0], com_tam: [0],
  che_chuoi: [1], fruit_plate: [1], flan: [1],
  braised_pork: [2], chicken_curry: [2], shaking_beef: [2],
  pho: [3], bun_bo: [3], hu_tieu: [3], tomato_soup: [3],
  // Quán Nhật
  onigiri: [0], maki: [0], sushi_salmon: [0],
  fruit_sando: [1], sashimi: [1], takoyaki: [1],
  teriyaki: [2], gyudon: [2], katsudon: [2],
  ramen: [3], udon: [3], miso_soup: [3], shoyu_ramen: [3], tonkotsu_ramen: [3], oden: [3],
  gyoza: [2], karaage: [1], zaru_soba: [1],
  yasai_kushi: [0], negima: [2], tsukune: [2], butabara: [2], ebi_kushi: [1], ika_yaki: [1], kushikatsu: [3], sake_kushi: [0], gyu_kushi: [2],
  yakisoba: [1], okonomiyaki: [2], yakisoba_pan: [0], tonpeiyaki: [3], cheese_takoyaki: [3], seafood_okonomi: [1], modanyaki: [2], mochi_okonomi: [3],
  // Quán Hàn
  kimbap: [0], bibimbap: [0], pajeon: [0],
  hwachae: [1], kr_fried_chicken: [1],
  samgyeopsal: [2], bulgogi: [2], galbijjim: [2],
  kimchi_stew: [3], sundubu: [3], ramyeon: [3],
  eomuk_guk: [3], sotteok: [2], rabokki: [3], twigim_ebi: [1], gimmari: [0], gun_mandu: [3], corn_dog: [2], dakkochi: [2],
  // Quán Ốc
  so_diep_nuong_mo_hanh: [0], mi_xao_oc_mong_tay: [0],
  ca_nuong_moi: [2], oc_len_xao_dua: [3], tom_nuong: [1], ngheu_hap_thai: [1], hau_nuong_mo_hanh: [1],
  oc_bu_nhoi_thit: [2], so_diep_nuong_pho_mai: [2],
  hau_nuong_pho_mai: [3], oc_huong_sot_pho_mai: [3],
};
for (const r of recipes) if (SEASONAL[r.id]) r.seasons = SEASONAL[r.id];
