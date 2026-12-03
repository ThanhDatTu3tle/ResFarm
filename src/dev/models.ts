import '@fontsource/mali/500.css';
import '@fontsource/mali/700.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createContent, type CuisineId } from '../data';
import { regulars } from '../data/regulars';
import type { HairStyle, PersonBuild } from '../data';
import { cleanOwner, OWNER_OUTFITS, type OwnerProfile } from '../sim/state';
import { adultShape, animateCreature, animatePerson, FARMER_SHAPE, LOOKS, makeAnimals, makeBush, makeCrate, makeCrop, makeDish, makeTakeawayBag, hasCropModel, makeLampPost, makePerson, makeTree, type Pose } from '../ui/three/models';
import { makeCashierStaff, makeHelperPerson, makeOwner, makePet, makePolice, makeRegular, makeShipper, makeShipperBike, makeWaiter } from '../ui/three/people';
import { CrayonPass } from '../ui/three/crayon';
import { makeShopfront, shopkeeper } from '../ui/three/cuisine';
import { makeProp } from '../ui/three/props';
import { grainField, hayBale, CAR_COLORS, CAR_KINDS, makeCar, makeFruitTree, makeGreenhouse, makeRiceMill, makeScooter, makeTractor, makeWindmill } from '../ui/three/farmkit';
import { makeMai, makeStarLantern, makeSnowman, makeXmasTree } from '../ui/three/festive';
import { makeGuard, makeMinibus } from '../ui/three/curbside';
import { buildEquipment } from '../ui/three/equipment';
import { makeIngredient } from '../ui/three/ingredients';
import { makePlasticSet, makeTeaKiosk } from '../ui/three/kiosk';
import { makeCharcoalGrill, makeSnailTable } from '../ui/three/snailstall';
import { makeBusShelter, makeCityBus } from '../ui/three/busstop';
import { makeBillboard } from '../ui/three/billboard';
import { makeCashierCounter } from '../ui/three/cashier';
import { logoBoard } from '../ui/three/areas/stall';
import { animateCartVendor, equipCartVendor, makeStreetCart, type StreetKind } from '../ui/three/streetcarts';
import { buildCaddy, buildChopstickSet, buildJpSet, buildKrSet } from '../ui/three/furniture';
import { G, group, mesh, toon } from '../ui/three/toon';
import { frame, lightUp, ocSet, tableSet } from '../ui/three/showcase';

/**
 * TRANG XEM MODEL 3D - 3 trang, có trong bản build (Netlify phát cùng game, cạnh Sổ tay so-tay.html):
 *   models-nhan-vat.html · models-do-vat.html · models-mon-an.html
 * Mỗi model chụp thành ảnh nhỏ bằng một renderer dùng chung; bấm thẻ để xem to, xoay 360°, nhân vật có cử động.
 * Danh sách dựng thẳng từ các hàm dựng model của game (ui/three/*) + data, nên thêm model mới là tự hiện ở đây.
 */

type Page = 'nhan-vat' | 'do-vat' | 'mon-an';
interface Entry {
  name: string;
  note?: string;
  /** Dựng model; không có thì thẻ chỉ hiện emoji (chưa có model 3D). */
  make?: () => THREE.Object3D;
  emoji?: string;
  /** Sạp chợ bán món này (lọc "Sạp chợ"); 'none' = không bán ở chợ. */
  stalls?: string[];
  /** Hạng quán bắt đầu bán ở chợ (1 lề đường, 2 quán ăn, 3 nhà hàng). */
  rank?: number;
}
interface Section {
  title: string;
  desc?: string;
  entries: Entry[];
}

const content = createContent();
const CUISINES: CuisineId[] = ['jp', 'kr', 'vn', 'oc'];
const cuName = (c: CuisineId) => content.cuisines.get(c).name;
const page = (document.body.dataset.page ?? 'nhan-vat') as Page;

// ---------- Danh mục ----------

