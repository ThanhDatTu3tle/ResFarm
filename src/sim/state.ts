import type { RngState } from '../core/rng';
import type { GardenerJob } from '../data/farmhands';
import type { CartStyle } from '../data/cartstyle';
import { DEFAULT_LINE, siteCuisine, defaultDecor, lineRecipes, roomFor, type Content, type CuisineId, type ShopStage, type DecorSlot, type ItemStack, type MillType, type SlotType } from '../data';

/**
 * TRẠNG THÁI GAME - chỉ gồm dữ liệu JSON thuần (không class, không hàm, không Map/Set)
 * để lưu/tải bằng JSON.stringify và dễ port sang engine khác.
 * Đổi cấu trúc ở đây => tăng SAVE_VERSION và thêm migration trong save.ts.
 */
export interface GameState {
  version: number;
  /** Phong cách quán chọn lúc tạo ván (Nhật / Hàn / Việt): quyết định thực đơn và nội thất. Không đổi trong ván. */
  cuisine: CuisineId;
  /** Dòng quán (ShopLineDef.id, vd 'vn_pho'): quốc gia + con đường xe đẩy → quán. */
  line: string;
  /** Giai đoạn hiện tại của dòng quán: 'cart' xe đẩy vỉa hè, 'shop' quán có mặt bằng. */
  stage: ShopStage;
  /** Nợ quá balance.debtLimit: phá sản, hết ván (game dừng, mời chơi lại). */
  bankrupt: boolean;
  /** Ông / bà chủ quán (người chơi) chọn lúc tạo ván: giới tính + tuổi (25..50) - chỉ đổi hình nhân vật đi dạo. */
  owner: OwnerProfile;
  rng: RngState;
  /** Bộ đếm sinh id cho party/order. */
  nextId: number;
  clock: ClockState;
  money: number;
  xp: number;
  level: number;
  /** Uy tín 0..5 sao. */
  reputation: number;
  /** Số lượng từng nguyên liệu (nguyên liệu vô hạn không lưu ở đây). */
  inventory: Record<string, number>;
  menu: { unlocked: string[]; active: string[] };
  upgrades: string[];
  /** Nội thất đã mua và món đang dùng ở từng vị trí. */
  decor: { owned: string[]; equipped: Record<DecorSlot, string> };
  restaurant: RestaurantState;
  /** tools: id dụng cụ đã sắm (src/data/farmhands.ts); gardeners: người làm vườn thuê thêm. */
  farm: { slots: FarmSlot[]; farmer: FarmerState; mills: MillState[]; tools: string[]; gardeners: GardenerState[] };
  /** Nhiệm vụ hệ thống: đang làm nhiệm vụ thứ `index` (content.quests), tiến độ, đã đạt mục tiêu chưa (chờ nhận thưởng). */
  quests: { index: number; progress: number; done: boolean };
  /** Sổ thành tựu: bộ đếm trọn ván (serve, happy, harvest, produce, contract), thành tựu đã đạt, đã nhận thưởng. */
  achievements: { counts: Record<string, number>; done: string[]; claimed: string[] };
  /** Khách quen đã từng ghé (id RegularDef -> số lần, ngày ghé gần nhất, đã tặng quà chưa). Chưa ghé lần nào thì không có mục. */
  regulars: Record<string, RegularState>;
  /** Quán của riêng mình: tên quán, thú cưng đang nuôi và các con đã nhận nuôi. */
  /** pets = đã nhận nuôi; petsOut = đang ở quán (giai đoạn 15: nhiều con cùng lúc - cả chó lẫn mèo). */
  profile: { name: string; pets: string[]; petsOut: string[]; /** Màu xe đẩy người chơi chọn (thiếu = màu gốc). */ cartStyle?: CartStyle; /** Mẫu màu xe đã mua ("ô:chỉ số"). */ cartOwned?: string[] };
  /** Hệ số giá chợ hôm nay theo từng nguyên liệu. */
  market: { priceFactor: Record<string, number> };
  weather: { id: string; minutesLeft: number };
  /** Cả đội (bếp, phục vụ, bác nông dân): giờ nghỉ ra chợ ăn, bữa đang ăn, hoá đơn chờ trả. */
  crew: CrewState;
  /** Đơn đặt hàng hôm nay. */
  contracts: Contract[];
  /** Đơn giao tận nơi (từ hạng quán balance.takeout.tier). */
  takeout: TakeoutState;
  /** Sự kiện ngẫu nhiên hôm nay (null = không có). */
  event: EventState | null;
  /** Lưu lượng khách hôm nay (hệ số nhân tốc độ khách tới, tung mỗi sáng - `balance.traffic`). */
  traffic: number;
  /** Ngày hướng dẫn (ngày 1 của ván mới chơi từ màn mở đầu); null = không có / đã xong. Xem systems/tutorial.ts. */
  tutorial: TutorialState | null;
  /** season / year: cộng dồn từ đầu mùa / đầu năm (cộng lúc hết mỗi ngày) - để tổng kết mùa, năm. */
  stats: { today: DayStats; total: DayStats; season: DayStats; year: DayStats };
}

