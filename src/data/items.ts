import type { ItemDef } from './types';

/** Thêm nguyên liệu mới: thêm 1 dòng ở đây, rồi cho nó một nguồn (sạp chợ hoặc producer). */
export const items: ItemDef[] = [
  // Nguyên liệu mặc định - không bao giờ hết
  { id: 'rice', name: 'Gạo', icon: '🍚', category: 'staple', infinite: true, basePrice: 0 },
  { id: 'water', name: 'Nước', icon: '💧', category: 'staple', infinite: true, basePrice: 0 },
  { id: 'oil', name: 'Dầu ăn', icon: '🫗', category: 'staple', infinite: true, basePrice: 0 },
  { id: 'salt', name: 'Muối', icon: '🧂', category: 'staple', infinite: true, basePrice: 0 },
  { id: 'fish_sauce', name: 'Nước mắm', icon: '🍶', category: 'staple', infinite: true, basePrice: 0 },
  { id: 'soy_sauce', name: 'Nước tương', icon: '🫙', category: 'staple', infinite: true, basePrice: 0 },
  { id: 'glutinous_rice', name: 'Gạo nếp', icon: '🍚', category: 'staple', infinite: true, basePrice: 0, countries: ['vn'] },
  { id: 'miso', name: 'Tương miso', icon: '🥣', category: 'staple', infinite: true, basePrice: 0 },
  { id: 'gochujang', name: 'Tương ớt Hàn', icon: '🥫', category: 'staple', infinite: true, basePrice: 0 },

  // Rau củ
  { id: 'lettuce', name: 'Xà lách', icon: '🥬', category: 'vegetable', basePrice: 5 },
  { id: 'cabbage', name: 'Rau cải', icon: '🥬', category: 'vegetable', basePrice: 4 },
  { id: 'tomato', name: 'Cà chua', icon: '🍅', category: 'vegetable', basePrice: 5 },
  { id: 'onion', name: 'Hành tây', icon: '🧅', category: 'vegetable', basePrice: 3 },
  { id: 'carrot', name: 'Cà rốt', icon: '🥕', category: 'vegetable', basePrice: 4 },
  { id: 'potato', name: 'Khoai tây', icon: '🥔', category: 'vegetable', basePrice: 4 },
  { id: 'chili', name: 'Ớt', icon: '🌶️', category: 'vegetable', basePrice: 3 },
  { id: 'cucumber', name: 'Dưa leo', icon: '🥒', category: 'vegetable', basePrice: 4 },
  { id: 'mushroom', name: 'Nấm', icon: '🍄', category: 'vegetable', basePrice: 5 },
  { id: 'wood_ear', name: 'Nấm mèo', icon: '🍄', category: 'vegetable', basePrice: 5, countries: ['vn'] },

  // Thịt
  { id: 'pork', name: 'Thịt heo', icon: '🥓', category: 'meat', basePrice: 14 },
  { id: 'chicken', name: 'Thịt gà', icon: '🍗', category: 'meat', basePrice: 12 },
  { id: 'meatball', name: 'Bò viên', icon: '🍡', category: 'meat', basePrice: 20, countries: ['vn'] }, // giá ngang thịt bò
  { id: 'beef', name: 'Thịt bò', icon: '🥩', category: 'meat', basePrice: 20 },
  // Thịt theo hạng quán (sạp thịt bày thêm khi quán lên hạng - ItemDef.rank)
  { id: 'sausage', name: 'Xúc xích', icon: '🌭', category: 'meat', basePrice: 12 },
  { id: 'drumstick', name: 'Đùi gà', icon: '🍗', category: 'meat', basePrice: 14, rank: 2 },
  { id: 'pork_belly', name: 'Ba chỉ heo', icon: '🥓', category: 'meat', basePrice: 16, rank: 2 },
  { id: 'pork_chop', name: 'Sườn cốt lết', icon: '🍖', category: 'meat', basePrice: 17, rank: 2 },
  { id: 'ham', name: 'Thịt nguội', icon: '🥓', category: 'meat', basePrice: 18, rank: 2 },
  { id: 'beef_shank', name: 'Thịt bắp bò', icon: '🥩', category: 'meat', basePrice: 22, rank: 2 },
  { id: 'beef_belly', name: 'Ba chỉ bò', icon: '🥓', category: 'meat', basePrice: 24, rank: 2 },
  { id: 'whole_chicken', name: 'Gà nguyên con', icon: '🐔', category: 'meat', basePrice: 30, rank: 3 },
  { id: 'pork_bone', name: 'Xương giò heo', icon: '🦴', category: 'meat', basePrice: 12, rank: 2 },
  { id: 'pork_knuckle', name: 'Chân giò heo', icon: '🍖', category: 'meat', basePrice: 26, rank: 3 },
  { id: 'beef_ribs', name: 'Sườn bò', icon: '🍖', category: 'meat', basePrice: 34, rank: 3 },
  { id: 'steak', name: 'Thịt bít tết', icon: '🥩', category: 'meat', basePrice: 36, rank: 3 },
  { id: 'tenderloin', name: 'Thăn nội bò', icon: '🥩', category: 'meat', basePrice: 40, rank: 3 },
  { id: 'tbone', name: 'Thăn bò chữ T', icon: '🥩', category: 'meat', basePrice: 45, rank: 3 },

  // Đồ Việt cho xe lề đường (chỉ bán cho ván Việt Nam - ItemDef.countries)
  { id: 'cha_lua', name: 'Chả lụa', icon: '🍥', category: 'meat', basePrice: 10, countries: ['vn'] },
  { id: 'pate', name: 'Pate', icon: '🥫', category: 'meat', basePrice: 6, countries: ['vn'] }, // sạp thịt cô Bủm
  { id: 'lap_xuong', name: 'Lạp xưởng', icon: '🌭', category: 'meat', basePrice: 12, countries: ['vn'] }, // sạp thịt cô Bủm

  // Hải sản
  { id: 'fish', name: 'Cá', icon: '🐟', category: 'seafood', basePrice: 12 },
  { id: 'shrimp', name: 'Tôm', icon: '🦐', category: 'seafood', basePrice: 9 },
  { id: 'squid', name: 'Mực', icon: '🦑', category: 'seafood', basePrice: 13 },
  { id: 'eomuk', name: 'Chả cá eomuk', icon: '🍢', category: 'seafood', basePrice: 6, countries: ['kr'] },
  { id: 'octopus', name: 'Bạch tuộc', icon: '🐙', category: 'seafood', basePrice: 14, countries: ['jp'] },
  { id: 'salmon', name: 'Cá hồi', icon: '🐠', category: 'seafood', basePrice: 18 },
  // Ốc, sò nuôi ở ao (giai đoạn 12) - chưa có món nào dùng, bán dư hoặc giao đơn hàng
  { id: 'oc_huong', name: 'Ốc hương', icon: '🐚', category: 'seafood', basePrice: 14 },
  { id: 'oc_mong_tay', name: 'Ốc móng tay', icon: '🐚', category: 'seafood', basePrice: 11 },
  { id: 'so_diep', name: 'Sò điệp', icon: '🐚', category: 'seafood', basePrice: 15 },
  { id: 'ngheu', name: 'Nghêu', icon: '🦪', category: 'seafood', basePrice: 8 },
  { id: 'hau', name: 'Hàu', icon: '🦪', category: 'seafood', basePrice: 13 },
  { id: 'oc_bu', name: 'Ốc bươu', icon: '🐌', category: 'seafood', basePrice: 8 },
  { id: 'oc_len', name: 'Ốc len', icon: '🐌', category: 'seafood', basePrice: 9, countries: ['vn'] },
  { id: 'ca_loc', name: 'Cá lóc', icon: '🐟', category: 'seafood', basePrice: 16, countries: ['vn'] },
  // Rau gia vị cho quán ốc (mỡ hành)
  { id: 'bean_sprout', name: 'Giá đỗ', icon: '🌱', category: 'vegetable', basePrice: 2, countries: ['vn'] },
  { id: 'herbs', name: 'Rau thơm', icon: '🌿', category: 'vegetable', basePrice: 2, countries: ['vn'] },
  { id: 'daikon', name: 'Củ cải trắng', icon: '🥕', category: 'vegetable', basePrice: 3 },
  { id: 'scallion', name: 'Hành lá', icon: '🌱', category: 'vegetable', basePrice: 2 },

  // Trứng sữa
  { id: 'egg', name: 'Trứng', icon: '🥚', category: 'dairy', basePrice: 4 },
  { id: 'milk', name: 'Sữa', icon: '🥛', category: 'dairy', basePrice: 6 },
  { id: 'quail_egg', name: 'Trứng cút', icon: '🥚', category: 'dairy', basePrice: 3, countries: ['vn'] }, // sạp đồ khô

  // Đồ khô - chỉ mua được ngoài chợ
  { id: 'noodle', name: 'Bánh phở', icon: '🍜', category: 'dry', basePrice: 5 },
  { id: 'hu_tieu_noodle', name: 'Sợi hủ tiếu', icon: '🍜', category: 'dry', basePrice: 4, countries: ['vn'] },
  { id: 'fresh_noodle', name: 'Sợi mì tươi', icon: '🍜', category: 'dry', basePrice: 4, countries: ['vn'] },
  { id: 'fried_garlic', name: 'Tỏi phi', icon: '🧄', category: 'dry', basePrice: 4, countries: ['vn'] },
  { id: 'fried_shallot', name: 'Hành phi', icon: '🧅', category: 'dry', basePrice: 4, countries: ['vn'] },
  { id: 'instant_noodle', name: 'Mì gói', icon: '🍜', category: 'dry', basePrice: 3, countries: ['vn', 'kr'] },
  { id: 'wonton_wrapper', name: 'Vỏ hoành thánh', icon: '🥟', category: 'dry', basePrice: 5, countries: ['vn'] },
  { id: 'glass_noodle', name: 'Miến dangmyeon', icon: '🍜', category: 'dry', basePrice: 3, countries: ['kr'] },
  { id: 'danmuji', name: 'Củ cải vàng muối danmuji', icon: '🟨', category: 'dry', basePrice: 3, countries: ['kr'] },
  { id: 'katsuobushi', name: 'Cá bào katsuobushi', icon: '🐟', category: 'dry', basePrice: 5, countries: ['jp'] },
  { id: 'coconut_milk', name: 'Nước cốt dừa', icon: '🥥', category: 'dry', basePrice: 5, countries: ['vn'] },
  { id: 'cha_bong', name: 'Chà bông', icon: '🧶', category: 'dry', basePrice: 7, countries: ['vn'] },
  { id: 'rice_noodle', name: 'Bún', icon: '🍥', category: 'dry', basePrice: 4 },
  { id: 'wheat_noodle', name: 'Mì sợi', icon: '🍝', category: 'dry', basePrice: 4 },
  { id: 'rice_cake', name: 'Bánh gạo', icon: '🍡', category: 'dry', basePrice: 4 },
  { id: 'tofu', name: 'Đậu phụ', icon: '🧈', category: 'dry', basePrice: 4 },
  { id: 'seaweed', name: 'Rong biển', icon: '🌿', category: 'dry', basePrice: 3 },
  { id: 'flour', name: 'Bột mì', icon: '🫓', category: 'dry', basePrice: 2 },
  { id: 'bread', name: 'Bánh mì', icon: '🥖', category: 'dry', basePrice: 4 },
  { id: 'cheese', name: 'Phô mai', icon: '🧀', category: 'dry', basePrice: 8 }, // chỉ mua ở chợ, không tự làm được

  // Nông sản thô - chỉ để chở tới cối chế biến (không bán ngoài chợ)
  // Trái cây (vườn cây ăn quả)
  { id: 'orange', name: 'Cam', icon: '🍊', category: 'fruit', basePrice: 6 },
  { id: 'apple', name: 'Táo', icon: '🍎', category: 'fruit', basePrice: 6 },
  { id: 'mango', name: 'Xoài', icon: '🥭', category: 'fruit', basePrice: 8 },
  { id: 'banana', name: 'Chuối', icon: '🍌', category: 'fruit', basePrice: 4 },
  { id: 'wheat', name: 'Lúa mì', icon: '🌾', category: 'vegetable', basePrice: 2 },
  { id: 'paddy_rice', name: 'Lúa (thóc)', icon: '🎑', category: 'vegetable', basePrice: 2 },
];

export const categoryNames: Record<ItemDef['category'], string> = {
  staple: 'Luôn có sẵn',
  vegetable: 'Rau củ',
  meat: 'Thịt',
  seafood: 'Hải sản',
  dairy: 'Trứng sữa',
  dry: 'Đồ khô',
  fruit: 'Trái cây',
};
