import * as THREE from 'three';
import { makeIngredient } from './ingredients';
import { makeDish } from './models';

/**
 * Icon nguyên liệu chụp từ chính model 3D bày trên sạp chợ, để bảng giá / kho / thực đơn hiện đúng hình
 * người chơi thấy ngoài chợ (emoji hay khác hình, dễ mua nhầm). Một renderer nhỏ dùng chung, vẽ mỗi món
 * một lần rồi cache thành data URL. Món chưa có model (hoặc máy không có WebGL) thì giữ emoji.
 */
const SIZE = 160;
const cache = new Map<string, string>();
let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene | null = null;
const camera = new THREE.PerspectiveCamera(26, 1, 0.01, 10);

function setup(): { renderer: THREE.WebGLRenderer; scene: THREE.Scene } {
  if (!renderer || !scene) {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setSize(SIZE, SIZE, false);
    renderer.setClearColor(0x000000, 0);
    scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0xd9c9a0, 2.3));
    const sun = new THREE.DirectionalLight(0xfff2d6, 2.2);
    sun.position.set(2, 5, 4);
    scene.add(sun);
  }
  return { renderer, scene };
}

/** Ảnh (data URL) của nguyên liệu; rỗng nếu không có model hoặc không render được. */
export function itemIconUrl(id: string): string {
  return snap(id, () => makeIngredient(id), new THREE.Vector3(0.35, 0.75, 1));
}

/** Ảnh món ăn (data URL) chụp từ model 3D đĩa món trong quán; rỗng nếu món chưa có model. */
export function dishIconUrl(recipeId: string): string {
  return snap('dish:' + recipeId, () => {
    const food = makeDish(recipeId);
    if (!food) return null;
    // Đĩa sứ màu ngà viền nâu dưới món (món dạng tô thì thành đĩa lót)
    const g = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.025, 28), new THREE.MeshLambertMaterial({ color: 0xe8d6ae })); // sứ ngà: món trắng (cơm, bún, chè) vẫn nổi
    plate.position.y = -0.014;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.008, 6, 32), new THREE.MeshLambertMaterial({ color: 0xc9a06a }));
    rim.rotation.x = Math.PI / 2;
    g.add(plate, rim, food);
    return g;
  }, new THREE.Vector3(0.2, 1.05, 1), 0.72); // nhìn chéo nên khối cầu bao dư nhiều - kéo máy lại gần cho món đầy khung
}

/** Ảnh 2D (data URL) chụp từ một model 3D bất kỳ, cache theo key; rỗng nếu không dựng / render được. */
export function modelIconUrl(key: string, make: () => THREE.Object3D | null, fit = 0.8): string {
  return snap('m:' + key, make, new THREE.Vector3(0.6, 0.7, 1), fit);
}

/**
 * Như modelIconUrl nhưng không chụp ngay: chưa có trong cache thì xếp hàng, mỗi lượt rảnh chụp 1 model (bảng vẽ lại sau
 * sẽ thấy ảnh). Tránh khựng khi mở bảng có hàng chục món (Siêu thị). Trả '' khi chưa chụp xong.
 */
export function modelIconLazy(key: string, make: () => THREE.Object3D | null, fit = 0.8): string {
  const k = 'm:' + key;
  const hit = cache.get(k);
  if (hit != null) return hit;
  if (!pending.has(k)) {
    pending.set(k, () => snap(k, make, new THREE.Vector3(0.6, 0.7, 1), fit));
    pump();
  }
  return '';
}
const pending = new Map<string, () => void>();
let pumping = false;
function pump(): void {
  if (pumping) return;
  pumping = true;
  const step = () => {
    const next = pending.entries().next();
    if (next.done) { pumping = false; return; }
    pending.delete(next.value[0]);
    next.value[1]();
    setTimeout(step, 16);
  };
  setTimeout(step, 0);
}

/** Chụp model một lần rồi cache (dir = hướng nhìn từ tâm model ra máy ảnh). */
const retries = new Map<string, number>();
/** Canvas WebGL không có điểm ảnh nào (trong suốt hết). */
function blank(src: HTMLCanvasElement): boolean {
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const g = c.getContext('2d')!;
  g.drawImage(src, 0, 0, 16, 16);
  const d = g.getImageData(0, 0, 16, 16).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 8) return false;
  return true;
}

function snap(key: string, make: () => THREE.Object3D | null, dirIn: THREE.Vector3, fit = 1.02): string {
  const hit = cache.get(key);
  if (hit != null) return hit;
  let url = '';
  try {
    const m = make();
    if (m) {
      const { renderer, scene } = setup();
      scene.add(m);
      // Nhìn chéo từ trên xuống như góc máy ngoài chợ, khung vừa khít model
      const box = new THREE.Box3().setFromObject(m);
      const c = box.getCenter(new THREE.Vector3());
      const r = box.getBoundingSphere(new THREE.Sphere()).radius;
      const d = (r / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2))) * fit;
      const dir = dirIn.clone().normalize();
      camera.position.copy(c).addScaledVector(dir, d);
      camera.lookAt(c);
      const gl = renderer.getContext();
      if (gl.isContextLost()) throw new Error('lost');
      renderer.render(scene, camera);
      // Ảnh trắng trơn (WebGL bị mất / chưa vẽ kịp - hay gặp trên điện thoại): không giữ, lần sau chụp lại
      if (blank(renderer.domElement)) throw new Error('blank');
      url = outlined(renderer.domElement);
      scene.remove(m);
    }
  } catch (e) {
    url = '';
    if (scene) for (const o of [...scene.children]) if (!(o instanceof THREE.Light)) scene.remove(o);
    if (e instanceof Error && (e.message === 'lost' || e.message === 'blank')) {
      const n = (retries.get(key) ?? 0) + 1;
      retries.set(key, n);
      if (e.message === 'lost') { renderer?.dispose(); renderer = null; scene = null; }
      if (n < 4) return ''; // chưa cache: lần vẽ bảng sau thử lại
    }
  }
  cache.set(key, url);
  return url;
}

/** Icon nguyên liệu dạng HTML: <img> từ model 3D, hoặc emoji khi không có model. */
export function itemIcon(item: { id: string; icon: string; category?: string }): string {
  const url = itemIconUrl(item.id);
  return url ? `<img class="item-ico" data-cat="${item.category ?? ""}" src="${url}" alt="">` : item.icon;
}

/** Viền nâu đậm quanh hình (kiểu sticker): món trắng như bột mì, trứng, sữa vẫn nổi trên nền sáng. */
function outlined(src: HTMLCanvasElement): string {
  const pad = 6;
  const c = document.createElement('canvas');
  c.width = c.height = SIZE + pad * 2;
  const g = c.getContext('2d')!;
  // Bóng hình tô một màu, đóng dấu lệch quanh 16 hướng = nét viền
  const sil = document.createElement('canvas');
  sil.width = sil.height = SIZE;
  const sg = sil.getContext('2d')!;
  sg.drawImage(src, 0, 0);
  sg.globalCompositeOperation = 'source-in';
  sg.fillStyle = '#4a3222';
  sg.fillRect(0, 0, SIZE, SIZE);
  const r = 4;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    g.drawImage(sil, pad + Math.cos(a) * r, pad + Math.sin(a) * r);
  }
  g.drawImage(src, pad, pad);
  return c.toDataURL('image/png');
}
