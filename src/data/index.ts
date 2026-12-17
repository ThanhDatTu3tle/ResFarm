import { Registry } from '../core/registry';
import { balance } from './balance';
import { cuisines } from './cuisines';
import { countries, shopLines } from './lines';
import { decor } from './decor';
import { mills, producers, slotTypes } from './farm';
import { quests } from './quests';
import { regulars } from './regulars';
import { pets, props, tableKinds } from './props';
import { items } from './items';
import { stalls } from './market';
import { recipes } from './recipes';
import { room, staff, tables, upgrades } from './restaurant';
import { weathers } from './weather';
import type { StreetCartKind, ShopStage, Balance, CountryDef, CountryId, CuisineDef, CuisineId, ShopLineDef, MillTypeDef, ItemDef, ProducerDef, RecipeDef, SlotTypeDef, DecorDef, DecorSlot, RoomDef, StaffDef, StallDef, TableDef, UpgradeDef, WeatherDef, SlotType, QuestDef, RegularDef, PropDef, PetDef, TableKindDef } from './types';

export * from './types';

/** Toàn bộ nội dung game đã lập chỉ mục. Sim nhận Content qua tham số nên test có thể truyền nội dung riêng. */
export interface Content {
  items: Registry<ItemDef>;
  recipes: Registry<RecipeDef>;
  producers: Registry<ProducerDef>;
  slotTypes: Registry<SlotTypeDef>;
  stalls: Registry<StallDef>;
  tables: Registry<TableDef>;
  staff: Registry<StaffDef>;
  upgrades: Registry<UpgradeDef>;
  weathers: Registry<WeatherDef>;
  decor: Registry<DecorDef>;
  cuisines: Registry<CuisineDef>;
  countries: Registry<CountryDef>;
  lines: Registry<ShopLineDef>;
  mills: Registry<MillTypeDef>;
  /** Nhiệm vụ hệ thống theo thứ tự làm. */
  quests: QuestDef[];
  regulars: Registry<RegularDef>;
  props: Registry<PropDef>;
  pets: Registry<PetDef>;
  tableKinds: Registry<TableKindDef>;
  room: RoomDef;
  balance: Balance;
}

export interface RawContent {
  items: ItemDef[];
  recipes: RecipeDef[];
  producers: ProducerDef[];
  slotTypes: SlotTypeDef[];
  stalls: StallDef[];
  tables: TableDef[];
  staff: StaffDef[];
  upgrades: UpgradeDef[];
  weathers: WeatherDef[];
  decor: DecorDef[];
  cuisines: CuisineDef[];
  countries: CountryDef[];
  lines: ShopLineDef[];
  mills: MillTypeDef[];
  quests: QuestDef[];
  regulars: RegularDef[];
  props: PropDef[];
  pets: PetDef[];
  tableKinds: TableKindDef[];
  room: RoomDef;
  balance: Balance;
}

export const defaultRawContent: RawContent = { items, recipes, producers, slotTypes, stalls, tables, staff, upgrades, weathers, decor, cuisines, countries, lines: shopLines, mills, quests, regulars, props, pets, tableKinds, room, balance };

/** Dựng Content và kiểm tra tham chiếu chéo; ném lỗi nếu dữ liệu sai. */
export function createContent(raw: RawContent = defaultRawContent): Content {
  const content: Content = {
    items: new Registry('item', raw.items),
    recipes: new Registry('recipe', raw.recipes),
    producers: new Registry('producer', raw.producers),
    slotTypes: new Registry('slotType', raw.slotTypes),
    stalls: new Registry('stall', raw.stalls),
    tables: new Registry('table', raw.tables),
    staff: new Registry('staff', raw.staff),
    upgrades: new Registry('upgrade', raw.upgrades),
    weathers: new Registry('weather', raw.weathers),
    decor: new Registry('decor', raw.decor),
    cuisines: new Registry('cuisine', raw.cuisines),
    countries: new Registry('country', raw.countries),
    lines: new Registry('line', raw.lines),
    mills: new Registry('mill', raw.mills),
    quests: raw.quests,
    regulars: new Registry('regular', raw.regulars),
    props: new Registry('prop', raw.props),
    pets: new Registry('pet', raw.pets),
    tableKinds: new Registry('tableKind', raw.tableKinds),
    room: raw.room,
    balance: raw.balance,
  };
  const errors = validateContent(content);
  if (errors.length) throw new Error('Dữ liệu nội dung không hợp lệ:\n- ' + errors.join('\n- '));
  return content;
}

