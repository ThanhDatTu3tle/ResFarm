import * as THREE from 'three';
import type { Game } from '../../sim/game';
import { stallRectOf, tableById, tablePos } from '../../sim/layout';
import { activeTables } from '../../sim/systems/customers';
import { hasUmbrella, isOpenAir, needsUmbrella, roofed, stallOfUmbrellaId, stallUmbrellaId, stallRainedOut, umbrellaRack, umbrellasOf } from '../../sim/systems/umbrellas';
import type { Env, Pick } from './stage';
import { bubbleSprite, G, group, mesh } from './toon';

/**
 * Dù che mưa của quán lề đường: dù gấp gọn cất sau chồng bàn ghế (chỗ `umbrellaStash`), bong bóng ☂️ ở đó để bấm;
 * bồi bàn đẩy dù ra bàn (dù gấp đi trước mặt) rồi bung, hết mưa thì gấp lại đẩy về. Hình chỉ đọc state (service.ts quản việc).
 */

const COLORS = [0xe0553c, 0xf0b43a, 0x4aa3b8, 0x7bb661];

/** Dù: kích thước tán `open` 0 (gấp thành cây dài) → 1 (bung hết). Gốc ở chân cột, cao ~2.4. */
/** `h` = cao cột (m), `tall` = độ vút của tán (1 = dẹt như dù bàn; dù quầy cao hơn, tán nhọn hơn cho đỡ bè). */
function makeParasol(color: number, arm = 0, h = 2.35, tall = 1): { g: THREE.Group; canopy: THREE.Group } {
  const g = new THREE.Group();
  g.userData.h = h;
  g.userData.tall = tall;
  mesh(g, G.cyl(0.05, 0.07, h, 8), 0x8a6a45, { p: [0, h / 2 + 0.01, 0] });
  mesh(g, G.cyl(0.22, 0.28, 0.07, 10), 0x6e6a64, { p: [0, 0.04, 0] }); // đế
  const canopy = group(g, { p: [0, h - 0.05, 0] });
  g.userData.arm = arm;
  if (arm) g.userData.armMesh = mesh(g, G.box(1, 0.05, 0.05), 0x8a6a45, { p: [-arm / 2, h - 0.07, 0], s: [arm, 1, 1] }); // tay đỡ nối cột sang tán
  mesh(canopy, G.cone(1, 0.55, 8), color, { p: [0, 0.2, 0] });
  mesh(canopy, G.cone(0.62, 0.4, 8), 0xfff1d0, { p: [0, 0.34, 0], s: [1, 1, 1] }); // vành sọc kem
  mesh(canopy, G.sphere(0.07, 8, 6), 0x6e4a2a, { p: [0, 0.52, 0] });
  return { g, canopy };
}

/**
 * Dù lệch tâm (dù cần) cho quầy bếp / quầy line của xe ốc: cột đứng bên cạnh quầy, tay đỡ vươn ngang qua đầu, tán vuông
 * hai tầng (mái chính dẹt + nắp thông gió trên đỉnh). Tán dựng sẵn nửa cạnh = 1 để `setOpen` co giãn theo bán kính.
 * `userData.armMesh` / `brace`: tay đỡ + thanh chống, độ dài chỉnh theo khoảng cách cột - tâm tán mỗi khung hình (`fitArm`).
 */