/**
 * Các bước của ngày hướng dẫn:
 * intro (dừng giờ) → serve (bưng món dễ) → hard (khách gọi món thiếu nguyên liệu) → market (dừng giờ: ra chợ mua)
 * → cook (về quán nấu, bưng) → farm (dừng giờ: trồng rau, lúa mì, nuôi gà) → morning (tự do tới 12:00)
 * → lunch (khách về hết, cả đội ra chợ ăn trưa) → done (lời chào, bấm xong là hết hướng dẫn).
 */
export type TutorialStep = 'intro' | 'serve' | 'hard' | 'market' | 'cook' | 'farm' | 'morning' | 'lunch' | 'done';

export interface TutorialState {
  step: TutorialStep;
  /** Món khó khách gọi ở bước hard (thiếu nguyên liệu) và nguyên liệu phải ra chợ mua. */
  recipe: string | null;
  item: string | null;
  /** Số khách đã phục vụ lúc bắt đầu bước hiện tại (để biết khách của bước này trả tiền chưa). */
  served: number;
}

/** open: đang đón khách · closing: hết giờ, chờ khách cuối về · summary: tổng kết ngày, sim tạm dừng. */
export type DayPhase = 'open' | 'closing' | 'summary';

export interface ClockState {
  day: number;
  /** Phút trong ngày tính từ 00:00. */
  minute: number;
  phase: DayPhase;
}

/**
 * queue: xếp hàng chờ bàn · seated: đã ngồi, chờ bồi bàn mang menu · browsing: đang xem menu
 * · readyToOrder: chọn xong, chờ bồi bàn tới ghi món · waitingFood: chờ món · eating: đang ăn.
 */
export type PartyPhase = 'queue' | 'seated' | 'browsing' | 'readyToOrder' | 'waitingFood' | 'eating';

/** Một nhóm khách. */
export interface Party {
  id: number;
  size: number;
  phase: PartyPhase;
  tableId: string | null;
  /** Chỉ số ghế đang ngồi tại bàn (độ dài = size khi đã có bàn). */
  seats: number[];
  /** Kiên nhẫn còn lại (phút) cho pha chờ hiện tại. */
  patience: number;
  patienceMax: number;
  /** Đếm ngược cho pha gọi món / ăn. */
  timer: number;
  orderIds: number[];
  /** Ngoại hình từng khách (chỉ để vẽ). */
  looks: number[];
  /** Bồi bàn đã nhận việc cho nhóm này (đang trên đường mang menu / tới ghi món). */
  called: boolean;
  /** Phút món của nhóm đã nằm ở quầy ra món mà chưa được mang tới - quyết định tâm trạng. */
  wait: number;
  /** Khách quen dẫn đầu nhóm (ngồi ghế đầu tiên, looks[0] bỏ qua); null = khách vãng lai. */
  regular: string | null;
  /** Khách đặc biệt của sự kiện (id EventDef, vd 'critic'). */
  vip?: string;
  /** Màu của bàn (chỉ số trong bảng màu UI), gán lúc gọi món: bong bóng của khách và món của bàn cùng màu. */
  color?: number;
  /** Ngày hướng dẫn: món nhóm khách này nhất định gọi (id món) khi đủ nguyên liệu. */
  want?: string;
  /**
   * Giai đoạn 15: phút còn lại khách mới tới nơi - trong hàng chờ: đang đi bộ / gửi xe ngoài bãi (chưa xếp bàn);
   * đã có bàn: đang đi từ cửa vào chỗ ngồi (chưa cần menu, không mất kiên nhẫn). Không có / 0 = đã tới.
   */
  walking?: number;
  /** Ngồi vào bàn còn chén dĩa dơ: khách đòi dọn bàn, dọn xong mới mang menu được. */
  dirty?: boolean;
  /** Khách trong đoàn du lịch (sự kiện xe du lịch): tới bằng minibus đỗ trước quán. */
  tour?: boolean;
  /** Khách mua mang về (hạng lề đường): đứng ở chỗ đứng (tableId = take1 / take2), ghi món rồi nhận túi, không ăn tại chỗ. */
  takeaway?: boolean;
}

/** Một đơn đặt hàng từ khách ngoài (systems/contracts.ts). */
export interface Contract {
  id: number;
  client: string;
  icon: string;
  items: ItemStack[];
  reward: number;
  xp: number;
  /** 'shipping' = anh shipper đang chở đi giao (đủ hàng đã lấy khỏi kho, thưởng nhận khi giao xong). */
  status: 'open' | 'shipping' | 'done' | 'expired';
}