/** Trả về danh sách lỗi dữ liệu (rỗng = hợp lệ). */
export function validateContent(c: Content): string[] {
  const errors: string[] = [];
  const needItem = (id: string, where: string) => {
    if (!c.items.has(id)) errors.push(`${where}: nguyên liệu "${id}" không tồn tại`);
  };

  const obtainable = new Set<string>();
  for (const stall of c.stalls.all()) {
    for (const id of stall.items) {
      needItem(id, `sạp ${stall.id}`);
      if (c.items.has(id) && c.items.get(id).infinite) errors.push(`sạp ${stall.id}: "${id}" là nguyên liệu vô hạn, không cần bán`);
      obtainable.add(id);
    }
  }
  for (const p of c.producers.all()) {
    if (!c.slotTypes.has(p.slot)) errors.push(`producer ${p.id}: loại ô "${p.slot}" không tồn tại`);
    if (p.cycles !== 1 && p.regrowTime == null) errors.push(`producer ${p.id}: nhiều chu kỳ thì cần regrowTime`);
    for (const y of p.yields) {
      needItem(y.item, `producer ${p.id}`);
      obtainable.add(y.item);
    }
  }
  for (const m of c.mills.all()) {
    needItem(m.input, `cối ${m.id}`);
    for (const p of m.products) {
      needItem(p, `cối ${m.id}`);
      obtainable.add(p);
    }
    if (!m.products.length) errors.push(`cối ${m.id}: cần ít nhất 1 thành phẩm`);
  }
  for (const t of c.slotTypes.all()) {
    for (const id of t.initialPlants ?? []) if (!c.producers.has(id) || !fitsSlot(c.producers.get(id), t.id)) errors.push(`loại ô ${t.id}: cây trồng sẵn "${id}" không trồng được ở đây`);
    if (t.layout.spots && t.layout.spots.length < t.max) errors.push(`loại ô ${t.id}: thiếu vị trí (spots) cho ${t.max} ô`);
  }
  for (const t of c.slotTypes.all()) if (t.mill && !c.mills.has(t.mill)) errors.push(`loại ô ${t.id}: cối "${t.mill}" không tồn tại`);
  const questIds = new Set<string>();
  for (const q of c.quests) {
    if (questIds.has(q.id)) errors.push(`nhiệm vụ ${q.id}: trùng id`);
    questIds.add(q.id);
    if (!(q.goal.target > 0)) errors.push(`nhiệm vụ ${q.id}: mục tiêu phải > 0`);
  }
  for (const r of c.recipes.all()) {
    if (!r.ingredients.length) errors.push(`món ${r.id}: không có nguyên liệu`);
    for (const ing of r.ingredients) {
      needItem(ing.item, `món ${r.id}`);
      if (c.items.has(ing.item) && !c.items.get(ing.item).infinite && !obtainable.has(ing.item)) {
        errors.push(`món ${r.id}: "${ing.item}" không có nguồn nào (chợ hoặc nông trại)`);
      }
    }
  }
  for (const cu of c.cuisines.all()) {
    if (!c.recipes.all().some((r) => r.cuisine === cu.id && r.unlock.level <= 1 && r.unlock.cost === 0)) errors.push(`quán ${cu.id}: không có món khởi đầu nào`);
    for (const id of cu.showcase) if (!c.recipes.has(id) || c.recipes.get(id).cuisine !== cu.id) errors.push(`quán ${cu.id}: món giới thiệu "${id}" không thuộc thực đơn`);
    for (const s of cu.startInventory) needItem(s.item, `startInventory của quán ${cu.id}`);
  }
  for (const l of c.lines.all()) {
    if (!c.countries.has(l.country)) errors.push(`dòng quán ${l.id}: quốc gia "${l.country}" không tồn tại`);
    if (!c.cuisines.has(l.shop.cuisine)) errors.push(`dòng quán ${l.id}: quán "${l.shop.cuisine}" không tồn tại`);
    // Món xe đẩy có thể thuộc phong cách khác (xe ốc dạo bán món ốc rồi lên Quán Việt) - lineRecipes gộp vào thực đơn quán
    for (const id of l.cart.menu) if (!c.recipes.has(id)) errors.push(`dòng quán ${l.id}: món xe đẩy "${id}" không tồn tại`);
    for (const s of l.cart.startInventory) needItem(s.item, `hàng xe đẩy của ${l.id}`);
    if (l.cart.ready && !(c.recipes.has(l.cart.menu[0]) && c.recipes.get(l.cart.menu[0]).unlock.level <= 1)) errors.push(`dòng quán ${l.id}: món đầu tiên của xe đẩy (món khởi đầu, có sẵn) phải ở cấp 1`);
  }
  // Quán Ốc (oc) không còn là quán đích của dòng nào: giữ làm mặt bằng hạng lề đường (siteCuisine) + nhóm món ốc của xe ốc dạo
  for (const cu of c.cuisines.all()) if (cu.id !== 'oc' && !c.lines.all().some((l) => l.shop.cuisine === cu.id)) errors.push(`quán ${cu.id}: chưa thuộc dòng quán nào`);
  for (const r of c.recipes.all()) if (!c.cuisines.has(r.cuisine)) errors.push(`món ${r.id}: quán "${r.cuisine}" không tồn tại`);
  for (const t of c.tables.all()) {
    if (t.requiresUpgrade && !c.upgrades.has(t.requiresUpgrade)) errors.push(`bàn ${t.id}: nâng cấp "${t.requiresUpgrade}" không tồn tại`);
  }
  for (const u of c.upgrades.all()) {
    if (u.requires && !c.upgrades.has(u.requires)) errors.push(`nâng cấp ${u.id}: "${u.requires}" không tồn tại`);
  }
  for (const cu of c.cuisines.all()) {
    for (const slot of ['floor', 'wall', 'furniture'] satisfies DecorSlot[]) {
      for (const country of ['vn', 'jp', 'kr'] satisfies CountryId[]) { // xe đẩy lề đường: mỗi nước có bộ mặc định riêng
        const defaults = defaultDecor(c, cu.id, country).filter((d) => d.slot === slot);
        if (defaults.length !== 1 || defaults[0].cost !== 0) errors.push(`quán ${cu.id} (${country}), nội thất "${slot}": cần đúng 1 món mặc định giá 0`);
      }
    }
  }
  if (!c.weathers.all().length) errors.push('cần ít nhất 1 kiểu thời tiết');
  for (const r of c.regulars.all()) {
    for (const cu of c.cuisines.all()) {
      const fav = r.favorites[cu.id];
      if (!c.recipes.has(fav) || c.recipes.get(fav).cuisine !== cu.id) errors.push(`khách quen ${r.id}: món ruột "${fav}" không thuộc thực đơn quán ${cu.id}`);
    }
    if (!c.props.has(r.gift)) errors.push(`khách quen ${r.id}: quà "${r.gift}" không tồn tại`);
  }
  for (const p of c.props.all()) if (p.cuisine && !c.cuisines.has(p.cuisine)) errors.push(`đồ trang trí ${p.id}: quán "${p.cuisine}" không tồn tại`);
  const tiers = c.room.tiers;
  if (!tiers.length || tiers[0].height !== c.room.height) errors.push('hạng quán: hạng 1 phải có height bằng room.height');
  tiers.forEach((t, i) => {
    if (t.id !== i + 1) errors.push(`hạng quán thứ ${i + 1}: id phải là ${i + 1}`);
    if (i && t.height <= tiers[i - 1].height) errors.push(`hạng quán ${t.id}: phòng phải sâu hơn hạng trước`);
  });
  return errors;
}

