import * as THREE from 'three';
import { idleShake } from './pickup';
import { CAR_COLORS, CAR_KINDS, CHROME, GLASS, TRIM, carTrim, makeCar, makeScooter, setVehicleLights, side, sideGlass, slopeGlass, wheel } from './farmkit';
import { adultShape, animatePerson, LOOKS, makePerson } from './models';
import { signText } from './cuisine';
import { Chatter } from './chatter';
import { ROAD_MID, SIDEWALK } from './street';
import type { Pick } from './stage';
import { hexSidewalk, slabSidewalk } from './floortex';
import { arrivalMode } from '../../sim/systems/customers';
import { emojiSprite, G, group, mesh } from './toon';
import { mergeAdded } from './merge';
import { makeStreetCorner } from './streetcorner';

/**
 * TRƯỚC CỬA QUÁN (giai đoạn 15) - dùng chung cho cả 4 phong cách quán:
 *  - Vỉa hè + con đường 2 làn phía trước (quán ốc đã có sẵn đường trong street.ts, chỉ thêm xe cộ), xe chạy qua lại.
 *  - Bãi đậu ô tô sát tường TRÁI quán, bãi giữ xe máy nằm ngoài bãi ô tô (cùng bên trái), bác bảo vệ đứng cạnh chòi gác ở bãi xe máy.
 *    Bên phải quán để trống (dành cho mở rộng quán sau này).
 *  - Khách tới bằng 3 cách (chọn tất định theo id nhóm - chỉ là hình, sim không biết): đi bộ dọc vỉa hè, chạy xe máy vào bãi
 *    phải, lái ô tô vào bãi trái. Xe đậu tới khi cả nhóm ra về; khách đi bộ từ chỗ đậu tới cửa quán rồi mới vào.
 * Toạ độ mét của cảnh quán (cửa ở giữa, z = frontZ là mép trước quán).
 */

type Mode = 'walk' | 'moto' | 'car';
type P = [number, number];

interface GuestRide {
  g: THREE.Group;
  rider: THREE.Group | null;
  mode: Exclude<Mode, 'walk'>;
  slot: number;
  path: P[];
  phase: 'arrive' | 'parked' | 'leave';
  heading: number;
}

interface Through {
  g: THREE.Group;
  dir: 1 | -1;
  rider: THREE.Group | null;
  wheels: THREE.Object3D[];
}

const COLORS = [0xe2574c, 0x4a9bd8, 0xf2c94c, 0xf3f3f3, 0x2a2d35, 0x5fae57, 0x9a6bd1, 0xe2703a, 0xf08fb0, 0x8a96a3, 0x3fb6a8];
const ROAD_HALF = 26;
const DRIVE = 5.5; // m/giây thực
const THROUGH = 4.2;
/** Bãi xe máy: mép trong cách tường trái quán MOTO_X1 m (ngay ngoài bãi ô tô), rộng MOTO_W m. */
const MOTO_X1 = 5.8;
export const MOTO_W = 4.7;
/** Quán lề đường: 2 dãy xe máy đậu trên bãi cỏ ngay sát mép trái quán (cách tường quán, m) + lối xe chạy vào. */
const GRASS_MOTO = [0.95, 2.6];
const GRASS_AISLE = 4.1;
/** Quán lề đường: ô tô đậu lấn vỉa hè, xa hơn lối xe máy vào bãi cỏ. */
const GRASS_CAR_X = 6.6;

export interface CurbDims {
  halfW: number;
  frontZ: number;
  /** Mép sau quán (bãi xe chạy dọc tường bên từ đây tới mép trước). */
  backZ: number;
  door: P;
  /** Quán ốc đã tự vẽ vỉa hè + đường (street.ts). */
  hasRoad: boolean;
  /** Vỉa hè lát gạch terrazzo rãnh cong (quán Việt). */
  terrazzo?: boolean;
  /** Phố Nhật: vỉa hè gạch block xám, chữ sơn trên đường, cột điện bê tông giăng dây. */
  japan?: 'jp' | 'kr';
  /**
   * Quán lề đường (xe đẩy, Quán Ốc): không có bãi xe tráng nhựa - bãi cỏ trống chỉ cho xe máy đậu, ô tô đậu lấn lên vỉa hè
   * bên trái quán (song song mép đường).
   */
  grassLot?: boolean;
  /** Phố Việt / quán ốc: cột điện bê tông kiểu Việt Nam (biến áp, hộp công tơ, cuộn dây rối, dây điện chằng chịt). */
  vietPoles?: boolean;
  /** Đỉnh cột điện cạnh xe hủ tiếu: kéo dây điện võng nối sang 2 cột ngoài đường gần nhất. */
  feed?: [number, number, number];
  /** Đã trả tiền dời cột điện bên phải quán: bỏ cột đó (và dây nối), không dán tờ giấy nữa. */
  poleMoved?: boolean;
  /** Giá dời cột điện (xu) ghi trên tờ giấy dán cột. */
  poleCost?: number;
  /** Ghế đá khách chờ trên bãi cỏ (tâm, mét): bỏ các chỗ đậu xe máy đè lên ghế. */
  benchAt?: { x: number; z: number };
}

/** Cả hai bãi đều bên trái quán: đầu xe quay về phía quán (+x). */
function parkedHeading(_mode: Exclude<Mode, 'walk'>): number {
  return 0;
}

export class Curbside {
  private rides = new Map<number, GuestRide>();
  private through: Through[] = [];
  /** Bác bảo vệ bãi giữ xe (quán lề đường không có). */
  private guard: THREE.Group | null = null;
  /** Bác bảo vệ nhắc khách lúc có xe máy vào bãi. */
  private guardTalk: Chatter | null = null;
  private lanes: [number, number];
  /** Đèn đường chiếu sáng vỉa hè + lòng đường ban đêm (quán và sân cỏ tối, phải đầu tư đèn mới sáng). */
  private streetLights: THREE.PointLight[] = [];
  private motoSlots: P[] = [];
  /** Hộp (toạ độ cảnh) đang có ghế đá chờ: chỗ đậu xe nằm trong hộp thì khách không đậu vào. */
  blocked: { x1: number; z1: number; x2: number; z2: number } | null = null;
  private carSlots: P[] = [];
  private sidewalkZ: number;
  /** Minibus du lịch (sự kiện xe du lịch): đỗ sát vỉa hè trước cửa tới khi cả đoàn ra về. */
  private bus: { g: THREE.Group; phase: 'arrive' | 'parked' | 'leave'; wheels: THREE.Object3D[] } | null = null;
  private busStop: P;
  private tourIds = new Set<number>();
  /** Lối chạy xe dọc mỗi bãi (x): xe chạy theo lối này rồi rẽ vào chỗ, đầu xe hướng vào tường quán. */
  private aisle: { moto: number; car: number };

