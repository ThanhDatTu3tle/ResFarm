import * as THREE from 'three';
import type { Game } from '../../sim/game';
import { tableById, tablePos } from '../../sim/layout';
import { activeTables } from '../../sim/systems/customers';
import { isOpenAir, needsUmbrella, umbrellaRack, umbrellasOf } from '../../sim/systems/umbrellas';
import type { Env, Pick } from './stage';
import { bubbleSprite, G, group, mesh } from './toon';

/**
 * Dù che mưa của quán lề đường: dù gấp gọn cất sau chồng bàn ghế (chỗ `umbrellaStash`), bong bóng ☂️ ở đó để bấm;
 * bồi bàn đẩy dù ra bàn (dù gấp đi trước mặt) rồi bung, hết mưa thì gấp lại đẩy về. Hình chỉ đọc state (service.ts quản việc).
 */

const COLORS = [0xe0553c, 0xf0b43a, 0x4aa3b8, 0x7bb661];

/** Dù: kích thước tán `open` 0 (gấp thành cây dài) → 1 (bung hết). Gốc ở chân cột, cao ~2.4. */
function makeParasol(color: number, arm = 0): { g: THREE.Group; canopy: THREE.Group } {
  const g = new THREE.Group();
  mesh(g, G.cyl(0.05, 0.07, 2.35, 8), 0x8a6a45, { p: [0, 1.18, 0] });
  mesh(g, G.cyl(0.22, 0.28, 0.07, 10), 0x6e6a64, { p: [0, 0.04, 0] }); // đế
  const canopy = group(g, { p: [0, 2.3, 0] });
  g.userData.arm = arm;
  if (arm) mesh(g, G.box(arm, 0.05, 0.05), 0x8a6a45, { p: [-arm / 2, 2.28, 0] }); // tay đỡ nối cột sang tán
  mesh(canopy, G.cone(1, 0.55, 8), color, { p: [0, 0.2, 0] });
  mesh(canopy, G.cone(0.62, 0.4, 8), 0xfff1d0, { p: [0, 0.34, 0], s: [1, 1, 1] }); // vành sọc kem
  mesh(canopy, G.sphere(0.07, 8, 6), 0x6e4a2a, { p: [0, 0.52, 0] });
  return { g, canopy };
}

/** Đặt độ bung của tán dù. */
function setOpen(p: { g: THREE.Group; canopy: THREE.Group }, k: number, radius: number): void {
  const w = 0.12 + 0.88 * k;
  p.canopy.scale.set(radius * w, 1 + (1 - k) * 0.9, radius * w);
  p.canopy.position.x = -(p.g.userData.arm ?? 0) * k;
  p.canopy.position.y = 2.3 - (1 - k) * 0.45;
}

interface TableView {
  g: THREE.Group;
  p: { g: THREE.Group; canopy: THREE.Group };
  k: number;
  radius: number;
  retiring: boolean;
}

export class UmbrellaView {
  private views = new Map<string, TableView>();
  private stash = group(null);
  private stashKey = '';
  private bubble: THREE.Sprite | null = null;
  private carried: { g: THREE.Group; p: ReturnType<typeof makeParasol> } | null = null;
  private first = true;

  constructor(
    private root: THREE.Object3D,
    private game: Game,
    private wx: (x: number) => number,
    private wz: (y: number) => number,
    private waiter: () => THREE.Object3D | null,
  ) {
    root.add(this.stash);
  }

