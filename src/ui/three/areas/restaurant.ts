import type { CartStyle } from '../../../data/cartstyle';
import { maxEnergyOf } from '../../../sim/systems/crew';
import * as THREE from 'three';
import { orderColor, partyColor } from '../../colors';
import { makeCashierCounter, type CashierView } from '../cashier';
import { passSlots } from '../../../sim/systems/kitchen';
import { CURB_CART, curbCart, roomFor, siteCuisine, type CuisineId, type DecorSlot, type RoomDef, type StaffDef, type StreetCartKind, type TableDef } from '../../../data';
import type { Game } from '../../../sim/game';
import { stallBlocker, stallBuildCenter, stallEnabled, lineRotOf, stallRectOf, stallSnap, benchBlocker, benchRectOf, benchRotOf, benchSnap, clutterSnap, gridRect, propSnap, tableSnap, cartSnap, canPlaceProp, canPlaceTable, clutterBlocker, clutterDefaultCenter, clutterRectOf, cartBlocker, cartBlocks, cartLocalGeom, cartPlaceOf, footprint, LAYOUT_GRID, propRect, nearestPlaceable, placedProps, roomOf, roomAtTier, kitchenExtra as kitchenExtraOf, seatSpots, tableById, tablePos, wallProps, withRotation } from '../../../sim/layout';
import { heartsOf } from '../../../sim/systems/regulars';
import { makeCashierStaff, makeCook, makeHelperPerson, makeMenuStand, makePet, makePolice, makeRegular, makeShipper, makeShipperBike, makeWaiter } from '../people';
import { isManager, ZONE_GOOD, ZONE_MAX, ZONE_RADIUS, zoneTables } from '../../../sim/systems/helpers';
import { policePending } from '../../../sim/systems/events';
import { animateProp, makeProp } from '../props';
import { activeTables, messRate, moodOf, PEEK } from '../../../sim/systems/customers';
import { hasShipper } from '../../../sim/systems/market';
import { cleanNeed, greetSpot, isReserved, menuStandSpot, needOf } from '../../../sim/systems/service';
import { adultShape, animateCreature, animatePerson, LOOKS, makeBush, makeDish, makePerson, makeTakeawayBag, randomShape, TAKEAWAY_BAG } from '../models';
import { buildSeat, counterExtras, decorateInterior, seatStyle, signText, tableExtras, type InteriorAnimator } from '../cuisine';
import { buildPochaStool, buildPochaTable, koreaClutter, japanClutter, buildStreetGround, buildStreetKitchen, HUTIEU_NAME, HUTIEU_POLE, makeStoneBench, oldWallLamps, STONE_BENCH, streetClutter, streetSpots } from '../street';
import { buildNeighborhood } from '../neighborhood';
import { buildRattanArmchair, buildSpindleChair, buildTurnedTable } from '../furniturevn';
import { FLOOR_TILE, floorTexture, MURAL_H, MURAL_W, muralTexture, WALL_TILE, wallTileTexture } from '../floortex';
import { mergeAdded, mergeStatic } from '../merge';
import { countryOf, lampsOf } from '../../../sim/helpers';
import { HOLD_MS, type Area, type Env, type Pick } from '../stage';
import { setProto } from '../crayon';
import { Bar3D, blinkLeds, bubbleSprite, emojiSprite, G, group, mesh, seeded, setDishArt, speechSprite, textSprite, toon, paintSeason } from '../toon';
import { CALM_CARTS, calmIf } from '../calm';
import { dishIconUrl } from '../itemicons';
import { easeOutBack, wobble } from '../../ease';
import { Particles } from '../fx';
import { FestiveSet } from '../festive';
import { UmbrellaView } from '../umbrellas';
import { nextWaypoint, walkable } from '../../../sim/pathing';
import { Curbside } from '../curbside';
import { Chatter, HUNGRY_UNTIL, updateHunger } from '../chatter';
import { buildEquipment, type EquipDims, type EquipView } from '../equipment';
import { buildBarCounter, buildBarStool, buildGrillInset, buildGrillTable, buildLeatherChair, buildOakChair, buildOakTable, buildPlasticChair, buildPlasticTable, PLASTIC_TABLE_SHRINK, buildWoodStool, buildWoodTable, tintWood, woodMats } from '../furniture';
import { buildBoxStool, buildFloorSeat, buildStoneTable, buildZataku, buildLimTable, buildLimBench, ZATAKU_TOP } from '../furniturejp';
import { buildHood } from '../hoods';
import { buildWasteland, type WastelandView } from '../wasteland';
import { Fireworks } from '../fireworks';
import { lotsCleared } from '../../../sim/systems/home';
import { buildPochaAwning, buildCrateSeat, buildDrumStool, buildDrumTable, buildWalnutGrill } from '../furniturekr';
import { buildBambooStool, buildBambooTable, buildInoxTable, buildSlatChair, joinedTables } from '../furnitureoc';
import type { FurnitureStyle } from '../../../data/types';

/**
 * KHU QUÁN - nội thất quán ăn tông ấm, nhìn kiểu "cắt mái".
 *  - Kích thước phòng lấy từ content.room, bàn từ TableDef + state.restaurant.layout (toạ độ 2D),
 *    quy đổi sang mét bằng wx()/wz(). Nới rộng quán chỉ cần sửa data.
 *  - Màu sàn, tường, bàn ghế lấy từ nội thất đang dùng (state.decor.equipped).
 *  - Chế độ sắp xếp: kéo bàn / đồ trang trí (Pick {type:'table' | 'prop'}) -> dragItem()/endDrag(); bàn xoay = group.rotation.y -π/2.
 *  - Khách quen: model riêng (people.ts), vòng hồng, bảng tên -> ⭐; thú cưng đi lang thang; biển tên quán trên tường sau.
 *  - Phục vụ: bồi bàn (người chơi) vẽ theo state.restaurant.waiter; bong bóng chat trên đầu khách (Pick {type:'party'})
 *    báo việc cần làm; quầy ra món (Pick {type:'pass'}) bày các món bếp đã nấu xong.
 */

/** Câu quản lý chào mời khách ở bệ menu trước cửa, theo quán. */
const GREETINGS: Record<string, string[]> = {
  vn: ['Mời anh chị vào quán ạ!', 'Quán còn bàn trống nè!', 'Hôm nay có món mới ngon lắm ạ!', 'Ghé ăn chút cho ấm bụng nha!'],
  jp: ['Irasshaimase!', 'Mời quý khách vào ạ!', 'Ramen nóng hổi đây ạ!', 'Còn chỗ ngồi quầy nè!'],
  kr: ['Eoseo oseyo!', 'Mời vào ăn thịt nướng ạ!', 'Quán còn bàn nướng trống nè!', 'Annyeonghaseyo!'],
  oc: ['Vô ăn ốc đi anh chị ơi!', 'Ốc tươi mới về nè!', 'Bàn trống sẵn rồi nè!', 'Nhậu chút cho vui nha!'],
};

/** Người chơi (chủ quán tự chạy bàn) chào khách vừa tới cửa, theo quán. */
const WELCOME: Record<string, string[]> = {
  vn: ['Xin chào quý khách!', 'Mời anh chị vào ạ!', 'Chào mừng quý khách!', 'Mời vào, mời vào ạ!'],
  jp: ['Irasshaimase!', 'Xin chào quý khách!', 'Mời quý khách vào ạ!', 'Chào mừng quý khách!'],
  kr: ['Eoseo oseyo!', 'Xin chào quý khách!', 'Annyeonghaseyo!', 'Mời quý khách vào ạ!'],
  oc: ['Xin chào anh chị!', 'Vô đây ngồi nè anh chị!', 'Mời anh chị vô ạ!', 'Chào quý khách nha!'],
};
/** Khách ăn xong trả tiền ra về: cảm ơn, hẹn quay lại. */
const GOODBYE: Record<string, string[]> = {
  vn: ['Cảm ơn quý khách!', 'Hẹn gặp lại anh chị nha!', 'Lần sau ghé tiếp nhé ạ!', 'Cảm ơn, đi đường cẩn thận ạ!'],
  jp: ['Arigatou gozaimashita!', 'Cảm ơn quý khách!', 'Hẹn gặp lại ạ!', 'Lần sau ghé nữa nha!'],
  kr: ['Kamsahamnida!', 'Cảm ơn quý khách!', 'Hẹn gặp lại ạ!', 'Lần sau ghé nữa nha!'],
  oc: ['Cảm ơn anh chị nha!', 'Bữa sau ghé nữa nha!', 'Hẹn gặp lại nè!', 'Về cẩn thận nha anh chị!'],
};

/** Mặt theo tâm trạng khi chờ món: vui vẻ, bình thường, chán nản, tức giận. */
const MOOD_FACES = ['😄', '🙂', '😒', '😠'];
/** Chỗ đặt đĩa trên quầy line (mét, so với tâm quầy): 2 hàng, mỗi hàng n/2 đĩa cách nhau 0.5 m. */
function passSlotsXY(n: number): [number, number][] {
  const cols = Math.ceil(n / 2);
  return Array.from({ length: cols * 2 }, (_, i) => [((i % cols) - (cols - 1) / 2) * 0.5, i < cols ? -0.12 : 0.2] as [number, number]);
}
const PASS_TOP = 1.02;

interface PartyFx {
  bar: Bar3D;
  /** Bong bóng chính (cần menu / chọn xong / tâm trạng) và bong bóng các món đã gọi. */
  main: THREE.Sprite | null;
  mainKey: string;
  dishes: THREE.Sprite | null;
  dishesKey: string;
  holder: THREE.Group;
  /** Câu rao của khách mua mang về (hiện từ lúc tới chỗ đứng tới khi bồi bàn ghi món). */
  speech?: THREE.Sprite | null;
}

/** Seed hình ảnh theo id bàn (mỗi bàn gỗ lệch một kiểu, cố định giữa các lần tải). */
const seedOf = (id: string) => [...id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) | 0, 7);
const TAKEAWAY_LINE = 'Em mua mang về anh/chị ơi!';
const CLEAN_LINE = 'Dọn bàn cho anh/chị đi em ơi!';
const UNIT = 55; // số đơn vị toạ độ 2D ứng với 1 mét trong cảnh

/** Bảng tên khách quen: nền kem viền hồng, tên + dãy tim. */
function tagSprite(name: string, hearts: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 128;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#fffaf1';
  c.strokeStyle = '#ff8fc0';
  c.lineWidth = 8;
  c.beginPath();
  c.roundRect(8, 8, 368, 112, 40);
  c.fill();
  c.stroke();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#3b2a1e';
  c.font = 'bold 46px Mali, system-ui, sans-serif';
  c.fillText(name, 192, 48);
  c.fillStyle = '#e2468a';
  c.font = 'bold 34px Mali, system-ui, sans-serif';
  c.fillText(hearts, 192, 92);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sprite.scale.set(1.2, 0.4, 1);
  sprite.renderOrder = 10;
  return sprite;
}
const WALK_SPEED = 4.2;
/** Khoảng cách tối thiểu giữa hai người (mét) - dưới mức này khách đang đi sẽ lách ra. */
const PERSON_GAP = 0.55;
const TABLE_TOP = 0.8;
const COUNTER_TOP = 1.1;
const WALL_H = 4.9;

interface Actor {
  g: THREE.Group;
  tx: number;
  tz: number;
  /** Hướng nhìn khi đã ngồi/đứng yên. */
  face: number;
  /** Độ cao khi đã vào chỗ (ngồi ghế thì nhô lên). */
  restY: number;
  leaving: boolean;
  /** Các điểm phải đi qua trước khi tới đích (vào: cửa quán; về: cửa → chỗ đậu xe / cuối vỉa hè). */
  via: [number, number][];
  /** Đã xếp đường ra về chưa. */
  exitSet?: boolean;
  /** Đã có ghế (để ngồi khi tới nơi) và đang ăn (đưa tay lên miệng). */
  seated: boolean;
  eating: boolean;
  /** Khách quen: bảng tên (hiện vài giây lúc mới tới) rồi thu thành ngôi sao nhỏ trên đầu. */
  regular?: { tag: THREE.Sprite; star: THREE.Sprite; born: number };
  /** Điểm rẽ kế tiếp khi đi vòng qua bàn ghế (pathing), tính lại vài lần mỗi giây. */
  wp?: PathCache;
  /** Chỗ đứng ngay sau ghế (lùi ra khỏi bàn): vào chỗ thì tới đây trước rồi mới ngồi, ra về thì lùi ra đây trước. */
  out?: [number, number] | null;
  /** Đã tới chỗ đứng sau ghế (đang vào ghế / đang ngồi). */
  atOut?: boolean;
  /** Khách mua mang về: đứng chờ (không ngồi), không đi qua cửa quán, nhận túi đồ cầm tay rồi đi. */
  takeaway?: boolean;
  bag?: THREE.Object3D;
}

/** Đường vòng qua bàn ghế đang đi: điểm rẽ kế tiếp + đích lúc tính + mốc thời gian. */
interface PathCache {
  wp: [number, number];
  goal: [number, number];
  at: number;
}

interface PropView {
  g: THREE.Group;
  pad: THREE.Mesh;
  hand: THREE.Sprite;
  def: string;
}

interface TableView {
  def: TableDef;
  g: THREE.Group;
  /** Tấm báo hợp lệ/không hợp lệ dưới chân bàn khi đang kéo. */
  pad: THREE.Mesh;
  hand: THREE.Sprite;
}

setDishArt(dishIconUrl);

/** Icon món trong bong bóng: ảnh chụp model 3D của món (bubbleSprite nhận dạng tiền tố dish:), emoji làm dự phòng. */
function dishBubbleIcon(content: { recipes: { get(id: string): { icon: string } } }, recipeId: string): string {
  return `dish:${recipeId}~${content.recipes.get(recipeId).icon}`;
}

/** Màu xe đang xem thử (bảng tuỳ chỉnh xe): dựng lại quán sẽ dùng màu này thay cho màu đã mua. */
let cartPreviewStyle: CartStyle | null = null;
export function setCartPreviewStyle(style: CartStyle | null): void {
  cartPreviewStyle = style;
}

export class RestaurantArea implements Area {
  id = 'restaurant';
  label: string;
  /** Nội thất đang xem trước ở bảng Siêu thị (app.ts đặt mỗi khung hình); null = màu theo đồ đang dùng. */
  previewDecor: Partial<Record<string, string>> | null = null;
  icon = '🏠';
  root = new THREE.Group();
  view: Area['view'];
  rainBox: Area['rainBox'];
  /** Quán ốc: vùng dưới sạp dù / mái kéo dài không có mưa (street.ts cập nhật). */
  rainShelter?: Area['rainShelter'];

  // Kích thước phòng (mét)
  private halfW: number;
  /** Mét quán rộng thêm về phía Đông so với hạng 1 (dãy bếp dài thêm chừng đó). */
  private kitchenExtra = 0;
  private backZ: number;
  private frontZ: number;
  private kitchenZ: number;
  /** Mép trái gian bếp (mét): bên trái là lối đi vào WC + kho hàng. */
  private kitchenX1: number;
  private door: [number, number];
  private queueZ: number;
  /** Kiểu mặt bằng (room.plan): bếp tường sau / quầy chữ L (quán Nhật) / bếp sát cửa (quán Việt). */
  private plan: 'back' | 'L' | 'front';
  /** Biển tên quán trên tủ kính quán Việt. */
  private frontSign: { board: THREE.Group; w: number; text: string; mesh: THREE.Mesh | null } | null = null;
  /** Giữa hai cửa WC / kho (treo chữ Phúc ở quán Việt). */
  private corridorX = 0;

  // Vật liệu riêng của quán để đổi màu theo nội thất đang dùng
  private mats = {
    floorA: toon(0xc98b4f, {}),
    floorB: toon(0xd9a066, {}),
    wall: toon(0xf8e3bd, {}),
    trim: toon(0xb9733f, {}),
    top: toon(0xe0a868, {}),
    base: toon(0x8a5a35, {}),
    seat: toon(0xe2703a, {}),
    back: toon(0xb9733f, {}),
  };
  /** Bàn ghế gỗ mộc quán Việt (vân gỗ, đổi màu theo nội thất). */
  private wood = woodMats();
  private padMat = new THREE.MeshBasicMaterial({ color: 0x5fd068, transparent: true, opacity: 0.55 });
  private bulbMat = toon(0xfff1c2, { emissive: 0xffc861, emissiveIntensity: 0.3 });
  private windowMat = toon(0xbfe6ff, { transparent: true, opacity: 0.3 });
  /** Lớp gạch bông trên sàn phòng ăn (null ở quán ốc ngoài trời). */
  private tileFloor: THREE.Mesh | null = null;
  /** Phần quán còn nới thêm về phía Đông tới hạng cao nhất (m). */
  private eastExtra = 0;
  /** Bãi đất hoang bên Đông + phía sau quán (wasteland.ts). */
  private wasteland: WastelandView | null = null;
  /** Lớp gạch ốp tường (mặt trong tường sau + hai tường bên), hiện khi tường đang dùng có pattern 'walltile'. */
  private wallTiles: THREE.Mesh[] = [];
  private wallTileKey = '';

  private actors = new Map<string, Actor>();
  /** servedAt: mốc env.t lúc món vừa ra bàn (để đĩa nảy lên), -1 = chưa ra. */
  private dishes = new Map<number, { g: THREE.Group; sprite: THREE.Sprite; food: THREE.Group | null; servedAt: number }>();
  /** Gọi khi một nhóm khách trả tiền: vị trí thế giới của bàn + số tiền (app.ts cho xu bay về HUD). */
  onPaid: (world: THREE.Vector3, amount: number) => void = () => {};
  private partyFx = new Map<number, PartyFx>();
  /** Theo dõi "ai được phục vụ trước": pha + số món đã ra của từng nhóm ở khung hình trước. */
  private prevPhase = new Map<number, string>();
  private prevServed = new Map<number, number>();
  /** Câu than phiền đang hiện trên đầu nhóm khách (bong bóng chữ) + lúc than gần nhất (không than dồn dập). */
  private complaints = new Map<number, { sprite: THREE.Sprite; at: number }>();
  private lastComplaint = new Map<number, number>();
  /** Đĩa trên quầy ra món theo id đơn. */
  private passPlates = new Map<number, THREE.Group>();
  /** Chỗ đặt đĩa trên quầy line theo hạng bếp. */
  private passXY: [number, number][] = passSlotsXY(6);
  private passBell!: THREE.Sprite;
  private waiter!: { g: THREE.Group; ring: THREE.Mesh; hand: THREE.Group; handKey: string; lastX: number; lastZ: number };
  /** smoke: giây còn lại tới lần phả khói bếp kế tiếp; yaw: hướng đứng; puff: chỗ khói bốc (mặc định: sát tường sau). */
  private chefs: { g: THREE.Group; icon: THREE.Sprite; iconFor: string; bar: Bar3D; smoke: number; yaw: number; puff?: [number, number]; wok: Wok; talk: Chatter }[] = [];
  private fx = new Particles(this.root);
  private tables = new Map<string, TableView>();
  private drag: { kind: 'table' | 'prop' | 'cart' | 'clutter' | 'bench' | 'kitchen' | 'line'; id: string; x: number; y: number } | null = null;
  /** Khối xe đẩy (xe + đầu bếp + quầy line + dù + hơi bốc): dựng theo chỗ mặc định rồi dời / xoay cả khối theo chỗ người chơi đặt. */
  private cartUnit = new THREE.Group();
  private clutterUnit = new THREE.Group();
  private clutterKey = '';
  /** Bàn tay ✋ báo xe / góc chất đồ kéo được (chế độ sắp xếp), như bàn và đồ trang trí. */
  private cartHand: THREE.Sprite | null = null;
  private clutterHand: THREE.Sprite | null = null;
  private kitchenHand: THREE.Sprite | null = null;
  private lineHand: THREE.Sprite | null = null;
  private updateHands(env: Env): void {
    const { ctx } = this.game;
    const one = (key: 'cartHand' | 'clutterHand' | 'kitchenHand' | 'lineHand', at: { x: number; y: number } | null, h: number, dragging: boolean) => {
      if (!at) return;
      let s = this[key];
      if (!s) {
        s = emojiSprite('✋', 0.55);
        s.userData.keep = true;
        this.root.add(s);
        this[key] = s;
      }
      s.visible = env.editLayout && !dragging;
      s.position.set(this.wx(at.x), h + Math.sin(env.t * 3 + at.x) * 0.08, this.wz(at.y));
    };
    const pl = cartPlaceOf(ctx);
    one('cartHand', pl ? { x: this.drag?.kind === 'cart' ? this.drag.x : pl.x, y: this.drag?.kind === 'cart' ? this.drag.y : pl.y } : null, 3.2, this.drag?.kind === 'cart');
    const cr = clutterRectOf(ctx);
    const cm = cr ? (this.drag?.kind === 'clutter' ? { x: this.drag.x, y: this.drag.y } : { x: (cr.x1 + cr.x2) / 2, y: (cr.y1 + cr.y2) / 2 }) : null;
    one('clutterHand', cm, 2.4, this.drag?.kind === 'clutter');
    for (const u of ['kitchen', 'line'] as const) {
      const r = stallRectOf(ctx, u);
      one(u === 'kitchen' ? 'kitchenHand' : 'lineHand', r ? (this.drag?.kind === u ? { x: this.drag.x, y: this.drag.y } : { x: (r.x1 + r.x2) / 2, y: (r.y1 + r.y2) / 2 }) : null, u === 'kitchen' ? 2.6 : 1.9, this.drag?.kind === u);
    }
  }

  /** Xe ốc dạo: dời quầy bếp (cả khối bàn ốc + bếp nướng + đầu bếp) và quầy line theo chỗ người chơi đặt (hoặc chỗ đang kéo). */
  private passG: THREE.Group | null = null;
  private passBase: { x: number; z: number } | null = null;
  private stallKey = '';
  private updateStall(): void {
    const { ctx } = this.game;
    if (!stallEnabled(ctx)) return;
    const mid = (u: 'kitchen' | 'line') => {
      if (this.drag?.kind === u) return { x: this.drag.x, y: this.drag.y };
      const r = stallRectOf(ctx, u)!;
      return { x: (r.x1 + r.x2) / 2, y: (r.y1 + r.y2) / 2 };
    };
    const k = mid('kitchen');
    const l = mid('line');
    const rot = lineRotOf(ctx);
    if (!this.stallLights) {
      const mk = (range: number) => {
        const light = new THREE.PointLight(0xffc878, 0, range, 1.3);
        this.root.add(light);
        return light;
      };
      this.stallLights = { kitchen: this.lampPost?.light ?? mk(4.2), line: mk(3.2) };
    }
    if (!this.lampPost) this.stallLights.kitchen.position.set(this.wx(k.x), 2.4, this.wz(k.y) + 0.5);
    this.stallLights.line.position.set(this.wx(l.x), 2.2, this.wz(l.y) + 0.5);
    const key = `${k.x},${k.y},${l.x},${l.y},${rot}`;
    if (key === this.stallKey) return;
    this.stallKey = key;
    const dk = stallBuildCenter(ctx, 'kitchen');
    const dl = stallBuildCenter(ctx, 'line');
    this.cartUnit.position.set(this.wx(k.x) - this.wx(dk.x), 0, this.wz(k.y) - this.wz(dk.y));
    if (this.passG) {
      this.passBase ??= { x: this.passG.position.x, z: this.passG.position.z };
      this.passG.position.set(this.passBase.x + this.wx(l.x) - this.wx(dl.x), 0, this.passBase.z + this.wz(l.y) - this.wz(dl.y));
      this.passG.rotation.y = (rot * Math.PI) / 4;
    }
  }
  private shelterBase: { x1: number; x2: number; z1: number; z2: number } | null = null;
  /** Lệch giữa chỗ con trỏ chạm sàn lúc bắt đầu kéo và tâm vật: giữ nguyên để vật không "nhảy" ra sau con trỏ. */
  private grab: { dx: number; dy: number } | null = null;
  private props = new Map<string, PropView>();
  private selMat = new THREE.MeshBasicMaterial({ color: 0xffd23e, transparent: true, opacity: 0.45 });
  /** Thú cưng đi lang thang trong khu ăn uống (chỉ là hình ảnh, sim chỉ biết đang nuôi con nào). */
  private pets = new Map<string, { id: string; g: THREE.Group; x: number; z: number; tx: number; tz: number; wait: number; petting: number; wp?: PathCache }>();
  /** Biển tên quán trên tường sau. */
  private nameSign: { text: string; g: THREE.Group } | null = null;
  /** Mặt bằng theo hạng quán lúc dựng cảnh (lên hạng thì app.ts dựng lại cả khu). */
  readonly room: RoomDef;
  private unsub: (() => void)[] = [];
  private floats: { sprite: THREE.Sprite; life: number }[] = [];
  private lamps: THREE.PointLight[] = [];
  /** Đèn sáng quầy bếp / quầy line của xe ốc ban đêm (đi theo chỗ người chơi đặt quầy). */
  private stallLights: { kitchen: THREE.PointLight; line: THREE.PointLight } | null = null;
  /** Chân đèn gỗ của quầy bếp xe ốc (đi theo quầy): ruột bóng sáng dần khi trời tối + đèn nó chiếu ra. */
  private lampPost: { light: THREE.PointLight; bulb: THREE.MeshToonMaterial } | null = null;
  /** Đèn bên trong xe hủ tiếu / xe bánh mì (không dựng bóng, chỉ có ánh sáng ấm trong xe). */
  private cartInnerLight: THREE.PointLight | null = null;
  private firstFrame = true;
  /** Trước cửa quán: đường, xe cộ, bãi giữ xe, bác bảo vệ, khách tới bằng xe (curbside.ts). */
  private curb!: Curbside;
  /** Trang thiết bị đã mua ở Siêu thị (equipment.ts): dựng lại khi mua thêm. */
  private equip: { key: string; view: EquipView } | null = null;
  /** Viền LED quanh biển tên quán (khi có Biển hiệu đèn LED). */
  private signLeds: THREE.MeshBasicMaterial[] = [];
  /** Đồ trang trí theo phong cách quán (đèn lồng đung đưa, quạt quay...). */
  private interior: InteriorAnimator;
  /** Quán ốc vỉa hè (không tường, xe đẩy + bếp nướng dưới sạp dù - xem street.ts). */
  private street: boolean;
  /** Giai đoạn xe đẩy (dòng quán chưa lên quán): cảnh vỉa hè như quán ốc nhưng là xe đẩy của dòng đó. */
  private cart = false;
  /** Mặt bằng / cảnh đang dựng (siteCuisine): xe đẩy dựng như quán ốc; trang trí, bàn ghế, bếp theo phong cách này. */
  private site: CuisineId = 'vn';
  /** Cập nhật xóm quanh quán (cửa sổ sáng đèn khi tối). */
  private neighborhood: (night: number) => void = () => {};
  /** Quán ốc về đêm tối hơn hẳn (chỉ còn dây đèn vàng, lửa than) - Stage đọc. */
  nightDark = 0;
  /** Anh shipper đứng cạnh xe máy đậu trước cửa quán; đi giao thì cả người lẫn xe vắng mặt. */
  private shipper: { person: THREE.Group; bike: THREE.Group; badge: THREE.Sprite } | null = null;
  /** Cập nhật riêng khu bếp vỉa hè (than hồng lập loè). */
  private streetAnim: InteriorAnimator = () => {};
  /** Đèn vàng lớn trên bức tường cũ sau xe đẩy Việt (sáng theo đêm). */
  private wallLamps: (night: number) => void = () => {};

