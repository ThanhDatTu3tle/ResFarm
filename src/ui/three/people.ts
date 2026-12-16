import * as THREE from 'three';
import type { HairStyle, PersonStyle } from '../../data';
import type { OwnerProfile } from '../../sim/state';
import { makePerson, rimify, type Rig } from './models';
import { emojiSprite, G, group, mesh, toon } from './toon';
import { addHelmet, makeScooter } from './farmkit';

/**
 * KHÁCH QUEN - dựng từ makePerson rồi đổi dáng, tóc, quần/váy và gắn phụ kiện.
 * Khách vãng lai chỉ dùng makePerson cơ bản (không phụ kiện), nên phụ kiện là dấu hiệu nhận ra khách quen.
 */

export function makeRegular(style: PersonStyle): THREE.Group {
  // Dáng (trẻ em / thiếu niên / người lớn / người già), kiểu tóc: dựng sẵn trong makePerson
  const g = makePerson({ shirt: style.shirt, hair: style.hairColor, skin: style.skin }, 'none', { build: style.build, hair: style.hair, accent: style.accent, width: style.width });
  const rig = g.userData.rig as Rig;
  const { body } = rig;

  // Quần / váy: tô lại chân, váy thì thêm vạt váy quanh hông
  for (const leg of [rig.legL, rig.legR]) {
    const pants = leg.children[0] as THREE.Mesh;
    pants.material = toon(style.bottomColor);
    if (style.bottom === 'skirt' || style.bottom === 'shorts') {
      // Chân trần phía dưới: đổi phần quần thành màu da, váy / quần đùi che phần trên
      pants.material = toon(style.skin);
      if (style.bottom === 'shorts') mesh(leg, G.capsule(0.082, 0.05), style.bottomColor, { p: [0, -0.06, 0] });
    }
  }
  if (style.bottom === 'skirt') mesh(body, G.cone(0.27, 0.26, 12), style.bottomColor, { p: [0, 0.02, 0] });

  for (const a of style.acc) accessory(rig, a, style);
  rimify(g);
  return g;
}

function accessory(rig: Rig, a: PersonStyle['acc'][number], style: PersonStyle): void {
  const { head, body } = rig;
  const accent = style.accent;
  switch (a) {
    case 'bow':
      for (const side of [-1, 1]) mesh(head, G.cone(0.07, 0.12, 4), accent, { p: [side * 0.07, 0.48, -0.02], r: [0, 0, side * -Math.PI / 2] });
      mesh(head, G.sphere(0.035, 8, 6), accent, { p: [0, 0.48, -0.02] });
      break;
    case 'backpack':
      mesh(body, G.box(0.3, 0.32, 0.14), accent, { p: [0, 0.3, -0.22] });
      mesh(body, G.box(0.24, 0.12, 0.05), 0xffffff, { p: [0, 0.22, -0.3] });
      break;
    case 'capBack':
      mesh(head, G.sphere(0.25, 14, 8), accent, { p: [0, 0.3, -0.02], s: [1, 0.55, 1] });
      mesh(head, G.box(0.26, 0.03, 0.2), accent, { p: [0, 0.32, -0.3], r: [-0.25, 0, 0] }); // lưỡi trai quay ra sau
      break;
    case 'glasses':
    case 'readingGlasses':
      for (const side of [-1, 1]) mesh(head, G.torus(0.055, 0.012, 5, 12), a === 'glasses' ? 0x2a2a2a : 0xb08d57, { p: [side * 0.085, 0.18, 0.225], cast: false });
      mesh(head, G.box(0.06, 0.012, 0.012), 0x2a2a2a, { p: [0, 0.19, 0.228], cast: false });
      break;
    case 'bag':
      mesh(body, G.box(0.04, 0.4, 0.04), accent, { p: [0.12, 0.32, 0.12], r: [0, 0, 0.6] });
      mesh(body, G.box(0.22, 0.18, 0.08), accent, { p: [-0.25, 0.1, 0.05] });
      break;
    case 'helmet':
      mesh(head, G.sphere(0.27, 14, 10), accent, { p: [0, 0.27, -0.03], s: [1, 0.85, 1.05] });
      mesh(head, G.box(0.3, 0.05, 0.06), 0x3a3a3a, { p: [0, 0.27, 0.24] });
      break;
    case 'jacket':
      mesh(body, G.capsule(0.215, 0.22), accent, { p: [0, 0.25, -0.01], s: [1, 1, 0.95] });
      mesh(body, G.box(0.03, 0.4, 0.02), 0xdddddd, { p: [0, 0.26, 0.21] }); // khoá kéo
      break;
    case 'scarf':
      mesh(body, G.torus(0.16, 0.06, 6, 14), accent, { p: [0, 0.47, 0], r: [Math.PI / 2, 0, 0] });
      mesh(body, G.box(0.09, 0.22, 0.05), accent, { p: [0.08, 0.36, 0.17], r: [0, 0, 0.15] });
      break;
    case 'towel':
      mesh(body, G.box(0.13, 0.05, 0.36), accent, { p: [0.19, 0.48, 0], r: [0, 0, -0.35] });
      mesh(body, G.box(0.12, 0.26, 0.04), accent, { p: [0.23, 0.33, 0.15] });
      break;
    case 'beard':
      mesh(head, G.sphere(0.16, 10, 8), style.hairColor, { p: [0, 0.06, 0.13], s: [1.1, 0.75, 0.7] });
      break;
    case 'mustache':
      for (const side of [-1, 1]) mesh(head, G.capsule(0.022, 0.06), style.hairColor === 0xeeeeee ? 0xf4f4f4 : style.hairColor, { p: [side * 0.04, 0.125, 0.22], r: [0, 0, side * 1.2] });
      break;
    case 'fedora':
      mesh(head, G.cyl(0.34, 0.34, 0.03), accent, { p: [0, 0.4, -0.02] });
      mesh(head, G.cyl(0.2, 0.23, 0.17), accent, { p: [0, 0.49, -0.02] });
      mesh(head, G.cyl(0.235, 0.235, 0.04), 0x3a2a1e, { p: [0, 0.43, -0.02] });
      break;
    case 'cane': {
      const cane = group(rig.armR, { p: [0, -0.28, 0.04] });
      mesh(cane, G.cyl(0.02, 0.02, 0.7, 6), accent, { p: [0, -0.28, 0.06] });
      mesh(cane, G.torus(0.05, 0.018, 5, 10, Math.PI), accent, { p: [0, 0.07, 0.11], r: [0, Math.PI / 2, 0] });
      break;
    }
  }
}

