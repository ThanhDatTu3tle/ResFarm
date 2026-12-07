import type { StallDef } from './types';

/** Thêm sạp: thêm 1 mục ở đây - khu chợ 3D tự dựng thêm sạp, bảng tên (= name) và bày hàng theo `items`. */
export const stalls: StallDef[] = [
  { id: 'meat', name: 'Thịt bò/lợn cô Bủm', icon: '🥩', markup: 1, calls: ['Thịt heo tươi ngon đây các cô chú anh chị ơi!', 'Mua gì anh chị ơi?', 'Bò mới về sáng nay nè!', 'Gà ta chắc thịt lắm nha!', 'Lấy nhiêu cô chặt cho nè!'], items: ['beef', 'meatball', 'pate', 'pork', 'chicken', 'sausage', 'cha_lua', 'lap_xuong', 'drumstick', 'pork_belly', 'pork_chop', 'ham', 'beef_shank', 'beef_belly', 'whole_chicken', 'pork_knuckle', 'pork_bone', 'beef_ribs', 'steak', 'tenderloin', 'tbone'], interior: 'butcher' },
  { id: 'produce', name: 'Sạp rau củ quả cậu Ba', icon: '🥬', interior: 'crates', markup: 1, calls: ['Rau mới hái sáng nay nè!', 'Cà chua đỏ au, ngọt lắm!', 'Trứng gà ta đây cô chú ơi!', 'Mua gì em lấy cho!', 'Trái cây ngọt lịm nè!'], items: ['cabbage', 'lettuce', 'tomato', 'onion', 'carrot', 'potato', 'chili', 'cucumber', 'mushroom', 'wood_ear', 'egg', 'orange', 'apple', 'mango', 'banana', 'scallion', 'bean_sprout', 'herbs', 'daikon'] }, // trái cây: mùa Đông vườn nghỉ vẫn mua được
  { id: 'seafood', name: 'Hải sản Tuyết Nhung', icon: '🦐', markup: 1, calls: ['Tôm cá còn tươi rói nè!', 'Ốc hương, sò điệp mới về!', 'Cân đủ, giá mềm nha!', 'Mua gì chị cân cho!', 'Hàu béo lắm nè, lựa đi!'], items: ['fish', 'shrimp', 'squid', 'salmon', 'oc_huong', 'oc_mong_tay', 'so_diep', 'ngheu', 'hau', 'oc_bu', 'oc_len', 'ca_loc', 'octopus', 'eomuk'], standee: 'Chuyên các loại ốc', interior: 'tanks', baskets: ['oc_mong_tay', 'so_diep', 'ngheu', 'hau', 'oc_bu'] },
  { id: 'dry', name: 'Chuyên đồ khô, mì, bún, phở', icon: '🍥', interior: 'dry', markup: 1, calls: ['Bún phở mới tráng sáng nay!', 'Mì, bánh gạo đủ loại nè!', 'Phô mai, đậu phụ đây!', 'Mua gì cứ hỏi nha!'], items: ['noodle', 'hu_tieu_noodle', 'fresh_noodle', 'instant_noodle', 'fried_garlic', 'fried_shallot', 'quail_egg', 'cha_bong', 'rice_noodle', 'wheat_noodle', 'rice_cake', 'tofu', 'seaweed', 'flour', 'bread', 'milk', 'cheese', 'wonton_wrapper', 'coconut_milk', 'katsuobushi', 'glass_noodle', 'danmuji'] },
  // Tiệm ăn vặt cạnh quầy đồ khô + hàng rong trên vỉa hè: chỉ bán đồ ăn cho cả đội giờ nghỉ (không bán nguyên liệu).
  // Năng lượng hồi tăng dần: cà phê < bánh tráng < hủ tiếu < Tiệm 25caaaaa.
  {
    id: 'snack', name: 'Tiệm 25caaaaa', icon: '🧋', markup: 1, calls: ['Trà sữa mới pha đây!', 'Cả đội ghé làm ly nước nè!', 'Mời vào, mời vào!'], kind: 'kiosk', items: [], seats: 10, // 5 bàn tròn × 2 ghế đẩu bên trong tiệm
    menu: [
      { name: 'Matcha đá xay', icon: '🍵', price: 30, energy: 16 },
      { name: 'Xiên que chiên', icon: '🍢', price: 34, energy: 18 },
      { name: 'Combo gà rán khoai', icon: '🍗', price: 42, energy: 22 },
      { name: 'Mì Ý sốt bò bằm', icon: '🍝', price: 38, energy: 20 },
    ],
  },
  {
    id: 'hutieu', name: 'Hủ tiếu gõ chú Tư', icon: '🍜', markup: 1, calls: ['Hủ tiếu gõ đâyyy!', 'Cóc cóc… hủ tiếu nóng hổi!', 'Thêm trứng không con?'], kind: 'cart', spot: { x: -8.5, z: 6.4 }, items: [],
    menu: [
      { name: 'Hủ tiếu gõ', icon: '🍜', price: 22, energy: 13 },
      { name: 'Hủ tiếu khô', icon: '🥢', price: 24, energy: 14 },
      { name: 'Mì xào giòn', icon: '🍝', price: 27, energy: 15 },
    ],
  },
  {
    id: 'banhtrang', name: 'Bánh tráng trộn', icon: '🥢', markup: 1, calls: ['Bánh tráng trộn đây!', 'Cay cay giòn giòn nè!', 'Trộn liền tay nha!'], kind: 'pole', spot: { x: 4.7, z: 7.3 }, items: [],
    menu: [
      { name: 'Bánh tráng trộn', icon: '🥗', price: 14, energy: 9 },
      { name: 'Bánh tráng nướng', icon: '🍕', price: 16, energy: 10 },
      { name: 'Bánh tráng cuốn', icon: '🌯', price: 18, energy: 11 },
    ],
  },
  {
    id: 'cafe', name: 'Cà phê dạo', icon: '☕', markup: 1, calls: ['Cà phê sữa đá đây!', 'Cà phê nóng đây cô chú ơi!', 'Ghé làm ly cho tỉnh nè!'], kind: 'bike', spot: { x: -4.2, z: 7.4 }, items: [],
    menu: [
      { name: 'Cà phê sữa đá', icon: '☕', price: 8, energy: 5 },
      { name: 'Bạc xỉu', icon: '🥛', price: 9, energy: 6 },
      { name: 'Bánh mì que', icon: '🥖', price: 10, energy: 7 },
    ],
  },
];