function peopleSections(): Section[] {
  const crew: Entry[] = [
    { name: 'Bồi bàn (người chơi)', make: makeWaiter },
    { name: 'Bếp trưởng', make: () => makePerson({ shirt: 0xffffff, hair: 0x3a2a1e, skin: 0xf2c49b }, 'chef', { width: 1.2 }) },
    { name: 'Bếp phụ (thuê thêm)', make: () => makePerson({ shirt: 0xf6f0e4, hair: 0x6b4a2f, skin: 0xffd9b8 }, 'chef', { width: 0.95 }) },
    { name: 'Nhân viên phục vụ', make: () => makeHelperPerson(1, false, adultShape) },
    { name: 'Quản lý (mặc vest)', make: () => makeHelperPerson(2, true, adultShape) },
    // Giai đoạn 18: nhân viên trực quầy cashier giao tận nơi, trang phục theo quán
    { name: 'Cashier · Quán Việt (áo dài)', make: () => makeCashierStaff('vn') },
    { name: 'Cashier · Quán Hàn (hanbok)', make: () => makeCashierStaff('kr') },
    { name: 'Cashier · Quán Nhật (kimono)', make: () => makeCashierStaff('jp') },
    { name: 'Cashier · Quán Ốc (giản dị)', make: () => makeCashierStaff('oc') },
    { name: 'Bác nông dân', make: () => makePerson(LOOKS[2], 'straw', FARMER_SHAPE) },
    { name: 'Người làm vườn', make: () => makePerson(LOOKS[5], 'straw', adultShape(7)) },
    { name: 'Anh shipper', make: makeShipper },
    { name: 'Bác bảo vệ bãi xe', make: makeGuard },
    { name: 'Công an khu vực', note: 'Quán Ốc', make: makePolice },
  ];
  const owners: Entry[] = [];
  for (const gender of ['male', 'female'] as const) {
    const who = gender === 'male' ? 'Ông chủ' : 'Bà chủ';
    for (const age of [25, 35, 50]) owners.push({ name: `${who} ${age} tuổi`, make: () => makeOwner(cleanOwner({ gender, age })) });
    for (const o of OWNER_OUTFITS.filter((x) => x.for.includes(gender))) owners.push({ name: `${who} · ${o.name}`, make: () => makeOwner(cleanOwner({ gender, age: 30, outfit: o.id } as Partial<OwnerProfile>)) });
  }
  const walkIns: Entry[] = [];
  const builds: [PersonBuild, string, HairStyle[]][] = [
    ['kid', 'Trẻ em', ['short', 'twin', 'curly', 'bob']],
    ['teen', 'Thiếu niên', ['spiky', 'pony', 'side']],
    ['adult', 'Người lớn', ['short', 'long', 'bun', 'bob', 'curly']],
    ['elder', 'Người già', ['bald', 'bun', 'side']],
  ];
  let n = 0;
  for (const [build, label, hairs] of builds) {
    for (const hair of hairs) {
      const k = n++;
      const look = { ...LOOKS[k % LOOKS.length], ...(build === 'elder' ? { hair: 0xdddddd } : {}) };
      walkIns.push({ name: `${label} · tóc ${hair}`, make: () => makePerson(look, 'none', { build, hair, width: [0.88, 1.0, 1.28, 1.1, 0.92][k % 5] }) });
    }
  }
  return [
    { title: 'Đội quán & người quanh quán', entries: crew },
    { title: 'Ông / bà chủ', desc: 'Chọn ở màn mở đầu: giới tính, tuổi (25–50), kiểu tóc, quần áo.', entries: owners },
    { title: 'Khách quen', desc: 'Mỗi người một dáng, kiểu tóc, phụ kiện riêng.', entries: regulars.map((r) => ({ name: r.name, make: () => makeRegular(r.style) })) },
    { title: 'Khách vãng lai', desc: 'Dáng người × kiểu tóc; trong game màu áo / tóc / dáng đổi theo nhóm khách.', entries: walkIns },
    { title: 'Chủ quán ở màn chọn quán', entries: CUISINES.map((c) => ({ name: cuName(c), make: () => shopkeeper(c) })) },
    { title: 'Thú cưng', entries: content.pets.all().map((p) => ({ name: p.name, make: () => makePet(p.id) })) },
  ];
}

/** Một món trang thiết bị (Siêu thị) dựng trong một phòng giả nhỏ. */
function equipment(id: string): THREE.Group {
  const parent = group(null);
  buildEquipment(parent, { street: false, halfW: 3, backZ: -2, frontZ: 2, kitchenZ: -0.8, kitchenX1: -1.6, kitchenCenter: 0, kitchenHalf: 1.4, door: [0, 2.6] }, new Set([id]));
  if (id === 'porcelain') parent.rotation.y = Math.PI; // tủ chén quay mặt kính ra phía camera
  return parent;
}

