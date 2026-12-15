import * as THREE from 'three';
import { CHROME, GLASS, crate, headMat, side, sideGlass, slopeGlass, tailMat } from './farmkit';
import { BUMPER, ORANGE, WOOD, spot } from './pickup';
import { G, group, mesh } from './toon';

/**
 * Ba xe còn lại (sedan, SUV, xe tải mini) cùng phong cách với bán tải (pickup.ts): low-poly vuông vức,
 * chắn bùn nhô ra, đèn pha lục giác, lưới tản nhiệt có nan, cản nâu sẫm, vệt bóng trên mặt sơn.
 * Thân xe là nhóm riêng (`userData.body`, rung bằng idleShake), bánh gắn ở gốc để luôn bám sàn.
 */

function frame(): { root: THREE.Group; g: THREE.Group; cargo: THREE.Group } {
  const root = group(null);
  const g = group(root);
  const cargo = group(g);
  g.userData.keep = true; // mergeStatic không được nuốt nhóm này: nó rung riêng
  cargo.userData.keep = true;
  root.userData.body = g;
  root.userData.cargo = cargo;
  return { root, g, cargo };
}

function wheelsOf(root: THREE.Object3D, xs: number[], z: number, r: number, wd = 0.24): void {
  for (const x of xs) for (const s of [-1, 1]) {
    const wh = mesh(root, G.cyl(r, r, wd, 8), 0x2a2d35, { p: [x, r, s * z], r: [Math.PI / 2, 0, 0] });
    mesh(wh, G.cyl(r * 0.5, r * 0.5, wd + 0.03, 6), CHROME);
  }
}

/** Mặt trước: lưới tản nhiệt nan ngang, đèn pha lục giác, xi-nhan cam, cản nâu, biển số. */
function face(g: THREE.Object3D, o: { x: number; w: number; y: number; lamp?: number; bumperY: number; grille?: number }): void {
  const { x, w, y } = o;
  const gh = o.grille ?? 0.3;
  const lz = o.lamp ?? w * 0.36;
  mesh(g, G.box(0.05, gh, w * 0.42), 0x2e2622, { p: [x, y, 0] });
  for (let i = 0; i < 4; i++) mesh(g, G.box(0.03, 0.022, w * 0.4), 0x6b5a4e, { p: [x + 0.035, y - gh / 2 + 0.05 + i * (gh - 0.1) / 3, 0], cast: false });
  for (const s of [-1, 1]) {
    mesh(g, G.cyl(0.1, 0.1, 0.07, 6), headMat, { p: [x - 0.02, y + 0.04, s * lz], r: [0, 0, Math.PI / 2], cast: false });
    mesh(g, G.box(0.04, 0.05, 0.12), ORANGE, { p: [x, y - 0.16, s * lz], cast: false });
  }
  mesh(g, G.box(0.14, 0.14, w + 0.08), BUMPER, { p: [x + 0.04, o.bumperY, 0] });
  mesh(g, G.box(0.02, 0.08, 0.24), 0xf3efe6, { p: [x + 0.115, o.bumperY + 0.01, 0], cast: false });
}

/** Mặt sau: đèn hậu, cản. */
function rear(g: THREE.Object3D, o: { x: number; w: number; y: number; bumperY: number }): void {
  for (const s of [-1, 1]) mesh(g, G.box(0.05, 0.12, 0.1), tailMat, { p: [o.x, o.y, s * (o.w / 2 - 0.12)], cast: false });
  mesh(g, G.box(0.1, 0.12, o.w + 0.05), BUMPER, { p: [o.x - 0.03, o.bumperY, 0] });
}

function flares(g: THREE.Object3D, color: number, xs: number[], y: number, zOut: number, len: number, h: number): void {
  for (const x of xs) for (const s of [-1, 1]) mesh(g, G.box(len, h, 0.12), color, { p: [x, y, s * zOut] });
}

function mirrors(g: THREE.Object3D, color: number, x: number, y: number, z: number): void {
  for (const s of [-1, 1]) mesh(g, G.box(0.07, 0.15, 0.1), color, { p: [x, y, s * z] });
}