  constructor(private root: THREE.Object3D, private d: CurbDims) {
    const { halfW, frontZ } = d;
    this.lanes = [frontZ + ROAD_MID - 1.2, frontZ + ROAD_MID + 1.6];
    this.busStop = [d.door[0] - 2.6, frontZ + SIDEWALK + 0.95];
    this.sidewalkZ = frontZ + 2.1;
    this.aisle = { moto: d.grassLot ? -halfW - GRASS_AISLE : -halfW - MOTO_X1 - 3.9, car: -halfW - 4.6 };
    // Đường, vỉa hè, hai bãi xe (vạch, biển P): cảnh tĩnh → gộp mesh (merge.ts)
    mergeAdded(root, () => {
      if (!d.hasRoad) this.buildRoad();
      if (d.grassLot) this.buildGrassLot();
      else this.buildLots();
    }, false);
    if (!d.grassLot) this.guard = this.buildGuard(-halfW - MOTO_X1 - 5.1, frontZ + 1.4);
    if (this.guard) this.guardTalk = new Chatter(this.guard, ['Gửi xe bên này nha!', 'Vô từ từ thôi nha!', 'Dắt xe vô trong nè!', 'Nhớ lấy vé xe nha!'], 1.95, 3, 0.2);
    this.buildThrough();
    if (d.vietPoles) this.buildVietPoles();
    {
      const edge = d.frontZ + SIDEWALK - 0.35;
      for (const x of [-d.halfW - 12, -d.halfW - 2.5, d.halfW + 2.5, d.halfW + 12]) {
        const l = new THREE.PointLight(0xffd9a0, 0, 12, 1.3);
        l.position.set(x, 5.2, edge + 1.5);
        this.streetLights.push(l);
        this.root.add(l);
      }
    }
    // (chỉ bản dev) ?fullpark: lấp kín hai bãi bằng xe đậu sẵn để xem bãi đầy trông ra sao
    if (import.meta.env.DEV && new URLSearchParams(location.search).has('fullpark')) this.fillLots();
  }

  /** Xe đậu kín bãi (chỉ để xem - không gắn với nhóm khách nào). */
  private fillLots(): void {
    this.motoSlots.forEach(([x, z], i) => {
      const g = makeScooter(COLORS[(i * 7 + 2) % COLORS.length], makePerson(LOOKS[i % LOOKS.length]));
      (g.children[g.children.length - 1] as THREE.Object3D).visible = false; // người lái đã xuống xe
      g.position.set(x, 0, z);
      g.rotation.y = parkedHeading('moto');
      this.root.add(g);
    });
    this.carSlots.forEach(([x, z], i) => {
      const g = makeCar(CAR_COLORS[(i * 5 + 1) % CAR_COLORS.length], CAR_KINDS[i % CAR_KINDS.length]);
      g.position.set(x, 0, z);
      g.rotation.y = parkedHeading('car');
      this.root.add(g);
    });
    this.motoSlots = [];
    this.carSlots = [];
  }

  /** Vỉa hè, bó vỉa, lòng đường + vạch giữa (như quán ốc) cho các quán trong nhà. */
  private buildRoad(): void {
    const r = this.root;
    const { frontZ } = this.d;
    mesh(r, G.box(70, 0.2, SIDEWALK), 0xcfcbc2, { p: [0, -0.1, frontZ + SIDEWALK / 2], cast: false });
    // Quán Việt: vỉa hè lát gạch terrazzo rãnh cong (floortex.ts)
    if (this.d.terrazzo) hexSidewalk(r, 70, SIDEWALK - 0.12, frontZ + SIDEWALK / 2 - 0.06);
    if (this.d.japan) {
      slabSidewalk(r, 70, SIDEWALK - 0.12, frontZ + SIDEWALK / 2 - 0.06);
      this.buildJapanStreet();
      return;
    }
    mesh(r, G.box(70, 0.22, 0.25), 0xe6e2da, { p: [0, -0.05, frontZ + SIDEWALK], cast: false });
    mesh(r, G.box(70, 0.18, 7), 0x5c5f66, { p: [0, -0.14, frontZ + ROAD_MID], cast: false });
    for (let x = -30; x <= 30; x += 3) mesh(r, G.box(1.4, 0.02, 0.15), 0xf3efe6, { p: [x, -0.04, frontZ + ROAD_MID], cast: false });
  }