function thingSections(): Section[] {
  const tables: Entry[] = [];
  for (const c of CUISINES) {
    tables.push({ name: `${cuName(c)} · bàn đôi`, make: () => tableSet(c, 'pair') });
    tables.push({ name: `${cuName(c)} · bàn bốn`, make: () => tableSet(c, 'four') });
    if (c !== 'oc') tables.push({ name: `${cuName(c)} · bàn 6`, make: () => tableSet(c, 'six') });
    if (c === 'jp') for (const [k, label] of [['pair', 'bàn đôi'], ['four', 'bàn bốn'], ['six', 'bàn 6']] as const)
      tables.push({ name: `${cuName(c)} · bàn bệt · ${label}`, note: 'Nội thất bậc 2 · ngồi bệt', make: () => tableSet(c, k, 'zataku_jp') });
    if (c === 'jp') for (const [k, label] of [['pair', 'bàn đôi'], ['four', 'bàn bốn'], ['six', 'bàn 6']] as const)
      tables.push({ name: `${cuName(c)} · bàn gỗ lim, ghế băng · ${label}`, note: 'Nội thất bậc 3', make: () => tableSet(c, k, 'lim_jp') });
    if (c === 'jp') for (const [k, label] of [['pair', 'bàn đôi'], ['four', 'bàn bốn'], ['six', 'bàn 6']] as const)
      tables.push({ name: `${cuName(c)} · bàn đá sang trọng · ${label}`, note: 'Bộ sang trọng', make: () => tableSet(c, k, 'stone_jp') });
    if (c === 'kr') for (const [st, nm, note] of [['drum_kr', 'bàn thùng phuy', 'Nội thất bậc 2'], ['crate_kr', 'bàn gỗ sáng, ghế két bia', 'Nội thất bậc 2'], ['stone_jp', 'bàn đá sang trọng', 'Bộ sang trọng (chung với quán Nhật)']] as const)
      for (const [k, label] of [['pair', 'bàn đôi'], ['four', 'bàn bốn'], ['six', 'bàn 6']] as const)
        tables.push({ name: `${cuName(c)} · ${nm} · ${label}`, note, make: () => tableSet(c, k, st) });
    if (c === 'jp' || c === 'kr') tables.push({ name: `${cuName(c)} · quầy ghế đơn`, make: () => tableSet(c, 'counter') });
    if (c === 'oc') for (const [k, label] of [['pair', 'bàn đôi'], ['four', 'bàn bốn'], ['six', 'bàn 6']] as const)
      tables.push({ name: `${cuName(c)} · bàn inox, ghế nhựa lưng nan · ${label}`, note: 'Nội thất bậc 2', make: () => ocSet(k, 'inox') });
    if (c === 'oc') for (const [k, label] of [['pair', 'bàn đôi'], ['four', 'bàn bốn'], ['six', 'bàn 6']] as const)
      tables.push({ name: `${cuName(c)} · bàn tre, ghế đẩu tre · ${label}`, note: 'Nội thất bậc 2 (ngang bàn inox)', make: () => ocSet(k, 'bamboo') });
    if (c === 'oc') for (const [k, label] of [['pair', 'bàn đôi'], ['four', 'bàn bốn'], ['six', 'bàn 6']] as const)
      tables.push({ name: `${cuName(c)} · bàn gỗ, ghế con tiện · ${label}`, note: 'Bộ sang trọng', make: () => ocSet(k, 'wood') });
    if (c === 'oc') tables.push({ name: `${cuName(c)} · ống đũa, chai lọ`, note: 'Đặt trên mỗi bàn', make: () => { const g = group(null); buildChopstickSet(g, 0); return g; } });
    if (c === 'kr') tables.push({ name: `${cuName(c)} · kệ menu, đũa muỗng, soju`, note: 'Đặt sát mép mỗi bàn nướng', make: () => { const g = group(null); buildKrSet(g, 0); return g; } });
    if (c === 'jp') tables.push({ name: `${cuName(c)} · hộp giấy, lọ nước tương`, note: 'Đặt trên mỗi bàn', make: () => { const g = group(null); buildJpSet(g, 0); return g; } });
    if (c === 'vn') for (const st of ['oak_vn', 'luxury_vn'] as const) {
      const name = content.decor.all().find((x) => x.style === st)!.name;
      tables.push({ name: `${cuName(c)} · ${name} · bàn đôi`, note: 'Nội thất mua ở Siêu thị', make: () => tableSet(c, 'pair', st) });
      tables.push({ name: `${cuName(c)} · ${name} · bàn bốn`, note: 'Nội thất mua ở Siêu thị', make: () => tableSet(c, 'four', st) });
    }
    if (c === 'vn') tables.push({ name: `${cuName(c)} · khay đa năng`, note: 'Đặt giữa mỗi bàn', make: () => { const g = group(null); buildCaddy(g, 0); return g; } });
  }
  const CAR_NAMES = { sedan: 'sedan', suv: 'SUV', pickup: 'bán tải', mini: 'tải mini' } as const;
  const COLOR_NAMES = ['đỏ', 'xanh dương', 'trắng', 'bạc', 'đen', 'vàng', 'xanh lá', 'cam', 'xanh ngọc', 'đỏ đô', 'be', 'xanh navy'];
  // Mỗi loại xe 3 màu khác nhau (xoay vòng bảng màu CAR_COLORS)
  const PICKS: Record<string, number[]> = { sedan: [0, 3, 9], suv: [1, 4, 10], pickup: [6, 2, 11], mini: [2, 5, 8] };
  const vehicles: Entry[] = [
    ...CAR_KINDS.flatMap((k) => PICKS[k].map((c, j) => ({ name: j ? `Ô tô ${CAR_NAMES[k]} (${COLOR_NAMES[c]})` : `Ô tô ${CAR_NAMES[k]}`, make: () => makeCar(CAR_COLORS[c], k) }))),
    { name: 'Xe máy + người lái', make: () => makeScooter(0xe2574c, makePerson(LOOKS[3], 'none', adultShape(4))) },
    { name: 'Xe máy giao hàng (shipper)', make: makeShipperBike },
    { name: 'Minibus du lịch', make: () => makeMinibus().g },
    { name: 'Máy cày', make: () => makeTractor().g },
    {
      name: 'Máy cày + bác nông dân',
      make: () => {
        const { g } = makeTractor();
        const farmer = makePerson(LOOKS[2], 'straw', FARMER_SHAPE);
        farmer.position.y = 0.5;
        g.add(farmer);
        return g;
      },
    },
  ];
  const street: Entry[] = [
    { name: 'Xe hủ tiếu gõ chú Tư', make: () => streetVendor('cart', 9) },
    { name: 'Gánh bánh tráng trộn', make: () => streetVendor('pole', 12) },
    { name: 'Xe đạp cà phê dạo', make: () => streetVendor('bike', 15) },
    { name: 'Tiệm 25caaaaa', make: teaKiosk },
    { name: 'Bàn nhựa + 4 ghế đẩu (trước Tiệm 25caaaaa)', make: () => makePlasticSet(0xe2574c, 0x3f7fd9).g },
    { name: 'Trạm xe buýt', make: () => makeBusShelter().g },
    { name: 'Xe buýt 25 (mở cửa)', make: () => { const b = makeCityBus(); b.setDoors(1); return b.g; } },
    { name: 'Biển LED quảng cáo', note: 'Quảng cáo ở src/data/ads.ts', make: () => { const b = makeBillboard(); b.g.userData.tick = (t: number) => b.update(t, 0.3); return b.g; } },
  ];
  // Quán Ốc: bàn ốc của bếp trưởng (dài ra theo hạng bếp) + bếp nướng than của bếp phó - lửa động qua userData.tick
  const ticking = <T extends { g: THREE.Group }>(o: T, tick: (t: number) => void): THREE.Group => ((o.g.userData.tick = tick), o.g);
  const snail: Entry[] = [
    { name: 'Bàn ốc + bếp ga (Bếp nhỏ)', make: () => { const t = makeSnailTable(1); return ticking(t, (s) => t.update(s)); } },
    { name: 'Bàn ốc nối dài (Bếp đôi trở lên)', make: () => { const t = makeSnailTable(2); return ticking(t, (s) => t.update(s)); } },
    { name: 'Bếp nướng than (bếp phó)', make: () => { const k = makeCharcoalGrill(); return ticking(k, (s) => k.update(s, 0.5, 0)); } },
  ];
  const farm: Entry[] = [
    { name: 'Cối xay gió', make: () => makeWindmill().g },
    { name: 'Nhà xay lúa (guồng nước)', make: () => makeRiceMill(toon(0x7fd3f0)).g },
    { name: 'Nhà kính', make: () => makeGreenhouse(6, 4, 1.5).g },
    { name: 'Kiện rơm', make: () => (((g) => (hayBale(g, 0, 0), g))(group(null))) },
    { name: 'Cây xanh', make: () => makeTree(group(null), {}) },
    { name: 'Bụi cây', make: () => makeBush(group(null), {}) },
    { name: 'Cột đèn', make: () => (((g) => (makeLampPost(g, {}), g))(group(null))) },
    { name: 'Thùng hàng', make: () => makeCrate(group(null), {}) },
  ];
  const festive: Entry[] = [
    { name: 'Cành mai (Tết)', make: () => makeMai(group(null), [0, 0, 0]) },
    { name: 'Cây thông Noel', make: () => makeXmasTree(group(null), [0, 0, 0]) },
    { name: 'Người tuyết (Giáng sinh)', make: () => makeSnowman(group(null), [0, 0, 0]) },
    { name: 'Lồng đèn ông sao (Trung thu)', make: () => makeStarLantern(group(null), [0, 0, 0], 0xe2574c) },
  ];
  const equip = content.upgrades
    .all()
    .filter((u) => !['sign', 'irrigation'].includes(u.id))
    .map((u): Entry => ({ name: `${u.icon} ${u.name}`, note: 'Trang thiết bị', make: () => equipment(u.id) }));
  // Giai đoạn 18: quầy cashier giao tận nơi (từ hạng Quán đông khách) - đang reo, có 2 túi chờ shipper
  equip.push({ name: '🛵 Quầy cashier giao tận nơi', note: 'Từ hạng Quán đông khách', make: () => { const c = makeCashierCounter(); c.update(0, true, 3); c.g.userData.tick = (t: number) => c.update(t, true, 3); return c.g; } });
  return [
    { title: 'Mặt tiền quán (màn chọn quán)', entries: CUISINES.map((c) => ({ name: cuName(c), make: () => makeShopfront(c).g })) },
    { title: 'Bàn & ghế theo quán', desc: 'Màu theo bộ bàn ghế mặc định của từng quán; mua nội thất khác thì đổi màu.', entries: tables },
    { title: 'Đồ trang trí (Siêu thị)', entries: content.props.all().map((p) => ({ name: p.name, note: p.cuisine ? cuName(p.cuisine) : undefined, emoji: p.icon, make: () => makeProp(p.model ?? '', p.icon) })) },
    { title: 'Trang thiết bị trong quán', desc: 'Biển hiệu đèn LED (viền đèn quanh biển tên) và Hệ thống tưới (ở nông trại) không có model riêng.', entries: equip },
    { title: 'Xe cộ', entries: vehicles },
    { title: 'Bếp Quán Ốc', desc: 'Bàn ốc dài thêm khi nâng hạng bếp (chỗ cho đầu bếp thứ 3); bếp nướng có lưỡi lửa và tàn lửa bay.', entries: snail },
    { title: 'Hàng rong, Tiệm 25caaaaa, trạm xe buýt, biển LED (chợ)', desc: 'Trong chợ có thêm bảng tên và món bày (emoji) theo thực đơn của từng hàng.', entries: street },
    { title: 'Nông trại & cảnh vật', entries: farm },
    { title: 'Trang trí ngày lễ', entries: festive },
  ];
}

