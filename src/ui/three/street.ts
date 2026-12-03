import * as THREE from 'three';
import { terrazzoSidewalk } from './floortex';
import { signText } from './cuisine';
import type { Env, RainShelter } from './stage';
import { makeCharcoalGrill, makeSnailTable } from './snailstall';
import { plasticStool } from './streetcarts';
import { buildPlasticChair, buildPlasticTable } from './furniture';
import { G, group, mesh, toon } from './toon';
import { clam, halfShell, snailShell } from './ingredients';
import { CURB_CART, type StreetCartKind } from '../../data';

/**
 * QUÁN ỐC VỈA HÈ (CuisineId 'oc'): quán không có tường, WC, kho - thay cho phòng (buildRoom) và gian bếp (buildKitchen)
 * của RestaurantArea. Mặt bằng sim giữ nguyên (bàn, quầy ra món, chỗ bồi bàn đứng), chỉ khác hình:
 *  - nền bê tông lát ô (màu theo "Sàn nhà": bê tông → gạch lề đường đỏ → gạch hoa), bó vỉa, phố phía sau, đường phía trước;
 *  - sạp dù lớn che khu bếp (màu sọc theo "Sơn tường"), mái cao để nhìn rõ bên trong;
 *  - bàn bày rổ ốc + bếp ga chảo xào (bếp trưởng; bếp lên hạng thì bàn dài ra, thêm chỗ cho đầu bếp thứ 3), bếp nướng than
 *    có lưỡi lửa + tàn lửa (bếp phó), bàn sơ chế cho đầu bếp thứ 4 - hình ở snailstall.ts;
 *  - bảng tên chân đứng bên trái bàn ốc (RestaurantArea.updateNameSign).
 *  - mưa thì mái sạp kéo dài ra che hết sân (bạt hơi trong).
 * Dây đèn vàng ở cuisine.ts (decorateInterior).
 */

export interface StreetDims {
  halfW: number;
  backZ: number;
  frontZ: number;
  kitchenZ: number;
}

export interface StreetMats {
  floorA: THREE.Material;
  floorB: THREE.Material;
  wall: THREE.Material;
  trim: THREE.Material;
}

/** Bàn ốc nối dài thêm bấy nhiêu mét về bên trái khi bếp lên hạng (không lấn ra mép sạp). */
function tableExt(d: StreetDims): number {
  return Math.max(0.8, Math.min(1.6, -2.2 - 1.2 + d.halfW - 1.6));
}

/** Cột điện cạnh xe hủ tiếu (so với tâm xe) - đỉnh cột nối dây sang cột ngoài đường (Curbside `feed`). */
export const HUTIEU_POLE = { dx: -1.95, dz: -0.15, h: 8.2 };

/** Tên quán in trên thân xe hủ tiếu (thay bảng tên chân đứng): dòng trên mặt trước xe, so với tâm xe. */
export const HUTIEU_NAME = { y: 0.72, z: 0.412, w: 2.0, h: 0.22 };

/**
 * Góc chất đồ sau xe đẩy (deco, tâm tại x, z): chồng bàn nhựa xanh + 2 chồng ghế nhựa đỏ cỡ y bàn ghế khách ngồi
 * (bàn 1.27 m, mặt cao 0.8 m), thau nhựa đỏ ngâm chén
 * + 3 chồng tô chén chưa rửa (vết nước lèo, đũa gác lên) bên cạnh.
 */
export function streetClutter(r: THREE.Object3D, x: number, z: number): void {
  const g = group(r, { p: [x, 0, z], r: [0, 0.08, 0] });
  // Chồng 5 bàn nhựa xanh lồng vào nhau (cỡ bàn đôi của khách)
  const tMats = { top: toon(0x3f7fd9), base: toon(0x2f5fa9) };
  for (let k = 0; k < 5; k++) {
    const t = group(g, { p: [-0.55 + (k % 2) * 0.02, k * 0.1, -0.1], r: [0, (k % 3) * 0.03 - 0.03, 0] });
    buildPlasticTable(t, 1.27, 1.27, 0.8, tMats, 11 + k);
  }
  // 2 chồng ghế nhựa đỏ có tựa (ghế khách ngồi), mỗi cái cao hơn cái dưới 0.1
  const chairMat = toon(0xd9342b);
  const chairs = (cx: number, cz: number, n: number, ry: number) => {
    for (let k = 0; k < n; k++) buildPlasticChair(group(g, { p: [cx, k * 0.1, cz], r: [0, ry + (k % 2) * 0.04, 0] }), chairMat, 20 + k);
  };
  chairs(0.42, -0.35, 8, 0.15);
  chairs(0.95, -0.3, 6, -0.2);
  // Thau nhựa đỏ ngâm chén (nước đục)
  const basin = group(g, { p: [0.62, 0, 0.4] });
  mesh(basin, G.cyl(0.3, 0.24, 0.22, 16), 0xd9342b, { p: [0, 0.11, 0] });
  mesh(basin, G.torus(0.3, 0.02, 5, 18), 0xb52a22, { p: [0, 0.22, 0], r: [Math.PI / 2, 0, 0], cast: false });
  mesh(basin, G.cyl(0.27, 0.27, 0.01, 16), toon(0xc9b98f, { transparent: true, opacity: 0.85 }), { p: [0, 0.18, 0], cast: false });
  for (const [bx, bz, ry] of [[-0.08, 0.05, 0.4], [0.1, -0.06, -0.3]]) mesh(basin, G.cyl(0.11, 0.06, 0.07, 12), 0xf3efe6, { p: [bx, 0.19, bz], r: [ry, 0, 0.2], cast: false }); // tô nổi lềnh bềnh
  // 3 chồng tô chén chưa rửa
  const bowlStack = (bx: number, bz: number, n: number, rTop: number, seed: number) => {
    const b = group(g, { p: [bx, 0, bz] });
    for (let k = 0; k < n; k++) {
      mesh(b, G.cyl(rTop, rTop * 0.5, rTop * 0.55, 12), k % 2 ? 0xf3efe6 : 0xece4d2, { p: [(k % 2) * 0.01, 0.03 + k * 0.04, 0], cast: k === 0 });
      mesh(b, G.torus(rTop - 0.005, 0.006, 4, 14), 0x3f8fb5, { p: [(k % 2) * 0.01, 0.03 + k * 0.04 + rTop * 0.27, 0], r: [Math.PI / 2, 0, 0], cast: false }); // viền xanh
    }
    const top = 0.03 + (n - 1) * 0.04 + rTop * 0.2;
    mesh(b, G.cyl(rTop * 0.8, rTop * 0.8, 0.01, 12), 0xb8793a, { p: [0, top, 0], cast: false }); // nước lèo còn sót
    for (let k = 0; k < 3; k++) mesh(b, G.sphere(0.012, 4, 3), k ? 0x6c8f3a : 0xe8d6a8, { p: [Math.cos(seed + k * 2) * rTop * 0.5, top + 0.008, Math.sin(seed + k * 2) * rTop * 0.5], cast: false }); // hành, sợi hủ tiếu
    return top;
  };
  const t1 = bowlStack(1.1, 0.15, 6, 0.12, 1);
  bowlStack(1.1, 0.48, 4, 0.12, 2);
  bowlStack(0.2, 0.6, 5, 0.085, 3); // chồng chén nhỏ
  for (const dz of [-0.02, 0.02]) mesh(g, G.cyl(0.006, 0.006, 0.3, 4), 0xb08955, { p: [1.1, t1 + 0.02, 0.15 + dz], r: [0, 0.5, Math.PI / 2], cast: false }); // đôi đũa gác lên
}

/** Cột đèn đường thép tại (x, z): cần vươn sang phải 1.85 m, chụp đèn soi xuống (ban đêm sáng - đèn + chụp do nơi gọi chỉnh). */
function streetLampPost(r: THREE.Object3D, x: number, z: number): { light: THREE.PointLight; glow: THREE.MeshToonMaterial } {
  const lamp = group(r, { p: [x, 0, z] });
  mesh(lamp, G.cyl(0.07, 0.1, 4.6, 10), 0x5f6b75, { p: [0, 2.3, 0] });
  mesh(lamp, G.cyl(0.14, 0.16, 0.35, 10), 0x4a545c, { p: [0, 0.17, 0] });
  const arm = group(lamp, { p: [0, 4.6, 0] });
  mesh(arm, G.cyl(0.04, 0.04, 1.9, 8), 0x5f6b75, { p: [0.9, 0.18, 0], r: [0, 0, Math.PI / 2 - 0.18] });
  mesh(arm, G.torus(0.22, 0.035, 6, 12, Math.PI / 2), 0x5f6b75, { p: [0.22, 0, 0], r: [0, 0, Math.PI / 2], cast: false });
  const glow = toon(0xffe3a0, { emissive: 0xffc861, emissiveIntensity: 0.1 });
  mesh(arm, G.box(0.6, 0.12, 0.3), 0x4a545c, { p: [1.85, 0.3, 0] });
  mesh(arm, G.box(0.5, 0.04, 0.24), glow, { p: [1.85, 0.23, 0], cast: false });
  const light = new THREE.PointLight(0xffd08a, 0, 9, 1.3);
  light.position.set(1.85, 0.0, 0);
  arm.add(light);
  return { light, glow };
}

