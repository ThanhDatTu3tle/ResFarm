import * as THREE from 'three';
import { iconify } from './icons';
import { guideHtml } from './tutorial';
import { DEFAULT_LINE, type Content, type CountryId, type CuisineId, type ShopLineDef } from '../data';
import { esc } from './dom';
import { animatePerson, makeBush, makeTree } from './three/models';
import { makeOcCart, makeShopfront, shopkeeper } from './three/cuisine';
import { G, group, mesh, seeded } from './three/toon';
import { CrayonPass } from './three/crayon';
import { makeOwner } from './three/people';
import { makeStreetCart } from './three/street';
import { cleanOwner, DEFAULT_OWNER, DEFAULT_SHOP_NAME, OWNER_AGE, OWNER_HAIRS, OWNER_NAME_MAX, OWNER_OUTFITS, type OwnerProfile } from '../sim/state';

/**
 * MÀN HÌNH MỞ ĐẦU - logo + "Chơi tiếp" (khi có save hợp lệ) + "Ván mới".
 * Ván mới → chọn phong cách quán: 4 mặt tiền quán Nhật / Hàn / Việt / Ốc dựng 3D trên một con phố nhỏ,
 * mỗi quán một thẻ giới thiệu. Bấm thẻ (hoặc bấm vào quán) để xem gần, bấm "Chọn quán này" → chọn ông / bà chủ
 * (giới tính + tuổi 25..50, xem trước 3D đứng trước quán) → "Mở quán" để bắt đầu.
 * Có save mà chọn Ván mới thì hỏi lại trước khi xoá.
 * Cảnh 3D ở đây dùng renderer riêng và được huỷ hết trước khi game chạy (onStart).
 */

/** Quán Ốc không có sạp riêng ở màn mở đầu: xe ốc dạo đậu chung sạp lề đường với xe hủ tiếu, xe bánh mì (sạp Quán Việt). */
const slotOf = (id: CuisineId): CuisineId => (id === 'oc' ? 'vn' : id);
const SHOP_X: Record<CuisineId, number> = { jp: -8, kr: 0, vn: 8, oc: 8 };
const ORDER: CuisineId[] = ['jp', 'kr', 'vn'];

type Step = 'menu' | 'pick' | 'owner' | 'confirm';

/** Mô tả theo tuổi cho thẻ chọn chủ quán. */
function ageLabel(age: number): string {
  return age < 30 ? 'Trẻ trung, năng nổ' : age < 40 ? 'Chững chạc, từng trải' : age < 46 ? 'Vững vàng, chín chắn' : 'Có tuổi, hiền hậu';
}

/** Cờ vẽ bằng SVG (Windows không hiển thị emoji cờ). */
const FLAGS: Record<CuisineId, string> = {
  jp: '<svg viewBox="0 0 30 20"><rect width="30" height="20" fill="#fff"/><circle cx="15" cy="10" r="6" fill="#bc002d"/></svg>',
  kr: '<svg viewBox="0 0 30 20"><rect width="30" height="20" fill="#fff"/><path d="M10 10a5 5 0 0 1 10 0z" fill="#cd2e3a"/><path d="M10 10a5 5 0 0 0 10 0z" fill="#0047a0"/><g stroke="#000" stroke-width="1.2"><path d="M3 4l3-2M4 5.5l3-2M5 7l3-2M22 2l3 2M21 3.5l3 2M20 5l3 2M3 16l3 2M4 14.5l3 2M5 13l3 2M22 18l3-2M21 16.5l3-2M20 15l3-2"/></g></svg>',
  vn: '<svg viewBox="0 0 30 20"><rect width="30" height="20" fill="#da251d"/><path d="M15 4l1.76 5.4h5.68l-4.6 3.34 1.76 5.4L15 14.8l-4.6 3.34 1.76-5.4-4.6-3.34h5.68z" fill="#ff0"/></svg>',
  // Quán ốc: không phải cờ nước - huy hiệu vỏ ốc trên nền dù sọc
  oc: '<svg viewBox="0 0 30 20"><rect width="30" height="20" fill="#faf3e6"/><path d="M0 0h5v20H0zM10 0h5v20h-5zM20 0h5v20h-5z" fill="#e2473c"/><circle cx="15" cy="10" r="7" fill="#fff6e0" stroke="#c9762c" stroke-width="1.4"/><path d="M15 4.5a5.5 5.5 0 0 1 0 11a3.6 3.6 0 0 1 0-7.2a2 2 0 0 1 0 4" fill="none" stroke="#c9762c" stroke-width="1.3"/></svg>',
};