/** Món trên đĩa trắng như lúc bày ra bàn. */
function plated(recipeId: string): THREE.Group | null {
  const food = makeDish(recipeId);
  if (!food) return null;
  const g = group(null);
  mesh(g, G.cyl(0.2, 0.14, 0.04, 14), 0xffffff, { p: [0, 0.02, 0] });
  food.position.y = 0.04;
  g.add(food);
  return g;
}

/** Ba giai đoạn lớn (mầm → đang lớn → chín) xếp cạnh nhau. */
function stages(make: (s: 0 | 1 | 2) => THREE.Object3D, gap: number): THREE.Group {
  const g = group(null);
  ([0, 1, 2] as const).forEach((s) => {
    const o = make(s);
    o.position.x = (s - 1) * gap;
    g.add(o);
  });
  return g;
}

function foodSections(): Section[] {
  const dishes: Section[] = CUISINES.map((c) => ({
    title: `Món ăn · ${cuName(c)}`,
    entries: content.recipes
      .all()
      .filter((r) => r.cuisine === c)
      .map((r) => ({ name: r.name, emoji: r.icon, make: makeDish(r.id) ? () => plated(r.id)! : undefined })),
  }));
  dishes.push({ title: 'Mua mang về', desc: 'Khách mua mang về (hạng lề đường): mọi món hiện thành hộp xốp trong bịch nilon, bồi bàn bưng ra tận chỗ khách đứng.', entries: [{ name: 'Phần mang về', emoji: '🛍️', make: makeTakeawayBag }] });
  const crops: Entry[] = [];
  const animals: Entry[] = [];
  for (const p of content.producers.all()) {
    const yields = p.yields.map((y) => content.items.get(y.item).name).join(', ');
    if (makeAnimals(p.id)) {
      animals.push({
        name: p.name,
        note: `ra ${yields}`,
        make: () => {
          const g = group(null);
          makeAnimals(p.id)!.forEach((a, i, all) => {
            a.position.x = (i - (all.length - 1) / 2) * 0.7;
            g.add(a);
          });
          return g;
        },
      });
    } else if (p.slot === 'orchard') crops.push({ name: p.name, note: `mầm → lớn → ra quả · ${yields}`, make: () => stages((s) => makeFruitTree(p.id, s), 2.4) });
    else if (p.slot === 'wheat' || p.slot === 'paddy') crops.push({ name: p.name, note: `ruộng: mạ → xanh → chín · ${yields}`, make: () => stages((s) => grainField(null as unknown as THREE.Object3D, 2, p.slot === 'wheat' ? 'wheat' : 'rice', s), 2.3) });
    else if (hasCropModel(p.id)) crops.push({ name: p.name, note: `mầm → lớn → chín · ${yields}`, make: () => stages((s) => makeCrop(p.id, s), 0.55) });
    else (p.slot === 'pond' || p.slot === 'pen' ? animals : crops).push({ name: p.name, note: `ra ${yields} · trong game hiện bằng icon`, emoji: p.icon });
  }
  return [
    ...dishes,
    { title: 'Cây trồng (nguồn nguyên liệu)', desc: 'Mỗi thẻ là 3 giai đoạn lớn trên ô đất.', entries: crops },
    { title: 'Vật nuôi (nguồn nguyên liệu)', entries: animals },
    {
      title: 'Nguyên liệu trong kho',
      desc: 'Model nguyên liệu (src/ui/three/ingredients.ts): bày trên khay / rổ hàng trong quầy chợ. Kho và quầy line vẫn hiện biểu tượng.',
      entries: content.items.all().map((i) => {
        const at = content.stalls.all().filter((st) => st.items.includes(i.id));
        return {
          name: i.name,
          note: at.length ? at.map((st) => st.name).join(', ') : i.infinite ? 'luôn có sẵn' : 'nông trại',
          rank: at.length ? (i.rank ?? 1) : undefined,
          emoji: i.icon,
          stalls: at.length ? at.map((st) => st.id) : ['none'],
          make: makeIngredient(i.id) ? () => makeIngredient(i.id)! : undefined,
        };
      }),
    },
  ];
}

