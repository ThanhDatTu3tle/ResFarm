import * as THREE from 'three';
import { hexSidewalk, paverSidewalk, slabSidewalk } from './floortex';
import { ledPanel } from './furniturekr';
import { signText } from './cuisine';
import type { Env, RainShelter } from './stage';
import { makeCharcoalGrill, makeSnailTable } from './snailstall';
import { plasticStool } from './streetcarts';
import { buildPlasticChair, buildPlasticTable } from './furniture';
import { G, group, mesh, toon, type V3 } from './toon';
import { CALM_CARTS, calmIf } from './calm';
import { clam, halfShell, snailShell } from './ingredients';
import { CURB_CART, type StreetCartKind } from '../../data';
import type { Pick } from './stage';
import { cartSwatch, type CartStyle } from '../../data/cartstyle';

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

/** Góc chất đồ sau xe ramen (thay chồng bàn ghế nhựa): ba thùng sake komodaru bó cói, chồng ghế hộp gỗ, rổ tre, thùng gỗ đựng tô. */
export function japanClutter(r: THREE.Object3D, x: number, z: number): void {
  const g = group(r, { p: [x, 0, z], r: [0, 0.1, 0] });
  const straw = 0xd9c07a;
  const barrel = (bx: number, by: number, bz: number) => {
    const b = group(g, { p: [bx, by, bz] });
    mesh(b, G.cyl(0.32, 0.3, 0.55, 14), 0xb08a58, { p: [0, 0.28, 0] });
    for (const y of [0.1, 0.46]) mesh(b, G.torus(0.315, 0.03, 4, 18), 0x4a3a2a, { p: [0, y, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(b, G.cyl(0.3, 0.3, 0.02, 14), 0xe2c98f, { p: [0, 0.56, 0], cast: false });
    for (let k = 0; k < 8; k++) mesh(b, G.cyl(0.02, 0.02, 0.5, 4), straw, { p: [Math.cos(k * 0.785) * 0.33, 0.28, Math.sin(k * 0.785) * 0.33], cast: false }); // bó cói
  };
  barrel(-0.5, 0, 0);
  barrel(0.2, 0, -0.1);
  barrel(-0.15, 0.55, -0.05);
  // Chồng ghế hộp gỗ (như ghế khách ngồi)
  for (let k = 0; k < 5; k++) mesh(g, G.box(0.4, 0.1, 0.4), k % 2 ? 0xa97c50 : 0xb98a58, { p: [0.95, 0.05 + k * 0.1, 0.05], r: [0, (k % 3) * 0.05, 0] });
  // Rổ tre bày tô + thùng gỗ đựng đồ
  const bk = group(g, { p: [0.9, 0, 0.6] });
  mesh(bk, G.cyl(0.26, 0.2, 0.3, 14), 0xc9a45e, { p: [0, 0.15, 0] });
  mesh(bk, G.torus(0.26, 0.02, 4, 16), 0xa7803f, { p: [0, 0.3, 0], r: [Math.PI / 2, 0, 0], cast: false });
  for (let k = 0; k < 3; k++) mesh(bk, G.cyl(0.11, 0.065, 0.075, 12), 0xb83a33, { p: [0, 0.2 + k * 0.05, 0], cast: false });
  mesh(g, G.box(0.5, 0.35, 0.4), 0x8a6a45, { p: [-0.1, 0.18, 0.6] });
  mesh(g, G.box(0.52, 0.04, 0.42), 0x5b4636, { p: [-0.1, 0.37, 0.6], cast: false });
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
  const light = new THREE.PointLight(0xffd08a, 0, 8, 1.4);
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
export function buildStreetGround(r: THREE.Object3D, d: StreetDims, mats: StreetMats, oldWall = false, japan = false, korea = false, calmed = false, fence = false): void {
  const { halfW, backZ, frontZ } = d;
  const depth = frontZ - backZ + 0.6;
  const cz = (frontZ + backZ) / 2;
  mesh(r, G.box(70, 0.2, 60), 0xb9d48a, { p: [0, -0.25, 0], cast: false }); // cỏ xa
  // Vỉa hè rộng hơn khu quán một chút + bó vỉa
  mesh(r, G.box(halfW * 2 + 3, 0.2, depth + 2.4), 0xcfcbc2, { p: [0, -0.1, cz - 0.6], cast: false });
  // Giai đoạn 15: vỉa hè trước quán rộng ra (SIDEWALK m) cho xe shipper đậu, người đi bộ; đường lùi ra xa
  mesh(r, G.box(70, 0.2, SIDEWALK), 0xcfcbc2, { p: [0, -0.1, frontZ + SIDEWALK / 2], cast: false });
  if (korea) paverSidewalk(r, 70, SIDEWALK - 0.12, frontZ + SIDEWALK / 2 - 0.06); // vỉa hè gạch block đỏ - xám kiểu Hàn
  else if (japan) slabSidewalk(r, 70, SIDEWALK - 0.12, frontZ + SIDEWALK / 2 - 0.06); // vỉa hè gạch block xám kiểu Nhật
  else hexSidewalk(r, 70, SIDEWALK - 0.12, frontZ + SIDEWALK / 2 - 0.06); // vỉa hè gạch lục giác bê tông xám
  mesh(r, G.box(70, 0.22, 0.25), japan || korea ? 0xd8d8da : 0xe6e2da, { p: [0, -0.05, frontZ + SIDEWALK], cast: false }); // bó vỉa
  mesh(r, G.box(70, 0.18, 7), japan || korea ? 0x4f5258 : 0x5c5f66, { p: [0, -0.14, frontZ + ROAD_MID], cast: false }); // lòng đường
  if (korea) {
    // Phố Hàn: vạch vàng đôi giữa đường, vạch trắng liền hai mép, dải gạch dẫn đường vàng dọc vỉa hè
    for (const dz of [-0.12, 0.12]) mesh(r, G.box(70, 0.02, 0.12), 0xf2c230, { p: [0, -0.04, frontZ + ROAD_MID + dz], cast: false });
    for (const dz of [-3.0, 3.0]) mesh(r, G.box(70, 0.02, 0.14), 0xf3f3f0, { p: [0, -0.04, frontZ + ROAD_MID + dz], cast: false });
    mesh(r, G.box(70, 0.012, 0.32), 0xf2c230, { p: [0, 0.01, frontZ + SIDEWALK - 0.55], cast: false });
    for (let x = -35; x < 35; x += 0.3) mesh(r, G.box(0.06, 0.02, 0.3), 0xd9a516, { p: [x, 0.02, frontZ + SIDEWALK - 0.55], cast: false });
  } else if (japan) {
    // Phố Nhật: vạch trắng liền hai mép đường, không có vạch đứt giữa
    for (const dz of [-3.0, 3.0]) mesh(r, G.box(70, 0.02, 0.14), 0xf3f3f0, { p: [0, -0.04, frontZ + ROAD_MID + dz], cast: false });
    // Dải gạch dẫn đường màu vàng (tenji) chạy dọc mép vỉa hè
    mesh(r, G.box(70, 0.012, 0.32), 0xf2c230, { p: [0, 0.01, frontZ + SIDEWALK - 0.45], cast: false });
    for (const dz of [-0.09, 0, 0.09]) mesh(r, G.box(70, 0.02, 0.03), 0xd9a516, { p: [0, 0.02, frontZ + SIDEWALK - 0.45 + dz], cast: false });
  } else {
    for (let x = -30; x <= 30; x += 3) mesh(r, G.box(1.4, 0.02, 0.15), 0xf3efe6, { p: [x, -0.04, frontZ + ROAD_MID], cast: false });
  }
  // Khu quán: nền lát ô 1 m (ron vữa kẻ theo lưới), không còn hình thoi giữa ô
  const w = halfW * 2;
  // Ô nền 1 m khớp lưới sắp xếp (gốc lưới = góc trái-trên mặt bằng: x = -halfW + 0.4, z = backZ + 0.7)
  const ox = -halfW + 0.4;
  const oz = backZ + 0.7;
  const z0 = backZ - 0.3;
  /** Các đoạn [a, b] chia khoảng [lo, hi] theo mốc origin + k·step (đoạn ở mép có thể ngắn hơn). */
  const cuts = (lo: number, hi: number, origin: number, step: number): [number, number][] => {
    const out: [number, number][] = [];
    let a = lo;
    for (let k = Math.floor((lo - origin) / step) + 1; origin + k * step < hi - 1e-6; k++) {
      out.push([a, origin + k * step]);
      a = origin + k * step;
    }
    out.push([a, hi]);
    return out;
  };
  if (korea) {
    // Sân bê tông kiểu quán lều pocha Hàn: bê tông xám đổ tấm 1.5 m (mạch cắt), vài vệt loang tối, một tấm bạt xanh lót góc
    mesh(r, G.box(w, 0.06, depth), 0x9c9a95, { p: [0, 0.0, cz], receive: true, cast: false });
    for (const [, x] of cuts(-halfW, halfW, ox, 1.5).slice(0, -1)) mesh(r, G.box(0.03, 0.01, depth), 0x7f7d78, { p: [x, 0.034, cz], cast: false });
    for (const [, z] of cuts(z0, z0 + depth, oz, 1.5).slice(0, -1)) mesh(r, G.box(w, 0.01, 0.03), 0x7f7d78, { p: [0, 0.034, z], cast: false });
    for (let k = 0; k < 9; k++) mesh(r, G.cyl(0.3 + (k % 3) * 0.2, 0.3 + (k % 3) * 0.2, 0.008, 12), 0x8d8b86, { p: [-halfW + ((k * 37) % 100) / 100 * w, 0.033, backZ + ((k * 61) % 100) / 100 * (depth - 0.6)], s: [1.4, 1, 1], cast: false });
  } else if (japan) {
    // Sân đá kiểu Nhật: các phiến đá xám lát lệch nhau, khe rải sỏi tối ở giữa, (không có đốm rêu)
    mesh(r, G.box(w, 0.06, depth), 0x7d7870, { p: [0, 0.0, cz], receive: true, cast: false });
    const tones = [0xa7a399, 0x9a968c, 0xb3afa4, 0x8f8b82, 0xa09c91];
    cuts(z0, z0 + depth, oz, 1).forEach(([za, zb], j) => {
      cuts(-halfW, halfW, ox + (j % 2 ? 0.5 : 0), 1).forEach(([xa, xb], i) => {
        const x0 = xa + 0.07;
        const x1 = xb - 0.07;
        if (x1 - x0 < 0.15 || zb - za < 0.15) return;
        mesh(r, G.box(x1 - x0, 0.03, zb - za - 0.14), tones[(i * 7 + j * 13) % tones.length], { p: [(x0 + x1) / 2, 0.035, (za + zb) / 2], cast: false, receive: true });
      });
    });
  } else {
  mesh(r, G.box(w, 0.06, depth), mats.floorA, { p: [0, 0.0, cz], receive: true, cast: false });
  const xs = cuts(-halfW, halfW, ox, 1);
  const zs = cuts(z0, z0 + depth, oz, 1);
  for (const [, x] of xs.slice(0, -1)) mesh(r, G.box(0.025, 0.01, depth), 0x8f8c86, { p: [x, 0.034, cz], cast: false });
  for (const [, z] of zs.slice(0, -1)) mesh(r, G.box(w, 0.01, 0.025), 0x8f8c86, { p: [0, 0.034, z], cast: false });
  }

  if (oldWall) {
    if (fence) buildFenceWall(r, d);
    else buildOldWall(r, d, calmed);
    return;
  }
  if (japan) {
    buildJapanWall(r, d);
    return;
  }
  if (korea) {
    buildKoreaRow(r, d);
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
 * Dãy nhà gỗ machiya sau xe ramen (hẻm Nhật): tường ván gỗ cháy sẫm trên chân tường vữa trắng, mái ngói xám đua ra,
 * cửa sổ chấn song gỗ dán giấy shoji, một cửa lùa có rèm noren, vài cây thông bonsai to trước tường.
 */
function buildJapanWall(r: THREE.Object3D, d: StreetDims): void {
  const z = d.backZ - 0.55;
  const W = d.halfW * 2 + 14;
  const H = 3.2;
  mesh(r, G.box(W, H, 0.3), 0x3d312a, { p: [0, H / 2, z] });
  for (let x = -W / 2 + 0.2; x < W / 2; x += 0.4) mesh(r, G.box(0.03, H - 0.7, 0.02), 0x2a201b, { p: [x, 0.7 + (H - 0.7) / 2, z + 0.16], cast: false }); // khe ván đứng
  mesh(r, G.box(W - 0.04, 0.7, 0.34), 0xe9e3d3, { p: [0, 0.35, z + 0.01] }); // chân tường vữa trắng (ngắn hơn tường 2 cm mỗi đầu: khỏi trùng mặt)
  mesh(r, G.box(W - 0.08, 0.06, 0.36), 0x6b5a48, { p: [0, 0.72, z + 0.01], cast: false });
  // Mái ngói xám đua ra phía trước, hai dốc thoải
  mesh(r, G.box(W + 0.06, 0.14, 1.2), 0x4a5260, { p: [0, H + 0.1, z + 0.35], r: [0.18, 0, 0] });
  for (let x = -W / 2; x < W / 2; x += 0.5) mesh(r, G.box(0.04, 0.08, 1.2), 0x373e49, { p: [x, H + 0.2, z + 0.35], r: [0.18, 0, 0], cast: false });
  mesh(r, G.box(W - 0.04, 0.1, 0.18), 0x5b4636, { p: [0, H - 0.05, z + 0.9], cast: false }); // đòn mép mái
  // Cửa sổ chấn song gỗ + shoji sáng đèn, cửa lùa có rèm noren
  const lit = toon(0xfff1d6, { emissive: 0xffc977, emissiveIntensity: 0.25 });
  const f = z + 0.16;
  for (const x of [-d.halfW + 1.4, -d.halfW + 5.2, d.halfW - 1.8]) {
    mesh(r, G.box(1.3, 0.95, 0.04), lit, { p: [x, 1.9, f], cast: false });
    for (let k = -2; k <= 2; k++) mesh(r, G.box(0.03, 0.95, 0.05), 0x2a201b, { p: [x + k * 0.26, 1.9, f + 0.02], cast: false });
    for (const y of [1.6, 1.9, 2.2]) mesh(r, G.box(1.34, 0.03, 0.05), 0x2a201b, { p: [x, y, f + 0.02], cast: false });
  }
  const dx = d.halfW - 5.4;
  mesh(r, G.box(1.5, 2.2, 0.05), 0x8a6a45, { p: [dx, 1.1, f], cast: false });
  for (const k of [-1, 0, 1]) mesh(r, G.box(0.03, 2.2, 0.06), 0x5b4636, { p: [dx + k * 0.37, 1.1, f + 0.02], cast: false });
  mesh(r, G.box(1.1, 0.5, 0.02), 0x2f3f75, { p: [dx, 1.75, f + 0.08], cast: false }); // noren xanh chàm
  // Thông bonsai to cạnh tường
  for (const x of [-d.halfW - 1.2, d.halfW + 1.4]) {
    const t = group(r, { p: [x, 0, z + 1.4] });
    mesh(t, G.cyl(0.12, 0.18, 1.6, 8), 0x5b4636, { p: [0, 0.8, 0], r: [0, 0, 0.1] });
    for (const [px, py, s] of [[0, 1.9, 0.85], [-0.45, 1.5, 0.6], [0.5, 1.35, 0.55]] as const) mesh(t, G.ico(s, 1), 0x3f7a4a, { p: [px, py, 0], s: [1.3, 0.55, 1] });
  }
}

/** Biển hiệu chữ Hàn nằm ngang: tấm màu bg, chữ fg (dùng ledPanel kiểu ngang - vẽ canvas riêng). */
function hangulBoard(r: THREE.Object3D, text: string, bg: number, fg: string, w: number, h: number, p: [number, number, number], glow = false): void {
  const b = group(r, { p });
  mesh(b, G.box(w, h, 0.1), bg);
  const t = signText(text, fg, w * 0.86, h * 0.7, glow);
  t.position.z = 0.055;
  b.add(t);
}

/**
 * Dãy nhà phố Hàn sau xe tokbokki (hẻm Seoul): nhà 2 - 3 tầng sát nhau - gạch đỏ (villa), ốp gạch men trắng, sơn be; tầng
 * trệt là tiệm có kính sáng đèn + biển chữ Hàn (치킨 호프, 노래방, 편의점, 분식, 고깃집, 24시 해장국), có nhà cửa cuốn; tầng
 * trên cửa sổ khung nhôm, cục nóng máy lạnh, biển LED dọc chìa ra ở góc nhà; dây điện võng ngang trước mặt tiền.
 */
function buildKoreaRow(r: THREE.Object3D, d: StreetDims): void {
  const z = d.backZ - 1.2;
  const W = d.halfW * 2 + 16;
  const lit = toon(0xfff1d0, { emissive: 0xffd08a, emissiveIntensity: 0.3 });
  const shops: [string, number, string][] = [
    ['치킨 호프', 0xf2c230, '#c8302a'],
    ['노래방', 0x2f3c8f, '#ff7ab8'],
    ['편의점', 0x2f9a5a, '#ffffff'],
    ['분식', 0xc8302a, '#fff3d6'],
    ['고깃집', 0x3a2a20, '#f2c230'],
    ['24시 해장국', 0xffffff, '#c8302a'],
    ['PC방', 0x1e1e24, '#5fd0ff'],
  ];
  const facades = [0xa8553f, 0xe8e4dc, 0xd9c7a6, 0x9a4a38, 0xcfd3d6, 0xb86a4a, 0xe2d6c0];
  const vert: [string, string, string][] = [['노래방', '#2f3c8f', '#ff9ad0'], ['맛집', '#c8302a', '#fff3d6'], ['호프', '#f2c230', '#3a2a20'], ['모텔', '#1e1e24', '#ff5fa2']];
  let x = -W / 2;
  let i = 0;
  while (x < W / 2) {
    const bw = 3.4 + ((i * 7) % 5) * 0.3;
    const floors = 2 + (i % 3 === 1 ? 1 : 0);
    const H = floors * 2.7 + 0.3;
    const cx = x + bw / 2;
    const col = facades[i % facades.length];
    const house = group(r, { p: [cx, 0, z] });
    mesh(house, G.box(bw - 0.04, H, 2.2), col, { p: [0, H / 2, -0.8] });
    if (col === 0xa8553f || col === 0x9a4a38 || col === 0xb86a4a) for (let k = 1; k < H / 0.3; k++) mesh(house, G.box(bw - 0.03, 0.015, 0.01), 0x7a3a2a, { p: [0, k * 0.3, 0.305], cast: false }); // mạch gạch
    mesh(house, G.box(bw + 0.02, 0.18, 2.3), 0x6f6a64, { p: [0, H + 0.09, -0.8], cast: false }); // gờ mái bằng
    // Tầng trệt: tiệm kính sáng hoặc cửa cuốn, biển chữ Hàn ngang trên cửa
    const [name, bg, fg] = shops[i % shops.length];
    if (i % 4 === 3) {
      mesh(house, G.box(bw - 0.6, 2.1, 0.05), 0xb9bec4, { p: [0, 1.05, 0.33] });
      for (let k = 0; k < 8; k++) mesh(house, G.box(bw - 0.6, 0.03, 0.07), 0x9aa1a8, { p: [0, 0.2 + k * 0.25, 0.35], cast: false });
    } else {
      mesh(house, G.box(bw - 0.6, 2.0, 0.05), lit, { p: [0, 1.0, 0.33], cast: false });
      for (const k of [-1, 0, 1]) mesh(house, G.box(0.05, 2.0, 0.07), 0x5a5f66, { p: [k * (bw - 0.6) / 3, 1.0, 0.35], cast: false });
      mesh(house, G.box(bw - 0.6, 0.05, 0.07), 0x5a5f66, { p: [0, 2.0, 0.35], cast: false });
    }
    hangulBoard(house, name, bg, fg, bw - 0.4, 0.55, [0, 2.45, 0.36]);
    // Tầng trên: cửa sổ khung nhôm + cục nóng máy lạnh
    for (let f = 1; f < floors; f++) {
      const y = f * 2.7 + 1.2;
      for (const wx of [-bw / 4, bw / 4]) {
        mesh(house, G.box(1.0, 1.0, 0.04), (i + f) % 3 ? 0x9fc3d9 : lit, { p: [wx, y, 0.32], cast: false });
        mesh(house, G.box(1.08, 0.06, 0.08), 0xd9dde0, { p: [wx, y - 0.53, 0.34], cast: false });
        mesh(house, G.box(0.04, 1.0, 0.06), 0xd9dde0, { p: [wx, y, 0.34], cast: false });
      }
      mesh(house, G.box(0.6, 0.42, 0.3), 0xe8e8e4, { p: [bw / 4 + 0.1, y - 0.9, 0.5] }); // cục nóng
      mesh(house, G.cyl(0.15, 0.15, 0.02, 12), 0x6a6e72, { p: [bw / 4 + 0.1, y - 0.9, 0.66], r: [Math.PI / 2, 0, 0], cast: false });
    }
    // Biển LED dọc chìa ra ở góc nhà (cách nhà một)
    if (i % 2 === 0) {
      const [t, b, f] = vert[(i / 2) % vert.length];
      const sg = group(house, { p: [bw / 2 - 0.15, Math.min(H - 1.0, 4.2), 0.7] });
      mesh(sg, G.box(0.54, 1.74, 0.1), 0x1c1d21);
      mesh(sg, new THREE.PlaneGeometry(0.48, 1.64), ledPanel(t, b, f), { p: [0, 0, 0.055], cast: false, receive: false });
      for (const y of [-0.6, 0.6]) mesh(sg, G.box(0.05, 0.05, 0.4), 0x5a5f66, { p: [0, y, -0.25], cast: false });
    }
    x += bw;
    i++;
  }
  // Dây điện võng ngang trước dãy nhà
  for (const y of [5.4, 5.6, 5.75]) for (let k = 0; k < 14; k++) {
    const x0 = -W / 2 + (k + 0.5) * (W / 14);
    mesh(r, G.cyl(0.01, 0.01, W / 14 + 0.05, 4), 0x2a2a2a, { p: [x0, y - Math.sin(((k % 2) + 0.5) * 1.5) * 0.12, z + 0.9], r: [0, 0, Math.PI / 2], cast: false });
  }
}

/** Góc chất đồ sau xe tokbokki: két soju xanh lá chồng có chai, chồng ghế nhựa đỏ, thùng xốp trắng, thau nhựa xanh, bình gas. */
export function koreaClutter(r: THREE.Object3D, x: number, z: number): void {
  const g = group(r, { p: [x, 0, z], r: [0, 0.1, 0] });
  const crate = (cx: number, cy: number, cz: number, ry = 0) => {
    const c = group(g, { p: [cx, cy, cz], r: [0, ry, 0] });
    mesh(c, G.box(0.5, 0.26, 0.36), 0x2f8f5a, { p: [0, 0.13, 0] });
    mesh(c, G.box(0.46, 0.2, 0.32), 0x1f6f44, { p: [0, 0.15, 0], cast: false });
    for (let k = 0; k < 6; k++) mesh(c, G.cyl(0.035, 0.04, 0.22, 8), 0x5fd08a, { p: [-0.16 + (k % 3) * 0.16, 0.3, k < 3 ? -0.08 : 0.08], cast: false });
  };
  crate(-0.55, 0, 0);
  crate(-0.55, 0.27, 0.02, 0.08);
  crate(-0.05, 0, -0.05, -0.1);
  // Chồng ghế nhựa đỏ không tựa
  for (let k = 0; k < 7; k++) mesh(g, G.cyl(0.17, 0.2, 0.1, 4), 0xd9342b, { p: [0.65, 0.05 + k * 0.08, 0.1], r: [0, Math.PI / 4 + (k % 2) * 0.05, 0] });
  // Thùng xốp trắng + thau xanh + bình gas
  mesh(g, G.box(0.55, 0.32, 0.38), 0xf3f1ea, { p: [0.15, 0.16, 0.6] });
  mesh(g, G.box(0.57, 0.04, 0.4), 0xe6e3da, { p: [0.15, 0.34, 0.6], cast: false });
  mesh(g, G.cyl(0.3, 0.24, 0.2, 16), 0x3f8fd9, { p: [-0.5, 0.1, 0.6] });
  mesh(g, G.torus(0.3, 0.02, 4, 16), 0x2f6fb9, { p: [-0.5, 0.2, 0.6], r: [Math.PI / 2, 0, 0], cast: false });
  mesh(g, G.cyl(0.12, 0.12, 0.42, 12), 0xd9d9d4, { p: [0.95, 0.21, 0.55] });
  mesh(g, G.cyl(0.05, 0.05, 0.08, 8), 0x3a3a3a, { p: [0.95, 0.46, 0.55], cast: false });
}

/** Bàn pocha: mặt inox tròn có vành, chân trụ giữa + chân chữ thập. Gốc ở tâm đất, mặt cao top. */
export function buildPochaTable(g: THREE.Object3D, w: number, d: number, top: number, seed = 1): void {
  const r = Math.min(w, d) / 2 - 0.04;
  const t = group(g, { r: [0, seed * 0.7, 0] });
  mesh(t, G.cyl(r, r, 0.03, 22), 0xc9d3dc, { p: [0, top - 0.015, 0] });
  mesh(t, G.torus(r, 0.018, 5, 24), 0xaab6c2, { p: [0, top - 0.02, 0], r: [Math.PI / 2, 0, 0], cast: false });
  mesh(t, G.cyl(0.05, 0.05, top - 0.03, 10), 0x8a949e, { p: [0, (top - 0.03) / 2, 0] });
  for (const a of [0, Math.PI / 2]) mesh(t, G.box(r * 1.5, 0.04, 0.06), 0x6f7a84, { p: [0, 0.02, 0], r: [0, a + 0.4, 0] });
  // Đồ trên bàn: chai soju xanh + 2 ly nhỏ
  mesh(t, G.cyl(0.035, 0.04, 0.22, 8), 0x5fd08a, { p: [r * 0.45, top + 0.11, -r * 0.3], cast: false });
  for (const s of [-1, 1]) mesh(t, G.cyl(0.025, 0.02, 0.05, 8), toon(0xeef4f6, { transparent: true, opacity: 0.6 }), { p: [s * r * 0.3, top + 0.025, r * 0.35], cast: false });
}

/** Ghế đẩu nhựa đỏ không tựa (quán pocha). */
export function buildPochaStool(chair: THREE.Object3D, seed = 1): void {
  const c = group(chair, { r: [0, Math.PI / 4 + (seed % 3) * 0.1, 0] });
  const H = 0.42;
  mesh(c, G.cyl(0.15, 0.21, H - 0.04, 4), seed % 5 === 0 ? 0x3f7fd9 : 0xd9342b, { p: [0, (H - 0.04) / 2, 0] });
  mesh(c, G.cyl(0.18, 0.17, 0.04, 4), seed % 5 === 0 ? 0x2f6fb9 : 0xb52a22, { p: [0, H - 0.02, 0] });
}

/**
 * Hàng rào sắt sau xe hủ tiếu (theo mô hình góc hẻm): trụ bê tông xám cũ có mũ chóp, rào sắt đen có mũi nhọn + hoa văn tròn,
 * chân rào xây gạch thấp, tấm bạt xanh vắt trên rào, giỏ nhựa đỏ + nồi treo, vài tờ quảng cáo dán trên trụ; sau rào là tán cây xanh.
 * Cao 2,8 m (bằng tường cũ) để đèn vàng gắn tường (oldWallLamps) vẫn bám vào thanh rào trên.
 */
function buildFenceWall(r: THREE.Object3D, d: StreetDims): void {
  const z = d.backZ - 0.55;
  const W = d.halfW * 2 + 14;
  const H = 2.8;
  const IRON = 0x2b3a34;
  const CONC = 0x9a9890;
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // Chân rào xây thấp + gờ
  mesh(r, G.box(W, 0.6, 0.3), 0xa9a590, { p: [0, 0.3, z] });
  mesh(r, G.box(W, 0.07, 0.36), 0x8f8a78, { p: [0, 0.63, z], cast: false });
  // Hai thanh ngang (dưới + trên) và thanh ngang giữa
  for (const y of [0.78, 1.7, H - 0.05]) mesh(r, G.box(W, 0.07, 0.08), IRON, { p: [0, y, z], cast: false });
  // Chấn song đứng + mũi nhọn; mỗi khoảng có vòng tròn hoa văn giữa hai thanh ngang
  const pitch = 0.22;
  for (let x = -W / 2 + 0.2; x < W / 2; x += pitch) {
    mesh(r, G.box(0.035, H - 0.7, 0.035), IRON, { p: [x, 0.7 + (H - 0.7) / 2, z], cast: false });
    mesh(r, G.cone(0.04, 0.14, 4), IRON, { p: [x, H + 0.05, z], cast: false });
  }
  const pillarXs: number[] = [];
  for (let x = -W / 2 + 1; x < W / 2; x += 4.2) pillarXs.push(x);
  for (let i = 0; i + 1 < pillarXs.length; i++) {
    const cx = (pillarXs[i] + pillarXs[i + 1]) / 2;
    mesh(r, G.torus(0.3, 0.025, 4, 12), IRON, { p: [cx - 0.55, 1.25, z + 0.02], cast: false });
    mesh(r, G.torus(0.3, 0.025, 4, 12), IRON, { p: [cx + 0.55, 1.25, z + 0.02], cast: false });
    mesh(r, G.torus(0.22, 0.025, 4, 12), IRON, { p: [cx, 2.2, z + 0.02], cast: false });
  }
  // Trụ bê tông: thân vuông có chân loe, mũ chóp, vết ố; tờ quảng cáo dán
  for (const [i, x] of pillarXs.entries()) {
    mesh(r, G.box(0.55, 3.1, 0.5), CONC, { p: [x, 1.55, z] });
    mesh(r, G.box(0.7, 0.35, 0.62), 0x85837c, { p: [x, 0.175, z] });
    mesh(r, G.box(0.66, 0.12, 0.6), 0xb4b2aa, { p: [x, 3.12, z] });
    mesh(r, G.cone(0.42, 0.3, 4), 0x8a8880, { p: [x, 3.33, z], r: [0, Math.PI / 4, 0] });
    mesh(r, G.box(0.2, 0.28, 0.01), i % 2 ? 0xf2e6a0 : 0xd6e4f2, { p: [x + 0.08, 1.6 + (i % 3) * 0.25, z + 0.255], cast: false });
    mesh(r, G.box(0.14, 0.2, 0.01), 0xe8a2a2, { p: [x - 0.12, 2.1, z + 0.255], cast: false });
    mesh(r, G.box(0.3, 0.5, 0.012), 0x7d8a5a, { p: [x - 0.1, 0.55, z + 0.256], cast: false }); // rêu chân trụ
  }
  // Tấm bạt xanh vắt trên rào (hai mảng nghiêng, một mảng rủ xuống) + chiếc dù xanh cụp dựa rào
  const tx = pillarXs[Math.min(2, pillarXs.length - 1)] + 1.9;
  mesh(r, G.box(1.9, 0.06, 0.6), 0x2f5da8, { p: [tx, H - 0.05, z + 0.12], r: [0.15, 0, 0.03] });
  mesh(r, G.box(0.8, 0.9, 0.04), 0x2a5299, { p: [tx - 0.5, H - 0.55, z + 0.2], r: [0.12, 0, 0.08] });
  mesh(r, G.box(0.5, 0.6, 0.04), 0x3a6ab8, { p: [tx + 0.5, H - 0.4, z + 0.2], r: [0.1, 0, -0.1] });
  const um = group(r, { p: [tx + 1.7, 0, z + 0.3], r: [0, 0, 0.04] });
  mesh(um, G.cyl(0.07, 0.11, 2.3, 6), 0x1f2f55, { p: [0, 1.25, 0] });
  mesh(um, G.cone(0.14, 0.45, 6), 0x1a2848, { p: [0, 2.55, 0] });
  // Giỏ nhựa đỏ, nồi chảo, rổ xanh treo trên rào
  const hang = [{ x: pillarXs[1] + 1.3, kind: 'basket' }, { x: pillarXs[1] + 2.3, kind: 'pot' }, { x: pillarXs[3] + 1.1, kind: 'basket' }, { x: pillarXs[3] + 2.2, kind: 'pan' }];
  for (const h of hang) {
    if (h.x > W / 2 - 1) continue;
    const g = group(r, { p: [h.x, 1.7, z + 0.1] });
    mesh(g, G.cyl(0.006, 0.006, 0.25, 4), 0x333333, { p: [0, 0.1, 0], cast: false });
    if (h.kind === 'basket') {
      mesh(g, G.box(0.36, 0.28, 0.24), 0xd2342f, { p: [0, -0.1, 0.05] });
      mesh(g, G.box(0.3, 0.2, 0.01), 0xb52a26, { p: [0, -0.1, 0.18], cast: false });
      mesh(g, G.torus(0.14, 0.015, 4, 10, Math.PI), 0xb52a26, { p: [0, 0.04, 0.05], cast: false });
    } else if (h.kind === 'pot') {
      mesh(g, G.cyl(0.2, 0.17, 0.26, 8), 0x5a5f66, { p: [0, -0.1, 0.05] });
      mesh(g, G.cyl(0.21, 0.21, 0.03, 8), 0x7b8087, { p: [0, 0.04, 0.05] });
    } else {
      mesh(g, G.cyl(0.26, 0.24, 0.07, 10), 0x3e4146, { p: [0, -0.1, 0.05], r: [Math.PI / 2, 0, 0] });
      mesh(g, G.cyl(0.02, 0.02, 0.3, 5), 0x3e4146, { p: [0.28, -0.1, 0.05], r: [0, 0, Math.PI / 2] });
    }
  }
  // Tán cây xanh sau rào (rậm hơn, lộ ra qua các thanh), vài cây thân nâu
  for (let k = 0; k < 18; k++) {
    const x = -W / 2 + (k + 0.5) * (W / 18) + (rnd() - 0.5) * 0.8;
    const s = 0.9 + rnd() * 0.8;
    const y = 1.6 + rnd() * 1.6;
    mesh(r, G.ico(s, 1), k % 3 ? 0x5f9e3e : 0x4f8a36, { p: [x, y, z - 0.8 - rnd() * 0.7], s: [1.3, 0.95, 1] });
    if (k % 4 === 0) mesh(r, G.cyl(0.12, 0.16, y, 6), 0x6b4a2f, { p: [x, y / 2, z - 0.9] });
  }
  for (let k = 0; k < 7; k++) mesh(r, G.sphere(0.07 + rnd() * 0.05, 6, 5), rnd() < 0.6 ? 0xd9559a : 0xb86ac9, { p: [-W / 2 + rnd() * W, 2.5 + rnd() * 1.2, z - 0.35 + rnd() * 0.2], cast: false });
}

/**
 * Bức tường cũ sau quán xe đẩy (hẻm Sài Gòn): tường vôi vàng loang ố, chân tường xám rêu, gờ chỉ trắng trên đỉnh, mảng vữa
 * bong lộ gạch, vệt nước chảy; sau tường là tán cây + giàn hoa giấy hồng trùm qua đỉnh tường, lưới B40 trên gờ.
 */
function buildOldWall(r: THREE.Object3D, d: StreetDims, calmed = false): void {
  // calmed: thử bảng màu dịu (art bible §3.1, calm.ts) - tường là mặt lớn
  const wc = (hex: number) => calmIf(calmed, hex, 'large');
  const z = d.backZ - 0.55;
  const W = d.halfW * 2 + 14;
  const H = 3.0;
  const YEL = wc(0xf0c24f);
  mesh(r, G.box(W, H, 0.3), YEL, { p: [0, H / 2, z] });
  mesh(r, G.box(W - 0.04, 0.55, 0.34), 0xa9a28a, { p: [0, 0.275, z + 0.01] }); // chân tường xám (ngắn hơn tường 2 cm mỗi đầu: khỏi trùng mặt đầu tường)
  mesh(r, G.box(W - 0.08, 0.06, 0.36), 0x8f8a76, { p: [0, 0.56, z + 0.01], cast: false });
  mesh(r, G.box(W, 0.16, 0.5), 0xf3efe6, { p: [0, H + 0.08, z] }); // gờ chỉ trắng
  mesh(r, G.box(W - 0.12, 0.05, 0.42), 0xd9d4c8, { p: [0, H - 0.05, z + 0.04], cast: false });
  const f = z + 0.156;
  let seed = 5;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // Loang ố: mảng vàng sẫm / cam nhạt to nhỏ, vệt nước chảy dọc từ gờ xuống
  for (let k = 0; k < 9; k++) {
    const w = 0.4 + rnd() * 1.6;
    const h = 0.3 + rnd() * 1.1;
    mesh(r, G.box(w, h, 0.01), rnd() < 0.5 ? wc(0xe2ae3e) : wc(0xf5cf6a), { p: [-W / 2 + rnd() * W, 0.8 + rnd() * (H - 1.2), f], cast: false });
  }
  for (let k = 0; k < 5; k++) {
    const h = 0.5 + rnd() * 1.3;
    mesh(r, G.box(0.06 + rnd() * 0.1, h, 0.012), wc(0xc99a3a), { p: [-W / 2 + rnd() * W, H - 0.1 - h / 2, f + 0.002], cast: false });
  }
  // Vữa bong lộ gạch đỏ
  for (let k = 0; k < 2; k++) {
    const x = -W / 2 + 2 + rnd() * (W - 4);
    const y = 0.9 + rnd() * 1.4;
    mesh(r, G.box(0.55, 0.36, 0.012), 0xe8dcc0, { p: [x, y, f + 0.003], cast: false });
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) mesh(r, G.box(0.2, 0.09, 0.02), 0xb5573a, { p: [x - 0.16 + i * 0.16 + (j % 2) * 0.08, y - 0.07 + j * 0.13, f + 0.006], cast: false });
  }
  // Rêu xanh xám dưới chân tường
  for (let k = 0; k < 9; k++) mesh(r, G.box(0.2 + rnd() * 0.5, 0.12 + rnd() * 0.2, 0.012), rnd() < 0.5 ? 0x7d8a5a : 0x8f9470, { p: [-W / 2 + rnd() * W, 0.35 + rnd() * 0.3, f + 0.03], cast: false });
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
    for (let i = 0; i < 2; i++) mesh(r, G.sphere(0.09 + rnd() * 0.07, 6, 5), rnd() < 0.6 ? 0xd9559a : 0xb86ac9, { p: [x + (rnd() - 0.5) * 1.6, y - 0.2 + (rnd() - 0.5) * 0.9, z - 0.3 + rnd() * 0.25], cast: false });
  }
  // Nhánh hoa giấy rủ xuống mặt tường
  for (let k = 0; k < 2; k++) {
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
export function oldWallLamps(r: THREE.Object3D, d: StreetDims, count = 5): (night: number) => void {
  const z = d.backZ - 0.55 + 0.16;
  const bulb = toon(0xfff0b8, { emissive: 0xffc24a, emissiveIntensity: 0.15 });
  const xs = [-d.halfW + 0.9, -d.halfW * 0.45, 0, d.halfW * 0.45, d.halfW - 0.9];
  // Thứ tự có đèn: mặc định 2 bóng hai bên giữa, mua thêm thì thêm bóng giữa rồi hai đầu
  const shown = [1, 3, 2, 0, 4].slice(0, Math.max(0, Math.min(5, count))).map((i) => xs[i]);
  for (const x of shown) {
    const g = group(r, { p: [x, 2.55, z] });
    g.userData.pick = { type: 'lamp', id: String(x) } satisfies Pick; // bấm bóng đèn: mở bảng mua thêm bóng
    mesh(g, G.box(0.24, 0.32, 0.05), 0x4a4f56, { p: [0, 0, 0.02] }); // đế bắt vít
    mesh(g, G.cyl(0.03, 0.03, 0.55, 6), 0x3a3f46, { p: [0, 0.12, 0.28], r: [Math.PI / 2 - 0.35, 0, 0] }); // cần sắt
    mesh(g, G.cone(0.34, 0.24, 14), 0x2f6f4f, { p: [0, 0.18, 0.55] }); // chụp đèn tôn xanh
    mesh(g, G.cyl(0.33, 0.33, 0.02, 14), 0xf3efe6, { p: [0, 0.06, 0.55], cast: false });
    mesh(g, G.sphere(0.17, 12, 10), bulb, { p: [0, -0.02, 0.55], cast: false });
  }
  const lights = [xs[1], xs[2], xs[3]].filter((x) => shown.includes(x)).map((x) => {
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
export function buildStreetKitchen(r: THREE.Object3D, d: StreetDims, mats: StreetMats, chefs: number, shelter: RainShelter, tier = 1, kind: 'snail' | StreetCartKind = 'snail', extra: StreetExtra = {}, unit: THREE.Object3D = r): (env: Env, dt: number) => void {
  // Xe ốc dạo dùng luôn sạp ốc (bàn inox rổ ốc + bếp ga chảo xào + bếp nướng than) - đẹp hơn xe gỗ
  if (kind !== 'snail' && kind !== 'oc') return buildStreetCart(r, d, chefs, shelter, kind, extra, unit);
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
  // Xe ốc dạo: người chơi chọn màu mái sạp ở bảng tuỳ chỉnh xe (chưa chọn thì theo "Sơn tường" như Quán Ốc)
  const paint = kind === 'oc' && extra.style?.awning ? cartSwatch(extra.style, 'awning', 'oc') : null;
  const stripeA: THREE.Material = paint ? toon(paint.color) : mats.wall;
  const stripeB: THREE.Material = paint ? toon(paint.accent) : mats.trim;
  for (let i = 0; i < stripes; i++) {
    mesh(r, G.box(sw, 0.06, z2 - z1 + 0.8), i % 2 ? stripeB : stripeA, { p: [x1 - 0.3 + (i + 0.5) * sw, top + 0.05, (z1 + z2) / 2], r: [-0.06, 0, 0], cast: true });
  }
  // Diềm lượn sóng
  for (let i = 0; i < stripes * 2; i++) {
    mesh(r, G.cyl(0.2, 0.2, 0.04, 10, ), i % 2 ? stripeB : stripeA, { p: [x1 - 0.3 + (i + 0.5) * (sw / 2), top - 0.12, z2 + 0.42], r: [Math.PI / 2, 0, 0], s: [0.65, 1, 1], cast: false });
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
  if (kind === 'oc') table.g.userData.pick = { type: 'cart', id: kind } satisfies Pick; // bấm bàn ốc: mở bảng tuỳ chỉnh màu mái
  unit.add(table.g); // quầy bếp nằm trong khối `unit` (dời được ở xe ốc dạo); mái dù ở trên vẫn đứng yên

  // ---- Bếp nướng than (bếp phó): than hồng, lưỡi lửa liếm qua vỉ, tàn lửa bay
  const grill = makeCharcoalGrill();
  grill.g.position.set(s.grill.x, 0, s.grill.z);
  if (kind === 'oc') grill.g.userData.pick = { type: 'cart', id: kind } satisfies Pick; // bấm bếp nướng cũng chọn quầy bếp
  unit.add(grill.g);
  // Thùng đá cạnh bếp nướng
  mesh(unit, G.box(0.6, 0.45, 0.45), 0xffffff, { p: [s.grill.x + 1.05, 0.23, s.grill.z - 0.5] });
  mesh(unit, G.box(0.62, 0.05, 0.47), 0x3f7fd9, { p: [s.grill.x + 1.05, 0.47, s.grill.z - 0.5], cast: false });

  // ---- Đầu bếp thứ 4: bàn sơ chế inox nhỏ bên phải, có rổ ốc đang lặt
  for (let i = 3; i < Math.min(chefs, s.chefs.length); i++) {
    const c = s.chefs[i];
    const t = group(unit, { p: [c.x, 0, c.z + 0.9] });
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
    awnK += (0 - awnK) * step; // mái không còn tự kéo ra che sân: bàn nào muốn tránh mưa thì phải dựng dù (umbrellas.ts)
    void dt;
    awning.visible = awnK > 0.02;
    awning.scale.z = Math.max(0.02, awnK);
    // Mái kéo ra thì phía trước quán (vỉa hè, lòng đường) cũng không mưa: chỉ mưa hai bên trái / phải
    shelter.z2 = Math.max(z2 + 0.4, awnStart + (d.frontZ + ROAD_MID - 0.4 - awnStart) * awnK);
    awnA.color.copy(((paint ? stripeA : mats.wall) as THREE.MeshToonMaterial).color);
    awnB.color.copy(((paint ? stripeB : mats.trim) as THREE.MeshToonMaterial).color);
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
function buildStreetCart(r: THREE.Object3D, d: StreetDims, chefs: number, shelter: RainShelter, kind: StreetCartKind, extra: StreetExtra, unit: THREE.Object3D = r): (env: Env, dt: number) => void {
  // `unit`: khối xe dời / xoay được (xe + dù + bàn sơ chế + hơi bốc); cột điện / cột đèn nằm ở `r` (bối cảnh cố định)
  const s = streetSpots(d, kind);
  const made = makeStreetCart(kind, extra.style);
  const cart = made.g;
  cart.position.set(s.cart.x, 0, s.cart.z);
  if (kind === 'banhmi' || kind === 'hutieu') cart.userData.pick = { type: 'cart', id: kind } satisfies Pick; // bấm xe: mở bảng tuỳ chỉnh màu bên phải
  unit.add(cart);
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
  if (kind === 'banhmi' || kind === 'ramen' || kind === 'yakitori' || kind === 'takoyaki' || kind === 'tteokbokki') {
    const sg = s.sign(1);
    streetLamp = streetLampPost(r, sg.x - 0.05, sg.z - 0.6);
  }
  // Xe ốc: bếp nướng than chân cao bên phải xe (chỗ bếp phó đứng)
  const grill = kind === 'oc' ? makeCharcoalGrill() : null;
  if (grill) {
    grill.g.position.set(s.grill.x, 0, s.grill.z);
    unit.add(grill.g);
  }

  // Dù lớn che xe (xe có mái bạt riêng thì mái che luôn chỗ đầu bếp)
  if (made.roof) Object.assign(shelter, { x1: s.cart.x - made.roof.w / 2, x2: s.cart.x + made.roof.w / 2, z1: s.cart.z - made.roof.d / 2 - 0.4, z2: s.cart.z + made.roof.d / 2, y: made.roof.h });
  else {
  const umb = group(unit, { p: [s.cart.x + 0.4, 0, s.cart.z - 0.3] });
  mesh(umb, G.cyl(0.04, 0.04, 3.2, 8), 0x8a8f99, { p: [0, 1.6, 0] });
  mesh(umb, G.cyl(0.25, 0.25, 0.1, 10), 0x3a3a3a, { p: [0, 0.05, 0] });
  const canopy = group(umb, { p: [0, 3.2, 0] });
  mesh(canopy, G.cone(1.9, 0.55, 8), UMBRELLA[kind], { p: [0, 0, 0] });
  mesh(canopy, G.cone(1.2, 0.36, 8), 0xf3efe6, { p: [0, 0.1, 0] }); // vòng trắng giữa dù
  mesh(canopy, G.torus(1.86, 0.03, 4, 32), 0xf3efe6, { p: [0, -0.27, 0], r: [Math.PI / 2, 0, 0], cast: false }); // viền dù
  Object.assign(shelter, { x1: s.cart.x - 1.9, x2: grill ? s.grill.x + 0.9 : s.cart.x + 2.3, z1: s.cart.z - 2.3, z2: s.cart.z + 1.6, y: 3.0 });
  }

  // Đầu bếp thứ 2+: bàn nhựa sơ chế nhỏ cạnh xe
  for (let i = kind !== 'oc' ? 2 : 1; i < Math.min(chefs, s.chefs.length); i++) {
    const c = s.chefs[i];
    const t = group(unit, { p: [c.x, 0, c.z + 0.9] });
    mesh(t, G.box(0.9, 0.05, 0.55), 0x3f7fd9, { p: [0, 0.75, 0] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(t, G.cyl(0.025, 0.025, 0.75, 6), 0x2f5fa9, { p: [sx * 0.4, 0.37, sz * 0.22] });
    mesh(t, G.cyl(0.2, 0.18, 0.12, 12), 0xc9cfd4, { p: [0.15, 0.84, 0] }); // thau rau
    mesh(t, G.ico(0.1, 1), 0x6fbf5f, { p: [0.15, 0.92, 0] });
  }

  // Hơi nồi / xửng bốc lên (xe ốc: khói than xám nhạt)
  const steamMat = new THREE.MeshBasicMaterial({ color: kind === 'oc' || kind === 'yakitori' ? 0xd9d4cc : 0xffffff, transparent: true, opacity: 0.4, depthWrite: false });
  const puffs = Array.from({ length: 5 }, (_, k) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), steamMat.clone());
    m.position.set(hot.x, hot.y, s.cart.z);
    unit.add(m);
    return { m, phase: k / 5 };
  });
  return (env, dt) => {
    if (made.hacao) made.hacao.visible = extra.hasHaCao?.() ?? false;
    if (made.grills) {
      made.grills.small.visible = extra.hasDish?.('banh_mi_nuong') ?? false;
      made.grills.big.visible = extra.hasDish?.('banh_mi_thit_nuong') ?? false;
    }
    for (const m of made.lamps ?? []) m.emissiveIntensity = 0.35 + env.night * 1.5;
    made.flutter?.(env.t, env.wind);
    grill?.update(env.t, env.night, dt);
    if (streetLamp) {
      streetLamp.light.intensity = env.night * 3.6; // dịu: cột đèn là nguồn sáng duy nhất của xe lúc đầu, không được rực
      streetLamp.glow.emissiveIntensity = 0.1 + env.night * 0.8;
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
const UMBRELLA: Record<StreetCartKind, number> = { hutieu: 0xe2453a, banhmi: 0xf2b632, oc: 0x3f8fd9, ramen: 0xd9534a, yakitori: 0x2a2420, takoyaki: 0x3f7f9a, tteokbokki: 0xe2703a };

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
  sign.rotation.z = 0.02; // chữ viết tay hơi nghiêng
  board.add(sign);
  mesh(board, G.box(1.13, 0.05, 0.05), 0xc77d36, { p: [0, 0.19, 0] }); // khung gỗ trên / dưới
  mesh(board, G.box(1.13, 0.05, 0.05), 0xc77d36, { p: [0, -0.19, 0] });
  for (const sx of [-0.45, 0.45]) mesh(cart, G.box(0.03, 0.22, 0.03), dark, { p: [-0.42 + sx, 1.78, 0] });
}

/** Lò than nhỏ trên mặt xe (bên phải), trả mặt than hồng. */
function cartStove(cart: THREE.Object3D): THREE.Mesh {
  const st = group(cart, { p: [0.5, 0.98, 0] });
  mesh(st, G.cyl(0.24, 0.22, 0.16, 8), 0x3a3a3a, { p: [0, 0.08, 0] });
  return mesh(st, G.cyl(0.18, 0.18, 0.02, 8), 0xff7a2e, { p: [0, 0.17, 0], cast: false });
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
    mesh(b, G.cyl(0.2, 0.15, 0.1, 8), 0xd9a24a, { p: [0, 0.05, 0] });
    mesh(b, G.torus(0.2, 0.018, 4, 8), 0xa8652a, { p: [0, 0.1, 0], r: [Math.PI / 2, 0, 0], cast: false });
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
  mesh(pot, G.cyl(0.2, 0.17, 0.2, 8), 0x8a8f99, { p: [0, 0.1, 0] });
  mesh(pot, G.cyl(0.18, 0.18, 0.01, 8), 0xb8642a, { p: [0, 0.2, 0], cast: false }); // nước chấm me
  for (let k = 0; k < 3; k++) mesh(cart, G.cyl(0.05, 0.035, 0.04, 6), 0xffffff, { p: [0.05 + k * 0.12, 1.0, 0.3] });
  mesh(cart, G.cyl(0.035, 0.035, 0.18, 8), 0xd9342b, { p: [0.92, 1.07, 0.25] }); // tương ớt
  mesh(cart, G.box(0.14, 0.18, 0.08), 0xd9b86a, { p: [0.92, 1.07, -0.2] }); // ống tăm, muỗng
  return { glow, hot: [0.5, 1.45] };
}

/** Thứ phụ thuộc state game mà cảnh xe cần hỏi mỗi khung hình. */
export interface StreetExtra {
  /** Đã học há cảo chưa: có thì xe bánh mì bày thêm xửng hấp há cảo cạnh xửng bánh bao. */
  hasHaCao?: () => boolean;
  /** Món này đã học chưa (xe bánh mì: vỉ nướng nhỏ khi học bánh mì nướng đường phố, vỉ to khi học bánh mì thịt nướng). */
  hasDish?: (id: string) => boolean;
  /** Màu xe người chơi chọn (xe bánh mì). */
  style?: CartStyle;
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
  /** Vỉ nướng theo món đã học (xe bánh mì): nhỏ = bánh mì nướng đường phố, to = bánh mì thịt nướng. */
  grills?: { small: THREE.Object3D; big: THREE.Object3D };
  /** Chất liệu đèn lồng: sáng dần về đêm. */
  lamps?: THREE.MeshToonMaterial[];
  /** Vải phấp phới theo gió (xe bánh mì): gọi mỗi khung hình với giờ thực + sức gió 0..1. */
  flutter?: (t: number, wind: number) => void;
}

/**
 * Tấm khăn một màu phủ miệng rổ rồi rủ xuống thân rổ (toạ độ trong nhóm rổ): đầu gắn vào miệng rổ đứng yên, càng ra mép càng đung đưa.
 * Gió yếu thì lay nhẹ, gió mạnh thì đung đưa mạnh. `userData.flutter(t, wind)` cập nhật đỉnh; `userData.keep` để mergeStatic không gộp mất.
 */
function makeFlutterCloth(color: number): THREE.Mesh {
  const NU = 10;
  const NV = 14;
  const WIDTH = 0.6;
  const FLAT = 0.18; // đoạn nằm trên miệng rổ
  const DROP = 0.2; // đoạn rủ xuống
  const ZS = 0.22;
  const YS = 0.425; // cao hơn mặt trên vành rổ (0.39) để vành không xuyên qua khăn
  const dz = 0.41; // hướng đoạn rủ (dốc đứng, hơi ra ngoài)
  const dy = -0.91;
  const geo = new THREE.BufferGeometry();
  const rest = new Float32Array((NU + 1) * (NV + 1) * 3);
  const nrm: [number, number][] = [];
  const free: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= NU; i++) {
    const u = i / NU;
    for (let j = 0; j <= NV; j++) {
      const sj = j / NV - 0.5; // -0.5..0.5 ngang khăn
      // Mép rủ không đều: giữa dài, hai bên ngắn dần, hơi lệch như vải thật; hai bên thu hẹp về phía mép
      const hem = 0.62 + 0.55 * (1 - 4 * sj * sj) + 0.1 * Math.sin(sj * 13 + 0.7) - 0.12 * sj;
      const len = u * (FLAT + DROP * hem);
      let y: number;
      let z: number;
      let n: [number, number];
      if (len <= FLAT) {
        z = ZS + len;
        y = YS - 0.02 * len;
        n = [1, 0.02];
      } else {
        const e = len - FLAT;
        z = ZS + FLAT + dz * e;
        y = YS - 0.02 * FLAT + dy * e;
        n = [0.91, 0.41];
      }
      // Nếp gấp: gợn dọc thân khăn, đậm dần về mép rủ; mặt trên miệng rổ cũng hơi lượn
      const drape = Math.max(0, (len - FLAT * 0.4) / (FLAT * 0.6 + DROP));
      const fold = Math.sin(sj * 21 + 0.8) * 0.028 * drape + Math.sin(sj * 9 - 0.4) * 0.012;
      z += fold * n[0];
      y += Math.sin(sj * 11 + u * 3) * 0.006;
      const k = (i * (NV + 1) + j) * 3;
      rest[k] = sj * WIDTH * (1 - 0.22 * u * u) + Math.sin(u * 5 + sj * 4) * 0.012 * drape;
      rest[k + 1] = y;
      rest[k + 2] = z;
      nrm.push([n[1], n[0]]); // [thành phần y, thành phần z] của pháp tuyến
      const f = Math.max(0, (len - FLAT * 0.55) / (FLAT * 0.45 + DROP)); // đầu trên gắn chặt, phần rủ tự do
      free.push(f * f);
    }
  }
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
    const a = i * (NV + 1) + j;
    idx.push(a, a + 1, a + NV + 1, a + 1, a + NV + 2, a + NV + 1);
  }
  const pos = new Float32Array(rest);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, toon(color, { side: THREE.DoubleSide }));
  m.castShadow = false;
  m.userData.keep = true;
  m.frustumCulled = false;
  m.userData.flutter = (t: number, wind: number): void => {
    const amp = 0.01 + 0.075 * wind;
    const speed = 2.1 + 3.2 * wind;
    for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
      const q = i * (NV + 1) + j;
      const k = q * 3;
      const x = rest[k];
      const w = Math.sin(x * 9 + rest[k + 2] * 6 - t * speed) + 0.45 * Math.sin(x * 17 - t * speed * 1.7 + 1.3);
      const off = amp * free[q] * w + free[q] * wind * 0.02; // gió đẩy cả mép ra ngoài một chút
      pos[k] = x + off * 0.25;
      pos[k + 1] = rest[k + 1] + off * nrm[q][0];
      pos[k + 2] = rest[k + 2] + off * nrm[q][1];
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
  };
  return m;
}

export function makeStreetCart(kind: StreetCartKind, style?: CartStyle): StreetCartModel {
  if (kind === 'hutieu') return makeHuTieuCart(style);
  if (kind === 'banhmi') return makeBanhMiCart(style);
  if (kind === 'ramen') return makeRamenCart();
  if (kind === 'yakitori') return makeYakitoriCart();
  if (kind === 'takoyaki') return makeTakoyakiCart();
  if (kind === 'tteokbokki') return makeTteokbokkiCart();
  const cart = group(null);
  const wood = 0x3a9a9a; // thân sơn xanh ngọc kiểu xe ốc
  const dark = 0xc77d36; // gỗ ấm cho mặt xe, cột, tay đẩy
  // Thân xe gỗ + bánh xe đạp hai bên + chân chống + tay đẩy
  mesh(cart, G.box(1.9, 0.62, 0.8), wood, { p: [0, 0.62, 0] });
  mesh(cart, G.box(1.92, 0.12, 0.82), 0xe8792e, { p: [0, 0.5, 0] }); // dải cam ngang thân
  mesh(cart, G.box(2.0, 0.07, 0.9), dark, { p: [0, 0.97, 0] }); // mặt xe gỗ dày, nhô ra
  for (const sz of [-1, 1]) mesh(cart, G.box(2.0, 0.035, 0.04), 0xa8652a, { p: [0, 1.027, sz * 0.44], cast: false });
  for (const sx of [-1, 1]) mesh(cart, G.box(0.04, 0.035, 0.9), 0xa8652a, { p: [sx * 0.98, 1.027, 0], cast: false });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(cart, G.box(0.07, 0.66, 0.07), dark, { p: [sx * 0.93, 0.62, sz * 0.38] }); // cột góc
  for (const z of [-0.3, 0.3]) mesh(cart, G.box(1.92, 0.04, 0.02), dark, { p: [0, 0.62, z + (z > 0 ? 0.11 : -0.11)], cast: false }); // nẹp
  for (const sx of [-1, 1]) {
    const wheel = group(cart, { p: [sx * 0.55, 0.36, 0.44] });
    mesh(wheel, G.torus(0.33, 0.045, 4, 8), 0x3a2a20, { r: [0, 0, 0] }); // vành 8 cạnh, lốp nâu sẫm
    for (let k = 0; k < 6; k++) mesh(wheel, G.box(0.012, 0.62, 0.012), 0xb9bfc4, { r: [0, 0, (k * Math.PI) / 6], cast: false });
  }
  mesh(cart, G.box(0.06, 0.32, 0.06), dark, { p: [-0.9, 0.16, 0] }); // chân chống
  mesh(cart, G.box(0.7, 0.06, 0.06), dark, { p: [1.15, 0.9, 0] }); // tay đẩy gỗ
  const top = snailCartTop(cart, dark);
  return { g: cart, glow: top.glow, hot: top.hot };
}

/**
 * Xe bánh mì (theo ảnh mẫu): thân tủ inox trên 4 bánh xe đẩy, chữ "BÁNH MÌ / PATÊ / THỊT NƯỚNG" trước xe; tủ kính cao
 * 3 tầng (ổ bánh mì + đòn chả lụa gói lá / hũ pate, đồ chua, xà lách, bơ trứng / xíu mại, cà chua dưa leo, hộp pate,
 * chai tương ớt, xì dầu); mái bạt sọc nâu vàng cuộn tròn ở mép; tay đẩy inox bên trái. Cạnh xe: bếp nướng than nhỏ chân
 * cao bên trái nướng thịt, xửng hấp bánh bao nhôm 2 tầng bốc hơi trên mặt xe bên phải, rổ bánh mì trên ghế nhựa cam.
 */
/**
 * Ổ bánh mì Việt Nam (low-poly): thân lục giác phình giữa, hai đầu thon nhọn, vỏ vàng giòn, ba nhát rạch chéo
 * sẫm hơn trên lưng, vệt sáng bóng. Dài ~0.3 m dọc trục z, gốc ở tâm.
 */
function banhMiLoaf(parent: THREE.Object3D, o: { p: V3; r?: V3; s?: number; tone?: number }): THREE.Group {
  const k = o.tone ?? 1;
  const crust = k > 1 ? 0xeeb15a : k < 1 ? 0xd98f3c : 0xe8a64a;
  const l = group(parent, { p: o.p, r: o.r ?? [0, 0, 0], s: o.s ?? 1 });
  mesh(l, G.cyl(0.056, 0.056, 0.2, 6), crust, { r: [Math.PI / 2, 0, 0], s: [1, 1, 0.82], cast: false });
  for (const e of [1, -1]) mesh(l, G.cyl(0.026, 0.056, 0.08, 6), 0xd48c3a, { p: [0, -0.004, e * 0.135], r: [e * Math.PI / 2, 0, 0], s: [1, 1, 0.82], cast: false });
  mesh(l, G.box(0.036, 0.006, 0.19), 0xf6cf86, { p: [0, 0.046, 0], cast: false }); // vệt sáng trên lưng
  for (const z of [-0.06, 0, 0.06]) mesh(l, G.box(0.075, 0.008, 0.013), 0xb06428, { p: [0, 0.049, z], r: [0, 0.65, 0], cast: false }); // nhát rạch
  return l;
}

function makeBanhMiCart(style?: CartStyle): StreetCartModel {
  const g = group(null);
  const L = 2.8;
  const CX = -0.6; // tủ kính lệch trái (sau lưng bếp trưởng), xửng bánh bao bên phải (bếp phó)
  const D = 0.72;
  // Thân xe gỗ sơn kem (theo gu-tham-my): nền kem, chân váy đỏ gạch, mặt xe gỗ ấm có gờ, cột góc + khung ô chữ bằng gỗ
  const bodySw = cartSwatch(style, 'body');
  const CREAM = bodySw.color;
  const BRICK = bodySw.accent;
  const WOODC = 0xc77d36;
  mesh(g, G.box(L, 0.72, D), CREAM, { p: [0, 0.62, 0] });
  mesh(g, G.box(L + 0.04, 0.12, D + 0.04), BRICK, { p: [0, 0.33, 0] }); // chân váy
  mesh(g, G.box(L + 0.12, 0.06, D + 0.12), WOODC, { p: [0, 1.01, 0] }); // mặt xe gỗ dày, nhô ra
  for (const sz of [-1, 1]) mesh(g, G.box(L + 0.12, 0.035, 0.04), 0xa8652a, { p: [0, 1.062, sz * (D / 2 + 0.04)], cast: false }); // gờ mặt xe
  for (const sx of [-1, 1]) mesh(g, G.box(0.04, 0.035, D + 0.12), 0xa8652a, { p: [sx * (L / 2 + 0.04), 1.062, 0], cast: false });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(g, G.box(0.07, 0.74, 0.07), WOODC, { p: [sx * (L / 2 - 0.02), 0.62, sz * (D / 2 - 0.02)] }); // cột góc
  // Khung gỗ quanh mảng chữ trước xe
  for (const [w, h, x, y] of [[1.9, 0.03, -0.05, 0.975], [1.9, 0.03, -0.05, 0.405], [0.035, 0.6, -1.0, 0.69], [0.035, 0.6, 0.9, 0.69]] as const)
    mesh(g, G.box(w, h, 0.03), WOODC, { p: [x, y, D / 2 + 0.012], cast: false });
  for (const [text, color, w, h, x, y] of [
    ['BÁNH MÌ', '#d9342b', 1.6, 0.3, 0, 0.82],
    ['PATÊ', '#2f5fbf', 0.8, 0.2, 0.15, 0.63],
    ['THỊT NƯỚNG', '#b0261d', 1.1, 0.15, 0.05, 0.5],
  ] as const) {
    const t = signText(text, color, w, h);
    t.position.set(x, y, D / 2 + 0.006);
    t.rotation.z = (x - 0.05) * 0.02; // chữ viết tay hơi nghiêng
    g.add(t);
  }
  // 4 bánh xe đẩy to mập 8 cạnh (bánh nâu sẫm, mâm cam) + càng gỗ
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const wh = group(g, { p: [sx * (L / 2 - 0.15), 0.16, sz * (D / 2 - 0.06)] });
    mesh(wh, G.cyl(0.16, 0.16, 0.1, 8), 0x3a2a20, { r: [Math.PI / 2, 0, 0] });
    mesh(wh, G.cyl(0.08, 0.08, 0.11, 6), 0xe8792e, { r: [Math.PI / 2, 0, 0], cast: false });
    mesh(wh, G.box(0.07, 0.16, 0.06), WOODC, { p: [0, 0.12, sz * -0.04], cast: false });
  }

  // Tủ kính cao 3 tầng trên mặt xe (lệch trái, chừa chỗ xửng bánh bao bên phải)
  const CW = 1.5;
  const CH = 1.0;
  const box = group(g, { p: [CX, 1.02, 0] });
  const glass = toon(0xdaf0f7, { transparent: true, opacity: 0.16 });
  glass.depthWrite = false;
  mesh(box, G.box(CW, CH, D - 0.06), glass, { p: [0, CH / 2, 0], cast: false });
  for (const x of [-CW / 2, CW / 2]) for (const z of [-(D - 0.06) / 2, (D - 0.06) / 2]) mesh(box, G.box(0.05, CH, 0.05), WOODC, { p: [x, CH / 2, z], cast: false });
  for (const y of [0.33, 0.66, CH]) mesh(box, G.box(CW + 0.02, 0.025, D - 0.04), y === CH ? WOODC : 0xe8f3f7, { p: [0, y, 0], cast: false });
  // Tầng dưới: khay xíu mại, tô cà chua dưa leo, hộp pate, chai tương ớt + xì dầu
  mesh(box, G.box(0.3, 0.03, 0.2), 0x4a7fc8, { p: [-0.36, 0.02, 0.08], cast: false });
  for (let k = 0; k < 6; k++) mesh(box, G.ico(0.045, 0), 0xf3e8d6, { p: [-0.46 + (k % 3) * 0.1, 0.07, 0.03 + Math.floor(k / 3) * 0.1], cast: false });
  mesh(box, G.cyl(0.11, 0.07, 0.07, 8), 0xffffff, { p: [-0.08, 0.04, 0.06], cast: false });
  for (let k = 0; k < 3; k++) mesh(box, G.cyl(0.022, 0.022, 0.144, 6), k ? 0x4f9a3e : 0xd9442b, { p: [-0.12 + k * 0.04, 0.09, 0.06], r: [Math.PI / 2, k * 0.6, 0], cast: false });
  for (let k = 0; k < 4; k++) mesh(box, G.cyl(0.045, 0.045, 0.09, 6), 0xe8892e, { p: [0.14 + (k % 2) * 0.1, 0.05 + Math.floor(k / 2) * 0.09, 0.08 - Math.floor(k / 2) * 0.04], cast: false }); // hộp pate
  mesh(box, G.cyl(0.035, 0.04, 0.2, 8), 0xd9342b, { p: [0.42, 0.11, 0.05], cast: false });
  mesh(box, G.cyl(0.035, 0.04, 0.22, 8), 0x3a2418, { p: [0.49, 0.12, -0.05], cast: false });
  // Khay inox (GN pan): đáy + 4 thành, tâm đặt ở (x, y, z) trên mặt kệ
  // Mỗi tầng nghiêng nhẹ về phía khách (đứng nhìn từ trên xuống thấy rõ đồ trong khay)
  const tiered = (py: number): THREE.Group => group(group(box, { p: [0, py + 0.03, 0], r: [0.25, 0, 0] }), { p: [0, -py - 0.03, 0] });
  let sh: THREE.Object3D = box;
  const INOX = 0xd3d8d6;
  const pan = (x: number, y: number, z: number, w: number, d: number): void => {
    mesh(sh, G.box(w, 0.012, d), INOX, { p: [x, y + 0.006, z], cast: false });
    for (const sz of [-1, 1]) mesh(sh, G.box(w, 0.035, 0.012), INOX, { p: [x, y + 0.025, z + sz * (d / 2 - 0.006)], cast: false });
    for (const sx of [-1, 1]) mesh(sh, G.box(0.012, 0.035, d), INOX, { p: [x + sx * (w / 2 - 0.006), y + 0.025, z], cast: false });
  };
  // Chồng lát chả: các lát tròn / vuông xen hai tông màu
  const stack = (x: number, y: number, z: number, r: number, n: number, c1: number, c2: number, square = false): void => {
    for (let k = 0; k < n; k++) {
      const c = k % 2 ? c1 : c2;
      if (square) mesh(sh, G.box(r * 1.9, 0.02, r * 1.3), c, { p: [x + (k % 3 - 1) * 0.004, y + 0.04 + k * 0.021, z], cast: false });
      else mesh(sh, G.cyl(r, r, 0.02, 6), c, { p: [x, y + 0.04 + k * 0.021, z], r: [0, k * 0.3, 0], cast: false });
    }
  };
  // Đèn dải LED vàng nhạt dưới mỗi tầng (như ảnh xe thật)
  const led = new THREE.MeshBasicMaterial({ color: 0xfff1c0 });
  for (const y of [0.64, 0.97]) mesh(box, G.box(CW - 0.1, 0.014, 0.02), led, { p: [0, y, (D - 0.06) / 2 - 0.05], cast: false });

  sh = tiered(0.34);
  // Tầng giữa: pate (khối nâu đỏ + dao phết vàng), bát bơ, thịt nướng thái, đồ chua + dưa leo + ngò, khay bánh mì
  pan(-0.58, 0.34, 0.02, 0.32, 0.26);
  mesh(sh, G.box(0.26, 0.06, 0.2), 0x8a3b2c, { p: [-0.58, 0.39, 0.02], cast: false });
  mesh(sh, G.box(0.22, 0.012, 0.16), 0xa94d38, { p: [-0.58, 0.425, 0.02], cast: false });
  mesh(sh, G.box(0.14, 0.012, 0.03), 0xd9d6cc, { p: [-0.52, 0.44, 0.03], r: [0, 0.4, 0], cast: false }); // dao phết
  mesh(sh, G.box(0.05, 0.014, 0.03), 0xc77d36, { p: [-0.62, 0.446, 0.05], r: [0, 0.4, 0], cast: false });
  mesh(sh, G.cyl(0.085, 0.065, 0.07, 8), 0xf4f1e8, { p: [-0.34, 0.375, 0.1] }); // bát bơ
  mesh(sh, G.cyl(0.07, 0.07, 0.012, 8), 0xf2c64a, { p: [-0.34, 0.41, 0.1], cast: false });
  mesh(sh, G.cyl(0.04, 0.045, 0.1, 6), 0xf6efe0, { p: [-0.33, 0.39, -0.1] }); // hũ mayo
  mesh(sh, G.cyl(0.042, 0.042, 0.03, 6), 0xd9342b, { p: [-0.33, 0.455, -0.1], cast: false });
  pan(-0.05, 0.34, 0.02, 0.3, 0.26);
  for (let k = 0; k < 14; k++) mesh(sh, G.box(0.05 + (k % 3) * 0.015, 0.02 + (k % 2) * 0.01, 0.03), k % 3 ? 0x7a3a28 : 0xa4553a, { p: [-0.14 + (k % 5) * 0.045, 0.38 + Math.floor(k / 5) * 0.02, -0.06 + (k % 3) * 0.06], r: [0, k * 0.7, 0], cast: false }); // thịt nướng thái
  pan(0.31, 0.34, 0.02, 0.34, 0.26);
  mesh(sh, G.box(0.34, 0.012, 0.26), 0xe8c14a, { p: [0.31, 0.352, 0.02], cast: false }); // lót khay vàng
  for (let k = 0; k < 8; k++) mesh(sh, G.box(0.1, 0.015, 0.014), k % 2 ? 0xf2f0e6 : 0xf0a04a, { p: [0.2 + (k % 2) * 0.01, 0.375 + Math.floor(k / 2) * 0.012, -0.08 + (k >> 1) * 0.02], r: [0, 0.1 * k, 0], cast: false }); // đồ chua cà rốt củ cải
  for (const dz of [0.02, 0.07]) mesh(sh, G.cyl(0.028, 0.028, 0.22, 6), 0x4f9a3e, { p: [0.33, 0.385, dz], r: [0, 0.15, Math.PI / 2], cast: false }); // dưa leo
  mesh(sh, G.ico(0.07, 0), 0x3f8a3a, { p: [0.4, 0.4, -0.06], s: [1.2, 0.8, 1], cast: false }); // ngò
  mesh(sh, G.ico(0.05, 0), 0x57a847, { p: [0.4, 0.4, 0.1], s: [1.2, 0.8, 1], cast: false });
  pan(0.62, 0.34, 0.02, 0.3, 0.26);
  for (let k = 0; k < 3; k++) banhMiLoaf(sh, { p: [0.62, 0.4 + (k === 2 ? 0.07 : 0), 0.0 + (k === 1 ? 0.07 : k === 0 ? -0.06 : 0.0)], r: [0, 0.1 * k - 0.1, 0], s: 0.85, tone: k === 1 ? 1.1 : 1 });
  sh = tiered(0.66);
  // Tầng trên: ruốc xếp đống, chồng chả lụa / chả bì / giò, khay xíu mại, đòn chả gói lá
  pan(-0.52, 0.66, -0.02, 0.36, 0.3);
  mesh(sh, G.ico(0.17, 0), 0xc7954f, { p: [-0.52, 0.72, -0.02], s: [1.15, 0.55, 0.85], cast: false }); // đống ruốc
  for (let k = 0; k < 7; k++) mesh(sh, G.ico(0.04, 0), k % 2 ? 0xa97a3c : 0xd9a965, { p: [-0.62 + (k % 4) * 0.07, 0.75 + (k % 2) * 0.012, -0.06 + (k % 3) * 0.05], cast: false });
  pan(-0.17, 0.66, 0.02, 0.3, 0.26);
  stack(-0.25, 0.66, 0.02, 0.07, 5, 0xe0b9ac, 0xc79d92); // chả lụa
  stack(-0.1, 0.66, 0.02, 0.07, 5, 0xd2573e, 0xe07a52); // chả bì đỏ
  pan(0.2, 0.66, 0.02, 0.34, 0.26);
  stack(0.1, 0.66, 0.02, 0.07, 4, 0xb88f86, 0xd9b4a8); // giò thủ
  stack(0.2, 0.66, 0.02, 0.07, 4, 0xe8a98a, 0xf0c2a4); // xíu mại / giăm bông hồng
  stack(0.31, 0.66, 0.02, 0.06, 5, 0xd25a2c, 0xe8803a, true); // chả quế cam
  const cha = group(sh, { p: [0.58, 0.74, 0.0], r: [0, 0.3, 0] });
  mesh(cha, G.box(0.22, 0.12, 0.18), 0x3f8a3a);
  for (const x of [-0.06, 0.06]) mesh(cha, G.box(0.015, 0.125, 0.185), 0xd9c78a, { p: [x, 0, 0], cast: false });
  // Bảng đèn "BÁNH MÌ" trên nóc tủ kính + giấy thực đơn dán bên trái
  mesh(box, G.box(CW + 0.04, 0.2, 0.06), 0x4a3b33, { p: [0, CH + 0.12, (D - 0.06) / 2 - 0.02] });
  const topSign = signText('BÁNH MÌ', '#ffd23e', CW * 0.8, 0.14);
  topSign.position.set(0, CH + 0.12, (D - 0.06) / 2 + 0.012);
  topSign.rotation.z = -0.012;
  box.add(topSign);
  mesh(box, G.box(0.2, 0.3, 0.012), 0xf6f1e4, { p: [-CW / 2 - 0.02, 0.5, (D - 0.06) / 2 + 0.01], r: [0, 0, 0.04], cast: false }); // tờ thực đơn
  for (let k = 0; k < 5; k++) mesh(box, G.box(0.14 - (k % 2) * 0.03, 0.012, 0.005), k === 0 ? 0xd9342b : 0x5a4a3a, { p: [-CW / 2 - 0.02, 0.6 - k * 0.05, (D - 0.06) / 2 + 0.017], r: [0, 0, 0.04], cast: false });

  // Mái bạt cam cong như xe hủ tiếu (cao hơn chút cho khỏi chạm nóc tủ kính)
  curvedAwning(g, L, 3.3, 2.9, CALM_CARTS.includes('banhmi'), 2.1, -0.35, style?.awning ? cartSwatch(style, 'awning') : undefined); // dài ra phía trước, che cả chỗ khách đứng chờ

  // Xửng hấp bánh bao nhôm 2 tầng trên bếp ga mini, mặt xe bên phải
  const st = group(g, { p: [0.98, 1.02, -0.02], s: 1.5 }); // to hơn, xích về phía rổ bánh mì
  mesh(st, G.cyl(0.24, 0.26, 0.12, 8), 0x3a3a3a, { p: [0, 0.06, 0] });
  for (let k = 0; k < 2; k++) {
    mesh(st, G.cyl(0.27, 0.27, 0.16, 8), 0xd2d8dd, { p: [0, 0.2 + k * 0.17, 0] });
    mesh(st, G.torus(0.272, 0.012, 4, 8), 0xaeb5bb, { p: [0, 0.28 + k * 0.17, 0], r: [Math.PI / 2, 0, 0], cast: false });
  }
  for (const sx of [-1, 1]) mesh(st, G.box(0.06, 0.03, 0.05), 0x2a2a2a, { p: [sx * 0.29, 0.3, 0], cast: false }); // quai
  mesh(st, G.ico(0.27, 0), 0xd2d8dd, { p: [0, 0.45, 0], s: [1, 0.32, 1] }); // nắp vòm
  mesh(st, G.ico(0.04, 0), 0x2a2a2a, { p: [0, 0.54, 0] });
  // Đĩa bánh bao (to hơn): 3 cái trắng tròn có nếp thắt ở đỉnh + chấm đỏ, xếp tam giác, đặt trước tủ kính cạnh xửng
  const bb = group(g, { p: [0.33, 1.03, 0.17], s: 1.25 });
  mesh(bb, G.cyl(0.17, 0.15, 0.02, 8), 0xffffff, { p: [0, 0, 0] });
  for (const [x, z] of [[-0.075, 0.05], [0.075, 0.05], [0, -0.08]] as const) {
    mesh(bb, G.ico(0.085, 0), 0xfaf6ee, { p: [x, 0.07, z], s: [1, 0.8, 1] });
    mesh(bb, G.ico(0.03, 0), 0xefe6d2, { p: [x, 0.125, z], cast: false }); // nếp thắt
    mesh(bb, G.ico(0.014, 0), 0xd9342b, { p: [x, 0.145, z], cast: false });
  }
  mesh(g, G.box(0.14, 0.2, 0.08), 0xd9b27a, { p: [1.25, 1.12, -0.3] }); // xấp túi giấy

  // Xửng tre há cảo (viền vàng, 2 tầng + nắp đan) ngay cạnh xửng bánh bao: chỉ hiện sau khi học há cảo
  const hc = group(g, { p: [0.45, 1.02, -0.22], s: 0.7 });
  hc.visible = false;
  const BAMBOO = 0xd9b26a;
  const YELLOW = 0xf2c230;
  for (let k = 0; k < 2; k++) {
    mesh(hc, G.cyl(0.19, 0.19, 0.11, 8), BAMBOO, { p: [0, 0.07 + k * 0.125, 0] });
    for (const y of [0.02 + k * 0.125, 0.12 + k * 0.125]) mesh(hc, G.torus(0.192, 0.012, 4, 8), YELLOW, { p: [0, 0.01 + y, 0], r: [Math.PI / 2, 0, 0], cast: false });
  }
  mesh(hc, G.cone(0.2, 0.09, 8), BAMBOO, { p: [0, 0.33, 0] }); // nắp đan
  mesh(hc, G.torus(0.2, 0.014, 4, 8), YELLOW, { p: [0, 0.29, 0], r: [Math.PI / 2, 0, 0], cast: false });
  mesh(hc, G.ico(0.025, 0), YELLOW, { p: [0, 0.385, 0] }); // núm nắp

  // Bếp nướng than nhỏ chân cao bên trái xe: vỉ nướng thịt
  const gr = group(g, { p: [-L / 2 - 0.42, 0, 0.55] }); // chỉ hiện sau khi học bánh mì nướng đường phố
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(gr, G.box(0.03, 0.6, 0.03), 0x3a3a3a, { p: [sx * 0.2, 0.3, sz * 0.13] });
  mesh(gr, G.box(0.48, 0.16, 0.32), 0x55595f, { p: [0, 0.66, 0] });
  const glow = mesh(gr, G.box(0.42, 0.02, 0.26), 0xff7a2e, { p: [0, 0.745, 0], cast: false });
  for (let k = 0; k < 6; k++) mesh(gr, G.box(0.006, 0.006, 0.3), 0x2a2a2a, { p: [-0.18 + k * 0.072, 0.77, 0], cast: false });
  for (let k = 0; k < 4; k++) mesh(gr, G.cyl(0.025, 0.025, 0.17, 6), 0x7a3a1e, { p: [-0.13 + k * 0.09, 0.78, 0.02 * (k % 2)], r: [Math.PI / 2, 0, 0.1 * (k - 1.5)], cast: false });

  // Rổ mây to chất đầy ổ bánh mì (to hơn xửng bánh bao) trên ghế nhựa cam bên phải xe
  // Rổ to gấp đôi (đường kính ~1.5 m) trên ghế nhựa thấp bè ra
  const BX = L / 2 + 0.8;
  plasticStool(g, BX, 0.05, 0xe8792e, 0.3).scale.set(1.8, 1, 1.8);
  const bk = group(g, { p: [BX, 0.3, 0.05], s: 2 });
  mesh(bk, G.cyl(0.38, 0.27, 0.36, 8), 0xc9944f, { p: [0, 0.18, 0] });
  for (const y of [0.1, 0.2, 0.3]) mesh(bk, G.torus(0.29 + y * 0.3, 0.012, 4, 20), 0xa7743a, { p: [0, y, 0], r: [Math.PI / 2, 0, 0], cast: false }); // vân đan
  mesh(bk, G.torus(0.38, 0.03, 4, 8), 0xa7743a, { p: [0, 0.36, 0], r: [Math.PI / 2, 0, 0] });
  for (const sx of [-1, 1]) mesh(bk, G.torus(0.09, 0.018, 4, 10, Math.PI), 0xa7743a, { p: [sx * 0.38, 0.38, 0], r: [0, Math.PI / 2, 0], cast: false }); // quai
  // Khăn đỏ sậm một màu phủ mép rổ phía trước: nằm trên miệng rổ rồi rủ xuống thân rổ; mép rủ phấp phới theo gió (`flutter`)
  const cloth = makeFlutterCloth(cartSwatch(style, 'cloth').color);
  cloth.position.set(0.06, 0, 0);
  bk.add(cloth);
  for (let k = 0; k < 11; k++) {
    const ring = k < 7 ? 0.2 : 0.08;
    const a = k < 7 ? (k / 7) * Math.PI * 2 : ((k - 7) / 4) * Math.PI * 2 + 0.4;
    banhMiLoaf(bk, { p: [Math.cos(a) * ring, 0.45 + (k < 7 ? 0 : 0.1), Math.sin(a) * ring * 0.85], r: [-0.55, a + 0.5 + (k % 2) * 0.5, 0], s: 0.85, tone: k % 3 === 0 ? 1.1 : k % 3 === 1 ? 0.95 : 1 });
  }

  // Vỉ nướng to (học bánh mì thịt nướng): máng than dài, thịt heo ướp nướng vàng cháy cạnh + vài xiên, khói than
  const big = group(g, { p: [-L / 2 - 0.58, 0, -0.22] });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(big, G.box(0.05, 0.66, 0.05), 0x3a3a3a, { p: [sx * 0.24, 0.33, sz * 0.4] });
  mesh(big, G.box(0.56, 0.05, 0.9), 0x55595f, { p: [0, 0.4, 0] }); // kệ giữa
  mesh(big, G.box(0.58, 0.18, 0.92), 0x55595f, { p: [0, 0.72, 0] }); // thân máng
  for (const sx of [-1, 1]) mesh(big, G.box(0.04, 0.05, 0.92), 0x3a3d42, { p: [sx * 0.3, 0.82, 0], cast: false }); // gờ máng
  mesh(big, G.box(0.5, 0.02, 0.84), 0xff7a2e, { p: [0, 0.81, 0], cast: false }); // than hồng
  for (let k = 0; k < 9; k++) mesh(big, G.box(0.5, 0.008, 0.008), 0x2a2a2a, { p: [0, 0.835, -0.36 + k * 0.09], cast: false }); // vỉ
  const meats = [[-0.1, -0.3], [0.1, -0.2], [-0.1, -0.08], [0.1, 0.03], [-0.1, 0.15], [0.1, 0.26], [0, 0.36]] as const;
  meats.forEach(([x, z], k) => {
    mesh(big, G.box(0.17, 0.035, 0.09), k % 2 ? 0x8a3a24 : 0xa4482c, { p: [x, 0.855, z], r: [0, (k % 3 - 1) * 0.25, 0] }); // miếng thịt
    mesh(big, G.box(0.13, 0.008, 0.02), 0x3a1e14, { p: [x, 0.876, z], r: [0, (k % 3 - 1) * 0.25, 0], cast: false }); // vệt cháy
  });
  for (const sx of [-1, 1]) mesh(big, G.cyl(0.006, 0.006, 0.34, 4), 0xc77d36, { p: [sx * 0.22, 0.86, 0.1], r: [Math.PI / 2, 0, 0.05 * sx], cast: false }); // xiên tre
  big.visible = false;
  gr.visible = false;

  return { g, glow, hot: [0.98, 1.85], roof: { w: 3.3, d: 2.4, h: 2.6 }, hacao: hc, grills: { small: gr, big }, flutter: cloth.userData.flutter };
}

/**
 * Xe hủ tiếu (theo ảnh mẫu): thân tủ sơn kem viền xanh, chữ đỏ "HỦ TIẾU - MÌ" trước xe, mặt inox; tủ kính cao bên trái
 * bày vắt hủ tiếu, giá, rau, xá xíu; nồi nước lèo nhôm to bên phải trên bếp than; mái bạt sọc cam trắng diềm lượn sóng
 * trên 4 cột inox; bánh xe đạp; chồng tô, ống đũa, chai nước mắm / tương ớt. Dài 2.4 m cho 2 đầu bếp đứng chung.
 */
function makeHuTieuCart(style?: CartStyle): StreetCartModel {
  const g = group(null);
  const bodySw = cartSwatch(style, 'body', 'hutieu');
  const CREAM = bodySw.color;
  const BLUE = bodySw.accent;
  const STEEL = 0xc9cfd4;
  const WOODC = 0xc77d36;
  const L = 3.0;
  // Thân tủ kem + viền xanh, mặt xe gỗ dày có gờ, cột góc + khung gỗ quanh chữ (theo gu-tham-my)
  mesh(g, G.box(L, 0.66, 0.8), CREAM, { p: [0, 0.62, 0] });
  mesh(g, G.box(L + 0.02, 0.07, 0.82), BLUE, { p: [0, 0.88, 0] });
  mesh(g, G.box(L + 0.02, 0.05, 0.82), BLUE, { p: [0, 0.31, 0] });
  mesh(g, G.box(L + 0.12, 0.06, 0.92), WOODC, { p: [0, 0.98, 0] });
  for (const sz of [-1, 1]) mesh(g, G.box(L + 0.12, 0.035, 0.04), 0xa8652a, { p: [0, 1.032, sz * 0.44], cast: false });
  for (const sx of [-1, 1]) mesh(g, G.box(0.04, 0.035, 0.92), 0xa8652a, { p: [sx * (L / 2 + 0.04), 1.032, 0], cast: false });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(g, G.box(0.07, 0.68, 0.07), WOODC, { p: [sx * (L / 2 - 0.02), 0.62, sz * 0.38] });
  for (const [w, h, x, y] of [[1.5, 0.03, 0, 0.56], [1.5, 0.03, 0, 0.34], [0.03, 0.22, -0.75, 0.45], [0.03, 0.22, 0.75, 0.45]] as const) mesh(g, G.box(w, h, 0.02), WOODC, { p: [x, y, 0.41], cast: false });
  for (const x of [-0.75, 0.75]) mesh(g, G.box(0.02, 0.5, 0.01), 0xd8d0bf, { p: [x, 0.6, 0.405], cast: false }); // khe cửa tủ
  const front = signText('HỦ TIẾU - MÌ', '#2f7fd0', 1.3, 0.17);
  front.rotation.z = -0.015; // chữ viết tay hơi nghiêng
  front.position.set(0, 0.45, 0.42); // dòng trên (y 0.72) in tên quán - HUTIEU_NAME
  g.add(front);
  // Bánh xe đạp hai bên + chân chống
  for (const sx of [-1, 1]) {
    const wheel = group(g, { p: [sx * 1.05, 0.33, 0.44] });
    mesh(wheel, G.torus(0.3, 0.045, 4, 8), 0x3a2a20); // vành 8 cạnh, lốp nâu sẫm
    mesh(wheel, G.cyl(0.04, 0.04, 0.06, 8), 0xe8792e, { r: [Math.PI / 2, 0, 0] });
    for (let k = 0; k < 6; k++) mesh(wheel, G.box(0.012, 0.56, 0.012), 0xb9bfc4, { r: [0, 0, (k * Math.PI) / 6], cast: false });
  }
  for (const sx of [-1, 1]) mesh(g, G.box(0.06, 0.3, 0.06), 0x8a8f99, { p: [sx * (L / 2 - 0.1), 0.15, -0.3] });
  // Tủ kính cao bên trái: 2 tầng
  const box = group(g, { p: [-0.75, 1.0, -0.02] });
  const glass = toon(0xcfeaf3, { transparent: true, opacity: 0.32 });
  glass.depthWrite = false;
  mesh(box, G.box(1.1, 0.78, 0.66), glass, { p: [0, 0.39, 0], cast: false });
  for (const x of [-0.55, 0.55]) for (const z of [-0.33, 0.33]) mesh(box, G.box(0.05, 0.78, 0.05), WOODC, { p: [x, 0.39, z], cast: false });
  for (const y of [0, 0.4, 0.78]) mesh(box, G.box(1.12, 0.03, 0.68), y === 0.78 ? BLUE : WOODC, { p: [0, y, 0], cast: false });
  for (let k = 0; k < 4; k++) mesh(box, G.cyl(0.11, 0.1, 0.08, 6), 0xf6f1e4, { p: [-0.38 + k * 0.25, 0.06, 0.05 + (k % 2) * 0.06] }); // vắt hủ tiếu
  mesh(box, G.box(0.3, 0.07, 0.22), 0xf3efd6, { p: [-0.3, 0.45, -0.08] }); // giá
  mesh(box, G.ico(0.12, 0), 0x6fbf5f, { p: [0.05, 0.5, -0.05] }); // rau
  mesh(box, G.box(0.26, 0.06, 0.16), 0xc0453a, { p: [0.33, 0.45, 0.05] }); // xá xíu
  // Nồi nước lèo nhôm to lọt thỏm trong thân xe bên phải (chỉ nhô miệng nồi lên mặt inox), không nắp - thấy nước lèo:
  // lò than nằm trong thùng xe dưới nồi, cửa lò ở mặt sau (phía đầu bếp) lập loè
  const pot = group(g, { p: [0.8, 0, 0] });
  const RIM = 1.09;
  mesh(pot, new THREE.CylinderGeometry(0.34, 0.32, 0.5, 8, 1, true), toon(STEEL, { side: THREE.DoubleSide }), { p: [0, RIM - 0.25, 0] });
  mesh(pot, G.torus(0.34, 0.022, 4, 8), 0xaeb5bb, { p: [0, RIM, 0], r: [Math.PI / 2, 0, 0] }); // miệng nồi
  mesh(pot, G.cyl(0.33, 0.33, 0.01, 8), 0xc9853f, { p: [0, RIM - 0.07, 0], cast: false }); // nước lèo
  for (let k = 0; k < 7; k++) mesh(pot, G.cyl(0.035 + (k % 3) * 0.012, 0.035 + (k % 3) * 0.012, 0.004, 8), 0xe8b45a, { p: [Math.cos(k * 2.3) * 0.2, RIM - 0.063, Math.sin(k * 2.3) * 0.2], cast: false }); // váng mỡ
  for (let k = 0; k < 5; k++) mesh(pot, G.ico(0.014, 0), 0x5f9a3e, { p: [Math.cos(k * 1.7 + 1) * 0.14, RIM - 0.06, Math.sin(k * 1.7 + 1) * 0.14], cast: false }); // hành lá
  mesh(pot, G.cyl(0.05, 0.05, 0.22, 6), 0xeee1c4, { p: [-0.1, RIM - 0.055, 0.08], r: [Math.PI / 2, 0.6, 0], cast: false }); // khúc xương ống
  // Vá múc gác miệng nồi
  const ladle = group(pot, { p: [0.18, RIM - 0.04, -0.08], r: [0.0, 0.4, -0.75] });
  mesh(ladle, new THREE.SphereGeometry(0.06, 6, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0xb9bfc4, { cast: false });
  mesh(ladle, G.cyl(0.012, 0.012, 0.5, 6), 0xb9bfc4, { p: [0, 0.25, 0], cast: false });
  for (const sx of [-1, 1]) mesh(pot, G.torus(0.06, 0.015, 4, 10, Math.PI), 0x8a8f99, { p: [sx * 0.36, RIM - 0.03, 0], r: [0, Math.PI / 2, 0], cast: false }); // quai
  // Cửa lò than mặt sau xe
  mesh(pot, G.box(0.36, 0.2, 0.02), 0x2a2a2a, { p: [0, 0.52, -0.41], cast: false });
  const glow = mesh(pot, G.box(0.28, 0.12, 0.02), 0xff7a2e, { p: [0, 0.5, -0.415], cast: false });
  // Chồng tô, ống đũa, chai nước mắm / tương ớt ở mép trước
  for (let k = 0; k < 4; k++) mesh(g, G.cyl(0.09, 0.055, 0.06, 8), 0xffffff, { p: [0.05, 1.03 + k * 0.045, 0.3] });
  mesh(g, G.box(0.12, 0.18, 0.08), 0xd9b86a, { p: [1.38, 1.09, 0.3] });
  for (const [x, c] of [[1.38, 0xa0522d], [1.26, 0xd9342b]] as const) mesh(g, G.cyl(0.035, 0.035, 0.2, 8), c, { p: [x, 1.1, 0.1] });
  // Mái bạt cam trơn trên 2 cột inox sau xe, che chỗ đầu bếp đứng (lùi về sau để camera vẫn thấy mặt đầu bếp
  // và đồ trên xe), dốc nhẹ ra trước; mép trước uốn cong xuống, diềm lượn sóng trước + hai bên, dây bóng đèn tròn dưới mép
  const RW = 3.5;
  const RH = 2.5;
  curvedAwning(g, L, RW, RH, false, 2.1, -0.35, style?.awning ? cartSwatch(style, 'awning', 'hutieu') : undefined); // dài ra phía trước, che cả chỗ khách đứng chờ
  return { g, glow, hot: [0.8, 1.15], roof: { w: RW, d: 2.4, h: RH - 0.1 } };
}

/**
 * Xe mì ramen kiểu yatai Nhật (theo ảnh mẫu): thân tủ kem trên hai bánh xe nan hoa lớn, mặt quầy gỗ sáng có bàn gập nối dài
 * bên trái; bốn cột gỗ nâu đỡ mái ngói thanh hai dốc (có vây gỗ trên nóc) hơi lùi về sau để che chỗ đầu bếp; dưới mép mái
 * bên phải treo rèm noren ô vuông đỏ trắng + ba đèn lồng giấy trắng in huy hiệu ba vòng (sáng dần về đêm). Trên quầy:
 * nồi nước dùng thép to trên bếp, rổ chần mì, chồng tô ramen, bảng menu viết phấn, máy tính tiền, ống đũa; tủ gia vị nhỏ
 * treo ở cột trái.
 */
function makeRamenCart(): StreetCartModel {
  const g = group(null);
  const L = 2.7;
  const RH = 2.55;
  const CREAM = 0xe8dcb8;
  const WOOD = 0x5b4636;
  const PLANK = 0xc7a97e;
  const SLAT = 0x85705f;
  const STEEL = 0xc9cfd4;
  // Thân tủ + chân đế gỗ, mặt quầy gỗ sáng
  mesh(g, G.box(L, 0.62, 0.8), CREAM, { p: [0, 0.6, 0] });
  mesh(g, G.box(L + 0.04, 0.07, 0.84), WOOD, { p: [0, 0.3, 0] });
  mesh(g, G.box(L + 0.3, 0.06, 0.98), PLANK, { p: [0, 0.94, 0.03] });
  for (const x of [0.74, 1.1]) {
    mesh(g, G.box(0.33, 0.46, 0.02), 0xd7c89c, { p: [x, 0.6, 0.405], cast: false }); // cánh tủ điện / chứa đồ
    mesh(g, G.sphere(0.018, 6, 4), WOOD, { p: [x + (x < 1 ? 0.12 : -0.12), 0.6, 0.425], cast: false });
  }
  mesh(g, G.box(1.1, 0.24, 0.02), 0xb83a33, { p: [-0.5, 0.63, 0.405], cast: false }); // dải đỏ in chữ
  const label = signText('ラーメン', '#fff6e0', 0.95, 0.17);
  label.position.set(-0.5, 0.63, 0.418);
  g.add(label);
  // Bàn gập nối dài bên trái + chân bàn
  mesh(g, G.box(0.9, 0.05, 0.72), PLANK, { p: [-L / 2 - 0.45, 0.92, 0.05] });
  mesh(g, G.box(0.12, 0.88, 0.5), 0xe4d6a8, { p: [-L / 2 - 0.62, 0.44, 0.05] });
  // Hai bánh xe nan hoa lớn + chân chống sau
  for (const sx of [-1, 1]) {
    const wheel = group(g, { p: [sx * (L / 2 - 0.3), 0.4, 0.47] });
    mesh(wheel, G.torus(0.38, 0.04, 6, 24), 0x2a2a2a);
    mesh(wheel, G.cyl(0.05, 0.05, 0.07, 8), 0x8a8f99, { r: [Math.PI / 2, 0, 0] });
    for (let k = 0; k < 12; k++) mesh(wheel, G.box(0.012, 0.72, 0.012), 0xb9bfc4, { r: [0, 0, (k * Math.PI) / 12], cast: false });
    mesh(g, G.box(0.06, 0.3, 0.06), 0x5a5f66, { p: [sx * (L / 2 - 0.15), 0.15, -0.3] });
  }
  // Bốn cột gỗ nâu: hai cột trước đứng ở mép quầy, hai cột sau lùi ra sau chỗ đầu bếp
  for (const sx of [-1, 1]) for (const z of [0.42, -1.12]) mesh(g, G.box(0.08, RH, 0.08), WOOD, { p: [sx * (L / 2 - 0.02), RH / 2, z] });
  // Mái hai dốc bằng thanh gỗ xếp khít, đỉnh mái ở z0 (lùi sau để che đầu bếp)
  const RW = L + 0.6;
  const z0 = -0.35;
  const half = 0.95;
  const rise = 0.4;
  const ang = Math.atan2(rise, half);
  const len = Math.hypot(half, rise);
  const roof = group(g, { p: [0, RH + rise, z0] });
  for (const s of [1, -1]) {
    const slope = group(roof, { r: [s * ang, 0, 0] });
    mesh(slope, G.box(RW + 0.03, 0.02, len), 0x3e3027, { p: [0, -0.03, s * len / 2] }); // lớp nền tối (khe giữa các thanh)
    const n = 8;
    for (let j = 0; j < n; j++) mesh(slope, G.box(RW + (j % 2) * 0.04, 0.035, (len / n) * 0.84), SLAT, { p: [0, 0, s * (j + 0.5) * (len / n)], cast: j < 2 });
  }
  mesh(roof, G.box(RW + 0.04, 0.07, 0.12), WOOD, { p: [0, 0.02, 0] }); // đòn nóc
  for (const x of [-1.0, 0, 1.0]) mesh(roof, G.box(0.07, 0.3, 0.42), 0x6e5a49, { p: [x, 0.17, 0], r: [0.0, 0, 0] }); // vây gỗ trên nóc
  for (const s of [1, -1]) mesh(roof, G.box(RW + 0.06, 0.07, 0.06), WOOD, { p: [0, -rise, s * half] }); // đòn mép mái
  for (const sx of [-1, 1]) for (const z of [0.42, -1.12]) mesh(g, G.box(0.05, 0.34, 0.05), WOOD, { p: [sx * (L / 2 - 0.02), RH - 0.08, z + (z > 0 ? 0.1 : -0.1)], r: [z > 0 ? 0.6 : -0.6, 0, 0], cast: false }); // thanh chống mái
  // Rèm noren ô vuông đỏ trắng dưới mép mái trước (nửa phải) + thanh treo
  const norenZ = z0 + half - 0.06;
  mesh(g, G.cyl(0.012, 0.012, 1.25, 6), 0x3a2e24, { p: [0.55, RH - 0.1, norenZ], r: [0, 0, Math.PI / 2], cast: false });
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) mesh(g, G.box(0.25, 0.25, 0.012), (i + j) % 2 ? 0xf6efe4 : 0xe9737b, { p: [0.05 + i * 0.25, RH - 0.25 - j * 0.25, norenZ], cast: false });
  // Ba đèn lồng giấy trắng, huy hiệu ba vòng đỏ, sáng dần về đêm
  const paper = toon(0xfff1d6, { emissive: 0xffc977, emissiveIntensity: 0.35 });
  for (const [x, y] of [[0.8, 2.07], [1.1, 1.93], [1.4, 2.07]] as const) {
    const lamp = group(g, { p: [x, y, norenZ + 0.12] });
    mesh(lamp, G.cyl(0.006, 0.006, RH - y - 0.1, 4), 0x3a2e24, { p: [0, (RH - y) / 2, 0], cast: false });
    mesh(lamp, G.sphere(0.19, 12, 10), paper, { s: [1, 1.22, 1], cast: false });
    for (const dy of [-0.26, 0.26]) mesh(lamp, G.cyl(0.09, 0.09, 0.05, 10), 0x2a2420, { p: [0, dy, 0], cast: false });
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + Math.PI / 2;
      mesh(lamp, G.torus(0.04, 0.009, 4, 10), 0xd9342b, { p: [Math.cos(a) * 0.055, Math.sin(a) * 0.055, 0.18], cast: false });
    }
  }
  // Tủ gia vị nhỏ treo ở cột trái (bình sake, hũ)
  const cab = group(g, { p: [-L / 2 + 0.2, 1.5, -0.3] });
  mesh(cab, G.box(0.36, 0.5, 0.26), 0xd9c9a0);
  mesh(cab, G.box(0.38, 0.03, 0.28), WOOD, { p: [0, 0.265, 0] });
  for (let k = 0; k < 3; k++) mesh(cab, G.cyl(0.04, 0.05, 0.2 + (k % 2) * 0.05, 8), k === 1 ? 0x2f6f4f : 0x8b5a2b, { p: [-0.1 + k * 0.1, 0.4, 0.02], cast: false });
  // Nồi nước dùng thép to trên bếp, mặt nước nâu vàng, vá múc gác miệng nồi
  const pot = group(g, { p: [0.55, 0.97, 0] });
  mesh(pot, G.cyl(0.3, 0.32, 0.06, 18), 0x3a3a3a, { p: [0, 0.03, 0] });
  const glow = mesh(pot, G.torus(0.27, 0.016, 5, 22), 0xff7a2e, { p: [0, 0.07, 0], r: [Math.PI / 2, 0, 0], cast: false });
  mesh(pot, new THREE.CylinderGeometry(0.27, 0.25, 0.42, 18, 1, true), toon(STEEL, { side: THREE.DoubleSide }), { p: [0, 0.3, 0] });
  mesh(pot, G.torus(0.27, 0.02, 6, 22), 0xaeb5bb, { p: [0, 0.51, 0], r: [Math.PI / 2, 0, 0] });
  mesh(pot, G.cyl(0.26, 0.26, 0.01, 18), 0xd2a05a, { p: [0, 0.45, 0], cast: false });
  for (let k = 0; k < 5; k++) mesh(pot, G.sphere(0.014, 5, 4), 0x5f9a3e, { p: [Math.cos(k * 1.7) * 0.14, 0.456, Math.sin(k * 1.7) * 0.14], cast: false });
  for (const sx of [-1, 1]) mesh(pot, G.torus(0.06, 0.014, 4, 10, Math.PI), 0x8a8f99, { p: [sx * 0.29, 0.5, 0], r: [0, Math.PI / 2, 0], cast: false });
  const ladle = group(pot, { p: [0.12, 0.5, 0.1], r: [0.2, 0.4, -0.7] });
  mesh(ladle, new THREE.SphereGeometry(0.06, 8, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0xb9bfc4, { cast: false });
  mesh(ladle, G.cyl(0.012, 0.012, 0.5, 6), 0xb9bfc4, { p: [0, 0.25, 0], cast: false });
  // Nồi chần mì nhỏ + rổ chần (tebo) cạnh nồi nước dùng
  const boil = group(g, { p: [0.02, 0.97, -0.05] });
  mesh(boil, new THREE.CylinderGeometry(0.17, 0.15, 0.24, 14, 1, true), toon(STEEL, { side: THREE.DoubleSide }), { p: [0, 0.12, 0] });
  mesh(boil, G.torus(0.17, 0.014, 5, 16), 0xaeb5bb, { p: [0, 0.24, 0], r: [Math.PI / 2, 0, 0], cast: false });
  mesh(boil, G.cyl(0.16, 0.16, 0.01, 14), 0xeadfc0, { p: [0, 0.2, 0], cast: false });
  const tebo = group(boil, { p: [0.05, 0.3, 0.02], r: [0.2, 0, -0.5] });
  mesh(tebo, G.torus(0.07, 0.008, 4, 12), 0xb9bfc4, { r: [Math.PI / 2, 0, 0], cast: false });
  mesh(tebo, G.cyl(0.006, 0.006, 0.32, 4), 0x6b4a2f, { p: [0.18, 0, 0], r: [0, 0, Math.PI / 2], cast: false });
  // Chồng tô ramen đỏ viền trắng, ống đũa, máy tính tiền, bảng menu phấn
  for (let k = 0; k < 4; k++) {
    mesh(g, G.cyl(0.11, 0.065, 0.075, 14), 0xb83a33, { p: [-0.5, 1.0 + k * 0.05, 0.2] });
    mesh(g, G.torus(0.11, 0.008, 4, 14), 0xf6efe4, { p: [-0.5, 1.035 + k * 0.05, 0.2], r: [Math.PI / 2, 0, 0], cast: false });
  }
  mesh(g, G.cyl(0.04, 0.04, 0.12, 8), 0xa07a4f, { p: [-0.85, 1.03, 0.25] });
  for (let k = 0; k < 4; k++) mesh(g, G.cyl(0.004, 0.004, 0.2, 4), 0x2a2420, { p: [-0.85 + (k - 1.5) * 0.012, 1.15, 0.25], r: [0, 0, (k - 1.5) * 0.06], cast: false });
  mesh(g, G.box(0.26, 0.17, 0.015), 0x2a2e33, { p: [-0.2, 1.06, 0.3], r: [-0.5, 0, 0] }); // máy tính tiền
  const board = group(g, { p: [1.12, 1.2, 0.28], r: [-0.15, 0, 0] });
  mesh(board, G.box(0.34, 0.46, 0.03), WOOD);
  mesh(board, G.box(0.28, 0.4, 0.02), 0x2c3430, { p: [0, 0, 0.015], cast: false });
  const m1 = signText('MENU', '#f6efe4', 0.24, 0.07);
  m1.position.set(0, 0.15, 0.03);
  board.add(m1);
  for (const [t, y] of [['SHOYU', 0.03], ['MISO', -0.05], ['UDON', -0.13]] as const) {
    const s = signText(t, '#ffe7a3', 0.2, 0.05);
    s.position.set(0, y, 0.03);
    board.add(s);
  }
  return { g, glow, hot: [0.55, 1.5], roof: { w: RW, d: 1.9, h: RH - 0.1 }, lamps: [paper] };
}

/** Vải quây trước quầy xe xiên (theo ảnh mẫu chợ Nishiki): nền kem, dải đỏ - vàng, sóng biển xanh cuộn bọt trắng, chữ "串焼" đen. */
let waveTex: THREE.Texture | null = null;
function waveBannerTexture(): THREE.Texture {
  if (waveTex) return waveTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f3e3b3';
  g.fillRect(0, 0, 512, 160);
  g.fillStyle = '#d9412f';
  g.beginPath();
  g.moveTo(0, 70);
  g.bezierCurveTo(140, 40, 300, 95, 512, 55);
  g.lineTo(512, 90);
  g.bezierCurveTo(300, 125, 140, 75, 0, 100);
  g.closePath();
  g.fill();
  g.fillStyle = '#f2c230';
  g.fillRect(0, 0, 512, 18);
  // Sóng xanh lớp lớp, mỗi ngọn có bọt trắng cuộn
  for (let row = 0; row < 3; row++) {
    const y = 108 + row * 20;
    g.fillStyle = row % 2 ? '#2f5fa8' : '#3f7fc8';
    for (let x = -40 + row * 22; x < 560; x += 64) {
      g.beginPath();
      g.arc(x, y + 30, 36, Math.PI, 0);
      g.fill();
      g.strokeStyle = '#ffffff';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(x, y + 30, 26, Math.PI * 1.1, Math.PI * 1.75);
      g.stroke();
    }
  }
  g.fillStyle = '#1e1a18';
  g.font = 'bold 74px "Noto Serif JP", "Yu Mincho", serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('串焼', 400, 60);
  waveTex = new THREE.CanvasTexture(c);
  waveTex.colorSpace = THREE.SRGBColorSpace;
  return waveTex;
}

/** Một xiên tre nằm ngang theo trục z (dài len), xâu n miếng màu `color` (miếng hình hộp / cầu / trụ). */
function skewer(parent: THREE.Object3D, x: number, y: number, z: number, color: number, n = 4, shape: 'box' | 'ball' | 'stick' = 'box', len = 0.42): void {
  const k = group(parent, { p: [x, y, z] });
  mesh(k, G.cyl(0.006, 0.006, len, 4), 0xd9c08a, { r: [Math.PI / 2, 0, 0], cast: false });
  const step = (len * 0.62) / n;
  for (let i = 0; i < n; i++) {
    const pz = len / 2 - 0.05 - (i + 0.5) * step;
    if (shape === 'ball') mesh(k, G.sphere(0.035, 8, 6), color, { p: [0, 0.01, pz], cast: false });
    else if (shape === 'stick') mesh(k, G.cyl(0.03, 0.03, step * 0.95, 8), color, { p: [0, 0.01, pz], r: [Math.PI / 2, 0, 0], cast: false });
    else mesh(k, G.box(0.06, 0.045, step * 0.85), color, { p: [0, 0.01, pz], r: [0, i * 0.4, 0], cast: false });
  }
}

/** Khay đen bày một hàng xiên cùng loại (rộng w theo x). */
function skewerTray(parent: THREE.Object3D, x: number, y: number, z: number, w: number, color: number, shape: 'box' | 'ball' | 'stick', n = 4): void {
  mesh(parent, G.box(w, 0.025, 0.46), 0x1e1e20, { p: [x, y, z], cast: false });
  const count = Math.max(3, Math.floor(w / 0.075));
  for (let i = 0; i < count; i++) skewer(parent, x - w / 2 + 0.04 + (i * (w - 0.08)) / (count - 1), y + 0.035, z, color, n, shape);
}

/**
 * Xe xiên nướng Nhật (kết hợp 2 ảnh mẫu: quầy yakitori đêm + sạp xiên chợ Nishiki): thân quầy gỗ đen trên bánh xe nhỏ, quây
 * vải in sóng biển xanh - dải đỏ vàng - chữ "串焼"; mặt quầy gỗ có máng nướng than hồng dài với hàng xiên đang nướng, khay xiên
 * tempura / xúc xích bạch tuộc / rau, kệ cao phía sau; khay gỗ chìa ra trước treo xích bày xiên thịt sống. Trên cao: mặt tiền
 * gỗ đen với hai cụm ô cửa giấy sáng đèn và bảng hiệu đen "焼鳥 YAKITORI", dãy thẻ menu đỏ - đen treo lủng lẳng, đèn rọi xuống
 * quầy; hai đèn lồng đỏ treo bên phải. Mái phẳng đen che chỗ đầu bếp.
 */
function makeYakitoriCart(): StreetCartModel {
  const g = group(null);
  const L = 2.8;
  const D = 0.8;
  const RH = 2.85;
  const BLACK = 0x2a2420;
  const WOOD = 0x8a5a35;
  const POST = 0x241e1a;
  const win = toon(0xfff1d0, { emissive: 0xffd08a, emissiveIntensity: 0.35 });
  const redPaper = toon(0xd9342b, { emissive: 0xff5a3a, emissiveIntensity: 0.35 });
  // Thân quầy gỗ đen trên 4 bánh xe nhỏ + vải quây sóng biển phía trước
  mesh(g, G.box(L, 0.8, D), BLACK, { p: [0, 0.54, 0] });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const w = group(g, { p: [sx * (L / 2 - 0.2), 0.08, sz * (D / 2 - 0.12)] });
    mesh(w, G.cyl(0.08, 0.08, 0.05, 12), 0x2a2a2a, { r: [Math.PI / 2, 0, 0] });
    mesh(w, G.box(0.05, 0.08, 0.08), 0x8a8f99, { p: [0, 0.07, 0], cast: false });
  }
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.04, 0.74), toon(0xffffff, { map: waveBannerTexture() }));
  banner.position.set(0, 0.54, D / 2 + 0.012);
  g.add(banner);
  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.PlaneGeometry(D - 0.04, 0.74), toon(0xffffff, { map: waveBannerTexture() }));
    side.position.set(sx * (L / 2 + 0.012), 0.54, 0);
    side.rotation.y = sx * Math.PI / 2;
    g.add(side);
  }
  mesh(g, G.box(L + 0.1, 0.05, D + 0.1), WOOD, { p: [0, 0.965, 0] }); // mặt quầy gỗ
  // Máng nướng than dài (bên phải) + hàng xiên đang nướng
  const gx = 0.55;
  mesh(g, G.box(1.1, 0.16, 0.36), 0x3a3a3a, { p: [gx, 1.07, -0.05] });
  mesh(g, G.box(1.14, 0.02, 0.4), 0x55585e, { p: [gx, 1.15, -0.05], cast: false });
  const glow = mesh(g, G.box(1.0, 0.02, 0.28), 0xff6a1e, { p: [gx, 1.13, -0.05], cast: false });
  for (let k = 0; k < 9; k++) {
    const kind = k % 3;
    skewer(g, gx - 0.46 + k * 0.115, 1.19, -0.05, kind === 0 ? 0xa8582a : kind === 1 ? 0x8a4a28 : 0xc9783a, 4, kind === 1 ? 'ball' : 'box', 0.5);
  }
  // Hũ nước sốt tare + quạt giấy
  mesh(g, G.cyl(0.08, 0.09, 0.16, 12), 0x6b3f22, { p: [1.25, 1.07, -0.15] });
  mesh(g, G.cyl(0.07, 0.07, 0.01, 12), 0x3a1e10, { p: [1.25, 1.155, -0.15], cast: false });
  const fan = group(g, { p: [1.22, 1.0, 0.22], r: [-Math.PI / 2 + 0.1, 0, 0.4] });
  mesh(fan, G.cyl(0.11, 0.11, 0.01, 14), 0xf3efe6, { r: [Math.PI / 2, 0, 0], cast: false });
  mesh(fan, G.box(0.02, 0.16, 0.012), 0xc9a26a, { p: [0, -0.15, 0], cast: false });
  // Khay xiên bày bên trái mặt quầy (tempura cam, xúc xích bạch tuộc đỏ, nấm trắng + rau xanh)
  skewerTray(g, -0.95, 1.0, 0.05, 0.36, 0xe89a3a, 'stick', 3);
  skewerTray(g, -0.55, 1.0, 0.05, 0.36, 0xc84a3a, 'stick', 3);
  skewerTray(g, -0.17, 1.0, 0.05, 0.3, 0xefe6d6, 'ball', 4);
  // Kệ cao phía sau (bên trái): khay xiên chiên vàng + rau xanh
  for (const sx of [-1.3, -0.3]) mesh(g, G.box(0.04, 0.3, 0.04), POST, { p: [sx, 1.13, -0.28] });
  mesh(g, G.box(1.1, 0.04, 0.3), WOOD, { p: [-0.8, 1.29, -0.28] });
  skewerTray(g, -1.05, 1.32, -0.28, 0.42, 0xf0c050, 'ball', 3);
  skewerTray(g, -0.57, 1.32, -0.28, 0.42, 0x5fa040, 'stick', 3);
  // Khay gỗ chìa ra trước treo xích: xiên thịt sống hồng, xiên lòng đỏ sẫm, xiên chả trắng hồng
  const tz = D / 2 + 0.28;
  const tray = group(g, { p: [0, 0.98, tz], r: [0.08, 0, 0] });
  mesh(tray, G.box(L - 0.3, 0.04, 0.48), WOOD);
  mesh(tray, G.box(L - 0.26, 0.06, 0.03), 0x6b4628, { p: [0, 0.02, 0.24] });
  const raw = [0xe39a94, 0x9a3a3a, 0xf2d6cf, 0xd98080, 0x7a2f2f];
  for (let k = 0; k < 5; k++) skewerTray(tray, -L / 2 + 0.45 + k * 0.48, 0.035, 0, 0.42, raw[k], k === 2 ? 'stick' : 'box', 3);
  // Thẻ giá đen nhỏ cắm trên khay
  for (const x of [-0.9, 0.1, 1.0]) {
    mesh(tray, G.box(0.008, 0.16, 0.008), 0x8a8f99, { p: [x, 0.1, 0.17], cast: false });
    mesh(tray, G.box(0.14, 0.1, 0.01), 0x1e1a18, { p: [x, 0.2, 0.17], cast: false });
    mesh(tray, G.box(0.12, 0.025, 0.012), 0xf2c230, { p: [x, 0.23, 0.17], cast: false });
  }
  // Bốn cột gỗ đen, hai cột sau lùi ra sau chỗ đầu bếp
  for (const sx of [-1, 1]) for (const z of [0.37, -0.55]) mesh(g, G.box(0.08, RH, 0.08), POST, { p: [sx * (L / 2 - 0.03), RH / 2, z] });
  // Xích treo khay (các mắt xích nhỏ) từ mặt tiền xuống hai góc khay
  for (const sx of [-1, 1]) {
    const x0 = sx * (L / 2 - 0.2);
    const top = RH - 0.62;
    const bot = 1.0;
    const n = 14;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      mesh(g, G.torus(0.028, 0.007, 4, 8), 0x9aa1a8, { p: [x0, top + (bot - top) * u, 0.4 + (tz + 0.2 - 0.4) * u], r: [0, i % 2 ? Math.PI / 2 : 0, 0], cast: false });
    }
  }
  // Mặt tiền trên cao: tấm gỗ đen, hai cụm ô cửa giấy sáng đèn (2 x 4), bảng hiệu đen giữa
  const fz = 0.4;
  const fy = RH - 0.28;
  mesh(g, G.box(L + 0.12, 0.6, 0.14), 0x1e1915, { p: [0, fy, fz] });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
      const x = side * (0.62 + i * 0.19);
      mesh(g, G.box(0.15, 0.2, 0.02), win, { p: [x, fy + 0.12 - j * 0.24, fz + 0.065], cast: false });
    }
  }
  const sg = group(g, { p: [0, fy, fz + 0.08] });
  mesh(sg, G.box(0.9, 0.46, 0.03), 0x0f0d0c);
  mesh(sg, G.box(0.94, 0.5, 0.02), 0x6e6a66, { p: [0, 0, -0.012], cast: false });
  const t1 = signText('焼鳥', '#ffffff', 0.6, 0.26);
  t1.position.set(0, 0.06, 0.02);
  sg.add(t1);
  const t2 = signText('YAKITORI', '#d8d8d8', 0.5, 0.08);
  t2.position.set(0, -0.15, 0.02);
  sg.add(t2);
  // Mái phẳng đen ngắn (để vẫn thấy đầu bếp đứng sau quầy)
  mesh(g, G.box(L + 0.4, 0.06, 1.25), 0x2e2622, { p: [0, RH + 0.03, 0.0] });
  mesh(g, G.box(L + 0.44, 0.1, 0.06), POST, { p: [0, RH, 0.6] });
  // Thanh treo thẻ menu + dãy thẻ đỏ / đen viết chữ
  const ry = RH - 0.62;
  mesh(g, G.cyl(0.012, 0.012, L, 6), 0xb9bfc4, { p: [0, ry, fz - 0.02], r: [0, 0, Math.PI / 2], cast: false });
  const words = ['塩', '焼', '肉', '野', '海', '鶏', '豚', '牛', '串', '酒'];
  words.forEach((w, i) => {
    const x = -L / 2 + 0.2 + i * ((L - 0.4) / (words.length - 1));
    const red = i % 2 === 1;
    const tag = group(g, { p: [x, ry - 0.17, fz - 0.02], r: [0, 0, (i % 3 - 1) * 0.04] });
    mesh(tag, G.box(0.19, 0.28, 0.01), red ? 0xc8352a : 0x1e1a18, { cast: false });
    mesh(tag, G.box(0.17, 0.03, 0.012), red ? 0x1e1a18 : 0xc8352a, { p: [0, 0.13, 0], cast: false });
    const t = signText(w, red ? '#1e1a18' : '#f2c230', 0.15, 0.15);
    t.position.set(0, -0.02, 0.008);
    tag.add(t);
  });
  // Đèn rọi nhỏ dưới mặt tiền chiếu xuống quầy
  for (const x of [-0.9, 0, 0.9]) {
    const lamp = group(g, { p: [x, RH - 0.66, fz - 0.15], r: [0.5, 0, 0] });
    mesh(lamp, G.cyl(0.05, 0.07, 0.12, 10), 0x2a2a2a, { cast: false });
    mesh(lamp, G.cyl(0.055, 0.055, 0.01, 10), win, { p: [0, -0.065, 0], cast: false });
  }
  // Hai đèn lồng đỏ treo ngoài cột phải
  for (const [z, y] of [[0.3, 1.95], [-0.2, 2.05]] as const) {
    const lamp = group(g, { p: [L / 2 + 0.25, y, z] });
    mesh(lamp, G.cyl(0.006, 0.006, RH - y, 4), 0x3a2e24, { p: [0, (RH - y) / 2, 0], cast: false });
    mesh(lamp, G.sphere(0.2, 12, 10), redPaper, { s: [1, 1.15, 1], cast: false });
    for (const dy of [-0.23, 0.23]) mesh(lamp, G.cyl(0.1, 0.1, 0.04, 10), 0x1e1a18, { p: [0, dy, 0], cast: false });
  }
  mesh(g, G.box(0.5, 0.04, 0.04), POST, { p: [L / 2 + 0.2, RH - 0.02, 0.05], r: [0, Math.PI / 2, 0], cast: false }); // xà treo đèn lồng
  return { g, glow, hot: [gx, 1.3], roof: { w: L + 0.4, d: 1.9, h: RH - 0.1 }, lamps: [win, redPaper] };
}

/** Bảng menu vàng trước thân xe takoyaki (theo ảnh mẫu quầy Osaka): dải đỏ "たこ焼き", ba ô ảnh hộp bánh + giá "6個 650円". */
let takoMenuTex: THREE.Texture | null = null;
function takoMenuTexture(): THREE.Texture {
  if (takoMenuTex) return takoMenuTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 200;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f2d43a';
  g.fillRect(0, 0, 512, 200);
  g.fillStyle = '#c8352a';
  g.fillRect(0, 0, 512, 44);
  g.fillStyle = '#ffffff';
  g.font = 'bold 34px "Noto Sans JP", "Yu Gothic", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('たこ焼き · お好み焼き', 256, 23);
  const labels = ['ソース', 'ねぎポン', 'チーズ'];
  for (let k = 0; k < 3; k++) {
    const x0 = 14 + k * 166;
    g.fillStyle = '#fff8dc';
    g.fillRect(x0, 54, 152, 96);
    g.fillStyle = '#e8e0c8';
    g.beginPath();
    g.ellipse(x0 + 76, 102, 64, 38, 0, 0, Math.PI * 2);
    g.fill();
    // 6 viên bánh trong hộp
    for (let i = 0; i < 6; i++) {
      const bx = x0 + 40 + (i % 3) * 36;
      const by = 88 + Math.floor(i / 3) * 28;
      g.fillStyle = '#c98a3a';
      g.beginPath();
      g.arc(bx, by, 15, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = k === 2 ? '#f6e27a' : '#5a2a14';
      g.beginPath();
      g.arc(bx, by - 3, 10, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = k === 1 ? '#5fa040' : '#ffffff';
      g.fillRect(bx - 8, by - 5, 16, 3);
    }
    g.fillStyle = '#c8352a';
    g.font = 'bold 22px "Noto Sans JP", "Yu Gothic", sans-serif';
    g.fillText(labels[k], x0 + 76, 166);
    g.fillStyle = '#1e1a18';
    g.font = 'bold 20px "Noto Sans JP", "Yu Gothic", sans-serif';
    g.fillText(`6個 ${650 + k * 50}円`, x0 + 76, 188);
  }
  takoMenuTex = new THREE.CanvasTexture(c);
  takoMenuTex.colorSpace = THREE.SRGBColorSpace;
  return takoMenuTex;
}

/** Xúc tu bạch tuộc: chuỗi viên tròn nhỏ dần dọc đường cong (sx hướng ra hai bên, up > 0 cong lên). Trả điểm cuối. */
function tentacle(parent: THREE.Object3D, mat: THREE.Material, x: number, y: number, z: number, sx: number, up: number, n = 8): [number, number, number] {
  let end: [number, number, number] = [x, y, z];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const px = x + sx * (0.04 + u * 0.5);
    const py = y - 0.12 * Math.sin(u * Math.PI) + up * u * u;
    const pz = z + 0.06 * Math.sin(u * Math.PI);
    mesh(parent, G.sphere(0.1 - u * 0.045, 10, 8), mat, { p: [px, py, pz], cast: false });
    end = [px, py, pz];
  }
  return end;
}

/** Viên takoyaki: vàng nâu, sốt nâu sẫm phía trên, vệt mayonnaise trắng + rong aonori xanh. */
function takoBall(parent: THREE.Object3D, x: number, y: number, z: number, r: number, done = true): void {
  mesh(parent, G.sphere(r, 10, 8), done ? 0xc98a3a : 0xe8c27a, { p: [x, y, z], cast: false });
  if (!done) return;
  mesh(parent, G.sphere(r * 0.82, 10, 6), 0x5a2a14, { p: [x, y + r * 0.3, z], s: [1, 0.55, 1], cast: false });
  mesh(parent, G.box(r * 1.4, r * 0.12, r * 0.2), 0xffffff, { p: [x, y + r * 0.72, z], r: [0, 0.6, 0], cast: false });
  mesh(parent, G.box(r * 0.25, r * 0.12, r * 0.25), 0x4f8a3a, { p: [x + r * 0.3, y + r * 0.75, z - r * 0.2], cast: false });
}

/**
 * Xe takoyaki / okonomiyaki (kết hợp 2 ảnh mẫu: xe yatai hoạt hình + quầy takoyaki Osaka): thân gỗ đỏ viền xanh ngọc trên
 * hai bánh xe gỗ nan hoa lớn có chắn bùn, tay kéo dài bên trái quấn dây thừng; mặt trước dán bảng menu vàng có ảnh hộp bánh +
 * giá. Mặt quầy: khuôn gang dài nhiều lỗ tròn (bánh chín vàng / còn sống) trên bếp ga có lửa, chảo phẳng teppan với hai cái
 * okonomiyaki rưới sốt + mayonnaise + cá bào và đống mì yakisoba, thuyền giấy bánh làm sẵn, chồng đĩa, chai sốt. Bốn cột gỗ
 * đỡ mái ngói xanh hai dốc; dưới mép mái treo rèm thẻ cam "たこ焼き", đèn tròn soi xuống quầy; đèn lồng giấy cam lớn treo móc
 * ở góc trái, dãy đèn lồng đỏ nhỏ bên phải. Trên nóc: chú bạch tuộc đội khăn hachimaki, hai xúc tu giơ viên takoyaki.
 */
function makeTakoyakiCart(): StreetCartModel {
  const g = group(null);
  const L = 2.8;
  const D = 0.8;
  const RH = 2.6;
  const RED = 0xa8403a;
  const RED_DK = 0x7e2e2a;
  const TEAL = 0x3f7f9a;
  const WOOD = 0xd9a86a;
  const POST = 0x8a3a32;
  const STEEL = 0xc9cfd4;
  const lantern = toon(0xffa64a, { emissive: 0xff8a2e, emissiveIntensity: 0.35 });
  const redPaper = toon(0xd9342b, { emissive: 0xff5a3a, emissiveIntensity: 0.35 });
  const spot = toon(0xfff3c4, { emissive: 0xffd98a, emissiveIntensity: 0.35 });
  // Thân xe gỗ đỏ: ván dọc, viền xanh ngọc ở góc + chân đế
  mesh(g, G.box(L, 0.66, D), RED, { p: [0, 0.6, 0] });
  for (let i = 0; i < 13; i++) mesh(g, G.box(0.015, 0.62, 0.01), RED_DK, { p: [-L / 2 + 0.11 + i * ((L - 0.22) / 12), 0.6, D / 2 + 0.006], cast: false });
  mesh(g, G.box(L + 0.06, 0.08, D + 0.06), TEAL, { p: [0, 0.27, 0] });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(g, G.box(0.07, 0.68, 0.07), TEAL, { p: [sx * (L / 2), 0.6, sz * (D / 2)] });
  // Bảng menu vàng có ảnh giữa thân xe
  const menu = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.58), toon(0xffffff, { map: takoMenuTexture() }));
  menu.position.set(-0.15, 0.6, D / 2 + 0.014);
  g.add(menu);
  mesh(g, G.box(1.56, 0.64, 0.015), 0x2a2420, { p: [-0.15, 0.6, D / 2 + 0.005], cast: false });
  // Mặt quầy gỗ sáng
  mesh(g, G.box(L + 0.16, 0.06, D + 0.12), WOOD, { p: [0, 0.96, 0.02] });
  mesh(g, G.box(L + 0.18, 0.03, 0.03), 0xb98a52, { p: [0, 0.94, D / 2 + 0.08], cast: false });
  // Hai bánh xe gỗ nan hoa lớn + chắn bùn xanh, chân chống sau
  for (const sx of [-1, 1]) {
    const wheel = group(g, { p: [sx * (L / 2 - 0.42), 0.42, D / 2 + 0.07] });
    mesh(wheel, G.torus(0.38, 0.05, 6, 24), 0xc98a55);
    mesh(wheel, G.torus(0.33, 0.015, 4, 24), 0x8a5a35, { cast: false });
    mesh(wheel, G.cyl(0.07, 0.07, 0.09, 10), 0x6b4628, { r: [Math.PI / 2, 0, 0] });
    for (let k = 0; k < 6; k++) mesh(wheel, G.box(0.035, 0.7, 0.03), 0xb07a48, { r: [0, 0, (k * Math.PI) / 6], cast: false });
    mesh(g, G.torus(0.46, 0.04, 4, 16, Math.PI), TEAL, { p: [sx * (L / 2 - 0.42), 0.42, D / 2 + 0.07], cast: false }); // chắn bùn
    mesh(g, G.box(0.07, 0.3, 0.07), RED_DK, { p: [sx * (L / 2 - 0.2), 0.15, -0.28] });
  }
  // Tay kéo dài bên trái (hai càng + thanh ngang), dây thừng quấn
  for (const z of [-0.25, 0.25]) mesh(g, G.box(0.75, 0.06, 0.06), TEAL, { p: [-L / 2 - 0.36, 0.78, z] });
  mesh(g, G.cyl(0.03, 0.03, 0.6, 8), TEAL, { p: [-L / 2 - 0.72, 0.78, 0], r: [Math.PI / 2, 0, 0] });
  for (let k = 0; k < 4; k++) mesh(g, G.torus(0.05, 0.014, 4, 10), 0xd9c08a, { p: [-L / 2 - 0.2 - k * 0.05, 0.78, 0.25], r: [0, Math.PI / 2, 0], cast: false });
  for (let k = 0; k < 5; k++) mesh(g, G.torus(0.035, 0.012, 4, 8), 0xd9c08a, { p: [-L / 2 - 0.05, 0.7 - k * 0.06, 0.32], r: [0, k % 2 ? Math.PI / 2 : 0, 0], cast: false }); // dây thừng thõng xuống
  // Khuôn takoyaki gang dài trên bếp ga (bên phải): 4 hàng x 10 lỗ, phần lớn bánh chín, vài lỗ bánh còn sống / trống
  const gx = 0.55;
  const gz = -0.08;
  mesh(g, G.box(1.4, 0.12, 0.5), 0x8a8f99, { p: [gx, 1.05, gz] }); // thân bếp inox
  mesh(g, G.box(1.42, 0.04, 0.03), STEEL, { p: [gx, 1.12, gz + 0.26], cast: false });
  const glow = mesh(g, G.box(1.24, 0.02, 0.36), 0xff6a1e, { p: [gx, 1.115, gz], cast: false }); // lửa ga
  mesh(g, G.box(1.3, 0.05, 0.42), 0x26262a, { p: [gx, 1.15, gz] }); // mặt khuôn gang
  for (let r = 0; r < 4; r++) for (let c = 0; c < 10; c++) {
    const x = gx - 0.567 + c * 0.126;
    const z = gz - 0.15 + r * 0.1;
    mesh(g, G.cyl(0.045, 0.045, 0.012, 10), 0x0e0e10, { p: [x, 1.177, z], cast: false });
    const n = (r * 10 + c) % 7;
    if (n === 3) continue; // lỗ trống
    takoBall(g, x, 1.2, z, 0.042, n !== 5 && c < 8);
  }
  // Chảo phẳng teppan bên trái khuôn: hai cái okonomiyaki + đống mì yakisoba
  const tx = -0.62;
  mesh(g, G.box(0.9, 0.08, 0.5), 0x55585e, { p: [tx, 1.03, gz] });
  mesh(g, G.box(0.92, 0.02, 0.52), 0x3a3c40, { p: [tx, 1.08, gz], cast: false });
  for (const ox of [-0.2, 0.2]) {
    const o = group(g, { p: [tx + ox - 0.05, 1.1, gz - 0.03] });
    mesh(o, G.cyl(0.15, 0.16, 0.05, 16), 0xb8763a, { p: [0, 0.025, 0], cast: false });
    mesh(o, G.cyl(0.13, 0.13, 0.01, 16), 0x5a2a14, { p: [0, 0.055, 0], cast: false }); // sốt okonomi
    for (let k = 0; k < 4; k++) mesh(o, G.box(0.22, 0.008, 0.012), 0xffffff, { p: [0, 0.062, -0.08 + k * 0.055], r: [0, 0.5, 0], cast: false }); // mayonnaise
    for (let k = 0; k < 7; k++) mesh(o, G.box(0.03, 0.006, 0.02), 0xe8b89a, { p: [Math.cos(k * 2.1) * 0.07, 0.068, Math.sin(k * 2.1) * 0.07], r: [0, k, 0.3], cast: false }); // cá bào
  }
  for (let k = 0; k < 9; k++) mesh(g, G.cyl(0.008, 0.008, 0.16, 4), 0xe0b860, { p: [tx + 0.05 + (k % 3) * 0.03, 1.12 + Math.floor(k / 3) * 0.012, gz + 0.16 + (k % 2) * 0.02], r: [Math.PI / 2, k * 0.6, 0], cast: false }); // mì yakisoba
  // Thuyền giấy bánh làm sẵn trước quầy + chồng đĩa + chai sốt
  for (const [bx, bz] of [[-0.05, 0.3], [0.3, 0.32], [1.2, 0.3]] as const) {
    mesh(g, G.box(0.24, 0.04, 0.13), 0xd9b98a, { p: [bx, 1.01, bz] });
    for (let i = 0; i < 6; i++) takoBall(g, bx - 0.07 + (i % 3) * 0.07, 1.055, bz - 0.03 + Math.floor(i / 3) * 0.06, 0.03);
  }
  for (let k = 0; k < 7; k++) mesh(g, G.cyl(0.13, 0.1, 0.025, 14), k % 2 ? 0xf3efe6 : 0xe6e0d2, { p: [-1.2, 1.0 + k * 0.026, 0.05] });
  for (const [bx, col, cap] of [[-1.15, 0x5a2a14, 0xc8352a], [-1.05, 0xf3efe6, 0xc8352a], [-0.95, 0x4f8a3a, 0xf2c230]] as const) {
    mesh(g, G.cyl(0.035, 0.035, 0.16, 8), col, { p: [bx, 1.07, -0.25] });
    mesh(g, G.cone(0.03, 0.05, 8), cap, { p: [bx, 1.17, -0.25], cast: false });
  }
  // Bốn cột gỗ đỏ sẫm, hai cột sau lùi ra sau chỗ đầu bếp
  for (const sx of [-1, 1]) for (const z of [0.4, -0.55]) mesh(g, G.box(0.08, RH, 0.08), POST, { p: [sx * (L / 2 - 0.03), RH / 2, z] });
  for (const z of [0.4, -0.55]) mesh(g, G.box(L + 0.06, 0.08, 0.08), POST, { p: [0, RH - 0.04, z] }); // xà ngang
  // Mái ngói xanh hai dốc: hàng ngói so le, mép trắng xám
  const RW = L + 0.5;
  const z0 = -0.08;
  const half = 0.85;
  const rise = 0.45;
  const ang = Math.atan2(rise, half);
  const len = Math.hypot(half, rise);
  const roof = group(g, { p: [0, RH + rise, z0] });
  const tiles = [0x3f7fb8, 0x3672a8, 0x2f6698];
  for (const s of [1, -1]) {
    const slope = group(roof, { r: [s * ang, 0, 0] });
    mesh(slope, G.box(RW + 0.03, 0.03, len), 0x24486a, { p: [0, -0.03, s * len / 2] });
    const rows = 4;
    const cols = 7;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols + (j % 2); i++) {
      const w = RW / cols;
      const x = -RW / 2 + (i + (j % 2 ? 0 : 0.5)) * w;
      const cw = j % 2 && (i === 0 || i === cols) ? w * 0.5 : w * 0.94;
      const cx = j % 2 && i === 0 ? -RW / 2 + w * 0.25 : j % 2 && i === cols ? RW / 2 - w * 0.25 : x;
      mesh(slope, G.box(cw, 0.05, (len / rows) * 0.92), tiles[(i * 3 + j) % 3], { p: [cx, 0.01, s * (j + 0.5) * (len / rows)], r: [s * -0.05, 0, (i % 2 ? 0.02 : -0.02)], cast: j < 1 });
    }
    mesh(slope, G.box(RW + 0.08, 0.1, 0.06), 0xd9d6cc, { p: [0, -0.01, s * (len + 0.01)] }); // mép trắng xám
  }
  mesh(roof, G.box(RW + 0.08, 0.1, 0.14), 0xd9d6cc, { p: [0, 0.03, 0] }); // đòn nóc
  for (const sx of [-1, 1]) for (const z of [0.4, -0.55]) mesh(g, G.box(0.05, 0.36, 0.05), POST, { p: [sx * (L / 2 - 0.03), RH + 0.1, z + (z > 0 ? 0.1 : -0.1)], r: [z > 0 ? 0.6 : -0.6, 0, 0], cast: false }); // thanh chống mái
  // Bảng gỗ trắng sau lưng bạch tuộc + chú bạch tuộc đội khăn
  const top = RH + rise + 0.05;
  mesh(g, G.box(1.5, 0.5, 0.06), 0xe9e4d8, { p: [0, top + 0.2, z0 - 0.08] });
  mesh(g, G.box(1.56, 0.06, 0.08), 0xc9c4b6, { p: [0, top + 0.46, z0 - 0.08], cast: false });
  const tako = toon(0xe8946a);
  const oc = group(g, { p: [0, top + 0.42, z0 + 0.05] });
  mesh(oc, G.sphere(0.42, 18, 14), tako, { s: [1, 0.86, 0.9] });
  mesh(oc, G.torus(0.37, 0.05, 6, 20), 0xf3efe6, { p: [0, 0.16, 0], r: [Math.PI / 2 - 0.1, 0, 0], cast: false }); // khăn hachimaki
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    mesh(oc, G.box(0.05, 0.03, 0.05), 0xc9c4b6, { p: [Math.cos(a) * 0.37, 0.16 + Math.sin(a) * 0.04, Math.sin(a) * 0.37], r: [0, -a, 0.6], cast: false }); // vân xoắn
  }
  mesh(oc, G.sphere(0.07, 8, 6), 0xf3efe6, { p: [-0.3, 0.25, -0.18], cast: false }); // nút khăn
  for (const sx of [-1, 1]) {
    mesh(oc, G.sphere(0.08, 10, 8), 0xffffff, { p: [sx * 0.14, 0.0, 0.33], s: [1, 1.1, 0.6], cast: false });
    mesh(oc, G.sphere(0.045, 8, 6), 0x1e1a18, { p: [sx * 0.13, -0.01, 0.38], cast: false });
    mesh(oc, G.box(0.15, 0.035, 0.03), 0x5a2a20, { p: [sx * 0.14, 0.1, 0.36], r: [0, 0, sx * -0.4], cast: false }); // lông mày cau có
  }
  mesh(oc, G.torus(0.05, 0.022, 6, 12), 0xc8352a, { p: [0, -0.18, 0.35], cast: false }); // miệng chữ O
  // Xúc tu: hai cái giơ lên cầm viên takoyaki, hai cái thõng xuống mái
  for (const sx of [-1, 1]) {
    const e = tentacle(oc, tako, sx * 0.25, -0.22, 0.1, sx, 0.4);
    takoBall(oc, e[0], e[1] + 0.1, e[2], 0.1);
    tentacle(oc, tako, sx * 0.15, -0.3, 0.2, sx, -0.15, 7);
  }
  // Rèm thẻ cam "たこ焼き" dưới mép mái trước + thanh treo
  const nz = 0.45;
  mesh(g, G.cyl(0.012, 0.012, 1.3, 6), 0x3a2e24, { p: [0.45, RH - 0.1, nz], r: [0, 0, Math.PI / 2], cast: false });
  ['た', 'こ', '焼', 'き'].forEach((ch, i) => {
    const tag = group(g, { p: [-0.03 + i * 0.32, RH - 0.3, nz], r: [0, 0, (i % 2 ? 0.03 : -0.03)] });
    mesh(tag, G.box(0.28, 0.36, 0.012), 0xf2a33a, { cast: false });
    mesh(tag, G.box(0.08, 0.05, 0.014), 0xd9822a, { p: [0.08, -0.17, 0], cast: false }); // mép rách
    const t = signText(ch, '#fff4dc', 0.22, 0.22);
    t.position.set(0, -0.02, 0.009);
    tag.add(t);
  });
  // Hai đèn tròn soi xuống quầy dưới xà trước
  for (const x of [-0.6, 0.6]) {
    mesh(g, G.cyl(0.11, 0.11, 0.04, 14), 0x2a2a2a, { p: [x, RH - 0.1, 0.25], cast: false });
    mesh(g, G.cyl(0.085, 0.085, 0.01, 14), spot, { p: [x, RH - 0.125, 0.25], cast: false });
  }
  // Đèn lồng giấy cam lớn treo móc cong ở góc trái trước
  const hook = group(g, { p: [-L / 2 - 0.03, RH - 0.2, 0.45] });
  mesh(hook, G.cyl(0.015, 0.015, 0.4, 6), 0x3a2e24, { p: [-0.2, 0, 0], r: [0, 0, Math.PI / 2], cast: false });
  mesh(hook, G.torus(0.05, 0.012, 4, 8, Math.PI), 0x3a2e24, { p: [-0.4, -0.05, 0], cast: false });
  mesh(hook, G.cyl(0.006, 0.006, 0.12, 4), 0x3a2e24, { p: [-0.42, -0.14, 0], cast: false });
  mesh(hook, G.sphere(0.2, 14, 10), lantern, { p: [-0.42, -0.42, 0], s: [1, 1.3, 1], cast: false });
  for (const dy of [-0.68, -0.16]) mesh(hook, G.cyl(0.09, 0.09, 0.05, 10), 0x2a2420, { p: [-0.42, dy, 0], cast: false });
  // Dãy đèn lồng đỏ nhỏ dọc mép mái bên phải
  for (let k = 0; k < 3; k++) {
    const z = 0.3 - k * 0.38;
    const y = RH - 0.35;
    mesh(g, G.cyl(0.005, 0.005, 0.2, 4), 0x3a2e24, { p: [L / 2 + 0.1, y + 0.2, z], cast: false });
    mesh(g, G.sphere(0.11, 10, 8), redPaper, { p: [L / 2 + 0.1, y, z], s: [1, 1.2, 1], cast: false });
    for (const dy of [-0.13, 0.13]) mesh(g, G.cyl(0.05, 0.05, 0.03, 8), 0x1e1a18, { p: [L / 2 + 0.1, y + dy, z], cast: false });
  }
  mesh(g, G.box(0.08, 0.04, 1.1), POST, { p: [L / 2 + 0.06, RH + 0.02, -0.08], cast: false }); // xà treo đèn
  return { g, glow, hot: [gx, 1.3], roof: { w: RW, d: 1.9, h: RH - 0.1 }, lamps: [lantern, redPaper, spot] };
}