  constructor(private game: Game) {
    const room = (this.room = roomOf(game.ctx));
    this.plan = room.plan ?? 'back';
    this.halfW = room.width / 2 / UNIT + 0.4;
    this.backZ = this.wz(0) - 0.7;
    this.frontZ = this.wz(room.height) + 0.4;
    this.kitchenZ = this.wz(room.kitchenDepth);
    // Gian bếp giữ nguyên chỗ so với quầy ra món khi quán rộng thêm (giai đoạn 14: 540 → 620); lối đi WC / kho bên trái rộng ra
    // Giai đoạn 15: quán nới về phía Đông thì gian bếp giữ mép trái, dãy bếp dài thêm sang phải (kitchenExtra)
    this.kitchenX1 = -this.halfW + 4 + 40 / UNIT;
    this.kitchenExtra = kitchenExtraOf(game.ctx) / UNIT;
    this.door = [0, this.frontZ + 0.6];
    this.queueZ = this.wz(room.height - 32);
    const depth = this.frontZ - this.backZ;
    // Giai đoạn 15: nhìn lùi ra một chút để thấy vỉa hè, con đường, bãi giữ xe hai bên
    this.view = { position: [0, depth * 1.0, depth * 1.18 + 1.4], target: [0, 0.6, 1.4], orbit: 0.95, zoomOut: 2.2 };
    this.rainBox = { min: [-22, 0, this.backZ - 13], max: [22, 14, this.backZ - 0.5] };

    this.cart = game.state.stage === 'cart';
    this.site = siteCuisine(game.state);
    this.label = this.cart ? game.content.lines.get(game.state.line).cart.name : game.content.cuisines.get(game.state.cuisine).name;
    this.root.userData.areaRoot = true;
    this.street = this.site === 'oc';
    if (this.street) {
      this.nightDark = 0.7;
      // Ngoài trời: mưa rơi khắp khu quán (cả bàn ghế), không chỉ ngoài cửa sổ
      this.rainBox = { min: [-this.halfW - 14, 0, this.backZ - 3], max: [this.halfW + 14, 12, this.frontZ + 12] };
      // Nền vỉa hè + dãy nhà phố: cảnh tĩnh, gộp mesh (merge.ts)
      const ground = group(this.root);
      const oldWall = this.cart && countryOf(game.ctx) === 'vn';
      buildStreetGround(ground, this.dims(), this.mats, oldWall, this.jpCart, this.krCart, this.calmed(), this.cartKind() === 'hutieu'); // xe hủ tiếu: hàng rào sắt; xe đẩy Việt khác: bức tường cũ thay dãy nhà phố
      mergeStatic(ground, false);
      if (oldWall) this.wallLamps = oldWallLamps(this.root, this.dims(), game.state.restaurant.stringLights ? 0 : lampsOf(this.game.ctx));
    const kind = curbCart(game.content, game.state);
    const dc = clutterDefaultCenter(game.ctx);
    const clutter = dc && (kind ? CURB_CART.clutter[kind] : { x1: dc.x - 1, y1: dc.y - 1, x2: dc.x + 1, y2: dc.y + 1 });
    if (clutter) {
      // Góc chất đồ dời được: dựng ở chỗ mặc định trong nhóm riêng, `updateClutter` dời theo chỗ người chơi đặt; bấm vào = chọn khối (chế độ sắp xếp)
      this.clutterUnit.userData.keep = true;
      this.clutterUnit.userData.noMerge = true;
      this.clutterUnit.userData.pick = { type: 'clutter', id: 'clutter' } satisfies Pick;
      this.root.add(this.clutterUnit);
      const cx = this.wx((clutter.x1 + clutter.x2) / 2);
      const cz = this.wz((clutter.y1 + clutter.y2) / 2);
      // Xe ốc dạo: góc chất đồ nhỏ hơn (chỗ hẹp giữa quầy line và hàng rào), thu nhỏ khối
      const holder = kind ? this.clutterUnit : group(this.clutterUnit, { p: [cx, 0, cz], s: 0.8 });
      (this.jpCart ? japanClutter : this.krCart ? koreaClutter : streetClutter)(holder, kind ? cx : 0, kind ? cz : 0);
    }
      for (const x of [-this.halfW * 0.5, this.halfW * 0.5]) {
        const lamp = new THREE.PointLight(0xffc27a, 0, 0, 0);
        lamp.position.set(x, 3.2, 0.5);
        this.lamps.push(lamp);
        this.root.add(lamp);
      }
    } else this.mergeBuilt(() => this.buildRoom()); // tường, sàn, cửa sổ, hành lang: cảnh tĩnh → gộp mesh
    {
      // Lớp gạch hoa văn phủ sàn (quán trong nhà: phòng ăn, bếp lát gạch trắng đè lên; quán ốc: cả nền lát ô) -
      // hiện khi sàn đang dùng có hoa văn (DecorDef.pattern), texture đổi theo món
      const z1 = this.street ? this.backZ - 0.3 : this.plan === 'back' ? this.kitchenZ : this.backZ;
      const z2 = this.street ? this.frontZ + 0.3 : this.frontZ;
      const w = this.halfW * 2;
      const dz = z2 - z1;
      const geo = new THREE.PlaneGeometry(w, dz);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      // UV theo toạ độ thế giới, gốc trùng gốc lưới sắp xếp (góc trái-trên mặt bằng): viên gạch 1 m khớp đúng 2 × 2 ô lưới 0,5 m
      const pos = geo.attributes.position as THREE.BufferAttribute;
      const zc = (z1 + z2) / 2;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) - this.wx(0)) / FLOOR_TILE, (this.wz(0) - (zc - pos.getY(i))) / FLOOR_TILE);
      this.tileFloor = mesh(this.root, geo, toon(0xffffff, { map: floorTexture('encaustic', 0xd9a23b, 0x8e2f25) }), { p: [0, this.street ? 0.11 : 0.012, (z1 + z2) / 2], r: [-Math.PI / 2, 0, 0], cast: false });
      this.tileFloor.userData.keep = true;
      this.tileFloor.visible = false;
    }
    // Trang trí lễ hội: dây treo dọc hai tường bên, đồ đứng hai bên cửa (chỉ hiện vào ngày lễ)
    {
      const { halfW, backZ, frontZ } = this;
      const x = halfW - 0.3;
      this.festive = new FestiveSet(
        this.root,
        [
          [[-x, 3.5, backZ + 0.8], [-x, 3.5, frontZ - 0.3]],
          [[x, 3.5, backZ + 0.8], [x, 3.5, frontZ - 0.3]],
        ],
        [[-2.2, 0, frontZ + 0.55], [2.2, 0, frontZ + 0.55]],
      );
    }
    this.buildKitchen();
    this.buildCashier();
    // Quán lớn về phía Đông + ra phía sau (tường Tây sát bãi xe và mặt tiền đứng yên): dời cả khu theo phần đã nới so với hạng 1.
    // Phần đất quán sẽ lấn ra ở các hạng sau là bãi đất hoang (wasteland.ts), dọn xong mới nâng hạng.
    {
      const ctx = game.ctx;
      const base = roomAtTier(ctx, 1);
      const fin = roomAtTier(ctx, game.content.room.tiers.length);
      const sx = (room.width - base.width) / 2 / UNIT;
      const sz = -(room.height - base.height) / 2 / UNIT;
      this.root.position.set(sx, 0, sz);
      const shift = (v: [number, number, number]): [number, number, number] => [v[0] + sx, v[1], v[2] + sz];
      this.view = { ...this.view, position: shift(this.view.position as [number, number, number]), target: shift(this.view.target as [number, number, number]) };
      this.rainBox = { min: shift(this.rainBox.min as [number, number, number]), max: shift(this.rainBox.max as [number, number, number]) };
      this.eastExtra = (fin.width - room.width) / UNIT;
      this.wasteland = buildWasteland(group(this.root), {
        westX: -this.halfW,
        frontZ: this.frontZ,
        tier: game.state.restaurant.tier,
        cuisine: this.jpCart ? 'jp' : this.krCart ? 'kr' : this.site,
        street: this.street,
        // Mép Đông / mép sau của quán ở từng hạng (toạ độ khu quán hiện tại)
        tiers: game.content.room.tiers.map((_, i) => {
          const r = roomAtTier(ctx, i + 1);
          return { eastX: -this.halfW + r.width / UNIT + 0.8, backZ: this.frontZ - (r.height / UNIT + 1.1) };
        }),
      });
    }
    // Phố xá theo quốc gia (quán ốc là phố Việt): Nhật / Hàn vỉa hè gạch block + cột điện bê tông, Việt cột điện chằng chịt
    const country = countryOf(game.ctx);
    const hutieu = this.cartKind() === 'hutieu' ? streetSpots(this.dims(), 'hutieu').cart : null;
    const feed: [number, number, number] | undefined = hutieu ? [hutieu.x + HUTIEU_POLE.dx, HUTIEU_POLE.h, hutieu.z + HUTIEU_POLE.dz] : undefined;
    // Quán lề đường: ghế đá trên bãi cỏ sát mép quán, gần cột điện - khách chưa có bàn ngồi chờ (tối đa 4 người)
    const benchAt = this.street ? { x: -this.halfW - 0.75, z: this.frontZ - 1.3 } : undefined;
    this.curb = new Curbside(this.root, { halfW: this.halfW, frontZ: this.frontZ, backZ: this.backZ, door: this.door, hasRoad: this.street, grassLot: this.street, terrazzo: this.site === 'vn', japan: country === 'vn' ? undefined : country, vietPoles: country === 'vn', poleMoved: !!this.game.state.restaurant.poleMoved, poleCost: this.game.content.balance.pole.cost, feed, benchAt });
    if (benchAt) this.buildWaitBench(benchAt);
    // Xóm quanh quán: dãy nhà sau hẻm, nhà mặt tiền + cây xanh hai bên ngoài bãi xe (neighborhood.ts)
    const hood = group(this.root);
    this.neighborhood = buildNeighborhood(hood, { halfW: this.halfW, backZ: this.backZ, frontZ: this.frontZ, street: this.street, eastExtra: this.eastExtra });
    mergeStatic(hood, false);
    this.interior = decorateInterior(this.site, this.root, {
      halfW: this.halfW,
      backZ: this.backZ,
      frontZ: this.frontZ,
      kitchenZ: this.kitchenZ,
      kitchenX1: this.kitchenX1,
      kitchenExtra: this.kitchenExtra,
      wallH: WALL_H,
      curb: !!curbCart(game.content, game.state),
      line: game.state.line,
      stringLights: !stallEnabled(game.ctx) || !!game.state.restaurant.stringLights,
      lamps: lampsOf(game.ctx),
      lampMax: game.content.balance.lamps.max,
      japan: this.jpCart,
      korea: this.krCart,
      kitchenCenter: this.plan === 'L' ? this.wx(76) : undefined,
      corridorX: this.corridorX,
      lcounter: this.plan === 'L' ? { x: this.wx(170), zBack: this.backZ + 0.1, zCorner: this.wz(340), xStart: -this.halfW } : undefined,
    });

    this.unsub.push(game.bus.on('party/arrived', () => this.say(WELCOME)));
    this.unsub.push(game.bus.on('party/left', (e) => {
      if (e.reason === 'paid') this.say(GOODBYE);
      let anchor: THREE.Vector3 | null = null;
      const table = e.tableId ? tableById(game.ctx, e.tableId) : null;
      if (table) {
        const at = tablePos(game.ctx, table);
        anchor = new THREE.Vector3(this.wx(at.x), 0, this.wz(at.y));
      }
      for (const [key, actor] of this.actors) {
        if (!key.startsWith(`${e.partyId}:`)) continue;
        actor.leaving = true;
        anchor ??= actor.g.position.clone();
        if (e.reason === 'closed') continue; // hết ca, khách về không giận
        if (e.reason !== 'paid') {
          const angry = emojiSprite('💢', 0.45);
          angry.position.set(0, 1.55, 0);
          actor.g.add(angry);
        }
      }
      if (!anchor || e.reason === 'closed') return;
      // Khách vui: tim bay lên (có tip thì nhiều tim hơn)
      if (e.reason === 'paid') this.fx.burst(e.tip > 0 ? '💖' : '😊', anchor.clone().setY(1.7), { count: e.tip > 0 ? 4 : 1, up: 1.6, spread: 0.7, gravity: 0.6, life: 1.3, size: 0.4, stagger: 0.08 });
      if (e.reason === 'paid') this.onPaid(this.root.localToWorld(anchor.clone().setY(1.2)), e.total + e.tip);
      const sprite = e.reason === 'paid' ? textSprite(`+${e.total + e.tip}`, '#2f8f3a') : emojiSprite('💢', 0.8);
      sprite.position.set(anchor.x, 2, anchor.z);
      this.root.add(sprite);
      this.floats.push({ sprite, life: 1.8 });
    }));
  }

  /** Gỡ các đăng ký sự kiện (khi app dựng lại khu quán sau lúc lên hạng). */
  dispose(): void {
    for (const off of this.unsub) off();
    this.unsub = [];
  }

  private dims() {
    return { halfW: this.halfW, backZ: this.backZ, frontZ: this.frontZ, kitchenZ: this.kitchenZ };
  }

  private police: THREE.Group | null = null;

  /** Công an khu vực (quán ốc): đứng trước cửa quán trong lúc chờ chủ quán quyết, thỉnh thoảng chỉ tay vào bàn ghế. */
  private updatePolice(env: Env): void {
    const on = !!policePending(this.game.ctx);
    if (!this.police && !on) return;
    if (!this.police) {
      const p = makePolice();
      const badge = emojiSprite('👮', 0.55);
      badge.position.set(0, 2.4, 0);
      p.add(badge);
      p.position.set(-0.8, 0, this.frontZ + 1.0);
      this.root.add(p);
      this.police = p;
    }
    this.police.visible = on;
    if (on) {
      this.police.rotation.y = Math.PI * 0.8 + Math.sin(env.t * 0.7) * 0.35;
      animatePerson(this.police, env.t, { wave: Math.max(0, Math.sin(env.t * 1.3)) });
    }
  }

  /** Quầy cashier nhận đơn giao tận nơi (từ hạng balance.takeout.tier): sát tường trước, bên trái cửa. */
  private cashier: CashierView | null = null;
  private buildCashier(): void {
    const c = roomOf(this.game.ctx).cashier;
    if (!c) return;
    // Quầy dọc (mặt quay về phía cửa, bảng tên ở đầu quầy nhìn ra đường) / quán ốc: quầy ngang cạnh quầy line
    const yaw = c.face === 'left' ? -Math.PI / 2 : 0;
    this.cashier = makeCashierCounter(c.face === 'left' ? 'end' : 'front');
    this.cashier.g.position.set(this.wx(c.x), 0, this.wz(c.y));
    this.cashier.g.rotation.y = yaw;
    this.cashier.g.userData.pick = { type: 'cashier', id: 'cashier' } satisfies Pick;
    this.root.add(this.cashier.g);
    // Nhân viên trực quầy (trang phục theo quán), đứng sau quầy nhìn ra phía mặt quầy
    const staff = makeCashierStaff(this.site);
    staff.position.set(this.wx(c.staff.x), 0, this.wz(c.staff.y));
    staff.rotation.y = yaw;
    staff.userData.pick = { type: 'cashier', id: 'cashier' } satisfies Pick;
    this.root.add(staff);
    this.cashierStaff = staff;
    // Dãy ghế chờ sau lưng nhân viên (cùng kiểu ghế của quán), quay mặt vào trong quán
    this.waitSeats = c.seats.map((s, i) => {
      const chair = group(this.root, { p: [this.wx(s.x), 0, this.wz(s.y)], r: [0, Math.PI, 0] });
      this.diningChair(chair, 900 + i);
      return { x: this.wx(s.x), z: this.wz(s.y) };
    });
  }

  /** Ghế đá cho khách chờ bàn (quán lề đường): quay mặt ra đường (+z), 4 chỗ ngồi; khách thừa đứng ngay phía trước ghế. */
  private buildWaitBench(at: { x: number; z: number }): void {
    const bench = makeStoneBench();
    bench.userData.keep = true;
    bench.userData.noMerge = true;
    bench.userData.pick = { type: 'bench', id: 'bench' } satisfies Pick;
    this.root.add(bench);
    this.benchG = bench;
    this.placeBench(at.x, at.z);
  }

  private benchG: THREE.Group | null = null;
  private benchKey = '';
  private benchHand: THREE.Sprite | null = null;
  /** Đặt ghế đá + chỗ ngồi / đứng chờ theo toạ độ cảnh. */
  private placeBench(x: number, z: number, rot = 0): void {
    const th = (rot * Math.PI) / 2; // xoay quanh trục đứng: mặt ghế (+z) quay sang +x, -z, -x
    const at = (lx: number, lz: number) => ({ x: x + lx * Math.cos(th) + lz * Math.sin(th), z: z - lx * Math.sin(th) + lz * Math.cos(th), face: th });
    if (this.benchG) {
      this.benchG.position.set(x, 0, z);
      this.benchG.rotation.y = th;
    }
    this.waitSeats = STONE_BENCH.spots.map((lx) => at(lx, 0));
    this.waitStand = [-1.5, -0.5, 0.5, 1.5].map((k) => at(k * 0.6, 1.0));
  }

  /** Dời ghế đá theo chỗ người chơi đặt (hoặc chỗ đang kéo) + bàn tay ✋ ở chế độ sắp xếp. */
  private updateBench(env: Env): void {
    const cur = benchRectOf(this.game.ctx);
    if (!cur || !this.benchG) return;
    const dragging = this.drag?.kind === 'bench';
    const mid = dragging ? { x: this.drag!.x, y: this.drag!.y } : { x: (cur.x1 + cur.x2) / 2, y: (cur.y1 + cur.y2) / 2 };
    const rot = benchRotOf(this.game.ctx);
    const key = `${mid.x},${mid.y},${rot}`;
    if (key !== this.benchKey) {
      this.benchKey = key;
      this.placeBench(this.wx(mid.x), this.wz(mid.y), rot);
    }
    if (!this.benchHand) {
      this.benchHand = emojiSprite('✋', 0.55);
      this.benchHand.userData.keep = true;
      this.root.add(this.benchHand);
    }
    if (this.curb) this.curb.blocked = { x1: this.wx(cur.x1), z1: this.wz(cur.y1), x2: this.wx(cur.x2), z2: this.wz(cur.y2) };
    this.benchHand.visible = env.editLayout && !dragging;
    this.benchHand.position.set(this.wx(mid.x), 1.6 + Math.sin(env.t * 3 + mid.x) * 0.08, this.wz(mid.y));
  }

  /** Xe đẩy của dòng Nhật: cảnh quanh xe theo kiểu Nhật (rào tre, bàn gỗ, ghế hộp gỗ, đèn lồng). */
  private get jpCart(): boolean {
    return this.cart && countryOf(this.game.ctx) === 'jp';
  }

  /** Xe đẩy của dòng Hàn: cảnh phố Hàn (dãy nhà biển chữ Hàn, bàn inox tròn + ghế đẩu nhựa đỏ kiểu pocha, dây bóng đèn). */
  private get krCart(): boolean {
    return this.cart && countryOf(this.game.ctx) === 'kr';
  }

  private cashierStaff: THREE.Group | null = null;
  /** Ghế chờ (toạ độ cảnh): khách xếp hàng ngồi đây đợi bàn. */
  private waitSeats: { x: number; z: number; face?: number }[] = [];
  /** Chỗ đứng chờ thêm (quán lề đường): khách quá 4 chỗ ghế đá thì đứng cạnh ghế, không đứng chen giữa bàn. */
  private waitStand: { x: number; z: number; face: number }[] = [];

  /** Một ghế ăn đơn theo phong cách quán (ghế bàn khách / ghế chờ). Gốc ở tâm đất, khách nhìn về +z. */
  private diningChair(chair: THREE.Object3D, seed: number): void {
    const { mats } = this;
    if (this.jpCart) buildBoxStool(chair, this.wood, seed);
    else if (this.krCart) buildPochaStool(chair, seed);
    else if (this.woodTables && this.furnStyle === 'oak_vn') buildSpindleChair(chair, this.wood, seed);
    else if (this.woodTables && this.furnStyle === 'luxury_vn') buildRattanArmchair(chair, this.wood, seed);
    else if (this.woodTables) buildWoodStool(chair, this.wood, seed);
    else if (this.street && this.furnStyle === 'inox_oc') buildSlatChair(chair, mats.seat, seed);
    else if (this.street && this.furnStyle === 'bamboo_oc') buildBambooStool(chair, seed);
    else if (this.street && this.furnStyle === 'wood_oc') buildSpindleChair(chair, this.wood, seed);
    else if (this.street) buildPlasticChair(chair, mats.seat, seed);
    else if (this.oakTables && this.furnStyle === 'zataku_jp') buildFloorSeat(chair, this.wood, seed);
    else if (this.oakTables && this.furnStyle === 'lim_jp') buildLimBench(chair, seed);
    else if ((this.oakTables || this.grillTables) && this.furnStyle === 'stone_jp') buildBoxStool(chair, this.wood, seed);
    else if (this.grillTables && this.furnStyle === 'drum_kr') buildDrumStool(chair, seed);
    else if (this.grillTables && this.furnStyle === 'crate_kr') buildCrateSeat(chair, seed);
    else if (this.oakTables) buildOakChair(chair, this.wood, mats.seat, seed);
    else if (this.grillTables) buildLeatherChair(chair, mats.seat, seed);
    else buildSeat(seatStyle(this.site), chair, mats);
  }

  /** Shipper thuê thêm: người + xe máy đậu bên trái anh shipper gốc; đi giao thì vắng mặt. */
  private courierViews = new Map<string, { person: THREE.Group; bike: THREE.Group }>();
  private updateCouriers(env: Env): void {
    const list = this.game.state.restaurant.couriers;
    for (const [id, v] of this.courierViews) {
      if (list.some((c) => c.id === id)) continue;
      this.root.remove(v.person, v.bike);
      this.courierViews.delete(id);
    }
    const away = !!this.game.state.crew.restaurantAway;
    list.forEach((c, i) => {
      let v = this.courierViews.get(c.id);
      if (!v) {
        const person = makeShipper();
        const bike = makeShipperBike();
        const x = this.halfW - 3.4 - i * 2.3;
        const z = this.frontZ + 1.3;
        bike.position.set(x, 0, z);
        bike.rotation.y = Math.PI / 2;
        person.position.set(x - 1.0, 0, z + 0.1);
        person.rotation.y = 0.3;
        this.root.add(bike, person);
        v = { person, bike };
        this.courierViews.set(c.id, v);
      }
      v.bike.visible = !c.trip;
      v.person.visible = !c.trip && !away;
      if (v.person.visible) animatePerson(v.person, env.t + i * 3, { sit: c.fainted, wave: c.fainted ? 0 : Math.max(0, Math.min(1, (Math.sin(env.t * 0.37 + 2) - 0.85) * 7)) });
    });
  }

  /** Anh shipper + xe máy trước cửa (bên phải cửa ra vào). */
  private updateShipper(env: Env): void {
    // Quán lề đường (xe đẩy, Quán Ốc) chưa có anh shipper: không có người lẫn xe máy
    if (!hasShipper(this.game.ctx)) {
      if (this.shipper) this.shipper.person.visible = this.shipper.bike.visible = this.shipper.badge.visible = false;
      return;
    }
    if (!this.shipper) {
      const person = makeShipper();
      const bike = makeShipperBike();
      const x = this.halfW - 1.0;
      const z = this.frontZ + 1.3;
      bike.position.set(x, 0, z);
      bike.rotation.y = Math.PI / 2;
      person.position.set(x - 1.0, 0, z + 0.1);
      person.rotation.y = -0.3;
      const badge = emojiSprite('🛵', 0.5);
      badge.position.set(x - 1.0, 2.25, z + 0.1);
      badge.visible = false;
      this.root.add(bike, person, badge);
      this.shipper = { person, bike, badge };
    }
    const s = this.game.state.restaurant.shipper;
    const away = !!this.game.state.crew.restaurantAway;
    this.shipper.bike.visible = !s.trip;
    this.shipper.person.visible = !s.trip && !away;
    // Kiệt sức: ngồi bệt; còn lại đứng chờ, thỉnh thoảng vẫy
    updateHunger(this.shipper.person, this.hungry('shipper') && !s.fainted && this.shipper.person.visible, env.t, 40);
    if (this.shipper.person.visible) animatePerson(this.shipper.person, env.t, { sit: s.fainted, wave: s.fainted ? 0 : Math.max(0, Math.min(1, (Math.sin(env.t * 0.4) - 0.85) * 7)) });
  }

  /** Người này tối qua nhịn đói (crew.hungry) và đang là buổi sáng (tới 09:00): hiện bong bóng than đói. */
  private hungry(who: string): boolean {
    const { state, content } = this.game;
    return state.crew.hungry.includes(who) && state.clock.minute < content.balance.shifts[0].from + HUNGRY_UNTIL;
  }

  /**
   * Điểm hướng tới kế tiếp trên đường từ (x, z) tới đích (gx, gz) - mét. Ngoài vỉa hè đi thẳng; trong quán dùng pathing của sim
   * (lưới A* vòng qua bàn kèm ghế, đồ trang trí, khối bếp). Tính lại mỗi 0,25 giây, khi tới điểm rẽ hoặc đổi đích.
   */
  private pathStep(a: { wp?: PathCache }, x: number, z: number, gx: number, gz: number, t: number): [number, number] {
    const out = this.frontZ + 0.3;
    if (z > out && gz > out) return [gx, gz];
    const c = a.wp;
    if (!c || c.goal[0] !== gx || c.goal[1] !== gz || t - c.at > 0.25 || Math.hypot(c.wp[0] - x, c.wp[1] - z) < 0.08) {
      const toRoom = (px: number, pz: number) => ({ x: px * UNIT + this.room.width / 2, y: pz * UNIT + this.room.height / 2 });
      const w = nextWaypoint(this.game.ctx, toRoom(x, z), toRoom(gx, gz));
      a.wp = { wp: [this.wx(w.x), this.wz(w.y)], goal: [gx, gz], at: t };
    }
    return a.wp!.wp;
  }

  wx(px: number): number {
    return (px - this.room.width / 2) / UNIT;
  }

  wz(py: number): number {
    return (py - this.room.height / 2) / UNIT;
  }

  // ---------- Dựng cảnh tĩnh ----------

  /**
   * Tối ưu: chạy hàm dựng `fn` rồi gom mọi thứ nó vừa gắn vào root vào một nhóm và gộp mesh (merge.ts).
   * Chỉ dùng cho phần dựng cảnh tĩnh - không chỗ nào giữ tham chiếu tới từng mesh để cử động / ẩn hiện.
   */
  private mergeBuilt(fn: () => void): void {
    mergeAdded(this.root, fn, false);
  }

  private buildRoom(): void {
    const r = this.root;
    const { halfW, backZ, frontZ, kitchenZ, mats } = this;
    const depth = frontZ - backZ;

    // Nền ngoài trời + sàn ván hai tông + sàn bếp lát gạch
    mesh(r, G.box(70, 0.2, 60), 0xb9d48a, { p: [0, -0.25, 0], cast: false });
    mesh(r, G.box(halfW * 2, 0.2, depth), mats.floorA, { p: [0, -0.1, (frontZ + backZ) / 2], cast: false });
    const planks = Math.round(halfW * 2);
    // Ván sàn hai tông: quán bếp tường sau thì từ mép bếp ra cửa, quán khác lát suốt (gian bếp lát gạch đè lên)
    const plankZ = this.plan === 'back' ? kitchenZ : backZ;
    for (let i = 1; i < planks; i += 2) {
      mesh(r, G.box(1, 0.02, 1), mats.floorB, { p: [-halfW + ((i + 0.5) * halfW * 2) / planks, 0.005, (frontZ + plankZ) / 2], s: [(halfW * 2) / planks, 1, frontZ - plankZ], cast: false });
    }
    const kf = this.kitchenFloor();
    mesh(r, G.box(1, 0.03, 1), 0xefe6d6, { p: [(kf[0] + kf[1]) / 2, 0.01, (kf[2] + kf[3]) / 2], s: [kf[1] - kf[0], 1, kf[3] - kf[2]], cast: false });

    // Tường sau: chân tường + mảng tường chừa 2 ô cửa sổ
    const backSeg = (x1: number, x2: number, y1: number, y2: number, mat = mats.wall) => {
      this.tileOver((x1 + x2) / 2, (y1 + y2) / 2, backZ + 0.006, x2 - x1, y2 - y1, 0, x1 + 20);
      return mesh(r, G.box(1, 1, 0.3), mat, { p: [(x1 + x2) / 2, (y1 + y2) / 2, backZ - 0.15], s: [x2 - x1, y2 - y1, 1] });
    };
    backSeg(-halfW, halfW, 0, 1.3, mats.trim);
    backSeg(-halfW, halfW, 3.3, WALL_H);
    // Chỉ còn cửa sổ bên phải (sau bếp); bên trái là lối đi có cửa WC và cửa kho
    // Quán Nhật (quầy chữ L): bỏ cửa sổ trong bếp, tường sau liền
    if (this.plan === 'L') backSeg(-halfW, halfW, 1.3, 3.3);
    else {
      const winX = halfW - 2;
      backSeg(-halfW, winX - 1.2, 1.3, 3.3);
      backSeg(winX + 1.2, halfW, 1.3, 3.3);
      this.buildWindow(winX, 2.3, backZ - 0.15, 0);
    }
    this.buildCorridor();

    // Hai tường bên (chỉ nửa sau để nhìn thấy bên trong), mỗi bên 1 cửa sổ
    // Hai tường bên chạy suốt tới mép trước; mỗi bên 2 ô cửa sổ (tường bên phải thấp hơn ở nửa trước để camera nhìn rõ)
    const sideLen = depth + 0.3;
    for (const side of [-1, 1]) {
      const x = side * (halfW + 0.15);
      const z0 = backZ - 0.3;
      const seg = (za: number, zb: number, y1: number, y2: number, mat = mats.wall) => {
        this.tileOver(side * (halfW - 0.006), (y1 + y2) / 2, (za + zb) / 2, zb - za, y2 - y1, side < 0 ? Math.PI / 2 : -Math.PI / 2, side < 0 ? za : -zb);
        return mesh(r, G.box(0.3, 1, 1), mat, { p: [x, (y1 + y2) / 2, (za + zb) / 2], s: [1, y2 - y1, zb - za] });
      };
      const wins = this.sideWins(side);
      seg(z0, z0 + sideLen, 0, 1.3, mats.trim);
      seg(z0, z0 + sideLen, 3.3, WALL_H);
      // Quán Nhật: tường Tây sau quầy bếp chữ L không trổ cửa sổ, chỉ còn ô phía trước
      const open = side < 0 && this.plan === 'L' ? [wins[1]] : wins;
      let from = z0;
      for (const wz of open) {
        seg(from, wz - 1.2, 1.3, 3.3);
        from = wz + 1.2;
      }
      seg(from, z0 + sideLen, 1.3, 3.3);
      // Mặt "trong" của cửa sổ (rèm) là +z cục bộ: tường tây xoay +90°, tường đông xoay -90° để rèm luôn treo phía trong quán
      for (const wz of open) this.buildWindow(x, 2.3, wz, side < 0 ? Math.PI / 2 : -Math.PI / 2);
    }
    // Mép trước: chân tường thấp hai bên cửa (không che phòng)
    for (const side of [-1, 1]) mesh(r, G.box(halfW - 1.3, 0.5, 0.3), mats.trim, { p: [side * (halfW + 1.3) / 2, 0.25, frontZ + 0.15] });

    // Bảng thực đơn phấn trên tường sau (quán Việt; quán Nhật treo thẻ gỗ, quán Hàn treo biển neon - xem cuisine.ts)
    // (Bếp sát cửa quán Việt: không treo bảng thực đơn sau lưng đầu bếp)
    if (this.site === 'vn' && this.plan === 'back') {
      const mx = this.kitchenCenter() - 0.6;
      mesh(r, G.box(2.3, 1.2, 0.05), mats.trim, { p: [mx, 2.75, backZ + 0.02] });
      mesh(r, G.box(2.1, 1, 0.08), 0x2f5d50, { p: [mx, 2.75, backZ + 0.05] });
      const menu = emojiSprite('📋', 0.7);
      menu.position.set(mx, 2.75, backZ + 0.2);
      r.add(menu);
    }

    // Chậu cây ở hai góc trong (góc ngoài để đồ trang trí theo quán), thảm chùi chân
    const pots = this.plan === 'L' ? [[halfW - 0.7, this.wz(100)]] : this.plan === 'front' ? [[halfW - 0.7, kitchenZ + 0.8]] : [[-halfW + 0.7, kitchenZ + 0.8], [halfW - 0.7, kitchenZ + 0.8]];
    for (const [x, z] of pots) {
      mesh(r, G.cyl(0.35, 0.28, 0.5), 0xc8623e, { p: [x, 0.25, z] });
      makeBush(r, { p: [x, 0.45, z], s: 1.1 }, 0x4f9e4a);
    }
    // Thảm chùi chân trước cửa: viền sẫm + chữ Welcome nằm phẳng (đầu chữ quay vào trong quán, đọc xuôi từ phía camera)
    mesh(r, G.box(2.3, 0.035, 0.9), 0x8f3f2b, { p: [0, 0.018, frontZ - 0.2], cast: false });
    mesh(r, G.box(2.1, 0.04, 0.72), 0xb5553c, { p: [0, 0.022, frontZ - 0.2], cast: false });
    const welcome = signText('Welcome', '#fff1d6', 1.8, 0.55);
    welcome.position.set(0, 0.11, frontZ - 0.2);
    welcome.rotation.x = -Math.PI / 2;
    r.add(welcome);

    // Đèn treo trần: kiểu đèn theo quán (cuisine.ts); ở đây chỉ có nguồn sáng - sáng dần khi trời tối
    for (const x of [-halfW * 0.5, halfW * 0.5]) {
      const lamp = new THREE.PointLight(0xffc27a, 0, 0, 0);
      lamp.position.set(x, 3.2, 0.5);
      this.lamps.push(lamp);
      r.add(lamp);
    }
  }