const PAGES: Record<Page, { title: string; sections: () => Section[] }> = {
  'nhan-vat': { title: 'Nhân vật', sections: peopleSections },
  'do-vat': { title: 'Đồ vật, bàn ghế, xe cộ, trang trí', sections: thingSections },
  'mon-an': { title: 'Món ăn & nguyên liệu', sections: foodSections },
};

// ---------- Ánh sáng dùng chung ----------

// ---------- Ảnh nhỏ ----------

const THUMB = 220;
const thumbRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
thumbRenderer.setPixelRatio(1);
thumbRenderer.setSize(THUMB * 2, THUMB * 2, false);
const thumbScene = new THREE.Scene();
lightUp(thumbScene);
const thumbCam = new THREE.PerspectiveCamera(30, 1, 0.01, 100);

/** Người ngồi trên xe (xe máy, máy cày): ngồi + hai tay nắm tay lái. Người bán hàng rong làm động tác riêng (gõ, trộn). */
function animateRiders(obj: THREE.Object3D, t: number): void {
  (obj.userData.tick as ((t: number) => void) | undefined)?.(t);
  obj.traverse((o) => {
    if (o === obj || !o.userData.rig) return;
    if (o.userData.cartKind) animateCartVendor(o as THREE.Group, t, 0);
    else animatePerson(o as THREE.Group, t, { sit: true, ride: true });
  });
}

