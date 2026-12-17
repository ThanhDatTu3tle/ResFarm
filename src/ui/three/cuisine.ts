import * as THREE from 'three';
import type { CuisineId } from '../../data';
import { makeBush, makePerson } from './models';
import type { Env } from './stage';
import { emojiSprite, G, group, mesh, toon } from './toon';
import { buildChopstickSet, buildJpSet, buildKrSet, placeCaddy } from './furniture';

/**
 * HÌNH ẢNH THEO PHONG CÁCH QUÁN (Nhật / Hàn / Việt):
 *  - makeShopfront(): mặt tiền quán, dùng ở màn hình mở đầu (src/ui/title.ts).
 *  - decorateInterior(): đồ trang trí đặc trưng trong quán (RestaurantArea gọi lúc dựng phòng).
 *  - tableExtras() / seatStyle(): đồ trên bàn và kiểu ghế theo quán.
 * Màu sàn / tường / bàn ghế vẫn lấy từ nội thất đang dùng (DecorDef.colors), file này chỉ thêm đồ vật.
 */

/**
 * Biển chữ phẳng (gắn lên tường / bảng hiệu, không quay theo camera như textSprite). Chữ tự co cho vừa khung.
 * Rộng w, cao h (mét), mặt nhìn về +z.
 */
export function signText(text: string, color: string, w: number, h: number, glow = false): THREE.Mesh {
  const cw = 512;
  const ch = Math.round((cw * h) / w);
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const c = canvas.getContext('2d')!;
  let size = ch * 0.72;
  const font = () => (c.font = `bold ${Math.round(size)}px Mali, system-ui, sans-serif`);
  font();
  const fit = (cw * 0.9) / Math.max(1, c.measureText(text).width);
  if (fit < 1) size *= fit;
  font();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (glow) {
    c.shadowColor = color;
    c.shadowBlur = size * 0.35;
  }
  c.fillStyle = color;
  c.fillText(text, cw / 2, ch / 2 + size * 0.04);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
}

/** Vật liệu phát sáng (đèn lồng, biển neon): sáng lên khi trời tối. */
function glowMat(color: number, base = 0.25): THREE.MeshToonMaterial {
  const m = toon(color, { emissive: color, emissiveIntensity: base });
  m.userData.glowBase = base;
  return m;
}

/** Đèn lồng giấy Nhật (chōchin): thân đỏ, hai vành đen. */
/** Tường quán cao thêm 0.7 m: đèn treo, quạt trần treo cao lên theo. */
const HANG_UP = 0.7;

function chochin(parent: THREE.Object3D, x: number, y: number, z: number, s = 1, color = 0xd9433a): THREE.Group {
  const g = group(parent, { p: [x, y, z], s });
  mesh(g, G.sphere(0.22, 14, 10), glowMat(color), { s: [1, 1.35, 1], cast: false });
  for (const sy of [-1, 1]) mesh(g, G.cyl(0.13, 0.13, 0.06, 12), 0x2a1f1a, { p: [0, sy * 0.29, 0] });
  mesh(g, G.cyl(0.012, 0.012, 0.3, 4), 0x2a1f1a, { p: [0, 0.45, 0], cast: false });
  return g;
}

/**
 * Đèn lồng cheongsachorong (quán Hàn): đèn lụa lục giác nửa trên xanh lam, nửa dưới đỏ, khung gỗ sẫm, chóp đồng,
 * tua đỏ rủ bên dưới. Gốc ở điểm treo trên trần (đung đưa quanh đó); tối thì lụa sáng ấm lên.
 */
function cheongsaLantern(parent: THREE.Object3D, x: number, y: number, z: number): THREE.Group {
  const g = group(parent, { p: [x, y, z] });
  const cy = -0.85;
  mesh(g, G.cyl(0.008, 0.008, -cy - 0.28, 4), 0x2a1f1a, { p: [0, (cy + 0.28) / 2, 0], cast: false }); // dây treo
  const blue = glowMat(0x3f6fc8, 0.18);
  const red = glowMat(0xd9433a, 0.18);
  blue.userData.night = red.userData.night = true;
  mesh(g, G.cyl(0.2, 0.22, 0.22, 6), blue, { p: [0, cy + 0.11, 0], cast: false });
  mesh(g, G.cyl(0.22, 0.18, 0.26, 6), red, { p: [0, cy - 0.13, 0], cast: false });
  // Khung gỗ: nắp trên, vành giữa, đáy; 6 nan dọc ở các góc
  mesh(g, G.cyl(0.13, 0.23, 0.06, 6), 0x3a2418, { p: [0, cy + 0.25, 0] });
  mesh(g, G.cyl(0.235, 0.235, 0.025, 6), 0x3a2418, { p: [0, cy, 0], cast: false });
  mesh(g, G.cyl(0.19, 0.16, 0.04, 6), 0x3a2418, { p: [0, cy - 0.28, 0] });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    mesh(g, G.box(0.018, 0.5, 0.018), 0x3a2418, { p: [Math.cos(a) * 0.215, cy - 0.01, Math.sin(a) * 0.215], cast: false });
  }
  mesh(g, G.cone(0.05, 0.08, 6), 0xc9a24a, { p: [0, cy + 0.31, 0], cast: false }); // chóp đồng
  // Tua đỏ
  mesh(g, G.sphere(0.03, 8, 6), 0xc9a24a, { p: [0, cy - 0.32, 0], cast: false });
  mesh(g, G.cyl(0.012, 0.045, 0.24, 8), 0xc8352e, { p: [0, cy - 0.46, 0], cast: false });
  return g;
}

/** Đèn lồng lụa Hội An: thân tròn màu, chóp và đáy vàng đồng, tua rua. */
function hoiAnLantern(parent: THREE.Object3D, x: number, y: number, z: number, color: number, s = 1): THREE.Group {
  const g = group(parent, { p: [x, y, z], s });
  mesh(g, G.sphere(0.2, 12, 10), glowMat(color, 0.3), { s: [1, 1.15, 1], cast: false });
  mesh(g, G.cone(0.1, 0.1, 8), 0xd4a537, { p: [0, 0.27, 0] });
  mesh(g, G.cone(0.08, 0.08, 8), 0xd4a537, { p: [0, -0.26, 0], r: [Math.PI, 0, 0] });
  mesh(g, G.cyl(0.015, 0.03, 0.18, 5), color, { p: [0, -0.4, 0], cast: false }); // tua rua
  return g;
}

/**
 * Đèn chụp nón vải (quán Việt): chụp hình nón rộng màu kem treo bằng dây từ trần, bóng đèn ấm bên trong, viền gỗ ở
 * mép chụp, chóp đồng và quả dọi nhọn treo dưới. Gốc ở điểm treo trên trần (đung đưa quanh đó); tối thì chụp + bóng sáng lên.
 */
function coneLamp(parent: THREE.Object3D, x: number, y: number, z: number): THREE.Group {
  const g = group(parent, { p: [x, y, z] });
  const R = 0.55;
  const Hs = 0.36;
  const cy = -0.72;
  mesh(g, G.cyl(0.008, 0.008, -cy - Hs / 2, 4), 0x3a2a1e, { p: [0, (cy + Hs / 2) / 2, 0], cast: false }); // dây treo
  const shade = toon(0xf3e2bf, { emissive: 0xffc878, emissiveIntensity: 0.12, side: THREE.DoubleSide });
  shade.userData.glowBase = 0.12;
  shade.userData.night = true; // tối thì chụp vải sáng ấm như có đèn bên trong
  mesh(g, new THREE.ConeGeometry(R, Hs, 20, 1, true), shade, { p: [0, cy, 0], cast: false });
  // Gân nón lá: các nan mảnh chạy từ đỉnh xuống vành, nằm sát mặt ngoài chụp (nhìn ra ngay là cái nón)
  const ribs = 18;
  const top = new THREE.Vector3(0, cy + Hs / 2, 0);
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < ribs; i++) {
    const ang = (i / ribs) * Math.PI * 2;
    const rim = new THREE.Vector3(Math.cos(ang) * R * 1.015, cy - Hs / 2, Math.sin(ang) * R * 1.015);
    const dir = rim.clone().sub(top);
    const rib = mesh(g, G.cyl(0.008, 0.008, 1, 4), 0xb8955a, { p: [(top.x + rim.x) / 2, (top.y + rim.y) / 2, (top.z + rim.z) / 2], s: [1, dir.length(), 1], cast: false });
    rib.quaternion.setFromUnitVectors(up, dir.normalize());
  }
  mesh(g, G.cyl(0.035, 0.05, 0.06, 8), 0xb8892f, { p: [0, cy + Hs / 2, 0], cast: false }); // chóp đồng
  mesh(g, G.torus(R, 0.014, 4, 24), 0x7a4a2a, { p: [0, cy - Hs / 2, 0], r: [Math.PI / 2, 0, 0], cast: false }); // viền gỗ mép chụp
  const bulb = glowMat(0xffe2a8, 0.35);
  bulb.userData.night = true;
  mesh(g, G.sphere(0.08, 10, 8), bulb, { p: [0, cy - 0.06, 0], cast: false }); // bóng đèn
  mesh(g, G.cyl(0.006, 0.006, 0.22, 4), 0x3a2a1e, { p: [0, cy - Hs / 2 - 0.08, 0], cast: false });
  mesh(g, G.cone(0.025, 0.09, 6), 0xb8892f, { p: [0, cy - Hs / 2 - 0.22, 0], r: [Math.PI, 0, 0], cast: false }); // quả dọi
  return g;
}