/** Vị trí khu bếp vỉa hè (mét, toạ độ cảnh quán). */
export function streetSpots(d: StreetDims, cart: StreetCartKind | null = null) {
  // Xe hủ tiếu / xe bánh mì: xe sát vỉa hè, 2 đầu bếp đứng sau xe (quầy line sau lưng - layout.ts), bảng tên góc trước trái
  const curbX = cart ? CURB_CART.x[cart] : undefined;
  if (curbX != null) {
    const z = d.frontZ - CURB_CART.back;
    const cz = z - CURB_CART.chef;
    return {
      cart: { x: curbX, z },
      grill: { x: curbX + 2.5, z },
      chefs: [
        { x: curbX - 0.75, z: cz },
        { x: curbX + 0.75, z: cz },
        { x: curbX + 2.6, z: cz },
        { x: curbX + 3.8, z: cz },
      ],
      sign: (_tier: number) => ({ x: -d.halfW + 0.6, z: d.frontZ - 0.5 }),
    };
  }
  const z = d.kitchenZ - 0.85; // mép trước xe đẩy / bếp nướng
  const shared = cart === 'hutieu' || cart === 'banhmi'; // xe dài 3 m: bếp trưởng + bếp phó đứng chung sau xe
  return {
    cart: { x: -2.2, z },
    grill: { x: 0.55, z },
    /** Chỗ đứng đầu bếp (sau xe / bếp, quay mặt ra khách): bếp trưởng, bếp phó, rồi các đầu bếp thuê thêm. */
    chefs: [
      { x: shared ? -2.95 : -2.2, z: z - 1.0 },
      shared ? { x: -1.45, z: z - 1.0 } : { x: 0.55, z: z - 1.0 },
      { x: -2.2 - 1.2 - tableExt(d) / 2, z: z - 1.0 },
      { x: 2.35, z: z - 1.0 },
    ],
    /** Bảng tên đứng sát đầu trái bàn ốc (bàn dài ra khi bếp lên hạng thì bảng lùi theo). */
    sign: (tier: number) => ({ x: -2.2 - 1.2 - (tier >= 2 ? tableExt(d) : 0) - 1.35, z: d.kitchenZ - 0.35 }),
  };
}

/** Vỉa hè trước quán sâu bấy nhiêu mét (tính từ mép trước quán); lòng đường rộng 7 m, tâm đường ở ROAD_MID. */
export const SIDEWALK = 2.8;
export const ROAD_MID = SIDEWALK + 3.6;

/** Nền, bó vỉa, đường, dãy nhà phố phía sau. */
export function buildStreetGround(r: THREE.Object3D, d: StreetDims, mats: StreetMats, oldWall = false): void {
  const { halfW, backZ, frontZ } = d;
  const depth = frontZ - backZ + 0.6;
  const cz = (frontZ + backZ) / 2;
  mesh(r, G.box(70, 0.2, 60), 0xb9d48a, { p: [0, -0.25, 0], cast: false }); // cỏ xa
  // Vỉa hè rộng hơn khu quán một chút + bó vỉa
  mesh(r, G.box(halfW * 2 + 3, 0.2, depth + 2.4), 0xcfcbc2, { p: [0, -0.1, cz - 0.6], cast: false });
  // Giai đoạn 15: vỉa hè trước quán rộng ra (SIDEWALK m) cho xe shipper đậu, người đi bộ; đường lùi ra xa
  mesh(r, G.box(70, 0.2, SIDEWALK), 0xcfcbc2, { p: [0, -0.1, frontZ + SIDEWALK / 2], cast: false });
  terrazzoSidewalk(r, 70, SIDEWALK - 0.12, frontZ + SIDEWALK / 2 - 0.06); // vỉa hè gạch terrazzo rãnh cong
  mesh(r, G.box(70, 0.22, 0.25), 0xe6e2da, { p: [0, -0.05, frontZ + SIDEWALK], cast: false }); // bó vỉa
  mesh(r, G.box(70, 0.18, 7), 0x5c5f66, { p: [0, -0.14, frontZ + ROAD_MID], cast: false }); // lòng đường
  for (let x = -30; x <= 30; x += 3) mesh(r, G.box(1.4, 0.02, 0.15), 0xf3efe6, { p: [x, -0.04, frontZ + ROAD_MID], cast: false });
  // Khu quán: nền lát ô 1 m, giữa mỗi ô một hoa văn hình thoi (gạch hoa); nền bê tông thì hai màu gần như nhau
  const w = halfW * 2;
  mesh(r, G.box(w, 0.06, depth), mats.floorA, { p: [0, 0.0, cz], receive: true, cast: false });
  const nx = Math.round(w);
  const nz = Math.round(depth);
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      const x = -halfW + (i + 0.5) * (w / nx);
      const z = backZ - 0.3 + (j + 0.5) * (depth / nz);
      mesh(r, G.box(0.5, 0.012, 0.5), mats.floorB, { p: [x, 0.035, z], r: [0, Math.PI / 4, 0], cast: false });
    }
  }
  for (let i = 1; i < nx; i++) mesh(r, G.box(0.025, 0.01, depth), 0x8f8c86, { p: [-halfW + i * (w / nx), 0.034, cz], cast: false });
  for (let j = 1; j < nz; j++) mesh(r, G.box(w, 0.01, 0.025), 0x8f8c86, { p: [0, 0.034, backZ - 0.3 + j * (depth / nz)], cast: false });

  if (oldWall) {
    buildOldWall(r, d);
    return;
  }
  // Dãy nhà phố phía sau (đã đóng cửa cuốn), cao vừa phải để không che bếp
  const fronts = [0xf2d16b, 0xa9d3c9, 0xf0b7a4, 0xd9e2ef];
  const bz = backZ - 2.4;
  for (let i = 0; i < 4; i++) {
    const x = -halfW - 0.5 + i * ((halfW * 2 + 1) / 3);
    const h = 4.4 + (i % 2) * 0.8;
    const house = group(r, { p: [x, 0, bz] });
    mesh(house, G.box(3.5, h, 2), fronts[i], { p: [0, h / 2, -0.6] });
    mesh(house, G.box(2.4, 2.2, 0.06), 0xb9bec4, { p: [0, 1.1, 0.42] }); // cửa cuốn
    for (let k = 0; k < 8; k++) mesh(house, G.box(2.4, 0.03, 0.08), 0x9aa1a8, { p: [0, 0.2 + k * 0.26, 0.44], cast: false });
    mesh(house, G.box(3.6, 0.12, 0.9), 0x7a4a3a, { p: [0, 2.6, 0.3] }); // mái hiên
    mesh(house, G.box(1.4, 0.9, 0.06), 0x9fd0ef, { p: [0, 3.5, 0.42] }); // cửa sổ lầu
    mesh(house, G.box(1.6, 0.08, 0.3), 0x5a5f66, { p: [0, 3.0, 0.5] }); // ban công
  }
}

/**
 * Bức tường cũ sau quán xe đẩy (hẻm Sài Gòn): tường vôi vàng loang ố, chân tường xám rêu, gờ chỉ trắng trên đỉnh, mảng vữa
 * bong lộ gạch, vệt nước chảy; sau tường là tán cây + giàn hoa giấy hồng trùm qua đỉnh tường, lưới B40 trên gờ.
 */
function buildOldWall(r: THREE.Object3D, d: StreetDims): void {
  const z = d.backZ - 0.55;
  const W = d.halfW * 2 + 14;
  const H = 3.0;
  const YEL = 0xf0c24f;
  mesh(r, G.box(W, H, 0.3), YEL, { p: [0, H / 2, z] });
  mesh(r, G.box(W, 0.55, 0.34), 0xa9a28a, { p: [0, 0.275, z + 0.01] }); // chân tường xám
  mesh(r, G.box(W, 0.06, 0.36), 0x8f8a76, { p: [0, 0.56, z + 0.01], cast: false });
  mesh(r, G.box(W, 0.16, 0.5), 0xf3efe6, { p: [0, H + 0.08, z] }); // gờ chỉ trắng
  mesh(r, G.box(W, 0.05, 0.42), 0xd9d4c8, { p: [0, H - 0.05, z + 0.04], cast: false });
  const f = z + 0.156;
  let seed = 5;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // Loang ố: mảng vàng sẫm / cam nhạt to nhỏ, vệt nước chảy dọc từ gờ xuống
  for (let k = 0; k < 26; k++) {
    const w = 0.4 + rnd() * 1.6;
    const h = 0.3 + rnd() * 1.1;
    mesh(r, G.box(w, h, 0.01), rnd() < 0.5 ? 0xe2ae3e : 0xf5cf6a, { p: [-W / 2 + rnd() * W, 0.8 + rnd() * (H - 1.2), f], cast: false });
  }
  for (let k = 0; k < 18; k++) {
    const h = 0.5 + rnd() * 1.3;
    mesh(r, G.box(0.06 + rnd() * 0.1, h, 0.012), 0xc99a3a, { p: [-W / 2 + rnd() * W, H - 0.1 - h / 2, f + 0.002], cast: false });
  }
  // Vữa bong lộ gạch đỏ
  for (let k = 0; k < 7; k++) {
    const x = -W / 2 + 2 + rnd() * (W - 4);
    const y = 0.9 + rnd() * 1.4;
    mesh(r, G.box(0.55, 0.36, 0.012), 0xe8dcc0, { p: [x, y, f + 0.003], cast: false });
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) mesh(r, G.box(0.2, 0.09, 0.02), 0xb5573a, { p: [x - 0.16 + i * 0.16 + (j % 2) * 0.08, y - 0.07 + j * 0.13, f + 0.006], cast: false });
  }
  // Rêu xanh xám dưới chân tường
  for (let k = 0; k < 30; k++) mesh(r, G.box(0.2 + rnd() * 0.5, 0.12 + rnd() * 0.2, 0.012), rnd() < 0.5 ? 0x7d8a5a : 0x8f9470, { p: [-W / 2 + rnd() * W, 0.35 + rnd() * 0.3, f + 0.03], cast: false });
  // Lưới B40 trên gờ tường + cột sắt
  const mesh40 = toon(0x6b6f78, { transparent: true, opacity: 0.45 });
  mesh40.depthWrite = false;
  mesh(r, G.box(W, 0.7, 0.02), mesh40, { p: [0, H + 0.52, z - 0.05], cast: false });
  for (let x = -W / 2 + 1; x < W / 2; x += 2.5) mesh(r, G.box(0.05, 0.85, 0.05), 0x5a5f66, { p: [x, H + 0.5, z - 0.05], cast: false });
  // Tán cây + giàn hoa giấy sau tường, trùm qua đỉnh tường
  for (let k = 0; k < 16; k++) {
    const x = -W / 2 + (k + 0.5) * (W / 16) + (rnd() - 0.5) * 0.8;
    const s = 0.9 + rnd() * 0.7;
    const y = H + 0.7 + rnd() * 1.1;
    mesh(r, G.ico(s, 1), k % 3 ? 0x5f9e3e : 0x4f8a36, { p: [x, y, z - 0.9 - rnd() * 0.6], s: [1.3, 0.9, 1] });
    if (k % 4 === 0) mesh(r, G.cyl(0.12, 0.16, y, 8), 0x6b4a2f, { p: [x, y / 2, z - 1.0] });
    // Chùm hoa giấy hồng tím
    for (let i = 0; i < 5; i++) mesh(r, G.sphere(0.09 + rnd() * 0.07, 6, 5), rnd() < 0.6 ? 0xd9559a : 0xb86ac9, { p: [x + (rnd() - 0.5) * 1.6, y - 0.2 + (rnd() - 0.5) * 0.9, z - 0.3 + rnd() * 0.25], cast: false });
  }
  // Nhánh hoa giấy rủ xuống mặt tường
  for (let k = 0; k < 6; k++) {
    const x = -W / 2 + 3 + rnd() * (W - 6);
    const len = 0.6 + rnd() * 0.8;
    mesh(r, G.ico(0.32, 1), 0x5f9e3e, { p: [x, H + 0.15, z + 0.2], s: [1.6, 0.7, 0.7], cast: false });
    for (let i = 0; i < 6; i++) mesh(r, G.sphere(0.06, 6, 4), 0xd9559a, { p: [x + (rnd() - 0.5) * 0.5, H + 0.1 - rnd() * len, z + 0.2], cast: false });
  }
  // Túi ni lông treo trên đinh tường
  const bag = group(r, { p: [d.halfW - 1.6, 2.15, f + 0.12] });
  mesh(bag, G.cyl(0.005, 0.005, 0.25, 4), 0x3a3a3a, { p: [0, 0.3, 0], cast: false });
  mesh(bag, G.sphere(0.2, 8, 6), toon(0xfff6c8, { transparent: true, opacity: 0.75 }), { s: [1, 1.3, 0.7], cast: false });
}