  /**
   * Phố Nhật: lòng đường xám có vạch trắng liền hai mép, chữ sơn trắng trên mặt đường (止まれ, スクールゾーン) và dãy cột điện
   * bê tông dọc mép vỉa hè - xà ngang, hộp biến áp, dây điện võng nối các cột.
   */
  private buildJapanStreet(): void {
    const r = this.root;
    const { frontZ, halfW } = this.d;
    const road = frontZ + ROAD_MID;
    mesh(r, G.box(70, 0.22, 0.25), 0xd8d8da, { p: [0, -0.05, frontZ + SIDEWALK], cast: false });
    mesh(r, G.box(70, 0.18, 7), 0x55585e, { p: [0, -0.14, road], cast: false });
    for (const dz of [-3.0, 3.0]) mesh(r, G.box(70, 0.02, 0.14), 0xf3f3f0, { p: [0, -0.04, road + dz], cast: false });
    // Chữ sơn trên mặt đường (đọc từ phía quán nhìn ra), lặp vài chỗ dọc phố
    const kr = this.d.japan === 'kr';
    const words = kr ? ['멈춤', '어린이보호구역', '천천히', '멈춤'] : ['止まれ', 'スクールゾーン', 'ゆっくり', '止まれ'];
    for (const [x, text] of [[0, words[0]], [halfW + 7, words[1]], [-halfW - 8, words[2]], [halfW + 20, words[3]]] as [number, string][]) {
      const m = roadText(text);
      m.position.set(x, -0.035, road - 2.3); // làn sát vỉa hè, trong tầm nhìn
      r.add(m);
    }
    // Cột điện: mỗi 8 m một cột sát mép vỉa hè, chỉ hai bên quán (trước mặt quán để trống, không che tầm nhìn);
    // dây võng nối các cột cùng một bên
    const edge = frontZ + SIDEWALK - 0.35;
    const tops: THREE.Vector3[][] = [[], []];
    for (const sideX of [-1, 1])
    for (let k = 0; k < 3; k++) {
      const x = sideX * (halfW + 2.5 + k * 8);
      const pole = group(r, { p: [x, 0, edge] });
      mesh(pole, G.cyl(0.1, 0.14, 7.2 + POLE_UP, 10), 0xb9b6ae, { p: [0, (7.2 + POLE_UP) / 2, 0] });
      for (const y of [6.5 + POLE_UP, 5.9 + POLE_UP]) mesh(pole, G.box(1.5, 0.1, 0.1), 0x8a8780, { p: [0, y, 0] }); // xà ngang
      for (const sx of [-0.6, -0.2, 0.2, 0.6]) mesh(pole, G.cyl(0.035, 0.035, 0.1, 6), 0xf0eee8, { p: [sx, 6.6 + POLE_UP, 0], cast: false }); // sứ cách điện
      mesh(pole, G.cyl(0.2, 0.2, 0.55, 10), 0x9a9890, { p: [0.3, 5.2 + POLE_UP, 0] }); // biến áp
      mesh(pole, G.box(0.28, 0.4, 0.16), 0xe6e4de, { p: [0, 2.3, -0.16] }); // hộp điện + biển số cột
      mesh(pole, G.box(0.14, 0.7, 0.02), 0xf2f0ea, { p: [0, 1.6, 0.14], cast: false });
      for (let k = 0; k < 4; k++) mesh(pole, G.box(0.08, 0.06, 0.03), 0x3a3f52, { p: [0, 1.85 - k * 0.15, 0.155], cast: false });
      mesh(pole, G.box(0.14, 0.08, 0.02), 0xf2c14e, { p: [0, 1.2, 0.14], cast: false }); // sọc vàng chống va
      // Bảng chữ dọc trên cột (tên phố / số nhà), cột đầu mỗi bên có biển 止まれ tam giác đỏ
      const plate = textPlate((kr ? PLATES_KR : PLATES)[(k * 2 + (sideX > 0 ? 1 : 0)) % PLATES.length], 0.26, 1.0);
      plate.position.set(0, 3.0, 0.16);
      pole.add(plate);
      if (k === 0) {
        const stop = textPlate(kr ? '정지' : '止まれ', 0.9, 0.78, true);
        stop.position.set(sideX * -0.55, 4.0, 0.12);
        pole.add(stop);
        mesh(pole, G.box(0.45, 0.06, 0.06), 0x8a8780, { p: [sideX * -0.28, 4.0, 0.05] });
      }
      tops[sideX < 0 ? 0 : 1].push(new THREE.Vector3(x, 6.6 + POLE_UP, edge));
    }
    // Cổng torii đỏ ở lối xe máy vào bãi
    const aisle = -halfW - MOTO_X1 - 3.9;
    const torii = kr ? makeHanokGate() : makeTorii();
    torii.position.set(aisle, 0, frontZ + 0.25);
    r.add(torii);
    // Hàng cây đào ven đường bên trái quán (xen giữa các cột điện); bên phải là dãy đất hoang - cây che mất tầm nhìn nên bỏ
    for (const sx of [-1]) for (let k = 0; k < 3; k++) {
      const t = makeSakura(k * 3 + (sx > 0 ? 1 : 0));
      t.position.set(sx * (halfW + 6.5 + k * 8), 0, edge + 0.05);
      r.add(t);
    }
    const wireMat = new THREE.LineBasicMaterial({ color: 0x2a2a2a });
    // Dây chạy liền một mạch qua trước mặt quán (dây trên cao, không che mặt tiền)
    const row = [...tops[0], ...tops[1]].sort((a, b) => a.x - b.x);
    for (const dx of [-0.6, -0.2, 0.2, 0.6]) {
      for (let i = 0; i + 1 < row.length; i++) {
        const a = row[i].clone().setX(row[i].x + dx);
        const b = row[i + 1].clone().setX(row[i + 1].x + dx);
        const pts = Array.from({ length: 13 }, (_, k) => {
          const u = k / 12;
          return new THREE.Vector3(a.x + (b.x - a.x) * u, a.y - Math.sin(u * Math.PI) * 0.45, a.z);
        });
        r.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat));
      }
    }
  }

  /**
   * Cột điện kiểu Việt Nam hai bên quán: cột bê tông vuông thon có bậc thang, xà gỗ + sứ trắng, cụm 2 biến áp,
   * hộp công tơ xám, cuộn dây đen quấn quanh cột, đèn đường cần cong; dây điện chằng chịt võng nhiều độ cao
   * chạy qua trước quán, vài sợi buông thõng.
   */
  /** Tờ giấy dán trên cột điện: "Di dời cột điện - giá"; bấm vào cột mở bảng di dời. */
  private notice(pole: THREE.Group): void {
    const paper = group(pole, { p: [0.02, 0.95, 0.16], r: [0, 0, 0.03] });
    mesh(paper, G.box(0.62, 0.5, 0.02), 0xf6efc8, { cast: false });
    mesh(paper, G.box(0.62, 0.07, 0.02), 0xe2574c, { p: [0, 0.215, 0.012], cast: false });
    const t1 = signText('DỜI CỘT ĐIỆN', '#3a2a1e', 0.54, 0.13);
    t1.position.set(0, 0.04, 0.03);
    paper.add(t1);
    const t2 = signText(`${this.d.poleCost ?? 0} xu`, '#b5301f', 0.4, 0.14);
    t2.position.set(0, -0.13, 0.03);
    paper.add(t2);
    pole.userData.pick = { type: 'pole', id: 'power' } satisfies Pick;
  }

  private buildVietPoles(): void {
    const r = this.root;
    const { halfW, frontZ } = this.d;
    const edge = frontZ + SIDEWALK - 0.35;
    const xs = [-halfW - 2.5, -halfW - 12, halfW + 2.5, halfW + 12];
    const tops: THREE.Vector3[] = [];
    for (const [i, x] of xs.entries()) {
      // Cột gần quán nhất bên trái: thay bằng góc phố (cây trong bồn, thùng rác, biển cấm bán hàng rong) - không còn dây điện nối vào
      if (i === 0) {
        const corner = makeStreetCorner();
        corner.position.set(x, 0, edge - 0.45);
        r.add(corner);
        continue;
      }
      // Cột bên phải quán (hay nằm trước bãi đất hoang mở rộng): trả tiền thì dời đi
      if (i === 2 && this.d.poleMoved) continue;
      const pole = makeVietPole(i);
      if (i === 2) this.notice(pole);
      pole.scale.setScalar(VIET_POLE_SCALE); // cột cao ~12.5 m
      pole.position.set(x, 0, edge);
      r.add(pole);
      tops.push(new THREE.Vector3(x, 6.3 * VIET_POLE_SCALE, edge));
    }
    tops.sort((a, b) => a.x - b.x);
    const wireMat = new THREE.LineBasicMaterial({ color: 0x1e1e1e });
    let seed = 7;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i + 1 < tops.length; i++) {
      const a = tops[i];
      const b = tops[i + 1];
      // 9 sợi, mỗi sợi một độ cao / độ võng / lệch trước sau khác nhau
      for (let w = 0; w < 9; w++) {
        const y0 = (5.1 + rnd() * 1.4) * VIET_POLE_SCALE;
        const y1 = (5.1 + rnd() * 1.4) * VIET_POLE_SCALE;
        const sag = 0.25 + rnd() * 0.75;
        const dz = (rnd() - 0.5) * 0.5;
        const pts = Array.from({ length: 17 }, (_, k) => {
          const u = k / 16;
          return new THREE.Vector3(a.x + (b.x - a.x) * u, y0 + (y1 - y0) * u - Math.sin(u * Math.PI) * sag, a.z + dz);
        });
        r.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat));
      }
    }
    // Cột điện cạnh xe hủ tiếu: mỗi bên 4 sợi võng nối sang cột ngoài đường gần nhất
    if (this.d.feed) {
      const [fx, fy, fz] = this.d.feed;
      const near = [tops.filter((t) => t.x < fx).pop(), tops.find((t) => t.x > fx)];
      for (const t of near) {
        if (!t) continue;
        for (let w = 0; w < 4; w++) {
          const y0 = fy - 0.47 - (w % 2) * 0.7;
          const x0 = fx + (w < 2 ? -0.8 : 0.8) * (t.x < fx ? 1 : 0.5);
          const y1 = t.y - 0.6 - rnd() * 1.6;
          const sag = 0.5 + rnd() * 0.6;
          const pts = Array.from({ length: 21 }, (_, k) => {
            const u = k / 20;
            return new THREE.Vector3(x0 + (t.x - x0) * u, y0 + (y1 - y0) * u - Math.sin(u * Math.PI) * sag, fz + (t.z - fz) * u);
          });
          r.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat));
        }
      }
    }
    // Vài sợi buông thõng từ đỉnh cột
    for (const t of tops) {
      for (let k = 0; k < 2; k++) {
        const side = k ? 1 : -1;
        const pts = Array.from({ length: 10 }, (_, j) => {
          const u = j / 9;
          return new THREE.Vector3(t.x + side * (0.3 + u * 1.4), t.y - 0.3 - u * u * 2.2, t.z + 0.1);
        });
        r.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat));
      }
    }
  }

  /**
   * Bãi xe máy (phải) + bãi ô tô (trái) chạy DỌC theo tường bên của quán, đầu xe hướng vào tường - quán nâng hạng sâu thêm
   * thì bãi dài ra, thêm chỗ. Nền xám, vạch trắng, biển P ở đầu bãi sát vỉa hè.
   */
  private buildLots(): void {
    const r = this.root;
    const { halfW, frontZ, backZ } = this.d;
    const z1 = backZ + 0.6;
    const z2 = frontZ - 0.2;
    const len = z2 - z1;
    // Xe máy: 2 dãy dọc tường (dãy trong sát tường, dãy ngoài), mỗi chỗ cách 0.62 m
    // (bên trái, ngoài bãi ô tô; đầu xe quay về phía quán)
    const mx1 = -halfW - MOTO_X1;
    const mx2 = mx1 - MOTO_W;
    mesh(r, G.box(mx1 - mx2, 0.05, len + 0.4), 0xa4a7ad, { p: [(mx1 + mx2) / 2, 0.01, (z1 + z2) / 2], cast: false, receive: true });
    const nMoto = Math.floor(len / 0.62);
    for (const x of [mx1 - 0.65, mx1 - 2.35]) {
      for (let k = 0; k < nMoto; k++) this.motoSlots.push([x, z2 - 0.35 - k * 0.62]);
      for (let k = 0; k <= nMoto; k++) mesh(r, G.box(1.0, 0.01, 0.03), 0xf3efe6, { p: [x, 0.04, z2 - 0.04 - k * 0.62], cast: false });
    }
    // Ô tô: 1 dãy dọc tường, mỗi chỗ rộng 1.8 m
    const cx1 = -halfW - 0.5;
    const cx2 = -halfW - 5.6;
    mesh(r, G.box(cx1 - cx2, 0.05, len + 0.4), 0x9ea2a8, { p: [(cx1 + cx2) / 2, 0.01, (z1 + z2) / 2], cast: false, receive: true });
    const nCar = Math.floor(len / 1.8);
    for (let k = 0; k < nCar; k++) this.carSlots.push([-halfW - 1.9, z2 - 0.9 - k * 1.8]);
    for (let k = 0; k <= nCar; k++) mesh(r, G.box(2.6, 0.01, 0.05), 0xf3efe6, { p: [-halfW - 1.9, 0.04, z2 - k * 1.8], cast: false });
    this.sign(mx2 + 0.2, frontZ + 0.3, 'GIỮ XE', '🏍️');
    this.sign(cx2 + 0.2, frontZ + 0.3, 'Ô TÔ', '🚗');
  }

  /**
   * Quán lề đường: bãi đất cỏ bên trái quán (cỏ lổn nhổn, vệt đất mòn bánh xe) cho xe máy đậu 2 dãy ngay sát mép quán,
   * tấm bìa "GIỮ XE" viết tay dựng cột (không bảo vệ); ô tô không có bãi, đậu lấn lên vỉa hè xa hơn, đầu xe theo chiều đường.
   */
  private buildGrassLot(): void {
    const r = this.root;
    const { halfW, frontZ, backZ } = this.d;
    const z1 = backZ + 0.6;
    const z2 = frontZ - 0.2;
    const len = z2 - z1;
    const x1 = -halfW - 0.3;
    const x2 = -halfW - MOTO_X1 - MOTO_W;
    mesh(r, G.box(x1 - x2, 0.04, len + 0.4), 0x8cbf5a, { p: [(x1 + x2) / 2, 0.005, (z1 + z2) / 2], cast: false, receive: true });
    // Vệt đất mòn: lối xe chạy dọc bãi + chỗ đậu
    const rows = GRASS_MOTO.map((m) => -halfW - m);
    mesh(r, G.box(1.3, 0.045, len), 0xb59a6a, { p: [this.aisle.moto + 0.2, 0.01, (z1 + z2) / 2], cast: false });
    for (const x of rows) mesh(r, G.box(1.2, 0.042, len), 0xa8b86a, { p: [x, 0.008, (z1 + z2) / 2], cast: false });
    // Cụm cỏ lổn nhổn
    for (let k = 0; k < 40; k++) {
      const x = x2 + ((k * 37) % 97) / 97 * (x1 - x2);
      const z = z1 + ((k * 53) % 89) / 89 * len;
      mesh(r, G.cone(0.08, 0.16, 5), k % 3 ? 0x6fa848 : 0x5f9a3e, { p: [x, 0.08, z], cast: false });
    }
    const nMoto = Math.floor(len / 0.62);
    const bench = this.d.benchAt;
    for (const x of rows) for (let k = 0; k < nMoto; k++) {
      const z = z2 - 0.35 - k * 0.62;
      if (bench && Math.abs(x - bench.x) < 1.4 && Math.abs(z - bench.z) < 1.7) continue; // chỗ ghế đá
      this.motoSlots.push([x, z]);
    }
    // Ô tô đậu trên vỉa hè bên trái quán, song song đường
    const sz = frontZ + 1.25;
    for (let k = 0; k < 2; k++) this.carSlots.push([-halfW - GRASS_CAR_X - k * 4.8, sz]);
    // Tấm bìa giữ xe viết tay
    const g = group(r, { p: [this.aisle.moto - 1.0, 0, frontZ + 0.2] });
    mesh(g, G.box(0.06, 1.3, 0.06), 0x8a6a4a, { p: [0, 0.65, 0] });
    mesh(g, G.box(0.9, 0.5, 0.03), 0xd9b27a, { p: [0, 1.25, 0.04], r: [0, 0, 0.05] });
    const t = signText('GIỮ XE', '#3a2a1e', 0.8, 0.3);
    t.position.set(0, 1.27, 0.06);
    t.rotation.z = 0.05;
    g.add(t);
  }

  private sign(x: number, z: number, text: string, icon: string): void {
    const g = group(this.root, { p: [x, 0, z] });
    mesh(g, G.cyl(0.04, 0.04, 1.9, 8), 0x8a96a3, { p: [0, 0.95, 0] });
    mesh(g, G.box(0.62, 0.62, 0.05), 0x2f6fbf, { p: [0, 2.05, 0] });
    const p = signText('P', '#ffffff', 0.5, 0.5);
    p.position.set(0, 2.05, 0.035);
    g.add(p);
    mesh(g, G.box(0.9, 0.28, 0.04), 0xfffaf1, { p: [0, 1.55, 0] });
    const t = signText(text, '#2f3a4a', 0.86, 0.26);
    t.position.set(0, 1.55, 0.03);
    g.add(t);
    const ic = emojiSprite(icon, 0.32);
    ic.position.set(0, 2.6, 0);
    g.add(ic);
  }

  /** Bác bảo vệ: áo xanh nhạt, quần xanh đen, mũ kê-pi, còi; chòi gác + ghế nhựa bên cạnh. */
  private buildGuard(x: number, z: number): THREE.Group {
    const r = this.root;
    const booth = group(r, { p: [x - 1.7, 0, z - 0.9] });
    mesh(booth, G.box(1.1, 2.0, 1.0), 0xe9e4d8, { p: [0, 1.0, 0] });
    mesh(booth, G.box(1.25, 0.1, 1.15), 0x2f6fbf, { p: [0, 2.05, 0] });
    mesh(booth, G.box(0.8, 0.6, 0.04), 0x9fd0ef, { p: [0, 1.35, 0.51], cast: false });
    const lbl = signText('BẢO VỆ', '#2f3a4a', 0.9, 0.2);
    lbl.position.set(0, 1.85, 0.52);
    booth.add(lbl);
    const stool = group(r, { p: [x - 0.9, 0, z + 0.2] });
    mesh(stool, G.cyl(0.2, 0.17, 0.05, 12), 0xe2574c, { p: [0, 0.42, 0] });
    for (const [sx, sz] of [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]]) mesh(stool, G.cyl(0.025, 0.025, 0.42, 6), 0xe2574c, { p: [sx, 0.21, sz] });
    const p = makeGuard();
    p.position.set(x, 0, z);
    p.rotation.y = 0.4;
    r.add(p);
    return p;
  }

  /** Xe chạy ngang qua trên đường: ô tô, xe tải nhỏ, xe máy nhiều màu, 2 chiều. */
  private buildThrough(): void {
    const kinds = ['scooter', 'car', 'scooter', 'car', 'scooter', 'car', 'scooter', 'car'] as const;
    kinds.forEach((kind, i) => {
      const dir: 1 | -1 = i % 2 ? -1 : 1;
      const color = COLORS[(i * 3 + 1) % COLORS.length];
      const rider = kind === 'scooter' ? makePerson(LOOKS[(i * 5 + 3) % LOOKS.length], 'none', adultShape(i * 11 + 4)) : null;
      const g = kind === 'car' ? makeCar(CAR_COLORS[(i * 7 + 2) % CAR_COLORS.length], CAR_KINDS[(i >> 1) % CAR_KINDS.length]) : makeScooter(color, rider!);
      const lane = this.lanes[dir > 0 ? 0 : 1];
      g.position.set(-ROAD_HALF + (Math.floor(i / 2) + 0.3 + (i % 2) * 0.5) * (ROAD_HALF / 2), 0, lane + (rider ? ((i * 37) % 7) / 10 - 0.3 : 0));
      g.rotation.y = dir > 0 ? 0 : Math.PI;
      this.root.add(g);
      const wheels: THREE.Object3D[] = [];
      g.traverse((o) => o instanceof THREE.Mesh && o.geometry.type === 'CylinderGeometry' && o.rotation.x !== 0 && wheels.push(o));
      this.through.push({ g, dir, rider, wheels });
    });
  }

  /** Nhóm khách này tới bằng gì: theo sim (`arrivalMode`, sim tính luôn thời gian gửi xe trước khi vào quán). */
  private modeOf(partyId: number): Mode {
    return arrivalMode(partyId);
  }

  /** Còn đang chạy xe vào bãi / minibus chưa đỗ: chưa cho khách xuống xe. */
  holding(partyId: number): boolean {
    if (this.tourIds.has(partyId)) return this.bus?.phase !== 'parked';
    return this.rides.get(partyId)?.phase === 'arrive';
  }

  /** Cửa minibus (phía vỉa hè). */
  private busDoor(): P {
    return [this.busStop[0] + 1.3, this.d.frontZ + SIDEWALK - 0.35];
  }

  /** Chỗ khách xuất hiện (đầu đường vỉa hè, chỗ xe vừa đậu, hoặc cửa minibus). */
  spawnOf(partyId: number): P {
    if (this.tourIds.has(partyId)) return this.busDoor();
    const ride = this.rides.get(partyId);
    if (ride) return this.slotOf(ride);
    return [this.d.door[0] + (partyId % 2 ? 7 : -7), this.sidewalkZ];
  }

  /** Các điểm đi qua lúc vào quán: từ chỗ đậu ra vỉa hè (không xuyên tường bên), rồi tới cửa. */
  entryVia(partyId: number): P[] {
    const ride = this.rides.get(partyId);
    if (!ride) return [this.d.door];
    if (ride.mode === 'car' && this.d.grassLot) return [[this.slotOf(ride)[0], this.sidewalkZ], this.d.door];
    const aisle = this.aisle[ride.mode];
    return [[aisle, this.slotOf(ride)[1]], [aisle, this.sidewalkZ], this.d.door];
  }

  /** Đường ra về sau khi bước ra cửa: tới xe của nhóm, hoặc đi bộ dọc vỉa hè. */
  exitOf(partyId: number): P[] {
    const ride = this.rides.get(partyId);
    if (ride) {
      const aisle = this.aisle[ride.mode];
      const slot = this.slotOf(ride);
      if (ride.mode === 'car' && this.d.grassLot) return [[slot[0], this.sidewalkZ], slot];
      return [[aisle, this.sidewalkZ], [aisle, slot[1]], slot];
    }
    if (this.tourIds.has(partyId)) return [this.busDoor()];
    return [[this.d.door[0] + (partyId % 2 ? -8 : 8), this.sidewalkZ]];
  }

  private makeBus(): { g: THREE.Group; wheels: THREE.Object3D[] } {
    return makeMinibus(this.root);
  }

  /** Minibus: có đoàn khách thì chạy tới đỗ trước cửa; đoàn về hết (sim lẫn trên cảnh) thì chạy đi. */
  private updateBus(dt: number, tour: number[], present: Set<number>, instant: boolean): void {
    for (const id of tour) this.tourIds.add(id);
    const anyLeft = tour.length > 0 || [...this.tourIds].some((id) => present.has(id));
    if (!this.bus && tour.length) {
      const { g, wheels } = this.makeBus();
      g.position.set(instant ? this.busStop[0] : -ROAD_HALF, 0, this.busStop[1]);
      this.bus = { g, wheels, phase: instant ? 'parked' : 'arrive' };
    }
    const bus = this.bus;
    if (!bus) return;
    if (bus.phase === 'parked' && !anyLeft) bus.phase = 'leave';
    if (bus.phase === 'parked') return;
    const target = bus.phase === 'arrive' ? this.busStop[0] : ROAD_HALF;
    const left = target - bus.g.position.x;
    // Chậm dần khi sắp đỗ
    const v = bus.phase === 'arrive' ? Math.max(1.2, Math.min(DRIVE, left * 1.2)) : DRIVE;
    const step = Math.min(left, v * dt);
    bus.g.position.x += step;
    for (const w of bus.wheels) w.rotation.y += step * 3;
    if (left - step < 1e-3) {
      if (bus.phase === 'arrive') bus.phase = 'parked';
      else {
        this.root.remove(bus.g);
        this.bus = null;
        this.tourIds.clear();
      }
    }
  }

  private slotOf(ride: GuestRide): P {
    const s = (ride.mode === 'moto' ? this.motoSlots : this.carSlots)[ride.slot];
    // Chỗ khách đứng xuống xe: phía đuôi xe (ngoài lối đi)
    return ride.mode === 'moto' ? [s[0] + 0.85, s[1]] : [s[0] - 1.6, s[1]];
  }

  /**
   * Mỗi khung hình: nhóm mới tới thì có thể chạy xe vào bãi; nhóm đã về hết (không còn ai trên cảnh) thì xe chạy đi.
   * `parties` = nhóm đang có trong sim, `present` = nhóm còn người trên cảnh, `instant` = lần vẽ đầu (xe đậu sẵn).
   */
  update(t: number, dt: number, night: number, all: { id: number; tour?: boolean }[], present: Set<number>, instant: boolean): void {
    const { lanes } = this;
    this.updateBus(dt, all.filter((p) => p.tour).map((p) => p.id), present, instant);
    const parties = all.filter((p) => !p.tour).map((p) => p.id);
    for (const id of parties) {
      if (this.rides.has(id) || present.has(id)) continue;
      const mode = this.modeOf(id);
      if (mode === 'walk') continue;
      const slots = mode === 'moto' ? this.motoSlots : this.carSlots;
      const used = new Set([...this.rides.values()].filter((r) => r.mode === mode).map((r) => r.slot));
      const b = this.blocked;
      const slot = slots.findIndex(([qx, qz], i) => !used.has(i) && !(b && qx > b.x1 - 1.3 && qx < b.x2 + 1.3 && qz > b.z1 - 0.7 && qz < b.z2 + 0.7));
      if (slot < 0) continue; // bãi đầy: nhóm này đi bộ (gửi xe chỗ khác)
      const [sx, sz] = slots[slot];
      const color = COLORS[(id * 5) % COLORS.length];
      const rider = mode === 'moto' ? makePerson(LOOKS[id % LOOKS.length], 'none', adultShape(id * 3 + 1)) : null;
      const g = mode === 'moto' ? makeScooter(color, rider!) : makeCar(CAR_COLORS[(id * 5) % CAR_COLORS.length], CAR_KINDS[(id * 7) % CAR_KINDS.length]);
      // Chạy trên đường tới đầu bãi → rẽ vào lối đi dọc bãi → quay đầu xe vào tường quán
      const aisle = this.aisle[mode];
      const path: P[] =
        mode === 'moto'
          ? [[aisle + 12, lanes[1]], [aisle, lanes[1]], [aisle, sz], [sx, sz]]
          : this.d.grassLot
            ? [[sx - 14, lanes[0]], [sx - 4, lanes[0]], [sx, sz]]
            : [[aisle - 12, lanes[0]], [aisle, lanes[0]], [aisle, sz], [sx, sz]];
      const ride: GuestRide = { g, rider, mode, slot, path, phase: instant ? 'parked' : 'arrive', heading: 0 };
      const start = instant ? path[path.length - 1] : path[0];
      g.position.set(start[0], 0, start[1]);
      ride.heading = instant ? parkedHeading(mode) : mode === 'moto' ? Math.PI : 0;
      g.rotation.y = ride.heading;
      if (instant) ride.path = [];
      else ride.path.shift();
      if (rider) rider.visible = !instant;
      this.root.add(g);
      this.rides.set(id, ride);
    }
    // Nhóm đã ra về hết người: xe lùi ra đường rồi chạy mất
    const alive = new Set(parties);
    for (const [id, ride] of this.rides) {
      if (ride.phase !== 'parked' || alive.has(id) || present.has(id)) continue;
      const aisle = this.aisle[ride.mode];
      const pz = ride.g.position.z;
      const px = ride.g.position.x;
      ride.path =
        ride.mode === 'moto'
          ? [[aisle, pz], [aisle, lanes[0]], [aisle + 16, lanes[0]]]
          : this.d.grassLot
            ? [[px + 4, lanes[0]], [px + 30, lanes[0]]] // ô tô đậu vỉa hè: chạy thẳng xuống đường đi tiếp
            : [[aisle, pz], [aisle, lanes[1]], [aisle - 16, lanes[1]]];
      ride.phase = 'leave';
      if (ride.rider) ride.rider.visible = true;
    }
    for (const [id, ride] of this.rides) {
      if (ride.phase === 'parked') continue;
      let budget = DRIVE * dt;
      while (budget > 0 && ride.path.length) {
        const [tx, tz] = ride.path[0];
        const p = ride.g.position;
        const dx = tx - p.x;
        const dz = tz - p.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 1e-6) {
          ride.path.shift();
          continue;
        }
        const want = Math.atan2(-dz, dx);
        let diff = want - ride.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        ride.heading += diff * Math.min(1, dt * 8);
        ride.g.rotation.y = ride.heading;
        const step = Math.min(dist, budget);
        p.x += (dx / dist) * step;
        p.z += (dz / dist) * step;
        budget -= step;
        if (step >= dist) ride.path.shift();
      }
      if (ride.rider) animatePerson(ride.rider, t, { sit: true, ride: true });
      if (!ride.path.length) {
        if (ride.phase === 'arrive') {
          ride.phase = 'parked';
          ride.heading = parkedHeading(ride.mode);
          ride.g.rotation.y = ride.heading;
          if (ride.rider) ride.rider.visible = false;
        } else {
          this.root.remove(ride.g);
          this.rides.delete(id);
        }
      }
    }
    // Xe chạy qua
    for (const v of this.through) {
      v.g.position.x += v.dir * THROUGH * dt;
      if (v.g.position.x > ROAD_HALF) v.g.position.x = -ROAD_HALF;
      if (v.g.position.x < -ROAD_HALF) v.g.position.x = ROAD_HALF;
      for (const w of v.wheels) w.rotation.y += THROUGH * dt * 3;
      v.g.position.y = Math.abs(Math.sin(t * 14 + v.g.position.x)) * 0.012;
      idleShake(v.g, t); // bán tải đang chạy thì rung máy (xe đậu bãi không rung)
      if (v.rider) animatePerson(v.rider, t, { sit: true, ride: true });
    }
    setVehicleLights(night);
    for (const l of this.streetLights) l.intensity = night * 14;
    // Bác bảo vệ: xe máy đang vào bãi thì quay ra vẫy tay chỉ chỗ; rảnh thì đứng ngó đường
    const busy = [...this.rides.values()].some((r) => r.mode === 'moto' && r.phase !== 'parked');
    const face = busy ? 1.2 : 0.4 + Math.sin(t * 0.3) * 0.5;
    if (this.guard) {
      this.guard.rotation.y += (face - this.guard.rotation.y) * Math.min(1, dt * 3);
      animatePerson(this.guard, t, { wave: busy ? 1 : 0 });
      this.guardTalk?.update(t, busy);
    }
  }
}