/** Tiệm 25caaaaa như ngoài chợ: tiệm + biển logo + cô bán sau quầy (không có bảng tên / emoji món). */
function teaKiosk(): THREE.Group {
  const k = makeTeaKiosk();
  logoBoard(k.g, k.logo.p, k.logo.w);
  const v = makePerson(LOOKS[4], 'none', adultShape(4));
  v.position.set(...k.vendorAt);
  v.scale.setScalar(1.2);
  k.g.add(v);
  for (const b of k.bulbs) b.emissiveIntensity = 1.2;
  return k.g;
}

/** Hàng rong vỉa hè chợ + người bán (như trong cảnh chợ, không có bảng tên / emoji món). */
function streetVendor(kind: StreetKind, look: number): THREE.Group {
  const cart = makeStreetCart(kind);
  const v = makePerson(LOOKS[look % LOOKS.length], cart.hat, adultShape(look));
  v.position.set(...cart.vendorAt);
  v.scale.setScalar(1.15);
  equipCartVendor(kind, v);
  cart.g.add(v);
  return cart.g;
}

function snapshot(make: () => THREE.Object3D): string {
  const obj = make();
  thumbScene.add(obj);
  if (obj.userData.rig) animatePerson(obj as THREE.Group, 0.4, {});
  else animateRiders(obj, 0.4);
  obj.updateMatrixWorld(true);
  frame(thumbCam, obj);
  thumbRenderer.render(thumbScene, thumbCam);
  const url = thumbRenderer.domElement.toDataURL('image/png');
  thumbScene.remove(obj);
  return url;
}

