import * as THREE from 'three';
import type { HairStyle, PersonBuild } from '../../data';
import { G, group, mesh, toonRim } from './toon';
import { mergeParts } from './merge';
import { Parts, lathe, slab, xf } from './softshape';
import { wobble } from '../ease';

/**
 * NGƯỜI kiểu chibi: đầu to, mắt to có đốm sáng, má hồng, tay chân tách rời quay quanh khớp.
 * Dáng người (`Shape`): trẻ em / thiếu niên / người lớn / người già, cao thấp, mập gầy, kiểu tóc.
 * Khớp nằm trong `userData.rig` (xem `Rig`); gọi `animatePerson` mỗi khung hình để người "sống".
 * Mọi model nhìn về +z, chân ở y = 0.
 */

export interface Look {
  shirt: number;
  hair: number;
  skin: number;
}

/** Ngoại hình khách; chỉ số khớp với Party.looks (LOOK_COUNT bên sim). */
export const LOOKS: Look[] = [
  { shirt: 0xe2574c, hair: 0x3a2a1e, skin: 0xffd9b8 },
  { shirt: 0x4a9bd8, hair: 0x1f1a17, skin: 0xf2c49b },
  { shirt: 0x5fae57, hair: 0x6b3f22, skin: 0xffd9b8 },
  { shirt: 0xf2b23e, hair: 0x1f1a17, skin: 0xe8b88a },
  { shirt: 0x9a6bd1, hair: 0xc98b4f, skin: 0xffe1c7 },
  { shirt: 0xf08fb0, hair: 0x3a2a1e, skin: 0xf2c49b },
  { shirt: 0x3fb6a8, hair: 0xd9d9d9, skin: 0xffd9b8 },
  { shirt: 0xf47b3c, hair: 0x54381f, skin: 0xe8b88a },
];

/** Dáng người. Bỏ trống = người lớn, cân đối, tóc ngắn. */
export interface Shape {
  build?: PersonBuild;
  /** Bề ngang thân (0.85 gầy … 1.3 mập). */
  width?: number;
  /** Cao thấp so với chuẩn của dáng (0.92 … 1.08). */
  height?: number;
  hair?: HairStyle;
  /** Màu dây buộc tóc / nơ. */
  accent?: number;
}

/** Tỉ lệ theo dáng: cả người, chân, đầu, thân. Trẻ em thấp, chân ngắn, đầu to. */
const BUILDS: Record<PersonBuild, { scale: number; leg: number; head: number; torso: number }> = {
  kid: { scale: 0.7, leg: 0.78, head: 1.15, torso: 0.88 },
  teen: { scale: 0.88, leg: 0.96, head: 1.04, torso: 0.95 },
  adult: { scale: 1, leg: 1, head: 1, torso: 1 },
  elder: { scale: 0.95, leg: 0.94, head: 1, torso: 1 },
};

/** Các khớp của người để khu vực cử động. */
export interface Rig {
  /** Gốc bên trong (nhún khi bước, lắc hông) - vị trí / hướng của cả người vẫn là group ngoài. */
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  eyes: THREE.Object3D[];
  /** Bóng mờ dưới chân. */
  shadow: THREE.Object3D;
  /** Lệch pha riêng từng người để không ai chớp mắt/thở cùng lúc. */
  seed: number;
  /** Ngồi: nâng gốc lên bao nhiêu (toạ độ trong người) để hông chạm mặt ghế như người lớn. */
  sitLift: number;
  /** Nhịp bước (trẻ em bước nhanh hơn). */
  stepRate: number;
}

/**
 * Hình bộ phận theo phong cách "đồ chơi đúc" (art bible §3.6): khối tiện có eo, vai, gấu áo loe, ống quần thuôn,
 * giày đế dày; sáng tối vẽ sẵn (tối dần xuống dưới). Dựng một lần, mọi người dùng chung.
 */
function shadedPart(profile: [number, number][], top: number, floor: number, shift: number, seg = 16): THREE.BufferGeometry {
  const geo = new Parts().add(lathe(profile, seg)).build({ top, floor, under: 0.72, up: 1.04 });
  geo.translate(0, shift, 0);
  return geo;
}
let partGeos: { torso: THREE.BufferGeometry; leg: THREE.BufferGeometry; arm: THREE.BufferGeometry; shoe: THREE.BufferGeometry } | null = null;
function bodyParts() {
  return (partGeos ??= {
    // Thân áo: gấu áo hơi loe, eo thon nhẹ, ngực đầy, vai tròn (cao 0.635, đáy ở −0.07 so với hông như viên thuốc cũ)
    torso: shadedPart([[0, 0], [0.15, 0.004], [0.2, 0.028], [0.218, 0.07], [0.206, 0.14], [0.196, 0.27], [0.202, 0.4], [0.19, 0.5], [0.15, 0.58], [0.08, 0.624], [0, 0.635]], 0.635, 0.8, -0.07, 18),
    // Ống quần: to ở đùi, thuôn về cổ chân
    leg: shadedPart([[0, 0], [0.068, 0.002], [0.074, 0.03], [0.082, 0.15], [0.094, 0.25], [0.086, 0.29], [0, 0.3]], 0.3, 0.74, -0.28),
    // Tay áo: vai tròn to, thuôn về cổ tay
    arm: shadedPart([[0, 0], [0.05, 0.004], [0.057, 0.04], [0.064, 0.16], [0.071, 0.21], [0.07, 0.245], [0.056, 0.27], [0.03, 0.283], [0, 0.287]], 0.287, 0.84, -0.256, 12),
    // Giày đế dày bo tròn, mũi giày nhô ra trước
    shoe: (() => {
      const g = new Parts().add(slab(0.15, 0.25, 0.085, 0.07, 0.028)).build({ top: 0.085, floor: 0.6, under: 0.6 });
      g.translate(0, 0, 0.035);
      return g;
    })(),
  });
}