// ---------- Ông / bà chủ quán ----------

const mixHex = (a: number, b: number, k: number) => {
  const c = new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, k)));
  return c.getHex();
};

/**
 * Ông / bà chủ quán theo giới tính + tuổi (25..50): 25 trẻ trung (tóc tạo kiểu, dáng thon), 35 chững chạc,
 * 50 hơi có tuổi (tóc muối tiêu, người đậm hơn, kính lão, ông chủ để ria). Đồ đứng chủ: ông áo gi-lê sẫm, bà áo
 * kiểu + váy; huy hiệu vàng trên ngực để nhận ra giữa khách.
 */
/** Dáng ông / bà chủ (tóc, màu tóc, kính, ria) - dùng chung cho mọi bộ đồ người chơi mặc. */
function ownerLook(o: OwnerProfile) {
  const k = (o.age - 25) / 25; // 0 trẻ … 1 có tuổi
  const female = o.gender === 'female';
  const hairColor = mixHex(female ? 0x3a2418 : 0x221a16, 0xb9b4ae, (k - 0.45) * 1.3);
  const autoHair: HairStyle = female ? (o.age < 31 ? 'pony' : o.age < 42 ? 'bob' : 'bun') : o.age < 31 ? 'spiky' : o.age < 42 ? 'side' : 'short';
  const hair = o.hair && o.hair !== 'auto' ? (o.hair as HairStyle) : autoHair;
  const acc: PersonStyle['acc'] = [];
  if (o.age >= 44) acc.push('readingGlasses');
  if (!female && o.age >= 40) acc.push('mustache');
  return { k, female, hair, hairColor, acc };
}

export function makeOwner(o: OwnerProfile): THREE.Group {
  const { k, female, hair, hairColor, acc } = ownerLook(o);
  const outfit = o.outfit && o.outfit !== 'auto' ? o.outfit : female ? 'blouse' : 'vest';
  // Bộ quần áo: màu áo, quần / váy, phụ kiện
  const OUT: Record<string, Pick<PersonStyle, 'shirt' | 'bottom' | 'bottomColor' | 'accent'> & { jacket?: boolean }> = {
    vest: { shirt: 0xf4f1ea, bottom: 'pants', bottomColor: 0x34384a, accent: 0x2f4f6f, jacket: true },
    blouse: { shirt: 0xd9566b, bottom: 'skirt', bottomColor: 0x3b3f63, accent: 0xf2b23e },
    tee: { shirt: 0x3fb6a8, bottom: 'pants', bottomColor: 0x3d5f8f, accent: 0xf2b23e },
    polo: { shirt: 0x5fae57, bottom: 'pants', bottomColor: 0xc9b28a, accent: 0xffffff },
    apron: { shirt: 0xf6efe0, bottom: 'pants', bottomColor: 0x5a3e2b, accent: 0x8a5a35 },
    aodai: { shirt: female ? 0xd9435f : 0x2f5f9f, bottom: 'pants', bottomColor: 0xffffff, accent: 0xf2c14e },
  };
  const out = OUT[outfit] ?? OUT.vest;
  if (out.jacket) acc.push('jacket');
  const g = makeRegular({ build: 'adult', hair, hairColor, skin: 0xf6cfa8, shirt: out.shirt, bottom: out.bottom, bottomColor: out.bottomColor, acc, accent: out.accent, width: 0.95 + k * 0.22 });
  const rig = g.userData.rig as Rig;
  if (outfit === 'apron') {
    mesh(rig.body, G.box(0.36, 0.46, 0.04), 0x8a5a35, { p: [0, 0.1, 0.2] }); // tạp dề nâu
    mesh(rig.body, G.box(0.16, 0.08, 0.02), 0xf2c14e, { p: [0, 0.12, 0.225], cast: false }); // túi
  } else if (outfit === 'aodai') {
    // Vạt áo dài trước / sau rủ xuống gần gối, cổ đứng
    for (const z of [0.12, -0.12]) mesh(rig.body, G.box(0.3, 0.42, 0.03), out.shirt, { p: [0, -0.2, z] });
    mesh(rig.body, G.cyl(0.09, 0.1, 0.07, 12), out.shirt, { p: [0, 0.5, 0] });
    mesh(rig.body, G.box(0.04, 0.3, 0.02), out.accent, { p: [0.08, 0.3, 0.2], cast: false }); // đường viền nút
  } else if (outfit === 'polo') {
    for (const side of [-1, 1]) mesh(rig.body, G.box(0.1, 0.03, 0.08), out.shirt, { p: [side * 0.06, 0.48, 0.13], r: [0.5, 0, side * 0.4] }); // cổ áo
  }
  mesh(rig.body, G.cyl(0.045, 0.045, 0.02, 10), 0xf2c14e, { p: [-0.1, 0.36, 0.215], r: [Math.PI / 2, 0, 0], cast: false }); // huy hiệu chủ quán
  return g;
}

// ---------- Nhân viên phục vụ thuê ----------

const HELPER_SHIRTS = [0x5fae57, 0xe2703a, 0x9a6bd1, 0x3fb6a8];
const HELPER_HAIRS = [0x3a2a1e, 0x1f1a17, 0x6b3f22, 0x2a1f1a];

/**
 * Nhân viên phục vụ: áo theo người + tạp dề trắng + mũ lưỡi trai vàng. `manager` (từ 2 nhân viên, người thuê đầu tiên):
 * bộ vest xanh than, sơ mi trắng, cà vạt đỏ, bảng tên vàng - không tạp dề, không mũ.
 */