/**
 * Đèn vàng cỡ lớn gắn trên bức tường cũ (xe đẩy Việt): cần sắt chìa ra, chụp đèn tôn, bóng tròn to - ban đêm sáng rực,
 * hắt ánh vàng xuống cả dãy bàn. Trả hàm cập nhật theo độ tối.
 */
export function oldWallLamps(r: THREE.Object3D, d: StreetDims): (night: number) => void {
  const z = d.backZ - 0.55 + 0.16;
  const bulb = toon(0xfff0b8, { emissive: 0xffc24a, emissiveIntensity: 0.15 });
  const xs = [-d.halfW + 0.9, -d.halfW * 0.45, 0, d.halfW * 0.45, d.halfW - 0.9];
  for (const x of xs) {
    const g = group(r, { p: [x, 2.55, z] });
    mesh(g, G.box(0.24, 0.32, 0.05), 0x4a4f56, { p: [0, 0, 0.02] }); // đế bắt vít
    mesh(g, G.cyl(0.03, 0.03, 0.55, 6), 0x3a3f46, { p: [0, 0.12, 0.28], r: [Math.PI / 2 - 0.35, 0, 0] }); // cần sắt
    mesh(g, G.cone(0.34, 0.24, 14), 0x2f6f4f, { p: [0, 0.18, 0.55] }); // chụp đèn tôn xanh
    mesh(g, G.cyl(0.33, 0.33, 0.02, 14), 0xf3efe6, { p: [0, 0.06, 0.55], cast: false });
    mesh(g, G.sphere(0.17, 12, 10), bulb, { p: [0, -0.02, 0.55], cast: false });
  }
  const lights = [xs[1], xs[2], xs[3]].map((x) => {
    const l = new THREE.PointLight(0xffc56e, 0, 11, 1.2);
    l.position.set(x, 2.3, z + 1.2);
    r.add(l);
    return l;
  });
  return (night) => {
    bulb.emissiveIntensity = 0.15 + night * 1.8;
    for (const l of lights) l.intensity = night * 6;
  };
}

