import type { Balance } from './types';

/** Mọi con số cân bằng nằm ở đây. Thời lượng tính bằng phút game. */
/** Ngày 05:00 → 23:00 = 18 giờ game = 1080 phút game = 30 phút thực ở x1 ⇒ 0,6 phút game mỗi giây thực (1 giờ game = 100 giây thực, 1 phút game ≈ 1,67 giây). */
const MPS = 1080 / 1800;
/** Các mốc phục vụ gốc viết theo nhịp 1.5 phút game / giây; `T` đổi thời lượng sang nhịp hiện tại (giữ nguyên số giây thực), `V` đổi tốc độ (đơn vị / phút game). */
const SCALE = MPS / 1.5;
const T = (n: number): number => n * SCALE;
const V = (n: number): number => n / SCALE;
export const balance: Balance = {
  minutesPerSecond: MPS,
  openMinute: 5 * 60,
  closeMinute: 23 * 60,
  nightMinutes: 600,

  startMoney: 200,
  // Hoàn thành ngày hướng dẫn (không bỏ qua) được thưởng
  tutorialReward: 500,
  // Được nợ tới mức này (tiền âm); hoá đơn / phạt đẩy xuống thấp hơn thì phá sản, hết ván
  debtLimit: 500,
  startReputation: 1,
  // Nguyên liệu khởi đầu: theo từng phong cách quán (CuisineDef.startInventory trong cuisines.ts)

  // Các mốc phục vụ dưới đây đã nhân ~2.1 khi đổi minutesPerSecond 0.7 → 1.5 để giữ nhịp theo giây thực như cũ
  spawnInterval: T(80), // ~53 giây thực một nhóm ở 1 sao (≈ 22 nhóm/ngày ở 1★, ≈ 80 ở 5★) (trước khi nhân uy tín, giờ cao điểm, lưu lượng ngày)
  // Khoảng cách tối đa giữa hai nhóm khách (phút game, ~27 giây thực): giờ nào trong ca cũng có khách dù vắng; đầu ca khách tới sau `firstGuest`
  spawnMaxGap: T(120),
  firstGuest: T(6),
  maxQueue: 5,
  rushHours: [
    { from: 6 * 60 + 30, to: 7 * 60 + 30, factor: 1.3 }, // khách ăn sáng trước giờ đi làm
    { from: 10 * 60, to: 11 * 60, factor: 1.6 }, // cuối ca sáng
    { from: 16 * 60, to: 17 * 60, factor: 1.2 }, // khách đi chơi chiều ghé quán
    { from: 19 * 60 + 30, to: 20 * 60 + 30, factor: 1.6 }, // cao điểm bữa tối
  ],
  partySizeWeights: [0, 35, 35, 12, 12, 3, 3], // nhóm 5–6 người chỉ vừa khi đã mua bàn dài; không có thì bớt còn 4

  queuePatience: T(130),
  foodPatiencePerGuest: T(50), // bàn đông chờ món lâu hơn (bưng cả bàn một lượt)
  // Ngồi ăn (phút game, 1.5 phút = 1 giây thực): 1 người 10–15 s, 2 người 15–30 s, 3–4 người 30–45 s, 5–6 người 45–60 s
  eatTime: [
    [T(15), T(22.5)],
    [T(22.5), T(45)],
    [T(45), T(67.5)],
    [T(45), T(67.5)],
    [T(67.5), T(90)],
    [T(67.5), T(90)],
  ],
  // Mỗi sáng tung lưu lượng khách: ngày thường 0.75–1.35, ngày lễ 1.3–1.5 (nhân thêm hiệu ứng lễ)
  traffic: { normal: [0.75, 1.35], festival: [1.3, 1.5] },

  tipRate: 0.2,
  xpPerCoin: 0.5,
  reputation: { paid: 0.015, paidBonus: 0.03, timeout: -0.11, noFood: -0.11, angry: -0.03, pointsPerUnit: 25, starCost: 50, trafficPerStar: 1.4, requires: { 4: { lamps: 2 }, 5: { kitchen: 2 } } }, // G10: uy tín lên chậm hơn (~0.4 sao/ngày khi phục vụ tốt) để khách quen mở dần
  service: {
    waiterSpeed: V(120), // người chơi đi thong thả (trước 300, rồi 240)
    carryMax: 2,
    mopTime: T(3), // đứng lau vết bẩn ~2 giây thực
    partyColors: 8, // băng qua quán mất ~6 giây thực (đi thong thả cho dễ theo dõi)
    browseTime: [T(4.5), T(10.5)], // 3–7 giây thực
    menuPatience: T(96), // ~64 giây thực
    orderPatience: T(96),
    // Thanh kiên nhẫn của khách là MỘT thanh chạy liền từ lúc ngồi xuống tới lúc có món (không reset khi đưa menu / ghi món):
    // tổng = menu + ghi món + bưng món (+ mỗi khách thêm foodPatiencePerGuest). Chỉ tụt khi chờ nhân viên (không tụt lúc khách đọc menu).
    servePatience: T(96),
    // Bếp đang nấu (chưa có món ra quầy) thanh tụt chậm bằng chừng này lần; món đã ra quầy mà chưa bưng thì tụt đủ
    kitchenDrain: 0.25,
    // Quán dơ làm thanh tụt nhanh hơn: mỗi bàn còn chén dĩa dơ / mỗi bậc vết bẩn trên sàn cộng thêm, tối đa maxExtra
    cleanliness: { perDirtyTable: 0.12, perStainLevel: 0.06, maxExtra: 1.5, complainAt: 0.3 },
    moodTip: [1, 0.6, 0.25, 0],
  },
  farmer: { home: { x: 1.25, z: 5.4 }, lanes: [1.25], side: [{ x: 16.75, joinZ: 8.35 }], speed: V(3.7), workTime: T(1.1) }, // chạy ~5.6 m/giây thực, làm mỗi việc ~0.7 giây
  farm: { waterDuration: 1080 + 600, dryGrowth: 0.35 }, // tưới một lần giữ ẩm 1 ngày nông trại (1080 + nightMinutes)
  marketSwing: [0.8, 1.25],
  kitchen: {
    tiers: [
      { name: 'Bếp nhỏ', icon: '🍳', cost: 0, level: 1, chefs: 2, passSlots: 6, helpers: 0, desc: 'Một dãy bếp, quầy line 6 đĩa.' },
      { name: 'Bếp đôi', icon: '🔥', cost: 1200, level: 3, chefs: 3, passSlots: 8, helpers: 1, desc: 'Thêm bếp phụ + bàn sơ chế: thuê được 3 đầu bếp, quầy line 8 đĩa, thêm 1 chỗ nhân viên phục vụ.' },
      { name: 'Bếp chuyên nghiệp', icon: '🏅', cost: 2800, level: 5, chefs: 4, passSlots: 10, helpers: 2, desc: 'Bếp công nghiệp: 4 đầu bếp, quầy line 10 đĩa, thêm 2 chỗ nhân viên phục vụ.' },
    ],
    chefHireCost: 400,
  },
  lowStockPortions: 3,
  events: { chance: 0.55, fromDay: 2 },
  contracts: { perDay: 2, extraAtLevel: 4, due: 22 * 60, rewardMul: [1.6, 2.2], xpRatio: 0.3, rep: 0.02, sellRatio: 0.5 },
  // Giai đoạn 18: đơn giao tận nơi từ hạng "Quán đông khách" (hạng 3) - quầy cashier ở cửa nhận điện thoại
  takeout: {
    tier: 3,
    every: [T(45), T(90)],
    maxOpen: 2,
    ring: T(25),
    dishes: 3,
    due: T(120),
    priceMul: 1.15,
    tip: 0.2,
    lateRatio: 0.6,
    lateRep: -0.03,
    rep: 0.02,
    xpRatio: 0.25,
    trip: [T(20), T(40)],
    energy: [5, 9],
    hireCost: 600,
    maxCouriers: 1,
  },
  // Rau củ đúng mùa rẻ hơn, trái mùa đắt hơn; món hợp mùa bán đắt hơn 20%
  seasons: { inSeasonPrice: 0.85, offSeasonPrice: 1.3, dishBonus: 1.2 },
  regulars: { chance: 0.22, heartVisits: [1, 3, 6, 10, 15], tipPerHeart: 0.12, favoriteTip: 0.5, favoriteRep: 0.04, giftHearts: 3, maxPartySize: 2 },
  resellRate: 0.5,
  // Nhân viên thuê đi chậm hơn bồi bàn (người chơi) - speedMul; từ 2 người: mỗi sáng sickChance có 1 người bệnh nghỉ
  // Khách tới: đi bộ / gửi xe máy / đậu ô tô mất bấy nhiêu phút trước khi vào hàng chờ; đi từ cửa vào ghế theo quãng đường
  arrival: { walk: T(2), moto: T(4), car: T(4.5), bus: T(4), seatUnitsPerMinute: V(150) },
  takeaway: { chance: 0.3, pack: T(1) },
  umbrella: { price: 50 },
  /** Di dời cột điện bên phải quán (chỉ để gọn mắt, không ảnh hưởng chơi): một lần là xong. */
  pole: { cost: 3000 },
  /** Dây đèn treo của xe ốc dạo: mặc định không có, mua thêm một lần. */
  stringLights: { cost: 300 },
  /** Xe ốc dạo: chọn 1 trong 2 (3 đèn treo tường HOẶC dây đèn giăng sân), cùng giá. */
  wallLampPack: { cost: 300, count: 3 },
  lamps: { base: 0, max: 5, prices: [150, 250, 400], eveningFrom: 18 * 60, bonus: 0.08, repBonus: 0.1 },
  helpers: { hireCost: 300, names: ['Bé Mận', 'Anh Bin', 'Chị Hoa', 'Cu Tèo'], speedMul: 0.2, sickChance: 0.2 },
  // Người làm vườn: chậm hơn bác nông dân một chút; nghỉ cùng giờ với bác
  farmUnlock: { level: 20, tier: 3 },
  gardeners: { hireCost: 350, levels: [2, 4, 6], names: ['Cô Lài', 'Chú Tư', 'Anh Sáu'], speed: V(3.0), workTime: T(1.4), homes: [{ x: 0.2, z: 5.4 }, { x: 2.3, z: 5.4 }, { x: 1.25, z: 6.4 }] },
  // Đầu bếp 30 năng lượng, bồi bàn / nhân viên / bác nông dân 50; ngủ qua đêm đầy lại. Dọn bàn không tốn sức. Nghỉ trưa: quán đóng 12:00, cả đội ra chợ (đội quán 14:00 về,
  // bác nông dân 13:00 về). Tối: quán đóng 21:00, cả đội ra chợ ăn tối. Người chơi chọn món cho từng người; quá hạn thì tự chọn.
  crew: {
    maxEnergy: 50,
    chefMaxEnergy: 30,
    // Anh shipper: 40 năng lượng, mỗi chuyến giao tốn 5–10; chuyến đi 15–40 phút game
    shipperMaxEnergy: 40,
    energyPerLevel: 5,
    shipperTrip: { energy: [5, 10], minutes: [15, 40] },
    chefPerDish: 2,
    waiterPerTask: 1,
    farmerPerTask: 1,
    // Bồi dưỡng nhanh (ai xỉu cũng được: đầu bếp, bồi bàn, nhân viên, shipper, bác nông dân): 50 xu lần đầu trong ngày,
    // mỗi lần sau +25 xu (50 → 75 → 100…), hồi một nửa năng lượng tối đa
    reviveCost: 50,
    reviveStep: 25,
    reviveRatio: 0.5,
    // Tối qua nhịn đói (hết tiền, không có món) thì sáng dậy chỉ còn 60% sức
    hungryWakeRatio: 0.6,
    restEnergy: 10,
    lunchBack: 14 * 60,
    farmerLunch: { from: 12 * 60, to: 13 * 60 },
    // Bác còn trên 75% năng lượng lúc trưa thì ở lại làm, không đi ăn
    farmerSkipLunchAbove: 0.75,
    // Đội quán (đầu bếp, bồi bàn, nhân viên, shipper) còn trên 80% năng lượng lúc trưa thì không gọi món (vẫn nghỉ cùng đội)
    crewSkipLunchAbove: 0.8,
    dinnerMinutes: T(60),
    eatMinutes: T(30),
    endDayAfter: 21 * 60, // quán đóng cửa tối là kết thúc ngày được
  },
  // 3 ca: sáng 06:00–12:00, chiều 14:00–18:00, tối 19:00–21:00; ngưng nhận khách 1 giờ trước giờ đóng (tối: 30 phút), khách đang ngồi được thêm 30 phút để ăn nốt
  shifts: [
    { from: 6 * 60, lastCall: 11 * 60, to: 12 * 60, kickOut: 12 * 60 + 30 },
    { from: 14 * 60, lastCall: 17 * 60, to: 18 * 60, kickOut: 18 * 60 + 30 },
    { from: 19 * 60, lastCall: 20 * 60 + 30, to: 21 * 60, kickOut: 21 * 60 + 30 },
  ],
  stains: { perShift: 3, max: 10, maxLevel: 3 },
};