  update(env: Env, dt: number): void {
    const { state, ctx } = this.game;
    const on = isOpenAir(ctx);
    this.stash.visible = on;
    if (!on) {
      for (const v of this.views.values()) v.g.visible = false;
      if (this.carried) this.carried.g.visible = false;
      return;
    }
    const u = umbrellasOf(state.restaurant);
    const task = state.restaurant.waiter.tasks[0];
    const pushing = task?.kind === 'umbrella' && task.got ? task : null;

    // --- Dù đang đẩy theo bồi bàn (gấp gọn, đi trước mặt) ---
    const w = this.waiter();
    if (pushing && w) {
      if (!this.carried) {
        const p = makeParasol(COLORS[0]);
        setOpen(p, 0, 1);
        this.carried = { g: p.g, p };
        p.g.rotation.x = -0.12;
        w.add(p.g);
        p.g.position.set(0.05, 0, 0.75);
      }
      this.carried.g.visible = true;
      this.carried.g.position.y = Math.abs(Math.sin(env.t * 9)) * 0.03; // lọc cọc theo bước đẩy
    } else if (this.carried) this.carried.g.visible = false;

    // --- Chỗ cất: dù gấp dựa vào chồng bàn ghế ---
    const free = Math.max(0, u.owned - u.open.length - (pushing ? 1 : 0));
    const key = `${free}`;
    const at = umbrellaRack(ctx);
    this.stash.position.set(this.wx(at.x), 0, this.wz(at.y));
    if (key !== this.stashKey) {
      this.stashKey = key;
      this.stash.clear();
      this.bubble = null;
      for (let i = 0; i < free; i++) {
        const p = makeParasol(COLORS[i % COLORS.length]);
        setOpen(p, 0, 1);
        p.g.position.set(i * 0.2 - Math.min(free, 6) * 0.1, 0, i * 0.05);
        p.g.rotation.z = 0.1 + (i % 2) * 0.05;
        this.stash.add(p.g);
      }
      // Vùng bấm quanh chỗ cất (kể cả khi chưa có dù nào - để bấm mua)
      const hit = mesh(this.stash, G.cyl(0.7, 0.7, 2.4, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), { p: [0, 1.2, 0], cast: false, receive: false });
      hit.userData.isHit = true;
      this.stash.userData.pick = { type: 'umbrella', id: 'stash' } satisfies Pick;
    }
    // Bong bóng ☂️: mưa (đem dù ra / mua dù) hoặc hết mưa mà còn dù dựng (thu dù về)
    const raining = needsUmbrella(ctx);
    const want = raining || u.open.length > 0 || pushing != null;
    const label = raining ? (u.owned > u.open.length + (pushing ? 1 : 0) ? '⛱️' : '💰') : '⛱️';
    // Đã mua đủ dù cho mọi bàn thì không còn gì để mua: bỏ bong bóng túi tiền
    const full = label === '💰' && u.owned >= activeTables(ctx).filter((t) => !t.takeaway).length;
    if (want && !pushing && !full) {
      if (!this.bubble || this.bubble.userData.label !== label) {
        if (this.bubble) this.stash.remove(this.bubble);
        this.bubble = bubbleSprite([label], 0.7);
        this.bubble.userData.label = label;
        this.bubble.userData.base = this.bubble.scale.clone();
        this.bubble.position.set(0, 2.6, 0);
        this.stash.add(this.bubble);
      }
      this.bubble.visible = true;
      this.bubble.scale.copy(this.bubble.userData.base).multiplyScalar(1 + Math.max(0, Math.sin(env.t * 6)) * 0.15);
    } else if (this.bubble) this.bubble.visible = false;

    // --- Dù ở bàn: bung dần khi mới dựng, gấp dần rồi biến mất khi thu ---
    for (const id of u.open) {
      let v = this.views.get(id);
      const t = tableById(ctx, id);
      if (!t) continue;
      if (!v) {
        // Cột dù cắm bên cạnh bàn (không xuyên qua mặt bàn), tay đỡ đưa tán ra che giữa bàn
        const arm = t.w / 55 / 2 + 0.3;
        const p = makeParasol(COLORS[this.views.size % COLORS.length], arm);
        const g = group(this.root);
        g.add(p.g);
        const radius = t.seats >= 4 ? 1.75 : 1.4;
        v = { g, p, k: this.first ? 1 : 0, radius, retiring: false };
        this.views.set(id, v);
        setOpen(p, v.k, radius);
        g.userData.pick = { type: 'table', id } satisfies Pick;
      }
      const at = tablePos(ctx, t);
      v.g.position.set(this.wx(at.x) + t.w / 55 / 2 + 0.3, 0, this.wz(at.y));
      v.g.visible = true;
      v.retiring = false;
    }
    for (const [id, v] of this.views) {
      const open = u.open.includes(id);
      const target = open ? 1 : 0;
      v.k += Math.sign(target - v.k) * Math.min(Math.abs(target - v.k), dt * 1.4);
      setOpen(v.p, v.k, v.radius);
      if (!open && v.k <= 0.001) {
        this.root.remove(v.g);
        this.views.delete(id);
      }
    }
    this.first = false;
    void activeTables;
  }
}