/** Anh shipper (giao đơn hàng bằng xe máy): bao ăn ở cùng đội quán, mỗi chuyến tốn sức. */
export interface ShipperState extends Vitals {
  /** Đang đi giao: đơn nào, giờ về (phút trong ngày). null = đang ở quán. */
  trip: ShipperTrip | null;
}

/** Sự kiện ngẫu nhiên hôm nay (systems/events.ts). */
export interface EventState {
  /** id EventDef. */
  id: string;
  /** Phút trong ngày sự kiện bắt đầu. */
  at: number;
  status: 'scheduled' | 'active' | 'done';
  /** Sự kiện kiểu modifier: còn bao nhiêu phút. */
  minutesLeft: number;
  /** critic: nhóm khách đặc biệt. */
  partyId: number | null;
  result: 'good' | 'bad' | null;
}

export interface RegularState {
  /** Số lần ghé đã trả tiền. */
  visits: number;
  /** Ngày ghé gần nhất (mỗi khách quen ghé tối đa 1 lần / ngày). */
  lastDay: number;
  /** Đã tặng quà (đồ trang trí) chưa. */
  gifted: boolean;
}

/** Một món đồ trang trí đã mua. */
export interface PropState {
  uid: string;
  /** id PropDef. */
  def: string;
  x: number;
  y: number;
  /** 0 hoặc 1 (xoay 90°). */
  rot: number;
  /** Đang cất trong kho (không bày, không có hiệu ứng). */
  stored: boolean;
}

/** queued: chờ bếp · cooking: đang nấu · ready: nằm ở quầy ra món · carrying: bồi bàn đang bưng · served: đã lên bàn. */
export type OrderStatus = 'queued' | 'cooking' | 'ready' | 'carrying' | 'served';

export interface Order {
  id: number;
  partyId: number;
  recipeId: string;
  status: OrderStatus;
  /** Phút-công đã nấu, so với recipe.cookTime. */
  progress: number;
  /** Món ruột của khách quen trong nhóm. */
  fav?: boolean;
  /** Lúc món ra quầy line (ngày × 1440 + phút) - bồi bàn lấy món ra quầy trước trước. */
  readyAt?: number;
  /** Món của đơn giao tận nơi (id TakeoutOrder): partyId = 0, bưng tới quầy cashier thay vì bàn khách. */
  takeoutId?: number;
}

/**
 * Đơn giao tận nơi (systems/takeout.ts).
 * calling: chuông đang reo ở quầy cashier, chờ người chơi nhận · cooking: đã nhận, bếp nấu + bồi bàn bưng món ra quầy cashier ·
 * packed: đủ món, đã đóng gói chờ shipper · shipping: shipper đang chở đi · done: giao xong · missed: không nhận kịp / bị từ chối.
 */
export interface TakeoutOrder {
  id: number;
  client: string;
  icon: string;
  /** Món khách đặt (id món, có thể trùng). */
  dishes: string[];
  /** Đơn bếp ứng với từng món (sau khi nhận đơn). */
  orderIds: number[];
  status: 'calling' | 'cooking' | 'packed' | 'shipping' | 'done' | 'missed';
  /** calling: quá phút này chưa nhận thì khách cúp máy. */
  expires: number;
  /** Hẹn giao trước phút này (đặt lúc nhận đơn). */
  due: number;
  /** Tiền món (đã nhân priceMul), chưa tính tip. */
  price: number;
  /** Giao xong: đúng hẹn hay trễ. */
  late?: boolean;
}

/** Shipper thuê thêm chuyên giao đơn giao tận nơi (giai đoạn 18). */
export interface CourierState extends Vitals {
  id: string;
  name: string;
  trip: ShipperTrip | null;
}

/** Một chuyến giao: đơn hàng (contractId) hoặc đơn giao tận nơi (takeoutId); `arrive` = lúc tới nhà khách, `until` = lúc về quán. */
export interface ShipperTrip {
  contractId?: number;
  takeoutId?: number;
  arrive?: number;
  until: number;
}

export interface TakeoutState {
  orders: TakeoutOrder[];
  /** Phút trong ngày có cuộc gọi kế tiếp. */
  nextCall: number;
}

/** Sức của một người trong đội: mỗi việc tốn năng lượng, cạn thì xỉu (đứng im tới khi được bồi dưỡng / ăn / ngủ). */
export interface Vitals {
  energy: number;
  fainted: boolean;
}

export interface StaffState extends Vitals {
  /** id của StaffDef. */
  id: string;
  orderId: number | null;
  /** Món đầu bếp này được giao nấu (id món). Không có / null = nấu mọi món. */
  dishes?: string[] | null;
}

