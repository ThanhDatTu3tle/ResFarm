import * as THREE from 'three';
import { CHROME, GLASS, crate, headMat, side, sideGlass, slopeGlass, tailMat } from './farmkit';
import { G, group, mesh } from './toon';

/**
 * Xe bán tải cổ kiểu low-poly: mui capô cao vuông vức, hai chắn bùn nhô ra, đèn pha lục giác,
 * lưới tản nhiệt có nan, cản nâu sẫm, bậc lên xuống màu cam, thùng sau có lan can gỗ.
 * Chạy theo +x như các xe khác; bánh là hình trụ 8 cạnh (curbside tìm bánh để quay theo kiểu hình này).
 */
export const WOOD = 0xc77d36;
export const ORANGE = 0xe8963a;
export const BUMPER = 0x4a3b33;
const R = 0.34;

export function makePickup(color: number): THREE.Group {
  const root = group(null);
  const g = group(root); // thân xe: rung riêng, bánh gắn ở root
  root.userData.body = g;
  g.userData.keep = true; // gộp mesh (mergeStatic) không được nuốt nhóm này: nó còn rung riêng
  const cargo = group(g); // hàng trên thùng: nảy lệch pha với thân xe
  root.userData.cargo = cargo;
  cargo.userData.keep = true;
  const w = 1.14;
  // Thân dưới: capô cao phía trước, sàn thùng thấp phía sau
  mesh(g, side([[-1.3, 0.42], [1.28, 0.42], [1.32, 0.8], [1.22, 1.0], [0.64, 1.02], [0.64, 0.66], [-1.3, 0.66]], w), color);
  // Cabin
  mesh(g, side([[0.66, 1.0], [0.42, 1.5], [-0.14, 1.5], [-0.2, 1.0]], w - 0.1), color);
  mesh(g, G.box(0.66, 0.06, w - 0.02), color, { p: [0.12, 1.51, 0] }); // mái hơi chìa ra
  sideGlass(g, [[0.58, 1.04], [0.38, 1.44], [0.18, 1.44], [0.18, 1.04]], w - 0.06);
  sideGlass(g, [[0.1, 1.04], [0.1, 1.44], [-0.1, 1.44], [-0.14, 1.04]], w - 0.06);
  slopeGlass(g, [0.66, 1.02], [0.42, 1.49], w - 0.2);
  mesh(g, G.box(0.02, 0.34, 0.7), GLASS, { p: [-0.205, 1.26, 0], cast: false }); // kính sau cabin

  // Chắn bùn nhô ra ở bốn bánh
  for (const s of [-1, 1]) {
    mesh(g, G.box(0.78, 0.26, 0.12), color, { p: [0.86, 0.7, s * 0.6] });
    mesh(g, G.box(0.82, 0.3, 0.12), color, { p: [-0.86, 0.72, s * 0.6] });
    mesh(g, G.box(0.1, 0.5, 0.1), color, { p: [0.08, 0.7, s * 0.6] }); // gờ cửa
  }
  // Bậc lên xuống màu cam giữa hai bánh
  for (const s of [-1, 1]) mesh(g, G.box(0.9, 0.05, 0.16), ORANGE, { p: [0.0, 0.5, s * 0.64], cast: false });

  // Thùng sau: sàn tối, thành thấp, lan can gỗ
  mesh(g, G.box(1.06, 0.02, w - 0.14), 0x2a2d35, { p: [-0.77, 0.67, 0], cast: false });
  for (const s of [-1, 1]) mesh(g, G.box(1.1, 0.3, 0.07), color, { p: [-0.75, 0.82, s * (w / 2 - 0.035)] });
  mesh(g, G.box(0.07, 0.3, w), color, { p: [-1.27, 0.82, 0] });
  for (const s of [-1, 1]) {
    for (const x of [-1.22, -0.78, -0.34]) mesh(g, G.box(0.05, 0.2, 0.05), WOOD, { p: [x, 1.07, s * (w / 2 - 0.03)], cast: false });
    mesh(g, G.box(0.95, 0.04, 0.05), WOOD, { p: [-0.78, 1.18, s * (w / 2 - 0.03)], cast: false });
  }
  mesh(g, G.box(0.05, 0.04, w - 0.04), WOOD, { p: [-1.22, 1.18, 0], cast: false });
  crate(cargo, [-0.5, 0.68, -0.2], 0xf28c28, 0.1);
  crate(cargo, [-0.96, 0.68, 0.22], 0x5fae57, -0.15);
  crate(cargo, [-0.62, 0.93, 0.04], 0xd9433a, 0.25);

  // Đầu xe: lưới tản nhiệt có nan, đèn pha lục giác, xi-nhan cam, cản nâu, biển số
  mesh(g, G.box(0.05, 0.36, 0.5), 0x2e2622, { p: [1.32, 0.78, 0] });
  for (const y of [0.64, 0.72, 0.8, 0.88, 0.96]) mesh(g, G.box(0.03, 0.025, 0.48), 0x6b5a4e, { p: [1.355, y, 0], cast: false });
  mesh(g, G.box(0.03, 0.12, 0.1), 0xf3efe6, { p: [1.36, 0.8, 0], cast: false }); // phù hiệu
  for (const s of [-1, 1]) {
    mesh(g, G.cyl(0.11, 0.11, 0.07, 6), headMat, { p: [1.3, 0.86, s * 0.42], r: [0, 0, Math.PI / 2], cast: false });
    mesh(g, G.box(0.04, 0.05, 0.14), ORANGE, { p: [1.32, 0.64, s * 0.42], cast: false });
    mesh(g, G.box(0.05, 0.12, 0.08), tailMat, { p: [-1.32, 0.86, s * 0.5], cast: false });
    mesh(g, G.box(0.07, 0.17, 0.06), color, { p: [0.62, 1.2, s * 0.64] }); // gương
  }
  mesh(g, G.box(0.15, 0.15, w + 0.1), BUMPER, { p: [1.36, 0.5, 0] });
  mesh(g, G.box(0.02, 0.09, 0.26), 0xf3efe6, { p: [1.445, 0.51, 0], cast: false });
  mesh(g, G.box(0.1, 0.13, w + 0.06), BUMPER, { p: [-1.33, 0.5, 0] });

  // Bánh 8 cạnh, mâm sáng
  for (const x of [0.86, -0.86]) for (const z of [-0.6, 0.6]) {
    const wh = mesh(root, G.cyl(R, R, 0.26, 8), 0x2a2d35, { p: [x, R, z], r: [Math.PI / 2, 0, 0] });
    mesh(wh, G.cyl(R * 0.5, R * 0.5, 0.29, 6), CHROME);
  }
  addSheen(g, w);
  return root;
}