/** Sạp dù che bếp, bàn ốc (dài theo hạng bếp), bếp nướng than, bàn sơ chế (đầu bếp thứ 4). Trả về hàm cập nhật (lửa lập loè). */
export function buildStreetKitchen(r: THREE.Object3D, d: StreetDims, mats: StreetMats, chefs: number, shelter: RainShelter, tier = 1, kind: 'snail' | StreetCartKind = 'snail', extra: StreetExtra = {}): (env: Env, dt: number) => void {
  // Xe ốc dạo dùng luôn sạp ốc (bàn inox rổ ốc + bếp ga chảo xào + bếp nướng than) - đẹp hơn xe gỗ
  if (kind !== 'snail' && kind !== 'oc') return buildStreetCart(r, d, chefs, shelter, kind, extra);
  const s = streetSpots(d);
  const STEEL = 0xc8d0d5;

  // ---- Sạp dù lớn: 4 cột + mái phẳng sọc + diềm lượn sóng phía trước, cao 4 m để nhìn rõ bên trong
  const x1 = -d.halfW + 0.3;
  const x2 = d.halfW - 0.3;
  const z1 = d.backZ - 0.2;
  const z2 = d.kitchenZ + 0.55;
  const top = 4.8;
  for (const x of [x1, x2]) for (const z of [z1, z2]) mesh(r, G.cyl(0.06, 0.06, top, 8), 0x8a8f99, { p: [x, top / 2, z] });
  const stripes = 12;
  const sw = (x2 - x1 + 0.6) / stripes;
  for (let i = 0; i < stripes; i++) {
    mesh(r, G.box(sw, 0.06, z2 - z1 + 0.8), i % 2 ? mats.trim : mats.wall, { p: [x1 - 0.3 + (i + 0.5) * sw, top + 0.05, (z1 + z2) / 2], r: [-0.06, 0, 0], cast: true });
  }
  // Diềm lượn sóng
  for (let i = 0; i < stripes * 2; i++) {
    mesh(r, G.cyl(0.2, 0.2, 0.04, 10, ), i % 2 ? mats.trim : mats.wall, { p: [x1 - 0.3 + (i + 0.5) * (sw / 2), top - 0.12, z2 + 0.42], r: [Math.PI / 2, 0, 0], s: [0.65, 1, 1], cast: false });
  }

  // ---- Mái kéo dài: mưa thì bạt sọc trượt ra từ mép sạp dù tới hết sân (tựa lên cột dây đèn), tạnh thì cuốn lại.
  // Bạt hơi trong để vẫn nhìn thấy khách và bàn bên dưới.
  const awnStart = z2 + 0.4;
  const awnLen = d.frontZ + 0.5 - awnStart;
  const awnA = toon(0xffffff, { transparent: true, opacity: 0.26 });
  const awnB = toon(0xffffff, { transparent: true, opacity: 0.26 });
  for (const m of [awnA, awnB]) m.depthWrite = false;
  const awning = group(r, { p: [0, top + 0.02, awnStart] });
  const tilt = Math.atan2(0.3, awnLen); // dốc nhẹ ra phía trước để thoát nước
  awning.rotation.x = tilt;
  for (let i = 0; i < stripes; i++) {
    mesh(awning, G.box(sw, 0.04, awnLen), i % 2 ? awnB : awnA, { p: [x1 - 0.3 + (i + 0.5) * sw, 0, awnLen / 2], cast: false, receive: false });
  }
  for (let i = 0; i < stripes * 2; i++) {
    mesh(awning, G.cyl(0.2, 0.2, 0.04, 10), i % 2 ? awnB : awnA, { p: [x1 - 0.3 + (i + 0.5) * (sw / 2), -0.16, awnLen], r: [Math.PI / 2, 0, 0], s: [0.65, 1, 1], cast: false, receive: false });
  }
  awning.visible = false;
  let awnK = 0;
  // Vùng không có mưa: sạp dù (luôn che) + phần mái đang kéo ra
  Object.assign(shelter, { x1: x1 - 0.3, x2: x2 + 0.3, z1: z1 - 0.5, z2: z2 + 0.4, y: top - 0.1 });
  let awnT = -1;

  // ---- Bàn ốc (bếp trưởng): bàn inox bày rổ ốc / sò / nghêu, bếp ga + chảo xào ở đầu phải; bếp lên hạng thì bàn dài
  // ra về bên trái làm chỗ cho đầu bếp thứ 3 (xem snailstall.ts)
  const table = makeSnailTable(tier, tableExt(d));
  table.g.position.set(s.cart.x, 0, s.cart.z);
  r.add(table.g);

  // ---- Bếp nướng than (bếp phó): than hồng, lưỡi lửa liếm qua vỉ, tàn lửa bay
  const grill = makeCharcoalGrill();
  grill.g.position.set(s.grill.x, 0, s.grill.z);
  r.add(grill.g);
  // Thùng đá cạnh bếp nướng
  mesh(r, G.box(0.6, 0.45, 0.45), 0xffffff, { p: [s.grill.x + 1.05, 0.23, s.grill.z - 0.5] });
  mesh(r, G.box(0.62, 0.05, 0.47), 0x3f7fd9, { p: [s.grill.x + 1.05, 0.47, s.grill.z - 0.5], cast: false });

  // ---- Đầu bếp thứ 4: bàn sơ chế inox nhỏ bên phải, có rổ ốc đang lặt
  for (let i = 3; i < Math.min(chefs, s.chefs.length); i++) {
    const c = s.chefs[i];
    const t = group(r, { p: [c.x, 0, c.z + 0.9] });
    mesh(t, G.box(1.1, 0.06, 0.6), STEEL, { p: [0, 0.92, 0] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(t, G.cyl(0.03, 0.03, 0.9, 6), 0x8a8f99, { p: [sx * 0.48, 0.45, sz * 0.25] });
    mesh(t, G.cyl(0.22, 0.22, 0.05, 14), 0xb98a55, { p: [0.25, 0.97, 0] }); // thớt
    mesh(t, G.box(0.4, 0.12, 0.36), 0xe2382e, { p: [-0.25, 1.01, 0] }); // rổ ốc
    mesh(t, G.sphere(0.17, 8, 5), 0xd9c7a3, { p: [-0.25, 1.06, 0], s: [1, 0.3, 0.9], cast: false });
  }

  return (env, dt) => {
    // Lửa bếp nướng + bếp ga lập loè; buổi tối ánh lửa hắt rõ hơn
    grill.update(env.t, env.night, dt);
    table.update(env.t);
    // Mái kéo dài theo mưa
    // Theo giờ thực env.t (không theo dt: khung hình thưa vẫn kéo đủ), ~1.5 s là bung hết
    const step = awnT < 0 ? 1 : Math.min(1, Math.max(0, env.t - awnT) * 2.5);
    awnT = env.t;
    awnK += ((env.rain > 0.2 ? 1 : 0) - awnK) * step;
    void dt;
    awning.visible = awnK > 0.02;
    awning.scale.z = Math.max(0.02, awnK);
    // Mái kéo ra thì phía trước quán (vỉa hè, lòng đường) cũng không mưa: chỉ mưa hai bên trái / phải
    shelter.z2 = Math.max(z2 + 0.4, awnStart + (d.frontZ + ROAD_MID - 0.4 - awnStart) * awnK);
    awnA.color.copy((mats.wall as THREE.MeshToonMaterial).color);
    awnB.color.copy((mats.trim as THREE.MeshToonMaterial).color);
  };
}

/** Bảng tên chân đứng (giá chữ A) bên trái xe đẩy. Gốc ở chân bảng, mặt nhìn về +z. */
export function standingSign(name: string, trim: THREE.Material, subtitle = 'Ốc · Sò · Hàu nướng'): THREE.Group {
  const g = group(null);
  const w = Math.min(2.2, 0.9 + name.length * 0.09);
  for (const sx of [-1, 1]) mesh(g, G.box(0.06, 2.0, 0.06), 0x6b4a2f, { p: [sx * (w / 2 - 0.05), 1.0, 0.14], r: [-0.12, 0, 0] });
  for (const sx of [-1, 1]) mesh(g, G.box(0.06, 2.0, 0.06), 0x6b4a2f, { p: [sx * (w / 2 - 0.05), 1.0, -0.14], r: [0.12, 0, 0] });
  const board = group(g, { p: [0, 1.5, 0.15], r: [-0.12, 0, 0] });
  mesh(board, G.box(w, 0.9, 0.05), trim);
  mesh(board, G.box(w - 0.12, 0.78, 0.06), 0x2f3a33, { p: [0, 0, 0.01] }); // bảng đen
  const text = signText(name, '#ffe7a3', w - 0.2, 0.42);
  text.position.set(0, 0.12, 0.05);
  board.add(text);
  const sub = signText(subtitle, '#f6f1e4', w - 0.3, 0.22);
  sub.position.set(0, -0.22, 0.05);
  board.add(sub);
  return g;
}

/**
 * Giai đoạn xe đẩy của dòng hủ tiếu: xe hủ tiếu gõ gỗ (tủ kính bày bánh, nồi nước lèo nhôm bốc hơi nghi ngút, bếp than,
 * tấm biển đỏ "HỦ TIẾU", bánh xe đạp, phách tre treo đầu xe) dưới một cây dù lớn; đầu bếp phó đứng bàn sơ chế nhỏ.
 * Trả hàm cập nhật: hơi nồi bay lên, than lập loè.
 */
function buildStreetCart(r: THREE.Object3D, d: StreetDims, chefs: number, shelter: RainShelter, kind: StreetCartKind, extra: StreetExtra): (env: Env, dt: number) => void {
  const s = streetSpots(d, kind);
  const made = makeStreetCart(kind);
  const cart = made.g;
  cart.position.set(s.cart.x, 0, s.cart.z);
  r.add(cart);
  const ember = made.glow;
  const hot = { x: s.cart.x + made.hot[0], y: made.hot[1] };
  let streetLamp: { light: THREE.PointLight; glow: THREE.MeshToonMaterial } | null = null;
  if (kind === 'hutieu') {
    const P = HUTIEU_POLE;
    const pole = group(r, { p: [s.cart.x + P.dx, 0, s.cart.z + P.dz] });
    mesh(pole, G.cyl(0.13, 0.22, P.h, 12), 0xc9c6bf, { p: [0, P.h / 2, 0] });
    for (let k = 0; k < 5; k++) mesh(pole, G.cyl(0.215 - k * 0.005, 0.22 - k * 0.005, 0.34, 12), k % 2 ? 0xf3efe6 : 0xd9342b, { p: [0, 0.6 + k * 0.34, 0], cast: false });
    for (let k = 0; k < 6; k++) mesh(pole, G.box(0.07, 0.07, 0.07), 0x5a5f66, { p: [k % 2 ? 0.17 : -0.17, 2.7 + k * 0.4, 0.06], cast: false }); // bulông leo
    // Tủ điện xám gắn cột + ống dây chạy xuống
    mesh(pole, G.box(0.55, 0.7, 0.32), 0x9aa1a8, { p: [0.0, 4.4, 0.3] });
    mesh(pole, G.box(0.6, 0.05, 0.36), 0x7a8189, { p: [0.0, 4.78, 0.3], cast: false });
    for (let k = 0; k < 3; k++) mesh(pole, G.box(0.38, 0.025, 0.01), 0x7a8189, { p: [0, 4.2 + k * 0.12, 0.465], cast: false }); // khe thông gió
    mesh(pole, G.cyl(0.03, 0.03, 1.6, 6), 0x3a3a3a, { p: [0.22, 3.25, 0.25], cast: false });
    // Biến thế tròn + 2 xà ngang + sứ cách điện (dây điện nối ra cột ngoài đường - Curbside feed)
    mesh(pole, G.cyl(0.32, 0.32, 0.8, 12), 0x8a939b, { p: [0, 5.9, -0.42] });
    mesh(pole, G.cyl(0.34, 0.34, 0.05, 12), 0x6f777f, { p: [0, 6.32, -0.42], cast: false });
    for (const y of [P.h - 0.6, P.h - 1.3]) {
      mesh(pole, G.box(1.9, 0.12, 0.12), 0x8a8f99, { p: [0, y, 0] });
      for (const x of [-0.8, -0.4, 0.4, 0.8]) mesh(pole, G.cyl(0.04, 0.055, 0.15, 8), 0xf3efe6, { p: [x, y + 0.13, 0], cast: false });
    }
    // Cột đèn đường thép cạnh cột điện: cần vươn sang phải, chụp đèn soi xuống xe hủ tiếu
    streetLamp = streetLampPost(r, s.cart.x + P.dx - 0.7, s.cart.z + P.dz + 0.1);
  }
  // Xe bánh mì: cột đèn đường ngay sau bảng tên, cần vươn sang phải soi xuống xe
  if (kind === 'banhmi') {
    const sg = s.sign(1);
    streetLamp = streetLampPost(r, sg.x - 0.05, sg.z - 0.6);
  }
  // Xe ốc: bếp nướng than chân cao bên phải xe (chỗ bếp phó đứng)
  const grill = kind === 'oc' ? makeCharcoalGrill() : null;
  if (grill) {
    grill.g.position.set(s.grill.x, 0, s.grill.z);
    r.add(grill.g);
  }

  // Dù lớn che xe (xe có mái bạt riêng thì mái che luôn chỗ đầu bếp)
  if (made.roof) Object.assign(shelter, { x1: s.cart.x - made.roof.w / 2, x2: s.cart.x + made.roof.w / 2, z1: s.cart.z - made.roof.d / 2 - 0.4, z2: s.cart.z + made.roof.d / 2, y: made.roof.h });
  else {
  const umb = group(r, { p: [s.cart.x + 0.4, 0, s.cart.z - 0.3] });
  mesh(umb, G.cyl(0.04, 0.04, 3.2, 8), 0x8a8f99, { p: [0, 1.6, 0] });
  mesh(umb, G.cyl(0.25, 0.25, 0.1, 10), 0x3a3a3a, { p: [0, 0.05, 0] });
  const canopy = group(umb, { p: [0, 3.2, 0] });
  mesh(canopy, G.cone(1.9, 0.55, 8), UMBRELLA[kind], { p: [0, 0, 0] });
  mesh(canopy, G.cone(1.2, 0.36, 8), 0xf3efe6, { p: [0, 0.1, 0] }); // vòng trắng giữa dù
  mesh(canopy, G.torus(1.86, 0.03, 4, 32), 0xf3efe6, { p: [0, -0.27, 0], r: [Math.PI / 2, 0, 0], cast: false }); // viền dù
  Object.assign(shelter, { x1: s.cart.x - 1.9, x2: grill ? s.grill.x + 0.9 : s.cart.x + 2.3, z1: s.cart.z - 2.3, z2: s.cart.z + 1.6, y: 3.0 });
  }

  // Đầu bếp thứ 2+: bàn nhựa sơ chế nhỏ cạnh xe
  for (let i = grill || kind === 'hutieu' || kind === 'banhmi' ? 2 : 1; i < Math.min(chefs, s.chefs.length); i++) {
    const c = s.chefs[i];
    const t = group(r, { p: [c.x, 0, c.z + 0.9] });
    mesh(t, G.box(0.9, 0.05, 0.55), 0x3f7fd9, { p: [0, 0.75, 0] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(t, G.cyl(0.025, 0.025, 0.75, 6), 0x2f5fa9, { p: [sx * 0.4, 0.37, sz * 0.22] });
    mesh(t, G.cyl(0.2, 0.18, 0.12, 12), 0xc9cfd4, { p: [0.15, 0.84, 0] }); // thau rau
    mesh(t, G.ico(0.1, 1), 0x6fbf5f, { p: [0.15, 0.92, 0] });
  }

  // Hơi nồi / xửng bốc lên (xe ốc: khói than xám nhạt)
  const steamMat = new THREE.MeshBasicMaterial({ color: kind === 'oc' ? 0xd9d4cc : 0xffffff, transparent: true, opacity: 0.4, depthWrite: false });
  const puffs = Array.from({ length: 5 }, (_, k) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), steamMat.clone());
    m.position.set(hot.x, hot.y, s.cart.z);
    r.add(m);
    return { m, phase: k / 5 };
  });
  return (env, dt) => {
    if (made.hacao) made.hacao.visible = extra.hasHaCao?.() ?? false;
    grill?.update(env.t, env.night, dt);
    if (streetLamp) {
      streetLamp.light.intensity = env.night * 7;
      streetLamp.glow.emissiveIntensity = 0.1 + env.night * 1.6;
    }
    for (const p of puffs) {
      const u = (env.t * 0.35 + p.phase) % 1;
      p.m.position.y = hot.y + u * 1.3;
      p.m.position.x = hot.x + Math.sin(env.t + p.phase * 6) * 0.08 * u;
      p.m.scale.setScalar(0.6 + u * 1.4);
      (p.m.material as THREE.MeshBasicMaterial).opacity = 0.42 * (1 - u);
    }
    (ember.material as THREE.MeshToonMaterial).emissive?.setHex(0xff5a1e);
    const mat = ember.material as THREE.MeshToonMaterial;
    if (mat.emissiveIntensity != null) mat.emissiveIntensity = 0.6 + Math.sin(env.t * 7) * 0.25 + env.night * 0.4;
  };
}

/** Màu dù che xe theo kiểu xe. */
const UMBRELLA: Record<StreetCartKind, number> = { hutieu: 0xe2453a, banhmi: 0xf2b632, oc: 0x3f8fd9 };

interface CartTop {
  /** Than hồng (lập loè theo đêm). */
  glow: THREE.Mesh;
  /** Chỗ hơi bốc lên: x trong xe, độ cao. */
  hot: [number, number];
}

/** Biển chữ trên nóc tủ / nóc xe. */
function cartSign(cart: THREE.Object3D, dark: number, text: string, bg: number, fg: string): void {
  const sign = signText(text, fg, 1.0, 0.3);
  const board = group(cart, { p: [-0.42, 1.88, 0.0] });
  mesh(board, G.box(1.05, 0.34, 0.04), bg);
  sign.position.z = 0.03;
  board.add(sign);
  for (const sx of [-0.45, 0.45]) mesh(cart, G.box(0.03, 0.22, 0.03), dark, { p: [-0.42 + sx, 1.78, 0] });
}

/** Lò than nhỏ trên mặt xe (bên phải), trả mặt than hồng. */
function cartStove(cart: THREE.Object3D): THREE.Mesh {
  const st = group(cart, { p: [0.5, 0.98, 0] });
  mesh(st, G.cyl(0.24, 0.22, 0.16, 12), 0x3a3a3a, { p: [0, 0.08, 0] });
  return mesh(st, G.cyl(0.18, 0.18, 0.02, 12), 0xff7a2e, { p: [0, 0.17, 0], cast: false });
}

/** Xe ốc dạo: rổ tre bày ốc hương, ốc bươu, nghêu, sò điệp trên mặt xe, biển xanh "ỐC", nồi nước chấm trên lò than nhỏ. */
function snailCartTop(cart: THREE.Object3D, dark: number): CartTop {
  const baskets: [number, number, (g: THREE.Group, k: number) => void][] = [
    [-0.7, -0.17, (g, k) => void snailShell(g, 0xf3dcb4, 0xc98a4f, 0.9, 1.3 + (k % 2) * 0.1)],
    [-0.25, -0.17, (g) => void snailShell(g, 0x5a5a3a, 0x3b3a2a, 1.0, 0.8)],
    [-0.7, 0.2, (g, k) => void clam(g, 1, k % 3 === 0)],
    [-0.25, 0.2, (g) => void halfShell(g, 'scallop', 1)],
  ];
  for (const [x, z, make] of baskets) {
    const b = group(cart, { p: [x, 0.98, z] });
    mesh(b, G.cyl(0.2, 0.15, 0.1, 14), 0xc99a52, { p: [0, 0.05, 0] });
    mesh(b, G.torus(0.2, 0.018, 4, 16), 0xa77a3a, { p: [0, 0.1, 0], r: [Math.PI / 2, 0, 0], cast: false });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const piece = group(b, { p: [Math.cos(a) * (k ? 0.09 : 0), 0.1 + (k ? 0 : 0.03), Math.sin(a) * (k ? 0.09 : 0)], r: [0.3, a * 2, 0.2], s: 1.6 });
      make(piece, k);
    }
  }
  cartSign(cart, dark, 'ỐC', 0x2f6fbf, '#ffffff');
  // Nồi nước chấm me trên lò than nhỏ + chén nước chấm
  const glow = cartStove(cart);
  const pot = group(cart, { p: [0.5, 1.15, 0] });
  mesh(pot, G.cyl(0.2, 0.17, 0.2, 14), 0x8a8f99, { p: [0, 0.1, 0] });
  mesh(pot, G.cyl(0.18, 0.18, 0.01, 14), 0xb8642a, { p: [0, 0.2, 0], cast: false }); // nước chấm me
  for (let k = 0; k < 3; k++) mesh(cart, G.cyl(0.05, 0.035, 0.04, 10), 0xffffff, { p: [0.05 + k * 0.12, 1.0, 0.3] });
  mesh(cart, G.cyl(0.035, 0.035, 0.18, 8), 0xd9342b, { p: [0.92, 1.07, 0.25] }); // tương ớt
  mesh(cart, G.box(0.14, 0.18, 0.08), 0xd9b86a, { p: [0.92, 1.07, -0.2] }); // ống tăm, muỗng
  return { glow, hot: [0.5, 1.45] };
}