export function makeHelperPerson(look: number, manager: boolean, adultShape: (seed: number, hairs: HairStyle[]) => object): THREE.Group {
  const hairs: HairStyle[] = ['short', 'side', 'pony', 'bob'];
  const skin = look % 2 ? 0xf2c49b : 0xffd9b8;
  if (manager) {
    const shape = adultShape(look * 7 + 3, hairs) as { hair?: HairStyle; width?: number };
    return suitPerson(shape.hair ?? 'side', HELPER_HAIRS[look % 4], skin, shape.width ?? 1);
  }
  const g = makePerson({ shirt: HELPER_SHIRTS[look % 4], hair: HELPER_HAIRS[look % 4], skin }, 'none', adultShape(look * 7 + 3, hairs));
  const rig = g.userData.rig as Rig;
  mesh(rig.body, G.box(0.36, 0.34, 0.05), 0xffffff, { p: [0, 0.14, 0.18] }); // tạp dề
  mesh(rig.head, G.box(0.42, 0.06, 0.3), 0xf2b23e, { p: [0, 0.36, 0.06], r: [-0.2, 0, 0] }); // mũ vàng
  return g;
}

// ---------- Thú cưng ----------

/** Kiểu dáng + màu của một giống chó / mèo (low-poly chibi). Màu viết dạng 0xRRGGBB. */
interface PetLook {
  dog: boolean;
  fur: number;
  /** Bụng + ngực (mặc định = fur). */
  belly?: number;
  /** Đầu (mặc định = fur). */
  head?: number;
  /** Mõm. */
  muzzle?: number;
  /** Tai, chân (tất), chóp đuôi (mặc định = fur). */
  ear?: number;
  socks?: number;
  tailTip?: number;
  /** Mảng mặt phủ phía trước đầu (mèo Xiêm, pug, husky). */
  mask?: number;
  /** Mũ phủ đỉnh đầu lệch một bên (mèo tam thể). */
  cap?: number;
  eye?: number;
  ears: 'tri' | 'point' | 'floppy' | 'fold' | 'poof';
  tail: 'up' | 'sweep' | 'curl' | 'puff' | 'stub';
  size?: number;
  legH?: number;
  /** Độ dài / độ béo của thân, độ to của đầu. */
  len?: number;
  fat?: number;
  headK?: number;
  /** Mõm ngắn (pug) / dài (poodle). */
  snout?: number;
  stripes?: number;
  patches?: [number, number, number, number][];
  collar?: number;
  cheeks?: number;
  fluff?: boolean;
}

const PET_LOOKS: Record<string, PetLook> = {
  // ---- Mèo ----
  cat: { dog: false, fur: 0xf0a650, belly: 0xfff0d8, muzzle: 0xfff0d8, ear: 0xe8963c, ears: 'tri', tail: 'up', stripes: 0xc9762c, tailTip: 0xc9762c, eye: 0x7fb85a },
  cat_tuxedo: { dog: false, fur: 0x2e2a33, belly: 0xffffff, muzzle: 0xffffff, socks: 0xffffff, ears: 'tri', tail: 'up', eye: 0xe6c84a, size: 0.95 },
  cat_british: { dog: false, fur: 0x8f9ba8, belly: 0xa9b4bf, ear: 0x7e8a97, ears: 'tri', tail: 'up', eye: 0xf0a030, fat: 1.18, headK: 1.12, cheeks: 0x9aa6b3, size: 0.95, legH: 0.12 },
  cat_siamese: { dog: false, fur: 0xf3e6cb, belly: 0xfbf2de, ear: 0x6d4c3a, socks: 0x6d4c3a, tailTip: 0x6d4c3a, mask: 0x6d4c3a, ears: 'tri', tail: 'up', eye: 0x5aa8e8, len: 1.08 },
  cat_calico: { dog: false, fur: 0xffffff, belly: 0xffffff, cap: 0xe0872e, ear: 0x2e2a33, tailTip: 0xe0872e, ears: 'tri', tail: 'up', eye: 0x6fae5a, patches: [[0.05, -0.05, 0.085, 0xe0872e], [-0.06, 0.12, 0.07, 0x2e2a33], [0.07, 0.2, 0.05, 0xe0872e]] },
  // ---- Chó ----
  dog: { dog: true, fur: 0xe0b064, belly: 0xf3d79a, muzzle: 0xf3d79a, ear: 0xb98340, ears: 'floppy', tail: 'sweep', collar: 0xe2574c, size: 1.1 },
  dog_shiba: { dog: true, fur: 0xe08a3c, belly: 0xfff0dc, muzzle: 0xfff0dc, cheeks: 0xfff0dc, ear: 0xe08a3c, ears: 'point', tail: 'curl', collar: 0x3f8fd2 },
  dog_corgi: { dog: true, fur: 0xe9a04a, belly: 0xffffff, muzzle: 0xffffff, socks: 0xffffff, cheeks: 0xffffff, ear: 0xe9a04a, ears: 'point', tail: 'stub', legH: 0.06, len: 1.22, collar: 0x5fae57, size: 0.98 },
  dog_husky: { dog: true, fur: 0x7c8794, belly: 0xffffff, muzzle: 0xffffff, mask: 0xffffff, ear: 0x6b7683, socks: 0xffffff, ears: 'point', tail: 'curl', eye: 0x8fd0ff, collar: 0xe2574c, size: 1.2, len: 1.1 },
  dog_pug: { dog: true, fur: 0xeacb98, belly: 0xf2dcb4, muzzle: 0x3b2e2a, mask: 0x4a3a33, ear: 0x3b2e2a, ears: 'fold', tail: 'curl', snout: 0.55, fat: 1.2, headK: 1.15, legH: 0.09, collar: 0xe2574c, size: 0.88 },
  dog_poodle: { dog: true, fur: 0xf6ecd8, muzzle: 0xf6ecd8, ear: 0xf6ecd8, ears: 'poof', tail: 'puff', snout: 1.15, fluff: true, collar: 0xe86aa0, size: 1.0, legH: 0.17 },
};