/** lunch: nghỉ trưa (sau ca sáng) · dinner: tối sau khi đóng cửa. */
export type BreakKind = 'lunch' | 'dinner';

/** Một người trong đội ăn một món ở hàng rong (dòng trong hoá đơn). `who`: id đầu bếp / 'waiter' / id nhân viên / 'farmer'. */
export interface MealLine {
  who: string;
  name: string;
  stallId: string;
  dish: string;
  icon: string;
  price: number;
  energy: number;
  /** Phút trong ngày ăn xong (lúc đó mới cộng năng lượng). */
  until: number;
  kind: BreakKind;
}

/** Một người ra chợ đang chờ gọi món. */
export interface PendingMeal {
  who: string;
  name: string;
  kind: BreakKind;
  /** Quá phút này chưa chọn thì tự chọn ngẫu nhiên. */
  deadline: number;
  /** Giờ phải về chỗ làm (ăn xong trước giờ này). */
  back: number;
}

export interface CrewState {
  /** Đội quán (bếp + phục vụ) đang ở chợ; null = đang ở quán. */
  restaurantAway: BreakKind | null;
  /** Bác nông dân đang ở chợ; null = ở nông trại. */
  farmerAway: BreakKind | null;
  /** Người đã ra chợ nhưng chưa gọi món (người chơi chọn; quá hạn thì tự chọn ngẫu nhiên). */
  pending: PendingMeal[];
  /** Bữa đang ăn (vẽ người ngồi ở hàng rong; ăn xong chuyển sang hoá đơn). */
  meals: MealLine[];
  /** Hoá đơn chờ người chơi thanh toán (hiện khi mọi người ăn xong). */
  bill: MealLine[];
  /** Bác nông dân đang dạo chợ chờ đội quán tan ca để ăn chung (chưa gọi món). */
  farmerWaiting: boolean;
  /** Giờ bác ăn xong về nông trại (bác ăn nhanh, về trước đội quán); null = chưa ăn. */
  farmerBack: number | null;
  /** Ngày đã quyết định giờ nghỉ trưa của bác (đi hay ở lại làm vì còn khoẻ) - mỗi ngày một lần. */
  farmerLunchDay: number;
  /** Số lần bồi dưỡng nhanh hôm nay (giá tăng dần - reviveCostOf); sang ngày về 0. */
  revives: number;
  /** Ai đã có món trong bữa tối hôm nay; null = chưa tới bữa tối. */
  dinnerAte: string[] | null;
  /** Ai tối qua không được ăn (hết tiền): sáng nay than đói trên đầu - chỉ là hình, không trừ năng lượng. */
  hungry: string[];
}

/** Việc của bồi bàn, làm lần lượt theo thứ tự người chơi giao. */
export type WaiterTask =
  | { kind: 'menu'; partyId: number }
  | { kind: 'takeOrder'; partyId: number }
  /** Ra quầy line lấy món nấu xong sớm nhất (tối đa `balance.service.carryMax` món trên tay). */
  | { kind: 'pickup' }
  /** Bưng cả khay: lấy các món ở quầy rồi giao một lượt cho bàn. */
  | { kind: 'deliver'; orderIds: number[]; partyId: number }
  /** Mang các món đơn giao tận nơi đang cầm tới quầy cashier (đóng gói chờ shipper). */
  | { kind: 'handoff'; orderIds: number[] }
  /** Dọn chén dĩa dơ ở bàn; quán có góc chất đồ (xe đẩy) thì bưng chén dĩa dơ tới đó (`got`: đã nhận chén dĩa, đang đi cất). */
  | { kind: 'clean'; tableId: string; got?: boolean }
  /** Lau một vết bẩn trên sàn. */
  | { kind: 'mop'; stainId: number }
  /** Đẩy dù từ chỗ cất ra bàn rồi bung (open) / thu dù ở bàn rồi đẩy về chỗ cất. `got`: đã lấy được dù (đang đẩy đi). */
  | { kind: 'umbrella'; tableId: string; open: boolean; got?: boolean };

export interface WaiterState extends Vitals {
  /** Vị trí theo toạ độ mặt bằng. */
  x: number;
  y: number;
  tasks: WaiterTask[];
  /** Các món đang bưng trên khay (id đơn), rỗng = tay không. */
  carrying: number[];
  /** Phút còn lại của việc cần làm tại chỗ (lau sàn); không có = đang đi / việc làm ngay. */
  work?: number;
}

/** Việc giao được cho nhân viên thuê: bưng món, mang menu + ghi món, dọn bàn, lau sàn. */
export type HelperJob = 'serve' | 'menu' | 'clean' | 'mop';