/** Băng rôn đỏ trước thân xe tokbokki: chữ vàng "떡볶이 · 김밥 · 튀김", dòng phụ trắng, hai quả ớt hai bên. */
let tteokTex: THREE.Texture | null = null;
function tteokBannerTexture(): THREE.Texture {
  if (tteokTex) return tteokTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#c8302a';
  g.fillRect(0, 0, 512, 128);
  g.fillStyle = '#f2c230';
  g.fillRect(0, 0, 512, 8);
  g.fillRect(0, 120, 512, 8);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffd84a';
  g.font = 'bold 50px "Malgun Gothic", "Noto Sans KR", sans-serif';
  g.fillText('떡볶이 · 김밥 · 튀김', 256, 80);
  g.fillStyle = '#ffffff';
  g.font = 'bold 20px "Malgun Gothic", "Noto Sans KR", sans-serif';
  g.fillText('TTEOKBOKKI · KIMBAP · TWIGIM', 256, 30);
  for (const x of [26, 486]) {
    g.fillStyle = '#e83a1e';
    g.beginPath();
    g.ellipse(x, 64, 11, 30, x < 256 ? 0.3 : -0.3, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#3f8a3a';
    g.fillRect(x - 5, 28, 10, 10);
  }
  tteokTex = new THREE.CanvasTexture(c);
  tteokTex.colorSpace = THREE.SRGBColorSpace;
  return tteokTex;
}

/** Cục đồ chiên twigim: khối gồ ghề vàng ruộm (lớp bột chiên), dài dọc x. */
function twigimLump(parent: THREE.Object3D, x: number, y: number, z: number, s: number, color = 0xe8c86a, ry = 0): void {
  mesh(parent, G.ico(0.06, 0), color, { p: [x, y, z], s: [s * 1.6, s * 0.7, s], r: [0.2, ry, 0.1], cast: false });
}

/**
 * Xe tokbokki Hàn Quốc (kết hợp 2 ảnh mẫu: quầy tokbokki - kimbap chợ đêm + quầy đồ chiên Myeongdong): thân xe inox trên bánh
 * xe nhỏ, băng rôn đỏ chữ vàng "떡볶이 · 김밥 · 튀김"; mặt quầy có chảo vuông inox tokbokki đỏ au (bánh gạo, chả cá, trứng luộc,
 * vá nhựa đỏ) trên bếp ga, khay nước dùng cắm xiên chả cá gấp sóng, khay nghiêng phía trước bày kimbap cuộn + khoanh, xiên
 * xúc xích - bánh gạo xếp chồng, đống đồ chiên (mực, ớt, tôm, há cảo) có thẻ tên. Trên cao: bảng gỗ lớn chữ "떡볶이 김밥"
 * có hình tô, hai đèn rọi, dãy cờ menu có ảnh món; mái bạt cam pojangmacha; kệ inox treo bịch snack bên phải; hai đèn lồng
 * giấy vàng bên trái.
 */
function makeTteokbokkiCart(): StreetCartModel {
  const g = group(null);
  const L = 2.9;
  const D = 0.85;
  const RH = 2.7;
  const STEEL = 0xc9d3dc;
  const STEEL_DK = 0x9aa6b2;
  const POST = 0x8a949e;
  const spot = toon(0xfff3c4, { emissive: 0xffd98a, emissiveIntensity: 0.35 });
  const lantern = toon(0xfff0b8, { emissive: 0xffd070, emissiveIntensity: 0.35 });
  // Thân xe inox + băng rôn đỏ + bánh xe đẩy
  mesh(g, G.box(L, 0.78, D), STEEL, { p: [0, 0.55, 0] });
  mesh(g, G.box(L + 0.04, 0.06, D + 0.04), STEEL_DK, { p: [0, 0.18, 0] });
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.2, 0.5), toon(0xffffff, { map: tteokBannerTexture() }));
  banner.position.set(0, 0.5, D / 2 + 0.012);
  g.add(banner);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const w = group(g, { p: [sx * (L / 2 - 0.22), 0.08, sz * (D / 2 - 0.14)] });
    mesh(w, G.cyl(0.08, 0.08, 0.05, 12), 0x2a2a2a, { r: [Math.PI / 2, 0, 0] });
    mesh(w, G.box(0.05, 0.09, 0.08), 0x8a8f99, { p: [0, 0.08, 0], cast: false });
  }
  mesh(g, G.box(L + 0.1, 0.05, D + 0.1), STEEL_DK, { p: [0, 0.965, 0] }); // mặt quầy inox
  // Chảo vuông tokbokki trên bếp ga (giữa - phải)
  const px = 0.25;
  const pz = -0.12;
  mesh(g, G.box(1.08, 0.1, 0.6), 0x3a3a3a, { p: [px, 1.04, pz] }); // bếp ga
  const glow = mesh(g, G.box(0.95, 0.02, 0.5), 0xff6a1e, { p: [px, 1.1, pz], cast: false });
  const pan = group(g, { p: [px, 1.1, pz] });
  mesh(pan, G.box(1.02, 0.03, 0.56), STEEL, { p: [0, 0.015, 0] });
  for (const sx of [-1, 1]) mesh(pan, G.box(0.02, 0.15, 0.56), STEEL, { p: [sx * 0.5, 0.08, 0] });
  for (const sz of [-1, 1]) mesh(pan, G.box(1.02, 0.15, 0.02), STEEL, { p: [0, 0.08, sz * 0.27] });
  for (const sx of [-1, 1]) mesh(pan, G.torus(0.05, 0.012, 4, 10, Math.PI), 0x8a8f99, { p: [sx * 0.54, 0.14, 0], r: [0, Math.PI / 2, 0], cast: false }); // quai chảo
  mesh(pan, G.box(0.98, 0.01, 0.52), 0xd9431e, { p: [0, 0.12, 0], cast: false }); // nước sốt đỏ
  for (let k = 0; k < 34; k++) {
    const x = -0.44 + ((k * 37) % 89) / 89 * 0.88;
    const z = -0.22 + ((k * 53) % 61) / 61 * 0.44;
    mesh(pan, G.cyl(0.018, 0.018, 0.1, 6), 0xf0905a, { p: [x, 0.13, z], r: [Math.PI / 2, (k * 1.3) % 3, 0], cast: false }); // bánh gạo
  }
  for (let k = 0; k < 6; k++) mesh(pan, G.box(0.1, 0.012, 0.06), 0xe0a060, { p: [-0.35 + k * 0.14, 0.13, (k % 2 ? 0.12 : -0.14)], r: [0, k * 0.7, 0], cast: false }); // chả cá miếng
  for (const [x, z] of [[-0.25, 0.05], [0.3, -0.08]] as const) mesh(pan, G.sphere(0.045, 10, 8), 0xf6efe4, { p: [x, 0.135, z], s: [1, 0.8, 1.2], cast: false }); // trứng luộc
  for (let k = 0; k < 10; k++) mesh(pan, G.box(0.03, 0.006, 0.01), 0x5fa040, { p: [-0.4 + k * 0.09, 0.132, Math.sin(k * 2.3) * 0.18], r: [0, k, 0], cast: false }); // hành lá
  const ladle = group(pan, { p: [-0.1, 0.16, 0.05], r: [0.15, 0.5, -0.5] });
  mesh(ladle, G.sphere(0.06, 8, 6), 0xd9342b, { s: [1, 0.4, 1], cast: false });
  mesh(ladle, G.cyl(0.012, 0.012, 0.5, 6), 0xd9342b, { p: [0.25, 0.04, 0], r: [0, 0, Math.PI / 2 - 0.2], cast: false });
  // Khay nước dùng cắm xiên chả cá gấp sóng (phải, sau)
  const ex = 1.08;
  const eb = group(g, { p: [ex, 0.99, -0.12] });
  mesh(eb, G.box(0.58, 0.14, 0.5), STEEL, { p: [0, 0.07, 0] });
  mesh(eb, G.box(0.54, 0.01, 0.46), 0xc9a060, { p: [0, 0.13, 0], cast: false });
  for (let k = 0; k < 9; k++) {
    const sk = group(eb, { p: [-0.2 + (k % 3) * 0.2, 0.13, -0.15 + Math.floor(k / 3) * 0.15], r: [-0.25 + (k % 2) * 0.12, 0, (k % 3 - 1) * 0.12] });
    mesh(sk, G.cyl(0.005, 0.005, 0.5, 4), 0xd9c08a, { p: [0, 0.2, 0], cast: false });
    for (let i = 0; i < 4; i++) mesh(sk, G.box(0.1, 0.035, 0.03), i % 2 ? 0xd9b77a : 0xc9a060, { p: [(i % 2 ? 0.015 : -0.015), 0.04 + i * 0.035, 0], cast: false });
  }
  mesh(eb, G.cyl(0.05, 0.05, 0.03, 8), 0xb9bfc4, { p: [0.18, 0.2, 0.17], cast: false }); // vá múc nước dùng
  // Ống inox cắm kẹp gắp + chén nước chấm
  mesh(g, G.cyl(0.05, 0.05, 0.14, 10), STEEL, { p: [0.95, 1.06, 0.25] });
  for (const [dx, col] of [[-0.015, 0x1e1e1e], [0.015, 0x8a2020]] as const) mesh(g, G.box(0.02, 0.28, 0.015), col, { p: [0.95 + dx, 1.2, 0.25], r: [0, 0, dx * 6], cast: false });
  for (let k = 0; k < 3; k++) mesh(g, G.cyl(0.04, 0.03, 0.035, 10), 0xf3efe6, { p: [1.15 + k * 0.1, 1.01, 0.3] });
  for (let k = 0; k < 3; k++) mesh(g, G.cyl(0.032, 0.032, 0.005, 10), 0x8a2a1a, { p: [1.15 + k * 0.1, 1.03, 0.3], cast: false });
  // Bên trái mặt quầy: cuộn kimbap chờ cắt + thớt
  mesh(g, G.box(0.5, 0.03, 0.3), 0xd9b88a, { p: [-1.0, 1.005, -0.15] });
  for (let k = 0; k < 3; k++) mesh(g, G.cyl(0.04, 0.04, 0.4, 12), 0x1e2a1e, { p: [-1.0, 1.06, -0.25 + k * 0.1], r: [0, 0, Math.PI / 2] });
  // Khay nghiêng phía trước: kimbap, xiên xúc xích - bánh gạo, đồ chiên có thẻ tên
  const tz = D / 2 + 0.22;
  const tray = group(g, { p: [0, 0.98, tz], r: [0.18, 0, 0] });
  mesh(tray, G.box(L - 0.1, 0.03, 0.5), STEEL);
  mesh(tray, G.box(L - 0.06, 0.06, 0.02), STEEL_DK, { p: [0, 0.02, 0.25] });
  // Kimbap: hai cuộn + hàng khoanh cắt
  for (const z of [-0.14, -0.05]) mesh(tray, G.cyl(0.04, 0.04, 0.5, 12), 0x1e2a1e, { p: [-1.05, 0.05, z], r: [0, 0, Math.PI / 2], cast: false });
  for (let i = 0; i < 7; i++) {
    const kx = -1.3 + i * 0.075;
    const slice = group(tray, { p: [kx, 0.05, 0.1], r: [Math.PI / 2 - 0.4, 0, 0] });
    mesh(slice, G.cyl(0.035, 0.035, 0.025, 12), 0x1e2a1e, { cast: false });
    mesh(slice, G.cyl(0.03, 0.03, 0.027, 12), 0xf6f1e4, { cast: false });
    for (const [dx, dz, col] of [[0, 0, 0xf2c230], [0.012, 0.01, 0xe2703a], [-0.012, 0.008, 0x5fa040], [0.004, -0.013, 0xe39a94]] as const) mesh(slice, G.box(0.01, 0.03, 0.01), col, { p: [dx, 0, dz], cast: false });
  }
  // Xiên xúc xích - bánh gạo (sotteok) xếp hai tầng
  for (let layer = 0; layer < 2; layer++) for (let k = 0; k < (layer ? 3 : 4); k++) {
    const sk = group(tray, { p: [-0.62 + k * 0.1 + layer * 0.05, 0.04 + layer * 0.05, 0], r: [0, 0, 0] });
    mesh(sk, G.cyl(0.005, 0.005, 0.46, 4), 0xd9c08a, { r: [Math.PI / 2, 0, 0], cast: false });
    for (let i = 0; i < 6; i++) {
      if (i % 2) mesh(sk, G.box(0.06, 0.04, 0.05), 0xf6f1e4, { p: [0, 0.005, -0.16 + i * 0.06], cast: false });
      else mesh(sk, G.cyl(0.025, 0.025, 0.055, 8), 0xa8582a, { p: [0, 0.005, -0.16 + i * 0.06], r: [Math.PI / 2, 0, 0], cast: false });
    }
  }
  // Đồ chiên twigim: mực khoanh, ớt nhồi xanh, tôm cong đuôi đỏ, há cảo chiên
  for (let k = 0; k < 10; k++) twigimLump(tray, -0.1 + (k % 5) * 0.1, 0.05 + Math.floor(k / 5) * 0.04, -0.1 + Math.floor(k / 5) * 0.08, 1, k % 3 ? 0xe8c86a : 0xd9b050, k);
  for (let k = 0; k < 6; k++) {
    mesh(tray, G.cyl(0.025, 0.018, 0.18, 8), 0x6a9a3a, { p: [0.42 + (k % 3) * 0.08, 0.05 + Math.floor(k / 3) * 0.035, -0.05 + Math.floor(k / 3) * 0.08], r: [Math.PI / 2, 0, 0.2], cast: false });
    mesh(tray, G.cyl(0.029, 0.022, 0.13, 8), toon(0xe8d08a, { transparent: true, opacity: 0.7 }), { p: [0.42 + (k % 3) * 0.08, 0.05 + Math.floor(k / 3) * 0.035, -0.05 + Math.floor(k / 3) * 0.08], r: [Math.PI / 2, 0, 0.2], cast: false });
  }
  for (let k = 0; k < 5; k++) {
    const sh = group(tray, { p: [0.75 + k * 0.08, 0.06, (k % 2 ? 0.03 : -0.08)], r: [0, k * 0.3, 0] });
    mesh(sh, G.torus(0.05, 0.022, 6, 10, Math.PI * 1.2), 0xe8c86a, { r: [Math.PI / 2, 0, 0], cast: false });
    mesh(sh, G.cone(0.02, 0.05, 6), 0xd9442a, { p: [0.05, 0, 0.01], r: [0, 0, -Math.PI / 2], cast: false });
  }
  for (let k = 0; k < 6; k++) mesh(tray, G.sphere(0.05, 8, 6), 0xd9a050, { p: [1.15 + (k % 3) * 0.08, 0.05, -0.08 + Math.floor(k / 3) * 0.09], s: [1.3, 0.5, 0.8], r: [0, k, 0], cast: false });
  // Thẻ tên món trên khay
  for (const [x, w] of [[0.0, '오징어'], [0.5, '고추'], [1.2, '군만두']] as const) {
    mesh(tray, G.box(0.006, 0.12, 0.006), 0x8a8f99, { p: [x, 0.08, 0.18], cast: false });
    const card = group(tray, { p: [x, 0.17, 0.18], r: [-0.2, 0, 0] });
    mesh(card, G.box(0.17, 0.11, 0.008), 0xffffff, { cast: false });
    const t = signText(w, '#1e1a18', 0.15, 0.06);
    t.position.z = 0.006;
    card.add(t);
  }
  // Bốn cột inox + mái bạt cam pojangmacha
  for (const sx of [-1, 1]) for (const z of [0.42, -0.6]) mesh(g, G.cyl(0.03, 0.03, RH, 8), POST, { p: [sx * (L / 2 - 0.03), RH / 2, z] });
  const roof = group(g, { p: [0, RH + 0.1, -0.08], r: [0.08, 0, 0] });
  mesh(roof, G.box(L + 0.5, 0.04, 1.4), 0xe2703a);
  for (let k = 0; k < 6; k++) mesh(roof, G.box(L + 0.52, 0.045, 0.03), 0xc95a2a, { p: [0, 0.002, -0.6 + k * 0.24], cast: false });
  mesh(roof, G.box(L + 0.52, 0.18, 0.02), 0xe2703a, { p: [0, -0.1, 0.7] }); // diềm trước
  mesh(roof, G.box(L + 0.54, 0.03, 0.025), 0xf3efe6, { p: [0, -0.17, 0.71], cast: false });
  // Bảng gỗ lớn "떡볶이 김밥" + hình tô, hai đèn rọi trên cần
  const sy = RH - 0.3;
  const sz = 0.5;
  const sign = group(g, { p: [0, sy, sz] });
  mesh(sign, G.box(2.3, 0.56, 0.08), 0xd9a86a);
  mesh(sign, G.box(2.36, 0.62, 0.05), 0x8a5a35, { p: [0, 0, -0.03], cast: false });
  const st = signText('떡볶이 김밥', '#6b3418', 1.5, 0.4);
  st.position.set(-0.25, 0, 0.045);
  sign.add(st);
  const bowl = group(sign, { p: [0.85, -0.02, 0.06] });
  mesh(bowl, new THREE.SphereGeometry(0.14, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0x6b3418, { s: [1, 0.8, 0.3], cast: false });
  mesh(bowl, G.box(0.3, 0.02, 0.02), 0x6b3418, { p: [0, 0.0, 0.03], cast: false });
  for (let k = 0; k < 3; k++) mesh(bowl, G.box(0.015, 0.1, 0.01), 0x6b3418, { p: [-0.06 + k * 0.06, 0.12, 0.02], r: [0, 0, 0.2 - k * 0.2], cast: false }); // hơi bốc
  for (const x of [-0.7, 0.7]) {
    mesh(g, G.cyl(0.012, 0.012, 0.35, 6), 0x2a2a2a, { p: [x, sy + 0.42, sz + 0.12], r: [0.9, 0, 0], cast: false });
    const lamp = group(g, { p: [x, sy + 0.5, sz + 0.3], r: [-0.9, 0, 0] });
    mesh(lamp, G.cyl(0.05, 0.08, 0.12, 10), 0x2a2a2a, { cast: false });
    mesh(lamp, G.cyl(0.07, 0.07, 0.01, 10), spot, { p: [0, -0.065, 0], cast: false });
  }
  // Dãy cờ menu có ảnh món dưới bảng gỗ
  const foods = [0xd9431e, 0x1e2a1e, 0xe8c86a, 0xa8582a, 0xd9a050, 0xe2703a, 0x5fa040, 0xd9431e, 0xe8c86a];
  mesh(g, G.cyl(0.006, 0.006, L - 0.2, 4), 0x3a3a3a, { p: [0, sy - 0.33, sz + 0.02], r: [0, 0, Math.PI / 2], cast: false });
  foods.forEach((col, i) => {
    const x = -L / 2 + 0.25 + i * ((L - 0.5) / (foods.length - 1));
    const fl = group(g, { p: [x, sy - 0.5, sz + 0.03], r: [0, 0, (i % 3 - 1) * 0.04] });
    mesh(fl, G.box(0.2, 0.32, 0.008), 0xfdf8ea, { cast: false });
    mesh(fl, G.cyl(0.07, 0.07, 0.01, 12), col, { p: [0, 0.02, 0.005], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(fl, G.box(0.2, 0.05, 0.01), [0xc8302a, 0xf2c230, 0x3f7fd9][i % 3], { p: [0, -0.13, 0.002], cast: false });
    mesh(fl, G.box(0.16, 0.025, 0.01), 0x1e1a18, { p: [0, 0.12, 0.004], cast: false });
  });
  // Kệ inox bên phải bày + treo bịch snack đủ màu
  const rx = L / 2 + 0.28;
  for (const z of [0.25, -0.35]) mesh(g, G.box(0.04, 2.1, 0.04), POST, { p: [rx + 0.12, 1.05, z] });
  const bags = [0xf2c230, 0xe2453a, 0x3f8fd9, 0x5fa040, 0xf08a2e, 0xd96aa0];
  for (let s = 0; s < 3; s++) {
    const y = 0.5 + s * 0.55;
    mesh(g, G.box(0.36, 0.03, 0.66), STEEL, { p: [rx, y, -0.05] });
    for (let k = 0; k < 4; k++) mesh(g, G.box(0.08, 0.32, 0.14), bags[(s * 4 + k) % bags.length], { p: [rx + (k % 2 ? 0.05 : -0.05), y + 0.17, -0.3 + k * 0.16], r: [0, Math.PI / 2, (k % 2 ? 0.08 : -0.06)] });
  }
  for (let k = 0; k < 3; k++) mesh(g, G.box(0.22, 0.34, 0.04), bags[(k + 2) % bags.length], { p: [rx + 0.15, 2.25, 0.2 - k * 0.25], r: [0, Math.PI / 2, 0.05 * (k - 1)], cast: false }); // bịch treo trên cao
  // Hai đèn lồng giấy vàng treo bên trái
  for (const [z, y] of [[0.35, 2.0], [-0.2, 2.12]] as const) {
    const lamp = group(g, { p: [-L / 2 - 0.25, y, z] });
    mesh(lamp, G.cyl(0.006, 0.006, RH - y + 0.05, 4), 0x3a2e24, { p: [0, (RH - y) / 2, 0], cast: false });
    mesh(lamp, G.sphere(0.19, 12, 10), lantern, { s: [1, 1.25, 1], cast: false });
    for (const dy of [-0.24, 0.24]) mesh(lamp, G.cyl(0.08, 0.08, 0.04, 10), 0x2a2420, { p: [0, dy, 0], cast: false });
  }
  mesh(g, G.box(0.5, 0.04, 0.04), POST, { p: [-L / 2 - 0.2, RH + 0.02, 0.07], r: [0, Math.PI / 2, 0], cast: false }); // xà treo đèn lồng
  return { g, glow, hot: [px, 1.35], roof: { w: L + 0.5, d: 1.9, h: RH - 0.1 }, lamps: [spot, lantern] };
}

/**
 * Mái bạt cam trơn (xe hủ tiếu, xe bánh mì) trên 2 cột inox ở hai đầu xe dài L, lùi về sau che chỗ đầu bếp đứng, dốc nhẹ ra
 * trước; mép trước uốn cong xuống, diềm lượn sóng trước + hai bên, dây bóng đèn tròn dưới mép. Rộng RW, cao RH.
 */
function curvedAwning(g: THREE.Group, L: number, RW: number, RH: number, calmed = false, RD = 1.2, RZ = -0.8, paint?: { color: number; accent: number }): void {
  for (const sx of [-1, 1]) {
    mesh(g, G.cyl(0.025, 0.025, RH - 0.06, 6), 0xb9c2c8, { p: [sx * (L / 2 + 0.02), (RH - 0.06) / 2, -0.42] });
    // Mái dài ra phía trước (che khách đứng chờ): thêm cột chống ở mép trước
    if (RD > 1.5) mesh(g, G.cyl(0.025, 0.025, RH - 0.5, 6), 0xb9c2c8, { p: [sx * (L / 2 + 0.02), (RH - 0.5) / 2, RZ + RD / 2 - 0.1] });
  }
  const roof = group(g, { p: [0, RH, RZ], r: [0.1, 0, 0] });
  // Thanh đỡ mái nằm trong khung nghiêng của mái (dưới tấm bạt) - trước đây nằm ngang nên đâm xuyên ra mép trước mái
  for (const sx of [-1, 1]) mesh(roof, G.cyl(0.02, 0.02, Math.max(0.8, RD - 0.3), 6), 0xb9c2c8, { p: [sx * (L / 2 + 0.02), -0.045, -0.1], r: [Math.PI / 2, 0, 0] });
  // calmed: thử bảng màu dịu (art bible §3.1) - mái bạt là đồ vừa
  const ORANGE = paint?.color ?? calmIf(calmed, 0xf2862e, 'medium');
  const TRIM = paint?.accent ?? calmIf(calmed, 0xd9691c, 'medium');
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