/** Thứ phụ thuộc state game mà cảnh xe cần hỏi mỗi khung hình. */
export interface StreetExtra {
  /** Đã học há cảo chưa: có thì xe bánh mì bày thêm xửng hấp há cảo cạnh xửng bánh bao. */
  hasHaCao?: () => boolean;
}

/** Xe đẩy lề đường dựng sẵn (gốc ở giữa đáy xe, mặt bán quay +z): trong cảnh quán và ở màn chọn nghề. */
export interface StreetCartModel {
  g: THREE.Group;
  /** Than hồng (lập loè theo đêm). */
  glow: THREE.Mesh;
  /** Chỗ hơi / khói bốc lên: x trong xe, độ cao. */
  hot: [number, number];
  /** Xe có mái bạt riêng: kích thước mái (che mưa), không cần dù. */
  roof?: { w: number; d: number; h: number };
  /** Xửng hấp há cảo (xe bánh mì): chỉ hiện khi đã học món. */
  hacao?: THREE.Object3D;
}

export function makeStreetCart(kind: StreetCartKind): StreetCartModel {
  if (kind === 'hutieu') return makeHuTieuCart();
  if (kind === 'banhmi') return makeBanhMiCart();
  const cart = group(null);
  const wood = 0x9a6a3e;
  const dark = 0x6b4628;
  // Thân xe gỗ + bánh xe đạp hai bên + chân chống + tay đẩy
  mesh(cart, G.box(1.9, 0.62, 0.8), wood, { p: [0, 0.62, 0] });
  mesh(cart, G.box(1.96, 0.06, 0.86), dark, { p: [0, 0.95, 0] }); // mặt xe
  for (const z of [-0.3, 0.3]) mesh(cart, G.box(1.92, 0.04, 0.02), dark, { p: [0, 0.62, z + (z > 0 ? 0.11 : -0.11)], cast: false }); // nẹp
  for (const sx of [-1, 1]) {
    const wheel = group(cart, { p: [sx * 0.55, 0.36, 0.44] });
    mesh(wheel, G.torus(0.33, 0.035, 6, 20), 0x2a2a2a, { r: [0, 0, 0] });
    for (let k = 0; k < 6; k++) mesh(wheel, G.box(0.012, 0.62, 0.012), 0xb9bfc4, { r: [0, 0, (k * Math.PI) / 6], cast: false });
  }
  mesh(cart, G.box(0.06, 0.32, 0.06), dark, { p: [-0.9, 0.16, 0] }); // chân chống
  mesh(cart, G.cyl(0.025, 0.025, 0.7, 6), 0x8a8f99, { p: [1.15, 0.9, 0], r: [0, 0, Math.PI / 2] }); // tay đẩy
  const top = snailCartTop(cart, dark);
  return { g: cart, glow: top.glow, hot: top.hot };
}