/** Nhân viên phục vụ thuê thêm: đi lại / làm việc như bồi bàn nhưng tự nhận việc theo `jobs`; có năng lượng. */
export interface HelperState extends WaiterState {
  id: string;
  name: string;
  /** Kiểu áo (chỉ để vẽ). */
  look: number;
  jobs: Record<HelperJob, boolean>;
  /**
   * Từ 2 nhân viên trở lên: mỗi người giữ một bàn - mang menu cho bàn nào thì ghi món, bưng món, dọn bàn đó (giai đoạn 15).
   * null / không có = đang rảnh tay, nhận bàn mới.
   */
  focus?: { partyId: number; tableId: string } | null;
  /** Hôm nay bị bệnh, nghỉ làm (sự kiện mỗi sáng khi có từ 2 nhân viên). */
  sick?: boolean;
  /** Khu phục vụ người chơi kéo thả: tâm vòng tròn bán kính ZONE_RADIUS; chỉ phục vụ các bàn có tâm nằm trong vòng. */
  zone?: { x: number; y: number } | null;
}

export interface RestaurantState {
  parties: Party[];
  orders: Order[];
  staff: StaffState[];
  /** Hạng bếp (1..balance.kitchen.tiers.length): số đầu bếp tối đa, sức chứa quầy line. */
  kitchenTier: number;
  /** Phút còn lại tới lượt khách kế tiếp. */
  spawnTimer: number;
  /**
   * Người đi đường ghé bệ menu trước cửa (khi có quản lý đứng chào): đi tới → đứng xem → vào quán (còn bàn trống,
   * theo tỉ lệ) hoặc bỏ đi. `t` = phút còn lại của bước hiện tại; `next` = phút tới lượt người kế tiếp ghé.
   */
  peeker?: { phase: 'walk' | 'look' | 'enter' | 'leave'; t: number; size: number; looks: number[]; side: 1 | -1 } | null;
  peekNext?: number;
  /** Thẻ giới thiệu tính năng đã xem (vd 'zones' = kéo nhân viên chia khu) - hiện một lần, kể cả ván cũ đã mở khoá từ trước. */
  seenTips?: string[];
  /** Vị trí bàn người chơi đã dời (tableId -> tâm bàn, rot = đang xoay 90°). Bàn gốc không có ở đây thì ở vị trí mặc định; bàn mua thêm luôn có. */
  layout: Record<string, { x: number; y: number; rot?: boolean }>;
  /**
   * Xe đẩy / quầy bếp lề đường (người chơi dời + xoay trong chế độ sắp xếp): tâm xe (toạ độ 2D) + góc xoay (số bước 45°, 0..7).
   * Không có = chỗ mặc định (CURB_CART). Xe + đầu bếp + quầy line + chỗ khách mua mang về dời / xoay cùng một khối.
   */
  cartPlace?: { x: number; y: number; rot: number };
  /** Góc chất đồ sau xe (chồng bàn ghế, chén dĩa chưa rửa, chỗ cất dù): tâm khối (toạ độ 2D). Không có = chỗ mặc định (CURB_CART.clutter). */
  clutterPlace?: { x: number; y: number };
  /** Xe ốc dạo: chỗ người chơi đặt quầy bếp (bàn ốc + bếp nướng + đầu bếp) và quầy line - tâm khối (toạ độ 2D); không có = chỗ mặc định. */
  stallPlace?: { kitchen?: { x: number; y: number }; line?: { x: number; y: number; rot?: number } };
  /** Ghế đá cho khách chờ bàn (quán lề đường): tâm ghế (toạ độ 2D). Không có = chỗ mặc định trên bãi cỏ sát mép trái quán. */
  benchPlace?: { x: number; y: number; rot?: number };
  /** Bàn lẻ mua thêm (id bàn, loại TableKindDef). */
  extraTables: { id: string; kind: string }[];
  /** Bàn gốc bị công an khu vực thu (quán ốc lấn chiếm lề đường) - không còn trong quán. */
  confiscated: string[];
  /** Bàn người chơi cất bớt (chế độ sắp xếp) - không bày trong quán, bày lại được bất cứ lúc nào. */
  storedTables?: string[];
  /** Đồ trang trí đã mua (đang bày hoặc cất kho). */
  props: PropState[];
  /** Hạng quán (1 = Quán nhỏ), chỉ số trong content.room.tiers + 1. */
  tier: number;
  /**
   * Bãi đất hoang bên Đông quán: `cleared` = số lô đã dọn (lô k mở đường lên hạng k + 1), `clearing` = lô đang dọn + số phút còn lại.
   * Save cũ không có: coi như đã dọn đủ cho hạng hiện tại (lotsCleared).
   */
  lots?: { cleared: number; clearing?: { lot: number; left: number } };
  /** Dù che mưa (quán lề đường): số cây đã mua + các bàn đang dựng dù (chưa mua = không có). */
  umbrellas?: { owned: number; open: string[] };
  /** Số bóng đèn đang sáng ở quán (bóng đèn treo tường / trần). Thiếu = `balance.lamps.base`; mua thêm bằng `lamp/buy`, mỗi bóng thêm tăng khách buổi tối. */
  lamps?: number;
  /** Đã trả tiền di dời cột điện cạnh quán (mặc định chưa). */
  poleMoved?: boolean;
  /** Xe ốc dạo: đã mua dây đèn treo (mặc định chưa). */
  stringLights?: boolean;
  /** Chén dĩa dơ khách để lại: tableId -> các ghế còn dơ. Ghế dơ không xếp khách được tới khi dọn. */
  dirty: Record<string, number[]>;
  /** Vết bẩn trên sàn (toạ độ mặt bằng), level 1..maxLevel. */
  stains: { id: number; x: number; y: number; level: number }[];
  /** Bồi bàn - do người chơi điều khiển bằng cách bấm vào khách / quầy ra món. */
  waiter: WaiterState;
  /** Anh shipper giao đơn hàng (giai đoạn 14). */
  shipper: ShipperState;
  /** Nhân viên phục vụ thuê thêm (mỗi bậc hạng quán thêm 1 chỗ). */
  helpers: HelperState[];
  /** Shipper thuê thêm chuyên giao đơn giao tận nơi (giai đoạn 18). */
  couriers: CourierState[];
}