/** Mặt bằng hạng 1 của quán phong cách này: mặt bằng chung + phần ghi đè riêng (room.variants). */
export function roomFor(c: Content, cuisine: CuisineId): RoomDef {
  const v = c.room.variants?.[cuisine];
  return v ? { ...c.room, ...v } : c.room;
}

/** Nội thất bán cho quán phong cách này (món riêng của quán + món dùng chung). */
export function decorFor(c: Content, cuisine: CuisineId, country?: CountryId, line?: string): DecorDef[] {
  return c.decor.all().filter((d) => decorAllowed(d, cuisine, country, line));
}

/** Nước của ván (theo dòng quán đang chơi) - để lọc nội thất lề đường theo nước. */
export function stateCountry(c: Content, s: { line: string }): CountryId {
  return c.lines.get(s.line).country;
}

/** Món nội thất này có bán cho quán phong cách `cuisine` không (cuisine / cuisines / exclude). */
export function decorAllowed(d: DecorDef, cuisine: CuisineId, country?: CountryId, line?: string): boolean {
  if (d.lines && !(line && d.lines.includes(line))) return false;
  if (d.cuisine && d.cuisine !== cuisine) return false;
  if (country && d.countries && !d.countries.includes(country)) return false;
  if (country && d.excludeCountries?.includes(country)) return false;
  if (d.cuisines && !d.cuisines.includes(cuisine)) return false;
  return !d.exclude?.includes(cuisine);
}

