import {
  STARTER_TEA_IDS,
  STARTER_TOPPING_IDS,
} from '../types/game';
import { formatCoins } from '../config/pricingConfig';

/**
 * Strict Per-Item Menu Unlock Progression:
 * - Day 1 starts strictly with 1 starter tea (Classic Black Milk Tea) & 1 starter topping (Black Pearls).
 * - ZERO automatic unlocks when advancing days (`nextDay`) or loading saved progress.
 * - Every locked tea base and topping requires:
 *   1) Reaching its required Day (`unlockDay`)
 *   2) Holding its recipe research fee (`unlockCoins`)
 *   3) Passing a mandatory 3/3 English Challenge in Menu Lab (`MenuUnlockPanel`).
 */

export const TEA_MILESTONE_RULES = {};
export const TOPPING_MILESTONE_RULES = {};

function evaluateStrictMenuUnlock(item, unlockedList, progress) {
  const unlockedSet = new Set(unlockedList || []);
  const isUnlocked = Boolean(item?.starter) || unlockedSet.has(item.id);
  const dayRequired = Number(item?.unlockDay) || 2;
  const coinsRequired = Number(item?.unlockCoins) || 0;
  const currentDay = Number(progress?.currentDay) || 1;
  const currentCoins = Number(progress?.coins) || 0;

  const dayMet = currentDay >= dayRequired;
  const coinsMet = currentCoins >= coinsRequired;
  const isEligible = !isUnlocked && dayMet && coinsMet;

  const requirements = isUnlocked
    ? []
    : [
        { label: `Reach Day ${dayRequired} (${currentDay}/${dayRequired})`, met: dayMet },
        {
          label: `Recipe Fee: ${formatCoins(coinsRequired, true)} Coins (${formatCoins(
            Math.min(currentCoins, coinsRequired),
            true
          )}/${formatCoins(coinsRequired, true)})`,
          met: coinsMet,
        },
        { label: 'Pass 3/3 English Challenge', met: false },
      ];

  const shortHint = isUnlocked
    ? 'Unlocked'
    : `Day ${dayRequired} · ${formatCoins(coinsRequired, true)} · 3/3 Quiz`;

  return {
    isUnlocked,
    isMilestoneTea: false,
    isMilestoneTopping: false,
    isEligible,
    dayMet,
    coinsMet,
    dayRequired,
    coinsRequired,
    badgeText: shortHint,
    shortHint,
    requirements,
  };
}

export function evaluateTeaUnlockStatus(tea, progress) {
  return evaluateStrictMenuUnlock(
    tea,
    progress?.unlockedTeas || STARTER_TEA_IDS,
    progress
  );
}

export function evaluateToppingUnlockStatus(topping, progress) {
  return evaluateStrictMenuUnlock(
    topping,
    progress?.unlockedToppings || STARTER_TOPPING_IDS,
    progress
  );
}

// Auto-unlocking on day transition is intentionally disabled: every new tea requires
// Day + Coins + passing the 3/3 English Challenge in Menu Lab.
export function collectEligibleNewTeas(progress) {
  const current = Array.isArray(progress?.unlockedTeas)
    ? Array.from(new Set([...STARTER_TEA_IDS, ...progress.unlockedTeas]))
    : [...STARTER_TEA_IDS];
  return { newlyUnlocked: [], newlyUnlockedIds: [], nextUnlockedTeas: current };
}

// Auto-unlocking on day transition is intentionally disabled: every new topping requires
// Day + Coins + passing the 3/3 English Challenge in Menu Lab.
export function collectEligibleNewToppings(progress) {
  const current = Array.isArray(progress?.unlockedToppings)
    ? Array.from(new Set([...STARTER_TOPPING_IDS, ...progress.unlockedToppings]))
    : [...STARTER_TOPPING_IDS];
  return { newlyUnlocked: [], newlyUnlockedIds: [], nextUnlockedToppings: current };
}