/** Rèm noren: các dải vải chàm treo trên thanh gỗ, giữa có hình tròn trắng. */
function noren(parent: THREE.Object3D, x: number, y: number, z: number, width: number, panels = 3, color = 0x2f3f75): THREE.Group {
  const g = group(parent, { p: [x, y, z] });
  mesh(g, G.cyl(0.03, 0.03, width + 0.3, 6), 0x6b4a2f, { r: [0, 0, Math.PI / 2] });
  const pw = width / panels;
  for (let i = 0; i < panels; i++) {
    const px = -width / 2 + pw * (i + 0.5);
    mesh(g, G.box(pw - 0.04, 0.75, 0.02), color, { p: [px, -0.4, 0], cast: false });
  }
  mesh(g, G.cyl(0.16, 0.16, 0.03, 18), 0xf6f1e4, { p: [0, -0.35, 0.02], r: [Math.PI / 2, 0, 0], cast: false });
  return g;
}

/** Mèo thần tài maneki-neko: mèo trắng ngồi, một tay vẫy. Trả về tay để vẫy. */
function manekiNeko(parent: THREE.Object3D, x: number, y: number, z: number, s = 1): THREE.Object3D {
  const g = group(parent, { p: [x, y, z], s });
  mesh(g, G.sphere(0.13, 12, 10), 0xffffff, { p: [0, 0.12, 0], s: [1, 1.1, 0.9] });
  mesh(g, G.sphere(0.11, 12, 10), 0xffffff, { p: [0, 0.32, 0] });
  for (const sx of [-1, 1]) mesh(g, G.cone(0.04, 0.07, 4), 0xffffff, { p: [sx * 0.06, 0.43, 0] });
  mesh(g, G.torus(0.07, 0.015, 6, 14), 0xd9433a, { p: [0, 0.22, 0.02], r: [Math.PI / 2 - 0.3, 0, 0] }); // vòng cổ
  mesh(g, G.sphere(0.025, 8, 6), 0xf2c94c, { p: [0, 0.19, 0.1] }); // chuông
  for (const sx of [-1, 1]) mesh(g, G.sphere(0.012, 6, 5), 0x2a1f1a, { p: [sx * 0.04, 0.34, 0.1], cast: false });
  const paw = group(g, { p: [0.09, 0.3, 0.03] });
  mesh(paw, G.capsule(0.03, 0.08), 0xffffff, { p: [0, 0.06, 0] });
  return paw;
}

/** Bonsai trong chậu thấp. */
function bonsai(parent: THREE.Object3D, x: number, z: number, s = 1): void {
  const g = group(parent, { p: [x, 0, z], s });
  mesh(g, G.box(0.7, 0.22, 0.45), 0x3b4f6b, { p: [0, 0.11, 0] });
  mesh(g, G.cyl(0.04, 0.07, 0.5, 6), 0x6b4a2f, { p: [0.05, 0.45, 0], r: [0, 0, 0.3] });
  for (const [px, py, sc] of [[-0.12, 0.72, 1], [0.22, 0.62, 0.8], [0.02, 0.86, 0.7]]) mesh(g, G.ico(0.18 * sc, 1), 0x3f7f4a, { p: [px, py, 0], s: [1.4, 0.7, 1] });
}

/** Quạt trần: trả về cánh quạt để quay. */
function ceilingFan(parent: THREE.Object3D, x: number, y: number, z: number): THREE.Object3D {
  const g = group(parent, { p: [x, y, z] });
  mesh(g, G.cyl(0.02, 0.02, 0.5, 5), 0x5a5f6a, { p: [0, 0.25, 0], cast: false });
  mesh(g, G.cyl(0.12, 0.1, 0.12, 10), 0xf3f0e8);
  const blades = group(g, { p: [0, -0.04, 0] });
  for (let i = 0; i < 3; i++) {
    const arm = group(blades, { r: [0, (i * Math.PI * 2) / 3, 0] });
    mesh(arm, G.box(0.75, 0.02, 0.16), 0x8a5a35, { p: [0.45, 0, 0], cast: false });
  }
  return blades;
}

/** Dây đèn võng giữa hai điểm, bóng vàng cách đều; trả về vật liệu bóng (sáng khi tối). */
function stringLights(r: THREE.Object3D, a: [number, number, number], b: [number, number, number], bulbMat: THREE.Material, sag = 0.35): void {
  const n = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.55));
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t));
  }
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x6b6f78, transparent: true, opacity: 0.6, depthWrite: false }));
  // Không ghi độ sâu: lượt nét vẽ tay (CrayonPass) dò mép theo độ sâu, dây mảnh sẽ bị tô thành vệt mực dày
  line.userData.noMerge = true;
  r.add(line);
  for (let i = 1; i < n; i++) mesh(r, G.sphere(0.075, 8, 6), bulbMat, { p: [pts[i].x, pts[i].y - 0.08, pts[i].z], cast: false });
}

export interface InteriorDims {
  halfW: number;
  backZ: number;
  frontZ: number;
  kitchenZ: number;
  /** Mép trái gian bếp; bên trái là lối đi WC + kho. */
  kitchenX1: number;
  /** Mét dãy bếp dài thêm khi quán nới về phía Đông. */
  kitchenExtra?: number;
  wallH: number;
  /** Tâm dãy bếp (mặc định tính theo kitchenX1, khớp RestaurantArea.kitchenCenter). */
  kitchenCenter?: number;
  /** Giữa hai cửa WC / kho trên tường sau (mặc định: giữa tường trái và vách bếp). */
  corridorX?: number;
  /** Quầy chữ L (quán Nhật): tâm cạnh dài (x), tường sau → góc chữ L (z), cạnh ngắn chạy từ tường trái tới xEnd. */
  lcounter?: { x: number; zBack: number; zCorner: number; xStart: number };
  /** Xe hủ tiếu / xe bánh mì sát vỉa hè: không cột + dây đèn giăng, không 2 chậu cây trước (vẫn giữ ánh đèn vàng ban đêm). */
  curb?: boolean;
  /** Số bóng đèn quán đang sáng / tối đa (bóng đèn treo nhiều kiểu: chỉ hiện phần tương ứng, thiếu = hiện hết). */
  lamps?: number;
  lampMax?: number;
  /** Dòng quán (state.line): tiệm hủ tiếu có bảng hiệu đỏ vàng + đèn lồng đỏ trong quán. */
  line?: string;
  /** Xe ốc dạo chưa mua dây đèn: bỏ cột + dây đèn vàng + đèn hắt (false). Thiếu = có. */
  stringLights?: boolean;
  /** Xe đẩy của dòng Nhật: dây đèn lồng giấy thay dây bóng đèn vàng. */
  japan?: boolean;
  /** Xe đẩy của dòng Hàn: hai cột sắt giăng dây bóng đèn tròn ngang khu bàn + két soju ở góc trước. */
  korea?: boolean;
}

/** Thứ cần cập nhật mỗi khung hình (quạt quay, mèo vẫy, đèn sáng theo đêm). */
export type InteriorAnimator = (env: Env, dt: number) => void;

/**
 * Đồ trang trí đặc trưng của quán, dựng thêm vào phòng có sẵn (tường, sàn, bếp, quầy ra món do RestaurantArea dựng).
 * Không đặt đồ trong vùng ăn (bàn kéo thả được): chỉ treo tường, treo trần, góc phòng và trên bếp.
 */