/** Một tấm gạch ốp phủ mặt trong tường (ẩn tới khi dùng tường ốp gạch). Tấm nằm đứng, `rotY` xoay pháp tuyến vào trong quán. */
  private tileOver(x: number, y: number, z: number, w: number, h: number, rotY: number, u0 = 0): void {
    if (w <= 0.01 || h <= 0.01) return;
    const m = mesh(this.root, new THREE.PlaneGeometry(w, h), toon(0xffffff), { p: [x, y, z], r: [0, rotY, 0], cast: false });
    // u0 / v0: mép trái / mép dưới của mảng tường (m) - tranh vẽ tường (mural) liền mạch giữa các mảng
    m.userData = { ...m.userData, keep: true, tileW: w, tileH: h, u0, v0: y - h / 2 };
    m.visible = false;
    this.wallTiles.push(m);
  }

/** Lối đi bên trái gian bếp: vách ngăn thấp, cửa WC và cửa kho hàng trên tường sau, thảm nhỏ. */
  private buildCorridor(): void {
    const r = this.root;
    const { halfW, backZ, kitchenZ, kitchenX1, mats } = this;
    // Bếp tường sau: vách ngăn thấp giữa lối đi và gian bếp; quán Nhật: WC + kho ở góc phải cuối quán; quán Việt: góc trái cuối quán
    let doorX: [number, number] = [-halfW + 1.1, kitchenX1 - 1.15];
    if (this.plan === 'back') {
      mesh(r, G.box(0.16, 2.2, kitchenZ - backZ), mats.wall, { p: [kitchenX1, 1.1, (backZ + kitchenZ) / 2] });
      mesh(r, G.box(0.2, 0.1, kitchenZ - backZ + 0.04), mats.trim, { p: [kitchenX1, 2.25, (backZ + kitchenZ) / 2] });
    } else if (this.plan === 'L') doorX = [halfW - 0.95, halfW - 2.15];
    else doorX = [-halfW + 1.1, -halfW + 2.4];
    this.corridorX = (doorX[0] + doorX[1]) / 2;
    const doors: [number, string, number, string][] = [
      [doorX[0], 'WC', 0x6fa8c9, '🚻'],
      [doorX[1], 'KHO', 0xb9733f, '📦'],
    ];
    const vn = this.site === 'vn';
    for (const [x, text, color, icon] of doors) {
      const d = group(r, { p: [x, 0, backZ + 0.03] });
      mesh(d, G.box(1.15, 2.35, 0.08), mats.trim, { p: [0, 1.17, 0] });
      if (vn) beadCurtain(d, text === 'WC' ? [0x2a6cc8, 0x4f95e6] : [0x9a6a3a, 0xc08a4e]);
      else {
        mesh(d, G.box(0.95, 2.2, 0.1), color, { p: [0, 1.1, 0.02] });
        const panel = new THREE.Color(color).multiplyScalar(0.82).getHex();
        for (const y of [0.6, 1.6]) mesh(d, G.box(0.75, 0.6, 0.02), panel, { p: [0, y, 0.08], cast: false });
        mesh(d, G.sphere(0.05, 8, 6), 0xd4a537, { p: [0.35, 1.05, 0.1] });
      }
      const plate = group(d, { p: [0, 2.6, 0.04] });
      mesh(plate, G.box(0.8, 0.32, 0.04), 0xfffaf1);
      const sign = signText(text, '#3b2a1e', 0.75, 0.3);
      sign.position.z = 0.03;
      plate.add(sign);
      const ic = emojiSprite(icon, 0.35);
      ic.position.set(0, 3.05, 0.2);
      d.add(ic);
    }
    mesh(r, G.box(2.6, 0.03, 0.9), 0x6f8f6a, { p: [this.corridorX, 0.02, backZ + 0.8], cast: false }); // thảm lối đi
  }