// ---------- Trang ----------

/** Tên hạng quán (ItemDef.rank) cho nhãn trên thẻ nguyên liệu. */
const RANK_NAMES = ['Hạng 1 · Lề đường', 'Hạng 2 · Quán ăn', 'Hạng 3 · Nhà hàng'];
const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);
const sections = PAGES[page].sections();
const all: Entry[] = sections.flatMap((s) => s.entries);
const modelCount = all.filter((e) => e.make).length;
document.title = `Model 3D · ${PAGES[page].title}`;

// Lọc nguyên liệu theo sạp chợ (chỉ trang có thẻ gắn sạp)
const stallIds = new Set(all.flatMap((e) => e.stalls ?? []));
const stallFilter = stallIds.size
  ? `<select id="stall"><option value="">Mọi sạp chợ</option>${content.stalls
      .all()
      .filter((st) => stallIds.has(st.id))
      .map((st) => `<option value="${st.id}">${esc(st.name)}</option>`)
      .join('')}${stallIds.has('none') ? '<option value="none">Không bán ở chợ</option>' : ''}</select>`
  : '';

const app = document.getElementById('app')!;
app.innerHTML = `
  <header>
    <div class="title"><h1>🧊 Model 3D - ${esc(PAGES[page].title)}</h1>
      <p>${modelCount} model · bấm thẻ để xem to, kéo để xoay, lăn chuột để phóng to. Dựng trực tiếp từ code game.</p></div>
    <nav>${(Object.keys(PAGES) as Page[]).map((p) => `<a href="./models-${p}.html"${p === page ? ' class="on"' : ''}>${esc(PAGES[p].title)}</a>`).join('')}<a href="${import.meta.env.DEV ? '/notes/so-tay-quan-nha-vuon.html' : './so-tay.html'}">📖 Sổ tay</a></nav>
    <input id="q" type="search" placeholder="Tìm tên…" autocomplete="off">${stallFilter}
  </header>
  <main>${sections
    .map(
      (s, si) => `<section><h2>${esc(s.title)} <small>${s.entries.length}</small></h2>${s.desc ? `<p class="desc">${esc(s.desc)}</p>` : ''}
      <div class="grid">${s.entries
        .map(
          (e, ei) => `<button class="card${e.make ? '' : ' flat'}" data-i="${si}:${ei}" data-name="${esc(e.name.toLowerCase())}" data-stalls="${(e.stalls ?? []).join(' ')}"${e.make ? '' : ' disabled'}>
            <div class="pic">${e.make ? '<i class="spin"></i>' : `<span class="emoji">${e.emoji ?? '❔'}</span><em>chưa có model</em>`}</div>
            <b>${esc(e.name)}</b>${e.rank ? `<span class="rank r${e.rank}">${RANK_NAMES[e.rank - 1]}</span>` : ''}${e.note ? `<span class="note">${esc(e.note)}</span>` : ''}</button>`,
        )
        .join('')}</div></section>`,
    )
    .join('')}</main>
  <div id="viewer" hidden><div class="box"><div class="bar"><b id="vname"></b><span id="vpose"></span><button id="vclose">✕</button></div><canvas id="vc"></canvas></div></div>`;

// Chụp ảnh nhỏ dần dần để trang không đứng hình
const queue = [...app.querySelectorAll<HTMLButtonElement>('.card:not(.flat)')];
const pick = (key: string) => {
  const [si, ei] = key.split(':').map(Number);
  return sections[si].entries[ei];
};
(function pump() {
  const t0 = performance.now();
  while (queue.length && performance.now() - t0 < 30) {
    const card = queue.shift()!;
    try {
      const img = new Image();
      img.src = snapshot(pick(card.dataset.i!).make!);
      card.querySelector('.pic')!.replaceChildren(img);
    } catch (err) {
      card.querySelector('.pic')!.innerHTML = '<em>lỗi dựng model</em>';
      console.error(card.dataset.name, err);
    }
  }
  if (queue.length) setTimeout(pump, 0);
})();

// Tìm kiếm
const q = document.getElementById('q') as HTMLInputElement;
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
const stallSel = document.getElementById('stall') as HTMLSelectElement | null;
const applyFilter = () => {
  const term = fold(q.value.trim().toLowerCase());
  const st = stallSel?.value ?? '';
  for (const c of app.querySelectorAll<HTMLElement>('.card')) {
    c.hidden = (!!term && !fold(c.dataset.name!).includes(term)) || (!!st && !c.dataset.stalls!.split(' ').includes(st));
  }
  for (const s of app.querySelectorAll<HTMLElement>('section')) s.hidden = ![...s.querySelectorAll<HTMLElement>('.card')].some((c) => !c.hidden);
};
q.addEventListener('input', applyFilter);
stallSel?.addEventListener('change', applyFilter);