/** Quầy kính bày bánh mì + xôi, lò nướng bánh và xửng xôi hấp bốc khói (Tiệm Bánh Mì & Xôi), áp tường sau. */
function banhMiCounter(r: THREE.Object3D, x: number, z: number, halfW: number): void {
  const g = group(r, { p: [x, 0, z] });
  mesh(g, G.box(3.0, 0.85, 0.8), 0x8b5a33, { p: [0, 0.425, 0] });
  mesh(g, G.box(3.1, 0.08, 0.9), 0x5e3520, { p: [0, 0.89, 0] });
  const glass = new THREE.MeshBasicMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.28, depthWrite: false });
  mesh(g, G.box(2.9, 0.62, 0.7), glass, { p: [0, 1.24, 0], cast: false });
  for (const sx of [-1.45, 1.45]) for (const sz of [-0.35, 0.35]) mesh(g, G.box(0.05, 0.64, 0.05), 0x5e3520, { p: [sx, 1.24, sz] });
  mesh(g, G.box(3.0, 0.05, 0.8), 0x5e3520, { p: [0, 1.57, 0] });
  // Khay bánh mì (ổ vàng nâu) + khay xôi + xíu mại trong tủ kính
  for (let i = 0; i < 5; i++) {
    mesh(g, G.box(0.46, 0.14, 0.2), 0xd89a4a, { p: [-1.2 + i * 0.3, 1.02, 0.12], r: [0, 0, 0.06 * (i % 2 ? 1 : -1)] });
    mesh(g, G.box(0.4, 0.06, 0.16), 0xf6d58c, { p: [-1.2 + i * 0.3, 1.1, 0.12] });
  }
  for (const [i, c] of [[0, 0xf6efd8], [1, 0xf2c14e], [2, 0xf6efd8]] as const) {
    mesh(g, G.box(0.42, 0.18, 0.42), 0xb4b2a9, { p: [0.38 + i * 0.5, 1.0, -0.05] });
    mesh(g, G.cyl(0.18, 0.18, 0.05, 12), c, { p: [0.38 + i * 0.5, 1.12, -0.05] });
  }
  const t = signText('Bánh mì · Xôi · Bánh cuốn', '#633806', 2.4, 0.26);
  t.position.set(0, 1.66, 0.43);
  g.add(t);
  // Lò nướng bánh mì (thân đen, cửa kính cam) + xửng xôi hấp (hơi nước nhả lên)
  const ox = Math.min(x + 2.5, halfW - 1.2);
  const oven = group(r, { p: [ox, 0, z] });
  mesh(oven, G.box(1.0, 0.7, 0.8), 0x8b5a33, { p: [0, 0.35, 0] });
  mesh(oven, G.box(1.0, 0.8, 0.8), 0x2c2c2a, { p: [0, 1.1, 0] });
  mesh(oven, G.box(0.7, 0.5, 0.04), 0xef9f27, { p: [0, 1.08, 0.42], cast: false });
  mesh(oven, G.box(0.76, 0.06, 0.06), 0x888780, { p: [0, 1.4, 0.43] });
  const stm = group(r, { p: [Math.min(ox + 1.1, halfW - 0.6), 0, z] });
  mesh(stm, G.box(0.8, 0.7, 0.7), 0x8b5a33, { p: [0, 0.35, 0] });
  mesh(stm, G.cyl(0.36, 0.36, 0.4, 14), 0xb4b2a9, { p: [0, 0.9, 0] });
  mesh(stm, G.cyl(0.3, 0.34, 0.3, 14), 0xd3d1c7, { p: [0, 1.25, 0] });
  mesh(stm, G.cyl(0.32, 0.32, 0.05, 14), 0xb4b2a9, { p: [0, 1.43, 0] });
}

/** Bếp nồi nước lèo + tủ treo xá xíu (Tiệm Hủ Tiếu Nam Vang), áp tường sau. */
function huTieuCounter(r: THREE.Object3D, x: number, z: number, halfW: number): void {
  const g = group(r, { p: [x, 0, z] });
  mesh(g, G.box(3.0, 0.85, 0.8), 0xb8261f, { p: [0, 0.425, 0] });
  mesh(g, G.box(3.1, 0.08, 0.9), 0x2c2c2a, { p: [0, 0.89, 0] });
  for (const [i, s] of [[-1, 0.42], [0, 0.5], [1, 0.42]] as const) {
    mesh(g, G.cyl(s, s * 0.92, 0.5, 16), 0xb4b2a9, { p: [i * 0.95, 1.18, 0] });
    mesh(g, G.cyl(s * 0.86, s * 0.86, 0.05, 16), 0xe8e6dc, { p: [i * 0.95, 1.45, 0], r: [0, 0, 0] });
    mesh(g, G.box(0.18, 0.06, 0.06), 0x2c2c2a, { p: [i * 0.95 + s, 1.3, 0] });
  }
  // Tủ kính treo xá xíu / vịt quay bên phải
  const ox = Math.min(x + 2.4, halfW - 1.0);
  const cab = group(r, { p: [ox, 0, z] });
  mesh(cab, G.box(1.1, 0.7, 0.7), 0xb8261f, { p: [0, 0.35, 0] });
  mesh(cab, G.box(1.1, 0.9, 0.7), new THREE.MeshBasicMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.28, depthWrite: false }), { p: [0, 1.15, 0], cast: false });
  for (const sx of [-0.5, 0.5]) mesh(cab, G.box(0.05, 0.9, 0.05), 0x2c2c2a, { p: [sx, 1.15, 0.3] });
  for (let i = 0; i < 4; i++) mesh(cab, G.box(0.12, 0.42, 0.1), 0xa63a22, { p: [-0.38 + i * 0.25, 1.2, 0], r: [0, 0, 0.05] });
  mesh(cab, G.box(1.15, 0.05, 0.75), 0x2c2c2a, { p: [0, 1.62, 0] });
}