function makeCantilever(color: number, h = 3.3): { g: THREE.Group; canopy: THREE.Group } {
  const g = new THREE.Group();
  g.userData.h = h;
  g.userData.tall = 1;
  const bronze = 0x8a6a45;
  const dark = new THREE.Color(color).multiplyScalar(0.72).getHex();
  // Đế đá + cột
  mesh(g, G.box(0.95, 0.09, 0.95), 0x9a9da2, { p: [0, 0.045, 0] });
  mesh(g, G.box(0.5, 0.07, 0.5), 0x7d8086, { p: [0, 0.12, 0] });
  mesh(g, G.cyl(0.065, 0.085, h - 0.1, 6), bronze, { p: [0, (h - 0.1) / 2 + 0.01, 0] });
  mesh(g, G.box(0.2, 0.18, 0.2), 0x6a5238, { p: [0, h * 0.62, 0] }); // khoá cột
  mesh(g, G.box(0.2, 0.2, 0.2), 0x6a5238, { p: [0, h - 0.2, 0] }); // đầu cột
  const arm = mesh(g, G.box(1, 0.08, 0.1), bronze, { p: [-0.5, h - 0.2, 0] });
  const brace = mesh(g, G.box(1, 0.05, 0.06), 0x6a5238, { p: [-0.4, h - 0.6, 0], r: [0, 0, 0.55] });
  g.userData.armMesh = arm;
  g.userData.brace = brace;
  const canopy = group(g, { p: [0, h - 0.05, 0] });
  mesh(canopy, G.cone(1.414, 0.55, 4), color, { p: [0, 0.2, 0], r: [0, Math.PI / 4, 0] }); // mái vuông
  mesh(canopy, G.box(2.02, 0.06, 2.02), dark, { p: [0, -0.1, 0] }); // viền dưới
  mesh(canopy, G.box(0.6, 0.16, 0.6), dark, { p: [0, 0.5, 0] }); // nắp thông gió
  mesh(canopy, G.cone(0.52, 0.2, 4), color, { p: [0, 0.68, 0], r: [0, Math.PI / 4, 0] });
  mesh(canopy, G.sphere(0.06, 6, 5), 0x6e4a2a, { p: [0, 0.82, 0] });
  return { g, canopy };
}

/** Chỉnh tay đỡ của dù cần cho vừa khoảng cách từ cột tới tâm tán. */
function fitArm(p: { g: THREE.Group }, arm: number): void {
  p.g.userData.arm = arm;
  const a = p.g.userData.armMesh as THREE.Object3D | undefined;
  const b = p.g.userData.brace as THREE.Object3D | undefined;
  if (a) {
    a.scale.x = arm;
    a.position.x = -arm / 2;
  }
  if (b) {
    const len = Math.min(arm * 0.5, 1.1);
    b.scale.x = len;
    b.position.x = -len * 0.31;
    b.position.y = (p.g.userData.h ?? 3.3) - 0.2 - len * 0.39;
    b.rotation.z = -0.9;
  }
}