/**
 * Minibus du lịch 16 chỗ (chạy theo +x): mũi xe dốc, kính chắn gió lớn, dãy cửa sổ hai bên, cửa trượt phía vỉa hè (−z),
 * sọc cam + xanh ngọc dọc thân, cục lạnh trên nóc, chữ "DU LỊCH" bên hông phía đường.
 */
export function makeMinibus(parent: THREE.Object3D | null = null): { g: THREE.Group; wheels: THREE.Object3D[] } {
  const g = group(parent);
  const w = 1.6;
  const white = 0xf6f3ec;
  mesh(g, side([[-2.2, 0.36], [2.2, 0.36], [2.24, 0.78], [2.1, 0.98], [1.7, 1.12], [1.2, 1.98], [1.05, 2.04], [-2.1, 2.04], [-2.2, 1.94]], w), white);
  slopeGlass(g, [1.7, 1.12], [1.2, 1.98], w - 0.2);
  // Cửa sổ: ghế lái (vát theo kính trước) + 4 ô khoang khách
  sideGlass(g, [[1.0, 1.24], [1.56, 1.24], [1.18, 1.86], [1.0, 1.86]], w + 0.02);
  for (const [a, b] of [[0.25, 0.86], [-0.45, 0.15], [-1.15, -0.55], [-1.98, -1.25]]) sideGlass(g, [[a, 1.24], [b, 1.24], [b, 1.86], [a, 1.86]], w + 0.02);
  mesh(g, G.box(0.02, 0.55, w - 0.3), GLASS, { p: [-2.21, 1.55, 0], cast: false }); // kính sau
  // Sọc dọc thân
  mesh(g, G.box(4.3, 0.14, w + 0.02), 0xf28c28, { p: [-0.05, 0.82, 0], cast: false });
  mesh(g, G.box(4.3, 0.05, w + 0.02), 0x3fb6a8, { p: [-0.05, 0.95, 0], cast: false });
  mesh(g, G.box(4.42, 0.16, w + 0.02), TRIM, { p: [0, 0.44, 0], cast: false }); // ốp gầm
  // Cửa trượt phía vỉa hè: tấm cửa, kính trên, tay nắm, ray trượt
  const dz = -(w / 2 + 0.012);
  mesh(g, G.box(0.62, 1.4, 0.02), 0xe9e4d8, { p: [0.62, 1.12, dz] });
  mesh(g, G.box(0.5, 0.5, 0.025), GLASS, { p: [0.62, 1.56, dz], cast: false });
  mesh(g, G.box(0.12, 0.03, 0.03), CHROME, { p: [0.4, 1.12, dz - 0.01], cast: false });
  mesh(g, G.box(1.6, 0.025, 0.03), TRIM, { p: [-0.1, 1.2, dz], cast: false });
  // Nóc: cục lạnh + thanh giá
  mesh(g, G.box(1.1, 0.16, 0.9), 0xdcd6cb, { p: [-0.6, 2.12, 0] });
  for (let i = 0; i < 4; i++) mesh(g, G.box(0.9, 0.02, 0.1), 0xb8b2a6, { p: [-0.6, 2.21, -0.3 + i * 0.2], cast: false });
  for (const s of [-1, 1]) mesh(g, G.box(2.8, 0.04, 0.04), TRIM, { p: [-0.5, 2.08, s * (w / 2 - 0.08)] });
  carTrim(g, { front: 2.24, back: -2.2, w, lightY: 0.74, bumperY: 0.44, mirror: [1.62, 1.4, w / 2 + 0.08], grille: 0.2 });
  const sign = signText('DU LỊCH', '#e2703a', 1.6, 0.3);
  sign.position.set(-0.5, 1.08, w / 2 + 0.02);
  g.add(sign);
  const wheels: THREE.Object3D[] = [];
  for (const x of [-1.4, 1.3]) for (const z of [-0.78, 0.78]) wheels.push(wheel(g, x, z, 0.36, 0.22));
  return { g, wheels };
}