const HIP_Y = 0.3;
const SHOULDER_Y = 0.72;
const NECK_Y = 0.8;
let personSeed = 0;

export function makePerson(look: Look, hat: 'none' | 'chef' | 'straw' = 'none', shape: Shape = {}): THREE.Group {
  const build = BUILDS[shape.build ?? 'adult'];
  const w = shape.width ?? 1;
  const scale = build.scale * (shape.height ?? 1);
  const hipY = HIP_Y * build.leg;

  // Tỉ lệ dáng đặt ở gốc bên trong: nơi gọi vẫn được g.scale.setScalar(...) (người bán to hơn cho dễ nhìn) mà không mất dáng
  const g = group(null);
  const root = group(g, { s: scale });
  const pants = 0x4a4a6a;
  const legs: THREE.Group[] = [];
  const arms: THREE.Group[] = [];
  const legW = 0.88 + 0.12 * w;
  const parts = bodyParts();
  for (const side of [-1, 1]) {
    const leg = group(root, { p: [side * 0.1 * (0.8 + 0.2 * w), hipY, 0], s: [1, build.leg, 1] });
    mesh(leg, parts.leg, pants, { s: [legW, 1, legW] }); // children[0] = ống quần (people.ts tô lại màu)
    mesh(leg, parts.shoe, 0x5a3b2a, { p: [0, -0.3, 0], s: [1, 1 / build.leg, 1] }); // giày, đáy chạm đất
    legs.push(leg);
  }
  const body = group(root, { p: [0, hipY, 0] });
  const t = build.torso;
  mesh(body, parts.torso, look.shirt, { s: [w, t, w * 0.94] });
  if (w > 1.12) mesh(body, G.sphere(0.17, 14, 10), look.shirt, { p: [0, 0.17 * t, 0.1 * w], s: [w * 0.95, 0.9, 0.8] }); // bụng
  if (hat === 'chef') mesh(body, G.cone(0.1, 0.12, 3), 0xe2574c, { p: [0, 0.45 * t, 0.17 * w], r: [Math.PI / 2 + 0.3, 0, Math.PI] }); // khăn quàng đỏ
  const shoulder = (SHOULDER_Y - HIP_Y) * t;
  for (const side of [-1, 1]) {
    const arm = group(body, { p: [side * (0.226 + (w - 1) * 0.22), shoulder - 0.01, 0], r: [0, 0, side * 0.18] });
    mesh(arm, parts.arm, look.shirt, { s: [legW, 1, legW] });
    mesh(arm, G.sphere(0.072, 12, 10), look.skin, { p: [0, -0.275, 0.005], s: [1, 1.05, 0.88] }); // bàn tay tròn kiểu găng
    arms.push(arm);
  }

  // Đầu: to (≈ 40% chiều cao) cho ra chất chibi
  const head = group(body, { p: [0, (NECK_Y - HIP_Y) * t, 0], s: build.head });
  mesh(head, G.sphere(0.23), look.skin, { p: [0, 0.2, 0] });
  const eyes: THREE.Object3D[] = [];
  for (const side of [-1, 1]) {
    // Mắt hạt đậu to, hai đốm sáng (to trên, nhỏ dưới) cho ánh mắt long lanh
    const eye = group(head, { p: [side * 0.088, 0.178, 0.198] });
    mesh(eye, G.sphere(0.043, 12, 10), 0x2a1f1a, { s: [0.85, 1.25, 0.55], cast: false });
    mesh(eye, G.sphere(0.016, 8, 6), 0xffffff, { p: [side * -0.011, 0.02, 0.021], cast: false });
    mesh(eye, G.sphere(0.0075, 6, 5), 0xffffff, { p: [side * 0.012, -0.022, 0.021], cast: false });
    eyes.push(eye);
    // Lông mày: nét ngắn bo tròn, cùng màu tóc sẫm hơn, đuôi hơi rủ xuống cho mặt hiền
    mesh(head, G.capsule(0.01, 0.04), browColor(look.hair), { p: [side * 0.09, 0.249, 0.207], r: [-0.25, 0, Math.PI / 2 + side * 0.12], cast: false });
    mesh(head, G.sphere(0.046, 10, 8), 0xff9d9d, { p: [side * 0.142, 0.103, 0.168], s: [1.25, 0.7, 0.45], cast: false }); // má hồng
  }
  mesh(head, G.torus(0.028, 0.008, 4, 10, Math.PI), 0x8a3a2a, { p: [0, 0.1, 0.215], r: [0, 0, Math.PI], cast: false }); // miệng cười

  if (hat === 'chef') {
    mesh(head, G.cyl(0.17, 0.16, 0.2), 0xffffff, { p: [0, 0.44, 0] });
    mesh(head, G.sphere(0.21), 0xffffff, { p: [0, 0.6, 0], s: [1, 0.65, 1] });
    hairBack(head, look.hair); // tóc gáy lộ dưới mũ
  } else {
    addHair(head, hat === 'straw' ? 'short' : (shape.hair ?? 'short'), look.hair, shape.accent ?? 0xe2574c);
    if (hat === 'straw') {
      mesh(head, G.cyl(0.38, 0.4, 0.03), 0xe9c46a, { p: [0, 0.39, 0] });
      mesh(head, G.cyl(0.18, 0.21, 0.15), 0xe9c46a, { p: [0, 0.47, 0] });
      mesh(head, G.cyl(0.215, 0.215, 0.04), 0xc94a3f, { p: [0, 0.42, 0] });
    }
  }

  // Khăn quàng cổ (chỉ hiện mùa đông - xem `wardrobe`), mỗi người một màu
  const scarfColor = SCARVES[personSeed % SCARVES.length];
  const scarf = group(body, { p: [0, (NECK_Y - HIP_Y) * t - 0.02, 0], s: [w, 1, w] });
  mesh(scarf, G.torus(0.165, 0.062, 6, 16), scarfColor, { r: [Math.PI / 2, 0, 0] });
  mesh(scarf, G.box(0.1, 0.22, 0.05), scarfColor, { p: [0.08, -0.13, 0.17], r: [0.25, 0, 0.18] }); // đuôi khăn thả trước ngực
  scarf.visible = false;
  g.userData.scarf = scarf;

  // Bóng mờ dưới chân: người đứng "chạm đất" kể cả trong nhà, chỗ bóng nắng không tới
  const shadow = new THREE.Mesh(SHADOW_GEO, shadowMat());
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  shadow.scale.set(0.95 * w * scale, 0.8 * w * scale, 1);
  shadow.renderOrder = -1;
  g.add(shadow);

  if (shape.build === 'elder') g.userData.hunch = 0.16;
  g.userData.rig = {
    root, body, head, armL: arms[0], armR: arms[1], legL: legs[0], legR: legs[1], eyes, shadow,
    seed: (personSeed++ * 1.618) % 10,
    sitLift: HIP_Y - hipY * scale,
    stepRate: 11 / Math.sqrt(build.leg * build.scale),
  } satisfies Rig;
  rimify(g);
  return g;
}

