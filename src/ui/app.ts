import { itemIcon } from './three/itemicons';
import { iconify } from './icons';
import { achievements } from '../data/achievements';
import { farmTools } from '../data/farmhands';
import type * as THREE from 'three';
import { bribeOf, defOf, policePending, seizableTable } from '../sim/systems/events';
import { addItem, canAfford } from '../sim/helpers';
import { clockText } from './format';
import { guideHtml } from './tutorial';
import { coachHtml, featureTipHtml } from './coach';
import { billDue } from '../sim/systems/crew';
import { tutorialJump } from '../sim/systems/tutorial';
import { seedTakeoutDemo } from '../sim/systems/takeout';
import { cleanOwner, ownerName, type GameState, type OwnerProfile, type TutorialStep } from '../sim/state';
import { furnitureLocked, inShift } from '../sim/systems/customers';
import { festivals, seasons } from '../data/calendar';
import { calendarOf } from '../sim/calendar';
import { createContent, decorFor, siteCuisine, stateCountry, lineRecipes, type Content, type CuisineId, type MillType } from '../data';
import { Game } from '../sim/game';
import { deserialize, readSnapshot, serialize } from '../sim/save';
import { addFriend, deleteMe, friendSnapshot, inviteLink, listFriends, onlineEnabled, pushSnapshot, qrSvg, removeFriend, setSharing, signIn, takeInvite, usedBefore } from './online';
import { friendsHtml, newFriendsView } from './friends';
import { needsWatering } from '../sim/systems/farm';
import { buildingRect, queuedKinds, slotCenter, slotCenterAt } from '../sim/systems/farmer';
import { millCenter, millCenterAt } from '../sim/systems/mills';
import type { Command } from '../sim/types';
import { cmd, esc, morph, ui as uiAttr } from './dom';
import { coins } from './format';
import { Sound } from './audio';
import { calendarHtml } from './calendar';
import { billHtml, buyHtml, dayEndHtml, lowStock, mealHtml, moneyText, renameHtml, OFF_BAR, hudHtml, questHtml, serviceAlerts, serviceHtml, settingsHtml, SPEEDS } from './hud';
import { memberOf, reviveCostOf } from '../sim/systems/crew';
import { farmUnlocked } from '../sim/helpers';
import { farmerBlocked } from '../sim/systems/farmer';
import { autoServeCommands, cleanNeed, needOf } from '../sim/systems/service';
import { resale } from '../sim/systems/home';
import { bump, Counter, floatText, flyIcon, fxLayer } from './juice';
import { panels, type UiState } from './panels';
import { FarmArea } from './three/areas/farm';
import { GreenhouseArea } from './three/areas/greenhouse';
import { MarketArea } from './three/areas/market';
import { RestaurantArea, setCartPreviewStyle } from './three/areas/restaurant';
import { StallArea } from './three/areas/stall';
import { Stage, type Area, type Pick } from './three/stage';
import { portraitHtml } from './three/portraits';
import { benchRectOf, benchRotOf, cartPlaceOf, clutterRectOf, lineRotOf, stallEnabled, stallRectOf, tableById } from '../sim/layout';
import { look, setLook } from './three/crayon';
import { hoodsEnabled, setHoods } from './three/hoods';
import { decorModel } from './three/showcase';
import { makeProp } from './three/props';
import { makePet } from './three/people';
import { openViewer } from './viewer3d';
import { GROUPS, kitchenNotice, levelNotice, noticeHtml, shopNotice, tierNotice, type Notice, type NoticeGroup } from './unlocks';

/** Số lần vẽ lại DOM mỗi giây (cảnh 3D vẫn vẽ mỗi khung hình). */
const DOM_FPS = 8;
const AUTOSAVE_SECONDS = 10;

/**
 * Ghép sim + cảnh 3D + panel lại và chạy vòng lặp chính. Đây là nơi duy nhất biết tới cả ba.
 * opts.cuisine có giá trị = Ván mới với phong cách quán đó (ghi đè save cũ); không có = chơi tiếp từ save.
 * Màn hình mở đầu (title.ts) gọi hàm này sau khi người chơi chọn.
 */
