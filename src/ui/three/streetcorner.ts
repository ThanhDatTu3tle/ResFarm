import * as THREE from 'three';
import { G, group, mesh } from './toon';

/**
 * Góc phố trên vỉa hè (mẫu theo mô hình thu nhỏ góc hẻm Sài Gòn): cây nhỏ thân xoắn trong bồn xi măng, thùng rác xanh mở nắp
 * có túi rác bên cạnh, trụ nước cứu hoả đỏ.
 * Gốc ở giữa bồn cây, chân ở y = 0, nhìn về +z (ra phía đường). Rộng khoảng 4 m, cây cao ~3,6 m.
 */
export function makeStreetCorner(): THREE.Group {
  const g = group(null);
  const bark = 0x7a5238;
  const leafs = [0x4f9a45, 0x5fae57, 0x3f8a3f, 0x6bb85e];

  // Bồn cây xi măng: gờ bê tông thấp, đất đỏ nâu, vài cọng cỏ khô
  mesh(g, G.box(1.5, 0.3, 1.1), 0xb9b5ab, { p: [0, 0.15, 0] });
  mesh(g, G.box(1.3, 0.04, 0.9), 0xa4573a, { p: [0, 0.31, 0], cast: false });
  mesh(g, G.box(1.56, 0.05, 1.16), 0xa29e94, { p: [0, 0.3, 0], cast: false }); // viền gờ sẫm hơn
  for (const [x, z, h] of [[0.4, 0.15, 0.22], [-0.38, 0.2, 0.18], [0.1, -0.28, 0.2]]) {
    mesh(g, G.cone(0.09, h, 5), 0xb9b84a, { p: [x, 0.31 + h / 2, z], cast: false });
    mesh(g, G.cone(0.07, h * 0.8, 5), 0x8fb04a, { p: [x + 0.1, 0.31 + h * 0.4, z + 0.05], cast: false });
  }
  for (const [x, z] of [[0.55, -0.1], [-0.2, 0.32], [0.25, 0.3], [-0.5, -0.25]]) mesh(g, G.box(0.07, 0.015, 0.05), 0xe08a3c, { p: [x, 0.325, z], r: [0, x * 3, 0], cast: false }); // lá khô / vụn gạch

  // Cây: thân xoắn gồm vài đoạn nghiêng lệch nhau, hai cành, tán là cụm khối ico 20 mặt
  const trunk = group(g, { p: [0.05, 0.3, 0], s: [1.3, 1.65, 1.3] });
  mesh(trunk, G.cyl(0.18, 0.26, 0.5, 6), bark, { p: [0, 0.25, 0] });
  mesh(trunk, G.cyl(0.14, 0.18, 0.7, 6), bark, { p: [0.05, 0.8, 0.02], r: [0.08, 0, -0.14] });
  mesh(trunk, G.cyl(0.1, 0.14, 0.7, 6), bark, { p: [-0.03, 1.4, 0.0], r: [-0.06, 0, 0.18] });
  mesh(trunk, G.cyl(0.06, 0.1, 0.6, 6), bark, { p: [0.08, 1.9, 0.04], r: [0.1, 0, -0.2] });
  for (let i = 0; i < 3; i++) mesh(trunk, G.box(0.14, 0.1, 0.34), bark, { p: [Math.cos(i * 2.1 + 0.4) * 0.26, 0.04, Math.sin(i * 2.1 + 0.4) * 0.26], r: [0, -(i * 2.1 + 0.4) + Math.PI / 2, 0], cast: false }); // rễ nổi
  mesh(trunk, G.cyl(0.04, 0.07, 0.8, 5), bark, { p: [-0.42, 1.65, 0.06], r: [0, 0, 1.0] }); // cành trái
  mesh(trunk, G.cyl(0.04, 0.07, 0.7, 5), bark, { p: [0.44, 1.55, -0.05], r: [0, 0, -1.05] }); // cành phải
  const crown = group(trunk, { p: [0, 2.15, 0] });
  const blobs: [number, number, number, number][] = [
    [0, 0.45, 0, 0.78],
    [-0.75, 0.0, 0.1, 0.55],
    [0.78, -0.1, -0.05, 0.58],
    [0.1, 0.1, 0.6, 0.5],
    [-0.2, 0.15, -0.55, 0.52],
    [0.25, 0.95, 0.05, 0.48],
  ];
  blobs.forEach(([x, y, z, r], i) => mesh(crown, G.ico(r, 0), leafs[i % leafs.length], { p: [x, y, z], r: [i * 0.7, i * 1.3, 0] }));
  crown.userData.sway = 1.7;

  // Thùng rác xanh có bánh xe, nắp mở dựa ra sau; túi rác đen + vài thứ lòi ra
  const bin = group(g, { p: [-1.45, 0, 0.05], r: [0, 0.25, 0] });
  mesh(bin, G.box(0.56, 0.9, 0.5), 0x3a8a47, { p: [0, 0.55, 0] });
  mesh(bin, G.box(0.6, 0.06, 0.54), 0x2f7440, { p: [0, 1.0, 0] }); // viền miệng
  mesh(bin, G.box(0.5, 0.2, 0.02), 0x2a6b38, { p: [0, 0.78, 0.26], cast: false }); // ô tay cầm
  mesh(bin, G.box(0.18, 0.2, 0.01), 0xf1f1ea, { p: [0, 0.55, 0.255], cast: false }); // ký hiệu tái chế (khối trắng)
  const lid = group(bin, { p: [0, 1.02, -0.26], r: [-1.7, 0, 0] });
  mesh(lid, G.box(0.6, 0.05, 0.54), 0x3a8a47, { p: [0, 0, 0.27] });
  for (const sx of [-1, 1]) mesh(bin, G.cyl(0.09, 0.09, 0.06, 8), 0x2b2b2b, { p: [sx * 0.26, 0.09, -0.2], r: [0, 0, Math.PI / 2] }); // bánh sau
  mesh(bin, G.box(0.46, 0.12, 0.4), 0x2b2b2b, { p: [0, 0.07, 0.02], cast: false });
  mesh(bin, G.ico(0.18, 0), 0xe8b84a, { p: [0.08, 1.06, 0.02], s: [1, 0.7, 1] }); // rác lòi ra miệng thùng
  mesh(bin, G.box(0.16, 0.1, 0.12), 0xd86a4a, { p: [-0.12, 1.07, 0.1], r: [0.2, 0.5, 0.3] });
  mesh(g, G.ico(0.28, 0), 0x25262a, { p: [-1.95, 0.22, 0.45], s: [1, 0.85, 0.9] }); // túi rác đen
  mesh(g, G.ico(0.2, 0), 0x303136, { p: [-1.7, 0.16, 0.65], s: [1, 0.8, 0.9] });

  // Trụ nước cứu hoả đỏ sẫm bên phải bồn cây: chân loe, thân trụ, hai họng bên có nắp xích, họng trước lớn, mũ vòm + nút vặn
  const hy = group(g, { p: [1.65, 0, 0.35], r: [0, -0.15, 0], s: 0.7 });
  const RED = 0xb23a2e;
  const DARK = 0x7a2a22;
  mesh(hy, G.cyl(0.3, 0.34, 0.1, 8), DARK, { p: [0, 0.05, 0] });
  mesh(hy, G.cyl(0.22, 0.26, 0.7, 8), RED, { p: [0, 0.45, 0] });
  mesh(hy, G.cyl(0.27, 0.27, 0.07, 8), DARK, { p: [0, 0.82, 0] }); // gờ cổ
  mesh(hy, G.cyl(0.2, 0.22, 0.28, 8), RED, { p: [0, 1.0, 0] });
  mesh(hy, G.ico(0.22, 0), DARK, { p: [0, 1.2, 0], s: [1, 0.75, 1] }); // mũ vòm
  mesh(hy, G.cyl(0.06, 0.06, 0.1, 6), 0xd5c8a8, { p: [0, 1.36, 0] }); // nút vặn
  for (const sx of [-1, 1]) {
    mesh(hy, G.cyl(0.11, 0.11, 0.2, 8), RED, { p: [sx * 0.28, 0.9, 0], r: [0, 0, Math.PI / 2] }); // họng bên
    mesh(hy, G.cyl(0.13, 0.13, 0.05, 8), 0xd5c8a8, { p: [sx * 0.4, 0.9, 0], r: [0, 0, Math.PI / 2] }); // nắp họng
  }
  mesh(hy, G.cyl(0.14, 0.14, 0.2, 8), RED, { p: [0, 0.72, 0.26], r: [Math.PI / 2, 0, 0] }); // họng trước lớn
  mesh(hy, G.cyl(0.17, 0.17, 0.05, 8), 0xd5c8a8, { p: [0, 0.72, 0.38], r: [Math.PI / 2, 0, 0] });
  mesh(hy, G.torus(0.2, 0.012, 4, 10), 0x555a60, { p: [-0.28, 0.72, 0.2], r: [0.3, 0, 0], cast: false }); // xích nắp họng

  // Mảng đất bẩn / vệt nhựa đường sẫm trước bồn cây
  mesh(g, G.box(1.8, 0.012, 0.5), 0x6e6a64, { p: [-0.2, 0.01, 0.95], cast: false });
  return g;
}
