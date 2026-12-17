import * as THREE from 'three';
import type { StallDef } from '../../../data';
import type { Game } from '../../../sim/game';
import { priceOf, shopRank, stallItems } from '../../../sim/systems/market';
import { signText } from '../cuisine';
import { makeIngredient } from '../ingredients';
import { Chatter } from '../chatter';
import { adultShape, animatePerson, FARMER_SHAPE, LOOKS, makePerson, randomShape } from '../models';
import type { Area, Env, Pick } from '../stage';
import { OwnerWalker } from '../owner';
import { mergeStatic } from '../merge';
import { makeCook, makeHelperPerson, makeWaiter } from '../people';
import { isManager } from '../../../sim/systems/helpers';
import { countryOf } from '../../../sim/helpers';
import { stallSignName } from '../stallnames';
import { blinkLeds, emojiSprite, G, group, toon, ledFrame, mesh, paintSeason, type V3 } from '../toon';

/**
 * KHU BÊN TRONG QUẦY CHỢ (bấm sạp ở chợ thì camera "đi vào" đây, giống nhà kính ở nông trại).
 *  - Sạp hải sản (`StallDef.interior: 'tanks'`): bể nước xếp chữ U, hải sản bơi trong bể (bấm bể → mua); giữa sạp người bán + cân;
 *    ốc, sò (`StallDef.baskets`) bày trong rổ quanh người bán và cái cân (bấm rổ → mua); xô nước.
 *  - Sạp thịt (`'butcher'`): bàn inox dài; nửa trái có giá treo các tảng thịt (bấm tảng thịt → mua), nửa phải thớt to + cân thịt.
 *  - Sạp nguyên liệu: quầy gỗ bày các khay hàng, mỗi khay một nguyên liệu với biển giá hôm nay; bấm khay → Pick 'goods'
 *    (app.ts mở bảng mua nhỏ). Người bán đứng sau quầy.
 *  - Tiệm 25caaaaa: phòng hồng, quầy pha chế có biển logo, bảng menu (bảng chân đứng gần cửa; bấm → Pick 'menuboard', mở bảng gọi món
 *    cho cả đội), bàn ghế nhỏ - người trong đội gọi món ở tiệm thì ngồi ăn ở đây.
 * Dựng lại khi đổi sạp (show) hoặc sang ngày mới (giá đổi).
 */

/** Độ cao gốc người ngồi ghế đẩu (mặt ghế 0.45; hông người cao hơn gốc 0.3) - đặt 0.45 thì người lơ lửng trên ghế. */
const SIT_Y = 0.16;

/** Nước trong bể / xô (trong suốt, không ghi độ sâu để hải sản bên trong vẫn hiện). */
const WATER = new THREE.MeshBasicMaterial({ color: 0x7fd3f0, transparent: true, opacity: 0.32, depthWrite: false });

/** Màu quầy theo thứ tự sạp (khớp màu mái bạt ngoài chợ). */
const STALL_COLORS = [0xe2574c, 0x5fae57, 0x4a9bd8, 0xf2a23a, 0x9a6bd1];