/** Nội thất có sẵn từ đầu của quán phong cách này (mỗi slot một món). */
export function defaultDecor(c: Content, cuisine: CuisineId, country?: CountryId, line?: string): DecorDef[] {
  const all = decorFor(c, cuisine, country, line).filter((d) => d.isDefault);
  // Món mặc định riêng của dòng quán thay món mặc định chung của cùng slot
  const own = new Set(all.filter((d) => d.lines).map((d) => d.slot));
  return all.filter((d) => d.lines || !own.has(d.slot));
}

/** Giống này trồng / nuôi được ở loại ô này không (ô chính hoặc alsoIn). */
export function fitsSlot(p: ProducerDef, type: SlotType): boolean {
  return p.slot === type || !!p.alsoIn?.includes(type);
}

/** Thực đơn đầy đủ của quán phong cách này. */
export function recipesFor(c: Content, cuisine: CuisineId): RecipeDef[] {
  return c.recipes.all().filter((r) => r.cuisine === cuisine);
}
/**
 * Món quán bán được: món của phong cách quán + món của xe đẩy thuộc dòng quán đó (xe ốc dạo lên Quán Việt vẫn bán
 * món ốc). Dùng thay recipesFor ở mọi chỗ liên quan tới thực đơn của ván đang chơi.
 */
export function lineRecipes(c: Content, s: { cuisine: CuisineId; line: string }): RecipeDef[] {
  const cart = c.lines.has(s.line) ? c.lines.get(s.line).cart : null;
  const cartMenu = cart ? [...cart.menu, ...(cart.shopExtra ?? [])] : [];
  return c.recipes.all().filter((r) => (r.cuisine === s.cuisine && (!r.line || r.line === s.line)) || cartMenu.includes(r.id));
}
/**
 * Món thực đơn đang cho thấy / học: giai đoạn xe đẩy chỉ có món của xe (cart.menu), lên quán mới có cả thực đơn phong cách quán.
 */
export function stageRecipes(c: Content, s: { cuisine: CuisineId; line: string; stage: string }): RecipeDef[] {
  const all = lineRecipes(c, s);
  if (s.stage !== 'cart' || !c.lines.has(s.line)) return all;
  const menu = c.lines.get(s.line).cart.menu;
  return all.filter((r) => menu.includes(r.id));
}
export { DEFAULT_LINE } from './lines';

/**
 * Mặt bằng / cảnh đang dùng: giai đoạn xe đẩy dựng trên vỉa hè như quán ốc (không tường, ghế nhựa), dù thực đơn vẫn
 * theo phong cách quán của dòng (state.cuisine). Lên quán thì dùng mặt bằng riêng của phong cách quán đó.
 */
/**
 * Xe đẩy sát vỉa hè (xe hủ tiếu, xe bánh mì): xe ra mép trước quán (mặt bán quay ra đường), 2 đầu bếp đứng sau xe,
 * quầy line ngay sau lưng đầu bếp, dãy bàn lùi vào hàng sau sát bức tường cũ. Đơn vị mét (gốc ở tâm quán) - dùng chung
 * cho sim (layout.ts: quầy line, khối xe chặn đường đi, hàng bàn) và cảnh 3D (street.ts).
 */
