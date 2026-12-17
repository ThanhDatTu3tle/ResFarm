import * as THREE from 'three';
import { G, group, mesh, seeded, toon } from './toon';

/**
 * NGUYÊN LIỆU (ItemDef) dựng 3D kiểu đơn giản: gốc ở tâm đáy, cỡ khoảng 0.2–0.3 m, mặt trước +z.
 * Dùng ở trang model, khay hàng / rổ hàng trong quầy chợ (thay biểu tượng), và vỏ ốc / sò / hàu dùng chung cho
 * món ăn quán Ốc + con giống ở ao. Id chưa có model trả null (nơi gọi hiện biểu tượng như cũ).
 */

const glass = (c: number, o = 0.7) => toon(c, { transparent: true, opacity: o });

/** Chai: thân + vai + cổ + nắp + nhãn. */
function bottle(g: THREE.Object3D, body: number, cap: number, label: number, h = 0.24, r = 0.045, clear = false): void {
  const m = clear ? glass(body) : body;
  mesh(g, G.cyl(r, r, h * 0.62, 12), m, { p: [0, h * 0.31, 0] });
  mesh(g, G.cyl(r * 0.4, r, h * 0.2, 12), m, { p: [0, h * 0.72, 0] });
  mesh(g, G.cyl(r * 0.36, r * 0.36, h * 0.12, 10), m, { p: [0, h * 0.88, 0] });
  mesh(g, G.cyl(r * 0.42, r * 0.42, h * 0.07, 10), cap, { p: [0, h * 0.97, 0] });
  mesh(g, G.cyl(r + 0.002, r + 0.002, h * 0.25, 12), label, { p: [0, h * 0.3, 0], cast: false });
}

/** Bao vải / bao giấy buộc miệng. */
function sack(g: THREE.Object3D, color: number, tie: number, fill?: number): void {
  mesh(g, G.sphere(0.12, 10, 8), color, { p: [0, 0.12, 0], s: [1, 1.1, 0.85] });
  mesh(g, G.cyl(0.04, 0.07, 0.08, 8), color, { p: [0, 0.26, 0] });
  mesh(g, G.torus(0.04, 0.01, 4, 10), tie, { p: [0, 0.25, 0], r: [Math.PI / 2, 0, 0], cast: false });
  if (fill != null) mesh(g, G.sphere(0.05, 8, 6), fill, { p: [0, 0.3, 0], s: [1, 0.5, 1], cast: false });
  mesh(g, G.box(0.1, 0.07, 0.005), 0xf3efe6, { p: [0, 0.13, 0.102], cast: false });
}

/** Vỏ ốc xoắn (ốc hương, ốc bươu): thân tròn + các vòng xoắn nhỏ dần lên chóp. */
export function snailShell(g: THREE.Object3D, color: number, stripe: number, s = 1, tall = 1): THREE.Group {
  const sh = group(g, { s });
  mesh(sh, G.sphere(0.06, 10, 8), color, { p: [0, 0.05, 0], s: [1, 0.95, 1.1] });
  for (let i = 0; i < 3; i++) mesh(sh, G.torus(0.045 - i * 0.012, 0.016 - i * 0.003, 6, 12), i % 2 ? stripe : color, { p: [0, 0.085 + i * 0.03 * tall, -0.01], r: [Math.PI / 2, 0, 0] });
  mesh(sh, G.cone(0.014, 0.04 * tall, 6), stripe, { p: [0, 0.16 * tall + 0.01, -0.01] });
  mesh(sh, G.sphere(0.03, 8, 6), 0xf6e6c8, { p: [0.02, 0.04, 0.05], s: [1, 1.2, 0.4], cast: false }); // miệng ốc
  return sh;
}

/** Nửa vỏ sò / hàu (ngửa): `kind` scallop = quạt có gân, oyster = sần dẹt xám. Gốc ở đáy vỏ. */
export function halfShell(g: THREE.Object3D, kind: 'scallop' | 'oyster', s = 1): THREE.Group {
  const sh = group(g, { s });
  if (kind === 'scallop') {
    mesh(sh, G.sphere(0.07, 12, 6, ), 0xf2b07a, { p: [0, 0.015, 0], s: [1, 0.3, 0.95] });
    for (let i = -3; i <= 3; i++) mesh(sh, G.box(0.006, 0.012, 0.13), 0xd98a4f, { p: [i * 0.018, 0.008, 0], r: [0, i * 0.18, 0], cast: false }); // gân quạt
    mesh(sh, G.box(0.06, 0.02, 0.025), 0xf2b07a, { p: [0, 0.008, -0.07] }); // tai vỏ
  } else {
    mesh(sh, G.sphere(0.075, 10, 6), 0x9a9a92, { p: [0, 0.015, 0], s: [1, 0.3, 1.3] });
    for (let i = 0; i < 4; i++) mesh(sh, G.ico(0.025, 0), 0x85857e, { p: [Math.cos(i * 1.6) * 0.05, 0.012, Math.sin(i * 1.6) * 0.07], s: [1.3, 0.4, 1], cast: false });
    mesh(sh, G.sphere(0.055, 10, 6), 0xd9d6cf, { p: [0, 0.03, 0], s: [1, 0.12, 1.25], cast: false }); // lòng vỏ xà cừ
  }
  return sh;
}

/** Con nghêu (2 mảnh vỏ khép, có sọc). */
export function clam(g: THREE.Object3D, s = 1, open = false): THREE.Group {
  const c = group(g, { s });
  mesh(c, G.sphere(0.05, 10, 8), 0xd9c9a8, { p: [0, 0.03, 0], s: [1.3, open ? 0.35 : 0.65, 1] });
  for (const r of [0.03, 0.045]) mesh(c, G.torus(r, 0.004, 3, 14, Math.PI), 0x8a7a5a, { p: [0, 0.03, 0], r: [-Math.PI / 2, 0, 0], s: [1.3, 1, 1], cast: false });
  if (open) {
    mesh(c, G.sphere(0.05, 10, 6), 0xd9c9a8, { p: [0, 0.07, -0.04], r: [-1.1, 0, 0], s: [1.3, 0.3, 1] });
    mesh(c, G.sphere(0.03, 8, 6), 0xf6d8b0, { p: [0, 0.045, 0], s: [1.2, 0.5, 1], cast: false });
  }
  return c;
}

/** Ốc móng tay (vỏ dài hẹp hai mảnh). */
export function razorClam(g: THREE.Object3D, s = 1): THREE.Group {
  const c = group(g, { s });
  mesh(c, G.capsule(0.018, 0.14), 0xc9a066, { p: [0, 0.02, 0], r: [0, 0, Math.PI / 2], s: [1, 1, 0.8] });
  mesh(c, G.box(0.16, 0.004, 0.005), 0x8a6a3a, { p: [0, 0.035, 0], cast: false });
  mesh(c, G.sphere(0.015, 6, 5), 0xf6d8b0, { p: [0.1, 0.02, 0], cast: false });
  return c;
}

function sphereFruit(g: THREE.Object3D, r: number, color: number, leaf = 0x4f9e4a, squash = 1): void {
  mesh(g, G.sphere(r, 12, 10), color, { p: [0, r * squash, 0], s: [1, squash, 1] });
  mesh(g, G.cyl(0.005, 0.006, 0.03, 4), 0x6b4a2f, { p: [0, r * 2 * squash + 0.01, 0], cast: false });
  mesh(g, G.box(0.04, 0.004, 0.02), leaf, { p: [0.02, r * 2 * squash + 0.015, 0], r: [0, 0, 0.4], cast: false });
}

/** Tờ giấy gói trắng lót dưới miếng thịt. */
function paper(g: THREE.Object3D): void {
  mesh(g, G.box(0.21, 0.004, 0.17), 0xf7f5ef, { p: [0, 0.002, 0], cast: false });
}

/** Khay xốp trắng đựng thịt tươi (mặt khay ở y = 0.012). */
function tray(g: THREE.Object3D, w: number, d: number): void {
  mesh(g, G.box(w, 0.008, d), 0xf6f6f1, { p: [0, 0.004, 0] });
  mesh(g, G.box(w * 0.88, 0.003, d * 0.86), 0xf1e2de, { p: [0, 0.0095, 0], cast: false }); // lót thấm
  for (const sz of [-1, 1]) mesh(g, G.box(w, 0.008, 0.006), 0xfafaf6, { p: [0, 0.01, sz * (d / 2 - 0.003)], cast: false });
  for (const sx of [-1, 1]) mesh(g, G.box(0.006, 0.008, d), 0xfafaf6, { p: [sx * (w / 2 - 0.003), 0.01, 0], cast: false });
}