/** Mèo hoặc chó nhỏ kiểu chibi low-poly (`kind` = id thú cưng); `userData.tail`, `eyes`, `legs`, `head` để cử động. */
export function makePet(kind: string): THREE.Group {
  const L = PET_LOOKS[kind] ?? (kind.startsWith('cat') ? PET_LOOKS.cat : PET_LOOKS.dog);
  const g = group(null);
  const dog = L.dog;
  const fat = L.fat ?? 1;
  const len = L.len ?? 1.15;
  const legH = L.legH ?? 0.14;
  const hk = L.headK ?? 1;
  const snout = L.snout ?? 1;
  const fur = L.fur;
  const belly = L.belly ?? fur;
  const bodyY = legH + 0.13 * fat;
  const bz = 0.2 * len * 1.1; // nửa dài thân
  const ry = 0.156 * fat; // nửa cao thân

  // Thân + bụng / ngực sáng màu
  mesh(g, G.ico(0.2, 1), fur, { p: [0, bodyY, 0], s: [0.85 * fat, 0.78 * fat, len * 1.1] });
  if (belly !== fur) {
    mesh(g, G.ico(0.18, 1), belly, { p: [0, bodyY - 0.05 * fat, 0.02], s: [0.74 * fat, 0.6 * fat, len * 1.05] });
    mesh(g, G.ico(0.11, 1), belly, { p: [0, bodyY + 0.005, bz - 0.04], s: [0.95 * fat, 1.15, 0.85] });
  }
  if (L.fluff) for (const [x, z, k] of [[0, 0.13, 1], [0, -0.1, 1], [-0.1, 0.0, 0.8], [0.1, 0.0, 0.8]]) mesh(g, G.ico(0.095 * k, 1), fur, { p: [x * fat, bodyY + (x ? 0.06 : 0.1) * fat, z] });
  // Hoa văn trên lưng: sọc mèo mướp + mảng màu
  const topY = (x: number, z: number) => bodyY + ry * Math.sqrt(Math.max(0, 1 - (x / (0.17 * fat)) ** 2 - (z / bz) ** 2)) - 0.006;
  if (L.stripes) for (const z of [-0.14, -0.04, 0.06, 0.16]) mesh(g, G.ico(0.05, 0), L.stripes, { p: [0, topY(0, z), z], s: [2.6, 0.4, 0.6], cast: false });
  for (const [x, z, r, c] of L.patches ?? []) mesh(g, G.ico(r, 1), c, { p: [x, topY(x, z) + 0.004, z], s: [1, 0.4, 1], cast: false });

  // Chân: nhóm xoay ở hông để bước đi, kèm bàn chân (tất)
  const legs: THREE.Object3D[] = [];
  const socks = L.socks ?? fur;
  const hipY = legH + 0.03;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = group(g, { p: [sx * 0.085 * fat, hipY, sz * bz * (sz > 0 ? 0.62 : 0.66)] });
      mesh(leg, G.cyl(0.045, 0.038, hipY, 6), fur, { p: [0, -hipY / 2, 0] });
      mesh(leg, G.ico(0.052, 0), socks, { p: [0, -hipY + 0.012, 0.014], s: [1, 0.6, 1.35] });
      if (L.fluff) mesh(leg, G.ico(0.065, 1), fur, { p: [0, -hipY + 0.045, 0] });
      legs.push(leg);
    }
  }

  // Đầu
  const head = group(g, { p: [0, bodyY + 0.1 * fat + 0.03, bz - 0.01 + (hk - 1) * 0.04] });
  const headC = L.head ?? fur;
  mesh(head, G.ico(0.16 * hk, 1), headC, { s: [1.06 * (dog ? 1 : 1.04), 0.95, 0.98] });
  if (L.cheeks !== undefined) for (const s of [-1, 1]) mesh(head, G.ico(0.075 * hk, 1), L.cheeks, { p: [s * 0.095 * hk, -0.055, 0.075 * hk], s: [0.9, 0.85, 1] });
  if (L.mask !== undefined) mesh(head, G.ico(0.13 * hk, 1), L.mask, { p: [0, -0.012, 0.115 * hk], s: [0.88, 0.82, 0.48], cast: false });
  if (L.cap !== undefined) mesh(head, G.ico(0.155 * hk, 1), L.cap, { p: [0.045, 0.075 * hk, -0.01], s: [1.02, 0.55, 1.0], cast: false });
  if (L.fluff) mesh(head, G.ico(0.115, 1), fur, { p: [0, 0.14, -0.005] }); // chỏm lông xù
  // Mõm + mũi
  const mz = (dog ? 0.14 : 0.13) * hk;
  if (dog) {
    mesh(head, G.ico(0.075 * hk, 1), L.muzzle ?? fur, { p: [0, -0.055, mz], s: [1, 0.8, 1.25 * snout] });
    mesh(head, G.ico(0.026, 0), 0x2b2020, { p: [0, -0.03, mz + 0.088 * hk * 1.25 * snout], s: [1.3, 1, 1] });
  } else {
    mesh(head, G.ico(0.055 * hk, 1), L.muzzle ?? headC, { p: [0, -0.052, mz], s: [1.15, 0.75, 1] });
    mesh(head, G.ico(0.02, 0), 0xe88a8a, { p: [0, -0.035, mz + 0.05 * hk] });
    for (const s of [-1, 1]) for (const k of [-1, 0, 1]) mesh(head, G.box(0.17, 0.004, 0.004), 0xffffff, { p: [s * 0.17, -0.05 + k * 0.025, mz + 0.03], r: [0, s * -0.25, k * -0.18], cast: false }); // ria
  }
  // Mắt: tròng + đồng tử đen + điểm sáng
  const eyes: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    const ex = s * 0.065 * hk;
    if (L.eye !== undefined) {
      eyes.push(mesh(head, G.ico(0.034, 1), L.eye, { p: [ex, 0.035, 0.145 * hk], cast: false }));
      eyes.push(mesh(head, G.ico(0.02, 0), 0x1e1612, { p: [ex, 0.035, 0.165 * hk], s: dog ? 1 : [0.6, 1.3, 1], cast: false }));
    } else {
      eyes.push(mesh(head, G.ico(0.032, 1), 0x1e1612, { p: [ex, 0.035, 0.148 * hk], cast: false }));
    }
    mesh(head, G.ico(0.01, 0), 0xffffff, { p: [ex - s * 0.008, 0.05, 0.176 * hk], cast: false });
  }
  if (kind === 'dog_shiba' || kind === 'dog_husky') for (const s of [-1, 1]) mesh(head, G.ico(0.016, 0), kind === 'dog_shiba' ? 0xfff0dc : 0x4a4f58, { p: [s * 0.065 * hk, 0.085, 0.13 * hk], s: [1.2, 0.8, 1], cast: false }); // chấm "lông mày"
  if (kind === 'cat') for (const x of [-0.035, 0, 0.035]) mesh(head, G.box(0.014, 0.008, 0.06), L.stripes!, { p: [x, 0.158, 0.04], r: [0.3, 0, 0], cast: false }); // sọc trán
  // Tai
  const ec = L.ear ?? fur;
  for (const s of [-1, 1]) {
    if (L.ears === 'tri') {
      mesh(head, G.cone(0.07 * hk, 0.13, 4), ec, { p: [s * 0.095 * hk, 0.14, -0.01], r: [0, Math.PI / 4, s * -0.28] });
      mesh(head, G.cone(0.042 * hk, 0.085, 4), 0xf3b3b3, { p: [s * 0.093 * hk, 0.132, 0.012], r: [0, Math.PI / 4, s * -0.28], cast: false });
    } else if (L.ears === 'point') {
      mesh(head, G.cone(0.075 * hk, 0.17, 4), ec, { p: [s * 0.095 * hk, 0.15, -0.02], r: [0, Math.PI / 4, s * -0.2] });
      mesh(head, G.cone(0.045 * hk, 0.1, 4), 0xf0b8a8, { p: [s * 0.093 * hk, 0.14, 0.004], r: [0, Math.PI / 4, s * -0.2], cast: false });
    } else if (L.ears === 'floppy') {
      mesh(head, G.ico(0.075, 1), ec, { p: [s * 0.15, -0.015, -0.015], r: [0, 0, s * 0.25], s: [0.5, 1.35, 0.85] });
    } else if (L.ears === 'fold') {
      mesh(head, G.ico(0.07, 1), ec, { p: [s * 0.115 * hk, 0.075, 0.015], r: [0.2, 0, s * 0.7], s: [0.6, 0.95, 0.5] });
    } else {
      mesh(head, G.ico(0.1, 1), ec, { p: [s * 0.16, -0.03, 0], s: [0.6, 1.25, 0.95] });
    }
  }

  // Đuôi (nhóm quanh gốc đuôi để vẫy)
  const tc = L.tailTip ?? fur;
  const tail = group(g, { p: [0, bodyY + 0.03 * fat, -bz + 0.025] });
  if (L.tail === 'up') {
    mesh(tail, G.cyl(0.032, 0.026, 0.3, 6), L.stripes ? fur : fur, { p: [0, 0.16, -0.045], r: [-0.3, 0, 0] });
    mesh(tail, G.ico(0.032, 0), tc, { p: [0, 0.31, -0.09] });
    if (L.stripes) for (const y of [0.1, 0.19]) mesh(tail, G.cyl(0.034, 0.034, 0.03, 6), L.stripes, { p: [0, y, -0.03 - (y - 0.1) * 0.3], r: [-0.3, 0, 0], cast: false });
  } else if (L.tail === 'sweep') {
    mesh(tail, G.cone(0.045, 0.26, 6), fur, { p: [0, 0.059, -0.116], r: [-1.1, 0, 0] });
  } else if (L.tail === 'curl') {
    mesh(tail, G.torus(0.07, 0.032, 5, 8), fur, { p: [0, 0.09, -0.035], r: [0, Math.PI / 2, 0] });
  } else if (L.tail === 'puff') {
    mesh(tail, G.cyl(0.02, 0.022, 0.14, 6), fur, { p: [0, 0.07, -0.03], r: [-0.3, 0, 0] });
    mesh(tail, G.ico(0.07, 1), fur, { p: [0, 0.17, -0.06] });
  } else {
    mesh(tail, G.ico(0.05, 1), fur, { p: [0, 0.015, -0.02] });
  }

  // Vòng cổ + thẻ tên
  if (L.collar !== undefined) {
    mesh(g, G.torus(0.105 * fat, 0.018, 5, 10), L.collar, { p: [0, bodyY + 0.05 * fat, bz - 0.055], r: [Math.PI / 2 - 0.35, 0, 0] });
    mesh(g, G.ico(0.024, 0), 0xf2c14e, { p: [0, bodyY - 0.035 * fat, bz + 0.03], s: [1, 1, 0.5], cast: false });
  }

  g.scale.setScalar(L.size ?? 1);
  g.userData.eyes = eyes;
  g.userData.tail = tail;
  g.userData.legs = legs;
  g.userData.head = head;
  return g;
}

