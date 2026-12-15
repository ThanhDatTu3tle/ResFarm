import * as THREE from 'three';

/**
 * Công cụ dev: tìm các mặt phẳng trùng nhau (z-fighting) trong một cảnh 3D.
 * Hai tam giác cùng hướng, cùng mặt phẳng (lệch dưới `tol` mét), chồng lên nhau và khác màu thì GPU không biết
 * vẽ cái nào → nhấp nháy theo góc camera. Bỏ qua vật liệu trong suốt và màu đỉnh.
 *
 * Dùng trong console bản dev: `zfight()` (cả cảnh) hoặc `zfight(stage.scene)`; trang xem model `car.html` / models có `?zf`.
 * Trả danh sách đã gộp theo cặp màu + chỗ, nhiều diện tích trùng nhất lên đầu.
 */
export interface ZFightHit {
  axis: 'x' | 'y' | 'z';
  sign: 1 | -1;
  plane: number;
  colorA: string;
  colorB: string;
  /** Vị trí thế giới (mét) tâm vùng trùng. */
  at: [number, number, number];
  /** Diện tích trùng (m², xấp xỉ). */
  area: number;
  gap: number;
  /** Hai mesh dính nhau (để tìm trong cảnh: `hit.meshes[0].parent`…). */
  meshes: [THREE.Mesh, THREE.Mesh];
}

interface Tri {
  mesh: THREE.Mesh;
  color: number;
  plane: number;
  lo: [number, number];
  hi: [number, number];
}

const AX = ['x', 'y', 'z'] as const;

export function findZFight(root: THREE.Object3D, tol = 0.0003, minArea = 0.0004, top = 40): ZFightHit[] {
  root.updateMatrixWorld(true);
  const buckets = new Map<string, Tri[]>();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.visible) return;
    for (let p: THREE.Object3D | null = m; p; p = p.parent) if (!p.visible) return;
    const mat = m.material as THREE.Material & { color?: THREE.Color; vertexColors?: boolean };
    if (Array.isArray(mat) || mat.transparent || mat.vertexColors || !mat.color) return;
    const geo = m.geometry;
    const pos = geo.attributes.position;
    if (!pos) return;
    const idx = geo.index;
    const count = idx ? idx.count : pos.count;
    const color = mat.color.getHex();
    for (let i = 0; i < count; i += 3) {
      const i0 = idx ? idx.getX(i) : i;
      const i1 = idx ? idx.getX(i + 1) : i + 1;
      const i2 = idx ? idx.getX(i + 2) : i + 2;
      a.fromBufferAttribute(pos, i0).applyMatrix4(m.matrixWorld);
      b.fromBufferAttribute(pos, i1).applyMatrix4(m.matrixWorld);
      c.fromBufferAttribute(pos, i2).applyMatrix4(m.matrixWorld);
      n.crossVectors(ab.subVectors(b, a), ac.subVectors(c, a));
      const len = n.length();
      if (len < 1e-9) continue;
      n.divideScalar(len);
      const axis = Math.abs(n.x) > 0.999 ? 0 : Math.abs(n.y) > 0.999 ? 1 : Math.abs(n.z) > 0.999 ? 2 : -1;
      if (axis < 0) continue;
      const sign = n.getComponent(axis) > 0 ? 1 : -1;
      if (axis === 1 && sign < 0) continue; // mặt hướng xuống: camera ở trên, không thấy
      if (axis === 2 && sign < 0) continue; // mặt quay ra sau: camera các khu nhìn từ phía +z
      if (Math.max(a.y, b.y, c.y) < 0.01) continue; // chìm dưới mặt đất
      const u = (axis + 1) % 3;
      const v = (axis + 2) % 3;
      const plane = (a.getComponent(axis) + b.getComponent(axis) + c.getComponent(axis)) / 3;
      const lo: [number, number] = [Math.min(a.getComponent(u), b.getComponent(u), c.getComponent(u)), Math.min(a.getComponent(v), b.getComponent(v), c.getComponent(v))];
      const hi: [number, number] = [Math.max(a.getComponent(u), b.getComponent(u), c.getComponent(u)), Math.max(a.getComponent(v), b.getComponent(v), c.getComponent(v))];
      const key = axis + ':' + sign + ':' + Math.floor(plane / tol);
      let list = buckets.get(key);
      if (!list) buckets.set(key, (list = []));
      list.push({ mesh: m, color, plane, lo, hi });
    }
  });
  const hits = new Map<string, ZFightHit>();
  for (const [key, list] of buckets) {
    const [axS, sgS, bkS] = key.split(':');
    const axis = Number(axS);
    const sign = Number(sgS) as 1 | -1;
    const bk = Number(bkS);
    // so với cùng bucket (từng cặp một lần) và bucket kề trên
    for (const other of [key, axS + ':' + sgS + ':' + (bk + 1)]) {
      const list2 = other === key ? list : buckets.get(other);
      if (!list2) continue;
      for (let i = 0; i < list.length; i++) {
        const t1 = list[i];
        for (let j = other === key ? i + 1 : 0; j < list2.length; j++) {
          const t2 = list2[j];
          if (t1.color === t2.color || t1.mesh === t2.mesh) continue;
          const gap = Math.abs(t1.plane - t2.plane);
          if (gap > tol) continue;
          const ou = Math.min(t1.hi[0], t2.hi[0]) - Math.max(t1.lo[0], t2.lo[0]);
          const ov = Math.min(t1.hi[1], t2.hi[1]) - Math.max(t1.lo[1], t2.lo[1]);
          if (ou <= 0 || ov <= 0 || ou * ov < minArea) continue;
          const lo = [Math.max(t1.lo[0], t2.lo[0]), Math.max(t1.lo[1], t2.lo[1])];
          const at: [number, number, number] = [0, 0, 0];
          at[axis] = (t1.plane + t2.plane) / 2;
          at[(axis + 1) % 3] = lo[0] + ou / 2;
          at[(axis + 2) % 3] = lo[1] + ov / 2;
          const ca = Math.min(t1.color, t2.color);
          const cb = Math.max(t1.color, t2.color);
          const k = [axis, sign, ca, cb, Math.round(at[0] * 5), Math.round(at[1] * 5), Math.round(at[2] * 5)].join(',');
          const hit = hits.get(k);
          if (hit) hit.area += ou * ov;
          else hits.set(k, { axis: AX[axis], sign, plane: at[axis], colorA: '#' + ca.toString(16).padStart(6, '0'), colorB: '#' + cb.toString(16).padStart(6, '0'), at: at.map((x) => Math.round(x * 100) / 100) as [number, number, number], area: ou * ov, gap, meshes: [t1.mesh, t2.mesh] });
        }
      }
    }
  }
  return [...hits.values()].sort((x, y) => y.area - x.area).slice(0, top).map((h) => ({ ...h, area: Math.round(h.area * 10000) / 10000 }));
}
