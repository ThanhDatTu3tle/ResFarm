import { crewPanel } from './crew';
import { contractsPanel } from './contracts';
import { farmhandsPanel } from './farmhands';
import { achievementsPanel } from './achievements';
import { farmPanel } from './farm';
import { inventoryPanel } from './inventory';
import { marketPanel } from './market';
import { menuPanel } from './menu';
import { lotPanel, restaurantPanel } from './restaurant';
import { umbrellaPanel } from './umbrella';
import { polePanel } from './pole';
import { lampPanel } from './lamp';
import { cartPanel } from './cart';
import { regularsPanel } from './regulars';
import { shopPanel } from './shop';
import type { Panel } from './types';

export type { Panel, UiState } from './types';

/** Thứ tự nút mở panel. Panel mới thêm vào đây. */
export const panels: Panel[] = [restaurantPanel, lotPanel, umbrellaPanel, polePanel, lampPanel, cartPanel, crewPanel, regularsPanel, menuPanel, shopPanel, marketPanel, farmPanel, farmhandsPanel, contractsPanel, inventoryPanel, achievementsPanel];
