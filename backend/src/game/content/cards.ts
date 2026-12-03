import { CHANCE_CARDS, COMMUNITY_CHEST_CARDS } from '../core/data/cardsData';
import type { Card } from '../rules/types';

export const CARDS: Card[] = [...CHANCE_CARDS, ...COMMUNITY_CHEST_CARDS].map(({ description, ...card }) => card);