/** Bác bảo vệ bãi giữ xe: áo xanh nhạt, mũ kê-pi xanh đậm, cầu vai, thắt lưng, còi vàng. */
export function makeGuard(): THREE.Group {
  const p = makePerson({ shirt: 0x9cc3e6, hair: 0x9a948c, skin: 0xe8b88a }, 'none', { build: 'elder', width: 1.15, hair: 'short' });
  const rig = p.userData.rig;
  const cap = group(rig.head, { p: [0, 0.3, 0.01] });
  mesh(cap, G.cyl(0.25, 0.23, 0.12, 14), 0x23304a, { p: [0, 0.04, 0] });
  mesh(cap, G.cyl(0.28, 0.28, 0.03, 16), 0x23304a, { p: [0, 0.11, 0.02] });
  mesh(cap, G.box(0.24, 0.025, 0.12), 0x111111, { p: [0, -0.02, 0.24], r: [0.25, 0, 0] });
  mesh(cap, G.box(0.08, 0.06, 0.02), 0xf2c14e, { p: [0, 0.05, 0.245], cast: false });
  for (const side of [-1, 1]) mesh(rig.body, G.box(0.1, 0.03, 0.16), 0x23304a, { p: [side * 0.2, 0.47, 0] }); // cầu vai
  mesh(rig.body, G.box(0.42, 0.05, 0.3), 0x2a2d35, { p: [0, -0.02, 0] }); // thắt lưng
  mesh(rig.body, G.box(0.05, 0.12, 0.02), 0xf2c14e, { p: [0.12, 0.33, 0.215], cast: false }); // còi
  return p;
}