/** Ô cửa sổ trên tường: +z cục bộ = phía trong quán (rèm), -z = phía ngoài (mái ngói của quán Việt). */
  private buildWindow(x: number, y: number, z: number, rotY: number): void {
    const g = group(this.root, { p: [x, y, z], r: [0, rotY, 0] });
    mesh(g, G.box(2.4, 2, 0.06), this.windowMat, { cast: false, receive: false });
    // Khung cửa: quán Việt sơn xanh lá như cánh chớp, quán khác theo màu viền tường
    const wood = this.site === 'jp' || this.site === 'kr';
    const frame = this.site === 'vn' ? toon(0x4f8a4c) : wood ? toon(0x5a3a22) : this.mats.trim;
    for (const fy of [-1, 1]) mesh(g, G.box(2.6, 0.12, 0.36), frame, { p: [0, fy, 0] });
    for (const fx of [-1.2, 0, 1.2]) mesh(g, G.box(0.1, 2, 0.34), frame, { p: [fx, 0, 0] });
    if (this.site === 'vn') {
      // Quán Việt: song sắt + cánh gỗ chớp lật xanh lá mở sang hai bên (không rèm), mái ngói phía ngoài
      buildWindowBars(g);
      buildShutters(g);
      buildTileAwning(g);
    } else if (wood) buildGridPanes(g);
    else buildCurtains(g);
  }

  /** Tâm dãy bếp (mét): giữa tủ lạnh và quầy ra món. */
  private kitchenCenter(): number {
    return this.kitchenX1 + 3.1 + this.kitchenExtra / 2;
  }

  /** Gian bếp khởi đầu gọn nhẹ: 1 dãy bếp ngắn + tủ lạnh. Bếp to hơn là việc của các nâng cấp sau này. */
  private buildKitchen(): void {
    const r = this.root;
    const z = this.backZ + 0.55;
    // Gian bếp gọn: tủ lạnh sát vách ngăn, dãy bếp 3.4 m; bếp lên hạng thì thêm bàn sơ chế, nồi hầm, lò nướng bên phải
    const cx = this.kitchenCenter();
    const ktier = this.game.state.restaurant.kitchenTier;
    if (this.street) {
      this.buildStreetChefs();
      return;
    }
    if (this.plan === 'L') return this.buildKitchenL();
    if (this.plan === 'front') return this.buildKitchenFront();
    // Dãy bếp dài thêm theo phần quán nới về phía Đông; bàn sơ chế / lò nướng đứng nối đuôi bên phải
    const ext = this.kitchenExtra;
    if (ktier >= 2) {
      const px = cx + 2.45 + ext / 2;
      mesh(r, G.box(1.2, 0.95, 0.9), 0xb9c2ca, { p: [px, 0.475, z] });
      mesh(r, G.box(1.3, 0.08, 1), 0x5f6b77, { p: [px, 0.98, z] });
      mesh(r, G.box(0.6, 0.04, 0.4), 0xd9b38c, { p: [px - 0.2, 1.04, z + 0.05] }); // thớt
      for (const [dx, c] of [[-0.35, 0xe5463c], [-0.15, 0x7cc35c], [0.0, 0xf28c28]] as const) mesh(r, G.sphere(0.06, 8, 6), c, { p: [px + dx, 1.1, z + 0.12] });
      mesh(r, G.cyl(0.2, 0.18, 0.32, 12), 0xcfd6dc, { p: [px + 0.35, 1.18, z - 0.1] }); // nồi hầm
    }
    if (ktier >= 3) {
      const ox = cx + 2.45 + ext / 2;
      mesh(r, G.box(1.2, 1.1, 0.7), 0x3b3f46, { p: [ox, 1.62, z - 0.05] }); // lò nướng trên bàn
      mesh(r, G.box(0.9, 0.55, 0.04), 0x8a5a35, { p: [ox, 1.62, z + 0.31] });
      mesh(r, G.box(0.9, 0.5, 0.02), new THREE.MeshBasicMaterial({ color: 0xff9a4a }), { p: [ox, 1.62, z + 0.34], cast: false });
      mesh(r, G.cyl(0.36, 0.3, 0.12), 0x3b3f46, { p: [cx - 0.4, 1.08, z] }); // chảo thứ hai
    }
    mesh(r, G.box(3.4 + ext, 0.95, 0.9), 0x9aa6b2, { p: [cx, 0.475, z] });
    mesh(r, G.box(3.6 + ext, 0.08, 1), 0x5f6b77, { p: [cx, 0.98, z] });
    // Phần bếp dài thêm: thêm bếp ga + nồi, chảo cho đầu bếp thuê
    for (let k = 0; k < Math.floor(ext / 2.2); k++) {
      for (const [bx, c] of [[cx - 1.7 - ext / 2 + 0.55 + k * 1.1, 0xd9534a], [cx + 1.7 + ext / 2 - 0.55 - k * 1.1, 0xcfd6dc]] as const) {
        mesh(r, G.cyl(0.3, 0.26, 0.1), 0x3b3f46, { p: [bx, 1.07, z] });
        mesh(r, G.cyl(0.22, 0.2, 0.28, 12), c, { p: [bx, 1.26, z - 0.05] });
      }
    }
    mesh(r, G.cyl(0.32, 0.28, 0.35), 0xd9534a, { p: [cx - 1.0, 1.2, z] });
    mesh(r, G.cyl(0.34, 0.34, 0.04), 0x8a2f2a, { p: [cx - 1.0, 1.39, z] });
    mesh(r, G.cyl(0.36, 0.3, 0.12), 0x3b3f46, { p: [cx + 0.2, 1.08, z] });
    mesh(r, G.box(0.5, 0.05, 0.08), 0x3b3f46, { p: [cx + 0.75, 1.1, z] });
    mesh(r, G.cyl(0.24, 0.22, 0.45), 0xcfd6dc, { p: [cx + 1.3, 1.25, z] });
    const fx = this.kitchenX1 + 0.65;
    mesh(r, G.box(1, 2.2, 0.85), 0xe9eef2, { p: [fx, 1.1, z] });
    mesh(r, G.box(0.06, 0.6, 0.06), 0x9aa6b2, { p: [fx + 0.35, 1.5, z + 0.46] });

    // Quán Hàn, Bếp chuyên nghiệp: mái tôn kiểu sạp pocha + hàng bảng đèn LED tên món trên quầy bếp
    if (this.site === 'kr' && ktier >= 3) buildPochaAwning(r, this.kitchenX1 + 0.1, this.halfW - 0.1, this.kitchenZ - 0.55);
    this.buildPass();
    this.buildWaiter();

    // Đầu bếp đứng sau quầy, quay mặt ra phòng ăn - dàn đều theo số đầu bếp thật (bếp lên hạng thì dãy dài thêm)
    const staff = this.game.state.restaurant.staff.map((s) => this.game.content.staff.get(s.id));
    const lo = this.kitchenCenter() - 1.6 - ext / 2;
    const hi = this.kitchenCenter() + 1.6 + ext / 2 + (ktier >= 2 ? 1.1 : 0);
    staff.forEach((def, i) => {
      const g = makeCook(i, this.street, { hire: def.hire });
      g.position.set(staff.length === 1 ? this.kitchenCenter() : lo + ((i + 0.5) * (hi - lo)) / staff.length, 0, this.kitchenZ - 1.05);
      g.scale.setScalar(def.speed > 1 ? 1.15 : 1.05);
      this.cartUnit.add(g);
      const bar = new Bar3D(0.8);
      bar.group.position.set(0, 1.95, 0);
      g.add(bar.group);
      const icon = emojiSprite('🍳', 0.5);
      icon.position.set(0, 2.3, 0);
      g.add(icon);
      this.chefs.push({ g, icon, iconFor: '', bar, smoke: i * 0.2, yaw: 0, ...chefKit(g, i) });
    });
  }

  /** Gian bếp lát gạch [x1, x2, z1, z2] (mét) theo mặt bằng. */
  private kitchenFloor(): [number, number, number, number] {
    if (this.plan === 'L') return [-this.halfW, this.wx(152), this.backZ, this.wz(322)];
    if (this.plan === 'front') return [-this.halfW, this.wx(168), this.wz(this.kitchenBack()), this.frontZ];
    return [this.kitchenX1, this.halfW, this.backZ, this.kitchenZ];
  }

  /** Đầu bếp đứng ở (x, z) quay mặt theo yaw; khói bốc lên ở puff khi đang nấu. */
  private addChef(def: StaffDef, i: number, x: number, z: number, yaw: number, puff: [number, number]): void {
    const g = makeCook(i, this.street, { hire: def.hire });
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    g.scale.setScalar(def.speed > 1 ? 1.15 : 1.05);
    this.root.add(g);
    const bar = new Bar3D(0.8);
    bar.group.position.set(0, 1.95, 0);
    g.add(bar.group);
    const icon = emojiSprite('🍳', 0.5);
    icon.position.set(0, 2.3, 0);
    g.add(icon);
    this.chefs.push({ g, icon, iconFor: '', bar, smoke: i * 0.2, yaw, puff, ...chefKit(g, i) });
  }

  /** Bếp + chảo trên mặt bàn bếp ở (x, z) - đầu bếp đứng trước nó. */
  private burner(x: number, z: number, top: number, color = 0x3b3f46): void {
    mesh(this.root, G.cyl(0.24, 0.22, 0.06, 12), 0x2a2d35, { p: [x, top + 0.03, z] });
    mesh(this.root, G.cyl(0.3, 0.24, 0.1, 14), color, { p: [x, top + 0.11, z] });
  }

  /**
   * QUÁN NHẬT - quầy bếp chữ L ở góc trái-sau (kiểu izakaya): cạnh dài dọc tường trái (quầy ra món sát tường sau + 2 quầy đôi),
   * cạnh ngắn quay ra cửa (2 ghế đơn). Đầu bếp đứng trong lòng chữ L quay mặt ra quầy; tủ lạnh, kệ rượu sake dọc tường trái.
   * Khúc quầy ra món và hai quầy đôi / quầy ghế đơn do buildPass / buildTable dựng; ở đây dựng phần quầy nối giữa chúng.
   */
  private buildKitchenL(): void {
    const r = this.root;
    const { halfW, backZ, mats } = this;
    const X = (px: number) => this.wx(px);
    const Z = (pz: number) => this.wz(pz);
    const ktier = this.game.state.restaurant.kitchenTier;
    const cw = 36 / UNIT;
    // Khúc quầy nối: cùng kiểu thân quầy gỗ sồi nan dọc với quầy đôi (mặt nan quay ra khu ăn, phía Đông)
    const counter = (z1: number, z2: number) => {
      if (z2 - z1 < 0.05) return;
      const body = group(r, { p: [X(170), 0, (z1 + z2) / 2], r: [0, Math.PI / 2, 0] });
      buildBarCounter(body, 'jp', z2 - z1, cw, COUNTER_TOP, this.wood, mats.base);
    };
    // Phần quầy nối: sau quầy ra món → quầy đôi đầu, quầy đôi trong → góc chữ L
    // Đầu quầy sát tường sau → quầy đôi đầu; khúc ngăn giữa 2 quầy đôi (không ghế, vách gỗ + chậu cây); góc chữ L
    counter(backZ + 0.1, Z(70));
    counter(Z(160), Z(200));
    counter(Z(290), Z(358));
    const gapZ = Z(180);
    mesh(r, G.box(cw + 0.3, 0.9, 0.08), 0x8a5a35, { p: [X(170), COUNTER_TOP + 0.45, gapZ - 0.18] }); // vách gỗ ngăn 2 quầy
    mesh(r, G.box(cw + 0.3, 0.9, 0.08), 0x8a5a35, { p: [X(170), COUNTER_TOP + 0.45, gapZ + 0.18] });
    mesh(r, G.cyl(0.14, 0.11, 0.2, 10), 0x3b3f46, { p: [X(170), COUNTER_TOP + 0.1, gapZ] });
    makeBush(r, { p: [X(170), COUNTER_TOP + 0.25, gapZ], s: 0.6 }, 0x4f9e4a);
    // Bàn bếp trong lòng chữ L (thấp hơn mặt quầy), bếp + chảo trước mỗi đầu bếp
    const ix = X(136);
    const top = 0.92;
    mesh(r, G.box(0.42, top, Z(322) - backZ - 0.1), 0xb9c2ca, { p: [ix, top / 2, (backZ + 0.1 + Z(322)) / 2] });
    mesh(r, G.box(0.48, 0.05, Z(322) - backZ - 0.1), 0x5f6b77, { p: [ix, top, (backZ + 0.1 + Z(322)) / 2] });
    // Tủ lạnh góc trong, kệ thấp + kệ rượu sake dọc tường trái
    mesh(r, G.box(0.85, 2.2, 1), 0xe9eef2, { p: [-halfW + 0.45, 1.1, backZ + 0.65] });
    mesh(r, G.box(0.06, 0.6, 0.06), 0x9aa6b2, { p: [-halfW + 0.9, 1.5, backZ + 0.95] });
    const shelfZ1 = backZ + 1.3;
    const shelfZ2 = Z(310);
    mesh(r, G.box(0.55, 0.9, shelfZ2 - shelfZ1), 0x9aa6b2, { p: [-halfW + 0.3, 0.45, (shelfZ1 + shelfZ2) / 2] });
    mesh(r, G.box(0.6, 0.05, shelfZ2 - shelfZ1), 0x5f6b77, { p: [-halfW + 0.3, 0.92, (shelfZ1 + shelfZ2) / 2] });
    mesh(r, G.box(0.3, 0.05, shelfZ2 - shelfZ1), 0x8a5a35, { p: [-halfW + 0.15, 1.75, (shelfZ1 + shelfZ2) / 2] });
    const bottles = [0x3f7a4a, 0xf3efe0, 0x2a5d8a, 0x8a4a2a];
    for (let i = 0, n = Math.floor((shelfZ2 - shelfZ1) / 0.22); i < n; i++) mesh(r, G.cyl(0.11, 0.055, 0.32, 8), bottles[i % 4], { p: [-halfW + 0.15, 1.94, shelfZ1 + 0.12 + i * 0.22] });
    // Nồi cơm, thùng gỗ ủ cơm sushi trên kệ thấp; bếp lên hạng: nồi hầm dashi, bếp nướng than robata
    mesh(r, G.cyl(0.22, 0.2, 0.3, 14), 0xf3efe0, { p: [-halfW + 0.3, 1.1, shelfZ1 + 0.5] });
    mesh(r, G.cyl(0.26, 0.26, 0.14, 16), 0xc8955a, { p: [-halfW + 0.3, 1.02, shelfZ1 + 1.2] });
    if (ktier >= 2) mesh(r, G.cyl(0.22, 0.2, 0.36, 12), 0xcfd6dc, { p: [-halfW + 0.3, 1.13, shelfZ2 - 0.5] });
    if (ktier >= 3) {
      const gz = (shelfZ1 + shelfZ2) / 2 + 0.3;
      mesh(r, G.box(0.5, 0.18, 0.9), 0x3b3f46, { p: [-halfW + 0.3, 1.04, gz] });
      mesh(r, G.box(0.42, 0.03, 0.8), new THREE.MeshBasicMaterial({ color: 0xff8a3a }), { p: [-halfW + 0.3, 1.14, gz], cast: false });
    }
    this.buildPass();
    this.buildWaiter();
    // Đầu bếp đứng giữa kệ tường và bàn bếp, quay mặt ra quầy (hướng Đông)
    const staff = this.game.state.restaurant.staff.map((s) => this.game.content.staff.get(s.id));
    const lo = backZ + 1.2;
    const hi = Z(300);
    staff.forEach((def, i) => {
      const z = staff.length === 1 ? (lo + hi) / 2 : lo + ((i + 0.5) * (hi - lo)) / staff.length;
      this.burner(ix, z, top);
      this.addChef(def, i, X(98), z, Math.PI / 2, [ix, z]);
    });
  }

  /**
   * QUÁN VIỆT - bếp nấu ngay cửa bên trái, dài nửa quán (kiểu quán phở): tủ kính bánh phở nhìn ra đường,
   * bàn bếp inox với nồi nước dùng to bốc khói, đầu bếp đứng sát tường trái quay mặt vào quán.
   * Quầy ra món ở đầu trong của bếp (bồi bàn đứng phía sau lấy món); xa hơn là lối đi vào WC + kho.
   */
  /** Mép trong (phía sau) của khối bếp sát cửa - dời theo hạng quán (RoomDef.kitchenGrow). */
  private kitchenBack(): number {
    return this.room.walls?.[0]?.y1 ?? this.room.height - 240;
  }

  private buildKitchenFront(): void {
    const r = this.root;
    const { halfW, frontZ } = this;
    const X = (px: number) => this.wx(px);
    const k1 = this.wz(this.kitchenBack());
    const ktier = this.game.state.restaurant.kitchenTier;
    // Bàn bếp inox dọc theo bếp (mặt quay vào quán)
    const sx = X(140);
    const top = 0.9;
    const z1 = k1 + 0.35;
    const z2 = frontZ - 0.95;
    mesh(r, G.box(0.75, top, z2 - z1), 0xb9c2ca, { p: [sx, top / 2, (z1 + z2) / 2] });
    mesh(r, G.box(0.85, 0.05, z2 - z1 + 0.1), 0x5f6b77, { p: [sx, top, (z1 + z2) / 2] });
    mesh(r, G.box(0.04, 0.12, z2 - z1), 0xd9433a, { p: [sx + 0.38, top - 0.2, (z1 + z2) / 2], cast: false }); // viền đỏ
    // Nồi nước dùng to (nồi phở) + chồng bát, rổ rau thơm, chai nước mắm
    const pot = (z: number, s = 1) => {
      mesh(r, G.cyl(0.34 * s, 0.3 * s, 0.62 * s, 16), 0xcfd6dc, { p: [sx, top + 0.31 * s, z] });
      mesh(r, G.cyl(0.36 * s, 0.36 * s, 0.05, 16), 0x9aa6b2, { p: [sx, top + 0.63 * s, z] });
      mesh(r, G.sphere(0.05, 8, 6), 0x3b3f46, { p: [sx, top + 0.68 * s, z] });
    };
    pot(z2 - 0.45, 1.1);
    if (ktier >= 2) pot(z2 - 1.3, 0.9);
    for (let k = 0; k < 4; k++) mesh(r, G.cyl(0.16, 0.11, 0.07, 12), 0xf6f1e4, { p: [sx + 0.12, top + 0.06 + k * 0.07, z1 + 0.35] }); // chồng bát
    mesh(r, G.cyl(0.2, 0.15, 0.1, 12), 0xc9a066, { p: [sx, top + 0.06, z1 + 0.85] });
    mesh(r, G.ico(0.13, 0), 0x5fae57, { p: [sx, top + 0.14, z1 + 0.85], s: [1.3, 0.6, 1.3] });
    for (const [dz, c] of [[0, 0x8a4a2a], [0.12, 0xd9433a]] as const) mesh(r, G.cyl(0.04, 0.11, 0.2, 8), c, { p: [sx + 0.25, top + 0.1, z1 + 1.15 + dz] });
    if (ktier >= 3) {
      // Bếp than nướng chả (bún chả) cạnh tủ kính
      const gz = z2 - 2.1;
      mesh(r, G.box(0.6, 0.22, 0.5), 0x3b3f46, { p: [sx, top + 0.11, gz] });
      mesh(r, G.box(0.5, 0.03, 0.4), new THREE.MeshBasicMaterial({ color: 0xff8a3a }), { p: [sx, top + 0.23, gz], cast: false });
    }
    // Kệ thấp sát tường trái (gia vị, bánh phở, thùng đá)
    mesh(r, G.box(0.5, 0.85, z2 - z1), 0x9a6b44, { p: [-halfW + 0.27, 0.43, (z1 + z2) / 2] });
    for (let i = 0, n = Math.floor((z2 - z1) / 0.35); i < n; i++) mesh(r, G.box(0.22, 0.2, 0.22), [0xf3efe0, 0xd9b56a, 0xe2703a][i % 3], { p: [-halfW + 0.25, 0.96, z1 + 0.2 + i * 0.35] });
    // Tủ kính bánh phở ở mặt tiền, chữ PHỞ đỏ quay ra đường
    const cab = group(r, { p: [(-halfW + X(168)) / 2, 0, frontZ - 0.45] });
    const cwid = X(168) + halfW - 0.2;
    mesh(cab, G.box(cwid, 0.85, 0.6), 0x9a6b44, { p: [0, 0.43, 0] });
    mesh(cab, G.box(cwid, 0.6, 0.55), new THREE.MeshBasicMaterial({ color: 0xdff3ff, transparent: true, opacity: 0.35 }), { p: [0, 1.16, 0], cast: false });
    for (const fx of [-cwid / 2, cwid / 2]) mesh(cab, G.box(0.05, 0.62, 0.58), 0xd9b56a, { p: [fx, 1.16, 0] });
    mesh(cab, G.box(cwid + 0.04, 0.05, 0.6), 0xd9b56a, { p: [0, 1.47, 0] });
    for (let i = 0; i < 5; i++) mesh(cab, G.box(0.36, 0.06, 0.3), i % 2 ? 0xf6f1e4 : 0xf1e2c0, { p: [-cwid / 2 + 0.35 + (i * (cwid - 0.7)) / 4, 0.92, 0], cast: false }); // bánh phở
    mesh(cab, G.box(0.25, 0.12, 0.2), 0xb5553c, { p: [cwid / 2 - 0.4, 0.95, 0.05], cast: false }); // thịt bò
    const board = group(cab, { p: [0, 1.85, 0.05] });
    mesh(board, G.box(Math.min(2.4, cwid), 0.55, 0.05), 0xd9433a);
    this.frontSign = { board, w: Math.min(2.2, cwid - 0.2), text: '', mesh: null };
    this.updateFrontSign();
    for (const bx of [-0.9, 0.9]) mesh(cab, G.cyl(0.02, 0.02, 0.4, 6), 0xd9b56a, { p: [bx * Math.min(1, cwid / 2.4), 1.65, 0.05] });
    this.buildPass();
    this.buildWaiter();
    // Đầu bếp đứng giữa kệ tường và bàn bếp, quay mặt vào quán; khói bốc từ nồi trước mặt
    const staff = this.game.state.restaurant.staff.map((s) => this.game.content.staff.get(s.id));
    const lo = z1 + 0.5;
    const hi = z2 - 0.2;
    staff.forEach((def, i) => {
      const z = staff.length === 1 ? z2 - 0.45 : lo + ((i + 0.5) * (hi - lo)) / staff.length;
      this.addChef(def, i, X(62), z, Math.PI / 2, [sx, z]);
    });
  }

  /**
   * Ánh sáng ban đêm của khối bếp: xe ốc dạo có chân đèn gỗ cắm cạnh quầy bếp (nằm trong cartUnit nên dời / xoay theo quầy);
   * xe hủ tiếu + xe bánh mì chỉ có một nguồn sáng ấm đặt bên trong xe.
   */
  private buildCartLight(): void {
    const { ctx } = this.game;
    if (stallEnabled(ctx)) {
      const c = stallBuildCenter(ctx, 'kitchen');
      const r = stallRectOf(ctx, 'kitchen', c);
      if (!r) return;
      const wood = 0x8a6a45;
      const g = group(this.cartUnit, { p: [this.wx(r.x1) + 0.25, 0, this.wz(r.y2) + 0.3] });
      mesh(g, G.box(0.5, 0.1, 0.5), 0x9a9da2, { p: [0, 0.05, 0] }); // đế bê tông
      mesh(g, G.box(0.3, 0.08, 0.3), 0x80848a, { p: [0, 0.14, 0] });
      mesh(g, G.cyl(0.06, 0.08, 2.5, 6), wood, { p: [0, 1.3, 0] }); // thân cột
      mesh(g, G.box(0.14, 0.14, 0.14), 0x6a5238, { p: [0, 2.5, 0] }); // đầu cột
      mesh(g, G.box(0.85, 0.07, 0.08), wood, { p: [0.42, 2.46, 0] }); // tay đỡ vươn vào quầy
      mesh(g, G.box(0.5, 0.05, 0.06), 0x6a5238, { p: [0.22, 2.22, 0], r: [0, 0, -0.75] }); // thanh chống
      mesh(g, G.cone(0.3, 0.2, 8), 0x4a4a4a, { p: [0.85, 2.42, 0] }); // chụp tôn
      mesh(g, G.cyl(0.015, 0.015, 0.14, 4), 0x4a4a4a, { p: [0.85, 2.3, 0], cast: false }); // dây treo
      const bulb = toon(0xffe3a0, { emissive: 0xffc861, emissiveIntensity: 0.1 });
      mesh(g, G.ico(0.15, 0), bulb, { p: [0.85, 2.1, 0], cast: false }); // bóng đèn
      mesh(g, G.torus(0.17, 0.012, 4, 10), 0x4a4a4a, { p: [0.85, 2.1, 0], r: [Math.PI / 2, 0, 0], cast: false }); // vòng lồng
      const light = new THREE.PointLight(0xffc878, 0, 5.2, 1.3);
      light.position.set(0.85, 2.0, 0.2);
      g.add(light);
      this.lampPost = { light, bulb };
      return;
    }
    const kind = this.cartKind();
    const geom = cartLocalGeom(ctx);
    if (geom && (kind === 'hutieu' || kind === 'banhmi')) {
      const l = new THREE.PointLight(0xffc878, 0, 4.5, 1.3);
      l.position.set(this.wx(geom.def.x), 1.3, this.wz(geom.def.y));
      this.cartUnit.add(l);
      this.cartInnerLight = l;
    }
  }

  /** Quán ốc: sạp dù + xe đẩy (bếp trưởng) + bếp nướng (bếp phó) + bàn sơ chế cho đầu bếp thuê; quầy ra món như quán thường. */
  private buildStreetChefs(): void {
    const staff = this.game.state.restaurant.staff.map((s) => this.game.content.staff.get(s.id));
    this.rainShelter = { x1: 0, x2: 0, z1: 0, z2: 0, y: 0 };
    this.cartUnit.userData.keep = true;
    this.cartUnit.userData.noMerge = true;
    this.root.add(this.cartUnit);
    this.buildCartLight();
    this.streetAnim = buildStreetKitchen(this.root, this.dims(), this.mats, staff.length, this.rainShelter, this.game.state.restaurant.kitchenTier, this.cart ? (this.game.content.lines.get(this.game.state.line).cart.kind ?? 'hutieu') : 'snail', { hasHaCao: () => this.game.state.menu.unlocked.includes('ha_cao'), hasDish: (id) => this.game.state.menu.unlocked.includes(id), style: cartPreviewStyle ?? this.game.state.profile.cartStyle }, this.cartUnit);
    this.shelterBase = { ...this.rainShelter };
    this.buildCartPads();
    this.buildPass();
    this.buildWaiter();
    const spots = streetSpots(this.dims(), this.cartKind()).chefs;
    staff.forEach((def, i) => {
      const at = spots[i % spots.length];
      // Quán lề đường: đầu bếp mặc đồ thường (áo thun, không mũ / áo đầu bếp)
      const g = makePerson(LOOKS[(i * 3 + 1) % LOOKS.length], 'none', { ...adultShape(i * 7 + 2), width: [1.2, 0.95, 1.05, 0.9][i % 4] });
      g.position.set(at.x, 0, at.z);
      g.scale.setScalar(def.speed > 1 ? 1.15 : 1.05);
      (stallEnabled(this.game.ctx) ? this.cartUnit : this.root).add(g); // xe ốc dạo: đầu bếp đi theo quầy bếp khi dời
      const bar = new Bar3D(0.8);
      bar.group.position.set(0, 1.95, 0);
      g.add(bar.group);
      const icon = emojiSprite('🍳', 0.5);
      icon.position.set(0, 2.3, 0);
      g.add(icon);
      this.chefs.push({ g, icon, iconFor: '', bar, smoke: i * 0.2, yaw: 0, ...chefKit(g, i) });
    });
  }

  /** Quầy ra món: bếp nấu xong đặt đĩa ở đây, đèn giữ nóng phía trên, chuông báo khi có món chờ. */
  /** Kiểu xe đẩy đang bán (giai đoạn lề đường), null = không phải xe đẩy. */
  /** Giữa xe đẩy theo toạ độ thế giới (camera lướt tới khi bấm xe). */
  cartCenter(): { x: number; z: number } | null {
    const kind = this.cartKind();
    if (!kind) return null;
    const c = streetSpots(this.dims(), kind).cart;
    const pl = cartPlaceOf(this.game.ctx);
    const at = pl ? { x: this.wx(pl.x), z: this.wz(pl.y) } : c;
    return { x: at.x + this.root.position.x, z: at.z + this.root.position.z };
  }

  private cartKind(): StreetCartKind | null {
    return this.cart ? (this.game.content.lines.get(this.game.state.line).cart.kind ?? 'hutieu') : null;
  }

  /** Xe đẩy đang thử bảng màu dịu (art bible §3.1, calm.ts). */
  private calmed(): boolean {
    const kind = this.cartKind();
    return kind != null && CALM_CARTS.includes(kind);
  }

  private buildPass(): void {
    // Xe đẩy sát vỉa hè: quầy line dựng ở chỗ mặc định bên trong khối xe (dời / xoay theo xe)
    const local = curbCart(this.game.content, this.game.state) ? cartLocalGeom(this.game.ctx) : null;
    // Xe ốc dạo: dựng ở chỗ gốc của mặt bằng (updateStall dời theo chỗ người chơi đặt), không phải chỗ mặc định đã dời sẵn
    const pass = local ? local.pass : stallEnabled(this.game.ctx) ? roomFor(this.game.content, this.site).pass : this.room.pass;
    // Quầy line dài theo sức chứa của hạng bếp (6 đĩa = 1.7 m); dài thêm về phía trái, mép phải giữ nguyên
    this.passXY = passSlotsXY(passSlots(this.game.ctx));
    const w = 0.5 * (this.passXY.length / 2) + 0.2;
    // Quán Nhật: quầy ra món là khúc đầu cạnh dài quầy chữ L (sát tường sau, mặt quay sang phải);
    // quán Việt: đầu trong của bếp sát cửa (mặt quay vào trong, bồi bàn đứng phía sau lấy món)
    let at: [number, number, number] = [this.wx(pass.x) - (w - 1.7) / 2, this.wz(pass.y), 0];
    if (this.plan === 'L') at = [this.wx(pass.x), this.wz(pass.y), 0];
    else if (this.plan === 'front') at = [-this.halfW + 0.45 + w / 2, this.wz(pass.y), Math.PI];
    const g = group(local ? this.cartUnit : this.root, { p: [at[0], 0, at[1]], r: [0, at[2], 0] });
    g.userData.pick = { type: 'pass', id: 'pass' } satisfies Pick;
    if (!local) {
      this.passG = g;
      this.stallKey = ''; // dựng lại quầy line: đặt lại vị trí theo chỗ người chơi chọn
      this.passBase = null;
    }
    // Xe đẩy lề đường: quầy ra món chỉ là một cái bàn nhựa xanh (món đặt lên mặt bàn), không đèn giữ nóng
    if (this.cart) {
      const top = 0.78; // bàn nhựa đỏ
      const kind = curbCart(this.game.content, this.game.state);
      // Quầy dọc cạnh phải xe: tâm đúng chỗ, xoay 90°; sau lưng 2 đầu bếp: mép trái cố định, quầy dài thêm về bên phải
      if (kind && CURB_CART.side[kind]) g.rotation.y = Math.PI / 2;
      else g.position.x = this.wx(pass.x) - 0.85 + Math.max(1.1, w) / 2;
      if (this.jpCart) buildWoodTable(g, Math.max(1.1, w), 0.8, top, this.wood, 7);
      else if (this.krCart) buildInoxTable(g, Math.max(1.1, w), 0.8, top, 7);
      else buildPlasticTable(g, Math.max(1.1, w), 0.8, top, { top: toon(calmIf(this.calmed(), 0xd9342b, 'medium')), base: toon(calmIf(this.calmed(), 0xa8261f, 'medium')) }, 7);
      if (!this.jpCart && !this.krCart) {
        // Chai lọ gia vị trên bàn (low-poly): tương ớt, xì dầu, nước mắm, tiêu + ống đũa, dồn về mép trái bàn để chừa chỗ đặt đĩa
        const bw = Math.max(1.1, w);
        const bottles: [number, number, number, number, number][] = [
          [0xd9342b, 0x3f8f3f, 0.2, 0.062, 0], // tương ớt
          [0x3a2418, 0xd9342b, 0.2, 0.058, 0], // xì dầu
          [0xc77d36, 0xf3efe6, 0.18, 0.056, 0], // nước mắm
          [0xf3efe6, 0x2a2a2a, 0.12, 0.05, 1], // lọ tiêu
        ];
        bottles.forEach(([body, cap, h, rad, shaker], i) => {
          const b = group(g, { p: [-bw / 2 + 0.14 + i * 0.17, top + 0.05, -0.27 + (i % 2) * 0.1], r: [0, i * 0.7, 0], s: 1.5 });
          mesh(b, G.cyl(rad, rad * 1.1, h, 6), body, { p: [0, h / 2, 0] });
          if (!shaker) mesh(b, G.cyl(rad * 0.45, rad * 0.7, 0.05, 6), body, { p: [0, h + 0.025, 0] });
          mesh(b, G.cyl(rad * 0.55, rad * 0.55, 0.035, 6), cap, { p: [0, h + (shaker ? 0.018 : 0.065), 0], cast: false });
        });
        const cup = group(g, { p: [-bw / 2 + 0.14 + 4 * 0.17, top + 0.05, -0.27], s: 1.4 });
        mesh(cup, G.cyl(0.06, 0.05, 0.1, 6), 0xe8e2d4, { p: [0, 0.05, 0] }); // ống đũa
        for (let k = 0; k < 4; k++) mesh(cup, G.cyl(0.005, 0.005, 0.18, 4), 0xc77d36, { p: [(k - 1.5) * 0.02, 0.15, 0], r: [0, 0, (k - 1.5) * 0.08], cast: false });
      }
      this.passBell = emojiSprite('🔔', 0.5);
      this.passBell.position.set(0, PASS_TOP + 1.35, 0);
      g.add(this.passBell);
      g.userData.plates = group(g, { p: [0, top, 0] });
      return;
    }
    mesh(g, G.box(w, PASS_TOP - 0.06, 0.8), 0x9aa6b2, { p: [0, (PASS_TOP - 0.06) / 2, 0] });
    mesh(g, G.box(w + 0.15, 0.06, 0.95), 0xdfe5ea, { p: [0, PASS_TOP - 0.03, 0] });
    mesh(g, G.box(w, 0.08, 0.04), 0xe2703a, { p: [0, PASS_TOP - 0.25, 0.41] }); // viền cam phía trước
    // Đèn giữ nóng
    for (const side of [-1, 1]) mesh(g, G.cyl(0.03, 0.03, 0.9, 6), 0x5f6b77, { p: [side * (w / 2 - 0.03), PASS_TOP + 0.45, -0.3] });
    mesh(g, G.box(w + 0.05, 0.08, 0.22), 0x5f6b77, { p: [0, PASS_TOP + 0.9, -0.2] });
    mesh(g, G.box(w - 0.1, 0.03, 0.16), this.bulbMat, { p: [0, PASS_TOP + 0.85, -0.2], cast: false });
    this.passBell = emojiSprite('🔔', 0.5);
    this.passBell.position.set(0, PASS_TOP + 1.35, 0);
    g.add(this.passBell);
    // Hộp chứa đĩa (để vị trí đĩa theo quầy)
    g.userData.plates = group(g, { p: [0, PASS_TOP, 0] });
  }

  /** Bồi bàn - nhân vật của người chơi: áo xanh, tạp dề trắng, vòng sáng dưới chân cho dễ nhận ra. */
  private waiterMgr = false;

  private buildWaiter(): void {
    this.waiterMgr = isManager(this.game.ctx, 'waiter');
    const g = makeWaiter(this.waiterMgr ? this.game.state.cuisine : null, this.game.state.owner);
    const ring = mesh(g, G.torus(0.42, 0.04, 6, 24), new THREE.MeshBasicMaterial({ color: 0xffd23e }), { p: [0, 0.03, 0], r: [Math.PI / 2, 0, 0], cast: false, receive: false });
    const hand = group(g, { p: [0, 0.98, 0.34] });
    g.scale.setScalar(1.1);
    const home = this.game.state.restaurant.waiter;
    g.position.set(this.wx(home.x), 0, this.wz(home.y));
    this.root.add(g);
    this.waiter = { g, ring, hand, handKey: '', lastX: g.position.x, lastZ: g.position.z };
    this.setWaiterName();
  }

  /** Tên ông / bà chủ (người chơi tự chạy bàn) lơ lửng trên đầu - chữ nhỏ vừa đủ đọc; đổi tên thì vẽ lại. */
  private setWaiterName(): void {
    const g = this.waiter.g;
    const name = this.game.state.owner.name;
    if (g.userData.nameKey === name) return;
    g.userData.nameKey = name;
    const old = g.userData.nameTag as THREE.Sprite | undefined;
    if (old) g.remove(old);
    if (!name) return;
    const tag = textSprite(name, '#8a3a2a', 0.36);
    tag.position.set(0, 1.95, 0);
    g.add(tag);
    g.userData.nameTag = tag;
  }

  /** Món này của khách mua mang về (hạng lề đường): hiện thành hộp trong bịch nilon thay vì đĩa. */
  private isTakeaway(orderId: number): boolean {
    const r = this.game.state.restaurant;
    const o = r.orders.find((x) => x.id === orderId);
    return !!o && !!r.parties.find((p) => p.id === o.partyId)?.takeaway;
  }

  /** Món đang trên tay bồi bàn: đĩa có model món, hoặc menu / sổ ghi món khi đang đi làm việc đó. */
  private setWaiterHand(key: string, recipeIds: string[] | null, w: { hand: THREE.Group; handKey: string } = this.waiter): void {
    if (w.handKey === key) return;
    w.handKey = key;
    w.hand.clear();
    if (!key) return;
    if (recipeIds) {
      // Khay gỗ, các đĩa xếp cạnh nhau (tối đa 4 đĩa)
      const n = recipeIds.length;
      if (n > 1) mesh(w.hand, G.box(0.3 * Math.min(n, 2) + 0.12, 0.03, n > 2 ? 0.62 : 0.34), 0x8a5a35, { p: [0, -0.02, 0] });
      recipeIds.forEach((recipeId, i) => {
        const plate = group(w.hand, { p: n > 1 ? [((i % 2) - 0.5) * 0.3 * (n > 1 ? 1 : 0), 0, n > 2 ? (Math.floor(i / 2) - 0.5) * 0.3 : 0] : [0, 0, 0], s: n > 1 ? 0.72 : 1 });
        if (recipeId !== TAKEAWAY_BAG) mesh(plate, G.cyl(0.2, 0.14, 0.04, 14), 0xffffff);
        const food = makeDish(recipeId);
        if (food) {
          food.position.y = 0.02;
          plate.add(food);
        } else {
          const icon = emojiSprite(this.game.content.recipes.get(recipeId).icon, 0.4);
          icon.position.y = 0.22;
          plate.add(icon);
        }
      });
    } else if (key === 'dirty') {
      // Chồng chén dĩa dơ trên khay: đĩa còn thức ăn thừa, tô, ly
      mesh(w.hand, G.box(0.46, 0.03, 0.34), 0x8a5a35, { p: [0, -0.02, 0] });
      [[-0.1, 0, 0.0], [0.1, 0.05, 0.06], [-0.02, 0.1, -0.04]].forEach(([x, y, z], i) => {
        mesh(w.hand, G.cyl(0.17 - i * 0.02, 0.12, 0.04, 8), i % 2 ? 0xf2efe6 : 0xe4dccb, { p: [x, y, z] });
        mesh(w.hand, G.cyl(0.07, 0.07, 0.02, 6), 0x9a6a3a, { p: [x, y + 0.025, z] });
      });
    } else if (key === 'mop') {
      // Cây lau nhà: cán gỗ chéo xuống sàn trước mặt, đầu lau sợi bông trắng
      const mop = group(w.hand, { p: [0, -0.1, 0], r: [0.55, 0, 0] });
      mesh(mop, G.cyl(0.025, 0.025, 1.25, 6), 0xb07a45, { p: [0, -0.45, 0] });
      const head = group(mop, { p: [0, -1.08, 0] });
      mesh(head, G.box(0.42, 0.06, 0.12), 0x6f8fb3);
      for (let i = 0; i < 7; i++) mesh(head, G.box(0.05, 0.16, 0.08), 0xf4f1ea, { p: [-0.18 + i * 0.06, -0.1, 0], cast: false });
    } else {
      const icon = emojiSprite({ menu: '📖', note: '📝', clean: '🧽', mop: '🧹' }[key] ?? '📝', 0.42);
      icon.position.y = 0.1;
      w.hand.add(icon);
    }
  }

  /** Kiểu bàn ghế riêng của quán Việt theo nội thất đang dùng / đang xem trước (DecorDef.style); '' = bàn gỗ mộc. */
  private furnStyle: '' | FurnitureStyle = '';

  private get woodTables(): boolean {
    return this.site === 'vn';
  }

  /** Kiểu quầy ghế đơn theo bộ bàn ghế mới (Nhật gỗ sồi / Hàn gỗ xám + da bò); null = kiểu cũ. */
  private get barStyle(): 'jp' | 'kr' | null {
    const c = this.site;
    return c === 'jp' || c === 'kr' ? c : null;
  }

  /** Quán Hàn: bàn nướng mặt gỗ xám chân tủ kim loại + ghế da bò chân sắt. */
  private get grillTables(): boolean {
    return this.site === 'kr';
  }

  /** Quán Nhật: bàn gỗ sồi sáng + ghế tựa cong đệm vải (dùng chung bộ vật liệu vân gỗ `wood`). */
  /** Độ cao mặt bàn ăn (bàn bệt quán Nhật thấp hơn). */
  private get tableTop(): number {
    return this.furnStyle === 'zataku_jp' ? ZATAKU_TOP : TABLE_TOP;
  }

  private get oakTables(): boolean {
    return this.site === 'jp';
  }

  /** Dựng một bàn + ghế trong group riêng (gốc ở tâm bàn) để dời được cả cụm. */
  private buildTable(rotated: TableDef): TableView {
    const t = withRotation(rotated, false);
    const { mats } = this;
    const g = group(this.root);
    g.userData.pick = { type: 'table', id: t.id } satisfies Pick;
    const w = t.w / UNIT;
    const d = t.h / UNIT;
    if (t.shared || t.bar) {
      // Quầy dọc (quầy chữ L quán Nhật): dựng như quầy ngang rồi xoay để mặt khách quay sang phía Đông
      const body = t.bar ? group(g, { r: [0, Math.PI / 2, 0] }) : g;
      const [bw, bd] = t.bar ? [d, w] : [w, d];
      if (this.barStyle) buildBarCounter(body, this.barStyle, bw, bd, COUNTER_TOP, this.wood, mats.base);
      else {
        mesh(body, G.box(bw, COUNTER_TOP - 0.08, bd), mats.base, { p: [0, (COUNTER_TOP - 0.08) / 2, 0] });
        mesh(body, G.box(bw + (t.bar ? 0 : 0.2), 0.08, bd + 0.25), mats.top, { p: [0, COUNTER_TOP - 0.04, 0] });
      }
      counterExtras(this.site, body, COUNTER_TOP, bw, bd);
    } else if (this.woodTables || this.street || this.oakTables || this.grillTables) {
      // Quán Ốc: bàn 4 / bàn 6 là 2 / 3 bàn đôi kéo sát nhau (joinedTables)
      const plasticJoin = !this.jpCart && !this.krCart && !['inox_oc', 'bamboo_oc', 'wood_oc'].includes(this.furnStyle ?? '');
      if (this.street) joinedTables(g, w, d, t.seats, seedOf(t.id), (sub, sw, sd, sd2) => {
        if (this.jpCart) buildWoodTable(sub, sw, sd, TABLE_TOP, this.wood, sd2);
        else if (this.krCart) buildPochaTable(sub, sw, sd, TABLE_TOP, sd2);
        else if (this.furnStyle === 'inox_oc') buildInoxTable(sub, sw, sd, TABLE_TOP, sd2);
        else if (this.furnStyle === 'bamboo_oc') buildBambooTable(sub, sw, sd, TABLE_TOP, sd2);
        else if (this.furnStyle === 'wood_oc') buildWoodTable(sub, sw, sd, TABLE_TOP, this.wood, sd2);
        else buildPlasticTable(sub, sw, sd, TABLE_TOP, mats, sd2);
      }, plasticJoin ? PLASTIC_TABLE_SHRINK : 1);
      else if (this.oakTables && this.furnStyle === 'zataku_jp') buildZataku(g, w, d, ZATAKU_TOP, this.wood, seedOf(t.id));
      else if (this.oakTables && this.furnStyle === 'lim_jp') buildLimTable(g, w, d, TABLE_TOP, seedOf(t.id));
      else if (this.oakTables && this.furnStyle === 'stone_jp') buildStoneTable(g, w, d, TABLE_TOP, this.wood, seedOf(t.id));
      else if (this.oakTables) buildOakTable(g, w, d, TABLE_TOP, this.wood, seedOf(t.id));
      else if (this.grillTables && this.furnStyle === 'drum_kr') joinedTables(g, w, d, t.seats, seedOf(t.id), (sub, sw, sd, s2) => buildDrumTable(sub, sw, sd, TABLE_TOP, s2));
      else if (this.grillTables && this.furnStyle === 'stone_jp') {
        // Bộ sang trọng ở quán Hàn: bàn đá + vỉ nướng âm giữa mặt đá
        buildStoneTable(g, w, d, TABLE_TOP, this.wood, seedOf(t.id));
        buildGrillInset(g, TABLE_TOP);
      }
      else if (this.grillTables && this.furnStyle === 'walnut_kr') buildWalnutGrill(g, w, d, TABLE_TOP, this.wood, seedOf(t.id));
      else if (this.grillTables) buildGrillTable(g, w, d, TABLE_TOP, this.wood, mats.base, seedOf(t.id));
      else if (this.furnStyle === 'oak_vn' || this.furnStyle === 'luxury_vn') buildTurnedTable(g, w, d, TABLE_TOP, this.wood, this.furnStyle, seedOf(t.id));
      else buildWoodTable(g, w, d, TABLE_TOP, this.wood, seedOf(t.id));
      tableExtras(this.site, g, this.tableTop, w, d, seedOf(t.id), seatSpots(t, { x: 0, y: 0 }).map((s) => ({ x: s.x / UNIT, z: s.y / UNIT })));
      // Quán Hàn: ống hút khói trên vỉ nướng (bật / tắt trong Cài đặt); bộ óc chó cũ đã có ống đồng riêng
      if (this.grillTables && this.site === 'kr' && this.furnStyle !== 'walnut_kr') buildHood(g, this.tableTop, 0, 0, 3.6);
    } else {
      mesh(g, G.box(w, 0.1, d), mats.top, { p: [0, TABLE_TOP - 0.05, 0] });
      mesh(g, G.box(w - 0.15, 0.06, d - 0.15), mats.base, { p: [0, TABLE_TOP - 0.13, 0] });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(g, G.cyl(0.06, 0.06, TABLE_TOP - 0.1, 8), mats.base, { p: [sx * (w / 2 - 0.15), (TABLE_TOP - 0.1) / 2, sz * (d / 2 - 0.15)] });
      tableExtras(this.site, g, TABLE_TOP, w, d);
    }
    for (const [si, s] of seatSpots(t, { x: 0, y: 0 }).entries()) {
      const cx = s.x / UNIT;
      const cz = s.y / UNIT;
      const chair = group(g, { p: [cx, 0, cz], r: [0, Math.atan2(s.dishX / UNIT - cx, s.dishY / UNIT - cz), 0] });
      if ((t.shared || t.bar) && this.barStyle) buildBarStool(chair, this.barStyle, this.wood, mats.seat, seedOf(t.id) + si);
      else if (t.shared || t.bar) {
        mesh(chair, G.cyl(0.05, 0.07, 0.72, 8), 0x5f6b77, { p: [0, 0.36, 0] });
        mesh(chair, G.cyl(0.26, 0.26, 0.08, 14), mats.seat, { p: [0, 0.74, 0] });
      } else {
        // Quán Việt: ghế đẩu gỗ · Quán ốc: ghế nhựa đỏ có tựa · Quán Nhật: ghế gỗ sồi tựa cong · Quán Hàn: ghế da bò chân sắt
        this.diningChair(chair, seedOf(t.id) + si);
      }
    }
    const pad = mesh(g, G.box(1, 0.03, 1), this.padMat, { p: [0, 0.03, 0], s: [w + 1.3, 1, d + 1.5], cast: false, receive: false });
    const hand = emojiSprite('✋', 0.55);
    hand.position.set(0, 1.75, 0);
    g.add(hand);
    // Tối ưu: gộp mesh bàn + ghế + đồ trên bàn (pad / ✋ giữ riêng - được bật tắt)
    mergeStatic(g, false);
    return { def: t, g, pad, hand };
  }

  // ---------- Phục vụ ----------

  /**
   * Khách vào trước mà bị "qua mặt": khi một nhóm vừa được mang menu / được ghi món / có món ra, nếu còn nhóm vào
   * TRƯỚC (id nhỏ hơn - tới quán trước) vẫn đang chờ đúng bước đó, nhóm vào trước than một câu (bong bóng chữ trên
   * đầu, ~4 giây; mỗi nhóm cách nhau ít nhất 15 giây mới than tiếp). Chỉ là hình ảnh, không đổi kiên nhẫn trong sim.
   */
  private checkFairness(env: Env): void {
    const parties = this.game.state.restaurant.parties;
    const orders = this.game.state.restaurant.orders;
    const servedOf = (p: { orderIds: number[] }) => p.orderIds.filter((id) => orders.find((o) => o.id === id)?.status === 'served').length;
    const firstOrder = (p: { orderIds: number[] }) => (p.orderIds.length ? Math.min(...p.orderIds) : Infinity);
    // Quán dơ (bàn còn chén dĩa, sàn bẩn): khách đang ngồi chê bai - thanh kiên nhẫn của họ tụt nhanh hơn trong sim (messRate)
    const messy = messRate(this.game.ctx) - 1 >= this.game.content.balance.service.cleanliness.complainAt;
    for (const p of parties) {
      if (messy && p.tableId && !p.takeaway && p.phase !== 'queue' && p.phase !== 'eating' && !(p.walking ?? 0)) this.complain(p.id, COMPLAIN.mess, env.t);
      const was = this.prevPhase.get(p.id);
      const served = servedOf(p);
      const wasServed = this.prevServed.get(p.id) ?? served;
      if (was && !this.firstFrame) {
        let victim: (typeof parties)[number] | undefined;
        let lines: readonly string[] = [];
        if (was === 'seated' && p.phase === 'browsing') {
          victim = parties.find((q) => q.id < p.id && q.phase === 'seated' && q.tableId && !(q.walking ?? 0));
          lines = COMPLAIN.menu;
        } else if (was === 'readyToOrder' && p.phase === 'waitingFood') {
          victim = parties.find((q) => q.id < p.id && q.phase === 'readyToOrder');
          lines = COMPLAIN.order;
        } else if (served > wasServed) {
          victim = parties.find((q) => q.id !== p.id && q.phase === 'waitingFood' && firstOrder(q) < firstOrder(p) && servedOf(q) === 0);
          lines = COMPLAIN.food;
        }
        if (victim) this.complain(victim.id, lines, env.t);
      }
      this.prevPhase.set(p.id, p.phase);
      this.prevServed.set(p.id, served);
    }
    // Hiện / tắt bong bóng than phiền (bật nảy lúc mới hiện)
    for (const [id, c] of this.complaints) {
      const fx = this.partyFx.get(id);
      const age = env.t - c.at;
      if (!fx || age > 4.2) {
        c.sprite.parent?.remove(c.sprite);
        c.sprite.material.dispose();
        this.complaints.delete(id);
        continue;
      }
      const k = Math.min(1, age / 0.18) * (1 + Math.sin(Math.min(1, age / 0.3) * Math.PI) * 0.15) * Math.min(1, (4.2 - age) / 0.25);
      c.sprite.scale.copy(c.sprite.userData.base as THREE.Vector3).multiplyScalar(Math.max(0.01, k));
    }
    for (const id of [...this.prevPhase.keys()]) {
      if (parties.some((p) => p.id === id)) continue;
      this.prevPhase.delete(id);
      this.prevServed.delete(id);
      this.lastComplaint.delete(id);
    }
  }

  private complain(partyId: number, lines: readonly string[], t: number): void {
    const fx = this.partyFx.get(partyId);
    if (!fx || t - (this.lastComplaint.get(partyId) ?? -99) < 15) return;
    this.lastComplaint.set(partyId, t);
    const old = this.complaints.get(partyId);
    if (old) old.sprite.parent?.remove(old.sprite);
    const sprite = speechSprite(lines[Math.floor(Math.random() * lines.length)], 0.2);
    sprite.position.y = 0.85; // trên bong bóng biểu tượng của nhóm
    sprite.userData.base = sprite.scale.clone();
    fx.holder.add(sprite);
    this.complaints.set(partyId, { sprite, at: t });
  }

  /** Dựng lại bong bóng khi nội dung đổi; bong bóng chờ người chơi bấm thì nhún nhảy cho dễ thấy. */
  private updateBubbles(fx: PartyFx, party: import('../../../sim/state').Party, env: Env, arrived: boolean): void {
    const { ctx, state, content } = this.game;
    const need = needOf(party);
    let main = '';
    // Khách đang đi vào chỗ: ngồi xuống rồi mới giơ tay xin menu
    if (party.phase === 'seated') main = arrived && !(party.walking ?? 0) ? (party.dirty ? '🧹' : '📖') : '';
    else if (party.phase === 'browsing') main = '💭';
    else if (party.phase === 'readyToOrder') main = '📝'; // chọn xong, chờ ghi món (ghi xong mới hiện mặt cười / tâm trạng)
    else if (party.phase === 'waitingFood') main = MOOD_FACES[moodOf(ctx, party)];
    // Món ruột của khách quen có tim đứng trước
    const waiting = party.phase === 'waitingFood' ? state.restaurant.orders.filter((o) => o.partyId === party.id && o.status !== 'served').flatMap((o) => (o.fav ? ['💖', dishBubbleIcon(content, o.recipeId)] : [dishBubbleIcon(content, o.recipeId)])) : [];
    const dishesKey = waiting.join('|');

    // Đã gọi món: bong bóng mang màu bàn (món của bàn này trên quầy / trên tay bồi bàn cùng màu)
    const color = party.phase === 'waitingFood' ? partyColor(party.color) : null;
    const mainKey = `${main}|${color ?? ''}`;
    if (fx.mainKey !== mainKey) {
      if (fx.main) fx.holder.remove(fx.main);
      fx.main = main ? bubbleSprite([main], 0.8, color) : null;
      if (fx.main) fx.holder.add(fx.main);
      fx.mainKey = mainKey;
    }
    const dishKey = `${dishesKey}|${color ?? ''}`;
    if (fx.dishesKey !== dishKey) {
      if (fx.dishes) fx.holder.remove(fx.dishes);
      fx.dishes = waiting.length ? bubbleSprite(waiting, 0.62, color) : null;
      if (fx.dishes) fx.holder.add(fx.dishes);
      fx.dishesKey = dishKey;
    }

    // Khách mua mang về: nói to cho bồi bàn biết mình không ngồi ăn
    const takeawayShout = !!party.takeaway && party.phase === 'readyToOrder' && arrived && !(party.walking ?? 0);
    // Ngồi vào bàn chưa dọn: đòi dọn bàn
    const cleanShout = cleanNeed(party) && arrived;
    const shout = takeawayShout || cleanShout;
    const shoutLine = cleanShout ? CLEAN_LINE : TAKEAWAY_LINE;
    if (fx.speech && fx.speech.userData.line !== shoutLine) {
      fx.holder.remove(fx.speech);
      fx.speech = null;
    }
    if (shout && !fx.speech) {
      fx.speech = speechSprite(shoutLine, 0.2);
      fx.speech.userData.line = shoutLine;
      fx.speech.position.set(0, 0.5, 0);
      fx.holder.add(fx.speech);
    } else if (!shout && fx.speech) {
      fx.holder.remove(fx.speech);
      fx.speech = null;
    }

    // Bồi bàn đang cầm món của bàn này: bong bóng nhún lên cho dễ thấy
    const wants = party.phase === 'waitingFood' && state.restaurant.waiter.carrying.some((id) => state.restaurant.orders.find((o) => o.id === id)?.partyId === party.id);
    const beat = 1 + Math.max(0, Math.sin(env.t * 6 + party.id)) * 0.18;
    // Kích thước gốc của bong bóng (lúc dựng) để nhún theo tỉ lệ mà không cộng dồn
    const base = (sprite: THREE.Sprite) => (sprite.userData.base ??= sprite.scale.clone()) as THREE.Vector3;
    if (fx.main) {
      const k = need || cleanNeed(party) ? beat : 1;
      fx.main.scale.copy(base(fx.main)).multiplyScalar(k);
      fx.main.material.opacity = party.called ? 0.55 : 1;
    }
    if (fx.dishes) {
      const k = wants ? beat * 1.15 : 1;
      fx.dishes.scale.copy(base(fx.dishes)).multiplyScalar(k);
    }
    // Hai bong bóng đứng cạnh nhau, căn giữa trên đầu nhóm khách
    const mw = fx.main ? base(fx.main).x : 0;
    const dw = fx.dishes ? base(fx.dishes).x : 0;
    const gap = fx.main && fx.dishes ? 0.06 : 0;
    const left = -(mw + gap + dw) / 2;
    if (fx.main) fx.main.position.set(left + mw / 2, 0, 0);
    if (fx.dishes) fx.dishes.position.set(left + mw + gap + dw / 2, 0.04, 0);
  }

  /** Đĩa trên quầy ra món: món đã nấu xong chờ bưng; món người chơi đang chọn thì nảy lên. */
  private updatePass(env: Env): void {
    const { state, ctx } = this.game;
    const plates: THREE.Group = this.passBell.parent!.userData.plates;
    const ready = state.restaurant.orders.filter((o) => o.status === 'ready');
    const keep = new Set(ready.map((o) => o.id));
    for (const [id, g] of this.passPlates) {
      if (keep.has(id)) continue;
      plates.remove(g);
      this.passPlates.delete(id);
    }
    ready.slice(0, this.passXY.length).forEach((o, i) => {
      let g = this.passPlates.get(o.id);
      if (!g) {
        g = group(plates);
        const bag = this.isTakeaway(o.id);
        if (!bag) mesh(g, G.cyl(0.2, 0.14, 0.04, 14), 0xffffff);
        const food = makeDish(bag ? TAKEAWAY_BAG : o.recipeId);
        if (food) {
          food.position.y = 0.02;
          g.add(food);
        } else {
          const icon = emojiSprite(this.game.content.recipes.get(o.recipeId).icon, 0.36);
          icon.position.y = 0.2;
          g.add(icon);
        }
        // Vòng màu dưới đĩa = màu bàn đã gọi món này
        const pc = orderColor(this.game.state, o);
        if (pc) mesh(g, G.cyl(0.24, 0.24, 0.02, 18), new THREE.MeshBasicMaterial({ color: pc }), { p: [0, -0.01, 0], cast: false });
        g.userData.born = env.t;
        this.passPlates.set(o.id, g);
      }
      const [x, z] = this.passXY[i];
      const picked = false;
      const reserved = isReserved(ctx, o.id);
      const pop = easeOutBack(Math.min(1, (env.t - g.userData.born) / 0.35), 3);
      g.position.set(x, picked ? 0.12 + Math.abs(Math.sin(env.t * 6)) * 0.08 : 0.02, z);
      g.scale.setScalar(Math.max(0.001, pop) * (picked ? 1.15 : reserved ? 0.85 : 1));
    });
    const waitingDishes = ready.some((o) => !isReserved(ctx, o.id));
    this.passBell.visible = waitingDishes;
    this.passBell.position.y = PASS_TOP + 1.35 + Math.abs(Math.sin(env.t * 5)) * 0.1;
    this.passBell.material.rotation = Math.sin(env.t * 12) * 0.25;
  }

  /** Bồi bàn đi theo vị trí trong sim (làm mượt), quay mặt theo hướng đi, cầm thứ đang mang. */
  private updateWaiter(env: Env, dt: number): void {
    const w = this.game.state.restaurant.waiter;
    // Giờ nghỉ cả đội ra chợ: bồi bàn vắng mặt (về lại thì hiện ở cửa)
    this.waiter.g.visible = !this.game.state.crew.restaurantAway;
    this.setWaiterName();
    this.moveWorker(w, this.waiter, env, dt, w.fainted);
    faintPose(this.waiter.g, w.fainted, dt);
    updateHunger(this.waiter.g, this.hungry('waiter') && !w.fainted && this.waiter.g.visible, env.t, 20);
    (this.waiter.ring.material as THREE.MeshBasicMaterial).opacity = 1;
    this.waiter.ring.scale.setScalar(1 + Math.sin(env.t * 4) * 0.06);
    this.updateHelpers(env, dt);
    this.updateZones(env);
    this.updateGreeter(env);
    this.updatePeeker(env);
  }

  /** Một người phục vụ (bồi bàn hoặc nhân viên thuê) đi theo vị trí trong sim, quay theo hướng đi, cầm thứ đang mang. */
  private moveWorker(sim: import('../../../sim/state').WaiterState, w: { g: THREE.Group; hand: THREE.Group; handKey: string; lastX: number; lastZ: number }, env: Env, dt: number, still = false): void {
    const { state } = this.game;
    const tx = this.wx(sim.x);
    const tz = this.wz(sim.y);
    const pos = w.g.position;
    pos.x += (tx - pos.x) * Math.min(1, dt * 12);
    pos.z += (tz - pos.z) * Math.min(1, dt * 12);
    const dx = pos.x - w.lastX;
    const dz = pos.z - w.lastZ;
    const moving = Math.hypot(dx, dz) > 0.004;
    w.lastX = pos.x;
    w.lastZ = pos.z;
    if (moving) w.g.rotation.y = Math.atan2(dx, dz);
    else if (!sim.tasks.length) w.g.rotation.y += (0 - w.g.rotation.y) * Math.min(1, dt * 5); // rảnh: quay mặt ra phòng
    pos.y = moving ? Math.abs(Math.sin(env.t * 11)) * 0.06 : 0;

    const carrying = sim.carrying.map((id) => state.restaurant.orders.find((o) => o.id === id)).filter((o) => !!o);
    const task = sim.tasks[0];
    if (carrying.length) this.setWaiterHand(`dish:${sim.carrying.map((id) => (this.isTakeaway(id) ? 'b' : '') + id).join(',')}`, carrying.map((o) => (this.isTakeaway(o!.id) ? TAKEAWAY_BAG : o!.recipeId)), w);
    else if (task?.kind === 'menu') this.setWaiterHand('menu', null, w);
    else if (task?.kind === 'takeOrder') this.setWaiterHand('note', null, w);
    else if (task?.kind === 'clean') this.setWaiterHand(task.got ? 'dirty' : 'clean', null, w);
    else if (task?.kind === 'mop') this.setWaiterHand('mop', null, w);
    else this.setWaiterHand('', null, w);
    // Đang đứng lau vết bẩn: đẩy cây lau qua lại
    const mopping = task?.kind === 'mop' && sim.work != null && !moving;
    w.hand.rotation.y = mopping ? Math.sin(env.t * 7) * 0.45 : 0;
    if (!still) animatePerson(w.g, env.t, { walk: moving ? 1 : 0, carry: carrying.length > 0, mop: mopping ? 1 : 0 });
    this.updateCarryBadges(w.g, carrying.map((o) => o!));
  }

  /** Món đang cầm hiện trên đầu người phục vụ, mỗi món một bong bóng màu của bàn đã gọi. */
  private updateCarryBadges(g: THREE.Group, orders: import('../../../sim/state').Order[]): void {
    const { state, content } = this.game;
    const items = orders.map((o) => ({ icon: o.takeoutId != null ? '🛍️' : dishBubbleIcon(content, o.recipeId), color: orderColor(state, o) }));
    const key = items.map((i) => `${i.icon}${i.color}`).join('|');
    if (g.userData.badgeKey === key) return;
    g.userData.badgeKey = key;
    let holder = g.userData.badges as THREE.Group | undefined;
    if (!holder) {
      holder = group(g, { p: [0, 2.15, 0] });
      g.userData.badges = holder;
    }
    holder.clear();
    items.forEach((it, i) => {
      const s = bubbleSprite([it.icon], 0.42, it.color);
      s.position.x = (i - (items.length - 1) / 2) * 0.46;
      holder!.add(s);
    });
  }

  private helperViews = new Map<string, { mgr: boolean; g: THREE.Group; hand: THREE.Group; handKey: string; lastX: number; lastZ: number; bar: Bar3D; status: THREE.Sprite; statusKey: string }>();

  /** Nhân viên thuê: áo theo người, mũ vàng, thanh năng lượng trên đầu; xỉu thì nằm lăn ra sàn 😵; đi ăn ở chợ thì vắng mặt. */
  private updateHelpers(env: Env, dt: number): void {
    // Thuê đủ 2 nhân viên thì người chơi lên quản lý (vest), cho nghỉ bớt thì về lại áo bồi bàn: dựng lại hình
    if (this.waiter && this.waiterMgr !== isManager(this.game.ctx, 'waiter')) {
      const old = this.waiter.g.position.clone();
      this.root.remove(this.waiter.g);
      this.buildWaiter();
      this.waiter.g.position.copy(old);
    }
    const helpers = this.game.state.restaurant.helpers;
    const away = !!this.game.state.crew.restaurantAway;
    for (const [id, v] of this.helperViews) {
      // Vừa lên quản lý (thuê thêm người thứ 2) hay thôi làm quản lý: dựng lại hình
      if (helpers.some((h) => h.id === id) && v.mgr === isManager(this.game.ctx, id)) continue;
      this.root.remove(v.g);
      this.helperViews.delete(id);
    }
    for (const h of helpers) {
      let v = this.helperViews.get(h.id);
      if (!v) {
        const mgr = isManager(this.game.ctx, h.id);
        const g = makeHelperPerson(h.look, mgr, adultShape);
        const hand = group(g, { p: [0, 0.98, 0.34] });
        const bar = new Bar3D(0.7);
        bar.group.position.set(0, 2.0, 0);
        g.add(bar.group);
        const status = emojiSprite('😵', 0.45);
        status.position.set(0, 1.0, 0);
        status.visible = false;
        g.add(status);
        g.scale.setScalar(1.05);
        g.userData.pick = { type: 'helper', id: h.id } satisfies Pick;
        g.position.set(this.wx(h.x), 0, this.wz(h.y));
        this.root.add(g);
        this.helperViews.set(h.id, (v = { mgr, g, hand, handKey: '', lastX: g.position.x, lastZ: g.position.z, bar, status, statusKey: '' }));
      }
      // Bệnh nghỉ ở nhà hôm nay: không có mặt ở quán
      v.g.visible = !away && !h.sick;
      this.moveWorker(h, v, env, dt, h.fainted);
      // Đang bị kéo (giao khu): nhấc người lên đi theo con trỏ
      if (this.zoneDrag?.id === h.id) {
        v.g.position.set(this.wx(this.zoneDrag.x), 0.35, this.wz(this.zoneDrag.y));
        v.lastX = v.g.position.x;
        v.lastZ = v.g.position.z;
      } else if (v.g.position.y > 0.3) v.g.position.y = 0;
      updateHunger(v.g, this.hungry(h.id) && !h.fainted && v.g.visible, env.t, 30 + h.look);
      const max = maxEnergyOf(this.game.ctx, h.id);
      v.bar.set(h.energy / max, true);
      v.bar.group.visible = !h.fainted;
      // Xỉu: nằm nghiêng ra sàn, ngôi sao quay trên đầu
      v.g.rotation.z += ((h.fainted ? Math.PI / 2 : 0) - v.g.rotation.z) * Math.min(1, dt * 6);
      v.status.visible = h.fainted || h.energy < max * 0.2;
      const key = h.fainted ? '😵' : '😓';
      if (v.statusKey !== key) {
        v.g.remove(v.status);
        v.status = emojiSprite(key, 0.45);
        v.status.position.set(0, h.fainted ? 0.6 : 2.3, 0);
        v.g.add(v.status);
        v.statusKey = key;
      }
      if (h.fainted) v.g.position.y = 0.2;
    }
  }

  // ---------- Sắp xếp bàn ----------

  /** Đang kéo bàn `id` tới điểm (x, z) trên sàn: cập nhật vị trí xem trước. */
  /**
   * Mừng quán vừa lên hạng (gọi ngay sau khi dựng lại khu quán): pháo hoa nhẹ bắn trên phần quán mới nới ra
   * và phần sàn mới sáng lên rồi tắt dần. `onBang` gọi mỗi lần một quả pháo nổ (app.ts phát tiếng).
   */
  celebrateUpgrade(onBang?: () => void): void {
    const tier = this.game.state.restaurant.tier;
    if (tier < 2) return;
    const prev = roomAtTier(this.game.ctx, tier - 1);
    const prevEast = -this.halfW + prev.width / UNIT + 0.8;
    const prevBack = this.frontZ - (prev.height / UNIT + 1.1);
    // Phần sàn mới: dải phía Đông (cả chiều sâu) + dải phía sau (phần quán sâu thêm)
    const rects: [number, number, number, number][] = [
      [prevEast, this.halfW, this.backZ, this.frontZ],
      [-this.halfW, prevEast, this.backZ, prevBack],
    ];
    const mat = new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const glow = group(this.root);
    for (const [x1, x2, z1, z2] of rects) if (x2 - x1 > 0.05 && z2 - z1 > 0.05) mesh(glow, G.box(x2 - x1, 0.02, z2 - z1), mat, { p: [(x1 + x2) / 2, 0.06, (z1 + z2) / 2], cast: false });
    this.party = { t0: -1, last: 0, glow, mat, rects, bangs: 0, onBang, fw: new Fireworks(this.root) };
  }

  /** Tâm phần quán vừa nới ra khi lên hạng (toạ độ thế giới) - camera chuyển cảnh nhìn vào đây. */
  newAreaCenter(): { x: number; z: number } {
    const tier = this.game.state.restaurant.tier;
    const prev = roomAtTier(this.game.ctx, Math.max(1, tier - 1));
    const prevEast = -this.halfW + prev.width / UNIT + 0.8;
    return { x: (prevEast + this.halfW) / 2 + this.root.position.x, z: (this.backZ + this.frontZ) / 2 + this.root.position.z };
  }

  /** Tâm một lô đất hoang (toạ độ thế giới), null nếu không có. */
  lotCenter(lot: number): { x: number; z: number } | null {
    const c = this.wasteland?.centerOf(lot);
    return c ? { x: c.x + this.root.position.x, z: c.z + this.root.position.z } : null;
  }

  /**
   * Đội quán đi bộ ra chợ / về quán (giờ nghỉ trưa, ăn tối): lúc đội rời quán thì từng người (đầu bếp đội mũ, bồi bàn,
   * nhân viên) lần lượt ra cửa, xuống vỉa hè rồi đi về phía chợ (phía Đông) tới khuất.
   * Chỉ là hình: sim ẩn / hiện người thật tức thì, nhóm người đi bộ này vẽ thêm cho có cảnh.
   */
  private crewWalk: { g: THREE.Group; path: [number, number][]; seg: number; delay: number }[] = [];
  private crewWasAway: boolean | null = null;

  private updateCrewWalk(dt: number, t: number): void {
    const s = this.game.state;
    const away = !!s.crew.restaurantAway;
    if (this.crewWasAway === null) this.crewWasAway = away; // lần đầu dựng khu: không diễn
    if (away !== this.crewWasAway) {
      this.crewWasAway = away;
      for (const w of this.crewWalk) this.root.remove(w.g);
      this.crewWalk = [];
      // Chỉ diễn lúc đi (người thật đã ẩn); lúc về người thật hiện ngay trong quán nên không vẽ thêm người đi vào
      if (!away) return;
      const r = s.restaurant;
      const people: THREE.Group[] = [
        ...r.staff.map((_, i) => makeCook(i, this.street, { look: LOOKS[(i * 3 + 1) % LOOKS.length], shape: adultShape(i * 7 + 2) })),
        makeWaiter(isManager(this.game.ctx, 'waiter') ? this.game.state.cuisine : null, this.game.state.owner),
        ...r.helpers.filter((h) => !h.sick).map((_, i) => makePerson(LOOKS[(i * 5 + 4) % LOOKS.length], 'none', adultShape(i * 11 + 9))),
      ];
      const [dx, dz] = this.door;
      const side = dz + 1.5; // giữa vỉa hè trước cửa
      const far = this.halfW + 16; // đi khuất về phía chợ
      people.forEach((g, i) => {
        // Đi thành hàng, mỗi người lệch một chút cho tự nhiên
        const lane = side + ((i % 2) - 0.5) * 0.5;
        const out: [number, number][] = [[dx + (i % 3 - 1) * 0.4, dz - 1.6], [dx, dz - 0.2], [dx + 0.6, lane], [far, lane]];
        const path = out;
        g.position.set(path[0][0], 0, path[0][1]);
        g.visible = false;
        this.root.add(g);
        this.crewWalk.push({ g, path, seg: 0, delay: i * 0.7 });
      });
    }
    const SPEED = 1.5;
    this.crewWalk = this.crewWalk.filter((w) => {
      if (w.delay > 0) {
        w.delay -= dt;
        return true;
      }
      w.g.visible = true;
      const to = w.path[w.seg + 1];
      if (!to) {
        this.root.remove(w.g);
        return false;
      }
      const ddx = to[0] - w.g.position.x;
      const ddz = to[1] - w.g.position.z;
      const d = Math.hypot(ddx, ddz);
      const step = SPEED * dt;
      if (d <= step) {
        w.g.position.set(to[0], 0, to[1]);
        w.seg++;
      } else {
        w.g.position.x += (ddx / d) * step;
        w.g.position.z += (ddz / d) * step;
        w.g.rotation.y = Math.atan2(ddx, ddz);
      }
      animatePerson(w.g, t, { walk: 1 });
      return true;
    });
  }

  /** Pháo hoa + sàn sáng sau khi lên hạng (celebrateUpgrade). */
  private party: { t0: number; last: number; glow: THREE.Group; mat: THREE.MeshBasicMaterial; rects: [number, number, number, number][]; bangs: number; onBang?: () => void; fw: Fireworks } | null = null;

  private updateParty(t: number): void {
    const p = this.party;
    if (!p) return;
    if (p.t0 < 0) p.t0 = p.last = t;
    const age = t - p.t0;
    p.fw.update(Math.min(0.05, t - p.last));
    p.last = t;
    // Sàn mới: sáng lên nhanh, nhấp nháy nhẹ rồi tắt dần trong ~5 giây
    p.mat.opacity = Math.max(0, Math.min(1, age * 3) * Math.min(1, (5 - age) / 1.5)) * (0.7 + 0.2 * Math.sin(age * 8));
    // 7 quả pháo bắn lên từ phần quán mới, nhịp lệch nhau cho tự nhiên, nổ trên cao
    const SHOTS = 7;
    const at = [0.2, 0.7, 1.0, 1.6, 2.1, 2.3, 2.9];
    while (p.bangs < SHOTS && age >= at[p.bangs]) {
      const [x1, x2, z1, z2] = p.rects[0];
      p.fw.launch(x1 + Math.random() * (x2 - x1), z1 + (0.25 + Math.random() * 0.5) * (z2 - z1), 3.8 + Math.random() * 1.8);
      p.onBang?.();
      p.bangs++;
    }
    if (age > 5.2 && !p.fw.busy) {
      p.fw.dispose();
      this.root.remove(p.glow);
      for (const m of p.glow.children) (m as THREE.Mesh).geometry.dispose();
      p.mat.dispose();
      this.party = null;
    }
  }

  /**
   * Bấm vào bãi đất hoang: chỉ mở được lô sát quán (lô kế tiếp = hạng hiện tại) - trả tâm lô đó (toạ độ thế giới) để camera lướt tới,
   * và cho lô đó sáng nhấp nháy. null = đã hạng cao nhất.
   */
  /** Thôi nhấp nháy lô đất (người chơi đóng bảng Mở rộng quán). */
  stopLotFlash(): void {
    this.wasteland?.stopFlash();
  }

  focusNextLot(): { x: number; z: number } | null {
    const lot = this.game.state.restaurant.tier;
    const c = this.wasteland?.centerOf(lot);
    if (!c) return null;
    this.wasteland!.flash(lot);
    return { x: c.x + this.root.position.x, z: c.z + this.root.position.z };
  }

  dragItem(kind: 'table' | 'prop' | 'cart' | 'clutter' | 'bench' | 'kitchen' | 'line', id: string, x: number, z: number): void {
    const room = this.room;
    // Điểm chạm sàn là toạ độ thế giới; khu quán đã dời theo phần nới rộng (root.position)
    x -= this.root.position.x;
    z -= this.root.position.z;
    const { ctx, state } = this.game;
    if (kind === 'bench') {
      const cur = benchRectOf(ctx);
      if (!cur) return;
      const cx = x * UNIT + room.width / 2;
      const cy = z * UNIT + room.height / 2;
      const mid = { x: (cur.x1 + cur.x2) / 2, y: (cur.y1 + cur.y2) / 2 };
      if (!this.drag || this.drag.id !== id) this.grab = { dx: mid.x - cx, dy: mid.y - cy };
      const want = benchSnap(ctx, cx + (this.grab?.dx ?? 0), cy + (this.grab?.dy ?? 0));
      const fit = nearestPlaceable((px, py) => benchBlocker(ctx, px, py), want.x, want.y);
      this.drag = { kind, id, ...(fit ?? want) };
      return;
    }
    if (kind === 'kitchen' || kind === 'line') {
      const cur = stallRectOf(ctx, kind);
      if (!cur) return;
      const cx = x * UNIT + room.width / 2;
      const cy = z * UNIT + room.height / 2;
      const mid = { x: (cur.x1 + cur.x2) / 2, y: (cur.y1 + cur.y2) / 2 };
      if (!this.drag || this.drag.id !== id) this.grab = { dx: mid.x - cx, dy: mid.y - cy };
      const want = stallSnap(ctx, kind, cx + (this.grab?.dx ?? 0), cy + (this.grab?.dy ?? 0));
      const fit = nearestPlaceable((px, py) => stallBlocker(ctx, kind, px, py), want.x, want.y);
      this.drag = { kind, id, ...(fit ?? want) };
      return;
    }
    if (kind === 'clutter') {
      const cur = clutterRectOf(ctx);
      if (!cur) return;
      const cx = x * UNIT + room.width / 2;
      const cy = z * UNIT + room.height / 2;
      const mid = { x: (cur.x1 + cur.x2) / 2, y: (cur.y1 + cur.y2) / 2 };
      if (!this.drag || this.drag.id !== id) this.grab = { dx: mid.x - cx, dy: mid.y - cy };
      const want = clutterSnap(ctx, cx + (this.grab?.dx ?? 0), cy + (this.grab?.dy ?? 0));
      const fit = nearestPlaceable((px, py) => clutterBlocker(ctx, px, py), want.x, want.y);
      this.drag = { kind, id, ...(fit ?? want) };
      return;
    }
    if (kind === 'cart') {
      // Xe đẩy: kéo cả khối (xe + đầu bếp + quầy line); hít vào ô lưới, giữ nguyên góc xoay hiện tại
      const pl = cartPlaceOf(ctx);
      if (!pl) return;
      const cx = x * UNIT + room.width / 2;
      const cy = z * UNIT + room.height / 2;
      if (!this.drag || this.drag.id !== id) this.grab = { dx: pl.x - cx, dy: pl.y - cy };
      const want = cartSnap(ctx, cx + (this.grab?.dx ?? 0), cy + (this.grab?.dy ?? 0), pl.rot);
      const fit = nearestPlaceable((px, py) => cartBlocker(ctx, { x: px, y: py, rot: pl.rot }), want.x, want.y);
      this.drag = { kind, id, ...(fit ?? want) };
      return;
    }
    // Tranh treo tường không kéo được (đổi khung bằng nút "Đổi chỗ")
    if (kind === 'prop') {
      const p = state.restaurant.props.find((q) => q.uid === id);
      if (p && this.game.content.props.get(p.def).wall) return;
    }
    const px = x * UNIT + room.width / 2;
    const py = z * UNIT + room.height / 2;
    // Lần đầu: nhớ chỗ nắm so với tâm vật (bấm lên mặt bàn cao hơn sàn nên tia chạm sàn lệch ra sau)
    if (!this.drag || this.drag.id !== id) {
      const prop = kind === 'prop' ? state.restaurant.props.find((p) => p.uid === id) : null;
      const t = kind === 'table' ? tableById(ctx, id) : null;
      const at = prop ?? (t ? tablePos(ctx, t) : { x: px, y: py });
      this.grab = { dx: at.x - px, dy: at.y - py };
    }
    const dragProp = kind === 'prop' ? state.restaurant.props.find((p) => p.uid === id) : null;
    const gx = px + (this.grab?.dx ?? 0);
    const gy = py + (this.grab?.dy ?? 0);
    const want = dragProp ? propSnap(ctx, dragProp.def, dragProp.rot, gx, gy) : tableSnap(ctx, id, gx, gy);
    // Vướng một chút thì tự hít vào chỗ trống gần nhất (xem trước màu xanh, thả ra đặt luôn chỗ đó)
    const prop = kind === 'prop' ? state.restaurant.props.find((p) => p.uid === id) : null;
    const check = (cx: number, cy: number) => (kind === 'table' ? canPlaceTable(ctx, id, cx, cy) : canPlaceProp(ctx, id, cx, cy, prop?.rot ?? 0));
    const fit = nearestPlaceable(check, want.x, want.y);
    this.drag = { kind, id, ...(fit ?? want) };
  }

  /** Kết thúc kéo: trả về vị trí để app gửi lệnh 'layout/moveTable' (null nếu không kéo gì). */
  // ---------- Quản lý đứng chào khách ở bệ menu trước cửa ----------

  private menuStand: THREE.Group | null = null;
  private greetBubble: { sprite: THREE.Sprite; at: number } | null = null;
  private nextGreet = 4;

  /** Có quản lý (từ 2 nhân viên thuê): bày bệ menu trước cửa; quản lý đứng đó thì thỉnh thoảng nói câu chào khách. */
  private updateGreeter(env: Env): void {
    const { ctx, state } = this.game;
    const on = isManager(ctx, 'waiter');
    // Quán ốc vỉa hè: quản lý đứng chào không cần bệ menu
    const stand = on && state.cuisine !== 'oc';
    if (stand && !this.menuStand) {
      const at = menuStandSpot(ctx);
      this.menuStand = makeMenuStand(state.cuisine);
      this.menuStand.position.set(this.wx(at.x), 0, this.wz(at.y));
      this.menuStand.rotation.y = Math.PI - 0.35; // mặt menu quay ra vỉa hè cho khách đi đường đọc
      this.menuStand.userData.keep = true;
      this.root.add(this.menuStand);
    } else if (!stand && this.menuStand) {
      this.root.remove(this.menuStand);
      this.menuStand = null;
    }
    this.clock = env.t;
    if (this.greetBubble && env.t - this.greetBubble.at > 3.2) {
      this.greetBubble.sprite.parent?.remove(this.greetBubble.sprite);
      this.greetBubble = null;
    }
    if (!on || !this.waiter) return;
    const w = state.restaurant.waiter;
    const spot = greetSpot(ctx);
    const atStand = !w.tasks.length && Math.hypot(w.x - spot.x, w.y - spot.y) < 4;
    if (!atStand || env.t < this.nextGreet || state.crew.restaurantAway) return;
    this.nextGreet = env.t + 7 + Math.random() * 6;
    const lines = GREETINGS[state.cuisine] ?? GREETINGS.vn;
    const sprite = speechSprite(lines[Math.floor(Math.random() * lines.length)], 0.2);
    this.showBubble(sprite, env.t);
  }

  private clock = 0;
  /** Chỗ bong bóng câu nói trên đầu người chơi (trên tên). */
  private showBubble(sprite: THREE.Sprite, t: number): void {
    if (this.greetBubble) this.greetBubble.sprite.parent?.remove(this.greetBubble.sprite);
    sprite.position.y = 2.3;
    this.waiter.g.add(sprite);
    this.greetBubble = { sprite, at: t };
  }

  /** Người chơi nói một câu (chào khách tới / cảm ơn khách về); đang nói dở câu khác hoặc xỉu, vắng mặt thì thôi. */
  private say(table: Record<string, string[]>): void {
    const { state } = this.game;
    if (!this.waiter || state.restaurant.waiter.fainted || state.crew.restaurantAway) return;
    if (this.greetBubble && this.clock - this.greetBubble.at < 2) return;
    const lines = table[this.site] ?? table.vn;
    this.showBubble(speechSprite(lines[Math.floor(Math.random() * lines.length)], 0.2), this.clock);
    this.nextGreet = Math.max(this.nextGreet, this.clock + 5);
  }

  private peekView: { g: THREE.Group; people: THREE.Group[]; key: string; bubble: THREE.Sprite | null; lastX: number; lastZ: number } | null = null;

  /**
   * Người đi đường ghé bệ menu (state.restaurant.peeker): đi dọc vỉa hè tới trước bệ, đứng đọc menu (bong bóng 🤔),
   * rồi đi vào cửa (thành nhóm khách xếp hàng) hoặc đi tiếp ra khỏi phố. Vị trí nội suy theo phút còn lại của từng bước.
   */
  private updatePeeker(env: Env): void {
    const { ctx, state } = this.game;
    const p = state.restaurant.peeker;
    if (!p) {
      if (this.peekView) this.root.remove(this.peekView.g);
      this.peekView = null;
      return;
    }
    const key = p.looks.join(',') + p.side;
    if (!this.peekView || this.peekView.key !== key) {
      if (this.peekView) this.root.remove(this.peekView.g);
      const g = group(this.root);
      const people = p.looks.map((look, i) => {
        const shape = randomShape(look * 13 + i * 7 + 5, i, LOOKS[look % LOOKS.length]);
        const person = makePerson(shape.look!, 'none', shape.shape);
        person.position.x = i * 0.5;
        g.add(person);
        return person;
      });
      this.peekView = { g, people, key, bubble: null, lastX: 0, lastZ: 0 };
    }
    const v = this.peekView;
    const room = this.room;
    const stand = menuStandSpot(ctx);
    const far = { x: stand.x + p.side * 330, y: room.height + 95 };
    const look = { x: stand.x - 10, y: room.height + 92 };
    const door = { x: room.width / 2, y: room.height + 20 };
    const dur = PEEK[p.phase];
    const k = Math.max(0, Math.min(1, 1 - p.t / dur));
    const lerp = (a: { x: number; y: number }, b: { x: number; y: number }, u: number) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
    const at = p.phase === 'walk' ? lerp(far, look, k) : p.phase === 'look' ? look : p.phase === 'enter' ? lerp(look, door, k) : lerp(look, { x: stand.x - p.side * 330, y: far.y }, k);
    const x = this.wx(at.x);
    const z = this.wz(at.y);
    const moving = p.phase !== 'look';
    const dx = x - v.lastX;
    const dz = z - v.lastZ;
    if (moving && Math.hypot(dx, dz) > 1e-4) v.g.rotation.y = Math.atan2(dx, dz);
    else if (!moving) v.g.rotation.y = Math.PI; // quay vào bệ menu (phía quán)
    v.g.position.set(x, 0, z);
    v.lastX = x;
    v.lastZ = z;
    for (const [i, person] of v.people.entries()) animatePerson(person, env.t + i, moving ? { walk: 1 } : {});
    // Đứng đọc menu: bong bóng suy nghĩ; quyết vào thì 😋, bỏ đi thì 🙅
    const icon = p.phase === 'look' ? '🤔' : p.phase === 'enter' ? '😋' : p.phase === 'leave' && k < 0.4 ? '🙅' : '';
    if ((v.bubble?.userData.icon ?? '') !== icon) {
      if (v.bubble) v.g.remove(v.bubble);
      v.bubble = icon ? emojiSprite(icon, 0.45) : null;
      if (v.bubble) {
        v.bubble.userData.icon = icon;
        v.bubble.position.set(0, 2.0, 0);
        v.g.add(v.bubble);
      }
    }
  }

  // ---------- Khu phục vụ của nhân viên (kéo thả nhân viên) ----------

  private zoneViews = new Map<string, { g: THREE.Group; ring: THREE.Mesh; fill: THREE.Mesh; label: THREE.Sprite; key: string }>();
  private zoneDrag: { id: string; x: number; y: number } | null = null;

  /** Kéo nhân viên: vòng khu đi theo con trỏ (toạ độ thế giới → toạ độ quán). */
  dragZone(id: string, x: number, z: number): void {
    const room = this.room;
    this.zoneDrag = { id, x: (x - this.root.position.x) * UNIT + room.width / 2, y: (z - this.root.position.z) * UNIT + room.height / 2 };
  }

  endZoneDrag(): { id: string; x: number; y: number } | null {
    const d = this.zoneDrag;
    this.zoneDrag = null;
    return d;
  }

  /**
   * Vòng khu phục vụ trên sàn: xanh lá (tới 4 bàn), vàng (5-6 bàn), đỏ (7+ bàn, thả ra không nhận).
   * Lúc kéo thì vòng đậm + bảng tên "Tên · n bàn"; bình thường chỉ còn viền mờ cho biết khu của ai.
   */
  private updateZones(env: Env): void {
    const { state, ctx } = this.game;
    const helpers = state.restaurant.helpers;
    const want = new Map<string, { x: number; y: number; name: string; live: boolean }>();
    for (const h of helpers) {
      const dragging = this.zoneDrag?.id === h.id;
      // Chỉ hiện vòng khi đang kéo nhân viên (chế độ sắp xếp); thả ra là ẩn
      const at = dragging ? this.zoneDrag! : null;
      if (at && !h.sick) want.set(h.id, { x: at.x, y: at.y, name: h.name, live: dragging });
    }
    for (const [id, v] of this.zoneViews) {
      if (want.has(id)) continue;
      this.root.remove(v.g);
      this.zoneViews.delete(id);
    }
    const r = ZONE_RADIUS / UNIT;
    for (const [id, w] of want) {
      let v = this.zoneViews.get(id);
      if (!v) {
        const g = group(this.root);
        g.userData.keep = true;
        const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.1, r, 64), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
        const fill = new THREE.Mesh(new THREE.CircleGeometry(r - 0.1, 64), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
        for (const m of [ring, fill]) {
          m.rotation.x = -Math.PI / 2;
          m.renderOrder = 5;
          g.add(m);
        }
        ring.position.y = 0.04;
        fill.position.y = 0.035;
        const label = textSprite('', '#fff');
        g.add(label);
        v = { g, ring, fill, label, key: '' };
        this.zoneViews.set(id, v);
      }
      v.g.position.set(this.wx(w.x), 0, this.wz(w.y));
      const n = zoneTables(ctx, w).length;
      // Viền đậm + lòng nhạt cùng tông: xanh lá / vàng / đỏ
      const [edge, inner] = n <= ZONE_GOOD ? [0x2e8b3a, 0x9fe39a] : n <= ZONE_MAX ? [0xc79200, 0xffe27a] : [0xb3261e, 0xf5a29a];
      (v.ring.material as THREE.MeshBasicMaterial).color.setHex(edge);
      (v.fill.material as THREE.MeshBasicMaterial).color.setHex(inner);
      (v.ring.material as THREE.MeshBasicMaterial).opacity = 0.95;
      (v.fill.material as THREE.MeshBasicMaterial).opacity = 0.38 + Math.sin(env.t * 6) * 0.05;
      const key = `${w.name}|${n}|${w.live}`;
      if (v.key !== key) {
        v.key = key;
        v.g.remove(v.label);
        v.label = textSprite(`${w.name} · ${n} bàn`, n <= ZONE_GOOD ? '#2f8a3a' : n <= ZONE_MAX ? '#b88a00' : '#c0392b', 1.1);
        v.label.position.set(0, 0.5, r - 0.3);
        v.label.visible = w.live;
        v.g.add(v.label);
      }
    }
  }

  endDrag(): { kind: 'table' | 'prop' | 'cart' | 'clutter' | 'bench' | 'kitchen' | 'line'; id: string; x: number; y: number } | null {
    const d = this.drag;
    this.drag = null;
    this.grab = null;
    return d;
  }

  // ---------- Chén dĩa dơ, vết bẩn sàn ----------

  private umbrellas: UmbrellaView | null = null;
  private dirtyViews = new Map<string, THREE.Group>();
  private stainViews = new Map<number, { g: THREE.Group; ring: THREE.Mesh; level: number }>();
  private holdRing = new THREE.MeshBasicMaterial({ color: 0x5fd068, transparent: true, opacity: 0.9, depthTest: false });

  /** Chén dĩa dơ ở chỗ khách vừa ngồi + bong bóng 🧽 nhắc dọn (bấm bàn là dọn). */
  private updateDirty(env: Env): void {
    const { state, ctx } = this.game;
    const dirty = state.restaurant.dirty;
    for (const [key, g] of this.dirtyViews) {
      const [tableId, seats] = key.split('|');
      if (dirty[tableId]?.join(',') === seats) continue;
      this.root.remove(g);
      this.dirtyViews.delete(key);
    }
    for (const [tableId, seats] of Object.entries(dirty)) {
      const key = `${tableId}|${seats.join(',')}`;
      const table = tableById(ctx, tableId);
      if (!table || !seats.length) continue;
      let g = this.dirtyViews.get(key);
      const spots = seatSpots(table, tablePos(ctx, table));
      if (!g) {
        g = group(this.root);
        g.userData.pick = { type: 'table', id: tableId } satisfies Pick;
        const top = (table.shared || table.bar ? COUNTER_TOP : this.tableTop) + 0.02;
        for (const i of seats) {
          const s = spots[i];
          if (!s) continue;
          const plate = group(g, { p: [this.wx(s.dishX), top, this.wz(s.dishY)] });
          mesh(plate, G.cyl(0.2, 0.14, 0.04, 14), 0xf4f1e8);
          mesh(plate, G.cyl(0.13, 0.1, 0.03, 10), 0xc9b48a, { p: [0, 0.03, 0], cast: false }); // vụn thức ăn
          mesh(plate, G.cyl(0.1, 0.07, 0.1, 10), 0xffffff, { p: [0.12, 0.07, -0.06] }); // chén úp
          mesh(plate, G.box(0.02, 0.01, 0.22), 0x8a5a35, { p: [-0.12, 0.05, 0.02], r: [0, 0.4, 0], cast: false }); // đũa
        }
        const cx = seats.reduce((a, i) => a + this.wx(spots[i]?.dishX ?? 0), 0) / seats.length;
        const cz = seats.reduce((a, i) => a + this.wz(spots[i]?.dishY ?? 0), 0) / seats.length;
        const bubble = bubbleSprite(['🧽'], 0.6);
        bubble.position.set(cx, 1.75, cz);
        bubble.userData.base = bubble.scale.clone();
        g.add(bubble);
        g.userData.bubble = bubble;
        this.dirtyViews.set(key, g);
      }
      const bubble = g.userData.bubble as THREE.Sprite;
      const queued = state.restaurant.waiter.tasks.some((t) => t.kind === 'clean' && t.tableId === tableId);
      bubble.material.opacity = queued ? 0.5 : 1;
      bubble.scale.copy(bubble.userData.base).multiplyScalar(queued ? 1 : 1 + Math.max(0, Math.sin(env.t * 6)) * 0.15);
    }
  }

  /** Vết bẩn trên sàn: đốm nâu theo độ bẩn; đang bấm giữ thì hiện vòng tiến độ. */
  private updateStains(env: Env): void {
    const { state } = this.game;
    const stains = state.restaurant.stains;
    for (const [id, v] of this.stainViews) {
      const s = stains.find((x) => x.id === id);
      if (s && s.level === v.level) continue;
      this.root.remove(v.g);
      this.stainViews.delete(id);
    }
    for (const s of stains) {
      let v = this.stainViews.get(s.id);
      if (!v) {
        const g = group(this.root, { p: [this.wx(s.x), 0.02, this.wz(s.y)] });
        g.userData.pick = { type: 'stain', id: String(s.id) } satisfies Pick;
        const k = 0.55 + s.level * 0.22;
        const rnd = (n: number) => ((Math.sin(s.id * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
        for (let i = 0; i < 3 + s.level; i++) {
          mesh(g, G.cyl(1, 1, 0.01, 12), new THREE.MeshBasicMaterial({ color: i % 2 ? 0x8a6a45 : 0x7a5a3a, transparent: true, opacity: 0.55 + s.level * 0.1, depthWrite: false }), {
            p: [(rnd(i) - 0.5) * k, 0.003 * i, (rnd(i + 9) - 0.5) * k * 0.8],
            s: [0.12 + rnd(i + 3) * 0.2 * k, 1, 0.1 + rnd(i + 5) * 0.16 * k],
            cast: false,
            receive: false,
          });
        }
        // Vùng bấm rộng hơn vết bẩn cho dễ trúng
        mesh(g, G.cyl(0.55 * k + 0.2, 0.55 * k + 0.2, 0.02, 12), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), { cast: false, receive: false });
        const ring = mesh(g, G.torus(0.45, 0.05, 6, 32, 0.001), this.holdRing, { p: [0, 0.3, 0], r: [-Math.PI / 2, 0, 0], cast: false, receive: false });
        ring.renderOrder = 11;
        if (s.level >= 2) {
          const fly = emojiSprite('🪰', 0.28);
          fly.position.set(0.2, 0.5, 0);
          g.add(fly);
          g.userData.fly = fly;
        }
        this.stainViews.set(s.id, (v = { g, ring, level: s.level }));
      }
      const fly = v.g.userData.fly as THREE.Sprite | undefined;
      if (fly) fly.position.set(Math.cos(env.t * 3 + s.id) * 0.3, 0.45 + Math.sin(env.t * 5) * 0.08, Math.sin(env.t * 3 + s.id) * 0.3);
      // Vòng tiến độ bấm giữ: Stage ghi lại vật đang giữ (holding), vẽ lại cung theo thời gian giữ
      const held = this.holdFor === String(s.id) ? Math.min(1, this.holdMs / HOLD_MS) : 0;
      v.ring.visible = held > 0;
      if (held > 0) v.ring.geometry = G.torus(0.45, 0.05, 6, 32, Math.max(0.001, Math.round(held * 20) / 20) * Math.PI * 2);
    }
  }

  /** app.ts báo vết bẩn đang được bấm giữ (id) và đã giữ bao lâu (ms). */
  holdFor: string | null = null;
  holdMs = 0;

  // ---------- Khách quen ----------

  /** Vòng sáng hồng dưới chân + bảng tên (tên + tim) + ngôi sao nhỏ thay bảng tên sau vài giây. */
  /** Khách đặc biệt của sự kiện (nhà phê bình): mũ nồi đen, kính, biểu tượng nổi trên đầu. */
  private decorateVip(g: THREE.Group): void {
    const rig = g.userData.rig;
    mesh(rig.head, G.cyl(0.24, 0.26, 0.08, 16), 0x2a2a2a, { p: [0.03, 0.42, -0.02], r: [0, 0, 0.25] });
    mesh(rig.head, G.sphere(0.03, 6, 5), 0x2a2a2a, { p: [0.05, 0.47, -0.02] });
    for (const side of [-1, 1]) mesh(rig.head, G.torus(0.055, 0.012, 5, 12), 0x2a2a2a, { p: [side * 0.085, 0.18, 0.225], cast: false });
    const tag = emojiSprite('🧐', 0.6);
    tag.position.set(0, 2.95, 0);
    g.add(tag);
  }

  private decorateRegular(g: THREE.Group, name: string, hearts: number, t: number): NonNullable<Actor['regular']> {
    const k = 1 / g.scale.x; // trẻ em thu nhỏ: giữ vòng sáng và chữ đúng cỡ
    const ring = mesh(g, G.torus(0.4, 0.035, 6, 24), new THREE.MeshBasicMaterial({ color: 0xff8fc0, transparent: true, opacity: 0.85 }), { p: [0, 0.03, 0], r: [Math.PI / 2, 0, 0], s: k, cast: false, receive: false });
    ring.userData.regularRing = true;
    const max = this.game.content.balance.regulars.heartVisits.length;
    const tag = tagSprite(name, '♥'.repeat(hearts) + '♡'.repeat(max - hearts));
    tag.position.set(0, 2.15 * k, 0);
    tag.scale.multiplyScalar(k);
    g.add(tag);
    const star = emojiSprite('⭐', 0.32 * k);
    star.position.set(0, 1.95 * k, 0);
    star.visible = false;
    g.add(star);
    return { tag, star, born: t };
  }

  private updateRegularTag(actor: Actor, env: Env): void {
    const r = actor.regular!;
    const age = env.t - r.born;
    const show = age < 4.5;
    r.tag.visible = show;
    r.tag.material.opacity = Math.min(1, age * 4, (4.5 - age) * 3);
    r.star.visible = !show;
    r.star.position.y = r.star.userData.y0 ??= r.star.position.y;
    r.star.position.y = r.star.userData.y0 + Math.sin(env.t * 3) * 0.04;
    const ring = actor.g.children.find((c) => c.userData.regularRing) as THREE.Mesh | undefined;
    if (ring) ring.rotation.z = env.t * 1.5;
  }

  // ---------- Đồ trang trí, thú cưng, biển tên ----------

  /** Đang kéo đồ trang trí `uid` tới điểm (x, z) trên sàn. */
  private updateProps(env: Env): void {
    const { ctx, content } = this.game;
    const placed = placedProps(ctx);
    const hung = wallProps(ctx);
    const keep = new Set([...placed, ...hung].map((p) => p.uid));
    for (const [uid, view] of this.props) {
      if (keep.has(uid)) continue;
      this.root.remove(view.g);
      this.props.delete(uid);
    }
    for (const p of placed) {
      const def = content.props.get(p.def);
      let view = this.props.get(p.uid);
      if (!view) {
        const g = group(this.root);
        g.userData.pick = { type: 'prop', id: p.uid } satisfies Pick;
        g.add(makeProp(def.model, def.icon));
        const pad = mesh(g, G.box(1, 0.03, 1), this.selMat, { p: [0, 0.03, 0], s: [def.w / UNIT + 0.3, 1, def.h / UNIT + 0.3], cast: false, receive: false });
        const hand = emojiSprite('✋', 0.45);
        hand.position.set(0, 1.9, 0);
        g.add(hand);
        // Đồ mới bày: nảy lên
        g.userData.born = env.t;
        this.props.set(p.uid, (view = { g, pad, hand, def: p.def }));
      }
      const dragging = this.drag?.kind === 'prop' && this.drag.id === p.uid;
      const at = dragging ? this.drag! : p;
      view.g.position.set(this.wx(at.x), dragging ? 0.25 : 0, this.wz(at.y));
      view.g.rotation.y = p.rot ? -Math.PI / 2 : 0;
      const pop = easeOutBack(Math.min(1, (env.t - view.g.userData.born) / 0.45), 3);
      view.g.scale.setScalar(Math.max(0.001, pop));
      view.pad.visible = false; // nền chọn vẽ chung theo ô lưới (updateSelPad)
      view.hand.visible = env.editLayout && !dragging;
      view.hand.position.y = 1.9 + Math.sin(env.t * 3 + view.g.position.x) * 0.08;
      animateProp(view.g, env.t);
    }
    // Tranh treo tường: đặt vào khung thứ p.x của roomOf(ctx).art
    const art = this.room.art ?? [];
    for (const p of hung) {
      const spot = art[p.x];
      const def = content.props.get(p.def);
      let view = this.props.get(p.uid);
      if (!view) {
        const g = group(this.root);
        g.userData.pick = { type: 'prop', id: p.uid } satisfies Pick;
        const pic = makeProp(def.model, def.icon);
        g.add(pic);
        const [sw, sh] = (pic.userData.size as [number, number] | undefined) ?? [1, 1];
        const pad = mesh(g, G.box(sw + 0.24, sh + 0.24, 0.02), this.selMat, { p: [0, 0, 0.005], cast: false, receive: false });
        const hand = emojiSprite('✋', 0.45);
        hand.position.set(0, sh / 2 + 0.45, 0.3);
        g.add(hand);
        g.userData.born = env.t;
        this.props.set(p.uid, (view = { g, pad, hand, def: p.def }));
      }
      view.g.visible = !!spot;
      if (spot) {
        const sideLen = this.frontZ - this.backZ + 0.3;
        const z0 = this.backZ - 0.3;
        if (spot.wall === 'back') view.g.position.set(this.wx(spot.at), ART_Y, this.backZ + 0.02);
        else view.g.position.set((spot.wall === 'left' ? -1 : 1) * (this.halfW - 0.02), ART_Y, z0 + spot.at * sideLen);
        view.g.rotation.y = spot.wall === 'back' ? 0 : spot.wall === 'left' ? Math.PI / 2 : -Math.PI / 2;
      }
      const pop = easeOutBack(Math.min(1, (env.t - view.g.userData.born) / 0.45), 3);
      view.g.scale.setScalar(Math.max(0.001, pop));
      view.pad.visible = env.editLayout && env.editSelected === p.uid;
      view.hand.visible = env.editLayout;
    }
  }

  /** Thú cưng: đi lang thang tới chỗ trống ngẫu nhiên, thỉnh thoảng lại gần khách đang ngồi cho vuốt ve (tim bay). */
  /** Các bé thú cưng đang ở quán (chó, mèo cùng lúc được): mỗi bé đi lang thang riêng. */
  private updatePets(env: Env, dt: number): void {
    const out = this.game.state.profile.petsOut;
    for (const [id, p] of this.pets) {
      if (out.includes(id)) continue;
      this.root.remove(p.g);
      this.pets.delete(id);
    }
    out.forEach((id, i) => this.updatePet(env, dt, id, i));
  }

  private updatePet(env: Env, dt: number, id: string, index: number): void {
    const d = this.room.dining;
    let pet = this.pets.get(id);
    if (!pet) {
      const g = makePet(id);
      const x = this.wx((d.x1 + d.x2) / 2) + (index ? 1.2 : 0);
      const z = this.wz(d.y2 - 40);
      g.position.set(x, 0, z);
      this.root.add(g);
      this.pets.set(id, (pet = { id, g, x, z, tx: x, tz: z, wait: 1 + index * 1.5, petting: 0 }));
    }
    const legs = pet.g.userData.legs as THREE.Object3D[];
    const ok = (x: number, z: number, pad = 0) => walkable(this.game.ctx, { x: x * UNIT + this.room.width / 2, y: z * UNIT + this.room.height / 2 }, pad);
    // Người đang đứng / đi trong quán (khách, bồi bàn, nhân viên): thú cưng tránh, không đi xuyên
    const people: THREE.Vector3[] = [];
    for (const a of this.actors.values()) if (a.g.visible) people.push(a.g.position);
    if (this.waiter.g.visible) people.push(this.waiter.g.position);
    for (const h of this.helperViews.values()) if (h.g.visible) people.push(h.g.position);
    const nearest = () => {
      let best: THREE.Vector3 | null = null;
      let bd = 0.6;
      for (const q of people) {
        const d = Math.hypot(q.x - pet.x, q.z - pet.z);
        if (d < bd) {
          bd = d;
          best = q;
        }
      }
      return best;
    };
    // Đang kẹt trong bàn / ghế (bàn vừa dời tới): đặt ra chỗ trống gần nhất
    if (!ok(pet.x, pet.z)) {
      let found = false;
      for (let r = 0.25; r <= 3 && !found; r += 0.25) {
        for (let k = 0; k < 16 && !found; k++) {
          const x = pet.x + Math.cos((k / 16) * Math.PI * 2) * r;
          const z = pet.z + Math.sin((k / 16) * Math.PI * 2) * r;
          if (ok(x, z)) {
            pet.x = x;
            pet.z = z;
            pet.tx = x;
            pet.tz = z;
            found = true;
          }
        }
      }
    }
    const dist = Math.hypot(pet.tx - pet.x, pet.tz - pet.z);
    if (dist > 0.05) {
      // Đi vòng qua bàn ghế như người
      const [sx, sz] = this.pathStep(pet, pet.x, pet.z, pet.tx, pet.tz, env.t);
      const dx = sx - pet.x;
      const dz = sz - pet.z;
      const sdist = Math.max(1e-6, Math.hypot(dx, dz));
      const step = Math.min(sdist, dt * 1.1);
      let nx = pet.x + (dx / sdist) * step;
      let nz = pet.z + (dz / sdist) * step;
      const near = nearest();
      if (near && (near.x - pet.x) * dx + (near.z - pet.z) * dz > 0) {
        // Có người chắn phía trước: lùi khỏi người, đổi đích khác thay vì chen qua
        const ax = pet.x - near.x;
        const az = pet.z - near.z;
        const al = Math.max(1e-6, Math.hypot(ax, az));
        nx = pet.x + (ax / al) * dt * 0.8;
        nz = pet.z + (az / al) * dt * 0.8;
        pet.tx = pet.x;
        pet.tz = pet.z;
        pet.wait = 0.4;
        pet.petting = 0;
      }
      if (ok(nx, nz)) {
        pet.x = nx;
        pet.z = nz;
        pet.g.rotation.y = Math.atan2(dx, dz);
        legs.forEach((l, i) => (l.rotation.x = Math.sin(env.t * 14 + i * Math.PI) * 0.5));
        pet.g.position.y = Math.abs(Math.sin(env.t * 14)) * 0.03;
      } else {
        // Bước tới sẽ chui vào bàn / ghế: dừng, chọn đích khác
        pet.tx = pet.x;
        pet.tz = pet.z;
        pet.wait = 0.3;
        pet.petting = 0;
      }
    } else {
      legs.forEach((l) => (l.rotation.x = 0));
      pet.g.position.y = 0;
      if ((pet.wait -= dt) <= 0) {
        // Lúc thì ghé khách đang ngồi (được vuốt ve), lúc thì đi dạo - chỉ chọn chỗ trống, không sát người
        const seated = [...this.actors.values()].filter((a) => a.seated && !a.leaving);
        const guest = Math.random() < 0.45 && seated.length ? seated[Math.floor(Math.random() * seated.length)] : null;
        const free = (x: number, z: number) => ok(x, z, 4) && people.every((q) => Math.hypot(q.x - x, q.z - z) > 0.8);
        pet.petting = 0;
        if (guest && free(guest.tx + 0.45, guest.tz + 0.35)) {
          pet.tx = guest.tx + 0.45;
          pet.tz = guest.tz + 0.35;
          pet.petting = 1;
        } else {
          for (let k = 0; k < 14; k++) {
            const x = this.wx(d.x1 + 30 + Math.random() * (d.x2 - d.x1 - 60));
            const z = this.wz(d.y1 + 30 + Math.random() * (d.y2 - d.y1 - 60));
            if (free(x, z)) {
              pet.tx = x;
              pet.tz = z;
              break;
            }
          }
        }
        pet.wait = 2.5 + Math.random() * 3;
      } else if (pet.petting === 1 && pet.wait < 2) {
        pet.petting = 2;
        this.fx.burst('💕', new THREE.Vector3(pet.x, 0.9, pet.z), { count: 3, up: 1.1, spread: 0.4, gravity: 0.4, life: 1.2, size: 0.3, stagger: 0.12 });
      }
    }
    pet.g.position.x = pet.x;
    pet.g.position.z = pet.z;
    animateCreature(pet.g, env.t, 0.7);
    const head = pet.g.userData.head as THREE.Object3D;
    head.rotation.y = Math.sin(env.t * 0.7) * 0.4;
  }

  /** Biển trên tủ kính quán Việt: tên quán người chơi đặt (đổi tên thì vẽ lại). */
  private updateFrontSign(): void {
    const s = this.frontSign;
    const name = this.game.state.profile.name.toUpperCase();
    if (!s || s.text === name) return;
    if (s.mesh) s.board.remove(s.mesh);
    s.mesh = signText(name, '#fff4dc', s.w, 0.45);
    s.mesh.position.z = 0.04;
    s.board.add(s.mesh);
    s.text = name;
  }

  private updateNameSign(env: Env): void {
    // Có Biển hiệu đèn LED thì biển tên có viền đèn nhấp nháy
    const led = this.game.state.upgrades.includes('sign');
    const name = this.game.state.profile.name;
    const key = `${name}|${led}`;
    if (this.signLeds.length) blinkLeds(this.signLeds, env.t);
    if (this.nameSign?.text === key) return;
    if (this.nameSign) this.root.remove(this.nameSign.g);
    this.signLeds = [];
    if (this.cartKind() === 'hutieu') {
      const at = streetSpots(this.dims(), 'hutieu').cart;
      const g = group(this.root, { p: [at.x, 0, at.z] });
      const t = signText(name, '#d9342b', HUTIEU_NAME.w, HUTIEU_NAME.h);
      t.position.set(0, HUTIEU_NAME.y, HUTIEU_NAME.z);
      g.add(t);
      this.nameSign = { text: key, g };
      return;
    }
    if (this.cartKind() === 'banhmi' || this.cartKind() === 'ramen' || this.cartKind() === 'yakitori' || this.cartKind() === 'takoyaki' || this.cartKind() === 'tteokbokki') {
      // Xe bánh mì: không có bảng tên chân đứng (nó che mất ghế đá), tên xe đã in trên thân xe
      this.nameSign = { text: key, g: group(this.root) };
      return;
    }
    if (this.street) {
      // Xe ốc dạo: không có bảng tên chân đứng
      this.nameSign = { text: key, g: group(this.root) };
      return;
    }
    // Quán trong nhà: đã bỏ biển tên trên tường sau (tên quán hiện ở mặt tiền / tủ kính)
    this.nameSign = { text: key, g: group(this.root) };
  }

  /** Tâm z hai ô cửa sổ trên mỗi tường bên (quán trong nhà). */
  private sideWins(side = 0): [number, number] {
    const z0 = this.backZ - 0.3;
    const len = this.frontZ - this.backZ + 0.3;
    void side;
    return [z0 + len * 0.3, z0 + len * 0.7];
  }

  /** Chỗ đặt trang thiết bị theo mặt bằng riêng (quầy chữ L / bếp sát cửa); bếp tường sau dùng mặc định trong equipment.ts. */
  private equipSpots(): { line?: EquipDims['line']; knife?: EquipDims['knife']; cabinet?: EquipDims['cabinet']; freezer?: EquipDims['freezer'] } {
    const { halfW, backZ, frontZ } = this;
    if (this.plan === 'L') {
      const z2 = this.wz(322);
      return {
        line: { x: this.wx(124), z: (backZ + 1 + z2) / 2, len: z2 - backZ - 1.2, rot: Math.PI / 2 },
        knife: [-halfW + 0.04, (backZ + z2) / 2, Math.PI / 2],
        cabinet: [halfW - 0.25, this.wz(395), -Math.PI / 2],
        freezer: [halfW - 0.4, this.wz(475), -Math.PI / 2],
      };
    }
    if (this.plan === 'front') {
      const k1 = this.wz(this.kitchenBack());
      return {
        line: { x: this.wx(140), z: (k1 + frontZ) / 2 - 0.2, len: frontZ - k1 - 1.6, rot: Math.PI / 2 },
        // Dao treo ngay sau mép cửa sổ tây phía trước, tủ kem kê giữa hai cửa sổ tây (không bị cửa sổ che)
        knife: [-halfW + 0.04, Math.min(this.sideWins()[1] + 1.85, frontZ - 0.8), Math.PI / 2],
        cabinet: [-halfW + 0.25, this.wz(70), Math.PI / 2],
        freezer: [-halfW + 0.4, (this.sideWins()[0] + this.sideWins()[1]) / 2, Math.PI / 2],
      };
    }
    return {};
  }

  /** Trang thiết bị đã mua: dựng lại khi danh sách đổi (mua thêm), mỗi khung hình chạy hoạt cảnh (nốt nhạc, lửa). */
  private updateEquipment(env: Env): void {
    const owned = this.game.state.upgrades;
    const key = [...owned].sort().join(',');
    if (this.equip?.key !== key) {
      if (this.equip) this.root.remove(this.equip.view.g);
      const spots = this.street ? streetSpots(this.dims(), this.cartKind()) : null;
      const view = buildEquipment(
        this.root,
        {
          street: this.street,
          halfW: this.halfW,
          backZ: this.backZ,
          frontZ: this.frontZ,
          kitchenZ: this.kitchenZ,
          kitchenX1: this.kitchenX1,
          kitchenCenter: this.kitchenCenter(),
          kitchenHalf: 1.7 + this.kitchenExtra / 2,
          door: this.door,
          sideWins: this.street ? undefined : this.sideWins(),
          ...this.equipSpots(),
          cart: spots?.cart,
          grill: spots?.grill,
        },
        new Set(owned),
      );
      this.equip = { key, view };
    }
    this.equip.view.update(env.t);
  }

  // ---------- Đồng bộ với state mỗi khung hình ----------

  private paintedSeason = -1;
  private festive: FestiveSet | null = null;

  /** Lưới ô 0,5 m trên sàn (chế độ sắp xếp): chỉ vẽ trong khu ăn uống, dựng một lần khi cần. */
  private grid: THREE.LineSegments | null = null;
  private updateGrid(on: boolean): void {
    if (on && !this.grid) {
      // Cả diện tích quán (kể cả chỗ xe, quầy, bếp đang chiếm)
      // Lưới vẽ đúng phần người chơi đặt được (không dư ô nào): từ góc quán tới mép chỗ bàn / quầy / xe được phép tới
      const { width, height, dining } = this.room;
      const G = LAYOUT_GRID;
      const edge = (v: number): number => (Math.abs(Math.round(v / G) * G - v) < 2 ? Math.round(v / G) : Math.floor(v / G)) * G;
      const xa = 0;
      const xb = edge(Math.max(width, dining.x2));
      const ya = 0;
      const yb = edge(Math.max(height + 0.4 * UNIT, dining.y2));
      const pts: number[] = [];
      for (let x = xa; x <= xb + 0.01; x += G) pts.push(this.wx(x), 0, this.wz(ya), this.wx(x), 0, this.wz(yb));
      for (let y = ya; y <= yb + 0.01; y += G) pts.push(this.wx(xa), 0, this.wz(y), this.wx(xb), 0, this.wz(y));
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      this.grid = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x2f5f94, transparent: true, opacity: 0.8, depthWrite: false }));
      this.grid.userData.keep = true;
      this.grid.userData.noMerge = true;
      this.grid.renderOrder = 5;
      this.root.add(this.grid);
    }
    // Lưới nằm sát mặt sàn đang hiện: quán trong nhà sát nền; lề đường nằm trên lớp gạch phủ nếu có, không thì trên nền lát ô
    if (this.grid) this.grid.position.y = this.street ? (this.tileFloor?.visible ? 0.118 : 0.05) : 0.026;
    if (this.grid) this.grid.visible = on;
  }

  /** Hai tấm nền (vàng = đang chọn, đỏ / xanh = đang kéo) phủ khối xe ở chế độ sắp xếp - nằm trong khối xe nên dời / xoay theo. */
  private buildCartPads(): void {
    // Nền chọn xe vẽ chung với các món khác (updateSelPad)
  }

  /** Dời góc chất đồ theo chỗ người chơi đặt (hoặc chỗ đang kéo). */
  private updateClutter(): void {
    const { ctx } = this.game;
    const def = clutterDefaultCenter(ctx);
    const cur = clutterRectOf(ctx);
    if (!def || !cur) return;
    const mid = this.drag?.kind === 'clutter' ? { x: this.drag.x, y: this.drag.y } : { x: (cur.x1 + cur.x2) / 2, y: (cur.y1 + cur.y2) / 2 };
    const key = `${mid.x},${mid.y}`;
    if (key === this.clutterKey) return;
    this.clutterKey = key;
    this.clutterUnit.position.set(this.wx(mid.x) - this.wx(def.x), 0, this.wz(mid.y) - this.wz(def.y));
  }

  private cartKey = '';
  /** Dời / xoay khối xe theo chỗ người chơi đặt (hoặc chỗ đang kéo); mái che mưa đi theo. */
  private updateCartUnit(): void {
    const { ctx } = this.game;
    const geom = cartLocalGeom(ctx);
    const placed = cartPlaceOf(ctx);
    if (!geom || !placed) return;
    const dragging = this.drag?.kind === 'cart';
    const pl = dragging ? { x: this.drag!.x, y: this.drag!.y, rot: placed.rot } : placed;
    const key = `${pl.x},${pl.y},${pl.rot}`;
    if (key !== this.cartKey) {
      this.cartKey = key;
      const phi = (-pl.rot * Math.PI) / 4;
      const dx = this.wx(geom.def.x);
      const dz = this.wz(geom.def.y);
      const rx = dx * Math.cos(phi) + dz * Math.sin(phi);
      const rz = -dx * Math.sin(phi) + dz * Math.cos(phi);
      this.cartUnit.position.set(this.wx(pl.x) - rx, 0, this.wz(pl.y) - rz);
      this.cartUnit.rotation.y = phi;
      this.cartUnit.updateMatrix();
      const s = this.shelterBase;
      if (s && this.rainShelter) {
        const pts = [[s.x1, s.z1], [s.x2, s.z1], [s.x1, s.z2], [s.x2, s.z2]].map(([x, z]) => new THREE.Vector3(x, 0, z).applyMatrix4(this.cartUnit.matrix));
        Object.assign(this.rainShelter, { x1: Math.min(...pts.map((p) => p.x)), x2: Math.max(...pts.map((p) => p.x)), z1: Math.min(...pts.map((p) => p.z)), z2: Math.max(...pts.map((p) => p.z)) });
      }
    }
  }

  /** Hộp (toạ độ thế giới) quanh món đang kéo / đang chọn ở chế độ sắp xếp: vẽ nguyên màu giữa cảnh nhạt đi (setProto). */
  private focusBox(env: Env): [number, number, number, number] | null {
    const r0 = this.focusRect(env);
    if (!r0) return null;
    const r = gridRect(r0);
    const ox = this.root.position.x;
    const oz = this.root.position.z;
    return [(this.wx(r.x1) + this.wx(r.x2)) / 2 + ox, (this.wz(r.y1) + this.wz(r.y2)) / 2 + oz, Math.abs(this.wx(r.x2) - this.wx(r.x1)) / 2 + 0.03, Math.abs(this.wz(r.y2) - this.wz(r.y1)) / 2 + 0.03];
  }

  /** Nền chọn (vàng) / nền kéo (xanh = đặt được, đỏ = vướng) phủ trọn các ô lưới mà món đang chọn chạm tới. */
  private selPad: THREE.Mesh | null = null;
  private updateSelPad(env: Env): void {
    if (!this.selPad) {
      this.selPad = new THREE.Mesh(new THREE.BoxGeometry(1, 0.05, 1), this.selMat);
      this.selPad.userData.keep = true;
      this.selPad.userData.noMerge = true;
      this.root.add(this.selPad);
    }
    const r0 = env.editLayout ? this.focusRect(env) : null;
    this.selPad.visible = !!r0;
    if (!r0) return;
    const r = gridRect(r0);
    const d = this.drag;
    this.selPad.material = d ? this.padMat : this.selMat;
    if (d) {
      const { ctx } = this.game;
      const prop = d.kind === 'prop' ? ctx.state.restaurant.props.find((p) => p.uid === d.id) : null;
      const bad = d.kind === 'table' ? canPlaceTable(ctx, d.id, d.x, d.y) : d.kind === 'prop' ? canPlaceProp(ctx, d.id, d.x, d.y, prop?.rot ?? 0) : d.kind === 'cart' ? cartBlocker(ctx, { x: d.x, y: d.y, rot: cartPlaceOf(ctx)?.rot ?? 0 }) : d.kind === 'clutter' ? clutterBlocker(ctx, d.x, d.y) : d.kind === 'kitchen' || d.kind === 'line' ? stallBlocker(ctx, d.kind, d.x, d.y) : benchBlocker(ctx, d.x, d.y);
      this.padMat.color.setHex(bad ? 0xe2574c : 0x5fd068);
    }
    this.selPad.scale.set((r.x2 - r.x1) / UNIT, 1, (r.y2 - r.y1) / UNIT);
    this.selPad.position.set(this.wx((r.x1 + r.x2) / 2), 0.13, this.wz((r.y1 + r.y2) / 2));
  }

  private focusRect(env: Env): { x1: number; y1: number; x2: number; y2: number } | null {
    const { ctx, state, content } = this.game;
    const id = this.drag?.id ?? env.editSelected;
    if (!id) return null;
    let r: { x1: number; y1: number; x2: number; y2: number } | null = null;
    if (id === 'bench') {
      r = this.drag?.kind === 'bench' ? benchRectOf(ctx, { x: this.drag.x, y: this.drag.y }) : benchRectOf(ctx);
    } else if (id === 'kitchen' || id === 'line') {
      r = this.drag?.kind === id ? stallRectOf(ctx, id, { x: this.drag.x, y: this.drag.y }) : stallRectOf(ctx, id);
    } else if (id === 'clutter') {
      const cur = clutterRectOf(ctx);
      if (!cur) return null;
      r = this.drag?.kind === 'clutter' ? clutterRectOf(ctx, { x: this.drag.x, y: this.drag.y }) : cur;
    } else if (id === 'cart') {
      const pl = cartPlaceOf(ctx);
      if (!pl) return null;
      const at = this.drag?.kind === 'cart' ? { ...pl, x: this.drag.x, y: this.drag.y } : pl;
      const bs = cartBlocks(ctx, at);
      r = { x1: Math.min(...bs.map((b) => b.x1)), y1: Math.min(...bs.map((b) => b.y1)), x2: Math.max(...bs.map((b) => b.x2)), y2: Math.max(...bs.map((b) => b.y2)) };
    }
    const t = r ? null : tableById(ctx, id);
    if (t) r = footprint(t, this.drag?.id === id ? this.drag : tablePos(ctx, t));
    else if (!r) {
      const p = state.restaurant.props.find((q) => q.uid === id && !q.stored);
      if (p) {
        const at = this.drag?.id === id ? this.drag : p;
        r = propRect(content.props.get(p.def), at.x, at.y, p.rot);
      }
    }
    return r;
  }

  /** Chế độ sắp xếp: ẩn bồi bàn (nhân vật người chơi), nhân viên, đầu bếp, khách, thú cưng, anh shipper - quầy thu ngân giữ nguyên. */
  private hiddenByEdit = new Map<THREE.Object3D, boolean>();
  private applyEditHide(on: boolean): void {
    if (on) {
      const targets: THREE.Object3D[] = [this.waiter?.g, ...[...this.helperViews.values()].map((v) => v.g), ...[...this.actors.values()].map((a) => a.g), ...[...this.pets.values()].map((p) => p.g), ...[...this.stainViews.values()].map((v) => v.g), ...this.chefs.map((c) => c.g), ...[...this.partyFx.values()].map((p) => p.holder), ...[...this.partyFx.values()].map((p) => p.bar.group), ...[...this.complaints.values()].map((c) => c.sprite)];
      if (this.shipper) targets.push(this.shipper.person, this.shipper.bike, this.shipper.badge);
      for (const o of targets) {
        if (!o) continue;
        if (!this.hiddenByEdit.has(o)) this.hiddenByEdit.set(o, o.visible);
        o.visible = false;
      }
    } else if (this.hiddenByEdit.size) {
      for (const [o, was] of this.hiddenByEdit) o.visible = was;
      this.hiddenByEdit.clear();
    }
  }

  /** Chế độ sắp xếp: ẩn mọi bong bóng (chat, món, dù, dọn bàn...) cho đỡ rối; thoát thì trả lại. */
  private editHiddenBubbles: THREE.Object3D[] = [];
  private hideBubbles(on: boolean): void {
    if (on) {
      this.root.traverse((o) => {
        if (o.userData.isBubble && o.visible) {
          o.visible = false;
          this.editHiddenBubbles.push(o);
        }
      });
    } else if (this.editHiddenBubbles.length) {
      for (const o of this.editHiddenBubbles) o.visible = true;
      this.editHiddenBubbles = [];
    }
  }

  update(env: Env, dt: number, speed: number): void {
    this.updateInner(env, dt, speed);
    this.hideBubbles(env.editLayout);
  }

  private updateInner(env: Env, dt: number, speed: number): void {
    this.updateGrid(env.editLayout);
    this.updateCartUnit();
    this.updateClutter();
    this.updateStall();
    this.updateHands(env);
    this.updateSelPad(env);
    this.updateBench(env);
    setProto(env.editLayout ? 1 : 0, env.editLayout ? this.focusBox(env) : null);
    this.festive?.update(this.game, env.t, env.wind);
    // Chỉ đổi nền cỏ ngoài quán (chậu cây trong nhà giữ xanh)
    if (this.paintedSeason !== env.season) {
      this.paintedSeason = env.season;
      paintSeason(this.root, env.season, false);
    }
    const { state, content, ctx } = this.game;
    const { parties, orders, staff } = state.restaurant;
    this.interior(env, dt);
    this.streetAnim(env, dt);
    this.updateShipper(env);
    this.updateCouriers(env);
    {
      const ringing = this.game.state.takeout.orders.some((t) => t.status === 'calling');
      this.cashier?.update(env.t, ringing, this.game.state.takeout.orders.filter((t) => t.status === 'packed').length);
      // Nhân viên cashier: đứng trực, điện thoại reo thì vẫy tay gọi người chơi; cả đội ra chợ thì vắng mặt
      if (this.cashierStaff) {
        this.cashierStaff.visible = !this.game.state.crew.restaurantAway;
        animatePerson(this.cashierStaff, env.t + 5, { wave: ringing ? Math.max(0, Math.sin(env.t * 3)) : 0 });
      }
    }
    this.updatePolice(env);
    {
      // Bãi đất hoang: rác vơi dần theo tiến độ dọn, đội thợ làm việc, biển đổi theo trạng thái lô
      const r = state.restaurant;
      const c = r.lots?.clearing;
      this.wasteland?.update({ tier: r.tier, cleared: lotsCleared(state), clearing: c, clearMinutes: c ? content.room.tiers[c.lot]?.clear?.minutes : undefined }, env.t);
    }

    // Màu theo nội thất đang dùng
    // Đang xem trước một món ở Siêu thị (previewDecor) thì tô bằng màu món đó thay cho món đang dùng cùng loại
    // Mỗi loại một món xem trước (sàn / tường / bàn ghế cùng lúc để phối màu)
    const pick = (slot: DecorSlot) => {
      const id = this.previewDecor?.[slot];
      // Xe đẩy: nội thất lề đường (nền xi măng / gạch vỉa hè, bàn nhựa) đã nằm sẵn trong state.decor.equipped (save cũ được save.ts đưa về nội thất lề đường)
      return content.decor.get(id && content.decor.has(id) ? id : state.decor.equipped[slot]);
    };
    const colors = (slot: DecorSlot) => pick(slot).colors;
    const floor = colors('floor');
    const wall = colors('wall');
    const furn = colors('furniture');
    const { mats } = this;
    mats.floorA.color.setHex(floor.a);
    mats.floorB.color.setHex(floor.b);
    // Sàn hoa văn (gạch bông): hiện lớp gạch, ẩn sọc ván
    const floorDef = pick('floor');
    if (this.tileFloor) {
      const pattern = floorDef.pattern === 'walltile' || floorDef.pattern === 'mural' ? undefined : floorDef.pattern;
      this.tileFloor.visible = !!pattern;
      mats.floorB.visible = !pattern;
      if (pattern) (this.tileFloor.material as THREE.MeshToonMaterial).map = floorTexture(pattern, floor.a, floor.b);
    }
    mats.wall.color.setHex(wall.wall);
    mats.trim.color.setHex(wall.trim);
    // Tường ốp gạch: hiện lớp gạch (texture lặp theo kích thước từng mảng tường)
    const wp = pick('wall').pattern;
    const wallPattern = wp === 'walltile' || wp === 'mural';
    const tileKey = wallPattern ? `${wp}-${wall.wall}-${wall.trim}` : '';
    if (tileKey !== this.wallTileKey) {
      this.wallTileKey = tileKey;
      for (const m of this.wallTiles) {
        m.visible = wallPattern;
        if (!wallPattern) continue;
        const mat = m.material as THREE.MeshToonMaterial;
        const tex = (wp === 'mural' ? muralTexture(wall.wall, wall.trim) : wallTileTexture(wall.wall, wall.trim)).clone();
        if (wp === 'mural') {
          tex.repeat.set(m.userData.tileW / MURAL_W, m.userData.tileH / MURAL_H);
          tex.offset.set(m.userData.u0 / MURAL_W, m.userData.v0 / MURAL_H);
        } else tex.repeat.set(m.userData.tileW / WALL_TILE, m.userData.tileH / WALL_TILE);
        tex.needsUpdate = true;
        mat.map?.dispose();
        mat.map = tex;
        mat.needsUpdate = true;
      }
    }
    const calmed = this.calmed(); // bàn ghế là đồ vừa (art bible §3.1)
    mats.top.color.setHex(calmIf(calmed, furn.top, 'medium'));
    mats.base.color.setHex(calmIf(calmed, furn.base, 'medium'));
    mats.seat.color.setHex(calmIf(calmed, furn.seat, 'medium'));
    mats.back.color.setHex(calmIf(calmed, furn.back, 'medium'));
    tintWood(this.wood, this.jpCart ? { top: 0xc9a06a, base: 0x6e4a2c, seat: 0xb98a58 } : (furn as { top: number; base: number; seat: number })); // xe Nhật: gỗ mộc, không theo màu nhựa
    // Đổi kiểu bàn ghế (quán Việt: gỗ mộc / gỗ chân tiện / ghế bành mây): bỏ hết bàn đang dựng, dựng lại theo kiểu mới
    const style = this.woodTables || this.street || this.oakTables || this.grillTables ? (pick('furniture').style ?? '') : '';
    if (style !== this.furnStyle) {
      this.furnStyle = style;
      for (const view of this.tables.values()) this.root.remove(view.g);
      this.tables.clear();
    }

    // Bàn: dựng bàn mới có, đặt đúng vị trí hiện tại (hoặc vị trí đang kéo)
    const tablesNow = activeTables(ctx);
    for (const t of tablesNow) {
      let view = this.tables.get(t.id);
      if (!view) this.tables.set(t.id, (view = this.buildTable(t)));
      const dragging = this.drag?.kind === 'table' && this.drag.id === t.id;
      const at = dragging ? this.drag! : tablePos(ctx, t);
      view.g.position.set(this.wx(at.x), dragging ? 0.25 : 0, this.wz(at.y));
      view.g.rotation.y = t.rotated ? -Math.PI / 2 : 0;
      view.pad.visible = false; // nền chọn vẽ chung theo ô lưới (updateSelPad)
      view.hand.visible = env.editLayout && !t.fixed && !dragging;
      view.hand.position.y = 1.75 + Math.sin(env.t * 3 + view.g.position.x) * 0.08;
    }
    // Bàn mua thêm đã bán: bỏ khỏi cảnh
    for (const [id, view] of this.tables) {
      if (tablesNow.some((t) => t.id === id)) continue;
      this.root.remove(view.g);
      this.tables.delete(id);
    }
    this.updateProps(env);
    this.updatePets(env, dt);
    this.updateNameSign(env);
    this.updateFrontSign();
    this.updateEquipment(env);
    this.updateDirty(env);
    this.updateStains(env);
    this.umbrellas ??= new UmbrellaView(this.root, this.game, (x) => this.wx(x), (y) => this.wz(y), () => this.waiter?.g ?? null);
    this.umbrellas.update(env, Math.max(0, dt));

    // Ánh sáng trong nhà
    for (const lamp of this.lamps) lamp.intensity = this.street ? env.night * 0.2 : 0.25 + env.night * 1.5;
    if (this.stallLights) {
      this.stallLights.kitchen.intensity = env.night * (this.lampPost ? 12 : 9);
      this.stallLights.line.intensity = env.night * 5;
    }
    if (this.lampPost) this.lampPost.bulb.emissiveIntensity = 0.1 + env.night * 1.6;
    if (this.cartInnerLight) this.cartInnerLight.intensity = env.night * 3.2;
    this.wallLamps(env.night);
    this.neighborhood(env.night);
    this.bulbMat.emissiveIntensity = 0.3 + env.night * 1.4;
    this.windowMat.opacity = 0.18 + env.day * 0.15;

    // Đầu bếp (giờ nghỉ ra chợ thì vắng mặt; kiệt sức thì nằm ra sàn)
    const chefsAway = !!state.crew.restaurantAway;
    staff.forEach((s, i) => {
      const chef = this.chefs[i];
      if (!chef) return;
      chef.g.visible = !chefsAway;
      faintPose(chef.g, s.fainted, dt);
      updateHunger(chef.g, this.hungry(s.id) && !s.fainted && !chefsAway, env.t, i, 2.8);
      if (s.fainted) {
        chef.icon.visible = chef.bar.group.visible = false;
        return;
      }
      const order = orders.find((o) => o.id === s.orderId);
      chef.icon.visible = chef.bar.group.visible = !!order;
      chef.g.position.y = order ? Math.abs(Math.sin(env.t * 9 + i)) * 0.03 : 0;
      chef.g.rotation.y = chef.yaw + (order ? Math.sin(env.t * 2 + i) * 0.15 : 0);
      // Đang nấu thì đảo chảo; rảnh thì thỉnh thoảng vẫy tay chào khách
      const idleWave = Math.max(0, Math.min(1, (Math.sin(env.t * 0.4 + i * 2.5) - 0.88) * 9));
      animatePerson(chef.g, env.t, { cook: order ? 1 : 0, wave: order ? 0 : idleWave });
      tossWok(chef.wok, chef.g, env.t + i * 0.7, !!order);
      chef.talk.update(env.t, !!order);
      if (!order) return;
      // Khói bếp bốc lên từ chảo khi đang nấu
      if ((chef.smoke -= dt) <= 0) {
        chef.smoke = 0.35 + Math.random() * 0.2;
        const puff = chef.puff ? new THREE.Vector3(chef.puff[0] + (Math.random() - 0.5) * 0.3, 1.5, chef.puff[1] + (Math.random() - 0.5) * 0.3) : new THREE.Vector3(chef.g.position.x + (Math.random() - 0.5) * 0.4, 1.5, this.street ? chef.g.position.z + 1.0 : this.backZ + 0.6);
        this.fx.burst('☁️', puff, { count: 1, up: 0.5, spread: 0.12, gravity: -0.6, life: 1.5, size: 0.32 });
      }
      const recipe = content.recipes.get(order.recipeId);
      if (chef.iconFor !== recipe.icon) {
        chef.g.remove(chef.icon);
        chef.icon = emojiSprite(recipe.icon, 0.5);
        chef.icon.position.set(0, 2.3, 0);
        chef.g.add(chef.icon);
        chef.iconFor = recipe.icon;
      }
      chef.bar.set(order.progress / recipe.cookTime);
    });

    // Khách: đặt mục tiêu vị trí
    const seen = new Set<string>();
    const seenParties = new Set<number>();
    let queueX = 1.4;
    let waitIdx = 0;
    let standIdx = 0;
    // Trước cửa: nhóm mới tới bằng xe thì xe chạy vào bãi trước, khách xuống xe rồi mới đi vào
    const present = new Set([...this.actors.keys()].map((k) => Number(k.split(':')[0])));
    this.curb.update(env.t, dt * Math.max(1, speed), env.night, parties, present, this.firstFrame);
    for (const party of parties) {
      seenParties.add(party.id);
      if (!this.firstFrame && this.curb.holding(party.id)) continue;
      const table = party.tableId ? tableById(ctx, party.tableId) : null;
      const spots = table ? seatSpots(table, tablePos(ctx, table)) : null;
      const take = !!party.takeaway;
      let cx = 0;
      let cz = 0;
      for (let i = 0; i < party.size; i++) {
        const key = `${party.id}:${i}`;
        seen.add(key);
        const spot = spots?.[party.seats[i]];
        const wait = !spot && waitIdx < this.waitSeats.length ? this.waitSeats[waitIdx++] : null;
        const stand = !spot && !wait && this.waitStand.length ? this.waitStand[standIdx++ % this.waitStand.length] : null;
        const tx = spot ? this.wx(spot.x) : wait ? wait.x : stand ? stand.x : this.waitSeats.length ? this.waitSeats[0].x + (waitIdx++ - this.waitSeats.length) * 0.55 : queueX + i * 0.55;
        const tz = spot ? this.wz(spot.y) : wait ? wait.z : stand ? stand.z : this.waitSeats.length ? this.waitSeats[0].z - 0.75 : this.queueZ;
        let actor = this.actors.get(key);
        if (!actor) {
          const regular = i === 0 && party.regular ? content.regulars.get(party.regular) : null;
          // Khách vãng lai: dáng người (trẻ em đi cùng gia đình, người già, mập gầy) + kiểu tóc cố định theo nhóm và vị trí
          const walkIn = randomShape(party.id * 10 + i, i, LOOKS[party.looks[i] % LOOKS.length]);
          const g = regular ? makeRegular(regular.style) : makePerson(walkIn.look!, 'none', walkIn.shape);
          g.userData.pick = { type: 'party', id: String(party.id) } satisfies Pick;
          // Khách đi bộ dọc vỉa hè tới, hoặc bước xuống từ xe vừa đậu; đi qua cửa rồi mới vào chỗ
          const [sx, sz] = this.firstFrame ? [tx, tz] : this.curb.spawnOf(party.id);
          g.position.set(sx + (this.firstFrame ? 0 : (i % 3) * 0.3 - 0.3), 0, sz);
          this.root.add(g);
          this.actors.set(key, (actor = { g, tx, tz, face: 0, restY: 0, leaving: false, via: this.firstFrame || take ? [] : this.curb.entryVia(party.id), seated: false, eating: false, atOut: this.firstFrame, takeaway: take }));
          if (regular) actor.regular = this.decorateRegular(g, regular.name, heartsOf(ctx, regular.id), env.t);
          if (party.vip && i === 0) this.decorateVip(g);
        }
        if (actor.regular) this.updateRegularTag(actor, env);
        actor.seated = (!!spot && !take) || !!wait;
        actor.eating = party.phase === 'eating' && !take;
        // Mua mang về xong: túi đồ (hộp trong bịch nilon) cầm lủng lẳng trên tay phải khi rời đi
        if (take && party.phase === 'eating' && !actor.bag) {
          const bag = makeTakeawayBag();
          bag.position.set(0.02, -0.66, 0.06);
          (actor.g.userData.rig.armR as THREE.Object3D).add(bag);
          actor.bag = bag;
        }
        if (actor.tx !== tx || actor.tz !== tz) actor.atOut = false;
        actor.tx = tx;
        actor.tz = tz;
        // Chỗ đứng sau ghế: lùi 34 đơn vị khỏi bàn theo hướng ghế → đĩa (ngoài vùng bàn kèm ghế, để đi vòng không xuyên bàn mình)
        if (spot && !take) {
          const ox = spot.x - spot.dishX;
          const oy = spot.y - spot.dishY;
          const n = Math.hypot(ox, oy) || 1;
          actor.out = [this.wx(spot.x + (ox / n) * 34), this.wz(spot.y + (oy / n) * 34)];
        } else actor.out = null;
        actor.face = take ? Math.PI - ((cartPlaceOf(ctx)?.rot ?? 0) * Math.PI) / 4 : spot ? Math.atan2(this.wx(spot.dishX) - tx, this.wz(spot.dishY) - tz) : wait?.face ?? stand?.face ?? Math.PI;
        // Bàn bệt quán Nhật: khách ngồi đôn sát đất (hạ người xuống, chân khuất dưới sàn / gầm bàn)
      const low = this.furnStyle === 'zataku_jp' ? -0.21 : 0.14;
      actor.restY = spot && !take ? (table!.shared || table!.bar ? 0.4 : low) : wait ? low : 0;
        cx += tx / party.size;
        cz += tz / party.size;
      }
      if (!spots) queueX += party.size * 0.55 + 0.35;

      // Bong bóng chat (việc người chơi cần làm / tâm trạng / món đã gọi) + thanh kiên nhẫn
      let fx = this.partyFx.get(party.id);
      if (!fx) {
        const holder = group(this.root);
        holder.userData.pick = { type: 'party', id: String(party.id) } satisfies Pick;
        fx = { bar: new Bar3D(0.9), main: null, mainKey: '', dishes: null, dishesKey: '', holder };
        this.root.add(fx.bar.group);
        this.partyFx.set(party.id, fx);
      }
      // Cả nhóm đã tới ghế (không còn đi trên đường vào quán)
      let arrived = !!spots;
      for (let i = 0; i < party.size && arrived; i++) {
        const a = this.actors.get(`${party.id}:${i}`);
        arrived = !!a && !a.via.length && Math.hypot(a.g.position.x - a.tx, a.g.position.z - a.tz) < 0.15;
      }
      this.updateBubbles(fx, party, env, arrived);
      fx.holder.position.set(cx, 1.75, cz);
      const patience = party.patience / party.patienceMax;
      fx.bar.group.position.set(cx, 1.62, cz);
      fx.bar.group.visible =
        party.phase === 'queue' || ((party.phase === 'seated' ? arrived : party.phase === 'readyToOrder') && !party.called) || (party.phase === 'waitingFood' && patience < 0.35);
      fx.bar.set(patience, true);

      // Đĩa thức ăn
      if (table && spots && !take) {
        party.orderIds.forEach((id, i) => {
          const order = orders.find((o) => o.id === id);
          const spot = spots[party.seats[i]];
          if (!order || !spot) return;
          let dish = this.dishes.get(id);
          if (!dish) {
            const g = group(this.root, { p: [this.wx(spot.dishX), (table.shared || table.bar ? COUNTER_TOP : this.tableTop) + 0.02, this.wz(spot.dishY)] });
            mesh(g, G.cyl(0.2, 0.14, 0.04, 14), 0xffffff);
            const sprite = emojiSprite(content.recipes.get(order.recipeId).icon, 0.42);
            sprite.position.y = 0.26;
            g.add(sprite);
            // Món có model 3D thì bày lên đĩa khi ra món; emoji chỉ còn làm bong bóng "đang chờ món"
            const food = makeDish(order.recipeId);
            if (food) {
              food.position.y = 0.02;
              food.visible = false;
              g.add(food);
            }
            this.dishes.set(id, (dish = { g, sprite, food, servedAt: -1 }));
          }
          const served = order.status === 'served';
          if (served && dish.servedAt < 0) dish.servedAt = env.t;
          dish.g.visible = served;
          dish.g.position.set(this.wx(spot.dishX), (table.shared || table.bar ? COUNTER_TOP : this.tableTop) + 0.02, this.wz(spot.dishY));
          dish.sprite.position.y = 0.24;
          // Món vừa ra: đĩa nảy lên rồi đáp xuống, đĩa dẹt-giãn một nhịp
          const since = served ? env.t - dish.servedAt : 99;
          const pop = served && since < 0.5 ? easeOutBack(since / 0.4, 3) : 1;
          dish.sprite.scale.setScalar(0.42 * pop);
          if (dish.food) {
            dish.food.visible = served;
            dish.sprite.visible = !served;
            dish.food.scale.setScalar(1.1 * Math.max(0.001, pop));
          }
          const squash = wobble(since, 0.4);
          dish.g.scale.set(1 + 0.15 * squash, 1 - 0.3 * squash, 1 + 0.15 * squash);
        });
      }
    }
    this.checkFairness(env);
    this.firstFrame = false;

    // Dọn những thứ không còn trong state
    for (const [id, dish] of this.dishes) {
      if (orders.some((o) => o.id === id)) continue;
      this.root.remove(dish.g);
      this.dishes.delete(id);
    }
    for (const [id, fx] of this.partyFx) {
      if (seenParties.has(id)) continue;
      this.root.remove(fx.bar.group, fx.holder);
      this.partyFx.delete(id);
    }

    this.updatePass(env);
    this.updateWaiter(env, dt);

    // Di chuyển khách
    // dt có thể âm ở khung hình đầu (tua ?ff= lâu hơn mốc rAF): kẹp về 0 để không chia 0/0 ra NaN
    const step = WALK_SPEED * Math.max(0, dt) * Math.max(1, speed);
    const walkers: [typeof this.actors extends Map<string, infer A> ? A : never, number, number][] = [];
    for (const [key, actor] of this.actors) {
      if (!seen.has(key)) actor.leaving = true;
      if (actor.leaving && !actor.exitSet) {
        // Ra về: ra cửa, rồi tới xe của nhóm (bãi giữ xe) hoặc đi bộ dọc vỉa hè. Khách mua mang về đứng ngay trước xe: đi thẳng tới chỗ xe (như lúc tới), không vòng ra lối đi giữa các hàng xe - trước đây họ chạy ra tận mép trái rồi quay ngược lại
        actor.exitSet = true;
        const out = this.curb.exitOf(Number(key.split(':')[0]));
        actor.via = actor.takeaway ? [] : [...(actor.out && actor.atOut ? [actor.out] : []), this.door, ...out.slice(0, -1)];
        [actor.tx, actor.tz] = out[out.length - 1];
      }
      const pos = actor.g.position;
      // Vào chỗ: tới chỗ đứng sau ghế trước, rồi mới bước vào ghế
      const toOut = !actor.via.length && !actor.leaving && !!actor.out && !actor.atOut;
      const [gx, gz] = actor.via.length ? actor.via[0] : toOut ? actor.out! : [actor.tx, actor.tz];
      const dist = Math.hypot(gx - pos.x, gz - pos.z);
      // Trong quán: đi vòng qua bàn ghế, khách đang ngồi, đồ trang trí, khối bếp (như nhân viên)
      const [sx, sz] = this.pathStep(actor, pos.x, pos.z, gx, gz, env.t);
      const dx = sx - pos.x;
      const dz = sz - pos.z;
      const sdist = Math.max(1e-6, Math.hypot(dx, dz));
      if (dist <= Math.max(step, 1e-6) && actor.via.length) {
        pos.set(gx, 0, gz);
        actor.via.shift();
      } else if (dist <= Math.max(step, 1e-6) && toOut) {
        pos.set(gx, 0, gz);
        actor.atOut = true;
      } else if (dist <= Math.max(step, 1e-6)) {
        if (actor.leaving) {
          this.root.remove(actor.g);
          this.actors.delete(key);
          continue;
        }
        pos.set(actor.tx, actor.restY, actor.tz);
        actor.g.rotation.y = actor.face;
        const sit = actor.seated && !actor.leaving;
        animatePerson(actor.g, env.t, { sit, eat: sit && actor.eating });
      } else {
        pos.x += (dx / sdist) * Math.min(step, sdist);
        pos.z += (dz / sdist) * Math.min(step, sdist);
        pos.y = Math.abs(Math.sin(env.t * 11 + pos.x)) * 0.07;
        actor.g.rotation.y = Math.atan2(dx, dz);
        animatePerson(actor.g, env.t, { walk: 1 });
        walkers.push([actor, dx / sdist, dz / sdist]);
      }
    }
    // Khách đang đi tránh nhau: không đi dính / xuyên qua người đang đứng hoặc đi ngược chiều (đẩy nhẹ sang bên)
    for (const [a, hx, hz] of walkers) {
      for (const b of this.actors.values()) {
        if (a === b || a.g.position.y > 0.5) continue;
        const ddx = a.g.position.x - b.g.position.x;
        const ddz = a.g.position.z - b.g.position.z;
        const d = Math.hypot(ddx, ddz);
        if (d >= PERSON_GAP || d < 1e-4) continue;
        // Đối đầu thì lách sang bên phải mình; còn lại thì giãn ra theo hướng từ người kia
        const side = ddx * hx + ddz * hz < 0 ? 1 : 0.4;
        const push = Math.min(PERSON_GAP - d, step * 0.8) * side;
        a.g.position.x += (ddx / d) * push + -hz * push * 0.6;
        a.g.position.z += (ddz / d) * push + hx * push * 0.6;
      }
    }

    this.fx.update(dt);
    this.updateParty(env.t);
    this.updateCrewWalk(dt, env.t);

    // Chữ nổi
    for (const f of this.floats) {
      f.life -= dt;
      f.sprite.position.y += dt * 0.7;
      f.sprite.material.opacity = Math.max(0, Math.min(1, f.life));
      if (f.life <= 0) {
        this.root.remove(f.sprite);
        f.sprite.material.dispose();
      }
    }
    this.floats = this.floats.filter((f) => f.life > 0);
    this.applyEditHide(env.editHide);
  }
}

