import { modelIconLazy } from '../three/itemicons';
import { decorModel } from '../three/showcase';
import { makeProp } from '../three/props';
import { makePet } from '../three/people';
import { lockReason } from '../../sim/systems/decor';
import { stallEnabled } from '../../sim/layout';
import { maxUmbrellas, umbrellasOf } from '../../sim/systems/umbrellas';
import { decorFor, siteCuisine, stateCountry, type DecorDef, type DecorSlot, type ModifierKey } from '../../data';
import { decorSlotNames } from '../../data/decor';
import type { Game } from '../../sim/game';
import { cmd, esc, ui } from '../dom';
import { coins } from '../format';
import type { Panel, UiState } from './types';

const MODIFIER_NAMES: Record<ModifierKey, string> = {
  cookSpeed: 'tốc độ nấu',
  patience: 'độ kiên nhẫn của khách',
  tip: 'tiền tip',
  spawnRate: 'lượng khách',
  growSpeed: 'tốc độ lớn của nông trại',
  dishPrice: 'giá bán món',
};

/** "+10% độ kiên nhẫn của khách · +15% tiền tip" từ bảng hệ số. */
export function bonusText(modifiers?: Partial<Record<ModifierKey, number>>): string {
  return Object.entries(modifiers ?? {})
    .map(([key, mul]) => `${mul >= 1 ? '+' : ''}${Math.round((mul - 1) * 100)}% ${MODIFIER_NAMES[key as ModifierKey]}`)
    .join(' · ');
}

/** Tab chưa mở ở hạng lề đường: chỉ báo cần lên Quán ăn. */
const lockedTab = (name: string) => `<div class="card" data-key="locked"><b>🔒 ${name} chưa mở</b><div class="muted">Lên hạng <b>Quán ăn</b> trở lên mới mua được mục này. Quán lề đường chỉ dùng bàn ghế, sàn nhà, bàn thêm và dù che mưa.</div></div>`;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const hex = (color: number) => `#${color.toString(16).padStart(6, '0')}`;

function decorCard(game: Game, d: DecorDef, uiState: UiState): string {
  const { state } = game;
  const owned = state.decor.owned.includes(d.id);
  const using = state.decor.equipped[d.slot] === d.id;
  const lock = lockReason(state, d);
  const levelOk = !lock;
  const swatches = Object.values(d.colors)
    .map((c) => `<i class="swatch" style="background:${hex(c)}"></i>`)
    .join('');
  const button = using
    ? '<button class="on" disabled>✔ Đang dùng</button>'
    : owned
      ? `<button${cmd({ type: 'decor/equip', decorId: d.id })}>Dùng</button>`
      : `<button${cmd({ type: 'decor/buy', decorId: d.id })}${levelOk && state.money >= d.cost ? '' : ' disabled'}${lock ? ` title="${esc(lock)}"` : ''}>${levelOk ? 'Mua' : `🔒 ${esc(cap(lock!))}`}</button>`;
  // Xem trước: tô lại quán bằng màu món này (chưa mua), bấm lần nữa thì thôi
  const previewing = uiState.decorPreview?.[d.slot] === d.id;
  const preview = using ? '' : `<button class="${previewing ? 'on' : 'ghost'}"${ui(`decorPreview:${d.id}`)}>${previewing ? '✖ Thôi xem' : '👀 Xem trước'}</button>`;
  return shopCard({
    key: d.id,
    cls: `${using ? 'owned' : ''}${previewing ? ' previewing' : ''}${levelOk ? '' : ' far'}`,
    pic: shopPic('decor:' + d.id + ':' + siteCuisine(game.state), () => decorModel(d, siteCuisine(game.state)), d.icon, `decor:${d.id}`),
    name: d.name,
    price: owned ? '' : coins(d.cost),
    side: `<div class="swatches">${swatches}</div>${owned ? '<span class="pill">Đã có</span>' : ''}`,
    info: bonusText(d.modifiers) || 'Chỉ để đẹp',
    btns: preview + button,
  });
}