let sheenMat: THREE.MeshBasicMaterial | null = null;
/** Vệt sáng bóng mờ (gradient tròn trắng → trong suốt) để mặt sơn trông bóng như đồ chơi. */
function sheen(): THREE.MeshBasicMaterial {
  if (sheenMat) return sheenMat;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d')!;
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,0.75)');
  gr.addColorStop(0.45, 'rgba(255,255,255,0.28)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  sheenMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 });
  return sheenMat;
}

/** Đặt một vệt sáng lên mặt: ngửa (capô, mái) hoặc đứng ở hông xe. */
export function spot(g: THREE.Object3D, p: [number, number, number], sx: number, sy: number, face: 'top' | 'left' | 'right'): void {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sy), sheen());
  m.position.set(...p);
  if (face === 'top') m.rotation.set(-Math.PI / 2, 0, 0);
  else m.rotation.set(0, face === 'left' ? Math.PI : 0, 0);
  m.renderOrder = 5;
  g.add(m);
}

function addSheen(g: THREE.Object3D, w: number): void {
  spot(g, [0.95, 1.03, -0.12], 0.8, 0.5, 'top'); // capô
  spot(g, [0.12, 1.57, -0.08], 0.55, 0.7, 'top'); // mái cabin
  for (const s of [-1, 1]) {
    const f = s > 0 ? 'right' : 'left';
    spot(g, [0.86, 0.84, s * (w / 2 + 0.07)], 0.6, 0.18, f); // chắn bùn trước
    spot(g, [-0.86, 0.86, s * (w / 2 + 0.07)], 0.6, 0.18, f); // chắn bùn sau
    spot(g, [-0.75, 0.92, s * (w / 2 + 0.003)], 0.7, 0.16, f); // thành thùng
  }
}

/**
 * Rung nhẹ như đang nổ máy (xe đang chạy ngoài đường): chỉ thân xe rung, bánh bám sàn.
 * Gọi mỗi khung hình với thời gian t (giây).
 */
export function idleShake(car: THREE.Object3D, t: number, amount = 1): void {
  const b = car.userData.body as THREE.Object3D | undefined;
  if (!b) return;
  b.position.y = Math.sin(t * 18) * 0.008 * amount;
  b.rotation.x = Math.cos(t * 9) * 0.006 * amount;
}

const BOUNCE_SECONDS = 1.3;
/** Bấm vào xe: nhún giảm xóc tắt dần (bộ đếm 1 → 0, cập nhật bằng updateBounce). */
export function bounceCar(car: THREE.Object3D): void {
  if (car.userData.body) car.userData.bounce = 1;
}

/** Nhún tắt dần sau khi bấm: thân nhún + lắc trục Z, hàng trên thùng nảy trễ pha. Gọi sau idleShake. */
export function updateBounce(car: THREE.Object3D, dt: number): void {
  const b = car.userData.body as THREE.Object3D | undefined;
  const timer = (car.userData.bounce as number | undefined) ?? 0;
  if (!b || timer <= 0) return;
  const k = Math.max(0, timer - dt / BOUNCE_SECONDS);
  car.userData.bounce = k;
  const progress = 1 - k;
  b.position.y += Math.abs(Math.sin(progress * Math.PI * 2.5)) * 0.14 * k;
  b.rotation.z = Math.sin(progress * Math.PI * 5) * 0.03 * k;
  const cargo = car.userData.cargo as THREE.Object3D | undefined;
  if (cargo) {
    cargo.position.y = Math.abs(Math.sin(progress * Math.PI * 2.5 - 0.7)) * 0.09 * k;
    cargo.rotation.z = Math.sin(progress * Math.PI * 5 - 0.9) * 0.05 * k;
  }
}