export interface FarmSlot {
  id: string;
  type: SlotType;
  producerId: string | null;
  stage: 'growing' | 'ready';
  progress: number;
  cyclesDone: number;
  /** Thứ vừa trồng/nuôi gần nhất, để trồng lại nhanh. */
  lastProducerId: string | null;
  /** Đất đã được cuốc tơi xốp (chỉ có ý nghĩa với loại ô needsTilling). */
  tilled: boolean;
  /** Số phút đất còn ẩm (chỉ có ý nghĩa với loại ô needsWater). */
  wet: number;
  /** Bậc nới rộng của ô, bắt đầu từ 1. */
  tier: number;
}

/** 'haul' = chở nông sản trên tay tới cối (millId); việc này do sim tự xếp sau khi thu ruộng tự động. */
export type FarmerTaskKind = 'till' | 'water' | 'plant' | 'harvest' | 'clear' | 'visit' | 'haul';

/** Một việc của bác nông dân; 'visit' = chỉ chạy tới ô (người chơi bấm để xem/chọn giống). */
export interface FarmerTask {
  kind: FarmerTaskKind;
  slotId: string;
  /** Chỉ có ở việc 'haul': chở tới cối nào. */
  millId?: string;
  /** Chỉ có ở việc 'plant'. */
  producerId?: string;
}

/** Bác nông dân - vị trí trên bản đồ nông trại (mét) và hàng việc người chơi giao. */
export interface FarmerState extends Vitals {
  x: number;
  z: number;
  tasks: FarmerTask[];
  /** Phút còn lại của việc đầu hàng khi đã tới nơi; null = đang đi hoặc rảnh. */
  work: number | null;
  /** Nông sản đang chở trên máy cày (sau khi thu ruộng tự động, trước khi đổ vào cối). */
  carry: ItemStack | null;
}

/** Người làm vườn thuê thêm: tự nhận từng việc một theo `jobs`, đi lối như bác nông dân. Không có năng lượng; nghỉ cùng giờ với bác. */
export interface GardenerState {
  id: string;
  name: string;
  /** Kiểu áo (chỉ để vẽ). */
  look: number;
  x: number;
  z: number;
  task: FarmerTask | null;
  /** Phút còn lại của việc khi đã tới nơi; null = đang đi hoặc rảnh. */
  work: number | null;
  jobs: Record<GardenerJob, boolean>;
}

/** Một cối chế biến ở nông trại. */
export interface MillState {
  id: string;
  type: MillType;
  /** Thành phẩm đang chọn làm (id nguyên liệu, thuộc MillTypeDef.products). */
  product: string;
  /** Số đơn vị nguyên liệu thô đang chờ chế biến. */
  input: number;
  /** Phút đã chế biến đơn vị hiện tại. */
  progress: number;
}

export interface DayStats {
  revenue: number;
  tips: number;
  spent: number;
  dishes: number;
  guestsServed: number;
  guestsLost: number;
}

export const SAVE_VERSION = 30;