/** Siêu thị: nội thất (sàn, sơn tường, bàn ghế) + trang thiết bị nâng cấp quán. */
export const shopPanel: Panel = {
  id: 'shop',
  modal: true,
  label: 'Siêu thị',
  icon: '🛒',
  render(game, uiState) {
    const { state, content } = game;

    // Quán vỉa hè (Quán Ốc, giai đoạn xe đẩy): không có tường nên không có mục Sơn tường
    const street = siteCuisine(state) === 'oc';
    const decorTabs = (Object.keys(decorSlotNames) as DecorSlot[])
      .filter((slot) => !(street && slot === 'wall'))
      .map((slot) => {
        const cards = decorFor(content, siteCuisine(state), stateCountry(content, state))
          .filter((d) => d.slot === slot)
          .map((d) => decorCard(game, d, uiState))
          .join('');
        return { id: 'decor-' + slot, label: decorSlotNames[slot], html: cards };
      });

    const equipment = content.upgrades
      .all()
      .map((u) => {
        const owned = state.upgrades.includes(u.id);
        const lock = lockReason(state, u);
        const levelOk = !lock;
        const preOk = !u.requires || state.upgrades.includes(u.requires);
        const label = owned ? '✔ Đã có' : lock ? `🔒 ${esc(cap(lock))}` : !preOk ? `Cần ${esc(content.upgrades.get(u.requires!).name)}` : 'Mua';
        const enabled = !owned && levelOk && preOk && state.money >= u.cost;
        return shopCard({
          key: u.id,
          cls: `${owned ? 'owned' : ''}${levelOk ? '' : ' far'}`,
          pic: `<div class="dc-pic"><span class="dc-emoji">${u.icon}</span></div>`,
          name: u.name,
          price: owned ? '' : coins(u.cost),
          info: esc(u.desc),
          btns: `<button${owned ? ' class="on"' : ''}${cmd({ type: 'upgrade/buy', upgradeId: u.id })}${enabled ? '' : ' disabled'}>${label}</button>`,
        });
      })
      .join('');

    // Quán lề đường: chỉ có dù che mưa (mặc định có sẵn trong Trang thiết bị), các món khác chờ lên hạng Quán ăn
    const umbrellaCard = (() => {
      const have = umbrellasOf(state.restaurant).owned;
      const max = maxUmbrellas(game.ctx);
      const price = content.balance.umbrella.price;
      const canBuy = have < max;
      return shopCard({
        key: 'umbrella',
        cls: canBuy ? '' : 'owned',
        pic: '<div class="dc-pic"><span class="dc-emoji">⛱️</span></div>',
        name: 'Dù che mưa',
        price: canBuy ? coins(price) : '',
        side: `<span class="pill">Có ${have}/${max}</span>`,
        info: stallEnabled(game.ctx) ? 'Bàn ngoài mái sạp dù cần dù khi mưa; quầy bếp / quầy line dời ra ngoài mái cũng phải dựng dù, không thì bếp ngừng nấu. Tối đa 4 cây.' : 'Trời mưa khách chỉ ngồi bàn có dù. Mỗi bàn một cây; nhân viên đẩy dù ra bàn và thu về khi tạnh.',
        btns: `<button${cmd({ type: 'umbrella/buy' })}${canBuy && state.money >= price ? '' : ' disabled'}>${canBuy ? 'Mua' : stallEnabled(game.ctx) ? '✔ Đủ 4 cây' : '✔ Đủ cho mọi bàn'}</button>`,
      });
    })();
    const streetEquipment = umbrellaCard + lockedTab('Các trang thiết bị khác');

    // Đồ trang trí đặt tự do (F4): mua là tự bày vào chỗ trống
    const owned = (id: string) => state.restaurant.props.filter((p) => p.def === id).length;
    const props = content.props
      .all()
      .filter((p) => !p.giftOnly && (!p.cuisine || p.cuisine === state.cuisine) && !(street && p.wall))
      .map((p) => {
        const levelOk = state.level >= p.level;
        const n = owned(p.id);
        return shopCard({
          key: 'prop-' + p.id,
          cls: levelOk ? '' : 'far',
          pic: shopPic('prop:' + p.id, () => makeProp(p.model, p.icon), p.icon, `prop:${p.id}`),
          name: p.name,
          price: coins(p.cost),
          side: n ? `<span class="pill">Có ${n}</span>` : '',
          info: bonusText(p.modifiers) || 'Chỉ để đẹp',
          btns: `<button${cmd({ type: 'prop/buy', propId: p.id })}${levelOk && state.money >= p.cost ? '' : ' disabled'}>${levelOk ? 'Mua' : `🔒 Cấp ${p.level}`}</button>`,
        });
      })
      .join('');

    // Bàn lẻ mua thêm (B7)
    const extraCount = (kind: string) => state.restaurant.extraTables.filter((t) => t.kind === kind).length;
    const tables = content.tableKinds
      .all()
      .map((k) => {
        const levelOk = state.level >= k.level;
        const n = extraCount(k.id);
        return shopCard({
          key: 'tk-' + k.id,
          cls: levelOk ? '' : 'far',
          pic: shopPic('table:' + k.id + ':' + state.decor.equipped.furniture + ':' + siteCuisine(state), () => decorModel(content.decor.get(state.decor.equipped.furniture), siteCuisine(state), k.seats), k.icon, `table:${k.id}`),
          name: k.name,
          price: coins(k.cost),
          side: n ? `<span class="pill">Đã mua ${n}</span>` : '',
          info: `${k.seats} chỗ ngồi · tự đặt vào chỗ trống`,
          btns: `<button${cmd({ type: 'table/buy', kind: k.id })}${levelOk && state.money >= k.cost ? '' : ' disabled'}>${levelOk ? 'Mua' : `🔒 Cấp ${k.level}`}</button>`,
        });
      })
      .join('');

    // Thú cưng (F5)
    const pets = content.pets
      .all()
      .map((p) => {
        const has = state.profile.pets.includes(p.id);
        const using = state.profile.petsOut.includes(p.id);
        const levelOk = state.level >= p.level;
        const button = using
          ? `<button class="on"${cmd({ type: 'pet/set', petId: p.id, out: false })}>✔ Ở quán · Cho nghỉ</button>`
          : has
            ? `<button${cmd({ type: 'pet/set', petId: p.id, out: true })}>Đưa ra quán</button>`
            : `<button${cmd({ type: 'pet/adopt', petId: p.id })}${levelOk && state.money >= p.cost ? '' : ' disabled'}>${levelOk ? 'Nhận nuôi' : `🔒 Cấp ${p.level}`}</button>`;
        return shopCard({
          key: 'pet-' + p.id,
          cls: `${using ? 'owned' : ''}${levelOk ? '' : ' far'}`,
          pic: shopPic('pet:' + p.id, () => makePet(p.id), p.icon, `pet:${p.id}`),
          name: p.name,
          price: has ? '' : coins(p.cost),
          side: has ? '<span class="pill">Đã nuôi</span>' : '',
          info: `${esc(p.desc)}${bonusText(p.modifiers) ? `<br>${bonusText(p.modifiers)}` : ''}`,
          btns: button,
        });
      })
      .join('');

    const pv = Object.values(uiState.decorPreview ?? {}).filter((id): id is string => !!id && content.decor.has(id)).map((id) => content.decor.get(id));
    const previewBar = pv.length
      ? `<div class="card previewing" data-key="decor-preview"><div class="row"><span class="big">👀</span><div class="grow"><b>Đang xem trước: ${pv.map((d) => `${d.icon} ${esc(d.name)}`).join(' + ')}</b><div class="muted">Quán đang tô màu thử - xem cùng lúc sàn, tường, bàn ghế để phối màu; mua thì giữ luôn, thôi thì về như cũ.</div></div><div class="btns"><button class="ghost"${ui('decorPreview:')}>Thôi</button></div></div></div>`
      : '';
    // Mỗi danh mục một tab (như Thực đơn): chỉ vẽ thẻ của tab đang mở - nhẹ hơn, ảnh kịp chụp
    const tabs = [
      { id: 'props', label: 'Đồ trang trí', html: street ? lockedTab('Đồ trang trí') : props },
      { id: 'pets', label: 'Thú cưng', html: pets },
      { id: 'tables', label: 'Bàn thêm', html: tables },
      ...decorTabs,
      { id: 'equipment', label: 'Trang thiết bị', html: street ? streetEquipment : equipment },
    ];
    const cur = tabs.find((t) => t.id === uiState.shopTab) ?? tabs[0];
    const tabBar = `<div class="menu-tabs shop-tabs">${tabs.map((t) => `<button class="${t.id === cur.id ? 'on' : ''}"${ui(`shopTab:${t.id}`)}>${esc(t.label)}</button>`).join('')}</div>`;
    return `${previewBar}${tabBar}<div class="dish-scroll" data-key="shop-scroll"><div class="dish-page shop-page" data-key="shop-${cur.id}">${cur.html}</div></div>`;
  },
};