/** Màu lông mày: tóc đen / nâu thì sẫm hơn chút, tóc bạc thì xám vừa (không trắng loá trên mặt). */
function browColor(hair: number): number {
  const c = new THREE.Color(hair);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.min(hsl.l * 0.8, 0.55));
  return c.getHex();
}

const SCARVES = [0xd9473f, 0x3f7fd9, 0xe8a33a, 0x4fa86a, 0x9a5fc4, 0xe8739a];

// ---------- Bóng dưới chân + viền sáng ----------

const SHADOW_GEO = new THREE.CircleGeometry(0.34, 24);
let shadowMaterial: THREE.MeshBasicMaterial | null = null;
/** Vật liệu bóng: vòng tròn mờ dần ra mép (texture vẽ bằng canvas, tạo một lần). */
function shadowMat(): THREE.MeshBasicMaterial {
  if (shadowMaterial) return shadowMaterial;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d')!;
  const grad = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(0,0,0,0.55)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.32)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = grad;
  x.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  shadowMaterial = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.7 });
  return shadowMaterial;
}

/**
 * Đổi vật liệu của người sang bản có viền sáng mềm (rim light): mép người hắt sáng nhẹ, tách khỏi nền.
 * Bỏ qua chi tiết nhỏ trên mặt (mắt, má, miệng - mesh không đổ bóng) và vật liệu trong suốt.
 * Gọi lại sau khi gắn thêm đồ (khách quen, tạp dề) cũng được.
 */
export function rimify(obj: THREE.Object3D): void {
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.castShadow) return;
    const mat = m.material as THREE.MeshToonMaterial;
    if (!mat?.isMeshToonMaterial || mat.transparent) return;
    const shaded = !!m.geometry.attributes.color;
    if (mat.userData.rim && mat.vertexColors === shaded) return;
    m.material = toonRim(mat.color.getHex(), shaded);
  });
}

// ---------- Tóc ----------

type V3 = [number, number, number];

/**
 * Bộ dựng tóc kiểu "đồ chơi đúc" (art bible §3.6): mọi mảng tóc của một kiểu gộp thành MỘT khối, sáng tối vẽ sẵn
 * (chỏm sáng, gáy / đuôi tóc tối dần), mái chia thành vài lọn to thay cho một mảng dẹt. Toạ độ trong đầu
 * (đầu bán kính 0.23, tâm y 0.2). Dựng một lần mỗi kiểu, mọi người dùng chung; màu lấy từ vật liệu.
 */
class HairKit {
  readonly P = new Parts();
  sph(r: number, p: V3, s: number | V3 = 1, rot: V3 = [0, 0, 0]): this {
    this.P.add(new THREE.SphereGeometry(r, 16, 12), xf(p, rot, s));
    return this;
  }
  cap(r: number, len: number, p: V3, rot: V3 = [0, 0, 0], s: number | V3 = 1): this {
    this.P.add(new THREE.CapsuleGeometry(r, len, 4, 10), xf(p, rot, s));
    return this;
  }
  cone(r: number, h: number, p: V3, rot: V3 = [0, 0, 0]): this {
    this.P.add(new THREE.ConeGeometry(r, h, 8), xf(p, rot));
    return this;
  }
  /** Gáy ôm sau đầu (để tóc không trông như cái mũ chụp). */
  back(): this {
    return this.sph(0.22, [0, 0.15, -0.09], [1.06, 0.9, 0.85]);
  }
  /** Chỏm tóc + gáy + tóc mai hai bên. */
  capTop(puff = 1): this {
    this.sph(0.245, [0, 0.26, -0.04], [1.02 * puff, 0.86 * puff, 1.02 * puff]).back();
    for (const side of [-1, 1]) this.cap(0.03, 0.07, [side * 0.212, 0.17, 0.07], [0, 0, side * -0.08]); // tóc mai
    return this;
  }
  /**
   * Mái: `n` lọn tròn to rủ xuống trán, chừa trán (mắt + lông mày không bị che). `shift` lệch cả mái sang một bên,
   * `sweep` nghiêng các lọn như vuốt sang một phía.
   */
  bangs(n: number, spread: number, y = 0.37, shift = 0, sweep = 0, size = 1): this {
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * spread + shift;
      // Lọn dài, dẹt, nghiêng ôm theo trán; các lọn chồng lên nhau nên đọc ra một mái có rãnh chứ không thành cuộn tròn
      this.sph(0.072 * size, [x, y - Math.abs(x) * 0.14, 0.17 - x * x * 1.2], [1.05, 1.5, 0.58], [0.3, 0, -x * 1.6 - sweep]);
    }
    return this;
  }
  build(): THREE.BufferGeometry {
    return this.P.build({ top: 0.48, floor: 0.62, under: 0.7, up: 1.08 });
  }
}

