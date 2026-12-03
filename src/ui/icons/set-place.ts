/** Icon nhóm nơi chốn + nông trại + đồ đạc: nhà, xe, cây, hoa, con vật, nội thất. */
import { INK, S, SHINE, T, house, win } from './kit';

const wheel = (x: number, y: number, r = 7) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#5b4a3f" ${S}/><circle cx="${x}" cy="${y}" r="${r / 2.6}" fill="#e8d6b4"/>`;
const tree = (crown: string, extra = '') => `<path d="M28 60V40h8v20" fill="#a4673a" ${S}/><circle cx="32" cy="26" r="20" fill="${crown}" ${S}/><path d="M20 18c3-5 7-7 12-8" ${SHINE}/>${extra}`;
const flower = (petal: string, center: string) =>
  `<path d="M32 60V36" ${T} stroke="#3d7a32" stroke-width="4"/><path d="M32 50c-8 0-12-6-12-10 6 0 10 4 12 10z" fill="#7cc35a" ${S} stroke-width="2.6"/>
  ${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="32" cy="12" rx="8" ry="10" fill="${petal}" ${S} stroke-width="2.8" transform="rotate(${a} 32 26)"/>`).join('')}
  <circle cx="32" cy="26" r="7" fill="${center}" ${S} stroke-width="2.8"/>`;
const animal = (body: string, head: string) => `${body}${head}`;

export const PLACE_ICONS: Record<string, string> = {
  // ----- Nhà, chốn -----
  '🏠': house('#fff1d6', '#e55a4e', win(40, 32)),
  '🏡': `${house('#fff1d6', '#5fae57', win(40, 32))}<circle cx="8" cy="50" r="6" fill="#7cc35a" ${S}/><circle cx="56" cy="50" r="6" fill="#7cc35a" ${S}/>`,
  '🏘️': `<g transform="translate(-10 6) scale(.75)">${house('#ffe0b0', '#e55a4e')}</g><g transform="translate(22 2) scale(.8)">${house('#fff1d6', '#5b8fd6', win(40, 32))}</g>`,
  '🏚️': `${house('#d9c2a0', '#8b6a4a', `<path d="M16 30l6 6M44 46l4 4" ${T}/>`, '#8b6a4a')}<path d="M40 16l6-4" ${T}/>`,
  '🏢': `<rect x="12" y="6" width="40" height="52" rx="2" fill="#9fb8c8" ${S}/>${[12, 22, 32, 42].map((y) => `${win(18, y, 7, 6)}${win(29, y, 7, 6)}${win(40, y, 7, 6)}`).join('')}<rect x="27" y="50" width="10" height="8" fill="#5b4a3f"/>`,
  '🏫': `${house('#ffe0b0', '#e55a4e', `${win(16, 32)}${win(40, 32)}`)}<circle cx="32" cy="22" r="4" fill="#fff" ${T}/>`,
  '🏨': `<rect x="10" y="10" width="44" height="48" rx="2" fill="#ff9ab8" ${S}/>${[18, 28, 38].map((y) => `${win(16, y, 8, 6)}${win(28, y, 8, 6)}${win(40, y, 8, 6)}`).join('')}<rect x="10" y="6" width="44" height="8" rx="2" fill="#e55a4e" ${S}/>`,
  '🏥': `<rect x="10" y="14" width="44" height="44" rx="2" fill="#fff" ${S}/><path d="M32 20v16M24 28h16" stroke="#e55a4e" stroke-width="6"/>${win(16, 42)}${win(40, 42)}`,
  '💒': `${house('#fff', '#ff9ab8', '')}<path d="M32 2v10M28 6h8" ${T} stroke-width="3"/><path d="M32 30c-4-4-8 0-4 4l4 4 4-4c4-4 0-8-4-4z" fill="#e55a4e"/>`,
  '🏰': `<rect x="12" y="24" width="40" height="34" fill="#d8d4cc" ${S}/><path d="M8 24V10h8v6h6v-6h8v6h4v-6h8v6h6v-6h8v14z" fill="#d8d4cc" ${S}/><path d="M26 58V44a6 6 0 0 1 12 0v14" fill="#8b5a2b" ${S}/>`,
  '🏯': `<path d="M4 28h56L48 18H16z" fill="#e55a4e" ${S}/><rect x="16" y="28" width="32" height="12" fill="#fff8ea" ${S}/><path d="M8 44h48L44 36H20z" fill="#e55a4e" ${S}/><rect x="18" y="44" width="28" height="14" fill="#fff8ea" ${S}/><path d="M22 18l10-10 10 10" fill="#e55a4e" ${S}/>`,
  '⛩️': `<path d="M4 12c16 4 40 4 56 0v6c-16 4-40 4-56 0z" fill="#e55a4e" ${S}/><path d="M10 24h44" ${S} stroke-width="6"/><path d="M10 24h44" stroke="#e55a4e" stroke-width="2"/><path d="M16 18v42M48 18v42" ${S} stroke-width="8"/><path d="M16 18v42M48 18v42" stroke="#e55a4e" stroke-width="4"/>`,
  '🏔️': `<path d="M2 56L24 14l12 18 8-10 18 34z" fill="#9fb0bc" ${S}/><path d="M18 26l6-12 6 9-4 3-2-2-4 4z" fill="#fff"/>`,
  '🗻': `<path d="M4 56L24 14h16l20 42z" fill="#7f97b8" ${S}/><path d="M18 26l6-12h16l6 12-6-3-4 4-4-4-4 4z" fill="#fff" ${T}/>`,
  '🏮': `<path d="M32 2v8" ${T} stroke-width="3"/><rect x="24" y="8" width="16" height="6" rx="2" fill="#ffd23f" ${S} stroke-width="2.6"/><ellipse cx="32" cy="32" rx="20" ry="18" fill="#e55a4e" ${S}/><path d="M22 18c-4 8-4 20 0 28M42 18c4 8 4 20 0 28M32 14v36" ${T} opacity=".6"/><rect x="24" y="48" width="16" height="6" rx="2" fill="#ffd23f" ${S} stroke-width="2.6"/><path d="M28 56v6M32 56v6M36 56v6" ${T} stroke="#ffd23f"/>`,
  '🎏': `<path d="M10 4v56" ${S} stroke-width="4"/><path d="M12 8h40l-8 8 8 8H12z" fill="#e55a4e" ${S}/><path d="M12 28h36l-6 7 6 7H12z" fill="#5b8fd6" ${S}/><circle cx="20" cy="16" r="2.5" fill="#fff"/><circle cx="20" cy="35" r="2.5" fill="#fff"/>`,
  '🎄': `<path d="M32 4L12 30h8L8 48h48L44 30h8z" fill="#5fae57" ${S}/><rect x="28" y="48" width="8" height="10" fill="#a4673a" ${S}/><circle cx="24" cy="38" r="3" fill="#e55a4e"/><circle cx="40" cy="34" r="3" fill="#ffd23f"/><circle cx="32" cy="22" r="3" fill="#5b8fd6"/>`,
  '⛱️': `<path d="M4 30C4 16 16 6 32 6s28 10 28 24c-4-4-10-4-14 0-4-4-10-4-14 0-4-4-10-4-14 0-4-4-10-4-14 0z" fill="#e55a4e" ${S}/><path d="M18 10c-2 6-2 14 0 20M46 10c2 6 2 14 0 20" stroke="#fff" stroke-width="4"/><path d="M32 30v26c0 4-6 4-6 0" fill="none" ${S} stroke-width="4"/>`,

  // ----- Xe -----
  '🛵': `<path d="M8 44c0-8 6-12 14-12h12l4-12h6l-6 24z" fill="#3fa16a" ${S}/><rect x="10" y="20" width="18" height="12" rx="2" fill="#f0a93b" ${S}/><path d="M40 20h10" ${S} stroke-width="4"/>${wheel(16, 48)}${wheel(48, 48)}`,
  '🏍️': `<path d="M14 44l10-14h18l8 14z" fill="#e55a4e" ${S}/><path d="M42 30l6-12h6" fill="none" ${S} stroke-width="4"/>${wheel(14, 48, 8)}${wheel(50, 48, 8)}`,
  '🚗': `<path d="M6 42v-8l8-2 8-12h20l10 12 6 2v8z" fill="#5b8fd6" ${S}/><path d="M24 22h8v10H18zM36 22h4l8 10H36z" fill="#9fd3f0" ${T}/>${wheel(18, 44)}${wheel(46, 44)}`,
  '🚚': `<rect x="4" y="16" width="34" height="28" rx="2" fill="#f0a93b" ${S}/><path d="M38 24h12l8 10v10H38z" fill="#e55a4e" ${S}/><path d="M42 27h7l5 7H42z" fill="#9fd3f0" ${T}/>${wheel(14, 46)}${wheel(48, 46)}`,
  '🚌': `<rect x="4" y="12" width="56" height="34" rx="6" fill="#ffc83d" ${S}/><path d="M8 18h48v12H8z" fill="#9fd3f0" ${T}/><path d="M20 18v12M32 18v12M44 18v12" ${T}/>${wheel(16, 48)}${wheel(48, 48)}`,
  '🚜': `<path d="M24 34V16h16l4 18z" fill="#e55a4e" ${S}/><path d="M28 20h10v10H28z" fill="#9fd3f0" ${T}/><rect x="8" y="34" width="50" height="10" rx="2" fill="#e55a4e" ${S}/>${wheel(18, 46, 12)}${wheel(50, 50, 7)}<path d="M52 34V22" ${S} stroke-width="4"/>`,

  // ----- Cây, hoa -----
  '🌳': tree('#7cc35a'),
  '🌲': `<path d="M28 60V48h8v12" fill="#a4673a" ${S}/><path d="M32 4L14 26h8L10 40h10L6 50h52L44 40h10L42 26h8z" fill="#3fa16a" ${S}/>`,
  '🪴': `<path d="M14 36h36l-4 22H18z" fill="#e0763a" ${S}/><path d="M12 32h40v6H12z" fill="#c95a2a" ${S}/><path d="M32 32C24 20 12 22 10 12c12 0 20 6 22 20zM32 32c4-14 14-22 24-20-2 10-12 14-24 20zM32 32V10" fill="#7cc35a" ${S} stroke-width="2.6"/>`,
  '🌸': flower('#ffb8d0', '#ffd23f'),
  '🌺': flower('#ff6b8a', '#ffd23f'),
  '🌼': flower('#fff4b0', '#f2962e'),
  '🌻': flower('#ffd23f', '#8b5a2b'),
  '🪷': `<path d="M32 8c8 8 8 24 0 32-8-8-8-24 0-32z" fill="#ff9ab8" ${S}/><path d="M32 40C22 38 12 28 12 18c10 2 18 10 20 22zM32 40c10-2 20-12 20-22-10 2-18 10-20 22z" fill="#ffb8d0" ${S}/><ellipse cx="32" cy="48" rx="24" ry="7" fill="#7cc35a" ${S}/>`,
  '🥀': `<path d="M30 60c0-12 4-20 10-26" ${T} stroke="#5b7a3a" stroke-width="4"/><circle cx="42" cy="26" r="12" fill="#a33a4a" ${S}/><path d="M36 22c4-2 8 0 8 4" ${T}/><path d="M20 50c4 0 8 2 10 6" fill="#8a9a5a" ${T}/>`,
  '🍁': `<path d="M32 4l6 12 10-4-2 12 12 2-8 10 6 6-14 0 2 12-12-8-12 8 2-12H8l6-6-8-10 12-2-2-12 10 4z" fill="#f2672e" ${S}/><path d="M32 22v38" ${T}/>`,
  '🎋': `<path d="M30 60V4" ${S} stroke-width="7"/><path d="M30 60V4" stroke="#7cc35a" stroke-width="3"/><path d="M30 18c8-6 18-6 24-2-8 4-16 4-24 2zM30 34c-8-6-18-6-24-2 8 4 16 4 24 2z" fill="#7cc35a" ${S} stroke-width="2.6"/><rect x="38" y="28" width="6" height="14" fill="#ffd23f" ${S} stroke-width="2.2"/><rect x="16" y="40" width="6" height="14" fill="#ff9ab8" ${S} stroke-width="2.2"/>`,
  '🪵': `<rect x="6" y="22" width="44" height="22" rx="4" fill="#a4673a" ${S}/><ellipse cx="50" cy="33" rx="8" ry="11" fill="#e0b46a" ${S}/><path d="M50 30a3 3 0 1 1 0 6" ${T}/><path d="M12 30h24M16 38h20" ${T} opacity=".5"/>`,
  '🧱': `<rect x="6" y="12" width="52" height="40" rx="3" fill="#d6634a" ${S}/><path d="M6 25h52M6 38h52M22 12v13M42 12v13M14 25v13M32 25v13M50 25v13M22 38v14M42 38v14" ${T}/>`,
  '⛏️': `<path d="M18 58L46 18" ${S} stroke-width="7"/><path d="M18 58L46 18" stroke="#c98a4b" stroke-width="3"/><path d="M14 18c10-10 30-12 44 0-14-4-30-4-44 0z" fill="#9aa6ad" ${S}/>`,
  '🧺': `<path d="M18 26a14 14 0 0 1 28 0" fill="none" ${S} stroke-width="5"/><path d="M6 26h52l-6 30H12z" fill="#d9a066" ${S}/><path d="M10 36h44M12 46h40M24 26l-2 30M40 26l2 30" ${T}/><path d="M4 24h56v6H4z" fill="#b87a3c" ${S} stroke-width="3"/>`,
  '🏺': `<path d="M24 6h16v6c10 6 14 16 12 28-2 12-10 18-20 18S14 52 12 40c-2-12 2-22 12-28z" fill="#d9883a" ${S}/><path d="M16 30h32" stroke="#fff8ea" stroke-width="3"/><path d="M20 22c2-3 4-5 6-6" ${SHINE}/>`,
  '🛢️': `<rect x="14" y="8" width="36" height="50" rx="4" fill="#5b8fd6" ${S}/><path d="M14 22h36M14 44h36" ${S}/><ellipse cx="32" cy="8" rx="18" ry="3" fill="#7fa8e0" ${S}/>`,
  '👒': `<ellipse cx="32" cy="40" rx="28" ry="10" fill="#f2c96b" ${S}/><path d="M18 38c0-14 6-22 14-22s14 8 14 22z" fill="#f2c96b" ${S}/><path d="M18 34c8 4 20 4 28 0" stroke="#e55a4e" stroke-width="5"/><circle cx="44" cy="32" r="4" fill="#ff9ab8" ${T}/>`,
  '🪑': `<path d="M18 6h28v24H18z" fill="#c98a4b" ${S}/><path d="M22 12h20M22 20h20" ${T}/><rect x="12" y="30" width="40" height="8" rx="2" fill="#e0a868" ${S}/><path d="M16 38v20M48 38v20M20 46h24" ${S}/>`,

  // ----- Con vật -----
  '🐔': `<path d="M14 36c0-14 8-24 20-24 8 0 12 6 12 12l10 4-10 4c0 16-8 22-18 22-8 0-14-8-14-18z" fill="#fff8ea" ${S}/><path d="M30 12c-2-6 4-8 6-4 2-4 8-2 6 4" fill="#e55a4e" ${S} stroke-width="2.5"/><circle cx="38" cy="24" r="2.5" fill="${INK}"/><path d="M8 34c4 0 8 4 10 10" ${T}/><path d="M26 54v6m8-6v6" ${S} stroke="#f2b632"/>`,
  '🐓': `<path d="M14 36c0-14 8-24 20-24 8 0 12 6 12 12l10 4-10 4c0 16-8 22-18 22-8 0-14-8-14-18z" fill="#d9883a" ${S}/><path d="M28 12c-2-8 4-10 6-6 2-6 10-4 8 4" fill="#e55a4e" ${S} stroke-width="2.5"/><path d="M14 34C6 30 4 20 8 14c4 6 8 10 8 16" fill="#3fa16a" ${S} stroke-width="2.6"/><circle cx="38" cy="24" r="2.5" fill="${INK}"/><path d="M26 54v6m8-6v6" ${S} stroke="#f2b632"/>`,
  '🐥': `<circle cx="32" cy="36" r="20" fill="#ffd23f" ${S}/><circle cx="26" cy="30" r="2.5" fill="${INK}"/><circle cx="38" cy="30" r="2.5" fill="${INK}"/><path d="M28 36l4 4 4-4z" fill="#f2862e" ${S} stroke-width="2"/><path d="M28 16c0-6 4-8 4-8s4 2 4 8" fill="none" ${T}/>`,
  '🐦': `<path d="M10 38c0-14 10-22 22-22 10 0 16 6 16 14l10 4-10 2c-2 12-12 18-24 16-8-2-14-6-14-14z" fill="#7cbbe0" ${S}/><circle cx="38" cy="28" r="2.5" fill="${INK}"/><path d="M18 38c6 0 12 4 14 10" ${T}/>`,
  '🦉': `<path d="M12 40c0-18 8-30 20-30s20 12 20 30-8 18-20 18-20 0-20-18z" fill="#a4673a" ${S}/><circle cx="24" cy="28" r="7" fill="#fff8ea" ${S} stroke-width="2.6"/><circle cx="40" cy="28" r="7" fill="#fff8ea" ${S} stroke-width="2.6"/><circle cx="24" cy="28" r="3" fill="${INK}"/><circle cx="40" cy="28" r="3" fill="${INK}"/><path d="M29 36l3 4 3-4z" fill="#f2962e"/><path d="M16 14l6 6M48 14l-6 6" ${T} stroke-width="3"/>`,
  '🐄': animal(`<rect x="8" y="24" width="40" height="22" rx="10" fill="#fff" ${S}/><path d="M14 46v12M42 46v12" ${S} stroke-width="5"/><path d="M18 26c4 6 10 6 12 0" fill="${INK}"/>`, `<rect x="40" y="16" width="20" height="22" rx="8" fill="#fff" ${S}/><ellipse cx="50" cy="34" rx="9" ry="5" fill="#ff9ab8" ${S} stroke-width="2.6"/><circle cx="46" cy="24" r="2" fill="${INK}"/><circle cx="54" cy="24" r="2" fill="${INK}"/><path d="M42 16l-4-6M58 16l4-6" ${T} stroke-width="3"/>`),
  '🐂': animal(`<rect x="8" y="24" width="40" height="22" rx="10" fill="#a4673a" ${S}/><path d="M14 46v12M42 46v12" ${S} stroke-width="5"/>`, `<rect x="40" y="16" width="20" height="22" rx="8" fill="#a4673a" ${S}/><ellipse cx="50" cy="34" rx="9" ry="5" fill="#e0b48a" ${S} stroke-width="2.6"/><circle cx="46" cy="24" r="2" fill="${INK}"/><circle cx="54" cy="24" r="2" fill="${INK}"/><path d="M42 16c-4-2-6-6-4-10M58 16c4-2 6-6 4-10" fill="none" ${S} stroke="#fff8ea" stroke-width="4"/>`),
  '🐖': `<ellipse cx="30" cy="36" rx="22" ry="16" fill="#ffb3c0" ${S}/><ellipse cx="52" cy="36" rx="6" ry="7" fill="#ff9aac" ${S}/><circle cx="51" cy="34" r="1.5" fill="${INK}"/><circle cx="54" cy="38" r="1.5" fill="${INK}"/><circle cx="42" cy="28" r="2.5" fill="${INK}"/><path d="M38 20l6-6 2 8" fill="#ffb3c0" ${S} stroke-width="2.6"/><path d="M14 50v8M40 50v8" ${S} stroke-width="5"/><path d="M8 32c-4-2-4-6 0-6" ${T}/>`,
  '🐱': `<path d="M12 22L14 6l12 10h12l12-10 2 16c4 6 4 14 0 20-4 10-14 14-20 14S16 52 12 42c-4-6-4-14 0-20z" fill="#f2a65a" ${S}/><circle cx="24" cy="32" r="3" fill="${INK}"/><circle cx="40" cy="32" r="3" fill="${INK}"/><path d="M30 38l2 2 2-2M32 40c0 4-6 4-6 2M32 40c0 4 6 4 6 2" ${T}/><path d="M6 36h12M6 42h12M46 36h12M46 42h12" ${T} stroke-width="1.8"/>`,
  '🐈': `<path d="M8 46c0-12 10-20 24-20h10l4-10 4 8 4-8 2 14c2 10-4 18-12 20H14c-4 0-6-2-6-4z" fill="#f2a65a" ${S}/><path d="M8 46c-4-4-4-14 4-18" fill="none" ${S} stroke-width="5"/><circle cx="48" cy="30" r="2" fill="${INK}"/><path d="M18 46v10M36 46v10" ${S} stroke-width="5"/>`,
  '🐕': `<path d="M6 40c0-10 8-16 20-16h14l6-10c6 0 12 4 12 12 0 6-4 10-10 10v14H14c-4 0-8-4-8-10z" fill="#d9a066" ${S}/><path d="M44 14c-4 4-4 12 0 16" fill="#a4673a" ${S} stroke-width="2.6"/><circle cx="50" cy="24" r="2.5" fill="${INK}"/><circle cx="57" cy="30" r="2.5" fill="${INK}"/><path d="M14 50v8M38 50v8" ${S} stroke-width="5"/><path d="M6 40c-4-6-2-12 2-12" fill="none" ${S} stroke-width="4"/>`,
  '🐯': `<path d="M12 20l4-12 10 8h12l10-8 4 12c4 6 6 14 2 22-4 10-14 14-22 14S14 52 10 42c-4-8-2-16 2-22z" fill="#f2962e" ${S}/><path d="M32 16v8M20 22l4 4M44 22l-4 4M10 36h8M46 36h8" ${T} stroke-width="3"/><ellipse cx="32" cy="42" rx="10" ry="7" fill="#fff8ea" ${T}/><circle cx="24" cy="32" r="3" fill="${INK}"/><circle cx="40" cy="32" r="3" fill="${INK}"/><path d="M29 39h6l-3 3z" fill="${INK}"/>`,
};