/** Kiệt sức: nằm nghiêng ra sàn (mượt dần); tỉnh lại thì đứng dậy. */
function faintPose(g: THREE.Object3D, fainted: boolean, dt: number): void {
  g.rotation.z += ((fainted ? Math.PI / 2 : 0) - g.rotation.z) * Math.min(1, dt * 6);
  if (fainted) g.position.y = 0.2;
}

/** Chảo cầm tay của đầu bếp (chỉ hiện lúc đang nấu) + mấy miếng đồ ăn nảy trong chảo. */
interface Wok {
  g: THREE.Group;
  bits: THREE.Object3D[];
}

/** Câu nói lúc đang nấu (bật lâu lâu trên đầu đầu bếp, rảnh tay thì im). */
const CHEF_LINES = ['Xèo xèo… thơm chưa!', 'Lửa lớn lên nào!', 'Món ra liền đây!', 'Nêm thêm chút nữa…', 'Nóng hổi đây!', 'Xóc chảo nè!'];

/** Gắn chảo vào tay phải đầu bếp + bộ lời thoại. */
function chefKit(g: THREE.Group, i: number): { wok: Wok; talk: Chatter } {
  const hand = g.userData.rig.armR as THREE.Object3D;
  const w = group(hand, { p: [0, -0.3, 0] });
  mesh(w, G.box(0.035, 0.03, 0.2), 0x3a2a1e, { p: [0, 0, 0.08] }); // cán chảo
  const pan = group(w, { p: [0, 0, 0.3] });
  mesh(pan, G.cyl(0.17, 0.09, 0.07, 14), 0x2a2d35, { p: [0, 0.03, 0] });
  mesh(pan, G.cyl(0.15, 0.15, 0.01, 14), 0x3b3f46, { p: [0, 0.065, 0], cast: false });
  const bits = [0x7cc35c, 0xe5463c, 0xf2c14e, 0xb5674a].map((c, k) => mesh(pan, G.box(0.05, 0.03, 0.04), c, { p: [Math.cos(k * 1.6) * 0.06, 0.09, Math.sin(k * 1.6) * 0.06], cast: false }));
  w.visible = false;
  return { wok: { g: w, bits }, talk: new Chatter(g, CHEF_LINES, 2.55, 50 + i, 0.17) };
}

