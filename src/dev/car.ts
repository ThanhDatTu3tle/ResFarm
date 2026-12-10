import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CAR_COLORS, CAR_KINDS, makeCar, type CarKind } from '../ui/three/farmkit';
import { LOOKS, makePerson } from '../ui/three/models';
import { G, mesh } from '../ui/three/toon';
import { bounceCar, idleShake, updateBounce } from '../ui/three/pickup';
import { buildPlasticChair, buildPlasticTable } from '../ui/three/furniture';
import type { StreetCartKind } from '../data';
import { makeStreetCart } from '../ui/three/street';
import { group, toon } from '../ui/three/toon';
import { CrayonPass } from '../ui/three/crayon';

/**
 * Trang xem thử ô tô (chỉ bản dev): http://localhost:5184/car.html
 * Một chiếc xe to ở giữa, bên cạnh một người lớn để thấy tỉ lệ; ?kind= đổi loại xe, ?quay=1 xoay tự động,
 * ?goc=game đặt camera gần giống góc nhìn trong game. Không nằm trong bản build.
 */

/** ?obj=<loại xe đẩy> xem riêng xe đẩy lề đường */
const CART_OBJS = ['banhmi', 'hutieu', 'oc'];
const canvas = document.getElementById('c') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf3ead8);
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
const params = new URLSearchParams(location.search);
const kind = (CAR_KINDS as readonly string[]).includes(params.get('kind') ?? '') ? (params.get('kind') as CarKind) : 'pickup';
const colorIdx = Math.min(CAR_COLORS.length - 1, Math.max(0, Number(params.get('mau')) || 0));
if (CART_OBJS.includes(params.get('obj') ?? '')) camera.position.set(3.2, 2.6, 5.2);
else if (params.get('obj')) camera.position.set(2.6, 2.2, 3.4);
else if (params.get('goc') === 'game') camera.position.set(2.2, 5.2, 5.6);
else camera.position.set(3.4, 1.9, 4.4);
const controls = new OrbitControls(camera, canvas);
const tx = Number(params.get('tx')) || 0; // ?tx=2.4 nhìn lệch sang phải (vd rổ bánh mì)
controls.target.set(tx, 0.6, 0);
camera.position.x += tx;
controls.enableDamping = true;
controls.autoRotate = params.get('quay') === '1';
controls.autoRotateSpeed = 2;

scene.add(new THREE.HemisphereLight(0xfff4e0, 0x9a8a70, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(4, 9, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 });
sun.shadow.normalBias = 0.03;
scene.add(sun);
mesh(scene, G.box(16, 0.1, 10), 0xe8c99a, { p: [0, -0.05, 0], cast: false, receive: true });

function plasticSet(): THREE.Group {
  const g = group(null);
  buildPlasticTable(g, 1.27, 1.27, 0.8, { top: toon(0x3f7fd9), base: toon(0x2f5fa9) }, 3);
  const red = toon(0xd9342b);
  [[-0.4, -0.95, 0], [0.4, -0.95, 0], [-0.4, 0.95, Math.PI], [0.4, 0.95, Math.PI]].forEach(([x, z, r], i) => buildPlasticChair(group(g, { p: [x, 0, z], r: [0, r, 0] }), red, i + 1));
  return g;
}
// ?obj=banoc: xem bộ bàn ghế nhựa quán Việt (Quán Ốc) thay cho xe
const car = params.get('obj') === 'banoc' ? plasticSet() : CART_OBJS.includes(params.get('obj') ?? '') ? makeStreetCart(params.get('obj') as StreetCartKind).g : makeCar(CAR_COLORS[colorIdx], kind);
scene.add(car);
const person = makePerson(LOOKS[0]);
person.position.set(1.0, 0, 1.6);
if (!params.get('obj')) scene.add(person); // xem riêng đồ vật thì không có người

function resize(): void {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// Qua CrayonPass như trong game: ?net=1 bật nét mực vẽ tay (gouache), ?look=crayon thì nét lem sáp
const pass = new CrayonPass(renderer);
const clock = new THREE.Clock();
// Bấm vào xe: nhún giảm xóc (chỉ khi bấm nhanh, không phải kéo xoay)
const ray = new THREE.Raycaster();
let down = { x: 0, y: 0 };
canvas.addEventListener('pointerdown', (e) => (down = { x: e.clientX, y: e.clientY }));
canvas.addEventListener('pointerup', (e) => {
  if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) return;
  const r = canvas.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1)), camera);
  if (ray.intersectObject(car, true).length) bounceCar(car);
});
renderer.setAnimationLoop(() => {
  const dt = clock.getDelta();
  if (params.get('rung') !== '0') idleShake(car, clock.elapsedTime);
  updateBounce(car, dt);
  controls.update();
  pass.render(scene, camera);
});