export function showTitle(root: HTMLElement, content: Content, opts: { hasSave: boolean; onStart: (cuisine: CuisineId | null, owner?: OwnerProfile, shopName?: string, start?: { line: string; cart: boolean }) => void }): void {
  root.innerHTML = iconify(`<div id="title">
    <canvas id="title-scene"></canvas>
    <div class="title-ui"></div>
  </div>`);
  const canvas = root.querySelector<HTMLCanvasElement>('#title-scene')!;
  const uiEl = root.querySelector<HTMLElement>('.title-ui')!;

  // ---------- Cảnh 3D ----------
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  const pass = new CrayonPass(renderer);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xbfe6ff);
  scene.fog = new THREE.Fog(0xbfe6ff, 30, 60);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9c9a0, 1.9));
  const sun = new THREE.DirectionalLight(0xfff2d6, 2.5);
  sun.position.set(-8, 16, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 12, bottom: -8 });
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);

  const rnd = seeded(5);
  mesh(scene, G.box(80, 0.4, 60), 0x8fd16a, { p: [0, -0.2, 0], cast: false });
  mesh(scene, G.box(60, 0.05, 3.2), 0x9aa0a8, { p: [0, 0.02, 4.4], cast: false }); // đường phố
  for (let x = -28; x <= 28; x += 2.4) mesh(scene, G.box(1.1, 0.06, 0.12), 0xf6f1e4, { p: [x, 0.04, 4.4], cast: false }); // vạch kẻ
  mesh(scene, G.box(60, 0.12, 1.4), 0xd8d2c6, { p: [0, 0.06, 2.3], cast: false }); // vỉa hè
  for (let x = -26; x <= 26; x += 3.4) makeTree(scene, { p: [x + rnd(), 0, -9 - rnd() * 3], s: 1.2 + rnd() * 0.6 });
  for (let i = 0; i < 8; i++) makeBush(scene, { p: [-16 + rnd() * 32, 0, 6.8 + rnd() * 1.5], s: 0.8 + rnd() * 0.5 });
  const clouds: THREE.Group[] = [];
  for (let i = 0; i < 6; i++) {
    const c = group(scene, { p: [-30 + i * 11, 12 + rnd() * 3, -20 - rnd() * 6] });
    for (let k = 0; k < 3; k++) mesh(c, G.sphere(1.4 + rnd(), 10, 8), 0xffffff, { p: [k * 1.6 - 1.6, rnd() * 0.5, 0], cast: false });
    clouds.push(c);
  }

  const shops = ORDER.map((id) => {
    // Quán Việt (hủ tiếu, bánh mì, ốc) khởi nghiệp bằng xe đẩy: dựng sạp lề đường (dù sọc, bàn nhựa) thay cho căn nhà, xe đặt dưới dù
    const street = id === 'vn' ? { sign: 'QUÁN VIỆT' } : undefined;
    const { g, glows, street: parts } = makeShopfront(id, { street });
    const holder = group(scene, { p: [SHOP_X[id], 0, 0] });
    holder.add(g);
    g.traverse((o) => (o.userData.pickCuisine = id));
    const keeper = shopkeeper(id);
    keeper.position.set(-1.2, 0.2, 1.4);
    keeper.rotation.y = 0.2;
    holder.add(keeper);
    return { id, holder, g, glows, keeper, parts, focusAt: -99 };
  });

  // Xe đẩy dưới dù sạp lề đường: hiện xe của dòng đang chọn; chưa chọn dòng nào của quán đó thì hiện xe dòng mặc định
  const carts = content.lines
    .all()
    .filter((l) => l.cart.ready && l.cart.kind)
    .map((l) => {
      const slot = slotOf(l.shop.cuisine);
      // Xe ốc dạo giữ mẫu xe inox tủ kính + bếp nướng của sạp quán ốc cũ
      const shop = shops.find((s) => s.id === slot)!;
      const oc = l.cart.kind === 'oc' ? makeOcCart() : null;
      const m = oc ?? makeStreetCart(l.cart.kind!);
      if (oc) shop.glows.push(...oc.glows);
      // Xe hủ tiếu / bánh mì (kiểu lề đường sát vỉa hè): xe ra phía trước; xe ốc dạo giữ chỗ cũ dưới dù
      m.g.position.set(oc ? -1.2 : -0.4, oc ? 0.2 : 0.22, oc ? -1.9 : 0.7);
      m.g.visible = false;
      shop.holder.add(m.g);
      return { id: l.id, slot, g: m.g, curb: !oc };
    });

  // Ông / bà chủ xem trước: đứng trước quán đang chọn (chỉ hiện ở bước chọn chủ quán)
  let owner: OwnerProfile = { ...DEFAULT_OWNER };
  let ownerModel: THREE.Group | null = null;
  const ownerHolder = group(scene);
  const rebuildOwner = () => {
    if (ownerModel) ownerHolder.remove(ownerModel);
    ownerModel = makeOwner(owner);
    ownerModel.scale.setScalar(1.5);
    ownerHolder.add(ownerModel);
  };
  rebuildOwner();
  /** Đã qua bước chọn chủ quán (hộp hỏi xoá ván cũ hiện trên bước đó). */
  let pickedOwner = false;
  /** Tên quán đặt ở bước chọn quán (trống = tên mặc định). */
  let shopName = '';

  // ---------- Trạng thái + giao diện ----------
  let step: Step = 'menu';
  /** Bấm mở quán mà chưa đặt tên chủ: ô tên đỏ + nhắc. */
  let nameError = false;
  let focus: CuisineId = 'vn';
  /** Dòng quán đang chọn (quốc gia → dòng quán); quán 3D được chọn theo phong cách quán của dòng đó. */
  let lineId = DEFAULT_LINE[focus];
  const lineDef = (): ShopLineDef => content.lines.get(lineId);
  /** Bắt đầu bằng xe đẩy khi dòng đó đã có cảnh xe đẩy. */
  const startsCart = () => !!lineDef().cart.ready;
  /** Tên chỗ bán lúc mở ván: xe đẩy hoặc quán. */
  const startName = () => (startsCart() ? lineDef().cart.name : content.cuisines.get(focus).name);
  /** Trang hướng dẫn đang mở (null = đóng). */
  let guide: number | null = null;
  // ?pick=oc: mở thẳng bước chọn quán (quay về từ màn xem trước - "Chọn quán khác"; bản dev dùng để chụp giao diện)
  // ?choose=oc: quay về từ xem trước - "Chọn quán này": sang luôn bước chọn chủ quán
  const query = new URLSearchParams(location.search);
  const pick = query.get('pick');
  if (pick && content.cuisines.has(pick)) [step, focus, lineId] = ['pick', pick as CuisineId, DEFAULT_LINE[pick as CuisineId]];
  const choose = query.get('choose');
  if (choose && content.cuisines.has(choose)) [step, focus, pickedOwner, lineId] = ['owner', choose as CuisineId, true, DEFAULT_LINE[choose as CuisineId]];
  // Kèm ?line=vn_banhmi: giữ đúng dòng quán đã chọn (quay về từ xem trước; bản dev dùng để chụp mô hình xe từng dòng)
  const pickLine = query.get('line');
  if (step !== 'menu' && pickLine && content.lines.has(pickLine)) [lineId, focus] = [pickLine, content.lines.get(pickLine).shop.cuisine];
  // Bỏ tham số khỏi thanh địa chỉ (tải lại trang thì về màn đầu như thường)
  if (!import.meta.env.DEV && (pick || choose)) history.replaceState(null, '', location.pathname);
  // Chỉ bản dev: ?owner=f35 mở thẳng bước chọn chủ quán (m / f + tuổi; kèm ?pick=oc để chọn quán)
  const devOwner = import.meta.env.DEV ? new URLSearchParams(location.search).get('owner') : null;
  if (devOwner) {
    const [ga, hair, outfit, name] = devOwner.split('-');
    owner = cleanOwner({ gender: ga.startsWith('f') ? 'female' : 'male', age: Number(ga.slice(1)) || 30, hair, outfit, name });
    rebuildOwner();
    step = 'owner';
    pickedOwner = true;
  }
  // Chỉ bản dev: ?guide=2 mở sẵn trang hướng dẫn số 2 (đếm từ 0)
  const devGuide = import.meta.env.DEV ? new URLSearchParams(location.search).get('guide') : null;
  if (devGuide != null) guide = Number(devGuide) || 0;
  const camPos = new THREE.Vector3(0, 7, 21);
  const camLook = new THREE.Vector3(0, 2, 0);

  /** Thẻ dòng quán: xe đẩy → quán; dòng chưa có cảnh xe đẩy thì vào thẳng quán. */
  const lineCard = (l: ShopLineDef) => {
    const c = content.cuisines.get(l.shop.cuisine);
    // Mỗi icon hiện một lần (nhiều món chung icon tô / ổ bánh mì / con ốc): gộp tên các món vào tooltip
    const byIcon = new Map<string, string[]>();
    for (const r of l.cart.ready ? l.cart.menu : c.showcase) {
      const d = content.recipes.get(r);
      byIcon.set(d.icon, [...(byIcon.get(d.icon) ?? []), d.name]);
    }
    const dishes = [...byIcon].map(([icon, names]) => ({ icon, name: names.join(', ') }));
    const path = l.cart.ready
      ? `<div class="cc-path"><span>${l.cart.icon} ${esc(l.cart.name)}</span><em>cấp ${l.shopLevel} →</em><span>🏠 ${esc(l.shop.name)}</span></div><p>${esc(l.cart.blurb)}</p>`
      : `<div class="cc-path"><span class="muted">${l.cart.icon} ${esc(l.cart.name)} · sắp có</span><em>→</em><span>🏠 ${esc(l.shop.name)}</span></div><p>${esc(c.blurb)}</p>`;
    return `<button class="cuisine-card${lineId === l.id ? ' on' : ''}" data-title="line:${l.id}" style="--accent:${c.accent}">
      <div class="cc-head"><span class="flag">${FLAGS[slotOf(l.shop.cuisine)]}</span><b>${esc(l.cart.ready ? l.cart.name : l.shop.name)}</b></div>
      ${path}
      <div class="cc-dishes">${dishes.map((d) => `<span title="${esc(d.name)}">${d.icon}</span>`).join('')}</div>
    </button>`;
  };
  const countryTabs = () =>
    `<div class="country-tabs">${content.countries
      .all()
      .map((k) => `<button class="chip${lineDef().country === k.id ? ' on' : ''}" data-title="country:${k.id}"><span class="flag">${FLAGS[k.id as CuisineId]}</span> ${esc(k.name)}</button>`)
      .join('')}</div>`;

  const render = () => {
    const c = content.cuisines.get(focus);
    uiEl.className = `title-ui step-${step}`;
    if (step === 'menu') {
      uiEl.innerHTML = iconify(`<div class="title-logo"><img class="logo-icon" src="./logo.svg" alt="" /><h1>Quán Nhà Vườn</h1><p>Nấu ăn · làm vườn · đón khách</p></div>
        <div class="title-menu">
          ${opts.hasSave ? `<button class="primary big" data-title="continue">▶ Chơi tiếp</button>` : ''}
          <button class="${opts.hasSave ? '' : 'primary '}big" data-title="new">✨ Ván mới</button>
          <button class="big guide-btn" data-title="guide:0">📘 Hướng dẫn chơi</button>
          ${opts.hasSave ? '' : `<p class="muted">Tiến trình tự lưu trong trình duyệt này.</p>`}
        </div>
        ${guide != null ? guideHtml(guide, (a) => ` data-title="${a}"`, opts.hasSave ? 'Xong' : 'Mở quán thôi!') : ''}`);
    } else if (step === 'owner' || (step === 'confirm' && pickedOwner)) {
      const female = owner.gender === 'female';
      uiEl.innerHTML = iconify(`<div class="pick-head"><button class="mini" data-title="back" aria-label="Quay lại">←</button><h2>Chọn ${female ? 'bà' : 'ông'} chủ quán</h2></div>
        <div class="owner-card">
          <p class="muted">${startsCart() ? `Bạn khởi nghiệp với ${esc(lineDef().cart.name)} bên lề đường - chăm chỉ lên cấp ${lineDef().shopLevel} là có tiền thuê mặt bằng, mở ${esc(lineDef().shop.name)}.` : `Bạn vào vai chủ ${esc(c.name)}: đi quanh quán, ra chợ, ra vườn trông coi mọi việc.`}</p>
          <div class="owner-gender">
            <button class="${female ? '' : 'on'}" data-title="gender:male">👨 Ông chủ</button>
            <button class="${female ? 'on' : ''}" data-title="gender:female">👩 Bà chủ</button>
          </div>
          <label class="owner-name${nameError ? ' invalid' : ''}"><span>Tên</span>
            <input type="text" maxlength="${OWNER_NAME_MAX}" value="${esc(owner.name)}" placeholder="Đặt tên ${female ? 'bà' : 'ông'} chủ…" data-name-input autocomplete="off" enterkeyhint="done">
          </label>
          <p class="owner-name-note${nameError ? ' bad-text' : ' muted'}" data-name-note>${nameError ? '⚠️ Bạn quên đặt tên rồi!' : 'Tên hiện trên đầu nhân vật.'} Tên chỉ đặt được một lần, vào game không đổi lại được.</p>
          <label class="owner-age"><span>Tuổi <b data-age>${owner.age}</b> · <em data-age-label>${ageLabel(owner.age)}</em></span>
            <input type="range" min="${OWNER_AGE.min}" max="${OWNER_AGE.max}" step="1" value="${owner.age}" data-age-input>
            <span class="owner-age-marks"><i>25</i><i>35</i><i>50</i></span>
          </label>
          <div class="owner-pick"><span>Kiểu tóc</span><div class="owner-chips">${OWNER_HAIRS.filter((h) => h.for.includes(owner.gender)).map((h) => `<button class="chip${owner.hair === h.id ? ' on' : ''}" data-title="hair:${h.id}">${esc(h.name)}</button>`).join('')}</div></div>
          <div class="owner-pick"><span>Quần áo</span><div class="owner-chips">${OWNER_OUTFITS.filter((o) => o.for.includes(owner.gender)).map((o) => `<button class="chip${owner.outfit === o.id ? ' on' : ''}" data-title="outfit:${o.id}">${esc(o.name)}</button>`).join('')}</div></div>
        </div>
        <div class="pick-foot"><span class="muted">Mỗi ván mới chọn lại được.</span>
          <button class="primary big" data-title="start" style="--accent:${c.accent}"><span class="flag">${FLAGS[slotOf(focus)]}</span> Mở ${esc(startName())}</button></div>
        ${step === 'confirm' ? confirmHtml(startName()) : ''}`);
    } else {
      uiEl.innerHTML = iconify(`<div class="pick-head"><button class="mini" data-title="back" aria-label="Quay lại">←</button><h2>Chọn quốc gia, chọn nghề</h2></div>
        ${countryTabs()}
        <div class="cuisine-cards">${content.lines.all().filter((l) => l.country === lineDef().country).map(lineCard).join('')}</div>
        <div class="pick-foot"><label class="owner-name shop-name-field"><span>🏠 Tên quán</span>
            <input type="text" maxlength="24" value="${esc(shopName)}" placeholder="${esc(DEFAULT_SHOP_NAME)}" data-shop-input autocomplete="off" enterkeyhint="done"></label>
          <button class="big preview-btn" data-title="preview" title="Vào xem thử bên trong quán đang có khách">👀 Xem trước</button>
          <button class="primary big" data-title="owner" style="--accent:${c.accent}"><span class="flag">${FLAGS[slotOf(focus)]}</span> Chọn ${esc(startName())} →</button></div>`);
    }
  };
  const confirmHtml = (name: string) => `<div class="backdrop"><div class="dialog"><h2>Bắt đầu ván mới?</h2>
          <p>Ván đang chơi trên trình duyệt này sẽ bị <b>xoá</b> và không lấy lại được.</p>
          <div class="dialog-foot"><button data-title="cancel">Giữ ván cũ</button><button class="danger" data-title="confirm">Xoá và mở ${esc(name)}</button></div></div></div>`;

  // Kéo thanh tuổi: đổi model + nhãn ngay, không vẽ lại cả bảng (để kéo mượt)
  uiEl.addEventListener('input', (e) => {
    const el = e.target as HTMLInputElement;
    // Gõ tên: giữ nguyên chữ đang gõ (cắt khoảng trắng lúc mở quán)
    if (el.matches('[data-shop-input]')) {
      shopName = el.value.slice(0, 24);
      return;
    }
    if (el.matches('[data-name-input]')) {
      owner = { ...owner, name: el.value.slice(0, OWNER_NAME_MAX) };
      // Gõ tên rồi thì tắt cảnh báo (không vẽ lại để giữ con trỏ)
      if (nameError && owner.name.trim()) {
        nameError = false;
        el.closest('.owner-name')?.classList.remove('invalid');
        const note = uiEl.querySelector('[data-name-note]');
        if (note) { note.className = 'owner-name-note muted'; note.textContent = 'Tên hiện trên đầu nhân vật. Tên chỉ đặt được một lần, vào game không đổi lại được.'; }
      }
      return;
    }
    if (!el.matches('[data-age-input]')) return;
    owner = cleanOwner({ ...owner, age: Number(el.value) });
    uiEl.querySelector('[data-age]')!.textContent = String(owner.age);
    uiEl.querySelector('[data-age-label]')!.textContent = ageLabel(owner.age);
    rebuildOwner();
  });

  const setFocus = (id: CuisineId) => {
    if (focus === id && step !== 'menu') return;
    focus = id;
    if (slotOf(lineDef().shop.cuisine) !== slotOf(id)) lineId = DEFAULT_LINE[id];
    shops.find((s) => s.id === slotOf(id))!.focusAt = clock.elapsedTime;
    render();
  };

  uiEl.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-title]');
    if (!el) return;
    const [action, arg] = el.dataset.title!.split(':');
    if (action === 'continue') return finish(null);
    // Xem trước quán đang chọn: mở ván tạm của quán đó (không đụng tới save)
    if (action === 'preview') {
      location.href = `${location.pathname}?preview=${focus}&line=${lineId}`;
      return;
    }
    if (action === 'gender' || action === 'hair' || action === 'outfit') {
      // Đổi giới tính: kiểu tóc / quần áo của giới kia về "Theo tuổi" / "Mặc định" (giữ nguyên tên đang gõ)
      owner = action === 'gender' ? { ...cleanOwner({ ...owner, gender: arg as OwnerProfile['gender'] }), name: owner.name } : { ...owner, [action]: arg };
      rebuildOwner();
      ownerHop = clock.elapsedTime;
      // Vẽ lại bảng nhưng giữ chỗ đang cuộn trong thẻ (thẻ dài trên màn hình thấp)
      const scroll = uiEl.querySelector('.owner-card')?.scrollTop ?? 0;
      render();
      const card = uiEl.querySelector('.owner-card');
      if (card) card.scrollTop = scroll;
      return;
    }
    if (action === 'owner') {
      step = 'owner';
      pickedOwner = true;
      ownerHop = clock.elapsedTime;
      return render();
    }
    if (action === 'guide') {
      // Trang cuối bấm "Mở quán thôi!" (chưa có ván) thì sang bước chọn quán luôn
      const done = arg === 'close';
      guide = done ? null : Number(arg) || 0;
      if (done && !opts.hasSave && el.classList.contains('primary')) step = 'pick';
      return render();
    }
    if (action === 'new') {
      step = 'pick';
      shops.find((s) => s.id === slotOf(focus))!.focusAt = clock.elapsedTime;
    } else if (action === 'back') {
      step = step === 'owner' ? 'pick' : 'menu';
      pickedOwner = false;
    }
    else if (action === 'focus') return setFocus(arg as CuisineId);
    else if (action === 'line' && content.lines.has(arg)) {
      const changed = lineId !== arg;
      lineId = arg;
      // Cùng sạp (hủ tiếu ↔ bánh mì) thì setFocus thoát sớm: vẫn phải vẽ lại thẻ đang chọn + nút "Chọn ...", và cho sạp nảy lên
      setFocus(lineDef().shop.cuisine);
      if (changed) shops.find((s) => s.id === slotOf(focus))!.focusAt = clock.elapsedTime;
      return render();
    } else if (action === 'country') {
      const first = content.lines.all().find((l) => l.country === (arg as CountryId));
      if (first) lineId = first.id;
      focus = lineDef().shop.cuisine;
      shops.find((x) => x.id === slotOf(focus))!.focusAt = clock.elapsedTime;
    }
    else if (action === 'start') {
      // Bắt buộc đặt tên chủ quán (chỉ đặt một lần, vào game không đổi được)
      if (!owner.name.trim()) {
        nameError = true;
        render();
        const input = uiEl.querySelector<HTMLInputElement>('[data-name-input]');
        input?.focus();
        input?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        return;
      }
      if (opts.hasSave) step = 'confirm';
      else return finish(focus);
    } else if (action === 'cancel') step = 'owner';
    else if (action === 'confirm') return finish(focus);
    render();
  });

  // Bấm thẳng vào quán trong cảnh 3D cũng chọn quán đó
  const ray = new THREE.Raycaster();
  canvas.addEventListener('pointerup', (e) => {
    if (step === 'confirm' || step === 'owner') return;
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1), camera);
    const hit = ray.intersectObjects(shops.map((s) => s.g), true)[0];
    const id = hit?.object.userData.pickCuisine as CuisineId | undefined;
    if (!id) return;
    if (step === 'menu') step = 'pick';
    focus = id;
    if (slotOf(lineDef().shop.cuisine) !== slotOf(id)) lineId = DEFAULT_LINE[id];
    shops.find((s) => s.id === slotOf(id))!.focusAt = clock.elapsedTime;
    render();
  });

  // ---------- Vòng lặp ----------
  const clock = new THREE.Clock();
  let ownerHop = -99;
  let raf = 0;
  let sizeW = 0;
  let sizeH = 0;
  const resize = () => {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    sizeW = canvas.clientWidth;
    sizeH = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Màn hình hẹp (điện thoại dọc / ngang thấp): lùi camera cho vừa 3 quán
    camera.fov = w / h < 1.2 ? 52 : 38;
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize);
  resize();

  const frame = () => {
    // Xoay ngang / dọc: sự kiện resize đôi khi bắn trước khi bố cục xong nên canvas còn cỡ cũ → kiểm tra lại mỗi khung hình
    if (canvas.clientWidth !== sizeW || canvas.clientHeight !== sizeH) resize();
    const dt = Math.min(0.1, clock.getDelta());
    const t = clock.elapsedTime;
    // Menu: nhìn cả phố, đung đưa nhẹ. Chọn quán: lại gần quán đang chọn, hơi lệch lên để chừa chỗ cho thẻ phía dưới
    const narrow = camera.aspect < 1.2;
    // Chọn chủ quán: lại sát người đứng trước quán, người lệch sang phải để chừa chỗ cho thẻ bên trái
    const owning = step === 'owner' || (step === 'confirm' && pickedOwner);
    const ox = SHOP_X[slotOf(focus)] + 1.4;
    const target = step === 'menu'
      ? new THREE.Vector3(Math.sin(t * 0.15) * 1.5, 8.5, narrow ? 44 : 34)
      : owning
        ? new THREE.Vector3(ox - 1.1, 2.1, narrow ? 8.2 : 6.6)
        : new THREE.Vector3(SHOP_X[slotOf(focus)], 4.6, narrow ? 17 : 13.5);
    const look = step === 'menu' ? new THREE.Vector3(0, 2.4, 0) : owning ? new THREE.Vector3(ox - 1.1, 1.25, 2.6) : new THREE.Vector3(SHOP_X[slotOf(focus)], 1.2, 0);
    camPos.lerp(target, Math.min(1, dt * 2.5));
    camLook.lerp(look, Math.min(1, dt * 3));
    camera.position.copy(camPos);
    camera.lookAt(camLook);

    for (const s of shops) {
      const since = t - s.focusAt;
      const hop = since < 0.6 ? Math.sin((since / 0.6) * Math.PI) * 0.35 : 0;
      const chosen = step !== 'menu' && s.id === slotOf(focus);
      s.holder.position.y = hop;
      s.holder.scale.setScalar(THREE.MathUtils.lerp(s.holder.scale.x, chosen ? 1.06 : 1, Math.min(1, dt * 6)));
      for (const m of s.glows) m.emissiveIntensity = (m.userData.glowBase ?? 0.3) + 0.25 + Math.sin(t * 3 + SHOP_X[s.id]) * 0.15;
      animatePerson(s.keeper, t, { wave: chosen || step === 'menu' ? Math.max(0, Math.sin(t * 0.9 + SHOP_X[s.id])) : 0 });
    }
    for (const c of carts) c.g.visible = c.id === (slotOf(lineDef().shop.cuisine) === c.slot ? lineId : DEFAULT_LINE[c.slot]);
    // Sạp Quán Việt: xe hủ tiếu / bánh mì bỏ mái dù + dây đèn + bảng tên, có cột điện, bàn + dù lùi ra sau; xe ốc dạo giữ sạp dù cũ
    for (const s of shops) {
      if (!s.parts) continue;
      const curb = carts.some((c) => c.slot === s.id && c.g.visible && c.curb);
      s.parts.oc.visible = !curb;
      s.parts.curb.visible = curb;
      s.parts.table.position.z = curb ? -2.6 : 1.3;
    }
    for (const c of clouds) c.position.x = ((c.position.x + dt * 0.6 + 35) % 70) - 35;
    ownerHolder.visible = owning;
    if (owning && ownerModel) {
      const since = t - ownerHop;
      ownerHolder.position.set(ox, since < 0.5 ? Math.sin((since / 0.5) * Math.PI) * 0.25 : 0, 2.9);
      ownerHolder.rotation.y = -0.25 + Math.sin(t * 0.6) * 0.08;
      animatePerson(ownerModel, t, { wave: Math.max(0, Math.sin(t * 0.8)) * 0.8 });
    }
    pass.render(scene, camera);
    raf = requestAnimationFrame(frame);
  };
  render();
  raf = requestAnimationFrame(frame);

  function finish(cuisine: CuisineId | null): void {
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize);
    pass.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    opts.onStart(cuisine, cuisine ? cleanOwner(owner) : undefined, cuisine ? shopName.replace(/s+/g, ' ').trim() || undefined : undefined, cuisine ? { line: lineId, cart: startsCart() } : undefined);
  }
}