/**
 * Xe bánh mì (theo ảnh mẫu): thân tủ inox trên 4 bánh xe đẩy, chữ "BÁNH MÌ / PATÊ / THỊT NƯỚNG" trước xe; tủ kính cao
 * 3 tầng (ổ bánh mì + đòn chả lụa gói lá / hũ pate, đồ chua, xà lách, bơ trứng / xíu mại, cà chua dưa leo, hộp pate,
 * chai tương ớt, xì dầu); mái bạt sọc nâu vàng cuộn tròn ở mép; tay đẩy inox bên trái. Cạnh xe: bếp nướng than nhỏ chân
 * cao bên trái nướng thịt, xửng hấp bánh bao nhôm 2 tầng bốc hơi trên mặt xe bên phải, rổ bánh mì trên ghế nhựa cam.
 */
function makeBanhMiCart(): StreetCartModel {
  const g = group(null);
  const STEEL = 0xc9d3dc;
  const FRAME = 0xaab6c2;
  const L = 2.8;
  const CX = -0.7; // tủ kính lệch trái (sau lưng bếp trưởng), xửng bánh bao bên phải (bếp phó)
  const D = 0.72;
  // Thân tủ inox + nẹp, chữ trước xe
  mesh(g, G.box(L, 0.72, D), STEEL, { p: [0, 0.62, 0] });
  mesh(g, G.box(L + 0.04, 0.04, D + 0.04), FRAME, { p: [0, 0.27, 0] });
  mesh(g, G.box(L + 0.08, 0.04, D + 0.08), 0xdfe5ea, { p: [0, 1.0, 0] }); // mặt inox
  for (const [text, color, w, h, x, y] of [
    ['BÁNH MÌ', '#d9342b', 1.6, 0.34, 0, 0.8],
    ['PATÊ', '#2f5fbf', 0.8, 0.22, 0.15, 0.58],
    ['THỊT NƯỚNG', '#b0261d', 1.1, 0.17, 0.05, 0.41],
  ] as const) {
    const t = signText(text, color, w, h);
    t.position.set(x, y, D / 2 + 0.006);
    g.add(t);
  }
  // 4 bánh xe đẩy (bánh đen, mâm đỏ) + càng
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const wh = group(g, { p: [sx * (L / 2 - 0.15), 0.13, sz * (D / 2 - 0.1)] });
    mesh(wh, G.cyl(0.13, 0.13, 0.07, 14), 0x2a2a2a, { r: [Math.PI / 2, 0, 0] });
    mesh(wh, G.cyl(0.06, 0.06, 0.075, 10), 0xc0392b, { r: [Math.PI / 2, 0, 0], cast: false });
    mesh(wh, G.box(0.05, 0.14, 0.1), FRAME, { p: [0, 0.1, 0], cast: false });
  }
  // Tay đẩy inox uốn cong bên trái
  for (const z of [-0.22, 0.22]) {
    mesh(g, G.cyl(0.02, 0.02, 0.45, 6), FRAME, { p: [-L / 2 - 0.2, 0.86, z], r: [0, 0, Math.PI / 2 - 0.35] });
  }
  mesh(g, G.cyl(0.025, 0.025, 0.5, 6), FRAME, { p: [-L / 2 - 0.41, 0.94, 0], r: [Math.PI / 2, 0, 0] });

  // Tủ kính cao 3 tầng trên mặt xe (lệch trái, chừa chỗ xửng bánh bao bên phải)
  const CW = 1.15;
  const CH = 1.0;
  const box = group(g, { p: [CX, 1.02, 0] });
  const glass = toon(0xdaf0f7, { transparent: true, opacity: 0.3 });
  glass.depthWrite = false;
  mesh(box, G.box(CW, CH, D - 0.06), glass, { p: [0, CH / 2, 0], cast: false });
  for (const x of [-CW / 2, CW / 2]) for (const z of [-(D - 0.06) / 2, (D - 0.06) / 2]) mesh(box, G.box(0.035, CH, 0.035), FRAME, { p: [x, CH / 2, z], cast: false });
  for (const y of [0.33, 0.66, CH]) mesh(box, G.box(CW + 0.02, 0.025, D - 0.04), y === CH ? FRAME : 0xe8f3f7, { p: [0, y, 0], cast: false });
  // Tầng dưới: khay xíu mại, tô cà chua dưa leo, hộp pate, chai tương ớt + xì dầu
  mesh(box, G.box(0.3, 0.03, 0.2), 0x4a7fc8, { p: [-0.36, 0.02, 0.08], cast: false });
  for (let k = 0; k < 6; k++) mesh(box, G.sphere(0.045, 8, 6), 0xf3e8d6, { p: [-0.46 + (k % 3) * 0.1, 0.07, 0.03 + Math.floor(k / 3) * 0.1], cast: false });
  mesh(box, G.cyl(0.11, 0.07, 0.07, 12), 0xffffff, { p: [-0.08, 0.04, 0.06], cast: false });
  for (let k = 0; k < 3; k++) mesh(box, G.capsule(0.022, 0.1), k ? 0x4f9a3e : 0xd9442b, { p: [-0.12 + k * 0.04, 0.09, 0.06], r: [Math.PI / 2, k * 0.6, 0], cast: false });
  for (let k = 0; k < 4; k++) mesh(box, G.cyl(0.045, 0.045, 0.09, 10), 0xe8892e, { p: [0.14 + (k % 2) * 0.1, 0.05 + Math.floor(k / 2) * 0.09, 0.08 - Math.floor(k / 2) * 0.04], cast: false }); // hộp pate
  mesh(box, G.cyl(0.035, 0.04, 0.2, 8), 0xd9342b, { p: [0.42, 0.11, 0.05], cast: false });
  mesh(box, G.cyl(0.035, 0.04, 0.22, 8), 0x3a2418, { p: [0.49, 0.12, -0.05], cast: false });
  // Tầng giữa: hũ pate, tô đồ chua, xà lách, tô bơ trứng
  mesh(box, G.cyl(0.06, 0.06, 0.13, 10), 0xf4ece0, { p: [-0.42, 0.41, 0.05], cast: false });
  mesh(box, G.cyl(0.05, 0.05, 0.05, 10), 0xc8753a, { p: [-0.42, 0.38, 0.05], cast: false });
  mesh(box, G.cyl(0.12, 0.08, 0.07, 12), 0xffffff, { p: [-0.18, 0.37, 0.04], cast: false });
  for (let k = 0; k < 5; k++) mesh(box, G.box(0.11, 0.015, 0.025), k % 2 ? 0xf2f0e6 : 0xf0a04a, { p: [-0.18, 0.41, 0.0 + k * 0.02], r: [0, k * 0.5, 0], cast: false }); // cà rốt củ cải
  mesh(box, G.ico(0.11, 1), 0x6fbf4f, { p: [0.1, 0.43, 0.0], s: [1.1, 0.8, 1], cast: false });
  mesh(box, G.cyl(0.1, 0.07, 0.07, 12), 0xffffff, { p: [0.37, 0.37, 0.05], cast: false });
  mesh(box, G.sphere(0.08, 10, 6), 0xf7e6a0, { p: [0.37, 0.4, 0.05], s: [1, 0.35, 1], cast: false });
  // Tầng trên: ổ bánh mì vàng giòn chất đống + đòn chả lụa gói lá chuối buộc lạt
  for (let k = 0; k < 7; k++) {
    const up = k >= 4;
    const loaf = group(box, { p: [-0.42 + (up ? k - 4 + 0.5 : k) * 0.17, 0.72 + (up ? 0.07 : 0), (k % 2) * 0.1 - 0.02], r: [0, 0.2 * ((k % 3) - 1), 0] });
    mesh(loaf, G.capsule(0.045, 0.17), 0xe39a4a, { r: [Math.PI / 2, 0, 0] });
    for (const z of [-0.05, 0.03]) mesh(loaf, G.box(0.03, 0.006, 0.02), 0xc77a30, { p: [0, 0.043, z], cast: false });
  }
  const cha = group(box, { p: [0.4, 0.75, 0.02], r: [0, 0.3, 0] });
  mesh(cha, G.box(0.22, 0.12, 0.18), 0x3f8a3a);
  for (const x of [-0.06, 0.06]) mesh(cha, G.box(0.015, 0.125, 0.185), 0xd9c78a, { p: [x, 0, 0], cast: false });

  // Mái bạt cam cong như xe hủ tiếu (cao hơn chút cho khỏi chạm nóc tủ kính)
  curvedAwning(g, L, 3.3, 2.7);

  // Xửng hấp bánh bao nhôm 2 tầng trên bếp ga mini, mặt xe bên phải
  const st = group(g, { p: [0.8, 1.02, -0.02] });
  mesh(st, G.cyl(0.24, 0.26, 0.12, 14), 0x3a3a3a, { p: [0, 0.06, 0] });
  for (let k = 0; k < 2; k++) {
    mesh(st, G.cyl(0.27, 0.27, 0.16, 18), 0xd2d8dd, { p: [0, 0.2 + k * 0.17, 0] });
    mesh(st, G.torus(0.272, 0.012, 4, 22), 0xaeb5bb, { p: [0, 0.28 + k * 0.17, 0], r: [Math.PI / 2, 0, 0], cast: false });
  }
  for (const sx of [-1, 1]) mesh(st, G.box(0.06, 0.03, 0.05), 0x2a2a2a, { p: [sx * 0.29, 0.3, 0], cast: false }); // quai
  mesh(st, G.sphere(0.27, 18, 8), 0xd2d8dd, { p: [0, 0.45, 0], s: [1, 0.32, 1] }); // nắp vòm
  mesh(st, G.sphere(0.04, 8, 6), 0x2a2a2a, { p: [0, 0.54, 0] });
  // Vài cái bánh bao trắng chấm đỏ bày trên đĩa trước xửng
  mesh(g, G.cyl(0.17, 0.15, 0.02, 14), 0xffffff, { p: [0.25, 1.03, 0.22] });
  for (let k = 0; k < 3; k++) {
    const x = 0.15 + k * 0.1;
    mesh(g, G.sphere(0.06, 10, 8), 0xfaf6ee, { p: [x, 1.08, 0.22 + (k % 2) * 0.03], s: [1, 0.78, 1] });
    mesh(g, G.sphere(0.011, 6, 4), 0xd9342b, { p: [x, 1.125, 0.22 + (k % 2) * 0.03], cast: false });
  }
  mesh(g, G.box(0.14, 0.2, 0.08), 0xd9b27a, { p: [1.25, 1.12, -0.3] }); // xấp túi giấy

  // Xửng tre há cảo (viền vàng, 2 tầng + nắp đan) ngay cạnh xửng bánh bao: chỉ hiện sau khi học há cảo
  const hc = group(g, { p: [1.19, 1.02, 0.14] });
  hc.visible = false;
  const BAMBOO = 0xd9b26a;
  const YELLOW = 0xf2c230;
  for (let k = 0; k < 2; k++) {
    mesh(hc, G.cyl(0.19, 0.19, 0.11, 16), BAMBOO, { p: [0, 0.07 + k * 0.125, 0] });
    for (const y of [0.02 + k * 0.125, 0.12 + k * 0.125]) mesh(hc, G.torus(0.192, 0.012, 4, 20), YELLOW, { p: [0, 0.01 + y, 0], r: [Math.PI / 2, 0, 0], cast: false });
  }
  mesh(hc, G.cone(0.2, 0.09, 16), BAMBOO, { p: [0, 0.33, 0] }); // nắp đan
  mesh(hc, G.torus(0.2, 0.014, 4, 20), YELLOW, { p: [0, 0.29, 0], r: [Math.PI / 2, 0, 0], cast: false });
  mesh(hc, G.sphere(0.025, 6, 4), YELLOW, { p: [0, 0.385, 0] }); // núm nắp

  // Bếp nướng than nhỏ chân cao bên trái xe: vỉ nướng thịt
  const gr = group(g, { p: [-L / 2 - 0.42, 0, 0.35] });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(gr, G.box(0.03, 0.6, 0.03), 0x3a3a3a, { p: [sx * 0.2, 0.3, sz * 0.13] });
  mesh(gr, G.box(0.48, 0.16, 0.32), 0x55595f, { p: [0, 0.66, 0] });
  const glow = mesh(gr, G.box(0.42, 0.02, 0.26), 0xff7a2e, { p: [0, 0.73, 0], cast: false });
  for (let k = 0; k < 6; k++) mesh(gr, G.box(0.006, 0.006, 0.3), 0x2a2a2a, { p: [-0.18 + k * 0.072, 0.755, 0], cast: false });
  for (let k = 0; k < 4; k++) mesh(gr, G.capsule(0.025, 0.12), 0x7a3a1e, { p: [-0.13 + k * 0.09, 0.78, 0.02 * (k % 2)], r: [Math.PI / 2, 0, 0.1 * (k - 1.5)], cast: false });

  // Rổ mây to chất đầy ổ bánh mì (to hơn xửng bánh bao) trên ghế nhựa cam bên phải xe
  // Rổ to gấp đôi (đường kính ~1.5 m) trên ghế nhựa thấp bè ra
  const BX = L / 2 + 0.8;
  plasticStool(g, BX, 0.05, 0xe8792e, 0.3).scale.set(1.8, 1, 1.8);
  const bk = group(g, { p: [BX, 0.3, 0.05], s: 2 });
  mesh(bk, G.cyl(0.38, 0.27, 0.36, 16), 0xc9944f, { p: [0, 0.18, 0] });
  for (const y of [0.1, 0.2, 0.3]) mesh(bk, G.torus(0.29 + y * 0.3, 0.012, 4, 20), 0xa7743a, { p: [0, y, 0], r: [Math.PI / 2, 0, 0], cast: false }); // vân đan
  mesh(bk, G.torus(0.38, 0.03, 5, 20), 0xa7743a, { p: [0, 0.36, 0], r: [Math.PI / 2, 0, 0] });
  for (const sx of [-1, 1]) mesh(bk, G.torus(0.09, 0.018, 4, 10, Math.PI), 0xa7743a, { p: [sx * 0.38, 0.38, 0], r: [0, Math.PI / 2, 0], cast: false }); // quai
  for (let k = 0; k < 11; k++) {
    const ring = k < 7 ? 0.22 : 0.09;
    const a = k < 7 ? (k / 7) * Math.PI * 2 : ((k - 7) / 4) * Math.PI * 2 + 0.4;
    mesh(bk, G.capsule(0.055, 0.24), k % 3 ? 0xe39a4a : 0xd9873a, { p: [Math.cos(a) * ring, 0.4 + (k < 7 ? 0 : 0.08), Math.sin(a) * ring * 0.85], r: [Math.PI / 2 - 0.45, a + 1.2, 0], cast: false });
  }

  return { g, glow, hot: [0.8, 1.62], roof: { w: 3.3, d: 2.4, h: 2.6 }, hacao: hc };
}