/** Biển logo Tiệm 25caaaaa (ảnh trong public/shop, đã cắt bỏ số điện thoại). Tải một lần, dùng chung cho cả chợ và trong tiệm. */
let logoTex: THREE.Texture | null = null;
export function snackLogo(): THREE.Texture {
  if (!logoTex) {
    logoTex = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}shop/tiem-25caaaaa.jpg`);
    logoTex.colorSpace = THREE.SRGBColorSpace;
  }
  return logoTex;
}

/** Tấm biển logo (khung gỗ hồng + ảnh), rộng w mét. */
export function logoBoard(parent: THREE.Object3D, p: V3, w: number): THREE.Group {
  const g = group(parent, { p });
  const h = w * (293 / 320);
  mesh(g, G.box(w + 0.16, h + 0.16, 0.08), 0xf28fb0);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: snackLogo(), toneMapped: false }));
  face.position.z = 0.045;
  g.add(face);
  return g;
}

/** Hải sản có vỏ: trong bể nằm dưới đáy bò chậm thay vì bơi. */
const SHELLS = new Set(['oc_huong', 'oc_bu', 'oc_mong_tay', 'so_diep', 'ngheu', 'hau']);

/** Model con vật sống trong bể: giống model nguyên liệu; cá hồi (bán dạng phi lê) thì bơi bằng dáng cá, thân hồng cam. */
function tankModel(id: string): THREE.Group | null {
  if (id !== 'salmon') return makeIngredient(id);
  const f = makeIngredient('fish');
  f?.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const c = (m.material as THREE.MeshToonMaterial).color?.getHex();
    if (c === 0x9fb5c2) m.material = toon(0xe8957a, {});
    else if (c === 0x7f95a2) m.material = toon(0xc9705a, {});
  });
  return f;
}

/** Số khay tối đa trên quầy trước (2 hàng × 5): nhiều hơn thì bày lên kệ sau, quầy không cao quá che người bán. */
const FRONT_MAX = 10;

/**
 * Một món hàng bày trên khay / rổ trong quầy: model nguyên liệu (ingredients.ts) nếu có, không thì biểu tượng.
 * `size` = cỡ biểu tượng cũ (m), `scale` = cạnh dài nhất của model so với size, `y` = độ cao tâm biểu tượng; model (gốc ở đáy) đặt ngay trên mặt khay `floor`, lớp trên chồng cao hơn.
 */
/** Thứ tự ưu tiên treo lên giá ở sạp thịt. */
/** Màu đậm hơn một chút (khe thùng nhựa). */
function shade2(c: number): number {
  return (((c >> 16) & 255) * 0.7 << 16) | (((c >> 8) & 255) * 0.7 << 8) | ((c & 255) * 0.7);
}

/** Chữ trên rèm noren của từng sạp chợ Nhật. */
const JP_NOREN: Record<string, string[]> = { meat: ['牛', '豚', '鶏'], produce: ['野', '菜', '果'], seafood: ['魚', '貝', '海'], dry: ['乾', '物', '麺'] };

/** Chữ trên đèn lồng giấy của từng sạp chợ Nhật. */
const JP_LANTERN: Record<string, string> = { meat: '肉', produce: '菜', seafood: '魚', dry: '麺' };

/** Chữ trên diềm mái hiên chợ bình dân Nhật. */
const JP_AWNING: Record<string, string> = { meat: '精肉店', produce: '八百屋', seafood: '鮮魚店', dry: '乾物店' };

/** Hai bảng đỏ nhỏ cạnh biển tên sạp chợ Hàn. */
const KR_TAGS: Record<string, string[]> = { meat: ['한우', '국내산'], produce: ['채소', '과일'], seafood: ['활어', '해산물'], dry: ['건어물', '잡곡'] };

const HANG = ['whole_chicken', 'pork_knuckle', 'beef_ribs', 'sausage', 'beef', 'pork', 'chicken'];

function goodsPiece(id: string, icon: string, size: number, k: number, y: number, floor: number, stacked: boolean, scale: number): { obj: THREE.Object3D; y: number } {
  const m = makeIngredient(id);
  if (!m) return { obj: emojiSprite(icon, size), y };
  // Co theo khối bao để món nào cũng cùng cỡ trên khay (bao gạo to, quả ớt nhỏ...): cạnh dài nhất = size × scale
  const dim = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3());
  m.scale.setScalar((size * scale) / Math.max(dim.x, dim.y, dim.z, 0.01));
  m.rotation.y = k * 1.9;
  return { obj: m, y: floor + (stacked ? size * 0.35 : 0) };
}

export class StallArea implements Area {
  id = 'stall';
  label = 'Trong quầy';
  icon = '🧺';
  root = new THREE.Group();
  view: Area['view'] = { position: [0, 6.6, 7.6], target: [0, 1.1, -1], orbit: 0, zoomOut: 0.85, lock: true };
  rainBox = { min: [-20, 0, 8] as V3, max: [20, 12, 14] as V3 };

  /** Đang dựng Chợ cóc kiểu Nhật (mọi loại sạp): cocBackdrop / cocUmbrellas / cocBasin đổi sang hình Nhật. */
  private jpCoc = false;
  /** Sạp thịt đầu mối: lối đi giữa các khu (khách / ông bà chủ vào xem hàng). */
  private dmAisles: { x: number; z: number }[] = [];
  /** Đang dựng Chợ cóc kiểu Hàn (mọi loại sạp). */
  private krCoc = false;
  private roofBuilt = false;
  private lampBuilt = false;
  private content = group(this.root);
  private stallId: string | null = null;
  private day = -1;
  /** Hàng đang bày (stallItems) lúc dựng - đổi (lên cấp / hạng) thì dựng lại sạp. */
  private stockKey = '';

  /** Hàng sạp bày theo cấp / hạng quán và món đã học (xem stallItems). */
  private stock(def: StallDef): string[] {
    return stallItems(this.game.ctx, def.id);
  }
  /**
   * Chia hàng của sạp thành các khu trưng bày (StallDef.zones): mỗi khu là MỘT CỘT khối đứng cạnh nhau (trái → phải), trong khu xếp
   * khay thành hàng (hàng 0 = sau cùng), ô đầu của khu là biển tên khu. Mỗi vị trí trả về `col` = vị trí ngang (đơn vị ô, có khe giữa các khu)
   * và `count` = tổng bề ngang, để chỗ gọi tính x = (col - (count - 1) / 2) * bước. Không chia khu thì xếp một khối như cũ (tối đa `maxPer` ô / hàng).
   */
  private rowPlan(def: StallDef, items: string[], maxPer: number, maxRows = 6) {
    const zs = def.zones ?? [];
    const groups: { name: string; ids: string[]; cols?: number }[] = [];
    for (const z of zs) {
      const ids = items.filter((i) => z.items.includes(i));
      if (ids.length) groups.push({ name: `${z.icon} ${z.name}`, ids: ['#' + z.icon + ' ' + z.name, ...ids], cols: z.cols });
    }
    const rest = items.filter((i) => !zs.some((z) => z.items.includes(i)));
    if (rest.length || !groups.length) groups.push({ name: '', ids: rest });
    const named = groups.length > 1 || !!groups[0].name;
    const ZGAP = 1.1;
    const at = new Map<string, { row: number; col: number; count: number }>();
    const order: string[] = [];
    let x = 0;
    let rows = 1;
    const cells: { id: string; row: number; col: number }[] = [];
    const spans: { c0: number; c1: number; rows: number }[] = [];
    groups.forEach((g, gi) => {
      const cols = named ? Math.min(g.ids.length, g.cols ?? 0) || Math.max(g.ids.length >= 10 ? 3 : 1, Math.ceil(g.ids.length / maxRows)) : Math.max(1, Math.min(maxPer, g.ids.length));
      const nrows = Math.ceil(g.ids.length / cols);
      rows = Math.max(rows, nrows);
      spans.push({ c0: x, c1: x + cols, rows: nrows });
      g.ids.forEach((id, k) => {
        const row = Math.floor(k / cols);
        const inRow = Math.min(cols, g.ids.length - row * cols);
        cells.push({ id, row, col: x + (k % cols) + (named ? 0 : (cols - inRow) / 2) }); // không chia khu: mỗi hàng căn giữa
      });
      x += cols + (gi < groups.length - 1 ? ZGAP : 0);
    });
    for (const c of cells) {
      at.set(c.id, { row: c.row, col: c.col, count: x });
      order.push(c.id);
    }
    return { rows, per: Math.max(1, x), spans, order, at: (id: string) => at.get(id)! };
  }
  /** Biển tên khu: tấm ván nhỏ chữ trắng dựng trên đế, đứng ở ô đầu hàng khay đầu của khu (p = đáy ô, w = bề ngang ô). */
  private zoneBadge(parent: THREE.Object3D, text: string, p: V3, w: number): void {
    const w0 = w;
    w = Math.max(w, 1.1);
    const b = group(parent, { p: [p[0] - (w - w0) / 2, p[1], p[2] + 0.3] }); // biển nới rộng thì nới về phía ngoài (khay bên cạnh không che) // dời ra phía khách một chút, khỏi che người bán / giá treo / cân
    mesh(b, G.box(w, 0.06, 0.34), 0x6b4524);
    for (const sx of [-1, 1]) mesh(b, G.box(0.04, 0.34, 0.04), 0x3a2a1e, { p: [sx * (w / 2 - 0.08), 0.17, 0.0], cast: false });
    mesh(b, G.box(w + 0.1, 0.34, 0.04), 0x8a5a2e, { p: [0, 0.42, 0.05] });
    // chỉ chữ (bỏ icon); tên dài thì xuống dòng ở khoảng trắng gần giữa nhất
    const name = text.replace(/^\S+\s/u, '');
    const sp = [...name.matchAll(/ /g)].map((m) => m.index!).sort((a, c) => Math.abs(a - name.length / 2) - Math.abs(c - name.length / 2))[0];
    const lines = name.length > 9 && sp !== undefined ? [name.slice(0, sp), name.slice(sp + 1)] : [name];
    lines.forEach((ln, i) => {
      const t = signText(ln, '#fff1d0', w - 0.04, lines.length > 1 ? 0.17 : 0.28);
      t.position.set(0, 0.42 + (lines.length > 1 ? (0.5 - i) * 0.15 : 0), 0.08);
      b.add(t);
    });
  }
  private vendor: THREE.Group | null = null;
  /** Lời rao của người bán (StallDef.calls). */
  private chatter: Chatter | null = null;
  /** Người bán làm gì: vẫy chào (mặc định), chặt thịt (sạp thịt), lựa hải sản bỏ lên cân (sạp hải sản). */
  private vendorMode: 'wave' | 'chop' | 'weigh' | 'sit' = 'wave';
  /** Sạp hải sản: kim cân (lắc khi đặt hàng lên), con tôm trên tay người bán, hướng quay mặt về phía cân. */
  private weigh: { needle: THREE.Object3D; held: THREE.Object3D; toScale: number } | null = null;
  private eaters = new Map<string, THREE.Group>();
  private bobbers: { obj: THREE.Object3D; y: number; phase: number }[] = [];
  /** Hải sản bơi trong bể (sạp kiểu 'tanks'): bơi qua lại theo trục x của bể, quay đầu khi đổi hướng. */
  private swimmers: { obj: THREE.Object3D; x: number; y: number; range: number; speed: number; phase: number; size: number; crawl: boolean }[] = [];
  /** Bọt khí trong bể: nổi lên rồi quay lại đáy. */
  private bubbles: { obj: THREE.Object3D; y0: number; h: number; phase: number }[] = [];
  /** Ghế đẩu trong tiệm: vị trí ghế + tâm bàn (để đặt đĩa món lên mặt bàn trước mặt người ngồi). */
  private seats: { p: V3; table: [number, number] }[] = [];
  /** Khách mua hàng đứng trước sạp (2-3 người): đứng ngó hàng, thỉnh thoảng cúi chọn; một người đi dạo qua lại. */
  private shoppers: { obj: THREE.Group; x: number; z: number; range: number; speed: number; phase: number; face: number }[] = [];
  /** Bóng LED nhấp nháy quanh tên sạp (sạp hải sản). */
  private leds: THREE.MeshBasicMaterial[] = [];
  /** Ông / bà chủ: bước vào sạp rồi đứng chọn hàng (chỗ đứng đầu tiên của addShoppers). */
  private owner: OwnerWalker | null = null;
  /** Đèn trong quầy / tiệm: sáng dần khi trời tối. */
  private warmLamps = false;
  private lamps: { light: THREE.PointLight; bulb: THREE.MeshBasicMaterial; halo?: THREE.MeshBasicMaterial }[] = [];

  constructor(private game: Game) {
    mesh(this.root, G.box(40, 0.4, 40), 0x8fd16a, { p: [0, -0.25, 0], cast: false });
  }

  get current(): string | null {
    return this.stallId;
  }

  /** Sạp thịt giãn rộng thêm theo hạng quán (mỗi hạng +1.2 m bề ngang tủ / bàn bày) để đủ chỗ cho nhiều hàng hơn. */
  private grow(): number {
    return 1.2 * (shopRank(this.game.ctx) - 1);
  }

  /** Vị trí camera của sạp: sạp thịt lùi xa hơn, càng lên hạng càng xa (sạp dài rộng hơn). */
  private stallCam(def: StallDef): V3 {
    const f = def.interior === 'butcher' ? [0, 1.08, 1.24, 1.66][shopRank(this.game.ctx)] : this.isDauMoi(def) ? (def.interior === 'dry' ? 1.42 : 1.2) : 1; // đầu mối rau củ: 2 kệ 18 + 12 món, lùi camera cho thấy trọn
    return [0, 1.9 + 5.5 * f, -1 + 11.1 * f];
  }

  /** Vào quầy `stallId`: dựng lại bên trong. */
  show(stallId: string): void {
    this.stallId = stallId;
    this.build();
  }

  private build(): void {
    this.content.clear();
    this.eaters.clear();
    this.bobbers = [];
    this.swimmers = [];
    this.bubbles = [];
    this.seats = [];
    this.lamps = [];
    this.shoppers = [];
    this.owner = null;
    this.leds = [];
    this.vendor = null;
    this.chatter = null;
    this.vendorMode = 'wave';
    this.weigh = null;
    this.day = this.game.state.clock.day;
    const { content } = this.game;
    if (!this.stallId || !content.stalls.has(this.stallId)) return;
    this.stockKey = stallItems(this.game.ctx, this.stallId).join(',');
    const def = content.stalls.get(this.stallId);
    const index = content.stalls.all().indexOf(def);
    this.view = def.kind === 'kiosk' ? { position: [0, 4.6, 7.4], target: [0, 1.5, -2.4], orbit: 0, zoomOut: 0.85, lock: true } : { position: this.stallCam(def), target: [0, 1.9, -1.0], orbit: 0, zoomOut: 0.85, lock: true }; // mọi sạp nguyên liệu (mọi hạng chợ, mọi nước): một góc cố định thấy trọn biển tên + mọi món, chỉ cho phóng to
    if (def.kind === 'kiosk') this.buildKiosk(def);
    else this.buildStall(def, STALL_COLORS[index % STALL_COLORS.length], index);
    if (this.vendor) this.chatter = new Chatter(this.vendor, def.calls ?? [], 1.95, index, 0.16);
  }

  /** Chợ bình dân: sạp nguyên liệu ở hạng quán ăn (rank 2) - dù lớn, bàn bê tông ốp gạch trắng, vách sơn xanh cũ, hộp đèn biển hiệu. */
  private isBinh(def: StallDef): boolean {
    return shopRank(this.game.ctx) === 2 && (def.interior === 'butcher' || def.interior === 'crates' || def.interior === 'tanks' || def.interior === 'dry');
  }

  /** Chợ đầu mối: sạp thịt / rau củ Việt Nam ở hạng nhà hàng (rank 3) - kho lạnh, heo bò treo cả con, thùng nhựa bán sỉ. */
  private isDauMoi(def: StallDef): boolean {
    return shopRank(this.game.ctx) === 3 && (def.interior === 'butcher' || def.interior === 'crates' || def.interior === 'dry') && countryOf(this.game.ctx) === 'vn';
  }

  /** Chợ cóc: sạp nguyên liệu ở hạng quán lề đường (rank 1) - bản xập xệ, dù lớn, vách tôn cũ. */
  private isCoc(def: StallDef): boolean {
    return shopRank(this.game.ctx) === 1 && (def.interior === 'butcher' || def.interior === 'crates' || def.interior === 'tanks' || def.interior === 'dry');
  }

  /** Sạp nguyên liệu: sàn gạch, mái bạt sọc, kệ thùng phía sau, quầy gỗ bày khay hàng có biển giá (sạp 'tanks': bể nước, xem buildTanks). */
  private buildStall(def: StallDef, color: number, index: number): void {
    const { game } = this;
    const g = this.content;
    const tanks = def.interior === 'tanks';
    // Chợ cóc: sạp thịt ở hạng quán lề đường - sàn xi măng nứt ố bẩn, mái bạt xanh vá víu (xem buildButcherCoc)
    const coc = this.isCoc(def);
    // Chợ bình dân: sạp thịt ở hạng quán ăn - có hẳn tường gạch hai bên, mái ngói, sàn gạch men caro, đèn tuýp, biển hộp đèn
    const binh = this.isBinh(def);
    this.jpCoc = coc && countryOf(game.ctx) === 'jp';
    this.krCoc = coc && countryOf(game.ctx) === 'kr';
    this.roofBuilt = false;
    this.lampBuilt = false;
    const jpMeat = countryOf(game.ctx) === 'jp';
    const jp = this.jpCoc && def.interior === 'butcher'; // Chợ cóc kiểu Nhật (mới làm cho sạp thịt)
    const jpb = binh && jpMeat; // Chợ bình dân kiểu Nhật
    const dm = this.isDauMoi(def);
    const krb = binh && countryOf(game.ctx) === 'kr'; // Chợ bình dân kiểu Hàn
    const kr = coc && def.interior === 'butcher' && countryOf(game.ctx) === 'kr'; // Chợ cóc kiểu Hàn (sạp thịt)
    // Chợ bình dân Hàn: sạp hải sản / đồ khô bỏ hai bảng nhỏ vì bể và kệ che vách
    if (binh) { if (jpb) this.jpShopWall(def.interior === 'butcher'); else if (krb) this.krBackdrop(def, def.id === 'meat' || def.id === 'produce'); else this.oldPaintWall(); }
    if (dm) { // nhà kho trong nhà: sàn bê tông đánh bóng phủ kín, không còn thấy nền cỏ
      mesh(g, G.box(34, 0.1, 26), 0x8a9296, { p: [0, 0, 3], receive: true });
      for (let i = -8; i <= 8; i++) mesh(g, G.box(0.03, 0.11, 26), 0x7b858a, { p: [i * 2, 0.01, 3], cast: false });
      for (let j = -3; j <= 8; j++) mesh(g, G.box(34, 0.11, 0.03), 0x7b858a, { p: [0, 0.01, j * 2], cast: false });
    } else mesh(g, G.box(12, 0.1, 9), dm ? 0x8a9296 : jp || this.krCoc ? 0x7a8084 : coc || binh ? 0x9aa0a3 : 0xe8dcc4, { p: [0, 0, -1], receive: true });
    for (let i = -5; i <= 5; i++) if (((!coc && !binh) || i % 3 === 0) && !dm) mesh(g, G.box(0.03, 0.11, 9), coc || binh ? 0x7f8588 : 0xd6c7aa, { p: [i, 0.01, -1], cast: false });
    // Vách sau + hai bên (vải bạt) và mái sọc
    // Mái nâng cao (5 m) để từ góc nhìn mặc định thấy trọn bảng hiệu trên vách sau
    mesh(g, G.box(dm ? 24 : 10, 4.9, 0.15), 0xf6efe0, { p: [0, 2.45, -4.2] });
    if (!coc && !binh && !dm) for (const sx of [-1, 1]) mesh(g, G.box(0.15, 4.9, 4.4), 0xf6efe0, { p: [sx * 5, 2.45, -2.1] }); // chợ cóc: hai bên để thông thoáng
    if (!coc && !binh && !dm) for (let i = 0; i < 10; i++) mesh(g, G.box(1, 0.08, 4.8), i % 2 ? color : 0xffffff, { p: [-4.5 + i, 5.0, -2], r: [0.12, 0, 0], cast: false });
    if (dm) this.dmRoof();
    else if (jp) this.jpTarp();
    else if (kr) this.krAwning();
    else if (coc) this.cocUmbrellas();
    else if (binh) { if (jpb) this.jpAwning(JP_AWNING[def.id] ?? '市場'); else if (krb) { this.krAwning(); this.addLamps([[-2.4, 4.3, -1.2], [2.4, 4.3, -1.2]], 5.9, true); } else this.cocUmbrellas(true); } // bình dân cũng che 3 cây dù lớn (chân đế bánh xe + đá chèn), có đèn kẹp trên cột
    if (!coc && !binh && !dm) for (const sx of [-4.85, 4.85]) mesh(g, G.cyl(0.08, 0.08, 5.0, 8), 0x8a5a35, { p: [sx, 2.5, 0.3] });
    if (!coc && !binh && !dm) this.addLamps(def.interior === 'butcher' ? [[-2.6, 4.2, -1.8], [2.6, 4.2, -1.8], [-1.2, 4.0, -3.2], [1.6, 4.0, -3.2]] : [[-2.6, 4.2, -1.8], [2.6, 4.2, -1.8]], 4.9, def.interior === 'butcher');
    if (jpb && def.interior !== 'butcher') {
      if (def.id !== 'dry') this.jpNoren(3.2, 2.75, -3.8, JP_NOREN[def.id]); // sạp đồ khô: kệ hũ hai bên đã đầy, bỏ rèm
      this.addLamps([[-2.4, 4.3, -1.2], [2.4, 4.3, -1.2]], 5.9, false);
    }
    // Kệ thùng gỗ sau lưng người bán (sạp bể cá: vách sau dành cho bể). Quầy trước chỉ 2 tầng khay (`FRONT_MAX` món)
    // để không che người bán; hàng còn lại bày trên tầng trên của kệ sau (cao hơn đầu người bán, nhìn từ camera vẫn thấy)
    const noShelf = def.interior === 'butcher' || def.interior === 'crates' || def.interior === 'dry';
    const shelfItems = tanks || noShelf ? [] : this.stock(def).slice(FRONT_MAX);
    for (let row = 0; row < (tanks || noShelf ? 0 : 2); row++) {
      mesh(g, G.box(8, 0.08, 0.7), 0x8a5a35, { p: [0, 0.9 + row * 0.9, -3.7] });
      if (row === 1 && shelfItems.length) continue;
      for (let i = 0; i < 6; i++) mesh(g, G.box(1, 0.5, 0.5), 0xc98b4f, { p: [-3.4 + i * 1.36, 1.2 + row * 0.9, -3.7] });
    }
    if (coc) {
      // Chợ cóc: bảng tên ván ép dán lên vách tôn, dựng trong buildButcherCoc
    } else if (def.interior === 'butcher' || def.interior === 'crates' || def.interior === 'tanks' || def.interior === 'dry') {
      if (binh && !jpb && !krb) {
        // Hộp đèn: thùng tôn sơn trắng viền đỏ, chữ đỏ đậm, gắn sát vách
        const lb = group(g, { p: [0, 3.0, -3.95] });
        mesh(lb, G.box(6.0, 1.0, 0.22), 0xc0392b);
        mesh(lb, G.box(5.8, 0.8, 0.05), 0xfbf7ee, { p: [0, 0, 0.12], cast: false });
        const text = signText(def.name, '#b3261e', 5.4, 0.62);
        text.position.set(0, 0, 0.15);
        lb.add(text);
      }
      // Biển gỗ treo trên vách gạch: tấm ván sẫm có viền, chữ kem, hai sợi dây thừng treo lên xà
      const sea = def.interior === 'tanks'; // sạp hải sản: ván sơn xanh biển, nhỏ hơn để chừa viền đèn LED
      const bw = sea ? 5.3 : 5.9;
      const bh = sea ? 0.78 : 0.95;
      const sign = group(g, { p: [0, sea ? 3.5 : jpb ? 3.75 : 3.2, -4.0] });
      sign.visible = (!binh || jpb) && !dm; // bình dân dùng hộp đèn ở trên
      mesh(sign, G.box(bw, bh, 0.1), sea ? 0x1f4a5e : 0x6b4524); // khung viền
      mesh(sign, G.box(bw - 0.2, bh - 0.2, 0.04), sea ? 0x2f7d9a : 0x9b6a3a, { p: [0, 0, 0.06], cast: false }); // mặt ván
      for (let i = 1; i < 4; i++) mesh(sign, G.box(bw - 0.2, 0.008, 0.045), sea ? 0x256680 : 0x7d5229, { p: [0, -(bh - 0.2) / 2 + i * ((bh - 0.2) / 4), 0.065], cast: false }); // đường vân ván ghép
      for (const sx of [-1, 1]) {
        mesh(sign, G.cyl(0.012, 0.012, 1.0, 4), 0xd9c08a, { p: [sx * (bw / 2 - 0.35), bh / 2 + 0.5, 0.02], cast: false }); // dây treo
        mesh(sign, G.cyl(0.035, 0.035, 0.03, 8), 0x3a3f44, { p: [sx * (bw / 2 - 0.35), bh / 2 - 0.07, 0.07], r: [Math.PI / 2, 0, 0], cast: false }); // đinh tán
      }
      const label = signText(stallSignName(def, countryOf(game.ctx)), '#fff1d0', bw - 0.5, bh - 0.33);
      label.position.set(0, 0, 0.1);
      sign.add(label);
    } else {
      const name = signText(def.name, '#3b2a1e', 5.4, 0.7);
      name.position.set(0, 3.15, -4.1);
      g.add(name);
    }
    // Sạp hải sản: viền đèn LED nhấp nháy quanh tên sạp trên vách
    if (def.id === 'seafood' && !coc && !binh) {
      const frame = group(g, { p: [0, 3.5, -3.93] });
      this.leds = ledFrame(frame, 5.75, 1.02, 0.04);
    }
    // Khách mua hàng: chỗ đứng theo kiểu sạp (không che khay / biển giá từ góc nhìn mặc định)
    if (tanks) {
      if (coc) {
        this.buildTanksCoc(def, index);
        return;
      }
      this.buildTanks(def, index);
      this.addShoppers(index, [[-4.55, 0.3, Math.PI / 2 + 0.3], [-2.0, 0.9, Math.PI]], [0, 1.6, 1.6]);
      return;
    }
    if (def.interior === 'butcher') {
      const front = dm ? this.buildButcherDauMoi(def, index) : jp ? this.buildButcherCocJp(def, index) : kr ? this.buildButcherCocKr(def, index) : coc ? this.buildButcherCoc(def, index) : this.buildButcher(def, index, binh, jpb);
      // Khách đứng ngoài hai đầu tủ kính và đi dạo trước mép tủ - không xuyên vào hàng bày
      if (dm && this.dmAisles.length >= 2) {
        const [a, b] = this.dmAisles;
        this.addShoppers(index, [[a.x, a.z + 0.4, Math.PI / 2], [b.x, b.z - 0.5, -Math.PI / 2]], [0, front + 0.9, 2.2]);
        return;
      }
      const sz = Math.max(-0.5, front - 1.1);
      this.addShoppers(index, [[-4.3 - this.grow() / 2, sz, Math.PI - 0.5], [4.3 + this.grow() / 2, sz, Math.PI + 0.5]], [0, front + 0.9, 2.2]);
      return;
    }
    if (def.interior === 'crates') {
      if (dm) this.buildCratesDauMoi(def, index);
      else if (coc) this.buildCratesCoc(def, index);
      else this.buildCrates(def, index, binh);
      return;
    }
    if (def.interior === 'dry') {
      if (dm) this.buildCratesDauMoi(def, index);
      else this.buildDry(def, index, coc, binh);
      return;
    }
    // Người bán sau quầy
    const vendor = makePerson(LOOKS[(index * 3 + 5) % LOOKS.length], index % 2 ? 'none' : 'straw', adultShape(index * 3 + 5));
    vendor.position.set(0, 0.55, -2.6); // đứng trên bục sau quầy cho khỏi bị khay hàng che
    vendor.scale.setScalar(1.25);
    g.add(vendor);
    this.vendor = vendor;
    // Quầy gỗ + khay hàng: mỗi nguyên liệu một khay, xếp lưới (tối đa 5 cột, 2 hàng - dư thì lên kệ sau)
    const items = this.stock(def).slice(0, FRONT_MAX);
    const cols = Math.min(5, items.length);
    const rows = Math.ceil(items.length / cols);
    const tw = 1.35;
    const td = 1.0;
    const depth = rows * (td + 0.5) + 0.3;
    mesh(g, G.box(cols * (tw + 0.2) + 0.5, 0.9, depth), 0xb07a45, { p: [0, 0.45, -0.6 + depth / 2 - 0.9] });
    mesh(g, G.box(cols * (tw + 0.2) + 0.7, 0.08, depth + 0.2), 0x8a5a35, { p: [0, 0.93, -0.6 + depth / 2 - 0.9] });
    /** Một khay hàng (bấm để mua): đống biểu tượng + biển giá cắm phía trước. */
    const addTray = (id: string, i: number, at: V3, w: number, d: number, s = 1) => {
      const item = game.content.items.get(id);
      const tray = group(g, { p: at });
      tray.userData.pick = { type: 'goods', id } satisfies Pick;
      mesh(tray, G.box(w, 0.1, d), 0x6b4a2f);
      mesh(tray, G.box(w - 0.12, 0.06, d - 0.12), 0xf3e6c8, { p: [0, 0.04, 0] });
      // Đống hàng: vài món chồng lên nhau, to gần kín khay để nhìn từ xa vẫn nhận ra
      for (let k = 0; k < 5; k++) {
        const { obj: sp, y } = goodsPiece(id, item.icon, 0.5 * s, k, (0.32 + (k > 2 ? 0.2 : 0)) * s, 0.07, k > 2, 1.15);
        sp.position.set(((k % 3) - 1) * 0.37 * (w / tw), y, (k > 2 ? -0.12 : 0.14 - (k % 2) * 0.14) * (d / td));
        tray.add(sp);
        if (k === 4) this.bobbers.push({ obj: sp, y, phase: i * 1.3 });
      }
      // Biển giá nằm nghiêng ngay mép trước khay (thấp, không che hàng), có biểu tượng giống trong bảng / thực đơn để dễ tìm
      const price = priceOf(game.ctx, def.id, id);
      const factor = game.state.market.priceFactor[id] ?? 1;
      const tagColor = factor > 1.08 ? '#c0392b' : factor < 0.92 ? '#2f8f3a' : '#3b2a1e';
      const tag = group(tray, { p: [0, 0.1 * s, d / 2 + 0.1], r: [-1.0, 0, 0] });
      mesh(tag, G.box(1.24 * s, 0.36 * s, 0.03), 0xffffff);
      const label = signText(`${item.name} · ${price} xu`, tagColor, 1.18 * s, 0.32 * s);
      label.position.z = 0.02;
      tag.add(label);
    };
    items.forEach((id, i) => {
      const c = i % cols;
      const r = Math.floor(i / cols);
      const rowCount = r === rows - 1 ? items.length - r * cols : cols;
      const x = (c - (rowCount - 1) / 2) * (tw + 0.2);
      const z = -1.2 + r * (td + 0.5);
      // Hàng khay phía sau đặt trên bậc cao hơn (như kệ bậc thang) để không bị hàng trước che
      const lift = (rows - 1 - r) * 0.3;
      if (lift > 0) mesh(g, G.box(tw + 0.1, lift, td + 0.1), 0x9a6a3e, { p: [x, 0.97 + lift / 2, z] });
      addTray(id, i, [x, 0.97 + lift, z], tw, td);
    });
    // Hàng dư bày trên tầng trên của kệ sau, cách đều theo bề ngang kệ
    const sw = Math.min(1.45, 7.6 / Math.max(1, shelfItems.length));
    shelfItems.forEach((id, j) => {
      const x = (j - (shelfItems.length - 1) / 2) * sw;
      addTray(id, items.length + j, [x, 1.86, -3.65], sw - 0.12, 0.62, 0.95);
    });
    // Khách đứng hai bên quầy (khe giữa quầy và vách), quay vào khay; người đi dạo ngang trước quầy
    const side = Math.min(4.6, (cols * (tw + 0.2) + 0.7) / 2 + 0.45);
    const front = -1.5 + depth;
    this.addShoppers(index, [[-side, Math.min(1.2, front - 0.6), Math.PI / 2 + 0.3], [side, Math.min(0.4, front - 1.2), -Math.PI / 2 - 0.3]], [0.3, front + 0.9, 1.8]);
  }

  /**
   * Sạp đồ khô: ba bậc hàng, mỗi bậc một kiểu bao bì - bậc trước bao giấy kraft cuộn miệng, bậc giữa túi nilon trong buộc nút dán nhãn cam,
   * bậc sau hũ nhựa nắp vàng; hai bên vách là kệ chất hộp, lon, gói đủ màu; hai chùm túi mì / bánh phở treo lủng lẳng ngoài rìa.
   * Bấm bao bì → mua (Pick 'goods'), biển giá gác trên mép.
   */
  private buildDry(def: StallDef, index: number, coc = false, binh = false): void {
    const g = this.content;
    if (coc) this.cocBackdrop(def);
    const items = this.stock(def);
    const PER = 7;
    const rows = Math.max(1, Math.ceil(items.length / PER));
    const per = Math.max(1, Math.ceil(items.length / rows));
    const CW = 1.16;
    const totalW = per * CW + 0.3;
    const zOf = (step: number) => -0.9 - step * 0.98 + (binh ? 0.5 + (step >= 3 ? 0.4 : step === 2 ? 0.1 : 0) : 0); // chợ bình dân: cả quầy kéo ra trước 0,5 m, hàng hũ sau cùng thêm 0,4 m, hàng hũ kế 0,1 m (giữ biển giá hàng hũ khỏi bị đống hàng phía trước che), khỏi xuyên vách / bảng tên
    const JAR = new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.32, depthWrite: false });
    for (let r = 0; r < rows; r++) {
      const step = rows - 1 - r;
      if (step === 0) continue; // hàng bao giấy phía trước đặt sát đất, không có bậc đỡ
      const topY = 0.4 + step * 0.28;
      const z = zOf(step);
      if (binh) { this.tileBlock(0, z, totalW, 0.9, topY); continue; }
      mesh(g, G.box(totalW, topY, 0.9), 0x8a5a35, { p: [0, topY / 2, z] });
      for (const fy of [0.33, 0.66]) mesh(g, G.box(totalW + 0.02, 0.02, 0.02), 0x6b4a2f, { p: [0, topY * fy, z + 0.485], cast: false });
    }
    items.forEach((id, i) => {
      const r = Math.floor(i / per);
      const c = i % per;
      const rowCount = r === rows - 1 ? items.length - r * per : per;
      const step = rows - 1 - r;
      const x = (c - (rowCount - 1) / 2) * CW;
      const box = group(g, { p: [x, step === 0 ? 0 : 0.4 + step * 0.5, zOf(step)] });
      box.userData.pick = { type: 'goods', id } satisfies Pick;
      const kind = step <= 1 ? 'sack' : 'jar'; // trước + giữa: rổ / bao giấy, sau: hũ
      const item = this.game.content.items.get(id);
      let k = 0;
      const put = (px: number, py: number, pz: number, size = 0.3) => {
        const { obj } = goodsPiece(id, item.icon, size, k, py, py, false, 1.1);
        obj.position.set(px, py, pz);
        if (obj.type !== 'Sprite') obj.rotation.z = Math.sin(k * 2.3) * 0.14;
        box.add(obj);
        k++;
      };
      if (kind === 'sack') {
        mesh(box, G.cyl(0.52, 0.45, 0.36, 14), coc && step === 1 ? 0xe6dfc6 : 0xc9a56b, { p: [0, 0.18, 0] }); // bao giấy kraft (chợ cóc: hàng giữa là bao dứa trắng ngà)
        mesh(box, G.torus(0.52, 0.035, 4, 16), 0xb98f55, { p: [0, 0.36, 0], r: [Math.PI / 2, 0, 0], cast: false }); // miệng bao cuộn lại
        mesh(box, G.cyl(0.47, 0.47, 0.01, 14), 0x3a2a1e, { p: [0, 0.372, 0], cast: false });
        for (let iz = 0; iz < 3; iz++) for (let ix = 0; ix < 3; ix++) put((ix - 1) * 0.25, 0.36, (iz - 1) * 0.22 + 0.02);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(sx * 0.12, 0.52, sz * 0.1);
        put(0, 0.66, 0);
      } else {
        mesh(box, G.cyl(0.42, 0.42, 0.78, 14), JAR, { p: [0, 0.4, 0], cast: false, receive: false }); // hũ nhựa trong
        mesh(box, G.cyl(0.44, 0.44, 0.1, 14), coc ? 0xd04a3c : 0xf2c14e, { p: [0, 0.83, 0] }); // nắp (chợ cóc: nắp đỏ)
        mesh(box, G.cyl(0.4, 0.4, 0.03, 12), 0xe6d19a, { p: [0, 0.02, 0], cast: false });
        for (let iz = 0; iz < 3; iz++) for (let ix = 0; ix < 3; ix++) put((ix - 1) * 0.22, 0.06, (iz - 1) * 0.2, 0.28);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(sx * 0.12, 0.28, sz * 0.1, 0.28);
        for (const sx of [-1, 1]) put(sx * 0.12, 0.5, 0, 0.28);
      }
      mergeStatic(box);
      if (kind === 'jar') this.priceTag(box, id, [0, binh ? 0.64 : 0.5, 0.46], CW - 0.3, -0.12); // hũ hàng sau: biển dán thẳng lên mặt hũ để không bị rổ phía trước che
      else this.priceTag(box, id, [0, step === 0 ? 0.22 : 0.0, 0.62], CW - 0.2, -1.05);
    });
    // Kệ hai bên vách: chất hộp, lon, gói đủ màu (chỉ để nhìn)
    const PAL = [0xe2574c, 0xf2c14e, 0x3f8f5a, 0x2f6fb3, 0xf6efe0, 0xd9785b, 0x9a6bd1, 0xc9a56b];
    for (const sx of coc ? [] : [-1, 1]) {
      const shelf = group(g, { p: [sx * 4.0, 0, -3.82] });
      for (const sy of [-0.8, 0.8]) mesh(shelf, G.box(0.1, 4.2, 0.1), 0x6b4a2f, { p: [sx * 0.8 + sy * 0.0, 2.1, 0], cast: false }); // trụ
      for (let l = 0; l < 4; l++) {
        const y = 1.2 + l * 0.75;
        mesh(shelf, G.box(1.8, 0.05, 0.5), 0x8a5a35, { p: [0, y, 0] });
        for (let j = 0; j < 6; j++) {
          const h = 0.28 + ((j * 5 + l * 3 + (sx > 0 ? 2 : 0)) % 4) * 0.08;
          const col = PAL[(j * 3 + l * 5 + (sx > 0 ? 1 : 0)) % PAL.length];
          const px = -0.72 + j * 0.29;
          if ((j + l) % 3 === 0) {
            mesh(shelf, G.cyl(0.11, 0.11, h, 10), col, { p: [px, y + 0.025 + h / 2, 0] }); // lon
            mesh(shelf, G.cyl(0.112, 0.112, 0.03, 10), 0xdfe6ea, { p: [px, y + 0.045 + h, 0], cast: false });
          } else {
            mesh(shelf, G.box(0.24, h, 0.3), col, { p: [px, y + 0.025 + h / 2, 0] }); // hộp / gói
            mesh(shelf, G.box(0.16, 0.07, 0.005), 0xf6efe0, { p: [px, y + 0.025 + h * 0.55, 0.155], cast: false }); // nhãn
          }
        }
      }
    }
    // Túi mì, bánh phở treo lủng lẳng ngoài rìa phía trước
    for (const [hx, hy] of [[-4.5, 3.2], [-3.9, 2.8], [3.9, 2.9], [4.5, 3.3]] as [number, number][]) {
      mesh(g, G.cyl(0.008, 0.008, 4.8 - hy, 4), 0xd9c08a, { p: [hx, hy + (4.8 - hy) / 2, -1.2], cast: false }); // dây
      mesh(g, G.sphere(0.28, 10, 8), 0xf0d98a, { p: [hx, hy - 0.2, -1.2], s: [0.8, 1.3, 0.7] }); // bó mì vàng
      mesh(g, G.cone(0.07, 0.16, 6), 0xf4f4f0, { p: [hx, hy + 0.2, -1.2], cast: false }); // nút buộc miệng túi
      mesh(g, G.box(0.2, 0.12, 0.01), 0x3f8f5a, { p: [hx, hy - 0.05, -0.9], cast: false });
    }
    // Người bán đứng trên bục thùng gỗ sau cùng (như sạp rau củ); chợ cóc: ngồi ghế nhựa thấp
    if (coc) {
      // Người bán đứng ngoài rìa phải ngay trước quầy (không ngồi khuất sau 3 hàng hũ / rổ)
      const vendor = makePerson(LOOKS[(index * 3 + 5) % LOOKS.length], 'straw', { ...adultShape(index * 3 + 5), width: 1.1 });
      vendor.position.set(totalW / 2 + 0.6, 0, 0.25);
      vendor.rotation.y = -0.45;
      vendor.scale.setScalar(1.25);
      g.add(vendor);
      this.vendor = vendor;
      this.cocUmbrellas(true);
    } else if (binh) {
      // Chợ bình dân: nhiều hàng nên người bán đứng ngoài rìa phải ngay trước quầy
      const vendor = makePerson(LOOKS[(index * 3 + 5) % LOOKS.length], 'none', adultShape(index * 3 + 5));
      vendor.position.set(-((items.length - (rows - 1) * per - 1) / 2) * CW - 0.95, 0, 0.0); // đứng cạnh rổ đầu hàng trước (Măng khô)
      vendor.rotation.y = 0.5;
      vendor.scale.setScalar(1.25);
      g.add(vendor);
      this.vendor = vendor;
    } else {
      if (binh) this.tileBlock(0, -3.65, 2.4, 1.0, 1.3);
      else mesh(g, G.box(2.4, 1.3, 1.0), 0x7a4f2d, { p: [0, 0.65, -3.65] });
      const vendor = makePerson(LOOKS[(index * 3 + 5) % LOOKS.length], 'none', adultShape(index * 3 + 5));
      vendor.position.set(0, 1.3, -3.6);
      vendor.scale.setScalar(1.25);
      g.add(vendor);
      this.vendor = vendor;
    }
    const sx = totalW / 2 + 0.4;
    this.addShoppers(index, coc ? [[-sx - 0.7, -0.2, Math.PI / 2 + 0.3], [-sx - 1.6, 1.2, Math.PI / 2]] : binh ? [[sx + 0.7, 0.2, -Math.PI / 2 - 0.3], [sx + 1.6, 1.4, -Math.PI / 2]] : [[-sx, -0.2, Math.PI / 2 + 0.3], [sx, -0.4, -Math.PI / 2 - 0.3]], [0, 0.8, 2.2]);
  }

  /**
   * Sạp rau củ: các thùng nhựa đỏ / xanh dương xếp san sát thành bậc thang (hàng sau cao hơn), mỗi thùng chất đầy
   * 20 món chồng lên nhau kín thùng như ngoài chợ; biển giá cắm ở mép thùng; người bán đứng trên bục sau cùng.
   * Bấm thùng → mua (Pick 'goods').
   */
  private buildCrates(def: StallDef, index: number, binh = false): void {
    const g = this.content;
    // Trái cây to (cam, táo, xoài) lên hàng sau cùng để đống hàng không che biển giá của các thùng phía sau
    const BIG = ['orange', 'apple', 'mango'];
    const stock = this.stock(def);
    const items = [...BIG.filter((id) => stock.includes(id)), ...stock.filter((id) => !BIG.includes(id))];
    const PER = 7;
    const rows = Math.max(1, Math.ceil(items.length / PER));
    const per = Math.max(1, Math.ceil(items.length / rows));
    const CW = 1.16;
    const CD = 0.82;
    const CH = 0.3;
    const totalW = per * CW + 0.3;
    // Bậc thang gỗ: mỗi hàng một bậc, hàng sau cao hơn
    for (let r = 0; r < rows; r++) {
      const step = rows - 1 - r;
      const topY = 0.4 + step * 0.28;
      const z = -0.9 - step * 0.98;
      if (binh) { this.tileBlock(0, z, totalW, CD + 0.06, topY); continue; }
      mesh(g, G.box(totalW, topY, CD + 0.06), 0x8a5a35, { p: [0, topY / 2, z] });
      for (const fy of [0.33, 0.66]) mesh(g, G.box(totalW + 0.02, 0.02, 0.02), 0x6b4a2f, { p: [0, topY * fy, z + CD / 2 + 0.035], cast: false });
    }
    const COLORS = [0xd04a3c, 0x2f6fb3];
    items.forEach((id, i) => {
      const r = Math.floor(i / per);
      const c = i % per;
      const rowCount = r === rows - 1 ? items.length - r * per : per;
      const step = rows - 1 - r;
      const x = (c - (rowCount - 1) / 2) * CW;
      const crate = group(g, { p: [x, 0.4 + step * 0.28, -0.9 - step * 0.98] });
      crate.userData.pick = { type: 'goods', id } satisfies Pick;
      const col = COLORS[(c + r) % 2];
      mesh(crate, G.box(CW - 0.04, CH, CD - 0.04), col, { p: [0, CH / 2, 0] });
      mesh(crate, G.box(CW - 0.01, 0.045, CD - 0.01), col, { p: [0, CH - 0.02, 0], cast: false }); // gờ miệng thùng
      for (const sx of [-1, 0, 1]) mesh(crate, G.box(0.24, 0.07, 0.01), 0x2a1a12, { p: [sx * 0.34, CH * 0.55, CD / 2 - 0.015], cast: false }); // khe thoáng
      mesh(crate, G.box(CW - 0.18, 0.02, CD - 0.18), 0x3a2a1e, { p: [0, CH, 0], cast: false });
      // Chất đầy: 3 lớp 12 + 6 + 2 món, chồng lấn nhau cho kín thùng
      const item = this.game.content.items.get(id);
      let k = 0;
      const put = (px: number, py: number, pz: number) => {
        const { obj } = goodsPiece(id, item.icon, 0.42, k, CH + py, CH + py, false, 1.1);
        obj.position.set(px, CH + py, pz);
        if (obj.type !== 'Sprite') obj.rotation.z = Math.sin(k * 2.3) * 0.14;
        crate.add(obj);
        k++;
      };
      for (let iz = 0; iz < 3; iz++) for (let ix = 0; ix < 4; ix++) put((ix - 1.5) * 0.27, 0, (iz - 1) * 0.22);
      for (let iz = 0; iz < 2; iz++) for (let ix = 0; ix < 3; ix++) put((ix - 1) * 0.3, 0.17, (iz - 0.5) * 0.25);
      if (!(rows >= 3 && r === 0)) for (const sx of [-1, 1]) put(sx * 0.16, 0.32, 0); // hàng sau cùng (3 hàng) bỏ lớp chóp để không che mặt cậu Ba
      mergeStatic(crate);
      this.priceTag(crate, id, [0, CH - 0.04, CD / 2 + 0.14], CW - 0.2, -1.05);
    });
    // Người bán đứng trên bục gỗ thấp sau cùng, có thau inox + chồng túi nilon + nón lá + cân đồng hồ
    const BH = 0.4 + 0.475 * (rows - 1); // bục thấp theo số hàng thùng: ít hàng thì thấp, 3 hàng thì đủ cao để không bị đống hàng che
    if (binh) this.tileBlock(0, -3.65, 2.4, 1.0, BH);
    else {
      mesh(g, G.box(2.4, BH, 1.0), 0x7a4f2d, { p: [0, BH / 2, -3.65] });
      for (const fy of [0.3, 0.65]) mesh(g, G.box(2.42, 0.02, 0.02), 0x5a3a20, { p: [0, fy, -3.14], cast: false });
    }
    const vendor = makePerson(LOOKS[(index * 3 + 5) % LOOKS.length], 'straw', adultShape(index * 3 + 5));
    vendor.position.set(0, BH, -3.6);
    vendor.scale.setScalar(1.25);
    g.add(vendor);
    this.vendor = vendor;
    mesh(g, G.cyl(0.3, 0.22, 0.12, 14), 0xc8d0d5, { p: [1.65, BH + 0.06, -3.5] });
    mesh(g, G.cyl(0.26, 0.26, 0.01, 14), 0xeef2f4, { p: [1.65, BH + 0.12, -3.5], cast: false });
    for (let i = 0; i < 4; i++) mesh(g, G.sphere(0.16, 8, 6), 0xf4f4f0, { p: [-1.5 + (i % 2) * 0.18, BH + 0.08 + (i > 1 ? 0.1 : 0), -3.5 + (i % 2) * 0.1], s: [1.2, 0.5, 1] });
    mesh(g, G.cone(0.34, 0.16, 14), 0xe6c98a, { p: [-0.95, BH + 0.08, -3.3] });
    // Cân đồng hồ lò xo bên phải cậu Ba: đế xanh, cột, mặt đồng hồ trắng có kim đỏ, đĩa inox có vài trái cà chua
    mesh(g, G.box(0.56, 0.5, 0.4), 0x8f6a45, { p: [0.85, BH + 0.25, -3.35] }); // bệ gỗ kê cân cho cao lên
    const scale = group(g, { p: [0.85, BH + 0.5, -3.35] });
    mesh(scale, G.box(0.5, 0.08, 0.34), 0x2f7a5a, { p: [0, 0.04, 0] });
    mesh(scale, G.box(0.1, 0.34, 0.1), 0x2f7a5a, { p: [0, 0.25, -0.1] });
    mesh(scale, G.cyl(0.15, 0.15, 0.05, 20), 0xf6f2e6, { p: [0, 0.46, -0.04], r: [Math.PI / 2, 0, 0] }); // mặt đồng hồ
    mesh(scale, G.torus(0.15, 0.014, 4, 20), 0x3a3a3a, { p: [0, 0.46, -0.01], cast: false });
    mesh(scale, G.box(0.012, 0.11, 0.01), 0xd03a30, { p: [0.03, 0.5, 0.02], r: [0, 0, -0.5], cast: false }); // kim
    mesh(scale, G.cyl(0.02, 0.02, 0.05, 6), 0x3a3a3a, { p: [0, 0.1, 0.06] });
    mesh(scale, G.cyl(0.21, 0.19, 0.03, 18), 0xc8d0d5, { p: [0, 0.13, 0.06] }); // đĩa inox
    mesh(scale, G.cyl(0.17, 0.17, 0.005, 18), 0xe6ecef, { p: [0, 0.147, 0.06], cast: false });
    for (const [tx, tz] of [[-0.06, 0.03], [0.06, 0.08], [0.0, 0.12]] as const) mesh(scale, G.sphere(0.055, 8, 6), 0xd8402f, { p: [tx, 0.19, tz + 0.02], s: [1, 0.85, 1] }); // cà chua
    // Khách đứng hai đầu dãy thùng, người đi dạo ngang trước
    const sx = totalW / 2 + 0.4;
    this.addShoppers(index, [[-sx, -0.2, Math.PI / 2 + 0.3], [sx, -0.4, -Math.PI / 2 - 0.3]], [0, 0.8, 2.2]);
  }

  /**
   * CHỢ ĐẦU MỐI kiểu Việt Nam - sạp rau củ quả: nhà kho mái tôn, vách panel; hàng bày trên KỆ LẠNH 3 tầng như quầy rau siêu thị:
   * mỗi mặt hàng một khay rổ nghiêng (mép trước thấp), chất đầy gọn theo ô, biển giá cắm ở mép khay, mái kệ có đèn tuýp.
   * Cậu Ba đứng cạnh đầu kệ bên phải, có bàn inox + cân điện tử; pallet thùng chồng ở hai đầu + xe nâng tay.
   */
  private buildCratesDauMoi(def: StallDef, index: number): void {
    const g = this.content;
    this.dmBackdrop(def);
    const FRUIT = ['orange', 'apple', 'mango', 'banana', 'lime', 'corn', 'pineapple', 'watermelon', 'avocado', 'strawberry', 'dragon_fruit', 'grape'];
    const stock = this.stock(def);
    // Đồ khô: 3 kệ - mì / bún / bánh; bột / hạt / gia vị khô; trứng sữa / đạm đóng gói / nước chấm
    const DRY_A = ['noodle', 'hu_tieu_noodle', 'fresh_noodle', 'instant_noodle', 'rice_noodle', 'wheat_noodle', 'vermicelli', 'wonton_wrapper', 'rice_paper', 'rice_cake', 'bread'];
    const DRY_B = ['flour', 'rice_flour', 'tapioca_starch', 'mung_bean', 'lotus_seed', 'coffee', 'shiitake', 'bamboo_shoot', 'seaweed', 'fried_garlic', 'fried_shallot', 'cha_bong'];
    const groups = (def.interior === 'dry'
      ? [stock.filter((id) => DRY_A.includes(id)), stock.filter((id) => DRY_B.includes(id)), stock.filter((id) => !DRY_A.includes(id) && !DRY_B.includes(id))]
      : [stock.filter((id) => !FRUIT.includes(id)), stock.filter((id) => FRUIT.includes(id))]).filter((x) => x.length);
    const narrow = groups.length >= 3; // 3 kệ: khay hẹp lại để cả quầy không quá rộng
    const TD = 1.1; // chiều sâu khay
    const STEEL = 0x3a4046;
    const TIER_Y = [0.6, 1.55, 2.5]; // cao độ đáy khay từng tầng
    const TIER_Z = [-2.3, -2.62, -2.94];
    const TILT = 0.26;
    const cfg = groups.map((ids) => {
      const tiers = Math.min(3, ids.length);
      const per = Math.ceil(ids.length / tiers);
      const BW = per >= 4 ? (narrow ? 1.0 : 1.15) : 1.5;
      return { ids, tiers, per, BW, w: per * BW + 0.3 };
    });
    const GAP = narrow ? 1.2 : 1.4; // khoảng giữa hai kệ: cậu Ba đứng ở đây
    const span = cfg.reduce((t, k) => t + k.w, 0) + (cfg.length > 1 ? GAP : 0);
    let cursor = -span / 2;
    const centers: number[] = [];
    cfg.forEach((k, gi) => {
      const cx = cursor + k.w / 2;
      centers.push(cx);
      cursor += k.w + GAP;
      const { ids, tiers, per, BW, w } = k;
      // Khung kệ: chân tủ lạnh, tấm lưng, trụ thép, mái đèn
      mesh(g, G.box(w + 0.2, 0.4, 1.3), 0x2a2f34, { p: [cx, 0.2, -2.45] });
      mesh(g, G.box(w + 0.24, 0.05, 1.34), 0x8a949a, { p: [cx, 0.42, -2.45], cast: false });
      mesh(g, G.box(w + 0.2, 3.3, 0.06), 0x242a2f, { p: [cx, 2.05, -3.5] });
      for (const x of [-w / 2 - 0.05, w / 2 + 0.05]) mesh(g, G.box(0.07, 3.2, 0.07), STEEL, { p: [cx + x, 2.0, -3.4] });
      mesh(g, G.box(w + 0.3, 0.14, 1.4), 0x2a2f34, { p: [cx, 3.62, -2.9] });
      mesh(g, G.box(w - 0.4, 0.05, 0.12), new THREE.MeshBasicMaterial({ color: 0xf4fbff }), { p: [cx, 3.5, -2.4], cast: false, receive: false });
      for (let r = 0; r < tiers; r++) mesh(g, G.box(w + 0.1, 0.06, 0.95), STEEL, { p: [cx, TIER_Y[r] - 0.07, TIER_Z[r] - 0.2], r: [TILT, 0, 0], cast: false }); // tấm đỡ
      ids.forEach((id, i) => {
        const r = Math.floor(i / per);
        const c = i % per;
        const rowCount = r === tiers - 1 ? ids.length - r * per : per;
        const x = cx + (c - (rowCount - 1) / 2) * BW;
        const tray = group(g, { p: [x, TIER_Y[r], TIER_Z[r]], r: [TILT, 0, 0] });
        tray.userData.pick = { type: 'goods', id } satisfies Pick;
        const col = (c + r + gi) % 2 ? 0xb98a55 : 0x9a6f3f; // rổ mây
        mesh(tray, G.box(BW - 0.05, 0.05, TD), col, { p: [0, 0, 0] });
        mesh(tray, G.box(BW - 0.05, 0.16, 0.05), col, { p: [0, 0.07, TD / 2 - 0.02] }); // thành trước thấp
        for (const sx of [-1, 1]) mesh(tray, G.box(0.05, 0.22, TD), col, { p: [sx * (BW / 2 - 0.05), 0.1, 0] });
        mesh(tray, G.box(BW - 0.05, 0.26, 0.05), col, { p: [0, 0.12, -TD / 2 + 0.02] });
        const item = this.game.content.items.get(id);
        let n = 0;
        const put = (px: number, py: number, pz: number) => {
          const { obj } = goodsPiece(id, item.icon, 0.52 * kk, n, 0.06 + py, 0.06 + py, false, 1.1);
          obj.position.set(px, 0.06 + py, pz);
          if (obj.type !== 'Sprite') obj.rotation.z = Math.sin(n * 2.3) * 0.14;
          tray.add(obj);
          n++;
        };
        const kk = Math.min(1, BW / 1.15); // khay hẹp: món nhỏ lại + sát nhau hơn
        const cols = BW >= 1.4 ? 4 : 3;
        for (let iz = 0; iz < 3; iz++) for (let ix = 0; ix < cols; ix++) put((ix - (cols - 1) / 2) * 0.33 * kk, 0, (iz - 1) * 0.27 - 0.08);
        for (let iz = 0; iz < 2; iz++) for (let ix = 0; ix < cols - 1; ix++) put((ix - (cols - 2) / 2) * 0.36 * kk, 0.18, (iz - 0.5) * 0.27 - 0.1);
                mergeStatic(tray);
        this.priceTag(tray, id, [0, -0.12, TD / 2 + 0.2], BW - 0.3, -0.6, 1.15);
      });
    });
    // Cậu Ba đứng giữa hai kệ (hoặc cuối kệ nếu chỉ một), tạp dề nhựa xanh; bàn inox + cân bàn điện tử
    const vx = cfg.length > 1 ? centers[0] + cfg[0].w / 2 + GAP / 2 : centers[0] + cfg[0].w / 2 + 1.1;
    const vendor = makePerson(LOOKS[(index * 3 + 5) % LOOKS.length], 'straw', adultShape(index * 3 + 5));
    vendor.position.set(vx, 0, -2.7);
    vendor.scale.setScalar(1.25);
    mesh(vendor, G.box(0.44, 0.55, 0.05), 0x2f6fb3, { p: [0, 0.55, 0.19], cast: false });
    g.add(vendor);
    this.vendor = vendor;
    mesh(g, G.box(1.2, 0.05, 0.7), 0xc8d0d5, { p: [vx, 0.9, -1.85] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(g, G.cyl(0.03, 0.03, 0.9, 6), 0xaab4ba, { p: [vx + sx * 0.54, 0.45, -1.85 + sz * 0.3] });
    const sc = group(g, { p: [vx, 0.925, -1.85] });
    mesh(sc, G.box(0.6, 0.06, 0.45), 0xe6ecef, { p: [0, 0.03, 0.02] });
    mesh(sc, G.cyl(0.03, 0.03, 0.4, 6), 0xaab4ba, { p: [0.24, 0.26, -0.18] });
    mesh(sc, G.box(0.28, 0.17, 0.07), 0x2a2d30, { p: [0.24, 0.52, -0.18] });
    mesh(sc, G.box(0.22, 0.09, 0.01), new THREE.MeshBasicMaterial({ color: 0x7be07a }), { p: [0.24, 0.54, -0.14], cast: false });
    for (let i = 0; i < 3; i++) mesh(sc, G.sphere(0.075, 8, 6), 0xd8402f, { p: [-0.12 + i * 0.1, 0.13, 0.04 + (i % 2) * 0.05], s: [1, 0.85, 1] });
    // Pallet thùng chồng ở hai đầu + xe nâng tay vàng
    for (const sx of [-1, 1]) {
      const px = sx * (span / 2 + 2.2);
      mesh(g, G.box(0.9, 0.14, 0.9), 0xb98a55, { p: [px, 0.07, -1.8] });
      for (let u = 0; u < 4; u++) this.dmCrate(g, [px, 0.14 + u * 0.26, -1.8], 0.8, 0.8, 0.26, sx * (u - 1.5) * 0.04, u % 2 ? 0xd9d6cb : 0x2f6fb3, []);
    }
    const jack = group(g, { p: [-span / 2 - 1.2, 0, -0.5], r: [0, 0.35, 0] });
    for (const sx of [-1, 1]) mesh(jack, G.box(0.14, 0.1, 1.1), 0xf0c030, { p: [sx * 0.22, 0.09, 0] });
    mesh(jack, G.box(0.6, 0.12, 0.2), 0xf0c030, { p: [0, 0.2, 0.55] });
    mesh(jack, G.cyl(0.03, 0.03, 0.9, 6), 0x2a2a2a, { p: [0, 0.65, 0.6], r: [-0.25, 0, 0] });
    mesh(jack, G.box(0.35, 0.05, 0.05), 0x2a2a2a, { p: [0, 1.1, 0.68], cast: false });
    const sx = span / 2 + 0.4;
    this.addShoppers(index, [[-sx, 0.6, Math.PI / 2 + 0.3], [sx, 0.2, -Math.PI / 2 - 0.3]], [0, 0.8, 2.2]);
  }

  /** Bể kính: khung, nước xanh trong, cát + rong dưới đáy, bọt khí, hải sản bơi; biển giá trước bể. Bấm bể → mua (Pick 'goods'). */
  private buildTank(id: string, p: V3, rotY: number, phase: number, o?: { W?: number; D?: number; H?: number; base?: number; stand?: number; tagY?: number; tagTop?: boolean; frame?: number; tile?: boolean }): void {
    const { game } = this;
    const item = game.content.items.get(id);
    const def = game.content.stalls.get(this.stallId!);
    const W = o?.W ?? 2.3;
    const D = o?.D ?? 1.0;
    const H = o?.H ?? 0.95;
    const base = o?.base ?? 0.62; // chân bể
    const tank = group(this.content, { p, r: [0, rotY, 0] });
    tank.userData.pick = { type: 'goods', id } satisfies Pick;
    // Chân bể (tủ gỗ) + đáy
    mesh(tank, G.box(W + 0.12, base, D + 0.12), o?.stand ?? 0x5d7f8f, { p: [0, base / 2, 0] });
    if (o?.tile && base > 0.3) { // chân bể ốp gạch men trắng: mạch xám + dải gạch nâu mép trên
      const fz = (D + 0.12) / 2 + 0.003;
      const nx = Math.max(1, Math.round(W / 0.3));
      for (let i = 1; i < nx; i++) mesh(tank, G.box(0.012, base, 0.008), 0xc3c8c9, { p: [-(W + 0.12) / 2 + ((W + 0.12) / nx) * i, base / 2, fz], cast: false });
      mesh(tank, G.box(W + 0.12, 0.012, 0.008), 0xc3c8c9, { p: [0, base / 2, fz], cast: false });
      mesh(tank, G.box(W + 0.13, 0.08, 0.012), 0xb97a45, { p: [0, base - 0.05, fz], cast: false });
    }
    mesh(tank, G.box(W, 0.08, D), 0x2f78c4, { p: [0, base + 0.04, 0] }); // đáy ốp gạch men xanh
    for (let i = 1; i < 9; i++) mesh(tank, G.box(0.01, 0.002, D), 0x6fb0ec, { p: [-W / 2 + (W / 9) * i, base + 0.082, 0], cast: false });
    for (let i = 1; i < 5; i++) mesh(tank, G.box(W, 0.002, 0.01), 0x6fb0ec, { p: [0, base + 0.082, -D / 2 + (D / 5) * i], cast: false });
    // Nước + khung kính
    const water = mesh(tank, G.box(W - 0.04, H - 0.12, D - 0.04), WATER, { p: [0, base + (H - 0.12) / 2 + 0.02, 0], cast: false, receive: false });
    water.renderOrder = -1;
    const top = base + H;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(tank, G.box(0.05, H, 0.05), (o?.frame ?? 0x2f4f5f), { p: [(sx * W) / 2, base + H / 2, (sz * D) / 2], cast: false });
    for (const sz of [-1, 1]) for (const y of [base + 0.02, top]) mesh(tank, G.box(W, 0.05, 0.05), (o?.frame ?? 0x2f4f5f), { p: [0, y, (sz * D) / 2], cast: false });
    for (const sx of [-1, 1]) for (const y of [base + 0.02, top]) mesh(tank, G.box(0.05, 0.05, D), (o?.frame ?? 0x2f4f5f), { p: [(sx * W) / 2, y, 0], cast: false });
    const hs = Math.min(1, H / 0.95); // bể thấp thì rong, cá nhỏ lại cho vừa
    // Rong, đá dưới đáy
    for (let k = 0; k < 3; k++) {
      const x = -0.8 + k * 0.8 + (phase % 0.3);
      mesh(tank, G.cone(0.06, (0.45 + (k % 2) * 0.2) * hs, 5), 0x3f9b5a, { p: [x, base + 0.3 * hs, -0.25 + (k % 2) * 0.15], cast: false });
      mesh(tank, G.ico(0.09, 0), 0x9a9a9a, { p: [x + 0.25, base + 0.12, 0.2], cast: false });
    }
    // Máy sủi oxy ở góc + bọt khí
    mesh(tank, G.cyl(0.04, 0.04, H - 0.1, 6), 0xdfe8ec, { p: [W / 2 - 0.15, base + H / 2, -D / 2 + 0.12], cast: false });
    for (let k = 0; k < 5; k++) {
      const b = mesh(tank, G.sphere(0.035, 6, 5), 0xffffff, { p: [W / 2 - 0.15, base + 0.1, -D / 2 + 0.15], cast: false });
      this.bubbles.push({ obj: b, y0: base + 0.1, h: H - 0.25, phase: k / 5 + phase });
    }
    // Hải sản bơi: vài con ở các độ sâu khác nhau
    // Dùng đúng model nguyên liệu (cùng hình với icon bảng giá); ốc / sò nằm dưới đáy bò chậm, cá tôm mực bơi giữa nước
    const crawl = SHELLS.has(id);
    for (let k = 0; k < 4; k++) {
      const size = ((crawl ? 0.42 : 0.62) - (k % 2) * 0.06) * Math.min(1, hs * 1.15);
      const live = tankModel(id);
      let s: THREE.Object3D;
      if (live) {
        const box = new THREE.Box3().setFromObject(live);
        const dim = box.getSize(new THREE.Vector3());
        const sc = size / Math.max(dim.x, dim.y, dim.z, 0.01);
        s = group(null);
        live.scale.setScalar(sc);
        live.position.y = crawl ? -box.min.y * sc : (-(box.min.y + box.max.y) * sc) / 2;
        s.add(live);
      } else s = emojiSprite(item.icon, size);
      tank.add(s);
      const y = crawl ? base + 0.08 : base + 0.3 * hs + (k % 3) * 0.18 * hs;
      this.swimmers.push({ obj: s, x: 0, y, range: W / 2 - 0.35, speed: (crawl ? 0.08 : 0.6) + (k % 3) * (crawl ? 0.04 : 0.25), phase: phase * 2 + k * 1.7, size: live ? 0 : size, crawl });
      s.position.z = ((k % 2) - 0.5) * D * 0.5;
    }
    // Biển giá dán trước bể
    const price = priceOf(game.ctx, def.id, id);
    const factor = game.state.market.priceFactor[id] ?? 1;
    const tagColor = factor > 1.08 ? '#c0392b' : factor < 0.92 ? '#2f8f3a' : '#3b2a1e';
    const tag = o?.tagTop
      ? group(tank, { p: [0, base + H + 0.1, D / 2 + 0.18], r: [-1.05, 0, 0], s: [0.78, 0.78, 0.78] }) // biển nghiêng gác trên mép bể (bể bậc thang: bể sau cao hơn nên đọc được hết)
      : group(tank, { p: [0, o?.tagY ?? base / 2, D / 2 + 0.07] });
    mesh(tag, G.box(1.5, 0.42, 0.03), 0xffffff);
    const label = signText(`${item.name} · ${price} xu`, tagColor, 1.4, 0.36);
    label.position.z = 0.02;
    tag.add(label);
  }

  /** Vách sau ốp gạch men trắng kẻ ô (đè lên mặt vải bạt, dưới bảng tên). */
  private tileBackWall(): void {
    const g = this.content;
    const WZ = -4.115;
    mesh(g, G.box(9.9, 4.8, 0.02), 0xf4f6f4, { p: [0, 2.5, WZ], cast: false });
    for (let i = 1; i < 25; i++) mesh(g, G.box(0.012, 4.8, 0.035), 0xcfd6d6, { p: [-4.95 + (9.9 / 25) * i, 2.5, WZ + 0.003], cast: false });
    for (let i = 1; i < 12; i++) mesh(g, G.box(9.9, 0.012, 0.035), 0xcfd6d6, { p: [0, 0.1 + (4.8 / 12) * i, WZ + 0.003], cast: false });
  }

  /** Vách sau sơn cũ (chợ bình dân): xanh lá nhạt bạc màu, chỉ vài mảng đậm nhạt rất nhẹ, hơi ố ở chân tường, vài vết nứt mảnh. */
  private oldPaintWall(): void {
    const w = group(this.content, { p: [0, 0, -4.115] });
    let seed = 5;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    mesh(w, G.box(9.9, 4.8, 0.02), 0x8fc3ae, { p: [0, 2.5, 0], cast: false });
    const TONES = [0x98c9b5, 0x86baa5, 0xa1cfbc, 0x8cbfaa];
    for (let i = 0; i < 10; i++) { // mảng đậm nhạt rất nhẹ, to
      const pw = 1.6 + rnd() * 1.8;
      const ph = 0.9 + rnd() * 1.2;
      mesh(w, G.sphere(1, 10, 6), TONES[i % 4], { s: [pw, ph, 0.004], p: [(rnd() - 0.5) * (9.9 - 2 * pw), 0.3 + ph + rnd() * (4.4 - 2 * ph), 0.011 + 0.0008 * i], cast: false });
    }
    for (let i = 0; i < 4; i++) mesh(w, G.sphere(1, 8, 5), 0x9fa57a, { s: [0.6 + rnd() * 0.8, 0.3 + rnd() * 0.3, 0.004], p: [(rnd() - 0.5) * 8.4, 0.5 + rnd() * 0.8, 0.03 + 0.0008 * i], cast: false }); // ố vàng nhạt chân tường
    for (let i = 0; i < 3; i++) mesh(w, G.box(0.6 + rnd() * 0.9, 0.01, 0.01), 0x7d8f84, { p: [(rnd() - 0.5) * 8.0, 0.9 + rnd() * 1.0, 0.045], r: [0, 0, (rnd() - 0.5) * 0.3], cast: false }); // vết nứt mảnh
    mesh(w, G.box(9.9, 0.14, 0.04), 0x5f7068, { p: [0, 0.17, 0.05], cast: false }); // chân tường
    mesh(w, G.box(0.56, 0.7, 0.05), 0x4a5a52, { p: [3.7, 2.4, 0.03], cast: false }); // hộp điện lõm
    mesh(w, G.box(0.44, 0.58, 0.03), 0x6a6050, { p: [3.7, 2.4, 0.06], cast: false });
    mergeStatic(w);
  }

  /** Mảng lưới đánh cá treo: khung dây thừng + các sợi lưới đan ô vuông, vài phao nổi ở mép dưới. */
  private fishNet(p: V3, w: number, h: number, tilt: number): void {
    const net = group(this.content, { p, r: [0, 0, tilt] });
    const ROPE = 0xcdbf9a;
    mesh(net, G.cyl(0.03, 0.03, w, 6), 0xb59d6a, { p: [0, 0, 0], r: [0, 0, Math.PI / 2], cast: false }); // dây thừng treo
    const nx = Math.round(w / 0.2);
    const ny = Math.round(h / 0.2);
    for (let i = 0; i <= nx; i++) mesh(net, G.box(0.014, h * (0.92 - (i % 3) * 0.08), 0.014), ROPE, { p: [-w / 2 + (w / nx) * i, -h * (0.92 - (i % 3) * 0.08) / 2, 0], cast: false });
    for (let j = 1; j <= ny; j++) mesh(net, G.box(w * (1 - j / (ny * 2.5)), 0.014, 0.014), ROPE, { p: [0, -(h / ny) * j * 0.92, 0], cast: false });
    for (let i = 0; i < 3; i++) mesh(net, G.sphere(0.07, 8, 6), i % 2 ? 0xe2574c : 0xf6efe0, { p: [-w / 3 + i * (w / 3), -h * 0.9, 0.03], cast: false }); // phao
  }

  /**
   * Sạp hải sản: MỘT hồ kính kim tự tháp (tối đa 3 tầng, tầng trên nhỏ hơn và lùi vào) đựng TẤT CẢ hàng - cá, tôm, mực lẫn ốc, sò, hàu
   * (ốc sò bò dưới đáy); đáy xanh dương, ống PVC trắng + van đỏ ở mép; mỗi ngăn kính một loài, biển giá gác trên mép ngăn, bấm ngăn → mua
   * (Pick 'goods'). Hồ dựa trái vách gạch trắng, góc phải là chỗ người bán + cân điện tử + thùng đá; lưới đánh cá treo hai góc.
   */
  private buildTanks(def: StallDef, index: number): void {
    const g = this.content;
    const items = this.stock(def);
    const binh = this.isBinh(def);
    if (!binh) this.tileBackWall();
    const n = items.length;
    const SPLIT: Record<number, number[]> = { 5: [3, 2], 6: [4, 2], 7: [4, 3], 8: [5, 3], 9: [5, 3, 1], 10: [5, 4, 1], 11: [5, 4, 2], 12: [5, 4, 3], 13: [5, 5, 3], 14: [5, 5, 4] };
    const counts = n <= 4 ? [n] : SPLIT[Math.min(n, 14)];
    const BACK = -3.95;
    const DEPTH = [3.5, 2.6, 1.7];
    const YS = [0, 1.2, 1.93];
    const BASE = [0.55, 0.08, 0.08];
    // Bề ngang từng tầng: tầng dưới theo số ngăn (tối đa gần hết bề ngang sạp), tầng trên hẹp hơn tầng dưới 1 m
    const widths: number[] = [];
    counts.forEach((c, t) => widths.push(t === 0 ? Math.min(9.6, c * 1.9) : Math.min(c * 1.6, widths[t - 1] - 1.0)));
    const BW = widths[0];
    const CX = 0;
    let k = 0;
    counts.forEach((c, t) => {
      const cw = widths[t] / c;
      for (let i = 0; i < c; i++, k++) {
        this.buildTank(items[k], [CX + (i - (c - 1) / 2) * cw, YS[t], BACK + DEPTH[t] / 2], 0, k * 0.37, { W: cw, D: DEPTH[t], H: 0.65, base: BASE[t], stand: binh ? 0xf5f2ea : 0x2d6fb8, frame: 0xe3eef2, tagTop: true, tile: binh });
      }
    });
    // Ống PVC trắng chạy dọc mép trước tầng dưới + van đỏ + mấy đoạn ống đứng
    const pz = BACK + DEPTH[0] + 0.03;
    mesh(g, G.cyl(0.04, 0.04, BW, 8), 0xeef2f4, { p: [CX, 1.5, pz], r: [0, 0, Math.PI / 2], cast: false });
    for (let i = 0; i <= 4; i++) {
      const px = CX - BW / 2 + (BW / 4) * i;
      mesh(g, G.cyl(0.035, 0.035, 0.5, 6), 0xeef2f4, { p: [px, 0.72, pz], cast: false });
      mesh(g, G.box(0.14, 0.04, 0.04), 0xd9453a, { p: [px, 0.72, pz], cast: false }); // tay van
    }
    // Người bán đứng ra phía trước hồ (góc phải) cùng cái cân điện tử để hồ chiếm trọn bề ngang
    // Người bán ủng + tạp dề xanh
    const vendor = makePerson(LOOKS[(index * 3 + 5) % LOOKS.length], 'none', { ...adultShape(index * 3 + 5), width: 1.25, hair: 'bun' });
    vendor.position.set(3.95, 0, 0.5);
    vendor.scale.setScalar(1.25);
    mesh(vendor, G.box(0.42, 0.5, 0.05), 0x3f6f8f, { p: [0, 0.55, 0.19], cast: false }); // tạp dề
    g.add(vendor);
    this.vendor = vendor;
    // Cân điện tử màu vàng đồng trên ghế đẩu nhựa: thân, màn hình LCD, bàn phím, khay inox
    const scale = group(g, { p: [3.1, 0, 0.45] });
    mesh(scale, G.cyl(0.22, 0.26, 0.5, 10), 0x2f6fb0, { p: [0, 0.25, 0] }); // ghế đẩu nhựa
    mesh(scale, G.box(0.5, 0.16, 0.36), 0xd9b64e, { p: [0, 0.58, 0] }); // thân cân
    mesh(scale, G.box(0.28, 0.07, 0.02), 0x2d4a7a, { p: [-0.06, 0.62, 0.19], cast: false }); // LCD
    mesh(scale, G.box(0.1, 0.07, 0.02), 0xf6efe0, { p: [0.16, 0.62, 0.19], cast: false }); // phím
    mesh(scale, G.box(0.46, 0.03, 0.32), 0xc8d0d5, { p: [0, 0.7, -0.02] }); // khay inox
    mesh(scale, G.box(0.4, 0.01, 0.26), 0xe6ecef, { p: [0, 0.72, -0.02], cast: false });
    const needle = new THREE.Group(); // cân điện tử không có kim - giữ chỗ cho vòng cử động của người bán
    scale.add(needle);
    const held = makeIngredient('shrimp')!;
    held.scale.setScalar(1.6);
    held.position.set(0, -0.32, 0.06);
    held.visible = false;
    (vendor.userData.rig.armR as THREE.Object3D).add(held);
    this.weigh = { needle, held, toScale: Math.atan2(3.1 - vendor.position.x, 0.45 - vendor.position.z) };
    this.vendorMode = 'weigh';
    const onScale = emojiSprite('🦐', 0.3);
    onScale.position.set(0, 0.86, -0.02);
    scale.add(onScale);
    // Thùng gỗ đai sắt đựng đá lạnh + gáo, một thùng nước
    const barrels: [number, number, number][] = [[4.65, 0.4, 0xeaf6fb]];
    for (const [x, z, fill] of barrels) {
      const b = group(g, { p: [x, 0, z] });
      mesh(b, G.cyl(0.34, 0.3, 0.62, 14), 0x8a5a35, { p: [0, 0.31, 0] });
      for (const by of [0.14, 0.48]) mesh(b, G.torus(0.33, 0.014, 4, 16), 0x3a3f44, { p: [0, by, 0], r: [Math.PI / 2, 0, 0], cast: false });
      mesh(b, G.cyl(0.3, 0.3, 0.02, 14), fill, { p: [0, 0.6, 0], cast: false });
      mesh(b, G.cyl(0.012, 0.012, 0.5, 5), 0xc8d0d5, { p: [0.15, 0.78, 0.05], r: [0.3, 0, -0.4], cast: false }); // gáo
    }
    // Lưới đánh cá treo hai góc phía trên
    this.fishNet([-4.0, 3.7, -3.8], 1.8, 1.4, 0.06);
    this.fishNet([4.0, 3.7, -3.8], 1.8, 1.4, -0.06);
    // Vũng nước trên sàn
    mesh(g, G.cyl(0.6, 0.6, 0.01, 16), WATER, { p: [0.4, 0.06, -0.1], s: [1.6, 1, 0.6], cast: false, receive: false });
  }

  /** Biển giá nhỏ (chữ đổi màu theo giá hôm nay) gắn vào `parent`. */
  private priceTag(parent: THREE.Object3D, id: string, p: V3, w: number, tilt = -0.35, scale = 1): void {
    const { game } = this;
    const item = game.content.items.get(id);
    const price = priceOf(game.ctx, this.stallId!, id);
    const factor = game.state.market.priceFactor[id] ?? 1;
    const color = factor > 1.08 ? '#c0392b' : factor < 0.92 ? '#2f8f3a' : '#3b2a1e';
    const tag = group(parent, { p, r: [tilt, 0, 0], s: scale });
    mesh(tag, G.box(w + 0.08, 0.4, 0.03), 0xffffff);
    const name = signText(item.name, '#3b2a1e', w, 0.22);
    name.position.set(0, 0.08, 0.02);
    tag.add(name);
    const cost = signText(`${price} xu`, color, w * 0.7, 0.17);
    cost.position.set(0, -0.09, 0.02);
    tag.add(cost);
  }

  /** Một món treo móc: heo cả nửa con (mỡ + da + xương sườn), bò sẫm vân mỡ, xúc xích xâu từng chuỗi, gà nguyên con. */
  private meatSlab(parent: THREE.Object3D, id: string, x: number, k: number): void {
    const STEEL = 0xaab4ba;
    const hang = group(parent, { p: [x, 0, 0] });
    mesh(hang, G.torus(0.04, 0.01, 4, 10), STEEL, { r: [0, Math.PI / 2, 0], cast: false }); // vòng trượt quanh thanh
    mesh(hang, G.torus(0.05, 0.012, 4, 10, Math.PI * 1.4), STEEL, { p: [0, -0.1, 0], r: [0, Math.PI / 2, 0], cast: false }); // móc chữ S
    mesh(hang, G.cyl(0.01, 0.01, 0.14, 4), STEEL, { p: [0, -0.14, 0], cast: false });
    const body = group(hang, { p: [0, -0.22, 0], r: [0, ((k % 3) - 1) * 0.45, (k % 2 ? 1 : -1) * 0.04] });
    const len = 0.7 + (k % 3) * 0.1;
    if (id === 'pork') {
      mesh(body, G.box(0.22, len, 0.1), 0xea8f96, { p: [0, -len / 2, 0] }); // nạc
      mesh(body, G.box(0.06, len, 0.115), 0xfbe6d6, { p: [-0.1, -len / 2, 0], cast: false }); // lớp mỡ mép trái
      mesh(body, G.box(0.025, len, 0.12), 0xf2c49b, { p: [0.115, -len / 2, 0], cast: false }); // da mép phải
      for (let r = 0; r < 5; r++) mesh(body, G.box(0.17, 0.028, 0.012), 0xfff3e6, { p: [0.01, -0.22 - r * (len - 0.3) / 4, 0.056], r: [0, 0, 0.14], cast: false }); // xương sườn
    } else if (id === 'beef') {
      mesh(body, G.box(0.24, len * 0.85, 0.14), 0xa8333a, { p: [0, -len * 0.425, 0] });
      mesh(body, G.box(0.25, 0.06, 0.15), 0xf6efe0, { p: [0, -0.03, 0], cast: false }); // mỡ phủ đầu tảng
      for (let r = 0; r < 3; r++) mesh(body, G.box(0.2, 0.025, 0.012), 0xf3e2d0, { p: [0, -0.18 - r * 0.15, 0.076], r: [0, 0, (r - 1) * 0.15], cast: false }); // vân mỡ
      mesh(body, G.sphere(0.05, 8, 6), 0xf6f0e4, { p: [0, -len * 0.85 - 0.02, 0.01] }); // đầu xương
    } else if (id === 'sausage') {
      for (const s of [-1, 1]) {
        for (let n = 0; n < 5; n++) mesh(body, G.capsule(0.045, 0.1), 0xa23a2a, { p: [s * 0.06, -0.12 - n * 0.14, 0] });
        for (let n = 0; n < 4; n++) mesh(body, G.cyl(0.005, 0.005, 0.05, 3), 0xe8d8b8, { p: [s * 0.06, -0.19 - n * 0.14, 0], cast: false });
      }
      mesh(body, G.cyl(0.006, 0.006, 0.12, 3), 0xe8d8b8, { p: [0, -0.03, 0], r: [0, 0, Math.PI / 2], cast: false }); // dây xỏ
      mesh(body, G.cyl(0.006, 0.006, 0.12, 3), 0xe8d8b8, { p: [0, -0.74, 0], r: [0, 0, Math.PI / 2], cast: false });
    } else if (id !== 'chicken' && id !== 'whole_chicken') {
      const m = makeIngredient(id);
      if (m) {
        const dim = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3());
        m.scale.setScalar(0.5 / Math.max(dim.x, dim.y, dim.z, 0.01));
        m.rotation.set(Math.PI / 2, 0, Math.PI / 2); // treo dọc
        m.position.y = -0.28;
        body.add(m);
      }
    } else {
      body.scale.setScalar(0.75);
      mesh(body, G.sphere(0.18, 12, 10), 0xf6d8a8, { p: [0, -0.24, 0], s: [1, 1.3, 0.9] });
      for (const s of [-1, 1]) mesh(body, G.capsule(0.05, 0.14), 0xf6d8a8, { p: [s * 0.1, -0.02, 0.02], r: [0, 0, s * 0.3] }); // đùi gà treo ngược
      mesh(body, G.sphere(0.07, 8, 6), 0xf6d8a8, { p: [0, -0.5, 0.02] });
    }
  }

  /**
   * Sạp thịt: bàn inox dài; nửa bên trái có giá treo inox với các tảng thịt (mỗi loại một cụm, bấm → mua, biển giá trên mép bàn);
   * nửa bên phải là cái thớt gỗ to (có dao phay, vài miếng thịt đang chặt) và cái cân thịt. Người bán đứng sau thớt.
   */
  private buildButcher(def: StallDef, index: number, binh = false, jp = false): number {
    const g = this.content;
    const STEEL = 0xc8d0d5;
    const L = 7.2;
    const D = 1.2;
    const H = 0.95;
    const z0 = -1.4;
    // Bàn inox: mặt bàn, viền, chân, kệ dưới
    if (binh) this.tileBlock(0, z0, L, D, H + 0.03); // một khối bê tông ốp gạch trắng, không chân không kệ
    else {
    mesh(g, G.box(L, 0.06, D), STEEL, { p: [0, H, z0] });
    mesh(g, G.box(L, 0.12, 0.04), 0xaab4ba, { p: [0, H - 0.06, z0 + D / 2] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(g, G.cyl(0.035, 0.035, H, 6), 0xaab4ba, { p: [sx * (L / 2 - 0.15), H / 2, z0 + sz * (D / 2 - 0.12)] });
    mesh(g, G.box(L - 0.3, 0.04, D - 0.25), 0xb6bfc5, { p: [0, 0.25, z0] }); // kệ dưới
    for (let i = 0; i < 4; i++) mesh(g, G.box(0.5, 0.3, 0.4), 0xffffff, { p: [-2.8 + i * 1.6, 0.42, z0], cast: false }); // thùng xốp đá dưới kệ
    }

    if (!binh) this.tileBackWall();
    // Bàn inox dài sát vách sau, có máy xay thịt công nghiệp + khay thịt xay + thau (không bấm mua, chỉ để nhìn)
    const bz = -3.7;
    const BH = 1.1;
    mesh(g, G.box(6.2, 0.06, 0.8), STEEL, { p: [0, BH, bz] });
    mesh(g, G.box(6.2, 0.1, 0.03), 0xaab4ba, { p: [0, BH - 0.07, bz + 0.4] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(g, G.cyl(0.035, 0.035, BH, 6), 0xaab4ba, { p: [sx * 3.0, BH / 2, bz + sz * 0.32] });
    mesh(g, G.box(6.0, 0.04, 0.66), 0xb6bfc5, { p: [0, 0.28, bz] });
    for (let i = 0; i < 3; i++) mesh(g, G.box(0.55, 0.3, 0.4), 0xffffff, { p: [-2.1 + i * 0.75, 0.45, bz], cast: false }); // thùng xốp dưới kệ
    if (!binh) {
    const gr = group(g, { p: [2.2, BH + 0.03, bz], s: [1.5, 1.5, 1.5] });
    mesh(gr, G.box(0.9, 0.06, 0.6), 0x8e979d, { p: [0, 0.03, 0] }); // đế
    mesh(gr, G.box(0.5, 0.5, 0.46), 0xdfe5e8, { p: [-0.15, 0.31, 0] }); // thân động cơ
    mesh(gr, G.box(0.52, 0.06, 0.48), 0x9aa3a8, { p: [-0.15, 0.58, 0] });
    mesh(gr, G.cyl(0.14, 0.14, 0.3, 14), 0xc9d1d5, { p: [0.22, 0.28, 0.02], r: [0, 0, Math.PI / 2] }); // ống xay nằm ngang
    mesh(gr, G.cyl(0.17, 0.17, 0.05, 14), 0x9aa3a8, { p: [0.4, 0.28, 0.02], r: [0, 0, Math.PI / 2] }); // đĩa lưỡi dao
    mesh(gr, G.cyl(0.3, 0.12, 0.22, 16), 0xe9eef0, { p: [0.18, 0.55, 0.02] }); // phễu
    mesh(gr, G.torus(0.3, 0.02, 4, 16), 0xaab4ba, { p: [0.18, 0.66, 0.02], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(gr, G.box(0.2, 0.08, 0.14), 0xa8333a, { p: [0.18, 0.7, 0.02], r: [0, 0.3, 0] }); // thịt trong phễu
    mesh(gr, G.cyl(0.04, 0.04, 0.12, 8), 0x2e7d32, { p: [-0.2, 0.34, 0.24], r: [Math.PI / 2, 0, 0] }); // nút bật xanh
    mesh(gr, G.cyl(0.04, 0.04, 0.12, 8), 0xc0392b, { p: [-0.08, 0.34, 0.24], r: [Math.PI / 2, 0, 0] }); // nút tắt đỏ
    mesh(gr, G.box(0.28, 0.05, 0.02), 0x3a3f44, { p: [-0.15, 0.46, 0.235], cast: false }); // tấm nhãn máy
    for (const sz of [-1, 1]) mesh(gr, G.cyl(0.03, 0.03, 0.16, 6), 0x6b7378, { p: [-0.38, 0.1, sz * 0.2] }); // chân máy
    }
    const tray = group(g, { p: [0.9, BH + 0.03, bz + 0.08] });
    mesh(tray, G.box(0.7, 0.06, 0.45), 0xb6bfc5, { p: [0, 0.03, 0] });
    mesh(tray, G.box(0.64, 0.02, 0.39), 0xdfe6ea, { p: [0, 0.07, 0], cast: false });
    for (let i = 0; i < 5; i++) mesh(tray, G.sphere(0.1 - i * 0.008, 8, 6), 0xd9696f, { p: [-0.2 + i * 0.1, 0.1 + (i % 2) * 0.02, (i % 3 - 1) * 0.07], s: [1, 0.7, 1] }); // thịt xay
    const bowl = group(g, { p: [-0.5, BH + 0.03, bz + 0.05] });
    mesh(bowl, G.cyl(0.26, 0.18, 0.18, 14), 0xc8d0d5, { p: [0, 0.09, 0] });
    mesh(bowl, G.sphere(0.2, 10, 6), 0xe98a92, { p: [0, 0.17, 0], s: [1, 0.55, 1] });
    mesh(g, G.box(0.5, 0.05, 0.4), 0xb98a55, { p: [-1.6, BH + 0.055, bz] }); // thớt nhỏ
    mesh(g, G.box(0.3, 0.1, 0.2), 0xa8333a, { p: [-1.6, BH + 0.13, bz], r: [0, 0.3, 0] });
    mesh(g, G.cyl(0.2, 0.2, 0.01, 12), 0xdfe6ea, { p: [-2.3, BH + 0.04, bz], cast: false });

    // Hàng bày theo hạng quán (stallItems): 3 - 4 loại ở quán lề đường, thêm dần khi lên quán ăn / nhà hàng
    const items = this.stock(def);
    // Giá treo: từ mép trái tới giữa bàn, treo tối đa 4 loại "treo được" (gà nguyên con, chân giò, sườn, xúc xích, tảng bò / heo)
    const x1 = -L / 2 + 0.2;
    const x2 = jp ? 0.55 : -0.1; // tiệm Nhật: giá treo dài hơn
    const top = 2.55;
    for (const x of [x1, x2]) mesh(g, G.cyl(0.04, 0.04, top - H, 8), STEEL, { p: [x, H + (top - H) / 2, z0 - 0.3] });
    mesh(g, G.cyl(0.035, 0.035, x2 - x1, 8), STEEL, { p: [(x1 + x2) / 2, top, z0 - 0.3], r: [0, 0, Math.PI / 2] });
    // Treo dày như ngoài chợ: 5 cụm x 3 món; loại bán được (theo hạng quán) bấm để mua, chỗ còn lại treo thêm đồ cho đủ đầy
    const FILL = ['pork', 'beef', 'sausage', 'whole_chicken', 'pork', 'beef'];
    const NC = jp ? 6 : 5;
    const hung = HANG.filter((id) => items.includes(id)).slice(0, NC);
    const span = (x2 - x1) / NC;
    for (let i = 0; i < NC; i++) {
      const id = hung[i] ?? FILL[i];
      const cluster = group(g, { p: [x1 + span * (i + 0.5), top, z0 - 0.3] });
      if (hung[i]) cluster.userData.pick = { type: 'goods', id } satisfies Pick;
      for (let k = 0; k < 3; k++) this.meatSlab(cluster, id, (k - 1) * span * 0.34, k + i);
    }

    // Dưới giá treo: mâm inox bày mấy miếng thịt các loại còn lại (đủ mọi loại, chỉ để nhìn cho ngon, không bấm mua - mua ở tủ kính)
    const rest = def.items; // bày đủ mọi loại cho đẹp (không bán ở đây, không theo hạng)
    if (rest.length) {
      const mx = (x1 + x2) / 2;
      const mw = x2 - x1 - 0.2;
      mesh(g, G.box(mw, 0.03, 0.75), 0xdfe6ea, { p: [mx, H + 0.045, z0 - 0.05] });
      mesh(g, G.box(mw - 0.08, 0.01, 0.65), 0x9fd07a, { p: [mx, H + 0.065, z0 - 0.05], cast: false }); // lá chuối
      const n = Math.max(rest.length, 4);
      const step = (mw - 0.3) / n;
      for (let i = 0; i < n; i++) {
        const id = rest[i % rest.length];
        for (let k = 0; k < 2; k++) {
          const { obj } = goodsPiece(id, this.game.content.items.get(id).icon, 0.3, i + k, 0, 0, false, 1);
          obj.position.set(mx - (mw - 0.3) / 2 + step * (i + 0.5) + (k ? 0.06 : -0.04), H + 0.07 + k * 0.05, z0 - 0.05 + (k ? 0.16 : -0.14) + (i % 2) * 0.04);
          g.add(obj);
        }
      }
    }

    // Tủ kính bày thịt trước bàn: tối đa 6 khay mỗi hàng, cách nhau một khe; nhiều hàng thì xếp bậc thang (hàng sau cao hơn).
    // Biển giá cắm ngay mép trước từng khay (nghiêng lên cho dễ đọc) thay vì dồn hết xuống thân tủ.
    const GAP = 0.16;
    const ROW = 0.78;
    const plan = this.rowPlan(def, items, 9);
    const rows = plan.rows;
    const per = plan.per;
    const LC = L + this.grow();
    const tw = Math.min(1.05, (LC - 0.3 - GAP * (per - 1)) / per);
    const depth = rows * ROW + 0.2;
    const cz = z0 + D / 2 + depth / 2 + 0.05;
    const CH = 0.7;
    if (binh) this.tileBlock(0, cz - 0.025, LC, depth + 0.05, CH + 0.02); // liền khối với bàn sau, cùng ốp gạch trắng
    else {
    mesh(g, G.box(LC, CH, depth), 0xeef2f4, { p: [0, CH / 2, cz] }); // thân tủ
    mesh(g, G.box(LC + 0.04, 0.05, depth + 0.04), 0xaab4ba, { p: [0, CH, cz] }); // viền mặt tủ
    const glassMat = new THREE.MeshBasicMaterial({ color: 0xd8f1ff, transparent: true, opacity: 0.18, depthWrite: false });
    for (const sx of [-1, 1]) mesh(g, G.box(0.03, 0.3, depth), glassMat, { p: [sx * LC / 2, CH + 0.15, cz], cast: false, receive: false });
    }
    plan.order.forEach((id) => {
      const { row, col, count } = plan.at(id);
      const step = rows - 1 - row; // số bậc kê cao
      const tx = (col - (count - 1) / 2) * (tw + GAP);
      const tz = cz - depth / 2 + 0.1 + ROW * (row + 0.5) - 0.06;
      if (id.startsWith('#')) return this.zoneBadge(g, id.slice(1), [tx, CH + 0.03 + step * 0.16, tz], tw);
      const tray = group(g, { p: [tx, CH + 0.03 + step * 0.16, tz] });
      tray.userData.pick = { type: 'goods', id } satisfies Pick;
      if (step) mesh(tray, G.box(tw, step * 0.16, 0.36), 0xdfe6ea, { p: [0, -step * 0.08, 0], cast: false }); // bậc kê
      mesh(tray, G.box(tw, 0.03, 0.34), jp ? 0xc9a56b : 0xc8d0d5);
      mesh(tray, G.box(tw - 0.06, 0.01, 0.28), jp ? 0xf6f4ec : 0x9fd07a, { p: [0, 0.02, 0], cast: false }); // lá chuối lót khay (tiệm Nhật: giấy trắng + khay gỗ)
      const item = this.game.content.items.get(id);
      for (let k = 0; k < 2; k++) {
        const { obj, y } = goodsPiece(id, item.icon, Math.min(0.36, tw * 0.46), k, 0.03, 0.03, false, 1);
        obj.position.set((k - 0.5) * tw * 0.42, y, (k % 2) * 0.05 - 0.03);
        tray.add(obj);
      }
      if (jp) { // màng bọc thực phẩm phủ khay (không chặn tia bấm)
        const film = mesh(tray, G.box(tw - 0.03, 0.09, 0.31), new THREE.MeshBasicMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0.2, depthWrite: false }), { p: [0, 0.075, 0], cast: false, receive: false });
        film.raycast = () => undefined;
      }
      this.priceTag(tray, id, [0, 0.03, 0.4], tw - 0.04, -1.3);
    });

    // Nửa bên phải: thớt gỗ to + dao phay + miếng thịt đang chặt
    const board = group(g, { p: [1.3, H + 0.03, z0] });
    mesh(board, G.cyl(0.58, 0.6, 0.2, 20), 0xb98a55, { p: [0, 0.1, 0] });
    mesh(board, G.cyl(0.5, 0.5, 0.005, 20), 0xa77a45, { p: [0, 0.205, 0], cast: false }); // vân gỗ
    mesh(board, G.box(0.4, 0.1, 0.28), 0xa8333a, { p: [-0.1, 0.26, 0.05], r: [0, 0.4, 0] });
    mesh(board, G.box(0.18, 0.08, 0.2), 0xf0a1a1, { p: [0.25, 0.25, -0.18], r: [0, -0.3, 0] });

    // Dao thái dài nằm trên bàn + dao phay cắm trên thớt
    const knife = group(g, { p: [2.0, H + 0.04, z0 + 0.3], r: [0, 0.3, 0] });
    mesh(knife, G.box(0.56, 0.01, 0.075), 0xdfe6ea, { p: [0.12, 0, 0] }); // lưỡi
    mesh(knife, G.box(0.1, 0.01, 0.06), 0xc8d0d5, { p: [0.4, 0, -0.005], r: [0, -0.2, 0], cast: false }); // mũi dao thon lại
    mesh(knife, G.box(0.15, 0.03, 0.038), 0x2f2420, { p: [-0.25, 0.01, 0] }); // cán
    mesh(knife, G.box(0.02, 0.012, 0.045), 0xaab4ba, { p: [-0.17, 0.008, 0], cast: false }); // chốt
    const chop = group(board, { p: [0.32, 0.3, 0.2], r: [0.25, 0.4, 0.15] });
    mesh(chop, G.box(0.03, 0.12, 0.035), 0x3a2a1e, { p: [0, 0.14, 0] }); // cán
    mesh(chop, G.box(0.012, 0.2, 0.14), 0xdfe6ea, { p: [0, 0, 0] }); // lưỡi phay cắm xuống thớt

    if (binh && !jp) this.dialScale([2.75, H + 0.03, z0 - 0.05]);
    else {
    // Cân điện tử: đế trắng, màn hình + bàn phím nghiêng phía trước, khay inox có miếng thịt
    const sc = group(g, { p: [2.75, H + 0.03, z0 - 0.05] });
    mesh(sc, G.box(0.56, 0.13, 0.42), 0xe8ecee, { p: [0, 0.065, 0] }); // thân
    mesh(sc, G.box(0.58, 0.02, 0.44), 0xc8d0d5, { p: [0, 0.14, 0], cast: false });
    const pane = group(sc, { p: [0, 0.2, 0.16], r: [-0.55, 0, 0] }); // bảng điều khiển nghiêng
    mesh(pane, G.box(0.5, 0.05, 0.16), 0xdfe3e6);
    for (let i = 0; i < 3; i++) mesh(pane, G.box(0.14, 0.012, 0.04), i === 2 ? 0xf0c040 : 0xa9c9a0, { p: [-0.16 + i * 0.16, 0.03, -0.04], cast: false }); // 3 ô LCD: khối lượng / đơn giá / thành tiền
    for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) mesh(pane, G.box(0.055, 0.012, 0.03), c === 5 ? 0xe2574c : 0xf7f7f2, { p: [-0.21 + c * 0.082, 0.03, 0.015 + r * 0.04], cast: false }); // phím số
    for (const sx of [-1, 1]) mesh(sc, G.box(0.05, 0.12, 0.05), 0xaab4ba, { p: [sx * 0.2, 0.2, -0.1] }); // hai trụ đỡ khay
    mesh(sc, G.box(0.54, 0.035, 0.4), 0xc8d0d5, { p: [0, 0.29, -0.06] }); // khay inox
    mesh(sc, G.box(0.46, 0.01, 0.32), 0xe6ecef, { p: [0, 0.31, -0.06], cast: false }); // lòng khay
    mesh(sc, G.box(0.2, 0.08, 0.15), 0xa8333a, { p: [0, 0.36, -0.06], r: [0, 0.3, 0] }); // miếng thịt đang cân

    }

    if (jp) {
      this.jpNoren(1.3, 2.75, -3.8);
      this.addLamps([[-2.4, 4.3, -1.2], [2.4, 4.3, -1.2]], 5.9, false);
    }
    // Người bán đứng sau thớt, tạp dề trắng dính chút đỏ
    const vendor = makePerson(LOOKS[(index * 3 + 5) % LOOKS.length], 'none', { ...adultShape(index * 3 + 5), width: 1.2, hair: 'bun' });
    vendor.position.set(1.3, 0.32, z0 - 0.78); // đứng trên bục sát thớt: thấy rõ tay chặt thịt
    mesh(g, G.box(1.3, 0.32, 0.8), 0x8a6a4a, { p: [1.3, 0.16, z0 - 0.85] }); // bục gỗ
    vendor.scale.setScalar(1.25);
    mesh(vendor, G.box(0.42, 0.5, 0.05), 0xffffff, { p: [0, 0.55, 0.19], cast: false });
    mesh(vendor, G.sphere(0.04, 6, 5), 0xc0392b, { p: [0.08, 0.6, 0.22], cast: false });
    // Dao phay trong tay phải: cán nắm trong lòng bàn tay, lưỡi chĩa tới trước (theo cánh tay bổ xuống thớt)
    const cleaver = group(vendor.userData.rig.armR as THREE.Object3D, { p: [0, -0.3, 0.02], r: [Math.PI / 2, 0, 0] });
    mesh(cleaver, G.box(0.03, 0.12, 0.035), 0x3a2a1e, { p: [0, 0.02, 0] }); // cán
    mesh(cleaver, G.box(0.012, 0.2, 0.13), 0xdfe6ea, { p: [0, 0.17, 0.04] }); // lưỡi
    g.add(vendor);
    this.vendor = vendor;
    this.vendorMode = 'chop';
    return cz + depth / 2;
  }

  /**
   * Chợ cóc: 3 cây dù bạt cỡ lớn ghép lại làm mái (cao thấp lệch nhau, mép dù có diềm vải lượn răng cưa), cột dù sắt đứng sau lưng sạp.
   */
  /** Chợ cóc dùng chung: vách sau là mảng tôn sóng cũ chắp vá + bảng tên ván ép viết tay. */
  private cocBackdrop(def: StallDef): void {
    if (this.krCoc) {
      this.krBackdrop(def);
      return;
    }
    if (this.jpCoc) {
      this.jpBackdrop(def, JP_NOREN[def.id] ?? ['商', '品', '店'], def.id === 'dry' ? -2.8 : 3.0);
      return;
    }
    const g = this.content;
    // Vách sau: mảng tôn sóng cũ chắp vá nhiều tấm - xanh bạc màu, rỉ nâu cam, xám tróc sơn, loang vệt rỉ chảy dọc rãnh tôn
    const WZ = -4.115;
    const wall = group(g);
    const frac = (v: number) => v - Math.floor(v);
    const rnd = (a: number) => frac(Math.sin(a * 12.9898 + 78.233) * 43758.5453);
    const PAL = [0x9cc3aa, 0xc4cac8, 0x9a5230, 0x6e6560, 0xaab5b8, 0x9cc3aa];
    const colW = [1.7, 1.5, 1.9, 1.6, 1.7, 1.5];
    const splits = [2.3, 2.9, 2.1, 2.6, 2.4, 2.0];
    let cx0 = -4.95;
    colW.forEach((cw, ci) => {
      for (let row = 0; row < 2; row++) {
        const y0 = row === 0 ? 0.1 : splits[ci];
        const y1 = row === 0 ? splits[ci] + 0.08 : 4.9;
        const h = y1 - y0;
        const base = PAL[Math.floor(rnd(ci * 7 + row * 3 + 1) * PAL.length)];
        const zz = WZ + (ci % 2) * 0.012 + row * 0.01;
        const n = Math.round(cw / 0.12);
        const sw = cw / n;
        for (let i = 0; i < n; i++) {
          const dark = i % 2 ? 0.92 : 1.0; // sóng tôn: rãnh tối, đỉnh sáng
          const c = (((base >> 16) & 255) * dark << 16) | (((base >> 8) & 255) * dark << 8) | ((base & 255) * dark);
          mesh(wall, G.box(sw - 0.004, h, 0.05), c, { p: [cx0 + sw * (i + 0.5), y0 + h / 2, zz], cast: false });
        }
        const rusty = base === 0x9a5230;
        const streaks = rusty ? 3 : 7; // tôn xanh / xám loang rỉ nhiều hơn, tôn đã rỉ thì thêm mảng trắng tróc sơn
        for (let k = 0; k < streaks; k++) {
          const sxp = cx0 + 0.1 + rnd(ci * 31 + row * 17 + k) * (cw - 0.2);
          const sh = 0.5 + rnd(ci * 13 + row * 5 + k * 3) * (h * 0.7);
          const stop = rnd(k + ci) > 0.5; // loang từ mép trên xuống, hoặc dưới lên
          const col = rusty ? (k % 2 ? 0xd7d9d2 : 0x7a3f20) : k % 3 ? 0xa95a30 : 0xe6e9e4;
          mesh(wall, G.box(0.04 + rnd(k * 2 + ci) * 0.05, sh, 0.012), col, { p: [sxp, stop ? y1 - sh / 2 : y0 + sh / 2, zz + 0.03], cast: false });
        }
        mesh(wall, G.box(cw, 0.07, 0.07), 0x5e5a56, { p: [cx0 + cw / 2, y0 + 0.02, zz + 0.045], cast: false }); // mép tấm tôn chồng lên
        for (const nx of [0.12, cw - 0.12]) mesh(wall, G.sphere(0.022, 5, 4), 0x3a3633, { p: [cx0 + nx, y1 - 0.12, zz + 0.04], cast: false }); // đinh tán
      }
      cx0 += cw;
    });
    mesh(wall, G.box(9.9, 0.5, 0.012), 0x5a5550, { p: [0, 0.35, WZ + 0.05], cast: false }); // vệt bẩn chân vách
    mergeStatic(wall);
    // Bảng tên: ván ép dán chữ đỏ viết tay, hơi xiên, treo hai sợi dây điện lên xà
    const sign = group(g, { p: [0, def.id === 'dry' ? 3.85 : 3.0, -3.95], r: [0, 0, -0.02] }); // sạp đồ khô: hũ hàng sau cao, treo bảng cao hơn cho khỏi bị che
    mesh(sign, G.box(5.2, 0.85, 0.05), 0xd9c9a3);
    mesh(sign, G.box(5.2, 0.06, 0.07), 0x8f6236, { p: [0, 0.4, 0], cast: false });
    mesh(sign, G.box(5.2, 0.06, 0.07), 0x8f6236, { p: [0, -0.4, 0], cast: false });
    for (const sx of [-1, 1]) mesh(sign, G.cyl(0.01, 0.01, 1.0, 4), 0x2a2a2a, { p: [sx * 2.3, 0.9, 0.03], cast: false });
    const label = signText(def.name, '#a82a20', 4.7, 0.6);
    label.position.set(0, 0, 0.04);
    sign.add(label);

  }

  /** Hàng bày kiểu rổ / thau nhựa tròn: thành thau, viền, đống hàng chất đầy (hoặc mặt nước + đá cho hải sản). Trả về nhóm đã gắn Pick. */
  private cocBasin(id: string, p: V3, color: number, o: { r?: number; water?: number; ice?: boolean; tag?: boolean } = {}): THREE.Group {
    if (this.jpCoc) return this.jpBox(id, p, color, o);
    if (this.krCoc) return this.krBox(id, p, o);
    const g = this.content;
    const r = o.r ?? 0.52;
    const basin = group(g, { p });
    basin.userData.pick = { type: 'goods', id } satisfies Pick;
    mesh(basin, G.cyl(r, r * 0.78, 0.26, 18), color, { p: [0, 0.13, 0] });
    mesh(basin, G.torus(r, 0.03, 5, 18), color, { p: [0, 0.26, 0], r: [Math.PI / 2, 0, 0], cast: false });
    const item = this.game.content.items.get(id);
    let k = 0;
    const put = (px: number, py: number, pz: number, size: number) => {
      const { obj, y } = goodsPiece(id, item.icon, size, k, py, py, false, 1.1);
      obj.position.set(px, y, pz);
      if (obj.type !== 'Sprite') obj.rotation.z = Math.sin(k * 2.3) * 0.14;
      basin.add(obj);
      if (o.water != null && k % 3 === 0) this.bobbers.push({ obj, y, phase: k * 1.7 + p[0] });
      k++;
    };
    if (o.water != null) {
      mesh(basin, G.cyl(r - 0.05, r - 0.05, 0.01, 18), o.water, { p: [0, 0.268, 0], cast: false }); // mặt nước nhô sát miệng thau
      if (o.ice) for (let i = 0; i < 9; i++) mesh(basin, G.box(0.1, 0.08, 0.1), 0xeaf6fb, { p: [Math.cos(i * 2.4) * 0.28, 0.29, Math.sin(i * 2.4) * 0.28], r: [i, i * 2, 0], cast: false }); // đá cây
      for (let i = 0; i < 6; i++) put(Math.cos(i * 1.05) * 0.22, 0.27, Math.sin(i * 1.05) * 0.22, 0.34);
      put(0, 0.3, 0, 0.36);
    } else {
      mesh(basin, G.cyl(r - 0.04, r - 0.04, 0.01, 18), 0x3a2a1e, { p: [0, 0.268, 0], cast: false });
      for (let i = 0; i < 7; i++) put(Math.cos(i * 0.9) * 0.27, 0.25, Math.sin(i * 0.9) * 0.27, 0.4);
      for (let i = 0; i < 4; i++) put(Math.cos(i * 1.6 + 0.5) * 0.14, 0.42, Math.sin(i * 1.6 + 0.5) * 0.14, 0.4);
      put(0, 0.58, 0, 0.4);
    }
    mergeStatic(basin);
    if (o.tag !== false) this.priceTag(basin, id, [0, 0.16, r + 0.2], r * 2 - 0.1, -1.1);
    return basin;
  }

  /**
   * Chợ cóc Nhật: hàng bày trong thùng chữ nhật thay cho thau tròn - cá tôm mực trong thùng xốp đầy đá, ốc sò trong mâm inox đặt trên thùng gỗ,
   * rau củ quả trong thùng gỗ nan chất đầy. Trả về nhóm đã gắn Pick.
   */
  private jpBox(id: string, p: V3, _color: number, o: { water?: number; ice?: boolean; tag?: boolean }): THREE.Group {
    const g = this.content;
    const W = 1.12;
    const D = 0.86;
    if (o.ice) {
      const fb = this.foamBox(g, p, W, D, 0.34, ((Math.round(p[0] * 10) % 3) - 1) * 0.04, [id, id], id);
      if (o.tag !== false) this.priceTag(fb, id, [0, 0.2, D / 2 + 0.03], W - 0.2, -0.15);
      return fb;
    }
    const box = group(g, { p, r: [0, ((Math.round(p[0] * 10) % 3) - 1) * 0.04, 0] });
    box.userData.pick = { type: 'goods', id } satisfies Pick;
    const item = this.game.content.items.get(id);
    let k = 0;
    const put = (px: number, py: number, pz: number, size: number) => {
      const { obj, y } = goodsPiece(id, item.icon, size, k, py, py, false, 1.1);
      obj.position.set(px, y, pz);
      if (obj.type !== 'Sprite') obj.rotation.z = Math.sin(k * 2.3) * 0.14;
      box.add(obj);
      k++;
    };
    const WOOD = 0xb08650;
    if (o.water != null) {
      // Ốc sò: mâm inox có nước trên thùng gỗ thấp
      mesh(box, G.box(W, 0.24, D), WOOD, { p: [0, 0.12, 0] });
      for (const fy of [0.08, 0.17]) mesh(box, G.box(W + 0.01, 0.015, D + 0.01), 0x7a5a30, { p: [0, fy, 0], cast: false });
      mesh(box, G.box(W - 0.1, 0.1, D - 0.1), 0xc8cdd0, { p: [0, 0.28, 0] });
      mesh(box, G.box(W - 0.2, 0.01, D - 0.2), o.water, { p: [0, 0.335, 0], cast: false });
      for (let i = 0; i < 6; i++) put((i % 3 - 1) * 0.3, 0.34, (i < 3 ? -0.15 : 0.15), 0.34);
    } else {
      // Rau củ quả: thùng gỗ nan chất đầy
      mesh(box, G.box(W, 0.3, D), WOOD, { p: [0, 0.15, 0] });
      for (const fy of [0.08, 0.2]) mesh(box, G.box(W + 0.012, 0.02, D + 0.012), 0x7a5a30, { p: [0, fy, 0], cast: false });
      for (const sx of [-1, 0, 1]) mesh(box, G.box(0.05, 0.3, D + 0.012), 0x8d6a38, { p: [sx * (W / 2 - 0.03), 0.15, 0], cast: false });
      mesh(box, G.box(W - 0.08, 0.01, D - 0.08), 0x3a2a1e, { p: [0, 0.305, 0], cast: false });
      for (let i = 0; i < 8; i++) put(((i % 4) - 1.5) * 0.25, 0.28, (i < 4 ? -0.18 : 0.18), 0.4);
      for (let i = 0; i < 4; i++) put((i - 1.5) * 0.24, 0.44, 0, 0.4);
      put(0, 0.6, 0, 0.4);
    }
    mergeStatic(box);
    if (o.tag !== false) this.priceTag(box, id, [0, 0.16, D / 2 + 0.2], W - 0.15, -1.1);
    return box;
  }


  /**
   * Chợ cóc Hàn: hàng bày trong thau nhựa chữ nhật - hải sản trong thau đỏ có đá / nước, ốc sò trong thau xanh dương ngập nước,
   * rau củ đồ khô trong rổ nhựa xanh lá chất đầy. Trả về nhóm đã gắn Pick.
   */
  private krBox(id: string, p: V3, o: { water?: number; ice?: boolean; tag?: boolean }): THREE.Group {
    const g = this.content;
    const W = 1.12;
    const D = 0.86;
    const box = group(g, { p, r: [0, ((Math.round(p[0] * 10) % 3) - 1) * 0.04, 0] });
    box.userData.pick = { type: 'goods', id } satisfies Pick;
    const item = this.game.content.items.get(id);
    let k = 0;
    const put = (px: number, py: number, pz: number, size: number) => {
      const { obj, y } = goodsPiece(id, item.icon, size, k, py, py, false, 1.1);
      obj.position.set(px, y, pz);
      if (obj.type !== 'Sprite') obj.rotation.z = Math.sin(k * 2.3) * 0.14;
      box.add(obj);
      k++;
    };
    const wet = o.ice || o.water != null;
    const COL = o.ice ? 0xc83a30 : o.water != null ? 0x2f6fb3 : 0x3f9a55;
    const H = wet ? 0.34 : 0.3;
    mesh(box, G.box(W, 0.05, D), COL, { p: [0, 0.025, 0] });
    for (const sz of [-1, 1]) mesh(box, G.box(W, H, 0.05), COL, { p: [0, H / 2, sz * (D / 2 - 0.025)] });
    for (const sx of [-1, 1]) mesh(box, G.box(0.05, H, D - 0.1), COL, { p: [sx * (W / 2 - 0.025), H / 2, 0] });
    mesh(box, G.box(W + 0.05, 0.04, D + 0.05), COL, { p: [0, H, 0], cast: false });
    if (wet) {
      mesh(box, G.box(W - 0.1, H * 0.8, D - 0.1), o.ice ? 0xd4ebf4 : (o.water ?? 0x9fd6ee), { p: [0, H * 0.42, 0], cast: false });
      if (o.ice) for (let i = 0; i < 10; i++) mesh(box, G.box(0.1, 0.08, 0.1), 0xeaf6fb, { p: [Math.cos(i * 2.4) * 0.4, H * 0.82, Math.sin(i * 2.4) * 0.28], r: [i, i * 2, 0], cast: false });
      for (let i = 0; i < 6; i++) put((i % 3 - 1) * 0.3, H * 0.84, i < 3 ? -0.15 : 0.15, 0.34);
    } else {
      for (const sx of [-1, 0, 1]) mesh(box, G.box(0.05, H, D + 0.012), 0x2f7d44, { p: [sx * (W / 2 - 0.03), H / 2, 0], cast: false }); // nan rổ
      mesh(box, G.box(W - 0.08, 0.01, D - 0.08), 0x3a2a1e, { p: [0, H - 0.005, 0], cast: false });
      for (let i = 0; i < 8; i++) put(((i % 4) - 1.5) * 0.25, 0.28, i < 4 ? -0.18 : 0.18, 0.4);
      for (let i = 0; i < 4; i++) put((i - 1.5) * 0.24, 0.44, 0, 0.4);
      put(0, 0.6, 0, 0.4);
    }
    mergeStatic(box);
    if (o.tag !== false) this.priceTag(box, id, [0, 0.16, D / 2 + 0.2], W - 0.15, -1.1);
    return box;
  }

  /** Người bán ngồi trên ghế nhựa thấp (dáng ngồi, thỉnh thoảng vẫy chào). */
  private cocSeatedVendor(index: number, x: number, z: number, hat: 'none' | 'straw' = 'straw', y = 0): void {
    const g = this.content;
    const vendor = makePerson(LOOKS[(index * 3 + 5) % LOOKS.length], this.jpCoc || this.krCoc ? 'none' : hat, { ...adultShape(index * 3 + 5), width: 1.1 });
    vendor.position.set(x, y, z);
    vendor.scale.setScalar(1.25);
    g.add(vendor);
    const stool = group(g, { p: [x, y, z] });
    mesh(stool, G.cyl(0.24, 0.22, 0.05, 12), 0xd04a3c, { p: [0, 0.34, -0.02] });
    for (let a = 0; a < 4; a++) mesh(stool, G.cyl(0.025, 0.03, 0.34, 5), 0xd04a3c, { p: [Math.cos(a * 1.57 + 0.78) * 0.15, 0.17, -0.02 + Math.sin(a * 1.57 + 0.78) * 0.15] });
    this.vendor = vendor;
    this.vendorMode = 'sit';
  }

  /** Chợ cóc - sạp rau củ quả: rổ / thau nhựa đủ màu chất đầy rau quả, xếp san sát 3 hàng, hàng trước đặt thẳng xuống sàn, hàng sau kê lên pallet. */
  private buildCratesCoc(def: StallDef, index: number): void {
    const g = this.content;
    this.cocBackdrop(def);
    const BIG = ['orange', 'apple', 'mango'];
    const stock = this.stock(def);
    const items = [...BIG.filter((id) => stock.includes(id)), ...stock.filter((id) => !BIG.includes(id))];
    const PER = 7;
    const rows = Math.max(1, Math.ceil(items.length / PER));
    const per = Math.max(1, Math.ceil(items.length / rows));
    const CW = 1.2;
    const totalW = per * CW + 0.3;
    const COLORS = [0xd04a3c, 0x2f6fb3, 0x3f9e5a, 0x16a3a8, 0xe08a2e, 0xc94a8a];
    const STEP = 0.42;
    for (let r = 0; r < rows; r++) {
      const step = rows - 1 - r;
      if (step === 0) continue;
      const topY = step * STEP;
      mesh(g, G.box(totalW, topY, 0.9), 0x8f6a45, { p: [0, topY / 2, -0.55 - step * 1.0] });
      for (const fy of [0.3, 0.65]) mesh(g, G.box(totalW + 0.02, 0.025, 0.02), 0x6b4a2f, { p: [0, topY * fy, -0.55 - step * 1.0 + 0.46], cast: false });
    }
    items.forEach((id, i) => {
      const r = Math.floor(i / per);
      const c = i % per;
      const rowCount = r === rows - 1 ? items.length - r * per : per;
      const step = rows - 1 - r;
      const x = (c - (rowCount - 1) / 2) * CW;
      this.cocBasin(id, [x, step * STEP, -0.55 - step * 1.0], COLORS[(c * 2 + r) % COLORS.length]);
    });
    const back = -0.55 - (rows - 1) * 1.0;
    // Cậu Ba ngồi trên bục pallet thấp (cao theo số hàng rổ) để đống hàng không che mặt; cân đồng hồ bên phải
    const PH = 0.25 * (rows - 1);
    if (PH > 0) mesh(g, G.box(2.5, PH, 1.0), 0x8f6a45, { p: [0, PH / 2, back - 1.2] });
    this.cocSeatedVendor(index, 0, back - 1.2, 'straw', PH);
    mesh(g, G.cyl(0.3, 0.22, 0.12, 14), 0xc8d0d5, { p: [1.65, PH + 0.08, back - 1.2] }); // thau inox
    for (let i = 0; i < 3; i++) mesh(g, G.sphere(0.15, 8, 6), 0xf4f4f0, { p: [-1.5 + i * 0.16, PH + 0.12, back - 1.1 + (i % 2) * 0.1], s: [1.2, 0.5, 1] }); // chồng túi nilon
    mesh(g, G.box(0.66, 0.45, 0.46), 0x8f6a45, { p: [1.0, PH + 0.225, back - 1.15] }); // bệ gỗ kê cân cho cao lên
    const scl = group(g, { p: [1.0, PH + 0.45, back - 1.15], s: 1.5 }); // cân đồng hồ lò xo
    mesh(scl, G.box(0.5, 0.08, 0.34), 0x2f7a5a, { p: [0, 0.04, 0] });
    mesh(scl, G.box(0.1, 0.34, 0.1), 0x2f7a5a, { p: [0, 0.25, -0.1] });
    mesh(scl, G.cyl(0.15, 0.15, 0.05, 20), 0xf6f2e6, { p: [0, 0.46, -0.04], r: [Math.PI / 2, 0, 0] }); // mặt đồng hồ
    mesh(scl, G.torus(0.15, 0.014, 4, 20), 0x3a3a3a, { p: [0, 0.46, -0.01], cast: false });
    mesh(scl, G.box(0.012, 0.11, 0.01), 0xd03a30, { p: [0.03, 0.5, 0.02], r: [0, 0, -0.5], cast: false }); // kim
    mesh(scl, G.cyl(0.02, 0.02, 0.05, 6), 0x3a3a3a, { p: [0, 0.1, 0.06] });
    mesh(scl, G.cyl(0.21, 0.19, 0.03, 18), 0xc8d0d5, { p: [0, 0.13, 0.06] }); // đĩa inox
    mesh(scl, G.cyl(0.17, 0.17, 0.005, 18), 0xe6ecef, { p: [0, 0.147, 0.06], cast: false });
    for (const [tx, tz] of [[-0.06, 0.03], [0.06, 0.08], [0.0, 0.12]] as const) mesh(scl, G.sphere(0.055, 8, 6), 0xd8402f, { p: [tx, 0.19, tz + 0.02], s: [1, 0.85, 1] }); // cà chua
    this.cocUmbrellas(true);
    const sx = totalW / 2 + 0.5;
    this.addShoppers(index, [[-sx, 0.1, Math.PI / 2 + 0.3], [sx, -0.1, -Math.PI / 2 - 0.3]], [0, 0.9, 2.2]);
  }

  /** Chợ cóc - sạp hải sản: thau nhựa đựng nước + cá tôm sống, thùng xốp đá lạnh; hàng trước dưới sàn, hàng sau trên ván gác thùng nhựa. */
  private buildTanksCoc(def: StallDef, index: number): void {
    const g = this.content;
    this.cocBackdrop(def);
    const items = this.stock(def);
    const rows = items.length > 6 ? 2 : 1;
    const per = Math.ceil(items.length / rows);
    const CW = 1.3;
    const totalW = per * CW + 0.3;
    const WATER = [0x6fc4e8, 0x7acdeb];
    const BASIN = [0x2f6fb3, 0xd04a3c, 0xf1f1ec, 0x2f6fb3, 0x16a3a8];
    if (rows === 2) {
      // Hàng sau kê trên ván gác lên các thùng nhựa
      for (let i = 0; i < Math.ceil(totalW / 1.6); i++) {
        const cx = (i - (Math.ceil(totalW / 1.6) - 1) / 2) * 1.6;
        mesh(g, G.box(0.9, 0.46, 0.7), i % 2 ? 0x2f6fb3 : 0xd04a3c, { p: [cx, 0.23, -1.7] });
      }
      mesh(g, G.box(totalW, 0.06, 0.9), 0x8f6a45, { p: [0, 0.49, -1.7] });
    }
    items.forEach((id, i) => {
      const r = Math.floor(i / per);
      const c = i % per;
      const rowCount = r === rows - 1 ? items.length - r * per : per;
      const back = rows === 2 && r === 0;
      const x = (c - (rowCount - 1) / 2) * CW;
      const shellfish = ['oc_huong', 'oc_mong_tay', 'so_diep', 'ngheu', 'hau', 'oc_bu', 'oc_len'].includes(id);
      const col = BASIN[(c + r) % BASIN.length];
      // Cá, mực, tôm: thùng xốp trắng đầy đá; ốc sò: thau nhựa có nước
      this.cocBasin(id, [x, back ? 0.52 : 0, back ? -1.7 : rows === 2 ? -0.5 : -0.9], shellfish ? col : 0xf1f1ec, { water: WATER[i % 2], ice: !shellfish });
    });
    const backZ = rows === 2 ? -1.7 : -0.9;
    this.cocSeatedVendor(index, 0, backZ - 1.5);
    // Cân đĩa treo + thùng phuy nước + vòi
    const drum = group(g, { p: [3.4, 0, backZ - 1.2] });
    mesh(drum, G.cyl(0.36, 0.34, 0.8, 14), 0x2f6fb3, { p: [0, 0.4, 0] });
    for (const dy of [0.2, 0.6]) mesh(drum, G.torus(0.36, 0.015, 4, 14), 0x25578c, { p: [0, dy, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.2, 0.2, 0.1, 12), 0xc8d0d5, { p: [-2.4, 0.06, backZ - 1.3] }); // đĩa cân
    mesh(g, G.box(0.35, 0.3, 0.3), 0xf1f1ec, { p: [-3.0, 0.15, backZ - 1.2], cast: false }); // thùng xốp
    this.cocUmbrellas(true);
    const sx = totalW / 2 + 0.5;
    this.addShoppers(index, [[-sx, 0.1, Math.PI / 2 + 0.3], [sx, -0.1, -Math.PI / 2 - 0.3]], [0, 0.9, 2.2]);
  }

  /** Cân đồng hồ lò xo: thân xanh lá, mặt tròn trắng kim đỏ, đĩa inox có miếng thịt. */
  private dialScale(p: V3): void {
    const g = this.content;
    const sc = group(g, { p }); // cân đồng hồ lò xo: mặt tròn trắng, kim đỏ, đĩa inox
    mesh(sc, G.cyl(0.2, 0.24, 0.1, 14), 0x4a8a5a, { p: [0, 0.05, 0] });
    mesh(sc, G.cyl(0.032, 0.032, 0.28, 8), 0x4a8a5a, { p: [0, 0.22, 0] });
    mesh(sc, G.cyl(0.22, 0.22, 0.06, 18), 0xf6f3ec, { p: [0, 0.46, 0.04], r: [Math.PI / 2 - 0.25, 0, 0] });
    mesh(sc, G.box(0.014, 0.17, 0.012), 0xc0392b, { p: [0.04, 0.47, 0.085], r: [-0.25, 0, -0.5], cast: false });
    mesh(sc, G.cyl(0.26, 0.2, 0.05, 16), 0xc8d0d5, { p: [0, 0.36 + 0.2, -0.14] });
    mesh(sc, G.box(0.2, 0.08, 0.15), 0xa8333a, { p: [0, 0.62 + 0.0, -0.14], r: [0, 0.3, 0] });
  }

  /** Khối bê tông ốp gạch men trắng (quầy chợ bình dân): mạch gạch xám, viền nâu trên mép trước. */
  private tileBlock(cx: number, cz: number, w: number, d: number, h: number, tile = 0.3): void {
    const b = group(this.content, { p: [cx, 0, cz] });
    const GC = 0xc3c8c9;
    mesh(b, G.box(w, h, d), 0xf5f2ea, { p: [0, h / 2, 0] });
    const nx = Math.round(w / tile);
    const ny = Math.max(1, Math.round(h / tile));
    const nz = Math.max(1, Math.round(d / tile));
    for (let k = 1; k < nx; k++) {
      const x = -w / 2 + (k * w) / nx;
      mesh(b, G.box(0.012, h, 0.008), GC, { p: [x, h / 2, d / 2], cast: false }); // mạch dọc mặt trước
      mesh(b, G.box(0.012, 0.008, d), GC, { p: [x, h, 0], cast: false }); // mạch dọc mặt trên
    }
    for (let k = 1; k < ny; k++) mesh(b, G.box(w, 0.012, 0.008), GC, { p: [0, (k * h) / ny, d / 2], cast: false });
    for (let k = 1; k < nz; k++) mesh(b, G.box(w, 0.008, 0.012), GC, { p: [0, h, -d / 2 + (k * d) / nz], cast: false });
    for (const sx of [-1, 1]) {
      for (let k = 1; k < ny; k++) mesh(b, G.box(0.008, 0.012, d), GC, { p: [sx * w / 2, (k * h) / ny, 0], cast: false });
      for (let k = 1; k < nz; k++) mesh(b, G.box(0.008, h, 0.012), GC, { p: [sx * w / 2, h / 2, -d / 2 + (k * d) / nz], cast: false });
    }
    mesh(b, G.box(w + 0.014, 0.1, 0.014), 0xb97a45, { p: [0, h - 0.06, d / 2] }); // dải gạch nâu mép trước
    mergeStatic(b);
  }

  /** Đèn bóng tròn có chao chụp nửa, cổ sắt kẹp vào chân bàn (x, z = chân bàn), cổ vươn về phía `dir` trên mặt bàn. */
  private clampLamp(x: number, z: number, dir: 1 | -1, top: number): void {
    const g = this.content;
    const STEEL = 0xb8bec2;
    const lp = group(g, { p: [x, 0, z] });
    mesh(lp, G.box(0.12, 0.16, 0.12), 0x2a2d30, { p: [0, 0.6, 0], cast: false }); // càng kẹp vào chân bàn
    mesh(lp, G.cyl(0.022, 0.022, top - 0.6, 6), STEEL, { p: [0, 0.6 + (top - 0.6) / 2, 0] });
    mesh(lp, G.sphere(0.04, 8, 6), STEEL, { p: [0, top, 0], cast: false });
    mesh(lp, G.cyl(0.02, 0.02, 0.55, 6), STEEL, { p: [dir * 0.27, top, 0], r: [0, 0, Math.PI / 2] }); // cổ vươn ngang
    const head = group(lp, { p: [dir * 0.55, top, 0], r: [-0.8, 0, 0] }); // chao hất ra sau, bóng chúc về phía khách
    mesh(head, G.cyl(0.035, 0.2, 0.2, 14), 0x2a2d30, { p: [0, -0.06, 0], r: [0, 0, dir * 0.15] }); // chao nửa
    const bulb = new THREE.MeshBasicMaterial({ color: 0xbfb8a8 });
    mesh(head, G.sphere(0.13, 12, 10), bulb, { p: [0, -0.26, 0], cast: false });
    mesh(head, G.cyl(0.05, 0.05, 0.06, 8), 0xdfe3df, { p: [0, -0.12, 0], cast: false }); // đui bóng
    const light = new THREE.PointLight(0xffb050, 0, 0, 0);
    light.position.set(x + dir * 0.55, top - 0.3, z + 0.15);
    g.add(light);
    const halo = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0, depthWrite: false });
    mesh(head, G.sphere(0.3, 12, 10), halo, { p: [0, -0.26, 0], cast: false }); // quầng sáng quanh bóng
    this.lamps.push({ light, bulb, halo });
    this.warmLamps = true;
  }

  private cocUmbrellas(lamps = false): void {
    if (this.krCoc) { // chợ Hàn: bạt xanh lá thay dù
      if (!this.roofBuilt) this.krAwning();
      if (lamps && !this.lampBuilt) {
        this.lampBuilt = true;
        this.addLamps([[-2.4, 4.3, -1.2], [2.4, 4.3, -1.2]], 5.9, true);
      }
      return;
    }
    if (this.jpCoc) { // chợ Nhật: mái bạt xanh thay dù, mỗi lần dựng chỉ một mái
      if (!this.roofBuilt) this.jpTarp();
      if (lamps && !this.lampBuilt) {
        this.lampBuilt = true;
        this.addLamps([[-2.4, 4.3, -1.2], [2.4, 4.3, -1.2]], 5.9, true);
      }
      return;
    }
    const g = this.content;
    const specs: { x: number; z: number; y: number; r: number; col: number; trim: number[] }[] = [
      { x: -4.4, z: -2.2, y: 5.85, r: 3.9, col: 0x39404c, trim: [0x4fa05a, 0xe4c88a] },
      { x: 0.0, z: -3.4, y: 5.7, r: 4.0, col: 0x2d4a73, trim: [0xd9823a, 0xdfe3df] },
      { x: 4.4, z: -2.2, y: 5.95, r: 3.8, col: 0x4a3f45, trim: [0x4fa05a, 0xd9473f] },
    ];
    specs.forEach((u, n) => {
      const um = group(g, { p: [u.x, u.y, u.z] });
      mesh(um, G.cone(u.r, 0.62, 16), u.col, { p: [0, 0.3, 0], cast: true });
      for (let k = 0; k < 8; k++) { // nan dù: các đường sáng hơn một chút chạy từ đỉnh ra mép
        const a = (k / 8) * Math.PI * 2 + n * 0.2;
        mesh(um, G.box(0.05, 0.02, u.r * 0.93), u.col + 0x0f0f0f, { p: [Math.sin(a) * u.r * 0.46, 0.3 - 0.0 + 0.04, Math.cos(a) * u.r * 0.46], r: [0.17, a, 0], cast: false });
      }
      mesh(um, G.cone(0.12, 0.25, 8), 0x2a2a2a, { p: [0, 0.68, 0], cast: false }); // chóp dù
      const skirt = 18;
      for (let k = 0; k < skirt; k++) { // diềm vải lượn răng cưa quanh mép
        const a = (k / skirt) * Math.PI * 2;
        const e = new THREE.Group();
        e.position.set(Math.sin(a) * (u.r - 0.04), -0.08, Math.cos(a) * (u.r - 0.04));
        e.rotation.y = a;
        um.add(e);
        const col = u.trim[k % 2];
        mesh(e, G.box(2 * Math.PI * u.r / skirt - 0.02, 0.22, 0.02), col, { p: [0, -0.12, 0], r: [0.12, 0, 0], cast: false });
        mesh(e, G.box(0.3, 0.3, 0.02), col, { p: [0, -0.3, 0.02], r: [0.12, 0, Math.PI / 4], cast: false });
      }
      if (n === 1) return; // dù giữa: bỏ cột + chân, khỏi che biển hiệu (tán dù vẫn che nắng)
      mesh(g, G.cyl(0.045, 0.05, u.y + 0.5, 8), 0x6f767b, { p: [u.x, (u.y + 0.5) / 2, u.z] }); // cột dù sắt
      if (lamps) { // đèn bóng tròn kẹp vào cột dù (sạp không có bàn để kẹp)
        const dir = u.x > 0.5 ? -1 : 1;
        this.clampLamp(u.x + dir * 0.09, u.z, dir, 3.4);
      }
      // Chân dù: vành bánh xe tải cũ (rỉ nâu) hàn 4 nan sắt vào cột, lòng vành chèn đá cho nặng
      const base = group(g, { p: [u.x, 0.05, u.z] });
      mesh(base, G.cyl(0.7, 0.74, 0.07, 22), 0x5a2f22, { cast: false }); // gờ đáy vành
      mesh(base, G.cyl(0.55, 0.6, 0.3, 22), 0x6b3a2a, { p: [0, 0.17, 0] }); // thành vành
      mesh(base, G.torus(0.55, 0.025, 5, 22), 0x7a4430, { p: [0, 0.32, 0], r: [Math.PI / 2, 0, 0], cast: false }); // mép vành
      mesh(base, G.cyl(0.5, 0.5, 0.01, 22), 0x7d7a74, { p: [0, 0.335, 0], cast: false }); // mặt nền trong vành (xi măng cũ)
      for (let k = 0; k < 4; k++) mesh(base, G.box(0.46, 0.03, 0.05), 0x7a4430, { p: [Math.cos(k * Math.PI / 2 + 0.4) * 0.28, 0.4, Math.sin(k * Math.PI / 2 + 0.4) * 0.28], r: [0, -(k * Math.PI / 2 + 0.4), 0.0], cast: false }); // nan sắt hàn vào cột
      const STONE = [0x8d8d88, 0x77746f, 0xa09d97, 0x6c6a66];
      for (let k = 0; k < 11; k++) { // đá chèn
        const a = k * 2.4 + n;
        const rr = (k % 4 === 0 ? 0.05 : 0.22) + (k % 3) * 0.08;
        mesh(base, G.ico(0.11 + (k % 3) * 0.035, 0), STONE[k % 4], { p: [Math.cos(a) * rr, 0.38 + (k % 2) * 0.06, Math.sin(a) * rr], r: [k, k * 2, 0] });
      }
    });
  }

  /**
   * CHỢ CÓC - sạp thịt hạng lề đường: sạp nhỏ xập xệ. Vách sau là tôn sóng cũ có mảng rỉ, mái bạt xanh vá víu, sàn xi măng nứt
   * ố bẩn; hàng bày trên mâm nhôm / rổ nhựa đặt lên tấm ván gác trên mấy thùng nhựa, thịt treo móc trên cây tre gác hai cọc;
   * thớt là khúc gỗ, cân đồng hồ lò xo, ghế nhựa, thùng xốp đá, tấm bảng gỗ dán viết tay. Trả về z mép trước hàng bày.
   */
  private buildButcherCoc(def: StallDef, index: number): number {
    const g = this.content;
    const WOOD = [0x9a6a3e, 0x86582f, 0xa97a4a, 0x8f6236];
    const BAMBOO = 0xb89a52;
    const z0 = -1.4;
    const H = 0.8;
    this.cocBackdrop(def);

    const items = this.stock(def);
    // Bàn thớt phía sau: mấy tấm ván ghép trên bốn chân gỗ, dưới gầm là thau nhựa + thùng xốp
    const L = 7.0;
    const D = 1.1;
    for (let i = 0; i < 5; i++) mesh(g, G.box(L, 0.05, D / 5 - 0.01), WOOD[i % 4], { p: [0, H, z0 - D / 2 + (i + 0.5) * (D / 5)] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(g, G.box(0.08, H, 0.08), 0x6b4a2f, { p: [sx * (L / 2 - 0.15), H / 2, z0 + sz * (D / 2 - 0.1)] });
    mesh(g, G.box(L - 0.3, 0.03, 0.06), 0x6b4a2f, { p: [0, 0.3, z0 + D / 2 - 0.1], cast: false });
    for (const [bx, col] of [[-2.6, 0x2f6fb3], [-0.4, 0xd04a3c], [2.4, 0x2f6fb3]] as [number, number][]) {
      mesh(g, G.cyl(0.34, 0.28, 0.2, 14), col, { p: [bx, 0.1, z0 - 0.1] }); // thau nhựa
      mesh(g, G.torus(0.34, 0.02, 4, 14), col, { p: [bx, 0.2, z0 - 0.1], r: [Math.PI / 2, 0, 0], cast: false });
    }
    for (const bx of [-1.5, 0.9, 3.1]) mesh(g, G.box(0.55, 0.32, 0.4), 0xf1f1ec, { p: [bx, 0.16, z0 - 0.1], cast: false }); // thùng xốp
    // Khúc gỗ làm thớt + dao phay cắm + cân đồng hồ
    const stump = group(g, { p: [1.3, H + 0.03, z0] });
    mesh(stump, G.cyl(0.5, 0.53, 0.25, 14), 0x6b4a2f, { p: [0, 0.125, 0] });
    mesh(stump, G.cyl(0.46, 0.46, 0.012, 14), 0xc99a62, { p: [0, 0.255, 0], cast: false });
    for (let k = 0; k < 4; k++) mesh(stump, G.box(0.3, 0.008, 0.014), 0x9a6a3e, { p: [(k - 1.5) * 0.04, 0.262, (k - 1.5) * 0.1], r: [0, 0.4 + k * 0.5, 0], cast: false }); // vết dao
    mesh(stump, G.box(0.38, 0.1, 0.26), 0xa8333a, { p: [-0.08, 0.31, 0.04], r: [0, 0.4, 0] }); // tảng thịt đang chặt
    const chop = group(stump, { p: [0.28, 0.34, 0.18], r: [0.25, 0.4, 0.15] });
    mesh(chop, G.box(0.03, 0.12, 0.035), 0x3a2a1e, { p: [0, 0.14, 0] });
    mesh(chop, G.box(0.012, 0.2, 0.14), 0xdfe6ea);
    this.dialScale([2.75, H + 0.03, z0 - 0.05]);

    // Cây tre gác hai cọc tre treo thịt (móc sắt), bịch nilon đỏ + nón lá treo bên cọc phải
    const x1 = -L / 2 + 0.2;
    const x2 = 0.0;
    const top = 2.45;
    for (const x of [x1, x2]) {
      mesh(g, G.cyl(0.05, 0.055, top - H, 7), BAMBOO, { p: [x, H + (top - H) / 2, z0 - 0.3] });
      for (const ny of [1.2, 1.9]) mesh(g, G.torus(0.055, 0.012, 4, 8), 0x8c7338, { p: [x, ny, z0 - 0.3], r: [Math.PI / 2, 0, 0], cast: false });
    }
    mesh(g, G.cyl(0.04, 0.04, x2 - x1 + 0.2, 7), BAMBOO, { p: [(x1 + x2) / 2, top, z0 - 0.3], r: [0, 0, Math.PI / 2] });
    mesh(g, G.cone(0.28, 0.14, 12), 0xe0c27a, { p: [x2 + 0.06, 1.7, z0 - 0.2], r: [0.4, 0, 0.2], cast: false }); // nón lá treo cọc
    mesh(g, G.sphere(0.12, 8, 6), 0xd9473f, { p: [x1 + 0.1, 1.75, z0 - 0.15], s: [0.8, 1.3, 0.7], cast: false }); // bịch nilon đỏ
    const FILL = ['pork', 'beef', 'sausage', 'chicken', 'pork'];
    const hung = HANG.filter((id) => items.includes(id)).slice(0, 5);
    const NC = 5;
    const span = (x2 - x1) / NC;
    for (let i = 0; i < NC; i++) {
      const id = hung[i] ?? FILL[i];
      const cluster = group(g, { p: [x1 + span * (i + 0.5), top, z0 - 0.3] });
      if (hung[i]) cluster.userData.pick = { type: 'goods', id } satisfies Pick;
      for (let k = 0; k < 2; k++) this.meatSlab(cluster, id, (k - 0.5) * span * 0.4, k + i);
    }

    // Hàng bày: tấm ván dài gác trên mấy thùng nhựa; mỗi loại một mâm nhôm / rổ nhựa lót lá chuối, biển giá cắm mép trước
    const bz = z0 + D / 2 + 0.62;
    const nCrate = Math.max(5, 2 * Math.round((L + this.grow()) / 3.1) + 1);
    const plan = this.rowPlan({ ...def, zones: undefined }, items, 5); // chợ cóc ít hàng: gom chung, không chia khu
    const rows = plan.rows;
    const RS = 0.9; // khoảng cách giữa hai hàng khay (chừa chỗ cho biển tên nằm ở khe trước mỗi khay)
    const bd = 0.72 + (rows - 1) * RS; // ván + thùng đỡ dài ra phía khách theo số hàng
    const bc = bz + ((rows - 1) * RS) / 2;
    const crates = Array.from({ length: nCrate }, (_, i) => (i % 2 ? 0x2f6fb3 : 0xd04a3c));
    crates.forEach((col, i) => {
      const cx = (i - (nCrate - 1) / 2) * 1.55;
      mesh(g, G.box(0.9, 0.5, bd), col, { p: [cx, 0.25, bc] });
      for (let s = 0; s < 3; s++) mesh(g, G.box(0.7, 0.05, 0.012), shade2(col), { p: [cx, 0.1 + s * 0.14, bc + bd / 2 + 0.01], cast: false }); // khe thùng
    });
    const LC = L + this.grow();

    const per = plan.per;
    mesh(g, G.box(LC, 0.06, bd + 0.14), WOOD[0], { p: [0, 0.53, bc] });
    mesh(g, G.box(LC, 0.06, 0.04), WOOD[1], { p: [0, 0.5, bc + bd / 2 + 0.09], cast: false });
    const GAP = 0.08;
    const tw = Math.min(0.84, (LC - 0.4 - GAP * (per - 1)) / per);
    const TRAY = [0xc8cdd0, 0xd04a3c, 0xc8cdd0, 0x2f6fb3];
    plan.order.forEach((id, i) => {
      const { row, col, count: rowCount } = plan.at(id);
      const tx = (col - (rowCount - 1) / 2) * (tw + GAP);
      const tz = bz - 0.12 + row * RS;
      const lift = (rows - 1 - row) * 0.14;
      if (id.startsWith('#')) return this.zoneBadge(g, id.slice(1), [tx, 0.56 + lift, tz], tw);
      const tray = group(g, { p: [tx, 0.56 + lift, tz] });
      tray.userData.pick = { type: 'goods', id } satisfies Pick;
      const tc = TRAY[i % TRAY.length];
      mesh(tray, G.box(tw, 0.05, 0.5), tc);
      for (const sz of [-1, 1]) mesh(tray, G.box(tw, 0.1, 0.03), tc, { p: [0, 0.05, sz * 0.235], cast: false });
      for (const sx of [-1, 1]) mesh(tray, G.box(0.03, 0.1, 0.5), tc, { p: [sx * (tw / 2 - 0.015), 0.05, 0], cast: false });
      mesh(tray, G.box(tw - 0.08, 0.012, 0.42), 0x6faa4f, { p: [0, 0.035, 0], cast: false }); // lá chuối lót
      const item = this.game.content.items.get(id);
      for (let k = 0; k < 3; k++) {
        const { obj, y } = goodsPiece(id, item.icon, Math.min(0.36, tw * 0.46), k, 0.05, 0.05, false, 1);
        obj.position.set((k - 1) * tw * 0.3, y + 0.02, (k % 2) * 0.08 - 0.03);
        tray.add(obj);
      }
      this.priceTag(tray, id, [0, 0.06, 0.45], tw - 0.04, -1.3);
    });

    // Người bán đội nón lá, đứng trên cái pallet gỗ sau thớt, tạp dề nilon xanh cũ
    const vendor = makePerson(LOOKS[(index * 3 + 5) % LOOKS.length], 'straw', { ...adultShape(index * 3 + 5), width: 1.15 });
    vendor.position.set(1.3, 0.3, z0 - 0.78);
    for (let i = 0; i < 3; i++) mesh(g, G.box(1.3, 0.04, 0.26), WOOD[(i + 1) % 4], { p: [1.3, 0.28, z0 - 0.5 - i * 0.28] }); // pallet
    for (const px of [-0.55, 0, 0.55]) mesh(g, G.box(0.14, 0.26, 0.84), 0x6b4a2f, { p: [1.3 + px, 0.13, z0 - 0.78], cast: false });
    vendor.scale.setScalar(1.25);
    mesh(vendor, G.box(0.42, 0.5, 0.05), 0x3f7fb0, { p: [0, 0.55, 0.19], cast: false });
    const cleaver = group(vendor.userData.rig.armR as THREE.Object3D, { p: [0, -0.3, 0.02], r: [Math.PI / 2, 0, 0] });
    mesh(cleaver, G.box(0.03, 0.12, 0.035), 0x3a2a1e, { p: [0, 0.02, 0] });
    mesh(cleaver, G.box(0.012, 0.2, 0.13), 0xdfe6ea, { p: [0, 0.17, 0.04] });
    g.add(vendor);
    this.vendor = vendor;
    this.vendorMode = 'chop';

    // Đèn bóng tròn kẹp vào chân bàn (hai chân sau + cọc tre giữa)
    this.clampLamp(-L / 2 + 0.15, z0 - D / 2 + 0.1, 1, 2.0);
    this.clampLamp(L / 2 - 0.15, z0 - D / 2 + 0.1, -1, 2.0);
    this.clampLamp(x2, z0 - 0.3, 1, 2.05);
    // Đồ lặt vặt: ghế nhựa đỏ, thùng phuy xanh có nắp, quạt cây
    const stool = group(g, { p: [-3.3, 0, z0 - 0.9] });
    mesh(stool, G.cyl(0.22, 0.2, 0.05, 12), 0xd04a3c, { p: [0, 0.4, 0] });
    for (const a of [0, 1, 2, 3]) mesh(stool, G.cyl(0.025, 0.03, 0.4, 5), 0xd04a3c, { p: [Math.cos(a * 1.57 + 0.78) * 0.14, 0.2, Math.sin(a * 1.57 + 0.78) * 0.14] });
    const drum = group(g, { p: [3.1, 0, -3.1] });
    mesh(drum, G.cyl(0.36, 0.34, 0.8, 14), 0x2f6fb3, { p: [0, 0.4, 0] });
    for (const dy of [0.2, 0.6]) mesh(drum, G.torus(0.36, 0.015, 4, 14), 0x25578c, { p: [0, dy, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(drum, G.cyl(0.34, 0.34, 0.03, 14), 0x25578c, { p: [0, 0.82, 0], cast: false });
    return bz + 0.43 + 0.1 + (rows - 1) * RS;
  }

  /** Chợ cóc kiểu Nhật: mái bạt xanh nghiêng gác trên cột ống thép, diềm bạt rủ phía trước, đèn lồng giấy đỏ. */
  private jpTarp(): void {
    const g = this.content;
    this.roofBuilt = true;
    const BLUE = [0x3b74b5, 0x4a84c4];
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 3.3;
      mesh(g, G.box(3.26, 0.05, 4.6), BLUE[i % 2], { p: [x, 5.9, -2], r: [0.12, 0, 0], cast: false });
      mesh(g, G.box(0.05, 0.07, 4.62), 0xf0e6c8, { p: [x + 1.64, 5.92, -2], r: [0.12, 0, 0], cast: false }); // dây buộc mép bạt
    }
    mesh(g, G.box(9.9, 0.5, 0.04), 0x2f609c, { p: [0, 5.58, 0.38], cast: false }); // diềm bạt rủ
    for (let i = 0; i < 10; i++) mesh(g, G.cyl(0.035, 0.035, 0.02, 8), 0xc8d0d5, { p: [-4.5 + i, 5.78, 0.41], r: [Math.PI / 2, 0, 0], cast: false }); // khuy bạt
    for (const sx of [-1, 1]) mesh(g, G.cyl(0.07, 0.07, 5.9, 8), 0xb8bec2, { p: [sx * 4.7, 2.95, 0.3] }); // cột ống thép
    for (const sx of [-1, 1]) mesh(g, G.cyl(0.4, 0.46, 0.12, 10), 0x8a9094, { p: [sx * 4.7, 0.06, 0.3] }); // chân đế bê tông
    this.jpLanterns([-4.4, -3.5, 3.5, 4.4]); // đèn lồng giấy đỏ treo sát diềm bạt
  }

  /** Vách sau chợ cóc Nhật: tường khối bê tông xám, bảng tên trắng viền xanh (tên tiếng Nhật), rèm noren chữ Hán. */
  private jpBackdrop(def: StallDef, chars: string[], norenX: number): void {
    const g = this.content;
    const wall = group(g, { p: [0, 0, -4.1] });
    mesh(wall, G.box(9.9, 4.8, 0.02), 0xaeb3b3, { p: [0, 2.5, 0], cast: false });
    for (let r = 1; r < 12; r++) mesh(wall, G.box(9.9, 0.015, 0.006), 0x8e9494, { p: [0, 0.1 + r * 0.4, 0.012], cast: false });
    for (let r = 0; r < 12; r++) for (let k = 1; k < 10; k++) mesh(wall, G.box(0.015, 0.4, 0.006), 0x8e9494, { p: [-4.95 + k * 0.99 + (r % 2 ? 0.5 : 0), 0.3 + r * 0.4, 0.012], cast: false });
    mergeStatic(wall);
    const sign = group(g, { p: [0, 3.65, -4.0] });
    mesh(sign, G.box(5.8, 0.95, 0.08), 0x2f5fb0);
    mesh(sign, G.box(5.6, 0.75, 0.04), 0xfbfaf4, { p: [0, 0, 0.05], cast: false });
    const name = signText(stallSignName(def, 'jp'), '#c0392b', 5.2, 0.55);
    name.position.set(0, 0, 0.08);
    sign.add(name);
    this.jpNoren(norenX, 2.55, -3.7, chars);
  }

  /** Đèn lồng giấy đỏ chữ 肉 treo sát mái. */
  private jpLanterns(xs: number[]): void {
    const g = this.content;
    for (const x of xs) {
      const l = group(g, { p: [x, 5.0, 0.3] });
      mesh(l, G.cyl(0.008, 0.008, 0.55, 4), 0x3b2a1e, { p: [0, 0.5, 0], cast: false });
      mesh(l, G.sphere(0.3, 12, 9), 0xd9473f, { s: [1, 1.2, 1] });
      for (const dy of [0.33, -0.33]) mesh(l, G.cyl(0.17, 0.17, 0.06, 10), 0x2a1f1a, { p: [0, dy, 0], cast: false });
      for (const dy of [-0.1, 0.1]) mesh(l, G.torus(0.285, 0.008, 4, 14), 0x8f2a24, { p: [0, dy, 0], r: [Math.PI / 2, 0, 0], cast: false });
      const kanji = signText(JP_LANTERN[this.stallId ?? ''] ?? '商', '#2a1f1a', 0.3, 0.3);
      kanji.position.set(0, 0, 0.31);
      l.add(kanji);
    }
  }

  /** Mái hiên vải chàm của tiệm thịt Nhật (chợ bình dân): vải xanh chàm nghiêng, diềm trắng chữ Hán, cột gỗ sẫm, đèn lồng. */
  private jpAwning(text = '精肉店'): void {
    const g = this.content;
    for (let i = 0; i < 3; i++) mesh(g, G.box(3.26, 0.05, 4.6), i % 2 ? 0x2d4678 : 0x233a66, { p: [(i - 1) * 3.3, 5.9, -2], r: [0.12, 0, 0], cast: false });
    mesh(g, G.box(9.9, 0.62, 0.04), 0x233a66, { p: [0, 5.55, 0.4], cast: false }); // diềm vải rủ
    const t = signText(text, '#fbfaf4', 3.4, 0.5);
    t.position.set(0, 5.55, 0.43);
    g.add(t);
    for (const sx of [-1, 1]) mesh(g, G.cyl(0.09, 0.09, 5.9, 8), 0x4a2f1c, { p: [sx * 4.7, 2.95, 0.3] }); // cột gỗ
    for (const sx of [-1, 1]) mesh(g, G.box(0.5, 0.12, 0.5), 0x8a9094, { p: [sx * 4.7, 0.06, 0.3] }); // chân đế đá
    this.jpLanterns([-4.0, 4.0]);
  }

  /** Vách sau tiệm thịt Nhật: tường kem, nửa trên ốp lam gỗ nằm ngang, tấm áp phích sơ đồ cắt thịt bò. */
  private jpShopWall(meat = true): void {
    const w = group(this.content, { p: [0, 0, -4.115] });
    mesh(w, G.box(9.9, 4.8, 0.02), 0xe4d6b4, { p: [0, 2.5, 0], cast: false });
    mesh(w, G.box(9.9, 1.3, 0.03), 0xf3efe4, { p: [0, 0.75, 0.01], cast: false }); // chân tường ốp gạch trắng
    for (let i = 0; i < 17; i++) mesh(w, G.box(9.9, 0.11, 0.04), i % 2 ? 0x8a5a35 : 0x7a4a2c, { p: [0, 1.75 + i * 0.17, 0.02], cast: false }); // lam gỗ
    mesh(w, G.box(9.9, 0.06, 0.05), 0x4a2f1c, { p: [0, 1.45, 0.03], cast: false });
    if (!meat) { mergeStatic(w); return; }
    // Áp phích sơ đồ cắt thịt bò (nền trắng, hình bò đen có vạch chia)
    const pos = group(w, { p: [-3.7, 2.7, 0.05] });
    mesh(pos, G.box(1.1, 1.4, 0.02), 0xfbfaf4, { cast: false });
    mesh(pos, G.box(0.72, 0.34, 0.02), 0x1d1d1d, { p: [0, -0.05, 0.015], cast: false });
    mesh(pos, G.box(0.22, 0.24, 0.02), 0x1d1d1d, { p: [-0.42, 0.06, 0.015], cast: false });
    for (const lx of [-0.28, -0.12, 0.2, 0.32]) mesh(pos, G.box(0.06, 0.26, 0.02), 0x1d1d1d, { p: [lx, -0.3, 0.015], cast: false });
    for (const cx of [-0.18, 0, 0.18]) mesh(pos, G.box(0.012, 0.3, 0.022), 0xfbfaf4, { p: [cx, -0.05, 0.02], cast: false });
    const cap = signText('国産牛', '#1d1d1d', 0.9, 0.22);
    cap.position.set(0, 0.5, 0.02);
    pos.add(cap);
    mergeStatic(w);
  }

  /** Rèm noren trắng chữ Hán treo trên sào tre (chợ Nhật). */
  private jpNoren(cx: number, y: number, z: number, chars: string[] = ['牛', '豚', '鶏']): void {
    const g = this.content;
    mesh(g, G.cyl(0.03, 0.03, 3.4, 6), 0xb89a52, { p: [cx, y + 0.55, z], r: [0, 0, Math.PI / 2], cast: false });
    chars.forEach((ch, i) => {
      const nx = cx - 1.05 + i * 1.05;
      mesh(g, G.box(0.95, 1.05, 0.02), 0xf6f4ec, { p: [nx, y, z], cast: false });
      mesh(g, G.box(0.95, 0.04, 0.025), 0xd8d4c4, { p: [nx, y - 0.5, z], cast: false });
      const k = signText(ch, '#1d1d1d', 0.7, 0.8);
      k.position.set(nx, y + 0.03, z + 0.015);
      g.add(k);
    });
  }

  /** Thùng xốp trắng đựng đá lạnh (kiểu chợ cá Nhật) với `items` món bày trên đá. `pick` = id để bấm mua (bỏ trống = chỉ để nhìn). */
  private foamBox(parent: THREE.Object3D, p: V3, W: number, D: number, H: number, rot: number, ids: string[], pick?: string): THREE.Group {
    const b = group(parent, { p, r: [0, rot, 0] });
    const FOAM = 0xf7f7f3;
    mesh(b, G.box(W, 0.05, D), 0xe9ece8, { p: [0, 0.025, 0] });
    for (const sz of [-1, 1]) mesh(b, G.box(W, H, 0.05), FOAM, { p: [0, H / 2, sz * (D / 2 - 0.025)] });
    for (const sx of [-1, 1]) mesh(b, G.box(0.05, H, D - 0.1), FOAM, { p: [sx * (W / 2 - 0.025), H / 2, 0] });
    mesh(b, G.box(W + 0.04, 0.04, 0.07), FOAM, { p: [0, H, D / 2 - 0.02], cast: false }); // gờ miệng thùng
    mesh(b, G.box(W - 0.1, H * 0.78, D - 0.1), 0xd4ebf4, { p: [0, H * 0.4, 0], cast: false }); // lớp đá
    let seed = Math.round(W * 100 + D * 31 + p[0] * 7);
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 16; i++) mesh(b, G.box(0.1 + rnd() * 0.08, 0.08 + rnd() * 0.06, 0.1 + rnd() * 0.08), 0xe9f7fb, { p: [(rnd() - 0.5) * (W - 0.25), H * 0.8 + rnd() * 0.05, (rnd() - 0.5) * (D - 0.25)], r: [rnd(), rnd(), rnd()], cast: false });
    ids.forEach((id, i) => {
      const item = this.game.content.items.get(id);
      for (let k = 0; k < 2; k++) {
        const { obj, y } = goodsPiece(id, item.icon, Math.min(0.34, W * 0.28), i * 2 + k, 0.05, 0.05, false, 1);
        obj.position.set((((i * 2 + k) % 3) - 1) * W * 0.28, H * 0.86 + y * 0.6, (k ? 0.1 : -0.1) * D);
        b.add(obj);
      }
    });
    if (pick) b.userData.pick = { type: 'goods', id: pick } satisfies Pick;
    return b;
  }

  /**
   * CHỢ CÓC kiểu NHẬT - sạp thịt: sàn bê tông ướt sẫm, mái bạt xanh, đèn lồng giấy; hàng bày trong thùng xốp trắng đầy đá lạnh
   * (xếp bậc như chợ cá), mâm inox + thịt trên bàn ván gỗ, giá tre treo thịt (dài hơn bản Việt), rèm noren trắng chữ Hán,
   * bảng tên trắng viền xanh, người bán tạp dề trắng. Trả về z mép trước hàng bày.
   */
  private buildButcherCocJp(def: StallDef, index: number): number {
    const g = this.content;
    const WOOD = [0x7a5230, 0x6d4628, 0x835a35, 0x70492a];
    const BAMBOO = 0xb89a52;
    const z0 = -1.4;
    const H = 0.8;
    const items = this.stock(def);

    this.jpBackdrop(def, ['牛', '豚', '鶏'], 2.4);

    // Bàn ván gỗ ướt phía sau, gầm chất thùng xốp
    const L = 7.0;
    const D = 1.1;
    for (let i = 0; i < 5; i++) mesh(g, G.box(L, 0.05, D / 5 - 0.01), WOOD[i % 4], { p: [0, H, z0 - D / 2 + (i + 0.5) * (D / 5)] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(g, G.box(0.08, H, 0.08), 0x5a3a22, { p: [sx * (L / 2 - 0.15), H / 2, z0 + sz * (D / 2 - 0.1)] });
    mesh(g, G.box(L - 0.3, 0.03, 0.06), 0x5a3a22, { p: [0, 0.3, z0 + D / 2 - 0.1], cast: false });
    for (const bx of [-2.8, -1.4, 0.2, 1.7, 3.2]) this.foamBox(g, [bx, 0, z0 - 0.05], 0.7, 0.5, 0.34, 0.05 * (bx > 0 ? 1 : -1), []);
    // Mâm inox + miếng thịt đã cắt trên bàn (chỉ để nhìn, như chợ hải sản bên Nhật)
    const PIECES = items.length ? items : ['pork'];
    [-2.9, -1.85].forEach((tx, i) => {
      const tray = group(g, { p: [tx, H + 0.03, z0 + 0.12] });
      mesh(tray, G.box(0.95, 0.04, 0.6), 0xc8cdd0);
      for (const sz of [-1, 1]) mesh(tray, G.box(0.95, 0.06, 0.03), 0xc8cdd0, { p: [0, 0.04, sz * 0.285], cast: false });
      for (const sx of [-1, 1]) mesh(tray, G.box(0.03, 0.06, 0.6), 0xc8cdd0, { p: [sx * 0.46, 0.04, 0], cast: false });
      for (let k = 0; k < 3; k++) {
        const id = PIECES[(i * 3 + k) % PIECES.length];
        const { obj, y } = goodsPiece(id, this.game.content.items.get(id).icon, 0.3, k, 0.05, 0.05, false, 1);
        obj.position.set((k - 1) * 0.28, y + 0.02, 0);
        tray.add(obj);
      }
    });
    // Khúc gỗ thớt + dao phay + cân (dời sang phải để giá treo dài hơn)
    const sx0 = 2.55;
    const stump = group(g, { p: [sx0, H + 0.03, z0] });
    mesh(stump, G.cyl(0.5, 0.53, 0.25, 14), 0x5a3a22, { p: [0, 0.125, 0] });
    mesh(stump, G.cyl(0.46, 0.46, 0.012, 14), 0xc99a62, { p: [0, 0.255, 0], cast: false });
    mesh(stump, G.box(0.38, 0.1, 0.26), 0xa8333a, { p: [-0.08, 0.31, 0.04], r: [0, 0.4, 0] });
    const chop = group(stump, { p: [0.28, 0.34, 0.18], r: [0.25, 0.4, 0.15] });
    mesh(chop, G.box(0.03, 0.12, 0.035), 0x3a2a1e, { p: [0, 0.14, 0] });
    mesh(chop, G.box(0.012, 0.2, 0.13), 0xdfe6ea);
    this.dialScale([3.5, H + 0.03, z0 - 0.05]);

    // Giá tre treo thịt: kiểu Việt nhưng dài hơn (6 cụm)
    const x1 = -L / 2 + 0.2;
    const x2 = 1.4;
    const top = 2.45;
    for (const x of [x1, (x1 + x2) / 2, x2]) {
      mesh(g, G.cyl(0.05, 0.055, top - H, 7), BAMBOO, { p: [x, H + (top - H) / 2, z0 - 0.3] });
      for (const ny of [1.2, 1.9]) mesh(g, G.torus(0.055, 0.012, 4, 8), 0x8c7338, { p: [x, ny, z0 - 0.3], r: [Math.PI / 2, 0, 0], cast: false });
    }
    mesh(g, G.cyl(0.04, 0.04, x2 - x1 + 0.2, 7), BAMBOO, { p: [(x1 + x2) / 2, top, z0 - 0.3], r: [0, 0, Math.PI / 2] });
    const FILL = ['pork', 'beef', 'sausage', 'chicken', 'pork', 'beef'];
    const hung = HANG.filter((id) => items.includes(id)).slice(0, 6);
    const NC = 6;
    const span = (x2 - x1) / NC;
    for (let i = 0; i < NC; i++) {
      const id = hung[i] ?? FILL[i];
      const cluster = group(g, { p: [x1 + span * (i + 0.5), top, z0 - 0.3] });
      if (hung[i]) cluster.userData.pick = { type: 'goods', id } satisfies Pick;
      for (let k = 0; k < 2; k++) this.meatSlab(cluster, id, (k - 0.5) * span * 0.4, k + i);
    }

    // Hàng bày: thùng xốp đá, hàng sau kê cao trên chồng thùng như chợ cá
    const bz = z0 + D / 2 + 0.75;
    const plan = this.rowPlan(def, items, 9);
    const rows = plan.rows;
    const per = plan.per;
    const BW = Math.min(1.45, (L + this.grow() - 0.3) / per - 0.1);
    const BD = 0.9;
    plan.order.forEach((id) => {
      const { row, col, count: rowCount } = plan.at(id);
      const step = rows - 1 - row;
      const x = (col - (rowCount - 1) / 2) * (BW + 0.1);
      const z = bz - step * 0.95;
      if (id.startsWith('#')) return this.zoneBadge(g, id.slice(1), [x, step * 0.35, z], BW);
      for (let u = 0; u < step; u++) this.foamBox(g, [x, u * 0.4, z], BW, BD, 0.4, ((col + u) % 2 ? 1 : -1) * 0.03, []); // chồng thùng kê dưới
      const box = this.foamBox(g, [x, step * 0.4, z], BW, BD, 0.4, ((col + step) % 2 ? -1 : 1) * 0.03, [id, id], id);
      this.priceTag(box, id, [0, 0.22, BD / 2 + 0.03], BW - 0.3, -0.15);
    });
    // Chồng thùng xốp ở hai đầu bàn (nhãn chữ Hán xanh)
    for (const sx of [-1, 1]) {
      for (let u = 0; u < 3; u++) this.foamBox(g, [sx * 3.95, u * 0.4, -2.5], 0.85, 0.6, 0.4, sx * (u - 1) * 0.06, []);
      const lab = signText('国産', '#2f5fb0', 0.55, 0.22);
      lab.position.set(sx * 3.95, 1.0, -2.19);
      g.add(lab);
    }

    // Người bán tạp dề trắng, khăn buộc đầu trắng, đứng trên pallet gỗ
    const vendor = makePerson(LOOKS[(index * 3 + 5) % LOOKS.length], 'none', { ...adultShape(index * 3 + 5), width: 1.15 });
    vendor.position.set(sx0, 0.3, z0 - 0.78);
    for (let i = 0; i < 3; i++) mesh(g, G.box(1.3, 0.04, 0.26), WOOD[(i + 1) % 4], { p: [sx0, 0.28, z0 - 0.5 - i * 0.28] });
    for (const px of [-0.55, 0, 0.55]) mesh(g, G.box(0.14, 0.26, 0.84), 0x5a3a22, { p: [sx0 + px, 0.13, z0 - 0.78], cast: false });
    vendor.scale.setScalar(1.25);
    mesh(vendor, G.box(0.44, 0.55, 0.05), 0xf6f4ec, { p: [0, 0.55, 0.19], cast: false }); // tạp dề trắng
    const cleaver = group(vendor.userData.rig.armR as THREE.Object3D, { p: [0, -0.3, 0.02], r: [Math.PI / 2, 0, 0] });
    mesh(cleaver, G.box(0.03, 0.12, 0.035), 0x3a2a1e, { p: [0, 0.02, 0] });
    mesh(cleaver, G.box(0.012, 0.2, 0.13), 0xdfe6ea, { p: [0, 0.17, 0.04] });
    g.add(vendor);
    this.vendor = vendor;
    this.vendorMode = 'chop';

    // Đèn treo dưới mái bạt + vũng nước trên nền ướt + xô nhựa xanh
    this.addLamps([[-2.4, 4.3, -1.2], [2.4, 4.3, -1.2]], 5.9, true);
    for (const [px, pz, sc] of [[-1.5, 0.9, 1.6], [2.2, 0.7, 1.3], [0.2, -0.1, 1.0]] as [number, number, number][]) mesh(g, G.cyl(0.6, 0.6, 0.01, 16), 0x5e6e78, { p: [px, 0.065, pz], s: [sc, 1, sc * 0.55], cast: false, receive: false });
    const bucket = group(g, { p: [-4.1, 0, 0.1] });
    mesh(bucket, G.cyl(0.27, 0.21, 0.44, 12), 0x2f6fb3, { p: [0, 0.22, 0] });
    mesh(bucket, G.torus(0.27, 0.02, 4, 12), 0x25578c, { p: [0, 0.44, 0], r: [Math.PI / 2, 0, 0], cast: false });
    return bz + BD / 2 + 0.15;
  }


  /** Mái bạt xanh lá của chợ truyền thống Hàn: bạt căng trên khung ống thép, dây thừng vàng, bóng đèn trần treo thấp. */
  private krAwning(): void {
    const g = this.content;
    this.roofBuilt = true;
    const GREEN = [0x2f7a5a, 0x3a8a68];
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 3.3;
      mesh(g, G.box(3.26, 0.05, 4.6), GREEN[i % 2], { p: [x, 5.9, -2], r: [0.12, 0, 0], cast: false });
      mesh(g, G.box(0.05, 0.07, 4.62), 0xe9d27a, { p: [x + 1.64, 5.92, -2], r: [0.12, 0, 0], cast: false }); // dây thừng vàng
    }
    mesh(g, G.box(9.9, 0.5, 0.04), 0x25664a, { p: [0, 5.58, 0.38], cast: false }); // diềm bạt rủ
    for (let i = 0; i < 10; i++) mesh(g, G.cyl(0.035, 0.035, 0.02, 8), 0xe9d27a, { p: [-4.5 + i, 5.78, 0.41], r: [Math.PI / 2, 0, 0], cast: false });
    for (const sx of [-1, 1]) mesh(g, G.cyl(0.07, 0.07, 5.9, 8), 0x9aa3a8, { p: [sx * 4.7, 2.95, 0.3] }); // cột ống thép
    for (const sx of [-1, 1]) mesh(g, G.cyl(0.4, 0.46, 0.12, 10), 0x8a9094, { p: [sx * 4.7, 0.06, 0.3] });
    // Dây bóng đèn trần đỏ dọc diềm bạt
    for (let i = 0; i < 7; i++) {
      const x = -4.2 + i * 1.4;
      mesh(g, G.cyl(0.006, 0.006, 0.3, 4), 0x2a1f1a, { p: [x, 5.4, 0.35], cast: false });
      mesh(g, G.sphere(0.09, 8, 6), 0xff6a50, { p: [x, 5.2, 0.35], cast: false });
    }
  }

  /** Vách sau chợ cóc Hàn: tường ốp gạch men trắng ố, biển 정육점 nền đỏ chữ vàng, hai bảng đỏ nhỏ 한우 / 국내산. */
  private krBackdrop(def: StallDef, withTags = true): void {
    const g = this.content;
    const wall = group(g, { p: [0, 0, -4.1] });
    mesh(wall, G.box(9.9, 4.8, 0.02), 0xd9dcd6, { p: [0, 2.5, 0], cast: false });
    for (let r = 1; r < 16; r++) mesh(wall, G.box(9.9, 0.012, 0.006), 0xaeb2ab, { p: [0, 0.1 + r * 0.3, 0.012], cast: false });
    for (let k = 1; k < 33; k++) mesh(wall, G.box(0.012, 4.8, 0.006), 0xaeb2ab, { p: [-4.95 + k * 0.3, 2.5, 0.012], cast: false });
    mesh(wall, G.box(9.9, 0.9, 0.03), 0xa9a69a, { p: [0, 0.55, 0.01], cast: false }); // chân tường ố bẩn
    mergeStatic(wall);
    const sign = group(g, { p: [0, 3.65, -4.0] });
    mesh(sign, G.box(5.8, 0.95, 0.1), 0x7d1c1c);
    mesh(sign, G.box(5.6, 0.75, 0.04), 0xc4252b, { p: [0, 0, 0.06], cast: false });
    const name = signText(stallSignName(def, 'kr'), '#ffe35a', 5.2, 0.58);
    name.position.set(0, 0, 0.09);
    sign.add(name);
    const tags = KR_TAGS[def.id] ?? ['시장', '식품'];
    for (const [bx, txt] of withTags ? ([[-3.7, tags[0]], [3.7, tags[1]]] as [number, string][]) : []) {
      const b = group(g, { p: [bx, 2.6, -4.0] });
      mesh(b, G.box(1.2, 0.62, 0.05), 0xffffff);
      mesh(b, G.box(1.1, 0.52, 0.03), 0xc4252b, { p: [0, 0, 0.03], cast: false });
      const t = signText(txt, '#ffffff', 1.0, 0.42);
      t.position.set(0, 0, 0.055);
      b.add(t);
    }
  }

  /** Thau nhựa đỏ (다라이) hình chữ nhật đựng thịt, lót giấy trắng; `pick` = id để bấm mua. */
  private krTub(parent: THREE.Object3D, p: V3, W: number, D: number, H: number, rot: number, ids: string[], pick?: string): THREE.Group {
    const b = group(parent, { p, r: [0, rot, 0] });
    const RED = 0xc83a30;
    mesh(b, G.box(W, 0.05, D), 0xa52e26, { p: [0, 0.025, 0] });
    for (const sz of [-1, 1]) mesh(b, G.box(W, H, 0.05), RED, { p: [0, H / 2, sz * (D / 2 - 0.025)] });
    for (const sx of [-1, 1]) mesh(b, G.box(0.05, H, D - 0.1), RED, { p: [sx * (W / 2 - 0.025), H / 2, 0] });
    mesh(b, G.box(W + 0.05, 0.04, D + 0.05), 0xd9473d, { p: [0, H, 0], cast: false }); // viền miệng thau
    mesh(b, G.box(W - 0.1, H * 0.7, D - 0.1), 0xf2ece0, { p: [0, H * 0.4, 0], cast: false }); // lớp giấy lót
    ids.forEach((id, i) => {
      const item = this.game.content.items.get(id);
      for (let k = 0; k < 2; k++) {
        const { obj, y } = goodsPiece(id, item.icon, Math.min(0.34, W * 0.28), i * 2 + k, 0.05, 0.05, false, 1);
        obj.position.set((((i * 2 + k) % 3) - 1) * W * 0.28, H * 0.86 + y * 0.6, (k ? 0.1 : -0.1) * D);
        b.add(obj);
      }
    });
    if (pick) b.userData.pick = { type: 'goods', id: pick } satisfies Pick;
    return b;
  }

  /**
   * CHỢ CÓC kiểu HÀN - sạp thịt (kiểu tiệm 정육점 ở chợ truyền thống): bàn inox dài, thịt bày trong thau nhựa đỏ lót giấy,
   * giá ống thép treo thịt dưới đèn trần đỏ, thớt gỗ khối + dao phay + cân, tạp dề đỏ, két soju xanh, bạt xanh lá.
   * Trả về z mép trước hàng bày.
   */
  private buildButcherCocKr(def: StallDef, index: number): number {
    const g = this.content;
    const STEEL = 0xc8cdd0;
    const z0 = -1.4;
    const H = 0.85;
    const items = this.stock(def);
    this.krBackdrop(def);

    // Bàn inox phía sau: mặt inox, chân ống, kệ dưới chất thau đỏ
    const L = 7.0;
    const D = 1.1;
    mesh(g, G.box(L, 0.05, D), STEEL, { p: [0, H, z0 - D / 2] });
    mesh(g, G.box(L, 0.1, 0.04), 0xaab0b4, { p: [0, H - 0.07, z0 - 0.04], cast: false }); // gờ trước
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(g, G.cyl(0.035, 0.035, H, 6), 0x9aa3a8, { p: [sx * (L / 2 - 0.15), H / 2, z0 - D / 2 + sz * (D / 2 - 0.1)] });
    mesh(g, G.box(L - 0.3, 0.03, D - 0.2), STEEL, { p: [0, 0.3, z0 - D / 2], cast: false });
    for (const bx of [-2.6, -0.9, 0.8, 2.3]) this.krTub(g, [bx, 0.31, z0 - D / 2], 0.8, 0.6, 0.3, 0.04 * (bx > 0 ? 1 : -1), []);
    // Mâm inox + miếng thịt trên bàn
    const PIECES = items.length ? items : ['pork'];
    [-2.9, -1.85].forEach((tx, i) => {
      const tray = group(g, { p: [tx, H + 0.03, z0 - 0.5] });
      mesh(tray, G.box(0.95, 0.04, 0.6), 0xe4e8ea);
      for (const sz of [-1, 1]) mesh(tray, G.box(0.95, 0.06, 0.03), 0xe4e8ea, { p: [0, 0.04, sz * 0.285], cast: false });
      for (const sx of [-1, 1]) mesh(tray, G.box(0.03, 0.06, 0.6), 0xe4e8ea, { p: [sx * 0.46, 0.04, 0], cast: false });
      for (let k = 0; k < 3; k++) {
        const id = PIECES[(i * 3 + k) % PIECES.length];
        const { obj, y } = goodsPiece(id, this.game.content.items.get(id).icon, 0.3, k, 0.05, 0.05, false, 1);
        obj.position.set((k - 1) * 0.28, y + 0.02, 0);
        tray.add(obj);
      }
    });
    // Thớt gỗ khối dày + dao phay + cân
    const sx0 = 2.55;
    const block = group(g, { p: [sx0, H + 0.03, z0 - 0.5] });
    mesh(block, G.cyl(0.52, 0.55, 0.3, 14), 0x6b4524, { p: [0, 0.15, 0] });
    mesh(block, G.cyl(0.48, 0.48, 0.012, 14), 0xc99a62, { p: [0, 0.306, 0], cast: false });
    mesh(block, G.box(0.4, 0.1, 0.26), 0xd6847a, { p: [-0.06, 0.37, 0.03], r: [0, 0.3, 0] }); // tảng ba chỉ
    mesh(block, G.box(0.4, 0.03, 0.26), 0xf4e8dc, { p: [-0.06, 0.41, 0.03], r: [0, 0.3, 0], cast: false });
    const chop = group(block, { p: [0.3, 0.4, 0.18], r: [0.25, 0.4, 0.15] });
    mesh(chop, G.box(0.03, 0.12, 0.035), 0x3a2a1e, { p: [0, 0.14, 0] });
    mesh(chop, G.box(0.012, 0.2, 0.13), 0xdfe6ea);
    this.dialScale([3.7, H + 0.03, z0 - 0.55]);

    // Giá treo thịt: ống thép bắc trên hai cột, móc chữ S
    const x1 = -L / 2 + 0.2;
    const x2 = 1.4;
    const top = 2.45;
    for (const x of [x1, (x1 + x2) / 2, x2]) {
      mesh(g, G.cyl(0.04, 0.045, top - H, 7), 0xb3b9bd, { p: [x, H + (top - H) / 2, z0 - 0.9] });
      for (const ny of [1.3, 2.0]) mesh(g, G.torus(0.045, 0.01, 4, 8), 0x8a9094, { p: [x, ny, z0 - 0.9], r: [Math.PI / 2, 0, 0], cast: false });
    }
    mesh(g, G.cyl(0.035, 0.035, x2 - x1 + 0.2, 7), 0xb3b9bd, { p: [(x1 + x2) / 2, top, z0 - 0.9], r: [0, 0, Math.PI / 2] });
    const FILL = ['pork', 'beef', 'sausage', 'chicken', 'pork', 'beef'];
    const hung = HANG.filter((id) => items.includes(id)).slice(0, 6);
    const NC = 6;
    const span = (x2 - x1) / NC;
    for (let i = 0; i < NC; i++) {
      const id = hung[i] ?? FILL[i];
      const cluster = group(g, { p: [x1 + span * (i + 0.5), top, z0 - 0.9] });
      if (hung[i]) cluster.userData.pick = { type: 'goods', id } satisfies Pick;
      for (let k = 0; k < 2; k++) this.meatSlab(cluster, id, (k - 0.5) * span * 0.4, k + i);
    }

    // Hàng bày phía trước: thau nhựa đỏ lót giấy, hàng sau kê trên thau úp
    const bz = z0 + 0.75;
    const plan = this.rowPlan(def, items, 9);
    const rows = plan.rows;
    const per = plan.per;
    const BW = Math.min(1.45, (L + this.grow() - 0.3) / per - 0.1);
    const BD = 0.9;
    plan.order.forEach((id) => {
      const { row, col, count: rowCount } = plan.at(id);
      const step = rows - 1 - row;
      const x = (col - (rowCount - 1) / 2) * (BW + 0.1);
      const z = bz - step * 0.95;
      if (id.startsWith('#')) return this.zoneBadge(g, id.slice(1), [x, step * 0.35, z], BW);
      for (let u = 0; u < step; u++) this.krTub(g, [x, u * 0.3, z], BW, BD, 0.3, ((col + u) % 2 ? 1 : -1) * 0.03, []);
      const tub = this.krTub(g, [x, step * 0.3, z], BW, BD, 0.3, ((col + step) % 2 ? -1 : 1) * 0.03, [id, id], id);
      this.priceTag(tub, id, [0, 0.18, BD / 2 + 0.03], BW - 0.3, -0.15);
    });
    // Chồng thau đỏ ở hai đầu bàn
    for (const sx of [-1, 1]) for (let u = 0; u < 3; u++) this.krTub(g, [sx * 3.95, u * 0.3, -2.5], 0.85, 0.6, 0.3, sx * (u - 1) * 0.06, []);

    // Người bán tạp dề đỏ
    const vendor = makePerson(LOOKS[(index * 3 + 5) % LOOKS.length], 'none', { ...adultShape(index * 3 + 5), width: 1.1 });
    vendor.position.set(sx0, 0.3, z0 - 1.25);
    mesh(g, G.box(1.5, 0.3, 0.7), 0x8a9094, { p: [sx0, 0.15, z0 - 1.25], cast: false }); // bục kê chân
    vendor.scale.setScalar(1.25);
    mesh(vendor, G.box(0.44, 0.55, 0.05), 0xb23a32, { p: [0, 0.55, 0.19], cast: false });
    const cleaver = group(vendor.userData.rig.armR as THREE.Object3D, { p: [0, -0.3, 0.02], r: [Math.PI / 2, 0, 0] });
    mesh(cleaver, G.box(0.03, 0.12, 0.035), 0x3a2a1e, { p: [0, 0.02, 0] });
    mesh(cleaver, G.box(0.012, 0.2, 0.13), 0xdfe6ea, { p: [0, 0.17, 0.04] });
    g.add(vendor);
    this.vendor = vendor;
    this.vendorMode = 'chop';

    // Đèn đỏ + két soju xanh + ghế nhựa
    this.addLamps([[-2.4, 4.3, -1.2], [2.4, 4.3, -1.2]], 5.9, true);
    const crate = group(g, { p: [-4.2, 0, 0.2] });
    mesh(crate, G.box(0.7, 0.3, 0.5), 0x4a8bd6, { p: [0, 0.15, 0] });
    for (let i = 0; i < 6; i++) mesh(crate, G.cyl(0.05, 0.05, 0.3, 6), 0x2f9a5a, { p: [-0.25 + (i % 3) * 0.25, 0.45, (i < 3 ? -1 : 1) * 0.12] });
    const stool = group(g, { p: [-3.3, 0, z0 - 1.3] });
    mesh(stool, G.cyl(0.22, 0.2, 0.05, 12), 0x3a74c2, { p: [0, 0.4, 0] });
    for (const a of [0, 1, 2, 3]) mesh(stool, G.cyl(0.025, 0.03, 0.4, 5), 0x3a74c2, { p: [Math.cos(a * 1.57 + 0.78) * 0.14, 0.2, Math.sin(a * 1.57 + 0.78) * 0.14] });
    return bz + BD / 2 + 0.15;
  }


  /** Mái nhà kho chợ đầu mối: tôn xám xanh nghiêng gác trên dàn xà thép, hai cột thép sơn xanh có vạch vàng - đen chân cột, đèn tuýp. */
  private dmRoof(): void {
    const g = this.content;
    for (let i = 0; i < 7; i++) mesh(g, G.box(3.46, 0.05, 3.2), i % 2 ? 0x9fb0bb : 0x8c9ea9, { p: [(i - 3) * 3.4, 5.9, -2.8], r: [0.12, 0, 0], cast: false });
    for (let i = 0; i < 11; i++) mesh(g, G.box(0.14, 0.18, 3.2), 0x4a5560, { p: [-11 + i * 2.2, 5.78, -2.8], r: [0.12, 0, 0], cast: false }); // xà ngang
    mesh(g, G.box(23.8, 0.22, 0.12), 0x4a5560, { p: [0, 5.6, -1.2], cast: false }); // xà mép trước (tựa lên hai tường bên, không còn cột chắn tầm nhìn)
    const tube = new THREE.MeshBasicMaterial({ color: 0xf4fbff });
    for (const x of [-7.8, -5.2, -2.6, 0, 2.6, 5.2, 7.8]) mesh(g, G.box(1.5, 0.06, 0.12), tube, { p: [x, 5.5, -1.2], cast: false, receive: false });
    this.addLamps([[-5.2, 5.4, -1.2], [0, 5.4, -1.2], [5.2, 5.4, -1.2]], 5.9, false);
  }

  /** Vách sau chợ đầu mối: tường panel kho lạnh trắng, dải xanh chân tường, cửa kho lạnh có rèm nhựa, biển tên xanh trắng "bán sỉ". */
  private dmBackdrop(def: StallDef): void {
    const g = this.content;
    const wall = group(g, { p: [0, 0, -4.1] });
    const WW = 23.76; // tường rộng cả nhà kho (24 ô panel)
    mesh(wall, G.box(WW, 6.2, 0.02), 0xd3dadd, { p: [0, 3.2, 0], cast: false }); // cao tới sát mái
    for (let k = 1; k < 24; k++) mesh(wall, G.box(0.014, 6.2, 0.006), 0xaab3b7, { p: [-WW / 2 + k * 0.99, 3.2, 0.012], cast: false }); // khe panel
    mesh(wall, G.box(WW, 1.0, 0.03), 0x2a5a9a, { p: [0, 0.6, 0.01], cast: false }); // dải xanh chân tường
    mesh(wall, G.box(WW, 0.05, 0.04), 0xf0c030, { p: [0, 1.12, 0.02], cast: false }); // vạch vàng
    for (const sx of [-1, 1]) { // tường bên: khép kín nhà kho như bước vào siêu thị
      const sw = group(g, { p: [sx * 11.9, 0, 2.6] });
      mesh(sw, G.box(0.02, 6.2, 13.4), 0xd3dadd, { p: [0, 3.2, 0], cast: false });
      mesh(sw, G.box(0.03, 1.0, 13.4), 0x2a5a9a, { p: [-sx * 0.01, 0.6, 0], cast: false });
      mesh(sw, G.box(0.04, 0.05, 13.4), 0xf0c030, { p: [-sx * 0.02, 1.12, 0], cast: false });
    }
    // Cửa kho lạnh: khung thép + rèm nhựa dải
    const door = group(wall, { p: [3.55, 0, 0.03] });
    mesh(door, G.box(1.7, 2.7, 0.06), 0x8a959b, { p: [0, 1.4, 0], cast: false });
    for (let i = 0; i < 8; i++) mesh(door, G.box(0.17, 2.5, 0.03), i % 2 ? 0xc9e2ec : 0xdbeef5, { p: [-0.74 + i * 0.21, 1.3, 0.05], cast: false });
    const cold = signText('-18°C', '#2a5a9a', 0.9, 0.3);
    cold.position.set(0, 2.95, 0.05);
    door.add(cold);
    mergeStatic(wall);
    const sign = group(g, { p: [0, 4.15, -4.0] });
    mesh(sign, G.box(6.0, 1.05, 0.1), 0x1f3f73);
    mesh(sign, G.box(5.8, 0.85, 0.04), 0xfbfaf4, { p: [0, 0, 0.06], cast: false });
    const name = signText(def.name, '#1f4a8f', 5.4, 0.52);
    name.position.set(0, 0.12, 0.09);
    sign.add(name);
    const sub = signText('BÁN SỈ · BÁN LẺ · GIAO TẬN NƠI', '#c0392b', 4.6, 0.2);
    sub.position.set(0, -0.26, 0.09);
    sign.add(sub);
  }

  /** Thùng nhựa bán sỉ (xanh dương / trắng) đựng thịt, lót túi nilon; `pick` = id để bấm mua. */
  private dmCrate(parent: THREE.Object3D, p: V3, W: number, D: number, H: number, rot: number, color: number, ids: string[], pick?: string): THREE.Group {
    const b = group(parent, { p, r: [0, rot, 0] });
    mesh(b, G.box(W, 0.04, D), color, { p: [0, 0.02, 0] });
    for (const sz of [-1, 1]) mesh(b, G.box(W, H, 0.04), color, { p: [0, H / 2, sz * (D / 2 - 0.02)] });
    for (const sx of [-1, 1]) mesh(b, G.box(0.04, H, D - 0.08), color, { p: [sx * (W / 2 - 0.02), H / 2, 0] });
    mesh(b, G.box(W - 0.08, H * 0.7, D - 0.08), 0xdedbd0, { p: [0, H * 0.38, 0], cast: false }); // túi nilon lót
    ids.forEach((id, i) => {
      const item = this.game.content.items.get(id);
      for (let k = 0; k < 2; k++) {
        const { obj, y } = goodsPiece(id, item.icon, Math.min(0.3, W * 0.3), i * 2 + k, 0.05, 0.05, false, 1);
        obj.position.set((k - 0.5) * W * 0.4, H * 0.8 + y * 0.5, (k ? 0.06 : -0.06));
        b.add(obj);
      }
    });
    if (pick) b.userData.pick = { type: 'goods', id: pick } satisfies Pick;
    return b;
  }

  /**
   * CHỢ ĐẦU MỐI kiểu VIỆT NAM - sạp thịt: nhà kho mái tôn, vách panel kho lạnh, nửa con heo + bò treo cả con trên ray thép,
   * bàn inox dài có thớt cây to + cân bàn, thịt bày trong thùng nhựa xanh / trắng xếp bậc (bán sỉ), xe nâng tay + pallet thùng ở hai đầu.
   * Trả về z mép trước hàng bày.
   */
  private buildButcherDauMoi(def: StallDef, index: number): number {
    const g = this.content;
    const STEEL = 0xc8d0d5;
    const L = 11;
    const D = 1.1;
    const H = 0.95;
    const z0 = -1.4;
    const items = this.stock(def);
    this.dmBackdrop(def);

    // Bàn inox phía sau
    mesh(g, G.box(L, 0.06, D), STEEL, { p: [0, H, z0] });
    mesh(g, G.box(L, 0.12, 0.04), 0xaab4ba, { p: [0, H - 0.06, z0 + D / 2] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(g, G.cyl(0.035, 0.035, H, 6), 0xaab4ba, { p: [sx * (L / 2 - 0.15), H / 2, z0 + sz * (D / 2 - 0.12)] });
    mesh(g, G.box(L - 0.3, 0.04, D - 0.25), 0xb6bfc5, { p: [0, 0.25, z0] });
    for (let i = 0; i < 5; i++) mesh(g, G.box(0.55, 0.3, 0.4), 0xffffff, { p: [-4.4 + i * 2.2, 0.42, z0], cast: false });

    // Ray thép treo nửa con heo / bò sau lưng bàn
    const rz = -3.35;
    const ry = 3.55;
    for (const x of [-5.5, 0, 5.5]) mesh(g, G.cyl(0.035, 0.035, ry - 2.2, 7), 0xaab4ba, { p: [x, ry - (ry - 2.2) / 2 + 0.0, rz - 0.05] });
    mesh(g, G.cyl(0.04, 0.04, 11.4, 8), 0xaab4ba, { p: [0, ry, rz], r: [0, 0, Math.PI / 2] });
    [-5.2, -4.0, -2.8, -1.6, -0.4, 3.0, 4.2, 5.2].forEach((x, i) => {
      const cluster = group(g, { p: [x, ry, rz] });
      cluster.scale.setScalar(1.35);
      this.meatSlab(cluster, i === 3 || i === 6 || i === 7 ? 'beef' : 'pork', 0, i * 2);
    });

    // Giá treo bán lẻ (bấm mua): bên trái, thấp hơn ray
    const items0 = items;
    const x1 = -L / 2 + 0.3;
    const x2 = -0.6;
    const top = 2.5;
    for (const x of [x1, x2]) mesh(g, G.cyl(0.04, 0.04, top - H, 8), STEEL, { p: [x, H + (top - H) / 2, z0 - 0.3] });
    mesh(g, G.cyl(0.035, 0.035, x2 - x1, 8), STEEL, { p: [(x1 + x2) / 2, top, z0 - 0.3], r: [0, 0, Math.PI / 2] });
    const FILL = ['pork', 'beef', 'sausage', 'whole_chicken', 'pork'];
    const NC = 5;
    const hung = HANG.filter((id) => items0.includes(id)).slice(0, NC);
    const span = (x2 - x1) / NC;
    for (let i = 0; i < NC; i++) {
      const id = hung[i] ?? FILL[i];
      const cluster = group(g, { p: [x1 + span * (i + 0.5), top, z0 - 0.3] });
      if (hung[i]) cluster.userData.pick = { type: 'goods', id } satisfies Pick;
      for (let k = 0; k < 2; k++) this.meatSlab(cluster, id, (k - 0.5) * span * 0.42, k + i);
    }

    // Hàng bày: thùng nhựa xếp bậc thang (hàng sau kê cao), mỗi món một thùng
    const GAP = 0.14;
    const ROW = 0.9;
    const plan = this.rowPlan(def, items, 9);
    const rows = plan.rows;
    const per = plan.per;
    const cw = Math.min(1.25, (L + this.grow() - 0.2 - GAP * (per - 1)) / per);
    const depth = rows * ROW + 0.2;
    const cz = z0 + D / 2 + depth / 2 + 0.05;
    const PH = 0.12; // bệ bày thấp sát nền; giữa các khu để lối đi cho khách vào xem hàng
    const stride = cw + GAP;
    const zx = (c: number) => (c - 0.5 - (plan.per - 1) / 2) * stride + GAP / 2; // mép trái ô cột c (đơn vị mét)
    const zoneSpans = def.zones && plan.spans.length > 1 ? plan.spans : [{ c0: 0, c1: plan.per, rows }];
    for (const sp of zoneSpans) {
      const x0 = zx(sp.c0);
      const x1 = zx(sp.c1) - GAP / 2 + GAP / 2;
      mesh(g, G.box(x1 - x0 + 0.1, PH, depth), 0xaab2b6, { p: [(x0 + x1) / 2, PH / 2, cz] });
      mesh(g, G.box(x1 - x0 + 0.14, 0.04, depth + 0.04), 0x8a949a, { p: [(x0 + x1) / 2, PH, cz] });
    }
    this.dmAisles = zoneSpans.slice(0, -1).map((sp, i) => ({ x: (zx(sp.c1) + zx(zoneSpans[i + 1].c0)) / 2, z: cz }));
    plan.order.forEach((id) => {
      const { row, col, count } = plan.at(id);
      const step = rows - 1 - row;
      const tx = (col - (count - 1) / 2) * (cw + GAP);
      const tz = cz - depth / 2 + 0.1 + ROW * (row + 0.5) - 0.04;
      if (step) mesh(g, G.box(cw, step * 0.42, 0.5), 0xb9c0c4, { p: [tx, PH + step * 0.21, tz], cast: false });
      if (id.startsWith('#')) return this.zoneBadge(g, id.slice(1), [tx, PH + 0.03 + step * 0.42, tz], cw);
      const crate = this.dmCrate(g, [tx, PH + 0.03 + step * 0.42, tz], cw, 0.54, 0.26, ((col + row) % 2 ? 1 : -1) * 0.02, (col + row) % 2 ? 0x2f6fb3 : 0xd9d6cb, [id], id);
      this.priceTag(crate, id, [0, 0.27, 0.3], cw - 0.1, -0.7);
    });

    const ax = this.dmAisles[1]?.x ?? 1.6; // cô Bủm đứng ở lối giữa khu heo và khu bò cho dễ thấy
    // Thớt cây to + dao phay + cân bàn
    const board = group(g, { p: [ax, H + 0.03, z0] });
    mesh(board, G.cyl(0.66, 0.7, 0.36, 20), 0xa87a48, { p: [0, 0.18, 0] });
    mesh(board, G.cyl(0.6, 0.6, 0.006, 20), 0x926437, { p: [0, 0.363, 0], cast: false });
    mesh(board, G.box(0.46, 0.12, 0.3), 0xa8333a, { p: [-0.12, 0.43, 0.05], r: [0, 0.4, 0] });
    mesh(board, G.box(0.2, 0.09, 0.22), 0xf0a1a1, { p: [0.28, 0.41, -0.2], r: [0, -0.3, 0] });
    const chop = group(board, { p: [0.36, 0.45, 0.22], r: [0.25, 0.4, 0.15] });
    mesh(chop, G.box(0.03, 0.12, 0.035), 0x3a2a1e, { p: [0, 0.14, 0] });
    mesh(chop, G.box(0.012, 0.2, 0.14), 0xdfe6ea);
    // Cân điện tử: đế trắng, màn hình + bàn phím nghiêng, khay inox có miếng thịt
    const sc = group(g, { p: [ax + 1.3, H + 0.03, z0 - 0.05] });
    mesh(sc, G.box(0.56, 0.13, 0.42), 0xe8ecee, { p: [0, 0.065, 0] });
    mesh(sc, G.box(0.58, 0.02, 0.44), 0xc8d0d5, { p: [0, 0.14, 0], cast: false });
    const pane = group(sc, { p: [0, 0.2, 0.16], r: [-0.55, 0, 0] });
    mesh(pane, G.box(0.5, 0.05, 0.16), 0xdfe3e6);
    for (let i = 0; i < 3; i++) mesh(pane, G.box(0.14, 0.012, 0.04), i === 2 ? 0xf0c040 : 0xa9c9a0, { p: [-0.16 + i * 0.16, 0.03, -0.04], cast: false });
    for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) mesh(pane, G.box(0.055, 0.012, 0.03), c === 5 ? 0xe2574c : 0xf7f7f2, { p: [-0.21 + c * 0.082, 0.03, 0.015 + r * 0.04], cast: false });
    for (const sx of [-1, 1]) mesh(sc, G.box(0.05, 0.12, 0.05), 0xaab4ba, { p: [sx * 0.2, 0.2, -0.1] });
    mesh(sc, G.box(0.54, 0.035, 0.4), 0xc8d0d5, { p: [0, 0.29, -0.06] });
    mesh(sc, G.box(0.46, 0.01, 0.32), 0xe6ecef, { p: [0, 0.31, -0.06], cast: false });
    mesh(sc, G.box(0.2, 0.08, 0.15), 0xa8333a, { p: [0, 0.36, -0.06], r: [0, 0.3, 0] });
    // Máy xay thịt công nghiệp: thân inox, phễu, ống xay ngang, nút bật / tắt
    const gr = group(g, { p: [ax + 2.5, H + 0.03, z0 - 0.1], s: [1.4, 1.4, 1.4] });
    mesh(gr, G.box(0.9, 0.06, 0.6), 0x8e979d, { p: [0, 0.03, 0] });
    mesh(gr, G.box(0.5, 0.5, 0.46), 0xdfe5e8, { p: [-0.15, 0.31, 0] });
    mesh(gr, G.box(0.52, 0.06, 0.48), 0x9aa3a8, { p: [-0.15, 0.58, 0] });
    mesh(gr, G.cyl(0.14, 0.14, 0.3, 14), 0xc9d1d5, { p: [0.22, 0.28, 0.02], r: [0, 0, Math.PI / 2] });
    mesh(gr, G.cyl(0.17, 0.17, 0.05, 14), 0x9aa3a8, { p: [0.4, 0.28, 0.02], r: [0, 0, Math.PI / 2] });
    mesh(gr, G.cyl(0.3, 0.12, 0.22, 16), 0xe9eef0, { p: [0.18, 0.55, 0.02] });
    mesh(gr, G.torus(0.3, 0.02, 4, 16), 0xaab4ba, { p: [0.18, 0.66, 0.02], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(gr, G.box(0.2, 0.08, 0.14), 0xa8333a, { p: [0.18, 0.7, 0.02], r: [0, 0.3, 0] });
    mesh(gr, G.cyl(0.04, 0.04, 0.12, 8), 0x2e7d32, { p: [-0.2, 0.34, 0.24], r: [Math.PI / 2, 0, 0] });
    mesh(gr, G.cyl(0.04, 0.04, 0.12, 8), 0xc0392b, { p: [-0.08, 0.34, 0.24], r: [Math.PI / 2, 0, 0] });
    mesh(gr, G.box(0.28, 0.05, 0.02), 0x3a3f44, { p: [-0.15, 0.46, 0.235], cast: false });
    for (const sz of [-1, 1]) mesh(gr, G.cyl(0.03, 0.03, 0.16, 6), 0x6b7378, { p: [-0.38, 0.1, sz * 0.2] });
    mesh(g, G.box(0.7, 0.04, 0.45), 0xb6bfc5, { p: [ax + 2.65, H + 0.05, z0 + 0.38] }); // khay hứng thịt xay
    for (let i = 0; i < 5; i++) mesh(g, G.sphere(0.09 - i * 0.007, 8, 6), 0xd9696f, { p: [ax + 2.45 + i * 0.1, H + 0.12 + (i % 2) * 0.02, z0 + 0.38 + (i % 3 - 1) * 0.06], s: [1, 0.7, 1] });

    // Pallet thùng ở hai đầu + xe nâng tay vàng
    for (const sx of [-1, 1]) {
      const px = sx * (L / 2 + this.grow() / 2 + 1.0);
      mesh(g, G.box(0.9, 0.14, 0.9), 0xb98a55, { p: [px, 0.07, -2.5] });
      for (let u = 0; u < 3; u++) this.dmCrate(g, [px, 0.14 + u * 0.26, -2.5], 0.8, 0.8, 0.26, sx * (u - 1) * 0.05, u % 2 ? 0xd9d6cb : 0x2f6fb3, []);
    }
    const jack = group(g, { p: [L / 2 + this.grow() / 2 + 1.3, 0, 1.4], r: [0, -0.35, 0] });
    for (const sx of [-1, 1]) mesh(jack, G.box(0.14, 0.1, 1.1), 0xf0c030, { p: [sx * 0.22, 0.09, 0] }); // hai càng
    mesh(jack, G.box(0.6, 0.12, 0.2), 0xf0c030, { p: [0, 0.2, 0.55] });
    mesh(jack, G.cyl(0.03, 0.03, 0.9, 6), 0x2a2a2a, { p: [0, 0.65, 0.6], r: [-0.25, 0, 0] });
    mesh(jack, G.box(0.35, 0.05, 0.05), 0x2a2a2a, { p: [0, 1.1, 0.68], cast: false });

    // Người bán: tạp dề nhựa xanh, đứng bục
    const vendor = makePerson(LOOKS[(index * 3 + 5) % LOOKS.length], 'none', { ...adultShape(index * 3 + 5), width: 1.25, hair: 'bun' });
    vendor.position.set(ax, 0.32, z0 - 0.82);
    mesh(g, G.box(1.5, 0.32, 0.8), 0x8a949a, { p: [ax, 0.16, z0 - 0.9] });
    vendor.scale.setScalar(1.25);
    mesh(vendor, G.box(0.44, 0.55, 0.05), 0x2f6fb3, { p: [0, 0.55, 0.19], cast: false });
    const cleaver = group(vendor.userData.rig.armR as THREE.Object3D, { p: [0, -0.3, 0.02], r: [Math.PI / 2, 0, 0] });
    mesh(cleaver, G.box(0.03, 0.12, 0.035), 0x3a2a1e, { p: [0, 0.02, 0] });
    mesh(cleaver, G.box(0.012, 0.2, 0.13), 0xdfe6ea, { p: [0, 0.17, 0.04] });
    g.add(vendor);
    this.vendor = vendor;
    this.vendorMode = 'chop';
    return cz + depth / 2;
  }

  /** Tiệm 25caaaaa: phòng hồng, quầy pha chế có biển logo, bảng menu, bàn ghế cho cả đội ngồi ăn. */
  private buildKiosk(def: StallDef): void {
    const g = this.content;
    // Sàn trơn màu be ấm cho đỡ rối mắt, đỡ chói
    mesh(g, G.box(11, 0.1, 9), 0xdcb88c, { p: [0, 0, -1], receive: true }); // sàn màu be (vàng cam nhạt) cho đỡ chói
    mesh(g, G.box(11, 3.8, 0.15), 0xf4a7bd, { p: [0, 1.9, -5.4] });
    // Hai tường bên chạy suốt tới mép trước của sàn
    for (const sx of [-1, 1]) mesh(g, G.box(0.15, 3.8, 9.05), 0xf4a7bd, { p: [sx * 5.5, 1.9, -0.98] });
    // Cửa sổ hai bên tường: khung trắng, kính xanh nhạt, song chữ thập, bậu cửa có chậu hoa nhỏ
    const glass = new THREE.MeshBasicMaterial({ color: 0xcdeeff });
    for (const sx of [-1, 1]) {
      for (const z of [-3.0, 0.4]) {
        const w = group(g, { p: [sx * 5.4, 2.0, z], r: [0, sx > 0 ? -Math.PI / 2 : Math.PI / 2, 0] });
        mesh(w, G.box(1.7, 1.3, 0.06), 0xffffff, { cast: false });
        mesh(w, G.box(1.5, 1.1, 0.07), glass, { cast: false, receive: false });
        mesh(w, G.box(0.06, 1.1, 0.08), 0xffffff, { cast: false });
        mesh(w, G.box(1.5, 0.06, 0.08), 0xffffff, { cast: false });
        mesh(w, G.box(1.8, 0.08, 0.22), 0xf28fb0, { p: [0, -0.7, 0.08], cast: false }); // bậu cửa
        mesh(w, G.cyl(0.1, 0.08, 0.14, 10), 0xd9785b, { p: [0.45, -0.58, 0.1], cast: false });
        mesh(w, G.sphere(0.11, 8, 6), 0x7fc35a, { p: [0.45, -0.45, 0.1], cast: false });
      }
    }
    this.addLamps([[-2.6, 3.3, -1.4], [1.2, 3.3, -3.0], [2.4, 3.3, 0.9], [-0.8, 3.3, 1.6]], 3.8);
    // Sọc tường như logo
    for (let i = 0; i < 11; i++) mesh(g, G.box(0.45, 3.8, 0.02), 0xf8c6d4, { p: [-5 + i, 1.9, -5.32], cast: false });
    // Quầy pha chế + máy, ly matcha, logo phía trên
    mesh(g, G.box(5.2, 1.0, 1.0), 0xffffff, { p: [1.2, 0.5, -3.9] });
    mesh(g, G.box(5.4, 0.08, 1.15), 0xf28fb0, { p: [1.2, 1.04, -3.9] });
    for (let i = 0; i < 5; i++) {
      mesh(g, G.cyl(0.11, 0.09, 0.32, 10), 0xffffff, { p: [-0.6 + i * 0.6, 1.24, -3.6] });
      mesh(g, G.cyl(0.1, 0.08, 0.2, 10), i % 2 ? 0x7fb35a : 0xd9b38c, { p: [-0.6 + i * 0.6, 1.2, -3.6] });
    }
    mesh(g, G.box(0.7, 0.8, 0.5), 0x9aa6b2, { p: [3.1, 1.48, -4.1] }); // máy xay
    logoBoard(g, [1.2, 2.55, -5.25], 1.9);
    const staff = makePerson({ shirt: 0xe2574c, hair: 0x3a2a1e, skin: 0xffe1c7 });
    staff.position.set(1.2, 0, -4.7);
    staff.scale.setScalar(1.2);
    g.add(staff);
    this.vendor = staff;
    // Bảng menu chân đứng (kiểu giá vẽ) đặt gần cửa, quay về phía người xem cho dễ đọc; bấm để gọi món cho cả đội
    const stand = group(g, { p: [-3.5, 0, 0.3], r: [0, 0.38, 0] });
    stand.userData.pick = { type: 'menuboard', id: def.id } satisfies Pick;
    for (const sx of [-0.95, 0.95]) mesh(stand, G.box(0.09, 2.9, 0.09), 0x8a5a35, { p: [sx, 1.4, 0.05], r: [-0.1, 0, 0] }); // hai chân trước
    mesh(stand, G.box(0.09, 2.8, 0.09), 0x8a5a35, { p: [0, 1.35, -0.45], r: [0.28, 0, 0] }); // chân chống sau
    mesh(stand, G.box(2.1, 0.08, 0.16), 0x8a5a35, { p: [0, 0.62, 0.1] }); // gờ đỡ bảng
    const board = group(stand, { p: [0, 1.75, 0.12], r: [-0.1, 0, 0] });
    mesh(board, G.box(2.3, 2.3, 0.1), 0x6b4a2f);
    mesh(board, G.box(2.12, 2.12, 0.05), 0x2f4f3f, { p: [0, 0, 0.05] });
    const title = signText('MENU', '#ffe08a', 1.4, 0.42);
    title.position.set(0, 0.78, 0.09);
    board.add(title);
    (def.menu ?? []).forEach((d, i) => {
      const y = 0.32 - i * 0.4;
      const name = signText(d.name, '#ffffff', 1.18, 0.3);
      name.position.set(-0.12, y, 0.09);
      board.add(name);
      const price = signText(`${d.price} xu`, '#ffe08a', 0.5, 0.3);
      price.position.set(0.8, y, 0.09);
      board.add(price);
      const icon = emojiSprite(d.icon, 0.3);
      icon.position.set(-0.88, y, 0.12);
      board.add(icon);
    });
    const hint = emojiSprite('👆', 0.5);
    hint.position.set(1.05, -1.0, 0.25);
    board.add(hint);
    this.bobbers.push({ obj: hint, y: -1.0, phase: 0 });
    // Bàn tròn + ghế đẩu: chỗ ngồi cho người trong đội
    // Bàn dễ thấy xếp trước (người trong đội ngồi theo thứ tự này); bàn góc trong sau bảng menu để cuối
    for (const [tx, tz] of [[0.4, -0.6], [-1.2, 1.4], [2.0, 1.6], [3.2, -1.4], [-3.4, -2.7]] as const) {
      mesh(g, G.cyl(0.55, 0.55, 0.06, 18), 0xf7a8c4, { p: [tx, 0.8, tz] }); // mặt bàn hồng
      mesh(g, G.cyl(0.06, 0.1, 0.78, 8), 0xf28fb0, { p: [tx, 0.4, tz] });
      // Ghế hai bên trái / phải bàn: nhìn từ cửa không ai che đĩa món của ai
      for (const a of [Math.PI / 2, -Math.PI / 2]) {
        const sx = tx + Math.sin(a) * 0.85;
        const sz = tz + Math.cos(a) * 0.85;
        mesh(g, G.cyl(0.22, 0.2, 0.45, 12), 0xf6c94c, { p: [sx, 0.22, sz] });
        this.seats.push({ p: [sx, SIT_Y, sz], table: [tx, tz] }); // p.y = chỗ đặt gốc người (hông người ngồi cao hơn gốc 0.3 → ngang mặt ghế 0.45)
      }
    }
  }

  /**
   * Khách mua hàng (2-3 người): `spots` = chỗ đứng chọn hàng [x, z, hướng quay], `walker` = người đi dạo qua lại [x, z, quãng].
   * Người đi dạo có hay không và dáng người đổi theo sạp + ngày (có thể có trẻ em đi theo).
   */
  private addShoppers(index: number, spots: [number, number, number][], walker: [number, number, number]): void {
    const seed = index * 97 + this.day * 13;
    // Chỗ đầu tiên dành cho ông / bà chủ: đi từ ngoài vào (phía camera) rồi đứng quay vào hàng
    const [mine, ...rest] = spots;
    const [ox, oz, face] = mine;
    this.owner = new OwnerWalker(this.game, this.content, { x: ox + 0.4, z: oz + 3.2 }, () => ({ x: ox, z: oz, face }), undefined, 1.0, 1.2);
    this.owner.stay = true;
    this.owner.goTo({ x: ox, z: oz, face });
    // Khách khác: chỗ còn lại + người đi dạo (ngày chẵn / lẻ)
    const all = [...rest, walker];
    all.forEach(([x, z, k], i) => {
      const walks = i >= rest.length;
      const base = LOOKS[(seed + i * 5) % LOOKS.length];
      const { shape, look } = randomShape(seed + i * 7, i, base);
      const p = makePerson(look ?? base, 'none', shape);
      p.scale.setScalar(1.2);
      p.position.set(x, 0, z);
      if (!walks && (seed + i) % 2 === 0) mesh(p, G.cyl(0.16, 0.12, 0.22, 10), 0xc99a52, { p: [0.32, 0.25, 0.05] }); // giỏ đi chợ
      this.content.add(p);
      this.shoppers.push({ obj: p, x, z, range: walks ? k : 0, speed: 0.35, phase: i * 2.1 + seed, face: walks ? Math.PI : k });
    });
  }

  private updateShoppers(env: Env): void {
    for (const s of this.shoppers) {
      if (s.range > 0) {
        // Đi qua lại chậm, dừng ở hai đầu để ngó hàng
        const a = env.t * s.speed + s.phase;
        const u = Math.sin(a);
        const moving = Math.abs(Math.cos(a)) > 0.35;
        s.obj.position.x = s.x + u * s.range;
        s.obj.rotation.y = moving ? (Math.cos(a) > 0 ? Math.PI / 2 : -Math.PI / 2) : s.face;
        animatePerson(s.obj, env.t, { walk: moving ? 1 : 0 });
      } else {
        // Thỉnh thoảng cúi xuống chọn hàng / quay sang nhìn sạp bên
        const k = Math.sin(env.t * 0.4 + s.phase);
        s.obj.rotation.y = s.face + Math.sin(env.t * 0.23 + s.phase) * 0.25;
        animatePerson(s.obj, env.t, { reach: k > 0.75 ? 0.35 : 0 });
      }
    }
  }

  /** Người trong đội đang ăn ở tiệm (crew.meals): ngồi ghế đẩu, quay vào bàn, món ăn hiện trên đầu. */
  private updateEaters(env: Env): void {
    // Mỗi người ngồi ở hàng của món gọi đầu tiên (seatOf trong sim), giữ nguyên ghế tới khi ăn xong
    const first = new Map<string, (typeof this.game.state.crew.meals)[number]>();
    for (const l of this.game.state.crew.meals) if (!first.has(l.who)) first.set(l.who, l);
    const meals = [...first.values()].filter((l) => l.stallId === this.stallId);
    for (const [who, g] of this.eaters) {
      if (meals.some((l) => l.who === who)) continue;
      this.content.remove(g);
      this.eaters.delete(who);
    }
    if (!this.seats.length) return;
    meals.forEach((l) => {
      let g = this.eaters.get(l.who);
      if (!g) {
        const used = new Set([...this.eaters.values()].map((e) => e.userData.seat as number));
        let i = 0;
        while (used.has(i)) i++;
        const seat = this.seats[i % this.seats.length];
        g = group(this.content, { p: seat.p });
        const p = crewLook(this.game, l.who);
        // Quay mặt vào giữa bàn
        p.rotation.y = Math.atan2(seat.table[0] - seat.p[0], seat.table[1] - seat.p[2]);
        g.add(p);
        g.userData.person = p;
        g.userData.seat = i;
        // Đĩa trên mặt bàn (mặt bàn cao 0.83, ghế 0.45): dịch về phía tâm bàn
        const [tx, tz] = seat.table;
        const plate = group(g, { p: [(tx - seat.p[0]) * 0.5, 0.86 - SIT_Y, (tz - seat.p[2]) * 0.5] });
        mesh(plate, G.cyl(0.17, 0.12, 0.03, 14), 0xffffff, { cast: false });
        const dish = emojiSprite(l.icon, 0.34);
        dish.position.set(0, 0.17, 0);
        plate.add(dish);
        this.eaters.set(l.who, g);
      }
      animatePerson(g.userData.person, env.t, { sit: true, eat: true });
    });
  }

  private paintedSeason = -1;

  /** Đèn thả trần: dây + chao đèn + bóng sáng, kèm nguồn sáng (tối thì sáng lên). `ceil` = độ cao trần / mái. */
  private addLamps(points: V3[], ceil: number, warm = false): void {
    this.warmLamps = warm;
    for (const [x, y, z] of points) {
      const g = group(this.content, { p: [x, y, z] });
      mesh(g, G.cyl(0.012, 0.012, ceil - y, 4), 0x3b2a1e, { p: [0, (ceil - y) / 2, 0], cast: false });
      mesh(g, G.cone(0.28, 0.24, 14, ), 0xf2c14e, { p: [0, 0.02, 0], r: [Math.PI, 0, 0], cast: false });
      const bulb = new THREE.MeshBasicMaterial({ color: 0xbfb8a8 });
      mesh(g, G.sphere(0.09, 10, 8), bulb, { p: [0, -0.1, 0], cast: false });
      const light = new THREE.PointLight(warm ? 0xffb050 : 0xffd9a0, 0, 0, 0);
      light.position.set(x, y - 0.2, z);
      this.content.add(light);
      this.lamps.push({ light, bulb });
    }
  }

  /**
   * Người bán làm việc + rao hàng. Sạp thịt: chặt thịt liên tục, thỉnh thoảng ngẩng lên vẫy khách. Sạp hải sản: cúi lựa
   * ở rổ → quay sang cân, đặt con tôm lên (kim cân lắc) → quay lại. Sạp khác: thỉnh thoảng vẫy chào.
   */
  private updateVendor(t: number): void {
    const v = this.vendor;
    if (!v) return;
    this.chatter?.update(t);
    const wave = Math.max(0, Math.min(1, (Math.sin(t * 0.5) - 0.8) * 6));
    if (this.vendorMode === 'chop') {
      animatePerson(v, t, { chop: wave > 0.05 ? 0 : 1, wave });
    } else if (this.vendorMode === 'weigh' && this.weigh) {
      const u = (t % WEIGH_CYCLE) / WEIGH_CYCLE;
      const w = this.weigh;
      // 0–0.3 cúi lựa ở rổ · 0.3–0.4 quay sang cân · 0.4–0.7 đặt lên cân · 0.7–0.8 quay lại · 0.8–1 đứng rao / vẫy
      const turn = u < 0.3 ? 0 : u < 0.4 ? (u - 0.3) / 0.1 : u < 0.7 ? 1 : u < 0.8 ? 1 - (u - 0.7) / 0.1 : 0;
      v.rotation.y = turn * w.toScale;
      w.held.visible = u > 0.22 && u < 0.55;
      const weighing = u > 0.45 && u < 0.7;
      w.needle.rotation.z = weighing ? -0.6 - Math.sin((u - 0.45) * 40) * 0.25 * (0.7 - u) * 4 : -0.05;
      animatePerson(v, t, { reach: u < 0.25 ? 1 : 0, carry: u > 0.3 && u < 0.62, wave: u > 0.82 ? wave : 0 });
    } else if (this.vendorMode === 'sit') {
      animatePerson(v, t, { sit: true, wave });
    } else {
      animatePerson(v, t, { wave });
    }
  }

  /** Món đang mở bảng mua (do app gán): khay đó có mũi tên vàng nhún trên đầu. */
  selected: string | null = null;
  private marked: string | null = null;
  private markers: THREE.Object3D[] = [];

  private updateMarker(t: number): void {
    if (this.marked !== this.selected) {
      for (const m of this.markers) m.parent?.remove(m);
      this.markers = [];
      this.marked = this.selected;
      if (this.selected) {
        const id = this.selected;
        this.root.updateMatrixWorld(true);
        this.root.traverse((o) => {
          const p = o.userData.pick as Pick | undefined;
          if (!p || p.type !== 'goods' || p.id !== id || !o.parent) return;
          const box = new THREE.Box3().setFromObject(o);
          const c = box.getCenter(new THREE.Vector3());
          const mk = group(this.root);
          mk.position.set(c.x, box.max.y + 0.25, c.z);
          this.root.worldToLocal(mk.position);
          mk.userData.keep = true;
          const gold = toon(0xffc23e, {});
          const arrow = mesh(mk, G.cone(0.16, 0.3, 4), gold, { p: [0, 0.15, 0], r: [Math.PI, 0, 0], cast: false });
          arrow.renderOrder = 30;
          mk.userData.y0 = mk.position.y;
          this.markers.push(mk);
        });
      }
    }
    for (const m of this.markers) {
      m.position.y = m.userData.y0 + Math.abs(Math.sin(t * 3)) * 0.12;
      m.rotation.y = t * 1.5;
    }
  }

  update(env: Env, dt = 0.016): void {
    this.updateMarker(env.t);
    // Đèn trong tiệm: luôn hơi sáng, trời tối thì sáng hẳn
    const lampOn = this.game.state.clock.minute >= 18 * 60 || this.game.state.clock.minute < 5 * 60 + 30; // từ 18h bật đèn
    for (const l of this.lamps) {
      const on = lampOn ? 1 : 0;
      l.light.intensity = ((this.warmLamps ? 1.1 : 0.12) + env.night * 1.1 + on * 0.35) / Math.max(1, this.lamps.length / 2);
      if (l.halo) l.halo.opacity = lampOn ? 0.22 : 0;
      l.bulb.color.setHex(lampOn ? 0xfff0b0 : this.warmLamps ? 0xffd27a : env.night > 0.3 ? 0xfff1c4 : 0xbfb8a8);
    }
    // Nền cỏ ngoài nhà đổi theo mùa (cây trồng bên trong giữ nguyên)
    if (this.paintedSeason !== env.season) {
      this.paintedSeason = env.season;
      paintSeason(this.root, env.season, false);
    }
    if (this.stallId && (this.game.state.clock.day !== this.day || stallItems(this.game.ctx, this.stallId).join(',') !== this.stockKey)) this.build(); // giá đổi theo ngày; lên cấp thì thêm hàng
    this.updateVendor(env.t);
    for (const b of this.bobbers) b.obj.position.y = b.y + Math.abs(Math.sin(env.t * 2.4 + b.phase)) * 0.05;
    // Hải sản bơi qua lại, quay đầu theo hướng bơi (emoji nhìn sang trái: bơi sang phải thì lật ngang)
    for (const s of this.swimmers) {
      const a = env.t * s.speed + s.phase;
      s.obj.position.x = s.x + Math.sin(a) * s.range;
      s.obj.position.y = s.crawl ? s.y : s.y + Math.sin(a * 2.3) * 0.05;
      // Model 3D: đầu hướng +x, quay theo hướng bơi; emoji (nhìn sang trái) thì lật ngang
      if (s.size) s.obj.scale.x = (Math.cos(a) > 0 ? -1 : 1) * s.size;
      else s.obj.rotation.y = Math.cos(a) > 0 ? 0 : Math.PI;
    }
    for (const b of this.bubbles) b.obj.position.y = b.y0 + ((env.t * 0.45 + b.phase) % 1) * b.h;
    this.updateEaters(env);
    this.updateShoppers(env);
    blinkLeds(this.leds, env.t);
    // Ông / bà chủ: tới nơi thì thỉnh thoảng cúi chọn hàng
    this.owner?.update(env.t, dt, { reach: Math.sin(env.t * 0.35 + 1) > 0.8 ? 0.35 : 0 });
  }
}

/** Thời lượng một vòng thao tác của người bán hải sản (giây): lựa ở rổ → quay sang cân → đặt lên cân → quay lại. */
const WEIGH_CYCLE = 9;

/** Model người trong đội theo vai (đầu bếp mũ trắng, bồi bàn mũ đỏ, nhân viên thuê mũ vàng, bác nông dân nón lá). */
export function crewLook(game: Game, who: string): THREE.Group {
  const { state, content } = game;
  if (who === 'farmer') return makePerson(LOOKS[2], 'straw', FARMER_SHAPE);
  if (who === 'shipper') {
    const p = makePerson({ shirt: 0x2fa84f, hair: 0x2a1f1a, skin: 0xf2c49b });
    mesh(p.userData.rig.head, G.sphere(0.27, 12, 8), 0x2fa84f, { p: [0, 0.24, -0.02], s: [1, 0.85, 1] }); // mũ bảo hiểm
    return p;
  }
  if (content.staff.has(who)) {
    const i = content.staff.all().findIndex((s) => s.id === who);
    return makeCook(i, shopRank(game.ctx) === 1, { look: { shirt: 0xffffff, hair: 0x3a2a1e, skin: i % 2 ? 0xffd9b8 : 0xf2c49b } });
  }
  const h = state.restaurant.helpers.find((x) => x.id === who);
  if (h) return makeHelperPerson(h.look, false, adultShape);
  if (isManager(game.ctx, 'waiter')) return makeWaiter(game.state.cuisine);
  const p = makePerson({ shirt: 0x3f8fd2, hair: 0x2a1f1a, skin: 0xffd9b8 }); // bồi bàn (người chơi)
  mesh(p.userData.rig.head, G.box(0.42, 0.06, 0.3), 0xe2574c, { p: [0, 0.36, 0.06], r: [-0.2, 0, 0] }); // mũ lưỡi trai
  return p;
}