export const CURB_CART = {
  /** Tâm xe theo bề ngang (xe bánh mì có bếp nướng + rổ bánh hai bên nên lệch trái thêm, chừa lối vào ở giữa). */
  x: { hutieu: -2.2, banhmi: -2.6, ramen: -2.4, yakitori: -2.4, takoyaki: -2.4, tteokbokki: -2.4 } as Partial<Record<StreetCartKind, number>>,
  /** Tâm xe cách mép trước khu quán. */
  back: 0.65,
  /** Đầu bếp đứng sau tâm xe. */
  chef: 1.0,
  /** Quầy line sau chỗ đầu bếp đứng. */
  pass: 0.95,
  /** Khối xe + đồ hai bên (mét, tính từ tâm xe): trái, phải - khách / bồi bàn đi vòng. */
  span: { hutieu: [2.1, 1.9], banhmi: [2.2, 2.3], ramen: [2.3, 1.9], yakitori: [2.3, 1.9], takoyaki: [2.3, 1.9], tteokbokki: [2.3, 1.9] } as Partial<Record<StreetCartKind, [number, number]>>,
  /** Hàng bàn (toạ độ y 2D) - lùi vào sát tường sau. */
  tableY: 88,
  /**
   * Quầy line đặt DỌC ngay bên phải xe (mét, tâm quầy so với tâm xe: sang phải, lùi vào; xe bánh mì chừa rổ bánh mì) thay vì sau lưng đầu bếp -
   * bếp phó quay sang đặt món, bồi bàn đứng bên phải quầy lấy món.
   */
  side: { hutieu: [2.0, 0.35], banhmi: [3.4, 0.35], ramen: [2.1, 0.35], yakitori: [2.1, 0.35], takoyaki: [2.1, 0.35], tteokbokki: [2.1, 0.35] } as Partial<Record<StreetCartKind, [number, number]>>,
  /** Bàn ra hàng trước sát vỉa hè, sát tường tôn bên phải (id bàn) + toạ độ y 2D của bàn đó. */
  front: { hutieu: 'medium', banhmi: 'medium', ramen: 'medium', yakitori: 'medium', takoyaki: 'medium', tteokbokki: 'medium' } as Partial<Record<StreetCartKind, string>>,
  frontY: 282,
  /** Góc chất đồ (deco) sau xe, hàng sau bên trái: chồng bàn ghế nhựa + chậu tô chén chưa rửa (toạ độ 2D, khối chặn đường đi). */
  clutter: { hutieu: { x1: 18, y1: 34, x2: 166, y2: 128 }, banhmi: { x1: 18, y1: 34, x2: 166, y2: 128 }, ramen: { x1: 18, y1: 34, x2: 166, y2: 128 }, yakitori: { x1: 18, y1: 34, x2: 166, y2: 128 }, takoyaki: { x1: 18, y1: 34, x2: 166, y2: 128 }, tteokbokki: { x1: 18, y1: 34, x2: 166, y2: 128 } } as Partial<Record<StreetCartKind, { x1: number; y1: number; x2: number; y2: number }>>,
  /** Số đơn vị toạ độ 2D trên 1 mét (khớp UNIT trong areas/restaurant.ts). */
  unit: 55,
};

/** Id các chỗ đứng cho khách mua mang về (bàn ảo - layout.takeawayStands). */
export const TAKEAWAY_IDS = ['take1', 'take2'];

/** Kiểu xe đẩy sát vỉa hè đang bán (giai đoạn xe đẩy của dòng hủ tiếu / bánh mì), null nếu không phải. */
export function curbCart(c: Content, s: { stage?: ShopStage; line: string }): StreetCartKind | null {
  if (s.stage !== 'cart') return null;
  const kind = c.lines.get(s.line).cart.kind ?? 'hutieu';
  return CURB_CART.x[kind] != null ? kind : null;
}

export function siteCuisine(s: { cuisine: CuisineId; stage?: ShopStage }): CuisineId {
  return s.stage === 'cart' ? 'oc' : s.cuisine;
}