export function decorateInterior(cuisine: CuisineId, r: THREE.Object3D, d: InteriorDims): InteriorAnimator {
  const glows: THREE.MeshToonMaterial[] = [];
  const nightLights: THREE.PointLight[] = [];
  const spinners: THREE.Object3D[] = [];
  const wavers: THREE.Object3D[] = [];
  const swingers: THREE.Object3D[] = [];
  const back = d.backZ + 0.02;
  const kc = d.kitchenCenter ?? d.kitchenX1 + 3.1 + (d.kitchenExtra ?? 0) / 2; // tâm dãy bếp (khớp RestaurantArea.kitchenCenter)

  if (cuisine === 'oc') {
    // Cột đèn bốn góc + dây đèn vàng giăng quanh và chéo qua khu bàn; hai chậu cây ở góc trước
    const bulb = glowMat(0xffd27a, 0.15);
    bulb.userData.night = true; // sáng theo đêm (không chỉ theo trời âm u)
    glows.push(bulb);
    const x = d.halfW + 0.15;
    const zb = d.kitchenZ + 0.6;
    const zf = d.frontZ + 0.2;
    const strings = d.stringLights !== false;
    if (!d.curb && strings) {
      for (const px of [-x, x]) for (const pz of [zb, zf]) mesh(r, G.cyl(0.05, 0.06, 4.5, 8), 0x5a5f66, { p: [px, 2.25, pz] });
      const h = 4.4;
      stringLights(r, [-x, h, zb], [-x, h, zf], bulb);
      stringLights(r, [x, h, zb], [x, h, zf], bulb);
      stringLights(r, [-x, h, zf], [x, h, zf], bulb, 0.45);
      stringLights(r, [-x, h, (zb + zf) / 2], [x, h, (zb + zf) / 2], bulb, 0.5);
    }
    // Xe đẩy kiểu Nhật: hai cột gỗ giăng dây đèn lồng giấy đỏ - trắng ngang khu bàn, bonsai ở góc trước
    if (d.japan) {
      const px = d.halfW - 0.5;
      const pz = zb + (zf - zb) * -0.05;
      for (const sx of [-1, 1]) {
        mesh(r, G.cyl(0.07, 0.08, 4.4, 8), 0x5b4636, { p: [sx * px, 2.2, pz] });
        mesh(r, G.box(0.22, 0.08, 0.22), 0x3e3027, { p: [sx * px, 4.42, pz], cast: false });
      }
      mesh(r, G.cyl(0.012, 0.012, px * 2, 4), 0x2a2420, { p: [0, 4.2, pz], r: [0, 0, Math.PI / 2], cast: false });
      const n = Math.max(5, Math.round((px * 2) / 1.1));
      for (let i = 0; i < n; i++) swingers.push(chochin(r, -px + 0.5 + (i * (px * 2 - 1)) / (n - 1), 3.9, pz, 0.8, i % 2 ? 0xd9433a : 0xf6f1e4));
      for (const sx of [-1, 1]) bonsai(r, sx * (d.halfW - 0.8), d.frontZ - 0.5);
    }
    // Xe đẩy kiểu Hàn: hai cột sắt giăng 2 dây bóng đèn tròn võng ngang khu bàn (như quán pocha), két soju chồng ở góc trước
    if (d.korea) {
      const px = d.halfW - 0.5;
      const pz = zb + (zf - zb) * 0.05;
      const pz2 = zb + (zf - zb) * 0.7;
      for (const sx of [-1, 1]) for (const z of [pz, pz2]) mesh(r, G.cyl(0.05, 0.06, 4.2, 8), 0x5a5f66, { p: [sx * px, 2.1, z] });
      stringLights(r, [-px, 4.1, pz], [px, 4.1, pz], bulb, 0.5);
      stringLights(r, [-px, 4.1, pz2], [px, 4.1, pz2], bulb, 0.5);
      stringLights(r, [-px, 4.1, pz], [px, 4.1, pz2], bulb, 0.6);
      for (const sx of [-1, 1]) {
        const crate = group(r, { p: [sx * (d.halfW - 0.7), 0, d.frontZ - 0.6] });
        for (let k = 0; k < 3; k++) mesh(crate, G.box(0.5, 0.26, 0.36), 0x2f8f5a, { p: [0, 0.13 + k * 0.27, 0], r: [0, k * 0.08, 0] });
        for (let k = 0; k < 6; k++) mesh(crate, G.cyl(0.035, 0.04, 0.22, 8), 0x5fd08a, { p: [-0.16 + (k % 3) * 0.16, 0.92, k < 3 ? -0.08 : 0.08], cast: false });
      }
    }
    // Ánh đèn vàng hắt xuống sân (rực như đèn nông trại): 3 x 2 nguồn sáng ấm dưới dây đèn, chỉ bật khi trời tối
    for (const px of strings ? [-d.halfW * 0.6, 0, d.halfW * 0.6] : []) {
      for (const pz of [zb + (zf - zb) * 0.3, zb + (zf - zb) * 0.8]) {
        const l = new THREE.PointLight(0xffb85a, 0, 9, 1.6);
        l.position.set(px, 3.6, pz);
        r.add(l);
        nightLights.push(l);
      }
    }
  } else if (cuisine === 'jp' && d.lcounter) {
    // Quầy chữ L kiểu izakaya: khung gỗ trên quầy treo dãy đèn lồng giấy trắng + thẻ gỗ ghi món, rèm noren ở lối vào bếp,
    // mèo thần tài trên góc quầy, đèn lồng đỏ treo trần khu bàn, bonsai ở góc trước
    const L = d.lcounter;
    const beamY = 2.75;
    const wood = 0xc8955a;
    const longLen = L.zCorner - L.zBack + 0.3;
    const shortLen = L.x - L.xStart + 0.3;
    // Khung gỗ: dầm dọc trên cạnh dài, dầm ngang trên cạnh ngắn, cột gỗ ở góc + đầu quầy
    mesh(r, G.box(0.42, 0.26, longLen), wood, { p: [L.x, beamY, L.zBack + longLen / 2 - 0.15] });
    mesh(r, G.box(shortLen, 0.26, 0.42), wood, { p: [L.xStart + shortLen / 2 - 0.15, beamY, L.zCorner] });
    mesh(r, G.box(0.46, 0.1, longLen + 0.1), 0x8a5a35, { p: [L.x, beamY + 0.17, L.zBack + longLen / 2 - 0.15], cast: false });
    mesh(r, G.box(shortLen + 0.1, 0.1, 0.46), 0x8a5a35, { p: [L.xStart + shortLen / 2 - 0.15, beamY + 0.17, L.zCorner], cast: false });
    for (const [x, z] of [[L.x, L.zCorner], [L.xStart + 0.1, L.zCorner]]) mesh(r, G.box(0.16, beamY, 0.16), 0x8a5a35, { p: [x, beamY / 2, z] });
    // Thẻ gỗ ghi món treo dưới dầm (mặt quay ra phía khách: cạnh dài quay sang phải, cạnh ngắn quay ra cửa)
    const plaque = (x: number, z: number, rotY: number, i: number) => {
      const p = group(r, { p: [x, beamY - 0.3, z], r: [0, rotY, 0] });
      mesh(p, G.box(0.2, 0.4 + (i % 2) * 0.06, 0.02), 0xf1dcae, { cast: false });
      mesh(p, G.box(0.04, 0.26, 0.01), i % 3 ? 0x2a1f1a : 0xc9343a, { p: [0, 0, 0.015], cast: false });
    };
    for (let i = 0, n = Math.floor((longLen - 0.4) / 0.28); i < n; i++) plaque(L.x + 0.23, L.zBack + 0.3 + i * 0.28, Math.PI / 2, i);
    for (let i = 0, n = Math.floor((shortLen - 0.5) / 0.28); i < n; i++) plaque(L.xStart + 0.3 + i * 0.28, L.zCorner + 0.23, 0, i);
    // Dãy đèn lồng giấy trắng treo trên khung (như quầy izakaya), giữa có một chiếc đỏ
    for (let i = 0, n = Math.max(3, Math.round(longLen / 1.05)); i < n; i++) swingers.push(chochin(r, L.x + 0.05, beamY + 0.75, L.zBack + 0.45 + (i * (longLen - 0.9)) / (n - 1), 0.85, i % 2 ? 0xf6f1e4 : 0xd9433a)); // xen kẽ đỏ - trắng
    for (let i = 0, n = Math.max(2, Math.round(shortLen / 1.05)); i < n; i++) swingers.push(chochin(r, L.xStart + 0.45 + (i * (shortLen - 1.2)) / Math.max(1, n - 1), beamY + 0.75, L.zCorner + 0.05, 0.85, i % 2 ? 0xd9433a : 0xf6f1e4));
    // Rèm noren treo ở đầu trong của cạnh ngắn (lối đầu bếp ra vào), mèo thần tài trên góc quầy
    noren(r, L.xStart + 0.75, 2.45, L.zCorner - 0.5, 1.1, 2);
    wavers.push(manekiNeko(r, L.x, 1.18, L.zCorner, 1.3));
    // (đã bỏ 2 đèn lồng đỏ treo giữa khu bàn - vướng mắt, che bong bóng khách)
    for (const [x, z] of [[-d.halfW + 0.7, d.frontZ - 0.8], [d.halfW - 0.7, d.frontZ - 0.8]]) bonsai(r, x, z);
    for (const side of [-1, 1]) for (let i = 0; i < 9; i++) mesh(r, G.cyl(0.035, 0.035, 2.2, 6), 0x8fb35a, { p: [side * (d.halfW - 0.1), 1.1, d.frontZ - 3.4 + i * 0.09], cast: false });
  } else if (cuisine === 'jp') {
    // Rèm noren trước gian bếp, mèo thần tài, thẻ gỗ ghi món trên tường, bonsai ở góc (không treo đèn lồng đỏ giữa quán)
    noren(r, (d.kitchenX1 + d.halfW) / 2, 3.55, d.kitchenZ + 0.1, d.halfW - d.kitchenX1 - 0.3, 4);
    for (const x of [-d.halfW + 0.6, d.halfW - 0.6]) swingers.push(chochin(r, x, 3.75 + HANG_UP, d.kitchenZ + 0.4, 0.9, x < 0 ? 0xd9433a : 0xf3efe0));
    wavers.push(manekiNeko(r, kc - 1.55, 1.02, d.backZ + 0.55, 1.3)); // đầu dãy bếp, cạnh chảo
    for (let i = 0; i < 7; i++) {
      const x = kc - 1.26 + i * 0.42;
      mesh(r, G.box(0.32, 0.9 + (i % 2) * 0.12, 0.03), 0xe8cf9c, { p: [x, 2.65, back + 0.08], cast: false });
      mesh(r, G.box(0.06, 0.55, 0.01), 0x2a1f1a, { p: [x, 2.65, back + 0.1], cast: false }); // chữ thư pháp
    }
    for (const [x, z] of [[-d.halfW + 0.7, d.frontZ - 0.8], [d.halfW - 0.7, d.frontZ - 0.8]]) bonsai(r, x, z);
    // Bình phong tre mỏng hai bên tường
    for (const side of [-1, 1]) for (let i = 0; i < 9; i++) mesh(r, G.cyl(0.035, 0.035, 2.2, 6), 0x8fb35a, { p: [side * (d.halfW - 0.1), 1.1, d.frontZ - 3.4 + i * 0.09], cast: false });
  } else if (cuisine === 'kr') {
    // Dãy đèn lồng cheongsachorong (xanh - đỏ) treo giữa khu bàn, số đèn theo bề ngang quán; tối hắt sáng ấm xuống sàn
    const nKr = Math.max(3, Math.round((d.halfW * 2 - 1.8) / 2.2));
    const zKr = (d.kitchenZ + d.frontZ) / 2 - 0.3;
    for (let i = 0; i < nKr; i++) swingers.push(cheongsaLantern(r, -d.halfW + 1.4 + i * ((d.halfW * 2 - 2.8) / (nKr - 1)), 4.6 + HANG_UP, zKr));
    // Biển neon trên tường sau, ống hút khói (dựng theo bàn ở tableExtras), poster, thùng soju, đèn kim loại
    const neon = glowMat(0xff5fa2, 0.9);
    const frame = group(r, { p: [kc - 0.4, 3.05, back + 0.06] });
    mesh(frame, G.box(2.6, 0.75, 0.05), 0x2a2d35);
    const sign = signText('맛집 ★', '#ff7ab8', 2.3, 0.6, true);
    sign.position.set(0, 0, 0.04);
    frame.add(sign);
    for (const sx of [-1, 1]) mesh(frame, G.box(0.06, 0.6, 0.04), neon, { p: [sx * 1.2, 0, 0.05], cast: false });
    mesh(frame, G.box(2.4, 0.05, 0.04), neon, { p: [0, -0.3, 0.05], cast: false });
    glows.push(neon);
    // Két soju xanh ở góc
    for (const [x, z] of [[-d.halfW + 0.7, d.frontZ - 0.8], [d.halfW - 0.7, d.frontZ - 0.8]]) {
      const crate = group(r, { p: [x, 0, z] });
      for (let k = 0; k < 2; k++) mesh(crate, G.box(0.7, 0.32, 0.5), 0x2f8f5a, { p: [0, 0.16 + k * 0.34, 0] });
      for (const bx of [-0.2, 0, 0.2]) mesh(crate, G.cyl(0.04, 0.05, 0.28, 8), 0x5fd08a, { p: [bx, 0.82, 0] });
    }
  } else {
    // Đèn chụp nón vải, quạt trần (không đặt bàn thờ ở quán nào)
    // Chỉ giữ dãy đèn trước gian bếp + 2 quạt trần (đã bỏ 3 đèn lồng to treo giữa quán)
    // Dãy đèn chụp nón vải treo trước gian bếp (thay đèn lồng Hội An), số đèn theo bề ngang quán
    const nLamps = Math.max(3, Math.round((d.halfW * 2 - 1.8) / 2));
    for (let i = 0; i < nLamps; i++) swingers.push(coneLamp(r, -d.halfW + 1.3 + i * ((d.halfW * 2 - 2.6) / (nLamps - 1)), 4.6 + HANG_UP, d.kitchenZ + 0.3));
    for (const x of [-d.halfW * 0.3, d.halfW * 0.3]) spinners.push(ceilingFan(r, x, 4.5 + HANG_UP, -0.4));
    if (d.line === 'vn_banhmi' && !d.curb) {
      // Tiệm Bánh Mì & Xôi: bảng nâu viền vàng trên tường sau + hai đèn lồng vàng
      const bx = -d.halfW * 0.12;
      const board = group(r, { p: [bx, 2.9, back + 0.06] });
      mesh(board, G.box(3.0, 0.8, 0.08), 0x6b3e1f);
      mesh(board, G.box(3.14, 0.07, 0.1), 0xf2c14e, { p: [0, 0.4, 0] });
      mesh(board, G.box(3.14, 0.07, 0.1), 0xf2c14e, { p: [0, -0.4, 0] });
      const t = signText('BÁNH MÌ & XÔI', '#ffe7a3', 2.8, 0.5);
      t.position.z = 0.05;
      board.add(t);
      for (const sx of [-1, 1]) swingers.push(hoiAnLantern(r, bx + sx * 2.3, 3.7, back + 0.5, 0xf2b23e, 0.7));
      banhMiCounter(r, bx, back + 0.55, d.halfW);
    }
    if (d.line === 'vn_pho' && !d.curb) {
      // Tiệm Hủ Tiếu Nam Vang: bảng hiệu đỏ viền vàng trên tường sau + hai đèn lồng đỏ hai bên
      const bx = -d.halfW * 0.12;
      const board = group(r, { p: [bx, 2.9, back + 0.06] });
      mesh(board, G.box(3.0, 0.8, 0.08), 0xb8261f);
      mesh(board, G.box(3.14, 0.07, 0.1), 0xf2c14e, { p: [0, 0.4, 0] });
      mesh(board, G.box(3.14, 0.07, 0.1), 0xf2c14e, { p: [0, -0.4, 0] });
      const t = signText('HỦ TIẾU NAM VANG', '#ffe08a', 2.8, 0.5);
      t.position.z = 0.05;
      board.add(t);
      for (const sx of [-1, 1]) swingers.push(chochin(r, bx + sx * 2.3, 3.7, back + 0.5, 0.7, 0xd9433a));
      huTieuCounter(r, bx, back + 0.55, d.halfW);
    }
    for (const [x, z] of [[d.halfW - 0.7, d.frontZ - 0.8]]) {
      mesh(r, G.cyl(0.35, 0.28, 0.5), 0xc8623e, { p: [x, 0.25, z] });
      makeBush(r, { p: [x, 0.45, z], s: 1.1 }, 0x4f9e4a);
    }
  }

  // Tối: mỗi đèn treo hắt một luồng sáng ấm xuống sàn (chóp sáng mờ dần) + vũng sáng tròn dưới sàn
  // Xe đẩy kiểu Nhật: bỏ chóp sáng + vũng sáng, chỉ để các nguồn sáng ấm làm khu bàn sáng lên
  // Số đèn treo theo số bóng đã mua: quán mới chỉ sáng ít bóng, mua thêm thì thêm đèn (bấm đèn mở bảng mua)
  if (d.lamps != null && d.lampMax && swingers.length > 1) {
    const keep = Math.max(1, Math.min(swingers.length, Math.round((swingers.length * d.lamps) / d.lampMax)));
    // Giữ đều dọc dãy: bỏ bớt đèn xen kẽ thay vì bỏ hết một đầu
    const idx = new Set(Array.from({ length: keep }, (_, k) => Math.round(((k + 0.5) * swingers.length) / keep - 0.5)));
    for (let i = swingers.length - 1; i >= 0; i--) {
      if (idx.has(i)) continue;
      swingers[i].visible = false;
      swingers.splice(i, 1);
    }
  }
  for (const s of swingers) s.userData.pick = { type: 'lamp', id: 'ceiling' };
  const beams = d.japan || d.korea ? [] : swingers.map((s) => lightBeam(r, s));
  // Đèn lồng / neon: sáng dần khi trời tối
  for (const g of swingers) g.traverse((o) => o instanceof THREE.Mesh && o.material instanceof THREE.MeshToonMaterial && o.material.userData.glowBase != null && glows.push(o.material));
  const phases = swingers.map((_, i) => i * 1.7);
  return (env, dt) => {
    for (const m of glows) m.emissiveIntensity = (m.userData.glowBase as number) + (m.userData.night ? Math.max(env.dim * 0.6, env.night * 3) : env.dim * 0.9);
    for (const l of nightLights) l.intensity = env.night * (d.japan || d.korea ? 20 : 8);
    const beam = Math.max(0, env.night - 0.15) / 0.85;
    for (const b of beams) {
      b.cone.opacity = beam * 0.22;
      b.pool.opacity = beam * 0.3;
      b.cone.visible = b.pool.visible = beam > 0.01;
    }
    for (const s of spinners) s.rotation.y += dt * 5;
    for (const w of wavers) w.rotation.z = -0.4 + Math.sin(env.t * 4) * 0.45;
    swingers.forEach((s, i) => (s.rotation.z = Math.sin(env.t * 1.3 + phases[i]) * 0.05));
  };
}