const hairGeos = new Map<string, THREE.BufferGeometry>();

function hairShape(style: HairStyle | 'back'): THREE.BufferGeometry {
  let geo = hairGeos.get(style);
  if (geo) return geo;
  const h = new HairKit();
  switch (style) {
    case 'back':
      h.back();
      break;
    case 'bald':
      // Hói: chỉ còn viền tóc hai bên và sau gáy
      for (const side of [-1, 1]) h.sph(0.09, [side * 0.2, 0.2, -0.06], [0.6, 1, 1.2]);
      h.sph(0.12, [0, 0.18, -0.17], [1.5, 0.8, 0.6]);
      break;
    case 'spiky':
      h.capTop(0.98);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        h.cone(0.075, 0.18, [Math.cos(a) * 0.13, 0.43, Math.sin(a) * 0.13 - 0.03], [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5]);
      }
      h.cone(0.085, 0.15, [0.04, 0.36, 0.17], [1.1, 0, -0.3]); // chỏm trước dựng lên
      break;
    case 'long':
      h.capTop(1.02);
      h.cap(0.17, 0.2, [0, 0.02, -0.13], [0, 0, 0], [1.25, 1, 0.6]); // tóc dài sau lưng
      for (const side of [-1, 1]) h.cap(0.058, 0.2, [side * 0.2, 0.08, 0.06], [0, 0, side * 0.08]); // lọn ôm mặt
      h.bangs(4, 0.085, 0.355, -0.02, 0.15);
      break;
    case 'bob':
      h.capTop(1.04);
      for (const side of [-1, 1]) h.sph(0.13, [side * 0.17, 0.13, -0.02], [0.75, 1.05, 1.1]); // hai bên tới cằm
      h.bangs(5, 0.062, 0.365, 0, 0, 0.92); // mái bằng chia lọn đều
      break;
    case 'curly':
      h.capTop(1.0);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const ring = i % 2 ? 0.17 : 0.12;
        h.sph(0.078, [Math.cos(a) * ring, 0.4 + (i % 3) * 0.02, Math.sin(a) * ring - 0.03]);
      }
      h.sph(0.09, [0, 0.47, -0.02]);
      for (let i = 0; i < 4; i++) h.sph(0.06, [-0.12 + i * 0.08, 0.34, 0.16 - Math.abs(i - 1.5) * 0.02]); // lọn xoăn trước trán
      break;
    case 'side':
      h.capTop(1.0);
      h.bangs(3, 0.08, 0.37, 0.06, 0.45, 1.05); // mái rẽ ngôi vuốt sang một bên
      h.sph(0.08, [0.19, 0.28, 0.12], [0.8, 1.1, 0.8]);
      break;
    case 'pony':
      h.capTop(1.0);
      h.bangs(3, 0.085, 0.36, 0.02, 0.1);
      h.cap(0.072, 0.22, [0, 0.14, -0.31], [0.35, 0, 0]); // đuôi ngựa
      break;
    case 'twin':
      h.capTop(1.0);
      h.bangs(3, 0.085, 0.36);
      for (const side of [-1, 1]) h.cap(0.062, 0.16, [side * 0.27, 0.15, -0.06], [0, 0, side * 0.35]);
      break;
    case 'bun':
      h.capTop(1.0);
      h.bangs(2, 0.1, 0.37, -0.05, -0.2);
      h.sph(0.115, [0, 0.48, -0.1]); // búi
      break;
    case 'buzz':
      // Đầu đinh: tóc ôm sát, không mái
      h.sph(0.243, [0, 0.24, -0.04], [1.0, 0.82, 1.0]).back();
      break;
    case 'undercut':
      // Hai bên cạo ngắn, trên đỉnh dày vuốt ngược ra sau
      h.sph(0.24, [0, 0.23, -0.05], [0.98, 0.78, 0.98]).back();
      h.sph(0.17, [0, 0.4, 0.0], [1.0, 0.62, 1.35], [-0.25, 0, 0]);
      h.sph(0.1, [0, 0.39, 0.15], [1.4, 0.7, 0.9], [0.5, 0, 0]); // chỏm mái vuốt lên
      break;
    case 'braid':
      // Tóc dài tết lệch một bên, vắt qua vai trước
      h.capTop(1.02);
      h.bangs(3, 0.085, 0.36, -0.03, 0.15);
      for (let i = 0; i < 5; i++) h.sph(0.064 - i * 0.004, [0.19 + i * 0.006, 0.08 - i * 0.085, 0.04 + i * 0.03]);
      break;
    case 'wavy':
      // Tóc dài uốn sóng: nhiều lọn tròn rủ xuống vai
      h.capTop(1.04);
      h.bangs(3, 0.09, 0.36, 0.04, 0.3);
      for (let i = 0; i < 7; i++) {
        const a = -1.2 + (i / 6) * 2.4;
        h.sph(0.088, [Math.sin(a) * 0.2, 0.0 - Math.abs(Math.sin(a * 2)) * 0.05 - (i % 2) * 0.05, -0.12 + Math.cos(a) * -0.06]);
      }
      for (const side of [-1, 1]) h.cap(0.062, 0.16, [side * 0.21, 0.07, 0.05], [0, 0, side * 0.1]);
      break;
    default: // short
      h.capTop(1.0);
      h.bangs(3, 0.09, 0.36, 0.03, 0.2);
  }
  geo = h.build();
  hairGeos.set(style, geo);
  return geo;
}