/**
 * Xe hủ tiếu (theo ảnh mẫu): thân tủ sơn kem viền xanh, chữ đỏ "HỦ TIẾU - MÌ" trước xe, mặt inox; tủ kính cao bên trái
 * bày vắt hủ tiếu, giá, rau, xá xíu; nồi nước lèo nhôm to bên phải trên bếp than; mái bạt sọc cam trắng diềm lượn sóng
 * trên 4 cột inox; bánh xe đạp; chồng tô, ống đũa, chai nước mắm / tương ớt. Dài 2.4 m cho 2 đầu bếp đứng chung.
 */
function makeHuTieuCart(): StreetCartModel {
  const g = group(null);
  const CREAM = 0xf6f0e2;
  const BLUE = 0x2f7fd0;
  const STEEL = 0xc9cfd4;
  const L = 3.0;
  // Thân tủ + viền xanh + mặt inox
  mesh(g, G.box(L, 0.66, 0.8), CREAM, { p: [0, 0.62, 0] });
  mesh(g, G.box(L + 0.02, 0.07, 0.82), BLUE, { p: [0, 0.88, 0] });
  mesh(g, G.box(L + 0.02, 0.05, 0.82), BLUE, { p: [0, 0.31, 0] });
  mesh(g, G.box(L + 0.1, 0.05, 0.9), STEEL, { p: [0, 0.975, 0] });
  for (const x of [-0.75, 0.75]) mesh(g, G.box(0.02, 0.5, 0.01), 0xd8d0bf, { p: [x, 0.6, 0.405], cast: false }); // khe cửa tủ
  const front = signText('HỦ TIẾU - MÌ', '#2f7fd0', 1.3, 0.17);
  front.position.set(0, 0.45, 0.41); // dòng trên (y 0.72) in tên quán - HUTIEU_NAME
  g.add(front);
  // Bánh xe đạp hai bên + chân chống
  for (const sx of [-1, 1]) {
    const wheel = group(g, { p: [sx * 1.05, 0.33, 0.44] });
    mesh(wheel, G.torus(0.3, 0.035, 6, 20), 0x2a2a2a);
    mesh(wheel, G.cyl(0.04, 0.04, 0.06, 8), 0x8a8f99, { r: [Math.PI / 2, 0, 0] });
    for (let k = 0; k < 6; k++) mesh(wheel, G.box(0.012, 0.56, 0.012), 0xb9bfc4, { r: [0, 0, (k * Math.PI) / 6], cast: false });
  }
  for (const sx of [-1, 1]) mesh(g, G.box(0.06, 0.3, 0.06), 0x8a8f99, { p: [sx * (L / 2 - 0.1), 0.15, -0.3] });
  // Tủ kính cao bên trái: 2 tầng
  const box = group(g, { p: [-0.75, 1.0, -0.02] });
  const glass = toon(0xcfeaf3, { transparent: true, opacity: 0.32 });
  glass.depthWrite = false;
  mesh(box, G.box(1.1, 0.78, 0.66), glass, { p: [0, 0.39, 0], cast: false });
  for (const x of [-0.55, 0.55]) for (const z of [-0.33, 0.33]) mesh(box, G.box(0.035, 0.78, 0.035), 0xe8e2d4, { p: [x, 0.39, z], cast: false });
  for (const y of [0, 0.4, 0.78]) mesh(box, G.box(1.12, 0.03, 0.68), y === 0.78 ? BLUE : 0xe8e2d4, { p: [0, y, 0], cast: false });
  for (let k = 0; k < 4; k++) mesh(box, G.box(0.2, 0.08, 0.2), 0xf6f1e4, { p: [-0.38 + k * 0.25, 0.06, 0.05 + (k % 2) * 0.06] }); // vắt hủ tiếu
  mesh(box, G.box(0.3, 0.07, 0.22), 0xf3efd6, { p: [-0.3, 0.45, -0.08] }); // giá
  mesh(box, G.ico(0.12, 1), 0x6fbf5f, { p: [0.05, 0.5, -0.05] }); // rau
  mesh(box, G.box(0.26, 0.06, 0.16), 0xc0453a, { p: [0.33, 0.45, 0.05] }); // xá xíu
  // Nồi nước lèo nhôm to lọt thỏm trong thân xe bên phải (chỉ nhô miệng nồi lên mặt inox), không nắp - thấy nước lèo:
  // lò than nằm trong thùng xe dưới nồi, cửa lò ở mặt sau (phía đầu bếp) lập loè
  const pot = group(g, { p: [0.8, 0, 0] });
  const RIM = 1.09;
  mesh(pot, new THREE.CylinderGeometry(0.34, 0.32, 0.5, 18, 1, true), toon(STEEL, { side: THREE.DoubleSide }), { p: [0, RIM - 0.25, 0] });
  mesh(pot, G.torus(0.34, 0.022, 6, 22), 0xaeb5bb, { p: [0, RIM, 0], r: [Math.PI / 2, 0, 0] }); // miệng nồi
  mesh(pot, G.cyl(0.33, 0.33, 0.01, 18), 0xc9853f, { p: [0, RIM - 0.07, 0], cast: false }); // nước lèo
  for (let k = 0; k < 7; k++) mesh(pot, G.cyl(0.035 + (k % 3) * 0.012, 0.035 + (k % 3) * 0.012, 0.004, 8), 0xe8b45a, { p: [Math.cos(k * 2.3) * 0.2, RIM - 0.063, Math.sin(k * 2.3) * 0.2], cast: false }); // váng mỡ
  for (let k = 0; k < 5; k++) mesh(pot, G.sphere(0.014, 5, 4), 0x5f9a3e, { p: [Math.cos(k * 1.7 + 1) * 0.14, RIM - 0.06, Math.sin(k * 1.7 + 1) * 0.14], cast: false }); // hành lá
  mesh(pot, G.capsule(0.05, 0.12), 0xeee1c4, { p: [-0.1, RIM - 0.055, 0.08], r: [Math.PI / 2, 0.6, 0], cast: false }); // khúc xương ống
  // Vá múc gác miệng nồi
  const ladle = group(pot, { p: [0.18, RIM - 0.04, -0.08], r: [0.0, 0.4, -0.75] });
  mesh(ladle, new THREE.SphereGeometry(0.06, 8, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0xb9bfc4, { cast: false });
  mesh(ladle, G.cyl(0.012, 0.012, 0.5, 6), 0xb9bfc4, { p: [0, 0.25, 0], cast: false });
  for (const sx of [-1, 1]) mesh(pot, G.torus(0.06, 0.015, 4, 10, Math.PI), 0x8a8f99, { p: [sx * 0.36, RIM - 0.03, 0], r: [0, Math.PI / 2, 0], cast: false }); // quai
  // Cửa lò than mặt sau xe
  mesh(pot, G.box(0.36, 0.2, 0.02), 0x2a2a2a, { p: [0, 0.52, -0.41], cast: false });
  const glow = mesh(pot, G.box(0.28, 0.12, 0.02), 0xff7a2e, { p: [0, 0.5, -0.415], cast: false });
  // Chồng tô, ống đũa, chai nước mắm / tương ớt ở mép trước
  for (let k = 0; k < 4; k++) mesh(g, G.cyl(0.09, 0.055, 0.06, 12), 0xffffff, { p: [0.05, 1.03 + k * 0.045, 0.3] });
  mesh(g, G.box(0.12, 0.18, 0.08), 0xd9b86a, { p: [1.38, 1.09, 0.3] });
  for (const [x, c] of [[1.38, 0xa0522d], [1.26, 0xd9342b]] as const) mesh(g, G.cyl(0.035, 0.035, 0.2, 8), c, { p: [x, 1.1, 0.1] });
  // Mái bạt cam trơn trên 2 cột inox sau xe, che chỗ đầu bếp đứng (lùi về sau để camera vẫn thấy mặt đầu bếp
  // và đồ trên xe), dốc nhẹ ra trước; mép trước uốn cong xuống, diềm lượn sóng trước + hai bên, dây bóng đèn tròn dưới mép
  const RW = 3.5;
  const RD = 1.2;
  const RH = 2.5;
  curvedAwning(g, L, RW, RH);
  return { g, glow, hot: [0.8, 1.15], roof: { w: RW, d: RD + 1.2, h: RH - 0.1 } };
}

/**
 * Mái bạt cam trơn (xe hủ tiếu, xe bánh mì) trên 2 cột inox ở hai đầu xe dài L, lùi về sau che chỗ đầu bếp đứng, dốc nhẹ ra
 * trước; mép trước uốn cong xuống, diềm lượn sóng trước + hai bên, dây bóng đèn tròn dưới mép. Rộng RW, cao RH.
 */
function curvedAwning(g: THREE.Group, L: number, RW: number, RH: number): void {
  const RD = 1.2;
  const RZ = -0.8;
  for (const sx of [-1, 1]) {
    mesh(g, G.cyl(0.025, 0.025, RH, 6), 0xb9c2c8, { p: [sx * (L / 2 + 0.02), RH / 2, -0.42] });
    mesh(g, G.cyl(0.02, 0.02, 0.8, 6), 0xb9c2c8, { p: [sx * (L / 2 + 0.02), RH - 0.05, RZ], r: [Math.PI / 2, 0, 0] }); // thanh đỡ mái
  }
  const roof = group(g, { p: [0, RH, RZ], r: [0.1, 0, 0] });
  const ORANGE = 0xf2862e;
  const TRIM = 0xd9691c;
  const canvas = toon(ORANGE, { side: THREE.DoubleSide });
  const CR = 0.3; // bán kính mép cong
  const flat = RD - CR;
  mesh(roof, G.box(RW, 0.03, flat), canvas, { p: [0, 0, -RD / 2 + flat / 2] });
  // Mép trước uốn cong xuống (1/4 ống trụ nằm ngang) + 2 nắp quạt hai đầu
  mesh(roof, new THREE.CylinderGeometry(CR, CR, RW, 18, 1, true, 0, Math.PI / 2), canvas, { p: [0, -CR, RD / 2 - CR], r: [0, 0, Math.PI / 2] });
  for (const sx of [-1, 1]) mesh(roof, new THREE.CircleGeometry(CR, 10, 0, Math.PI / 2), canvas, { p: [sx * RW / 2, -CR, RD / 2 - CR], r: [0, Math.PI / 2, 0], s: [1, 1, 1], cast: false });
  // Diềm lượn sóng: dọc mép trước (dưới mép cong) + dọc hai bên
  const n = 14;
  const scallop = new THREE.CylinderGeometry(0.09, 0.09, 0.025, 12, 1, false, -Math.PI / 2, Math.PI); // nửa đĩa (cong xuống)
  for (let i = 0; i < n; i++) mesh(roof, scallop, canvas, { p: [-RW / 2 + (i + 0.5) * (RW / n), -CR - 0.005, RD / 2], r: [Math.PI / 2, 0, 0], cast: false });
  mesh(roof, G.box(RW + 0.01, 0.04, 0.03), TRIM, { p: [0, -CR + 0.01, RD / 2 + 0.005], cast: false }); // viền
  const m = Math.round(flat / (RW / n));
  for (const sx of [-1, 1]) for (let i = 0; i < m; i++) mesh(roof, scallop, canvas, { p: [sx * (RW / 2 + 0.005), -0.005, -RD / 2 + (i + 0.5) * (flat / m)], r: [Math.PI / 2, 0, Math.PI / 2], cast: false });
  // Dây bóng đèn tròn võng dưới mép trước
  const bulb = toon(0xfff3d1, { emissive: 0xffd98a, emissiveIntensity: 0.5 });
  const nb = 9;
  for (let i = 0; i < nb; i++) {
    const u = (i + 0.5) / nb;
    const sag = Math.sin(u * Math.PI * 3) ** 2 * 0.08;
    const bx = -RW / 2 + 0.15 + u * (RW - 0.3);
    mesh(roof, G.cyl(0.006, 0.006, 0.08, 4), 0x2a2a2a, { p: [bx, -CR - 0.08 - sag, RD / 2 - 0.06], cast: false });
    mesh(roof, G.sphere(0.04, 8, 6), bulb, { p: [bx, -CR - 0.14 - sag, RD / 2 - 0.06], cast: false });
  }
}

/** Ghế đá ngoài bãi cỏ (khách chờ bàn ngồi, tối đa 4 người): tấm đá dài + hai chân đá + lưng tựa. Gốc ở tâm mặt đất, người ngồi nhìn về +z. */
export const STONE_BENCH = { len: 2.2, seat: 0.43, spots: [-0.75, -0.25, 0.25, 0.75] };
export function makeStoneBench(): THREE.Group {
  const g = new THREE.Group();
  const L = STONE_BENCH.len;
  const stone = 0xb9b6ae;
  const dark = 0x9a978f;
  for (const sx of [-1, 1]) {
    mesh(g, G.box(0.14, 0.34, 0.52), dark, { p: [sx * (L / 2 - 0.2), 0.17, 0] }); // chân đá
    mesh(g, G.box(0.1, 0.42, 0.1), dark, { p: [sx * (L / 2 - 0.2), 0.62, -0.25] }); // trụ lưng tựa
  }
  mesh(g, G.box(L, 0.1, 0.52), stone, { p: [0, STONE_BENCH.seat - 0.05, 0] }); // mặt ngồi
  mesh(g, G.box(L - 0.1, 0.22, 0.08), stone, { p: [0, 0.7, -0.27], r: [-0.12, 0, 0] }); // lưng tựa
  mesh(g, G.box(L + 0.04, 0.02, 0.56), 0xd2cfc6, { p: [0, STONE_BENCH.seat + 0.005, 0], cast: false }); // mép sáng mặt ngồi
  for (const [x, z] of [[-0.7, 0.1], [0.55, -0.12]]) mesh(g, G.cyl(0.07, 0.08, 0.01, 8), 0x8fb06a, { p: [x, STONE_BENCH.seat + 0.015, z], cast: false }); // đốm rêu
  return g;
}