/** Kiểu ghế: ghế tựa (Nhật), ghế đẩu tròn inox (Hàn), ghế nhựa thấp (Việt). */
export type SeatStyle = 'chair' | 'stool' | 'plastic';
export function seatStyle(cuisine: CuisineId): SeatStyle {
  return cuisine === 'kr' ? 'stool' : cuisine === 'vn' || cuisine === 'oc' ? 'plastic' : 'chair';
}

/**
 * Đồ trên bàn (bàn thường, không phải quầy): Nhật - hộp giấy, khay lọ nước tương, đĩa chấm (buildJpSet); Hàn - kệ menu, hộp giấy, ống đũa muỗng, chai soju sát mép (vỉ nướng nằm trong bàn: buildGrillTable); Ốc - đĩa ống đũa inox + chai lọ (buildChopstickSet); Việt - khay đa năng gỗ (buildCaddy: hộp giấy, ống đũa thìa, hũ sứ, tương ớt, nước tương, tăm). Gốc toạ độ ở tâm bàn, mặt bàn ở `top`.
 */
export function tableExtras(cuisine: CuisineId, g: THREE.Object3D, top: number, w: number, d: number, seed = 1, seats: { x: number; z: number }[] = []): void {
  if (cuisine === 'oc') {
    // Đĩa thiếc: ống inox cắm đũa, chai nước tương, chai nước mắm, cốc tăm - sát mép bàn đôi, giữa bàn bốn
    placeCaddy(g, top, w, d, seats, seed, buildChopstickSet, 0.15, 1);
  } else if (cuisine === 'kr') {
    // Vỉ nướng nằm trong bàn (buildGrillTable); kệ menu, hộp giấy, ống đũa muỗng, soju luôn sát một mép trống
    placeCaddy(g, top, w, d, seats, seed, buildKrSet, 0.1, 1.2, true);
  } else if (cuisine === 'jp') {
    // Hộp giấy, khay lọ nước tương + shichimi, chồng đĩa chấm - sát mép bàn đôi, giữa bàn bốn
    placeCaddy(g, top, w, d, seats, seed, buildJpSet, 0.13, 1.3);
  } else {
    placeCaddy(g, top, w, d, seats, seed);
  }
}