/** Chữ sơn trắng nằm trên mặt đường (cỡ chữ ~0.9 m), hơi mờ như sơn đã cũ. */
function roadText(text: string): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(245,245,240,0.92)';
  g.font = 'bold 96px "Noto Sans JP", "Noto Sans KR", "Malgun Gothic", "Yu Gothic", "Meiryo", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 256, 68, 500);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const w = Math.min(4.2, 0.95 * text.length);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.userData.keep = true;
  return m;
}

/** Chữ trên bảng cột điện: tên phố, khu phố, số cột. */
const PLATES = ['本町通', '中央三丁目', '桜坂', '駅前通', '緑町 3-07', '旭町'];
const PLATES_KR = ['중앙로', '벚꽃길', '역앞길', '한빛동', '종로 3-07', '새마을길'];

/**
 * Bảng chữ gắn cột điện: bảng dọc nền trắng chữ xanh đậm (chữ xếp dọc), hoặc biển 止まれ tam giác ngược nền đỏ chữ trắng.
 */
function textPlate(text: string, w: number, h: number, stop = false): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = stop ? 256 : 96;
  c.height = stop ? 224 : 384;
  const g = c.getContext('2d')!;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (stop) {
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(4, 6);
    g.lineTo(252, 6);
    g.lineTo(128, 218);
    g.closePath();
    g.fill();
    g.fillStyle = '#d23a32';
    g.beginPath();
    g.moveTo(22, 18);
    g.lineTo(234, 18);
    g.lineTo(128, 200);
    g.closePath();
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = 'bold 46px "Noto Sans JP", "Noto Sans KR", "Malgun Gothic", "Yu Gothic", "Meiryo", sans-serif';
    g.fillText(text, 128, 70, 170);
  } else {
    g.fillStyle = '#f4f2ec';
    g.fillRect(0, 0, 96, 384);
    g.strokeStyle = '#2f4f8f';
    g.lineWidth = 6;
    g.strokeRect(5, 5, 86, 374);
    g.fillStyle = '#1f3a7a';
    const chars = [...text.replace(/ /g, '')];
    const size = Math.min(64, 340 / chars.length);
    g.font = `bold ${size}px "Noto Sans JP", "Noto Sans KR", "Malgun Gothic", "Yu Gothic", "Meiryo", sans-serif`;
    chars.forEach((ch, i) => g.fillText(ch, 48, 22 + size / 2 + i * size));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  m.userData.keep = true;
  return m;
}