/** Đặt độ bung của tán dù. */
function setOpen(p: { g: THREE.Group; canopy: THREE.Group }, k: number, radius: number): void {
  const w = 0.12 + 0.88 * k;
  p.canopy.scale.set(radius * w, (p.g.userData.tall ?? 1) * (1 + (1 - k) * 0.9), radius * w);
  p.canopy.position.x = -(p.g.userData.arm ?? 0) * k;
  p.canopy.position.y = (p.g.userData.h ?? 2.35) - 0.05 - (1 - k) * 0.45;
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
  /** Bong bóng ☂️ báo quầy bếp / quầy line (xe ốc) đang dầm mưa chưa có dù. */
  private warn = new Map<string, THREE.Sprite>();
  /** Bong bóng ⛱️ ở từng bàn ngoài mưa chưa có dù. */
  private warnTable = new Map<string, THREE.Sprite>();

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
    const label = '⛱️';
    // Chỉ hiện khi còn dù để đem ra (mưa) hoặc còn dù đang dựng cần thu về; chưa mua dù thì không có bong bóng
    if (want && !pushing && (free > 0 || u.open.length > 0)) {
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
      const unit = stallOfUmbrellaId(id);
      const sr = unit ? stallRectOf(ctx, unit) : null;
      const t = unit ? null : tableById(ctx, id);
      if (!t && !sr) continue;
      if (!v && sr) {
        // Dù lớn dựng trước quầy bếp / quầy line: cột ở giữa mép trước, tán che cả quầy
        // Dù quầy: cột cao, tán nhỏ hơn và vút hơn - che vừa phần bếp, không phủ kín cả quầy
        // Quầy bếp: dù cần đặc biệt; quầy line: dù thường như dù bàn ăn (cột bên cạnh + tay đỡ)
        const col = COLORS[this.views.size % COLORS.length];
        const p = unit === 'kitchen' ? makeCantilever(col) : makeParasol(col, 1);
        const g = group(this.root);
        g.add(p.g);
        v = { g, p, k: this.first ? 1 : 0, radius: 1.5, retiring: false };
        this.views.set(id, v);
      }
      if (sr && v) {
        // Cột đứng cạnh mép phải quầy (phía trước), tay đỡ vươn sang giữa quầy; tán vuông che phần bếp
        const cx = this.wx((sr.x1 + sr.x2) / 2);
        const half = Math.max(sr.x2 - sr.x1, sr.y2 - sr.y1) / 2 / 55;
        v.radius = unit === 'kitchen' ? 2.1 : Math.max(1.15, half * 0.95);
        // Quầy bếp: chân dù dời vào dưới tán (tiết kiệm chỗ). Quầy line: cột sát mép phải như dù bàn
        const px = unit === 'kitchen' ? cx + v.radius * 0.7 : this.wx(sr.x2) + 0.3;
        v.g.position.set(px, 0, this.wz(sr.y2) - 0.2);
        fitArm(v.p, px - cx);
        setOpen(v.p, v.k, v.radius);
        v.g.visible = true;
        v.retiring = false;
        continue;
      }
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
    // Quầy bếp / quầy line dầm mưa chưa có dù: bong bóng ☂️ nhấp nháy
    for (const unit of ['kitchen', 'line'] as const) {
      const r = stallRectOf(ctx, unit);
      let b = this.warn.get(unit);
      // Chỉ hiện khi còn dù chưa dựng để đem ra (bấm = đẩy dù tới quầy luôn)
      const pushingHere = ctx.state.restaurant.waiter.tasks.some((t) => t.kind === 'umbrella' && t.tableId === stallUmbrellaId(unit));
      const show = !!r && stallRainedOut(ctx, unit) && free > 0 && !pushingHere;
      if (show && !b) {
        b = bubbleSprite(['⛱️'], 0.7);
        b.userData.base = b.scale.clone();
        b.userData.pick = { type: 'umbrella', id: `stall:${unit}` } satisfies Pick;
        this.root.add(b);
        this.warn.set(unit, b);
      }
      if (!b) continue;
      b.visible = show;
      if (r && show) {
        b.position.set(this.wx((r.x1 + r.x2) / 2), 2.9, this.wz((r.y1 + r.y2) / 2));
        b.scale.copy(b.userData.base).multiplyScalar(1 + Math.max(0, Math.sin(env.t * 6)) * 0.15);
      }
    }
    // Bàn ngoài mưa (không dưới mái, chưa có dù): bong bóng ⛱️ - bấm = bồi bàn mang dù ra bàn đó
    const seen = new Set<string>();
    for (const t of activeTables(ctx)) {
      if (t.takeaway) continue;
      const pushingT = ctx.state.restaurant.waiter.tasks.some((k) => k.kind === 'umbrella' && k.tableId === t.id);
      const showT = needsUmbrella(ctx) && free > 0 && !pushingT && !roofed(ctx, t.id) && !hasUmbrella(ctx, t.id);
      let b = this.warnTable.get(t.id);
      if (showT && !b) {
        b = bubbleSprite(['⛱️'], 0.7);
        b.userData.base = b.scale.clone();
        b.userData.pick = { type: 'umbrella', id: t.id } satisfies Pick;
        this.root.add(b);
        this.warnTable.set(t.id, b);
      }
      if (!b) continue;
      seen.add(t.id);
      b.visible = showT;
      if (showT) {
        const at = tablePos(ctx, t);
        b.position.set(this.wx(at.x), 2.3, this.wz(at.y));
        b.scale.copy(b.userData.base).multiplyScalar(1 + Math.max(0, Math.sin(env.t * 6)) * 0.15);
      }
    }
    for (const [id, b] of this.warnTable) {
      if (!seen.has(id)) {
        this.root.remove(b);
        this.warnTable.delete(id);
      }
    }
    this.first = false;
  }
}