/** Bồi bàn (nhân vật của người chơi): áo xanh, tạp dề trắng, mũ lưỡi trai đỏ. Cảnh quán gắn thêm vòng sáng dưới chân + tay cầm món. */
/** Quản lý mặc vest: sơ mi trắng, ve áo chữ V, cà vạt đỏ, bảng tên vàng. */
function suitPerson(hair: HairStyle, hairColor: number, skin: number, width: number): THREE.Group {
  const g = makeRegular({ build: 'adult', hair, hairColor, skin, shirt: 0xf6f3ec, bottom: 'pants', bottomColor: 0x262b3d, acc: ['jacket'], accent: 0x2b3350, width });
  const rig = g.userData.rig as Rig;
  mesh(rig.body, G.box(0.12, 0.22, 0.02), 0xf6f3ec, { p: [0, 0.36, 0.215], cast: false });
  mesh(rig.body, G.box(0.045, 0.2, 0.02), 0xc9343a, { p: [0, 0.33, 0.228], cast: false });
  mesh(rig.body, G.box(0.1, 0.04, 0.015), 0xf2c14e, { p: [0.12, 0.38, 0.222], cast: false });
  return g;
}

/**
 * Quản lý (người chơi, khi có từ 2 nhân viên thuê) mặc đồ truyền thống theo quán: Nhật kimono + đai obi,
 * Hàn hanbok (áo jeogori ngắn, dải goreum, quần baji phồng), Việt áo dài + quần trắng, quán ốc sơ mi trắng quần tây.
 */