/** Đồ trên quầy dài: Nhật - tủ kính sushi; Hàn - khay kimchi; Việt - rổ rau thơm. Quầy chạy dọc x, sâu d. */
export function counterExtras(cuisine: CuisineId, g: THREE.Object3D, top: number, w: number, d: number): void {
  if (cuisine === 'oc') {
    // Bàn dài nhựa: rổ rau thơm, chai tương ớt, chén muối tiêu chanh
    for (const x of [-w * 0.3, w * 0.3]) {
      mesh(g, G.cyl(0.15, 0.11, 0.07, 12), 0x3f8fd2, { p: [x, top + 0.04, -d / 2 + 0.1] });
      mesh(g, G.ico(0.09, 0), 0x5fae57, { p: [x, top + 0.1, -d / 2 + 0.1], s: [1.3, 0.6, 1.3] });
      mesh(g, G.cyl(0.035, 0.04, 0.14, 8), 0xd9433a, { p: [x + 0.3, top + 0.07, -d / 2 + 0.1] });
    }
  } else if (cuisine === 'jp') {
    const z = -d / 2 + 0.05;
    mesh(g, G.box(w * 0.8, 0.24, 0.26), toon(0xdff3ff, { transparent: true, opacity: 0.4 }), { p: [0, top + 0.12, z], cast: false });
    for (let i = 0; i < 8; i++) mesh(g, G.box(0.14, 0.04, 0.08), i % 2 ? 0xf28c5a : 0xf6f1e4, { p: [-w * 0.35 + i * (w * 0.7 / 7), top + 0.03, z], cast: false });
  } else if (cuisine === 'kr') {
    for (const x of [-w * 0.3, w * 0.3]) {
      mesh(g, G.cyl(0.12, 0.1, 0.05, 12), 0xf3f0e8, { p: [x, top + 0.025, -d / 2 + 0.08] });
      mesh(g, G.sphere(0.07, 8, 6), 0xd9433a, { p: [x, top + 0.06, -d / 2 + 0.08], s: [1, 0.5, 1] });
    }
  } else {
    for (const x of [-w * 0.3, w * 0.3]) {
      mesh(g, G.cyl(0.16, 0.12, 0.08, 12), 0xc9a066, { p: [x, top + 0.04, -d / 2 + 0.08] });
      mesh(g, G.ico(0.1, 0), 0x5fae57, { p: [x, top + 0.1, -d / 2 + 0.08], s: [1.3, 0.6, 1.3] });
    }
  }
}

