import * as THREE from 'three';
import { clam, halfShell, razorClam, snailShell } from './ingredients';
import { G, group, mesh, seeded, toon, type Place } from './toon';

/** Các model dùng chung giữa nhiều khu: người, cây, con vật, rau củ. Mọi model nhìn về +z, chân ở y = 0. */

// ---------- Người: xem person.ts (dựng người, tóc, dáng, cử động) ----------
export * from './person';

/** Chớp mắt / vẫy đuôi cho con vật: model nào gắn `userData.eyes` / `userData.tail` thì được cử động. */
export function animateCreature(g: THREE.Object3D, t: number, phase: number): void {
  const eyes = g.userData.eyes as THREE.Object3D[] | undefined;
  if (eyes) {
    const blink = (t * 1.1 + phase) % 4.2 < 0.12;
    for (const e of eyes) e.scale.y = blink ? 0.15 : 1;
  }
  const tail = g.userData.tail as THREE.Object3D | undefined;
  if (tail) tail.rotation.z = Math.sin(t * 5 + phase) * 0.4;
}

// ---------- Cây cối, hàng rào ----------

let treeSeed = 1;

/** Màu lá đậm / nhạt hơn để tán có khối sáng tối (vẫn là sắc xanh nên paintSeason đổi màu theo mùa được). */
function shade(hex: number, k: number): number {
  return new THREE.Color(hex).multiplyScalar(k).getHex();
}

/**
 * Cây tán tròn: thân thuôn có rễ loe + chạc cành, tán gồm nhiều cụm lá to nhỏ khác nhau (mỗi cây một dáng),
 * cụm dưới sẫm, cụm đỉnh sáng cho ra khối. userData.sway đánh dấu để khu vực cho đung đưa theo gió.
 */
export function makeTree(parent: THREE.Object3D, o: Place, leaf = 0x5fae57): THREE.Group {
  const rnd = seeded(treeSeed++ * 97 + 3);
  const g = group(parent, o);
  const bark = 0x8a5a3a;
  mesh(g, G.cyl(0.13, 0.2, 1.15, 7), bark, { p: [0, 0.575, 0] });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + rnd();
    mesh(g, G.box(0.09, 0.08, 0.26), bark, { p: [Math.cos(a) * 0.15, 0.04, Math.sin(a) * 0.15], r: [0, -a + Math.PI / 2, 0], cast: false }); // rễ loe
  }
  const fork = rnd() < 0.5 ? -1 : 1;
  mesh(g, G.cyl(0.05, 0.08, 0.5, 6), bark, { p: [fork * 0.16, 1.0, 0], r: [0, 0, -fork * 0.7] });
  const crown = group(g, { p: [0, 1.1, 0] });
  mesh(crown, G.ico(0.72, 1), leaf, { p: [0, 0.58, 0] });
  mesh(crown, G.ico(0.55, 1), shade(leaf, 0.82), { p: [0, 0.18, 0.05] }); // cụm dưới sẫm
  const n = 3 + Math.floor(rnd() * 2);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.8;
    const r = [0.42, 0.48, 0.52][Math.floor(rnd() * 3)];
    mesh(crown, G.ico(r, 1), i % 2 ? leaf : shade(leaf, 0.9), { p: [Math.cos(a) * 0.48, 0.3 + rnd() * 0.25, Math.sin(a) * 0.42] });
  }
  mesh(crown, G.ico(0.34, 1), shade(leaf, 1.15), { p: [0.1, 1.02, 0.12] }); // đỉnh đón nắng
  crown.userData.sway = Math.random() * 6;
  return g;
}

/** Bụi cây: 3–4 cụm lá to nhỏ, khoảng một nửa số bụi có hoa nhỏ (trắng / hồng / vàng) điểm trên mặt. */
export function makeBush(parent: THREE.Object3D, o: Place, leaf = 0x6fbf5f): THREE.Group {
  const rnd = seeded(treeSeed++ * 61 + 11);
  const g = group(parent, o);
  mesh(g, G.ico(0.4, 1), leaf, { p: [0, 0.3, 0] });
  mesh(g, G.ico(0.28, 1), shade(leaf, 0.85), { p: [0.32, 0.2, 0.05] });
  mesh(g, G.ico(0.26, 1), shade(leaf, 1.1), { p: [-0.28, 0.22, 0.1] });
  if (rnd() < 0.5) mesh(g, G.ico(0.22, 1), leaf, { p: [0.05, 0.18, -0.3] });
  if (rnd() < 0.55) {
    const bloom = [0xffffff, 0xf08fb0, 0xf2d24e][Math.floor(rnd() * 3)];
    for (let i = 0; i < 7; i++) {
      const a = rnd() * Math.PI * 2;
      const up = 0.3 + rnd() * 0.9;
      mesh(g, G.sphere(0.045, 6, 5), bloom, { p: [Math.cos(a) * Math.cos(up) * 0.4, 0.3 + Math.sin(up) * 0.4, Math.sin(a) * Math.cos(up) * 0.4], cast: false });
    }
  }
  return g;
}

/** Hàng rào gỗ từ (x1,z1) tới (x2,z2). */
export function makeFence(parent: THREE.Object3D, x1: number, z1: number, x2: number, z2: number, color = 0xc98b4f): void {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const angle = Math.atan2(x2 - x1, z2 - z1);
  const g = group(parent, { p: [(x1 + x2) / 2, 0, (z1 + z2) / 2], r: [0, angle, 0] });
  const posts = Math.max(2, Math.round(len / 0.9) + 1);
  for (let i = 0; i < posts; i++) mesh(g, G.box(0.1, 0.6, 0.1), color, { p: [0, 0.3, -len / 2 + (len * i) / (posts - 1)] });
  for (const y of [0.25, 0.48]) mesh(g, G.box(0.05, 0.07, 1), color, { p: [0, y, 0], s: [1, 1, len] });
}

// ---------- Rau củ trên ruộng ----------

type CropStyle = { shape: 'ball' | 'bush' | 'stalk' | 'root'; leaf: number; fruit?: number };

/** Hình cho từng producer trồng trên ruộng; id lạ dùng kiểu mặc định (bụi xanh). */
const CROPS: Record<string, CropStyle> = {
  cabbage: { shape: 'ball', leaf: 0x9bd65a },
  tomato: { shape: 'bush', leaf: 0x4f9e4a, fruit: 0xe5463c },
  chili: { shape: 'bush', leaf: 0x4f9e4a, fruit: 0xd92b2b },
  potato: { shape: 'bush', leaf: 0x6aa84f, fruit: 0xb98a55 },
  onion: { shape: 'stalk', leaf: 0x7cc35c, fruit: 0xe3b5d6 },
  carrot: { shape: 'root', leaf: 0x58b04f, fruit: 0xf28c28 },
  cucumber: { shape: 'bush', leaf: 0x5fae57, fruit: 0x3f7a35 },
};

/** Giai đoạn lớn của cây: 0 = mầm, 1 = cây non (chưa có quả), 2 = trưởng thành. */
export type CropStage = 0 | 1 | 2;

/** Đổi tỉ lệ lớn (0..1) của lứa đầu sang giai đoạn hiển thị. */
/** Giống này có model cây riêng trong CROPS (không có thì nông trại hiện bụi xanh chung / emoji). */
export function hasCropModel(producerId: string): boolean {
  return producerId in CROPS;
}

export function cropStageOf(frac: number): CropStage {
  return frac < 0.3 ? 0 : frac < 0.7 ? 1 : 2;
}

export function makeCrop(producerId: string, stage: CropStage = 2): THREE.Group {
  const style = CROPS[producerId] ?? { shape: 'bush', leaf: 0x6fbf5f };
  const g = group(null);
  if (stage === 0) {
    // Mầm: thân nhỏ + hai lá mầm xoè hai bên
    mesh(g, G.cyl(0.018, 0.022, 0.14, 5), 0x7cc35c, { p: [0, 0.07, 0] });
    for (const side of [-1, 1]) mesh(g, G.sphere(0.07, 8, 6), style.leaf, { p: [side * 0.07, 0.15, 0], r: [0, 0, side * -0.5], s: [1, 0.35, 0.65] });
    return g;
  }
  if (stage === 1) {
    // Cây non: dáng của loài nhưng nhỏ, chưa có quả/củ
    switch (style.shape) {
      case 'ball':
        for (let i = 0; i < 4; i++) mesh(g, G.sphere(0.11, 8, 6), style.leaf, { p: [Math.cos(i * 1.57) * 0.08, 0.1, Math.sin(i * 1.57) * 0.08], r: [Math.sin(i * 1.57) * 0.6, 0, -Math.cos(i * 1.57) * 0.6], s: [1, 0.45, 1] });
        break;
      case 'stalk':
      case 'root':
        for (const [x, z, tilt] of [[0, 0, 0], [0.05, 0.03, 0.4], [-0.05, -0.02, -0.4]]) mesh(g, G.cone(0.035, 0.32, 6), style.leaf, { p: [x, 0.16, z], r: [0, 0, -tilt] });
        break;
      default:
        mesh(g, G.cyl(0.025, 0.03, 0.2, 6), 0x7a5a3a, { p: [0, 0.1, 0] });
        mesh(g, G.ico(0.18, 1), style.leaf, { p: [0, 0.27, 0] });
    }
    return g;
  }
  switch (style.shape) {
    case 'ball':
      mesh(g, G.ico(0.3, 1), style.leaf, { p: [0, 0.22, 0], s: [1, 0.8, 1] });
      mesh(g, G.ico(0.18, 1), 0xc9ec8f, { p: [0, 0.34, 0] });
      break;
    case 'stalk':
      mesh(g, G.sphere(0.13, 10, 8), style.fruit!, { p: [0, 0.1, 0] });
      for (const [x, z, tilt] of [[0, 0, 0], [0.06, 0.03, 0.3], [-0.06, -0.02, -0.3]]) mesh(g, G.cone(0.04, 0.5, 6), style.leaf, { p: [x, 0.42, z], r: [0, 0, -tilt] });
      break;
    case 'root':
      mesh(g, G.cone(0.1, 0.22, 8), style.fruit!, { p: [0, 0.08, 0], r: [Math.PI, 0, 0] });
      for (const [x, z, tilt] of [[0, 0, 0], [0.08, 0.04, 0.5], [-0.08, -0.03, -0.5], [0.02, -0.08, 0.2]]) mesh(g, G.cone(0.07, 0.4, 6), style.leaf, { p: [x, 0.36, z], r: [0, 0, -tilt] });
      break;
    default:
      mesh(g, G.cyl(0.03, 0.04, 0.3, 6), 0x7a5a3a, { p: [0, 0.15, 0] });
      mesh(g, G.ico(0.26, 1), style.leaf, { p: [0, 0.4, 0] });
      if (style.fruit) {
        for (const [x, y, z] of [[0.2, 0.42, 0.12], [-0.18, 0.34, 0.14], [0.02, 0.56, 0.18], [-0.05, 0.3, -0.22]]) mesh(g, G.sphere(0.075, 8, 6), style.fruit, { p: [x, y, z] });
      }
  }
  return g;
}

// ---------- Con vật ----------

function makeChicken(body: number, size = 1): THREE.Group {
  const g = group(null, { s: size });
  mesh(g, G.sphere(0.22), body, { p: [0, 0.3, 0], s: [1, 0.9, 1.2] });
  mesh(g, G.sphere(0.13), body, { p: [0, 0.52, 0.2] });
  mesh(g, G.cone(0.05, 0.12, 6), 0xf2a23a, { p: [0, 0.5, 0.36], r: [Math.PI / 2, 0, 0] });
  mesh(g, G.sphere(0.06, 8, 6), 0xe2463c, { p: [0, 0.66, 0.2], s: [0.6, 1, 1.2] });
  mesh(g, G.cone(0.12, 0.25, 6), body, { p: [0, 0.42, -0.28], r: [-0.9, 0, 0] });
  g.userData.eyes = [];
  for (const side of [-1, 1]) {
    mesh(g, G.cyl(0.02, 0.02, 0.14, 5), 0xf2a23a, { p: [side * 0.08, 0.07, 0] });
    g.userData.eyes.push(mesh(g, G.sphere(0.03, 8, 6), 0x2a1f1a, { p: [side * 0.085, 0.56, 0.28], cast: false }));
    mesh(g, G.sphere(0.025, 6, 5), 0xffb3b3, { p: [side * 0.1, 0.5, 0.27], cast: false }); // má hồng
  }
  return g;
}

function makeCow(base: number, patch: number): THREE.Group {
  const g = group(null);
  mesh(g, G.sphere(0.42), base, { p: [0, 0.68, 0], s: [0.85, 0.8, 1.35] });
  mesh(g, G.sphere(0.2), patch, { p: [0.22, 0.82, -0.15], s: [0.7, 0.7, 1.1] });
  mesh(g, G.sphere(0.17), patch, { p: [-0.25, 0.72, 0.2], s: [0.6, 0.8, 1] });
  mesh(g, G.sphere(0.24), base, { p: [0, 0.95, 0.62] });
  mesh(g, G.sphere(0.15), 0xf7b9b0, { p: [0, 0.87, 0.8], s: [1.1, 0.8, 0.8] });
  for (const side of [-1, 1]) {
    mesh(g, G.cone(0.05, 0.16, 6), 0xf3e9d2, { p: [side * 0.15, 1.2, 0.58], r: [0, 0, -side * 0.5] });
    mesh(g, G.sphere(0.08, 8, 6), patch, { p: [side * 0.27, 1.02, 0.56], s: [1.3, 0.7, 0.5] });
    (g.userData.eyes ??= []).push(mesh(g, G.sphere(0.04, 8, 6), 0x2a1f1a, { p: [side * 0.12, 1.02, 0.8], cast: false }));
    for (const z of [-0.33, 0.33]) mesh(g, G.cyl(0.07, 0.06, 0.42, 7), base, { p: [side * 0.2, 0.21, z] });
  }
  const tail = group(g, { p: [0, 0.8, -0.55] });
  mesh(tail, G.cyl(0.02, 0.02, 0.4, 5), patch, { p: [0, -0.18, -0.05], r: [0.3, 0, 0] });
  mesh(tail, G.sphere(0.05, 6, 5), patch, { p: [0, -0.38, -0.1] });
  g.userData.tail = tail;
  return g;
}

function makePig(): THREE.Group {
  const pink = 0xf6a6b6;
  const g = group(null);
  mesh(g, G.sphere(0.34), pink, { p: [0, 0.42, 0], s: [0.95, 0.85, 1.25] });
  mesh(g, G.sphere(0.22), pink, { p: [0, 0.52, 0.42] });
  mesh(g, G.cyl(0.09, 0.09, 0.08, 10), 0xe88a9d, { p: [0, 0.5, 0.63], r: [Math.PI / 2, 0, 0] });
  g.userData.tail = mesh(g, G.torus(0.06, 0.02, 6, 10), 0xe88a9d, { p: [0, 0.5, -0.45] });
  for (const side of [-1, 1]) {
    mesh(g, G.cone(0.07, 0.12, 5), 0xe88a9d, { p: [side * 0.13, 0.72, 0.4], r: [0.3, 0, -side * 0.4] });
    (g.userData.eyes ??= []).push(mesh(g, G.sphere(0.035, 8, 6), 0x2a1f1a, { p: [side * 0.1, 0.6, 0.58], cast: false }));
    for (const z of [-0.22, 0.22]) mesh(g, G.cyl(0.06, 0.05, 0.2, 7), pink, { p: [side * 0.16, 0.1, z] });
  }
  return g;
}

function makeFish(color: number): THREE.Group {
  const g = group(null);
  mesh(g, G.sphere(0.16), color, { s: [0.6, 0.9, 1.5] });
  mesh(g, G.cone(0.12, 0.2, 4), color, { p: [0, 0, -0.3], r: [Math.PI / 2, 0, 0], s: [0.4, 1, 1] });
  g.userData.eyes = [-1, 1].map((side) => mesh(g, G.sphere(0.03, 6, 5), 0x2a1f1a, { p: [side * 0.08, 0.04, 0.14], cast: false }));
  return g;
}

/** Model + số con cho từng producer nuôi trong chuồng/ao. Id lạ trả null (khu nông trại sẽ hiện emoji thay thế). */
const ANIMALS: Record<string, { count: number; make: () => THREE.Group }> = {
  hen: { count: 3, make: () => makeChicken(0xffffff) },
  broiler: { count: 4, make: () => makeChicken(0xf7d354, 0.75) },
  pig: { count: 2, make: makePig },
  dairy_cow: { count: 1, make: () => makeCow(0xffffff, 0x3a3a3a) },
  cattle: { count: 1, make: () => makeCow(0xb5733c, 0x8a5226) },
  fish_fry: { count: 3, make: () => makeFish(0xf2913d) },
  shrimp_fry: { count: 4, make: () => makeFish(0xf4978e) },
  salmon_fry: { count: 3, make: () => makeFish(0xf28c5a) },
  // Ốc / sò / nghêu / hàu giống: dùng chung vỏ với nguyên liệu, phóng to cho thấy rõ trong ao
  oc_huong_fry: { count: 4, make: () => shellfish((g) => snailShell(g, 0xf3dcb4, 0xc98a4f, 1, 1.3)) },
  oc_mong_tay_fry: { count: 4, make: () => shellfish((g) => razorClam(g)) },
  so_diep_fry: { count: 4, make: () => shellfish((g) => halfShell(g, 'scallop')) },
  ngheu_fry: { count: 4, make: () => shellfish((g) => clam(g)) },
  hau_fry: { count: 4, make: () => shellfish((g) => halfShell(g, 'oyster')) },
  oc_bu_fry: { count: 4, make: () => shellfish((g) => snailShell(g, 0x5a5a3a, 0x3b3a2a, 1.2, 0.8)) },
};

/** Con giống có vỏ trong ao: vỏ phóng to 2.2 lần. */
function shellfish(build: (g: THREE.Group) => unknown): THREE.Group {
  const g = group(null);
  build(group(g, { s: 2.2 }));
  g.userData.shell = true; // ao cho bò chậm, không nhảy như cá
  return g;
}

export function makeAnimals(producerId: string): THREE.Group[] | null {
  const def = ANIMALS[producerId];
  return def ? Array.from({ length: def.count }, def.make) : null;
}

// ---------- Món ăn trên đĩa ----------
// Kích thước theo đĩa trong quán: bán kính đĩa 0.2, món nằm gọn trong bán kính ~0.16, cao ≤ 0.16. Gốc ở mặt đĩa.

const RICE = 0xfbf6ea;
const EGG_WHITE = 0xffffff;
const YOLK = 0xffc93c;

function friedEgg(g: THREE.Group, x: number, y: number, z: number, s = 1): void {
  mesh(g, G.sphere(0.08, 12, 6), EGG_WHITE, { p: [x, y, z], s: [s, 0.18 * s, s * 0.9], cast: false });
  mesh(g, G.sphere(0.035, 10, 8), YOLK, { p: [x + 0.01, y + 0.015, z], s: [1, 0.7, 1], cast: false });
}

const glassy = (c: number, o = 0.7) => toon(c, { transparent: true, opacity: o });

/** Xiên với từng miếng tuỳ dạng: 'd' = khoanh tròn nằm dọc que, 'b' = cục tròn, 'x' = khối hộp. [màu, dài, bán kính / cao, dạng] */
function kushi2(g: THREE.Group, z: number, parts: Array<[number, number, number, 'd' | 'b' | 'x']>, y = 0.034): void {
  mesh(g, G.cyl(0.004, 0.004, 0.32, 5), 0xd9b56a, { p: [0.03, y, z], r: [0, 0, Math.PI / 2], cast: false });
  const total = parts.reduce((a, p) => a + p[1], 0);
  let x = -total / 2;
  for (const [c, len, r, k] of parts) {
    const px = x + len / 2;
    if (k === 'd') mesh(g, G.cyl(r, r, len, 12), c, { p: [px, y, z], r: [0, 0, Math.PI / 2] });
    else if (k === 'b') mesh(g, G.ico(r, 1), c, { p: [px, y, z], s: [len / (r * 2), 1, 1], r: [px * 30, 0, 0] });
    else mesh(g, G.box(len, r * 2, r * 2), c, { p: [px, y, z] });
    x += len;
  }
}

/** Mì xào rối: nhiều vòng sợi mì nghiêng ngả quanh tâm (ochre / nâu), cao dần ở giữa. */
function noodlePile(g: THREE.Group, x: number, z: number, color: number, r = 0.1): void {
  for (let i = 0; i < 12; i++) {
    const rr = r * (0.35 + ((i * 37) % 10) / 14);
    mesh(g, G.torus(rr, 0.0085, 4, 16), i % 3 ? color : 0xd49a3a, { p: [x + Math.cos(i * 2.1) * r * 0.2, 0.034 + (i % 5) * 0.011, z + Math.sin(i * 1.7) * r * 0.2], r: [Math.PI / 2 + Math.sin(i) * 0.25, Math.cos(i * 1.3) * 0.25, i], cast: false });
  }
}

/** Bánh okonomiyaki tròn dẹt: nền bánh, sốt nâu, mayo kẻ chéo, rong biển bột, ụ cá bào bay giữa, gừng đỏ bên cạnh. */
function okonomi(g: THREE.Group, x = 0, z = 0, r = 0.14, base = 0xd49a4a): void {
  mesh(g, G.cyl(r, r, 0.04, 18), base, { p: [x, 0.02, z] });
  mesh(g, G.cyl(r * 0.95, r * 0.95, 0.006, 18), 0x6a3418, { p: [x, 0.042, z], cast: false }); // sốt
  for (let i = -3; i <= 3; i++) mesh(g, G.box(0.008, 0.004, r * 1.7 * (1 - Math.abs(i) * 0.11)), 0xfff6e0, { p: [x + i * 0.032, 0.047, z], r: [0, 0.7, 0], cast: false }); // mayo kẻ chéo
  for (let k = 0; k < 14; k++) mesh(g, G.sphere(0.0075, 4, 4), 0x3f8f3a, { p: [x + Math.cos(k * 2.4) * r * 0.75, 0.05, z + Math.sin(k * 2.4) * r * 0.75], cast: false }); // aonori
  for (let k = 0; k < 9; k++) mesh(g, G.box(0.032, 0.003, 0.014), 0xe8b890, { p: [x + Math.cos(k * 1.9) * 0.025, 0.054 + k * 0.004, z + Math.sin(k * 1.9) * 0.025], r: [k * 0.3, k, k * 0.2], cast: false }); // cá bào
  mesh(g, G.ico(0.018, 0), 0xe5463c, { p: [x + r + 0.02, 0.012, z + 0.03], s: [1.3, 0.7, 1], cast: false }); // gừng đỏ
}

/** Thuyền giấy đựng 6 viên takoyaki: sốt nâu, mayo vắt ngang, rong biển sợi + cá bào ở giữa. */
function takoBoat(g: THREE.Group, sauce = 0x5a2f1a): void {
  mesh(g, G.box(0.25, 0.015, 0.15), 0xd9b56a, { p: [0, 0.008, 0] });
  for (let i = 0; i < 6; i++) {
    const x = -0.075 + (i % 3) * 0.075;
    const z = i < 3 ? -0.034 : 0.034;
    mesh(g, G.sphere(0.034, 12, 10), 0xc98330, { p: [x, 0.044, z] });
    mesh(g, G.sphere(0.028, 8, 6), sauce, { p: [x, 0.066, z], s: [1, 0.35, 1], cast: false }); // sốt
    mesh(g, G.box(0.075, 0.004, 0.007), 0xfff6e0, { p: [x, 0.076, z], r: [0, 0.6 + i * 0.2, 0], cast: false }); // mayo
  }
  for (let k = 0; k < 10; k++) mesh(g, G.box(0.004, 0.002, 0.034), 0x1f2a1f, { p: [Math.cos(k) * 0.015, 0.088 + (k % 3) * 0.003, Math.sin(k * 1.7) * 0.012], r: [0, k * 0.7, 0], cast: false }); // rong biển sợi
  for (let k = 0; k < 6; k++) mesh(g, G.box(0.03, 0.003, 0.014), 0xe8b890, { p: [Math.cos(k * 2) * 0.04, 0.084 + k * 0.002, Math.sin(k * 2) * 0.02], r: [k * 0.3, k, 0.2], cast: false }); // cá bào
}

/** Rải hành lá (khúc xanh) và hành phi (mảnh nâu) quanh tâm (cx,cz) bán kính r ở độ cao y. */
function chiveScatter(g: THREE.Group, cx: number, cz: number, r: number, y: number, n = 22, shallot = 8): void {
  for (let k = 0; k < n; k++) {
    const a = k * 2.4;
    const d = r * (0.25 + ((k * 37) % 10) / 13);
    mesh(g, G.box(0.032, 0.004, 0.007), k % 3 ? 0x3f9e3a : 0x6cbf4a, { p: [cx + Math.cos(a) * d, y + (k % 3) * 0.003, cz + Math.sin(a) * d], r: [0, k * 1.3, 0.1], cast: false });
  }
  for (let k = 0; k < shallot; k++) mesh(g, G.box(0.016, 0.003, 0.01), k % 2 ? 0xb8742a : 0xd9a050, { p: [cx + Math.cos(k * 3.1) * r * 0.5, y + 0.008 + (k % 3) * 0.002, cz + Math.sin(k * 3.1) * r * 0.45], r: [0.3, k, 0.2], cast: false });
}

/** Lát thịt chashu cuộn: đĩa dày be hồng, viền nâu cháy, vân xoắn nâu ở giữa; nghiêng nhẹ. */
function chashu(g: THREE.Group, x: number, y: number, z: number, ry: number, r = 0.05, edge = 0xb8743a): void {
  const c = group(g, { p: [x, y, z], r: [0.12, ry, 0.08] });
  mesh(c, G.cyl(r, r, 0.016, 16), 0xe6bf9a);
  mesh(c, G.torus(r, 0.006, 4, 18), edge, { p: [0, 0.004, 0], r: [Math.PI / 2, 0, 0], cast: false });
  mesh(c, G.torus(r * 0.55, 0.005, 4, 12, Math.PI * 1.5), 0xa8744a, { p: [0.004, 0.009, 0], r: [Math.PI / 2, 0, 0.5], cast: false });
  mesh(c, G.cyl(r * 0.32, r * 0.32, 0.004, 8), 0xd29a72, { p: [0, 0.009, 0], cast: false });
}

/** Nửa quả trứng ngâm tương: lòng trắng nâu nhạt, lòng đỏ cam đậm, mặt cắt hướng lên. */
function ajitama(g: THREE.Group, x: number, y: number, z: number, ry: number): void {
  const e = group(g, { p: [x, y, z], r: [0, ry, 0] });
  mesh(e, G.sphere(0.036, 10, 8), 0xe8cf9a, { s: [1.1, 0.75, 1.35] });
  mesh(e, G.sphere(0.026, 10, 8), 0xfaf0d6, { p: [0, 0.012, 0], s: [1.1, 0.4, 1.3], cast: false });
  mesh(e, G.sphere(0.017, 8, 6), 0xf08a1c, { p: [0, 0.02, 0], s: [1, 0.55, 1], cast: false });
}

/** Vỏ sò điệp hình quạt có gân (be / nâu), tai vỏ ở sau; trả về nhóm để rải nhân lên trên. */
function fanShell(g: THREE.Group, x: number, z: number, ry: number, sc = 1, color = 0xdcc29a, rib = 0xb89a6a): THREE.Group {
  const sh = group(g, { p: [x, 0.012, z], r: [0, ry, 0], s: sc });
  mesh(sh, G.sphere(0.075, 12, 6), color, { s: [1, 0.3, 0.95] });
  for (let i = -3; i <= 3; i++) mesh(sh, G.box(0.005, 0.01, 0.12), rib, { p: [i * 0.019, 0.006, 0.005], r: [0, i * 0.2, 0], cast: false });
  mesh(sh, G.box(0.05, 0.02, 0.025), rib, { p: [0, 0.004, -0.07] });
  return sh;
}

/** Hoành thánh nhăn: thân tròn trắng ngà + vài nếp vải nhô lên, dùng ở bản nước và bản khô. */
function wonton2(g: THREE.Group, x: number, y: number, z: number, r: number, color = 0xf4ece0): void {
  const w = group(g, { p: [x, y, z], r: [0, r, 0] });
  mesh(w, G.sphere(0.032, 10, 8), color, { s: [1.25, 0.8, 1] });
  mesh(w, G.sphere(0.018, 6, 5), color, { p: [-0.012, 0.018, 0.006], s: [1.3, 0.9, 0.8], cast: false });
  mesh(w, G.sphere(0.016, 6, 5), color, { p: [0.014, 0.016, -0.008], s: [1.3, 0.9, 0.8], cast: false });
  mesh(w, G.cone(0.014, 0.026, 4), color, { p: [0.034, 0.004, 0], r: [0, 0, -Math.PI / 2], s: [1, 1, 0.45], cast: false });
}

/** Ổ bánh mì dài mở hé nắp: vỏ giòn vàng, ruột trắng, nhân chả/ruốc/dưa leo/hành/ớt (kind 0) hoặc thịt nướng xiên sốt đỏ (kind 1). */
function baguette(g: THREE.Group, x: number, z: number, ry: number, kind: 0 | 1): void {
  const b = group(g, { p: [x, 0.0, z], r: [0, ry, 0] });
  mesh(b, G.capsule(0.04, 0.2), 0xe2a24e, { p: [0, 0.024, 0], r: [0, 0, Math.PI / 2], s: [1, 0.55, 1.05] }); // đáy bánh
  mesh(b, G.box(0.19, 0.004, 0.056), 0xf8eed8, { p: [0, 0.04, 0], cast: false }); // ruột
  mesh(b, G.capsule(0.042, 0.2), 0xd68c34, { p: [0, 0.068, -0.026], r: [0.45, 0, Math.PI / 2], s: [1, 0.5, 1.05] }); // nắp
  mesh(b, G.capsule(0.03, 0.17), 0xeab668, { p: [0, 0.076, -0.03], r: [0.45, 0, Math.PI / 2], s: [1, 0.3, 1], cast: false }); // lớp bóng nắp
  if (kind === 0) {
    for (let i = 0; i < 3; i++) mesh(b, G.cyl(0.02, 0.02, 0.006, 10), 0xd8806a, { p: [-0.05 + i * 0.045, 0.048, 0.006], r: [0.3, 0, 0.2] }); // chả
    mesh(b, G.box(0.16, 0.007, 0.012), 0xb8d880, { p: [0, 0.056, 0.012], cast: false }); // dưa leo
    for (const zz of [-0.012, 0.0]) mesh(b, G.box(0.15, 0.004, 0.005), 0x3f9e3a, { p: [0.0, 0.054, zz], r: [0, zz * 4, 0], cast: false }); // hành
    mesh(b, G.box(0.12, 0.004, 0.008), 0xf08a2a, { p: [0.01, 0.052, 0.022], cast: false }); // đồ chua
    for (const [cx, c] of [[-0.03, 0x4faa3e], [0.05, 0xe5322a]] as const) mesh(b, G.torus(0.009, 0.003, 4, 8), c, { p: [cx, 0.06, 0.004], r: [Math.PI / 2, 0, 0], cast: false }); // ớt
    for (let k = 0; k < 6; k++) mesh(b, G.box(0.014, 0.003, 0.006), 0xe8b050, { p: [-0.07 + k * 0.028, 0.056, -0.02], r: [0, k, 0], cast: false }); // ruốc
    mesh(b, G.ico(0.012, 0), 0x3f8f3a, { p: [0.07, 0.06, 0.0], s: [1.3, 0.6, 1], cast: false }); // ngò
  } else {
    for (let i = 0; i < 5; i++) mesh(b, G.box(0.034, 0.024, 0.036), i % 2 ? 0x6a3418 : 0x7a4222, { p: [-0.07 + i * 0.036, 0.05, 0.002 + (i % 2) * 0.006], r: [0.1 * i, i, 0.1] }); // thịt nướng
    mesh(b, G.box(0.14, 0.004, 0.012), 0xe8501a, { p: [0.0, 0.066, 0.004], r: [0, 0.1, 0], cast: false }); // sốt ớt
    for (let k = 0; k < 6; k++) mesh(b, G.ico(0.01, 0), 0x3f8f3a, { p: [-0.07 + k * 0.028, 0.058, 0.026], s: [1.2, 0.5, 1], cast: false }); // rau thơm
    mesh(b, G.cyl(0.003, 0.003, 0.12, 5), 0xe0c288, { p: [-0.14, 0.048, 0.0], r: [0, 0, Math.PI / 2 - 0.1], cast: false }); // que xiên
  }
}

/** Model món theo recipeId; id chưa có trả null → quán hiện emoji của món như cũ. */
const DISHES: Record<string, (g: THREE.Group) => void> = {
  egg_rice: (g) => {
    // Đĩa đen lót lá chuối: cơm chiên nâu vàng đắp cao, trứng ốp la trên đỉnh có hành phi, tôm, dưa leo + cà chua lát, bánh phồng tôm, 2 xiên thịt nướng
    mesh(g, G.cyl(0.19, 0.17, 0.014, 22), 0x1f1d1b, { p: [0, 0.007, 0] });
    mesh(g, G.cyl(0.17, 0.17, 0.004, 22), 0x3f8a3a, { p: [0, 0.016, 0], cast: false }); // lá chuối
    mesh(g, G.sphere(0.11, 16, 10), 0xc8883a, { p: [-0.015, 0.025, 0], s: [1.15, 0.8, 1] }); // cơm
    for (let k = 0; k < 26; k++) mesh(g, G.sphere(0.0045, 3, 3), k % 3 ? 0xa86a28 : 0xe8c060, { p: [-0.015 + Math.cos(k * 2.4) * 0.09 * ((k % 5) / 5 + 0.3), 0.05 + Math.sin(k * 1.1) * 0.02 + 0.02, Math.sin(k * 2.4) * 0.09 * ((k % 5) / 5 + 0.3)], cast: false });
    friedEgg(g, -0.01, 0.1, 0.0, 0.7);
    for (let k = 0; k < 6; k++) mesh(g, G.cyl(0.003, 0.003, 0.012, 4), 0x4faa3e, { p: [-0.03 + k * 0.01, 0.112, -0.01 + (k % 2) * 0.02], r: [Math.PI / 2, k, 0], cast: false });
    mesh(g, G.capsule(0.012, 0.03), 0xf08c64, { p: [0.03, 0.065, 0.09], r: [0, 0, 1.2] }); // tôm
    for (const [x, z] of [[-0.12, 0.08], [-0.1, 0.12]]) mesh(g, G.cyl(0.026, 0.026, 0.008, 12), 0xbfdc8a, { p: [x, 0.022, z], r: [0.3, 0, 0] }); // dưa leo
    mesh(g, G.cyl(0.03, 0.03, 0.01, 12), 0xe5463c, { p: [-0.13, 0.022, 0.0], r: [0.2, 0, 0] }); // cà chua
    mesh(g, G.ico(0.045, 0), 0xf0e0b8, { p: [-0.02, 0.05, -0.11], s: [1.3, 0.3, 1], r: [0, 0.4, 0.3] }); // bánh phồng
    for (const dz of [0, 0.02]) {
      mesh(g, G.cyl(0.003, 0.003, 0.14, 5), 0xe0c288, { p: [0.12, 0.04 + dz * 0.5, -0.03 + dz], r: [0, 0.5, Math.PI / 2 - 0.2] }); // que xiên
      for (let i = 0; i < 3; i++) mesh(g, G.box(0.022, 0.02, 0.018), 0x8a4a22, { p: [0.1 + i * 0.022, 0.032 + dz * 0.5 + i * 0.004, -0.03 + dz + i * 0.01] });
    }
  },
  stir_cabbage: (g) => {
    // Đĩa gốm oval kem: bó cải xào: lá xanh đậm phía trên, thân xanh non xếp song song bên dưới, sốt nâu bóng đọng quanh, tỏi băm vàng rắc; đũa đen bên trái
    mesh(g, G.cyl(0.19, 0.17, 0.014, 22), 0xe6dfcc, { p: [0, 0.007, 0], s: [1.05, 1, 0.9] });
    mesh(g, G.cyl(0.165, 0.165, 0.004, 22), 0x8a4a1c, { p: [0.02, 0.015, 0], s: [1.05, 1, 0.85], cast: false }); // nước sốt
    for (let i = 0; i < 7; i++) mesh(g, G.capsule(0.0105, 0.15), i % 2 ? 0x8fcc50 : 0x7ac040, { p: [0.04, 0.03, -0.06 + i * 0.022], r: [0, 0.1, Math.PI / 2] }); // thân cải
    for (let i = 0; i < 5; i++) mesh(g, G.ico(0.045, 1), i % 2 ? 0x1f5a22 : 0x2a6a2a, { p: [-0.04 + (i % 2) * 0.02, 0.04 + (i % 3) * 0.008, -0.1 + i * 0.03], s: [1.6, 0.4, 0.7], r: [0, 0.1 * i, 0.1], cast: false }); // lá
    for (let k = 0; k < 12; k++) mesh(g, G.box(0.01, 0.004, 0.008), 0xc88a3a, { p: [-0.05 + k * 0.014, 0.05 + (k % 3) * 0.004, -0.08 + Math.sin(k * 1.7) * 0.07], r: [0, k, 0], cast: false }); // tỏi băm
    for (const dz of [0, 0.012]) mesh(g, G.cyl(0.003, 0.003, 0.22, 5), 0x1e1c1c, { p: [-0.19 + dz * 4, 0.03, 0.0], r: [Math.PI / 2, 0, 0.1] }); // đũa
  },
  tomato_soup: (g) => {
    // Tô trắng viền vàng: canh cam đỏ có tơ trứng trắng vàng, miếng cà chua đỏ, lá hành xanh rắc
    mesh(g, G.cyl(0.16, 0.1, 0.09, 22), 0xfdfbf4, { p: [0, 0.045, 0] });
    mesh(g, G.torus(0.16, 0.008, 5, 22), 0xf2c418, { p: [0, 0.09, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.148, 0.148, 0.006, 22), 0xf27a38, { p: [0, 0.088, 0], cast: false });
    for (let k = 0; k < 14; k++) mesh(g, G.box(0.03, 0.003, 0.012), k % 2 ? 0xfff1c8 : 0xfbe08a, { p: [Math.cos(k * 2.3) * (0.03 + (k % 4) * 0.025), 0.093, Math.sin(k * 2.3) * (0.03 + (k % 4) * 0.025)], r: [0, k * 1.1, 0], cast: false }); // tơ trứng
    for (let k = 0; k < 6; k++) mesh(g, G.box(0.026, 0.004, 0.02), 0xe0402a, { p: [Math.cos(k * 1.9 + 1) * 0.08, 0.094, Math.sin(k * 1.9 + 1) * 0.08], r: [0, k, 0], cast: false }); // cà chua
    for (let k = 0; k < 9; k++) mesh(g, G.box(0.022, 0.003, 0.009), 0x3f9e3a, { p: [Math.cos(k * 2.7) * 0.08, 0.098, Math.sin(k * 2.7) * 0.08], r: [0, k * 1.4, 0.2], cast: false }); // lá hành
  },
  chicken_rice: (g) => {
    // Đĩa gốm đen viền gợn: xà lách xoăn + 3 lát cà chua bên trái, cơm chiên vàng, đùi gà góc tư sốt đỏ cam rắc tỏi phi + ngò
    mesh(g, G.box(0.38, 0.012, 0.3), 0x2e2b2a, { p: [0, 0.006, 0], r: [0, 0.12, 0] });
    mesh(g, G.box(0.34, 0.006, 0.26), 0x3a3735, { p: [0, 0.015, 0], r: [0, 0.12, 0], cast: false });
    for (let k = 0; k < 6; k++) mesh(g, G.ico(0.04, 1), k % 2 ? 0x5fae3a : 0x7cc35c, { p: [-0.13 + (k % 2) * 0.03, 0.03 + (k % 3) * 0.008, -0.1 + k * 0.045], s: [1.2, 0.55, 1], r: [k, k, 0] }); // xà lách
    for (let i = 0; i < 3; i++) {
      mesh(g, G.cyl(0.036, 0.036, 0.008, 14), 0xe5463c, { p: [-0.1 + (i % 2) * 0.02, 0.05 + i * 0.01, -0.07 + i * 0.06], r: [0.35, 0, 0] }); // cà chua
      mesh(g, G.cyl(0.026, 0.026, 0.002, 12), 0xf08a6a, { p: [-0.1 + (i % 2) * 0.02, 0.055 + i * 0.01, -0.067 + i * 0.06], r: [0.35, 0, 0], cast: false });
    }
    mesh(g, G.cyl(0.14, 0.14, 0.02, 20), 0xe6b85a, { p: [0.03, 0.03, 0] }); // cơm
    for (let k = 0; k < 24; k++) mesh(g, G.cyl(0.003, 0.003, 0.012, 4), k % 3 ? 0xf2d27a : 0xc8943a, { p: [0.03 + Math.cos(k * 2.4) * (0.04 + (k % 4) * 0.025), 0.044, Math.sin(k * 2.4) * (0.04 + (k % 4) * 0.025)], r: [k, k, 0], cast: false });
    const c = group(g, { p: [0.03, 0.05, -0.01], r: [0, 0.15, 0] });
    mesh(c, G.sphere(0.065, 14, 10), 0xd0541c, { p: [-0.025, 0.035, 0], s: [1.3, 0.85, 1] }); // đùi
    mesh(c, G.capsule(0.03, 0.09), 0xc84818, { p: [0.065, 0.02, 0.01], r: [0, 0, Math.PI / 2 + 0.3] }); // cẳng
    mesh(c, G.cyl(0.018, 0.022, 0.02, 8), 0x9a3a12, { p: [0.12, -0.006, 0.02], r: [0, 0, Math.PI / 2 + 0.3] }); // đầu xương
    for (let k = 0; k < 22; k++) mesh(c, G.box(0.011, 0.004, 0.008), 0xf2d49a, { p: [-0.07 + k * 0.0075, 0.08 - Math.abs(k - 8) * 0.0015 + (k % 3) * 0.004, Math.sin(k * 2.1) * 0.035], r: [0, k, 0], cast: false }); // tỏi phi
    mesh(c, G.ico(0.016, 0), 0x2f7a32, { p: [-0.01, 0.095, 0.0], s: [1.4, 0.6, 1], cast: false }); // ngò
  },
  braised_pork: (g) => {
    // Tô gốm kem viền xanh trên đế gỗ: nước kho nâu caramel, 2 trứng nâu bóng, 3 miếng thịt ba chỉ da cam + mỡ kem, ớt thái sợi trên
    mesh(g, G.cyl(0.19, 0.19, 0.012, 20), 0x9a6a3a, { p: [0, 0.006, 0] });
    mesh(g, G.cyl(0.165, 0.11, 0.09, 22), 0xf2eadb, { p: [0, 0.057, 0] });
    mesh(g, G.torus(0.165, 0.009, 5, 22), 0x3a5aa8, { p: [0, 0.102, 0], r: [Math.PI / 2, 0, 0], cast: false });
    for (let k = 0; k < 6; k++) mesh(g, G.box(0.04, 0.012, 0.005), 0x3a5aa8, { p: [Math.cos(k * 1.05) * 0.14, 0.075, Math.sin(k * 1.05) * 0.14], r: [0, -k * 1.05 + Math.PI / 2, 0], cast: false });
    mesh(g, G.cyl(0.15, 0.15, 0.006, 22), 0x6a3a14, { p: [0, 0.101, 0], cast: false }); // nước kho
    for (const [x, z] of [[-0.075, -0.015], [-0.065, 0.07]]) mesh(g, G.sphere(0.04, 12, 9), 0xdba868, { p: [x, 0.112, z], s: [1, 0.9, 1.15] }); // trứng
    for (const [x, z, r, c] of [[0.045, -0.06, 0.2, 0xb0481a], [0.08, 0.03, 0.9, 0x8e4a22], [-0.01, 0.075, -0.3, 0xb0481a]] as const) {
      mesh(g, G.box(0.07, 0.04, 0.05), c, { p: [x, 0.118, z], r: [0, r, 0.05] }); // thịt
      mesh(g, G.box(0.07, 0.012, 0.05), 0xf4d9a4, { p: [x, 0.14, z], r: [0, r, 0.05], cast: false }); // mỡ
    }
    mesh(g, G.cyl(0.016, 0.016, 0.026, 8), 0xe8601c, { p: [0.09, 0.118, 0.07], r: [0.4, 0.3, 0.3] }); // cà rốt
    for (let k = 0; k < 6; k++) mesh(g, G.torus(0.012 + (k % 2) * 0.006, 0.0022, 4, 10), k % 3 ? 0xe5322a : 0x62b84a, { p: [0.0 + k * 0.002, 0.152 + k * 0.001, 0.0 + k * 0.002], r: [Math.PI / 2 + k * 0.12, k * 0.2, k], cast: false }); // ớt sợi
  },
  flan: (g) => {
    // Đĩa trắng: bánh flan úp nâu caramel bóng, nước caramel cam chảy loang quanh đáy; muỗng inox bên cạnh
    mesh(g, G.cyl(0.19, 0.17, 0.012, 24), 0xf6f2ea, { p: [0, 0.006, 0] });
    mesh(g, G.cyl(0.15, 0.15, 0.004, 24), 0xd8761a, { p: [0.0, 0.014, 0], s: [1, 1, 0.9], cast: false }); // nước caramel
    mesh(g, G.cyl(0.065, 0.082, 0.07, 22), 0xf3df9a, { p: [0, 0.05, 0] }); // thân bánh
    mesh(g, G.cyl(0.066, 0.066, 0.006, 22), 0xb4521a, { p: [0, 0.087, 0], cast: false }); // mặt caramel
    mesh(g, G.cyl(0.058, 0.058, 0.004, 22), 0xc8651e, { p: [0, 0.091, 0], cast: false });
    for (let k = 0; k < 7; k++) mesh(g, G.sphere(0.006, 4, 3), 0xd49a52, { p: [Math.cos(k * 0.9) * 0.07, 0.05 + (k % 3) * 0.01, Math.sin(k * 0.9) * 0.07], cast: false }); // đốm vani
    mesh(g, G.cyl(0.02, 0.02, 0.004, 10), 0xc8cdd2, { p: [-0.17, 0.016, 0.1], s: [1, 1, 1.4], r: [0, 0.4, 0] }); // muỗng
    mesh(g, G.box(0.012, 0.004, 0.1), 0xc8cdd2, { p: [-0.2, 0.016, 0.16], r: [0, 0.4, 0] });
  },
  fried_fish: (g) => {
    // Đĩa gốm viền xanh: sốt cà đỏ cà chua băm, 3 khúc cá hồi chiên da sẫm, chanh vàng 2 góc, ngò + hành lá + ớt khoanh; chén cơm nâu bên cạnh
    mesh(g, G.cyl(0.2, 0.17, 0.014, 26), 0x4a8a64, { p: [0, 0.007, 0] });
    mesh(g, G.cyl(0.17, 0.17, 0.005, 26), 0xd8341f, { p: [0, 0.016, 0], cast: false }); // sốt cà
    for (let k = 0; k < 16; k++) mesh(g, G.box(0.014, 0.007, 0.012), k % 2 ? 0xe5322a : 0xf2602a, { p: [Math.cos(k * 2.4) * (0.06 + (k % 4) * 0.025), 0.022, Math.sin(k * 2.4) * (0.06 + (k % 4) * 0.025)], r: [0, k, 0], cast: false }); // cà chua băm
    for (const [x, z, r] of [[-0.075, -0.05, 0.5], [0.07, -0.04, -0.6], [0.0, 0.05, 0.1]]) {
      mesh(g, G.box(0.09, 0.034, 0.055), 0xf08a4a, { p: [x, 0.036, z], r: [0, r, 0.05] }); // cá
      mesh(g, G.box(0.092, 0.008, 0.012), 0x3a3030, { p: [x, 0.036, z + 0.03 * Math.cos(r)], r: [0, r, 0.05], cast: false }); // da
      mesh(g, G.box(0.08, 0.004, 0.044), 0xe66a30, { p: [x, 0.054, z], r: [0, r, 0.05], cast: false });
    }
    for (const [x, z, r] of [[0.1, -0.1, 0.8], [-0.1, 0.1, -0.6]]) mesh(g, G.cone(0.03, 0.06, 3), 0xf4d824, { p: [x, 0.03, z], r: [Math.PI / 2, 0, r] }); // chanh
    for (const [x, z] of [[-0.03, -0.02], [0.03, 0.0], [0.0, 0.08], [-0.09, 0.01], [0.09, 0.07]]) mesh(g, G.ico(0.017, 0), 0x3f8f3a, { p: [x, 0.06, z], s: [1.3, 0.5, 1], cast: false }); // ngò
    for (let k = 0; k < 14; k++) mesh(g, G.cyl(0.003, 0.003, 0.006, 4), 0x62b84a, { p: [-0.05 + k * 0.008, 0.062 + (k % 3) * 0.003, -0.01 + Math.sin(k * 1.9) * 0.04], cast: false });
    for (const [x, z] of [[0.02, -0.03], [-0.04, 0.03]]) mesh(g, G.torus(0.007, 0.0025, 4, 8), 0xe5322a, { p: [x, 0.064, z], r: [Math.PI / 2, 0, 0], cast: false });
    const b = group(g, { p: [-0.2, 0, -0.12] });
    mesh(b, G.cyl(0.05, 0.034, 0.045, 14), 0x5a3a2a, { p: [0, 0.022, 0] });
    mesh(b, G.sphere(0.046, 10, 6), 0xfaf6ea, { p: [0, 0.046, 0], s: [1, 0.55, 1] });
  },
  pho: (g) => {
    // Tô sứ trắng điểm nâu: nước trong, bánh phở bản rộng trắng, nạm chín bên trái + tái hồng bên phải, hành ngò chụm giữa, hành tây; đĩa rau + quẩy
    mesh(g, G.cyl(0.18, 0.12, 0.1, 24), 0xfaf8f2, { p: [0, 0.05, 0] });
    mesh(g, G.torus(0.18, 0.008, 5, 24), 0xeee9df, { p: [0, 0.1, 0], r: [Math.PI / 2, 0, 0], cast: false });
    for (const [x, z] of [[-0.14, 0.04], [0.12, -0.1]]) mesh(g, G.box(0.02, 0.002, 0.005), 0x5a3a2a, { p: [x, 0.098, z], r: [0, x * 10, 0], cast: false });
    mesh(g, G.cyl(0.165, 0.165, 0.006, 24), 0xe4d8a8, { p: [0, 0.098, 0], cast: false });
    for (let i = 0; i < 9; i++) mesh(g, G.box(0.075, 0.004, 0.012), 0xfdfaf0, { p: [Math.cos(i * 1.4) * 0.07, 0.103 + (i % 3) * 0.003, Math.sin(i * 1.4) * 0.07], r: [0.2 * Math.sin(i), i * 0.7, 0.1], cast: false }); // bánh phở
    for (let i = 0; i < 3; i++) mesh(g, G.box(0.065, 0.005, 0.05), 0xc8b4a2, { p: [-0.07, 0.108 + i * 0.003, -0.02 + i * 0.04], r: [0, 0.3 * i, 0.1] }); // nạm chín
    for (let i = 0; i < 6; i++) mesh(g, G.box(0.05, 0.006, 0.035), i % 2 ? 0xd8828a : 0xc27a76, { p: [0.07 + (i % 2) * 0.02, 0.108 + i * 0.003, -0.07 + i * 0.025], r: [0, i * 0.6, 0.2], cast: false }); // tái
    for (let k = 0; k < 14; k++) mesh(g, G.box(0.03, 0.003, 0.004), 0x4faa3e, { p: [0.0 + (k - 7) * 0.003, 0.114 + (k % 3) * 0.003, -0.02 + (k - 7) * 0.008], r: [0, 1.1 + k * 0.05, 0], cast: false }); // hành lá thái dài
    for (let k = 0; k < 14; k++) mesh(g, G.box(0.007, 0.003, 0.007), 0x3f9e3a, { p: [Math.cos(k * 2.4) * 0.08, 0.114, Math.sin(k * 2.4) * 0.08], cast: false });
    mesh(g, G.ico(0.03, 0), 0xf4f0e0, { p: [-0.02, 0.108, 0.07], s: [1.4, 0.3, 1], cast: false }); // hành tây
    const rau = group(g, { p: [-0.2, 0, -0.14], r: [0, 0.4, 0] });
    mesh(rau, G.box(0.13, 0.012, 0.09), 0xf4efe4, { p: [0, 0.006, 0] });
    for (let k = 0; k < 6; k++) mesh(rau, G.ico(0.022, 0), 0x3f8f3a, { p: [-0.04 + (k % 3) * 0.03, 0.02 + (k % 2) * 0.006, -0.02 + (k >> 1) * 0.02], s: [1.3, 0.5, 1], r: [0, k, 0] }); // húng quế
    for (const dz of [0.02, 0.035]) mesh(rau, G.capsule(0.005, 0.05), 0xe5322a, { p: [0.04, 0.016, dz - 0.04], r: [0, 0.5, Math.PI / 2] });
    mesh(rau, G.cone(0.016, 0.03, 4), 0xf4d824, { p: [0.0, 0.02, 0.035], r: [Math.PI / 2, 0, 0.5] }); // chanh
    const q = group(g, { p: [0.17, 0, -0.14] });
    mesh(q, G.cyl(0.05, 0.036, 0.04, 14), 0xcfc4b0, { p: [0, 0.02, 0] });
    for (let k = 0; k < 5; k++) mesh(q, G.capsule(0.009, 0.036), 0xe8a838, { p: [Math.cos(k * 1.3) * 0.02, 0.046, Math.sin(k * 1.3) * 0.02], r: [k, k * 0.7, 1.2] }); // quẩy
  },
  gio_ham_mang: (g) => {
    // Tô trắng: nước dùng vàng nhạt, măng khô sợi dài phủ quanh, 2 khúc giò heo (có đầu xương lộ tuỷ), hành lá, ớt thái, bó hành tươi trên đỉnh
    mesh(g, G.cyl(0.18, 0.12, 0.1, 24), 0xfaf8f2, { p: [0, 0.05, 0] });
    mesh(g, G.torus(0.18, 0.008, 5, 24), 0xeee9df, { p: [0, 0.1, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.165, 0.165, 0.006, 24), 0xe2d590, { p: [0, 0.098, 0], cast: false });
    for (let k = 0; k < 11; k++) mesh(g, G.torus(0.03 + (k % 3) * 0.012, 0.009, 4, 10, 2.4), k % 2 ? 0xd2a45a : 0xc29448, { p: [Math.cos(k * 0.57) * 0.1, 0.105 + (k % 3) * 0.003, Math.sin(k * 0.57) * 0.1], r: [Math.PI / 2, k, 0], cast: false });
    mesh(g, G.sphere(0.055, 10, 8), 0xe9d0a2, { p: [0.0, 0.12, 0.04], s: [1.1, 0.8, 1] }); // giò (đầu xương)
    mesh(g, G.cyl(0.026, 0.026, 0.01, 10), 0xf4efe2, { p: [0.0, 0.158, 0.04], cast: false });
    mesh(g, G.cyl(0.014, 0.014, 0.012, 8), 0x6a5a48, { p: [0.0, 0.162, 0.04], cast: false });
    mesh(g, G.sphere(0.06, 10, 8), 0xdfc08a, { p: [0.07, 0.122, -0.07], s: [1.2, 0.75, 1], r: [0, 0.4, 0] }); // giò (khúc da)
    mesh(g, G.sphere(0.04, 8, 6), 0xe9d0a2, { p: [-0.09, 0.115, -0.05], s: [1.1, 0.7, 1] });
    for (let k = 0; k < 12; k++) mesh(g, G.box(0.012, 0.004, 0.008), 0x3f9e3a, { p: [Math.cos(k * 2.1) * 0.1, 0.113, Math.sin(k * 2.1) * 0.1], r: [0, k, 0], cast: false });
    for (const [x, z] of [[-0.06, 0.07], [-0.03, 0.09]]) mesh(g, G.torus(0.01, 0.004, 4, 8), 0xe5322a, { p: [x, 0.116, z], r: [Math.PI / 2, 0, 0], cast: false });
    for (let k = 0; k < 5; k++) mesh(g, G.capsule(0.004, 0.07), k % 2 ? 0xdff0c0 : 0xb8dc8a, { p: [-0.03, 0.14, 0.0], r: [0.5 * Math.sin(k), k * 1.2, 0.9 + k * 0.1], cast: false }); // bó hành
  },
  thit_luoc: (g) => {
    // Đĩa oval trắng viền hoa văn: ba chỉ luộc thái lát xếp chồng (da trắng, nạc hồng nhạt), dưa leo lát chéo, chén mắm tôm nâu sẫm
    mesh(g, G.cyl(0.22, 0.2, 0.014, 26), 0xf8f6f0, { p: [0, 0.007, 0], s: [1.15, 1, 0.9] });
    mesh(g, G.torus(0.22, 0.005, 4, 26), 0xc8b27a, { p: [0, 0.014, 0], r: [Math.PI / 2, 0, 0], s: [1.15, 0.9, 1], cast: false });
    for (let k = 0; k < 15; k++) {
      const s = group(g, { p: [-0.08 + (k % 5) * 0.04, 0.026 + (k % 3) * 0.018, -0.08 + Math.floor(k / 5) * 0.07], r: [0, 0.2 * Math.sin(k * 2) + 0.1, 0.06 * Math.cos(k)] });
      mesh(s, G.box(0.12, 0.014, 0.08), 0xe8c2b0, { p: [0, 0, 0] });
      mesh(s, G.box(0.1, 0.008, 0.02), 0xf8f2e6, { p: [0, 0.005, -0.02], cast: false });
      mesh(s, G.box(0.1, 0.006, 0.014), 0xf5e9d4, { p: [0, 0.004, 0.025], cast: false });
    }
    for (let k = 0; k < 5; k++) mesh(g, G.cyl(0.03, 0.03, 0.006, 12), k % 2 ? 0x8cc65a : 0x6fb04a, { p: [0.1 + (k % 2) * 0.03, 0.02 + (k > 2 ? 0.005 : 0), -0.1 + k * 0.045], r: [0.35, 0, 0.3], s: [1, 1, 1.5] });
    const bw = group(g, { p: [-0.14, 0, 0.1] });
    mesh(bw, G.cyl(0.05, 0.035, 0.04, 14), 0xb86a50, { p: [0, 0.02, 0] });
    mesh(bw, G.cyl(0.044, 0.044, 0.006, 14), 0x4a2c20, { p: [0, 0.038, 0], cast: false });
    mesh(bw, G.sphere(0.007, 4, 3), 0xe84a2a, { p: [0.015, 0.042, 0.01], cast: false });
  },
  suon_xao_chua_ngot: (g) => {
    // Bát gốm trắng: sườn non rim sốt nâu cánh gián bóng, khúc xương lộ đầu, hành lá cuộn xoắn trên đỉnh
    mesh(g, G.cyl(0.18, 0.12, 0.08, 24), 0xf6f1e8, { p: [0, 0.04, 0] });
    mesh(g, G.torus(0.18, 0.008, 5, 24), 0xe8dfd0, { p: [0, 0.08, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.16, 0.16, 0.006, 24), 0x7a2c14, { p: [0, 0.078, 0], cast: false }); // sốt
    for (let k = 0; k < 8; k++) {
      const a = k * 0.785, rr = k < 6 ? 0.085 : 0.0;
      const r = group(g, { p: [Math.cos(a) * rr, 0.1 + (k > 5 ? 0.045 : 0), Math.sin(a) * rr], r: [0, -a, 0.12 * Math.sin(k)] });
      mesh(r, G.box(0.075, 0.04, 0.05), k % 2 ? 0xa84a1c : 0xb95a24, {});
      mesh(r, G.box(0.06, 0.012, 0.04), 0xcf7a34, { p: [0, 0.022, 0], cast: false }); // lớp sốt bóng
      mesh(r, G.cyl(0.01, 0.01, 0.02, 6), 0xefe0c0, { p: [0.04, 0.0, 0], r: [0, 0, Math.PI / 2], cast: false }); // đầu xương
    }
    for (let k = 0; k < 3; k++) mesh(g, G.torus(0.025 - k * 0.005, 0.003, 4, 12), 0x5fbf4a, { p: [0.0, 0.16 + k * 0.004, 0.0], r: [Math.PI / 2 - 0.4, k * 0.8, 0], cast: false }); // hành lá cuộn
  },
  canh_suon_khoai: (g) => {
    // Tô trắng: nước trong xanh nhạt, sườn nạc nâu, bắp ngô khúc vàng, cà rốt cam, củ mài trắng, hành lá rắc
    mesh(g, G.cyl(0.18, 0.12, 0.1, 24), 0xfaf8f2, { p: [0, 0.05, 0] });
    mesh(g, G.torus(0.18, 0.008, 5, 24), 0xeee9df, { p: [0, 0.1, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.165, 0.165, 0.006, 24), 0xe8e4a0, { p: [0, 0.098, 0], cast: false });
    for (let k = 0; k < 2; k++) mesh(g, G.box(0.085, 0.02, 0.03), k ? 0xb09070 : 0xc0a080, { p: [-0.06 + k * 0.08, 0.112 + k * 0.004, -0.06 + k * 0.1], r: [0, 0.4 + k, 0.05] }); // sườn
    for (const [x, z, r] of [[0.07, -0.04, 0.3], [-0.04, 0.06, 1.2]]) {
      mesh(g, G.cyl(0.032, 0.032, 0.05, 12), 0xf6c82e, { p: [x, 0.125, z], r: [Math.PI / 2, 0, r] }); // bắp
      for (let k = 0; k < 6; k++) mesh(g, G.sphere(0.005, 3, 3), 0xe0a418, { p: [x + Math.cos(k + r) * 0.032, 0.125 + Math.sin(k) * 0.01, z + Math.sin(k + r) * 0.032], cast: false });
    }
    for (const [x, z] of [[-0.09, -0.03], [0.02, 0.09], [0.1, 0.04]]) mesh(g, G.cyl(0.022, 0.022, 0.012, 10), 0xf0762a, { p: [x, 0.108, z], r: [0.2, 0, 0.1] });
    for (const [x, z] of [[0.0, -0.02], [-0.1, 0.05]]) mesh(g, G.box(0.04, 0.025, 0.035), 0xf0ede0, { p: [x, 0.112, z], r: [0, x * 20, 0.1] });
    for (let k = 0; k < 16; k++) mesh(g, G.box(0.008, 0.003, 0.005), 0x4faa3e, { p: [Math.cos(k * 2.4) * (0.04 + (k % 4) * 0.025), 0.118, Math.sin(k * 2.4) * (0.04 + (k % 4) * 0.025)], r: [0, k, 0], cast: false });
  },
  pho_nam_gau: (g) => {
    // Như phở bò + giá, chanh cắt múi, ớt, vừng rắc, nạm lát nâu hồng
    DISHES.pho(g);
    for (let k = 0; k < 8; k++) mesh(g, G.capsule(0.003, 0.05), 0xf6f2e0, { p: [0.03 + (k % 4) * 0.012, 0.125 + (k % 3) * 0.004, 0.0 + (k >> 1) * 0.012], r: [0.3 * k, k, 1.2 + 0.1 * k], cast: false }); // giá
    mesh(g, G.cone(0.03, 0.04, 3), 0xbcd838, { p: [0.1, 0.118, 0.07], r: [Math.PI / 2, 0, 0.6] });
    for (let k = 0; k < 6; k++) mesh(g, G.sphere(0.003, 3, 3), 0xf0e0b0, { p: [-0.08 + k * 0.012, 0.116, -0.06 + (k % 2) * 0.015], cast: false });
  },
  bun_bo_gio_heo: (g) => {
    // Như bún bò Huế, thêm bò tái thái lát hồng, húng lủi, hành tây, chân giò to
    DISHES.bun_bo(g);
    for (let i = 0; i < 4; i++) mesh(g, G.box(0.06, 0.008, 0.04), i % 2 ? 0xd07a80 : 0xb8626a, { p: [-0.1 + i * 0.012, 0.13 + i * 0.004, 0.06 - i * 0.03], r: [0, 0.4 + i * 0.5, 0.15] });
    for (let k = 0; k < 4; k++) mesh(g, G.ico(0.02, 0), 0x3f9a3a, { p: [0.0 + k * 0.012, 0.135 + k * 0.004, -0.03 + (k % 2) * 0.02], s: [1.3, 0.4, 1], r: [0, k, 0] });
  },
  thit_heo_quay: (g) => {
    // Mẹt tre tròn lót lá: thịt quay thái khối da giòn cam đỏ, rau thơm xanh chồng, dưa leo lát + nguyên quả, chén nước chấm nâu sẫm, 2 trái ớt
    mesh(g, G.cyl(0.21, 0.2, 0.016, 26), 0xc09a5e, { p: [0, 0.008, 0] });
    mesh(g, G.torus(0.21, 0.009, 5, 26), 0xe0c070, { p: [0, 0.016, 0], r: [Math.PI / 2, 0, 0], cast: false });
    for (let k = 0; k < 7; k++) {
      const m = group(g, { p: [-0.1 + (k % 3) * 0.045 - (k > 4 ? 0.02 : 0), 0.02 + (k > 3 ? 0.04 : 0), -0.05 + (k % 4) * 0.03], r: [0, 0.3 * k, 0.05 * k] });
      mesh(m, G.box(0.06, 0.04, 0.045), 0xf0e0c8, {}); // thịt
      mesh(m, G.box(0.062, 0.014, 0.047), 0xe0802a, { p: [0, 0.027, 0] }); // da giòn
      mesh(m, G.box(0.062, 0.006, 0.047), 0xf3b04a, { p: [0, 0.035, 0], cast: false });
    }
    for (let k = 0; k < 10; k++) mesh(g, G.ico(0.026, 0), k % 3 ? 0x4fa845 : 0x2f8a3a, { p: [0.03 + (k % 4) * 0.025, 0.03 + (k % 3) * 0.012, -0.1 + (k >> 1) * 0.03], s: [1.4, 0.4, 1], r: [0, k, 0.2] }); // rau thơm
    for (let k = 0; k < 5; k++) mesh(g, G.cyl(0.026, 0.026, 0.006, 12), 0x8cc65a, { p: [0.12, 0.024 + k * 0.004, 0.0 + k * 0.03], r: [0.4, 0, 0.2] });
    mesh(g, G.capsule(0.022, 0.12), 0x3f8f3a, { p: [0.08, 0.04, 0.1], r: [0, 0.3, Math.PI / 2 - 0.5] });
    const bw = group(g, { p: [-0.02, 0, 0.08] });
    mesh(bw, G.cyl(0.05, 0.04, 0.04, 14), 0xf4f2ec, { p: [0, 0.035, 0] });
    mesh(bw, G.cyl(0.044, 0.044, 0.006, 14), 0x3a1c14, { p: [0, 0.056, 0], cast: false });
    for (const [x, z] of [[0.01, 0.01], [-0.015, -0.01]]) mesh(bw, G.sphere(0.005, 3, 3), 0xe84a2a, { p: [x, 0.06, z], cast: false });
    for (const dz of [0, 0.02]) mesh(g, G.capsule(0.005, 0.06), 0xe5322a, { p: [0.0, 0.05, 0.02 + dz], r: [0, 0.4 + dz * 10, Math.PI / 2] });
  },
  thit_nuong_sa: (g) => {
    // Đĩa tròn xám than viền nâu cát: cơm trắng úp tròn, thịt nướng thái cháy xém rắc hành ớt đậu phộng, cà chua + dưa leo lát, chén nước mắm hổ phách
    mesh(g, G.cyl(0.21, 0.2, 0.014, 26), 0x4a4644, { p: [0, 0.007, 0] });
    mesh(g, G.torus(0.21, 0.008, 5, 26), 0xc89a5a, { p: [0, 0.014, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.sphere(0.075, 14, 10), 0xfdfcf6, { p: [0.0, 0.016, 0.0], s: [1, 0.6, 1] }); // cơm
    for (let k = 0; k < 6; k++) {
      const m = group(g, { p: [0.09 + k * 0.012, 0.024 + k * 0.004, 0.0 + k * 0.026 - 0.02], r: [0, 0.25 - k * 0.04, 0.05] });
      mesh(m, G.box(0.09, 0.016, 0.03), 0xa8703a, {});
      mesh(m, G.box(0.05, 0.006, 0.012), 0x3a2418, { p: [0.01, 0.01, 0], cast: false }); // cháy xém
    }
    for (let k = 0; k < 14; k++) mesh(g, G.sphere(0.005, 3, 3), k % 3 ? 0x56b04a : 0xe5322a, { p: [0.1 + (k % 5) * 0.015, 0.05, -0.01 + (k >> 1) * 0.02], cast: false });
    for (let k = 0; k < 4; k++) mesh(g, G.box(0.09, 0.012, 0.04), 0xe5463c, { p: [-0.12, 0.026 + k * 0.001, 0.12 - k * 0.06], r: [0, 1.3 + k * 0.1, 0.1] }); // cà chua
    for (let k = 0; k < 5; k++) mesh(g, G.cyl(0.032, 0.032, 0.008, 12), 0xcfe6a0, { p: [-0.06 + (k % 2) * 0.01, 0.022 + k * 0.003, 0.12 - k * 0.055], r: [0.35, 0, 0.2] });
    const bw = group(g, { p: [0.06, 0, -0.14] });
    mesh(bw, G.cyl(0.05, 0.04, 0.04, 14), 0x6a5a50, { p: [0, 0.03, 0] });
    mesh(bw, G.cyl(0.044, 0.044, 0.006, 14), 0xe89a2a, { p: [0, 0.05, 0], cast: false });
  },
  bo_kho_banh_mi: (g) => {
    // Mẹt tre: tô trắng viền xanh nước dùng đỏ cam, bò + cà rốt + hành tây xắt vòng, ổ bánh mì vàng và rổ rau húng
    mesh(g, G.cyl(0.22, 0.21, 0.016, 26), 0xc09a5e, { p: [0, 0.008, 0] });
    mesh(g, G.torus(0.22, 0.009, 5, 26), 0xe0c070, { p: [0, 0.016, 0], r: [Math.PI / 2, 0, 0], cast: false });
    const b = group(g, { p: [-0.02, 0, 0.04] });
    mesh(b, G.cyl(0.1, 0.07, 0.07, 22), 0xfaf8f2, { p: [0, 0.05, 0] });
    mesh(b, G.torus(0.1, 0.006, 5, 22), 0x3a6ab0, { p: [0, 0.085, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(b, G.cyl(0.092, 0.092, 0.006, 22), 0xb83a1a, { p: [0, 0.082, 0], cast: false });
    for (let k = 0; k < 4; k++) mesh(b, G.box(0.034, 0.02, 0.03), 0x8a4a2a, { p: [Math.cos(k * 1.7) * 0.04, 0.09, Math.sin(k * 1.7) * 0.04], r: [0, k, 0.1] });
    for (let k = 0; k < 3; k++) mesh(b, G.box(0.04, 0.012, 0.018), 0xf0762a, { p: [Math.cos(k * 2.3 + 1) * 0.05, 0.092, Math.sin(k * 2.3 + 1) * 0.05], r: [0, k, 0] });
    for (let k = 0; k < 4; k++) mesh(b, G.torus(0.02 + k * 0.006, 0.0025, 4, 12), 0xf4ecdf, { p: [0, 0.098 + k * 0.001, 0], r: [Math.PI / 2 - 0.2 * k, k, 0], cast: false });
    for (let k = 0; k < 6; k++) mesh(b, G.sphere(0.006, 4, 3), 0x7acf56, { p: [Math.cos(k * 1.1) * 0.02, 0.102, Math.sin(k * 1.1) * 0.02], cast: false });
    mesh(g, G.capsule(0.035, 0.15), 0xe0a84a, { p: [0.12, 0.06, -0.08], r: [0, 0.5, Math.PI / 2 - 0.25], s: [1, 1, 0.8] }); // bánh mì
    mesh(g, G.box(0.1, 0.003, 0.012), 0xc4852a, { p: [0.12, 0.092, -0.08], r: [0, 0.5, 0], cast: false });
    for (let k = 0; k < 9; k++) mesh(g, G.ico(0.03, 0), k % 3 ? 0x4fa845 : 0x2f8a3a, { p: [-0.12 + (k % 3) * 0.03, 0.03 + (k % 2) * 0.01, -0.12 + (k >> 1) * 0.02], s: [1.4, 0.4, 1], r: [0, k, 0.2] });
  },
  duoi_bo_ham_vang: (g) => {
    // Tô trắng: nước hầm nâu đặc, khúc đuôi bò mềm, khoai tây vàng bóng, cà rốt, hành lá rắc
    mesh(g, G.cyl(0.18, 0.12, 0.1, 24), 0xfaf8f2, { p: [0, 0.05, 0] });
    mesh(g, G.torus(0.18, 0.008, 5, 24), 0xeee9df, { p: [0, 0.1, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.165, 0.165, 0.006, 24), 0x6a3418, { p: [0, 0.098, 0], cast: false });
    for (const [x, z, r] of [[-0.06, -0.05, 0.2], [0.06, 0.02, 1.0], [-0.02, 0.08, 2.0]]) {
      mesh(g, G.cyl(0.04, 0.045, 0.045, 10), 0x7a3e22, { p: [x, 0.118, z], r: [0.1, r, 0.1] }); // đuôi bò
      mesh(g, G.cyl(0.016, 0.016, 0.01, 8), 0xe8d8b8, { p: [x, 0.143, z], cast: false });
    }
    for (const [x, z] of [[0.06, -0.07], [-0.09, 0.04], [0.1, 0.1]]) mesh(g, G.sphere(0.036, 8, 6), 0xf0c030, { p: [x, 0.118, z], s: [1.1, 0.85, 1] }); // khoai
    for (const [x, z] of [[-0.1, -0.02], [0.0, -0.1], [0.02, 0.0]]) mesh(g, G.cyl(0.024, 0.024, 0.016, 10), 0xf0762a, { p: [x, 0.108, z], r: [0.2, 0, 0.1] }); // cà rốt
    for (let k = 0; k < 12; k++) mesh(g, G.box(0.01, 0.003, 0.005), 0x4faa3e, { p: [Math.cos(k * 2.4) * (0.04 + (k % 4) * 0.02), 0.114, Math.sin(k * 2.4) * (0.04 + (k % 4) * 0.02)], r: [0, k, 0], cast: false });
  },
  tonkatsu: (g) => {
    // Đĩa đen lốm đốm: 5 miếng cốt lết chiên xù vàng thái dày xếp nghiêng, thịt trắng lộ mặt cắt, sốt nâu đỏ rưới, bắp cải sợi chất đống, chén sốt
    mesh(g, G.cyl(0.21, 0.19, 0.016, 26), 0x2f2f34, { p: [0, 0.008, 0] });
    mesh(g, G.torus(0.21, 0.007, 5, 26), 0x4a4a52, { p: [0, 0.016, 0], r: [Math.PI / 2, 0, 0], cast: false });
    for (let k = 0; k < 5; k++) {
      const m = group(g, { p: [-0.12 + k * 0.05, 0.03, 0.05 - k * 0.004], r: [0.25, 0.1, 0.05] });
      mesh(m, G.box(0.045, 0.06, 0.07), 0xdfa040, {}); // vỏ xù
      mesh(m, G.box(0.03, 0.05, 0.072), 0xf4e8d4, { p: [0, 0, 0], cast: false }); // mặt cắt
      mesh(m, G.box(0.016, 0.02, 0.07), 0xa8301a, { p: [0.005, 0.034, 0], cast: false }); // sốt
    }
    for (let k = 0; k < 16; k++) mesh(g, G.box(0.05, 0.003, 0.004), k % 3 ? 0xe8f0c0 : 0xc8e090, { p: [-0.02 + Math.cos(k * 2.1) * 0.04, 0.04 + (k % 5) * 0.008, -0.07 + Math.sin(k * 2.1) * 0.03], r: [0, k * 0.7, 0.4 * Math.sin(k)], cast: false });
    { const bw = group(g, { p: [0.13, 0, -0.08] });
      mesh(bw, G.cyl(0.036, 0.0288, 0.034, 14), 0xf4f2ec, { p: [0, 0.027, 0] });
      mesh(bw, G.cyl(0.03168, 0.03168, 0.006, 14), 0x6a1a14, { p: [0, 0.044, 0], cast: false }); }
  },
  buta_kakuni: (g) => {
    // Bát gốm be viền nâu: ba chỉ om khối vuông đỏ cam bóng nằm trong nước sốt nâu, 2 hoa hồi, hành lá thái nhỏ rắc
    mesh(g, G.cyl(0.18, 0.12, 0.09, 24), 0xe6d8bc, { p: [0, 0.045, 0] });
    mesh(g, G.torus(0.18, 0.008, 5, 24), 0xb89a6a, { p: [0, 0.09, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.165, 0.165, 0.006, 24), 0x4a1e10, { p: [0, 0.088, 0], cast: false });
    for (let k = 0; k < 8; k++) {
      const a = k * 0.85, rr = k < 5 ? 0.075 : 0.02;
      const m = group(g, { p: [Math.cos(a) * rr, 0.095 + (k > 4 ? 0.035 : 0), Math.sin(a) * rr], r: [0, a, 0.08 * Math.sin(k)] });
      mesh(m, G.box(0.065, 0.05, 0.05), 0xc8481c, {});
      mesh(m, G.box(0.067, 0.012, 0.052), 0xe8832a, { p: [0, 0.027, 0], cast: false });
      mesh(m, G.box(0.067, 0.008, 0.052), 0x7a2c14, { p: [0, -0.006, 0], cast: false });
    }
    for (const [x, z, r] of [[0.05, 0.1, 0.3], [-0.1, -0.05, 1.2]]) for (let k = 0; k < 5; k++) mesh(g, G.cone(0.01, 0.035, 4), 0x4a2a1a, { p: [x, 0.145, z], r: [Math.PI / 2, 0, r + k * 1.256], cast: false }); // hoa hồi
    for (let k = 0; k < 12; k++) mesh(g, G.box(0.01, 0.004, 0.006), 0x4faa3e, { p: [Math.cos(k * 2.4) * 0.07, 0.15, Math.sin(k * 2.4) * 0.07], r: [0, k, 0], cast: false });
  },
  niku_udon: (g) => {
    // Tô gốm be viền xanh đen: nước dùng nâu vàng, udon to trắng, đống bò xào hành nâu giữa tô, hành lá xanh, narutomaki, rau chân vịt, vụn tempura; chén hành lá + ớt bột bên cạnh
    mesh(g, G.cyl(0.2, 0.13, 0.1, 26), 0xe9e0cc, { p: [0, 0.05, 0] });
    mesh(g, G.torus(0.2, 0.008, 5, 26), 0x2a3a5a, { p: [0, 0.1, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.185, 0.185, 0.006, 26), 0xc8883a, { p: [0, 0.098, 0], cast: false });
    for (let k = 0; k < 9; k++) mesh(g, G.torus(0.04 + (k % 3) * 0.02, 0.011, 4, 14, 3.2), 0xf6ecd0, { p: [Math.cos(k * 0.7) * 0.1, 0.106 + (k % 3) * 0.004, Math.sin(k * 0.7) * 0.1], r: [Math.PI / 2, k, 0], cast: false });
    mesh(g, G.sphere(0.085, 12, 8), 0x6a4630, { p: [0.0, 0.108, 0.0], s: [1.2, 0.5, 1] }); // bò
    for (let k = 0; k < 10; k++) mesh(g, G.box(0.03, 0.012, 0.022), k % 3 ? 0x7a5236 : 0x5a3a28, { p: [Math.cos(k * 2.1) * 0.06, 0.135 + (k % 3) * 0.004, Math.sin(k * 2.1) * 0.05], r: [0, k, 0.2], cast: false });
    for (let k = 0; k < 4; k++) mesh(g, G.box(0.04, 0.004, 0.012), 0xe8d8b0, { p: [0.05 - k * 0.02, 0.14, 0.04 - k * 0.02], r: [0, k, 0.1], cast: false }); // hành tây
    for (let k = 0; k < 12; k++) mesh(g, G.torus(0.008, 0.003, 4, 8), 0x56c04a, { p: [-0.01 + Math.cos(k * 2.4) * 0.025, 0.152 + (k % 3) * 0.004, 0.0 + Math.sin(k * 2.4) * 0.025], r: [Math.PI / 2, k, 0], cast: false });
    mesh(g, G.sphere(0.04, 8, 6), 0x2f6a34, { p: [-0.1, 0.112, -0.08], s: [1.4, 0.5, 1] }); // rau
    mesh(g, G.cyl(0.035, 0.035, 0.01, 12), 0xfaf4f0, { p: [-0.12, 0.112, 0.04], r: [0.3, 0, 0.1] }); // narutomaki
    mesh(g, G.torus(0.016, 0.004, 4, 10), 0xe86a8a, { p: [-0.12, 0.119, 0.04], r: [Math.PI / 2 + 0.3, 0, 0.1], cast: false });
    for (let k = 0; k < 10; k++) mesh(g, G.box(0.014, 0.01, 0.014), 0xf0cf80, { p: [0.09 + (k % 4) * 0.012, 0.108 + (k % 3) * 0.006, -0.08 + (k >> 2) * 0.012], cast: false }); // tempura vụn
    { const bw = group(g, { p: [-0.2, 0, -0.2] });
      mesh(bw, G.cyl(0.036, 0.0288, 0.034, 14), 0xf4f2ec, { p: [0, 0.027, 0] });
      mesh(bw, G.cyl(0.03168, 0.03168, 0.006, 14), 0x56c04a, { p: [0, 0.044, 0], cast: false }); }
    { const bw = group(g, { p: [0.22, 0, -0.2] });
      mesh(bw, G.cyl(0.036, 0.0288, 0.034, 14), 0xf4f2ec, { p: [0, 0.027, 0] });
      mesh(bw, G.cyl(0.03168, 0.03168, 0.006, 14), 0xc83a1a, { p: [0, 0.044, 0], cast: false }); }
  },
  shogayaki: (g) => {
    // Đĩa sứ be viền nâu cam: cơm úp rắc mè đen, bắp cải sợi, gừng đỏ ngâm, thịt heo xào sốt nâu rắc mè + hành lá; chén dưa leo, chén nước tương, củ gừng
    mesh(g, G.cyl(0.22, 0.2, 0.016, 28), 0xf0e6d2, { p: [0, 0.008, 0] });
    mesh(g, G.torus(0.22, 0.007, 5, 28), 0xc89a5a, { p: [0, 0.016, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.sphere(0.075, 14, 10), 0xfdfcf6, { p: [-0.07, 0.016, -0.06], s: [1, 0.65, 1] });
    for (let k = 0; k < 4; k++) mesh(g, G.sphere(0.004, 3, 3), 0x1a1a1a, { p: [-0.07 + (k % 2) * 0.012, 0.07, -0.06 + (k >> 1) * 0.012], cast: false });
    for (let k = 0; k < 14; k++) mesh(g, G.box(0.05, 0.003, 0.012), k % 3 ? 0xe4f0b8 : 0xc4e08a, { p: [0.03 + (k % 4) * 0.01, 0.025 + (k % 5) * 0.005, -0.1 + (k >> 2) * 0.012], r: [0, k * 0.6, 0.3], cast: false });
    for (let k = 0; k < 5; k++) mesh(g, G.box(0.03, 0.004, 0.018), 0xf08a8a, { p: [0.11 + (k % 3) * 0.012, 0.025 + k * 0.003, -0.07 + (k >> 1) * 0.02], r: [0, k, 0.2], cast: false });
    mesh(g, G.cyl(0.15, 0.15, 0.004, 22), 0x7a3e1a, { p: [0.0, 0.018, 0.07], s: [1, 1, 0.5], cast: false }); // sốt
    for (let k = 0; k < 9; k++) mesh(g, G.box(0.07, 0.018, 0.035), k % 2 ? 0xb8783a : 0xc8883e, { p: [-0.1 + (k % 5) * 0.05, 0.03 + (k > 4 ? 0.014 : 0), 0.06 + (k > 4 ? 0.02 : 0) + (k % 2) * 0.012], r: [0, 0.25 * Math.sin(k * 2), 0.06] });
    for (let k = 0; k < 8; k++) mesh(g, G.sphere(0.003, 3, 3), 0xf4e8c8, { p: [-0.05 + (k % 4) * 0.03, 0.05, 0.06 + (k >> 2) * 0.02], cast: false });
    for (let k = 0; k < 5; k++) mesh(g, G.torus(0.01, 0.003, 4, 8), 0x56c04a, { p: [-0.02 + k * 0.006, 0.052, 0.07], r: [Math.PI / 2, k, 0], cast: false });
    { const bw = group(g, { p: [-0.2, 0, 0.18] });
      mesh(bw, G.cyl(0.032, 0.0256, 0.034, 14), 0xf4f2ec, { p: [0, 0.027, 0] });
      mesh(bw, G.cyl(0.02816, 0.02816, 0.006, 14), 0x1a1410, { p: [0, 0.044, 0], cast: false }); }
    { const bw = group(g, { p: [0.2, 0, 0.17] });
      mesh(bw, G.cyl(0.04, 0.03, 0.03, 12), 0xe8dcc4, { p: [0, 0.025, 0] });
      for (let k = 0; k < 4; k++) mesh(bw, G.cyl(0.015, 0.015, 0.006, 8), 0x7cbf4a, { p: [-0.015 + (k % 2) * 0.03, 0.044, -0.012 + (k >> 1) * 0.024], r: [0.2, 0, 0], cast: false }); }
  },
  gyu_steak: (g) => {
    // Đĩa đen tròn: bò thái lát xếp chéo, mặt sốt nâu bóng rắc mè + hành lá, lát cuối còn hồng, bắp cải sợi + múi chanh, chén sốt tương đen
    mesh(g, G.cyl(0.22, 0.2, 0.014, 28), 0x1f1f22, { p: [0, 0.007, 0] });
    mesh(g, G.torus(0.22, 0.007, 5, 28), 0x34343a, { p: [0, 0.014, 0], r: [Math.PI / 2, 0, 0], cast: false });
    for (let k = 0; k < 7; k++) {
      const m = group(g, { p: [-0.07 + k * 0.03, 0.03 + k * 0.002, -0.08 + k * 0.025], r: [0.1, 0.15, 0.2] });
      mesh(m, G.box(0.17, 0.028, 0.032), 0x5a2a1a, {}); // ngoài cháy nâu
      mesh(m, G.box(0.17, 0.01, 0.034), 0x7a2a14, { p: [0, 0.017, 0], cast: false }); // sốt bóng
      if (k > 4) mesh(m, G.box(0.1, 0.02, 0.034), 0xc85a62, { p: [0.03, 0, 0], cast: false }); // lõi hồng
    }
    for (let k = 0; k < 8; k++) mesh(g, G.sphere(0.0035, 3, 3), 0xf4e8c8, { p: [-0.08 + (k % 4) * 0.045, 0.06, -0.07 + (k >> 2) * 0.1], cast: false });
    for (let k = 0; k < 6; k++) mesh(g, G.box(0.014, 0.004, 0.01), 0x4faa3e, { p: [-0.06 + k * 0.035, 0.062, -0.06 + (k % 3) * 0.05], r: [0, k, 0], cast: false });
    for (let k = 0; k < 10; k++) mesh(g, G.box(0.05, 0.003, 0.005), k % 3 ? 0xeaf2c8 : 0xc8e090, { p: [0.11 + (k % 3) * 0.01, 0.03 + (k % 4) * 0.006, -0.1 + (k >> 1) * 0.02], r: [0, k, 0.3], cast: false });
    mesh(g, G.cone(0.04, 0.05, 3), 0xf6d634, { p: [0.14, 0.03, 0.05], r: [Math.PI / 2, 0, 0.5], s: [1, 1, 0.6] }); // chanh
    { const bw = group(g, { p: [-0.15, 0, 0.12] });
      mesh(bw, G.cyl(0.04, 0.032, 0.034, 14), 0xf4f2ec, { p: [0, 0.027, 0] });
      mesh(bw, G.cyl(0.0352, 0.0352, 0.006, 14), 0x0e0e10, { p: [0, 0.044, 0], cast: false }); }
  },
  bossam: (g) => {
    // Đĩa gốm xám be: ba chỉ luộc thái lát xếp nghiêng 2 hàng, kimchi đỏ rắc mè, xà lách xanh + tím, cải thảo vàng, lá tía tô, ớt xanh + tỏi, chén sốt đỏ
    mesh(g, G.cyl(0.23, 0.21, 0.016, 28), 0xd8d2c0, { p: [0, 0.008, 0] });
    mesh(g, G.torus(0.23, 0.007, 5, 28), 0xb8a888, { p: [0, 0.016, 0], r: [Math.PI / 2, 0, 0], cast: false });
    for (let k = 0; k < 14; k++) {
      const m = group(g, { p: [-0.07 + (k % 7) * 0.03, 0.03 + (k % 7) * 0.002, 0.03 + (k >> 3) * 0.06 - (k % 7) * 0.01], r: [0.3, 0.15, 0.05] });
      mesh(m, G.box(0.03, 0.05, 0.06), 0xe4b4a4, {});
      mesh(m, G.box(0.032, 0.012, 0.062), 0xf6ecdc, { p: [0, 0.028, 0], cast: false });
    }
    for (let k = 0; k < 8; k++) mesh(g, G.ico(0.04, 0), k % 2 ? 0x7a3a4a : 0x5a9a3a, { p: [-0.1 + (k % 4) * 0.05, 0.03 + (k % 3) * 0.012, -0.12 + (k >> 2) * 0.03], s: [1.5, 0.35, 1.2], r: [0, k, 0.2], cast: false });
    for (let k = 0; k < 3; k++) mesh(g, G.ico(0.06, 0), 0xe8ee9a, { p: [0.06 + k * 0.03, 0.035 + k * 0.01, -0.12], s: [1.4, 0.4, 1.8], r: [0, 0.5 + k * 0.3, 0.2], cast: false }); // cải thảo
    mesh(g, G.sphere(0.06, 12, 8), 0xd8381e, { p: [-0.14, 0.04, 0.0], s: [1.1, 0.8, 1] }); // kimchi
    for (let k = 0; k < 7; k++) mesh(g, G.sphere(0.003, 3, 3), 0xf4e8c8, { p: [-0.14 + (k % 3) * 0.015, 0.09, -0.01 + (k >> 1) * 0.01], cast: false });
    for (const dz of [0, 0.02]) mesh(g, G.capsule(0.007, 0.06), 0x3a8a2a, { p: [0.15, 0.03, -0.06 + dz], r: [0, 0.4, Math.PI / 2] });
    for (let k = 0; k < 3; k++) mesh(g, G.sphere(0.012, 6, 4), 0xf6efdc, { p: [0.17 + k * 0.012, 0.03, -0.02 + (k % 2) * 0.01], cast: false });
    { const bw = group(g, { p: [0.15, 0, 0.17] });
      mesh(bw, G.cyl(0.036, 0.0288, 0.034, 14), 0xf0ebe0, { p: [0, 0.027, 0] });
      mesh(bw, G.cyl(0.03168, 0.03168, 0.006, 14), 0xd02a14, { p: [0, 0.044, 0], cast: false }); }
  },
  dwaeji_galbi: (g) => {
    // Thớt gỗ tròn: thịt nướng thái dày sốt đỏ nâu bóng cháy cạnh, mặt cắt hồng nhạt, xà lách xoăn xanh, kimchi trong bát be, chén ssamjang đỏ, ít rau mầm
    mesh(g, G.cyl(0.22, 0.21, 0.03, 26), 0x8a5a30, { p: [0, 0.015, 0] });
    mesh(g, G.torus(0.22, 0.012, 5, 26), 0x6a4220, { p: [0, 0.03, 0], r: [Math.PI / 2, 0, 0], cast: false });
    for (let k = 0; k < 6; k++) {
      const m = group(g, { p: [-0.1 + k * 0.045, 0.06 + k * 0.002, 0.07 - k * 0.012], r: [0.2, 0.2, 0.04] });
      mesh(m, G.box(0.045, 0.06, 0.09), 0xe8c8b0, {}); // mặt cắt
      mesh(m, G.box(0.047, 0.014, 0.092), 0xb03a14, { p: [0, 0.034, 0] }); // sốt cháy cạnh
      mesh(m, G.box(0.047, 0.05, 0.016), 0x8a2a10, { p: [0, 0, -0.04], cast: false });
    }
    for (let k = 0; k < 9; k++) mesh(g, G.ico(0.045, 0), k % 3 ? 0x6ac43a : 0x4aa42a, { p: [-0.03 + (k % 4) * 0.05, 0.07 + (k % 3) * 0.015, -0.11 + (k >> 2) * 0.025], s: [1.4, 0.55, 1.1], r: [0, k, 0.2] });
    for (let k = 0; k < 4; k++) mesh(g, G.sphere(0.006, 4, 3), 0x7acf56, { p: [-0.03 + k * 0.02, 0.1, 0.0], cast: false });
    { const bw = group(g, { p: [-0.17, 0, -0.1] });
      mesh(bw, G.cyl(0.05, 0.04000000000000001, 0.034, 14), 0xf0ebe0, { p: [0, 0.027, 0] });
      mesh(bw, G.cyl(0.044000000000000004, 0.044000000000000004, 0.006, 14), 0xd8381e, { p: [0, 0.044, 0], cast: false }); }
    { const bw = group(g, { p: [0.15, 0, -0.14] });
      mesh(bw, G.cyl(0.04, 0.032, 0.034, 14), 0xf0ebe0, { p: [0, 0.027, 0] });
      mesh(bw, G.cyl(0.0352, 0.0352, 0.006, 14), 0xc02a14, { p: [0, 0.044, 0], cast: false }); }
  },
  jokbal: (g) => {
    // Bát gốm nâu: nền hẹ xanh, thịt giò thái lát cuộn hình hoa hồng da nâu bóng, khúc thịt xếp thẳng, miếng chân giò sẫm ở dưới, 2 ớt dài, 2 chén chấm
    mesh(g, G.cyl(0.23, 0.18, 0.05, 28), 0x5a4030, { p: [0, 0.025, 0] });
    mesh(g, G.torus(0.23, 0.01, 5, 28), 0x3a2a20, { p: [0, 0.05, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.2, 0.2, 0.008, 28), 0x3a2820, { p: [0, 0.046, 0], cast: false });
    for (let k = 0; k < 40; k++) mesh(g, G.box(0.004, 0.004, 0.07), k % 2 ? 0x4a9a2a : 0x5ab03a, { p: [Math.cos(k * 1.7) * 0.15 * ((k % 5) / 5 + 0.3), 0.056 + (k % 3) * 0.003, Math.sin(k * 1.7) * 0.15 * ((k % 5) / 5 + 0.3)], r: [0, k * 0.8, 0], cast: false });
    for (let k = 0; k < 8; k++) { // hàng lát cuộn
      const m = group(g, { p: [0.04 + k * 0.012, 0.075 + k * 0.002, -0.1 + k * 0.025], r: [0.2, 0.1, 0] });
      mesh(m, G.box(0.075, 0.03, 0.026), 0xe0b090, {});
      mesh(m, G.box(0.075, 0.012, 0.028), 0xa8582a, { p: [0, 0.018, 0], cast: false });
    }
    for (let k = 0; k < 8; k++) mesh(g, G.box(0.06, 0.03, 0.02), k % 2 ? 0xe8c8a8 : 0xf0d8c0, { p: [-0.1 + (k % 2) * 0.01, 0.07 + k * 0.001, -0.07 + k * 0.02], r: [0, 0.1, 0.1] }); // khúc thẳng
    for (let k = 0; k < 3; k++) mesh(g, G.sphere(0.025, 6, 5), k % 2 ? 0x6a3a22 : 0x8a4a28, { p: [-0.03 + k * 0.03, 0.07, 0.1 + (k % 2) * 0.01], s: [1.2, 0.8, 1], r: [0, k, 0] }); // chân giò
    mesh(g, G.capsule(0.008, 0.2), 0xd8201a, { p: [0.0, 0.08, -0.17], r: [0, 0.1, Math.PI / 2] });
    mesh(g, G.capsule(0.008, 0.16), 0x3a8a2a, { p: [-0.02, 0.08, -0.15], r: [0, -0.1, Math.PI / 2] });
    { const bw = group(g, { p: [-0.24, 0, 0] });
      mesh(bw, G.cyl(0.03, 0.024, 0.034, 14), 0xf0ebe0, { p: [0, 0.027, 0] });
      mesh(bw, G.cyl(0.0264, 0.0264, 0.006, 14), 0xf0c0b0, { p: [0, 0.044, 0], cast: false }); }
    { const bw = group(g, { p: [0.24, 0, 0] });
      mesh(bw, G.cyl(0.03, 0.024, 0.034, 14), 0xf0ebe0, { p: [0, 0.027, 0] });
      mesh(bw, G.cyl(0.0264, 0.0264, 0.006, 14), 0xc86a28, { p: [0, 0.044, 0], cast: false }); }
  },
  galbi_tang: (g) => {
    // Nồi đá đen có đế: nước dùng trong, 3 miếng sườn lộ xương trắng, củ cải trắng, hành lá khoanh
    mesh(g, G.cyl(0.19, 0.13, 0.1, 26), 0x1e1c1c, { p: [0, 0.05, 0] });
    mesh(g, G.torus(0.19, 0.009, 5, 26), 0x34302e, { p: [0, 0.1, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.2, 0.2, 0.012, 22), 0x2a2828, { p: [0, 0.006, 0] });
    mesh(g, G.cyl(0.175, 0.175, 0.006, 26), 0xe0d8a8, { p: [0, 0.098, 0], cast: false });
    for (const [x, z, r] of [[-0.06, -0.04, 0.2], [0.07, -0.02, 2.6], [0.0, 0.07, 1.4]]) {
      const m = group(g, { p: [x, 0.112, z], r: [0, r, 0.05] });
      mesh(m, G.box(0.1, 0.03, 0.045), 0x7a5a44, {});
      mesh(m, G.cyl(0.014, 0.014, 0.03, 8), 0xe8dcc0, { p: [0.055, 0, 0], r: [0, 0, Math.PI / 2], cast: false });
    }
    for (const [x, z] of [[-0.12, 0.05], [0.12, 0.06], [0.1, -0.1]]) mesh(g, G.box(0.04, 0.03, 0.04), 0xf4f2ea, { p: [x, 0.112, z], r: [0, x * 10, 0.1] });
    for (let k = 0; k < 9; k++) mesh(g, G.torus(0.012, 0.003, 4, 10), 0x4faa3e, { p: [Math.cos(k * 2.4) * 0.08, 0.116, Math.sin(k * 2.4) * 0.08], r: [Math.PI / 2, k, 0], cast: false });
    mesh(g, G.cyl(0.05, 0.04, 0.05, 14), 0xc8c8cc, { p: [0.27, 0.025, -0.06] }); // chén cơm
    mesh(g, G.sphere(0.042, 8, 6), 0xfdfcf6, { p: [0.27, 0.05, -0.06], s: [1, 0.5, 1], cast: false });
    { const bw = group(g, { p: [-0.25, 0, -0.08] });
      mesh(bw, G.cyl(0.04, 0.032, 0.034, 14), 0xf0ebe0, { p: [0, 0.027, 0] });
      mesh(bw, G.cyl(0.0352, 0.0352, 0.006, 14), 0xe8742a, { p: [0, 0.044, 0], cast: false }); }
  },
  jeyuk_bokkeum: (g) => {
    // Bát nâu sẫm: thịt ba chỉ xào sốt đỏ cam bóng, hành tây xắt cọng vàng, mè rắc, hành lá khoanh xanh trên đỉnh
    mesh(g, G.cyl(0.19, 0.13, 0.07, 26), 0x4a3a30, { p: [0, 0.035, 0] });
    mesh(g, G.torus(0.19, 0.008, 5, 26), 0x2e2420, { p: [0, 0.07, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.17, 0.17, 0.006, 26), 0x8a3a1a, { p: [0, 0.068, 0], cast: false });
    for (let k = 0; k < 10; k++) {
      const a = k * 0.63, rr = k < 7 ? 0.08 : 0.025;
      const m = group(g, { p: [Math.cos(a) * rr, 0.08 + (k > 6 ? 0.03 : 0), Math.sin(a) * rr], r: [0, a, 0.1 * Math.sin(k)] });
      mesh(m, G.box(0.07, 0.02, 0.04), k % 2 ? 0xc84a1c : 0xd8601c, {});
      mesh(m, G.box(0.05, 0.006, 0.03), 0xe8a050, { p: [0, 0.012, 0], cast: false });
    }
    for (let k = 0; k < 7; k++) mesh(g, G.torus(0.025, 0.004, 4, 10, 3), 0xe8a848, { p: [Math.cos(k * 2.2) * 0.09, 0.1 + (k % 3) * 0.004, Math.sin(k * 2.2) * 0.09], r: [Math.PI / 2 - 0.3, k, 0], cast: false });
    for (let k = 0; k < 18; k++) mesh(g, G.sphere(0.003, 3, 3), 0xf4e8c8, { p: [Math.cos(k * 2.4) * 0.07, 0.13, Math.sin(k * 2.4) * 0.07], cast: false });
    for (let k = 0; k < 6; k++) mesh(g, G.torus(0.011, 0.003, 4, 8), 0x56c04a, { p: [-0.02 + (k % 3) * 0.015, 0.14 + (k >> 1) * 0.004, -0.01 + (k % 2) * 0.015], r: [Math.PI / 2 - 0.3, k, 0], cast: false });
  },
  kkori_gomtang: (g) => {
    // Tô gốm đen: nước hầm trắng đục, thịt đuôi bò thái miếng, hành lá khoanh; chén cơm trắng + chén kimchi củ cải bên cạnh
    mesh(g, G.cyl(0.18, 0.12, 0.1, 26), 0x2a2624, { p: [0, 0.05, 0] });
    mesh(g, G.torus(0.18, 0.008, 5, 26), 0x403a36, { p: [0, 0.1, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.165, 0.165, 0.006, 26), 0xf0ead8, { p: [0, 0.098, 0], cast: false });
    for (let k = 0; k < 7; k++) mesh(g, G.box(0.045, 0.02, 0.035), k % 2 ? 0xb89478 : 0xa88468, { p: [Math.cos(k * 0.9) * 0.07, 0.108 + (k % 3) * 0.004, Math.sin(k * 0.9) * 0.07], r: [0, k, 0.1] });
    for (let k = 0; k < 12; k++) mesh(g, G.torus(0.01, 0.003, 4, 8), 0x56c04a, { p: [Math.cos(k * 2.4) * 0.09, 0.114, Math.sin(k * 2.4) * 0.09], r: [Math.PI / 2, k, 0], cast: false });
    mesh(g, G.cyl(0.05, 0.04, 0.05, 14), 0xc8c8cc, { p: [0.26, 0.025, -0.05] });
    mesh(g, G.sphere(0.042, 8, 6), 0xfdfcf6, { p: [0.26, 0.05, -0.05], s: [1, 0.5, 1], cast: false });
    { const kb = group(g, { p: [-0.24, 0, 0.1] });
      mesh(kb, G.cyl(0.05, 0.035, 0.04, 14), 0xf0ebe0, { p: [0, 0.02, 0] });
      for (let k = 0; k < 4; k++) mesh(kb, G.box(0.02, 0.016, 0.02), 0xe8742a, { p: [-0.015 + (k % 2) * 0.03, 0.045, -0.012 + (k >> 1) * 0.024], r: [0, k, 0] }); }
  },
  chili_shrimp: (g) => {
    // Khay mây đan: đĩa xanh nhạt viền đen, 8 con tôm cong xếp hoa phủ sốt ớt đỏ cam bóng, tỏi băm, lá bạc hà
    mesh(g, G.cyl(0.2, 0.19, 0.02, 24), 0xe6cd88, { p: [0, 0.01, 0] });
    mesh(g, G.torus(0.2, 0.007, 5, 24), 0xc8a85a, { p: [0, 0.02, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.17, 0.15, 0.012, 24), 0xdfe9ee, { p: [0, 0.026, 0] });
    mesh(g, G.torus(0.17, 0.005, 4, 24), 0x2a2e30, { p: [0, 0.032, 0], r: [Math.PI / 2, 0, 0], cast: false });
    for (let i = 0; i < 8; i++) {
      const a = i * 0.785;
      const sh = group(g, { p: [Math.cos(a) * 0.06, 0.04, Math.sin(a) * 0.06], r: [0, -a, 0] });
      mesh(sh, G.torus(0.032, 0.015, 7, 14, Math.PI * 1.5), i % 2 ? 0xd8541a : 0xe0662a, { r: [Math.PI / 2, 0, 0.4] }); // thân tôm cong
      mesh(sh, G.cone(0.014, 0.03, 4), 0xc8421a, { p: [0.04, 0, 0.01], r: [0, 0, -1.2] }); // đuôi
      mesh(sh, G.box(0.01, 0.006, 0.006), 0x6a2a14, { p: [-0.01, 0.02, 0.02], cast: false }); // tỏi
    }
    mesh(g, G.ico(0.02, 0), 0x56b04a, { p: [0.0, 0.066, 0.0], s: [1.3, 0.5, 1.1] }); // bạc hà
    mesh(g, G.ico(0.014, 0), 0x56b04a, { p: [0.02, 0.07, 0.015], s: [1.3, 0.5, 1.1] });
  },
  stir_squid: (g) => {
    // Đĩa trắng: mực khứa hoa cuộn tròn xào sa tế vàng cam, hành tím lát cong, ngò
    mesh(g, G.cyl(0.19, 0.17, 0.014, 24), 0xfaf8f2, { p: [0, 0.007, 0] });
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4;
      const r = i < 3 ? 0.03 : 0.08;
      const q = group(g, { p: [Math.cos(a) * r, 0.034 + (i < 3 ? 0.025 : (i % 3) * 0.008), Math.sin(a) * r], r: [i, a, Math.sin(i) * 0.6] });
      mesh(q, G.capsule(0.025, 0.04), i % 2 ? 0xf2a63a : 0xe8902a, { r: [0, 0, Math.PI / 2], s: [1, 1, 1.1] }); // mực cuộn
      for (let k = 0; k < 3; k++) mesh(q, G.torus(0.024, 0.003, 4, 10), 0xd87a1c, { p: [-0.012 + k * 0.012, 0, 0], r: [0, Math.PI / 2, 0], cast: false }); // đường khứa
      mesh(q, G.box(0.012, 0.004, 0.008), 0xb8281a, { p: [0, 0.025, 0], cast: false }); // sa tế
    }
    for (const [x, z, r] of [[0.1, -0.06, 0.4], [-0.1, 0.07, -0.8]]) mesh(g, G.torus(0.04, 0.005, 4, 12, Math.PI * 1.1), 0x9a4a8a, { p: [x, 0.07, z], r: [Math.PI / 2 - 0.4, 0, r] }); // hành tím
    for (const [x, z] of [[0.0, -0.02], [0.02, 0.02], [-0.02, 0.01]]) mesh(g, G.ico(0.018, 0), 0x3f8f3a, { p: [x, 0.09, z], s: [1.3, 0.5, 1], cast: false }); // ngò
  },
  chicken_curry: (g) => {
    // Tô sứ trắng trên đế cói: cà ri cam đỏ, đùi gà vàng, khoai, cà rốt, cà tím; cuộn bún tàu, ổ bánh mì + lát bánh mì bên cạnh; chén ớt
    mesh(g, G.cyl(0.19, 0.18, 0.01, 24), 0xc8b088, { p: [0, 0.005, 0] });
    mesh(g, G.cyl(0.15, 0.1, 0.085, 22), 0xfaf8f2, { p: [-0.02, 0.052, 0] });
    mesh(g, G.torus(0.15, 0.007, 5, 22), 0xe8e2d4, { p: [-0.02, 0.095, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.138, 0.138, 0.006, 22), 0xe0501a, { p: [-0.02, 0.093, 0], cast: false }); // cà ri
    mesh(g, G.capsule(0.022, 0.08), 0xe8b04a, { p: [-0.04, 0.108, -0.02], r: [0, 0.6, Math.PI / 2 - 0.3] }); // đùi gà
    mesh(g, G.sphere(0.036, 10, 8), 0xe0a040, { p: [-0.08, 0.112, 0.01], s: [1.2, 0.8, 1] });
    mesh(g, G.sphere(0.01, 6, 5), 0xf4e4c0, { p: [0.0, 0.106, -0.05] }); // đầu xương
    for (const [x, z] of [[-0.095, -0.05], [-0.01, -0.09]]) mesh(g, G.box(0.035, 0.03, 0.035), 0xf0b448, { p: [x, 0.108, z], r: [0, x * 12, 0.3] }); // khoai
    for (const [x, z] of [[-0.06, -0.09], [-0.02, 0.06]]) mesh(g, G.cyl(0.018, 0.018, 0.03, 8), 0xe8601c, { p: [x, 0.105, z], r: [0.3, x * 10, 0.3] }); // cà rốt
    mesh(g, G.box(0.05, 0.02, 0.025), 0x3a2230, { p: [0.04, 0.105, -0.085], r: [0, 0.3, 0.3] }); // cà tím
    for (let i = 0; i < 6; i++) mesh(g, G.torus(0.02 + (i % 3) * 0.012, 0.004, 4, 14), 0xf8e8b0, { p: [0.04 + Math.cos(i) * 0.01, 0.097 + i * 0.003, 0.05], r: [Math.PI / 2 + Math.sin(i) * 0.2, Math.cos(i) * 0.2, i], cast: false }); // bún tàu
    mesh(g, G.capsule(0.032, 0.14), 0xe0a050, { p: [0.0, 0.03, 0.17], r: [0, 0.1, Math.PI / 2], s: [1, 0.7, 1] }); // bánh mì
    mesh(g, G.box(0.1, 0.004, 0.02), 0xf8eed8, { p: [0.0, 0.052, 0.165], r: [0, 0.1, 0], cast: false });
    mesh(g, G.cyl(0.04, 0.04, 0.012, 12), 0xfaf3e0, { p: [-0.17, 0.02, 0.14], r: [0.5, 0, 0.3] }); // lát bánh mì
    mesh(g, G.cyl(0.03, 0.022, 0.016, 10), 0xe8eaf0, { p: [-0.18, 0.008, -0.14] }); // chén ớt
    mesh(g, G.capsule(0.005, 0.035), 0xe5322a, { p: [-0.18, 0.02, -0.14], r: [0, 0.5, Math.PI / 2], cast: false });
  },
  shaking_beef: (g) => {
    // Đĩa trắng: bò cắt hạt lựu nâu cháy cạnh rắc tiêu, ớt chuông đỏ-vàng-xanh, 3 lát cà chua bên phải, xà lách, khoai chiên lượn, ngò
    mesh(g, G.cyl(0.2, 0.18, 0.014, 26), 0xfaf8f2, { p: [0, 0.007, 0] });
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4;
      const r = i < 4 ? 0.025 : i < 10 ? 0.06 : 0.095;
      mesh(g, G.box(0.034, 0.03, 0.034), i % 3 ? 0x6a3a22 : 0x4a2412, { p: [-0.02 + Math.cos(a) * r, 0.03 + (i < 4 ? 0.026 : i < 10 ? 0.012 : 0), Math.sin(a) * r], r: [Math.sin(i) * 0.4, i * 1.3, Math.cos(i) * 0.4] });
    }
    for (let k = 0; k < 8; k++) mesh(g, G.box(0.03, 0.01, 0.024), [0xe5322a, 0xf4c42a, 0x6aaa3a][k % 3], { p: [-0.02 + Math.cos(k * 2.8) * 0.08, 0.05 + (k % 2) * 0.01, Math.sin(k * 2.8) * 0.08], r: [0, k, 0.3] }); // ớt chuông
    for (let i = 0; i < 3; i++) {
      mesh(g, G.cyl(0.04, 0.04, 0.008, 14), 0xe5322a, { p: [0.12 + i * 0.012, 0.03 + i * 0.01, -0.04 + i * 0.05], r: [0.45, 0, 0] }); // cà chua
      mesh(g, G.cyl(0.032, 0.032, 0.002, 12), 0xf08a6a, { p: [0.12 + i * 0.012, 0.037 + i * 0.01, -0.04 + i * 0.05], r: [0.45, 0, 0], cast: false });
    }
    for (let k = 0; k < 4; k++) mesh(g, G.ico(0.035, 1), k % 2 ? 0x5fae3a : 0x7cc35c, { p: [0.14 + (k % 2) * 0.03, 0.03 + k * 0.004, 0.06 + k * 0.025], s: [1.2, 0.5, 1], r: [k, k, 0] }); // xà lách
    for (let k = 0; k < 6; k++) mesh(g, G.box(0.075, 0.012, 0.014), k % 2 ? 0xf0b030 : 0xe8a428, { p: [-0.11 + k * 0.012, 0.025 + k * 0.004, -0.13 + k * 0.004], r: [0, 0.5 + k * 0.1, 0.1] }); // khoai chiên
    for (const [x, z] of [[-0.15, 0.06], [0.0, 0.14]]) mesh(g, G.ico(0.02, 0), 0x3f8f3a, { p: [x, 0.03, z], s: [1.3, 0.5, 1], cast: false }); // ngò
  },
  // ----- Quán Việt (thêm ở Giai đoạn 2) -----
  com_tam: (g) => {
    // Đĩa sứ kem chấm xanh: cơm đắp trứng ốp la, 3 lát sườn nướng thấm mỡ hành, chả trứng hấp vàng, đồ chua, bì sợi
    mesh(g, G.cyl(0.19, 0.16, 0.014, 24), 0xf4ecd8, { p: [0, 0.007, 0] });
    for (let k = 0; k < 16; k++) mesh(g, G.cyl(0.011, 0.011, 0.002, 8), 0x2a4a9a, { p: [Math.cos(k * 0.3927) * 0.168, 0.0145, Math.sin(k * 0.3927) * 0.168], cast: false }); // chấm xanh
    mesh(g, G.cyl(0.075, 0.08, 0.04, 18), 0xfaf6ea, { p: [0.02, 0.034, -0.015] }); // cơm
    friedEgg(g, 0.025, 0.056, -0.02, 0.8);
    for (let i = 0; i < 3; i++) {
      mesh(g, G.box(0.1, 0.03, 0.04), i % 2 ? 0x6a3418 : 0x7e4220, { p: [-0.085, 0.03 + i * 0.002, -0.04 + i * 0.042], r: [0.0, -0.15 + i * 0.05, 0.1] }); // sườn
      mesh(g, G.box(0.098, 0.003, 0.036), 0xe8c898, { p: [-0.085, 0.047 + i * 0.002, -0.04 + i * 0.042], r: [0, -0.15 + i * 0.05, 0.1], cast: false });
    }
    for (let k = 0; k < 8; k++) mesh(g, G.cyl(0.004, 0.004, 0.012, 5), k % 3 ? 0x4faa3e : 0xe8f0c0, { p: [-0.07 + k * 0.008, 0.05 + (k % 2) * 0.004, -0.0 + Math.sin(k) * 0.01], r: [Math.PI / 2, k, 0], cast: false }); // mỡ hành
    mesh(g, G.box(0.075, 0.03, 0.045), 0xd8a878, { p: [0.095, 0.03, 0.08], r: [0, -0.4, 0] }); // chả trứng
    mesh(g, G.box(0.077, 0.006, 0.047), 0xf2c418, { p: [0.095, 0.047, 0.08], r: [0, -0.4, 0], cast: false });
    for (let k = 0; k < 7; k++) mesh(g, G.box(0.05, 0.003, 0.005), k % 2 ? 0xf08a2a : 0xf8f4e8, { p: [-0.02 + (k % 3) * 0.008, 0.026 + (k % 3) * 0.005, -0.1 + (k % 4) * 0.01], r: [0, 0.6 + k * 0.2, 0.1], cast: false }); // đồ chua
    for (let k = 0; k < 10; k++) mesh(g, G.box(0.028, 0.003, 0.005), 0xe8c88a, { p: [0.11 + Math.cos(k) * 0.02, 0.03 + (k % 3) * 0.004, -0.02 + Math.sin(k * 1.7) * 0.03], r: [0, k * 0.8, 0.2], cast: false }); // bì
  },
  hu_tieu_go: (g) => {
    // Tô nhựa vàng cam: nước trong, bún/hủ tiếu trắng cuộn, 3 lát thịt luộc lớn, hành lá chất xanh, ụ sa tế đỏ, hành phi; đũa + muỗng bên trái
    mesh(g, G.cyl(0.17, 0.11, 0.08, 22), 0xf0a21a, { p: [0, 0.04, 0] });
    mesh(g, G.torus(0.17, 0.008, 5, 22), 0xe08a10, { p: [0, 0.08, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.15, 0.15, 0.006, 22), 0xe8d9a0, { p: [0, 0.078, 0], cast: false }); // nước dùng
    for (let i = 0; i < 6; i++) mesh(g, G.torus(0.03 + (i % 3) * 0.02, 0.005, 4, 14), 0xfffaf0, { p: [-0.01 + Math.cos(i) * 0.02, 0.085 + i * 0.002, Math.sin(i * 1.4) * 0.02], r: [Math.PI / 2 + Math.sin(i) * 0.3, Math.cos(i) * 0.3, i], cast: false }); // bún
    for (const [x, z, r] of [[-0.03, 0.05, 0.3], [0.05, 0.0, -0.4], [0.01, -0.06, 0.1]]) mesh(g, G.box(0.065, 0.008, 0.04), 0xf2e4d4, { p: [x, 0.098, z], r: [0, r, 0.1] }); // thịt luộc
    chiveScatter(g, 0.0, 0.0, 0.12, 0.101, 26, 8);
    mesh(g, G.ico(0.02, 0), 0xb83a1c, { p: [0.0, 0.108, -0.01], s: [1.4, 0.5, 1], cast: false }); // sa tế
    for (const dz of [0, 0.014]) mesh(g, G.cyl(0.004, 0.004, 0.2, 5), 0xd9b070, { p: [-0.17, 0.082 + dz * 0.3, 0.02 + dz], r: [0, 0.15, Math.PI / 2 - 0.15] }); // đũa
    mesh(g, G.cyl(0.012, 0.012, 0.16, 6), 0xc8cdd2, { p: [-0.17, 0.082, 0.07], r: [0, 0.1, Math.PI / 2 - 0.1], cast: false }); // muỗng
  },
  hu_tieu: (g) => {
    // Tô sứ xanh nhạt trên nệm cói: bánh hủ tiếu trắng, 3 tôm cam trắng, thịt luộc + gan, thịt băm, trứng cút, đậu hũ chiên, hành, ngò, ớt; chén chanh + chén tóp mỡ
    mesh(g, G.cyl(0.18, 0.12, 0.09, 24), 0xdce8ec, { p: [0, 0.045, 0] });
    mesh(g, G.torus(0.18, 0.008, 5, 24), 0xc4d6dc, { p: [0, 0.09, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.165, 0.165, 0.006, 24), 0xe8dcb0, { p: [0, 0.088, 0], cast: false });
    for (let i = 0; i < 8; i++) mesh(g, G.torus(0.03 + (i % 3) * 0.02, 0.006, 4, 14), 0xfffdf6, { p: [0.03 + Math.cos(i) * 0.03, 0.094 + i * 0.002, 0.07 + Math.sin(i * 1.4) * 0.025], r: [Math.PI / 2 + Math.sin(i) * 0.3, Math.cos(i) * 0.3, i], cast: false }); // hủ tiếu
    for (let i = 0; i < 3; i++) {
      mesh(g, G.capsule(0.017, 0.07), 0xf4893a, { p: [-0.1, 0.104 + i * 0.002, -0.03 + i * 0.04], r: [0, -0.2, Math.PI / 2], s: [1, 1, 1.15] }); // tôm
      mesh(g, G.box(0.05, 0.004, 0.006), 0xfdf0e0, { p: [-0.1, 0.12 + i * 0.002, -0.03 + i * 0.04], r: [0, 0.1, 0], cast: false });
    }
    for (let i = 0; i < 3; i++) mesh(g, G.box(0.08, 0.008, 0.04), i % 2 ? 0xc9a98e : 0xe3c8aa, { p: [0.03 + i * 0.01, 0.1 + i * 0.003, -0.075 + i * 0.012], r: [0, 0.1 * i, 0.1] }); // thịt luộc
    for (const [x, z] of [[0.09, -0.03], [0.1, 0.0], [0.09, 0.03]]) mesh(g, G.box(0.03, 0.008, 0.035), 0x6a4a3a, { p: [x, 0.102, z], r: [0, 0.4, 0.2] }); // gan
    for (let k = 0; k < 16; k++) mesh(g, G.sphere(0.011, 5, 4), 0xd8c4a6, { p: [-0.005 + Math.cos(k * 2.4) * 0.03, 0.104 + (k % 3) * 0.005, -0.015 + Math.sin(k * 2.4) * 0.025], cast: false }); // thịt băm
    for (const [x, z] of [[-0.09, 0.07], [-0.06, 0.1], [-0.03, 0.085]]) { // trứng cút
      mesh(g, G.sphere(0.014, 6, 5), 0xfffdf6, { p: [x, 0.1, z], s: [1, 0.6, 1.2] });
      mesh(g, G.sphere(0.008, 5, 4), 0xffc41c, { p: [x, 0.106, z], s: [1, 0.5, 1], cast: false });
    }
    for (const [x, z] of [[0.06, -0.01], [0.075, 0.045]]) mesh(g, G.box(0.02, 0.018, 0.02), 0xe0a838, { p: [x, 0.108, z], r: [0.2, x * 10, 0] }); // đậu hũ chiên
    for (let k = 0; k < 3; k++) mesh(g, G.cyl(0.005, 0.005, 0.06, 5), 0x4f9a3a, { p: [0.03, 0.098 + k * 0.004, 0.115 + k * 0.01], r: [0, 0, Math.PI / 2], cast: false }); // hẹ
    for (const [x, z] of [[-0.03, -0.03], [0.02, 0.02]]) mesh(g, G.ico(0.014, 0), 0x3f8f3a, { p: [x, 0.108, z], s: [1.3, 0.6, 1], cast: false }); // ngò
    for (const [x, z] of [[-0.02, 0.0], [0.06, 0.07], [-0.07, -0.07]]) mesh(g, G.torus(0.006, 0.002, 4, 8), 0xe5322a, { p: [x, 0.11, z], r: [Math.PI / 2, 0, 0], cast: false }); // ớt
    const lm = group(g, { p: [0.19, 0, -0.14] });
    mesh(lm, G.cyl(0.03, 0.022, 0.016, 10), 0xf4f0e8, { p: [0, 0.008, 0] });
    mesh(lm, G.cyl(0.02, 0.02, 0.012, 10), 0xc8e83a, { p: [0, 0.022, 0], r: [0.4, 0, 0] }); // chanh
    const tp = group(g, { p: [-0.2, 0, -0.14] });
    mesh(tp, G.cyl(0.04, 0.03, 0.025, 12), 0xf0ece4, { p: [0, 0.0125, 0] });
    for (let k = 0; k < 4; k++) mesh(tp, G.box(0.022, 0.016, 0.018), 0xd8a860, { p: [Math.cos(k * 1.6) * 0.012, 0.03, Math.sin(k * 1.6) * 0.012], r: [k, k, 0] }); // tóp mỡ
  },
  mi_go: (g) => {
    // Tô nhựa vàng: mì trứng vàng cuộn, khúc sườn heo luộc có xương, vài lát thịt, xà lách xoăn bên trái, ớt cam khoanh, hành lá + hành phi; đũa gỗ
    mesh(g, G.cyl(0.17, 0.11, 0.08, 22), 0xf0a21a, { p: [0, 0.04, 0] });
    mesh(g, G.torus(0.17, 0.008, 5, 22), 0xe08a10, { p: [0, 0.08, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.15, 0.15, 0.006, 22), 0xe8d9a0, { p: [0, 0.078, 0], cast: false });
    for (let i = 0; i < 7; i++) mesh(g, G.torus(0.03 + (i % 3) * 0.02, 0.0055, 4, 14), 0xf0cc62, { p: [0.03 + Math.cos(i) * 0.025, 0.085 + i * 0.002, Math.sin(i * 1.4) * 0.025], r: [Math.PI / 2 + Math.sin(i) * 0.3, Math.cos(i) * 0.3, i], cast: false }); // mì
    mesh(g, G.box(0.06, 0.04, 0.05), 0xcfc0ae, { p: [0.07, 0.108, -0.06], r: [0, 0.3, 0.1] }); // sườn
    mesh(g, G.box(0.03, 0.03, 0.045), 0xf2ead8, { p: [0.11, 0.106, -0.05], r: [0, 0.3, 0.1] }); // xương
    for (const [x, z] of [[0.0, 0.03], [0.04, 0.07]]) mesh(g, G.box(0.05, 0.008, 0.04), 0xf2ead8, { p: [x, 0.1, z], r: [0, x * 8, 0.1] });
    for (let k = 0; k < 5; k++) mesh(g, G.ico(0.03, 0), k % 2 ? 0x7cc35c : 0x5aa83e, { p: [-0.1 + (k % 2) * 0.03, 0.1 + k * 0.007, -0.02 + k * 0.025], s: [1, 0.55, 1], r: [k, k, 0], cast: false }); // xà lách
    for (const [x, z, r] of [[-0.03, 0.05, 0.4], [0.0, 0.065, -0.5]]) mesh(g, G.torus(0.014, 0.004, 4, 10, Math.PI * 1.2), 0xf2662a, { p: [x, 0.106, z], r: [Math.PI / 2, 0, r], cast: false }); // ớt
    chiveScatter(g, 0.02, 0.02, 0.12, 0.101, 24, 9);
    for (const dz of [0, 0.014]) mesh(g, G.cyl(0.0045, 0.0045, 0.2, 5), 0x6a3a22, { p: [0.17, 0.1, 0.03 + dz], r: [0, -0.2, Math.PI / 2 + 0.15] }); // đũa
  },
  hoanh_thanh_nuoc: (g) => {
    // Tô sứ xanh mơ viền cam: nước trong hổ phách, sợi mì vàng, 6 viên hoành thánh nhăn, 2 cọng cải xanh hai bên, hành lá thái; muỗng sứ trắng
    mesh(g, G.cyl(0.17, 0.1, 0.09, 22), 0xc8e6b8, { p: [0, 0.045, 0] });
    mesh(g, G.torus(0.17, 0.007, 5, 22), 0xc88a52, { p: [0, 0.09, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.155, 0.155, 0.006, 22), 0xd8a840, { p: [0, 0.088, 0], cast: false });
    for (let i = 0; i < 6; i++) mesh(g, G.torus(0.03 + (i % 3) * 0.02, 0.0045, 4, 14), 0xf0cf6a, { p: [Math.cos(i) * 0.03, 0.092 + i * 0.001, Math.sin(i * 1.4) * 0.03], r: [Math.PI / 2 + Math.sin(i) * 0.3, Math.cos(i) * 0.3, i], cast: false }); // mì
    for (const [x, z, r] of [[-0.05, -0.04, 0.3], [0.04, -0.06, 2.2], [0.075, 0.0, 4.1], [-0.03, 0.045, 1], [0.03, 0.07, 3], [-0.09, 0.01, 5]]) wonton2(g, x, 0.108, z, r);
    for (const sx of [-1, 1]) {
      mesh(g, G.ico(0.04, 1), 0x2f6a2a, { p: [sx * 0.11, 0.1, 0.03], s: [1.6, 0.35, 0.8], r: [0, sx * 0.7, 0.1 * sx] }); // lá cải
      mesh(g, G.cyl(0.006, 0.006, 0.08, 5), 0x8fc050, { p: [sx * 0.11, 0.098, 0.03], r: [0, 0, Math.PI / 2], cast: false });
    }
    for (let k = 0; k < 9; k++) mesh(g, G.torus(0.007, 0.003, 4, 8), 0x62b84a, { p: [Math.cos(k * 2.3) * 0.04, 0.124 + (k % 2) * 0.004, Math.sin(k * 2.3) * 0.04], r: [Math.PI / 2, 0, 0], cast: false }); // hành
    mesh(g, G.cyl(0.015, 0.012, 0.01, 8), 0xfaf6ee, { p: [0.04, 0.14, -0.01], r: [0.5, 0, 0.5] }); // muỗng sứ
    mesh(g, G.cyl(0.008, 0.008, 0.1, 6), 0xfaf6ee, { p: [0.08, 0.17, -0.04], r: [0.3, 0, 0.9] });
  },
  hoanh_thanh_kho: (g) => {
    // Tô men xanh rêu: hoành thánh nhăn vàng nhạt chất đống, sốt dầu ớt nâu đỏ rưới + mè rắc; muỗng chan sốt
    mesh(g, G.cyl(0.16, 0.1, 0.08, 22), 0x2f6a3a, { p: [0, 0.04, 0] });
    mesh(g, G.torus(0.16, 0.008, 5, 22), 0x3f8248, { p: [0, 0.08, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.145, 0.145, 0.006, 22), 0xe4d38a, { p: [0, 0.078, 0], cast: false });
    for (let i = 0; i < 9; i++) {
      const a = i * 2.2;
      const r = i < 3 ? 0.025 : 0.08;
      wonton2(g, Math.cos(a) * r, 0.1 + (i < 3 ? 0.02 : 0) + (i % 2) * 0.006, Math.sin(a) * r, a, i % 2 ? 0xe8e0a0 : 0xf0ebb4);
    }
    for (let k = 0; k < 8; k++) mesh(g, G.sphere(0.012, 6, 4), 0x7a2a14, { p: [Math.cos(k * 1.9) * 0.07, 0.125 + (k % 3) * 0.004, Math.sin(k * 1.9) * 0.07], s: [1.6, 0.4, 1.1], cast: false }); // dầu ớt
    for (let k = 0; k < 20; k++) mesh(g, G.sphere(0.0028, 3, 3), 0xfff0c8, { p: [Math.cos(k * 1.3) * (0.02 + (k % 4) * 0.02), 0.128 + (k % 3) * 0.003, Math.sin(k * 1.3) * (0.02 + (k % 4) * 0.02)], cast: false }); // mè
    mesh(g, G.cyl(0.03, 0.025, 0.008, 10), 0xd8d4cc, { p: [0.12, 0.14, -0.08], r: [0.3, 0, 0.3] }); // muỗng
    mesh(g, G.cyl(0.005, 0.005, 0.12, 5), 0xd8d4cc, { p: [0.17, 0.12, -0.04], r: [0.2, 0.5, 1.1] });
  },
  hu_tieu_kho: (g) => {
    // 2 tô nhựa xanh lá: tô khô hủ tiếu trắng phủ hành lá + hành phi + giá; tô nước lèo kèm thịt luộc, viên thịt; chanh bên cạnh
    const dry = group(g, { p: [-0.02, 0, 0.07] });
    mesh(dry, G.cyl(0.14, 0.09, 0.07, 22), 0x7ccc3a, { p: [0, 0.035, 0] });
    mesh(dry, G.torus(0.14, 0.007, 5, 22), 0x62b02a, { p: [0, 0.07, 0], r: [Math.PI / 2, 0, 0], cast: false });
    for (let i = 0; i < 8; i++) mesh(dry, G.torus(0.025 + (i % 4) * 0.02, 0.005, 4, 14), 0xfffaf0, { p: [Math.cos(i) * 0.03, 0.075 + i * 0.003, Math.sin(i * 1.4) * 0.03], r: [Math.PI / 2 + Math.sin(i) * 0.3, Math.cos(i) * 0.3, i], cast: false });
    chiveScatter(dry, 0, 0, 0.1, 0.092, 26, 10);
    for (let k = 0; k < 6; k++) mesh(dry, G.cyl(0.002, 0.002, 0.05, 4), 0xfffdf0, { p: [Math.cos(k * 1.9) * 0.05, 0.1, Math.sin(k * 1.9) * 0.05], r: [k, k, 1], cast: false }); // giá
    const soup = group(g, { p: [0.0, 0, -0.1] });
    mesh(soup, G.cyl(0.11, 0.07, 0.06, 20), 0x7ccc3a, { p: [0, 0.03, 0] });
    mesh(soup, G.cyl(0.1, 0.1, 0.006, 20), 0xe8d9a0, { p: [0, 0.058, 0], cast: false });
    for (const [x, z] of [[-0.03, 0.0], [0.0, 0.03]]) mesh(soup, G.box(0.05, 0.006, 0.035), 0xf2e4d4, { p: [x, 0.065, z], r: [0, x * 10, 0.1], cast: false });
    for (const [x, z] of [[0.04, -0.03], [0.05, 0.02], [0.02, -0.05]]) mesh(soup, G.sphere(0.02, 8, 6), 0xd9c4a4, { p: [x, 0.07, z] }); // viên
    chiveScatter(soup, 0, 0, 0.08, 0.066, 12, 3);
    mesh(g, G.cyl(0.03, 0.03, 0.02, 10), 0xd8e83a, { p: [0.16, 0.012, 0.1] }); // chanh
  },
  mi_kho: (g) => {
    // Tô đen mì trứng vàng khô trộn hành lá + hành phi; tô nước lèo sứ viền xanh kèm thịt, viên; rổ tre xà lách
    const dry = group(g, { p: [0.0, 0, 0.05] });
    mesh(dry, G.cyl(0.15, 0.1, 0.07, 22), 0x1a1a1c, { p: [0, 0.035, 0] });
    mesh(dry, G.torus(0.15, 0.007, 5, 22), 0x2a2a2c, { p: [0, 0.07, 0], r: [Math.PI / 2, 0, 0], cast: false });
    for (let i = 0; i < 9; i++) mesh(dry, G.torus(0.025 + (i % 4) * 0.02, 0.0055, 4, 14), 0xf0c85a, { p: [Math.cos(i) * 0.03, 0.074 + i * 0.003, Math.sin(i * 1.4) * 0.03], r: [Math.PI / 2 + Math.sin(i) * 0.3, Math.cos(i) * 0.3, i], cast: false });
    chiveScatter(dry, 0, 0, 0.1, 0.094, 24, 10);
    const soup = group(g, { p: [0.1, 0, -0.1] });
    mesh(soup, G.cyl(0.085, 0.055, 0.05, 18), 0xfaf8f2, { p: [0, 0.025, 0] });
    mesh(soup, G.torus(0.085, 0.004, 4, 18), 0x3a58a8, { p: [0, 0.05, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(soup, G.cyl(0.078, 0.078, 0.005, 18), 0xe8d9a0, { p: [0, 0.048, 0], cast: false });
    mesh(soup, G.sphere(0.02, 8, 6), 0xf6f0e0, { p: [0.025, 0.056, 0.0] });
    chiveScatter(soup, 0, 0, 0.06, 0.054, 10, 2);
    const bk = group(g, { p: [-0.14, 0, -0.1] });
    mesh(bk, G.cyl(0.07, 0.05, 0.03, 12), 0xd8b36a, { p: [0, 0.015, 0] });
    for (let k = 0; k < 6; k++) mesh(bk, G.ico(0.03, 0), k % 2 ? 0x7cc35c : 0x5aa83e, { p: [Math.cos(k * 1.1) * 0.035, 0.04 + (k % 2) * 0.01, Math.sin(k * 1.1) * 0.035], s: [1, 0.7, 1], r: [k, k, 0] });
  },
  bun_bo: (g) => {
    // Tô sứ trắng lớn: nước dùng cam đỏ, bún sợi to, giò heo, bắp bò thái, huyết tím sẫm, chả vàng, hành tím, ngò, sa tế đỏ, chanh xanh
    mesh(g, G.cyl(0.18, 0.12, 0.1, 24), 0xfaf8f2, { p: [0, 0.05, 0] });
    mesh(g, G.torus(0.18, 0.008, 5, 24), 0xeee9df, { p: [0, 0.1, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.165, 0.165, 0.006, 24), 0xe8761a, { p: [0, 0.098, 0], cast: false }); // nước dùng
    for (let i = 0; i < 9; i++) mesh(g, G.torus(0.03 + (i % 3) * 0.02, 0.007, 4, 14), 0xfdf8ea, { p: [-0.02 + Math.cos(i * 1.3) * 0.04, 0.104 + (i % 3) * 0.003, 0.02 + Math.sin(i * 1.3) * 0.04], r: [Math.PI / 2 + Math.sin(i) * 0.3, Math.cos(i) * 0.3, i], cast: false }); // bún
    for (let i = 0; i < 3; i++) mesh(g, G.sphere(0.035, 8, 6), 0x9a7a62, { p: [-0.07 + i * 0.03, 0.112, -0.07 + (i % 2) * 0.03], s: [1.1, 0.8, 1] }); // giò heo
    mesh(g, G.box(0.065, 0.018, 0.045), 0xe2c0a8, { p: [-0.07, 0.122, 0.0], r: [0, 0.2, 0.1] });
    mesh(g, G.box(0.08, 0.016, 0.06), 0x6a4a3a, { p: [0.07, 0.112, -0.07], r: [0, 0.3, 0.1] }); // bắp bò
    mesh(g, G.box(0.07, 0.014, 0.05), 0x8a5a44, { p: [0.08, 0.124, -0.06], r: [0, 0.2, 0.15], cast: false });
    mesh(g, G.box(0.05, 0.03, 0.045), 0x5a2030, { p: [0.095, 0.115, 0.03], r: [0, 0.4, 0.05] }); // huyết
    mesh(g, G.box(0.04, 0.025, 0.035), 0x4a1a28, { p: [0.11, 0.108, 0.075], r: [0, 0.2, 0.05] });
    for (const [x, z] of [[-0.09, 0.05], [-0.03, -0.1]]) mesh(g, G.ico(0.032, 1), 0xe8d8a0, { p: [x, 0.112, z], s: [1.2, 0.7, 1] }); // chả
    mesh(g, G.ico(0.016, 0), 0xb8281a, { p: [0.0, 0.118, -0.01], s: [1.4, 0.7, 1] }); // sa tế
    for (let k = 0; k < 6; k++) mesh(g, G.torus(0.012, 0.002, 4, 10), 0xa85a3a, { p: [-0.02 + k * 0.003, 0.118 + k * 0.002, 0.03 + k * 0.002], r: [Math.PI / 2 + k * 0.1, k, 0], cast: false }); // hành tím
    for (const [x, z] of [[0.04, 0.0], [0.02, 0.04], [-0.01, 0.03]]) mesh(g, G.ico(0.02, 0), 0x3f8f3a, { p: [x, 0.12, z], s: [1.3, 0.5, 1], cast: false }); // ngò
    mesh(g, G.cone(0.03, 0.05, 3), 0xb8d838, { p: [-0.11, 0.115, -0.07], r: [Math.PI / 2, 0, 0.8] }); // chanh
  },
  com_gia_dinh: (g) => {
    // Mẹt tre tròn: nồi cơm nhôm 2 quai, đĩa trứng chiên vàng, đĩa rau dớn xanh, bát trứng luộc ngâm nước tương + ớt, đậu sốt cà, tô canh rau xanh có đậu hũ, đũa
    mesh(g, G.cyl(0.2, 0.2, 0.014, 26), 0xc09a5e, { p: [0, 0.007, 0] });
    mesh(g, G.torus(0.2, 0.008, 5, 26), 0xe0c070, { p: [0, 0.014, 0], r: [Math.PI / 2, 0, 0], cast: false });
    const plate = (x: number, z: number, r: number): void => {
      mesh(g, G.cyl(r, r * 0.8, 0.012, 16), 0xf6f4ee, { p: [x, 0.02, z] });
      mesh(g, G.torus(r, 0.006, 4, 16), 0x2a4a9a, { p: [x, 0.026, z], r: [Math.PI / 2, 0, 0], cast: false });
    };
    plate(-0.09, -0.08, 0.065); // trứng chiên
    mesh(g, G.cyl(0.055, 0.055, 0.012, 14), 0xf4b82a, { p: [-0.09, 0.034, -0.08], s: [1, 1, 0.95] });
    for (let k = 0; k < 8; k++) mesh(g, G.box(0.01, 0.003, 0.004), 0x4faa3e, { p: [-0.09 + Math.cos(k * 2.4) * 0.035, 0.041, -0.08 + Math.sin(k * 2.4) * 0.035], r: [0, k, 0], cast: false });
    plate(-0.12, 0.04, 0.065); // rau dớn
    for (let k = 0; k < 10; k++) mesh(g, G.torus(0.014 + (k % 3) * 0.008, 0.003, 4, 10), 0x2f8a3a, { p: [-0.12 + Math.cos(k * 1.9) * 0.025, 0.038 + (k % 3) * 0.004, 0.04 + Math.sin(k * 1.9) * 0.025], r: [k, k * 0.6, 0], cast: false });
    plate(0.0, 0.0, 0.05); // trứng luộc
    mesh(g, G.cyl(0.04, 0.04, 0.005, 12), 0xb8641c, { p: [0, 0.03, 0], cast: false });
    for (const dz of [-0.014, 0.014]) {
      mesh(g, G.sphere(0.017, 8, 6), 0xfffdf6, { p: [0, 0.036, dz], s: [1.2, 0.7, 0.9] });
      mesh(g, G.sphere(0.009, 6, 5), 0xffb81c, { p: [0, 0.042, dz], s: [1, 0.5, 1], cast: false });
    }
    plate(0.0, 0.115, 0.065); // đậu sốt cà
    mesh(g, G.cyl(0.055, 0.055, 0.005, 14), 0xd8341f, { p: [0, 0.03, 0.115], cast: false });
    for (let k = 0; k < 7; k++) mesh(g, G.box(0.02, 0.016, 0.02), 0xf08a3a, { p: [Math.cos(k * 2.4) * 0.03, 0.04, 0.115 + Math.sin(k * 2.4) * 0.03], r: [0, k, 0] });
    mesh(g, G.cyl(0.075, 0.07, 0.04, 14), 0x9aa4a8, { p: [0.06, 0.034, -0.12] }); // nồi cơm
    mesh(g, G.cyl(0.066, 0.066, 0.006, 14), 0xfdfcf8, { p: [0.06, 0.055, -0.12], cast: false });
    for (const sx of [-1, 1]) mesh(g, G.box(0.022, 0.01, 0.016), 0x9aa4a8, { p: [0.06 + sx * 0.085, 0.05, -0.12] });
    mesh(g, G.cyl(0.08, 0.07, 0.04, 16), 0xe8e6de, { p: [0.105, 0.034, 0.075] }); // tô canh
    mesh(g, G.cyl(0.07, 0.07, 0.006, 16), 0x2f5a2a, { p: [0.105, 0.056, 0.075], cast: false });
    for (let k = 0; k < 7; k++) mesh(g, G.sphere(0.005, 4, 3), 0xfffdf0, { p: [0.105 + Math.cos(k * 2.4) * 0.04, 0.06, 0.075 + Math.sin(k * 2.4) * 0.04], s: [1.4, 0.4, 1], cast: false });
    for (const dz of [0, 0.012]) mesh(g, G.cyl(0.0035, 0.0035, 0.16, 5), 0x5a3022, { p: [0.15 + dz, 0.034, -0.1], r: [Math.PI / 2, 0.2, 0.05] }); // đũa
  },
  banh_mi: (g) => {
    // Khay gỗ lót giấy báo: 2 ổ bánh mì thịt xếp chéo mở hé - chả lụa, dưa leo, hành, ớt, ruốc
    mesh(g, G.box(0.36, 0.01, 0.26), 0xe0b878, { p: [0, 0.005, 0] });
    mesh(g, G.box(0.28, 0.004, 0.2), 0xf0ece0, { p: [-0.02, 0.012, 0.0], r: [0, 0.2, 0], cast: false }); // giấy báo
    baguette(g, 0.0, -0.06, 0.2, 0);
    baguette(g, -0.02, 0.07, -0.25, 0);
  },
  banh_mi_thit_nuong: (g) => {
    // 2 ổ bánh mì kẹp thịt nướng xiên: thịt cháy cạnh, sốt ớt đỏ rưới, rau thơm; que tre thò ra, khăn giấy lót
    mesh(g, G.box(0.3, 0.004, 0.22), 0xf6f2ea, { p: [0, 0.002, 0], r: [0, 0.2, 0] });
    baguette(g, 0.0, -0.06, 0.15, 1);
    baguette(g, -0.01, 0.07, -0.1, 1);
  },
  banh_day_kep_cha: (g) => {
    // Mẹt tre tròn lót lá chuối: 3 cặp bánh dày trắng tròn dẹt kẹp miếng chả lụa hồng nhạt
    mesh(g, G.cyl(0.2, 0.18, 0.03, 22), 0xd8b36a, { p: [0, 0.015, 0] });
    mesh(g, G.torus(0.2, 0.007, 5, 22), 0xb98f45, { p: [0, 0.03, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.185, 0.185, 0.006, 22), 0xe8cf94, { p: [0, 0.031, 0], cast: false });
    const sets: Array<[number, number, number]> = [[-0.075, -0.06, 0.4], [0.085, -0.03, -0.3], [-0.0, 0.085, 0.1]];
    for (const [x, z, r] of sets) {
      mesh(g, G.box(0.14, 0.004, 0.1), 0x3f9a3a, { p: [x, 0.035, z], r: [0, r + 0.5, 0], cast: false }); // lá chuối
      mesh(g, G.cyl(0.06, 0.062, 0.016, 18), 0xfdfcf6, { p: [x - 0.006, 0.045, z + 0.004] }); // bánh dưới
      mesh(g, G.box(0.075, 0.02, 0.045), 0xd9a98c, { p: [x - 0.004, 0.062, z], r: [0, r, 0] }); // chả lụa
      mesh(g, G.cyl(0.058, 0.06, 0.012, 18), 0xfffefa, { p: [x + 0.008, 0.078, z - 0.006], s: [1.05, 1, 0.95] }); // bánh trên
    }
  },
  mi_goi_trung: (g) => {
    // Tô sứ trắng, nước dùng hổ phách, mì gói xoăn vàng, trứng chần lòng đào ở giữa, hành lá thái nhỏ
    mesh(g, G.cyl(0.16, 0.1, 0.09, 22), 0xfdfbf6, { p: [0, 0.045, 0] });
    mesh(g, G.torus(0.16, 0.007, 5, 22), 0xf0ece4, { p: [0, 0.09, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.145, 0.145, 0.006, 22), 0xc98a1e, { p: [0, 0.088, 0], cast: false }); // nước
    for (let i = 0; i < 12; i++) mesh(g, G.torus(0.025 + (i % 4) * 0.025, 0.0055, 4, 14), 0xf0c04a, { p: [Math.cos(i) * 0.03, 0.093 + (i % 4) * 0.003, Math.sin(i * 1.3) * 0.03], r: [Math.PI / 2 + Math.sin(i) * 0.35, Math.cos(i) * 0.35, i], cast: false }); // mì
    mesh(g, G.sphere(0.07, 12, 8), 0xfffdf8, { p: [-0.01, 0.1, 0.0], s: [1.2, 0.25, 1] }); // lòng trắng
    mesh(g, G.sphere(0.03, 10, 8), 0xff9e14, { p: [-0.01, 0.112, 0.0], s: [1, 0.75, 1], cast: false }); // lòng đỏ
    for (let k = 0; k < 10; k++) mesh(g, G.cyl(0.004, 0.004, 0.008, 5), 0x4faa3e, { p: [0.05 + Math.cos(k * 2.3) * 0.025, 0.11 + (k % 2) * 0.004, -0.04 + Math.sin(k * 2.3) * 0.025], r: [Math.PI / 2 * (k % 2), k, 0], cast: false });
  },
  banh_bao: (g) => {
    // Xửng tre tròn: 2 bánh bao nguyên có nếp xếp búi trên đỉnh + 2 nửa bánh cắt lộ nhân thịt băm với trứng cút / trứng muối vàng
    mesh(g, G.cyl(0.18, 0.17, 0.07, 22), 0xe0bd7a, { p: [0, 0.035, 0] });
    mesh(g, G.torus(0.18, 0.008, 5, 22), 0xc89a52, { p: [0, 0.07, 0], r: [Math.PI / 2, 0, 0], cast: false });
    for (let k = 0; k < 12; k++) mesh(g, G.box(0.006, 0.05, 0.004), 0xc89a52, { p: [Math.cos(k * 0.52) * 0.178, 0.035, Math.sin(k * 0.52) * 0.178], r: [0, -k * 0.52, 0], cast: false }); // nan tre
    mesh(g, G.cyl(0.165, 0.165, 0.006, 22), 0xf0d9a0, { p: [0, 0.07, 0], cast: false });
    for (const [x, z, r] of [[-0.065, 0.075, 0.3], [0.08, 0.06, 1.2]]) {
      const b = group(g, { p: [x, 0.075, z], r: [0, r, 0] });
      mesh(b, G.sphere(0.065, 14, 10), 0xf8f0e0, { p: [0, 0.035, 0], s: [1, 0.85, 1] });
      for (let k = 0; k < 8; k++) mesh(b, G.box(0.006, 0.004, 0.05), 0xe8dcc4, { p: [Math.cos(k * 0.785) * 0.025, 0.083, Math.sin(k * 0.785) * 0.025], r: [0, -k * 0.785 + Math.PI / 2, 0.5], cast: false }); // nếp
      mesh(b, G.sphere(0.013, 6, 5), 0xf0e6d0, { p: [0, 0.094, 0], cast: false });
    }
    for (const [x, z, r] of [[-0.06, -0.06, 0.4], [0.06, -0.075, -0.5]]) {
      const h = group(g, { p: [x, 0.115, z], r: [0.5, r, 0.2] });
      mesh(h, G.sphere(0.058, 12, 8), 0xf8f0e0, { s: [1, 0.85, 1] });
      mesh(h, G.cyl(0.043, 0.043, 0.012, 14), 0x6a3e2a, { p: [0, 0.0, 0.048], r: [Math.PI / 2, 0, 0], cast: false }); // nhân thịt
      mesh(h, G.sphere(0.02, 8, 6), 0xffcc22, { p: [-0.012, 0.012, 0.054], s: [1, 1, 0.4], cast: false }); // lòng đỏ
      mesh(h, G.sphere(0.018, 8, 6), 0xfffdf4, { p: [0.022, 0.008, 0.05], s: [1, 1, 0.4], cast: false }); // lòng trắng
    }
  },
  xoi_man: (g) => {
    // Rổ tre lót lá chuối: nắm xôi trắng, 4 nửa trứng cút, 3 lát lạp xưởng đỏ, thịt/pate dải, ruốc/hành phi vàng chất đỉnh
    mesh(g, G.cyl(0.19, 0.17, 0.035, 22), 0xd8b16a, { p: [0, 0.018, 0] });
    mesh(g, G.torus(0.19, 0.008, 5, 22), 0xb8893e, { p: [0, 0.035, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.18, 0.18, 0.006, 22), 0x3f9a3a, { p: [0, 0.037, 0], cast: false }); // lá chuối
    mesh(g, G.sphere(0.1, 14, 8), 0xfaf6ea, { p: [0, 0.045, 0], s: [1.15, 0.5, 1] }); // xôi
    for (let k = 0; k < 20; k++) mesh(g, G.cyl(0.004, 0.004, 0.012, 4), 0xfffdf4, { p: [Math.cos(k * 2.4) * (0.03 + (k % 5) * 0.018), 0.07 - (k % 5) * 0.004, Math.sin(k * 2.4) * (0.03 + (k % 5) * 0.018)], r: [k, k, 0], cast: false }); // hạt xôi
    for (const [x, z, a] of [[-0.09, -0.02, 0.2], [0.07, -0.06, 0.5], [0.09, 0.06, 1], [-0.02, 0.08, 0]]) { // trứng cút
      mesh(g, G.sphere(0.022, 8, 6), 0xfffdf6, { p: [x, 0.068, z], s: [1, 0.6, 1.2], r: [0, a, 0] });
      mesh(g, G.sphere(0.012, 6, 5), 0xffc41c, { p: [x, 0.076, z], s: [1, 0.55, 1], cast: false });
    }
    for (const [x, z] of [[-0.12, 0.05], [-0.05, 0.11], [0.12, -0.0]]) mesh(g, G.cyl(0.026, 0.026, 0.01, 12), 0xa8302a, { p: [x, 0.062, z], r: [0.4, x * 10, 0.2] }); // lạp xưởng
    for (let i = 0; i < 4; i++) mesh(g, G.box(0.05, 0.008, 0.012), 0xe6d8c2, { p: [-0.01 + (i % 2) * 0.01, 0.085 + i * 0.002, -0.03 + i * 0.016], r: [0, 0.3, 0], cast: false }); // thịt/pate
    for (let k = 0; k < 18; k++) mesh(g, G.box(0.02, 0.003, 0.004), 0xe8b648, { p: [Math.cos(k * 2.2) * 0.04, 0.095 + (k % 4) * 0.005, Math.sin(k * 2.2) * 0.04], r: [0, k, 0.2], cast: false }); // ruốc
  },
  ha_cao: (g) => {
    // Xửng tre nhỏ: 4 há cảo trong suốt hồng cam có nếp gấp, đầu nhọn xoắn
    mesh(g, G.cyl(0.17, 0.17, 0.07, 22), 0xe0b46a, { p: [0, 0.035, 0] });
    mesh(g, G.torus(0.17, 0.008, 5, 22), 0xc08c42, { p: [0, 0.07, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.158, 0.158, 0.006, 22), 0xdcb878, { p: [0, 0.066, 0], cast: false }); // đáy xửng
    for (let k = 0; k < 5; k++) mesh(g, G.box(0.3, 0.003, 0.008), 0xb98f45, { p: [0, 0.07, -0.1 + k * 0.05], cast: false }); // nan
    for (const [x, z, r] of [[-0.065, -0.05, 0.4], [0.07, -0.045, -0.6], [-0.07, 0.07, 1.2], [0.065, 0.075, -1.2]]) {
      const d = group(g, { p: [x, 0.07, z], r: [0, r, 0] });
      mesh(d, G.sphere(0.052, 12, 9), 0xf6c4a2, { p: [0, 0.03, 0], s: [1.15, 0.85, 1] }); // thân trong suốt
      mesh(d, G.sphere(0.034, 10, 8), 0xf0a07a, { p: [0.004, 0.032, 0.012], s: [1, 0.8, 0.9], cast: false }); // nhân tôm
      for (let k = 0; k < 5; k++) mesh(d, G.box(0.004, 0.003, 0.05), 0xfde6d4, { p: [-0.02 + k * 0.01, 0.06 + (k === 2 ? 0.004 : 0), 0.0], r: [0, 0.2 * (k - 2), 0.3 * (k - 2)], cast: false }); // nếp gấp
      mesh(d, G.cone(0.016, 0.03, 4), 0xfde6d4, { p: [-0.045, 0.045, 0], r: [0, 0, 0.9], s: [1, 1, 0.5] }); // cánh nhọn
    }
  },
  // ----- Quán Nhật -----
  katsu_sando: (g) => {
    // 4 miếng sandwich katsu xếp cánh quạt, mặt cắt: bánh mì - vỏ chiên xù cam - thịt heo hồng - vỏ chiên - bánh mì; kèm cà chua bi, mùi tây, chén sốt tartar
    for (let i = 0; i < 4; i++) {
      const p = group(g, { p: [-0.105 + i * 0.07, 0.045, 0.05 - i * 0.03], r: [-0.5, 0.55, 0.08] });
      mesh(p, G.box(0.062, 0.024, 0.05), 0xf6ecd2, { p: [0, -0.034, 0] }); // bánh mì dưới
      mesh(p, G.box(0.062, 0.024, 0.05), 0xf6ecd2, { p: [0, 0.038, 0] }); // bánh mì trên
      mesh(p, G.box(0.062, 0.05, 0.052), 0xd98a3a, { p: [0, 0.002, 0] }); // vỏ chiên xù
      mesh(p, G.box(0.05, 0.036, 0.055), 0xf1a4a0, { p: [0, 0.002, 0], cast: false }); // thịt hồng
      for (const [x, y] of [[-0.015, 0.008], [0.014, -0.006], [0.0, 0.0]]) mesh(p, G.box(0.006, 0.002, 0.004), 0x5a9f3a, { p: [x, y, 0.029], cast: false }); // mùi tây
    }
    mesh(g, G.sphere(0.026, 10, 8), 0xe5463c, { p: [-0.05, 0.026, -0.12] }); // cà chua bi
    for (let k = 0; k < 5; k++) mesh(g, G.ico(0.022, 0), 0x3f9f3a, { p: [-0.015 + k * 0.012, 0.03 + (k % 2) * 0.01, -0.13], s: [1, 0.8, 1], r: [k, k * 2, 0] }); // mùi tây
    const cup = group(g, { p: [0.12, 0, -0.1] }); // chén sốt tartar
    mesh(cup, G.cyl(0.05, 0.036, 0.04, 14), 0xe9e4d8, { p: [0, 0.02, 0] });
    mesh(cup, G.sphere(0.042, 10, 8), 0xf8e9a0, { p: [0, 0.042, 0], s: [1, 0.55, 1] });
  },
  onigiri: (g) => {
    // Nắm cơm tam giác bo tròn (3 góc + lõi phồng), rong biển quấn đáy, mè rắc đỉnh; một nắm cắt đôi lộ nhân cá hồi
    const rice = (o: THREE.Group): void => {
      for (const [x, y] of [[-0.048, 0.03], [0.048, 0.03], [0, 0.118]]) mesh(o, G.sphere(0.03, 12, 10), 0xfffdf4, { p: [x, y, 0], s: [1, 1, 0.85] });
      mesh(o, G.sphere(0.05, 12, 10), 0xfffdf4, { p: [0, 0.058, 0], s: [1.1, 1.15, 0.85] });
    };
    const nori = (o: THREE.Group): void => {
      mesh(o, G.box(0.088, 0.058, 0.062), 0x1c241d, { p: [0, 0.032, 0] });
    };
    const whole = group(g, { p: [-0.07, 0, -0.03], r: [0, 0.35, 0] });
    rice(whole);
    nori(whole);
    for (const [px, py, pz] of [[-0.012, 0.13, 0.02], [0.012, 0.125, 0.025], [0.0, 0.145, 0.015], [-0.02, 0.112, 0.03], [0.02, 0.108, 0.03], [0.004, 0.12, 0.03]]) mesh(whole, G.sphere(0.0045, 4, 4), px > 0 ? 0x2a1f1a : 0xf3e3b8, { p: [px, py, pz], cast: false });
    const cut = group(g, { p: [0.07, 0, 0.0], r: [0, -0.3, 0] });
    rice(cut);
    nori(cut);
    mesh(cut, G.sphere(0.03, 10, 8), 0xf08a4a, { p: [0, 0.07, 0.034], s: [1.25, 1.35, 0.12] }); // lát cắt nhân cá hồi cay
    for (const [px, py] of [[-0.012, 0.08], [0.014, 0.06], [0.0, 0.095]]) mesh(cut, G.sphere(0.005, 4, 4), 0x5fae57, { p: [px, py, 0.04], cast: false });
    const cup = group(g, { p: [0.0, 0, 0.12] }); // chén nước tương
    mesh(cup, G.cyl(0.045, 0.032, 0.035, 14), 0xf3e9d2, { p: [0, 0.018, 0] });
    mesh(cup, G.cyl(0.037, 0.037, 0.004, 14), 0x2a160e, { p: [0, 0.036, 0], cast: false });
    for (const [px, pz] of [[-0.12, 0.08], [-0.1, 0.1], [0.13, 0.1]]) mesh(g, G.cyl(0.007, 0.007, 0.005, 6), 0x5fae57, { p: [px, 0.004, pz], cast: false }); // hành lá rắc đĩa
  },
  tamagoyaki: (g) => {
    // Đĩa dài bầu dục xám xanh: 4 khoanh trứng cuộn xếp chéo, mặt cắt xoắn ốc hướng lên với giăm bông hồng, ớt chuông đỏ, hành lá khoanh; bó hành lá bên cạnh
    mesh(g, G.cyl(0.19, 0.17, 0.012, 22), 0x7c8892, { p: [0, 0.006, 0], s: [1.05, 1, 0.7], cast: false });
    for (let i = 0; i < 4; i++) {
      const s = group(g, { p: [-0.09 + i * 0.06, 0.036, 0.06 - i * 0.04], r: [0, 0.35 - i * 0.05, 0] });
      mesh(s, G.cyl(0.04, 0.04, 0.055, 14), 0xf0c04a, { s: [1.35, 1, 1] }); // thân trứng cuộn
      mesh(s, G.torus(0.046, 0.006, 4, 16), 0xc8842a, { p: [0.02, 0.012, 0], r: [Math.PI / 2, 0, 0], s: [1.2, 1, 1], cast: false });
      mesh(s, G.cyl(0.04, 0.04, 0.004, 14), 0xf8dc7a, { p: [0, 0.029, 0], s: [1.3, 1, 0.95], cast: false }); // mặt cắt
      for (const [r, a] of [[0.028, 3.6], [0.016, 4.2]]) mesh(s, G.torus(r, 0.0025, 3, 12, Math.PI * 1.6), 0xd49a3a, { p: [0.005, 0.032, 0], r: [Math.PI / 2, 0, a], s: [1.3, 1, 1], cast: false }); // vân xoắn
      for (let k = 0; k < 3; k++) mesh(s, G.box(0.012, 0.005, 0.01), 0xe89a96, { p: [Math.cos(k * 2.3 + i) * 0.03, 0.033, Math.sin(k * 2.3 + i) * 0.02], r: [0, k + i, 0], cast: false }); // giăm bông
      for (let k = 0; k < 2; k++) mesh(s, G.box(0.011, 0.005, 0.01), 0xe0341c, { p: [Math.cos(k * 3 + i * 2) * 0.026, 0.034, Math.sin(k * 3 + i * 2) * 0.018], r: [0, k + i, 0], cast: false }); // ớt chuông
      for (let k = 0; k < 2; k++) mesh(s, G.torus(0.011, 0.0025, 4, 10), 0x5aba3a, { p: [-0.012 + k * 0.016, 0.037 + k * 0.003, 0.004], r: [Math.PI / 2 + 0.2 * k, 0, 0], cast: false }); // hành khoanh
    }
    for (let i = 0; i < 4; i++) mesh(g, G.cyl(0.006, 0.006, 0.12, 5), i % 2 ? 0x8ac85a : 0xa6d878, { p: [-0.14 + i * 0.008, 0.02 + (i % 2) * 0.006, -0.1 + i * 0.012], r: [Math.PI / 2, 0, 0.5 + i * 0.05], cast: false }); // bó hành lá
  },
  miso_soup: (g) => {
    // Tô sơn mài đỏ viền đen, canh miso vàng đục, đậu hũ vuông, rong biển wakame, hành lá khoanh; chén cơm phía sau
    const b = group(g, { p: [0.03, 0, 0.03] });
    mesh(b, G.cyl(0.07, 0.06, 0.012, 14), 0x1a1210, { p: [0, 0.006, 0] }); // chân tô
    mesh(b, G.cyl(0.15, 0.085, 0.11, 18), 0xb8331f, { p: [0, 0.062, 0] });
    mesh(b, G.torus(0.15, 0.006, 5, 22), 0x1a1210, { p: [0, 0.117, 0], r: [Math.PI / 2, 0, 0] }); // viền đen
    mesh(b, G.cyl(0.14, 0.14, 0.004, 18), 0xd9a85a, { p: [0, 0.121, 0], cast: false });
    for (const [x, z, r] of [[-0.05, 0.05, 0.3], [0.05, 0.02, -0.4], [0.0, -0.05, 0.9], [-0.07, -0.02, 0.1], [0.06, -0.06, 0.2]]) mesh(g, G.box(0.034, 0.03, 0.034), 0xf6ecc8, { p: [x + 0.03, 0.135, z + 0.03], r: [0.1, r, 0.1] }); // đậu hũ
    for (const [x, z, r, sc] of [[-0.02, -0.02, 0.5, 1.2], [0.07, 0.07, 1.4, 1], [-0.07, 0.0, 2.2, 0.9]]) mesh(g, G.ico(0.03, 0), 0x1f3d24, { p: [x + 0.03, 0.124, z + 0.03], s: [sc * 1.4, 0.18, sc], r: [0, r, 0], cast: false }); // wakame
    for (const [x, z] of [[-0.03, 0.08], [0.02, 0.05], [0.08, -0.02], [-0.09, -0.05], [0.0, -0.08], [0.04, -0.07]]) mesh(g, G.torus(0.009, 0.0025, 4, 10), 0x7bd35a, { p: [x + 0.03, 0.124, z + 0.03], r: [Math.PI / 2, 0, 0], cast: false }); // hành lá
    const rc = group(g, { p: [-0.14, 0, -0.1] }); // chén cơm nhỏ
    mesh(rc, G.cyl(0.055, 0.035, 0.05, 12), 0xe9e0cf, { p: [0, 0.025, 0] });
    mesh(rc, G.sphere(0.05, 10, 8), RICE, { p: [0, 0.05, 0], s: [1, 0.55, 1] });
  },
  maki: (g) => {
    // Cơm cuộn cắt khoanh (như kimbap): vỏ rong biển, cơm trắng, nhân giăm bông / dưa vàng / dưa leo / cà rốt; kèm lá tía tô + củ cải
    const fills: Array<[number, number, number, number]> = [[0xd94a3a, -0.012, 0.01, 0], [0xf2d34a, 0.013, 0.012, 1], [0x7cc35c, -0.002, -0.015, 2], [0xf28c28, 0.018, -0.008, 3]];
    for (let i = 0; i < 6; i++) {
      const sl = group(g, { p: [-0.09 + (i % 3) * 0.09 + (i < 3 ? 0 : 0.03), 0.04, i < 3 ? -0.06 : 0.04], r: [0.95, 0, 0] });
      mesh(sl, G.cyl(0.04, 0.04, 0.036, 16), 0x1f2a1f, { p: [0, 0, 0] });
      mesh(sl, G.cyl(0.035, 0.035, 0.038, 16), RICE, { p: [0, 0, 0] });
      for (const [c, x, z, k] of fills) mesh(sl, G.box(0.012 + (k % 2) * 0.004, 0.003, 0.012), c, { p: [x * (i % 2 ? -1 : 1), 0.02, z], cast: false });
    }
    mesh(g, G.ico(0.045, 0), 0x6fcf4a, { p: [0.0, 0.01, -0.14], s: [1.3, 0.22, 1], r: [0, 0.4, 0.2], cast: false }); // lá tía tô
    for (const x of [0.12, 0.15]) mesh(g, G.cyl(0.026, 0.026, 0.006, 12), 0xf2a6b8, { p: [x, 0.01, 0.1], cast: false }); // củ cải hồng
  },
  teriyaki: (g) => {
    // Ức gà áp chảo thái lát xếp chéo, da vàng nâu bóng sốt, mè rắc, vũng sốt teriyaki; salad cà rốt + hành lá phía sau
    mesh(g, G.cyl(0.14, 0.14, 0.004, 20), 0x7a3a14, { p: [0.02, 0.003, 0.02], s: [1.2, 1, 0.75], cast: false }); // vũng sốt
    for (let i = 0; i < 5; i++) {
      const s = group(g, { p: [-0.07 + i * 0.042, 0.032, 0.05 - i * 0.012], r: [0, -0.35, -0.6] });
      mesh(s, G.box(0.1, 0.03, 0.055), 0xf3dcb4); // thịt trắng
      mesh(s, G.box(0.1, 0.012, 0.058), 0xb5621f, { p: [0, 0.018, 0], cast: false }); // da nướng bóng sốt
      mesh(s, G.box(0.04, 0.004, 0.02), 0xd98a3a, { p: [-0.02, 0.026, 0], cast: false });
      for (const [x, z] of [[-0.03, 0.01], [0.02, -0.012], [0.0, 0.018], [0.035, 0.01]]) mesh(s, G.sphere(0.004, 4, 4), 0xfff3d6, { p: [x, 0.027, z], cast: false });
    }
    mesh(g, G.sphere(0.06, 10, 8), 0xf4e9cf, { p: [-0.09, 0.03, -0.09], s: [1.3, 0.7, 1] }); // cơm / mì trộn
    for (let i = 0; i < 4; i++) mesh(g, G.cyl(0.004, 0.004, 0.07, 4), 0xf28c28, { p: [-0.12 + i * 0.03, 0.065, -0.09], r: [0.4 + i * 0.3, i, 1.2] }); // cà rốt sợi
    for (const [x, r] of [[-0.12, 0.3], [-0.09, -0.2]]) mesh(g, G.cone(0.01, 0.12, 4), 0x5fae57, { p: [x, 0.1, -0.1], r: [0.2, r, r] }); // hành lá
  },
  sushi_salmon: (g) => {
    // 3 miếng nigiri cá hồi phủ dài, vân trắng, trứng cá + hành + mè trên; wasabi và gừng hồng bên cạnh
    for (let i = 0; i < 3; i++) {
      const o = group(g, { p: [-0.09 + i * 0.09, 0, 0.035 - i * 0.035], r: [0, 0.15, 0] });
      mesh(o, G.capsule(0.026, 0.06), RICE, { p: [0, 0.028, 0], r: [Math.PI / 2, 0, 0] });
      mesh(o, G.sphere(0.04, 12, 8), 0xf6823a, { p: [0, 0.06, 0], s: [0.95, 0.5, 1.75] }); // lát cá hồi phủ
      mesh(o, G.sphere(0.03, 10, 8), 0xf59a52, { p: [0, 0.07, 0.0], s: [0.9, 0.35, 1.5], cast: false });
      for (const z of [-0.04, -0.015, 0.01, 0.035]) mesh(o, G.box(0.07, 0.002, 0.006), 0xffd7bb, { p: [0, 0.0805 - Math.abs(z) * 0.1, z], r: [0, 0.45, 0], cast: false }); // vân mỡ
      for (const [x, z] of [[-0.012, -0.012], [0.01, -0.005], [0.0, 0.012], [-0.01, 0.01], [0.014, 0.015], [0.0, -0.02]]) mesh(o, G.sphere(0.008, 6, 5), 0xe8421a, { p: [x, 0.087, z], cast: false }); // trứng cá
      for (const [x, z] of [[0.012, -0.015], [-0.016, 0.0], [0.004, 0.02]]) mesh(o, G.box(0.006, 0.003, 0.003), 0x5fae57, { p: [x, 0.09, z], cast: false });
    }
    mesh(g, G.ico(0.03, 0), 0xa6cf5e, { p: [0.14, 0.02, -0.1], s: [1.2, 0.8, 1], cast: false }); // wasabi
    mesh(g, G.ico(0.03, 0), 0xf4b8a0, { p: [-0.14, 0.01, 0.1], s: [1.3, 0.35, 1], cast: false }); // gừng hồng
  },
  tempura: (g) => {
    // 3 con tôm tempura vỏ bột xù xì vàng, đuôi cam chổng lên; lá tía tô + chanh phía sau
    mesh(g, G.ico(0.06, 0), 0x3f8f3a, { p: [0.05, 0.01, -0.1], s: [1.4, 0.2, 1.1], r: [0, 0.5, 0], cast: false });
    mesh(g, G.cyl(0.04, 0.04, 0.012, 12), 0xf0e04a, { p: [0.12, 0.02, -0.08], r: [0.3, 0, 0.5], cast: false });
    for (const [x, z, a] of [[-0.03, 0.05, 1.05], [0.02, -0.01, 0.35], [0.04, 0.06, -0.95]]) {
      const t = group(g, { p: [x, 0.03, z], r: [0, 0.3 - a * 0.3, a * 0.95] });
      for (let k = 0; k < 4; k++) mesh(t, G.ico(0.03 - k * 0.003, 1), k % 2 ? 0xf2c46d : 0xf0b255, { p: [0, 0.015 + k * 0.034, 0], s: [1, 1.15, 0.95], r: [k, k * 2, 0] }); // thân bột
      for (const [bx, by, bz] of [[0.025, 0.04, 0.01], [-0.026, 0.09, 0.01], [0.02, 0.11, -0.018]]) mesh(t, G.ico(0.012, 0), 0xf7d283, { p: [bx, by, bz], r: [bx * 90, by * 60, 0], cast: false });
      mesh(t, G.cyl(0.011, 0.016, 0.03, 8), 0xf4682c, { p: [0, 0.165, 0] }); // đốt đuôi
      for (const f of [-0.014, 0, 0.014]) mesh(t, G.cone(0.011, 0.04, 4), 0xf4793a, { p: [f, 0.2, 0], r: [0, 0, -f * 12], s: [1, 1, 0.4] }); // quạt đuôi
    }
  },
  ramen: (g) => {
    // Tô sứ trắng viền hoa văn đỏ, nước tương nâu đậm: 2 lát chashu phía trước, 2 nửa trứng ngâm, núi hành lá giữa, rong biển dựng góc, măng, chả cá naruto
    mesh(g, G.cyl(0.165, 0.11, 0.105, 24), 0xf8f6f0, { p: [0, 0.052, 0] });
    mesh(g, G.cyl(0.167, 0.166, 0.012, 24), 0xc6392b, { p: [0, 0.092, 0], cast: false }); // viền đỏ
    mesh(g, G.cyl(0.152, 0.152, 0.006, 24), 0x6a3010, { p: [0, 0.102, 0], cast: false }); // nước dùng
    for (let i = 0; i < 4; i++) mesh(g, G.torus(0.04 + i * 0.02, 0.006, 4, 18), 0xf0d27a, { p: [0, 0.106, 0], r: [Math.PI / 2, 0, 0], cast: false }); // mì
    chashu(g, -0.05, 0.116, 0.08, 0.4, 0.052);
    chashu(g, 0.04, 0.114, 0.095, 0.1, 0.05);
    ajitama(g, -0.075, 0.118, -0.045, 0.3);
    ajitama(g, -0.02, 0.118, -0.085, -0.4);
    for (let k = 0; k < 14; k++) mesh(g, G.torus(0.009, 0.0025, 4, 8), k % 2 ? 0x8ad25a : 0x6cbf4a, { p: [0.0 + Math.cos(k * 2.3) * 0.03, 0.12 + (k % 4) * 0.005, 0.0 + Math.sin(k * 1.9) * 0.025], r: [Math.PI / 2 + k * 0.2, k, 0], cast: false }); // hành lá
    for (const [x, r] of [[0.07, 0.2], [0.095, -0.25]]) mesh(g, G.box(0.075, 0.09, 0.006), 0x1c2a1c, { p: [x, 0.15, -0.075], r: [0.15, r, 0.3] }); // rong biển
    for (let k = 0; k < 3; k++) mesh(g, G.capsule(0.01, 0.06), 0xd9b070, { p: [0.095 + k * 0.012, 0.118, 0.0 + k * 0.02], r: [Math.PI / 2, 0, 0.3 + k * 0.1] }); // măng
    mesh(g, G.cyl(0.026, 0.026, 0.008, 12), 0xfaf6ee, { p: [-0.1, 0.113, 0.03], r: [0.2, 0, 0], cast: false }); // naruto
    mesh(g, G.torus(0.012, 0.003, 4, 10), 0xe8788a, { p: [-0.1, 0.119, 0.03], r: [Math.PI / 2 + 0.2, 0, 0], cast: false });
  },
  udon: (g) => {
    // Tô gốm kem viền xanh đậm, nước dùng nâu vàng: sợi udon trắng to, thịt bò xào hành tây đầy giữa, cải bó xôi, naruto, tempura vụn vàng, hành lá
    mesh(g, G.cyl(0.165, 0.11, 0.105, 24), 0xe8dcc4, { p: [0, 0.052, 0] });
    mesh(g, G.torus(0.165, 0.007, 4, 24), 0x2a3a5a, { p: [0, 0.104, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.152, 0.152, 0.006, 24), 0xc88a3a, { p: [0, 0.102, 0], cast: false }); // nước dùng
    for (let i = 0; i < 6; i++) mesh(g, G.torus(0.05 + i * 0.016, 0.0125, 5, 22, Math.PI * (1.4 + (i % 3) * 0.2)), 0xfdf6e6, { p: [0, 0.108 + (i % 2) * 0.004, 0.0], r: [Math.PI / 2 + (i % 2) * 0.1, 0, i * 1.1], cast: false }); // udon
    for (let k = 0; k < 22; k++) mesh(g, G.box(0.02, 0.012 + (k % 3) * 0.004, 0.016), k % 3 ? 0x6a3a22 : 0x8a5030, { p: [Math.cos(k * 2.4) * 0.06 * (0.3 + (k % 5) / 5), 0.12 + (k % 4) * 0.006, Math.sin(k * 1.9) * 0.055 * (0.3 + (k % 4) / 4)], r: [k * 0.3, k, k * 0.2], cast: false }); // thịt bò
    for (let k = 0; k < 6; k++) mesh(g, G.box(0.03, 0.004, 0.012), 0xeed8a0, { p: [Math.cos(k * 2.9) * 0.05, 0.13 + (k % 3) * 0.003, Math.sin(k * 2.3) * 0.045], r: [0, k, 0.2], cast: false }); // hành tây
    for (let k = 0; k < 8; k++) mesh(g, G.ico(0.024, 0), k % 2 ? 0x1f4a22 : 0x2a5a2a, { p: [-0.09 + (k % 3) * 0.02, 0.114 + (k % 2) * 0.006, -0.07 + (k % 3) * 0.012], r: [k, k * 2, 0], s: [1.3, 0.35, 0.8], cast: false }); // cải bó xôi
    mesh(g, G.cyl(0.03, 0.03, 0.008, 12), 0xfaf6ee, { p: [-0.095, 0.116, 0.02], r: [0.2, 0, 0], cast: false }); // naruto
    mesh(g, G.torus(0.014, 0.0035, 4, 10), 0xe8788a, { p: [-0.095, 0.122, 0.02], r: [Math.PI / 2 + 0.2, 0, 0], cast: false });
    for (let k = 0; k < 14; k++) mesh(g, G.sphere(0.012, 5, 4), k % 2 ? 0xf2d060 : 0xe4b848, { p: [0.08 + Math.cos(k * 2.4) * 0.03, 0.115 + (k % 3) * 0.006, -0.065 + Math.sin(k * 1.9) * 0.03], cast: false }); // tempura vụn
    for (let k = 0; k < 7; k++) mesh(g, G.box(0.012, 0.012, 0.012), k % 2 ? 0x3fb83a : 0x5ad04a, { p: [Math.cos(k * 2.3) * 0.016, 0.14 + (k % 2) * 0.004, Math.sin(k * 1.9) * 0.016], r: [0, k, 0], cast: false }); // hành lá
  },
  takoyaki: (g) => {
    takoBoat(g);
  },
  katsudon: (g) => {
    // Cơm trắng + salad bắp cải cà chua + cốt lết chiên xù cắt lát, rưới sốt nâu đậm
    mesh(g, G.sphere(0.075, 14, 10), RICE, { p: [-0.075, 0.03, -0.02], s: [1, 0.8, 1] });
    for (let k = 0; k < 8; k++) mesh(g, G.cyl(0.003, 0.003, 0.05, 4), 0xdfeec0, { p: [-0.06 + Math.cos(k * 2) * 0.012, 0.07, -0.03], r: [k, k * 2, 0], cast: false }); // hạt cơm
    for (let k = 0; k < 9; k++) mesh(g, G.ico(0.03, 0), k % 3 ? 0xdcebb8 : 0x9fd070, { p: [0.04 + Math.cos(k * 1.7) * 0.04, 0.035 + (k % 3) * 0.012, -0.08 + Math.sin(k * 1.7) * 0.025], s: [1.2, 0.55, 1], r: [k, k, 0], cast: false }); // bắp cải
    for (const [x, z] of [[0.02, -0.065], [0.075, -0.05]]) mesh(g, G.box(0.03, 0.016, 0.022), 0xe5463c, { p: [x, 0.04, z], r: [0, x * 8, 0.3], cast: false }); // cà chua
    const c = group(g, { p: [0.03, 0, 0.05], r: [0, -0.3, 0] });
    for (let i = 0; i < 4; i++) {
      const x = -0.09 + i * 0.062;
      const z = (i % 2) * 0.02 - 0.01;
      mesh(c, G.box(0.045, 0.045, 0.085), 0xd49a3c, { p: [x, 0.03 + i * 0.002, z], r: [-0.3, 0.25, 0.1] }); // vỏ chiên xù
      mesh(c, G.box(0.046, 0.004, 0.07), 0xf3e8d4, { p: [x, 0.058 + i * 0.002, z + 0.012], r: [-0.3, 0, 0.1], cast: false }); // mặt thịt
      mesh(c, G.box(0.034, 0.006, 0.06), 0x4a1f12, { p: [x + 0.004, 0.064 + i * 0.002, z - 0.006], r: [-0.3, 0, 0.1], cast: false }); // sốt
    }
    mesh(c, G.sphere(0.012, 6, 4), 0x4a1f12, { p: [0.06, 0.006, 0.07], s: [1.6, 0.3, 1], cast: false }); // sốt giọt
  },
  sashimi: (g) => {
    // Khay vàng tròn: cá hồi, cá ngừ, cá cam, cá thu, tôm, bạch tuộc, sò điệp trứng cá, wasabi, chanh, tía tô, củ cải bào
    mesh(g, G.cyl(0.19, 0.18, 0.012, 22), 0xc9a24a, { p: [0, 0.006, 0] });
    for (let k = 0; k < 9; k++) mesh(g, G.cyl(0.003, 0.003, 0.11, 4), 0xffffff, { p: [-0.02 + Math.cos(k * 2.2) * 0.1, 0.018, Math.sin(k * 2.2) * 0.1], r: [Math.PI / 2, k, 0], cast: false }); // củ cải bào
    for (const [x, z, r] of [[-0.02, -0.13, 0.3], [0.12, -0.08, -0.6]]) mesh(g, G.box(0.06, 0.004, 0.05), 0x3f8f3a, { p: [x, 0.02, z], r: [0, r, 0.15], cast: false }); // tía tô
    const row = (n: number, x0: number, z0: number, dx: number, dz: number, w: number, color: number, ry: number): void => {
      for (let i = 0; i < n; i++) mesh(g, G.box(w, 0.026, 0.07), color, { p: [x0 + i * dx, 0.03 + i * 0.002, z0 + i * dz], r: [0, ry, 0.35] });
    };
    row(4, -0.035, -0.015, 0.026, 0.0, 0.03, 0xf5894f, 0.15); // cá hồi
    row(4, -0.095, 0.075, 0.03, 0.006, 0.03, 0xf2a0a4, -0.2); // cá ngừ bụng
    mesh(g, G.box(0.045, 0.03, 0.045), 0xc8283a, { p: [0.075, 0.032, 0.03], r: [0, 0.3, 0] }); // cá ngừ khối
    row(3, 0.045, -0.095, 0.026, 0.0, 0.026, 0xf7efe6, 0.1); // cá cam
    row(3, -0.12, 0.0, 0.0, 0.025, 0.07, 0x8a9aa6, 1.4); // cá thu da bạc
    for (let i = 0; i < 3; i++) mesh(g, G.capsule(0.01, 0.09), 0xe8703a, { p: [-0.1 + i * 0.03, 0.032, -0.105], r: [0, 0.25, Math.PI / 2 + 0.15] }); // tôm
    mesh(g, G.torus(0.022, 0.011, 6, 10), 0xe9d6dc, { p: [-0.135, 0.03, -0.04], r: [Math.PI / 2, 0, 0] }); // bạch tuộc
    for (const [x, z] of [[0.1, 0.085], [0.13, 0.055]]) mesh(g, G.cyl(0.022, 0.022, 0.016, 10), 0xfbf3e6, { p: [x, 0.03, z] }); // sò điệp
    mesh(g, G.sphere(0.007, 5, 4), 0xff7a1a, { p: [0.1, 0.042, 0.085], cast: false }); // trứng cá
    mesh(g, G.sphere(0.016, 7, 5), 0x8ec24a, { p: [-0.15, 0.025, 0.05], s: [1, 0.9, 1] }); // wasabi
    mesh(g, G.cyl(0.018, 0.018, 0.012, 8), 0xf2d54a, { p: [0.05, 0.03, 0.07] }); // chanh
    const c = group(g, { p: [0.12, 0, 0.14] });
    mesh(c, G.cyl(0.03, 0.022, 0.025, 10), 0x7a6a3a, { p: [0, 0.0125, 0] }); // chén tương
    mesh(c, G.cyl(0.026, 0.026, 0.003, 10), 0x2a1a12, { p: [0, 0.026, 0], cast: false });
  },
  gyudon: (g) => {
    // Tô sứ viền hoa đỏ, cơm phủ thịt bò xào hành tây, lòng đỏ trứng giữa, hành lá thái, gừng hồng
    mesh(g, G.cyl(0.155, 0.1, 0.1, 18), 0xf8f4ec, { p: [0, 0.05, 0] });
    mesh(g, G.torus(0.155, 0.006, 5, 22), 0xb5482a, { p: [0, 0.1, 0], r: [Math.PI / 2, 0, 0], cast: false }); // viền nâu đỏ
    for (let k = 0; k < 8; k++) mesh(g, G.box(0.03, 0.025, 0.004), 0xd0402a, { p: [Math.cos(k * 0.785) * 0.153, 0.065, Math.sin(k * 0.785) * 0.153], r: [0, -k * 0.785 + Math.PI / 2, 0], cast: false }); // hoa văn
    mesh(g, G.cyl(0.135, 0.135, 0.012, 18), RICE, { p: [0, 0.098, 0], cast: false }); // cơm
    for (let k = 0; k < 14; k++) mesh(g, G.box(0.046, 0.014, 0.03), k % 3 ? 0x7a4426 : 0x5e3320, { p: [Math.cos(k * 2.4) * (0.03 + (k % 4) * 0.025), 0.112 + (k % 3) * 0.008, Math.sin(k * 2.4) * (0.03 + (k % 4) * 0.025)], r: [0, k * 1.1, 0], cast: false }); // thịt bò
    for (let k = 0; k < 6; k++) mesh(g, G.box(0.04, 0.006, 0.012), 0xe8c070, { p: [Math.cos(k * 1.3 + 0.5) * 0.09, 0.115, Math.sin(k * 1.3 + 0.5) * 0.09], r: [0, k, 0], cast: false }); // hành tây
    mesh(g, G.sphere(0.03, 10, 8), 0xffb81c, { p: [0, 0.125, 0], s: [1, 0.55, 1], cast: false }); // lòng đỏ
    mesh(g, G.cyl(0.036, 0.036, 0.004, 12), 0xfff3c8, { p: [0, 0.118, 0], cast: false, s: [1.2, 1, 1.2] });
    for (let k = 0; k < 14; k++) mesh(g, G.torus(0.01, 0.0035, 4, 8), 0x4faa3e, { p: [Math.cos(k * 1.9) * (0.05 + (k % 3) * 0.02), 0.128 + (k % 2) * 0.004, Math.sin(k * 1.9) * (0.05 + (k % 3) * 0.02)], r: [Math.PI / 2 + Math.sin(k) * 0.7, Math.cos(k) * 0.7, k], cast: false }); // hành lá
    mesh(g, G.ico(0.032, 0), 0xf6b6b0, { p: [0.085, 0.125, -0.05], s: [1.2, 0.8, 1], cast: false }); // gừng hồng
  },
  // ----- Quán Nhật: xe ramen -----
  shoyu_ramen: (g) => {
    // Tô gốm nâu sọc, nước tương nâu cam, mì sợi nhỏ xoắn: chả cá naruto, nửa trứng lòng đào, hành lá, thịt băm, tàu hũ chiên sợi
    mesh(g, G.cyl(0.16, 0.1, 0.1, 22), 0xb08a5c, { p: [0, 0.05, 0] });
    for (const y of [0.03, 0.07]) mesh(g, G.torus(0.14 - (0.07 - y) * 0.6, 0.007, 4, 22), 0x7a5a38, { p: [0, y, 0], r: [Math.PI / 2, 0, 0], cast: false }); // sọc bát
    mesh(g, G.torus(0.16, 0.008, 4, 22), 0x9a7a4c, { p: [0, 0.1, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.148, 0.148, 0.006, 22), 0xb86a1c, { p: [0, 0.102, 0], cast: false }); // nước dùng
    for (let i = 0; i < 6; i++) mesh(g, G.torus(0.025 + i * 0.02, 0.0045, 4, 20), 0xf0cf84, { p: [0, 0.106 + (i % 2) * 0.003, 0.0], r: [Math.PI / 2 + (i % 2) * 0.12, 0, i], cast: false }); // mì sợi nhỏ
    mesh(g, G.cyl(0.03, 0.03, 0.008, 12), 0xfaf6ee, { p: [-0.09, 0.116, -0.07], r: [0.2, 0, 0], cast: false }); // naruto
    mesh(g, G.torus(0.014, 0.0035, 4, 10), 0xe8788a, { p: [-0.09, 0.122, -0.07], r: [Math.PI / 2 + 0.2, 0, 0], cast: false });
    const eg = group(g, { p: [-0.075, 0.118, 0.04], r: [0, 0.3, 0] });
    mesh(eg, G.sphere(0.04, 10, 8), 0xfbf6e8, { s: [1.1, 0.7, 1.3] });
    mesh(eg, G.sphere(0.024, 8, 6), 0xf59a1c, { p: [0, 0.014, 0], s: [1, 0.5, 1], cast: false });
    for (let k = 0; k < 9; k++) mesh(g, G.box(0.014, 0.012, 0.014), k % 2 ? 0x3fb83a : 0x5ad04a, { p: [-0.02 + Math.cos(k * 2.3) * 0.045, 0.117 + (k % 2) * 0.004, -0.045 + Math.sin(k * 1.9) * 0.03], r: [0, k, 0], cast: false }); // hành lá
    for (let k = 0; k < 7; k++) mesh(g, G.sphere(0.008, 4, 3), 0x7a3a22, { p: [0.04 + Math.cos(k * 2.6) * 0.03, 0.115 + (k % 3) * 0.003, 0.04 + Math.sin(k * 1.7) * 0.03], s: [1.2, 0.8, 1], cast: false }); // thịt băm
    for (let k = 0; k < 6; k++) mesh(g, G.box(0.065, 0.01, 0.016), k % 2 ? 0xd8a860 : 0xc8903c, { p: [0.06, 0.118 + k * 0.001, -0.08 + k * 0.012], r: [0, 0.5 + k * 0.08, 0], cast: false }); // tàu hũ chiên
  },
  tonkotsu_ramen: (g) => {
    // Tô trắng viền đen, nước dùng xương hầm trắng đục: 2 lát chashu cuộn, mộc nhĩ đen thái sợi, măng, 2 nửa trứng lòng đào, rong biển, hành lá
    mesh(g, G.cyl(0.165, 0.11, 0.105, 24), 0xfafafa, { p: [0, 0.052, 0] });
    mesh(g, G.torus(0.165, 0.005, 4, 24), 0x1c1a1a, { p: [0, 0.104, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.155, 0.155, 0.006, 24), 0xf2dfae, { p: [0, 0.102, 0], cast: false }); // nước dùng
    for (let i = 0; i < 4; i++) mesh(g, G.torus(0.03 + i * 0.016, 0.0035, 4, 20), 0xf8ecc8, { p: [0.0, 0.106, 0.0], r: [Math.PI / 2, 0, i], cast: false }); // mì mảnh
    chashu(g, -0.075, 0.116, 0.035, 0.2, 0.052, 0xa8643a);
    chashu(g, -0.03, 0.114, 0.085, -0.3, 0.052, 0xa8643a);
    for (let k = 0; k < 7; k++) mesh(g, G.torus(0.014, 0.0028, 3, 8, Math.PI * 1.4), 0x2a1f1c, { p: [-0.1 + (k % 4) * 0.02, 0.112 + (k % 3) * 0.003, -0.075 + (k % 3) * 0.012], r: [Math.PI / 2, 0, k * 1.1], cast: false }); // mộc nhĩ
    for (let k = 0; k < 3; k++) mesh(g, G.box(0.014, 0.006, 0.05), 0xe8cf88, { p: [-0.02 + k * 0.016, 0.114, -0.07], r: [0, 0.4 - k * 0.3, 0] }); // măng
    ajitama(g, 0.075, 0.118, -0.045, 0.1);
    ajitama(g, 0.085, 0.118, 0.02, -0.1);
    mesh(g, G.box(0.04, 0.09, 0.006), 0x1c2a1c, { p: [0.13, 0.15, -0.01], r: [0, 0.7, 0.35] }); // rong biển
    for (let k = 0; k < 12; k++) mesh(g, G.torus(0.01, 0.0025, 4, 8), k % 2 ? 0x8ad25a : 0x6cbf4a, { p: [0.03 + Math.cos(k * 2.3) * 0.025, 0.115 + (k % 3) * 0.003, 0.07 + Math.sin(k * 1.9) * 0.02], r: [Math.PI / 2 + k * 0.2, k, 0], cast: false }); // hành
  },
  gyoza: (g) => {
    // 8 há cảo xếp tia quanh chén nước chấm: nửa mặt vàng cháy, nếp gấp, đuôi chỉa ra ngoài, hành + mè
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const o = group(g, { p: [Math.cos(a) * 0.105, 0, Math.sin(a) * 0.105], r: [0, -a, 0] }); // +x chỉa ra ngoài
      mesh(o, G.sphere(0.04, 10, 8), 0xf2e2bc, { p: [0, 0.018, 0], s: [1.35, 0.5, 0.85] });
      mesh(o, G.sphere(0.03, 8, 6), 0xdc9a38, { p: [0, 0.032, i % 2 ? 0.009 : -0.009], s: [1.3, 0.3, 0.7], cast: false }); // vàng cháy
      mesh(o, G.cone(0.016, 0.03, 5), 0xf0dfb6, { p: [0.052, 0.022, 0], r: [0, 0, -Math.PI / 2], s: [1, 1, 0.5] }); // đuôi
      for (const px of [-0.025, -0.012, 0.0, 0.012]) mesh(o, G.box(0.003, 0.008, 0.02), 0xe8d3a0, { p: [px, 0.03, i % 2 ? -0.014 : 0.014], r: [0, 0, 0.3], cast: false }); // nếp gấp
      mesh(o, G.box(0.014, 0.003, 0.004), 0x5fae57, { p: [-0.005, 0.038, 0.0], r: [0, 0.6, 0], cast: false });
      mesh(o, G.sphere(0.003, 4, 4), 0xfff3d6, { p: [0.01, 0.038, 0.008], cast: false });
    }
    const cup = group(g, { p: [0, 0, 0] });
    mesh(cup, G.cyl(0.052, 0.04, 0.04, 16), 0xb5963a, { p: [0, 0.02, 0] });
    mesh(cup, G.cyl(0.044, 0.044, 0.004, 16), 0x1c0f0a, { p: [0, 0.042, 0], cast: false });
    for (const [x, z] of [[-0.02, 0.01], [0.015, -0.015], [0.01, 0.02], [-0.01, -0.02]]) mesh(cup, G.sphere(0.0035, 4, 4), 0xfff3d6, { p: [x, 0.046, z], cast: false });
  },
  oden: (g) => {
    // Nồi nhôm có quai gỗ: nước dùng nâu, đậu hũ chiên, củ cải, chả cá chikuwa, trứng, xiên đậu nành edamame + que tre
    const p = group(g, { p: [0, 0, 0] });
    mesh(p, G.cyl(0.15, 0.14, 0.1, 20), 0xc9ced4, { p: [0, 0.05, 0] });
    mesh(p, G.torus(0.15, 0.006, 5, 22), 0xdfe3e8, { p: [0, 0.1, 0], r: [Math.PI / 2, 0, 0] });
    mesh(p, G.cyl(0.14, 0.14, 0.004, 20), 0x9a5a1e, { p: [0, 0.097, 0], cast: false }); // nước dùng
    mesh(p, G.box(0.09, 0.022, 0.03), 0xd9a86a, { p: [-0.2, 0.085, 0] }); // quai gỗ
    mesh(p, G.box(0.04, 0.012, 0.016), 0xaab0b8, { p: [-0.152, 0.088, 0], cast: false });
    for (const [x, z, r] of [[0.0, -0.07, 0.2], [0.07, -0.02, -0.3], [0.03, 0.06, 0.5]]) mesh(g, G.box(0.05, 0.04, 0.05), 0xd9a45a, { p: [x, 0.108, z], r: [0.1, r, 0.05] }); // đậu hũ chiên
    for (const [x, z] of [[-0.06, -0.03], [-0.02, 0.0]]) mesh(g, G.cyl(0.032, 0.032, 0.03, 10), 0xf1e3c4, { p: [x, 0.106, z], r: [0.15, 0, 0.1] }); // củ cải
    for (const [x, z, r] of [[-0.08, 0.05, 0.4], [-0.04, 0.08, 0.1]]) {
      mesh(g, G.cyl(0.018, 0.018, 0.09, 8), 0xe8c48a, { p: [x, 0.108, z], r: [0.1, r, Math.PI / 2] }); // chikuwa
      mesh(g, G.cyl(0.011, 0.011, 0.002, 8), 0xf7efe0, { p: [x + 0.044 * Math.cos(r), 0.108, z - 0.044 * Math.sin(r)], r: [0.1, r, Math.PI / 2], cast: false });
    }
    mesh(g, G.sphere(0.034, 10, 8), 0xb87a3a, { p: [0.09, 0.106, 0.05], s: [1, 0.85, 1] }); // trứng
    for (let k = 0; k < 5; k++) mesh(g, G.capsule(0.01, 0.014), 0x8fcf4a, { p: [0.0 + k * 0.022 - 0.04, 0.114, 0.095], r: [0, 0, 0.5 + k * 0.04] }); // edamame
    for (const [x, z, r] of [[0.0, 0.095, 0.2], [0.04, -0.01, -0.5], [-0.03, -0.05, 0.9]]) mesh(g, G.cyl(0.003, 0.003, 0.2, 4), 0xd9b56a, { p: [x, 0.118, z], r: [0.1, r, Math.PI / 2 - 0.2], cast: false }); // que tre
  },
  karaage: (g) => {
    // Gà chiên giòn: 6 cục xù xì cam nâu chồng lên nhau, hành lá khoanh + mè trên mặt; bắp cải bào + chanh bên cạnh
    const chunks: Array<[number, number, number, number]> = [[-0.06, 0.035, 0.03, 1.1], [0.02, 0.03, 0.05, 1.0], [0.07, 0.035, 0.0, 1.05], [-0.02, 0.035, -0.04, 1.1], [-0.07, 0.03, -0.05, 0.9], [0.0, 0.08, 0.0, 1.0]];
    chunks.forEach(([x, y, z, sc], i) => {
      mesh(g, G.ico(0.045 * sc, 1), i % 2 ? 0xc8742a : 0xd6862f, { p: [x, y, z], s: [1.15, 0.85, 1], r: [i, i * 2, 0] });
      for (let k = 0; k < 3; k++) mesh(g, G.ico(0.015, 0), 0xe29a40, { p: [x + Math.cos(k * 2 + i) * 0.034, y + 0.012, z + Math.sin(k * 2 + i) * 0.034], r: [k, i, 0], cast: false }); // vảy bột
    });
    for (const [x, y, z] of [[-0.05, 0.075, 0.03], [0.03, 0.082, 0.05], [0.0, 0.12, 0.0], [0.07, 0.07, -0.01], [-0.02, 0.078, -0.04]]) mesh(g, G.torus(0.011, 0.0025, 4, 10), 0x6fcf4a, { p: [x, y, z], r: [Math.PI / 2 + x * 3, 0, 0], cast: false });
    for (const [x, y, z] of [[-0.03, 0.08, 0.0], [0.05, 0.09, 0.04], [0.01, 0.125, 0.01]]) mesh(g, G.sphere(0.003, 4, 4), 0xfff3d6, { p: [x, y, z], cast: false });
    for (let k = 0; k < 9; k++) mesh(g, G.cyl(0.0025, 0.0025, 0.07, 3), 0xeaf2c0, { p: [0.12 + (k % 3) * 0.012, 0.03 + (k % 2) * 0.01, -0.09 + (k % 4) * 0.01], r: [k * 0.4, k, 1.2 + k * 0.3], cast: false }); // bắp cải bào
    mesh(g, G.prism(), 0xf5d83a, { p: [0.13, 0.03, 0.09], r: [0, 0.5, 0], s: [0.07, 0.04, 0.03] }); // chanh
    mesh(g, G.prism(), 0xfff3a8, { p: [0.13, 0.03, 0.09], r: [0, 0.5, 0], s: [0.055, 0.032, 0.032], cast: false });
  },
  zaru_soba: (g) => {
    // Xửng tre tròn có sàn nan, tổ mì soba xám nâu cuộn xoáy, hành lá chẻ chỏm trên, chén mè rong biển; đũa gác miệng xửng; chén thuỷ tinh tsuyu + wasabi trên khay gỗ
    const st = group(g, { p: [-0.03, 0, -0.015] });
    mesh(st, G.cyl(0.125, 0.118, 0.07, 20), 0xe2bd7e, { p: [0, 0.035, 0] });
    mesh(st, G.torus(0.125, 0.007, 5, 24), 0xc9a064, { p: [0, 0.07, 0], r: [Math.PI / 2, 0, 0] });
    mesh(st, G.cyl(0.11, 0.11, 0.004, 20), 0xc9a064, { p: [0, 0.066, 0], cast: false });
    for (let i = -3; i <= 3; i++) mesh(st, G.box(0.016, 0.004, 0.2 - Math.abs(i) * 0.012), 0xb88a50, { p: [i * 0.03, 0.069, 0], cast: false }); // nan tre
    for (let k = 0; k < 11; k++) mesh(st, G.torus(0.062 - (k % 4) * 0.009 - k * 0.002, 0.0095, 4, 16), k % 2 ? 0xb89a82 : 0xa88a74, { p: [-0.012 + Math.cos(k) * 0.012, 0.078 + k * 0.0042, Math.sin(k) * 0.012], r: [Math.PI / 2 + Math.sin(k) * 0.3, Math.cos(k) * 0.3, k], cast: false }); // tổ mì
    for (let k = 0; k < 7; k++) mesh(st, G.box(0.003, 0.003, 0.05), 0x5fcf4a, { p: [-0.012, 0.13, 0], r: [0.6, k * 0.9, k * 0.15], cast: false }); // hành lá chẻ
    const cup = group(st, { p: [0.06, 0, 0.07] }); // chén mè rong biển
    mesh(cup, G.cyl(0.035, 0.025, 0.036, 12), 0xcfc0a4, { p: [0, 0.088, 0] });
    mesh(cup, G.cyl(0.03, 0.03, 0.004, 12), 0x2a2420, { p: [0, 0.107, 0], cast: false });
    for (const [x, z] of [[-0.01, 0.005], [0.012, -0.008], [0.0, 0.012]]) mesh(cup, G.sphere(0.003, 4, 4), 0xfff3d6, { p: [x, 0.11, z], cast: false });
    for (const sx of [-0.012, 0.012]) mesh(g, G.cyl(0.0035, 0.0035, 0.26, 5), 0x6a3a22, { p: [-0.0 + sx * 2, 0.105, -0.05 + sx * 1.5], r: [0.25, 0.5, 0.35] }); // đũa
    const gl = group(g, { p: [0.15, 0, 0.1] }); // chén tsuyu thuỷ tinh
    mesh(gl, G.cyl(0.036, 0.03, 0.04, 12), glassy(0xe6eef4, 0.6), { p: [0, 0.02, 0], cast: false });
    mesh(gl, G.cyl(0.031, 0.031, 0.004, 12), 0x2a1208, { p: [0, 0.036, 0], cast: false });
    mesh(g, G.box(0.06, 0.008, 0.06), 0xd9b078, { p: [-0.13, 0.004, 0.12], r: [0, 0.2, 0] }); // khay gỗ nhỏ + wasabi
    mesh(g, G.sphere(0.016, 8, 6), 0x9fcf5a, { p: [-0.13, 0.016, 0.12], s: [1, 0.8, 1], cast: false });
  },
  // ----- Quán Nhật: xe xiên nướng -----
  yasai_kushi: (g) => {
    // 5 xiên rau củ nướng song song: cà chua bi, măng tây / zucchini, ớt chuông 3 màu, cà tím + nấm, ớt xanh
    kushi2(g, -0.1, [[0xe5463c, 0.044, 0.022, 'b'], [0xe5463c, 0.044, 0.022, 'b'], [0xd93a30, 0.044, 0.022, 'b'], [0xe5463c, 0.044, 0.022, 'b']]);
    kushi2(g, -0.05, [[0x5fae57, 0.03, 0.02, 'd'], [0x3f7a35, 0.03, 0.02, 'd'], [0x5fae57, 0.03, 0.02, 'd'], [0x3f7a35, 0.03, 0.02, 'd'], [0x5fae57, 0.03, 0.02, 'd'], [0x3f7a35, 0.03, 0.02, 'd']]);
    kushi2(g, 0.0, [[0xe5463c, 0.02, 0.026, 'd'], [0xf2a62e, 0.02, 0.026, 'd'], [0xf2d33e, 0.02, 0.026, 'd'], [0xe5463c, 0.02, 0.026, 'd'], [0xf2a62e, 0.02, 0.026, 'd'], [0xf2d33e, 0.02, 0.026, 'd'], [0x4f9f3f, 0.02, 0.026, 'd']]);
    kushi2(g, 0.05, [[0x4a2a4a, 0.04, 0.022, 'd'], [0xa0703a, 0.04, 0.022, 'b'], [0x4a2a4a, 0.04, 0.022, 'd'], [0xa0703a, 0.04, 0.022, 'b'], [0x4a2a4a, 0.04, 0.022, 'd']]);
    kushi2(g, 0.1, [[0x4f9f3f, 0.05, 0.014, 'b'], [0x5fae57, 0.05, 0.014, 'b'], [0x4f9f3f, 0.05, 0.014, 'b'], [0x5fae57, 0.05, 0.014, 'b'], [0x4f9f3f, 0.05, 0.014, 'b']]);
  },
  negima: (g) => {
    // 3 xiên gà - hành tây: thịt gà nâu cháy xen khúc hành ba rô trắng xanh, mè rắc
    for (const z of [-0.07, 0, 0.07]) {
      const off = z === 0 ? 0.03 : 0;
      kushi2(g, z, [[0xcf8c4a, 0.05, 0.026, 'b'], [0xe3ecb0, 0.032, 0.022, 'd'], [0xcf8c4a, 0.05, 0.026, 'b'], [0xdbe8a0, 0.032, 0.022, 'd'], [0xcf8c4a, 0.05, 0.026, 'b'], [0x8fc45a, 0.03, 0.02, 'd']], 0.034 + off * 0);
      for (const x of [-0.08, -0.02, 0.05]) {
        mesh(g, G.box(0.014, 0.004, 0.01), 0x4a2a14, { p: [x + off, 0.058, z + 0.005], cast: false }); // vết cháy
        mesh(g, G.sphere(0.003, 4, 4), 0xfff3d6, { p: [x + 0.012, 0.062, z - 0.006], cast: false });
        mesh(g, G.sphere(0.003, 4, 4), 0xfff3d6, { p: [x - 0.01, 0.06, z + 0.01], cast: false });
      }
    }
  },
  tsukune: (g) => {
    // 8 viên thịt gà nướng sốt bóng nâu đỏ, mè + hành lá, 3 que tre xuyên hàng; vũng sốt, mù tạt vàng, lá tía tô, chanh
    mesh(g, G.cyl(0.13, 0.13, 0.003, 18), 0x6a3418, { p: [0.0, 0.002, 0.0], s: [1.15, 1, 0.9], cast: false }); // sốt loang
    for (const z of [-0.07, 0, 0.07]) mesh(g, G.cyl(0.004, 0.004, 0.27, 5), 0xe6cf9a, { p: [0.04, 0.032, z], r: [0, 0, Math.PI / 2], cast: false });
    let n = 0;
    for (const z of [-0.07, 0, 0.07]) for (const x of [-0.07, 0, 0.07]) {
      if (z === -0.07 && x === -0.07) continue;
      mesh(g, G.sphere(0.033, 12, 10), n % 2 ? 0x8a4a22 : 0x7a3e1c, { p: [x, 0.036, z], s: [1, 0.92, 1] });
      mesh(g, G.sphere(0.014, 8, 6), 0xb8682c, { p: [x - 0.008, 0.062, z - 0.008], s: [1.2, 0.5, 1], cast: false }); // vệt bóng
      mesh(g, G.cyl(0.008, 0.008, 0.004, 6), 0x5fcf4a, { p: [x + 0.005, 0.07, z + 0.004], cast: false });
      for (const [sx, sz] of [[-0.012, 0.01], [0.012, -0.008], [0.0, 0.016]]) mesh(g, G.sphere(0.003, 4, 4), 0xfff3d6, { p: [x + sx, 0.066, z + sz], cast: false });
      n++;
    }
    mesh(g, G.ico(0.045, 0), 0x3f8f3a, { p: [-0.1, 0.012, -0.11], s: [1.3, 0.2, 1.1], r: [0, 0.6, 0], cast: false }); // tía tô
    mesh(g, G.prism(), 0xf5d83a, { p: [0.0, 0.025, -0.14], r: [0, 0.2, 0], s: [0.07, 0.04, 0.03] }); // chanh
    mesh(g, G.sphere(0.018, 8, 6), 0xe8c24a, { p: [0.12, 0.012, 0.1], s: [1.2, 0.6, 1], cast: false }); // mù tạt
  },
  butabara: (g) => {
    // 2 xiên ba chỉ heo dạng khối dẹt xếp lớp, sốt đỏ cam bóng, đầu cháy xém, hành lá + tỏi phi; cán tre dẹt; lá chuối lót
    mesh(g, G.ico(0.07, 0), 0x4f8f3a, { p: [0.0, 0.006, -0.02], s: [2.2, 0.08, 2.0], r: [0, 0.2, 0], cast: false });
    for (const x of [-0.055, 0.055]) {
      const k = group(g, { p: [x, 0.03, 0.0] });
      const layers = [0xe8642e, 0xf4a35a, 0xe05a28, 0xf4a35a, 0xe8642e];
      layers.forEach((c, i) => mesh(k, G.box(0.05, 0.007, 0.15), c, { p: [0, -0.0145 + i * 0.0072, -0.01] })); // lớp thịt - mỡ
      mesh(k, G.box(0.05, 0.036, 0.012), 0x2a1408, { p: [0, 0, -0.088], cast: false }); // đầu cháy
      mesh(k, G.box(0.016, 0.004, 0.11), 0xe9cf9a, { p: [0, 0.0, 0.12] }); // cán tre dẹt
      mesh(k, G.box(0.024, 0.004, 0.02), 0xe9cf9a, { p: [0, 0.0, 0.18] });
      for (let i = 0; i < 5; i++) mesh(k, G.torus(0.01, 0.0022, 4, 8), 0x6fcf4a, { p: [(i % 2 - 0.5) * 0.02, 0.02, -0.05 + i * 0.022], r: [Math.PI / 2, 0, i], cast: false }); // hành lá
      for (const [px, pz] of [[-0.012, -0.03], [0.014, 0.02], [0.0, -0.07]]) mesh(k, G.sphere(0.004, 4, 4), 0xe9cf8a, { p: [px, 0.02, pz], cast: false }); // tỏi phi
    }
  },
  ebi_kushi: (g) => {
    // 3 con tôm nguyên con xiên que, nướng cam đỏ, vết cháy, râu + đầu sẫm bên trái, đuôi xòe bên phải, lá tre lót
    mesh(g, G.ico(0.07, 0), 0x3f7f3a, { p: [-0.06, 0.008, -0.1], s: [2.4, 0.08, 1.1], r: [0, 0.3, 0], cast: false });
    for (const z of [-0.07, 0.0, 0.07]) {
      const t = group(g, { p: [0, 0.03, z], r: [0, z * 1.2, 0] });
      mesh(t, G.cyl(0.003, 0.003, 0.14, 4), 0xe9cf9a, { p: [0.14, 0.0, 0], r: [0, 0, Math.PI / 2], cast: false }); // que tre
      for (let k = 0; k < 7; k++) {
        const r = 0.027 - k * 0.0021;
        mesh(t, G.sphere(r, 10, 8), k % 2 ? 0xf08a3e : 0xf49a50, { p: [-0.09 + k * 0.026, 0.004 * Math.sin(k * 0.8), 0], s: [1.2, 0.95, 1] }); // đốt thân
      }
      mesh(t, G.sphere(0.03, 10, 8), 0xc9461f, { p: [-0.108, 0.004, 0], s: [1.3, 1, 1] }); // đầu
      for (const [dz, rz] of [[-0.02, 0.4], [0.02, -0.4]]) mesh(t, G.cyl(0.0015, 0.0015, 0.07, 3), 0xd9b080, { p: [-0.15, 0.006, dz * 1.5], r: [0, rz, Math.PI / 2], cast: false }); // râu
      for (const px of [-0.06, -0.01, 0.03]) mesh(t, G.box(0.012, 0.004, 0.014), 0x3a1a10, { p: [px, 0.026, 0.004], cast: false }); // vết cháy
      for (const dz of [-0.016, 0, 0.016]) mesh(t, G.cone(0.011, 0.04, 4), 0xe5543a, { p: [0.082, 0.002, dz], r: [0, 0, -Math.PI / 2 + dz * 12], s: [1, 1, 0.5] }); // đuôi xòe
    }
  },
  ika_yaki: (g) => {
    // 3 xiên mực nướng: khoanh mực kem có vằn cháy, vây tím ở đầu, râu mực cuộn ở cuối; chén sốt đậu phộng, chanh, ớt, hành tím
    for (const z of [-0.05, 0.02, 0.09]) {
      mesh(g, G.cyl(0.004, 0.004, 0.32, 5), 0xe9cf9a, { p: [0.02, 0.04, z], r: [0, 0, Math.PI / 2], cast: false });
      for (let k = 0; k < 6; k++) {
        mesh(g, G.cyl(0.023, 0.023, 0.016, 12), 0xefdcc0, { p: [-0.06 + k * 0.02, 0.04, z], r: [0, 0, Math.PI / 2] }); // khoanh mực
        mesh(g, G.cyl(0.0235, 0.0235, 0.004, 12), 0x3a1d10, { p: [-0.05 + k * 0.02, 0.04, z], r: [0, 0, Math.PI / 2], cast: false }); // vằn cháy
      }
      mesh(g, G.prism(), 0x9a6a68, { p: [0.082, 0.04, z], r: [0, 0, -Math.PI / 2], s: [0.045, 0.04, 0.012] }); // vây
      for (let t = 0; t < 3; t++) mesh(g, G.capsule(0.006, 0.05), 0xd9b0a0, { p: [-0.11 - t * 0.012, 0.03 - t * 0.003, z + (t - 1) * 0.014], r: [0, (t - 1) * 0.5, Math.PI / 2 + 0.3] }); // râu
    }
    const cup = group(g, { p: [-0.02, 0, -0.14] }); // sốt đậu phộng
    mesh(cup, G.cyl(0.05, 0.036, 0.04, 14), 0xe2d8c6, { p: [0, 0.02, 0] });
    mesh(cup, G.cyl(0.043, 0.043, 0.004, 14), 0xa8651f, { p: [0, 0.041, 0], cast: false });
    for (const [x, z] of [[-0.012, 0.006], [0.01, -0.01], [0.002, 0.014]]) mesh(cup, G.sphere(0.006, 4, 4), 0xe8c88a, { p: [x, 0.046, z], cast: false });
    for (const [x, z] of [[0.1, -0.13], [0.13, -0.1]]) mesh(g, G.sphere(0.022, 8, 6), 0x9fd04a, { p: [x, 0.012, z], s: [1, 0.55, 1], cast: false }); // chanh
    mesh(g, G.capsule(0.006, 0.05), 0xe5362a, { p: [-0.13, 0.008, 0.12], r: [0, 0.5, Math.PI / 2], cast: false }); // ớt
  },
  kushikatsu: (g) => {
    // 7 xiên chiên xù vàng cam: thanh dài, tôm lộ đuôi, thịt lộ mặt cắt, phô mai lộ ruột trắng, ớt xanh; chén sốt nâu
    const bread = 0xe0932f;
    const item = (x: number, z: number, yaw: number, kind: 'rod' | 'shrimp' | 'pork' | 'cheese' | 'pepper' | 'ball'): void => {
      const o = group(g, { p: [x, 0.025, z], r: [0, yaw, 0] });
      mesh(o, G.cyl(0.003, 0.003, 0.12, 4), 0xe9cf9a, { p: [0, 0, -0.12], r: [Math.PI / 2, 0, 0], cast: false }); // que
      if (kind === 'rod') mesh(o, G.cyl(0.022, 0.022, 0.12, 10), bread, { p: [0, 0, -0.01], r: [Math.PI / 2, 0, 0] });
      else if (kind === 'ball') mesh(o, G.sphere(0.03, 10, 8), bread, { p: [0, 0, 0.0], s: [1, 0.9, 1.1] });
      else if (kind === 'shrimp') {
        mesh(o, G.cyl(0.024, 0.02, 0.12, 10), bread, { p: [0, 0, -0.01], r: [Math.PI / 2, 0, 0] });
        for (const dx of [-0.008, 0.008]) mesh(o, G.cone(0.008, 0.04, 4), 0xf4682c, { p: [dx, 0.004, 0.07], r: [Math.PI / 2, 0, dx * 20], s: [1, 1, 0.5] }); // đuôi tôm
      } else if (kind === 'pork') {
        mesh(o, G.box(0.04, 0.036, 0.1), 0x8a4a2a, { p: [0, 0, -0.01] });
        mesh(o, G.box(0.042, 0.034, 0.02), 0xc07a4a, { p: [0, 0, 0.055], cast: false }); // mặt cắt thịt
        mesh(o, G.box(0.044, 0.01, 0.1), 0xd0a068, { p: [0, 0.01, -0.01], cast: false });
      } else if (kind === 'cheese') {
        mesh(o, G.box(0.05, 0.036, 0.05), bread, { p: [0, 0, 0.0] });
        mesh(o, G.box(0.038, 0.024, 0.003), 0xfff6e0, { p: [0, 0, 0.0265], cast: false }); // ruột phô mai
      } else {
        mesh(o, G.box(0.04, 0.03, 0.05), bread, { p: [0, 0, 0.0] });
        mesh(o, G.box(0.03, 0.022, 0.003), 0x5f9f3a, { p: [0, 0, 0.0265], cast: false }); // ớt xanh lộ ruột
      }
    };
    item(-0.12, 0.0, 0.05, 'pork');
    item(-0.07, -0.02, 0.08, 'rod');
    item(-0.02, -0.02, -0.02, 'shrimp');
    item(0.03, -0.02, 0.04, 'rod');
    item(0.08, -0.03, 0.1, 'ball');
    item(0.0, 0.07, 0.05, 'cheese');
    item(0.06, 0.07, -0.1, 'cheese');
    item(0.12, 0.05, 0.1, 'pepper');
    mesh(g, G.cyl(0.045, 0.034, 0.03, 14), 0xe9e4d8, { p: [-0.1, 0.015, 0.12] }); // chén sốt
    mesh(g, G.cyl(0.039, 0.039, 0.004, 14), 0x6a3418, { p: [-0.1, 0.031, 0.12], cast: false });
  },
  sake_kushi: (g) => {
    // 3 xiên cá hồi khối vuông nướng cam, vạch cháy đen, sốt xanh rưới; chén sốt xanh + chanh
    for (const z of [-0.06, 0.01, 0.08]) {
      mesh(g, G.cyl(0.004, 0.004, 0.32, 5), 0xe9cf9a, { p: [0.03, 0.03, z], r: [0, 0, Math.PI / 2], cast: false });
      for (let k = 0; k < 4; k++) {
        const x = -0.09 + k * 0.05 + (z > 0 ? 0.015 : 0);
        mesh(g, G.box(0.046, 0.044, 0.046), 0xf27a42, { p: [x, 0.03, z], r: [0, k * 0.1, 0] });
        mesh(g, G.box(0.048, 0.003, 0.012), 0x2a1408, { p: [x, 0.053, z - 0.008], r: [0, k * 0.1, 0], cast: false }); // vạch cháy
        mesh(g, G.box(0.048, 0.003, 0.012), 0x2a1408, { p: [x, 0.053, z + 0.012], r: [0, k * 0.1, 0], cast: false });
        mesh(g, G.box(0.03, 0.003, 0.014), 0x5fae3a, { p: [x + 0.003, 0.054, z + 0.002], r: [0, k * 0.5, 0], cast: false }); // sốt xanh
      }
    }
    const cup = group(g, { p: [-0.1, 0, -0.14] });
    mesh(cup, G.cyl(0.05, 0.036, 0.04, 14), 0xe8d78a, { p: [0, 0.02, 0] });
    mesh(cup, G.cyl(0.043, 0.043, 0.004, 14), 0x6fae3a, { p: [0, 0.041, 0], cast: false });
    mesh(g, G.prism(), 0xf5d83a, { p: [0.12, 0.025, -0.12], r: [0, 0.4, 0], s: [0.07, 0.04, 0.03] }); // chanh
  },
  gyu_kushi: (g) => {
    // 5 xiên bò cuốn hành: cuộn thịt bò nâu sốt bóng, hành trắng lòi ở đầu, mè + hành lá rắc; wasabi, chanh, chén sốt
    for (let i = 0; i < 5; i++) {
      const x = -0.1 + i * 0.05;
      const o = group(g, { p: [x, 0.03, 0.0], r: [0, (i - 2) * 0.04, 0] });
      mesh(o, G.cyl(0.003, 0.003, 0.1, 4), 0xe9cf9a, { p: [0, 0, -0.1], r: [Math.PI / 2, 0, 0], cast: false }); // que
      mesh(o, G.cyl(0.026, 0.026, 0.13, 12), 0x6b2e1c, { p: [0, 0, -0.01], r: [Math.PI / 2, 0, 0] }); // cuộn bò
      for (const dz of [-0.04, -0.01, 0.02]) mesh(o, G.torus(0.0265, 0.003, 4, 12), 0x8a4224, { p: [0, 0, dz], cast: false }); // vân cuộn
      mesh(o, G.cyl(0.0175, 0.0175, 0.02, 10), 0xf5ecb8, { p: [0, 0, 0.062], r: [Math.PI / 2, 0, 0] }); // hành lòi ra
      mesh(o, G.sphere(0.02, 6, 5), 0xa04a24, { p: [0, 0.02, -0.01], s: [1.2, 0.4, 3], cast: false }); // sốt bóng
      for (const [sx, sz] of [[-0.006, -0.03], [0.008, -0.01], [-0.004, 0.015], [0.006, 0.03]]) mesh(o, G.sphere(0.003, 4, 4), 0xfff3d6, { p: [sx, 0.026, sz], cast: false });
      for (const sz of [-0.02, 0.01]) mesh(o, G.box(0.007, 0.004, 0.007), 0x5fcf4a, { p: [0.004, 0.027, sz], cast: false });
    }
    mesh(g, G.sphere(0.022, 8, 6), 0x9fcf5a, { p: [-0.14, 0.012, 0.12], s: [1.2, 0.6, 1], cast: false }); // wasabi
    mesh(g, G.prism(), 0xf5d83a, { p: [-0.13, 0.025, -0.12], r: [0, 0.4, 0], s: [0.07, 0.04, 0.03] }); // chanh
    mesh(g, G.cyl(0.04, 0.03, 0.03, 12), 0x3a3028, { p: [0.12, 0.015, -0.12] }); // chén nước tương
    mesh(g, G.cyl(0.034, 0.034, 0.004, 12), 0x1c0f0a, { p: [0.12, 0.031, -0.12], cast: false });
  },
  // ----- Quán Nhật: xe takoyaki / okonomiyaki -----
  yakisoba: (g) => {
    // Mì xào ochre nâu rối trên đĩa gốm sẫm, thịt heo, bắp cải vàng, cà rốt cam, gừng đỏ chất đỉnh, tảo xanh rắc
    mesh(g, G.cyl(0.17, 0.12, 0.03, 20), 0x4a3f38, { p: [0, 0.015, 0] });
    mesh(g, G.cyl(0.14, 0.14, 0.004, 20), 0x5c4e45, { p: [0, 0.031, 0], cast: false });
    noodlePile(g, 0, 0, 0xb5742c, 0.115);
    for (const [x, z, r] of [[0.07, 0.04, 0.3], [-0.06, 0.05, 1.1], [0.0, -0.07, 0.6], [0.09, -0.03, 2.0]]) mesh(g, G.box(0.04, 0.008, 0.026), 0xb8825a, { p: [x, 0.075, z], r: [0, r, 0.1], cast: false }); // thịt
    for (const [x, z] of [[-0.05, -0.04], [0.05, -0.05], [-0.09, 0.0], [0.0, 0.07]]) mesh(g, G.sphere(0.02, 6, 5), 0xe8e2a0, { p: [x, 0.07, z], s: [1.3, 0.45, 1], cast: false }); // bắp cải
    for (const [x, z, r] of [[0.03, 0.02, 0.4], [-0.04, 0.0, 1.5], [0.06, -0.05, 2.5]]) mesh(g, G.box(0.04, 0.006, 0.009), 0xf0742a, { p: [x, 0.092, z], r: [0, r, 0], cast: false }); // cà rốt
    for (let k = 0; k < 6; k++) mesh(g, G.box(0.034, 0.005, 0.006), 0xf06a5a, { p: [Math.cos(k * 1.1) * 0.012, 0.11 + k * 0.003, Math.sin(k * 1.1) * 0.012], r: [k * 0.2, k * 1.0, 0.3], cast: false }); // gừng đỏ
    for (let k = 0; k < 12; k++) mesh(g, G.sphere(0.0045, 4, 4), 0x4f9f3a, { p: [Math.cos(k * 2.2) * 0.05, 0.1 + (k % 3) * 0.003, Math.sin(k * 1.9) * 0.05], cast: false }); // tảo xanh
  },
  okonomiyaki: (g) => {
    mesh(g, G.cyl(0.18, 0.15, 0.02, 20), 0x2e2a28, { p: [0, 0.01, 0] }); // đĩa sắt đen
    okonomi(g, 0, 0, 0.14);
  },
  yakisoba_pan: (g) => {
    // Bánh mì dài vàng nâu bóng bóc giấy nến, nhét mì xào dọc đường rạch, gừng đỏ + rau xanh trên
    const w = group(g, { p: [0, 0, 0], r: [0, 0.25, 0] });
    mesh(w, G.box(0.22, 0.004, 0.14), 0xd8c09a, { p: [0, 0.002, 0], r: [0, 0.05, 0] }); // giấy nến
    mesh(w, G.capsule(0.043, 0.15), 0xd8943a, { p: [0, 0.048, 0.0], r: [0, 0, Math.PI / 2], s: [1, 0.85, 1.2] }); // ổ bánh
    mesh(w, G.capsule(0.03, 0.14), 0xe9b866, { p: [0, 0.062, -0.018], r: [0, 0, Math.PI / 2], s: [1, 0.6, 1], cast: false }); // lớp bóng
    mesh(w, G.box(0.16, 0.01, 0.026), 0xf0d9a0, { p: [0, 0.086, 0.015], cast: false }); // đường rạch
    for (let k = 0; k < 9; k++) mesh(w, G.torus(0.014, 0.0065, 4, 10), 0xe0a43a, { p: [-0.07 + k * 0.0175, 0.096, 0.015], r: [Math.PI / 2 + Math.sin(k) * 0.4, Math.cos(k) * 0.4, k], cast: false }); // mì
    for (const [x, r] of [[-0.02, 0.2], [0.0, -0.3], [0.02, 0.5], [-0.01, 0.9]]) mesh(w, G.box(0.03, 0.005, 0.007), 0xf06a5a, { p: [x, 0.108, 0.015], r: [0, r, 0.1], cast: false }); // gừng đỏ
    for (const x of [-0.05, 0.04, 0.06]) mesh(w, G.sphere(0.008, 5, 4), 0x4f9f3a, { p: [x, 0.104, 0.02], s: [1.3, 0.5, 1], cast: false });
  },
  tonpeiyaki: (g) => {
    // Trứng cuộn dài vàng, sốt nâu cam + mayo kẻ ngang, hành lá thái; trên chảo gang đen, có xẻng
    mesh(g, G.cyl(0.19, 0.19, 0.012, 20), 0x2a2623, { p: [0, 0.006, 0] });
    const o = group(g, { p: [0, 0, 0], r: [0, -0.15, 0] });
    mesh(o, G.capsule(0.05, 0.17), 0xf0b83a, { p: [0, 0.048, 0], r: [0, 0, Math.PI / 2], s: [1, 0.75, 1.15] }); // thân trứng
    mesh(o, G.capsule(0.04, 0.15), 0xc8641e, { p: [0, 0.062, 0], r: [0, 0, Math.PI / 2], s: [1, 0.6, 1.1], cast: false }); // sốt
    for (let i = -4; i <= 4; i++) mesh(o, G.box(0.009, 0.004, 0.075 * (1 - Math.abs(i) * 0.05)), 0xfff6e0, { p: [i * 0.021, 0.094, 0], r: [0, 0.35, 0], cast: false }); // mayo
    for (let k = 0; k < 14; k++) mesh(o, G.torus(0.007, 0.0025, 4, 8), 0x5ab04a, { p: [-0.07 + (k % 7) * 0.024 + Math.sin(k) * 0.01, 0.098 + (k % 3) * 0.003, Math.cos(k * 1.7) * 0.025], r: [Math.PI / 2 + Math.sin(k) * 0.6, Math.cos(k) * 0.6, k], cast: false }); // hành
    mesh(g, G.box(0.1, 0.004, 0.05), 0xbfc4c8, { p: [0.12, 0.02, 0.1], r: [0, 0.6, 0.12] }); // xẻng
    mesh(g, G.box(0.07, 0.01, 0.012), 0x6a3a1e, { p: [0.17, 0.028, 0.14], r: [0, 0.6, 0.12] });
  },
  cheese_takoyaki: (g) => {
    // 6 viên phủ sốt phô mai kem, sốt nâu chảy dưới đáy, ớt bột + ngò rắc, tăm tre, chén gỗ sốt
    mesh(g, G.box(0.25, 0.015, 0.15), 0xd9b56a, { p: [0, 0.008, 0] });
    for (let i = 0; i < 6; i++) {
      const x = -0.075 + (i % 3) * 0.075;
      const z = i < 3 ? -0.034 : 0.034;
      mesh(g, G.sphere(0.034, 12, 10), 0xc98330, { p: [x, 0.044, z] });
      mesh(g, G.sphere(0.036, 10, 8), 0xf6e3a4, { p: [x, 0.058, z], s: [1, 0.7, 1], cast: false }); // phô mai phủ
      mesh(g, G.sphere(0.012, 6, 5), 0xf6e3a4, { p: [x + 0.026, 0.036, z + 0.02], s: [1, 1.5, 1], cast: false }); // phô mai chảy
      mesh(g, G.box(0.06, 0.004, 0.007), 0xfff6e0, { p: [x, 0.087, z], r: [0, 0.6 + i * 0.3, 0], cast: false }); // mayo
      for (let k = 0; k < 3; k++) mesh(g, G.sphere(0.0045, 4, 3), 0xd0301c, { p: [x + (k - 1) * 0.016, 0.088, z + ((k + i) % 3 - 1) * 0.012], cast: false }); // ớt
    }
    mesh(g, G.cyl(0.0035, 0.0035, 0.1, 5), 0xd9a860, { p: [0.04, 0.1, -0.034], r: [0.5, 0, 0.9] }); // tăm tre
    const c = group(g, { p: [-0.1, 0, -0.095] });
    mesh(c, G.cyl(0.032, 0.026, 0.035, 12), 0xc79a62, { p: [0, 0.018, 0] }); // chén gỗ
    mesh(c, G.cyl(0.026, 0.026, 0.004, 12), 0xf6e3a4, { p: [0, 0.035, 0], cast: false }); // sốt phô mai
  },
  seafood_okonomi: (g) => {
    // Chảo gang đen, bánh dày lộ lớp bắp cải, ụ cá bào trên cùng, tôm hồng quanh, mayo kẻ, rong biển; đĩa gừng đỏ phía sau
    mesh(g, G.cyl(0.19, 0.19, 0.012, 22), 0x2a2623, { p: [0, 0.006, 0] });
    mesh(g, G.cyl(0.135, 0.14, 0.05, 20), 0xd9a860, { p: [0, 0.037, 0] });
    for (let k = 0; k < 10; k++) mesh(g, G.cyl(0.14, 0.14, 0.008, 18), k % 2 ? 0xcfd98a : 0xe9c070, { p: [0, 0.018 + k * 0.0044, 0], cast: false, s: [1.005, 1, 1.005] }); // lớp bắp cải ở rìa
    mesh(g, G.cyl(0.128, 0.128, 0.006, 20), 0x6a3418, { p: [0, 0.064, 0], cast: false }); // sốt
    for (let i = -3; i <= 3; i++) mesh(g, G.box(0.008, 0.004, 0.22 * (1 - Math.abs(i) * 0.1)), 0xfff6e0, { p: [i * 0.034, 0.069, 0], r: [0, 0.7, 0], cast: false }); // mayo
    for (let k = 0; k < 16; k++) mesh(g, G.sphere(0.007, 4, 4), 0x3f8f3a, { p: [Math.cos(k * 2.4) * 0.09, 0.071, Math.sin(k * 2.4) * 0.09], cast: false });
    for (let k = 0; k < 14; k++) mesh(g, G.box(0.032, 0.003, 0.014), 0xe8b890, { p: [Math.cos(k * 1.9) * 0.03, 0.076 + k * 0.004, Math.sin(k * 1.9) * 0.03], r: [k * 0.3, k, k * 0.2], cast: false }); // cá bào
    for (let i = 0; i < 4; i++) {
      const a = 0.6 + i * 1.55;
      const sh = group(g, { p: [Math.cos(a) * 0.075, 0.075, Math.sin(a) * 0.075], r: [0, -a, 0] });
      mesh(sh, G.torus(0.022, 0.012, 6, 10, Math.PI * 1.5), 0xf08a58, { r: [Math.PI / 2, 0, 0.5] }); // tôm cong
      mesh(sh, G.cone(0.012, 0.026, 4), 0xe5463c, { p: [0.022, 0, 0.012], r: [0, 0, -1.2] }); // đuôi
    }
    mesh(g, G.cyl(0.03, 0.026, 0.012, 10), 0xeeeeee, { p: [-0.12, 0.006, -0.17] }); // đĩa gừng
    mesh(g, G.ico(0.02, 0), 0xe5463c, { p: [-0.12, 0.02, -0.17], s: [1.3, 0.7, 1], cast: false });
  },
  modanyaki: (g) => {
    // Bánh kẹp mì: lộ lớp mì + bắp cải ở rìa, trứng ốp trên cùng, sốt nâu, mayo kẻ, cá bào, hành lá, xẻng
    mesh(g, G.box(0.38, 0.012, 0.3), 0x5a5f66, { p: [0, 0.006, 0] }); // bếp sắt
    mesh(g, G.cyl(0.135, 0.14, 0.03, 20), 0xd9a860, { p: [0, 0.027, 0] });
    for (let k = 0; k < 6; k++) mesh(g, G.cyl(0.14, 0.14, 0.008, 18), k % 2 ? 0xcfd98a : 0xe9c070, { p: [0, 0.02 + k * 0.0044, 0], cast: false, s: [1.005, 1, 1.005] }); // bắp cải ở rìa
    noodlePile(g, 0, 0, 0xb5742c, 0.1);
    mesh(g, G.cyl(0.11, 0.11, 0.012, 18), 0xd9a860, { p: [0, 0.08, 0], cast: false });
    mesh(g, G.cyl(0.1, 0.1, 0.006, 18), 0x6a3418, { p: [0, 0.088, 0], cast: false }); // sốt
    for (let i = -3; i <= 3; i++) mesh(g, G.box(0.008, 0.004, 0.18 * (1 - Math.abs(i) * 0.1)), 0xfff6e0, { p: [i * 0.03, 0.093, 0], r: [0, 0.7, 0], cast: false });
    for (let k = 0; k < 10; k++) mesh(g, G.box(0.03, 0.003, 0.013), 0xe8b890, { p: [-0.05 + Math.cos(k * 1.9) * 0.025, 0.098 + k * 0.003, 0.02 + Math.sin(k * 1.9) * 0.025], r: [k * 0.3, k, k * 0.2], cast: false });
    friedEgg(g, 0.05, 0.1, -0.03, 0.7); // trứng ốp
    for (let k = 0; k < 10; k++) mesh(g, G.cyl(0.004, 0.004, 0.012, 4), 0x5ab04a, { p: [Math.cos(k * 2.4) * 0.07, 0.1, Math.sin(k * 2.4) * 0.07], r: [Math.PI / 2, k, 0], cast: false }); // hành
    mesh(g, G.box(0.1, 0.004, 0.05), 0xbfc4c8, { p: [0.15, 0.02, 0.1], r: [0, 0.6, 0.12] }); // xẻng
  },
  mochi_okonomi: (g) => {
    // Chảo gang đen, bánh dày cháy cạnh, phô mai kéo sợi, 4 khối mochi trắng cháy xém, cá bào + hành lá
    mesh(g, G.cyl(0.19, 0.19, 0.012, 22), 0x2a2623, { p: [0, 0.006, 0] });
    okonomi(g, 0, 0, 0.14, 0xe0b45e);
    mesh(g, G.cyl(0.125, 0.125, 0.004, 18), 0xf5d46a, { p: [0, 0.047, 0], cast: false }); // phô mai chảy
    for (const [x, z] of [[-0.06, -0.04], [0.065, -0.03], [-0.02, 0.06], [0.07, 0.07]]) {
      mesh(g, G.box(0.045, 0.034, 0.045), 0xfffdf6, { p: [x, 0.066, z], r: [0, x * 12, 0] }); // mochi
      mesh(g, G.box(0.035, 0.006, 0.035), 0xd49a4a, { p: [x, 0.085, z], r: [0, x * 12, 0], cast: false }); // cháy xém
    }
    for (let k = 0; k < 5; k++) mesh(g, G.cyl(0.003, 0.003, 0.07, 4), 0xf5d46a, { p: [0.1 + k * 0.004, 0.06 + k * 0.012, 0.0], r: [0, 0.2 * k, 1.1 + k * 0.1], cast: false }); // phô mai kéo sợi
    for (let k = 0; k < 8; k++) mesh(g, G.box(0.014, 0.003, 0.01), 0x5ab04a, { p: [Math.cos(k * 2.4) * 0.07, 0.09, Math.sin(k * 2.4) * 0.07], r: [0, k, 0], cast: false });
  },
  // ----- Quán Hàn -----
  eomuk_guk: (g) => {
    // Nồi/tô nâu đậm đựng nước dùng trong, xiên chả cá: cuộn gợn sóng, ống trắng, vòng chiên, củ cải; hành + ớt thái, chén sốt hành
    mesh(g, G.cyl(0.165, 0.12, 0.09, 20), 0x3a2620, { p: [0, 0.045, 0] });
    mesh(g, G.torus(0.165, 0.008, 5, 22), 0x2a1a16, { p: [0, 0.09, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.15, 0.15, 0.006, 20), 0xc9c2b0, { p: [0, 0.082, 0], cast: false }); // nước dùng
    mesh(g, G.box(0.06, 0.03, 0.04), 0xf2f0e8, { p: [0.07, 0.092, 0.08], r: [0, 0.4, 0.1] }); // củ cải
    mesh(g, G.torus(0.025, 0.011, 6, 12), 0xd9a860, { p: [-0.02, 0.094, 0.08], r: [Math.PI / 2, 0, 0] }); // vòng chiên
    const sk = (x: number, z: number, ry: number, parts: Array<[number, number]>): void => {
      const w = group(g, { p: [x, 0.1, z], r: [0, ry, 0.12] });
      mesh(w, G.cyl(0.0035, 0.0035, 0.26, 5), 0xe0c288, { p: [0, 0, 0.0], r: [Math.PI / 2, 0, 0], cast: false });
      for (const [zz, kind] of parts) {
        if (kind === 0) for (let k = 0; k < 4; k++) mesh(w, G.box(0.034, 0.022, 0.012), 0xd9aa68, { p: [(k % 2) * 0.01, 0.0, zz + k * 0.017], r: [0.2 * (k % 2 ? 1 : -1), 0, 0] }); // gợn sóng
        else mesh(w, G.capsule(0.018, 0.05), 0xf3efe4, { p: [0, 0, zz], r: [Math.PI / 2, 0, 0] });
      }
    };
    sk(-0.07, 0.0, -0.1, [[-0.1, 0], [-0.02, 0]]);
    sk(0.0, 0.02, 0.05, [[-0.1, 1], [-0.02, 0]]);
    sk(0.075, -0.005, 0.1, [[-0.09, 0], [0.0, 1]]);
    for (let k = 0; k < 14; k++) mesh(g, G.torus(0.007, 0.0028, 4, 8), k % 4 ? 0x4faa3e : 0xe5463c, { p: [Math.cos(k * 2.3) * 0.11, 0.087, Math.sin(k * 2.3) * 0.1], r: [Math.PI / 2, 0, 0], cast: false });
    const c = group(g, { p: [-0.13, 0, -0.16] });
    mesh(c, G.cyl(0.035, 0.026, 0.03, 12), 0x3a2620, { p: [0, 0.015, 0] });
    mesh(c, G.cyl(0.03, 0.03, 0.004, 12), 0x5a3a1a, { p: [0, 0.03, 0], cast: false });
  },
  sotteok: (g) => {
    // 4 xiên xếp song song trên đĩa gỗ lót giấy nến: xúc xích đỏ bóng xen bánh gạo vàng cam rắc rau thơm; 2 chén sốt cà + mù tạt
    mesh(g, G.cyl(0.19, 0.19, 0.01, 22), 0x9a5a34, { p: [0, 0.005, 0] });
    mesh(g, G.box(0.26, 0.004, 0.24), 0xf1ece0, { p: [0, 0.012, 0], r: [0, 0.2, 0] }); // giấy
    for (let j = 0; j < 4; j++) {
      const w = group(g, { p: [-0.075 + j * 0.05, 0.03, 0], r: [0, 0.05 * (j - 1.5), 0] });
      mesh(w, G.cyl(0.003, 0.003, 0.28, 5), 0xe0c288, { r: [Math.PI / 2, 0, 0], cast: false });
      for (let i = 0; i < 4; i++) {
        const z = -0.09 + i * 0.05;
        if ((i + j) % 2) mesh(w, G.capsule(0.017, 0.03), 0xa8281c, { p: [0, 0, z], r: [Math.PI / 2, 0, 0] }); // xúc xích
        else {
          mesh(w, G.box(0.034, 0.03, 0.04), 0xf6edd8, { p: [0, 0, z] }); // bánh gạo
          mesh(w, G.box(0.034, 0.004, 0.04), 0xf0a040, { p: [0, 0.017, z], cast: false }); // sốt phủ
        }
      }
    }
    for (const [x, z, c] of [[-0.16, -0.14, 0xc41e18], [-0.2, -0.04, 0xf2c42a]] as const) {
      mesh(g, G.cyl(0.028, 0.022, 0.025, 12), 0xfaf6ee, { p: [x, 0.0125, z] });
      mesh(g, G.cyl(0.024, 0.024, 0.004, 12), c, { p: [x, 0.026, z], cast: false });
    }
  },
  rabokki: (g) => {
    // Tô đen sốt đỏ cam, mì gói xoăn cuộn bên trái, chả cá vuông đỏ, bánh gạo trụ, hành lá cắt khúc, 2 nửa trứng lòng đào, mè
    mesh(g, G.cyl(0.17, 0.11, 0.07, 22), 0x1c1a1a, { p: [0, 0.035, 0] });
    mesh(g, G.cyl(0.155, 0.155, 0.006, 22), 0xd8381a, { p: [0, 0.07, 0], cast: false });
    noodlePile(g, -0.05, 0.0, 0xe8923a, 0.09);
    for (const [x, z, r] of [[0.0, -0.06, 0.5], [0.03, 0.04, -0.3], [-0.01, 0.09, 0.2]]) mesh(g, G.box(0.055, 0.012, 0.045), 0xd4602a, { p: [x, 0.092, z], r: [0, r, 0.1], cast: false }); // chả cá
    for (let i = 0; i < 6; i++) mesh(g, G.capsule(0.012, 0.045), 0xf2a44a, { p: [0.05 + (i % 2) * 0.02, 0.08 + (i % 3) * 0.008, -0.08 + i * 0.03], r: [Math.PI / 2, 0, 1.3 + (i % 2) * 0.2] }); // bánh gạo
    for (const [x, z] of [[0.095, 0.045], [0.07, 0.1]]) {
      mesh(g, G.sphere(0.036, 10, 8), 0xfffdf6, { p: [x, 0.082, z], s: [1.1, 0.55, 1.3] });
      mesh(g, G.sphere(0.02, 8, 6), 0xffb41c, { p: [x, 0.094, z], s: [1, 0.55, 1], cast: false });
    }
    for (let k = 0; k < 4; k++) mesh(g, G.cyl(0.007, 0.007, 0.05, 5), 0x4f8a3a, { p: [-0.02 + k * 0.03, 0.1, -0.02 + (k % 2) * 0.05], r: [Math.PI / 2, 0, k * 0.8], cast: false }); // hành
    for (let k = 0; k < 16; k++) mesh(g, G.sphere(0.003, 3, 3), 0xfff1d0, { p: [Math.cos(k * 1.7) * 0.1, 0.104, Math.sin(k * 1.7) * 0.1], cast: false });
  },
  twigim_ebi: (g) => {
    // 5 con tôm tẩm bột chiên vàng giòn đuôi cam xếp lệch; salad bắp cải cà rốt xà lách + ngò; chén inox sốt mayo
    const sh: Array<[number, number, number]> = [[-0.08, -0.07, 0.5], [-0.1, 0.0, -0.1], [-0.05, 0.07, 0.15], [0.0, -0.01, -0.3], [-0.02, 0.1, -0.9]];
    for (const [x, z, r] of sh) {
      const s = group(g, { p: [x, 0.03, z], r: [0, r, 0] });
      mesh(s, G.capsule(0.027, 0.07), 0xe6a640, { r: [0, 0, Math.PI / 2], s: [1, 0.9, 1.1] });
      mesh(s, G.capsule(0.018, 0.03), 0xe0983a, { p: [0.05, 0.012, 0], r: [0, 0, Math.PI / 2 - 0.4] });
      mesh(s, G.cone(0.016, 0.04, 4), 0xf06a2a, { p: [-0.06, 0.012, 0], r: [0, 0, Math.PI / 2 + 0.3], s: [1, 1, 0.5] }); // đuôi
    }
    mesh(g, G.ico(0.05, 0), 0x7cc35c, { p: [0.09, 0.03, -0.07], s: [1.4, 0.4, 1.2] }); // xà lách
    for (let k = 0; k < 12; k++) mesh(g, G.box(0.03, 0.003, 0.004), k % 3 ? 0xf5f0d8 : 0xf08a2a, { p: [0.09 + Math.cos(k * 2) * 0.03, 0.05 + (k % 3) * 0.004, -0.07 + Math.sin(k * 2) * 0.03], r: [0, k, 0.2], cast: false });
    mesh(g, G.ico(0.022, 1), 0x2f7a32, { p: [0.09, 0.062, -0.07], s: [1, 0.8, 1] }); // ngò
    const c = group(g, { p: [0.1, 0, 0.07] });
    mesh(c, G.cyl(0.04, 0.035, 0.035, 14), 0xc8cdd2, { p: [0, 0.0175, 0] });
    mesh(c, G.cyl(0.035, 0.035, 0.004, 14), 0xf6f0e0, { p: [0, 0.036, 0], cast: false });
    mesh(c, G.sphere(0.012, 6, 4), 0xfffaf0, { p: [0, 0.04, 0], s: [1, 0.8, 1], cast: false });
  },
  gimmari: (g) => {
    // Giỏ giấy kraft chất đống cuộn rong biển chiên: ruột miến vàng cam hai đầu, thân bọc rong biển đen; chén gỗ sốt hồng
    mesh(g, G.cyl(0.17, 0.13, 0.04, 14), 0xc8a06a, { p: [0, 0.02, 0] });
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4;
      const r = i < 5 ? 0.03 : 0.085;
      const rr = group(g, { p: [Math.cos(a) * r, 0.05 + (i < 5 ? 0.025 : 0) + (i % 3) * 0.008, Math.sin(a) * r], r: [Math.sin(i * 1.3) * 0.5, a, Math.PI / 2 + Math.cos(i) * 0.5] });
      mesh(rr, G.cyl(0.02, 0.02, 0.07, 8), 0xe08a38); // ruột
      mesh(rr, G.cyl(0.0225, 0.0225, 0.04, 8), 0x23272a, { p: [0, 0.008, 0] }); // rong biển
      mesh(rr, G.sphere(0.004, 3, 3), 0xf2d9a0, { p: [0.02, -0.02, 0.01], cast: false });
    }
    const c = group(g, { p: [0.15, 0, -0.12] });
    mesh(c, G.cyl(0.04, 0.03, 0.04, 12), 0xc79a62, { p: [0, 0.02, 0] });
    mesh(c, G.cyl(0.034, 0.034, 0.004, 12), 0xd9a8a0, { p: [0, 0.04, 0], cast: false });
  },
  gilgeori_toast: (g) => {
    // Ổ bánh mì nướng cắt khúc xếp thẳng trên đĩa xám: nhân thịt, sốt cà đỏ, mayo kẻ zigzag, hành lá, ruốc cam
    mesh(g, G.cyl(0.19, 0.17, 0.014, 22), 0xd6d3cc, { p: [0, 0.007, 0] });
    const l = group(g, { p: [0, 0.014, 0], r: [0, 0.5, 0] });
    for (let i = 0; i < 6; i++) {
      const z = -0.125 + i * 0.05;
      const yaw = Math.sin(i * 2.1) * 0.18;
      const sl = group(l, { p: [Math.sin(i * 1.7) * 0.012, 0, z], r: [0, yaw, 0] });
      mesh(sl, G.box(0.1, 0.03, 0.044), 0xd8903e, { p: [0, 0.015, 0] }); // vỏ bánh
      mesh(sl, G.box(0.086, 0.006, 0.04), 0xb59368, { p: [0, 0.032, 0], cast: false }); // nhân thịt
      mesh(sl, G.box(0.07, 0.004, 0.012), 0xd8321c, { p: [0.0, 0.036, 0.008 * (i % 2 ? 1 : -1)], r: [0, 0.3, 0], cast: false }); // tương cà
      for (let k = 0; k < 4; k++) mesh(sl, G.cyl(0.0035, 0.0035, 0.014, 4), 0x4faa3e, { p: [-0.03 + k * 0.02, 0.038, 0.01 * ((k + i) % 2 ? 1 : -1)], r: [Math.PI / 2, k, 0], cast: false }); // hành
      mesh(sl, G.box(0.03, 0.004, 0.018), 0xf0a040, { p: [0.02 - (i % 2) * 0.04, 0.038, 0], cast: false }); // ruốc
    }
    for (let k = 0; k < 6; k++) mesh(l, G.box(0.11, 0.004, 0.007), 0xfff6e0, { p: [0, 0.042, -0.12 + k * 0.048 + (k % 2) * 0.012], r: [0, k % 2 ? 0.25 : -0.25, 0], cast: false }); // mayo
    mesh(g, G.cyl(0.02, 0.014, 0.012, 8), 0xf6f2ea, { p: [0.15, 0.006, 0.12] }); // chén ớt
    mesh(g, G.cyl(0.016, 0.016, 0.003, 8), 0xd8321c, { p: [0.15, 0.013, 0.12], cast: false });
  },
  banh_mi_nuong: (g) => {
    DISHES.gilgeori_toast(g);
  },
  gun_mandu: (g) => {
    // Tô sứ trắng viền hoa: 7 há cảo chiên bán nguyệt vàng nâu xếp chồng nghiêng, mép xếp nếp cháy sém
    mesh(g, G.cyl(0.18, 0.12, 0.04, 20), 0xf8f4ec, { p: [0, 0.02, 0] });
    mesh(g, G.torus(0.18, 0.005, 4, 22), 0xc9d0c0, { p: [0, 0.04, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.155, 0.155, 0.004, 20), 0xfffdf8, { p: [0, 0.038, 0], cast: false });
    for (let i = 0; i < 7; i++) {
      const a = i * 0.55 - 1.5;
      const d = group(g, { p: [Math.sin(a) * 0.06, 0.06 + (i % 3) * 0.018, Math.cos(a) * 0.05 - 0.02], r: [0.7 * (i % 2 ? 1 : -1) * 0.5, a * 0.8, 0.55] });
      mesh(d, G.sphere(0.05, 10, 8), 0xefd29a, { s: [1.25, 0.36, 0.85] }); // thân bột
      mesh(d, G.sphere(0.03, 8, 6), 0xc99a54, { p: [-0.01, 0.01, 0], s: [1.3, 0.35, 0.8], cast: false }); // vệt cháy
      mesh(d, G.torus(0.052, 0.008, 4, 12, Math.PI), 0xb9702a, { p: [0, 0.0, 0], r: [Math.PI / 2, 0, 0.0], s: [1.2, 1, 0.8], cast: false }); // mép xếp nếp
    }
  },
  corn_dog: (g) => {
    // 2 corn dog vỏ chiên xù vàng nâu, kẻ tương cà + mù tạt chéo, que tre; 1 cái cắt ngang lộ xúc xích + phô mai kéo sợi; giấy nến lót
    mesh(g, G.box(0.34, 0.004, 0.24), 0xf4f0e6, { p: [0, 0.002, 0], r: [0, 0.15, 0] });
    for (const [z, cut] of [[-0.06, false], [0.07, true]] as const) {
      const w = group(g, { p: [0, 0.036, z], r: [0, cut ? -0.12 : 0.1, 0] });
      mesh(w, G.cyl(0.003, 0.003, 0.09, 5), 0xe0c288, { p: [0.16, 0.0, 0], r: [0, 0, Math.PI / 2], cast: false }); // que
      mesh(w, G.capsule(0.032, cut ? 0.1 : 0.15), 0xd8903a, { p: [cut ? 0.0 : 0.02, 0, 0], r: [0, 0, Math.PI / 2] });
      const n = cut ? 4 : 5;
      for (let k = 0; k < n; k++) {
        const x = (cut ? -0.04 : -0.05) + k * 0.027;
        mesh(w, G.box(0.007, 0.004, 0.058), 0xd8321c, { p: [x, 0.0325, 0], r: [0, 0.5, 0], cast: false });
        mesh(w, G.box(0.007, 0.004, 0.058), 0xf2c42a, { p: [x + 0.009, 0.033, 0], r: [0, 0.5, 0], cast: false });
      }
      if (cut) {
        mesh(w, G.cyl(0.03, 0.03, 0.004, 12), 0xf2d49a, { p: [0.055, 0, 0], r: [0, 0, Math.PI / 2], cast: false }); // mặt cắt bột
        mesh(w, G.sphere(0.018, 8, 6), 0xd8503c, { p: [0.058, 0, 0], s: [0.3, 1, 1], cast: false }); // xúc xích
        mesh(w, G.cyl(0.006, 0.006, 0.12, 5), 0xfaf0c8, { p: [0.12, -0.03, 0.04], r: [0, 0.5, Math.PI / 2], cast: false }); // phô mai kéo
        mesh(w, G.sphere(0.02, 6, 5), 0xfaf0c8, { p: [0.17, -0.034, 0.08], s: [1.4, 0.3, 1], cast: false });
      }
    }
  },
  dakkochi: (g) => {
    // Đĩa oval xám xanh: 5 xiên gà nướng xen hành baro (khúc trắng-xanh), rắc mè, đầu que tre thò ra
    mesh(g, G.cyl(0.19, 0.19, 0.012, 22), 0xdde4e2, { p: [0, 0.006, 0], s: [1.05, 1, 0.9] });
    for (let j = 0; j < 5; j++) {
      const w = group(g, { p: [-0.1 + j * 0.05, 0.04, 0], r: [0, 0.08 * (j - 2), 0] });
      mesh(w, G.box(0.007, 0.005, 0.31), 0xdcb878, { p: [0, 0, 0.0], cast: false }); // que
      for (let i = 0; i < 4; i++) {
        const z = -0.1 + i * 0.045;
        if (i % 2 === 0) {
          mesh(w, G.sphere(0.026, 8, 6), 0xb87a3e, { p: [0, 0.002, z], s: [1.1, 0.9, 1.2] }); // gà
          mesh(w, G.box(0.02, 0.006, 0.02), 0x4a2410, { p: [0.004, 0.022, z], r: [0, i, 0], cast: false }); // vết cháy
        } else {
          mesh(w, G.cyl(0.016, 0.016, 0.04, 8), i % 4 === 1 ? 0xe8f0b8 : 0x8fc050, { p: [0, 0, z], r: [Math.PI / 2, 0, 0] }); // hành
        }
      }
      for (let k = 0; k < 6; k++) mesh(w, G.sphere(0.0028, 3, 3), 0xfff1d0, { p: [Math.sin(k * 2) * 0.012, 0.024, -0.09 + k * 0.03], cast: false });
    }
  },
  kr_fried_chicken: (g) => {
    // Đĩa gốm đen trên chiếu tre, lót giấy nến: 7 miếng gà rán phủ sốt đỏ bóng rắc mè + hành lá, 3 chén đen: sốt, kimchi, củ cải; đũa nâu
    mesh(g, G.box(0.4, 0.004, 0.28), 0xc79a5a, { p: [0, 0.002, 0.02] });
    mesh(g, G.cyl(0.2, 0.18, 0.016, 22), 0x2c2622, { p: [0, 0.01, 0] });
    mesh(g, G.cyl(0.17, 0.17, 0.004, 22), 0xf4f0e6, { p: [0, 0.02, 0.01], cast: false }); // giấy
    for (let i = 0; i < 8; i++) {
      const a = i * 0.85;
      const r = i < 2 ? 0.02 : 0.085;
      const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.85;
      mesh(g, G.ico(0.05, 1), i % 3 ? 0xb52a18 : 0xc83a1c, { p: [x, 0.05 + (i < 2 ? 0.03 : 0), z], s: [1.15, 0.8, 1], r: [i, i * 2, 0] }); // miếng gà
      for (let k = 0; k < 4; k++) mesh(g, G.sphere(0.0035, 3, 3), 0xfff1d0, { p: [x + Math.cos(k * 2 + i) * 0.025, 0.088 + (i < 2 ? 0.03 : 0), z + Math.sin(k * 2 + i) * 0.025], cast: false });
      mesh(g, G.torus(0.007, 0.003, 4, 8), 0x4faa3e, { p: [x + 0.01, 0.092 + (i < 2 ? 0.03 : 0), z - 0.01], r: [Math.PI / 2, 0, 0], cast: false });
    }
    const cup = (x: number, z: number, c: number): void => {
      mesh(g, G.cyl(0.04, 0.03, 0.035, 12), 0x2c2622, { p: [x, 0.0175, z] });
      mesh(g, G.cyl(0.034, 0.034, 0.004, 12), c, { p: [x, 0.036, z], cast: false });
    };
    cup(-0.17, -0.15, 0x5a1a10); cup(0.0, -0.2, 0xf08a42); cup(0.17, -0.15, 0xf8f6ee);
    for (const dz of [0, 0.012]) mesh(g, G.cyl(0.003, 0.003, 0.22, 5), 0x7a3a22, { p: [0.12 + dz, 0.005, 0.2], r: [0, 0.4, Math.PI / 2] });
  },
  kimbap: (g) => {
    // Khay đen dài trên chiếu tre, 8 lát kimbap xếp 2 hàng nghiêng ngửa mặt: gạo trắng rắc mè, viền rong biển, nhân trứng/cà rốt/rau chân vịt/thịt/dưa leo
    mesh(g, G.box(0.37, 0.004, 0.22), 0xc79a5a, { p: [0, 0.002, 0] }); // chiếu tre
    mesh(g, G.box(0.33, 0.012, 0.17), 0x3a2a24, { p: [0, 0.01, 0], r: [0, 0.05, 0] }); // khay
    for (let i = 0; i < 8; i++) {
      const row = i < 4 ? 0 : 1;
      const col = i % 4;
      const sl = group(g, { p: [-0.105 + col * 0.07 + row * 0.03, 0.05, -0.035 + row * 0.07], r: [0.9, 0, 0] });
      mesh(sl, G.cyl(0.034, 0.034, 0.038, 14), 0x1c231c); // rong biển
      mesh(sl, G.cyl(0.03, 0.03, 0.04, 14), 0xfffaf0); // cơm
      mesh(sl, G.box(0.016, 0.003, 0.014), 0xffd940, { p: [-0.008, 0.021, -0.004], cast: false }); // trứng
      for (let k = 0; k < 4; k++) mesh(sl, G.sphere(0.0048, 4, 3), 0xf47a1c, { p: [0.002 + (k % 2) * 0.008, 0.021, 0.004 - (k >> 1) * 0.008], cast: false }); // cà rốt
      mesh(sl, G.ico(0.008, 0), 0x2f7a32, { p: [0.014, 0.021, -0.006], s: [1, 0.3, 1], cast: false }); // rau
      mesh(sl, G.box(0.014, 0.003, 0.01), 0x6a3a22, { p: [-0.006, 0.021, 0.014], cast: false }); // thịt
      mesh(sl, G.box(0.01, 0.003, 0.01), 0xb8d86a, { p: [0.012, 0.021, 0.012], cast: false }); // dưa leo
    }
    const b = group(g, { p: [-0.17, 0, 0.11] }); // chén đồng củ cải vàng
    mesh(b, G.cyl(0.032, 0.022, 0.025, 12), 0xb8903a, { p: [0, 0.0125, 0] });
    mesh(b, G.cyl(0.028, 0.028, 0.004, 12), 0xf2d54a, { p: [0, 0.026, 0], cast: false });
  },
  kimchi: (g) => {
    // Tô sứ trắng nông, cải thảo cuộn lớp trắng-cam phủ ớt đỏ, rắc mè trắng/đen, hành lá thái sợi chụm trên đỉnh
    mesh(g, G.cyl(0.15, 0.1, 0.05, 20), 0xf4efe6, { p: [0, 0.025, 0] });
    mesh(g, G.cyl(0.125, 0.125, 0.004, 20), 0xfbf8f2, { p: [0, 0.05, 0], cast: false });
    for (let i = 0; i < 7; i++) {
      const x = -0.06 + i * 0.02;
      mesh(g, G.box(0.03, 0.06, 0.1), i % 2 ? 0xf3d3a2 : 0xf8ead0, { p: [x, 0.07 + Math.sin(i * 0.5) * 0.006, 0], r: [0, 0.2, -0.7] }); // lớp cải
      mesh(g, G.box(0.006, 0.058, 0.098), 0xd8321c, { p: [x + 0.013, 0.072 + Math.sin(i * 0.5) * 0.006, 0], r: [0, 0.2, -0.7], cast: false }); // lớp ớt
    }
    for (let k = 0; k < 9; k++) mesh(g, G.ico(0.017, 0), 0xc9261a, { p: [Math.cos(k * 2.3) * 0.075, 0.062 + (k % 3) * 0.015, Math.sin(k * 2.3) * 0.05], s: [1.2, 0.8, 1], cast: false }); // ớt xay
    for (let k = 0; k < 18; k++) mesh(g, G.sphere(0.0035, 3, 3), k % 3 ? 0xfff6dc : 0x1a1410, { p: [-0.05 + (k % 6) * 0.02, 0.1 + (k % 3) * 0.006, -0.02 + Math.sin(k * 1.7) * 0.03], cast: false }); // mè
    for (let k = 0; k < 9; k++) mesh(g, G.cyl(0.0022, 0.0022, 0.07, 4), 0x62b84a, { p: [0.02 + (k - 4) * 0.004, 0.115 + Math.abs(k - 4) * -0.003, -0.01], r: [0.4 + k * 0.08, k * 0.35, 0.8 - k * 0.2], cast: false }); // hành lá sợi
  },
  gyeran_jjim: (g) => {
    // Nồi đất đen trên đĩa lót đen, trứng hấp phồng vàng nhạt trào khỏi miệng nồi, hành lá + mè rắc, có quai
    mesh(g, G.cyl(0.19, 0.19, 0.012, 20), 0x1f1b19, { p: [0, 0.006, 0] });
    mesh(g, G.box(0.08, 0.01, 0.025), 0x1f1b19, { p: [0.2, 0.01, 0] }); // tay cầm đĩa
    mesh(g, G.cyl(0.135, 0.1, 0.08, 20), 0x1c1816, { p: [0, 0.052, 0] }); // nồi
    mesh(g, G.torus(0.135, 0.008, 5, 22), 0x2a2420, { p: [0, 0.092, 0], r: [Math.PI / 2, 0, 0], cast: false }); // miệng nồi
    mesh(g, G.sphere(0.13, 16, 10), 0xfadc6a, { p: [0, 0.088, 0], s: [1, 0.58, 1] }); // trứng phồng
    for (const [x, z] of [[0.05, 0.03], [-0.04, 0.06]]) mesh(g, G.sphere(0.012, 5, 4), 0xe8bf48, { p: [x, 0.156, z], s: [1, 0.3, 1], cast: false }); // lỗ khí
    for (let k = 0; k < 14; k++) mesh(g, G.cyl(0.0045, 0.0045, 0.012, 5), k % 3 ? 0x5ab04a : 0xdceab0, { p: [Math.cos(k * 2.4) * 0.05, 0.145 + Math.cos(k * 2.4 * 0.5) * 0.004, Math.sin(k * 2.4) * 0.05], r: [Math.PI / 2 * (k % 2), k, 0], cast: false }); // hành
    for (let k = 0; k < 14; k++) mesh(g, G.sphere(0.0032, 3, 3), 0xe8cf94, { p: [Math.cos(k * 1.9) * 0.07, 0.146, Math.sin(k * 1.9) * 0.07], cast: false }); // mè
  },
  tteokbokki: (g) => {
    // Tô đen, sốt đỏ cam, bánh gạo trụ dài vàng cam chất đống, 3 nửa trứng luộc, hành lá, mè; đôi đũa nâu bên cạnh
    mesh(g, G.cyl(0.16, 0.11, 0.07, 20), 0x1c1a1a, { p: [0, 0.035, 0] });
    mesh(g, G.cyl(0.145, 0.145, 0.006, 20), 0xd8381a, { p: [0, 0.07, 0], cast: false });
    for (let i = 0; i < 16; i++) {
      const a = i * 2.2;
      const r = i < 4 ? 0.025 : 0.06 + (i % 3) * 0.02;
      mesh(g, G.capsule(0.012, 0.05), i % 4 ? 0xf2a44a : 0xe4863a, { p: [Math.cos(a) * r, 0.082 + (i % 3) * 0.01, Math.sin(a) * r], r: [Math.PI / 2 + Math.sin(i) * 0.3, Math.cos(i) * 0.4, a] }); // bánh gạo
    }
    for (const [x, z] of [[0.085, -0.045], [-0.085, 0.0], [0.02, 0.09]]) {
      mesh(g, G.sphere(0.036, 10, 8), 0xfffdf6, { p: [x, 0.088, z], s: [1.1, 0.55, 1.4] }); // lòng trắng
      mesh(g, G.sphere(0.02, 8, 6), 0xffb41c, { p: [x, 0.1, z], s: [1, 0.55, 1], cast: false }); // lòng đỏ
    }
    for (let k = 0; k < 12; k++) mesh(g, G.torus(0.008, 0.0035, 4, 8), 0x4faa3e, { p: [Math.cos(k * 2.1) * 0.08, 0.104 + (k % 2) * 0.004, Math.sin(k * 2.1) * 0.08], r: [Math.PI / 2 + Math.sin(k) * 0.5, Math.cos(k) * 0.5, k], cast: false }); // hành lá
    for (let k = 0; k < 14; k++) mesh(g, G.sphere(0.003, 3, 3), 0xfff1d0, { p: [Math.cos(k * 1.6) * 0.1, 0.104, Math.sin(k * 1.6) * 0.1], cast: false }); // mè
    for (const dz of [0, 0.012]) mesh(g, G.cyl(0.003, 0.003, 0.2, 5), 0x7a3a22, { p: [0.0, 0.003, 0.17 + dz], r: [0, 0, Math.PI / 2] }); // đũa
  },
  ramyeon: (g) => {
    // Nồi đất đen 2 quai: nước dùng cam, mì xoăn vàng, tôm hồng, vòng mực, xúc xích lát, súp lơ xanh, nấm kim châm, bắp cải tím, sò điệp
    mesh(g, G.cyl(0.15, 0.115, 0.085, 20), 0x1c1a1a, { p: [0, 0.043, 0] });
    for (const sx of [-1, 1]) mesh(g, G.box(0.04, 0.016, 0.03), 0x1c1a1a, { p: [sx * 0.165, 0.075, 0] });
    mesh(g, G.cyl(0.135, 0.135, 0.006, 20), 0xe2742a, { p: [0, 0.088, 0], cast: false }); // nước dùng
    for (let i = 0; i < 5; i++) mesh(g, G.torus(0.02 + (i % 3) * 0.02, 0.006, 4, 12), 0xf0d27a, { p: [0.03 + Math.cos(i) * 0.03, 0.094 + i * 0.003, Math.sin(i * 1.3) * 0.03], r: [Math.PI / 2 + Math.sin(i) * 0.3, Math.cos(i) * 0.3, i], cast: false }); // mì
    for (const [x, z, r] of [[-0.03, -0.015, 0.2], [0.0, 0.045, -0.15], [-0.05, 0.075, 0.1]]) {
      mesh(g, G.capsule(0.017, 0.07), 0xf08c64, { p: [x, 0.103, z], r: [0, r, Math.PI / 2], s: [1, 1, 1.2] }); // tôm
      mesh(g, G.cone(0.012, 0.03, 4), 0xe5502a, { p: [x - 0.045, 0.1, z], r: [0, r, Math.PI / 2 + 0.3] });
    }
    mesh(g, G.torus(0.03, 0.01, 6, 14), 0xf6ecd6, { p: [0.07, 0.105, 0.0], r: [Math.PI / 2 - 0.2, 0, 0] }); // mực
    for (const [x, z] of [[0.05, -0.05], [0.04, -0.075]]) mesh(g, G.sphere(0.015, 6, 5), 0xfaf3e6, { p: [x, 0.102, z], s: [1, 0.8, 1] }); // sò điệp
    for (const [x, z] of [[0.095, 0.05], [0.06, 0.085]]) mesh(g, G.cyl(0.026, 0.026, 0.008, 10), 0xeb6c4a, { p: [x, 0.1, z], r: [0.2, 0, 0.2] }); // xúc xích
    for (const [x, z] of [[0.0, 0.1], [-0.045, 0.105]]) {
      mesh(g, G.ico(0.022, 1), 0x2f6a2a, { p: [x, 0.108, z], s: [1, 0.8, 1] }); // súp lơ
      mesh(g, G.cyl(0.006, 0.006, 0.02, 5), 0x8fc050, { p: [x, 0.097, z] });
    }
    for (let k = 0; k < 9; k++) mesh(g, G.cyl(0.0022, 0.0022, 0.07, 4), 0xf8f2e0, { p: [-0.09 + k * 0.003, 0.108, 0.0 + (k - 4) * 0.006], r: [0.1 * (k - 4), 0.2, 1.2 + k * 0.03], cast: false }); // nấm kim châm
    for (let k = 0; k < 8; k++) mesh(g, G.cyl(0.0018, 0.0018, 0.05, 4), 0x8a3a8a, { p: [0.0 + Math.cos(k) * 0.02, 0.118 + (k % 3) * 0.004, -0.05 + Math.sin(k * 1.5) * 0.015], r: [k, k * 0.7, 1.2], cast: false }); // bắp cải tím
  },
  kimchi_stew: (g) => {
    // Nồi đá đen trên đế gỗ: nước dùng đỏ cam, cải kimchi, thịt heo, 4 miếng đậu phụ chéo, hành lá thái xiên; chén cơm bên cạnh
    mesh(g, G.cyl(0.19, 0.19, 0.012, 20), 0x8a5a34, { p: [0, 0.006, 0] });
    mesh(g, G.cyl(0.14, 0.1, 0.085, 20), 0x1c1a1a, { p: [0, 0.055, 0] });
    mesh(g, G.torus(0.14, 0.01, 5, 22), 0x2a2622, { p: [0, 0.097, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.13, 0.13, 0.006, 20), 0xd8381a, { p: [0, 0.095, 0], cast: false }); // nước dùng
    for (let i = 0; i < 4; i++) mesh(g, G.box(0.05, 0.016, 0.045), 0xf3dca8, { p: [0.04 + i * 0.022, 0.108 + i * 0.006, -0.05 + i * 0.016], r: [0, 0.2, -0.3] }); // đậu phụ
    for (const [x, z, r] of [[-0.06, -0.03, 0.4], [-0.02, 0.05, -0.6], [-0.08, 0.03, 0.1]]) mesh(g, G.box(0.06, 0.012, 0.035), 0xf0a060, { p: [x, 0.102, z], r: [0, r, 0.1], cast: false }); // kimchi
    for (const [x, z] of [[0.0, 0.0], [0.03, 0.06], [-0.04, 0.0]]) mesh(g, G.box(0.03, 0.016, 0.026), 0xb88a62, { p: [x, 0.104, z], r: [0, x * 20, 0.2] }); // thịt
    for (let k = 0; k < 4; k++) mesh(g, G.cyl(0.011, 0.011, 0.045, 7), k % 2 ? 0xf0f4c8 : 0x8fc050, { p: [-0.02 + k * 0.012, 0.114 + k * 0.004, -0.01 + k * 0.008], r: [Math.PI / 2, 0.5, 0.2 * k], cast: false }); // hành lá
    mesh(g, G.cyl(0.04, 0.026, 0.035, 12), 0xd9d0bc, { p: [0.17, 0.018, 0.1] }); // chén cơm
    mesh(g, G.cyl(0.036, 0.036, 0.004, 12), RICE, { p: [0.17, 0.037, 0.1], cast: false });
  },
  bibimbap: (g) => {
    // Tô đá đốm trên đế đen: các phần nhân xếp quanh - giá/mì, rau chân vịt, cà rốt sợi, nấm, rau dương xỉ nâu, dưa leo, kimchi - lòng đỏ trứng giữa rắc mè
    mesh(g, G.cyl(0.18, 0.18, 0.012, 20), 0x1f1b19, { p: [0, 0.006, 0] });
    mesh(g, G.cyl(0.15, 0.1, 0.085, 22), 0x3a3836, { p: [0, 0.055, 0] });
    for (let k = 0; k < 14; k++) mesh(g, G.sphere(0.003, 3, 3), 0xd8d6d0, { p: [Math.cos(k * 1.9) * 0.15, 0.05 + (k % 3) * 0.015, Math.sin(k * 1.9) * 0.15], cast: false }); // đốm đá
    mesh(g, G.torus(0.15, 0.008, 5, 22), 0x2a2826, { p: [0, 0.097, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.14, 0.14, 0.008, 22), RICE, { p: [0, 0.096, 0], cast: false });
    const sec: Array<[number, number, number]> = [[0xefe2b8, 0, 0], [0x2e5f2a, 1, 0], [0xf47a1c, 2, 0], [0x7a5a40, 3, 0], [0x6a3a28, 4, 0], [0x9cc850, 5, 0], [0xf08a3a, 6, 0]];
    sec.forEach(([c, i]) => {
      const a = (i / 7) * Math.PI * 2 - 1.2;
      for (let k = 0; k < 6; k++) mesh(g, G.cyl(0.0045, 0.0045, 0.05, 4), c, { p: [Math.cos(a) * 0.08 + Math.cos(a + 1.57) * (k - 2.5) * 0.007, 0.106 + (k % 2) * 0.004, Math.sin(a) * 0.08 + Math.sin(a + 1.57) * (k - 2.5) * 0.007], r: [Math.PI / 2, a + k * 0.3, 0], cast: false });
      mesh(g, G.sphere(0.03, 8, 5), c, { p: [Math.cos(a) * 0.085, 0.104, Math.sin(a) * 0.085], s: [1.2, 0.35, 1.2], cast: false });
    });
    mesh(g, G.sphere(0.028, 10, 8), 0xffb81c, { p: [0, 0.108, 0], s: [1, 0.6, 1], cast: false }); // lòng đỏ
    for (let k = 0; k < 10; k++) mesh(g, G.sphere(0.003, 3, 3), 0xfff1d0, { p: [Math.cos(k * 2.1) * 0.02, 0.118, Math.sin(k * 2.1) * 0.02], cast: false });
  },
  sundubu: (g) => {
    // Nồi đá đen viền dày: nước dùng cam đỏ, 7 khối đậu phụ non trắng + vài khối chiên cam, chụm hành lá sợi xanh giữa, nấm đông cô; muỗng vàng
    mesh(g, G.cyl(0.17, 0.17, 0.012, 20), 0xd8d0c0, { p: [0, 0.006, 0] });
    mesh(g, G.cyl(0.15, 0.115, 0.09, 22), 0x1c1a1a, { p: [0, 0.057, 0] });
    mesh(g, G.torus(0.15, 0.011, 5, 22), 0x2e2a26, { p: [0, 0.1, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.14, 0.14, 0.006, 22), 0xe8602a, { p: [0, 0.098, 0], cast: false });
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9;
      const r = i === 0 ? 0 : 0.075;
      mesh(g, G.box(0.04, 0.036, 0.04), 0xfcfaf4, { p: [Math.cos(a) * r, 0.108, Math.sin(a) * r], r: [0.1 * i, a, 0.1] }); // đậu phụ
    }
    for (const [x, z] of [[-0.08, -0.07], [0.09, -0.03], [-0.05, 0.095]]) mesh(g, G.box(0.032, 0.028, 0.032), 0xe8a860, { p: [x, 0.104, z], r: [0.2, x * 20, 0] }); // đậu chiên
    for (let k = 0; k < 14; k++) mesh(g, G.cyl(0.0018, 0.0018, 0.06, 4), 0x7ab83e, { p: [Math.cos(k) * 0.015, 0.125 + (k % 3) * 0.004, Math.sin(k * 1.7) * 0.015], r: [Math.sin(k) * 1.0, k, Math.cos(k) * 1.0], cast: false }); // hành sợi
    for (const [x, z] of [[0.08, 0.08], [0.1, 0.06]]) mesh(g, G.sphere(0.013, 6, 4), 0x6a4a32, { p: [x, 0.1, z], s: [1.2, 0.6, 1], cast: false }); // nấm
    mesh(g, G.cyl(0.014, 0.014, 0.004, 8), 0xd8b050, { p: [-0.17, 0.016, 0.1] }); // muỗng vàng
    mesh(g, G.box(0.012, 0.004, 0.11), 0xd8b050, { p: [-0.17, 0.016, 0.16], r: [0, 0.1, 0] });
  },
  bulgogi: (g) => {
    // Chảo đá đen: đống thịt bò xào nâu bóng chia nhiều miếng, hành lá thái khoanh, hành tây, mè trắng; đũa tre gắp
    mesh(g, G.cyl(0.18, 0.16, 0.03, 22), 0x1f1d1b, { p: [0, 0.015, 0] });
    mesh(g, G.cyl(0.16, 0.16, 0.004, 22), 0x3a2018, { p: [0, 0.031, 0], cast: false });
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4;
      const r = i < 5 ? 0.03 : i < 11 ? 0.07 : 0.11;
      mesh(g, G.box(0.055, 0.02, 0.035), i % 3 === 0 ? 0x5a2a16 : i % 3 === 1 ? 0x7a3c20 : 0x92502a, { p: [Math.cos(a) * r, 0.045 + (i < 5 ? 0.025 : i < 11 ? 0.012 : 0), Math.sin(a) * r], r: [Math.sin(i) * 0.3, i * 1.3, Math.cos(i) * 0.3] }); // thịt
    }
    for (let k = 0; k < 8; k++) mesh(g, G.torus(0.007, 0.003, 4, 8), 0x62b84a, { p: [Math.cos(k * 2.7) * 0.08, 0.085 + (k % 2) * 0.006, Math.sin(k * 2.7) * 0.08], r: [Math.PI / 2 + Math.sin(k) * 0.5, Math.cos(k) * 0.5, k], cast: false });
    for (let k = 0; k < 6; k++) mesh(g, G.box(0.03, 0.004, 0.01), 0xe8c88a, { p: [Math.cos(k * 1.6) * 0.1, 0.06, Math.sin(k * 1.6) * 0.1], r: [0, k, 0], cast: false }); // hành tây
    for (let k = 0; k < 20; k++) mesh(g, G.sphere(0.003, 3, 3), 0xfff1d0, { p: [Math.cos(k * 1.3) * (0.03 + (k % 4) * 0.025), 0.09 - (k % 4) * 0.01, Math.sin(k * 1.3) * (0.03 + (k % 4) * 0.025)], cast: false });
    for (const dz of [0, 0.012]) mesh(g, G.cyl(0.003, 0.003, 0.22, 5), 0xc89a5a, { p: [0.0 + dz, 0.12, 0.17], r: [0.5, 0.4, Math.PI / 2 - 0.3] }); // đũa
  },
  samgyeopsal: (g) => {
    // Vỉ nướng đen có thịt ba chỉ cắt khúc vàng cháy cạnh; lá tía tô to cuốn 3 khúc thịt + tỏi lát + ớt xanh khoanh + tương ssamjang đỏ
    mesh(g, G.cyl(0.19, 0.19, 0.012, 22), 0x24211f, { p: [0, 0.006, 0] });
    for (let k = 0; k < 5; k++) mesh(g, G.box(0.38, 0.003, 0.006), 0x3a3633, { p: [0, 0.013, -0.12 + k * 0.06], cast: false }); // vỉ
    for (const [x, z, r] of [[-0.12, -0.07, 0.1], [-0.12, 0.0, -0.1], [-0.11, 0.075, 0.2], [-0.045, -0.12, 0.05]]) {
      mesh(g, G.box(0.05, 0.03, 0.06), 0xe0a07a, { p: [x, 0.03, z], r: [0, r, 0] }); // thịt
      mesh(g, G.box(0.051, 0.011, 0.061), 0xf6e2d0, { p: [x, 0.036, z], r: [0, r, 0], cast: false }); // mỡ
      mesh(g, G.box(0.052, 0.006, 0.062), 0xc8602a, { p: [x, 0.0455, z], r: [0, r, 0], cast: false }); // cháy mặt
    }
    const l = group(g, { p: [0.05, 0.02, 0.01], r: [0, -0.3, 0] });
    mesh(l, G.ico(0.11, 1), 0x3f8f3a, { p: [0, 0.0, 0], s: [1.15, 0.12, 0.95] }); // lá
    mesh(l, G.ico(0.09, 1), 0x56a84a, { p: [0.02, 0.012, 0.01], s: [1.1, 0.1, 0.9], cast: false });
    for (let k = -2; k <= 2; k++) mesh(l, G.box(0.1, 0.002, 0.003), 0x2f7a32, { p: [0.0, 0.026, k * 0.03], r: [0, k * 0.25, 0], cast: false }); // gân lá
    for (const [x, z, r] of [[-0.03, -0.015, 0.3], [0.04, 0.025, -0.2]]) {
      mesh(l, G.box(0.075, 0.034, 0.04), 0xe0a07a, { p: [x, 0.04, z], r: [0, r, 0.1] });
      mesh(l, G.box(0.076, 0.012, 0.041), 0xf6e2d0, { p: [x, 0.048, z], r: [0, r, 0.1], cast: false });
    }
    mesh(l, G.box(0.04, 0.034, 0.036), 0xd8926e, { p: [0.0, 0.052, 0.04], r: [0, 0.8, 0.1] }); // khúc thứ ba
    mesh(l, G.sphere(0.02, 7, 5), 0xfaf3e0, { p: [0.015, 0.066, 0.0], s: [0.6, 1, 1.3] }); // tỏi lát
    mesh(l, G.torus(0.014, 0.005, 5, 10), 0x6ab04a, { p: [-0.015, 0.072, -0.005], r: [Math.PI / 2, 0, 0] }); // ớt khoanh
    mesh(l, G.sphere(0.017, 6, 5), 0xc23a1c, { p: [0.04, 0.066, 0.005], s: [1.2, 0.7, 1] }); // ssamjang
  },
  pajeon: (g) => {
    // Khay tre đan lót giấy nến: bánh xèo tròn xanh vàng cắt 8 miếng, hành lá xếp, tôm vàng, ớt đỏ khoanh; đĩa sốt chấm trắng + đũa đen
    mesh(g, G.cyl(0.2, 0.18, 0.02, 22), 0xd8b06a, { p: [0, 0.01, 0] });
    mesh(g, G.cyl(0.18, 0.18, 0.004, 22), 0xf4efe4, { p: [0, 0.021, 0], cast: false }); // giấy
    mesh(g, G.cyl(0.14, 0.14, 0.022, 22), 0xe6dc8a, { p: [0, 0.034, 0] }); // bánh
    mesh(g, G.cyl(0.133, 0.133, 0.004, 22), 0xcfe08a, { p: [0, 0.046, 0], cast: false });
    for (let i = 0; i < 9; i++) mesh(g, G.box(0.17 - Math.abs(i - 4) * 0.014, 0.004, 0.011), i % 3 ? 0x62a84a : 0x3f8f3a, { p: [Math.sin(i) * 0.01, 0.049, -0.1 + i * 0.025], r: [0, 0.5 + Math.sin(i * 2) * 0.5, 0], cast: false }); // hành lá
    for (const [x, z] of [[-0.06, -0.06], [0.07, 0.03], [-0.03, 0.08], [0.04, -0.08]]) mesh(g, G.sphere(0.02, 7, 5), 0xe8a24a, { p: [x, 0.05, z], s: [1, 0.4, 1], cast: false }); // tôm
    for (const [x, z] of [[0.0, 0.0], [-0.08, 0.03], [0.08, -0.04], [0.02, 0.1]]) mesh(g, G.torus(0.011, 0.004, 4, 10), 0xe5322a, { p: [x, 0.05, z], r: [Math.PI / 2, 0, 0], cast: false }); // ớt
    for (const a of [0.3, 1.1, 1.9, 2.7]) mesh(g, G.box(0.3, 0.005, 0.006), 0xf4efe4, { p: [0, 0.0465, 0], r: [0, a, 0], cast: false }); // đường cắt
    mesh(g, G.box(0.06, 0.016, 0.04), 0xfaf8f2, { p: [-0.13, 0.03, -0.14], r: [0, 0.4, 0] }); // đĩa sốt
    mesh(g, G.box(0.05, 0.004, 0.03), 0x5a2a1a, { p: [-0.13, 0.04, -0.14], r: [0, 0.4, 0], cast: false });
    for (const dz of [0, 0.012]) mesh(g, G.cyl(0.003, 0.003, 0.24, 5), 0x2a1c18, { p: [0.17, 0.025, 0.02 + dz], r: [Math.PI / 2, 0, 0.1] }); // đũa
  },
  galbijjim: (g) => {
    // Tô men ngọc xanh nhạt vẽ hoa: đống sườn bò om nâu bóng có xương, cà rốt, khoai, hạt dẻ/ngân hạnh, nấm đông cô, hành lá; chén cơm hoa bên cạnh
    mesh(g, G.cyl(0.16, 0.11, 0.09, 20), 0x9fb8a4, { p: [0, 0.045, 0] });
    mesh(g, G.torus(0.16, 0.007, 4, 22), 0x86a08c, { p: [0, 0.09, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.145, 0.145, 0.006, 20), 0x5a2f18, { p: [0, 0.092, 0], cast: false }); // sốt om
    for (let i = 0; i < 6; i++) {
      const a = i * 1.2;
      const r = i < 2 ? 0.02 : 0.075;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const y = 0.11 + (i < 2 ? 0.03 : 0);
      mesh(g, G.box(0.075, 0.045, 0.05), i % 2 ? 0x6a3418 : 0x7a3e1e, { p: [x, y, z], r: [Math.sin(i) * 0.3, a, 0.1 * i] }); // sườn
      mesh(g, G.box(0.06, 0.012, 0.016), 0xe6c89a, { p: [x, y + 0.026, z], r: [Math.sin(i) * 0.3, a, 0.1 * i], cast: false }); // xương
    }
    for (const [x, z] of [[-0.075, -0.045], [0.07, 0.07]]) mesh(g, G.cyl(0.02, 0.02, 0.03, 10), 0xe8601c, { p: [x, 0.118, z], r: [0.4, x * 20, 0.3] }); // cà rốt
    for (const [x, z] of [[0.09, -0.04], [-0.09, 0.04]]) mesh(g, G.sphere(0.024, 8, 6), 0xd89a46, { p: [x, 0.112, z], s: [1, 0.9, 1] }); // khoai
    for (const [x, z] of [[0.03, 0.095], [-0.02, -0.095], [0.12, 0.0]]) mesh(g, G.sphere(0.014, 7, 5), 0xe8c060, { p: [x, 0.108, z], s: [1, 1.2, 1] }); // hạt
    mesh(g, G.box(0.05, 0.008, 0.016), 0x5ab04a, { p: [-0.02, 0.152, 0.0], r: [0, 0.6, 0.5], cast: false }); // hành lá
    mesh(g, G.sphere(0.02, 7, 5), 0x4a2e22, { p: [0.0, 0.138, -0.05], s: [1.2, 0.5, 1] }); // nấm
    const rb = group(g, { p: [0.19, 0, 0.1] });
    mesh(rb, G.cyl(0.04, 0.026, 0.04, 12), 0xeef2f0, { p: [0, 0.02, 0] });
    mesh(rb, G.cyl(0.036, 0.036, 0.004, 12), RICE, { p: [0, 0.041, 0], cast: false });
    mesh(rb, G.box(0.01, 0.01, 0.003), 0xd8483a, { p: [0, 0.02, 0.039], cast: false });
  },
  // ----- Món tráng miệng / trái cây (thêm ở Giai đoạn 17) -----
  fruit_plate: (g) => {
    // Đĩa tròn trắng xếp vòng: cam cắt múi trên, táo đỏ lát trái, dâu tây giữa cùng chuối khoanh, táo xanh phải, dưa bở dưới
    mesh(g, G.cyl(0.2, 0.18, 0.012, 26), 0xfaf8f2, { p: [0, 0.006, 0] });
    for (let i = 0; i < 5; i++) { // cam
      const x = -0.1 + i * 0.05;
      const z = -0.11 + 0.012 * Math.abs(i - 2);
      mesh(g, G.box(0.05, 0.022, 0.085), 0xf6921e, { p: [x, 0.024, z], r: [0, (i - 2) * 0.2, 0.1] });
      mesh(g, G.box(0.034, 0.003, 0.07), 0xfdc050, { p: [x, 0.037, z], r: [0, (i - 2) * 0.2, 0.1], cast: false });
    }
    for (let i = 0; i < 5; i++) { // táo đỏ
      mesh(g, G.box(0.095, 0.02, 0.032), 0xd8483a, { p: [-0.115, 0.024 + i * 0.002, -0.06 + i * 0.04], r: [0, -0.1 + i * 0.06, 0.05] });
      mesh(g, G.box(0.085, 0.004, 0.024), 0xfaf0d8, { p: [-0.108, 0.036 + i * 0.002, -0.06 + i * 0.04], r: [0, -0.1 + i * 0.06, 0.05], cast: false });
    }
    for (const [x, z] of [[-0.035, -0.045], [0.0, -0.065], [0.035, -0.045], [-0.02, -0.015], [0.025, -0.01]]) mesh(g, G.cone(0.022, 0.04, 8), 0xdc2f2a, { p: [x, 0.03, z], r: [Math.PI, 0, 0] }); // dâu tây
    for (const [x, z] of [[-0.04, 0.03], [0.0, 0.02], [0.035, 0.035], [-0.015, 0.065], [0.03, 0.08]]) mesh(g, G.cyl(0.02, 0.02, 0.012, 10), 0xfdf0c8, { p: [x, 0.018, z], r: [0.15, 0, 0] }); // chuối
    for (let i = 0; i < 5; i++) {
      mesh(g, G.box(0.085, 0.02, 0.032), 0xb8d870, { p: [0.115, 0.024 + i * 0.002, -0.07 + i * 0.04], r: [0, 0.1 - i * 0.06, -0.05] }); // táo xanh
      mesh(g, G.box(0.076, 0.004, 0.024), 0xf4f6d8, { p: [0.108, 0.036 + i * 0.002, -0.07 + i * 0.04], r: [0, 0.1 - i * 0.06, -0.05], cast: false });
    }
    for (const [x, z, r] of [[-0.06, 0.12, 0.3], [0.0, 0.135, -0.1]]) mesh(g, G.box(0.04, 0.02, 0.07), 0xf8c890, { p: [x, 0.022, z], r: [0, r, 0.1] }); // dưa bở
    mesh(g, G.box(0.05, 0.022, 0.04), 0xf6921e, { p: [0.07, 0.022, 0.125], r: [0, 0.4, 0] });
  },
  che_chuoi: (g) => {
    // Mẹt tre tròn: tô sứ trắng chè nước cốt dừa trắng đục có trân châu, 3 lát chuối, đậu phộng giã vàng; mẹt nhỏ chuối chín phía sau
    mesh(g, G.cyl(0.19, 0.17, 0.02, 22), 0xe0be78, { p: [0, 0.01, 0] });
    mesh(g, G.torus(0.19, 0.006, 5, 22), 0xc89a52, { p: [0, 0.02, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.13, 0.08, 0.075, 22), 0xfdfcf8, { p: [0, 0.058, 0] });
    mesh(g, G.torus(0.13, 0.006, 5, 22), 0xf0ece4, { p: [0, 0.095, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.118, 0.118, 0.006, 22), 0xf4f1ea, { p: [0, 0.094, 0], cast: false }); // nước cốt dừa
    for (let k = 0; k < 22; k++) mesh(g, G.sphere(0.006, 5, 4), glassy(0xe8eee8, 0.85), { p: [Math.cos(k * 2.4) * (0.02 + (k % 6) * 0.017), 0.098, Math.sin(k * 2.4) * (0.02 + (k % 6) * 0.017)], cast: false }); // trân châu
    for (const [x, z] of [[-0.05, -0.04], [0.04, -0.05], [0.03, 0.045]]) mesh(g, G.cyl(0.03, 0.03, 0.012, 12), 0xfaf0d0, { p: [x, 0.1, z], r: [0.15, 0, 0.1] }); // chuối
    for (let k = 0; k < 16; k++) mesh(g, G.box(0.011, 0.005, 0.009), k % 3 ? 0xe0a838 : 0x9a5a22, { p: [-0.01 + Math.cos(k * 2.1) * 0.03, 0.106 + (k % 3) * 0.003, 0.0 + Math.sin(k * 2.1) * 0.025], r: [0, k, 0], cast: false }); // đậu phộng
    const t = group(g, { p: [0.0, 0, -0.17] });
    mesh(t, G.cyl(0.085, 0.07, 0.018, 16), 0xe0be78, { p: [0, 0.009, 0] });
    mesh(t, G.cyl(0.075, 0.075, 0.004, 16), 0x3f9a3a, { p: [0, 0.019, 0], cast: false });
    for (let i = 0; i < 3; i++) mesh(t, G.capsule(0.014, 0.06), 0xe8c82a, { p: [-0.02 + i * 0.02, 0.034 + i * 0.003, -0.005 + i * 0.012], r: [0.1, 0.3 - i * 0.2, Math.PI / 2 - 0.2 + i * 0.2] }); // chuối chín
  },
  fruit_sando: (g) => {
    // 3 miếng sandwich cắt lộ mặt cắt: viền vỏ bánh, kem tươi, 3 lát trái cây xếp dọc
    const pieces: Array<Array<'straw' | 'banana' | 'kiwi' | 'orange'>> = [['straw', 'banana', 'straw'], ['kiwi', 'orange', 'kiwi'], ['orange', 'kiwi', 'orange']];
    pieces.forEach((fr, i) => {
      const s = group(g, { p: [-0.09 + i * 0.09, 0.05, 0.02 - i * 0.015], r: [-0.15, 0.25 - i * 0.2, 0] });
      mesh(s, G.box(0.075, 0.1, 0.05), 0xf6ecd0); // ruột bánh mì
      mesh(s, G.box(0.056, 0.082, 0.004), 0xfdfdfb, { p: [0, 0, 0.026], cast: false }); // kem
      fr.forEach((f, k) => {
        const y = 0.028 - k * 0.028;
        if (f === 'straw') {
          mesh(s, G.sphere(0.018, 8, 6), 0xe5463c, { p: [0, y, 0.029], s: [1, 1.15, 0.2], cast: false });
          mesh(s, G.cone(0.009, 0.012, 5), 0xf08a8a, { p: [0, y, 0.031], r: [Math.PI / 2, 0, 0], cast: false });
        } else if (f === 'banana') {
          mesh(s, G.cyl(0.019, 0.019, 0.005, 12), 0xfff0b8, { p: [0, y, 0.029], r: [Math.PI / 2, 0, 0], cast: false });
          mesh(s, G.sphere(0.004, 4, 4), 0xc9a45a, { p: [0, y, 0.0325], cast: false });
        } else if (f === 'kiwi') {
          mesh(s, G.cyl(0.02, 0.02, 0.005, 12), 0x86c23a, { p: [0, y, 0.029], r: [Math.PI / 2, 0, 0], s: [1, 1, 1], cast: false });
          mesh(s, G.cyl(0.008, 0.008, 0.005, 8), 0xe9f3b0, { p: [0, y, 0.0315], r: [Math.PI / 2, 0, 0], cast: false });
          mesh(s, G.torus(0.013, 0.0016, 3, 10), 0x2a2a1a, { p: [0, y, 0.0325], cast: false });
        } else {
          mesh(s, G.sphere(0.02, 8, 6), 0xf5a02a, { p: [0, y, 0.029], s: [1.1, 0.8, 0.2], cast: false });
          mesh(s, G.box(0.002, 0.026, 0.002), 0xfcd27a, { p: [0, y, 0.0315], cast: false });
        }
      });
    });
  },
  hwachae: (g) => {
    // Bát thuỷ tinh tròn đầy sữa trái cây hồng nhạt, nổi dâu, việt quất, mâm xôi, dưa lưỡi hái, kiwi, đá viên; có muỗng bạc
    mesh(g, G.cyl(0.16, 0.12, 0.1, 20), glassy(0xffffff, 0.4), { p: [0, 0.05, 0], cast: false }); // bát thuỷ tinh
    mesh(g, G.cyl(0.15, 0.15, 0.012, 20), 0xf8d2d2, { p: [0, 0.092, 0], cast: false }); // nước sữa hồng
    const fr: Array<[number, number, number, number]> = [[0.05, 0.02, 0xe5324a, 0.02], [-0.06, 0.04, 0xe5324a, 0.02], [0.0, -0.07, 0x2c3a78, 0.015], [-0.08, -0.04, 0x1f1a2a, 0.017], [0.09, -0.05, 0x1f1a2a, 0.017], [0.07, 0.07, 0x2c3a78, 0.015], [-0.02, 0.01, 0xe8a24a, 0.018], [-0.04, 0.09, 0xe8a24a, 0.018], [0.1, 0.02, 0xc8283a, 0.02]];
    for (const [x, z, c, r] of fr) mesh(g, G.sphere(r, 7, 5), c, { p: [x, 0.1, z], cast: false });
    for (const [x, z] of [[0.02, 0.06], [-0.1, 0.0]]) mesh(g, G.box(0.03, 0.012, 0.02), 0xb8d86a, { p: [x, 0.1, z], r: [0, x * 10, 0.2], cast: false }); // kiwi
    for (let k = 0; k < 10; k++) mesh(g, G.box(0.018, 0.016, 0.018), glassy(0xe9f6ff, 0.8), { p: [Math.cos(k * 2.3) * 0.1, 0.103, Math.sin(k * 2.3) * 0.1], r: [0.3 * k, 0.5 * k, 0], cast: false }); // đá
    mesh(g, G.box(0.012, 0.004, 0.1), 0xc8cdd2, { p: [-0.09, 0.115, 0.1], r: [0, 0.8, 0.3] }); // muỗng
  },
  tom_nuong: (g) => {
    // Đĩa đen thuôn: 4 con tôm sú nướng xiên tre xếp chồng chéo, thân cam đỏ phân đốt, vết cháy, râu dài; chén muối ớt + lát quất bên cạnh
    mesh(g, G.cyl(0.19, 0.17, 0.012, 20), 0x2a2523, { p: [0, 0.006, 0], s: [1, 1, 0.85], cast: false });
    const shrimp = (x: number, z: number, ry: number, big: number): void => {
      const s = group(g, { p: [x, 0.03, z], r: [0, ry, 0] });
      mesh(s, G.cyl(0.004, 0.004, 0.36, 4), 0xc9a066, { p: [0.02, -0.004, 0], r: [0, 0, Math.PI / 2], cast: false }); // xiên tre
      for (let i = 0; i < 6; i++) {
        const r = (0.026 - i * 0.002) * big;
        mesh(s, G.sphere(r, 8, 6), i % 2 ? 0xe2642a : 0xcf4a1c, { p: [-0.1 + i * 0.04, 0.012 - Math.abs(i - 2.5) * 0.002 + 0.006, 0], s: [1.45, 1, 1] });
        if (i % 2 === 0) mesh(s, G.box(0.012, 0.004, 0.02 * big), 0x4a2012, { p: [-0.09 + i * 0.04, 0.036 * big, 0.0], cast: false }); // vết cháy
      }
      mesh(s, G.sphere(0.03 * big, 8, 6), 0xd8541c, { p: [-0.15, 0.02, 0], s: [1.5, 1, 1] }); // đầu
      mesh(s, G.cone(0.014, 0.05, 4), 0xc23a14, { p: [-0.2, 0.03, 0], r: [0, 0, Math.PI / 2 + 0.3] }); // mỏ
      for (const dz of [-0.02, 0.02]) mesh(s, G.cyl(0.0015, 0.0015, 0.16, 3), 0xb8431c, { p: [-0.26, 0.04, dz * 2], r: [0.3 * Math.sign(dz), 0, Math.PI / 2], cast: false }); // râu
      mesh(s, G.cone(0.02, 0.04, 4), 0xe2501c, { p: [0.15, 0.012, 0], r: [0, 0, -Math.PI / 2], s: [1, 1, 2.2] }); // đuôi
    };
    shrimp(0.04, -0.09, 0.15, 1);
    shrimp(0.0, -0.03, -0.1, 1.05);
    shrimp(0.03, 0.03, 0.2, 1.05);
    shrimp(0.0, 0.09, -0.05, 1);
    mesh(g, G.cyl(0.032, 0.026, 0.018, 12), 0xcfd8c8, { p: [-0.12, 0.012, -0.13] }); // chén muối ớt
    mesh(g, G.cyl(0.026, 0.026, 0.004, 12), 0xe8742a, { p: [-0.12, 0.022, -0.13], cast: false });
    mesh(g, G.cyl(0.026, 0.026, 0.01, 12), 0xf2a63a, { p: [0.13, 0.014, -0.13], r: [Math.PI / 2 - 0.3, 0, 0] }); // lát quất
    mesh(g, G.cyl(0.02, 0.02, 0.012, 10), 0xc8e070, { p: [0.13, 0.015, -0.132], r: [Math.PI / 2 - 0.3, 0, 0], cast: false });
  },
  ngheu_hap_thai: (g) => {
    // Nồi nhôm trắng 2 quai đặt trên đế cói đan: nước dùng cam nâu, nghêu vỏ mở, lát ớt đỏ, lá húng quế
    mesh(g, G.cyl(0.15, 0.11, 0.05, 16), 0xb89560, { p: [0, 0.025, 0] }); // đế cói
    mesh(g, G.torus(0.15, 0.01, 5, 18), 0x9c7a44, { p: [0, 0.05, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.15, 0.12, 0.08, 20), 0xd6dadc, { p: [0, 0.085, 0] }); // nồi nhôm
    mesh(g, G.torus(0.15, 0.007, 5, 20), 0xf0f2f2, { p: [0, 0.125, 0], r: [Math.PI / 2, 0, 0], cast: false });
    for (const sx of [-1, 1]) mesh(g, G.box(0.05, 0.016, 0.035), 0xf2f2ee, { p: [sx * 0.17, 0.115, 0] }); // quai
    mesh(g, G.cyl(0.135, 0.135, 0.006, 20), 0xc0601c, { p: [0, 0.122, 0], cast: false }); // nước dùng
    for (let i = 0; i < 9; i++) { const a = i * 0.9; mesh(g, G.capsule(0.011, 0.05), 0xf2ead4, { p: [Math.cos(a * 1.7) * 0.075, 0.13 + (i % 3) * 0.006, Math.sin(a * 1.7) * 0.07], r: [Math.PI / 2 - 0.2, 0, a * 2.2] }); } // thịt nghêu
    for (let i = 0; i < 4; i++) mesh(g, G.sphere(0.022, 7, 5), 0xd8cdb4, { p: [-0.09 + i * 0.05, 0.133, 0.07 - (i % 2) * 0.12], s: [1.2, 0.5, 1] }); // vỏ nghêu
    for (const [x, z, r] of [[-0.03, 0.01, 0.4], [0.04, -0.03, 2.1], [0.06, 0.07, 1.2], [-0.07, -0.05, 3.2]]) mesh(g, G.ico(0.028, 0), 0x3f8f3a, { p: [x, 0.145, z], r: [0.2, r, 0.2], s: [1.4, 0.35, 0.9], cast: false }); // húng quế
    for (const [x, z, r] of [[-0.05, 0.03, 0.5], [0.03, 0.01, -0.3], [0.06, -0.06, 1.3]]) { mesh(g, G.cyl(0.02, 0.02, 0.006, 8), 0xe5321c, { p: [x, 0.15, z], r: [0.3, r, 0.2], cast: false }); mesh(g, G.sphere(0.004, 3, 3), 0xfff4d0, { p: [x + 0.005, 0.155, z], cast: false }); } // lát ớt
  },
  hau_nuong_mo_hanh: (g) => {
    // Đĩa đen bầu dục: 6 con hàu nướng phủ đậu phộng giã + hành lá xanh, bên phải bó rau xanh
    mesh(g, G.cyl(0.19, 0.17, 0.012, 20), 0x1c1a1a, { p: [0, 0.006, 0], s: [1, 1, 0.85], cast: false });
    const peanuts = (s: THREE.Group, n: number): void => {
      for (let k = 0; k < 4; k++) mesh(s, G.box(0.02, 0.004, 0.012), k % 2 ? 0x3f9e3a : 0x2f7a2c, { p: [Math.cos(k * 1.9) * 0.022, 0.044, Math.sin(k * 1.9) * 0.026], r: [0, k, 0], cast: false }); // hành
      for (let k = 0; k < n; k++) mesh(s, G.box(0.011, 0.008, 0.009), k % 2 ? 0xe8cf94 : 0xf4e2b4, { p: [Math.cos(k * 2.4) * 0.03, 0.05 + (k % 3) * 0.004, Math.sin(k * 2.1) * 0.03], r: [k, k * 1.3, 0.2], cast: false }); // đậu phộng
    };
    for (const [x, z, r] of [[-0.1, -0.05, 0.5], [-0.02, -0.06, -0.3], [0.05, -0.04, 0.2], [-0.1, 0.07, -0.4], [-0.03, 0.08, 0.1], [0.05, 0.08, -0.2]]) {
      const s = halfShell(group(g, { p: [x, 0.01, z], r: [0, r, 0] }), 'oyster', 0.85);
      mesh(s, G.sphere(0.03, 8, 6), 0xd9d0bf, { p: [0, 0.035, 0], s: [1, 0.3, 1.2], cast: false });
      peanuts(s, 7);
    }
    for (let i = 0; i < 9; i++) mesh(g, G.box(0.06, 0.004, 0.016), i % 2 ? 0x6fbf4a : 0x4f9e3a, { p: [0.12 + (i % 3) * 0.015, 0.02 + (i % 4) * 0.008, -0.06 + i * 0.016], r: [0.1, i * 0.7 - 0.5, 0.1], cast: false }); // rau xanh
  },
  mi_xao_oc_mong_tay: (g) => {
    // Đĩa trắng: mì xào vàng, rau muống xanh dài xếp quanh, thịt ốc móng tay trắng ngà xếp chồng lên trên, chén tương ớt đỏ bên cạnh
    noodlePile(g, 0, 0, 0xe8c050, 0.11);
    for (let i = 0; i < 16; i++) { const a = i * 0.4 + 0.3; mesh(g, G.cyl(0.005, 0.005, 0.11, 5), i % 3 ? 0x7cc04a : 0x5aa83a, { p: [Math.cos(a) * 0.1, 0.03 + (i % 3) * 0.008, Math.sin(a) * 0.1], r: [Math.PI / 2, 0, -a + Math.PI / 2 + (i % 2) * 0.4], cast: false }); } // rau muống
    for (const [x, z, r] of [[-0.05, -0.02, 0.5], [0.0, -0.05, -0.2], [0.04, 0.0, 0.9], [-0.03, 0.04, -0.7], [0.0, 0.02, 0.1], [0.05, 0.05, 0.4]]) {
      mesh(g, G.capsule(0.013, 0.07), 0xf0e6d4, { p: [x, 0.07, z], r: [Math.PI / 2 - 0.3, 0, r], s: [1, 1, 0.85] }); // thịt ốc
      mesh(g, G.capsule(0.009, 0.03), 0xa88a68, { p: [x + Math.sin(r) * 0.03, 0.062, z - Math.cos(r) * 0.03], r: [Math.PI / 2 - 0.3, 0, r], cast: false });
    }
    mesh(g, G.cyl(0.032, 0.026, 0.02, 12), 0xffffff, { p: [0.13, 0.01, 0.09] }); // chén tương ớt
    mesh(g, G.cyl(0.027, 0.027, 0.004, 12), 0xc4281c, { p: [0.13, 0.021, 0.09], cast: false });
  },
  oc_bu_nhoi_thit: (g) => {
    // Mẹt tre viền đỏ lót lá chuối: 5 ốc bươu đen nâu chìa phần nhồi thịt (xám lốm đốm mộc nhĩ) ra ngoài, cắm sả; giữa là chén nước chấm; lá tía tô xen kẽ
    mesh(g, G.cyl(0.19, 0.19, 0.012, 24), 0xc9a066, { p: [0, 0.006, 0] });
    mesh(g, G.torus(0.19, 0.008, 5, 24), 0xd0402a, { p: [0, 0.012, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.17, 0.17, 0.006, 24), 0x2f6f32, { p: [0, 0.014, 0], cast: false }); // lá chuối
    for (let i = 0; i < 5; i++) {
      const a = i * (Math.PI * 2 / 5) + 0.3;
      const o = group(g, { p: [Math.cos(a) * 0.095, 0.01, Math.sin(a) * 0.095], r: [0, Math.atan2(Math.cos(a), Math.sin(a)), 0] });
      snailShell(o, 0x3a2f28, 0x2a211c, 0.8, 0.8);
      mesh(o, G.sphere(0.034, 8, 6), 0xcfc4ae, { p: [0, 0.03, 0.05], s: [1.1, 0.85, 1.1] }); // thịt nhồi
      for (let k = 0; k < 5; k++) mesh(o, G.sphere(0.006, 4, 3), 0x2a2224, { p: [Math.cos(k * 2.2) * 0.025, 0.035 + Math.sin(k) * 0.01, 0.055 + Math.sin(k * 1.4) * 0.015], cast: false }); // mộc nhĩ
      mesh(o, G.sphere(0.012, 5, 4), 0xe8c060, { p: [0.015, 0.045, 0.07], s: [1.2, 0.6, 1], cast: false });
      mesh(o, G.cyl(0.005, 0.005, 0.09, 5), 0xdfe6b0, { p: [0.02, 0.025, 0.1], r: [Math.PI / 2, 0, 0.1] }); // sả
    }
    for (let i = 0; i < 5; i++) { const a = i * (Math.PI * 2 / 5) + 0.3 + 0.63; mesh(g, G.ico(0.03, 0), i % 2 ? 0x6a3a5a : 0x4f7a3a, { p: [Math.cos(a) * 0.15, 0.025, Math.sin(a) * 0.15], r: [0, a, 0], s: [1.2, 0.3, 1], cast: false }); } // tía tô
    mesh(g, G.cyl(0.032, 0.026, 0.026, 12), 0xf3ecd8, { p: [0, 0.027, 0] }); // chén nước chấm
    mesh(g, G.cyl(0.027, 0.027, 0.004, 12), 0xe08a2a, { p: [0, 0.041, 0], cast: false });
  },
  so_diep_nuong_mo_hanh: (g) => {
    // Đĩa trắng: 5 vỏ sò điệp nướng cháy cạnh, thịt sò trắng, phủ hành lá xanh băm và đậu phộng giã vàng
    for (const [x, z, r] of [[-0.07, -0.08, 0.3], [0.07, -0.07, -0.4], [0.0, 0.0, 0.1], [-0.08, 0.08, -0.3], [0.08, 0.08, 0.5]]) {
      const s = fanShell(g, x, z, r, 0.85, 0xd8bf94, 0xa88858);
      mesh(s, G.sphere(0.028, 8, 6), 0xf6efe0, { p: [0, 0.03, 0.005], s: [1, 0.6, 1], cast: false }); // thịt sò
      for (let k = 0; k < 7; k++) mesh(s, G.box(0.012, 0.005, 0.008), k % 2 ? 0x2f8a2c : 0x58b83a, { p: [Math.cos(k * 2.2) * 0.032, 0.04 + (k % 2) * 0.003, Math.sin(k * 1.7) * 0.034], r: [0, k, 0], cast: false }); // hành
      for (let k = 0; k < 11; k++) mesh(s, G.box(0.011, 0.007, 0.009), k % 2 ? 0xe6c36a : 0xf2d98a, { p: [Math.cos(k * 2.4) * 0.036, 0.046 + (k % 3) * 0.004, Math.sin(k * 2.0) * 0.036], r: [k, k * 1.3, 0.2], cast: false }); // đậu phộng
    }
  },
  hau_nuong_pho_mai: (g) => {
    // Đĩa vuông trắng: 5 con hàu vỏ xám phủ phô mai vàng cháy xém cam, bên trái hoa cà rốt, cải tím, lá tía tô, dưa leo
    mesh(g, G.box(0.36, 0.012, 0.25), 0xf8f8f4, { p: [0, 0.006, 0], r: [0, -0.08, 0], cast: false });
    for (const [x, z, r] of [[-0.02, -0.07, -0.2], [0.07, -0.08, 0.3], [0.13, 0.02, -0.5], [-0.02, 0.04, 0.2], [0.06, 0.09, -0.15]]) {
      const s = halfShell(group(g, { p: [x, 0.01, z], r: [0, r, 0] }), 'oyster', 0.85);
      mesh(s, G.sphere(0.05, 10, 6), 0xf3cf55, { p: [0, 0.036, 0], s: [1, 0.3, 1.25], cast: false }); // phô mai
      mesh(s, G.sphere(0.014, 5, 4), 0xd2823a, { p: [0.015, 0.048, 0.01], s: [1.4, 0.3, 1], cast: false }); // vết cháy
    }
    for (let i = 0; i < 7; i++) mesh(g, G.cone(0.014, 0.1, 4), i % 2 ? 0xf08a2a : 0xe86a1a, { p: [-0.14 + Math.cos(i * 0.9) * 0.025, 0.04, -0.06 + Math.sin(i * 0.9) * 0.02], r: [0.5 * Math.sin(i * 1.3), i * 0.9, 1.1 + 0.3 * Math.cos(i)], s: [1, 1, 0.35], cast: false }); // hoa cà rốt
    for (let i = 0; i < 6; i++) mesh(g, G.box(0.05, 0.004, 0.006), i % 2 ? 0xb08ac0 : 0xf2e8ec, { p: [-0.12, 0.02 + (i % 3) * 0.003, 0.0 + i * 0.008], r: [0, i * 0.5, 0], cast: false }); // cải tím
    mesh(g, G.ico(0.04, 0), 0x6a3a5a, { p: [-0.1, 0.02, 0.1], s: [1.4, 0.2, 1], r: [0, 0.5, 0], cast: false }); // tía tô
    mesh(g, G.ico(0.035, 0), 0x4f8a3a, { p: [-0.06, 0.02, -0.1], s: [1.3, 0.2, 1], cast: false });
    mesh(g, G.cyl(0.02, 0.02, 0.008, 10), 0xd8ecb0, { p: [0.0, 0.016, -0.11], r: [Math.PI / 2 - 0.3, 0, 0], cast: false }); // dưa leo
  },
  so_diep_nuong_pho_mai: (g) => {
    // Đĩa xanh nhạt lót lá rau muống: 5 vỏ sò điệp be nâu, thịt sò trắng ngập sốt phô mai vàng nhạt bóng
    mesh(g, G.cyl(0.19, 0.17, 0.012, 20), 0xd8e4de, { p: [0, 0.006, 0], cast: false });
    for (let i = 0; i < 7; i++) { const a = i * 0.9; mesh(g, G.ico(0.035, 0), 0x3f7a3a, { p: [Math.cos(a) * 0.15, 0.022, Math.sin(a) * 0.15], r: [0, a, 0], s: [1.6, 0.2, 0.9], cast: false }); } // rau muống
    for (const [x, z, r] of [[-0.08, -0.08, 0.3], [0.08, -0.08, -0.4], [0.0, 0.0, 0.1], [-0.08, 0.08, -0.3], [0.08, 0.08, 0.5]]) {
      const s = fanShell(g, x, z, r, 0.85, 0xdcc3a0, 0xa88858);
      mesh(s, G.sphere(0.03, 8, 6), 0xf6efe0, { p: [0, 0.03, 0.005], s: [1, 0.7, 1], cast: false });
      mesh(s, G.sphere(0.058, 12, 6), 0xf6e48e, { p: [0, 0.034, 0.005], s: [1, 0.4, 1] }); // sốt phô mai
      mesh(s, G.sphere(0.02, 6, 5), 0xfff3b8, { p: [-0.015, 0.05, 0.01], s: [1, 0.5, 1], cast: false });
    }
  },
  oc_len_xao_dua: (g) => {
    // Nồi đất đen đầy nước cốt dừa trắng đục: ốc len sọc nâu kem chen nhau, ớt khô đỏ, rau răm xanh phủ giữa
    mesh(g, G.cyl(0.17, 0.13, 0.08, 22), 0x1c1a1a, { p: [0, 0.04, 0] });
    mesh(g, G.torus(0.17, 0.012, 5, 22), 0x2a2828, { p: [0, 0.08, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.155, 0.155, 0.006, 22), 0xe8dcc0, { p: [0, 0.078, 0], cast: false }); // nước cốt dừa
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4, d = 0.02 + ((i * 53) % 10) * 0.012, x = Math.cos(a) * d, z = Math.sin(a) * d;
      const sn = group(g, { p: [x, 0.092 + (i % 3) * 0.004, z], r: [0, i * 1.1, 0.2] });
      mesh(sn, G.capsule(0.015, 0.035), i % 4 ? 0x6a4a3a : 0xc8a888, { r: [0, 0, Math.PI / 2] });
      for (const dx of [-0.01, 0.006]) mesh(sn, G.torus(0.015, 0.0035, 4, 10), 0xf0e0c4, { p: [dx, 0, 0], r: [0, Math.PI / 2, 0], cast: false });
      mesh(sn, G.sphere(0.011, 5, 4), 0xe8dcc4, { p: [0.032, 0, 0], s: [0.6, 1, 1], cast: false }); // miệng ốc
    }
    for (const [x, z, r] of [[-0.07, -0.02, 0.2], [0.03, 0.03, -0.5]]) mesh(g, G.capsule(0.009, 0.07), 0xc8281c, { p: [x, 0.108, z], r: [Math.PI / 2, 0, r], cast: false }); // ớt khô
    for (let i = 0; i < 9; i++) mesh(g, G.ico(0.026, 0), i % 2 ? 0x3f8f3a : 0x2f7a2c, { p: [Math.cos(i * 1.4) * 0.05, 0.118 + (i % 3) * 0.006, Math.sin(i * 1.4) * 0.05], r: [0.3 * i, i, 0.2], s: [1.4, 0.3, 0.9], cast: false }); // rau răm
  },
  ca_nuong_moi: (g) => {
    // Mẹt tre tròn: cá nướng khứa ô vuông cháy nâu phết sa tế; bên trái dưa leo cắt, dứa vàng, xà lách xanh; chén tương đen sứ xanh trắng
    mesh(g, G.cyl(0.2, 0.2, 0.014, 26), 0xc09a5e, { p: [0, 0.007, 0] });
    mesh(g, G.torus(0.2, 0.008, 5, 26), 0xe0c070, { p: [0, 0.014, 0], r: [Math.PI / 2, 0, 0], cast: false });
    for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.5; mesh(g, G.ico(0.04, 0), i % 2 ? 0x6fbf4a : 0x8ad05a, { p: [Math.cos(a) * 0.14, 0.03, Math.sin(a) * 0.12], r: [0, a, 0], s: [1.2, 0.5, 1], cast: false }); } // xà lách
    const f = group(g, { p: [0.05, 0.04, -0.03], r: [0, 1.35, 0] });
    mesh(f, G.sphere(0.06, 14, 8), 0x7a4a2a, { s: [2.3, 0.4, 1.0] }); // thân cá
    mesh(f, G.cone(0.04, 0.07, 4), 0x6a3a1a, { p: [-0.145, 0, 0], r: [0, 0, Math.PI / 2], s: [1, 1, 0.3] });
    for (let i = -3; i <= 3; i++) for (const dz of [-0.02, 0.02]) mesh(f, G.box(0.02, 0.006, 0.026), (i + dz * 40) % 2 ? 0x5a3418 : 0x8a4a22, { p: [i * 0.03, 0.026, dz], cast: false }); // ô khứa
    for (let i = 0; i < 6; i++) mesh(f, G.sphere(0.006, 4, 3), 0xc23a1a, { p: [-0.08 + i * 0.03, 0.032, (i % 2 - 0.5) * 0.04], cast: false }); // sa tế
    for (let i = 0; i < 5; i++) mesh(g, G.cyl(0.018, 0.018, 0.008, 8), 0xb8dc88, { p: [-0.11 + (i % 2) * 0.02, 0.026 + (i > 2 ? 0.01 : 0), -0.1 + i * 0.03], r: [0.5, 0.2 * i, 0.4], cast: false }); // dưa leo
    for (let i = 0; i < 3; i++) mesh(g, G.box(0.04, 0.018, 0.026), 0xf2d54a, { p: [-0.09 - i * 0.012, 0.03, 0.04 + i * 0.03], r: [0, 0.5, 0.15], cast: false }); // dứa
    mesh(g, G.cyl(0.04, 0.03, 0.03, 14), 0xffffff, { p: [0.0, 0.03, 0.09] }); // chén
    mesh(g, G.torus(0.04, 0.004, 4, 14), 0x2a5aa8, { p: [0, 0.045, 0.09], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.034, 0.034, 0.004, 14), 0x3a1410, { p: [0, 0.046, 0.09], cast: false });
  },
  oc_huong_sot_pho_mai: (g) => {
    // Tô be vuông bo góc đầy sốt phô mai cam vàng: ốc hương vàng kem lốm đốm đen, lá rau răm cắm giữa, lát bánh mì chấm sốt bên phải
    mesh(g, G.cyl(0.15, 0.1, 0.07, 18), 0xe8e0cc, { p: [0, 0.035, 0] });
    mesh(g, G.cyl(0.135, 0.135, 0.008, 18), 0xf4b82a, { p: [0, 0.07, 0], cast: false }); // sốt phô mai
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4, d = 0.015 + ((i * 53) % 10) * 0.01;
      const sn = group(g, { p: [Math.cos(a) * d, 0.082 + (i % 3) * 0.006, Math.sin(a) * d], r: [0, i * 1.3, 0] });
      mesh(sn, G.ico(0.03, 1), 0xf0d870, { s: [1.2, 1, 1] });
      for (let k = 0; k < 4; k++) mesh(sn, G.sphere(0.005, 4, 3), 0x3a2a1a, { p: [Math.cos(k * 1.9) * 0.026, 0.012 + Math.sin(k) * 0.01, Math.sin(k * 1.9) * 0.022], cast: false }); // đốm
    }
    for (let i = 0; i < 6; i++) mesh(g, G.ico(0.026, 0), 0x3f8f3a, { p: [Math.cos(i * 1.1) * 0.025, 0.12 + (i % 2) * 0.012, Math.sin(i * 1.1) * 0.02], r: [0.5 * i, i, 0.3], s: [0.4, 1.3, 0.2], cast: false }); // rau răm
    mesh(g, G.box(0.09, 0.03, 0.06), 0xe8b868, { p: [0.12, 0.09, 0.02], r: [0, 0.3, 0.3] }); // bánh mì
    mesh(g, G.box(0.075, 0.012, 0.045), 0xfaf0d0, { p: [0.105, 0.098, 0.02], r: [0, 0.3, 0.3], cast: false });
    mesh(g, G.sphere(0.03, 8, 6), 0xf4b82a, { p: [0.095, 0.112, 0.022], s: [1.3, 0.4, 1], cast: false });
  },
};

/** Id "món" đặc biệt: phần mang về - hộp giấy bên trong bịch nilon (mọi món của khách mua mang về đều hiện như vậy). */
export const TAKEAWAY_BAG = 'bag';

/**
 * Phần mang về: hộp xốp trắng có nắp đỏ đựng trong bịch nilon trong suốt, miệng bịch thắt nút + hai quai. Gốc ở đáy bịch,
 * cao khoảng 0.34 (nút bịch trên cùng - cầm tay thì treo từ đó).
 */
export function makeTakeawayBag(): THREE.Group {
  const g = group(null);
  const film = () => toon(0xff9a8e, { transparent: true, opacity: 0.5 }); // bịch nilon đỏ nhạt trong suốt
  mesh(g, G.box(0.22, 0.11, 0.16), 0xf3dfb4, { p: [0, 0.075, 0] }); // hộp giấy kraft
  mesh(g, G.box(0.225, 0.03, 0.165), 0xd9342b, { p: [0, 0.13, 0], cast: false }); // nắp đỏ
  mesh(g, G.box(0.06, 0.112, 0.162), 0xfff3d6, { p: [0, 0.075, 0], cast: false }); // dải giấy dán giữa hộp
  // Bịch phồng quanh hộp, vuốt nhọn lên miệng
  mesh(g, G.cyl(0.15, 0.19, 0.21, 12), film(), { p: [0, 0.115, 0], s: [1, 1, 0.82], cast: false });
  mesh(g, G.cyl(0.03, 0.15, 0.11, 12), film(), { p: [0, 0.275, 0], s: [1, 1, 0.82], cast: false });
  mesh(g, G.sphere(0.04, 8, 6), 0xe8584a, { p: [0, 0.345, 0], s: [1, 0.8, 1], cast: false }); // nút thắt
  for (const sx of [-1, 1]) mesh(g, G.torus(0.045, 0.012, 4, 10), 0xe8584a, { p: [sx * 0.05, 0.37, 0], r: [0, 0, sx * 0.5], cast: false }); // hai quai
  return g;
}

const DISH_ALIAS: Record<string, string> = {};

export function makeDish(recipeId: string): THREE.Group | null {
  if (recipeId === TAKEAWAY_BAG) return makeTakeawayBag();
  // Món chưa có model riêng thì mượn model món gần giống (hủ tiếu gõ của xe đẩy = tô hủ tiếu)
  const build = DISHES[recipeId] ?? DISHES[DISH_ALIAS[recipeId] ?? ''];
  if (!build) return null;
  const g = group(null);
  build(g);
  return g;
}

// ---------- Đồ trang trí ----------

/**
 * Cột đèn kiểu cổ: đế bát giác, thân có vòng nẹp, đèn lồng 4 mặt kính (sáng theo đêm) có mái chóp + núm.
 * Trả về vật liệu kính đèn để khu vực chỉnh độ sáng theo ban đêm.
 */
export function makeLampPost(parent: THREE.Object3D, o: Place): THREE.MeshToonMaterial {
  const g = group(parent, o);
  const bulb = toon(0xfff1c2, { emissive: 0xffc861, emissiveIntensity: 0 });
  const iron = 0x3b4049;
  mesh(g, G.cyl(0.17, 0.21, 0.28, 8), iron, { p: [0, 0.14, 0] });
  mesh(g, G.cyl(0.12, 0.17, 0.12, 8), iron, { p: [0, 0.34, 0] });
  mesh(g, G.cyl(0.055, 0.075, 2.15, 8), iron, { p: [0, 1.47, 0] });
  for (const y of [0.55, 1.6, 2.5]) mesh(g, G.cyl(0.085, 0.085, 0.05, 8), 0x5a606b, { p: [0, y, 0], cast: false });
  // Đèn lồng
  const head = group(g, { p: [0, 2.58, 0] });
  mesh(head, G.cyl(0.17, 0.11, 0.06, 4), iron, { r: [0, Math.PI / 4, 0] });
  mesh(head, G.box(0.22, 0.3, 0.22), bulb, { p: [0, 0.18, 0], cast: false });
  for (const x of [-0.115, 0.115]) for (const z of [-0.115, 0.115]) mesh(head, G.box(0.03, 0.32, 0.03), iron, { p: [x, 0.18, z] });
  mesh(head, G.cone(0.24, 0.2, 4), iron, { p: [0, 0.43, 0], r: [0, Math.PI / 4, 0] });
  mesh(head, G.sphere(0.04, 6, 5), iron, { p: [0, 0.55, 0] });
  return bulb;
}

/** Thùng gỗ ván thưa: nan ngang có khe hở, 4 cột góc, lỗ tay cầm hai đầu, lòng thùng sẫm (đặt hàng lên trên y ≈ 0.3). */
export function makeCrate(parent: THREE.Object3D, o: Place, color = 0xd9a066): THREE.Group {
  const g = group(parent, o);
  const dark = new THREE.Color(color).multiplyScalar(0.72).getHex();
  mesh(g, G.box(0.58, 0.22, 0.46), 0x5a3b2a, { p: [0, 0.14, 0] }); // lòng thùng
  mesh(g, G.box(0.62, 0.03, 0.5), dark, { p: [0, 0.015, 0] });
  for (const y of [0.07, 0.165, 0.26]) {
    for (const s of [-1, 1]) mesh(g, G.box(0.6, 0.07, 0.02), color, { p: [0, y, s * 0.245] });
    for (const s of [-1, 1]) mesh(g, G.box(0.02, 0.07, 0.46), color, { p: [s * 0.3, y, 0] });
  }
  for (const x of [-0.29, 0.29]) for (const z of [-0.235, 0.235]) mesh(g, G.box(0.045, 0.31, 0.045), dark, { p: [x, 0.155, z] });
  for (const s of [-1, 1]) mesh(g, G.box(0.025, 0.04, 0.14), 0x2a1f1a, { p: [s * 0.305, 0.26, 0], cast: false }); // lỗ tay cầm
  return g;
}