export function makeManager(cuisine: string, owner?: OwnerProfile): THREE.Group {
  const look = owner ? ownerLook(owner) : null;
  const skin = owner ? 0xf6cfa8 : 0xffd9b8;
  const base = (shirt: number, bottomColor: number, accent: number) =>
    makeRegular({ build: 'adult', hair: look?.hair ?? 'short', hairColor: look?.hairColor ?? 0x2a1f1a, skin, shirt, bottom: 'pants', bottomColor, acc: look ? [...look.acc] : [], accent, width: look ? 0.95 + look.k * 0.22 : 1 });
  if (cuisine === 'jp') {
    const g = base(0x2f3f6f, 0x2f3f6f, 0xd9a441);
    const b = (g.userData.rig as Rig).body;
    mesh(b, G.cyl(0.215, 0.27, 0.36, 14), 0x2f3f6f, { p: [0, -0.1, 0] }); // vạt kimono dài tới mắt cá
    mesh(b, G.cyl(0.215, 0.215, 0.11, 14), 0xd9a441, { p: [0, 0.14, 0], s: [1, 1, 0.94] }); // đai obi
    for (const side of [-1, 1]) mesh(b, G.box(0.05, 0.26, 0.02), 0xf6f3ec, { p: [side * 0.05, 0.36, 0.19], r: [0, 0, side * -0.45], cast: false }); // cổ áo chéo trắng
    mesh(b, G.box(0.02, 0.36, 0.02), 0x23305a, { p: [0.02, -0.1, 0.27], cast: false }); // mép vạt trước
    return g;
  }
  if (cuisine === 'kr') {
    const g = base(0xbfd9ef, 0xf6f3ec, 0xc9343a);
    const r = g.userData.rig as Rig;
    for (const leg of [r.legL, r.legR]) mesh(leg, G.sphere(0.11, 10, 8), 0xf6f3ec, { p: [0, -0.1, 0], s: [1, 1.5, 1] }); // quần baji phồng
    mesh(r.body, G.cyl(0.215, 0.23, 0.12, 14), 0x2f4f8f, { p: [0, 0.06, 0] }); // gấu áo jeogori sẫm
    mesh(r.body, G.box(0.04, 0.2, 0.02), 0xc9343a, { p: [0.06, 0.26, 0.2], r: [0, 0, 0.15], cast: false }); // dải goreum đỏ
    mesh(r.body, G.box(0.1, 0.05, 0.02), 0xc9343a, { p: [0.04, 0.36, 0.2], cast: false });
    for (const side of [-1, 1]) mesh(r.body, G.box(0.05, 0.2, 0.02), 0xf6f3ec, { p: [side * 0.05, 0.4, 0.18], r: [0, 0, side * -0.5], cast: false }); // cổ dongjeong trắng
    return g;
  }
  if (cuisine === 'vn') {
    const g = base(0x2f5f9f, 0xffffff, 0xf2c14e);
    const b = (g.userData.rig as Rig).body;
    for (const z of [0.13, -0.13]) mesh(b, G.box(0.3, 0.4, 0.03), 0x2f5f9f, { p: [0, -0.16, z] }); // vạt áo dài trước / sau
    mesh(b, G.cyl(0.09, 0.1, 0.07, 12), 0x2f5f9f, { p: [0, 0.5, 0] }); // cổ đứng
    mesh(b, G.box(0.04, 0.3, 0.02), 0xf2c14e, { p: [0.08, 0.3, 0.2], cast: false }); // viền nút vàng
    return g;
  }
  // Quán ốc: sơ mi trắng sơ vin, quần tây sẫm, thắt lưng
  const g = base(0xffffff, 0x3a3f52, 0x2a2a2a);
  const b = (g.userData.rig as Rig).body;
  for (const side of [-1, 1]) mesh(b, G.box(0.1, 0.03, 0.08), 0xffffff, { p: [side * 0.06, 0.48, 0.13], r: [0.5, 0, side * 0.4] }); // cổ áo
  mesh(b, G.cyl(0.205, 0.205, 0.04, 14), 0x2a2a2a, { p: [0, 0.07, 0], s: [1, 1, 0.94] }); // thắt lưng
  mesh(b, G.box(0.05, 0.035, 0.02), 0xd9b24a, { p: [0, 0.07, 0.2], cast: false });
  return g;
}

/** Áo thun thường phục của đầu bếp quán lề đường (xe đẩy): mỗi người một màu. */
const CASUAL_SHIRTS = [0x4f7fb0, 0xc9503a, 0x6fa37a, 0xd9a23b, 0x8a6fa8];

/**
 * Đầu bếp. Quán / xe lề đường (`street`, hạng quán 1, mọi nước): mặc thường phục - áo thun, đầu trần, không mũ + khăn đầu bếp;
 * từ quán ăn trở lên: mũ cao + áo đồng phục trắng. `look` = bộ màu có sẵn (khi người đi ngoài chợ dùng màu riêng).
 */
export function makeCook(i: number, street: boolean, opts: { hire?: boolean; look?: Parameters<typeof makePerson>[0]; shape?: Parameters<typeof makePerson>[2] } = {}): THREE.Group {
  const skin = i % 2 ? 0xffd9b8 : 0xf2c49b;
  const hair = i % 3 === 2 ? 0x6b4a2f : 0x3a2a1e;
  const shape = opts.shape ?? { width: [1.2, 0.95, 1.05, 0.9][i % 4] };
  if (street) return makePerson({ shirt: CASUAL_SHIRTS[i % CASUAL_SHIRTS.length], hair: opts.look?.hair ?? hair, skin: opts.look?.skin ?? skin }, 'none', { ...shape, hair: shape.hair ?? 'short' });
  return makePerson(opts.look ?? { shirt: opts.hire ? 0xf6f0e4 : 0xffffff, hair, skin }, 'chef', shape);
}

/** Bồi bàn người chơi; có `cuisine` = đã có từ 2 nhân viên thuê, lên làm quản lý mặc đồ truyền thống của quán. */
export function makeWaiter(cuisine: string | null = null, owner?: OwnerProfile): THREE.Group {
  if (cuisine) return makeManager(cuisine, owner);
  if (owner) {
    // Người chơi tự chạy bàn: đúng dáng ông / bà chủ đã tạo, đồ của mình + tạp dề trắng
    const g = makeOwner(owner);
    mesh((g.userData.rig as Rig).body, G.box(0.37, 0.36, 0.05), 0xffffff, { p: [0, 0.12, 0.215] });
    return g;
  }
  const g = makePerson({ shirt: 0x3f8fd2, hair: 0x2a1f1a, skin: 0xffd9b8 });
  const rig = g.userData.rig;
  mesh(rig.body, G.box(0.36, 0.34, 0.05), 0xffffff, { p: [0, 0.14, 0.18] }); // tạp dề
  mesh(rig.head, G.box(0.42, 0.06, 0.3), 0xe2574c, { p: [0, 0.36, 0.06], r: [-0.2, 0, 0] }); // mũ lưỡi trai đỏ
  return g;
}

