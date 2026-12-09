import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mesh, toon, type Place } from './toon';

/**
 * Khối "mềm" cho phong cách đồ chơi bo tròn (art bible §3.6): mọi cạnh vát bo để bắt sáng thành viền sáng tự nhiên,
 * khối dày, ít chi tiết vụn. Các mảnh được nướng sẵn vị trí rồi gộp thành MỘT hình học cho mỗi vật liệu
 * (`Parts.build`) → mỗi món đồ chỉ còn 1–2 draw call.
 */

type V3 = [number, number, number];

/** Ma trận đặt mảnh: dời `p`, xoay `r` (Euler XYZ), co giãn `s`. */
export function xf(p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: number | V3 = 1): THREE.Matrix4 {
  const sc = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
  return new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), sc);
}

/** Hình chữ nhật bo góc (tâm ở gốc). */
export function roundRect(w: number, h: number, r: number, cx = 0, cy = 0, path: THREE.Path = new THREE.Shape()): THREE.Path {
  const rr = Math.max(0.001, Math.min(r, w / 2, h / 2));
  const x0 = cx - w / 2;
  const y0 = cy - h / 2;
  path.moveTo(x0 + rr, y0);
  path.lineTo(x0 + w - rr, y0);
  path.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + rr);
  path.lineTo(x0 + w, y0 + h - rr);
  path.quadraticCurveTo(x0 + w, y0 + h, x0 + w - rr, y0 + h);
  path.lineTo(x0 + rr, y0 + h);
  path.quadraticCurveTo(x0, y0 + h, x0, y0 + h - rr);
  path.lineTo(x0, y0 + rr);
  path.quadraticCurveTo(x0, y0, x0 + rr, y0);
  return path;
}

/** Ép một hình dạng phẳng (mặt x-y) thành tấm dày `t` có mép vát bo `b`, tâm theo z; kích thước ngoài giữ đúng. */
export function plate(shape: THREE.Shape, t: number, b: number, curve = 5): THREE.BufferGeometry {
  const depth = Math.max(0.001, t - b * 2);
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: curve });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

/** Tấm nằm ngang bo góc w × d, dày h, mép vát `b`; đáy ở y = 0. */
export function slab(w: number, d: number, h: number, r: number, b = Math.min(0.02, h / 3)): THREE.BufferGeometry {
  const shape = roundRect(w - b * 2, d - b * 2, r - b) as THREE.Shape;
  const geo = plate(shape, h, b);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, h / 2, 0);
  return geo;
}

/** Khối tiện tròn quanh trục y từ mặt cắt [bán kính, cao] (từ dưới lên; đầu / cuối bán kính 0 để kín). */
export function lathe(profile: [number, number][], seg = 16): THREE.BufferGeometry {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg);
}

/** Thanh tròn thuôn (chân ghế, tay vịn), trục y, đầu trên ở y = 0, dài h đi xuống. */
export function rod(rt: number, rb: number, h: number, seg = 10): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(rt, rb, h, seg);
  geo.translate(0, -h / 2, 0);
  return geo;
}

/**
 * Sáng tối nướng sẵn vào đỉnh hình (vertex color, nhân với màu vật liệu): tối dần từ mặt đất lên tới `top`, mặt úp
 * xuống tối hơn, mặt ngửa lên sáng hơn - như lớp bóng vẽ tay, không tốn đèn hay hậu kỳ.
 */
export interface Shade {
  /** Chiều cao (m) coi là đỉnh vật: từ đây trở lên sáng đủ. */
  top: number;
  /** Độ sáng sát mặt đất (mặc định 0.72). */
  floor?: number;
  /** Hệ số cho mặt úp xuống hẳn (mặc định 0.62). */
  under?: number;
  /** Hệ số cho mặt ngửa lên hẳn (mặc định 1.06). */
  up?: number;
}

/** Gom mảnh (mỗi mảnh nướng sẵn ma trận) rồi gộp thành một hình học. */
export class Parts {
  private list: THREE.BufferGeometry[] = [];
  private tones: number[] = [];
  private k = 1;

  /** Độ sáng riêng cho các mảnh thêm sau (1 = như màu gốc; 1.1 = sáng hơn một nấc). */
  tone(k: number): this {
    this.k = k;
    return this;
  }

  /** Thêm `geo` (hình vừa tạo, sẽ bị huỷ - đừng truyền hình dùng chung) sau khi áp lần lượt các ma trận (ma trận đầu áp trước). */
  add(geo: THREE.BufferGeometry, ...ms: THREE.Matrix4[]): this {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    g.clearGroups();
    for (const m of ms) g.applyMatrix4(m);
    this.list.push(g);
    this.tones.push(this.k);
    geo.dispose();
    return this;
  }

  /** Gộp; có `shade` thì nướng sáng tối vào thuộc tính `color` (dùng với `shadedMesh`). */
  build(shade?: Shade): THREE.BufferGeometry {
    if (shade) {
      const lo = shade.floor ?? 0.72;
      const under = shade.under ?? 0.62;
      const up = shade.up ?? 1.06;
      this.list.forEach((g, i) => {
        const pos = g.attributes.position;
        const nor = g.attributes.normal;
        const col = new Float32Array(pos.count * 3);
        for (let v = 0; v < pos.count; v++) {
          const h = THREE.MathUtils.clamp(pos.getY(v) / shade.top, 0, 1);
          const ny = nor.getY(v);
          const c = this.tones[i] * (lo + (1 - lo) * h * h * (3 - 2 * h)) * (ny < 0 ? 1 + (under - 1) * -ny : 1 + (up - 1) * ny);
          col[v * 3] = col[v * 3 + 1] = col[v * 3 + 2] = c;
        }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      });
    }
    const out = mergeGeometries(this.list, false);
    for (const g of this.list) g.dispose();
    this.list = [];
    this.tones = [];
    this.k = 1;
    if (!out) throw new Error('softshape: gộp hình thất bại');
    out.computeBoundingSphere();
    return out;
  }
}

const shadedCache = new WeakMap<THREE.Material, THREE.MeshToonMaterial>();

/**
 * Mesh cho hình đã nướng sáng tối (`Parts.build(shade)`): vật liệu toon bật vertexColors, DÙNG CHUNG đối tượng màu với
 * `src` - quán tô lại màu nội thất trên `src` thì món này đổi theo.
 */
export function shadedMesh(parent: THREE.Object3D, geo: THREE.BufferGeometry, src: THREE.Material, o: Place = {}): THREE.Mesh {
  let m = shadedCache.get(src);
  if (!m) {
    m = toon(0xffffff, { vertexColors: true });
    const c = (src as THREE.MeshToonMaterial).color;
    if (c) m.color = c;
    shadedCache.set(src, m);
  }
  return mesh(parent, geo, m, o);
}