/**
 * Xóc chảo: chảo giữ thăng bằng (bù góc tay đang đảo), hất lên theo nhịp, đồ ăn bay lên rồi rơi lại vào chảo.
 * Gọi sau animatePerson (đọc góc tay vừa đặt).
 */
function tossWok(w: Wok, chef: THREE.Group, t: number, cooking: boolean): void {
  w.g.visible = cooking;
  if (!cooking) return;
  const arm = chef.userData.rig.armR as THREE.Object3D;
  const flick = Math.max(0, Math.sin(t * 7));
  w.g.rotation.x = -arm.rotation.x - flick * 0.35; // bù góc tay cho chảo nằm ngang, mép trước hất lên
  w.bits.forEach((b, k) => {
    const up = Math.max(0, Math.sin(t * 7 - 0.6 - k * 0.25));
    b.position.y = 0.09 + up * up * 0.22;
    b.rotation.set(up * 3 + k, up * 2, 0);
  });
}

/** Câu than phiền khi bàn vào sau được phục vụ trước (checkFairness). */
const COMPLAIN = {
  menu: ['Ủa, bàn tui vô trước mà chưa có menu nữa!', 'Ê, tới trước mà sao chưa đưa menu?', 'Bàn kia mới vô mà có menu rồi kìa!'],
  order: ['Chời, chọn xong nãy giờ mà chưa ai ghi món!', 'Bàn tui gọi trước mà, ghi giùm cái!', 'Sao ghi món bàn kia trước vậy ta?'],
  mess: ['Quán gì mà dơ quá vậy!', 'Bàn ghế bẩn quá trời luôn…', 'Sàn nhà dơ vậy ai dám ngồi ăn!', 'Ôi, dơ quá, mất hết ngon!'],
  food: ['Chời ơi người ta vô trước mà sao giờ chưa có đồ ăn nữa!', 'Ủa, bàn sau có món trước luôn hả?', 'Tui gọi trước mà, đói quá trời!'],
} as const;