const MAKERS: Record<string, (g: THREE.Group) => void> = {
  rice: (g) => sack(g, 0xf3efe6, 0xd9342b, 0xfbf6ea),
  water: (g) => bottle(g, 0x8fd3f0, 0x2f6fbf, 0x4a9bd8, 0.26, 0.04, true),
  oil: (g) => {
    bottle(g, 0xf2c14e, 0xd9342b, 0x5fae57, 0.24, 0.05, true);
    mesh(g, G.torus(0.03, 0.008, 4, 10, Math.PI), 0xf2c14e, { p: [0.05, 0.18, 0], r: [0, 0, -Math.PI / 2], cast: false }); // quai
  },
  salt: (g) => {
    mesh(g, G.cyl(0.08, 0.06, 0.05, 14), 0x3f6fb5, { p: [0, 0.025, 0] });
    mesh(g, G.cone(0.065, 0.05, 12), 0xffffff, { p: [0, 0.07, 0] });
  },
  fish_sauce: (g) => bottle(g, 0x8a4a1e, 0xd9342b, 0xf2c14e, 0.26, 0.04, true),
  soy_sauce: (g) => bottle(g, 0x2a1f1a, 0xd9342b, 0xf3efe6, 0.22, 0.045),
  miso: (g) => {
    mesh(g, G.cyl(0.08, 0.07, 0.08, 12), 0xa8784a, { p: [0, 0.04, 0] });
    for (const y of [0.02, 0.065]) mesh(g, G.torus(0.078, 0.006, 3, 12), 0x5a3b2a, { p: [0, y, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.sphere(0.07, 10, 6), 0xb9844a, { p: [0, 0.08, 0], s: [1, 0.3, 1], cast: false });
  },
  gochujang: (g) => {
    mesh(g, G.box(0.14, 0.08, 0.1), 0xc8302a, { p: [0, 0.04, 0] });
    mesh(g, G.box(0.15, 0.02, 0.11), 0x8a1f1a, { p: [0, 0.09, 0] });
    mesh(g, G.box(0.06, 0.04, 0.005), 0xf2c14e, { p: [0, 0.045, 0.051], cast: false });
  },
  cabbage: (g) => {
    mesh(g, G.ico(0.1, 1), 0x9bd65a, { p: [0, 0.09, 0], s: [1, 0.85, 1] });
    for (let i = 0; i < 4; i++) mesh(g, G.sphere(0.07, 8, 6), 0x7cc35c, { p: [Math.cos(i * 1.57) * 0.07, 0.06, Math.sin(i * 1.57) * 0.07], s: [1, 0.4, 1], r: [Math.sin(i * 1.57) * 0.8, 0, -Math.cos(i * 1.57) * 0.8] });
  },
  lettuce: (g) => {
    // Cây xà lách xoăn: lõi nhạt, nhiều lớp lá xanh nhạt bung xòe xếp vòng, mép lá nhăn (các cục dẹt chồng lấn)
    mesh(g, G.sphere(0.05, 8, 6), 0xd8ec9a, { p: [0, 0.07, 0] });
    for (let ring = 0; ring < 3; ring++) {
      const n = 6 - ring;
      const rr = 0.075 - ring * 0.022;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + ring * 0.6;
        mesh(g, G.sphere(0.055 - ring * 0.008, 8, 6), ring === 0 ? 0x78bf4a : ring === 1 ? 0x93d15a : 0xb0e070, { p: [Math.cos(a) * rr, 0.05 + ring * 0.035, Math.sin(a) * rr], s: [1.2, 0.55, 0.9], r: [Math.sin(a) * 0.5, -a, -Math.cos(a) * 0.5] });
      }
    }
  },
  tomato: (g) => {
    mesh(g, G.sphere(0.07, 12, 10), 0xe5463c, { p: [0, 0.06, 0], s: [1, 0.85, 1] });
    for (let i = 0; i < 5; i++) mesh(g, G.box(0.035, 0.005, 0.01), 0x4f9e4a, { p: [Math.cos(i * 1.26) * 0.015, 0.12, Math.sin(i * 1.26) * 0.015], r: [0, -i * 1.26, 0], cast: false });
  },
  onion: (g) => {
    mesh(g, G.sphere(0.065, 12, 10), 0xc98aa8, { p: [0, 0.06, 0], s: [1, 0.95, 1] });
    mesh(g, G.cone(0.025, 0.05, 8), 0xb57a95, { p: [0, 0.14, 0] });
    for (let i = 0; i < 3; i++) mesh(g, G.box(0.003, 0.1, 0.003), 0xd9a8c0, { p: [0, 0.06, 0.064], r: [0, i * 0.8, 0], cast: false });
  },
  carrot: (g) => {
    mesh(g, G.cone(0.035, 0.2, 8), 0xf28c28, { p: [0, 0.035, 0], r: [0, 0, Math.PI / 2] });
    for (const r of [-0.4, 0, 0.4]) mesh(g, G.cone(0.012, 0.1, 4), 0x58b04f, { p: [-0.13, 0.05, 0], r: [r, 0, Math.PI / 2 + 0.4] });
  },
  potato: (g) => {
    mesh(g, G.sphere(0.06, 10, 8), 0xb98a55, { p: [0, 0.045, 0], s: [1.3, 0.75, 1] });
    for (const [x, z] of [[0.03, 0.03], [-0.04, 0.0], [0.0, -0.04]]) mesh(g, G.sphere(0.006, 4, 3), 0x7a5a3a, { p: [x, 0.08, z], cast: false });
  },
  chili: (g) => {
    for (const [x, r] of [[-0.02, 0.3], [0.025, -0.3]]) {
      const c = group(g, { p: [x, 0.02, 0], r: [0, r, 0] });
      mesh(c, G.capsule(0.015, 0.1), 0xd92b2b, { r: [0, 0, Math.PI / 2 + 0.2] });
      mesh(c, G.cyl(0.005, 0.006, 0.03, 4), 0x4f9e4a, { p: [0.07, 0.015, 0], r: [0, 0, 0.8] });
    }
  },
  cucumber: (g) => {
    mesh(g, G.capsule(0.03, 0.16), 0x4f8f3a, { p: [0, 0.03, 0], r: [0, 0, Math.PI / 2] });
    for (let i = 0; i < 6; i++) mesh(g, G.sphere(0.006, 4, 3), 0x9fd07a, { p: [-0.07 + i * 0.03, 0.055, (i % 2) * 0.02 - 0.01], cast: false });
  },
  mushroom: (g) => {
    for (const [x, z, s] of [[0, 0, 1], [0.06, 0.03, 0.75]] as const) {
      const m = group(g, { p: [x, 0, z], s });
      mesh(m, G.cyl(0.015, 0.02, 0.06, 8), 0xf3e9d2, { p: [0, 0.03, 0] });
      mesh(m, G.sphere(0.05, 10, 8), 0x8a5a35, { p: [0, 0.065, 0], s: [1, 0.55, 1] });
    }
  },
  pork: (g) => {
    // Miếng sườn lợn dày (thịt cốt lết có xương) nằm trên tờ giấy gói trắng: nạc hồng, dải mỡ trắng cong, mép da hồng, xương sườn nhô ra
    const paper = group(g, { r: [0, 0.18, 0] });
    mesh(paper, G.box(0.21, 0.004, 0.16), 0xf7f5ef, { p: [0, 0.002, 0], cast: false });
    mesh(paper, G.box(0.06, 0.004, 0.05), 0xf0ede4, { p: [0.09, 0.005, 0.06], r: [0, 0.5, 0], cast: false }); // góc giấy nhăn
    const m = group(g, { p: [0, 0.004, 0], r: [0, 0.3, 0] });
    mesh(m, G.sphere(0.085, 16, 8), 0xe58a8d, { p: [0.005, 0.026, -0.005], s: [1.05, 0.5, 0.85] }); // thân nạc
    mesh(m, G.sphere(0.055, 14, 6), 0xd9777e, { p: [0.012, 0.05, -0.012], s: [1.15, 0.28, 0.85], cast: false }); // mặt thăn nổi
    mesh(m, G.sphere(0.03, 10, 6), 0xcf6a72, { p: [0.06, 0.04, 0.012], s: [1, 0.3, 1.2], cast: false }); // thớ nạc sẫm
    // dải mỡ trắng cong ôm mép trước-trái, dày
    const fat = group(m, { p: [0.01, 0.026, 0.01], r: [0, 0.5, 0] });
    mesh(fat, G.torus(0.088, 0.017, 6, 20, Math.PI * 0.8), 0xf8e6e2, { p: [0, -0.004, 0], r: [Math.PI / 2, 0, Math.PI * 0.12], s: [1, 1, 1.25] });
    mesh(fat, G.torus(0.092, 0.011, 6, 20, Math.PI * 0.8), 0xeeaaa4, { p: [0, -0.015, 0], r: [Math.PI / 2, 0, Math.PI * 0.12], s: [1.02, 1, 1.25], cast: false }); // mép da hồng
    // đường mỡ xen nạc
    mesh(m, G.box(0.075, 0.004, 0.008), 0xf6dcd8, { p: [0.0, 0.05, 0.03], r: [0, -0.5, 0], cast: false });
    // xương sườn nhô ở góc phải
    mesh(m, G.cyl(0.011, 0.014, 0.07, 8), 0xf3e6d1, { p: [0.075, 0.03, -0.045], r: [0.25, 0, 1.25] });
    mesh(m, G.sphere(0.017, 8, 6), 0xf3e6d1, { p: [0.105, 0.03, -0.055] });
  },
  chicken: (g) => {
    // Đĩa trắng xếp chồng các miếng ức / đùi phi lê gà hồng cam, có vân thớ và mép mỡ trắng
    mesh(g, G.cyl(0.115, 0.1, 0.012, 24), 0xf6f6f3, { p: [0, 0.006, 0] });
    mesh(g, G.cyl(0.092, 0.092, 0.004, 24), 0xeeeeea, { p: [0, 0.013, 0], cast: false });
    const cols = [0xf4b999, 0xf7c4a6, 0xf2ae8c];
    const rng = seeded(7);
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4;
      const lay = i < 4 ? 0 : 1;
      const r = lay ? 0.02 : 0.055 + (i % 2) * 0.012;
      const f = group(g, { p: [Math.cos(a) * r, 0.025 + lay * 0.03, Math.sin(a) * r], r: [0, -a + 0.4, (rng() - 0.5) * 0.25] });
      mesh(f, G.sphere(0.052, 12, 8), cols[i % 3], { s: [1.5, 0.36, 0.95] });
      mesh(f, G.sphere(0.026, 8, 6), 0xf9d3bb, { p: [-0.02, 0.012, 0.01], s: [1.6, 0.3, 1], cast: false }); // chỗ sáng bóng
      mesh(f, G.box(0.05, 0.003, 0.008), 0xfbe9e0, { p: [0.015, 0.019, -0.012], r: [0, 0.5, 0], cast: false }); // gân trắng
      mesh(f, G.sphere(0.014, 6, 5), 0xf3a98a, { p: [0.062, 0.002, 0.02], s: [1.2, 0.5, 1], cast: false }); // mép sẫm
    }
  },
  beef: (g) => {
    // Đống thịt bò cắt khối đỏ tươi, mặt cắt có vân mỡ trắng
    const chunks: [number, number, number, number, number, number, number][] = [
      [-0.055, 0.02, 0.03, 0.4, 0.07, 0.045, 0.06],
      [0.045, 0.02, 0.03, -0.5, 0.075, 0.045, 0.06],
      [-0.015, 0.02, -0.04, 0.2, 0.07, 0.045, 0.055],
      [0.07, 0.02, -0.035, 0.7, 0.06, 0.04, 0.055],
      [-0.03, 0.06, 0.005, -0.3, 0.07, 0.045, 0.06],
      [0.03, 0.062, -0.01, 0.6, 0.065, 0.04, 0.055],
      [0.0, 0.098, 0.0, 0.1, 0.055, 0.035, 0.05],
    ];
    chunks.forEach(([x, y, z, ry, w, h, d], i) => {
      const c = group(g, { p: [x, y, z], r: [(i % 3 - 1) * 0.12, ry, (i % 2 - 0.5) * 0.2] });
      mesh(c, G.box(w, h, d), i % 2 ? 0xb82f2c : 0xc7403a);
      mesh(c, G.box(w * 0.98, h * 0.3, d * 0.98), 0xa82624, { p: [0, -h * 0.34, 0], cast: false }); // phần dưới sẫm
      mesh(c, G.box(w * 0.5, 0.0015, 0.004), 0xf0c8c0, { p: [-w * 0.1, h * 0.502, d * 0.1], r: [0, 0.6 + i, 0], cast: false }); // vân mỡ trên
      mesh(c, G.box(w * 0.4, 0.004, 0.0015), 0xf3d4cc, { p: [w * 0.1, h * 0.1, d * 0.502], r: [0, 0, 0.35], cast: false }); // vân mỡ mặt trước
    });
  },
  fish: (g) => {
    const f = group(g, { p: [0, 0.035, 0] });
    mesh(f, G.sphere(0.045, 10, 8), 0x9fb5c2, { s: [2.2, 0.8, 0.6] });
    mesh(f, G.cone(0.035, 0.05, 4), 0x7f95a2, { p: [-0.12, 0, 0], r: [0, 0, Math.PI / 2], s: [1, 1, 0.3] });
    mesh(f, G.sphere(0.008, 5, 4), 0x2a1f1a, { p: [0.08, 0.01, 0.022], cast: false });
    mesh(f, G.box(0.08, 0.004, 0.002), 0xe2e8ec, { p: [0, 0, 0.027], cast: false });
  },
  shrimp: (g) => {
    mesh(g, G.torus(0.04, 0.018, 6, 10, Math.PI * 1.4), 0xb9b3aa, { p: [0, 0.018, 0], r: [Math.PI / 2, 0, 0] }); // tôm tươi xám xanh
    mesh(g, G.cone(0.02, 0.03, 4), 0x9a948c, { p: [0.04, 0.018, -0.012], r: [0, 0, -Math.PI / 2], s: [1, 1, 0.4], cast: false });
    for (const z of [0.01, 0.02]) mesh(g, G.cyl(0.002, 0.002, 0.06, 3), 0x9a948c, { p: [-0.05, 0.02, z], r: [0, 0, Math.PI / 2 + 0.3], cast: false }); // râu
  },
  squid: (g) => {
    mesh(g, G.cone(0.035, 0.12, 8), 0xf3e6e6, { p: [0.03, 0.035, 0], r: [0, 0, -Math.PI / 2] });
    for (let i = 0; i < 5; i++) mesh(g, G.cyl(0.005, 0.003, 0.08, 4), 0xe8cccc, { p: [-0.07, 0.03, -0.02 + i * 0.01], r: [0, 0, Math.PI / 2 + (i - 2) * 0.08], cast: false });
    mesh(g, G.cone(0.03, 0.03, 4), 0xf3e6e6, { p: [0.1, 0.035, 0], r: [0, 0, -Math.PI / 2], s: [1, 1, 0.2] });
  },
  salmon: (g) => {
    mesh(g, G.box(0.16, 0.04, 0.08), 0xf28c5a, { p: [0, 0.02, 0] });
    for (let i = 0; i < 5; i++) mesh(g, G.box(0.006, 0.041, 0.081), 0xffd2b8, { p: [-0.06 + i * 0.03, 0.02, 0], r: [0, 0.4, 0], cast: false });
  },
  oc_huong: (g) => void snailShell(g, 0xf3dcb4, 0xc98a4f, 1, 1.3),
  oc_mong_tay: (g) => {
    razorClam(g, 1);
    razorClam(group(g, { p: [0.01, 0.03, 0.03], r: [0, 0.3, 0] }), 0.9);
  },
  so_diep: (g) => void halfShell(g, 'scallop', 1),
  ngheu: (g) => {
    clam(g, 1);
    clam(group(g, { p: [0.07, 0, 0.03], r: [0, 1, 0] }), 0.8);
  },
  hau: (g) => void halfShell(g, 'oyster', 1),
  oc_bu: (g) => void snailShell(g, 0x5a5a3a, 0x3b3a2a, 1.2, 0.8),
  oc_len: (g) => void snailShell(g, 0xc9b58a, 0x7a5a30, 1, 1.4),
  ca_loc: (g) => {
    const f = group(g, { p: [0, 0.035, 0] });
    mesh(f, G.sphere(0.045, 10, 8), 0x5a6a52, { s: [2.8, 0.75, 0.7] });
    mesh(f, G.cone(0.035, 0.05, 4), 0x48584a, { p: [-0.14, 0, 0], r: [0, 0, Math.PI / 2], s: [1, 1, 0.3] });
    mesh(f, G.sphere(0.008, 5, 4), 0x1a1410, { p: [0.1, 0.01, 0.026], cast: false });
    mesh(f, G.box(0.1, 0.004, 0.002), 0xc7d0b8, { p: [0, -0.012, 0.03], cast: false });
  },
  coconut_milk: (g) => {
    mesh(g, G.cyl(0.05, 0.05, 0.09, 14), 0xfaf6e8, { p: [0, 0.045, 0] }); // hộp nước cốt dừa
    mesh(g, G.cyl(0.052, 0.052, 0.03, 14), 0x4f9e4a, { p: [0, 0.045, 0], cast: false }); // dải nhãn xanh
    mesh(g, G.cyl(0.046, 0.046, 0.006, 14), 0xc7ccd1, { p: [0, 0.092, 0], cast: false });
  },
  wonton_wrapper: (g) => {
    for (let i = 0; i < 6; i++) mesh(g, G.box(0.13, 0.008, 0.13), i % 2 ? 0xf1d99a : 0xf6e4b4, { p: [0, 0.006 + i * 0.009, 0], r: [0, i * 0.08, 0] }); // xấp vỏ vuông mỏng
  },
  scallion: (g) => {
    for (let i = 0; i < 6; i++) {
      const s = group(g, { p: [0, 0.012, -0.025 + i * 0.01], r: [0, (i - 3) * 0.06, Math.PI / 2] });
      mesh(s, G.cyl(0.006, 0.007, 0.06, 5), 0xf3f6ee, { p: [0, -0.06, 0] });
      mesh(s, G.cyl(0.005, 0.006, 0.14, 5), 0x5fae57, { p: [0, 0.04, 0] });
    }
  },
  egg: (g) => {
    for (const [x, z] of [[0, 0], [0.05, 0.03], [-0.04, 0.04]]) mesh(g, G.sphere(0.03, 10, 8), 0xf6e6c8, { p: [x, 0.03, z], s: [1, 1.25, 1] });
  },
  milk: (g) => {
    mesh(g, G.box(0.08, 0.16, 0.08), 0xffffff, { p: [0, 0.08, 0] });
    mesh(g, G.prism(), 0xffffff, { p: [0, 0.16, 0], s: [0.08, 0.04, 0.08] });
    mesh(g, G.box(0.081, 0.06, 0.081), 0x4a9bd8, { p: [0, 0.05, 0], cast: false });
  },
  noodle: (g) => {
    for (let i = 0; i < 4; i++) mesh(g, G.box(0.16, 0.008, 0.11), 0xfaf7ee, { p: [(i % 2) * 0.008, 0.005 + i * 0.01, 0], r: [0, i * 0.08, 0] });
  },
  rice_noodle: (g) => {
    for (let i = 0; i < 4; i++) mesh(g, G.torus(0.03 + i * 0.015, 0.008, 4, 14), 0xfaf7ee, { p: [0, 0.01 + (i % 2) * 0.008, 0], r: [Math.PI / 2, 0, i], cast: false });
  },
  wheat_noodle: (g) => {
    for (let i = 0; i < 4; i++) mesh(g, G.torus(0.03 + i * 0.015, 0.008, 4, 14), 0xf3d98a, { p: [0, 0.01 + (i % 2) * 0.008, 0], r: [Math.PI / 2, 0, i], cast: false });
  },
  rice_cake: (g) => {
    for (let i = 0; i < 5; i++) mesh(g, G.capsule(0.014, 0.08), 0xf6efe4, { p: [-0.04 + (i % 3) * 0.03, 0.015 + (i > 2 ? 0.025 : 0), (i > 2 ? 0.015 : 0)], r: [Math.PI / 2, 0, Math.PI / 2] });
  },
  tofu: (g) => {
    mesh(g, G.box(0.11, 0.06, 0.09), 0xfaf6ea, { p: [0, 0.03, 0] });
    mesh(g, G.box(0.111, 0.004, 0.091), 0xe9e2d0, { p: [0, 0.045, 0], cast: false });
  },
  seaweed: (g) => {
    for (let i = 0; i < 4; i++) mesh(g, G.box(0.14, 0.004, 0.12), i % 2 ? 0x1f2a1f : 0x2a3a2a, { p: [0, 0.004 + i * 0.005, 0], r: [0, i * 0.1, 0] });
  },
  flour: (g) => sack(g, 0xf6f1e4, 0xc9a066),
  bread: (g) => {
    mesh(g, G.capsule(0.035, 0.18), 0xe0a050, { p: [0, 0.035, 0], r: [0, 0, Math.PI / 2] });
    for (const x of [-0.06, 0, 0.06]) mesh(g, G.box(0.02, 0.006, 0.05), 0xc78a30, { p: [x, 0.068, 0], r: [0, 0.6, 0], cast: false });
  },
  cheese: (g) => {
    // Miếng nêm nằm: tam giác nằm ngang, đùn theo chiều cao
    mesh(g, G.prism(), 0xf6d34e, { p: [0, 0.035, 0.05], r: [-Math.PI / 2, 0, 0], s: [0.14, 0.12, 0.07] });
    for (const [x, z] of [[0.02, 0.02], [-0.03, 0.03], [0.0, -0.03]]) mesh(g, G.sphere(0.01, 6, 5), 0xd9b02e, { p: [x, 0.071, z], s: [1, 0.3, 1], cast: false });
    mesh(g, G.sphere(0.012, 6, 5), 0xd9b02e, { p: [0.03, 0.035, 0.052], s: [1, 1, 0.3], cast: false });
  },
  orange: (g) => sphereFruit(g, 0.06, 0xf28c28),
  apple: (g) => sphereFruit(g, 0.06, 0xd9433a, 0x4f9e4a, 0.88),
  mango: (g) => {
    mesh(g, G.sphere(0.05, 10, 8), 0xf2c43e, { p: [0, 0.045, 0], s: [1.5, 0.9, 1] });
    mesh(g, G.sphere(0.03, 8, 6), 0xe2703a, { p: [0.04, 0.06, 0.02], s: [1, 0.8, 0.6], cast: false });
  },
  banana: (g) => {
    for (let i = 0; i < 4; i++) mesh(g, G.torus(0.08, 0.016, 6, 10, 1.4), 0xf2d03e, { p: [0, 0.02 + i * 0.015, -0.04 + i * 0.012], r: [Math.PI / 2 - 0.3, 0, 0.9] });
    mesh(g, G.cyl(0.012, 0.012, 0.04, 6), 0x6b4a2f, { p: [0.06, 0.06, 0.0], r: [0, 0, 0.6] });
  },
  wheat: (g) => {
    const rnd = seeded(3);
    for (let i = 0; i < 7; i++) {
      const s = group(g, { p: [0, 0.01, 0], r: [(rnd() - 0.5) * 0.3, 0, (rnd() - 0.5) * 0.4] });
      mesh(s, G.cyl(0.004, 0.004, 0.22, 3), 0xd9b05a, { p: [0, 0.11, 0] });
      mesh(s, G.capsule(0.012, 0.04), 0xe8c55a, { p: [0, 0.24, 0] });
    }
    mesh(g, G.torus(0.02, 0.006, 4, 10), 0xd9342b, { p: [0, 0.08, 0], r: [Math.PI / 2, 0, 0], cast: false });
  },

  // ---- Thịt theo hạng quán: khối bo tròn, đỏ tươi, vân mỡ trắng hồng, xương ngà ----
  sausage: (g) => {
    // Hai cây xúc xích cam bóng, cây trên gối chéo lên cây dưới, hai đầu túm lại
    for (const [y, z, ry] of [[0.03, 0.025, 0.05], [0.082, -0.01, -0.22]] as const) {
      const s = group(g, { p: [0, y, z], r: [0, ry, 0] });
      mesh(s, G.capsule(0.031, 0.12), 0xe98e4c, { r: [0, 0, Math.PI / 2] });
      mesh(s, G.capsule(0.0125, 0.1), 0xf8bd86, { p: [0.0, 0.021, 0.015], r: [0, 0, Math.PI / 2], cast: false }); // vệt bóng
      for (const sx of [-1, 1]) {
        mesh(s, G.cone(0.016, 0.022, 8), 0xd27a38, { p: [sx * 0.097, 0, 0], r: [0, 0, sx * Math.PI / 2], cast: false }); // túm đầu
        for (const k of [-1, 0, 1]) mesh(s, G.box(0.003, 0.003, 0.016), 0xc06a2e, { p: [sx * 0.1, k * 0.007, 0], cast: false });
      }
    }
  },
  ham: (g) => {
    // Giăm bông: khúc giăm tròn hồng nằm ngang phía sau (mặt cắt hướng ra trước), trước mặt xòe 3 lát giăm hồng có viền sẫm, mẩu mỡ trắng
    mesh(g, G.cyl(0.052, 0.052, 0.15, 18), 0xe9929a, { p: [0, 0.052, -0.04], r: [Math.PI / 2, 0, 0.2] }); // khúc giăm
    mesh(g, G.cyl(0.054, 0.054, 0.15, 18), 0xd9707a, { p: [0, 0.052, -0.04], r: [Math.PI / 2, 0, 0.2], cast: false }); // lớp vỏ sẫm
    mesh(g, G.cyl(0.046, 0.046, 0.004, 18), 0xf3a9ae, { p: [0, 0.052, 0.036], r: [Math.PI / 2, 0, 0], cast: false }); // mặt cắt khúc giăm
    for (const [x, y] of [[-0.02, 0.07], [0.018, 0.04], [0.0, 0.056]]) mesh(g, G.sphere(0.006, 5, 4), 0xfbe6e0, { p: [x, y, 0.039], s: [1.3, 1, 0.4], cast: false }); // hạt mỡ
    for (let i = 0; i < 3; i++) {
      const s = group(g, { p: [-0.06 + i * 0.06, 0.008 + i * 0.004, 0.07 + (i % 2) * 0.012], r: [0, (i - 1) * 0.35, 0] });
      mesh(s, G.cyl(0.05, 0.05, 0.007, 18), 0xf2a3a6);
      mesh(s, G.torus(0.05, 0.0035, 3, 18), 0xdc7a82, { p: [0, 0.0035, 0], r: [Math.PI / 2, 0, 0], cast: false }); // viền
      mesh(s, G.sphere(0.011, 6, 4), 0xfbe6e0, { p: [0.015, 0.004, -0.012], s: [1.4, 0.3, 1], cast: false }); // hạt mỡ
      mesh(s, G.sphere(0.008, 6, 4), 0xf7d2d4, { p: [-0.016, 0.004, 0.014], s: [1.4, 0.3, 1], cast: false });
    }
  },
  drumstick: (g) => {
    // Đùi gà tươi: bên trái đùi góc tư (đùi tỏi bản dẹt + cẳng thon, mép dưới lộ thịt hồng), bên phải đùi tỏi chặt khúc (đầu to lộ thịt hồng nhô lên). Da ngà trơn mịn, đầu xương hồng tím nhạt, không nốt sần
    const skin = 0xf4ddcf, skinHi = 0xfbebe0, tint = 0xf2dcb4, meat = 0xf2a2a6, bone = 0xe9c4d2;
    const knob = (d: THREE.Group, x: number, y: number, z: number) => {
      for (const sx of [-1, 1]) mesh(d, G.sphere(0.0085, 8, 6), bone, { p: [x + sx * 0.0075, y, z] });
    };
    const a = group(g, { p: [-0.07, 0, 0.0], r: [0, 0.1, 0] });
    mesh(a, G.sphere(0.056, 16, 10), skin, { p: [0, 0.03, -0.04], s: [1.15, 0.55, 1.3] }); // đùi dẹt
    mesh(a, G.sphere(0.04, 12, 8), skinHi, { p: [0.005, 0.045, -0.045], s: [1.2, 0.4, 1.3], cast: false });
    mesh(a, G.sphere(0.055, 12, 6), meat, { p: [0, 0.012, -0.083], s: [1.05, 0.3, 0.45] }); // mép lộ thịt
    mesh(a, G.cyl(0.012, 0.03, 0.09, 14), skin, { p: [0, 0.03, 0.04], r: [Math.PI / 2, 0, 0] }); // cẳng thon
    mesh(a, G.sphere(0.014, 8, 6), tint, { p: [0.014, 0.03, 0.078], s: [0.8, 0.9, 1.4], cast: false }); // ngả vàng gần khớp
    knob(a, 0, 0.03, 0.093);
    const b = group(g, { p: [0.075, 0, 0.0], r: [0, -0.35, 0] });
    mesh(b, G.cyl(0.013, 0.034, 0.12, 16), skin, { p: [0, 0.034, 0], r: [Math.PI / 2, 0, 0] }); // đùi tỏi: to ở -z, thon ở +z
    mesh(b, G.sphere(0.034, 14, 10), skin, { p: [0, 0.034, -0.035], s: [1, 1, 1.5] }); // thân đầy đặn
    mesh(b, G.sphere(0.035, 14, 8), meat, { p: [0, 0.038, -0.058], s: [1, 0.85, 0.7] }); // đầu to lộ thịt
    mesh(b, G.sphere(0.02, 10, 6), 0xf8bcbe, { p: [0.004, 0.05, -0.062], s: [1.3, 0.5, 0.7], cast: false });
    mesh(b, G.torus(0.034, 0.004, 4, 16), skinHi, { p: [0, 0.034, -0.05], r: [0, 0, 0], cast: false }); // mép da
    mesh(b, G.sphere(0.012, 8, 6), tint, { p: [-0.01, 0.026, 0.052], s: [1, 0.8, 1.4], cast: false });
    knob(b, 0, 0.034, 0.066);
  },
  whole_chicken: (g) => {
    // Gà ta nguyên con làm sẵn trên thớt gỗ: thân tròn đầy da hồng nhạt mịn, ức phồng giữa, hai đùi gập về phía trước (đầu cẳng có xương ngà), cánh xếp sát hông, không cổ
    const skin = 0xf3c9bc, hi = 0xfbe1d8, shade = 0xe6b0a4;
    mesh(g, G.box(0.28, 0.014, 0.21), 0xe2b97c, { p: [0, 0.007, 0] });
    mesh(g, G.box(0.28, 0.004, 0.006), 0xd2a468, { p: [0, 0.0155, 0.05], cast: false });
    mesh(g, G.box(0.28, 0.004, 0.006), 0xd2a468, { p: [0, 0.0155, -0.05], cast: false });
    const c = group(g, { p: [0, 0.014, 0] });
    mesh(c, G.sphere(0.082, 20, 14), skin, { p: [0, 0.06, 0], s: [1.0, 0.82, 1.3] }); // thân
    mesh(c, G.sphere(0.062, 16, 10), hi, { p: [0, 0.085, -0.012], s: [1.0, 0.62, 1.35], cast: false }); // ức phồng
    mesh(c, G.sphere(0.03, 10, 8), shade, { p: [0, 0.03, 0.082], s: [1.5, 0.9, 0.8], cast: false }); // bụng
    for (const sx of [-1, 1]) {
      mesh(c, G.capsule(0.022, 0.05), shade, { p: [sx * 0.082, 0.064, -0.018], r: [Math.PI / 2 - 0.15, 0, sx * 0.1] }); // cánh xếp sát hông
      mesh(c, G.sphere(0.046, 14, 10), skin, { p: [sx * 0.068, 0.045, 0.045], s: [0.95, 0.95, 1.25] }); // đùi
      const l = group(c, { p: [sx * 0.06, 0.04, 0.075], r: [0, -sx * 0.3, 0], s: 0.7 });
      mesh(l, G.cyl(0.014, 0.03, 0.075, 14), skin, { p: [0, 0.0, 0.035], r: [Math.PI / 2, 0, 0] }); // cẳng
      mesh(l, G.cyl(0.0085, 0.0095, 0.03, 8), 0xf2e8d2, { p: [0, 0.0, 0.088], r: [Math.PI / 2, 0, 0] }); // xương cổ chân
      for (const k of [-1, 1]) mesh(l, G.sphere(0.0095, 8, 6), 0xf8f0e0, { p: [k * 0.006, 0.0, 0.106] }); // mấu xương
    }
  },
  pork_belly: (g) => {
    // Thớt gỗ tối: 1 tảng ba chỉ cong phía sau + 2 miếng chữ nhật phía trước; mỗi miếng là các sọc nạc hồng - mỡ trắng chạy dọc, mặt da hồng nhạt ở cạnh trước; lá bạc hà bên cạnh
    mesh(g, G.cyl(0.118, 0.118, 0.012, 26), 0x6a3f2a, { p: [0, 0.006, 0] });
    mesh(g, G.torus(0.118, 0.005, 3, 26), 0x7a4a32, { p: [0, 0.012, 0], r: [Math.PI / 2, 0, 0], cast: false });
    const strips: [number, number][] = [[0xe5898d, 0.011], [0xfbe4dc, 0.012], [0xe0757a, 0.013], [0xfbe4dc, 0.011], [0xe88f92, 0.011], [0xfbe4dc, 0.013]];
    const piece = (x: number, z: number, ry: number, len: number, h: number) => {
      const p = group(g, { p: [x, 0.012, z], r: [0, ry, 0] });
      let zz = -0.036;
      for (const [c, w] of strips) {
        mesh(p, G.box(len, h, w), c, { p: [0, h / 2, zz + w / 2] });
        zz += w;
      }
      mesh(p, G.box(len, h, 0.012), 0xf5c6ae, { p: [0, h / 2, zz + 0.006] }); // mặt da hồng nhạt
      mesh(p, G.box(len * 0.98, 0.0025, 0.0125), 0xe9ac92, { p: [0, h * 0.35, zz + 0.0065], cast: false });
      mesh(p, G.box(0.003, h, zz + 0.036 + 0.012), 0xf5c6ae, { p: [len / 2 + 0.0015, h / 2, (zz + 0.012 - 0.036) / 2], cast: false }); // đầu cạnh da
    };
    piece(0.0, -0.04, 0.05, 0.16, 0.042);
    piece(-0.035, 0.045, -0.12, 0.12, 0.034);
    piece(0.04, 0.075, 0.2, 0.1, 0.034);
    for (const [x, z, r] of [[0.095, 0.03, 0.6], [0.1, 0.045, 1.3], [0.088, 0.044, -0.2]] as const) mesh(g, G.sphere(0.014, 6, 4), 0x58a848, { p: [x, 0.02, z], s: [1.3, 0.3, 1], r: [0.2, r, 0.2], cast: false }); // lá bạc hà
  },
  beef_belly: (g) => {
    // Ba chỉ bò thái dải dài xếp nghiêng trong khay nhựa đen: mỗi dải 3 lớp - nạc đỏ vân mỡ, dải mỡ trắng dày, mép nạc hồng; các dải gối lên nhau như cánh quạt
    mesh(g, G.box(0.27, 0.014, 0.19), 0x1c1b1b, { p: [0, 0.007, 0] });
    mesh(g, G.box(0.25, 0.003, 0.17), 0x2a2929, { p: [0, 0.0145, 0], cast: false });
    for (const sx of [-1, 1]) mesh(g, G.box(0.006, 0.026, 0.19), 0x242323, { p: [sx * 0.132, 0.013, 0] });
    for (const sz of [-1, 1]) mesh(g, G.box(0.27, 0.026, 0.006), 0x242323, { p: [0, 0.013, sz * 0.092] });
    for (let i = 0; i < 8; i++) {
      const w1 = 0.014 + (i % 3) * 0.002, w2 = 0.011 - (i % 2) * 0.002, w3 = 0.009 + (i % 4) * 0.001;
      const bands: [number, number][] = [[0xb53440, w1], [0xf9e8e2, w2], [0xc9525c, w3]];
      const st = group(g, { p: [-0.1 + i * 0.027, 0.018 + i * 0.0012, 0.0], r: [0, 0.2 - i * 0.012, 0.18] });
      for (let j = 0; j < 3; j++) { // 3 đoạn uốn lượn, đầu bo tròn
        const seg = group(st, { p: [Math.sin(j * 1.4 + i * 0.9) * 0.005, 0, -0.054 + j * 0.054], r: [0, Math.sin(j * 1.1 + i) * 0.12, 0] });
        let x = -(w1 + w2 + w3) / 2;
        for (const [c, w] of bands) {
          mesh(seg, G.capsule(w * 0.5, 0.062), c, { p: [x + w / 2, 0.006, 0], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.62] });
          x += w;
        }
      }
    }
  },
  pork_chop: (g) => {
    // Ba lát sườn cốt lết xếp gối nhau trên khay xốp đen: mỗi lát phẳng nạc hồng cam vân mỡ mịn, dải mỡ trắng kem viền một bên, lát trước cùng có xương chữ T nhô góc trên phải
    mesh(g, G.box(0.25, 0.012, 0.17), 0x2a2826, { p: [0, 0.006, 0] });
    mesh(g, G.box(0.23, 0.003, 0.15), 0x3a3836, { p: [0, 0.0125, 0], cast: false });
    for (const sx of [-1, 1]) mesh(g, G.box(0.004, 0.016, 0.17), 0x34312f, { p: [sx * 0.124, 0.01, 0], cast: false });
    for (const sz of [-1, 1]) mesh(g, G.box(0.25, 0.016, 0.004), 0x34312f, { p: [0, 0.01, sz * 0.084], cast: false });
    const chop = (x: number, z: number, ry: number, y: number, bone: boolean) => {
      const c = group(g, { p: [x, 0.014 + y, z], r: [0, ry, 0] });
      mesh(c, G.sphere(0.064, 18, 8), 0xe0907e, { p: [0, 0.008, 0], s: [1.2, 0.2, 1] }); // thân nạc
      mesh(c, G.sphere(0.046, 14, 6), 0xec9e8e, { p: [0.004, 0.0135, 0.0], s: [1.2, 0.16, 0.95], cast: false }); // mắt thịt sáng
      mesh(c, G.torus(0.064, 0.007, 5, 20, Math.PI * 1.0), 0xfaf0e2, { p: [0, 0.008, 0], r: [Math.PI / 2, 0, Math.PI * 0.5], s: [1.2, 1, 1] }); // viền mỡ kem
      mesh(c, G.torus(0.064, 0.003, 4, 20, Math.PI * 1.0), 0xc86a5a, { p: [0, 0.007, 0], r: [Math.PI / 2, 0, -Math.PI * 0.5], s: [1.2, 1, 1], cast: false }); // mép nạc sẫm
      for (let i = 0; i < 6; i++) mesh(c, G.box(0.03, 0.0015, 0.003), 0xf4c4b6, { p: [-0.03 + (i % 3) * 0.025, 0.0145, -0.03 + (i >> 1) * 0.02], r: [0, i * 1.1, 0], cast: false }); // vân mỡ mịn
      if (bone) {
        mesh(c, G.box(0.022, 0.014, 0.05), 0xefd8c2, { p: [0.052, 0.009, -0.052], r: [0, -0.7, 0] }); // xương
        mesh(c, G.box(0.034, 0.012, 0.016), 0xb04a44, { p: [0.062, 0.009, -0.04], r: [0, -0.7, 0], cast: false }); // thịt sẫm quanh xương
        mesh(c, G.box(0.014, 0.012, 0.03), 0xf4e4d0, { p: [0.07, 0.01, -0.07], r: [0, -0.3, 0], cast: false });
      }
    };
    chop(-0.07, 0.0, 0.1, 0, false);
    chop(-0.015, 0.005, 0.0, 0.003, false);
    chop(0.045, -0.005, -0.1, 0.006, true);
  },
  beef_shank: (g) => {
    // Bắp bò hoa thái lát xếp gối nhau trên khay inox: mỗi lát hình bầu dục đỏ tươi, gân trắng kem xoáy thành các vòng đồng tâm đặc trưng, mép mỡ trắng mỏng
    mesh(g, G.cyl(0.125, 0.115, 0.012, 28), 0xc9cdd2, { p: [0, 0.006, 0] });
    mesh(g, G.torus(0.125, 0.005, 4, 28), 0xe0e3e6, { p: [0, 0.012, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.108, 0.108, 0.002, 28), 0xb8bcc2, { p: [0, 0.0125, 0], cast: false });
    const slice = (x: number, z: number, ry: number, y: number, sc: number) => {
      const c = group(g, { p: [x, 0.014 + y, z], r: [0, ry, 0], s: sc });
      mesh(c, G.sphere(0.058, 20, 8), 0xca3440, { p: [0, 0.006, 0], s: [1.35, 0.16, 1] }); // lát thịt
      mesh(c, G.sphere(0.05, 16, 6), 0xd84450, { p: [0, 0.0105, 0], s: [1.35, 0.1, 0.95], cast: false });
      mesh(c, G.torus(0.058, 0.0028, 4, 24), 0xf6e8de, { p: [0, 0.0055, 0], r: [Math.PI / 2, 0, 0], s: [1.35, 1, 1], cast: false }); // mép mỡ
      const rings: [number, number, number][] = [[0.045, 4.6, 0.3], [0.034, 4.8, 1.6], [0.023, 4.4, 2.8], [0.012, 5.2, 4.0]];
      for (const [r, arc, rot] of rings) mesh(c, G.torus(r, 0.0022, 3, 20, arc), 0xf8e4d8, { p: [0, 0.0128, 0], r: [Math.PI / 2, 0, rot], s: [1.35, 1, 1], cast: false }); // vòng gân xoáy
      mesh(c, G.box(0.03, 0.0016, 0.003), 0xf8e4d8, { p: [0.005, 0.013, 0.0], r: [0, 0.3, 0], cast: false });
    };
    slice(-0.045, -0.035, 0.25, 0, 1);
    slice(0.05, -0.03, -0.35, 0.002, 0.95);
    slice(-0.02, 0.04, 0.1, 0.004, 1.05);
    slice(0.055, 0.05, -0.2, 0.006, 0.9);
  },
  tenderloin: (g) => {
    // Thăn nội bò nguyên khúc buộc dây thừng trên giấy gói: thân tròn đỏ thẫm thon dần về đuôi; một khoanh thăn cắt dày nằm phía trước
    mesh(g, G.box(0.22, 0.004, 0.19), 0xf7f5ef, { p: [0, 0.002, 0.01], cast: false });
    const t = group(g, { p: [0, 0.004, -0.03], r: [0, 0.18, 0] });
    mesh(t, G.cyl(0.042, 0.04, 0.145, 16), 0xb02e2c, { p: [0.005, 0.04, 0], r: [0, 0, Math.PI / 2] });
    mesh(t, G.sphere(0.042, 12, 8), 0xb02e2c, { p: [0.0775, 0.04, 0], s: [0.8, 1, 1] }); // đầu thăn
    mesh(t, G.cyl(0.014, 0.04, 0.07, 14), 0xa82a28, { p: [-0.1025, 0.04, 0], r: [0, 0, Math.PI / 2] }); // đuôi thon
    mesh(t, G.sphere(0.014, 8, 6), 0xa82a28, { p: [-0.1375, 0.04, 0] });
    mesh(t, G.sphere(0.03, 10, 6), 0xc8403a, { p: [0.0, 0.07, 0.014], s: [2.2, 0.35, 0.9], cast: false }); // chỗ sáng bóng
    for (const x of [-0.055, -0.015, 0.025, 0.065]) mesh(t, G.torus(x < -0.04 ? 0.037 : 0.0425, 0.0035, 4, 16), 0xd9c08a, { p: [x, 0.04, 0], r: [0, Math.PI / 2, 0], cast: false }); // dây thừng
    mesh(t, G.box(0.14, 0.003, 0.003), 0xd9c08a, { p: [0.005, 0.0825, 0], cast: false }); // sợi dây dọc
    const m = group(g, { p: [0.025, 0.004, 0.09], r: [0, 0.3, 0] });
    mesh(m, G.cyl(0.04, 0.04, 0.024, 18), 0xbf3a36, { p: [0, 0.012, 0] }); // khoanh thăn
    mesh(m, G.cyl(0.037, 0.037, 0.002, 18), 0xd24a44, { p: [0, 0.0245, 0], cast: false });
    mesh(m, G.torus(0.04, 0.0025, 3, 18), 0xe9d9ca, { p: [0, 0.012, 0], r: [Math.PI / 2, 0, 0], cast: false });
  },
  steak: (g) => {
    // Bít tết ribeye dày trên khay xốp: thân đỏ nâu, vân mỡ trắng hồng to rõ rải khắp mặt, viền áp chảo nâu sẫm, dải mỡ cong ôm mép sau, nhánh rosemary
    tray(g, 0.22, 0.17);
    const s = group(g, { p: [0, 0.012, 0], r: [0, 0.2, 0] });
    mesh(s, G.sphere(0.072, 18, 8), 0x5e2a22, { p: [0, 0.02, 0], s: [1.25, 0.42, 1] }); // viền cháy
    mesh(s, G.sphere(0.066, 18, 8), 0xb43e38, { p: [0, 0.026, 0], s: [1.25, 0.42, 0.97] }); // thân thịt
    mesh(s, G.sphere(0.036, 12, 6), 0xc84c44, { p: [-0.018, 0.04, 0.006], s: [1.3, 0.3, 1.05], cast: false }); // mắt thịt
    mesh(s, G.torus(0.072, 0.013, 6, 20, Math.PI * 0.95), 0xfbe6de, { p: [0, 0.022, 0], r: [Math.PI / 2, 0, Math.PI * 1.03], s: [1.25, 1, 1] }); // mỡ mép sau
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4, rr = 0.012 + (i % 4) * 0.012;
      mesh(s, G.box(0.034 + (i % 3) * 0.01, 0.003, 0.006), i % 2 ? 0xf6d4cc : 0xffe9e2, { p: [Math.cos(a) * rr * 2.2, 0.0445 - rr * 0.35, Math.sin(a) * rr * 1.6], r: [0, a + 0.8, 0], cast: false });
    }
    mesh(s, G.capsule(0.002, 0.05), 0x4a8a3a, { p: [0.05, 0.05, 0.03], r: [0, 0.6, Math.PI / 2], cast: false }); // rosemary
    for (let k = 0; k < 4; k++) mesh(s, G.sphere(0.005, 4, 3), 0x5a9a44, { p: [0.032 + k * 0.012, 0.052, 0.022 + k * 0.007], s: [2, 0.5, 0.6], cast: false });
  },
  tbone: (g) => {
    // Bít tết T-bone trên khay xốp trắng: xương chữ T ngà ở giữa, bên trái thăn ngoại to có mỡ viền, bên phải thăn nội nhỏ tròn
    tray(g, 0.22, 0.17);
    const s = group(g, { p: [0, 0.012, 0.01], r: [0, 0.15, 0] });
    mesh(s, G.sphere(0.062, 16, 8), 0xc2403a, { p: [-0.032, 0.022, 0.0], s: [1.05, 0.45, 1.05] }); // thăn ngoại
    mesh(s, G.sphere(0.034, 12, 6), 0xb93832, { p: [0.068, 0.022, 0.012], s: [1, 0.5, 1.05] }); // thăn nội
    mesh(s, G.torus(0.063, 0.01, 6, 18, Math.PI * 1.0), 0xfbeae4, { p: [-0.032, 0.022, 0.0], r: [Math.PI / 2, 0, Math.PI * 0.55], s: [1.05, 1, 1.05] }); // mỡ viền trái
    mesh(s, G.box(0.01, 0.034, 0.12), 0xf3e9d6, { p: [0.022, 0.022, 0.0] }); // thân chữ T
    mesh(s, G.box(0.13, 0.034, 0.012), 0xf3e9d6, { p: [0.02, 0.022, -0.056] }); // gạch ngang chữ T
    mesh(s, G.box(0.004, 0.035, 0.1), 0xd9a090, { p: [0.022, 0.022, 0.0], cast: false }); // tuỷ xương
    for (let i = 0; i < 5; i++) mesh(s, G.box(0.04, 0.0022, 0.004), 0xf7dcd6, { p: [-0.07 + i * 0.018, 0.0385, -0.02 + (i * 3 % 4) * 0.015], r: [0, i * 1.1, 0], cast: false }); // vân mỡ
  },
  beef_ribs: (g) => {
    // Sườn bò nguyên tảng: khung thịt đỏ sẫm, mặt trên là 4 gờ xương sườn phủ màng hồng ngà chạy dọc, đầu xương nhô ở mép trước (lộ tuỷ ngà)
    const b = group(g, { p: [0, 0, -0.01], r: [0, 0.35, 0] });
    mesh(b, G.box(0.19, 0.03, 0.15), 0x8f2a29, { p: [0, 0.015, 0] }); // khung thịt
    mesh(b, G.box(0.195, 0.012, 0.155), 0xa83533, { p: [0, 0.032, 0], cast: false }); // thịt viền trên
    for (let i = 0; i < 4; i++) {
      const x = -0.066 + i * 0.044;
      mesh(b, G.box(0.038, 0.012, 0.13), 0xe8c8bd, { p: [x, 0.038, -0.005] }); // gờ xương + màng
      mesh(b, G.box(0.012, 0.003, 0.1), 0xe0b8ae, { p: [x + 0.004, 0.05, -0.005], cast: false }); // vệt màng sẫm
      mesh(b, G.cyl(0.0125, 0.0125, 0.014, 10), 0xf4eadb, { p: [x, 0.034, 0.078], r: [Math.PI / 2, 0, 0] }); // đầu xương
      mesh(b, G.cyl(0.0075, 0.0075, 0.015, 8), 0xe2bd8c, { p: [x, 0.034, 0.079], r: [Math.PI / 2, 0, 0], cast: false }); // tuỷ
    }
    mesh(b, G.sphere(0.012, 6, 5), 0x6e1f20, { p: [-0.05, 0.05, -0.04], s: [1.6, 0.3, 1.2], cast: false }); // vết máu sẫm
  },
  pork_knuckle: (g) => {
    // Giò heo nguyên cái: bắp giò tròn da hồng nhạt trắng ngà thon dần về cổ chân, hai múi móng guốc ở đầu nhỏ, đầu to cắt lộ mặt thịt đỏ viền mỡ trắng + xương
    const k = group(g, { p: [0, 0.056, 0], r: [0, 0.35, 0] });
    const skin = 0xf8dfd2;
    mesh(k, G.cyl(0.046, 0.056, 0.12, 18), skin, { p: [0.03, 0, 0], r: [0, 0, Math.PI / 2] }); // bắp giò
    mesh(k, G.cyl(0.02, 0.046, 0.1, 16), 0xf5d6c8, { p: [-0.05, -0.004, 0], r: [0, 0, Math.PI / 2] }); // thon về cổ chân
    mesh(k, G.sphere(0.03, 10, 6), 0xfdeadf, { p: [0.03, 0.036, 0], s: [1.8, 0.5, 1], cast: false }); // chỗ sáng
    mesh(k, G.torus(0.03, 0.004, 3, 14), 0xe9c2b2, { p: [-0.02, -0.004, 0], r: [0, Math.PI / 2, 0], cast: false }); // nếp da cổ chân
    for (const sz of [-1, 1]) {
      mesh(k, G.sphere(0.02, 8, 6), 0xf3c4b6, { p: [-0.108, -0.024, sz * 0.017], s: [1.5, 0.9, 0.9] }); // múi móng
      mesh(k, G.sphere(0.01, 6, 5), 0xe0b99c, { p: [-0.125, -0.032, sz * 0.015], s: [1.2, 0.7, 0.8], cast: false }); // guốc
    }
    mesh(k, G.cyl(0.056, 0.056, 0.006, 18), 0xfbeae2, { p: [0.0915, 0, 0], r: [0, 0, Math.PI / 2], cast: false }); // viền mỡ
    mesh(k, G.cyl(0.046, 0.046, 0.008, 18), 0xd9606a, { p: [0.093, 0, 0], r: [0, 0, Math.PI / 2], cast: false }); // mặt cắt thịt
    mesh(k, G.sphere(0.022, 8, 6), 0xe98088, { p: [0.097, 0.008, 0.006], s: [0.3, 1, 1.2], cast: false });
    mesh(k, G.cyl(0.011, 0.011, 0.01, 10), 0xf4eadb, { p: [0.098, -0.008, 0], r: [0, 0, Math.PI / 2], cast: false }); // xương
  },
  pork_bone: (g) => {
    // Xương ống heo: hai cây xương dài song song chéo, đầu to có khớp bầu tròn, đầu kia khớp cầu trắng xanh, giữa thân còn mảng thịt hồng + gân trắng
    const bone = (z: number, ry: number) => {
      const b = group(g, { p: [0, 0.04, z], r: [0, ry, 0] });
      mesh(b, G.cyl(0.02, 0.028, 0.15, 12), 0xf4e6d8, { r: [0, 0, Math.PI / 2] }); // thân
      mesh(b, G.sphere(0.042, 12, 8), 0xf8ece0, { p: [0.082, 0.004, 0], s: [1.1, 1, 1.15] }); // đầu to
      mesh(b, G.sphere(0.03, 8, 6), 0xfbf4ea, { p: [0.1, 0.018, 0.014], cast: false });
      for (const sz of [-1, 1]) mesh(b, G.sphere(0.021, 10, 8), 0xe8eef4, { p: [-0.088, 0, sz * 0.012] }); // khớp cầu
      mesh(b, G.sphere(0.03, 10, 6), 0xe69096, { p: [-0.015, 0.014, 0.004], s: [1.5, 0.45, 0.8], cast: false }); // mảng thịt hồng
      mesh(b, G.box(0.04, 0.008, 0.02), 0xf8efe6, { p: [0.04, 0.026, 0], r: [0, 0.2, 0], cast: false }); // gân mỡ
    };
    bone(-0.04, 0.45);
    bone(0.04, 0.12);
  },
  // ---- Các phần thịt heo (theo sơ đồ xẻ thịt heo) ----
  pork_leg: (g) => {
    // Đùi heo: khối to dạng đùi, mặt trên phủ da vàng nâu nhăn nheo, mặt cắt nạc hồng có vân thớ, mỡ trắng dày dưới da, đầu xương nhô ra
    paper(g);
    const m = group(g, { p: [0, 0.004, 0], r: [0, 0.35, 0] });
    mesh(m, G.sphere(0.07, 14, 10), 0xe58a8d, { p: [-0.01, 0.034, 0], s: [1.35, 0.6, 0.95] });
    mesh(m, G.sphere(0.068, 14, 8), 0xf0b878, { p: [-0.012, 0.048, -0.004], s: [1.3, 0.38, 0.9] }); // da
    mesh(m, G.sphere(0.07, 14, 8), 0xfbe6dc, { p: [-0.01, 0.036, 0.0], s: [1.37, 0.12, 0.97], cast: false }); // lớp mỡ dưới da
    for (let i = 0; i < 6; i++) mesh(m, G.box(0.04, 0.002, 0.003), 0xc88a48, { p: [-0.05 + i * 0.018, 0.0645 - Math.abs(i - 2.5) * 0.004, ((i * 5) % 4 - 1.5) * 0.012], r: [0, i, 0], cast: false }); // nếp da
    mesh(m, G.sphere(0.05, 12, 6), 0xdc7a82, { p: [0.012, 0.02, 0.05], s: [1.5, 0.5, 0.6] }); // mặt cắt nạc
    for (let i = 0; i < 4; i++) mesh(m, G.box(0.05, 0.002, 0.002), 0xf3b0b4, { p: [0.0 + i * 0.002, 0.026 + i * 0.002, 0.062], r: [0, 0.1 * i, 0], cast: false });
    mesh(m, G.cyl(0.011, 0.013, 0.05, 8), 0xf3e9d6, { p: [0.095, 0.034, 0.0], r: [0, 0, Math.PI / 2] }); // xương
    mesh(m, G.sphere(0.018, 7, 5), 0xf6eedb, { p: [0.122, 0.034, 0.0] });
  },
  pork_loin_small: (g) => {
    // Thăn nhỏ (thăn nội heo): hai khúc thon dài hồng nhạt thót dần về đuôi, vệt màng bạc trắng ánh, một khoanh cắt tròn nhỏ
    paper(g);
    const piece = (x: number, z: number, ry: number, s: number) => {
      const t = group(g, { p: [x, 0.004, z], r: [0, ry, 0], s });
      mesh(t, G.cyl(0.03, 0.026, 0.12, 14), 0xeb8e96, { p: [0.015, 0.028, 0], r: [0, 0, Math.PI / 2] });
      mesh(t, G.sphere(0.03, 10, 8), 0xeb8e96, { p: [0.075, 0.028, 0], s: [0.8, 0.93, 1] });
      mesh(t, G.cyl(0.009, 0.026, 0.08, 12), 0xe27c86, { p: [-0.085, 0.028, 0], r: [0, 0, Math.PI / 2] });
      mesh(t, G.sphere(0.009, 6, 5), 0xe27c86, { p: [-0.125, 0.028, 0] });
      mesh(t, G.box(0.09, 0.0025, 0.007), 0xf6f0ee, { p: [0.0, 0.0555, 0.004], r: [0, 0.05, 0], cast: false }); // màng bạc
      mesh(t, G.sphere(0.02, 8, 6), 0xf6aab0, { p: [0.01, 0.048, -0.012], s: [2.2, 0.3, 0.8], cast: false });
    };
    piece(0.0, -0.045, 0.2, 1);
    piece(-0.01, 0.035, -0.12, 0.8);
    const c = group(g, { p: [0.085, 0.004, 0.075] });
    mesh(c, G.cyl(0.026, 0.026, 0.02, 14), 0xeb8e96, { p: [0, 0.01, 0] });
    mesh(c, G.cyl(0.02, 0.02, 0.002, 14), 0xf6aab0, { p: [0, 0.0205, 0], cast: false });
  },
  pork_loin: (g) => {
    // Thăn lớn (thăn ngoại heo): khúc tròn dài to hồng nhạt, dải mỡ trắng mỏng trên lưng, đầu cắt thấy "mắt thăn" tròn viền mỡ, hai khoanh cốt lết dày nằm trước
    paper(g);
    const b = group(g, { p: [-0.015, 0.004, -0.035], r: [0, 0.15, 0] });
    mesh(b, G.cyl(0.04, 0.038, 0.15, 16), 0xe58a90, { p: [0, 0.04, 0], r: [0, 0, Math.PI / 2], s: [1, 1, 1.1] });
    mesh(b, G.box(0.15, 0.007, 0.03), 0xfbeae2, { p: [0, 0.081, 0], cast: false }); // mỡ lưng
    mesh(b, G.cyl(0.0395, 0.0395, 0.004, 16), 0xf2a0a4, { p: [0.0755, 0.04, 0], r: [0, 0, Math.PI / 2], s: [1, 1, 1.1], cast: false }); // mặt cắt
    mesh(b, G.torus(0.039, 0.003, 3, 16), 0xfbeae2, { p: [0.078, 0.04, 0], r: [0, Math.PI / 2, 0], s: [1.1, 1, 1], cast: false });
    for (let i = 0; i < 4; i++) mesh(b, G.box(0.14, 0.002, 0.003), 0xf3b6b8, { p: [0, 0.03 + i * 0.012, 0.037 - Math.abs(i - 1.5) * 0.004], cast: false });
    for (const [x, z, r] of [[0.0, 0.085, 0.3], [0.075, 0.075, -0.4]] as const) {
      const s = group(g, { p: [x, 0.004, z], r: [0, r, 0] });
      mesh(s, G.cyl(0.036, 0.036, 0.024, 16), 0xe58a90, { p: [0, 0.012, 0] });
      mesh(s, G.torus(0.036, 0.004, 3, 16), 0xfbeae2, { p: [0, 0.024, 0], r: [Math.PI / 2, 0, 0], cast: false });
      mesh(s, G.cyl(0.026, 0.026, 0.002, 14), 0xf2a0a4, { p: [0, 0.0245, 0], cast: false });
    }
  },
  pork_belly_low: (g) => {
    // Ba chỉ dưới (thịt bụng): tảng cong vồng, các lớp nạc - mỡ xen kẽ chạy theo đường cong, da hồng nhạt ở mặt ngoài
    paper(g);
    const layers: [number, number][] = [[0.09, 0xe0757a], [0.101, 0xfbe6dc], [0.112, 0xe58a8d], [0.123, 0xfbe6dc], [0.134, 0xf2c8b0]];
    const c = group(g, { p: [0, 0.004, 0], r: [0, 0.2, 0] });
    for (const [r, col] of layers) mesh(c, G.torus(r, 0.006, 5, 22, Math.PI * 0.5), col, { p: [0, -0.07, 0], r: [0, 0, Math.PI * 0.25], s: [1, 1, 7.5] });
    for (const sx of [-1, 1]) mesh(c, G.box(0.012, 0.056, 0.001), 0xf0b0b2, { p: [sx * 0.093, 0.0, 0.04], cast: false });
  },
  pork_trotter: (g) => {
    // Chân giò (giò móng): hai cái chân heo trắng ngà nằm bắt chéo, mỗi chân có hai múi móng guốc sẫm nhạt ở đầu, đầu cắt hồng lộ xương
    const foot = (x: number, z: number, ry: number) => {
      const f = group(g, { p: [x, 0, z], r: [0, ry, 0] });
      mesh(f, G.capsule(0.027, 0.08), 0xf3e2cb, { p: [-0.01, 0.03, 0], r: [0, 0, Math.PI / 2] }); // cẳng
      mesh(f, G.sphere(0.032, 10, 8), 0xf1dec6, { p: [0.05, 0.03, 0], s: [1.1, 0.95, 1] }); // bàn chân
      for (const sz of [-1, 1]) {
        mesh(f, G.sphere(0.017, 8, 6), 0xf1dec6, { p: [0.085, 0.022, sz * 0.015], s: [1.4, 0.9, 0.8] }); // múi móng
        mesh(f, G.sphere(0.0105, 6, 5), 0xcdb58c, { p: [0.105, 0.018, sz * 0.016], s: [1.2, 0.8, 0.8], cast: false }); // guốc
      }
      mesh(f, G.cyl(0.026, 0.026, 0.008, 12), 0xe58a8d, { p: [-0.068, 0.03, 0], r: [0, 0, Math.PI / 2], cast: false }); // đầu cắt
      mesh(f, G.cyl(0.012, 0.012, 0.009, 10), 0xf3e9d6, { p: [-0.069, 0.03, 0], r: [0, 0, Math.PI / 2], cast: false });
      mesh(f, G.sphere(0.012, 6, 4), 0xe0c8a8, { p: [0.0, 0.055, 0.01], s: [2, 0.4, 1], cast: false }); // nếp da
    };
    foot(-0.01, -0.04, 0.35);
    foot(0.012, 0.045, -0.4);
  },
  pork_ribs: (g) => {
    // Sườn heo nguyên tấm: lớp nạc hồng mỏng ôm 6 thanh xương sườn ngà song song, mỡ trắng dọc sống lưng, đầu xương nhô ra phía trước
    const r = group(g, { p: [0, 0, -0.01], r: [0, 0.1, 0] });
    mesh(r, G.box(0.18, 0.02, 0.1), 0xe58a8d, { p: [0, 0.01, -0.005] });
    mesh(r, G.box(0.182, 0.012, 0.022), 0xfbe6dc, { p: [0, 0.022, -0.05] }); // mỡ sống lưng
    for (let i = 0; i < 6; i++) {
      const x = -0.075 + i * 0.03;
      mesh(r, G.capsule(0.007, 0.13), 0xf3e9d6, { p: [x, 0.024, 0.015], r: [Math.PI / 2, 0, 0.04 * (i - 2.5)] }); // xương sườn
      mesh(r, G.sphere(0.0085, 6, 5), 0xf6eedb, { p: [x + 0.003 * (i - 2.5), 0.024, 0.085], cast: false }); // đầu xương
      if (i < 5) mesh(r, G.box(0.02, 0.011, 0.1), 0xd9707a, { p: [x + 0.015, 0.0235, -0.005], cast: false }); // thịt giữa hai xương
    }
  },
  pork_collar: (g) => {
    // Thịt hoa mai (nạc vai): hai lát dày xếp chồng, mặt cắt hồng đậm có vân mỡ trắng tỏa như cánh hoa mai, viền mỡ trắng cong
    paper(g);
    const slice = (x: number, z: number, ry: number, y: number) => {
      const m = group(g, { p: [x, 0.004 + y, z], r: [0, ry, 0] });
      mesh(m, G.cyl(0.062, 0.064, 0.03, 20), 0xe07c84, { p: [0, 0.015, 0], s: [1.25, 1, 1] });
      mesh(m, G.torus(0.063, 0.006, 4, 22), 0xfbe6dc, { p: [0, 0.027, 0], r: [Math.PI / 2, 0, 0], s: [1.25, 1, 1], cast: false });
      for (let i = 0; i < 6; i++) { // cánh hoa
        const a = i * 1.047;
        mesh(m, G.sphere(0.014, 6, 4), 0xfde7e0, { p: [Math.cos(a) * 0.034 * 1.25, 0.0305, Math.sin(a) * 0.034], s: [1.5, 0.25, 0.9], r: [0, -a, 0], cast: false });
      }
      mesh(m, G.sphere(0.011, 6, 4), 0xfde7e0, { p: [0, 0.031, 0], s: [1.3, 0.25, 1], cast: false });
      for (let i = 0; i < 6; i++) mesh(m, G.box(0.045, 0.002, 0.003), 0xf6c8c8, { p: [Math.cos(i * 1.047) * 0.022 * 1.25, 0.0308, Math.sin(i * 1.047) * 0.022], r: [0, -i * 1.047, 0], cast: false });
    };
    slice(-0.01, -0.01, 0.2, 0);
    slice(0.02, 0.012, -0.4, 0.03);
  },
  pork_shank: (g) => {
    // Bắp heo (thịt bắp): khối thuôn hồng đậm có gân trắng chạy dọc, đầu cắt thấy vòng gân, kèm một khoanh cắt lát
    paper(g);
    const m = group(g, { p: [-0.01, 0.004, -0.03], r: [0, 0.25, 0] });
    mesh(m, G.cyl(0.035, 0.032, 0.15, 14), 0xd2606a, { p: [0, 0.035, 0], r: [0, 0, Math.PI / 2] });
    mesh(m, G.sphere(0.034, 10, 8), 0xd2606a, { p: [-0.075, 0.035, 0], s: [0.6, 1, 1], cast: false });
    for (const [y, z] of [[0.069, 0.0], [0.058, 0.02]] as const) mesh(m, G.box(0.14, 0.003, 0.004), 0xf1e0d4, { p: [0, y, z], r: [-(z / 0.034) * 0.8, 0, 0], cast: false });
    mesh(m, G.cyl(0.034, 0.034, 0.004, 14), 0xdc7078, { p: [0.0765, 0.035, 0], r: [0, 0, Math.PI / 2], cast: false });
    mesh(m, G.torus(0.017, 0.002, 3, 14), 0xf3e6d8, { p: [0.0795, 0.035, 0], r: [0, Math.PI / 2, 0], cast: false });
    const s = group(g, { p: [0.0, 0.01, 0.075], r: [0, 0.4, 0] });
    mesh(s, G.cyl(0.032, 0.032, 0.014, 16), 0xd2606a);
    mesh(s, G.torus(0.014, 0.002, 3, 14), 0xf3e6d8, { p: [0, 0.0075, 0], r: [Math.PI / 2, 0, 0], cast: false });
  },
  pork_rump: (g) => {
    // Thịt mông sau: khối vuông dày nạc hồng nhạt thớ dọc rõ, mép trước dải mỡ + da vàng nhạt, một lát cắt nghiêng dựa vào khối
    paper(g);
    const m = group(g, { p: [-0.01, 0.004, -0.015], r: [0, 0.2, 0] });
    mesh(m, G.box(0.12, 0.055, 0.08), 0xe8868c, { p: [0, 0.0275, 0] });
    mesh(m, G.box(0.12, 0.055, 0.012), 0xfbe6dc, { p: [0, 0.0275, 0.046] });
    mesh(m, G.box(0.12, 0.055, 0.007), 0xf2c8a0, { p: [0, 0.0275, 0.0555] }); // da
    for (let i = 0; i < 6; i++) mesh(m, G.box(0.002, 0.0015, 0.074), i % 2 ? 0xd4707a : 0xf4a8ac, { p: [-0.05 + i * 0.02, 0.0558, 0], cast: false }); // thớ dọc mặt trên
    for (let i = 0; i < 4; i++) mesh(m, G.box(0.03, 0.003, 0.003), 0xfbe6dc, { p: [-0.04 + i * 0.027, 0.058, -0.015 + (i % 2) * 0.025], cast: false });
    const sl = group(g, { p: [0.075, 0.004, 0.04], r: [0, -0.4, 0.15] });
    mesh(sl, G.box(0.075, 0.018, 0.06), 0xe8868c, { p: [0, 0.009, 0] });
    mesh(sl, G.box(0.077, 0.008, 0.012), 0xfbe6dc, { p: [0, 0.009, 0.036] });
    for (let i = 0; i < 4; i++) mesh(sl, G.box(0.002, 0.0015, 0.055), i % 2 ? 0xd4707a : 0xf4a8ac, { p: [-0.03 + i * 0.02, 0.0185, 0], cast: false });
  },
  beef_brisket: (g) => {
    // Nạm bò (brisket): tảng dày nhiều lớp nạc đỏ sẫm xen mỡ - gân trắng nhìn rõ ở mặt trước, mặt trên phủ mỡ dày rạch ô, thớ chạy ngang
    paper(g);
    const m = group(g, { p: [0, 0.004, 0], r: [0, 0.25, 0] });
    const layers: [number, number, number][] = [[0x7a2624, 0.016, 0], [0xf2dcd0, 0.007, 0], [0x8c2c2a, 0.016, 0], [0xe8c8bc, 0.008, 0], [0x7a2624, 0.016, 0]];
    let y = 0;
    for (const [c, h] of layers) { mesh(m, G.box(0.15, h, 0.085), c, { p: [0, y + h / 2, 0] }); y += h; }
    mesh(m, G.box(0.152, 0.014, 0.087), 0xfbeee6, { p: [0, y + 0.007, 0] }); // mỡ phủ
    for (let i = 0; i < 5; i++) mesh(m, G.box(0.002, 0.002, 0.08), 0xe2c8bc, { p: [-0.056 + i * 0.028, y + 0.0145, 0], cast: false }); // rạch ô
    for (let i = 0; i < 3; i++) mesh(m, G.box(0.15, 0.002, 0.002), 0xe2c8bc, { p: [0, y + 0.0145, -0.025 + i * 0.025], cast: false });
    for (let i = 0; i < 8; i++) mesh(m, G.box(0.012, 0.003, 0.002), 0xc0504c, { p: [-0.06 + i * 0.017, 0.012 + (i % 3) * 0.014, 0.0431], cast: false }); // thớ mặt trước
  },
  beef_striploin: (g) => {
    // Thăn ngoại bò (New York strip): miếng dài hình nêm đỏ tươi, dải mỡ trắng dày chạy dọc mép sau, vân mỡ mịn dọc thớ, một lát cắt nhỏ nằm trước lộ mặt hồng
    tray(g, 0.24, 0.17);
    const s = group(g, { p: [0, 0.012, -0.02], r: [0, -0.15, 0] });
    mesh(s, G.box(0.17, 0.034, 0.075), 0x9e2c2a, { p: [0, 0.017, 0] });
    mesh(s, G.sphere(0.035, 10, 6), 0xb43a36, { p: [0, 0.034, 0], s: [2.3, 0.3, 1.1], cast: false });
    mesh(s, G.box(0.172, 0.038, 0.018), 0xfbeae2, { p: [0, 0.019, -0.045] }); // dải mỡ dày
    mesh(s, G.box(0.172, 0.006, 0.02), 0xf0d4c8, { p: [0, 0.04, -0.045], cast: false });
    for (let i = 0; i < 9; i++) mesh(s, G.box(0.05, 0.002, 0.004), 0xf6d4cc, { p: [-0.07 + i * 0.018, 0.0355, -0.02 + (i % 3) * 0.02], r: [0, 0.1 * (i % 3) - 0.1, 0], cast: false });
    for (let i = 0; i < 3; i++) mesh(s, G.box(0.0025, 0.02, 0.05), 0xe8a8a4, { p: [0.0865, 0.017, -0.01 + (i - 1) * 0.001], cast: false });
    const sl = group(g, { p: [0.03, 0.012, 0.06], r: [0, 0.35, 0] }); // lát cắt
    mesh(sl, G.box(0.075, 0.016, 0.05), 0xc84a46, { p: [0, 0.008, 0] });
    mesh(sl, G.box(0.077, 0.014, 0.012), 0xfbeae2, { p: [0, 0.008, -0.03] });
    for (let i = 0; i < 3; i++) mesh(sl, G.box(0.03, 0.002, 0.003), 0xf6d4cc, { p: [-0.02 + i * 0.02, 0.0165, 0.0 + (i % 2) * 0.012], cast: false });
  },
  beef_oxtail: (g) => {
    // Đuôi bò (cuete / oxtail): 5 khúc đuôi chặt xếp cong nhỏ dần, mỗi khúc là vành thịt đỏ sẫm viền mỡ trắng với đốt xương ngà ở giữa
    paper(g);
    const sizes = [0.044, 0.04, 0.035, 0.03, 0.025];
    sizes.forEach((r, i) => {
      const a = -0.9 + i * 0.5;
      const c = group(g, { p: [Math.sin(a) * 0.095, 0.004, 0.06 - Math.cos(a) * 0.09 - i * 0.012], r: [0.1 * (i % 2 ? 1 : -1), a, 0.08 * (i % 3 - 1)] });
      mesh(c, G.cyl(r, r * 1.04, 0.036, 16), 0xa8342f, { p: [0, 0.018, 0] }); // thịt
      mesh(c, G.torus(r, 0.005, 3, 16), 0xf3dcd0, { p: [0, 0.018, 0], r: [Math.PI / 2, 0, 0], cast: false }); // viền mỡ
      mesh(c, G.cyl(r * 0.45, r * 0.45, 0.004, 12), 0xf3e9d2, { p: [0, 0.0375, 0], cast: false }); // đốt xương
      mesh(c, G.cyl(r * 0.2, r * 0.2, 0.0045, 10), 0xe9a58e, { p: [0, 0.0385, 0], cast: false }); // tuỷ
      mesh(c, G.sphere(r * 0.3, 6, 4), 0xfbeae4, { p: [r * 0.62, 0.037, r * 0.2], s: [1, 0.3, 0.8], cast: false });
    });
  },
  // ---- Đồ Việt cho xe lề đường ----
  hu_tieu_noodle: (g) => {
    // Vắt hủ tiếu khô trắng trong, buộc dây lạt
    for (let i = 0; i < 2; i++) {
      const v = group(g, { p: [(i - 0.5) * 0.09, 0.025 + i * 0.03, 0], r: [0, i * 0.5, 0] });
      mesh(v, G.box(0.13, 0.04, 0.08), 0xf3efe2);
      for (let k = 0; k < 4; k++) mesh(v, G.box(0.131, 0.004, 0.004), 0xe2dccb, { p: [0, 0.021, -0.03 + k * 0.02], cast: false }); // sợi
      mesh(v, G.box(0.012, 0.042, 0.082), 0xd9b86a, { cast: false }); // lạt
    }
  },
  meatball: (g) => {
    // Đống bò viên xám nâu xếp chồng (không chén); một viên cắt đôi trên cùng thấy ruột thịt xay
    const ball = (x: number, y: number, z: number, c: number) => {
      mesh(g, G.sphere(0.031, 12, 9), c, { p: [x, y, z] });
      mesh(g, G.sphere(0.01, 6, 5), 0xb09886, { p: [x - 0.012, y + 0.017, z - 0.01], cast: false }); // chỗ sáng
    };
    const cols = [0x8f7766, 0x846c5c, 0x9a8372];
    for (let i = 0; i < 6; i++) ball(Math.cos(i * 1.05) * 0.06, 0.031, Math.sin(i * 1.05) * 0.06, cols[i % 3]);
    for (let i = 0; i < 3; i++) ball(Math.cos(i * 2.1 + 0.5) * 0.03, 0.08, Math.sin(i * 2.1 + 0.5) * 0.03, cols[(i + 1) % 3]);
    const h = group(g, { p: [0.0, 0.12, 0.012], r: [-0.55, 0, 0] });
    mesh(h, G.sphere(0.031, 12, 9), 0x8f7766, { s: [1, 1, 0.9] });
    mesh(h, G.cyl(0.029, 0.029, 0.006, 14), 0xb48a74, { p: [0, 0, 0.026], r: [Math.PI / 2, 0, 0] });
    for (let k = 0; k < 6; k++) mesh(h, G.sphere(0.005, 5, 4), k % 2 ? 0x8a5f4c : 0xcaa28b, { p: [Math.cos(k * 2.3) * 0.016, Math.sin(k * 1.7) * 0.016, 0.03], cast: false });
  },
  fresh_noodle: (g) => {
    // Vắt mì tươi vàng, rắc bột
    for (let i = 0; i < 2; i++) {
      const v = group(g, { p: [(i - 0.5) * 0.09, 0.025 + i * 0.03, 0], r: [0, i * 0.5, 0] });
      mesh(v, G.box(0.13, 0.04, 0.08), 0xf2d27a);
      for (let k = 0; k < 4; k++) mesh(v, G.box(0.131, 0.004, 0.004), 0xe2b94f, { p: [0, 0.021, -0.03 + k * 0.02], cast: false });
    }
  },
  fried_garlic: (g) => {
    // Hũ nhựa trong đựng tỏi phi vàng
    mesh(g, G.cyl(0.045, 0.04, 0.08, 12), 0xf3efe6, { p: [0, 0.04, 0] }).material = toon(0xf3efe6, { transparent: true, opacity: 0.6 });
    mesh(g, G.cyl(0.04, 0.036, 0.06, 12), 0xe8c76a, { p: [0, 0.032, 0], cast: false });
    mesh(g, G.cyl(0.048, 0.048, 0.012, 12), 0x3f8f4a, { p: [0.07, 0.006, 0.03] }); // nắp đặt bên
  },
  fried_shallot: (g) => {
    // Hũ nhựa trong đựng hành phi nâu
    mesh(g, G.cyl(0.045, 0.04, 0.08, 12), 0xf3efe6, { p: [0, 0.04, 0] }).material = toon(0xf3efe6, { transparent: true, opacity: 0.6 });
    mesh(g, G.cyl(0.04, 0.036, 0.06, 12), 0xa8662a, { p: [0, 0.032, 0], cast: false });
    mesh(g, G.cyl(0.048, 0.048, 0.012, 12), 0xc8362f, { p: [0.07, 0.006, 0.03] }); // nắp đặt bên
  },
  instant_noodle: (g) => {
    // Gói mì: túi giấy đỏ cam, chữ vàng, hình tô mì
    mesh(g, G.box(0.16, 0.035, 0.12), 0xe2453a, { p: [0, 0.018, 0] });
    mesh(g, G.box(0.1, 0.002, 0.03), 0xf2c230, { p: [-0.02, 0.037, -0.03], cast: false });
    mesh(g, G.cyl(0.025, 0.018, 0.004, 10), 0xf6f1e4, { p: [0.04, 0.037, 0.025], cast: false });
    mesh(g, G.cyl(0.02, 0.02, 0.005, 10), 0xe8b04a, { p: [0.04, 0.039, 0.025], cast: false });
    for (const sx of [-1, 1]) mesh(g, G.box(0.01, 0.03, 0.12), 0xc8362f, { p: [sx * 0.082, 0.018, 0], cast: false }); // mép hàn
  },
  bean_sprout: (g) => {
    // Nắm giá: thân trắng ngà, đầu vàng
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const s = group(g, { p: [Math.cos(a) * 0.03, 0.012, Math.sin(a) * 0.025], r: [Math.PI / 2, 0, a] });
      mesh(s, G.cyl(0.006, 0.006, 0.1, 5), 0xf6f3e4);
      mesh(s, G.sphere(0.011, 6, 4), 0xe8d46a, { p: [0, 0.05, 0], cast: false });
    }
  },
  herbs: (g) => {
    // Bó rau thơm: lá xanh đậm / nhạt, cuống buộc
    mesh(g, G.cyl(0.006, 0.006, 0.08, 4), 0x5f9e4a, { p: [-0.05, 0.01, 0], r: [0, 0, Math.PI / 2] });
    for (let i = 0; i < 7; i++) mesh(g, G.sphere(0.03, 6, 4), i % 2 ? 0x4f9e4a : 0x7cc35c, { p: [0.01 + (i % 3) * 0.03, 0.02 + (i % 2) * 0.015, -0.035 + (i % 4) * 0.022], s: [1.2, 0.45, 0.8], cast: false });
    mesh(g, G.torus(0.01, 0.003, 3, 8), 0xd9342b, { p: [-0.04, 0.01, 0], r: [0, Math.PI / 2, 0], cast: false });
  },
  daikon: (g) => {
    mesh(g, G.capsule(0.03, 0.12), 0xf6f3ea, { p: [0, 0.03, 0], r: [0, 0, Math.PI / 2] });
    mesh(g, G.cone(0.02, 0.04, 6), 0xeeeadd, { p: [-0.1, 0.03, 0], r: [0, 0, Math.PI / 2] });
    for (let i = 0; i < 3; i++) mesh(g, G.sphere(0.025, 6, 4), 0x6fb35a, { p: [0.1 + i * 0.012, 0.04 + (i - 1) * 0.012, (i - 1) * 0.015], s: [1.6, 0.4, 0.7], cast: false }); // lá
  },
  cha_lua: (g) => {
    // Đòn chả lụa gói lá chuối (lá úa xanh sẫm - nâu) cắt ngang lộ ruột hồng nhạt đầy lỗ khí + đốm sẫm; trước mặt 4 miếng chả cắt hình tam giác xòe trên lá chuối tươi
    mesh(g, G.box(0.19, 0.003, 0.14), 0x4f9e3a, { p: [0.0, 0.0015, 0.09], r: [0, 0.5, 0], cast: false }); // lá chuối lót
    mesh(g, G.box(0.19, 0.0034, 0.006), 0x8cc86a, { p: [0.0, 0.0017, 0.09], r: [0, 0.5, 0], cast: false }); // gân lá
    const c = group(g, { p: [0, 0.05, -0.05] });
    mesh(c, G.cyl(0.05, 0.05, 0.12, 20), 0x3d5a2a, { r: [Math.PI / 2, 0, 0] }); // thân gói lá
    for (const [a, w] of [[0.3, 0.02], [1.7, 0.016], [3.0, 0.02], [4.4, 0.018]] as const) mesh(c, G.box(w, 0.008, 0.12), 0x6a5a30, { p: [Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0], r: [0, 0, a - Math.PI / 2], cast: false }); // mảng lá úa nâu
    mesh(c, G.torus(0.051, 0.0045, 4, 20), 0x2f4a22, { p: [0, 0, 0.06], cast: false }); // mép lá dày quanh mặt cắt
    mesh(c, G.cyl(0.047, 0.047, 0.004, 20), 0xdcaea6, { p: [0, 0, 0.06], r: [Math.PI / 2, 0, 0] }); // mặt cắt chả
    for (let k = 0; k < 10; k++) {
      const a = k * 2.4;
      const r = 0.012 + ((k * 7) % 5) * 0.007;
      mesh(c, G.sphere(0.0042 + (k % 3) * 0.0015, 5, 4), k % 3 === 0 ? 0xb98a80 : 0x6a4a40, { p: [Math.cos(a) * r, Math.sin(a) * r, 0.0625], s: [1, 1, 0.25], cast: false }); // lỗ khí / đốm tiêu
    }
    mesh(c, G.sphere(0.011, 6, 4), 0xb98a80, { p: [-0.026, 0.012, 0.0625], s: [1.2, 1.5, 0.25], cast: false }); // lỗ to
    mesh(c, G.cyl(0.0505, 0.0505, 0.007, 20), 0xc8b070, { p: [0, 0, -0.01], r: [Math.PI / 2, 0, 0], cast: false }); // dây lạt
    for (let i = 0; i < 4; i++) {
      const a = 0.5 + i * 1.0;
      const w = group(g, { p: [Math.cos(a) * 0.045, 0.0035, 0.09 + Math.sin(a) * 0.04], r: [0, a * 1.7, 0] });
      mesh(w, G.cyl(0.036, 0.036, 0.03, 3), 0xe6beb4, { p: [0, 0.015, 0] }); // miếng tam giác
      mesh(w, G.cyl(0.031, 0.031, 0.002, 3), 0xdcaea6, { p: [0, 0.0305, 0], cast: false }); // mặt cắt
      mesh(w, G.sphere(0.0035, 4, 3), 0xb98a80, { p: [0.004, 0.031, 0.006], s: [1, 0.3, 1], cast: false });
      mesh(w, G.sphere(0.0028, 4, 3), 0x7a5a50, { p: [-0.006, 0.031, -0.004], cast: false });
    }
  },
  pate: (g) => {
    // Pate khối nướng quấn mỡ xông khói trên thớt đá đen: ruột nâu xám lốm đốm hồng, vỏ mỡ trắng - hồng xếp sọc, rắc cỏ xạ hương; lát bánh mì quét pate + hai quả dưa chuột bao tử
    mesh(g, G.cyl(0.118, 0.118, 0.012, 26), 0x2a2a30, { p: [0, 0.006, 0] });
    const b = group(g, { p: [0.0, 0.012, -0.025], r: [0, 0.12, 0] });
    mesh(b, G.box(0.1, 0.062, 0.13), 0x8e7561, { p: [0, 0.031, 0] }); // ruột pate
    for (let i = 0; i < 4; i++) mesh(b, G.box(0.098, 0.005, 0.002), i % 2 ? 0xa88e78 : 0x78604e, { p: [0, 0.012 + i * 0.015, 0.0655], cast: false }); // vân lớp ruột
    for (let k = 0; k < 8; k++) mesh(b, G.sphere(0.005, 4, 3), k % 2 ? 0xd88a80 : 0xb8a088, { p: [-0.04 + (k % 4) * 0.027, 0.012 + ((k * 5) % 4) * 0.014, 0.0657], s: [1.5, 1, 0.2], cast: false }); // đốm hồng
    for (const sx of [-1, 1]) mesh(b, G.box(0.007, 0.064, 0.132), 0xf3e4dc, { p: [sx * 0.0535, 0.032, 0] }); // mỡ quấn hai bên
    mesh(b, G.box(0.108, 0.003, 0.132), 0xf6e8e0, { p: [0, 0.0645, 0], cast: false });
    for (let i = 0; i < 3; i++) mesh(b, G.box(0.108, 0.01, 0.036), i % 2 ? 0xf6e8e0 : 0xe6a0a2, { p: [0, 0.0665, -0.045 + i * 0.045] }); // dải mỡ xông khói trên mặt
    for (const [x, z, r] of [[-0.02, -0.03, 0.4], [0.025, 0.02, 2.2], [-0.01, 0.045, 1.2]] as const) {
      mesh(b, G.box(0.035, 0.0015, 0.0015), 0x4f6f3a, { p: [x, 0.0725, z], r: [0, r, 0], cast: false }); // cành xạ hương
      for (let k = -2; k <= 2; k++) mesh(b, G.box(0.007, 0.0012, 0.003), 0x5f8f48, { p: [x + Math.cos(r) * k * 0.006, 0.0735, z - Math.sin(r) * k * 0.006 + (k % 2) * 0.003], r: [0, r, 0], cast: false });
    }
    const t = group(g, { p: [-0.065, 0.012, 0.075], r: [0, 0.4, 0] });
    mesh(t, G.cyl(0.03, 0.03, 0.01, 16), 0xe8b45a); // lát bánh mì nướng
    mesh(t, G.torus(0.03, 0.003, 3, 16), 0xd9953a, { p: [0, 0.005, 0], r: [Math.PI / 2, 0, 0], cast: false });
    for (const [x, z, s] of [[-0.008, 0.004, 0.012], [0.01, -0.006, 0.01], [0.002, 0.012, 0.008]] as const) mesh(t, G.sphere(s, 6, 5), 0xa87a6c, { p: [x, 0.012, z], s: [1.2, 0.7, 1], cast: false }); // pate phết
    for (const [x, z, r] of [[0.07, 0.088, 0.3], [0.088, 0.07, -0.5]] as const) mesh(g, G.capsule(0.009, 0.03), 0x6f7a3a, { p: [x, 0.02, z], r: [0, r, Math.PI / 2] }); // dưa chuột bao tử
  },
  cha_bong: (g) => {
    // Hũ chà bông (ruốc) nhựa trong nhãn đỏ, ruốc vàng nâu xơ bông trào lên trên miệng hũ; nắp đỏ đặt bên
    mesh(g, G.cyl(0.05, 0.045, 0.1, 14), 0xf3efe6, { p: [-0.02, 0.05, 0] }).material = toon(0xf3efe6, { transparent: true, opacity: 0.55 });
    mesh(g, G.cyl(0.046, 0.041, 0.092, 14), 0xd8a05a, { p: [-0.02, 0.048, 0], cast: false }); // ruốc trong hũ
    mesh(g, G.cyl(0.0515, 0.0465, 0.034, 14), 0xc8362f, { p: [-0.02, 0.05, 0], cast: false }); // nhãn
    mesh(g, G.cyl(0.0522, 0.0472, 0.006, 14), 0xf2c230, { p: [-0.02, 0.063, 0], cast: false });
    const fl = [0xe3b070, 0xd29a58, 0xeac183];
    for (let i = 0; i < 12; i++) mesh(g, G.ico(0.017, 0), fl[i % 3], { p: [-0.02 + Math.cos(i * 2.4) * 0.03 * ((i % 4) / 4 + 0.35), 0.104 + (i % 3) * 0.008, Math.sin(i * 2.4) * 0.03 * ((i % 4) / 4 + 0.35)], s: [1.2, 0.8, 1], r: [i, i * 0.7, 0], cast: false }); // xơ trào lên
    mesh(g, G.cyl(0.052, 0.052, 0.014, 14), 0xc8362f, { p: [0.08, 0.007, 0.04] }); // nắp
    mesh(g, G.torus(0.052, 0.003, 3, 14), 0xa82a24, { p: [0.08, 0.014, 0.04], r: [Math.PI / 2, 0, 0], cast: false });
  },
  glutinous_rice: (g) => sack(g, 0xf8f3e3, 0x3f8a3a, 0xfbf6ea),
  quail_egg: (g) => {
    for (const [x, z] of [[-0.04, 0], [0.03, 0.03], [0.02, -0.04], [-0.02, 0.05], [0.07, -0.01]]) {
      mesh(g, G.sphere(0.022, 10, 8), 0xe9dcc0, { p: [x, 0.022, z], s: [1, 1.2, 1] });
      for (const [dx, dy] of [[-0.008, 0.012], [0.01, 0.004], [0.0, -0.01]]) mesh(g, G.sphere(0.005, 4, 3), 0x6a4a2a, { p: [x + dx, 0.024 + dy, z + 0.018], cast: false }); // đốm nâu
    }
  },
  lap_xuong: (g) => {
    // Rổ tre nhỏ buộc lạt vàng đựng mấy cây lạp xưởng đỏ cam bóng, lấm tấm mỡ hồng nhạt, hai lớp xếp song song
    mesh(g, G.cyl(0.115, 0.09, 0.042, 22), 0xe0c288, { p: [0, 0.021, 0] }); // rổ
    for (const y of [0.012, 0.026]) mesh(g, G.torus(0.108 - (0.04 - y) * 0.2, 0.0035, 3, 22), 0xc9a46a, { p: [0, y, 0], r: [Math.PI / 2, 0, 0], cast: false }); // nan đan
    mesh(g, G.torus(0.115, 0.007, 4, 22), 0xc9a46a, { p: [0, 0.042, 0], r: [Math.PI / 2, 0, 0], cast: false }); // vành rổ
    for (const a of [0.5, 2.6, 4.4]) mesh(g, G.box(0.012, 0.016, 0.008), 0xe8c75a, { p: [Math.cos(a) * 0.115, 0.042, Math.sin(a) * 0.115], r: [0, -a, 0], cast: false }); // lạt buộc
    const link = (x: number, y: number, z: number, ry: number, c: number) => {
      const s = group(g, { p: [x, y, z], r: [0, ry, 0] });
      mesh(s, G.capsule(0.024, 0.11), c, { r: [Math.PI / 2, 0, 0] });
      mesh(s, G.capsule(0.009, 0.08), 0xe8806a, { p: [0.008, 0.016, 0], r: [Math.PI / 2, 0, 0], cast: false }); // vệt bóng
      for (let k = 0; k < 7; k++) mesh(s, G.sphere(0.0048, 4, 3), k % 2 ? 0xf0b8a0 : 0xe99a86, { p: [Math.cos(k * 2.1) * 0.02, 0.005 + Math.sin(k * 1.7) * 0.014, -0.05 + k * 0.016], s: [1, 0.6, 1.3], cast: false }); // mỡ hồng
      for (const sz of [-1, 1]) mesh(s, G.sphere(0.008, 5, 4), 0xa83222, { p: [0, 0, sz * 0.077], cast: false }); // đầu cây
    };
    [-0.054, -0.018, 0.018, 0.054].forEach((x, i) => link(x, 0.064, i % 2 ? 0.006 : -0.004, (i - 1.5) * 0.04, i % 2 ? 0xc9402c : 0xd24a30));
    [-0.036, 0, 0.036].forEach((x, i) => link(x, 0.094, 0.0, (i - 1) * -0.14, i % 2 ? 0xc03a28 : 0xd04830));
  },
  wood_ear: (g) => {
    for (const [x, z, r] of [[-0.04, 0, 0.2], [0.04, 0.02, 1.0], [0.0, -0.045, 2.0]]) {
      mesh(g, G.sphere(0.05, 8, 6), 0x2f2420, { p: [x, 0.018, z], s: [1.1, 0.28, 0.85], r: [0, r, 0] });
      mesh(g, G.sphere(0.03, 6, 4), 0x4a3a30, { p: [x + 0.015, 0.03, z], s: [1, 0.3, 0.8], cast: false });
    }
  },
  corn: (g) => {
    // Bắp ngô: lõi vàng có hạt nổi, 2 lá bẹ xanh ôm gốc, cuống nâu
    mesh(g, G.capsule(0.032, 0.12), 0xf2c230, { p: [0, 0.035, 0], r: [0, 0, Math.PI / 2] });
    for (let k = 0; k < 14; k++) mesh(g, G.sphere(0.008, 4, 3), k % 3 ? 0xe9b422 : 0xf8d855, { p: [-0.07 + (k % 7) * 0.023, 0.05 + (k < 7 ? 0 : -0.01), k < 7 ? 0.02 : -0.02], cast: false });
    mesh(g, G.cone(0.045, 0.12, 6), 0x5f9e42, { p: [0.06, 0.04, 0.012], r: [0, 0, Math.PI / 2 + 0.1], s: [1, 1, 0.5] });
    mesh(g, G.cone(0.04, 0.11, 6), 0x7ab852, { p: [0.065, 0.045, -0.015], r: [0, 0, Math.PI / 2 - 0.12], s: [1, 1, 0.5] });
    mesh(g, G.cyl(0.012, 0.016, 0.03, 6), 0x8a6a3a, { p: [0.12, 0.04, 0], r: [0, 0, Math.PI / 2] });
  },
  lime: (g) => {
    // Chanh: 2 quả xanh + 1 nửa lát
    for (const [x, z, r] of [[-0.03, 0, 0.2], [0.04, 0.02, 1.0]]) {
      mesh(g, G.sphere(0.034, 10, 8), 0x7fbf2f, { p: [x, 0.034, z], s: [1.1, 0.95, 1], r: [0, r, 0] });
      mesh(g, G.sphere(0.006, 4, 3), 0x6a8a2a, { p: [x, 0.066, z], cast: false });
    }
    mesh(g, G.cyl(0.03, 0.03, 0.008, 12), 0xd9ec7a, { p: [0.0, 0.01, -0.06], r: [0.3, 0, 0] });
    mesh(g, G.cyl(0.024, 0.024, 0.009, 12), 0xf0f6b8, { p: [0.0, 0.011, -0.06], r: [0.3, 0, 0], cast: false });
  },
  lemongrass: (g) => {
    // Sả: bó cọng trắng ngà, lá xanh nhọn xoè, buộc dây đỏ
    for (let k = 0; k < 6; k++) {
      const s = group(g, { p: [(k - 2.5) * 0.013, 0.01, 0], r: [0, 0, (k - 2.5) * 0.09] });
      mesh(s, G.cyl(0.008, 0.013, 0.12, 6), k % 2 ? 0xe4e6a0 : 0xd8dc8a, { p: [0, 0.06, 0] });
      mesh(s, G.cone(0.012, 0.14, 4), k % 2 ? 0x7fa838 : 0x6a9a30, { p: [0, 0.19, 0], s: [1, 1, 0.5] });
    }
    mesh(g, G.torus(0.024, 0.004, 4, 10), 0xd9342b, { p: [0, 0.06, 0], r: [Math.PI / 2, 0, 0], cast: false });
  },
  bell_pepper: (g) => {
    mesh(g, G.sphere(0.06, 12, 10), 0xd9342b, { p: [0, 0.06, 0], s: [1, 0.95, 1] });
    for (const a of [0, 2.1, 4.2]) mesh(g, G.sphere(0.03, 8, 6), 0xc82a22, { p: [Math.cos(a) * 0.04, 0.03, Math.sin(a) * 0.04], cast: false });
    mesh(g, G.cyl(0.008, 0.012, 0.04, 6), 0x4f9e4a, { p: [0, 0.13, 0] });
    mesh(g, G.cyl(0.03, 0.04, 0.012, 8), 0x4f9e4a, { p: [0, 0.118, 0], cast: false });
  },
  eggplant: (g) => {
    mesh(g, G.capsule(0.035, 0.1), 0x5a2d7a, { p: [0, 0.045, 0], r: [0, 0, Math.PI / 2] });
    mesh(g, G.sphere(0.047, 10, 8), 0x5a2d7a, { p: [-0.055, 0.047, 0] });
    mesh(g, G.sphere(0.03, 8, 6), 0x7a4a9e, { p: [-0.04, 0.075, 0.02], s: [1.6, 0.4, 0.6], cast: false });
    mesh(g, G.sphere(0.03, 8, 6), 0x4f9e4a, { p: [0.09, 0.047, 0], s: [0.6, 1, 1] });
    mesh(g, G.cyl(0.007, 0.01, 0.04, 6), 0x4f9e4a, { p: [0.115, 0.055, 0], r: [0, 0, Math.PI / 2 - 0.3] });
  },
  pumpkin: (g) => {
    const b = group(g, { p: [0, 0.06, 0], s: [1.15, 0.8, 1.15] });
    mesh(b, G.sphere(0.075, 12, 10), 0xe8862a);
    for (let k = 0; k < 3; k++) mesh(b, G.torus(0.076, 0.007, 4, 16), 0xc96a1c, { r: [0, (k * Math.PI) / 3, 0], cast: false });
    mesh(g, G.cyl(0.01, 0.014, 0.04, 6), 0x6b8a3a, { p: [0, 0.12, 0], r: [0, 0, 0.25] });
  },
  pineapple: (g) => {
    mesh(g, G.sphere(0.055, 12, 10), 0xe9b83a, { p: [0, 0.07, 0], s: [1, 1.35, 1] });
    for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) {
      const a = k * 1.047 + (r % 2) * 0.52;
      mesh(g, G.sphere(0.009, 4, 3), 0xb87d24, { p: [Math.cos(a) * 0.052, 0.04 + r * 0.032, Math.sin(a) * 0.052], cast: false });
    }
    for (let k = 0; k < 7; k++) {
      const a = k * 0.9;
      mesh(g, G.cone(0.014, 0.09, 4), k % 2 ? 0x4f9e3a : 0x3f8a30, { p: [Math.cos(a) * 0.015, 0.18, Math.sin(a) * 0.015], r: [Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4] });
    }
  },
  watermelon: (g) => {
    const m = group(g, { p: [0, 0.07, 0], s: [1.2, 0.9, 1] });
    mesh(m, G.sphere(0.075, 12, 10), 0x3f8a3a);
    for (let k = 0; k < 3; k++) mesh(m, G.torus(0.076, 0.006, 4, 16), 0x24602a, { r: [0, (k * Math.PI) / 3, 0], cast: false });
    // mặt cắt phía trước: vỏ xanh - cùi trắng - ruột đỏ - hạt đen
    mesh(g, G.cyl(0.062, 0.062, 0.012, 16), 0x3f8a3a, { p: [0, 0.07, 0.08], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.056, 0.056, 0.014, 16), 0xf2f0d0, { p: [0, 0.07, 0.082], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.048, 0.048, 0.016, 16), 0xe5384a, { p: [0, 0.07, 0.084], r: [Math.PI / 2, 0, 0], cast: false });
    for (const [x, y] of [[-0.02, 0.08], [0.02, 0.085], [0, 0.06], [-0.025, 0.055], [0.025, 0.06]]) mesh(g, G.sphere(0.005, 4, 3), 0x1f1a18, { p: [x, y, 0.094], s: [1, 1.4, 0.5], cast: false });
  },
  avocado: (g) => {
    // 1 quả nguyên (vỏ xanh đậm) + 1 nửa bổ đôi lộ ruột + hạt
    const a = group(g, { p: [-0.035, 0, 0], r: [0, 0, 0.2] });
    mesh(a, G.sphere(0.05, 10, 8), 0x3d5a2a, { p: [0, 0.05, 0], s: [1, 1.05, 1] });
    mesh(a, G.sphere(0.03, 8, 6), 0x3d5a2a, { p: [0, 0.11, 0] });
    mesh(g, G.sphere(0.05, 10, 8), 0x4a6a30, { p: [0.065, 0.05, 0.02], s: [1, 1.15, 0.45] });
    mesh(g, G.sphere(0.042, 10, 8), 0xdfe58a, { p: [0.065, 0.05, 0.034], s: [1, 1.12, 0.3], cast: false });
    mesh(g, G.sphere(0.02, 8, 6), 0x7a4a2a, { p: [0.065, 0.045, 0.042], cast: false });
  },
  strawberry: (g) => {
    for (const [x, z, s] of [[-0.04, 0.0, 1], [0.04, 0.015, 0.9], [0.0, -0.045, 0.85]] as const) {
      const b = group(g, { p: [x, 0, z], s });
      mesh(b, G.cone(0.04, 0.08, 10), 0xdc2f3a, { p: [0, 0.05, 0], r: [Math.PI, 0, 0] });
      mesh(b, G.sphere(0.04, 10, 8), 0xe53a42, { p: [0, 0.085, 0], s: [1, 0.6, 1] });
      for (let k = 0; k < 6; k++) mesh(b, G.sphere(0.004, 3, 3), 0xf6e27a, { p: [Math.cos(k * 1.05) * 0.036, 0.05 + (k % 2) * 0.025, Math.sin(k * 1.05) * 0.036], cast: false });
      for (let k = 0; k < 4; k++) mesh(b, G.box(0.03, 0.004, 0.01), 0x4f9e4a, { p: [0, 0.108, 0], r: [0, k * 0.8, 0.12], cast: false });
    }
  },
  dragon_fruit: (g) => {
    // 1 quả hồng sậm có tai xanh + 1 nửa bổ đôi ruột trắng lấm tấm hạt đen
    const w = group(g, { p: [-0.04, 0, 0] });
    mesh(w, G.sphere(0.05, 10, 8), 0xd8307a, { p: [0, 0.06, 0], s: [1, 1.2, 1] });
    for (let k = 0; k < 7; k++) {
      const a = k * 0.9;
      mesh(w, G.cone(0.012, 0.045, 4), 0x6bb04a, { p: [Math.cos(a) * 0.045, 0.04 + (k % 3) * 0.025, Math.sin(a) * 0.045], r: [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9], cast: false });
    }
    mesh(g, G.sphere(0.05, 10, 8), 0xd8307a, { p: [0.07, 0.06, 0.0], s: [1, 1.2, 0.45] });
    mesh(g, G.sphere(0.043, 10, 8), 0xf6f2f2, { p: [0.07, 0.06, 0.014], s: [1, 1.14, 0.3], cast: false });
    for (let k = 0; k < 8; k++) mesh(g, G.sphere(0.003, 3, 3), 0x1f1a18, { p: [0.07 + Math.cos(k * 0.8) * 0.026, 0.06 + Math.sin(k * 1.3) * 0.032, 0.023], cast: false });
  },
  grape: (g) => {
    // Chùm nho tím nằm ngang: tam giác 4-3-2-1 quả + cuống nâu + lá xanh
    for (let r = 0; r < 4; r++) {
      const n = 4 - r;
      for (let k = 0; k < n; k++) mesh(g, G.sphere(0.021, 8, 6), (r + k) % 2 ? 0x6a2c8a : 0x7b3a9b, { p: [(k - (n - 1) / 2) * 0.04, 0.025 + (r === 3 ? 0.03 : r === 2 ? 0.012 : 0), -0.05 + r * 0.04] });
    }
    mesh(g, G.cyl(0.005, 0.006, 0.06, 5), 0x6b4a2f, { p: [0, 0.035, -0.09], r: [Math.PI / 2 - 0.3, 0, 0], cast: false });
    mesh(g, G.box(0.05, 0.004, 0.04), 0x4f9e4a, { p: [0.03, 0.05, -0.08], r: [0, 0.5, 0.15], cast: false });
  },
  mung_bean: (g) => {
    // Đậu xanh: đống hạt nhỏ xanh ô-liu (hạt bầu dục bé, không phải cục to), lẫn vài hạt vàng đã tách vỏ
    const rnd = seeded(7);
    mesh(g, G.sphere(0.085, 10, 6), 0x56802f, { p: [0, 0, 0], s: [1, 0.5, 1], cast: false });
    for (let i = 0; i < 34; i++) {
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(rnd()) * 0.078;
      const h = 0.04 * (1 - (r / 0.085) ** 2);
      mesh(g, G.sphere(0.0105, 5, 4), i % 7 === 0 ? 0xd8c85a : i % 2 ? 0x6f9a3c : 0x5d8a34, { p: [Math.cos(a) * r, h + rnd() * 0.006, Math.sin(a) * r], s: [1.3, 0.9, 0.9], r: [0, rnd() * 3, 0], cast: false });
    }
  },
  tapioca_starch: (g) => {
    // Bột năng: gói nilon trắng phồng đựng bột mịn, mép hàn răng cưa trên + dưới, nhãn xanh dương; vãi ít bột ở chân
    mesh(g, G.sphere(0.07, 10, 8), 0xf8f8f6, { p: [0, 0.08, 0], s: [1.15, 1.1, 0.55] });
    for (const y of [0.17, -0.005]) mesh(g, G.box(0.15, 0.016, 0.014), 0xdfe6ee, { p: [0, y + 0.003, 0], cast: false });
    mesh(g, G.box(0.1, 0.055, 0.004), 0x2f6fb3, { p: [0, 0.09, 0.04], cast: false });
    mesh(g, G.box(0.06, 0.012, 0.005), 0xf6f6f0, { p: [0, 0.095, 0.043], cast: false });
    mesh(g, G.sphere(0.035, 8, 5), 0xffffff, { p: [0.08, 0.01, 0.045], s: [1.2, 0.3, 1], cast: false });
  },
  red_wine: (g) => {
    // 3 chai vang đỏ nằm ngang xếp chồng (2 dưới + 1 trên): thân kính xanh đen, vai thon, cổ, nắp thiếc đỏ sẫm, nhãn kem
    for (const [z, y] of [[-0.037, 0.036], [0.037, 0.036], [0, 0.1]] as const) {
      const b = group(g, { p: [0, y, z] });
      const R = -Math.PI / 2;
      mesh(b, G.cyl(0.036, 0.036, 0.13, 10), 0x24402a, { p: [-0.02, 0, 0], r: [0, 0, R] });
      mesh(b, G.cyl(0.013, 0.036, 0.05, 10), 0x24402a, { p: [0.07, 0, 0], r: [0, 0, R] });
      mesh(b, G.cyl(0.013, 0.013, 0.04, 8), 0x24402a, { p: [0.115, 0, 0], r: [0, 0, R] });
      mesh(b, G.cyl(0.016, 0.016, 0.035, 8), 0x7a1a28, { p: [0.14, 0, 0], r: [0, 0, R] });
      mesh(b, G.cyl(0.0375, 0.0375, 0.05, 10), 0xf0e6c8, { p: [-0.03, 0, 0], r: [0, 0, R], cast: false });
      mesh(b, G.cyl(0.0378, 0.0378, 0.012, 10), 0x8a1c2a, { p: [-0.03, 0, 0], r: [0, 0, R], cast: false });
    }
  },
  rice_paper: (g) => {
    // Xấp bánh tráng tròn mỏng kem trắng chồng lên nhau, mặt trên in vân lưới tre, buộc dây đỏ
    for (let i = 0; i < 9; i++) mesh(g, G.cyl(0.085, 0.085, 0.005, 22), i % 2 ? 0xf3ecd8 : 0xf8f3e4, { p: [0, 0.006 + i * 0.0055, 0], r: [0, i * 0.35, 0], cast: false });
    for (let k = -3; k <= 3; k++) {
      mesh(g, G.box(0.15 - Math.abs(k) * 0.018, 0.002, 0.003), 0xd8cdb0, { p: [0, 0.0585, k * 0.02], cast: false });
      mesh(g, G.box(0.003, 0.002, 0.15 - Math.abs(k) * 0.018), 0xd8cdb0, { p: [k * 0.02, 0.0585, 0], cast: false });
    }
    mesh(g, G.box(0.19, 0.016, 0.01), 0xd9342b, { p: [0, 0.032, 0.0], cast: false });
    mesh(g, G.box(0.01, 0.016, 0.19), 0xd9342b, { p: [0, 0.032, 0.0], cast: false });
  },
  vermicelli: (g) => {
    // Bó miến dong khô: sợi dài trong mờ xám trắng nằm song song, buộc băng đỏ giữa bó
    const rnd = seeded(5);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      mesh(g, G.cyl(0.006, 0.006, 0.2 + rnd() * 0.03, 5), i % 3 ? 0xe9e5dc : 0xdad6cc, { p: [0, 0.04 + Math.sin(a) * 0.026, Math.cos(a) * 0.03], r: [0, 0, Math.PI / 2 + (rnd() - 0.5) * 0.08], cast: false });
    }
    mesh(g, G.cyl(0.043, 0.043, 0.03, 12), 0xd9342b, { p: [0, 0.04, 0], r: [0, 0, Math.PI / 2], cast: false });
  },
  shiitake: (g) => {
    // 3 cây nấm hương khô: mũ nâu sẫm nứt hoa trắng ngà, chân ngắn
    for (const [x, z, s, r] of [[-0.04, 0.01, 1, 0.2], [0.045, 0.02, 0.9, 1.0], [0, -0.045, 0.85, 2.0]] as const) {
      const m = group(g, { p: [x, 0, z], s, r: [0, r, 0] });
      mesh(m, G.cyl(0.01, 0.012, 0.03, 6), 0xe8dcc0, { p: [0, 0.015, 0] });
      mesh(m, G.sphere(0.05, 10, 6), 0x5e3c22, { p: [0, 0.035, 0], s: [1, 0.55, 1] });
      for (let k = 0; k < 6; k++) mesh(m, G.box(0.028, 0.004, 0.007), 0xe2d3b0, { p: [Math.cos(k * 1.05) * 0.022, 0.061, Math.sin(k * 1.05) * 0.022], r: [0, k * 1.3, 0], cast: false });
    }
  },
  lotus_seed: (g) => {
    // Hạt sen: đống hạt tròn bầu màu kem ngà, vài hạt vàng nhạt, nhìn rõ chấm tim nâu nhỏ
    const rnd = seeded(11);
    mesh(g, G.sphere(0.08, 10, 6), 0xe9dcae, { p: [0, 0, 0], s: [1, 0.5, 1], cast: false });
    for (let i = 0; i < 22; i++) {
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(rnd()) * 0.07;
      const h = 0.04 * (1 - (r / 0.08) ** 2);
      const p: [number, number, number] = [Math.cos(a) * r, h + rnd() * 0.006, Math.sin(a) * r];
      mesh(g, G.sphere(0.0165, 7, 5), i % 4 === 0 ? 0xe2cf92 : 0xf3e8c2, { p, s: [1, 1.12, 1], cast: false });
      mesh(g, G.sphere(0.004, 3, 3), 0x8a6a3a, { p: [p[0], p[1] + 0.016, p[2]], cast: false });
    }
  },
  bamboo_shoot: (g) => {
    // Măng khô: bó sợi dẹt vàng nâu buộc dây rơm, đuôi xoè
    for (let k = 0; k < 9; k++) mesh(g, G.box(0.014, 0.004, 0.17), k % 2 ? 0xc9a05a : 0xb98d48, { p: [-0.05 + k * 0.0125, 0.02 + (k % 3) * 0.008, 0], r: [0.1 * ((k % 3) - 1), (k - 4) * 0.05, 0.1 * (k - 4) * 0.2] });
    mesh(g, G.torus(0.05, 0.005, 4, 12), 0x6a8a3a, { p: [0, 0.03, 0], r: [0, Math.PI / 2, 0], cast: false });
  },
  shrimp_paste: (g) => {
    // Hũ mắm tôm: hũ sành nâu nắp vải đỏ buộc dây, phần mắm tím nâu hé ở miệng
    mesh(g, G.cyl(0.05, 0.055, 0.1, 14), 0x8a5a3a, { p: [0, 0.05, 0] });
    mesh(g, G.torus(0.05, 0.007, 4, 14), 0x6e4426, { p: [0, 0.1, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(g, G.cyl(0.044, 0.044, 0.012, 14), 0x6a4258, { p: [0, 0.098, 0], cast: false });
    mesh(g, G.cyl(0.048, 0.048, 0.02, 14), 0xc0392b, { p: [0, 0.115, 0], s: [1, 1, 1] });
    mesh(g, G.torus(0.046, 0.004, 4, 14), 0xe8d8a0, { p: [0, 0.108, 0], r: [Math.PI / 2, 0, 0], cast: false });
  },
  paddy_rice: (g) => sack(g, 0xc9a066, 0x8a5a35, 0xe8c55a),
};

/** Model nguyên liệu theo id; chưa có thì null. */
export function makeIngredient(id: string): THREE.Group | null {
  const make = MAKERS[id];
  if (!make) return null;
  const g = group(null);
  make(g);
  return g;
}