/** Tóc gáy lộ dưới mũ (mũ đầu bếp). */
function hairBack(head: THREE.Group, c: number): void {
  mesh(head, hairShape('back'), c);
}

/** Dựng kiểu tóc lên đầu (đầu bán kính 0.23, tâm y 0.2): một khối tóc + dây buộc / nơ màu `accent`. */
export function addHair(head: THREE.Group, style: HairStyle, c: number, accent: number): void {
  mesh(head, hairShape(style), c);
  switch (style) {
    case 'pony':
      mesh(head, G.sphere(0.06, 10, 8), accent, { p: [0, 0.3, -0.26] }); // dây buộc
      break;
    case 'twin':
      for (const side of [-1, 1]) mesh(head, G.sphere(0.052, 10, 8), accent, { p: [side * 0.22, 0.28, -0.05] });
      break;
    case 'braid':
      mesh(head, G.sphere(0.036, 8, 6), accent, { p: [0.22, -0.34, 0.18] }); // dây buộc đuôi tết
      break;
  }
}

// ---------- Dáng người ngẫu nhiên (tất định theo seed) ----------

const GREY = [0xd9d9d9, 0xeeeeee, 0xbfbfbf];
const ACCENTS = [0xe2574c, 0xf2b23e, 0x3f7fd9, 0xe8739a, 0x5fae57];
function hash(n: number): number {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

/**
 * Dáng cho khách vãng lai / người đi chợ: seed cố định cho cùng một người (vd id nhóm × 10 + vị trí).
 * `member` = vị trí trong nhóm: người dẫn đầu (0) không phải trẻ em, người thứ 3 trở đi hay là trẻ em (đi cùng gia đình).
 * Trả về cả màu tóc (người già tóc bạc).
 */
export function randomShape(seed: number, member = 0, look?: Look): { shape: Shape; look?: Look } {
  const r = (k: number) => hash(seed * 31 + k);
  const kidChance = member === 0 ? 0 : member >= 2 ? 0.4 : 0.15;
  const b = r(1);
  const build: PersonBuild = b < kidChance ? 'kid' : b < kidChance + 0.12 ? 'teen' : b > 0.88 ? 'elder' : 'adult';
  const width = build === 'kid' ? 0.92 + r(2) * 0.18 : 0.85 + r(2) * 0.45;
  const height = 0.93 + r(3) * 0.15;
  const pool: HairStyle[] =
    build === 'kid' ? ['short', 'spiky', 'twin', 'pony', 'bob', 'curly']
    : build === 'elder' ? ['bald', 'short', 'bun', 'side', 'curly']
    : ['short', 'spiky', 'long', 'bob', 'pony', 'bun', 'side', 'curly'];
  const hair = pool[Math.floor(r(4) * pool.length)];
  const accent = ACCENTS[Math.floor(r(5) * ACCENTS.length)];
  const greyLook = build === 'elder' && look ? { ...look, hair: GREY[Math.floor(r(6) * GREY.length)] } : look;
  return { shape: { build, width, height, hair, accent }, look: greyLook };
}

/** Như `randomShape` nhưng luôn là người lớn (người bán hàng, nhân viên). */
export function adultShape(seed: number, hairs: HairStyle[] = ['short', 'side', 'bob', 'pony', 'bun', 'spiky']): Shape {
  const r = (k: number) => hash(seed * 17 + k);
  return { width: 0.88 + r(1) * 0.38, height: 0.95 + r(2) * 0.1, hair: hairs[Math.floor(r(3) * hairs.length)], accent: ACCENTS[Math.floor(r(4) * ACCENTS.length)] };
}

/** Bác nông dân: người lớn, hơi đậm người, thấp đậm. */
export const FARMER_SHAPE: Shape = { width: 1.18, height: 0.97 };

// ---------- Đồ mặc theo mùa ----------

/** Đồ mặc theo mùa / thời tiết cho mọi người trong cảnh: Stage đặt mỗi khung hình, animatePerson đọc. */
export const wardrobe = { winter: false, rain: false };

/**
 * Gắn cây dù (ẩn sẵn) vào tay phải - chỉ người đứng ngoài trời (chợ) mới gắn. Trời mưa (`wardrobe.rain`) thì
 * animatePerson giơ tay cầm dù lên che đầu.
 */
export function addUmbrella(person: THREE.Object3D, color: number): void {
  const rig = person.userData.rig as Rig | undefined;
  if (!rig) return;
  // Tay giơ ra trước UMBRELLA_ARM rad nên xoay ngược lại để cán dù đứng thẳng
  const u = group(rig.armR, { p: [0, -0.27, 0], r: [-UMBRELLA_ARM, 0, 0] });
  mesh(u, G.cyl(0.018, 0.018, 1.15, 6), 0x5a3b2a, { p: [0, 0.55, 0] });
  mesh(u, G.cone(0.62, 0.3, 12), color, { p: [0, 1.25, 0] });
  mesh(u, G.sphere(0.035, 6, 5), color, { p: [0, 1.42, 0] });
  u.visible = false;
  person.userData.umbrella = u;
}
const UMBRELLA_ARM = -1.0;
export const UMBRELLA_COLORS = [0xe2574c, 0x3f7fd9, 0xf2b23e, 0x5fae57, 0x9a6bd1, 0xe8739a, 0x3fb6a8];

// ---------- Cử động ----------

/** Tư thế cho animatePerson. Các giá trị số là cường độ 0..1. */
export interface Pose {
  /** Đang đi bộ. */
  walk?: number;
  /** Đang ngồi ghế. */
  sit?: boolean;
  /** Cầm lái (xe máy, máy cày): hai tay vươn tới trước nắm tay lái, người hơi chồm tới. Dùng kèm sit. */
  ride?: boolean;
  /** Chặt / thái thịt: tay phải cầm dao giơ lên bổ xuống thớt theo nhịp, tay trái giữ miếng thịt, cúi nhìn thớt (0..1). */
  chop?: number;
  /** Đang nấu (đảo chảo). */
  cook?: number;
  /** Đang ăn (đưa tay lên miệng). */
  eat?: boolean;
  /** Vẫy tay chào. */
  wave?: number;
  /** Hai tay bưng đồ trước ngực (bồi bàn). */
  carry?: boolean;
  /** Vung cuốc: hai tay giơ lên rồi bổ xuống, người gập theo nhịp (0..1). */
  dig?: number;
  /** Tưới: tay phải đưa ra trước, nghiêng bình qua lại (0..1). */
  pour?: number;
  /** Lau nhà: hai tay cầm cán đưa ra trước, đẩy qua đẩy lại, người hơi cúi (0..1). */
  mop?: number;
  /** Cúi xuống đất: gieo hạt / nhổ thu hoạch / cho con vật ăn (0..1). */
  reach?: number;
}

type PoseKey = 'walk' | 'sit' | 'cook' | 'eat' | 'wave' | 'carry' | 'dig' | 'pour' | 'mop' | 'reach' | 'ride' | 'chop';
const POSE_KEYS: PoseKey[] = ['walk', 'sit', 'cook', 'eat', 'wave', 'carry', 'dig', 'pour', 'mop', 'reach', 'ride', 'chop'];

/**
 * Làm mượt tư thế: mỗi người giữ cường độ hiện tại của từng tư thế và trượt dần về tư thế mới
 * (đang đi dừng lại, ngồi xuống, đứng dậy... không còn giật cục).
 */
function smoothPose(g: THREE.Object3D, t: number, pose: Pose): Record<PoseKey, number> {
  const ud = g.userData;
  const s = (ud.poseS ??= {}) as Record<PoseKey, number>;
  const last = ud.poseT as number | undefined;
  const dt = last == null ? 1 : Math.min(0.25, Math.max(0, t - last));
  ud.poseT = t;
  const k = last == null ? 1 : 1 - Math.exp(-dt * 9);
  for (const key of POSE_KEYS) {
    const v = pose[key];
    const target = typeof v === 'boolean' ? (v ? 1 : 0) : (v ?? 0);
    // Ngồi xuống / đứng dậy nhanh hơn chút để khỏi trôi qua ghế
    const kk = key === 'sit' && last != null ? 1 - Math.exp(-dt * 14) : k;
    s[key] = s[key] == null ? target : s[key] + (target - s[key]) * kk;
  }
  return s;
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** Tốc độ đi chuẩn (m/giây thực) ứng với nhịp bước `Rig.stepRate` - khách đi bộ trong quán (WALK_SPEED ở restaurant.ts). */
const REF_SPEED = 4.2;
/** Tốc độ quay người (1/giây, quay theo hàm mũ): 16 ≈ quay xong ~0.2 giây, góc lớn vẫn gọn gàng. */
const TURN_RATE = 16;

/** Góc chênh ngắn nhất a − b, trong (−π, π]. */
function angleDiff(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Trạng thái chuyển động riêng từng người (giữ trong userData, chỉ là hình): hướng mặt đang hiện, vận tốc đo được,
 * pha bước cộng dồn, mốc bắt đầu / dừng đi và ngồi xuống / đứng dậy để nảy.
 */
interface Motion {
  t: number;
  yaw: number;
  x: number;
  z: number;
  speed: number;
  phase: number;
  walking: boolean;
  sitting: boolean;
  walkAt: number;
  stopAt: number;
  sitAt: number;
}

/**
 * Chuyển động "đồ chơi" (art bible §5): quay người mượt + nghiêng vào khúc cua, nhịp bước theo vận tốc thật (đi chậm
 * bước chậm, hết trượt chân), ngả người lấy đà khi bắt đầu đi, nảy nhẹ khi dừng / ngồi xuống / đứng dậy.
 * Các khu vẫn đặt thẳng `g.rotation.y` theo hướng đi; ở đây gốc bên trong xoay bù để phần hình quay đuổi theo từ từ.
 */
function motionOf(g: THREE.Object3D, t: number, pose: Pose): { m: Motion; dt: number; yawOffset: number; turnRate: number; rate: number } {
  const target = g.rotation.y;
  let m = g.userData.motion as Motion | undefined;
  const walkNow = (pose.walk ?? 0) > 0.5;
  const sitNow = !!pose.sit;
  if (!m) {
    m = { t, yaw: target, x: g.position.x, z: g.position.z, speed: 0, phase: 0, walking: walkNow, sitting: sitNow, walkAt: -9, stopAt: -9, sitAt: -9 };
    g.userData.motion = m;
  }
  const dt = Math.min(0.25, Math.max(0, t - m.t));
  m.t = t;
  // Vận tốc đo từ vị trí (làm mượt); nhảy chỗ đột ngột (dịch chuyển, xếp ghế) thì bỏ qua
  const moved = Math.hypot(g.position.x - m.x, g.position.z - m.z);
  m.x = g.position.x;
  m.z = g.position.z;
  if (dt > 0) {
    const v = moved / dt;
    if (v < 25) m.speed += (v - m.speed) * Math.min(1, dt * 8);
  }
  // Quay mượt theo hướng mặt các khu đặt
  const prevYaw = m.yaw;
  m.yaw += angleDiff(target, m.yaw) * (1 - Math.exp(-dt * TURN_RATE));
  const turnRate = dt > 0 ? angleDiff(m.yaw, prevYaw) / dt : 0;
  // Mốc chuyển trạng thái để nảy
  if (walkNow !== m.walking) {
    m.walking = walkNow;
    if (walkNow) m.walkAt = t;
    else m.stopAt = t;
  }
  if (sitNow !== m.sitting) {
    m.sitting = sitNow;
    m.sitAt = t;
  }
  // Nhịp bước theo vận tốc thật; đứng một chỗ mà vẫn "đi" (trang dàn nhân vật, người đi tại chỗ) thì giữ nhịp chuẩn
  const rate = m.speed > 0.2 ? Math.min(1.8, Math.max(0.45, m.speed / REF_SPEED)) : 1;
  return { m, dt, yawOffset: angleDiff(m.yaw, target), turnRate, rate };
}

/** Cử động người theo thời gian t (giây thực): thở, chớp mắt, nhìn quanh, dồn trọng tâm + tư thế. */
export function animatePerson(g: THREE.Object3D, t: number, pose: Pose = {}): void {
  const rig = g.userData.rig as Rig | undefined;
  if (!rig) return;
  // Tối ưu: lần cử động đầu tiên (người đã dựng xong cả trang phục, phụ kiện) thì gộp mesh cùng vật liệu trên từng bộ phận
  if (!g.userData.partsMerged) {
    g.userData.partsMerged = true;
    mergeParts([rig.body, rig.head, rig.armL, rig.armR, rig.legL, rig.legR]);
  }
  const scarf = g.userData.scarf as THREE.Object3D | undefined;
  if (scarf) scarf.visible = wardrobe.winter;
  const umbrella = g.userData.umbrella as THREE.Object3D | undefined;
  const holding = !!umbrella && wardrobe.rain;
  if (umbrella) umbrella.visible = holding;
  const p = smoothPose(g, t, pose);
  const mo = motionOf(g, t, pose);
  const k = t + rig.seed;
  const { walk, cook, wave, dig, pour, reach, mop, sit, eat, carry, ride, chop: chopping } = p;
  const chop = Math.sin(t * 9); // nhịp bổ cuốc
  // Pha bước cộng dồn theo nhịp hiện tại (đổi tốc độ không làm chân giật)
  mo.m.phase += mo.dt * rig.stepRate * mo.rate;
  const phase = mo.m.phase + rig.seed;
  const stride = 0.75 + 0.25 * Math.min(1.4, mo.rate); // đi nhanh bước dài hơn, đi dạo bước ngắn

  // Nảy kiểu đồ chơi: bắt đầu đi / dừng lại / ngồi xuống / đứng dậy (co giãn thân tắt dần)
  const bounce = wobble(t - mo.m.stopAt, 0.45, 18) * 0.07 + wobble(t - mo.m.walkAt, 0.3, 20) * 0.04 + wobble(t - mo.m.sitAt, 0.5, 20) * 0.1;
  // Ngả người lấy đà: đầu bước tới trước, rồi về dần khi đã đi đều
  const launch = Math.max(0, 1 - (t - mo.m.walkAt) / 0.35) * (pose.walk ?? 0);

  // Thở + chớp mắt (mỗi ~3.7 giây, vài người thỉnh thoảng chớp đôi)
  const breath = 1 + Math.sin(k * 2.3) * 0.025;
  rig.body.scale.set(1 + bounce * 0.5, breath - bounce, 1 + bounce * 0.5);
  const cycle = (k * 1.3) % 4.8;
  const blink = cycle < 0.13 || (rig.seed > 5 && cycle > 0.25 && cycle < 0.36);
  for (const eye of rig.eyes) eye.scale.y = blink ? 0.12 : 1;

  // Gốc: nhún theo bước chân, lắc hông nhẹ; đứng yên thì dồn trọng tâm qua lại thật chậm; ngồi thì nâng hông lên mặt ghế
  const still = (1 - walk) * (1 - sit);
  rig.root.position.y = Math.abs(Math.sin(phase)) * 0.045 * walk * stride + rig.sitLift * sit;
  // Nghiêng vào khúc cua khi đang đi (quay trái = nghiêng sang trái)
  const bank = Math.max(-0.16, Math.min(0.16, -mo.turnRate * 0.03)) * walk;
  rig.root.rotation.z = Math.sin(phase) * 0.05 * walk + Math.sin(k * 0.5) * 0.025 * still + bank;
  rig.root.rotation.y = Math.sin(phase) * 0.06 * walk + mo.yawOffset;
  rig.shadow.visible = sit < 0.5;

  // Đầu: nhìn quanh chậm rãi (thỉnh thoảng ngoái hẳn sang một bên); khi làm việc thì cúi xuống
  const busy = Math.max(cook, dig, pour, reach, mop);
  const glance = Math.sin(k * 0.45) * 0.3 + Math.max(0, Math.sin(k * 0.17) - 0.8) * 2.2 * Math.sign(Math.sin(k * 0.07));
  rig.head.rotation.y = glance * (1 - walk) * (1 - busy);
  rig.head.rotation.x = Math.max(cook * 0.3, chopping * 0.4, dig * 0.25, pour * 0.35, reach * 0.45, mop * 0.25) + Math.sin(k * 0.7) * 0.04 - Math.abs(Math.sin(phase)) * 0.05 * walk;
  rig.head.rotation.z = Math.sin(k * 0.33) * 0.06 - rig.root.rotation.z * 0.6;

  // Chân: đi thì bước luân phiên, ngồi thì duỗi ra trước (đung đưa nhẹ chân như trẻ con ngồi ghế cao)
  const step = Math.sin(phase) * 0.65 * walk * stride;
  const dangle = Math.sin(k * 2.1) * 0.08 * sit;
  rig.legL.rotation.x = -1.45 * sit + step + dangle;
  rig.legR.rotation.x = -1.45 * sit - step - dangle;

  // Tay: đung đưa khi đứng, vung ngược chân khi đi, các tư thế làm việc trộn theo cường độ
  const idle = Math.sin(k * 1.6) * 0.06;
  let left = -step * 0.8 + idle - cook * 0.9 - sit * 0.35;
  let right = step * 0.8 - idle - cook * (0.9 + Math.sin(t * 14) * 0.35) - sit * 0.35;
  // Hai tay hơi dang ra ngoài (tay trái ở phía −x xoay âm, tay phải ở phía +x xoay dương), đi thì dang thêm chút
  let leftZ = -0.18 - 0.06 * walk;
  let rightZ = 0.18 + 0.06 * walk;
  right = mix(right, -1.9 + Math.max(0, Math.sin(k * 3)) * 0.9, eat); // múc rồi đưa lên miệng
  left = mix(left, -1.25 + Math.sin(phase) * 0.04 * walk, carry);
  right = mix(right, -1.25 - Math.sin(phase) * 0.04 * walk, carry);
  if (dig > 0.001) {
    // Hai tay cùng cầm cán cuốc: giơ cao rồi bổ xuống trước mặt
    const swing = -1.5 - chop * 1.1;
    left = mix(left, swing, dig);
    right = mix(right, swing, dig);
  }
  if (pour > 0.001) {
    left = mix(left, -0.3, pour);
    right = mix(right, -1.35 + Math.sin(t * 5) * 0.15, pour);
  }
  if (reach > 0.001) {
    // Cúi gập, hai tay với xuống đất, nhặt lên đặt xuống luân phiên
    left = mix(left, -0.9 + Math.sin(t * 7) * 0.35, reach);
    right = mix(right, -0.9 - Math.sin(t * 7) * 0.35, reach);
  }
  if (mop > 0.001) {
    // Hai tay nắm cán cây lau nhà trước bụng, đẩy tới kéo lui theo nhịp lau
    const push = Math.sin(t * 7) * 0.25;
    left = mix(left, -0.95 + push, mop);
    right = mix(right, -0.75 + push, mop);
  }
  if (chopping > 0.001) {
    // Nhịp chặt: giơ dao chậm, bổ xuống nhanh (sin bình phương cho cú bổ dứt khoát)
    const lift = Math.max(0, Math.sin(t * 5.5)) ** 2;
    right = mix(right, -0.75 - lift * 1.5, chopping);
    left = mix(left, -0.95, chopping);
    leftZ = mix(leftZ, 0.12, chopping);
  }
  if (ride > 0.001) {
    // Hai tay duỗi tới trước, hơi khép vào trong để bàn tay nằm đúng hai đầu tay lái
    left = mix(left, -1.25, ride);
    right = mix(right, -1.25, ride);
    leftZ = mix(leftZ, -0.04, ride);
    rightZ = mix(rightZ, 0.04, ride);
  }
  if (wave > 0.001) {
    right = mix(right, -2.6, wave);
    rightZ = mix(rightZ, -0.68 + Math.sin(t * 12) * 0.35, wave); // góc vẫy giữ như cũ
  }
  if (holding) {
    // Cầm dù: tay phải giơ cố định trước ngực (không vẫy, không đung đưa)
    right = UMBRELLA_ARM;
    rightZ = -0.18;
  }
  rig.armL.rotation.x = left;
  rig.armR.rotation.x = right;
  rig.armL.rotation.z = leftZ;
  rig.armR.rotation.z = rightZ;
  // Nghiêng người tới trước: đi, nấu, bổ cuốc theo nhịp, cúi xuống đất; người già hơi khom
  rig.body.rotation.x = walk * 0.08 + launch * 0.2 + cook * 0.12 + dig * (0.18 + Math.max(0, -chop) * 0.22) + pour * 0.1 + reach * 0.55 + mop * 0.22 + ride * 0.14 + chopping * 0.15 + ((g.userData.hunch as number | undefined) ?? 0);
  rig.body.rotation.y = -rig.root.rotation.y * 1.4; // vai xoay ngược hông khi bước
}