// ---------- Xem to ----------

const viewer = document.getElementById('viewer')!;
const vc = document.getElementById('vc') as HTMLCanvasElement;
const vRenderer = new THREE.WebGLRenderer({ canvas: vc, antialias: true });
const vPass = new CrayonPass(vRenderer);
vRenderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
vRenderer.shadowMap.enabled = true;
const vScene = new THREE.Scene();
vScene.background = new THREE.Color(0xf6ecd9);
lightUp(vScene);
const vSun = vScene.children.find((o) => o instanceof THREE.DirectionalLight) as THREE.DirectionalLight;
vSun.castShadow = true;
vSun.shadow.mapSize.set(1024, 1024);
const floor = mesh(vScene, G.cyl(1, 1, 0.04, 48), 0xe8c99a, { p: [0, -0.02, 0], cast: false, receive: true });
const vCam = new THREE.PerspectiveCamera(35, 1, 0.01, 200);
const controls = new OrbitControls(vCam, vc);
controls.enableDamping = true;
controls.autoRotate = true;
controls.autoRotateSpeed = 1.4;
let current: THREE.Object3D | null = null;
let pose: Pose = {};
const POSES: [string, Pose][] = [
  ['Đứng', {}],
  ['Đi', { walk: 1 }],
  ['Ngồi', { sit: true }],
  ['Vẫy tay', { wave: 1 }],
  ['Nấu', { cook: 1 }],
];

function open(e: Entry): void {
  if (current) vScene.remove(current);
  current = e.make!();
  // ?goc=90: xoay vật đi 90° quanh trục đứng (xem góc ngang / sau qua link, khỏi kéo chuột)
  const goc = Number(new URLSearchParams(location.search).get('goc'));
  if (goc) current.rotation.y = THREE.MathUtils.degToRad(goc);
  current.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  vScene.add(current);
  current.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(current);
  const r = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) * 0.75 + 0.3;
  floor.scale.set(r, 1, r);
  floor.position.y = box.min.y - 0.02;
  // ?gan=2: kéo camera lại gần gấp đôi (xem kỹ vân / nét viền qua link)
  const gan = Number(new URLSearchParams(location.search).get('gan')) || 1;
  const center = frame(vCam, current, 1.35 / gan);
  controls.target.copy(center);
  controls.update();
  document.getElementById('vname')!.textContent = e.name;
  pose = {};
  const person = !!current.userData.rig;
  document.getElementById('vpose')!.innerHTML = person ? POSES.map(([label], i) => `<button data-pose="${i}"${i ? '' : ' class="on"'}>${label}</button>`).join('') : '';
  viewer.hidden = false;
  resize();
}

document.getElementById('vpose')!.addEventListener('click', (ev) => {
  const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('[data-pose]');
  if (!b) return;
  pose = POSES[Number(b.dataset.pose)][1];
  for (const x of b.parentElement!.children) x.classList.toggle('on', x === b);
});
app.addEventListener('click', (ev) => {
  const card = (ev.target as HTMLElement).closest<HTMLButtonElement>('.card:not(.flat)');
  if (card) open(pick(card.dataset.i!));
});
const close = () => (viewer.hidden = true);
document.getElementById('vclose')!.addEventListener('click', close);
viewer.addEventListener('click', (ev) => ev.target === viewer && close());
addEventListener('keydown', (ev) => ev.key === 'Escape' && close());

// ?xem=<tên model> mở thẳng model đó (gửi link cho nhau, vd ?xem=Quán Việt · bàn đôi)
const want = new URLSearchParams(location.search).get('xem');
const wanted = want && app.querySelector<HTMLElement>(`.card:not(.flat)[data-name="${CSS.escape(want.trim().toLowerCase())}"]`);
if (wanted) open(pick(wanted.dataset.i!));

function resize(): void {
  const w = vc.clientWidth;
  const h = vc.clientHeight;
  if (!w || !h) return;
  vRenderer.setSize(w, h, false);
  vCam.aspect = w / h;
  vCam.updateProjectionMatrix();
}
addEventListener('resize', resize);

const clock = new THREE.Clock();
vRenderer.setAnimationLoop(() => {
  if (viewer.hidden || !current) return;
  const t = clock.getElapsedTime();
  controls.update();
  if (current.userData.rig) animatePerson(current as THREE.Group, t, pose);
  else {
    current.traverse((o) => o.userData.eyes && animateCreature(o, t, 0));
    animateRiders(current, t);
  }
  vPass.render(vScene, vCam);
});