/** Cổng torii: hai cột son đỏ trên chân đen, xà nuki, xà kasagi đen hai đầu cong vểnh, bảng tên giữa (rộng ~2.6 m, cao ~3.4 m). */
export function makeTorii(): THREE.Group {
  const g = group(null);
  const red = 0xe0452b;
  for (const sx of [-1, 1]) {
    mesh(g, G.cyl(0.2, 0.2, 0.45, 12), 0x1f1f22, { p: [sx * 1.05, 0.22, 0] }); // chân đen
    mesh(g, G.cyl(0.15, 0.17, 3.0, 12), red, { p: [sx * 1.05, 1.9, 0] });
  }
  mesh(g, G.box(2.7, 0.18, 0.2), red, { p: [0, 2.75, 0] }); // nuki
  mesh(g, G.box(3.0, 0.2, 0.3), red, { p: [0, 3.25, 0] }); // shimaki
  mesh(g, G.box(3.4, 0.16, 0.36), 0x1f1f22, { p: [0, 3.43, 0] }); // kasagi đen
  for (const sx of [-1, 1]) mesh(g, G.box(0.5, 0.14, 0.36), 0x1f1f22, { p: [sx * 1.8, 3.5, 0], r: [0, 0, sx * 0.28] }); // đầu vểnh
  mesh(g, G.box(0.18, 0.5, 0.18), red, { p: [0, 3.0, 0] }); // trụ giữa
  const plate = textPlate('奉納', 0.26, 0.5);
  plate.position.set(0, 3.0, 0.1);
  g.add(plate);
  return g;
}

/** Cây đào: thân nâu sẫm cong nhẹ, tán gồm nhiều cụm hoa hồng nhạt / hồng đậm, vài cánh rơi dưới gốc. */
export function makeSakura(seed: number): THREE.Group {
  let n = seed * 9301 + 49297;
  const rnd = () => ((n = (n * 9301 + 49297) % 233280) / 233280);
  const g = group(null);
  const bark = 0x4a3328;
  mesh(g, G.cyl(0.12, 0.18, 1.8, 8), bark, { p: [0, 0.9, 0], r: [0, 0, 0.08] });
  for (const sx of [-1, 1]) mesh(g, G.cyl(0.06, 0.09, 1.1, 6), bark, { p: [sx * 0.35, 2.0, 0], r: [0, 0, -sx * 0.7] });
  const pinks = [0xf7c6d6, 0xf2a7c0, 0xfbdbe6, 0xee93b2];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rnd();
    const rr = i === 0 ? 0 : 0.55 + rnd() * 0.45;
    mesh(g, G.ico(0.55 + rnd() * 0.3, 1), pinks[i % pinks.length], { p: [Math.cos(a) * rr, 2.6 + rnd() * 0.6, Math.sin(a) * rr * 0.8] });
  }
  for (let i = 0; i < 10; i++) mesh(g, G.box(0.07, 0.005, 0.05), pinks[i % 4], { p: [(rnd() - 0.5) * 2.2, 0.01, (rnd() - 0.5) * 1.6], r: [0, rnd() * 3, 0], cast: false });
  return g;
}

