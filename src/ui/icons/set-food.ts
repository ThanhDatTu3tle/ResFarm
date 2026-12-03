/** Icon nhóm đồ ăn: nguyên liệu, món, đồ uống. */
import { HL, INK, S, SHINE, T, bowl, fruit, plate } from './kit';

const cup = (drink: string, extra = '', glass = '#e8f4fb') =>
  `<path d="M16 16h32l-4 40H20z" fill="${glass}" ${S}/><path d="M18 26h28l-3 28H21z" fill="${drink}"/>${extra}<path d="M16 16h32l-4 40H20z" fill="none" ${S}/><path d="M22 22v24" ${SHINE}/>`;
const fish = (body: string, fin: string) =>
  `<path d="M6 32c8-12 20-16 32-12l10-10v12c4 2 6 6 6 10s-2 8-6 10v12L38 44C26 48 14 44 6 32z" fill="${body}" ${S}/><path d="M48 22l10-10v40L48 42" fill="${fin}" ${S}/><circle cx="18" cy="30" r="3" fill="${INK}"/><path d="M28 26c2 4 2 8 0 12" ${T}/><path d="M14 24c4-3 8-4 12-4" ${SHINE}/>`;

export const FOOD_ICONS: Record<string, string> = {
  // ----- Món -----
  '🍜': `<path d="M8 30h48c0 13-10 22-24 22S8 43 8 30z" fill="#e8613c" ${S}/><path d="M14 34c4 8 10 12 18 12" ${SHINE}/><path d="M24 52h16l-2 5H26z" fill="#c94a2a" ${S}/><path d="M16 30c2-6 6-6 8 0m2 0c2-6 6-6 8 0m2 0c2-6 6-6 8 0" ${T}/><path d="M38 8l14 18M30 8l12 20" ${S} fill="none" stroke-width="3"/>`,
  '🍲': bowl('#e8a34c', `<circle cx="24" cy="27" r="4" fill="#7cc35a" ${T}/><circle cx="38" cy="26" r="4" fill="#e55a4e" ${T}/><path d="M22 14c-3-4 3-6 0-10M34 14c-3-4 3-6 0-10M46 14c-3-4 3-6 0-10" ${T} opacity=".5"/>`, '#5b4a3f', '#8b5a2b'),
  '🍛': plate(`<path d="M12 42c0-10 8-14 16-14 4 0 6 4 4 8l-4 6z" fill="#fff" ${S} stroke-width="3"/><path d="M28 42c2-8 10-14 18-12 6 2 8 8 6 12z" fill="#e8a34c" ${S} stroke-width="3"/><circle cx="42" cy="36" r="3" fill="#e55a4e"/><circle cx="48" cy="38" r="2.5" fill="#7cc35a"/>`),
  '🍝': plate(`<path d="M14 42c0-10 8-16 18-16s18 6 18 16z" fill="#f2c96b" ${S} stroke-width="3"/><path d="M20 38c4-6 8-6 12 0s8 6 12 0M22 32c4-4 8-4 12 0" ${T}/><circle cx="32" cy="28" r="5" fill="#e55a4e" ${T}/>`),
  '🍚': bowl('#fff', `<path d="M14 30c2-10 34-10 36 0" fill="#fff" ${S}/><path d="M22 24h2M30 21h2M38 24h2" ${T}/>`),
  '🥣': bowl('#f2dcb3', `<path d="M40 6L30 30" ${S} stroke-width="5"/><path d="M40 6L30 30" stroke="#d8dde0" stroke-width="2"/>`, '#9fd3f0', '#5b8fd6'),
  '🥘': `<path d="M4 32h56" ${S} stroke-width="5"/><path d="M8 32h48c0 12-10 20-24 20S8 44 8 32z" fill="#5b4a3f" ${S}/><path d="M10 32c2-10 42-10 44 0z" fill="#e8a34c" ${S}/><circle cx="24" cy="27" r="3.5" fill="#e55a4e" ${T}/><circle cx="36" cy="25" r="3.5" fill="#7cc35a" ${T}/><circle cx="44" cy="28" r="3" fill="#ffd23f" ${T}/>`,
  '🫕': `<path d="M10 30h44c0 14-10 22-22 22S10 44 10 30z" fill="#e55a4e" ${S}/><path d="M12 30c2-8 38-8 40 0z" fill="#ffd23f" ${S}/><path d="M18 58h28" ${S} stroke-width="5"/><path d="M44 22L56 4" ${S}/><circle cx="44" cy="22" r="3" fill="#f2c96b" ${T}/>`,
  '🍱': `<rect x="6" y="14" width="52" height="40" rx="5" fill="#c94a2a" ${S}/><rect x="11" y="19" width="20" height="30" rx="2" fill="#fff" ${T}/><rect x="35" y="19" width="18" height="14" rx="2" fill="#7cc35a" ${T}/><rect x="35" y="35" width="18" height="14" rx="2" fill="#f2a65a" ${T}/><circle cx="21" cy="34" r="4" fill="#e55a4e"/>`,
  '🍣': `<rect x="10" y="34" width="44" height="18" rx="8" fill="#fff" ${S}/><path d="M8 36c4-12 44-12 48 0-8 4-40 4-48 0z" fill="#f38b5a" ${S}/><path d="M20 30l4 6M32 28l3 7M44 30l2 6" stroke="#ffd2b8" stroke-width="3" stroke-linecap="round"/>`,
  '🍙': `<path d="M32 6c10 0 26 30 26 40 0 8-6 10-26 10S6 54 6 46C6 36 22 6 32 6z" fill="#fff" ${S}/><rect x="20" y="38" width="24" height="18" rx="2" fill="#3a4a3a" ${S}/>`,
  '🍢': `<path d="M32 4v56" ${S} stroke-width="5"/><path d="M32 4v56" stroke="#e0b46a" stroke-width="2"/><circle cx="32" cy="16" r="9" fill="#e8a34c" ${S}/><rect x="22" y="26" width="20" height="12" rx="3" fill="#fff8ea" ${S}/><path d="M22 40h20l-10 12z" fill="#8b5a2b" ${S}/>`,
  '🍡': `<path d="M32 4v56" ${S} stroke-width="5"/><path d="M32 4v56" stroke="#e0b46a" stroke-width="2"/><circle cx="32" cy="14" r="8" fill="#ff9ab8" ${S}/><circle cx="32" cy="29" r="8" fill="#fff" ${S}/><circle cx="32" cy="44" r="8" fill="#7cc35a" ${S}/>`,
  '🍥': `<circle cx="32" cy="32" r="24" fill="#fff" ${S}/><path d="M32 32c0-3 5-3 5 0 0 6-10 6-10 0 0-9 15-9 15 0 0 12-20 12-20 0" ${T} stroke="#ff7a9a" stroke-width="3.5"/>`,
  '🍤': `<path d="M18 56c-6-14 2-34 18-42 6-3 12 2 8 8-10 6-14 16-12 30z" fill="#f2a65a" ${S}/><path d="M22 44l8-2M24 34l8 0M30 26l7 2" ${T}/><path d="M44 14l8-8 4 8z" fill="#f38b5a" ${S} stroke-width="2.6"/>`,
  '🍗': `<path d="M14 42c-6-14 4-30 20-32 14-2 22 10 18 20-4 12-18 16-28 14l-6 8c-2 3-8 1-7-3l3-7z" fill="#d9883a" ${S}/><path d="M22 22c4-6 10-8 16-8" ${SHINE}/><circle cx="10" cy="54" r="4" fill="#fff8ea" ${S} stroke-width="2.6"/>`,
  '🍖': `<path d="M20 44c-8-8-6-24 6-30s28 0 26 14c-2 12-16 18-26 16z" fill="#c9553a" ${S}/><path d="M24 26c4-6 10-8 14-6" ${SHINE}/><path d="M20 44l-8 8" ${S} stroke-width="7"/><path d="M20 44l-8 8" stroke="#fff8ea" stroke-width="3"/><circle cx="9" cy="55" r="5" fill="#fff8ea" ${S} stroke-width="2.6"/>`,
  '🥩': `<path d="M8 30c0-14 14-22 30-20 14 2 20 12 18 24-2 14-16 22-30 20C14 52 8 42 8 30z" fill="#d6534a" ${S}/><path d="M20 26c6-6 18-6 24 0M18 36c8-4 20-2 26 4" stroke="#ffd0c0" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="40" cy="30" r="5" fill="#fff4ea" ${T}/>`,
  '🥓': `<path d="M6 22c10-8 18 6 28-2s16 4 24-2v14c-8 6-14-6-24 2s-18-6-28 2z" fill="#d6534a" ${S}/><path d="M8 30c10-6 16 6 26-1s14 4 22-1" stroke="#ffd0c0" stroke-width="3" fill="none"/>`,
  '🥪': `<path d="M6 46L32 12l26 34z" fill="#f2d3a5" ${S}/><path d="M10 42l22-26 22 26" fill="none" stroke="#7cc35a" stroke-width="5"/><path d="M14 40l18-20 18 20" fill="none" stroke="#e55a4e" stroke-width="3"/><path d="M6 46h52v8H6z" fill="#e0b46a" ${S}/>`,
  '🍞': `<path d="M10 28c-6 0-6-14 4-16h36c10 2 10 16 4 16v24H10z" fill="#e0a868" ${S}/><path d="M16 28h32v20H16z" fill="#f6dcb0"/><path d="M14 18c4-2 8-3 12-3" ${SHINE}/>`,
  '🥖': `<path d="M8 50C4 46 8 40 14 36L44 12c6-4 12 2 8 8L24 50c-6 4-12 4-16 0z" fill="#e0a868" ${S}/><path d="M20 38l6 4M28 30l6 4M36 22l6 4" ${T}/>`,
  '🫓': `<ellipse cx="32" cy="34" rx="26" ry="18" fill="#f2d3a5" ${S}/><circle cx="22" cy="30" r="3" fill="#d9a066"/><circle cx="38" cy="38" r="4" fill="#d9a066"/><circle cx="42" cy="26" r="2.5" fill="#d9a066"/>`,
  '🥞': `<ellipse cx="32" cy="50" rx="26" ry="7" fill="#fff8ea" ${S}/><ellipse cx="32" cy="42" rx="22" ry="7" fill="#e0a868" ${S}/><ellipse cx="32" cy="34" rx="22" ry="7" fill="#e0a868" ${S}/><ellipse cx="32" cy="26" rx="22" ry="7" fill="#e8b878" ${S}/><path d="M24 24c4 6 12 6 16 0" fill="#ffc83d" ${T}/><rect x="28" y="18" width="8" height="6" rx="1" fill="#fff4b0" ${T}/>`,
  '🍕': `<path d="M32 58L8 14c14-8 34-8 48 0z" fill="#ffc83d" ${S}/><path d="M8 14c14-8 34-8 48 0l-3 6c-12-6-30-6-42 0z" fill="#d9883a" ${S} stroke-width="3"/><circle cx="28" cy="28" r="4" fill="#e55a4e"/><circle cx="38" cy="36" r="4" fill="#e55a4e"/><circle cx="30" cy="44" r="3" fill="#e55a4e"/>`,
  '🌯': `<path d="M14 54L6 28c-2-8 4-14 12-12l30 8c8 2 12 10 8 16L40 56c-4 6-22 4-26-2z" fill="#f2d3a5" ${S}/><path d="M8 26c4-6 14-8 18 2" fill="#7cc35a" ${T}/><path d="M20 30l24 6M16 40l26 6" ${T} opacity=".5"/>`,
  '🌭': `<path d="M10 40c-6-6 0-14 8-12l30 0c8-2 14 6 8 12z" fill="#e0a868" ${S}/><rect x="6" y="28" width="52" height="10" rx="5" fill="#c9553a" ${S}/><path d="M14 33c4-3 6 3 10 0s6 3 10 0 6 3 10 0 6 3 8 0" stroke="#ffd23f" stroke-width="2.5" fill="none"/>`,
  '🥗': bowl('#7cc35a', `<circle cx="22" cy="26" r="4" fill="#e55a4e" ${T}/><path d="M32 22c4-4 10-2 10 2" fill="#97d66b" ${T}/><circle cx="42" cy="28" r="3" fill="#ffd23f" ${T}/>`),
  '🍳': `<path d="M44 40l16 12" ${S} stroke-width="7"/><path d="M44 40l16 12" stroke="#5b4a3f" stroke-width="3"/><circle cx="28" cy="32" r="24" fill="#5b4a3f" ${S}/><path d="M14 32c0-10 8-14 14-12 8-4 16 2 14 10 4 8-4 14-12 12-8 4-18-2-16-10z" fill="#fff" ${T}/><circle cx="29" cy="31" r="6" fill="#ffb02e" ${T}/>`,
  '🥚': `<path d="M32 6c10 0 20 16 20 30 0 12-8 22-20 22S12 48 12 36C12 22 22 6 32 6z" fill="#fff8ea" ${S}/><path d="M20 30c1-8 5-14 9-16" ${SHINE}/>`,
  '🧀': `<path d="M6 30L44 12l14 18v22H6z" fill="#ffd23f" ${S}/><path d="M6 30h52" ${S}/><circle cx="20" cy="42" r="4" fill="#e9b62a" ${T}/><circle cx="40" cy="44" r="3" fill="#e9b62a" ${T}/><circle cx="34" cy="22" r="2.5" fill="#e9b62a"/>`,
  '🧈': `<path d="M8 38l16-12h32v12L40 50H8z" fill="#ffe27a" ${S}/><path d="M8 38h32l16-12M40 38v12" ${T}/>`,
  '🍮': `<ellipse cx="32" cy="52" rx="26" ry="7" fill="#fff8ea" ${S}/><path d="M14 50l4-30h28l4 30z" fill="#ffd27a" ${S}/><path d="M18 20h28c0 6-6 8-14 8s-14-2-14-8z" fill="#a4673a" ${S}/>`,
  '🍦': `<path d="M20 30l12 30 12-30z" fill="#e0a868" ${S}/><path d="M24 36l12 8M28 46l6-6" ${T}/><path d="M16 30c-2-8 4-12 8-12 0-8 16-10 18-2 6 0 8 8 6 14z" fill="#fff8ea" ${S}/>`,
  '🎂_': '',

  // ----- Hải sản -----
  '🦐': `<path d="M50 18c-18-6-38 6-38 24 0 8 6 14 12 14 4 0 6-3 4-6-6 0-8-6-6-12 4-10 16-14 26-12z" fill="#f38b5a" ${S}/><path d="M28 30l6 8M36 24l4 9M44 20l2 9" ${T}/><path d="M50 18l8-10M50 18l10 2" ${T}/><circle cx="46" cy="22" r="2" fill="${INK}"/><path d="M24 50l-10 6 2-10" fill="#e5703f" ${S} stroke-width="2.5"/>`,
  '🦪': `<path d="M6 34c0-14 12-24 26-24s26 10 26 24c-8 6-44 6-52 0z" fill="#c9b8a0" ${S}/><path d="M14 30c4-8 10-12 18-12M22 34c2-6 6-10 10-10" ${T} opacity=".6"/><path d="M6 34c8 14 44 14 52 0" fill="#e8dccb" ${S}/><circle cx="32" cy="40" r="5" fill="#fff" ${S} stroke-width="2.4"/>`,
  '🐚': `<path d="M10 50c0-22 12-38 26-38 12 0 18 10 18 20 0 10-8 16-16 16-6 0-10-4-10-10 0-4 3-7 7-7" fill="#f6c08a" ${S}/><path d="M6 52h52" ${S} stroke-width="5"/><path d="M6 52h52" stroke="#e9967a" stroke-width="2"/><path d="M20 26c4-4 10-6 16-6" ${SHINE}/>`,
  '🐌': `<path d="M4 52c6 0 10-2 14-6h36c4 0 6 6 2 6z" fill="#c9e6a0" ${S}/><circle cx="34" cy="32" r="16" fill="#d9a066" ${S}/><path d="M34 32c0-3 5-3 5 0 0 6-10 6-10 0 0-9 15-9 15 0" ${T}/><path d="M14 46V30M20 46V32" ${T}/><circle cx="14" cy="28" r="2.5" fill="${INK}"/><circle cx="20" cy="30" r="2.5" fill="${INK}"/>`,
  '🦑': `<path d="M32 4c10 6 14 18 12 30H20C18 22 22 10 32 4z" fill="#f2a6b8" ${S}/><path d="M22 34c-4 10-8 16-12 22M28 34c-2 10-2 16-4 24M36 34c2 10 2 16 4 24M42 34c4 10 8 16 12 22" ${S} fill="none" stroke-width="4"/><circle cx="27" cy="28" r="2.5" fill="${INK}"/><circle cx="37" cy="28" r="2.5" fill="${INK}"/>`,
  '🐙': `<circle cx="32" cy="24" r="18" fill="#e57a9a" ${S}/><path d="M16 36c-4 10-12 14-10 20M24 40c-2 8-6 14-2 18M40 40c2 8 6 14 2 18M48 36c4 10 12 14 10 20" fill="none" ${S} stroke-width="5"/><path d="M16 36c-4 10-12 14-10 20M24 40c-2 8-6 14-2 18M40 40c2 8 6 14 2 18M48 36c4 10 12 14 10 20" fill="none" stroke="#e57a9a" stroke-width="2"/><circle cx="26" cy="24" r="3" fill="${INK}"/><circle cx="38" cy="24" r="3" fill="${INK}"/>`,
  '🐟': fish('#7cbbe0', '#5b9fd0'),
  '🐠': fish('#f2a65a', '#e55a4e'),

  // ----- Rau củ quả -----
  '🥬': `<path d="M32 60c-14 0-22-12-22-26 0-10 6-14 10-10 0-10 8-16 12-12 4-4 12 2 12 12 4-4 10 0 10 10 0 14-8 26-22 26z" fill="#7cc35a" ${S}/><path d="M32 60V22M32 44l-10-8M32 36l9-7" ${T} stroke="#e9f7d2" stroke-width="3"/>`,
  '🥕': `<path d="M48 16L12 56c-2 2-6-2-4-4L44 12z" fill="#f2862e" ${S}/><path d="M40 24l-5-3M30 34l-4-3M22 44l-4-3" ${T}/><path d="M46 14c-2-8 0-10 4-10 0 4 2 6 6 4 2 4 0 8-6 8 4 2 6 6 4 8-4 0-6-2-8-6z" fill="#7cc35a" ${S} stroke-width="2.6"/>`,
  '🍅': fruit('#e55a4e', { leaf: '#5fae57' }),
  '🍎': fruit('#e5463e', { leaf: '#7cc35a' }),
  '🍊': fruit('#f2962e', { leaf: '#5fae57', extra: `<circle cx="40" cy="44" r="1.5" fill="#d6782a"/><circle cx="24" cy="46" r="1.5" fill="#d6782a"/>` }),
  '🍋': fruit('#ffd23f', { rx: 24, ry: 17, leaf: '#5fae57' }),
  '🥭': fruit('#ffb02e', { rx: 18, ry: 22, leaf: '#5fae57', extra: `<path d="M40 30c4 6 4 14 0 20" ${T} opacity=".4"/>` }),
  '🍉': `<path d="M4 24h56c0 18-12 32-28 32S4 42 4 24z" fill="#5fae57" ${S}/><path d="M9 24h46c0 14-10 26-23 26S9 38 9 24z" fill="#ff6b6b"/><path d="M4 24h56" ${S}/><circle cx="22" cy="32" r="2" fill="${INK}"/><circle cx="32" cy="38" r="2" fill="${INK}"/><circle cx="42" cy="32" r="2" fill="${INK}"/>`,
  '🍌': `<path d="M10 20c6 20 22 32 42 30 4 0 6-4 2-6-18 0-30-10-36-28-2-4-8-2-8 4z" fill="#ffd23f" ${S}/><path d="M10 16l2-8" ${S} stroke-width="5"/><path d="M18 26c6 10 14 16 24 18" ${SHINE}/>`,
  '🥔': `<path d="M10 34c0-14 12-22 24-22s20 8 20 20-10 22-22 22S10 46 10 34z" fill="#d9a066" ${S}/><circle cx="24" cy="28" r="1.8" fill="#8b5a2b"/><circle cx="38" cy="40" r="1.8" fill="#8b5a2b"/><circle cx="42" cy="24" r="1.8" fill="#8b5a2b"/><path d="M18 26c2-5 6-8 10-8" ${SHINE}/>`,
  '🧅': `<path d="M32 10c-2 8-22 14-22 30 0 10 10 18 22 18s22-8 22-18c0-16-20-22-22-30z" fill="#c98ac9" ${S}/><path d="M32 12c-6 12-12 20-12 30M32 12c6 12 12 20 12 30" ${T} opacity=".6"/><path d="M28 58l-2 4M36 58l2 4M32 58v4" ${T}/>`,
  '🥒': `<rect x="6" y="22" width="52" height="20" rx="10" fill="#5fae57" ${S} transform="rotate(-30 32 32)"/><circle cx="22" cy="40" r="1.5" fill="#d8f0c0"/><circle cx="32" cy="32" r="1.5" fill="#d8f0c0"/><circle cx="42" cy="24" r="1.5" fill="#d8f0c0"/>`,
  '🌶️': `<path d="M44 16c-10 4-14 14-18 24s-12 16-20 18c6 4 22 2 32-10 8-10 10-22 6-32z" fill="#e5463e" ${S}/><path d="M44 16c0-6 4-10 10-10" ${S} stroke="#5fae57" stroke-width="5"/><path d="M36 28c-2 8-6 14-12 18" ${SHINE}/>`,
  '🍄': `<path d="M6 32C6 18 18 8 32 8s26 10 26 24z" fill="#e55a4e" ${S}/><circle cx="20" cy="22" r="4" fill="#fff"/><circle cx="36" cy="16" r="3.5" fill="#fff"/><circle cx="46" cy="26" r="4" fill="#fff"/><path d="M24 32h16l2 22c0 4-20 4-20 0z" fill="#fff8ea" ${S}/>`,
  '🌿': `<path d="M14 58C24 42 34 26 52 8" ${T} stroke="#3d7a32" stroke-width="3.5"/><path d="M22 46c-8 0-14-4-16-10 8-2 14 2 16 10zM30 34c-8-2-12-8-12-14 8 0 12 6 12 14zM36 30c2-8 8-12 14-12 0 8-6 12-14 12zM28 44c4-6 12-8 18-6-2 6-10 8-18 6z" fill="#7cc35a" ${S} stroke-width="2.6"/>`,
  '🍃': `<path d="M8 50C10 24 30 10 56 8c-2 26-18 44-48 42z" fill="#7cc35a" ${S}/><path d="M8 50L44 20" ${T}/>`,
  '🌾': `<path d="M32 60V24M32 60l-12-28M32 60l12-28" ${T} stroke-width="3"/><g fill="#f2c14e" ${S} stroke-width="2.5"><ellipse cx="32" cy="14" rx="5" ry="9"/><ellipse cx="19" cy="24" rx="4.5" ry="8" transform="rotate(-25 19 24)"/><ellipse cx="45" cy="24" rx="4.5" ry="8" transform="rotate(25 45 24)"/></g><path d="M22 46h20" stroke="#c0392b" stroke-width="5"/>`,
  '🌱': `<path d="M32 58V30" ${T} stroke-width="4" stroke="#3d7a32"/><path d="M32 34C30 20 20 14 8 16c0 12 10 20 24 18z" fill="#7cc35a" ${S}/><path d="M32 30c2-14 12-20 24-18 0 12-10 20-24 18z" fill="#97d66b" ${S}/><path d="M18 52h28" ${S} stroke="#8b5a2b" stroke-width="5"/>`,

  // ----- Đồ uống, gia vị -----
  '🥛': cup('#fff'),
  '🥤': `<path d="M18 18h28l-4 40H22z" fill="#e55a4e" ${S}/><path d="M14 14h36v6H14z" fill="#fff" ${S}/><path d="M34 14L40 2" ${S} stroke-width="4"/><path d="M22 34h20" stroke="#fff" stroke-width="4"/>`,
  '🧋': `${cup('#d9a77a', `<circle cx="26" cy="48" r="3" fill="${INK}"/><circle cx="34" cy="50" r="3" fill="${INK}"/><circle cx="40" cy="46" r="3" fill="${INK}"/>`)}<path d="M36 16l6-14" ${S} stroke-width="5"/><path d="M36 16l6-14" stroke="#ff9ab8" stroke-width="2"/>`,
  '🍹': `<path d="M10 14h44L32 38z" fill="#ff9a5c" ${S}/><path d="M32 38v16M20 58h24" ${S} stroke-width="4"/><circle cx="48" cy="14" r="7" fill="#ffd23f" ${S}/><path d="M24 14l12-12" ${S}/>`,
  '🍺': `<rect x="12" y="16" width="30" height="40" rx="4" fill="#ffc83d" ${S}/><path d="M42 24h6a6 6 0 0 1 6 6v8a6 6 0 0 1-6 6h-6" fill="none" ${S} stroke-width="4"/><path d="M10 18c0-8 34-8 34 0 0 4-34 4-34 0z" fill="#fff" ${S}/><path d="M20 28v20" ${SHINE}/>`,
  '🍶': `<path d="M24 8h16v8c8 4 12 12 12 22 0 12-8 20-20 20s-20-8-20-20c0-10 4-18 12-22z" fill="#fff8ea" ${S}/><path d="M14 34h36" stroke="#5b8fd6" stroke-width="4"/><path d="M20 26c2-4 4-6 6-7" ${SHINE}/>`,
  '☕': `<path d="M10 24h36v14c0 10-8 18-18 18S10 48 10 38z" fill="#fff8ea" ${S}/><path d="M46 28h4a6 6 0 0 1 0 12h-6" fill="none" ${S} stroke-width="4"/><path d="M14 26c4 4 24 4 28 0" fill="#8b5a2b"/><path d="M22 18c-3-4 3-6 0-10M32 18c-3-4 3-6 0-10" ${T} opacity=".5"/>`,
  '🍵': `<path d="M8 26h48c0 16-10 28-24 28S8 42 8 26z" fill="#9fcf7a" ${S}/><path d="M10 26c4 4 40 4 44 0" fill="#5fae57" ${T}/><path d="M22 18c-3-4 3-6 0-10M34 18c-3-4 3-6 0-10" ${T} opacity=".5"/><path d="M14 32c2 8 8 14 14 16" ${SHINE}/>`,
  '🫙': `<rect x="14" y="16" width="36" height="42" rx="8" fill="#e8f4fb" ${S}/><rect x="16" y="8" width="32" height="10" rx="2" fill="#c98a4b" ${S}/><path d="M18 30h28v20H18z" fill="#f2c96b" opacity=".8"/><path d="M20 22v28" ${SHINE}/>`,
  '🥫': `<rect x="14" y="10" width="36" height="46" rx="4" fill="#e55a4e" ${S}/><ellipse cx="32" cy="10" rx="18" ry="4" fill="#d8dde0" ${S}/><rect x="14" y="24" width="36" height="18" fill="#fff8ea" ${T}/><circle cx="32" cy="33" r="5" fill="#e55a4e"/>`,
  '🥟': `<path d="M8 44c0-16 10-30 24-30s24 14 24 30c0 6-10 10-24 10S8 50 8 44z" fill="#fff8ea" ${S}/><path d="M32 14c-2 6-8 10-12 12M32 14c2 6 8 10 12 12M32 14v10" ${T}/><circle cx="32" cy="14" r="3" fill="#e55a4e"/><path d="M16 38c2-6 5-10 9-12" ${SHINE}/>`,
  '🧶': `<path d="M18 22h28l-2 34H20z" fill="#f3efe6" ${S}/><path d="M20 30c4-4 8 2 12-2s8 2 12-2l-1 24H21z" fill="#d99a52"/><path d="M24 36c3-2 5 1 8-1M30 44c3-2 5 1 8-1M24 50c3-2 5 1 8-1" ${T} stroke-width="2"/><rect x="14" y="12" width="36" height="10" rx="3" fill="#e55a4e" ${S}/><path d="M22 28v20" ${SHINE}/>`,
  '🥢': `<path d="M14 58L44 4M24 60L52 8" ${S} stroke-width="7"/><path d="M14 58L44 4M24 60L52 8" stroke="#c98a4b" stroke-width="3"/>`,
  '🍽️': `<circle cx="32" cy="34" r="20" fill="#fff8ea" ${S}/><circle cx="32" cy="34" r="12" fill="#f1e2c4" ${T}/><path d="M6 14v14m-3-14v8a3 3 0 0 0 6 0v-8M6 28v24" ${T} stroke-width="3"/><path d="M58 14c-4 2-5 8-5 14h5v24" ${T} stroke-width="3"/>`,
};
delete FOOD_ICONS['🎂_'];
// Đường kẻ HL được dùng gián tiếp qua kit; giữ import để icon mới thêm vào nhóm này dùng được.
void HL;