/** Công an khu vực (quán ốc): quân phục xanh lá đậm, mũ kê-pi quai đỏ + sao vàng, cầu vai đỏ, thắt lưng. */
export function makePolice(): THREE.Group {
  const p = makePerson({ shirt: 0x6f7d3a, hair: 0x1f1a17, skin: 0xf2c49b }, 'none', { width: 1.08, hair: 'short' });
  const rig = p.userData.rig;
  const cap = group(rig.head, { p: [0, 0.3, 0.01] });
  mesh(cap, G.cyl(0.25, 0.22, 0.12, 14), 0x5c6a2e, { p: [0, 0.04, 0] });
  mesh(cap, G.cyl(0.29, 0.29, 0.03, 16), 0x5c6a2e, { p: [0, 0.12, 0.02], s: [1, 1, 1.08] });
  mesh(cap, G.box(0.3, 0.04, 0.02), 0xc9343a, { p: [0, 0.03, 0.235], cast: false });
  mesh(cap, G.box(0.24, 0.025, 0.12), 0x2b2b2b, { p: [0, -0.02, 0.24], r: [0.25, 0, 0] });
  const star = emojiSprite('⭐', 0.13);
  star.position.set(0, 0.07, 0.26);
  cap.add(star);
  for (const side of [-1, 1]) mesh(rig.body, G.box(0.1, 0.03, 0.16), 0xc9343a, { p: [side * 0.2, 0.47, 0] }); // cầu vai
  mesh(rig.body, G.box(0.42, 0.05, 0.3), 0x3a2a1e, { p: [0, -0.02, 0] }); // thắt lưng
  p.scale.setScalar(1.1);
  return p;
}

/** Anh shipper: áo + mũ bảo hiểm xanh lá, thùng giao hàng sau lưng. */
export function makeShipper(): THREE.Group {
  const person = makePerson({ shirt: 0x2fa84f, hair: 0x2a1f1a, skin: 0xf2c49b }, 'none', { width: 1.0 });
  addHelmet(person.userData.rig.head, 0x2fa84f); // mũ bảo hiểm xanh
  mesh(person.userData.rig.body, G.box(0.34, 0.36, 0.26), 0x2fa84f, { p: [0, 0.28, -0.24] }); // thùng giao hàng sau lưng
  person.scale.setScalar(1.1);
  return person;
}

/** Xe máy giao hàng của anh shipper (thùng hàng trên baga), người lái ẩn khi xe đậu. */
export function makeShipperBike(): THREE.Group {
  const rider = makePerson({ shirt: 0x2fa84f, hair: 0x2a1f1a, skin: 0xf2c49b });
  rider.visible = false;
  const bike = makeScooter(0x2fa84f, rider);
  // Thùng giao hàng trên baga: thân xanh, nắp viền đậm, dải trắng + logo túi hàng hai bên
  const box = group(bike, { p: [-0.6, 0.76, 0] });
  mesh(box, G.box(0.46, 0.4, 0.46), 0x2fa84f, { p: [0, 0.2, 0] });
  mesh(box, G.box(0.48, 0.06, 0.48), 0x23803c, { p: [0, 0.41, 0] });
  mesh(box, G.box(0.47, 0.07, 0.47), 0xf3f3f3, { p: [0, 0.24, 0], cast: false });
  for (const s of [-1, 1]) mesh(box, G.box(0.14, 0.12, 0.01), 0xf3f3f3, { p: [0, 0.12, s * 0.236], cast: false });
  mesh(box, G.box(0.03, 0.03, 0.3), 0x2a2d35, { p: [0.2, 0.36, 0], cast: false }); // dây ràng
  return bike;
}

/**
 * Nhân viên trực quầy cashier (giai đoạn 18) - trang phục theo văn hoá quán:
 * quán Việt áo dài (tà trước / tà sau dài, cổ đứng, quần trắng), quán Hàn hanbok (áo jeogori ngắn + nơ goreum đỏ,
 * váy chima phồng từ ngực chấm đất), quán Nhật kimono (áo dài tới mắt cá, đai obi + nơ sau lưng, cổ chéo trắng,
 * tay áo rộng), quán ốc vỉa hè: áo thun quần jean, đeo túi bao tử đựng tiền.
 */