export interface OwnerProfile {
  gender: 'male' | 'female';
  /** 25 trẻ trung · 35 chững chạc · 50 hơi có tuổi. */
  age: number;
  /** Tên ông / bà chủ (tối đa 16 ký tự), hiện trên đầu nhân vật. */
  name: string;
  /** Kiểu tóc (id trong OWNER_HAIRS); 'auto' = theo giới tính + tuổi. */
  hair: string;
  /** Bộ quần áo (id trong OWNER_OUTFITS). */
  outfit: string;
}
export const OWNER_AGE = { min: 25, max: 50 };
export const OWNER_NAME_MAX = 16;
type Gender = OwnerProfile['gender'];
const BOTH: Gender[] = ['male', 'female'];
/** Kiểu tóc chọn được cho chủ quán (id trùng HairStyle của model người), theo giới tính. */
export const OWNER_HAIRS: { id: string; name: string; for: Gender[] }[] = [
  { id: 'auto', name: 'Theo tuổi', for: BOTH },
  { id: 'short', name: 'Ngắn', for: ['male'] },
  { id: 'side', name: 'Rẽ ngôi', for: ['male'] },
  { id: 'undercut', name: 'Undercut', for: ['male'] },
  { id: 'buzz', name: 'Đầu đinh', for: ['male'] },
  { id: 'spiky', name: 'Dựng', for: ['male'] },
  { id: 'curly', name: 'Xoăn', for: ['female'] },
  { id: 'bob', name: 'Bob', for: ['female'] },
  { id: 'long', name: 'Dài thẳng', for: ['female'] },
  { id: 'wavy', name: 'Dài uốn', for: ['female'] },
  { id: 'pony', name: 'Đuôi ngựa', for: ['female'] },
  { id: 'braid', name: 'Tết lệch', for: ['female'] },
  { id: 'bun', name: 'Búi', for: ['female'] },
];
/** Bộ quần áo chọn được cho chủ quán, theo giới tính (tạp dề, áo dài: cả hai). */
export const OWNER_OUTFITS: { id: string; name: string; for: Gender[] }[] = [
  { id: 'auto', name: 'Mặc định', for: BOTH },
  { id: 'vest', name: 'Gi-lê công sở', for: ['male'] },
  { id: 'tee', name: 'Áo thun + jean', for: ['male'] },
  { id: 'polo', name: 'Polo + kaki', for: ['male'] },
  { id: 'blouse', name: 'Áo kiểu + váy', for: ['female'] },
  { id: 'apron', name: 'Tạp dề chủ quán', for: BOTH },
  { id: 'aodai', name: 'Áo dài', for: BOTH },
];
export const DEFAULT_OWNER: OwnerProfile = { gender: 'male', age: 30, name: '', hair: 'auto', outfit: 'auto' };
/** Tên hiển thị: tên đã đặt, chưa đặt thì "Ông chủ" / "Bà chủ". */
export function ownerName(o: OwnerProfile): string {
  return o.name || (o.gender === 'female' ? 'Bà chủ' : 'Ông chủ');
}
export function cleanOwner(o: Partial<OwnerProfile> | null | undefined): OwnerProfile {
  const age = Math.round(Number(o?.age));
  const gender: Gender = o?.gender === 'female' ? 'female' : 'male';
  return {
    gender,
    age: Number.isFinite(age) ? Math.max(OWNER_AGE.min, Math.min(OWNER_AGE.max, age)) : DEFAULT_OWNER.age,
    name: String(o?.name ?? '').replace(/\s+/g, ' ').trim().slice(0, OWNER_NAME_MAX),
    // Kiểu tóc / quần áo không hợp giới tính (vd đổi từ bà chủ sang ông chủ) thì về mặc định
    hair: OWNER_HAIRS.some((h) => h.id === o?.hair && h.for.includes(gender)) ? o!.hair! : 'auto',
    outfit: OWNER_OUTFITS.some((h) => h.id === o?.outfit && h.for.includes(gender)) ? o!.outfit! : 'auto',
  };
}

/** Tên quán mặc định khi tạo ván mới. */
export const DEFAULT_SHOP_NAME = 'Quán Nhà Vườn';

export function emptyStats(): DayStats {
  return { revenue: 0, tips: 0, spent: 0, dishes: 0, guestsServed: 0, guestsLost: 0 };
}

export function createMill(type: MillType, index: number, product: string): MillState {
  return { id: `${type}-${index}`, type, product, input: 0, progress: 0 };
}

/** Ô khởi đầu có trồng sẵn (SlotTypeDef.initialPlants, vd vườn cây có sẵn cam + táo): đặt producer vào ô. */
export function plantInitial(content: Content, slot: FarmSlot, index: number): FarmSlot {
  const producerId = content.slotTypes.get(slot.type).initialPlants?.[index];
  if (producerId) Object.assign(slot, { producerId, lastProducerId: producerId, stage: 'growing', progress: 0 });
  return slot;
}

export function createSlot(type: SlotType, index: number): FarmSlot {
  return { id: `${type}-${index}`, type, producerId: null, stage: 'growing', progress: 0, cyclesDone: 0, lastProducerId: null, tilled: false, wet: 0, tier: 1 };
}