/**
 * Cổng hanok (Hàn): hai cột gỗ nâu sẫm trên chân đá, xà ngang + dãy đầu kèo, mái ngói âm dương xám đen cong vểnh hai đầu,
 * nóc ngói có hai khối đầu nóc; hai bên là đoạn tường đá xám viền vữa trắng, trên đỉnh lợp ngói (rộng ~2.6 m, cao ~3.5 m).
 */
export function makeHanokGate(): THREE.Group {
  const g = group(null);
  const wood = 0x4a3426;
  const tile = 0x5a5e63;
  for (const sx of [-1, 1]) {
    mesh(g, G.box(0.36, 0.2, 0.36), 0xb8b2a6, { p: [sx * 1.05, 0.1, 0] }); // chân đá
    mesh(g, G.box(0.24, 2.6, 0.24), wood, { p: [sx * 1.05, 1.5, 0] });
  }
  mesh(g, G.box(2.5, 0.22, 0.26), wood, { p: [0, 2.7, 0] }); // xà ngang
  for (let i = 0; i < 9; i++) mesh(g, G.box(0.08, 0.08, 0.9), 0x6a4a34, { p: [-1.2 + i * 0.3, 2.86, 0] }); // đầu kèo
  // Mái: hai mặt dốc, đầu mái vểnh
  for (const sz of [-1, 1]) {
    mesh(g, G.box(3.3, 0.1, 0.95), 0x3f4246, { p: [0, 3.08, sz * 0.42], r: [sz * 0.42, 0, 0] });
    for (let i = 0; i < 12; i++) mesh(g, G.cyl(0.055, 0.055, 0.95, 6), tile, { p: [-1.55 + i * 0.28, 3.15, sz * 0.42], r: [Math.PI / 2 + sz * 0.42, 0, 0] }); // hàng ngói ống
  }
  for (const sx of [-1, 1]) mesh(g, G.box(0.55, 0.1, 1.5), 0x3f4246, { p: [sx * 1.75, 3.2, 0], r: [0, 0, sx * 0.3] }); // đầu mái vểnh
  mesh(g, G.box(3.0, 0.16, 0.24), 0x2f3236, { p: [0, 3.42, 0] }); // nóc
  for (const sx of [-1, 1]) mesh(g, G.box(0.28, 0.32, 0.3), 0x2f3236, { p: [sx * 1.38, 3.56, 0], r: [0, 0, sx * -0.2] }); // khối đầu nóc
  // Hai đoạn tường đá thấp hai bên
  for (const sx of [-1, 1]) {
    const w = group(g, { p: [sx * 1.7, 0, 0] });
    mesh(w, G.box(0.9, 1.5, 0.35), 0xd8d4cc, { p: [0, 0.75, 0] });
    for (let r = 0; r < 5; r++)
      for (let c = 0; c < 2; c++) mesh(w, G.box(0.38, 0.24, 0.02), r % 2 ? 0xc4bfb5 : 0xcbc6bc, { p: [-0.22 + c * 0.44 + (r % 2) * 0.04, 0.18 + r * 0.29, 0.18], cast: false });
    mesh(w, G.box(1.05, 0.12, 0.6), 0x3f4246, { p: [0, 1.56, 0] });
    for (let i = 0; i < 4; i++) mesh(w, G.cyl(0.05, 0.05, 0.6, 6), tile, { p: [-0.45 + i * 0.3, 1.64, 0], r: [Math.PI / 2, 0, 0] });
  }
  return g;
}

/** Phóng to cột điện kiểu Việt (cả dây) cho cao hơn nhà phố. */
const VIET_POLE_SCALE = 2.1;
/** Cột điện phố Nhật / Hàn cao thêm (m) để dây điện vắt ngang không che quán. */
const POLE_UP = 1.6;

/** Cột điện bê tông kiểu Việt Nam (gốc ở chân cột, cao ~7 m). */
export function makeVietPole(seed: number): THREE.Group {
  const g = group(null);
  const concrete = 0x9aa0a6;
  mesh(g, G.box(0.3, 7.0, 0.3), concrete, { p: [0, 3.5, 0], s: [1, 1, 1] });
  mesh(g, G.box(0.36, 0.5, 0.36), 0x80868c, { p: [0, 0.25, 0] }); // chân cột bám bẩn
  for (let k = 0; k < 10; k++) mesh(g, G.box(0.34, 0.03, 0.05), 0x6f757b, { p: [0, 1.6 + k * 0.32, -0.17], cast: false }); // bậc thang sau cột
  // Xà gỗ + sứ trắng ở đỉnh
  for (const y of [6.8, 6.3]) {
    mesh(g, G.box(1.6, 0.1, 0.12), 0x5a3e2b, { p: [0, y, 0.05] });
    for (const sx of [-0.7, -0.35, 0.35, 0.7]) mesh(g, G.cyl(0.04, 0.05, 0.14, 6), 0xf4f2ec, { p: [sx, y + 0.12, 0.05], cast: false });
  }
  for (const sx of [-1, 1]) mesh(g, G.box(0.05, 0.6, 0.05), 0x5a3e2b, { p: [sx * 0.4, 6.55, 0.05], r: [0, 0, sx * 0.6] }); // thanh chống chéo
  // Cụm 2 biến áp có vây tản nhiệt
  const tf = group(g, { p: [0, 5.3, 0.3] });
  mesh(tf, G.box(1.0, 0.08, 0.45), 0x5a3e2b, { p: [0, -0.35, 0] });
  for (const sx of [-0.25, 0.25]) {
    mesh(tf, G.cyl(0.2, 0.2, 0.55, 12), 0xa8adb2, { p: [sx, 0, 0] });
    for (let k = 0; k < 4; k++) mesh(tf, G.torus(0.2, 0.025, 4, 14), 0x8e9398, { p: [sx, -0.2 + k * 0.13, 0], r: [Math.PI / 2, 0, 0], cast: false });
    mesh(tf, G.cyl(0.04, 0.04, 0.16, 6), 0xf4f2ec, { p: [sx, 0.36, 0], cast: false });
  }
  // Hộp công tơ xám
  for (const [y, x] of [[3.6, 0.05], [3.0, -0.08], [2.4, 0.1]]) {
    mesh(g, G.box(0.36, 0.44, 0.18), 0x8d9196, { p: [x, y, 0.24] });
    mesh(g, G.box(0.24, 0.28, 0.01), 0x6c7075, { p: [x, y, 0.335], cast: false });
  }
  // Cuộn dây đen quấn rối quanh cột
  for (let k = 0; k < 5; k++) mesh(g, G.torus(0.26 + (k % 2) * 0.06, 0.02, 4, 16), 0x1e1e1e, { p: [0, 4.2 + k * 0.28 + (seed % 3) * 0.05, 0], r: [Math.PI / 2 + (k - 2) * 0.15, 0, k * 0.4], cast: false });
  mesh(g, G.torus(0.22, 0.02, 4, 14), 0x1e1e1e, { p: [0.15, 1.9, 0.2], r: [0.3, 0.4, 0], cast: false });
  // Đèn đường cần cong
  const lamp = group(g, { p: [0, 5.8, 0] });
  mesh(lamp, G.cyl(0.03, 0.03, 1.3, 6), 0x7a7f85, { p: [0, 0, 0.55], r: [Math.PI / 2 - 0.25, 0, 0] });
  mesh(lamp, G.box(0.16, 0.08, 0.34), 0x6a6f75, { p: [0, 0.12, 1.2] });
  mesh(lamp, G.box(0.12, 0.02, 0.26), 0xfff3c4, { p: [0, 0.07, 1.2], cast: false });
  // Tờ quảng cáo dán trên cột
  mesh(g, G.box(0.22, 0.3, 0.005), seed % 2 ? 0xf2e6a0 : 0xd6e4f2, { p: [0, 1.5, 0.153], cast: false });
  return g;
}