/**
 * Rèm cửa sổ (phía trong, +z cục bộ): thanh treo đồng có núm hai đầu, diềm rèm viền lượn sóng, mỗi bên một tấm rèm
 * xếp nếp (các dải đậm nhạt so le) buộc dây vàng ngang lưng, gấu rèm sẫm màu.
 */
/**
 * Cửa sổ khung gỗ nhiều ô kính nhỏ (quán Nhật / Hàn, kiểu quán gỗ ấm): nẹp gỗ sẫm chia 4 cột × 3 hàng ô kính,
 * bậu cửa gỗ phía trong. Khung ngoài + kính do buildWindow dựng sẵn.
 */
function buildGridPanes(g: THREE.Object3D): void {
  const wood = 0x5a3a22;
  for (const x of [-0.6, 0.6]) mesh(g, G.box(0.05, 2, 0.12), wood, { p: [x, 0, 0], cast: false });
  for (const y of [-0.33, 0.33]) mesh(g, G.box(2.4, 0.05, 0.12), wood, { p: [0, y, 0], cast: false });
  mesh(g, G.box(2.7, 0.08, 0.3), 0x7a4d2a, { p: [0, -1.06, 0.12] }); // bậu cửa
}

function buildCurtains(g: THREE.Object3D): void {
  const cloth = [0xe9806a, 0xd8705b];
  const brass = 0xd4a537;
  mesh(g, G.cyl(0.025, 0.025, 2.95, 8), brass, { p: [0, 1.13, 0.27], r: [0, 0, Math.PI / 2], cast: false });
  for (const sx of [-1, 1]) mesh(g, G.sphere(0.055, 10, 8), brass, { p: [sx * 1.5, 1.13, 0.27], cast: false });
  // Diềm rèm: dải vải ngang + mép dưới lượn sóng
  mesh(g, G.box(2.8, 0.24, 0.05), cloth[0], { p: [0, 1.0, 0.3], cast: false });
  for (let i = 0; i < 14; i++) mesh(g, G.sphere(0.1, 10, 6), cloth[i % 2], { p: [-1.3 + i * 0.2, 0.88, 0.3], s: [1, 0.55, 0.3], cast: false });
  for (const side of [-1, 1]) {
    // 4 nếp rèm, so le trước sau, mép ngoài sát khung cửa
    for (let k = 0; k < 4; k++) {
      const px = side * (1.25 - k * 0.12);
      mesh(g, G.box(0.13, 1.85, 0.04), cloth[k % 2], { p: [px, -0.02, 0.24 + (k % 2) * 0.04], cast: false });
      mesh(g, G.box(0.13, 0.12, 0.05), 0xb9563f, { p: [px, -0.9, 0.24 + (k % 2) * 0.04], cast: false }); // gấu rèm
    }
    // Dây buộc rèm
    mesh(g, G.box(0.56, 0.07, 0.1), 0xf2c94c, { p: [side * 1.07, -0.25, 0.27], cast: false });
    mesh(g, G.sphere(0.05, 8, 6), 0xf2c94c, { p: [side * 0.8, -0.3, 0.3], cast: false });
  }
}