/**
 * Ván mới. `start.line` chọn dòng quán (mặc định theo phong cách quán); `start.cart` = bắt đầu bằng xe đẩy vỉa hè
 * (chỉ khi dòng đó đã có cảnh xe đẩy) - thực đơn chỉ gồm món của xe, hàng có sẵn theo xe.
 */
export function createInitialState(content: Content, seed: number, cuisine: CuisineId = 'vn', owner: Partial<OwnerProfile> = DEFAULT_OWNER, start: { line?: string; cart?: boolean } = {}): GameState {
  // Quán Ốc cũ (phong cách riêng, sạp ốc + dãy nhà phố phía sau) đã bỏ: bắt đầu 'oc' = xe ốc dạo của quán Việt
  if (cuisine === 'oc') {
    cuisine = 'vn';
    start = { line: start.line ?? 'vn_oc', cart: true };
  }
  const b = content.balance;
  const line = start.line && content.lines.has(start.line) && content.lines.get(start.line).shop.cuisine === cuisine ? content.lines.get(start.line) : content.lines.get(DEFAULT_LINE[cuisine]);
  const cart = !!start.cart && !!line.cart.ready;
  const starters = lineRecipes(content, { cuisine, line: line.id })
    .filter((r) => (cart ? line.cart.menu.includes(r.id) && (r.id === line.cart.menu[0] || line.cart.free?.includes(r.id) || (r.unlock.level <= 1 && r.unlock.cost === 0)) : r.unlock.level <= 1 && r.unlock.cost === 0))
    .map((r) => r.id);
  const inventory: Record<string, number> = {};
  for (const s of cart ? line.cart.startInventory : content.cuisines.get(cuisine).startInventory) inventory[s.item] = s.qty;
  const decor = defaultDecor(content, cart ? 'oc' : cuisine, line.country, cart ? undefined : line.id); // xe đẩy lề đường: nội thất lề đường (nền xi măng, bàn nhựa)

  return {
    version: SAVE_VERSION,
    cuisine,
    line: line.id,
    stage: cart ? 'cart' : 'shop',
    owner: cleanOwner(owner),
    bankrupt: false,
    rng: { s: seed | 0 },
    nextId: 1,
    clock: { day: 1, minute: b.openMinute, phase: 'open' },
    money: b.startMoney,
    xp: 0,
    level: 1,
    reputation: b.startReputation,
    inventory,
    menu: { unlocked: [...starters], active: [...starters] },
    upgrades: [],
    decor: {
      owned: decor.map((d) => d.id),
      equipped: Object.fromEntries(decor.map((d) => [d.slot, d.id])) as Record<DecorSlot, string>,
    },
    restaurant: {
      parties: [],
      orders: [],
      staff: content.staff.all().filter((s) => !s.hire).map((s) => ({ id: s.id, orderId: null, energy: b.crew.chefMaxEnergy, fainted: false })),
      kitchenTier: 1,
      spawnTimer: 10,
      layout: {},
      extraTables: [],
      confiscated: [],
      props: [],
      tier: 1,
      waiter: { ...roomFor(content, siteCuisine({ cuisine, stage: cart ? 'cart' : 'shop' })).waiterHome, tasks: [], carrying: [], energy: b.crew.maxEnergy, fainted: false },
      shipper: { energy: b.crew.shipperMaxEnergy, fainted: false, trip: null },
      couriers: [],
      helpers: [],
      umbrellas: { owned: 0, open: [] },
      dirty: {},
      stains: [],
    },
    farm: {
      slots: content.slotTypes.all().flatMap((t) => Array.from({ length: t.initial }, (_, i) => plantInitial(content, createSlot(t.id, i), i))),
      farmer: { ...b.farmer.home, tasks: [], work: null, carry: null, energy: b.crew.maxEnergy, fainted: false },
      tools: [],
      gardeners: [],
      mills: content.mills.all().flatMap((m) => Array.from({ length: m.initial }, (_, i) => createMill(m.id, i, m.products[0]))),
    },
    market: { priceFactor: {} },
    quests: { index: 0, progress: 0, done: false },
    achievements: { counts: {}, done: [], claimed: [] },
    traffic: 1,
    tutorial: null,
    regulars: {},
    profile: { name: DEFAULT_SHOP_NAME, pets: [], petsOut: [] },
    weather: { id: content.weathers.all()[0].id, minutesLeft: 0 },
    crew: { restaurantAway: null, farmerAway: null, pending: [], meals: [], bill: [], farmerWaiting: false, farmerBack: null, farmerLunchDay: 0, revives: 0, dinnerAte: null, hungry: [] },
    contracts: [],
    takeout: { orders: [], nextCall: 0 },
    event: null,
    stats: { today: emptyStats(), total: emptyStats(), season: emptyStats(), year: emptyStats() },
  };
}