export function startApp(root: HTMLElement, opts: { cuisine?: CuisineId; owner?: OwnerProfile; shopName?: string; content?: Content; preview?: CuisineId; line?: string; cart?: boolean } = {}): void {
  const content = opts.content ?? createContent();

  // Tham số URL để thử nhanh: ?fresh (bỏ qua save, không ghi save) · ?seed=7 · ?ff=300 (tua 300 phút game)
  // · ?area=farm · ?tab=menu (mở sẵn ngăn kéo) · ?speed=4
  const params = new URLSearchParams(location.search);
  // Xem trước quán (màn chọn quán): ván tạm, không đọc / ghi save, không có ngày hướng dẫn
  const preview = opts.preview ?? null;
  // F1 · Thăm quán (?visit): bản chụp quán của bạn bè (tải từ máy chủ, cất trong sessionStorage) - chỉ xem, không lưu.
  // Ván của mình đã lưu trước khi sang đây nên giờ của mình đứng yên; về lại thì chạy tiếp.
  const visit = params.has('visit') ? (import.meta.env.DEV && content.cuisines.has(params.get('visit') ?? '') ? demoVisit(content, params.get('visit') as CuisineId) : readVisit(content)) : null;
  const fresh = params.has('fresh') || !!preview || !!visit;
  const saved = visit ?? (fresh || opts.cuisine ? null : loadSave(content));
  // ?cuisine=jp|kr|vn (kèm ?fresh) để thử nhanh một quán mà không qua màn hình mở đầu
  const paramCuisine = params.get('cuisine');
  const cuisine = opts.cuisine ?? preview ?? (paramCuisine && content.cuisines.has(paramCuisine) ? (paramCuisine as CuisineId) : 'vn');
  // Ván mới từ màn mở đầu: ngày 1 là ngày hướng dẫn (ván tạm ?fresh thì chỉ khi có ?tutorial)
  const tutorial = !preview && !visit && (!!opts.cuisine || params.has('tutorial'));
  // ?cart (bản dev): ván mới bắt đầu bằng xe đẩy của dòng quán (?line=vn_pho)
  const cart = opts.cart ?? (import.meta.env.DEV && params.has('cart'));
  const line = opts.line ?? params.get('line') ?? undefined;
  const game = new Game(content, saved ? { state: saved } : { seed: params.has('seed') ? Number(params.get('seed')) : preview ? 11 : undefined, cuisine, tutorial, owner: opts.owner ?? paramOwner(params), line, cart });
  // Ván mới: tên quán người chơi đặt ở bước chọn quán (trống / sai thì giữ tên mặc định)
  if (!saved && opts.shopName) game.dispatch({ type: 'profile/rename', name: opts.shopName });
  // Giờ trong ngày theo người đi thăm (?at=phút) - chỉ để vẽ trời / đèn; mùa / năm giữ theo bản chụp của chủ quán
  const visitAt = visit ? Number(params.get('at')) : NaN;
  if (visit) prepareVisit(game);
  if (import.meta.env.DEV && !visit) {
    // ?tut=market - nhảy tới một bước của ngày hướng dẫn (intro / serve / hard / market / cook / farm / morning / lunch / done)
    const tut = params.get('tut');
    if (tut) tutorialJump(game.ctx, tut as TutorialStep);
    // Chỉ ở bản dev: ?rich (nhiều tiền + cấp 9) · ?do=[{"type":"farm/plant",...}] chạy sẵn một chuỗi lệnh
    // · ?weather=rain ép thời tiết · ?edit mở sẵn chế độ sắp xếp bàn
    if (params.has('rich')) Object.assign(game.state, { money: 99999, level: 9 });
    // ?lv=50: đặt cấp người chơi (thử đồ khoá theo cấp mà quán vẫn hạng 1)
    if (Number(params.get('lv')) > 0) game.state.level = Math.floor(Number(params.get('lv')));
    // ?max: quán "tối thượng" - mua / nâng / thuê hết mọi thứ (xem maxOut)
    if (params.has('max')) maxOut(game);
    // ?tier=3: quán vừa lên hạng đó (đủ cấp, bếp nâng theo cấp, thuê đủ người) - xem tierUp
    if (Number(params.get('tier')) > 0) tierUp(game, Number(params.get('tier')));
    // ?fill: mua thêm bàn mọi loại (theo cấp đang có) tới khi hết chỗ / chạm giới hạn - kèm ?tier=2 để xem quán hạng đó đầy bàn
    if (params.has('fill')) {
      const money = game.state.money;
      game.state.money = 9_999_999;
      const kinds = content.tableKinds.all();
      for (let i = 0, fails = 0; i < 60 && fails < kinds.length; i++) fails = game.dispatch({ type: 'table/buy', kind: kinds[i % kinds.length].id }).ok ? 0 : fails + 1;
      game.state.money = money;
    }
    // ?rich kèm ?tier / ?fill: nạp lại tiền sau khi nâng hạng, để ?do còn mua sắm được
    if (params.has('rich')) game.state.money = Math.max(game.state.money, 99999);
    // ?day=85 nhảy tới ngày đó trong lịch (xem mùa: 1 Xuân, 29 Hạ, 57 Thu, 85 Đông)
    if (Number(params.get('day')) > 0) game.state.clock.day = Math.floor(Number(params.get('day')));
    // ?event=critic ép sự kiện xảy ra ngay khi quán mở (critic / inspector / tour_bus / outage / big_tippers)
    const ev = params.get('event');
    if (ev) game.state.event = { id: ev, at: 0, status: 'scheduled', minutesLeft: defOf(ev).duration ?? 0, partyId: null, result: null };
    // ?weather ép thời tiết (đặt trước ?do để lệnh phụ thuộc mưa - dựng dù - chạy được)
    const weather = params.get('weather');
    if (weather && content.weathers.has(weather)) game.state.weather = { id: weather, minutesLeft: 100000 };
    for (const command of JSON.parse(params.get('do') ?? '[]') as Command[]) game.dispatch(command);
    // ?takeout: có khách gọi đặt món giao tận nơi ngay khi quán mở cửa (quán phải đủ hạng - kèm ?do nâng hạng)
    // ?takeout=demo: dựng sẵn tình huống (1 đơn món đã ở quầy line, 1 đơn đã đóng gói, thuê sẵn 1 shipper) để thử nhanh
    if (params.get('takeout') === 'demo') seedTakeoutDemo(game.ctx);
    else if (params.has('takeout')) game.state.takeout.nextCall = 1;
  }
  if (import.meta.env.DEV && params.has('ffserve')) {
    // Chỉ bản dev: ?ff=200&ffserve tua từng phút, tự mang menu + ghi món (không bưng) để xem bong bóng màu bàn và món trên quầy;
    // thêm &pickup thì bồi bàn ra quầy lấy món luôn
    for (let m = 0; m < (Number(params.get('ff')) || 0); m++) {
      for (const p of game.state.restaurant.parties) {
        const need = needOf(p);
        if (need === 'menu') game.dispatch({ type: 'service/menu', partyId: p.id });
        else if (need === 'order') game.dispatch({ type: 'service/takeOrder', partyId: p.id });
      }
      game.tick(1);
    }
    if (params.has('pickup') && game.dispatch({ type: 'service/pickup' }).ok) for (let i = 0; i < 30 && game.state.restaurant.waiter.tasks.length; i++) game.tick(0.5);
  } else if (import.meta.env.DEV && params.has('autopay')) {
    // Chỉ bản dev: ?ff=780&autopay tua tới tối mà không bị bảng gọi món / hoá đơn của đội che (tự chọn món, tự trả tiền)
    for (let m = 0; m < (Number(params.get('ff')) || 0); m++) {
      if (game.state.crew.pending.length) game.dispatch({ type: 'crew/autoOrder' });
      game.tick(1);
      if (billDue(game.ctx)) game.dispatch({ type: 'crew/pay' });
    }
  } else if (preview || visit) {
    // Xem trước / thăm quán (F2): tua tới giữa ca sáng, bồi bàn tự phục vụ để quán có khách đang ngồi ăn
    for (let m = 0; m < content.balance.shifts[0].from - content.balance.openMinute + 110; m++) {
      previewAuto(game);
      game.tick(1);
    }
  } else game.tick(Number(params.get('ff')) || 0);

  root.innerHTML = iconify(`
    <section id="stage">
      <canvas id="scene"></canvas>
      <header id="hud"></header>
      <div id="areabar"></div>
      <nav id="tools"></nav>
    </section>
    <aside id="drawer"></aside>
    <div id="modal"></div>
    <div id="questdlg"></div>
    <div id="bill"></div>
    <div id="meal"></div>
    <div id="coach"></div>
    <div id="settings"></div>
    <div id="calendar"></div>
    <div id="bankrupt"></div>
    <div id="notice"></div>
    <div id="rename"></div>
    <div id="friends"></div>
    <div id="service"></div>
    <div id="buy"></div>
    <div id="decorbar"></div>
    <div id="guide"></div>
    <div id="toasts"></div>
    <div id="toasts-left"></div>
    ${preview ? previewBarHtml(content, preview, cart && line ? content.lines.get(line).cart.name : null) : ''}
    ${visit ? visitBarHtml(game.state, farmUnlocked(game.ctx)) : ''}
    <div id="photobar"><button class="primary" data-ui="snap">📸 Chụp ảnh quán</button><button data-ui="photo:close">✕ Thoát</button></div>
    <div id="rotate">
      <div class="big">📱↻</div>
      <b>Xoay ngang thiết bị để chơi</b>
      <span>Màn hình ngang hiển thị được nhiều hơn.</span>
      <button class="primary" data-ui="fullscreen">Toàn màn hình + xoay ngang</button>
    </div>`);
  root.classList.toggle('previewing', !!preview);
  root.classList.toggle('visiting', !!visit);
  const $ = (id: string) => root.querySelector<HTMLElement>(`#${id}`)!;

  // Thứ tự mảng = thứ tự các khu từ trái sang phải khi bấm nút chuyển khu.
  let restaurant = new RestaurantArea(game);
  // (chỉ bản dev) ?celebrate: bắn pháo hoa mừng lên hạng ngay khi vào (kèm ?tier=2 trở lên) để xem hiệu ứng
  if (import.meta.env.DEV && params.has('celebrate')) setTimeout(() => restaurant.celebrateUpgrade(), 3000);
  const farm = new FarmArea(game);
  const greenhouse = new GreenhouseArea(game);
  // Nhà kính nằm bên trái nông trại trên thanh chuyển khu (vào được cả bằng cách bấm nhà kính ở nông trại)
  const market = new MarketArea(game);
  // Bên trong quầy chợ: chỉ vào được bằng cách bấm sạp ở chợ (không có trên thanh chuyển khu, trừ nút quay về Chợ)
  const stall = new StallArea(game);
  const areas: Area[] = [greenhouse, farm, restaurant, market, stall];
  const stage = new Stage($('scene') as HTMLCanvasElement, game, areas);
  if (visit) stage.clockMinute = Number.isFinite(visitAt) && visitAt >= 0 && visitAt < 24 * 60 ? visitAt : 10 * 60;
  /** Hàng đợi thông báo "vừa mở khóa" (lên cấp / bếp / hạng quán): hiện lần lượt, game tạm dừng trong lúc mở. */
  const notices: Notice[] = [];
  const pushNotice = (n: Notice | null) => {
    if (n && !game.state.tutorial) notices.push(n);
  };
  // Chỉ bản dev: ?notice=level2 | kitchen2 | tier2 | shop mở sẵn một thông báo mở khóa để xem giao diện
  if (import.meta.env.DEV) {
    const q = params.get('notice') ?? '';
    const lv = /^level(\d+)$/.exec(q);
    const dev = (n: Notice | null) => n && notices.push(n); // bỏ qua điều kiện hướng dẫn
    if (lv) dev(levelNotice(game, Number(lv[1])));
    else if (q.startsWith('kitchen')) dev(kitchenNotice(game, Number(q.slice(7)) || 2));
    else if (q.startsWith('tier')) dev(tierNotice(game, Number(q.slice(4)) || 2));
    else if (q === 'shop') dev(shopNotice(game));
  }
  const ui: UiState = {
    area: areas.find((a) => a.id === params.get('area') && (farmUnlocked(game.ctx) || (a.id !== 'farm' && a.id !== 'greenhouse')))?.id ?? 'restaurant',
    drawer: panels.find((p) => p.id === params.get('tab'))?.id ?? null,
    // Chỉ bản dev: ?menutab=learn mở sẵn tab Món chưa học
    menuTab: import.meta.env.DEV && params.get('menutab') === 'learn' ? 'learn' : 'have',
    // Chỉ bản dev: ?shoptab=tables mở sẵn một tab Siêu thị
    shopTab: (import.meta.env.DEV && params.get('shoptab')) || undefined,
    speed: params.has('speed') && SPEEDS.includes(Number(params.get('speed'))) ? Number(params.get('speed')) : 1,
    // Chỉ bản dev: ?slot=field-0 (kèm ?focus=field&tab=farm) chọn sẵn một ô như vừa bấm ô đó trên cảnh
    selectedSlot: import.meta.env.DEV ? params.get('slot') : null,
    selectedStall: null,
    editLayout: import.meta.env.DEV && params.has('edit'),
    editPreview: false,
    settings: import.meta.env.DEV && params.has('settings'), // ?settings: mở sẵn bảng Cài đặt (chỉ bản dev)
    // Chỉ bản dev: ?focus=pen mở bảng Nông trại chỉ với một loại ô / cối (để xem giao diện)
    farmFocus: import.meta.env.DEV ? params.get('focus') : null,
    editSelected: null,
    photo: false,
    questOpen: false,
    mealOpen: import.meta.env.DEV && params.has('meal'), // ?meal: mở sẵn bảng gọi món cho đội (chỉ bản dev)
    mealWho: null,
    mealStall: null,
    stallView: null,
    buyItem: null,
    guide: null,
    calendar: import.meta.env.DEV && params.has('cal') ? 0 : null, // ?cal: mở sẵn cuốn lịch (chỉ bản dev)
    rename: import.meta.env.DEV && params.has('rename') ? game.state.profile.name : null, // ?rename: mở sẵn hộp đổi tên quán (chỉ bản dev)
    renameKind: 'shop',
  };
  // Chỉ bản dev: ?stall=seafood mở thẳng bên trong một quầy chợ (sạp nguyên liệu / Tiệm 25caaaaa)
  const devStall = import.meta.env.DEV ? params.get('stall') : null;
  if (devStall && content.stalls.has(devStall)) {
    stall.show(devStall);
    ui.stallView = devStall;
    ui.area = 'stall';
  }
  stage.setArea(ui.area);
  // Làm nóng trước các khu đang ẩn lúc máy rảnh (lần đầu sang Chợ / Nông trại không bị khựng)
  const idle = (fn: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 3000 }) : setTimeout(fn, 1500));
  setTimeout(() => idle(() => void stage.warmUp()), 800);

  /** Thông báo nổi; `pic` = HTML ảnh nhỏ đứng trước chữ (chân dung khách quen). */
  const toast = (text: string, kind = '', pic = '', ms = 2600, uiAction = '') => {
    const el = document.createElement('div');
    el.className = `toast ${kind}${pic ? ' with-pic' : ''}${uiAction ? ' tap' : ''}`;
    el.innerHTML = iconify(pic + `<span>${esc(text)}</span>`);
    // Bấm được: chạy như nút data-ui (vd mở bảng Nhân viên để bồi dưỡng), bấm xong thì tắt
    if (uiAction) {
      el.dataset.ui = uiAction;
      el.addEventListener('click', () => setTimeout(() => el.remove(), 0));
    }
    // Khách quen ghé / về: góc trái dưới thẻ nhiệm vụ (bên phải đã có đồng hồ + cột nút)
    $(kind.includes('regular') ? 'toasts-left' : 'toasts').appendChild(el);
    setTimeout(() => el.remove(), ms);
  };
  /**
   * Thông báo khách quen: mỗi lần chỉ hiện MỘT cái (~2 s), nhiều khách cùng lúc thì xếp hàng hiện lần lượt.
   * Canh mép phải theo thẻ nhiệm vụ (không sát lề trái - tai thỏ / Dynamic Island trên iPhone che mất).
   */
  const regularQueue: { text: string; kind: string; pic: string }[] = [];
  let regularBusy = false;
  const pumpRegular = () => {
    if (regularBusy) return;
    const item = regularQueue.shift();
    if (!item) return;
    regularBusy = true;
    const box = $('toasts-left');
    const quest = root.querySelector<HTMLElement>('.hud-top > .hud-stats');
    const r = quest?.getBoundingClientRect();
    if (r && r.width > 0) {
      box.classList.add('anchored');
      box.style.left = `${Math.round(r.right)}px`;
      box.style.top = `${Math.round(r.bottom + 6)}px`;
      box.style.maxWidth = `${Math.round(r.width)}px`;
    } else {
      box.classList.remove('anchored');
      box.style.left = box.style.top = box.style.maxWidth = '';
    }
    toast(item.text, item.kind, item.pic, 2000);
    setTimeout(() => {
      regularBusy = false;
      pumpRegular();
    }, 2150);
  };
  const regularToast = (text: string, kind: string, pic: string) => {
    regularQueue.push({ text, kind, pic });
    if (regularQueue.length > 4) regularQueue.shift(); // dồn quá nhiều thì bỏ bớt cái cũ
    pumpRegular();
  };

  /** Đang rời trang sang chế độ thăm quán: đã lưu rồi, không ghi lại lúc pagehide. */
  let leaving = false;
  const save = () => {
    if (fresh || leaving) return;
    try {
      localStorage.setItem(SAVE_KEY, serialize(game.state));
    } catch {
      /* trình duyệt chặn lưu trữ: bỏ qua, game vẫn chơi được */
    }
  };

  // ---------- Âm thanh ----------
  const sound = new Sound();
  if (visit) sound.play = () => {}; // thăm quán: hoạt cảnh của quán bạn không phát chuông / tiếng thông báo
  // Trình duyệt chỉ cho phát tiếng sau thao tác đầu tiên
  // pointerdown chưa đủ để iOS cho phát tiếng (cần touchend / click): nghe cả mấy loại thao tác
  for (const type of ['pointerdown', 'touchend', 'click', 'keydown'] as const) root.addEventListener(type, () => sound.unlock(), { capture: true });
  window.addEventListener('keydown', () => sound.unlock());
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && sound.unlock());

  let pauseHintAt = -1e9;
  const run = (command: Command) => {
    if (visit) return false; // đang thăm quán người khác: chỉ xem, không làm gì được
    const result = game.dispatch(command);
    // Mua / đổi một món thì thôi xem trước loại đó (các loại khác vẫn xem tiếp để phối màu)
    if (result.ok && (command.type === 'decor/buy' || command.type === 'decor/equip') && ui.decorPreview) {
      const slot = content.decor.get(command.decorId).slot;
      const { [slot]: _drop, ...rest } = ui.decorPreview;
      ui.decorPreview = Object.keys(rest).length ? rest : null;
      if (!ui.decorPreview) ui.decorView = false;
    }
    if (!result.ok) {
      toast(result.reason, 'bad');
      sound.play('error');
    } else if (command.type.startsWith('umbrella/') && ui.speed === 0 && !ui.editLayout) {
      // Đẩy / thu dù lúc đang tạm dừng: bồi bàn đứng yên nên nhìn như hỏng - cho chạy tiếp luôn
      ui.speed = 1;
      toast('▶ Game chạy tiếp để bồi bàn mang dù ra');
    } else if (command.type.startsWith('umbrella/') && ui.editLayout) {
      toast('⏸ Đang ở chế độ sắp xếp quán nên game tạm dừng - bấm "Xong" để bồi bàn đi đẩy dù');
    } else if (ui.speed === 0 && /^(farmer|service)\//.test(command.type) && performance.now() - pauseHintAt > 4000) {
      // Giao việc lúc đang tạm dừng: nhân vật nhận việc nhưng đứng yên tới khi chạy tiếp - nhắc kẻo tưởng hỏng
      pauseHintAt = performance.now();
      toast('⏸ Game đang tạm dừng - chạy tiếp (⚙️ hoặc phím Space) để nhân vật bắt đầu làm');
    }
    return result.ok;
  };

  // ---------- Juice: thứ bay về HUD, số tiền chạy dần ----------
  const fx = fxLayer(root);
  const money = new Counter(game.state.money);
  let lastMoney = game.state.money;
  const moneyEl = () => $('hud').querySelector('[data-key="money"]');
  const moneyNum = () => $('hud').querySelector('[data-key="money"] .num');
  const storeEl = () => $('tools').querySelector('[data-ui="drawer:inventory"]');

  restaurant.onPaid = (world, amount) => {
    if (ui.area !== 'restaurant') return;
    const from = stage.toScreen(world);
    const n = Math.max(1, Math.min(5, Math.round(amount / 25)));
    for (let i = 0; i < n; i++) flyIcon(fx, '', from, moneyEl(), {
        cls: 'coin',
        delay: i * 80,
        size: 22,
        onArrive: () => {
          bump(moneyEl(), 0.5);
          sound.play('coin');
        },
      });
  };
  const onHarvest = (area: string) => (_slotId: string, world: THREE.Vector3, icons: string[]) => {
    if (ui.area !== area) return;
    const from = stage.toScreen(world);
    sound.play('harvest');
    icons.forEach((icon, i) =>
      flyIcon(fx, icon, from, storeEl(), {
        delay: 250 + i * 90,
        onArrive: () => {
          bump(storeEl(), 0.6);
          sound.play('pop');
        },
      }),
    );
  };
  farm.onHarvest = onHarvest('farm');
  greenhouse.onHarvest = onHarvest('greenhouse');
  // Âm thanh của từng khu chỉ phát khi đang xem khu đó, cho đỡ ồn
  farm.onAction = (kind) => {
    if (ui.area === 'farm') sound.play(kind === 'till' ? 'dig' : kind);
  };
  greenhouse.onAction = (kind) => {
    if (ui.area === 'greenhouse') sound.play(kind);
  };
  // Bác nông dân tới nơi mà việc không làm được nữa (vd tiền đã tiêu vào việc khác) thì báo lại
  game.bus.on('farmer/done', (e) => {
    if (e.ok || !e.reason) return;
    toast(`🧑‍🌾 ${e.reason}`, 'bad');
    if (ui.area === 'farm') sound.play('error');
  });
  game.bus.on('party/needs', () => ui.area === 'restaurant' && sound.play('bell'));
  game.bus.on('order/ready', () => ui.area === 'restaurant' && sound.play('ripe'));
  game.bus.on('waiter/done', (e) => e.kind === 'pickup' && ui.area === 'restaurant' && sound.play('pop'));
  game.bus.on('order/served', () => ui.area === 'restaurant' && sound.play('serve'));
  game.bus.on('party/left', (e) => e.reason !== 'paid' && e.reason !== 'closed' && ui.area === 'restaurant' && sound.play('sad'));
  game.bus.on('level/up', () => sound.play('levelup'));
  // Nhiệm vụ hệ thống: báo khi đạt mục tiêu, nhận thưởng thì xu nảy
  game.bus.on('quest/completed', (e) => {
    const q = content.quests.find((x) => x.id === e.questId);
    if (q) toast(`🎯 Hoàn thành nhiệm vụ "${q.title}" - bấm Nhận thưởng`);
    sound.play('ripe');
  });
  game.bus.on('quest/claimed', () => {
    sound.play('coin');
    bump(moneyEl(), 0.6);
  });
  game.bus.on('achievement/reached', (e) => {
    const a = achievements.find((x) => x.id === e.id);
    if (a) toast(`${a.icon} Thành tựu mới: "${a.name}" - mở 🏆 Thành tựu để nhận thưởng`);
    sound.play('ripe');
  });
  game.bus.on('achievement/claimed', () => {
    sound.play('coin');
    bump(moneyEl(), 0.6);
  });
  game.bus.on('tool/bought', (e) => {
    const t = farmTools.find((x) => x.id === e.toolId);
    if (t) toast(`${t.icon} Đã sắm ${t.name}`);
  });
  game.bus.on('day/ended', () => sound.play('dayEnd'));
  game.bus.on('crew/fainted', (e) => {
    const m = memberOf(game.ctx, e.who);
    toast(`😵 ${m?.name ?? 'Nhân viên'} kiệt sức xỉu rồi! Bấm vào đây để bồi dưỡng ${reviveCostOf(game.ctx)} xu, hoặc đợi giờ nghỉ ra chợ ăn.`, 'bad', '', 6000, 'openDrawer:crew');
    sound.play('sad');
  });
  game.bus.on('crew/left', (e) => {
    if (e.group === 'farm') toast(e.kind === 'lunch' ? '🍜 Bác nông dân ra chợ ăn trưa, 13:00 về.' : '🌙 Bác nông dân nghỉ, ra chợ ăn tối.', '', '', 3200);
    else toast(e.kind === 'lunch' ? '🍜 Quán vắng khách - cả đội ra chợ ăn trưa, 14:00 về chuẩn bị ca chiều.' : '🌙 Quán đóng cửa - cả đội ra chợ ăn tối, chơi bời.', '', '', 3600);
  });
  game.bus.on('crew/back', (e) => toast(e.group === 'farm' ? '👨‍🌾 Bác nông dân về nông trại rồi.' : '🙌 Cả đội về quán, sẵn sàng ca chiều!', 'good'));
  game.bus.on('crew/bill', () => sound.play('bell'));
  // Cả đội vừa ra chợ: mở bảng gọi món cho người chơi chọn (đóng lại thì quá hạn mọi người tự chọn)
  game.bus.on('crew/left', () => {
    if (game.state.crew.pending.length && !ui.settings) [ui.mealOpen, ui.mealStall] = [true, null];
  });
  // Mùa vụ, lễ hội
  game.bus.on('festival/started', (e) => {
    const f = festivals.find((x) => x.id === e.id);
    if (!f) return;
    toast(`${f.icon} Hôm nay là ${f.name}! ${f.desc}${e.gift ? ` Nhận ${e.gift} xu tiền mừng.` : ''}`, 'good', '', 5200);
    sound.play('levelup');
  });
  game.bus.on('farm/culled', (e) => toast(`🐔 Sang mùa Đông: ${e.count} chuồng gà mái / bò sữa đã hết lứa của năm. Mùa Xuân nuôi lứa mới nhé.`, 'bad', '', 5200));
  game.bus.on('farm/withered', (e) => toast(`🥀 Sang mùa mới: ${e.count} ô rau / lúa trái mùa ngoài trời đã héo. Xem bảng Nông trại để gieo giống hợp mùa.`, 'bad', '', 5200));
  game.bus.on('farm/storm', (e) => toast(`🌀 Bão quét qua nông trại: ${e.damaged} ô rau / lúa bị dập, chậm lớn hơn.`, 'bad', '', 4200));
  game.bus.on('day/started', () => {
    const cal = calendarOf(game.state.clock.day);
    if (cal.dayOfSeason !== 1 || game.state.clock.day <= 1) return;
    const s = seasons[cal.season];
    toast(`${s.icon} Bắt đầu mùa ${s.name}${s.frozen ? ' - ngoài trời đóng băng, chỉ nhà kính trồng được.' : '. Rau củ hợp mùa ở chợ rẻ hơn, món hợp mùa bán được giá.'}`, 'good', '', 4800);
  });
  // Món đang bán sắp hết nguyên liệu: báo một lần mỗi khi món tụt xuống dưới ngưỡng (trong giờ mở cửa)
  let lowShown = new Set<string>();
  const checkLowStock = () => {
    const low = lowStock(game);
    const ids = new Set(low.map((l) => l.recipe.id));
    if (game.state.clock.phase === 'open' && inShift(game.ctx)) {
      const fresh = low.filter((l) => !lowShown.has(l.recipe.id));
      // Không bật thông báo nổi nữa: dải cảnh báo dưới hàng tiền / sao gộp sẵn món hết + sắp hết; chỉ nảy nhẹ để để ý
      if (fresh.length) {
        const chip = root.querySelector<HTMLElement>('.stock-warn');
        if (chip) bump(chip, 0.4);
      }
    }
    lowShown = ids;
  };
  game.bus.on('order/ready', checkLowStock);
  game.bus.on('shift/started', checkLowStock);
  // Đơn đặt hàng + sự kiện ngẫu nhiên
  game.bus.on('helper/sick', (e) => {
    toast(`🤒 ${e.name} bị bệnh, xin nghỉ hôm nay. Quán bớt một người phục vụ.`, 'bad', undefined, 5000);
  });
  // Đơn giao tận nơi (giai đoạn 18)
  game.bus.on('takeout/call', (e) => {
    const t = game.state.takeout.orders.find((x) => x.id === e.id);
    toast(`☎️ ${t?.client ?? 'Khách'} gọi đặt món giao tận nơi - bấm quầy cashier để nhận đơn.`, 'good', '', 4600);
    sound.play('bell');
  });
  game.bus.on('takeout/missed', (e) => {
    const t = game.state.takeout.orders.find((x) => x.id === e.id);
    toast(`📵 ${t?.client ?? 'Khách'} chờ lâu quá nên cúp máy rồi.`, 'bad');
  });
  game.bus.on('takeout/packed', () => {
    toast('🛍️ Đơn giao tận nơi đã đóng gói xong, chờ shipper chở đi.', 'good');
    sound.play('pop');
  });
  game.bus.on('takeout/shipped', (e) => {
    const name = e.who === 'shipper' ? 'Anh shipper' : (game.state.restaurant.couriers.find((c) => c.id === e.who)?.name ?? 'Shipper');
    toast(`🛵 ${name} chở đơn đi giao, về khoảng ${clockText(Math.ceil(e.until / 10) * 10)}.`);
  });
  game.bus.on('takeout/done', (e) => {
    const t = game.state.takeout.orders.find((x) => x.id === e.id);
    toast(e.late ? `⏰ Giao trễ hẹn cho ${t?.client ?? 'khách'}: chỉ nhận +${e.money} xu.` : `🛵 Giao đúng hẹn cho ${t?.client ?? 'khách'}: +${e.money} xu, tip +${e.tip}.`, e.late ? 'bad' : 'good');
    sound.play('coin');
    bump(moneyEl(), 0.6);
  });
  game.bus.on('shipper/left', (e) => {
    toast(`🛵 Anh shipper chạy đi giao, về khoảng ${clockText(Math.ceil(e.until / 10) * 10)}.`);
  });
  game.bus.on('contract/done', (e) => {
    const c = game.state.contracts.find((x) => x.id === e.id);
    toast(`📋 Đã giao đơn cho ${c?.client ?? 'khách'}: +${e.reward} xu`, 'good');
    sound.play('coin');
    bump(moneyEl(), 0.6);
  });
  game.bus.on('day/started', () => {
    const n = game.state.contracts.length;
    if (n) setTimeout(() => toast(`📋 Có ${n} đơn đặt hàng mới - xem bảng Đơn hàng.`, '', '', 3600), 1600);
  });
  game.bus.on('event/announced', (e) => {
    const def = defOf(e.id);
    if (def.announce) setTimeout(() => toast(`${def.icon} ${def.announce!.replace('{time}', clockText(e.at))}`, '', '', 5200), 3200);
  });
  game.bus.on('event/started', (e) => {
    const def = defOf(e.id);
    toast(`${def.icon} ${def.start}`, def.id === 'outage' || def.id === 'police' ? 'bad' : 'good', '', 4800);
    sound.play('bell');
  });
  game.bus.on('event/ended', (e) => {
    const def = defOf(e.id);
    let text = `${def.icon} ${def.name} đã kết thúc.`;
    if (def.kind === 'critic') text = e.result === 'good' ? `🧐 Nhà phê bình khen nức nở! Uy tín +${def.reward?.rep}, thưởng ${e.money} xu.` : `🧐 Nhà phê bình không hài lòng - uy tín −${def.penalty?.rep}.`;
    else if (def.kind === 'police') text = e.money < 0 ? `👮 Đã "bồi dưỡng" ${-e.money} xu, công an khu vực cho qua.` : e.table ? `👮 Công an khu vực thu mất ${e.table}. Uy tín giảm nhẹ.` : '👮 Công an khu vực nhắc nhở rồi đi - lần sau nhớ dọn gọn lề đường.';
    else if (def.kind === 'inspector') text = e.result === 'good' ? `🕵️ Thanh tra khen quán sạch sẽ! Thưởng ${e.money} xu.` : `🕵️ Thanh tra phạt ${-e.money} xu vì ${e.mess} chỗ bẩn (vết bẩn, bàn chưa dọn).`;
    toast(text, e.result === 'bad' ? 'bad' : 'good', '', 5200);
    sound.play(e.result === 'bad' ? 'sad' : e.result === 'good' ? 'levelup' : 'pop');
  });
  game.bus.on('shift/lastCall', () => toast('🔕 Ngưng nhận khách mới - phục vụ nốt khách đang ở quán rồi đóng cửa.', '', '', 3600));
  game.bus.on('shift/started', (e) => {
    toast(`🔔 Mở cửa ${e.index === 0 ? 'ca sáng' : 'ca chiều tối'}! Khách sắp tới.`, 'good');
    sound.play('bell');
  });
  game.bus.on('shift/ended', (e) => {
    const next = content.balance.shifts[e.index + 1];
    toast(next ? `😴 Đóng cửa nghỉ trưa - mở lại lúc ${String(next.from / 60).padStart(2, '0')}:00. Khách về hết thì cả đội ra chợ ăn trưa. Sàn có vết bẩn, bấm vào để lau.` : '🌙 Quán đóng cửa. Khách về hết thì cả đội ra chợ ăn tối.', '', '', 4200);
  });
  // Khách quen: thông báo có chân dung lúc ghé quán; lên tim / được ăn món ruột / tặng quà
  game.bus.on('regular/arrived', (e) => {
    const def = content.regulars.get(e.regularId);
    regularToast(`${def.name} ghé quán - "${def.greet}"`, 'regular', portraitHtml(def, 'toast-pic'));
    if (ui.area === 'restaurant') sound.play('bell');
  });
  game.bus.on('regular/visited', (e) => {
    const def = content.regulars.get(e.regularId);
    const max = content.balance.regulars.heartVisits.length;
    const parts = [e.fav ? `${def.name} khen món ruột ngon tuyệt!` : `${def.name} ăn ngon miệng.`];
    if (e.heartUp) parts.push(`Thân thiết lên ${'♥'.repeat(e.hearts)}${'♡'.repeat(max - e.hearts)}`);
    regularToast(parts.join(' '), 'regular good', portraitHtml(def, 'toast-pic'));
    if (e.gift) {
      const gift = content.props.get(e.gift);
      setTimeout(() => toast(`🎁 ${def.name} tặng quán "${gift.name}" - quà đã được chuyển vào kho.`, 'good', portraitHtml(def, 'toast-pic'), 5000), 900);
    }
    if (e.heartUp || e.gift) sound.play('levelup');
  });
  // Quán lên hạng: phòng to hơn nên dựng lại cả khu quán
  const rebuildRestaurant = (keepView = false) => {
    const next = new RestaurantArea(game);
    next.onPaid = restaurant.onPaid;
    restaurant.dispose();
    stage.replaceArea(restaurant, next, keepView);
    restaurant = next;
  };
  // Camera khi bấm xe: nhìn từ trước, đủ cao + xa để thấy trọn mái bạt; điểm nhìn lệch sang phải xe vì bảng bên phải che một phần
  const CART_VIEW: [number, number, number] = [0.4, 3.0, 6.3];
  const CART_LOOK: [number, number] = [0.7, 0.4];
  // Sạp ốc cao 4,8 m và rộng hơn xe đẩy nên lùi xa + nhìn cao hơn mới thấy trọn mái
  const focusCart = (c: { x: number; z: number }) => {
    const oc = game.content.lines.get(game.state.line).cart.kind === 'oc';
    if (oc) stage.focusAt(c.x + 0.8, c.z + 0.2, [0.4, 4.4, 10.8], false, 2.4);
    else stage.focusAt(c.x + CART_LOOK[0], c.z + CART_LOOK[1], CART_VIEW, false, 1.3);
  };
  // Chỉ bản dev: ?cartprev=awning:5,cloth:1 (kèm ?tab=cart) mở sẵn bảng tuỳ chỉnh xe với màu xem thử, camera đã lại gần xe
  if (import.meta.env.DEV && params.has('tab') && params.get('tab') === 'cart') {
    const pv: Record<string, number> = {};
    for (const part of (params.get('cartprev') ?? '').split(',')) {
      const [k, v] = part.split(':');
      if (k && v !== undefined) pv[k] = Number(v);
    }
    if (Object.keys(pv).length) {
      ui.cartPreview = pv;
      setCartPreviewStyle(pv);
      rebuildRestaurant();
    }
    const c = restaurant.cartCenter();
    if (c) setTimeout(() => focusCart(c), 1200);
  }
  // Xem trước: chỉ chiếu lại một đoạn ~1,5 giờ của ca sáng (08:50 → 10:20) rồi tua về đầu - không bao giờ tới giờ đội ra chợ / gọi món
  // Thăm quán (F2) cũng chiếu lại như vậy: quán bạn có khách ra vào, nhân viên đi lại - chỉ là hoạt cảnh, không lưu
  const previewLoop = preview || visit ? { snap: structuredClone(game.state), from: game.state.clock.minute } : null;
  const rewindPreview = () => {
    if (!previewLoop) return;
    const s = game.state as unknown as Record<string, unknown>;
    for (const k of Object.keys(s)) delete s[k];
    Object.assign(s, structuredClone(previewLoop.snap));
    rebuildRestaurant();
    const fade = root.querySelector<HTMLElement>('#preview-fade');
    fade?.classList.remove('on');
    void fade?.offsetWidth;
    fade?.classList.add('on');
  };
  // Xe đẩy lên quán: màn mờ dần → dựng lại cảnh (vỉa hè → quán có mặt bằng) → pháo hoa, kèn, chúc mừng
  game.bus.on('line/shopOpened', (e) => {
    ui.drawer = null;
    const line = content.lines.get(e.line);
    const veil = root.querySelector<HTMLElement>('#upgrade-veil') ?? root.appendChild(Object.assign(document.createElement('div'), { id: 'upgrade-veil' }));
    veil.classList.add('on');
    setTimeout(() => {
      rebuildRestaurant();
      veil.classList.remove('on');
      toast(`🏠 Chúc mừng! Từ ${line.cart.name} giờ đã có ${line.shop.name}!`, 'good');
      sound.play('fanfare');
      restaurant.celebrateUpgrade(() => setTimeout(() => sound.play('firework'), 600));
      setTimeout(() => pushNotice(shopNotice(game)), 2600);
    }, 600);
  });
  let upgradeBusy = false;
  game.bus.on('restaurant/upgraded', (e) => {
    const tier = content.room.tiers[e.tier - 1];
    // Chuyển cảnh lên hạng: đóng bảng, camera lướt vào lô đất vừa dọn → màn sáng dần lên → dựng quán mới đúng góc đó
    // → màn tan ra, camera lùi chậm về toàn cảnh, pháo hoa bắn trên phần quán mới, sàn mới sáng lên, kèn rộn ràng
    ui.drawer = null;
    upgradeBusy = true;
    setTimeout(() => (upgradeBusy = false), 5000);
    const lot = restaurant.lotCenter(e.tier - 1);
    if (stage.areaId === 'restaurant' && lot) stage.focusAt(lot.x, lot.z, LOT_VIEW);
    const veil = root.querySelector<HTMLElement>('#upgrade-veil') ?? root.appendChild(Object.assign(document.createElement('div'), { id: 'upgrade-veil' }));
    setTimeout(() => {
      veil.classList.add('on');
      setTimeout(() => {
        rebuildRestaurant();
        if (stage.areaId === 'restaurant') {
          const c = restaurant.newAreaCenter();
          stage.focusAt(c.x, c.z, LOT_VIEW, true);
        }
        veil.classList.remove('on');
        toast(`${tier.icon} Quán lên hạng: ${tier.name}!`, 'good');
        sound.play('fanfare');
        restaurant.celebrateUpgrade(() => setTimeout(() => sound.play('firework'), 600));
        setTimeout(() => stage.areaId === 'restaurant' && stage.unfocus(2.4), 700);
        setTimeout(() => pushNotice(tierNotice(game, e.tier)), 3200);
      }, 450);
    }, 650);
  });
  // Bếp lên hạng / thuê thêm đầu bếp: dựng lại gian bếp + quầy line
  let lastKitchen = { tier: game.state.restaurant.kitchenTier, chefs: game.state.restaurant.staff.length };
  game.bus.on('lamp/bought', () => rebuildRestaurant(true));
  game.bus.on('cart/styled', () => {
    ui.cartPreview = null;
    setCartPreviewStyle(null);
    rebuildRestaurant(true);
  });
  game.bus.on('lights/bought', () => {
    rebuildRestaurant(true);
    toast('💡 Đã giăng dây đèn cho xe ốc!', 'good', '', 3200);
    sound.play('pop');
  });
  game.bus.on('pole/moved', () => {
    rebuildRestaurant(true);
    toast('⚡ Điện lực đã dời cột điện đi chỗ khác.', 'good', '', 3200);
    sound.play('pop');
  });
  game.bus.on('kitchen/changed', (e) => {
    rebuildRestaurant();
    if (e.tier > lastKitchen.tier) {
      const t = content.balance.kitchen.tiers[e.tier - 1];
      toast(`${t.icon} Bếp lên hạng: ${t.name}! Thuê thêm đầu bếp ở bảng Nhân viên.`, 'good', '', 4200);
      sound.play('levelup');
    } else if (e.chefs > lastKitchen.chefs) {
      toast('🧑‍🍳 Đầu bếp mới vào bếp! Giao món cho từng người ở bảng Nhân viên.', 'good', '', 4200);
      sound.play('bell');
    }
    if (e.tier > lastKitchen.tier) pushNotice(kitchenNotice(game, e.tier));
    lastKitchen = { tier: e.tier, chefs: e.chefs };
  });

  // ---------- Sự kiện sim -> thông báo ----------
  let lastNoFoodToast = 0;
  game.bus.on('level/up', (e) => {
    toast(`🎉 Quán lên cấp ${e.level}!`, 'good');
    pushNotice(levelNotice(game, e.level));
  });
  game.bus.on('day/ended', save);
  game.bus.on('weather/changed', (e) => {
    const w = content.weathers.get(e.id);
    toast(`${w.icon} Trời chuyển: ${w.name}`);
  });
  game.bus.on('party/left', (e) => {
    if (e.reason === 'noFood' && performance.now() - lastNoFoodToast > 6000) {
      lastNoFoodToast = performance.now();
      toast('Khách bỏ về vì quán hết nguyên liệu!', 'bad');
    }
  });

  /** Kho cuối ngày: mọi nguyên liệu / thành phẩm còn lại (theo nhóm), để biết mai cần mua gì. */
  const stockHtml = () => {
    const left = content.items.all().filter((i) => !i.infinite && (game.state.inventory[i.id] ?? 0) > 0);
    if (!left.length) return '<p class="muted">Kho trống trơn - mai nhớ đi chợ nhé!</p>';
    return '<div class="stock-grid">' + left.map((i) => `<span class="chip stock" title="${esc(i.name)}"><span class="big">${i.icon}</span>${esc(i.name)} <b>${game.state.inventory[i.id]}</b></span>`).join('') + '</div>';
  };

  // ---------- Vẽ DOM ----------
  let lastDrawer: string | null = null;
  let farmWasOpen = farmUnlocked(game.ctx);
  /** Bản sao đứng yên đúng chỗ của một phần tử sắp mất, chạy hiệu ứng mờ + thu nhỏ rồi tự xoá. */
  const ghostOut = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const g = el.cloneNode(true) as HTMLElement;
    g.removeAttribute('data-key');
    g.querySelectorAll('[data-ui],[data-cmd]').forEach((n) => { n.removeAttribute('data-ui'); n.removeAttribute('data-cmd'); });
    g.classList.add('ghost-out');
    Object.assign(g.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: '0', zIndex: '60', pointerEvents: 'none' });
    document.body.appendChild(g);
    setTimeout(() => g.remove(), 220);
  };
  // Hộp thoại (.backdrop) bị gỡ khỏi trang: cũng mờ dần thay vì mất ngay
  new MutationObserver((list) => {
    for (const m of list) for (const n of m.removedNodes) {
      if (n instanceof HTMLElement && n.classList.contains('backdrop') && !n.classList.contains('ghost-out')) {
        const g = n.cloneNode(true) as HTMLElement;
        g.classList.add('ghost-out');
        g.style.pointerEvents = 'none';
        g.querySelectorAll('[data-ui],[data-cmd]').forEach((x) => { x.removeAttribute('data-ui'); x.removeAttribute('data-cmd'); });
        document.body.appendChild(g);
        setTimeout(() => g.remove(), 220);
      }
    }
  }).observe(root, { childList: true, subtree: true });
  const renderDom = () => {
    const { state } = game;
    // Vừa đủ cấp + hạng quán: mở khoá nông trại
    if (!farmWasOpen && farmUnlocked(game.ctx)) {
      farmWasOpen = true;
      toast('🌾 Mở khoá Nông trại! Bác nông dân đã tới - bấm nút bên trái thanh dưới để sang trồng rau, nuôi gà.', 'good', '', 6000);
      sound.play('fanfare');
    }
    // Đóng bảng Nông trại (hoặc chuyển bảng khác) thì camera lướt về góc nhìn cả nông trại
    if (lastDrawer === 'farm' && ui.drawer !== 'farm' && (ui.area === 'farm' || ui.area === 'greenhouse')) {
      stage.unfocus();
      ui.farmFocus = null;
      ui.selectedSlot = null;
    }
    // Đóng bảng Chợ thì camera lướt về toàn cảnh chợ
    if (lastDrawer === 'market' && ui.drawer !== 'market' && ui.area === 'market') stage.unfocus();
    // Đóng bảng nhỏ "Mở rộng quán" thì camera lùi về toàn cảnh quán (trừ lúc đang chuyển cảnh lên hạng - tự lo camera)
    // Đóng bảng tuỳ chỉnh xe: bỏ màu xem thử (chưa mua thì xe về màu cũ), camera lùi ra
    if (lastDrawer === 'cart' && ui.drawer !== 'cart') {
      if (ui.cartPreview) {
        ui.cartPreview = null;
        setCartPreviewStyle(null);
        rebuildRestaurant();
      }
      if (ui.area === 'restaurant') stage.unfocus();
    }
    if (lastDrawer === 'lot' && ui.drawer !== 'lot') restaurant.stopLotFlash();
    if (lastDrawer === 'lot' && ui.drawer !== 'lot' && ui.area === 'restaurant' && !upgradeBusy) stage.unfocus();
    lastDrawer = ui.drawer;

    morph($('hud'), hudHtml(game, ui, money.value));
    fitSideColumn();
    morph($('settings'), settingsHtml(ui, sound.prefs, game.state.cuisine));
    morph($('friends'), friendsHtml(friends, content, onlineEnabled || (import.meta.env.DEV && params.get('friends') === 'demo')));
    morph($('calendar'), calendarHtml(game, ui));
    morph($('bankrupt'), state.bankrupt ? bankruptHtml() : policePending(game.ctx) ? policeHtml() : '');
    morph($('notice'), noticeHtml(notices[0], notices.length - 1));
    morph($('rename'), renameHtml(ui));
    morph($('guide'), ui.guide == null ? '' : guideHtml(ui.guide, uiAttr, 'Chơi tiếp'));
    morph($('questdlg'), questHtml(game, ui));
    // Thanh phục vụ: món đang cầm (màu theo bàn) / nhắc quầy line có món
    morph($('service'), ui.area === 'restaurant' && !ui.editLayout ? serviceHtml(game) : '');
    root.classList.toggle('decor-viewing', !!ui.decorView);
    morph($('decorbar'), ui.decorView ? decorBarHtml(game, ui) : '');

    // Thanh chế độ sắp xếp bàn + nút chuyển khu hai bên
    // Nông trại còn khoá (cấp + hạng quán chưa đủ): bỏ nút sang Nông trại / Nhà kính
    const farmOpen = farmUnlocked(game.ctx);
    const navAreas = areas.filter((a) => (a.id !== 'stall' || ui.area === 'stall') && (farmOpen || (a.id !== 'farm' && a.id !== 'greenhouse')));
    const index = navAreas.findIndex((a) => a.id === ui.area);
    const prev = navAreas[index - 1];
    const next = navAreas[index + 1];
    morph(
      $('areabar'),
      ui.editLayout ? editBar() : '', // ngoài chế độ sắp xếp bàn thì không hiện gì (hướng dẫn nằm trong bảng Cài đặt)
    );
    // Thanh dưới: nút sang khu bên trái, các bảng (Khách quen, Thực đơn, Kho), nút sang khu bên phải.
    // Nút chuyển khu tô màu riêng cho dễ phân biệt với nút mở bảng.
    const navBtn = (side: 'left' | 'right', a: Area | undefined) => {
      if (!a) return '';
      // Đang ở khu khác mà quán có việc cần làm: hiện số việc trên nút sang quán
      const alerts = a.id === 'restaurant' ? serviceAlerts(game) : 0;
      const label = `<span class="big">${a.icon}</span><span>${esc(a.label)}</span>`;
      return `<button class="navbtn ${side}" data-key="nav-${side}-${a.id}"${uiAttr(`area:${a.id}`)} title="Sang ${esc(a.label)}">${side === 'left' ? `<i>‹</i>${label}` : `${label}<i>›</i>`}${alerts ? `<span class="badge">${alerts}</span>` : ''}</button>`;
    };
    morph(
      $('tools'),
      navBtn('left', prev) +
        panels
          .filter((p) => !OFF_BAR.includes(p.id))
          .map((p) => {
            const badge = p.badge?.(game) ?? 0;
            return `<button class="${ui.drawer === p.id ? 'on' : ''}" data-key="tool-${p.id}"${uiAttr(`drawer:${p.id}`)}>${p.icon} ${esc(p.label)}${badge ? `<span class="badge">${badge}</span>` : ''}</button>`;
          })
          .join('') +
        navBtn('right', next),
    );

    // Nút chuyển khu nằm ngay trên thanh công cụ: theo chiều cao thật của thanh (màn hẹp thanh xuống 2 hàng)
    root.style.setProperty('--tools-h', `${$('tools').offsetHeight || 40}px`);
    const panel = panels.find((p) => p.id === ui.drawer);
    // Đóng bảng: để lại "bóng" của bảng cũ mờ dần rồi mới mất (không biến mất cái bụp)
    if (!panel && $('drawer').classList.contains('open')) ghostOut($('drawer'));
    $('drawer').classList.toggle('open', !!panel);
    document.body.classList.toggle('drawer-open', !!panel);
    $('drawer').classList.toggle('modal', !!panel?.modal);
    if ($('drawer').dataset.panel !== (panel?.id ?? '')) $('drawer').dataset.panel = panel?.id ?? '';
    // Đang xem trước nội thất toàn quán: bảng Siêu thị ẩn đi, khỏi dựng lại HTML mỗi khung hình
    if (!ui.decorView) morph(
      $('drawer'),
      panel
        ? `<div class="drawer-head" data-key="h-${panel.id}">${panel.modal ? `<b class="plank">${esc(panel.label)}</b>` : `<b>${panel.icon} ${esc(panel.label)}</b>`}<button class="x-close"${uiAttr('drawer:')} aria-label="Đóng">✕</button></div>
           <div id="panel" data-key="${panel.id}">${panel.render(game, ui)}</div>`
        : '',
    );

    morph($('bill'), billHtml(game));
    morph($('meal'), mealHtml(game, ui));
    morph($('coach'), coachHtml(game, ui) || featureTipHtml(game, ui));
    morph($('buy'), ui.area === 'stall' ? buyHtml(game, ui) : '');
    stall.selected = ui.area === 'stall' ? ui.buyItem : null;
    morph(
      $('modal'),
      state.clock.phase !== 'summary'
        ? ''
        : dayEndHtml(game, stockHtml()),
    );
  };

  /** Thanh trên cùng ở chế độ sắp xếp: hướng dẫn, và nút cho món đang chọn (xoay / cất kho / bán lại). */
  const editBar = (): string => {
    const locked = furnitureLocked(game.ctx);
    const note = locked ? `<span class="edit-lock" data-key="edit-lock">🔒 Quán đang mở cửa / còn khách: bàn ghế chỉ dời được ngoài giờ bán - đồ trang trí thì dời thoải mái.</span>` : '';
    return note + editBarInner();
  };
  const editBarInner = (): string => {
    const { state, ctx } = game;
    const sel = ui.editSelected;
    const benchRect = sel === 'bench' ? benchRectOf(ctx) : null;
    if (benchRect) {
      const mid = { x: (benchRect.x1 + benchRect.x2) / 2, y: (benchRect.y1 + benchRect.y2) / 2 };
      const turn = (d: number) => cmd({ type: 'bench/place', x: mid.x, y: mid.y, rot: benchRotOf(ctx) + d });
      return `<b data-key="edit">🪑 Ghế đá chờ</b><span>Kéo để dời, xoay từng 90°. Khách thừa đứng ngay phía trước ghế.</span>
        <div class="btns"><button class="mini"${turn(-1)}>⟲ Xoay 90°</button><button class="mini"${turn(1)}>⟳ Xoay 90°</button><button class="mini"${uiAttr('editSel:')}>Bỏ chọn</button><button class="mini on"${uiAttr('edit')}>✔ Xong</button></div>`;
    }
    if (sel === 'clutter' && clutterRectOf(ctx)) {
      return `<b data-key="edit">📦 Góc chất đồ</b><span>Kéo để dời chồng bàn ghế, chén dĩa và chỗ cất dù. Bồi bàn lấy dù ở ngay phía trước chỗ này.</span>
        <div class="btns"><button class="mini"${uiAttr('editSel:')}>Bỏ chọn</button><button class="mini on"${uiAttr('edit')}>✔ Xong</button></div>`;
    }
    if ((sel === 'kitchen' || sel === 'line') && stallEnabled(ctx)) {
      const kitchen = sel === 'kitchen';
      const lr = kitchen ? null : stallRectOf(ctx, 'line');
      const turnLine = (d: number) => (lr ? cmd({ type: 'stall/place', unit: 'line', x: (lr.x1 + lr.x2) / 2, y: (lr.y1 + lr.y2) / 2, rot: lineRotOf(ctx) + d }) : '');
      const rotBtns = kitchen ? '' : `<button class="mini"${turnLine(-1)}>⟲ Xoay 45°</button><button class="mini"${turnLine(1)}>⟳ Xoay 45°</button>`;
      return `<b data-key="edit">${kitchen ? '🍳 Quầy bếp' : '🛎️ Quầy line'}</b><span>${kitchen ? 'Kéo để dời bàn ốc, bếp nướng và chỗ đầu bếp đứng (không xoay).' : 'Kéo để dời quầy ra món, xoay từng 45°. Bồi bàn đứng lấy món ngay phía trước quầy.'}</span>
        <div class="btns">${rotBtns}<button class="mini"${uiAttr('editSel:')}>Bỏ chọn</button><button class="mini on"${uiAttr('edit')}>✔ Xong</button></div>`;
    }
    const cartAt = sel === 'cart' ? cartPlaceOf(ctx) : null;
    if (cartAt) {
      const turn = (d: number) => cmd({ type: 'cart/place', x: cartAt.x, y: cartAt.y, rot: cartAt.rot + d });
      return `<b data-key="edit">🛒 Xe + quầy bếp</b><span>Kéo để dời (chỉ ở rìa quán), xoay từng 45°. Đầu bếp, quầy line và chỗ khách mua mang về đi theo xe.</span>
        <div class="btns"><button class="mini"${turn(-1)}>⟲ Xoay 45°</button><button class="mini"${turn(1)}>⟳ Xoay 45°</button><button class="mini"${uiAttr('editSel:')}>Bỏ chọn</button><button class="mini on"${uiAttr('edit')}>✔ Xong</button></div>`;
    }
    const table = sel ? tableById(ctx, sel) : null;
    const prop = sel ? state.restaurant.props.find((p) => p.uid === sel && !p.stored) : null;
    if (sel && !table && !prop) ui.editSelected = null;
    // Xem trước: ẩn lưới và nét chọn để thấy quán như lúc chơi
    if (ui.editPreview) return `<b data-key="edit">👀 Đang xem trước</b><span>Lưới đã ẩn - xoay / phóng camera để xem quán có ưng chưa.</span>
      <div class="btns"><button class="mini"${uiAttr('editPreview:0')}>✏️ Sắp xếp tiếp</button><button class="mini on"${uiAttr('edit')}>✔ Xong</button></div>`;
    const preview = `<button class="mini"${uiAttr('editPreview:1')}>👀 Xem trước</button>`;
    const done = `${preview}<button class="mini on"${uiAttr('edit')}>✔ Xong</button>`;
    if (table && !table.fixed) {
      const sell = table.kind ? `<button class="mini"${cmd({ type: 'table/sell', tableId: table.id })}>💰 Bán lại ${coins(resale(ctx, content.tableKinds.get(table.kind).cost))}</button>` : '';
      return `<b data-key="edit">🪑 ${esc(table.name)}</b><span>Kéo để dời, hoặc xoay 90°.</span>
        <div class="btns"><button class="mini"${cmd({ type: 'layout/rotateTable', tableId: table.id })}>⟳ Xoay</button><button class="mini"${cmd({ type: 'table/store', tableId: table.id })}>📦 Cất</button>${sell}<button class="mini"${uiAttr('editSel:')}>Bỏ chọn</button>${done}</div>`;
    }
    if (prop) {
      const def = content.props.get(prop.def);
      const sell = def.giftOnly ? '' : `<button class="mini"${cmd({ type: 'prop/sell', uid: prop.uid })}>💰 Bán ${coins(resale(ctx, def.cost))}</button>`;
      // Tranh treo tường: không kéo, "Đổi chỗ" = sang khung trống kế tiếp
      if (def.wall)
        return `<b data-key="edit">${def.icon} ${esc(def.name)}</b><span>Tranh treo trên tường - đổi sang khung khác hoặc cất kho.</span>
        <div class="btns"><button class="mini"${cmd({ type: 'prop/rotate', uid: prop.uid })}>⇄ Đổi chỗ</button><button class="mini"${cmd({ type: 'prop/store', uid: prop.uid })}>📦 Cất kho</button>${sell}<button class="mini"${uiAttr('editSel:')}>Bỏ chọn</button>${done}</div>`;
      return `<b data-key="edit">${def.icon} ${esc(def.name)}</b><span>Kéo để dời chỗ.</span>
        <div class="btns"><button class="mini"${cmd({ type: 'prop/rotate', uid: prop.uid })}>⟳ Xoay</button><button class="mini"${cmd({ type: 'prop/store', uid: prop.uid })}>📦 Cất kho</button>${sell}<button class="mini"${uiAttr('editSel:')}>Bỏ chọn</button>${done}</div>`;
    }
    // Bàn đã cất: nút bày lại từng bàn
    const stored = (state.restaurant.storedTables ?? []).map((id) => {
      const extra = state.restaurant.extraTables.find((e) => e.id === id);
      const name = extra ? content.tableKinds.get(extra.kind).name : content.tables.has(id) ? content.tables.get(id).name : id;
      return `<button class="mini"${cmd({ type: 'table/unstore', tableId: id })}>↩ Bày ${esc(name)}</button>`;
    }).join('');
    return `<b data-key="edit">🪑 Đang sắp xếp quán</b><span>Kéo bàn ghế, đồ trang trí tới chỗ mới; bấm một món để xoay / cất. Bàn có khách và quầy trước bếp không dời được.${state.restaurant.helpers.length ? ' <b>Kéo nhân viên</b> để giao khu phục vụ.' : ''}</span>
      <div class="btns">${stored}<button class="mini"${cmd({ type: 'layout/reset' })}>↺ Bàn về mặc định</button>${done}</div>`;
  };


  /** Chế độ chụp ảnh: vẽ một khung hình rồi tải về ảnh PNG đặt theo tên quán. */
  const takePhoto = () => {
    stage.render(0, 0);
    const canvas = $('scene') as HTMLCanvasElement;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${game.state.profile.name.replace(/[^\p{L}\p{N}]+/gu, '-')}-ngay-${game.state.clock.day}.png`;
    a.click();
    sound.play('pop');
    $('stage').animate([{ filter: 'brightness(2.2)' }, { filter: 'brightness(1)' }], { duration: 350, easing: 'ease-out' });
  };

  // ---------- Tương tác ----------
  const setArea = (id: string) => {
    if ((id === 'farm' || id === 'greenhouse') && !farmUnlocked(game.ctx)) id = 'restaurant';
    if (id === ui.area) return;
    ui.area = id;
    ui.selectedSlot = null;
    ui.farmFocus = null;
    ui.editLayout = false;
    ui.buyItem = null;
    if (id !== 'stall') ui.stallView = null;
    stage.setArea(id);
    $('scene').animate([{ opacity: 0.15 }, { opacity: 1 }], { duration: 380, easing: 'ease-out' });
  };

  // Bấm vào vật thể trong cảnh 3D (đang thăm quán: chỉ cho bấm nhà kính / sạp chợ để đi vào xem)
  stage.onPick = (pick: Pick, held: number) => (visit && pick.type !== 'building' && pick.type !== 'stall' ? undefined : onPick(pick, held));
  /** Góc camera cố định khi xem bãi đất hoang: chéo từ phía trước bên phải, cách tâm lô ~14 m (gần, góc thấp để thấy rõ rác và rào). */
  const LOT_VIEW: [number, number, number] = [6, 4.6, 12];
  const onPick = (pick: Pick, _held: number) => {
    if (ui.editLayout && ui.editPreview) return; // đang xem trước: không bấm chọn gì
    if (pick.type === 'slot') {
      // Bác đang ở chợ / kiệt sức: nhắc (vẫn mở bảng để xem)
      const blocked = farmerBlocked(game.ctx);
      if (blocked) toast(blocked);
      const slot = game.state.farm.slots.find((s) => s.id === pick.id);
      const type = slot && content.slotTypes.get(slot.type);
      // Camera lướt lại gần ô vừa bấm (vừa phải) và bảng Nông trại chỉ hiện loại ô này
      if (slot) {
        // Luống trong nhà kính nằm ở khu riêng (toạ độ khác) nên không lướt camera
        if (!type?.building) {
          const c = slotCenter(game.ctx, slot);
          stage.focusOn(c.x, c.z, slot.type === 'field' ? 0.55 : 0.62);
        }
        ui.farmFocus = slot.type;
      }
      // Bác nông dân nhận việc hợp trạng thái ô rồi chạy tới làm (systems/farmer.ts).
      // Ô đã có việc chờ, hoặc không có gì để làm ngay: bác chạy tới xem và mở bảng để chọn giống / xem thông tin.
      const queued = slot ? queuedKinds(game.ctx, slot.id) : [];
      if (slot && !queued.length && slot.producerId && slot.stage === 'ready') {
        run({ type: 'farmer/do', kind: 'harvest', slotId: slot.id });
      } else if (slot && !queued.length && !slot.producerId && type?.needsTilling && !slot.tilled) {
        run({ type: 'farmer/do', kind: 'till', slotId: slot.id });
      } else if (slot && !queued.length && slot.producerId && needsWatering(game.ctx, slot)) {
        run({ type: 'farmer/do', kind: 'water', slotId: slot.id });
      } else {
        if (slot && !queued.length) game.dispatch({ type: 'farmer/do', kind: 'visit', slotId: slot.id });
        ui.selectedSlot = pick.id;
        ui.drawer = 'farm';
      }
    } else if (pick.type === 'mill') {
      const mill = game.state.farm.mills.find((m) => m.id === pick.id);
      if (mill) {
        const c = millCenter(game.ctx, mill);
        stage.focusOn(c.x, c.z, 0.6);
        ui.farmFocus = mill.type;
        ui.selectedSlot = null;
        ui.drawer = 'farm';
      }
    } else if (pick.type === 'expand') {
      // Chỗ trống mua thêm: lướt tới chỗ trống đầu tiên của loại đó, mở bảng có nút mua
      const slotType = content.slotTypes.has(pick.id) ? content.slotTypes.get(pick.id) : null;
      const owned = slotType ? game.state.farm.slots.filter((s) => s.type === slotType.id) : [];
      // Loại ô đã đủ số lượng (ao): viền đứt khúc là chỗ NỚI RỘNG ô có sẵn → chọn ô đó để bảng hiện nút nới rộng
      const grow = slotType && owned.length >= slotType.max ? owned[0] : null;
      const house = slotType?.building ? buildingRect(game.ctx, slotType.id) : null;
      const c = house
        ? { x: house.x2 + 2, z: (house.z1 + house.z2) / 2 }
        : grow
        ? slotCenter(game.ctx, grow)
        : slotType
          ? slotCenterAt(game.ctx, slotType.id, owned.length)
          : millCenterAt(game.ctx, pick.id as MillType, game.state.farm.mills.filter((m) => m.type === pick.id).length);
      if (ui.area === 'farm') stage.focusOn(c.x, c.z, 0.62);
      ui.farmFocus = pick.id;
      ui.selectedSlot = grow?.id ?? null;
      ui.drawer = 'farm';
    } else if (pick.type === 'building') {
      // Bấm nhà kính ở nông trại: vào khu bên trong
      setArea(pick.id);
    } else if (pick.type === 'stall' && content.stalls.has(pick.id) && (content.stalls.get(pick.id).kind ?? 'stall') !== 'kiosk' && !content.stalls.get(pick.id).items.length) {
      // Hàng rong (xe hủ tiếu, gánh bánh tráng, xe cà phê): lướt camera tới, mở bảng xem thực đơn
      if (ui.area === 'market') {
        const c = market.stallCenter(pick.id);
        if (c) stage.focusOn(c.x, c.z, 0.26, 1.3);
      }
      ui.selectedStall = pick.id;
      ui.drawer = 'market';
    } else if (pick.type === 'stall') {
      // Sạp nguyên liệu + Tiệm 25caaaaa: vào hẳn bên trong quầy (khu riêng, như nhà kính)
      ui.stallView = pick.id;
      ui.buyItem = null;
      ui.drawer = null;
      stall.show(pick.id);
      setArea('stall');
    } else if (pick.type === 'goods') {
      ui.buyItem = ui.buyItem === pick.id ? null : pick.id;
      sound.play('pop');
    } else if (pick.type === 'menuboard') {
      ui.mealOpen = true;
      ui.mealStall = pick.id;
    } else if (pick.type === 'stain') {
      if (run({ type: 'service/mop', stainId: Number(pick.id) })) sound.play('pop');
    } else if (pick.type === 'lot') {
      // Bấm bãi đất hoang (lô nào cũng vậy): camera lướt tới lô sát quán - lô duy nhất mở được - lô đó sáng lên,
      // rồi mở bảng Quán (thẻ dọn lô / nâng hạng ở đầu bảng)
      const c = restaurant.focusNextLot();
      if (c) stage.focusAt(c.x, c.z, LOT_VIEW);
      ui.drawer = 'lot';
    } else if (pick.type === 'cart' && !ui.editLayout) {
      // Bấm xe đẩy: camera lướt lại gần, mở bảng tuỳ chỉnh màu bên phải (xem thử rồi mới mua)
      const c = restaurant.cartCenter();
      if (c) focusCart(c);
      ui.cartPreview = null;
      ui.drawer = 'cart';
    } else if (pick.type === 'pole') {
      // Bấm cột điện có dán giấy: mở bảng di dời cột
      ui.drawer = ui.drawer === 'pole' ? null : 'pole';
    } else if (pick.type === 'lamp') {
      // Bấm bóng đèn: mở bảng mua thêm bóng đèn (chiều tối khách ghé nhiều hơn)
      ui.drawer = ui.drawer === 'lamp' ? null : 'lamp';
    } else if (pick.type === 'bench' && ui.editLayout) {
      if (benchRectOf(game.ctx)) ui.editSelected = ui.editSelected === 'bench' ? null : 'bench';
    } else if ((pick.type === 'clutter' || pick.type === 'umbrella') && ui.editLayout) {
      // Chế độ sắp xếp: bấm góc chất đồ / chỗ cất dù = chọn cả khối (không mở bảng Dù che mưa)
      if (clutterRectOf(game.ctx)) ui.editSelected = ui.editSelected === 'clutter' ? null : 'clutter';
    } else if (pick.type === 'umbrella' && pick.id !== 'stash') {
      // Bấm bong bóng dù trên quầy bếp / quầy line / bàn dầm mưa: bồi bàn tự mang dù tới dựng luôn
      if (run({ type: 'umbrella/open', tableId: pick.id })) sound.play('pop');
    } else if (pick.type === 'umbrella') {
      // Bấm chỗ cất dù: mở bảng nhỏ bên phải (mua dù / chọn bàn đẩy dù ra / thu dù)
      ui.drawer = ui.drawer === 'umbrella' ? null : 'umbrella';
    } else if (pick.type === 'cashier') {
      // Bấm quầy cashier: đang cầm món giao tận nơi thì mang tới đóng gói; không thì mở bảng Đơn hàng (nhận cuộc gọi)
      const r = game.state.restaurant;
      const carryingTakeout = r.waiter.carrying.some((id) => r.orders.find((o) => o.id === id)?.takeoutId != null);
      if (carryingTakeout) {
        if (run({ type: 'service/handoff' })) sound.play('pop');
      } else ui.drawer = 'contracts';
    } else if ((pick.type === 'cart' || pick.type === 'pass') && ui.editLayout && stallEnabled(game.ctx)) {
      // Xe ốc dạo: bấm bàn ốc / bếp nướng = chọn quầy bếp, bấm quầy ra món = chọn quầy line
      const want = pick.type === 'cart' ? 'kitchen' : 'line';
      ui.editSelected = ui.editSelected === want ? null : want;
    } else if ((pick.type === 'cart' || pick.type === 'pass') && ui.editLayout) {
      // Chế độ sắp xếp: bấm xe / quầy line = chọn cả khối xe (xe + đầu bếp + quầy line + chỗ khách mua mang về)
      if (cartPlaceOf(game.ctx)) ui.editSelected = ui.editSelected === 'cart' ? null : 'cart';
    } else if (pick.type === 'pass') {
      // Bấm quầy line: bồi bàn ra lấy món nấu xong sớm nhất (tối đa 2 món)
      if (run({ type: 'service/pickup' })) sound.play('pop');
    } else if (pick.type === 'party') {
      servePartyAt(Number(pick.id));
    } else if ((pick.type === 'table' || pick.type === 'prop') && ui.editLayout) {
      ui.editSelected = ui.editSelected === pick.id ? null : pick.id;
    } else if (pick.type === 'table' && !ui.editLayout && ui.drawer === 'umbrella') {
      // Đang mở bảng dù: bấm bàn = đẩy dù ra bàn đó (trời mưa) / thu dù về (đã có dù)
      const has = game.state.restaurant.umbrellas?.open.includes(pick.id);
      if (run({ type: has ? 'umbrella/close' : 'umbrella/open', tableId: pick.id })) sound.play('pop');
    } else if (pick.type === 'table' && !ui.editLayout) {
      // Bấm vào bàn = bấm vào nhóm khách ở bàn đó (quầy ghế đơn có nhiều nhóm: ưu tiên nhóm hợp việc đang làm)
      const here = game.state.restaurant.parties.filter((p) => p.tableId === pick.id);
      const carrying = game.state.restaurant.waiter.carrying.length > 0;
      const want = carrying ? here.find((p) => p.phase === 'waitingFood') ?? here.find((p) => needOf(p)) : here.find((p) => needOf(p));
      // Bàn có chén dĩa dơ (và không ai cần phục vụ ngay): dọn bàn
      if (!want && game.state.restaurant.dirty[pick.id]?.length) run({ type: 'service/clean', tableId: pick.id });
      else {
        const party = want ?? here[0];
        if (party) servePartyAt(party.id);
      }
    }
    renderDom();
  };

  /** Người chơi bấm vào một nhóm khách: giao món đang cầm, hoặc mang menu / ghi món nếu họ đang cần. */
  const servePartyAt = (partyId: number) => {
    const party = game.state.restaurant.parties.find((p) => p.id === partyId);
    if (!party) return;
    const w = game.state.restaurant.waiter;
    // Đang cầm món (hoặc đang ra quầy lấy) mà bấm bàn chờ món: giao món của bàn đó
    if (party.phase === 'waitingFood' && (w.carrying.length || w.tasks.some((t) => t.kind === 'pickup'))) {
      if (run({ type: 'service/serve', partyId })) sound.play('pop');
      return;
    }
    const need = needOf(party);
    if (cleanNeed(party) && party.tableId) run({ type: 'service/clean', tableId: party.tableId });
    else if (need === 'menu') run({ type: 'service/menu', partyId });
    else if (need === 'order') run({ type: 'service/takeOrder', partyId });
    // Bàn đang chờ món, chưa cầm món: không nhắc nữa (đã có hướng dẫn chơi + ngày hướng dẫn)
  };

  // Kéo bàn khi đang ở chế độ sắp xếp
  // Kéo bàn / đồ trang trí khi đang ở chế độ sắp xếp; thả ra thì chọn luôn món đó (hiện nút xoay / cất / bán)
  stage.dragFilter = (pick) => ui.editLayout && !ui.editPreview && ((pick.type === 'helper' && !visit) || ((pick.type === 'table' && !tableById(game.ctx, pick.id)?.fixed && !furnitureLocked(game.ctx)) || pick.type === 'prop' || (pick.type === 'bench' && !!benchRectOf(game.ctx) && !furnitureLocked(game.ctx)) || (((pick.type === 'clutter' || pick.type === 'umbrella') && !!clutterRectOf(game.ctx) && !furnitureLocked(game.ctx))) || ((pick.type === 'cart' || pick.type === 'pass') && (!!cartPlaceOf(game.ctx) || stallEnabled(game.ctx)) && !furnitureLocked(game.ctx))));
  stage.onDrag = (pick, x, z, end) => {
    // Kéo nhân viên thuê: đặt khu phục vụ (vòng 2,5 m), thả ở khu quá 6 bàn thì báo lỗi, giữ khu cũ
    if (pick.type === 'helper') {
      if (!end) return restaurant.dragZone(pick.id, x, z);
      const drop = restaurant.endZoneDrag();
      if (drop && run({ type: 'helper/setZone', helperId: drop.id, at: { x: drop.x, y: drop.y } })) sound.play('pop');
      renderDom();
      return;
    }
    const itemKind = pick.type === 'prop' ? 'prop' : pick.type === 'cart' || pick.type === 'pass' ? (stallEnabled(game.ctx) ? (pick.type === 'cart' ? 'kitchen' : 'line') : 'cart') : pick.type === 'clutter' || pick.type === 'umbrella' ? 'clutter' : pick.type === 'bench' ? 'bench' : 'table';
    if (!end) return restaurant.dragItem(itemKind, itemKind === 'cart' || itemKind === 'clutter' || itemKind === 'bench' || itemKind === 'kitchen' || itemKind === 'line' ? itemKind : pick.id, x, z);
    const drop = restaurant.endDrag();
    if (!drop) return;
    ui.editSelected = drop.id;
    if (drop.kind === 'table') run({ type: 'layout/moveTable', tableId: drop.id, x: drop.x, y: drop.y });
    else if (drop.kind === 'bench') run({ type: 'bench/place', x: drop.x, y: drop.y });
    else if (drop.kind === 'kitchen' || drop.kind === 'line') run({ type: 'stall/place', unit: drop.kind, x: drop.x, y: drop.y, ...(drop.kind === 'line' ? { rot: lineRotOf(game.ctx) } : {}) });
    else if (drop.kind === 'clutter') run({ type: 'clutter/place', x: drop.x, y: drop.y });
    else if (drop.kind === 'cart') run({ type: 'cart/place', x: drop.x, y: drop.y, rot: cartPlaceOf(game.ctx)?.rot ?? 0 });
    else run({ type: 'prop/move', uid: drop.id, x: drop.x, y: drop.y });
    renderDom();
  };

  root.addEventListener('click', (event) => {
    const target = event.target as Element;
    if (target.closest('button:not(:disabled)')) sound.play('click');
    const cmdEl = target.closest<HTMLElement>('[data-cmd]');
    if (cmdEl) {
      const command = JSON.parse(cmdEl.dataset.cmd!) as Command;
      const r = cmdEl.getBoundingClientRect();
      // Mua ở chợ: hàng bay từ nút bấm về Kho
      if (run(command) && command.type === 'market/buy') {
        const icon = itemIcon(content.items.get(command.itemId));
        sound.play('buy');
        for (let i = 0; i < Math.min(3, command.qty); i++)
          flyIcon(fx, icon, { x: r.left + r.width / 2, y: r.top + r.height / 2 }, storeEl(), {
            delay: i * 70,
            onArrive: () => {
              bump(storeEl(), 0.5);
              sound.play('pop');
            },
          });
      }
      renderDom();
      return;
    }
    const uiEl = target.closest<HTMLElement>('[data-ui]');
    if (!uiEl) return;
    const [action, ...rest] = uiEl.dataset.ui!.split(':');
    const arg = rest.join(':');
    if (action === 'area') setArea(arg);
    else if (action === 'openDrawer') ui.drawer = arg;
    else if (action === 'drawer') {
      ui.drawer = ui.drawer === arg || !arg ? null : arg;
      if (ui.drawer === 'farm') ui.farmFocus = null; // mở từ nút: xem cả nông trại
    } else if (action === 'farmFocus') ui.farmFocus = arg || null;
    else if (action === 'decorPreview') {
      // Xem trước nội thất ở Siêu thị: tô quán bằng màu món đó (bấm lần nữa / "Thôi" thì về như cũ), đang ở khu khác thì về quán
      // Mỗi loại (sàn / tường / bàn ghế) xem một món, xem cùng lúc nhiều loại được; bấm lại món đang xem thì thôi loại đó
      if (!arg || !content.decor.has(arg)) ui.decorPreview = null;
      else {
        const slot = content.decor.get(arg).slot;
        const next = { ...(ui.decorPreview ?? {}) };
        if (next[slot] === arg) delete next[slot];
        else next[slot] = arg;
        ui.decorPreview = Object.keys(next).length ? next : null;
      }
      if (ui.decorPreview && ui.area !== 'restaurant') setArea('restaurant');
      // Bấm "Xem trước" thì mở màn xem toàn quán (như xem trước quán ở màn chính)
      ui.decorView = !!ui.decorPreview;
    } else if (action === 'decorView') ui.decorView = arg === 'on' && !!ui.decorPreview;
    else if (action === 'cartPick') {
      // Xem thử một màu của xe: dựng lại xe với màu đó (chưa tốn xu)
      const [slot, idx] = arg.split(':');
      const i = Number(idx);
      if ((slot === 'awning' || slot === 'body' || slot === 'cloth') && Number.isInteger(i)) {
        const applied = game.state.profile.cartStyle ?? {};
        const next = { ...(ui.cartPreview ?? {}), [slot]: i };
        if ((applied[slot] ?? 0) === i) delete next[slot];
        ui.cartPreview = Object.keys(next).length ? next : null;
        setCartPreviewStyle(ui.cartPreview);
        rebuildRestaurant(true);
      }
    } else if (action === 'cartReset') {
      ui.cartPreview = null;
      setCartPreviewStyle(null);
      rebuildRestaurant(true);
    } else if (action === 'shopTab') ui.shopTab = arg;
    else if (action === 'invTab') ui.invTab = arg;
    else if (action === 'menuTab') {
      ui.menuTab = arg === 'learn' ? 'learn' : 'have';
      ui.menuFocus = null;
    } else if (action === 'noticeClose') notices.shift();
    else if (action === 'noticeTry') {
      // Xem thử theo nhóm: mở đúng bảng của nhóm đó (Thực đơn thì nhấn các món mới mở khóa, rê chuột / chạm vào là thôi nhấn)
      const n = notices.shift();
      const drawer = GROUPS[arg as NoticeGroup]?.drawer;
      if (n && drawer) {
        ui.drawer = drawer;
        if (arg === 'menu') {
          ui.menuTab = 'learn';
          ui.menuFocus = n.items.flatMap((it) => (it.recipe ? [it.recipe] : []));
          setTimeout(() => root.querySelector('.dish-card.focus')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 250);
        }
        if (arg === 'farm') ui.farmFocus = null;
        if (arg === 'menu') setArea('restaurant');
      }
    }
    else if (action === 'itemTip') ui.itemTip = ui.itemTip === arg ? null : arg;
    else if (action === 'speed') ui.speed = Number(arg);
    else if (action === 'settings') ui.settings = arg === 'close' ? false : !ui.settings;
    else if (action === 'preview') {
      // Xem trước xong: về màn chọn quán (back) hoặc sang bước chọn chủ quán với quán này (pick)
      location.href = `${location.pathname}?${arg === 'pick' ? 'choose' : 'pick'}=${preview}${line ? `&line=${line}` : ''}`;
      return;
    } else if (action === 'restart') {
      // Phá sản: xoá save, về màn mở đầu chơi ván mới
      try {
        localStorage.removeItem(SAVE_KEY);
      } catch {
        /* trình duyệt chặn bộ nhớ: bỏ qua */
      }
      location.href = location.pathname;
      return;
    } else if (action === 'calendar') ui.calendar = arg === 'close' ? null : arg === 'open' ? (ui.calendar == null ? 0 : null) : Number(arg) || 0;
    else if (action === 'pickup') {
      if (run({ type: 'service/pickup' })) sound.play('pop');
    }
    else if (action === 'handoff') {
      if (run({ type: 'service/handoff' })) sound.play('pop');
    }
    else if (action === 'rename') {
      if (arg === 'close') ui.rename = null;
      else if (arg === 'ok') submitRename();
      else {
        ui.renameKind = arg === 'owner' ? 'owner' : 'shop';
        ui.rename = ui.renameKind === 'owner' ? game.state.owner.name : game.state.profile.name;
        renderDom();
        // Đặt con trỏ vào ô nhập, chọn sẵn tên cũ để gõ đè
        const input = root.querySelector<HTMLInputElement>('[data-rename-input]');
        input?.focus();
        input?.select();
        return;
      }
    } else if (action === 'photo') {
      ui.photo = arg !== 'close';
      if (ui.photo) Object.assign(ui, { drawer: null, settings: false, editLayout: false });
      root.classList.toggle('photo-mode', ui.photo);
    } else if (action === 'snap') {
      takePhoto();
      return;
    } else if (action === 'editSel') ui.editSelected = arg || null;
    else if (action === 'editPreview') {
      ui.editPreview = arg === '1';
      ui.editSelected = null;
    }
    else if (action === 'quest') ui.questOpen = arg !== 'close';
    else if (action === 'coach') {
      // Nút trên thẻ hướng dẫn: sang khu cần tới / vào thẳng sạp chợ
      const [kind, id] = arg.split(':');
      ui.drawer = null;
      if (kind === 'area') setArea(id);
      else if (kind === 'stall' && content.stalls.has(id)) {
        ui.stallView = id;
        ui.buyItem = null;
        stall.show(id);
        setArea('stall');
      }
    }
    else if (action === 'guide') {
      // Mở hướng dẫn từ Cài đặt: đóng Cài đặt, game vẫn tạm dừng tới khi đóng hướng dẫn
      ui.settings = false;
      ui.guide = arg === 'close' ? null : Number(arg) || 0;
    }
    else if (action === 'meal') {
      // "Xong": chốt bữa cho ai đã gọi ít nhất một món (ai chưa gọi thì quá hạn tự chọn) rồi đóng bảng
      if (arg === 'done') {
        const c = game.state.crew;
        if (c.pending.some((p) => c.meals.some((l) => l.who === p.who))) run({ type: 'crew/confirm' });
      }
      ui.mealOpen = arg !== 'close' && arg !== 'done';
      if (ui.mealOpen) ui.mealStall = null;
    } else if (action === 'mealWho') ui.mealWho = arg || null;
    else if (action === 'mealStall') ui.mealStall = arg || null;
    else if (action === 'buy') ui.buyItem = arg === 'close' ? null : arg;
    else if (action === 'noop') return;
    else if (action === 'music') sound.setMusic(!sound.prefs.music);
    else if (action === 'sfx') sound.setSfx(!sound.prefs.sfx);
    else if (action === 'look') {
      // Đổi kiểu vẽ (bột màu ↔ màu sáp): lưu ván rồi tải lại, bỏ ?look= trên đường dẫn để lựa chọn mới có hiệu lực
      setLook(look === 'crayon' ? 'gouache' : 'crayon');
      save();
      const url = new URL(location.href);
      url.searchParams.delete('look');
      location.replace(url.toString());
      return;
    }
    else if (action === 'hoods') setHoods(!hoodsEnabled());
    else if (action === 'view3d') {
      // Siêu thị · "Xem chi tiết": popup xem model 3D của món (nội thất, đồ trang trí, bàn lẻ)
      const [kind, id] = arg.split(':');
      const { content: ct, state: st } = game;
      if (kind === 'decor' && ct.decor.has(id)) {
        const d = ct.decor.get(id);
        openViewer(`${d.icon} ${d.name}`, d.slot === 'furniture' ? 'Bộ bàn bốn + ghế' : d.slot === 'floor' ? 'Mẫu sàn' : 'Mẫu góc tường', () => decorModel(d, siteCuisine(st)));
      } else if (kind === 'prop' && ct.props.has(id)) {
        const p = ct.props.get(id);
        openViewer(`${p.icon} ${p.name}`, '', () => makeProp(p.model, p.icon));
      } else if (kind === 'table' && ct.tableKinds.has(id)) {
        const k = ct.tableKinds.get(id);
        openViewer(`${k.icon} ${k.name}`, 'Theo bộ bàn ghế đang dùng', () => decorModel(ct.decor.get(st.decor.equipped.furniture), siteCuisine(st), k.seats));
      } else if (kind === 'pet' && ct.pets.has(id)) {
        const p = ct.pets.get(id);
        openViewer(`${p.icon} ${p.name}`, '', () => makePet(p.id));
      }
      return;
    }
    else if (action === 'slot') ui.selectedSlot = ui.selectedSlot === arg ? null : arg;
    else if (action === 'stall') ui.selectedStall = arg || null;
    else if (action === 'tipRain') {
      // Thẻ mẹo mưa: mở thẳng Siêu thị ở tab Trang thiết bị (có cây dù)
      run({ type: 'tip/seen', id: 'rain' });
      ui.shopTab = 'equipment';
      ui.drawer = 'shop';
    } else if (action === 'tipTry') {
      // Thẻ mẹo: đánh dấu đã xem rồi bật luôn chế độ sắp xếp để người chơi kéo thử
      run({ type: 'tip/seen', id: arg });
      if (furnitureLocked(game.ctx)) {
        toast('Chỉ sắp xếp quán ngoài giờ làm việc (giữa các ca, khi quán hết khách).', 'bad');
        return;
      }
      setArea('restaurant');
      ui.editLayout = true;
      ui.editSelected = null;
      ui.drawer = null;
    } else if (action === 'edit') {
      const on = !ui.editLayout;
      if (on && furnitureLocked(game.ctx)) {
        toast('Chỉ sắp xếp quán ngoài giờ làm việc (giữa các ca, khi quán hết khách).', 'bad');
        return;
      }
      setArea('restaurant');
      ui.editLayout = on;
      ui.editPreview = false;
      ui.editSelected = null;
      if (on) ui.drawer = null;
    } else if (action === 'fullscreen') {
      // Khoá xoay ngang chỉ được trình duyệt cho phép khi đang toàn màn hình (Android); iOS thì người chơi tự xoay máy.
      const lock = () => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape').catch(() => {});
      if (document.fullscreenElement) void document.exitFullscreen();
      else void document.documentElement.requestFullscreen?.().then(lock).catch(() => {});
    } else if (action === 'friends') {
      void friendsAction(arg);
      if (arg === 'close') renderDom();
      return;
    } else if (action === 'visit' && arg === 'home') {
      // Về quán mình: ván của mình chạy tiếp từ đúng chỗ đã lưu
      try {
        sessionStorage.removeItem(VISIT_KEY);
      } catch {
        /* bỏ qua */
      }
      location.href = loadSave(content) ? `${location.pathname}?play` : location.pathname;
      return;
    } else if (action === 'home') {
      // Về màn hình mở đầu: lưu rồi tải lại trang (màn mở đầu có Chơi tiếp / Ván mới)
      save();
      location.href = location.pathname;
      return;
    }
    renderDom();
  });
  window.addEventListener('pagehide', save);
  // ---------- F3 · Bạn bè online (Supabase, lớp A) ----------
  const friends = newFriendsView();
  /** Sang thăm quán bạn từ bản chụp trên máy chủ: lưu ván mình rồi mở chế độ thăm. */
  const goVisit = (raw: string) => {
    try {
      sessionStorage.setItem(VISIT_KEY, raw);
    } catch {
      return toast('Trình duyệt không cho lưu tạm dữ liệu, không mở được quán này.', 'bad', '', 4200);
    }
    save();
    leaving = true;
    location.href = `${location.pathname}?visit&at=${Math.floor(game.state.clock.minute)}`;
  };
  const friendError = (e: unknown) => (e as Error)?.message || 'Có lỗi, thử lại sau.';
  const friendName = (f: { owner_name: string; shop_name: string }) => (f.owner_name || 'chủ quán') + (f.shop_name ? ' (' + f.shop_name + ')' : '');
  /** Tải danh sách bạn, báo số bạn cho sim (thành tựu 🤝 Hội bạn thân). */
  const fetchFriends = async () => {
    const list = await listFriends();
    if (!visit && !preview) game.dispatch({ type: 'achievement/friends', count: list.length });
    return list;
  };
  /** Kết nối + tải danh sách bạn + mã QR. */
  const loadFriends = async () => {
    friends.status = 'loading';
    friends.error = '';
    renderDom();
    try {
      friends.me = await signIn();
      friends.friends = await fetchFriends();
      friends.qr = await qrSvg(inviteLink(friends.me.friend_code)).catch(() => '');
      friends.status = 'ready';
    } catch (e) {
      friends.status = 'error';
      friends.error = friendError(e);
    }
    renderDom();
  };
  /** Chạy một thao tác với máy chủ: khoá nút trong lúc chờ, lỗi thì hiện trong bảng. */
  const busy = async (job: () => Promise<void>) => {
    if (friends.busy) return;
    friends.busy = true;
    friends.error = '';
    renderDom();
    try {
      await job();
    } catch (e) {
      friends.error = friendError(e);
    }
    friends.busy = false;
    renderDom();
  };
  let lastPush = 0;
  /** Đang bật "cho ghé thăm": đẩy bản chụp quán mới (hết ngày, trước khi đi thăm bạn…); lỗi thì im lặng, lần sau đẩy lại. */
  const syncSnapshot = async (force = false) => {
    const me = friends.me;
    if (!me?.sharing || visit || preview || fresh) return;
    if (!force && performance.now() - lastPush < 60_000) return;
    lastPush = performance.now();
    try {
      me.snapshot_at = await pushSnapshot(me, game.state);
    } catch {
      /* mất mạng / máy chủ bận: bỏ qua */
    }
  };
  async function friendsAction(arg: string): Promise<void> {
    const [what, id] = arg.split(':');
    const me = friends.me;
    if (what === 'open') {
      friends.open = true;
      friends.removeId = null;
      friends.confirmDelete = false;
      if (onlineEnabled && (!me || friends.status !== 'ready')) await loadFriends();
      else if (onlineEnabled) await busy(async () => void (friends.friends = await fetchFriends()));
    } else if (what === 'close') {
      friends.open = false;
      friends.showQr = false;
    } else if (what === 'retry') await loadFriends();
    else if (what === 'refresh') await busy(async () => void (friends.friends = await fetchFriends()));
    else if (what === 'qr') {
      friends.showQr = !friends.showQr;
      renderDom();
    } else if (!me) return;
    else if (what === 'copy') {
      try {
        await navigator.clipboard.writeText(inviteLink(me.friend_code));
        toast('📋 Đã chép link mời - dán gửi cho bạn bè nhé.', 'good');
      } catch {
        friends.showQr = true;
        renderDom();
        toast('Trình duyệt không cho chép - link nằm dưới mã QR.', 'bad');
      }
    } else if (what === 'share') {
      const url = inviteLink(me.friend_code);
      const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
      if (nav.share) await nav.share({ title: 'Quán Nhà Vườn', text: 'Kết bạn với mình trong Quán Nhà Vườn (mã ' + me.friend_code + ') rồi ghé thăm quán nhau nhé!', url }).catch(() => {});
      else await friendsAction('copy');
    } else if (what === 'sharing') {
      await busy(async () => {
        save();
        friends.me = await setSharing(me, !me.sharing, game.state);
        lastPush = performance.now();
        toast(friends.me.sharing ? '🏡 Đã mở cửa cho bạn bè ghé thăm.' : '🔒 Đã đóng cửa với khách thăm.', 'good');
      });
    } else if (what === 'add') {
      const input = root.querySelector<HTMLInputElement>('[data-friend-code]');
      const code = (input?.value ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (!code) return;
      await busy(async () => {
        const f = await addFriend(code);
        if (input) input.value = '';
        friends.friends = await fetchFriends();
        toast('🤝 Đã kết bạn với ' + friendName(f) + '!', 'good', '', 3600);
      });
    } else if (what === 'remove' && id) {
      if (friends.removeId !== id) {
        friends.removeId = id;
        renderDom();
        return;
      }
      friends.removeId = null;
      await busy(async () => {
        await removeFriend(id);
        friends.friends = await fetchFriends();
      });
    } else if (what === 'visit' && id) {
      await busy(async () => {
        await syncSnapshot(true);
        const res = readSnapshot(await friendSnapshot(id), content);
        if (!res.ok) throw new Error(res.reason);
        goVisit(res.raw);
      });
    } else if (what === 'delete') {
      friends.confirmDelete = true;
      renderDom();
    } else if (what === 'deleteNo') {
      friends.confirmDelete = false;
      renderDom();
    } else if (what === 'deleteYes') {
      await busy(async () => {
        await deleteMe();
        Object.assign(friends, newFriendsView());
        toast('🗑 Đã gỡ hết dữ liệu online của bạn.', 'good');
      });
    }
  }
  if (import.meta.env.DEV && params.get('friends') === 'demo') {
    // Chỉ bản dev: ?friends=demo - bảng Bạn bè với dữ liệu mẫu (không cần máy chủ) để xem giao diện
    Object.assign(friends, { open: true, status: 'ready', me: { id: 'me', friend_code: 'K7Q2MX', sharing: true, snapshot_at: new Date(Date.now() - 3600e3).toISOString() } });
    friends.friends = [
      { id: 'a', owner_name: 'Lan', shop_name: 'Quán Nhà Lan', cuisine: 'jp', game_day: 31, sharing: true, snapshot_at: new Date(Date.now() - 600e3).toISOString() },
      { id: 'b', owner_name: 'Anh Tuấn', shop_name: 'Ốc Cô Ba', cuisine: 'oc', game_day: 12, sharing: true, snapshot_at: new Date(Date.now() - 2 * 86400e3).toISOString() },
      { id: 'c', owner_name: 'Minh', shop_name: 'Tiệm Mì Hàn', cuisine: 'kr', game_day: 4, sharing: false, snapshot_at: null },
    ];
    void qrSvg(inviteLink('K7Q2MX')).then((svg) => (friends.qr = svg));
  } else if (import.meta.env.DEV && params.has('friends')) void friendsAction('open'); // ?friends: mở sẵn bảng Bạn bè
  if (onlineEnabled && !visit && !preview) {
    // Hết ngày: đẩy quán mới cho bạn bè (khi đang bật cho ghé thăm)
    game.bus.on('day/started', () => void syncSnapshot(true));
    // Mở game bằng link mời: kết bạn luôn rồi mở bảng Bạn bè
    const invite = takeInvite();
    if (invite) {
      void (async () => {
        try {
          friends.me = await signIn();
          const f = await addFriend(invite);
          toast('🤝 Đã kết bạn với ' + friendName(f) + '!', 'good', '', 4200);
        } catch (e) {
          toast('🤝 ' + friendError(e), 'bad', '', 4200);
        }
        await friendsAction('open');
      })();
    } else if (usedBefore() && !fresh) {
      // Đã từng dùng tính năng bạn bè trên máy này: đăng nhập lại ngầm để hết ngày tự đẩy quán
      void signIn().then((me) => void (friends.me = me), () => {});
    }
  }

  /** Cột nút tròn dưới đồng hồ: màn thấp không đủ chỗ (tính cả thanh dưới nếu nằm ngang hàng) thì chia 2 cột. */
  function fitSideColumn(): void {
    const col = root.querySelector<HTMLElement>('.side-col');
    const clock = root.querySelector<HTMLElement>('.hud-right .clock');
    const first = col?.firstElementChild as HTMLElement | null;
    if (!col || !clock || !first) return;
    const gap = 6;
    const need = col.children.length * (first.offsetHeight + gap);
    const tools = $('tools').getBoundingClientRect();
    const colLeft = first.getBoundingClientRect().left;
    const floor = tools.height && tools.right > colLeft ? tools.top : window.innerHeight;
    col.classList.toggle('two-col', need > floor - clock.getBoundingClientRect().bottom - 16);
  }

  /** Công an khu vực (quán ốc): game dừng, chủ quán chọn bồi dưỡng hay để thu một bàn đôi. */
  function policeHtml(): string {
    const money = bribeOf(game.ctx);
    const table = seizableTable(game.ctx);
    const afford = canAfford(game.ctx, money);
    const neither = !table && !afford;
    return `<div class="backdrop"><div class="dialog police" role="dialog" aria-label="Công an khu vực">
      <h2>👮 Công an khu vực</h2>
      <p>"Quán bày bàn ghế lấn chiếm lề đường, cản lối người đi bộ. Chủ quán tính sao đây?"</p>
      <div class="police-choices">
        <button class="primary"${cmd({ type: 'event/police', choice: 'bribe' })}${afford ? '' : ' disabled'}>💵 Bồi dưỡng · ${coins(money)}</button>
        <button${cmd({ type: 'event/police', choice: 'table' })}${table || neither ? '' : ' disabled'}>${neither ? '🙏 Xin khất lần sau (mất uy tín)' : `🪑 Để công an thu ${table ? esc(table.name) : 'một bàn đôi'}`}</button>
      </div>
      <p class="muted">${table ? 'Bàn bị thu thì mất luôn, muốn có lại phải mua bàn mới ở Siêu thị. Uy tín giảm nhẹ.' : 'Bàn đôi nào cũng đang có khách - chỉ còn cách bồi dưỡng.'}</p>
    </div></div>`;
  }

  /** Màn phá sản: nợ quá mức cho phép, hết ván. */
  function bankruptHtml(): string {
    const { state, content } = game;
    return `<div class="backdrop"><div class="dialog bankrupt" role="dialog" aria-label="Phá sản">
      <h2>💸 Phá sản rồi!</h2>
      <p>Quán nợ ${moneyText(-state.money)} xu, quá mức cho phép (${content.balance.debtLimit} xu). Ván này dừng ở đây.</p>
      <p class="muted">Đã chơi ${state.clock.day} ngày · cấp ${state.level} · phục vụ ${state.stats.total.guestsServed ?? 0} khách.</p>
      <button class="primary"${uiAttr('restart')}>🌱 Chơi ván mới</button>
    </div></div>`;
  }

  /** Đổi tên theo ô nhập trong hộp đổi tên; lỗi (trống, quá dài) thì giữ hộp mở để sửa. */
  function submitRename(): void {
    const input = root.querySelector<HTMLInputElement>('[data-rename-input]');
    if (!input) return;
    if (ui.renameKind === 'owner') {
      if (run({ type: 'profile/renameOwner', name: input.value })) {
        ui.rename = null;
        toast(`🙋 Chào ${game.state.owner.name}!`, 'good');
      }
    } else if (run({ type: 'profile/rename', name: input.value })) {
      ui.rename = null;
      toast(`🏮 Biển hiệu mới: ${game.state.profile.name}`, 'good');
    }
  }

  // Phím tắt: Esc đóng Cài đặt, Space tạm dừng / chạy tiếp
  let resumeSpeed = 1;
  window.addEventListener('keydown', (e) => {
    if (ui.rename != null && e.key === 'Enter') submitRename();
    else if (ui.rename != null && e.key === 'Escape') ui.rename = null;
    else if (ui.rename != null) return; // đang gõ tên: không bắt phím tắt
    else if (e.key === 'Escape' && ui.guide != null) ui.guide = null;
    else if (e.key === 'Escape' && ui.mealOpen) ui.mealOpen = false;
    else if (e.key === 'Escape' && ui.buyItem) ui.buyItem = null;
    else if (e.key === 'Escape' && ui.questOpen) ui.questOpen = false;
    else if (e.key === 'Escape' && ui.photo) {
      ui.photo = false;
      root.classList.remove('photo-mode');
    } else if (e.key === 'Escape' && ui.settings) ui.settings = false;
    else if (e.key === 'Escape' && ui.calendar != null) ui.calendar = null;
    else if (e.code === 'Space' && !(e.target instanceof HTMLInputElement)) {
      e.preventDefault();
      if (ui.speed > 0) [resumeSpeed, ui.speed] = [ui.speed, 0];
      else ui.speed = resumeSpeed;
    } else return;
    renderDom();
  });

  // ---------- Vòng lặp chính ----------
  let last = performance.now();
  let domTimer = 0;
  let saveTimer = 0;
  let sceneAcc = 0;
  const frame = (now: number) => {
    // Giới hạn dt: tab bị ẩn thì game tạm dừng thay vì tua một mạch.
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    // Mở bảng Cài đặt, bảng gọi món cho đội hay hoá đơn ăn uống thì game tạm dừng; đóng lại chạy tiếp ở tốc độ đã chọn
    // Sắp xếp bàn ghế, mở Siêu thị (mua đồ nâng cấp) cũng tạm dừng để người chơi thong thả
    const speed = visit ? 1 : game.state.bankrupt || !!policePending(game.ctx) || notices.length > 0 || ui.settings || ui.editLayout || ui.drawer === 'shop' || ui.calendar != null || ui.rename != null || friends.open || ui.mealOpen || billDue(game.ctx) ? 0 : ui.speed;
    game.tick(dt * speed * content.balance.minutesPerSecond);
    // Xem trước nội thất chỉ khi bảng Siêu thị còn mở
    if (ui.drawer !== 'shop') ui.decorPreview = null;
    if (ui.drawer !== 'menu') ui.menuFocus = null;
    if (!ui.decorPreview) ui.decorView = false;
    restaurant.previewDecor = ui.decorPreview ?? null;
    stage.env.selectedSlot = ui.selectedSlot;
    stage.env.editLayout = ui.editLayout && !ui.editPreview && ui.area === 'restaurant';
    stage.env.editHide = ui.editLayout && ui.area === 'restaurant';
    stage.env.editSelected = ui.editSelected;
    // Dialog lớn che gần hết màn hình: cảnh 3D phía sau chỉ vẽ ~15 khung/giây (đỡ giật khi cuộn / bấm trong dialog)
    const covered = (!!panels.find((p) => p.id === ui.drawer)?.modal && !ui.decorView) || ui.settings || ui.calendar != null || friends.open || ui.questOpen;
    sceneAcc += dt;
    if (!covered || sceneAcc >= 1 / 15) {
      stage.render(sceneAcc, speed);
      sceneAcc = 0;
    }
    sound.setRain(ui.area === 'restaurant' ? stage.env.rain * 0.4 : stage.env.rain);

    // Tiền: số trên HUD chạy dần tới giá trị thật, có chữ +/- nổi lên khi đổi
    const shown = money.step(game.state.money, dt);
    const el = moneyNum();
    if (el && el.textContent !== moneyText(shown)) el.textContent = moneyText(shown);
    const diff = Math.round(game.state.money - lastMoney);
    if (diff !== 0) {
      lastMoney = game.state.money;
      floatText(fx, diff > 0 ? `+${diff}` : `${diff}`, el, diff > 0 ? 'good' : 'bad');
      if (diff > 0) bump(el, 0.4);
    }
    if ((domTimer += dt) >= 1 / DOM_FPS) {
      domTimer = 0;
      // Xem trước: quán tự chạy (tự phục vụ, đội tự gọi món, tự trả tiền) - người xem chỉ ngắm
      if (preview || visit) previewAuto(game);
      if (previewLoop && game.state.clock.minute - previewLoop.from >= PREVIEW_LOOP_MINUTES) rewindPreview();
      renderDom();
    }
    if ((saveTimer += dt) >= AUTOSAVE_SECONDS) {
      saveTimer = 0;
      save();
    }
    requestAnimationFrame(frame);
  };
  renderDom();
  requestAnimationFrame(frame);

  // Tiện cho việc debug / để AI agent kiểm tra qua console.
  // window.stage: tự vẽ khung hình (stage.render(dt, 1)) khi preview bị bóp requestAnimationFrame.
  if (import.meta.env.DEV) {
    Object.assign(window as unknown as { game: Game; stage: Stage }, { game, stage });
    // zfight(): tìm mặt trùng nhau gây nhấp nháy (xem src/dev/zfight.ts)
    void import('../dev/zfight').then((m) => Object.assign(window, { zfight: (root = (stage as unknown as { scene: THREE.Object3D }).scene, tol?: number, top?: number) => m.findZFight(root, tol, 0.0004, top) }));
  }
}

/** Save hợp lệ của phiên bản hiện tại, hoặc null (chưa có / hỏng / từ bản cũ trước khi có phong cách quán). */
export function loadSave(content: Content): ReturnType<typeof deserialize> {
  return deserialize(readSave(), content);
}

function readSave(): string | null {
  try {
    return localStorage.getItem(SAVE_KEY);
  } catch {
    return null;
  }
}

/** Độ dài đoạn chiếu lại khi xem trước quán (phút game; 90 phút ≈ 1 phút thực ở x1). */
const PREVIEW_LOOP_MINUTES = 90;

/** Xem trước quán: người phục vụ mẫu làm mọi việc, đội tự gọi món / trả tiền - không có bảng nào hiện lên chặn màn. */
function previewAuto(game: Game): void {
  for (const c of autoServeCommands(game.ctx)) game.dispatch(c);
  if (game.state.crew.pending.length) game.dispatch({ type: 'crew/autoOrder' });
  if (billDue(game.ctx)) game.dispatch({ type: 'crew/pay' });
  if (game.state.money < 100) game.state.money = 500; // ván xem trước không bao giờ hết tiền
}

const VISIT_KEY = 'quan-nha-vuon/visit';
/** Khoá save trong localStorage. */
const SAVE_KEY = 'quan-nha-vuon/save';

/** F1: bản chụp quán đang thăm (cất trong sessionStorage), null nếu không có / hỏng. */
function readVisit(content: Content): GameState | null {
  try {
    return deserialize(sessionStorage.getItem(VISIT_KEY), content);
  } catch {
    return null;
  }
}

/**
 * Chỉ bản dev: ?max - dựng ván "tối thượng" để xem quán khi đã mua hết: cấp cao, hạng quán + hạng bếp cao nhất, đủ đầu bếp /
 * nhân viên / shipper, mọi trang thiết bị, mọi món, nội thất đắt nhất mỗi loại, thú cưng, đồ trang trí, thêm bàn tới khi hết chỗ,
 * nông trại mua đủ ô / nới hết bậc / đủ cối, người làm vườn, dụng cụ. Đi qua lệnh thật nên luật đặt chỗ vẫn giữ.
 */
function maxOut(game: Game): void {
  const { content, state } = game;
  const run = (c: Command) => game.dispatch(c).ok;
  const repeat = (c: () => Command, max = 40) => {
    for (let i = 0; i < max && run(c()); i++);
  };
  Object.assign(state, { money: 9_999_999, level: 50, reputation: 5 });
  state.restaurant.lots = { cleared: content.room.tiers.length - 1 };
  repeat(() => ({ type: 'restaurant/upgrade' }));
  repeat(() => ({ type: 'kitchen/upgrade' }));
  repeat(() => ({ type: 'chef/hire' }));
  repeat(() => ({ type: 'helper/hire' }));
  repeat(() => ({ type: 'courier/hire' }));
  for (const u of content.upgrades.all()) run({ type: 'upgrade/buy', upgradeId: u.id });
  for (const r of lineRecipes(content, state)) run({ type: 'menu/unlock', recipeId: r.id });
  // Nội thất: mỗi loại chọn món đắt nhất của phong cách quán này
  const best = new Map<string, { id: string; cost: number }>();
  for (const d of decorFor(content, siteCuisine(state), stateCountry(content, state), state.line)) if (d.cost > (best.get(d.slot)?.cost ?? -1)) best.set(d.slot, { id: d.id, cost: d.cost });
  for (const { id } of best.values()) {
    run({ type: 'decor/buy', decorId: id });
    run({ type: 'decor/equip', decorId: id });
  }
  for (const p of content.pets.all()) {
    run({ type: 'pet/adopt', petId: p.id });
    run({ type: 'pet/set', petId: p.id, out: true });
  }
  for (const p of content.props.all()) if (!p.giftOnly && (!p.cuisine || p.cuisine === state.cuisine)) run({ type: 'prop/buy', propId: p.id });
  // Thêm bàn: lần lượt từng loại, tới khi không còn chỗ
  const kinds = content.tableKinds.all();
  for (let i = 0, fails = 0; i < 60 && fails < kinds.length; i++) fails = run({ type: 'table/buy', kind: kinds[i % kinds.length].id }) ? 0 : fails + 1;
  // Nông trại
  for (const t of content.slotTypes.all()) repeat(() => ({ type: 'farm/buySlot', slotType: t.id }), 30);
  for (const s of state.farm.slots) repeat(() => ({ type: 'farm/upgradeSlot', slotId: s.id }), 10);
  for (const m of content.mills.all()) repeat(() => ({ type: 'mill/buy', millType: m.id as MillType }), 10);
  repeat(() => ({ type: 'gardener/hire' }));
  for (const t of farmTools) run({ type: 'tool/buy', toolId: t.id });
  // Kho đầy nguyên liệu (khỏi hiện cảnh báo hết hàng)
  for (const it of content.items.all()) if (!it.infinite) addItem(game.ctx, it.id, 200);
}

/**
 * Chỉ bản dev: ?tier=N - quán vừa lên hạng N: cấp người chơi = cấp mở hạng đó, nâng bếp tới hạng cao nhất cấp đó cho phép,
 * thuê đủ đầu bếp / nhân viên phục vụ. Bàn ghế, nội thất giữ như ván mới để thấy đúng phòng của hạng.
 */
function tierUp(game: Game, n: number): void {
  const { content, state } = game;
  const tier = content.room.tiers[Math.min(n, content.room.tiers.length) - 1];
  Object.assign(state, { money: 9_999_999, level: Math.max(state.level, tier.level) });
  state.restaurant.lots = { cleared: Math.max(state.restaurant.lots?.cleared ?? 0, tier.id - 1) };
  while (state.restaurant.tier < tier.id && game.dispatch({ type: 'restaurant/upgrade' }).ok);
  // Bếp giữ nguyên hạng (Bếp nhỏ) như người chơi thật; muốn nâng bếp thì thêm ?ktier=2 / 3
  const ktier = Number(new URLSearchParams(location.search).get('ktier')) || 1;
  while (state.restaurant.kitchenTier < ktier && game.dispatch({ type: 'kitchen/upgrade' }).ok);
  while (game.dispatch({ type: 'chef/hire' }).ok);
  while (game.dispatch({ type: 'helper/hire' }).ok);
  state.money = 500;
}

/**
 * Chỉ bản dev: ?visit=jp - quán mẫu để thử chế độ thăm quán mà không cần chọn file: bà chủ Lan, mùa Thu năm 1,
 * đã chạy tới giữa ca sáng có khách ngồi (giờ trong ngày vẫn lấy theo ?at=).
 */
function demoVisit(content: Content, cuisine: CuisineId): GameState {
  const g = new Game(content, { seed: 23, cuisine, owner: { gender: 'female', age: 28, name: 'Lan' } });
  g.dispatch({ type: 'profile/rename', name: 'Quán Nhà Lan' });
  g.state.clock.day = 29;
  for (let m = 0; m < 150; m++) {
    previewAuto(g);
    g.tick(1);
  }
  return g.state;
}

/**
 * F2: đưa bản chụp quán đang thăm về đầu ca sáng để chiếu lại cho có không khí (ván tạm, không bao giờ lưu):
 * đội đang ở chợ / bảng gọi món / hoá đơn / sự kiện / ngày hướng dẫn của ván đó bỏ qua; khách đang ngồi giữ nguyên.
 */
function prepareVisit(game: Game): void {
  const s = game.state;
  s.clock.minute = game.content.balance.shifts[0].from;
  s.clock.phase = 'open';
  s.crew = { ...s.crew, restaurantAway: null, farmerAway: null, pending: [], meals: [], bill: [], farmerWaiting: false, farmerBack: null };
  s.event = null;
  s.tutorial = null;
  s.bankrupt = false;
}

/** Thanh trên cùng khi thăm quán: quán của ai, mùa / năm của chủ quán, chuyển khu, nút về quán mình. */
function visitBarHtml(state: GameState, farm: boolean): string {
  const cal = calendarOf(state.clock.day);
  return `<div id="preview-fade"></div><div id="visit-bar">
    <div class="vb-text"><b>🏡 Quán của ${esc(ownerName(state.owner))}</b><span>${esc(state.profile.name)} · Mùa ${esc(seasons[cal.season]?.name ?? '')}, năm ${cal.year}</span></div>
    <div class="vb-areas">${farm ? '<button data-ui="area:farm">🌾 Vườn</button>' : ''}<button data-ui="area:restaurant">🏠 Quán</button><button data-ui="area:market">🧺 Chợ</button></div>
    <button class="primary" data-ui="visit:home">← Về quán mình</button>
  </div>`;
}

/** Thanh trên cùng khi xem trước nội thất từ Siêu thị: món đang xem, mua ngay, quay lại Siêu thị hoặc thôi xem. */
function decorBarHtml(game: Game, ui: UiState): string {
  const { content, state } = game;
  const items = Object.values(ui.decorPreview ?? {}).filter((id): id is string => !!id && content.decor.has(id)).map((id) => content.decor.get(id));
  const buys = items
    .filter((d) => !state.decor.owned.includes(d.id))
    .map((d) => {
      const ok = state.level >= d.level && state.money >= d.cost;
      return `<button class="primary"${cmd({ type: 'decor/buy', decorId: d.id })}${ok ? '' : ' disabled'}>${state.level >= d.level ? `Mua ${esc(d.name)} · ${coins(d.cost)}` : `🔒 Cấp ${d.level}`}</button>`;
    })
    .join('');
  return `<div id="preview-bar" class="decor-bar">
    <div class="pv-text"><b>👀 Xem trước: ${items.map((d) => esc(d.name)).join(' + ')}</b><span>Kéo để xoay · lăn chuột / chụm hai ngón để phóng to</span></div>
    <div class="pv-actions"><button data-ui="decorView:off">← Siêu thị</button><button class="ghost" data-ui="decorPreview:">Thôi xem</button>${buys}</div>
  </div>`;
}

/** Thanh trên cùng khi xem trước quán: tên quán, gợi ý thao tác camera, nút quay lại / chọn quán này. */
function previewBarHtml(content: Content, id: CuisineId, cartName: string | null): string {
  const c = content.cuisines.get(id);
  return `<div id="preview-fade"></div><div id="preview-bar" style="--accent:${c.accent}">
    <div class="pv-text"><b>👀 Xem trước ${esc(cartName ?? c.name)}</b><span>Kéo để xoay · lăn chuột / chụm hai ngón để phóng to · quán chiếu lại một đoạn ca sáng để bạn ngắm</span></div>
    <div class="pv-actions"><button data-ui="preview:back">← Chọn quán khác</button><button class="primary" data-ui="preview:pick">✔ Chọn quán này</button></div>
  </div>`;
}

/** ?owner=f35 (kèm ?fresh): ông chủ (m) / bà chủ (f) + tuổi cho ván tạm; thêm -tóc-quần áo-tên: ?owner=f35-braid-aodai-Cô Ba. */
function paramOwner(params: URLSearchParams): OwnerProfile | undefined {
  const v = params.get('owner');
  if (!v) return undefined;
  const [ga, hair, outfit, name] = v.split('-');
  return cleanOwner({ gender: ga.startsWith('f') ? 'female' : 'male', age: Number(ga.slice(1)) || 30, hair, outfit, name });
}