export function makeSedan(color: number): THREE.Group {
  const { root, g } = frame();
  const w = 1.1;
  mesh(g, side([[-1.24, 0.34], [1.24, 0.34], [1.3, 0.62], [1.2, 0.78], [0.5, 0.84], [-0.8, 0.84], [-1.22, 0.78], [-1.3, 0.62]], w), color);
  mesh(g, side([[0.5, 0.82], [0.14, 1.26], [-0.56, 1.26], [-0.88, 0.84]], w - 0.12), color); // cabin
  mesh(g, G.box(0.66, 0.06, w - 0.1), color, { p: [-0.2, 1.27, 0] });
  sideGlass(g, [[0.4, 0.88], [0.12, 1.2], [-0.12, 1.2], [-0.12, 0.88]], w - 0.08);
  sideGlass(g, [[-0.2, 0.88], [-0.2, 1.2], [-0.5, 1.2], [-0.74, 0.88]], w - 0.08);
  slopeGlass(g, [0.5, 0.84], [0.14, 1.25], w - 0.22);
  slopeGlass(g, [-0.88, 0.86], [-0.58, 1.25], w - 0.22, false);
  flares(g, color, [0.82, -0.82], 0.52, 0.58, 0.72, 0.22);
  for (const s of [-1, 1]) mesh(g, G.box(0.8, 0.045, 0.14), ORANGE, { p: [0, 0.38, s * 0.6], cast: false });
  mirrors(g, color, 0.4, 0.98, 0.6);
  face(g, { x: 1.3, w, y: 0.6, bumperY: 0.42, grille: 0.24, lamp: 0.38 });
  rear(g, { x: -1.3, w, y: 0.66, bumperY: 0.42 });
  spot(g, [0.9, 0.85, -0.1], 0.8, 0.45, 'top');
  spot(g, [-0.2, 1.31, -0.05], 0.5, 0.6, 'top');
  spot(g, [-0.7, 0.86, 0], 0.6, 0.4, 'top');
  for (const s of [-1, 1]) spot(g, [0.82, 0.62, s * (w / 2 + 0.07)], 0.55, 0.14, s > 0 ? 'right' : 'left');
  wheelsOf(root, [0.82, -0.82], 0.6, 0.29);
  return root;
}

export function makeSuv(color: number): THREE.Group {
  const { root, g } = frame();
  const w = 1.2;
  mesh(g, side([[-1.24, 0.42], [1.26, 0.42], [1.32, 0.82], [1.22, 1.0], [0.6, 1.02], [-1.22, 1.02]], w), color);
  mesh(g, side([[0.62, 1.0], [0.32, 1.5], [-1.14, 1.5], [-1.22, 1.0]], w - 0.1), color); // cabin
  mesh(g, G.box(1.5, 0.06, w - 0.02), color, { p: [-0.42, 1.51, 0] });
  sideGlass(g, [[0.52, 1.04], [0.28, 1.44], [0.04, 1.44], [0.04, 1.04]], w - 0.06);
  sideGlass(g, [[-0.06, 1.04], [-0.06, 1.44], [-0.56, 1.44], [-0.56, 1.04]], w - 0.06);
  sideGlass(g, [[-0.66, 1.04], [-0.66, 1.44], [-1.08, 1.44], [-1.12, 1.04]], w - 0.06);
  slopeGlass(g, [0.62, 1.02], [0.33, 1.49], w - 0.2);
  mesh(g, G.box(0.02, 0.34, w - 0.3), GLASS, { p: [-1.235, 1.26, 0], cast: false });
  flares(g, color, [0.86, -0.82], 0.7, 0.6, 0.78, 0.26);
  for (const s of [-1, 1]) {
    mesh(g, G.box(0.9, 0.05, 0.16), ORANGE, { p: [0.02, 0.5, s * 0.64], cast: false });
    mesh(g, G.box(1.3, 0.04, 0.05), WOOD, { p: [-0.42, 1.58, s * (w / 2 - 0.12)], cast: false }); // giá nóc gỗ
  }
  for (const x of [-0.85, 0.05]) mesh(g, G.box(0.05, 0.04, w - 0.2), WOOD, { p: [x, 1.58, 0], cast: false });
  const spare = mesh(g, G.cyl(0.27, 0.27, 0.16, 8), 0x2a2d35, { p: [-1.32, 0.8, 0], r: [0, 0, Math.PI / 2] });
  mesh(spare, G.cyl(0.14, 0.14, 0.17, 6), CHROME);
  mirrors(g, color, 0.6, 1.2, 0.66);
  face(g, { x: 1.32, w, y: 0.78, bumperY: 0.5, grille: 0.34, lamp: 0.44 });
  rear(g, { x: -1.26, w, y: 0.7, bumperY: 0.5 });
  spot(g, [0.95, 1.03, -0.1], 0.8, 0.5, 'top');
  spot(g, [-0.4, 1.57, -0.05], 1.0, 0.6, 'top');
  for (const s of [-1, 1]) spot(g, [0.86, 0.84, s * (w / 2 + 0.07)], 0.6, 0.18, s > 0 ? 'right' : 'left');
  wheelsOf(root, [0.86, -0.82], 0.6, 0.34);
  return root;
}