/** Dựng một ghế theo kiểu quán vào `chair` (gốc ở tâm mặt đất của ghế, nhìn về +z). */
export function buildSeat(style: SeatStyle, chair: THREE.Object3D, mats: { seat: THREE.Material; back: THREE.Material; base: THREE.Material }): void {
  if (style === 'stool') {
    mesh(chair, G.cyl(0.2, 0.2, 0.06, 16), mats.seat, { p: [0, 0.46, 0] });
    mesh(chair, G.cyl(0.04, 0.04, 0.4, 8), mats.base, { p: [0, 0.23, 0] });
    mesh(chair, G.cyl(0.18, 0.2, 0.03, 14), mats.base, { p: [0, 0.015, 0] });
  } else if (style === 'plastic') {
    mesh(chair, G.box(0.42, 0.05, 0.42), mats.seat, { p: [0, 0.44, 0] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(chair, G.box(0.06, 0.44, 0.06), mats.seat, { p: [sx * 0.17, 0.22, sz * 0.17], r: [sz * 0.08, 0, -sx * 0.08] });
    mesh(chair, G.box(0.34, 0.04, 0.34), mats.seat, { p: [0, 0.14, 0] }); // thanh giằng
  } else {
    mesh(chair, G.box(0.48, 0.07, 0.46), mats.base, { p: [0, 0.44, 0] });
    mesh(chair, G.box(0.42, 0.06, 0.4), mats.seat, { p: [0, 0.5, 0.01] }); // nệm zabuton
    mesh(chair, G.box(0.48, 0.5, 0.06), mats.back, { p: [0, 0.75, -0.21] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(chair, G.cyl(0.035, 0.035, 0.44, 6), mats.base, { p: [sx * 0.19, 0.22, sz * 0.18] });
  }
}

// ---------- Mặt tiền quán (màn hình mở đầu) ----------

/** Người đứng trước quán vẫy chào (chủ quán), để màn chọn có sức sống. Trả về group để animatePerson. */
export function shopkeeper(cuisine: CuisineId): THREE.Group {
  const look = cuisine === 'jp' ? { shirt: 0x2f3f75, hair: 0x1f1a17, skin: 0xffd9b8 } : cuisine === 'kr' ? { shirt: 0xff7ab8, hair: 0x3a2a1e, skin: 0xffe1c7 } : cuisine === 'oc' ? { shirt: 0x3fb6a8, hair: 0x3a2a1e, skin: 0xf2c49b } : { shirt: 0xf2b23e, hair: 0x1f1a17, skin: 0xf2c49b };
  return makePerson(look, cuisine === 'vn' ? 'straw' : 'none');
}

/**
 * Mặt tiền quán, gốc ở giữa mép trước nền nhà, nhìn về +z. Rộng ~6 m, sâu ~4 m.
 * Trả về group + danh sách vật liệu phát sáng (để màn mở đầu cho sáng nhấp nháy nhẹ).
 */
/**
 * Xe ốc dạo ở màn mở đầu: xe inox mặt đỏ "ỐC · SÒ · HÀU", tủ kính bày ốc / hàu / tôm, bếp nướng than hồng đứng bên phải
 * (gốc ở tâm xe, bếp lệch +2.3).
 */
export function makeOcCart(): { g: THREE.Group; glows: THREE.MeshToonMaterial[] } {
  const g = group(null);
  const glows: THREE.MeshToonMaterial[] = [];
  const cart = group(g);
  mesh(cart, G.box(1.9, 0.75, 0.85), 0xc8d0d5, { p: [0, 0.62, 0] });
  for (const sx of [-1, 1]) mesh(cart, G.cyl(0.22, 0.22, 0.08, 14), 0x2a2d35, { p: [sx * 0.65, 0.22, 0.45], r: [Math.PI / 2, 0, 0] });
  const panel = group(cart, { p: [0, 0.62, 0.44] });
  mesh(panel, G.box(1.6, 0.48, 0.02), 0xd9433a);
  const w = signText('ỐC · SÒ · HÀU', '#ffe7a3', 1.5, 0.38);
  w.position.z = 0.02;
  panel.add(w);
  mesh(cart, G.box(1.8, 0.42, 0.65), toon(0xdff3ff, { transparent: true, opacity: 0.35 }), { p: [0, 1.24, -0.05], cast: false });
  for (const [i, icon] of ['🐚', '🦪', '🦐'].entries()) {
    const sp = emojiSprite(icon, 0.3);
    sp.position.set(-0.55 + i * 0.55, 1.2, -0.05);
    cart.add(sp);
  }
  // Bếp nướng có than hồng
  const grill = group(g, { p: [2.3, 0, 0] });
  mesh(grill, G.box(1.2, 0.3, 0.6), 0x3b3f46, { p: [0, 0.85, 0] });
  for (const sx of [-1, 1]) mesh(grill, G.box(0.06, 0.72, 0.5), 0x3b3f46, { p: [sx * 0.5, 0.36, 0] });
  const coal = glowMat(0xff7a2a, 1.2);
  glows.push(coal);
  mesh(grill, G.box(1.1, 0.05, 0.5), coal, { p: [0, 1.02, 0], cast: false });
  const oyster = emojiSprite('🦪', 0.3);
  oyster.position.set(0, 1.2, 0);
  grill.add(oyster);
  return { g, glows };
}

/**
 * `street`: dựng sạp lề đường kiểu quán ốc (dù sọc, bảng chân đứng, bàn nhựa, dây đèn) nhưng bỏ xe đẩy có sẵn - màn mở đầu
 * đặt mô hình xe của dòng quán đang chọn vào chỗ trống dưới dù.
 */
export function makeShopfront(cuisine: CuisineId, opts: { street?: { sign: string } } = {}): { g: THREE.Group; glows: THREE.MeshToonMaterial[]; street?: { oc: THREE.Group; curb: THREE.Group; table: THREE.Group } } {
  const g = group(null);
  const glows: THREE.MeshToonMaterial[] = [];
  const W = 6;
  const D = 4;
  const H = 3.2;
  mesh(g, G.box(W + 1, 0.2, D + 1.6), 0xcfc6b5, { p: [0, 0.1, -D / 2 + 0.6] }); // nền / vỉa hè

  const street = opts.street;
  if (cuisine === 'oc' || street) {
    // Quán ốc vỉa hè: sạp dù sọc đỏ trắng che xe đẩy + bếp nướng, bảng chân đứng, bàn nhựa xanh ghế đỏ có ô, dây đèn vàng
    mesh(g, G.box(W + 1, 0.04, D + 1.6), 0xaeaca6, { p: [0, 0.22, -D / 2 + 0.6], cast: false }); // nền bê tông
    // Mái dù sọc + bảng + dây đèn gom vào `oc`: xe hủ tiếu / xe bánh mì (kiểu `street`) không dùng, thay bằng cột điện `curb`
    const oc = group(g);
    const curb = group(g);
    for (const x of [-2.6, 2.6]) for (const z of [-3.2, -0.4]) mesh(oc, G.cyl(0.05, 0.05, 3.3, 8), 0x8a8f99, { p: [x, 0.2 + 1.65, z] });
    for (let i = 0; i < 10; i++) mesh(oc, G.box(0.6, 0.06, 3.6), i % 2 ? 0xfaf3e6 : 0xe2473c, { p: [-2.7 + (i + 0.5) * 0.54, 3.55, -1.8], r: [-0.08, 0, 0] });
    // Xe đẩy tủ kính + bếp nướng
    if (!street) {
      const oc = makeOcCart();
      oc.g.position.set(-0.9, 0.2, -1.9);
      g.add(oc.g);
      glows.push(...oc.glows);
    }
    // Bảng chân đứng bên trái xe
    const board = group(oc, { p: [-2.9, 0.2, 0.5], r: [0, 0.25, 0] });
    for (const sx of [-1, 1]) mesh(board, G.box(0.06, 1.5, 0.06), 0x6b4a2f, { p: [sx * 0.6, 0.75, 0] });
    mesh(board, G.box(1.4, 0.85, 0.05), 0x2f3a33, { p: [0, 1.1, 0.05] });
    const t = signText(street?.sign ?? 'QUÁN ỐC', '#ffe7a3', 1.25, 0.5);
    t.position.set(0, 1.12, 0.09);
    board.add(t);
    // Bàn nhựa xanh + ghế đỏ + ô
    const table = group(g, { p: [1.6, 0.2, 1.3] }); // xe hủ tiếu / bánh mì: bàn + dù lùi ra sau xe (title.ts đổi z)
    mesh(table, G.box(0.8, 0.05, 0.6), 0x3f8fd2, { p: [0, 0.48, 0] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(table, G.box(0.05, 0.46, 0.05), 0x2f6fb0, { p: [sx * 0.35, 0.23, sz * 0.25] });
    mesh(table, G.cyl(0.02, 0.02, 2.2, 6), 0xdfe5ea, { p: [0, 1.4, 0] });
    mesh(table, G.cone(1.0, 0.4, 12), 0x3f7fd2, { p: [0, 2.5, 0] });
    for (const [sx, sz] of [[-0.7, 0], [0.7, 0], [0, 0.6]]) {
      const stool = group(table, { p: [sx, 0, sz] });
      buildSeat('plastic', stool, { seat: toon(0xd93a32), back: toon(0xd93a32), base: toon(0xd93a32) });
      stool.scale.setScalar(0.7);
    }
    // Dây đèn vàng từ cột sạp ra cột đèn trước
    const bulb = glowMat(0xffd27a, 0.6);
    glows.push(bulb);
    mesh(oc, G.cyl(0.04, 0.05, 3.2, 8), 0x5a5f66, { p: [3.1, 1.8, 1.8] });
    stringLights(oc, [-2.6, 3.4, -0.4], [3.1, 3.3, 1.8], bulb, 0.4);
    // Cột điện bê tông bên trái xe (xe hủ tiếu / xe bánh mì): thân sọc, tủ điện, 2 xà ngang + sứ
    const pole = group(curb, { p: [-2.7, 0.2, 0.2] });
    mesh(pole, G.cyl(0.11, 0.18, 4.6, 12), 0xc9c6bf, { p: [0, 2.3, 0] });
    for (let k = 0; k < 4; k++) mesh(pole, G.cyl(0.175 - k * 0.012, 0.18 - k * 0.012, 0.3, 12), k % 2 ? 0xf3efe6 : 0xd9342b, { p: [0, 0.5 + k * 0.3, 0], cast: false });
    mesh(pole, G.box(0.4, 0.5, 0.24), 0x9aa1a8, { p: [0, 3.0, 0.22] });
    for (const y of [4.2, 3.7]) {
      mesh(pole, G.box(1.5, 0.1, 0.1), 0x8a8f99, { p: [0, y, 0] });
      for (const x of [-0.6, -0.3, 0.3, 0.6]) mesh(pole, G.cyl(0.035, 0.045, 0.12, 8), 0xf3efe6, { p: [x, y + 0.1, 0], cast: false });
    }
    return { g, glows, street: street ? { oc, curb, table } : undefined };
  } else if (cuisine === 'jp') {
    // Nhà gỗ tối, mái ngói xám hai lớp, cửa lùa shoji, rèm noren, đèn lồng đỏ, biển gỗ
    mesh(g, G.box(W, H, D), 0x5a3a26, { p: [0, 0.2 + H / 2, -D / 2] });
    for (const x of [-W / 2 + 0.1, W / 2 - 0.1, -1.2, 1.2]) mesh(g, G.box(0.18, H, 0.12), 0x3b2a1e, { p: [x, 0.2 + H / 2, 0.04] });
    const shoji = group(g, { p: [0, 0.2, 0.06] });
    mesh(shoji, G.box(2.2, 2.2, 0.06), 0xf6f1e4, { p: [0, 1.1, 0] });
    for (const x of [-0.75, -0.25, 0.25, 0.75]) mesh(shoji, G.box(0.04, 2.2, 0.08), 0x3b2a1e, { p: [x, 1.1, 0] });
    for (const y of [0.5, 1.0, 1.5, 2.0]) mesh(shoji, G.box(2.2, 0.04, 0.08), 0x3b2a1e, { p: [0, y, 0] });
    noren(g, 0, 2.65, 0.35, 2.3, 3);
    for (const x of [-2.1, 2.1]) {
      const lantern = chochin(g, x, 1.9, 0.4, 1.4);
      lantern.traverse((o) => o instanceof THREE.Mesh && o.material instanceof THREE.MeshToonMaterial && o.material.userData.glowBase != null && glows.push(o.material));
    }
    // Mái hai lớp + diềm cong
    mesh(g, G.prism(), 0x4f5868, { p: [0, 0.2 + H, -D / 2], r: [0, Math.PI / 2, 0], s: [D + 1.2, 1.2, W + 1.2] });
    mesh(g, G.box(W + 1.4, 0.12, 0.5), 0x3b4250, { p: [0, 0.2 + H, 0.55] });
    mesh(g, G.box(W + 0.6, 0.1, 0.6), 0x3b4250, { p: [0, 0.2 + H - 0.75, 0.45] }); // mái hiên trên cửa
    const board = group(g, { p: [0, 0.2 + H + 0.35, 0.35] });
    mesh(board, G.box(1.8, 0.55, 0.08), 0x6b4a2f);
    const t = signText('寿司 · 和食', '#f6f1e4', 1.7, 0.5);
    t.position.set(0, 0, 0.05);
    board.add(t);
    bonsai(g, -2.6, 0.6, 0.9);
  } else if (cuisine === 'kr') {
    // Nhà hiện đại: tường kem viền cam, kính lớn, mái che sọc, biển neon hồng, bàn nhựa ngoài vỉa hè
    mesh(g, G.box(W, H + 0.6, D), 0xf6efe4, { p: [0, 0.2 + (H + 0.6) / 2, -D / 2] });
    mesh(g, G.box(W + 0.1, 0.3, D + 0.1), 0xf28c3c, { p: [0, 0.2 + H + 0.75, -D / 2] }); // diềm mái bằng
    const glass = toon(0xbfe6ff, { transparent: true, opacity: 0.55 });
    mesh(g, G.box(3.4, 1.9, 0.06), glass, { p: [-0.9, 1.35, 0.04], cast: false });
    mesh(g, G.box(1.1, 2.2, 0.06), 0x2a2d35, { p: [2.0, 1.3, 0.04] }); // cửa
    mesh(g, G.box(3.5, 0.08, 0.1), 0x2a2d35, { p: [-0.9, 2.32, 0.06] });
    // Mái che sọc đỏ trắng
    for (let i = 0; i < 10; i++) mesh(g, G.box(W / 10, 0.06, 1.1), i % 2 ? 0xffffff : 0xe2473c, { p: [-W / 2 + (i + 0.5) * (W / 10), 2.75, 0.5], r: [0.35, 0, 0] });
    const neon = glowMat(0xff5fa2, 1.2);
    glows.push(neon);
    const frame = group(g, { p: [0, 3.45, 0.12] });
    mesh(frame, G.box(3, 0.7, 0.08), 0x2a2d35);
    mesh(frame, G.box(2.8, 0.05, 0.04), neon, { p: [0, -0.28, 0.06], cast: false });
    mesh(frame, G.box(2.8, 0.05, 0.04), neon, { p: [0, 0.28, 0.06], cast: false });
    const t = signText('치킨 · 분식', '#ff9fd0', 2.8, 0.6, true);
    t.position.set(0, 0, 0.05);
    frame.add(t);
    // Bàn nhựa cam + ghế đẩu + chai soju
    const table = group(g, { p: [1.2, 0.2, 1.3] });
    mesh(table, G.cyl(0.45, 0.45, 0.05, 16), 0xf28c3c, { p: [0, 0.62, 0] });
    mesh(table, G.cyl(0.05, 0.08, 0.6, 8), 0x8a8f99, { p: [0, 0.3, 0] });
    for (const bx of [-0.12, 0.1]) mesh(table, G.cyl(0.04, 0.05, 0.24, 8), 0x5fd08a, { p: [bx, 0.76, 0.05] });
    for (const sx of [-0.75, 0.75]) {
      const stool = group(table, { p: [sx, 0, 0] });
      mesh(stool, G.cyl(0.18, 0.18, 0.05, 14), 0xf28c3c, { p: [0, 0.42, 0] });
      mesh(stool, G.cyl(0.04, 0.04, 0.4, 8), 0x8a8f99, { p: [0, 0.2, 0] });
    }
  } else {
    // Nhà Hội An: tường vàng, mái ngói đỏ, cửa chớp xanh, dây đèn lồng, ghế nhựa đỏ, bàn inox thấp, giàn hoa giấy
    mesh(g, G.box(W, H, D), 0xf5cf5b, { p: [0, 0.2 + H / 2, -D / 2] });
    mesh(g, G.box(W + 0.04, 0.4, D + 0.04), 0xe9bb48, { p: [0, 0.4, -D / 2] }); // chân tường
    for (const x of [-2.1, 2.1]) {
      mesh(g, G.box(1.1, 1.4, 0.06), 0x2f6f5a, { p: [x, 1.7, 0.04] });
      for (const y of [1.3, 1.55, 1.8, 2.05]) mesh(g, G.box(1.1, 0.04, 0.09), 0x255a48, { p: [x, y, 0.06] });
    }
    mesh(g, G.box(1.6, 2.3, 0.06), 0x7a4a2f, { p: [0, 1.35, 0.04] }); // cửa gỗ
    mesh(g, G.prism(), 0xc0573a, { p: [0, 0.2 + H, -D / 2], r: [0, Math.PI / 2, 0], s: [D + 1.4, 1.4, W + 1] });
    for (let i = 0; i < 12; i++) mesh(g, G.box(0.06, 0.06, D + 1.4), 0x9a3f2a, { p: [-W / 2 - 0.4 + i * ((W + 0.8) / 11), 0.2 + H + 0.03, -D / 2], cast: false });
    const board = group(g, { p: [0, 3.0, 0.15] });
    mesh(board, G.box(2.6, 0.55, 0.08), 0xc8302a);
    const t = signText('QUÁN VIỆT', '#ffd23e', 2.5, 0.5);
    t.position.set(0, 0, 0.05);
    board.add(t);
    const colors = [0xd9433a, 0xf2b23e, 0x9a4fc4, 0x3f9f6a, 0xe2703a, 0xd9433a, 0xf2b23e];
    colors.forEach((c, i) => {
      const lantern = hoiAnLantern(g, -2.7 + i * 0.9, 3.55 - Math.sin((i / 6) * Math.PI) * 0.25, 0.75, c, 0.75);
      lantern.traverse((o) => o instanceof THREE.Mesh && o.material instanceof THREE.MeshToonMaterial && o.material.userData.glowBase != null && glows.push(o.material));
    });
    const table = group(g, { p: [-1.4, 0.2, 1.3] });
    mesh(table, G.box(0.9, 0.04, 0.6), 0xcfd6dc, { p: [0, 0.5, 0] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(table, G.cyl(0.02, 0.02, 0.5, 6), 0x9aa6b2, { p: [sx * 0.4, 0.25, sz * 0.25] });
    mesh(table, G.cyl(0.08, 0.06, 0.06, 12), 0xffffff, { p: [0, 0.55, 0] });
    for (const [sx, sz] of [[-0.75, 0], [0.75, 0], [0, 0.6]]) {
      const stool = group(table, { p: [sx, 0, sz] });
      buildSeat('plastic', stool, { seat: toon(0xd93a32), back: toon(0xd93a32), base: toon(0xd93a32) });
      stool.scale.setScalar(0.8);
    }
    for (const [x, z] of [[2.9, -0.2]]) {
      mesh(g, G.cyl(0.3, 0.25, 0.4), 0xc8623e, { p: [x, 0.4, z] });
      makeBush(g, { p: [x, 0.6, z], s: 1.1 }, 0xe0559a);
    }
  }
  return { g, glows };
}

// ---------- Luồng sáng đèn treo (ban đêm) ----------

let beamTex: THREE.Texture | null = null;
let poolTex: THREE.Texture | null = null;

/** Dải sáng dọc: sáng ở đỉnh (sát đèn), nhạt dần xuống sàn. */
function beamTexture(): THREE.Texture {
  if (beamTex) return beamTex;
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 128;
  const g = c.getContext('2d')!;
  const gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 4, 128);
  beamTex = new THREE.CanvasTexture(c);
  return beamTex;
}

/** Vũng sáng tròn mờ viền dưới sàn. */
function poolTexture(): THREE.Texture {
  if (poolTex) return poolTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.5, 'rgba(255,255,255,0.45)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  poolTex = new THREE.CanvasTexture(c);
  return poolTex;
}

/**
 * Luồng sáng của một đèn treo: chóp nón trong suốt cộng màu (AdditiveBlending) từ dưới đèn loe xuống sàn, sáng gần đèn
 * mờ dần về sàn, kèm vũng sáng tròn trên sàn. Chóp gắn theo đèn (đung đưa cùng đèn), vũng sáng nằm yên trên sàn.
 */
function lightBeam(root: THREE.Object3D, lamp: THREE.Object3D): { cone: THREE.MeshBasicMaterial; pool: THREE.MeshBasicMaterial } {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(lamp);
  const size = box.getSize(new THREE.Vector3());
  const bottom = new THREE.Vector3((box.min.x + box.max.x) / 2, box.min.y + Math.min(0.25, size.y * 0.3), (box.min.z + box.max.z) / 2);
  const rTop = Math.max(0.15, Math.min(size.x, size.z) * 0.42);
  const h = Math.max(0.5, bottom.y - 0.02);
  const rBottom = rTop + h * 0.32;
  const warm = 0xffc070;
  const cone = new THREE.MeshBasicMaterial({ color: warm, map: beamTexture(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const local = lamp.worldToLocal(bottom.clone());
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, 24, 1, true), cone);
  m.position.set(local.x, local.y - h / 2, local.z);
  m.renderOrder = 5;
  m.userData.keep = true;
  lamp.add(m);
  const pool = new THREE.MeshBasicMaterial({ color: warm, map: poolTexture(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(rBottom * 2.6, rBottom * 2.6), pool);
  const floor = root.worldToLocal(new THREE.Vector3(bottom.x, 0.03, bottom.z));
  p.position.copy(floor);
  p.rotation.x = -Math.PI / 2;
  p.renderOrder = 4;
  p.userData.keep = true;
  root.add(p);
  return { cone, pool };
}