/** Song sắt cửa sổ quán Việt (phía trong kính): thanh dọc + 2 thanh ngang, giữa các thanh là ô quả trám. */
function buildWindowBars(g: THREE.Object3D): void {
  const iron = 0x3b4a3a;
  const z = 0.09;
  for (let i = 0; i < 9; i++) mesh(g, G.box(0.03, 1.9, 0.03), iron, { p: [-1.0 + i * 0.25, 0, z], cast: false });
  for (const y of [-0.62, 0.62]) mesh(g, G.box(2.2, 0.03, 0.03), iron, { p: [0, y, z], cast: false });
  // Ô quả trám giữa hai thanh dọc (4 thanh mảnh xoay 45°), xen kẽ trên / dưới cho giống hoa sắt
  for (let i = 0; i < 8; i++) {
    const cx = -0.875 + i * 0.25;
    const cy = i % 2 ? 0.25 : -0.25;
    for (const [dx, dy, r] of [[-0.06, 0.06, Math.PI / 4], [0.06, 0.06, -Math.PI / 4], [-0.06, -0.06, -Math.PI / 4], [0.06, -0.06, Math.PI / 4]] as const)
      mesh(g, G.box(0.17, 0.022, 0.022), iron, { p: [cx + dx, cy + dy, z], r: [0, 0, r], cast: false });
  }
}

/**
 * Cánh cửa gỗ chớp lật xanh lá (phía trong, +z cục bộ) đang mở: mỗi bên 2 cánh hẹp gấp kiểu xếp, cánh trong mở chếch vào
 * phòng, cánh ngoài gập ngược về sát tường - gọn để hai cửa sổ cạnh nhau trên cùng một tường không đụng cánh nhau.
 */
function buildShutters(g: THREE.Object3D): void {
  const W = 0.5;
  const H = 1.9;
  for (const sx of [-1, 1]) {
    const open = 1.05;
    // Cánh trong: bản lề ở mép khung; cánh ngoài: bản lề ở mép xa của cánh trong, gập ngược lại
    const p1 = group(g, { p: [sx * 1.27, 0, 0.2], r: [0, sx > 0 ? -open : Math.PI + open, 0] });
    shutterLeaf(p1, W, H);
    const p2 = group(p1, { p: [W, 0, 0], r: [0, sx > 0 ? 2 * open : -2 * open, 0] });
    shutterLeaf(p2, W, H);
  }
}

/** Một cánh chớp: khung (2 trụ + 3 thanh ngang) và các nan lật nghiêng; trải theo +x từ 0 tới w, giữa theo y. */
function shutterLeaf(p: THREE.Object3D, w: number, h: number): void {
  const green = 0x5f9a5a;
  const frame = 0x4a7f48;
  for (const x of [0.03, w - 0.03]) mesh(p, G.box(0.06, h, 0.05), frame, { p: [x, 0, 0] });
  for (const y of [-h / 2 + 0.04, 0, h / 2 - 0.04]) mesh(p, G.box(w, 0.08, 0.05), frame, { p: [w / 2, y, 0] });
  for (const [y0, y1] of [[-h / 2 + 0.1, -0.06], [0.06, h / 2 - 0.1]]) {
    for (let y = y0; y <= y1; y += 0.075) mesh(p, G.box(w - 0.1, 0.014, 0.065), green, { p: [w / 2, y, 0], r: [-0.55, 0, 0] });
  }
}

/**
 * Mái ngói kiểu Việt che trên cửa sổ (phía ngoài, -z cục bộ): ván gỗ đỡ, hàng ngói ống đỏ gạch chạy xuôi mái
 * (đậm nhạt xen kẽ như ngói âm dương), đầu ngói tròn ở mép, bờ nóc áp tường, hai con sơn gỗ đỡ bên dưới.
 */
function buildTileAwning(g: THREE.Object3D): void {
  const L = 0.95; // chiều dài mái (từ tường ra)
  const W = 3.1;
  const slope = group(g, { p: [0, 1.42, -0.2], r: [-0.5, 0, 0] });
  mesh(slope, G.box(W, 0.04, L), 0x7a4a2a, { p: [0, -0.02, -L / 2] }); // ván đỡ
  const n = 17;
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + 0.09 + (i * (W - 0.18)) / (n - 1);
    const up = i % 2 === 0; // ngói ngửa / ngói úp xen kẽ
    mesh(slope, G.cyl(0.085, 0.085, L, 8), up ? 0xc4623f : 0xb35436, { p: [x, up ? 0.04 : 0.07, -L / 2], r: [Math.PI / 2, 0, 0], s: [1, 1, up ? 0.55 : 0.75] });
    mesh(slope, G.cyl(0.095, 0.095, 0.05, 8), 0xd9825a, { p: [x, up ? 0.04 : 0.07, -L - 0.01], r: [Math.PI / 2, 0, 0], s: [1, 1, up ? 0.55 : 0.75] }); // đầu ngói
  }
  // Bờ nóc áp tường + diềm gỗ ở mép mái
  mesh(slope, G.box(W + 0.1, 0.14, 0.16), 0x9e4a30, { p: [0, 0.08, -0.04] });
  mesh(slope, G.box(W, 0.06, 0.05), 0x6b3f22, { p: [0, -0.05, -L + 0.02] });
  // Hai con sơn gỗ đỡ mái
  for (const sx of [-1, 1]) mesh(g, G.box(0.08, 0.08, 0.78), 0x6b3f22, { p: [sx * (W / 2 - 0.25), 1.05, -0.5], r: [0.45, 0, 0] });
}


/**
 * Mành tre / mành hạt treo ở ô cửa (quán Việt, thay cánh cửa WC / kho): lòng cửa tối phía sau, thanh gỗ ngang trên,
 * các dây dọc sát nhau ghép từ đốt tre ngắn hai tông xen kẽ (đậm / nhạt), đầu dưới so le chút cho tự nhiên.
 * `tones` = [màu đậm, màu nhạt]. Gốc ở chân cửa, mặt nhìn về +z.
 */
function beadCurtain(d: THREE.Object3D, tones: [number, number]): void {
  const rnd = seeded(tones[0] % 9973);
  mesh(d, G.box(0.95, 2.2, 0.04), 0x2a211a, { p: [0, 1.1, 0.01], cast: false }); // lòng cửa tối
  mesh(d, G.box(1.0, 0.07, 0.07), 0x6b4a2f, { p: [0, 2.17, 0.08] }); // thanh treo
  const strands = 26;
  for (let i = 0; i < strands; i++) {
    const x = -0.45 + (i * 0.9) / (strands - 1);
    const bottom = 0.06 + rnd() * 0.05;
    let y = 2.13;
    let k = i % 2;
    while (y > bottom) {
      const len = Math.min(y - bottom, 0.16 + rnd() * 0.12);
      mesh(d, G.cyl(0.013, 0.013, len - 0.012, 5), tones[k++ % 2], { p: [x, y - len / 2, 0.08], cast: false });
      y -= len;
    }
  }
}

/** Độ cao tâm tranh treo tường (m). */
const ART_Y = 2.2;