export function makeMini(color: number): THREE.Group {
  const { root, g, cargo } = frame();
  const w = 1.1;
  const bed = 0xd9dde0;
  mesh(g, side([[0.4, 0.4], [1.2, 0.4], [1.24, 0.9], [1.16, 1.5], [1.04, 1.6], [0.4, 1.6]], w), color); // cabin vuông
  mesh(g, G.box(0.9, 0.06, w + 0.02), color, { p: [0.72, 1.62, 0] });
  sideGlass(g, [[1.04, 1.0], [1.0, 1.5], [0.6, 1.5], [0.6, 1.0]], w + 0.02); // dày hơn cabin một chút, khỏi trùng mặt bên
  slopeGlass(g, [1.2, 0.94], [1.14, 1.5], w - 0.16);
  mesh(g, G.box(2.0, 0.12, w - 0.1), 0x2a2d35, { p: [-0.2, 0.4, 0] }); // khung gầm
  mesh(g, G.box(1.66, 0.06, w), bed, { p: [-0.42, 0.62, 0] });
  for (const s of [-1, 1]) mesh(g, G.box(1.66, 0.3, 0.05), bed, { p: [-0.42, 0.79, s * (w / 2 - 0.025)] });
  mesh(g, G.box(0.05, 0.3, w), bed, { p: [-1.23, 0.79, 0] });
  for (const s of [-1, 1]) for (const x of [-1.2, -0.7, -0.2]) mesh(g, G.box(0.05, 0.2, 0.05), WOOD, { p: [x, 1.04, s * (w / 2 - 0.025)], cast: false });
  for (const s of [-1, 1]) mesh(g, G.box(1.1, 0.04, 0.05), WOOD, { p: [-0.68, 1.14, s * (w / 2 - 0.025)], cast: false });
  for (const s of [-1, 1]) mesh(g, G.box(0.04, 0.6, 0.04), 0x3b3f46, { p: [0.36, 0.95, s * (w / 2 - 0.05)] });
  for (const y of [1.0, 1.2]) mesh(g, G.box(0.04, 0.035, w - 0.1), 0x3b3f46, { p: [0.36, y, 0] });
  crate(cargo, [-0.05, 0.65, -0.22], 0xd9433a);
  crate(cargo, [-0.05, 0.65, 0.22], 0x5fae57, 0.08);
  crate(cargo, [-0.55, 0.65, 0.0], 0xf2c43e, -0.1);
  crate(cargo, [-0.08, 0.9, 0.0], 0xf28c28, 0.12);
  crate(cargo, [-0.98, 0.65, 0.18], 0x9fcf6a, 0.05);
  flares(g, color, [0.8], 0.62, 0.58, 0.7, 0.24);
  for (const s of [-1, 1]) mesh(g, G.box(0.8, 0.05, 0.14), ORANGE, { p: [0.8, 0.42, s * 0.62], cast: false });
  mirrors(g, color, 1.1, 1.3, 0.62);
  face(g, { x: 1.24, w, y: 0.72, bumperY: 0.5, grille: 0.3, lamp: 0.4 });
  rear(g, { x: -1.26, w, y: 0.52, bumperY: 0.46 });
  spot(g, [0.72, 1.66, 0], 0.8, 0.7, 'top');
  wheelsOf(root, [0.8, -0.82], 0.58, 0.3);
  return root;
}