export function makeCashierStaff(cuisine: string): THREE.Group {
  const skin = 0xffd9b8;
  const whiteLegs = (rig: Rig, color: number) => {
    for (const leg of [rig.legL, rig.legR]) (leg.children[0] as THREE.Mesh).material = toon(color);
  };
  if (cuisine === 'vn') {
    const red = 0xc8323a;
    const gold = 0xf2c14e;
    const g = makePerson({ shirt: red, hair: 0x1f1a17, skin }, 'none', { hair: 'long', width: 0.92 });
    const rig = g.userData.rig as Rig;
    whiteLegs(rig, 0xf6f3ec);
    // Tà trước + tà sau dài tới bắp chân, xẻ hai bên hông
    for (const sz of [-1, 1]) mesh(rig.body, G.box(0.28, 0.27, 0.025), red, { p: [0, -0.08, sz * 0.165], r: [sz * 0.06, 0, 0] });
    mesh(rig.body, G.cyl(0.1, 0.11, 0.07, 12), red, { p: [0, 0.5, 0] }); // cổ đứng
    mesh(rig.body, G.torus(0.105, 0.012, 4, 14), gold, { p: [0, 0.53, 0], r: [Math.PI / 2, 0, 0], cast: false });
    // Hoa văn vàng trên ngực + vạt
    for (const [x, y] of [[0.06, 0.34], [-0.05, 0.26], [0.08, 0.16], [-0.07, -0.02], [0.05, -0.1]] as const) mesh(rig.body, G.sphere(0.025, 6, 5), gold, { p: [x, y, y > 0.05 ? 0.2 : 0.18], cast: false });
    rimify(g);
    return g;
  }
  if (cuisine === 'kr') {
    const g = makePerson({ shirt: 0xfff1c2, hair: 0x2a1f1a, skin }, 'none', { hair: 'bun', width: 0.9 });
    const rig = g.userData.rig as Rig;
    // Tay áo sọc màu (saekdong)
    for (const arm of [rig.armL, rig.armR]) for (const [y, c] of [[-0.08, 0xe86a8a], [-0.14, 0x6cb8f6], [-0.2, 0x7ed36f]] as const) mesh(arm, G.torus(0.062, 0.018, 4, 10), c, { p: [0, y, 0], r: [Math.PI / 2, 0, 0], cast: false });
    // Váy chima phồng từ dưới ngực chấm đất (che chân), dải ngực
    mesh(rig.body, G.cone(0.42, 0.72, 16), 0xe8607e, { p: [0, 0.0, 0] });
    mesh(rig.body, G.cyl(0.205, 0.205, 0.06, 16), 0xd94c6c, { p: [0, 0.35, 0] });
    // Nơ goreum đỏ trước ngực
    mesh(rig.body, G.sphere(0.04, 8, 6), 0xc9343a, { p: [0.04, 0.44, 0.19], cast: false });
    for (const [x, r] of [[0.02, 0.15], [0.08, -0.1]] as const) mesh(rig.body, G.box(0.04, 0.22, 0.015), 0xc9343a, { p: [x, 0.32, 0.2], r: [0, 0, r], cast: false });
    // Trâm cài tóc (binyeo)
    mesh(rig.head, G.cyl(0.012, 0.012, 0.34, 5), 0xf2c14e, { p: [0, 0.36, -0.2], r: [0, 0, Math.PI / 2], cast: false });
    for (const leg of [rig.legL, rig.legR]) leg.visible = false;
    rimify(g);
    return g;
  }
  if (cuisine === 'jp') {
    const indigo = 0x3f6fb0;
    const g = makePerson({ shirt: indigo, hair: 0x1f1a17, skin: 0xffe1c7 }, 'none', { hair: 'bun', width: 0.9 });
    const rig = g.userData.rig as Rig;
    // Thân kimono dài tới mắt cá (che chân), hoa anh đào điểm trên vải
    mesh(rig.body, G.cyl(0.215, 0.23, 0.34, 14), indigo, { p: [0, -0.13, 0] });
    for (const [x, y, z] of [[0.1, -0.05, 0.19], [-0.12, -0.18, 0.18], [0.05, -0.24, 0.2], [-0.08, 0.3, 0.19], [0.13, 0.4, 0.15]] as const) mesh(rig.body, G.sphere(0.03, 6, 5), 0xf4b6c8, { p: [x, y, z], s: [1, 1, 0.4], cast: false });
    // Đai obi đỏ + nơ sau lưng
    mesh(rig.body, G.cyl(0.225, 0.225, 0.13, 16), 0xd9433a, { p: [0, 0.16, 0] });
    mesh(rig.body, G.box(0.26, 0.14, 0.08), 0xf2c14e, { p: [0, 0.18, -0.24] });
    mesh(rig.body, G.box(0.12, 0.2, 0.06), 0xd9433a, { p: [0, 0.12, -0.27], cast: false });
    // Cổ áo chéo trắng
    for (const s of [-1, 1]) mesh(rig.body, G.box(0.04, 0.2, 0.02), 0xf6f3ec, { p: [s * 0.035, 0.4, 0.19], r: [0.1, 0, -s * 0.45], cast: false });
    // Tay áo rộng thõng xuống
    for (const arm of [rig.armL, rig.armR]) mesh(arm, G.box(0.13, 0.22, 0.2), indigo, { p: [0, -0.16, 0] });
    // Trâm hoa trên búi tóc
    mesh(rig.head, G.sphere(0.045, 8, 6), 0xf08fb0, { p: [0.12, 0.42, -0.12], cast: false });
    for (const leg of [rig.legL, rig.legR]) leg.visible = false;
    rimify(g);
    return g;
  }
  // Quán ốc vỉa hè: giản dị - áo thun, quần jean, túi bao tử đựng tiền thối
  const g = makePerson({ shirt: 0x4a9bd8, hair: 0x3a2a1e, skin: 0xf2c49b }, 'none', { hair: 'pony' });
  const rig = g.userData.rig as Rig;
  whiteLegs(rig, 0x3a4a6a);
  mesh(rig.body, G.box(0.26, 0.1, 0.08), 0x2a2d35, { p: [0.04, 0.05, 0.2], r: [0, 0, -0.12] });
  mesh(rig.body, G.box(0.44, 0.025, 0.42), 0x2a2d35, { p: [0, 0.07, 0], r: [0, 0, -0.12], cast: false });
  rimify(g);
  return g;
}

/** Bệ menu đứng trước cửa (kiểu quán Nhật): cột gỗ vuông trên đế đá, mặt nghiêng có tấm menu giấy. */
export function makeMenuStand(cuisine: string): THREE.Group {
  const g = group(null);
  const wood = cuisine === 'oc' ? 0x6b4a2f : 0x8a5f3a;
  mesh(g, G.box(0.42, 0.12, 0.42), 0x9a948a, { p: [0, 0.06, 0] }); // đế đá
  mesh(g, G.box(0.14, 0.95, 0.14), wood, { p: [0, 0.6, 0] });
  for (let i = 0; i < 4; i++) mesh(g, G.box(0.02, 0.1, 0.002), 0x3a2a1e, { p: [0, 0.85 - i * 0.12, 0.071], cast: false }); // chữ khắc dọc
  const top = group(g, { p: [0, 1.1, 0.02], r: [-0.55, 0, 0] });
  mesh(top, G.box(0.56, 0.04, 0.42), wood);
  mesh(top, G.box(0.48, 0.012, 0.34), 0xfaf6ea, { p: [0, 0.026, 0] }); // tờ menu
  for (let i = 0; i < 4; i++) mesh(top, G.box(0.3 - (i % 2) * 0.08, 0.004, 0.02), 0x8a7a6a, { p: [-0.02, 0.034, -0.11 + i * 0.07], cast: false });
  return g;
}