/** Ảnh món hàng: chụp 2D từ model 3D (như thẻ Thực đơn); không dựng được thì emoji. */
function shopPic(key: string, make: () => import('three').Object3D | null, icon: string, view?: string): string {
  const url = modelIconLazy(key, make);
  // Bấm ảnh để xem model 3D (thay cho nút "Xem chi tiết")
  const v = view ? ` title="Bấm để xem chi tiết"${ui(`view3d:${view}`)}` : '';
  const cls = view ? ' viewable' : '';
  return url ? `<div class="dc-pic${cls}"${v}><img src="${url}" alt="" decoding="async"></div>` : `<div class="dc-pic loading${cls}"${v}><span class="dc-emoji">${icon}</span></div>`;
}

/** Thẻ hàng kiểu tờ giấy như thẻ món Thực đơn: tên trên băng keo, ảnh nằm thẳng trên giấy, mác giá cạnh ảnh, nút dưới cùng. */
export function shopCard(c: { key: string; cls?: string; pic: string; name: string; price: string; side?: string; info: string; btns: string }): string {
  return `<div class="dish-card shop-item ${c.cls ?? ''}" data-key="${c.key}">
    <div class="dc-top">${c.pic}<div class="dc-side">${c.price ? `<div class="dc-price">${c.price}</div>` : ''}${c.side ?? ''}</div></div>
    <div class="dc-name dc-tape">${esc(c.name)}</div>
    <div class="si-info">${c.info}</div>
    <div class="si-btns">${c.btns}</div></div>`;
}
