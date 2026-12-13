/**
 * ============================================================================
 * CENTRALIZED PRICING & ECONOMY CONFIG (Teachers can edit values freely!)
 * ============================================================================
 */
import {
  DECOR_ITEMS,
  DECOR_SEASONS,
  CLASSIC_DECOR_ITEMS,
  CHRISTMAS_DECOR_ITEMS,
  TET_DECOR_ITEMS,
  MID_AUTUMN_DECOR_ITEMS,
  VALENTINE_DECOR_ITEMS,
  evaluateDecorItemUnlock,
} from '../data/decorItems';

export {
  DECOR_ITEMS,
  DECOR_SEASONS,
  CLASSIC_DECOR_ITEMS,
  CHRISTMAS_DECOR_ITEMS,
  TET_DECOR_ITEMS,
  MID_AUTUMN_DECOR_ITEMS,
  VALENTINE_DECOR_ITEMS,
  evaluateDecorItemUnlock,
};

export const ECONOMY_CONFIG = {
  // Starting balance for a new game (80,000 = 80k — balanced so Day 1 ends with ~1–2 Starter Decor buys)
  startingCoins: 80000,

  // Daily fixed shop rent deducted at end of each day
  dailyRent: 35000,

  // Grandma Boba emergency loan granted whenever balance drops below 0
  emergencyLoanAmount: 30000,

  // Daily wholesale market fluctuation range (-15% to +15%)
  priceFluctuationPct: 0.15,

  // Polite English bargaining discount rate (10%)
  bargainDiscountRate: 0.10,

  // Fresh topping shelf life (days before expiring)
  toppingShelfLifeDays: 2,

  // Revenue bonus per 2.5D decoration item (+3% each)
  decorBonusPerItem: 0.03,

  // Revenue bonus from Neon Sign upgrade (+20%)
  neonSignBonus: 0.20,

  // Duo Order combo bonus (+15% on combined 2-cup subtotal -> ~55k–75k)
  duoComboBonusRate: 0.15,

  // Express delivery fee added to BobaGo Delivery orders (~40k–65k total with drink + pack bonus)
  bobaGoDeliveryBonus: 12000,

  // Bonus Mint Coins for completing Step 7 Takeaway / BobaGo packing (mint straw + paper bag + receipt)
  takeawayPackBonus: 5000,

  // Reward for completing a 40-question mock test in Self-Learning Corner
  selfLearningTestReward: 50000,
};

// Sell price base by Cup Size (Single Order target: 25,000 – 38,000 Mint Coins before Takeaway pack bonus)
export const CUP_BASE_PRICES = {
  S: 23000,
  M: 25500,
  L: 28000,
};

// Sell price add-on by Tea Flavor
export const TEA_SELL_ADDONS = {
  // Starter & Core Teas
  caramel: 2000,
  jasmine: 2000,
  mint: 2000,
  pink: 2000,
  mango: 2000,
  // Mid-Tier Teas
  brownsugar: 2500,
  taro: 2500,
  matcha: 2500,
  // Specialty Teas
  oolongpeach: 3000,
  hojicha: 3000,
  strawmatcha: 3000,
  butterflypea: 3000,
  rosetea: 3000,
};

// Sell price add-on per Topping
export const TOPPING_SELL_ADDONS = {
  // Group 1: Day 1 Starters
  pearls: 2000,
  jelly: 2000,
  crystalboba: 2000,
  // Group 2: Day 2 & Day 3
  pudding: 2000,
  aloevera: 2000,
  coconutjelly: 2000,
  grassjelly: 2000,
  // Group 3: Day 4 & Day 5
  cheesefoam: 2500,
  redbean: 2500,
  taroballs: 2500,
  chiaseeds: 2500,
  // Group 4: Day 7 & Day 9
  caramelpop: 2500,
  sakuracrystal: 2500,
  mochibites: 2500,
  honeycomb: 2500,
};

// Star tip bonus on top of drink sell price
export const STAR_TIP_BONUS = {
  3: 3000,
  2: 1500,
  1: 0,
  0: 0,
};

// Wholesale base unit price (per 1 cup/serving) for Ms. Khanh's morning market
export const INGREDIENT_BASE_PRICES = {
  cups: 2500,
  tea: 3500,
  topping: 3000,
  syrup: 2500,
  ice: 1000,
};

// Shop Functional Upgrades
export const UPGRADE_CATALOG = [
  {
    id: 'hintLamp',
    name: 'Hint Lamp',
    tier: 1,
    price: 85000,
    desc: 'Eliminates 1 wrong choice, replays audio at 0.75x, or gives smart clues in English quizzes.',
  },
  {
    id: 'goldenTap',
    name: 'Golden Tap',
    tier: 2,
    price: 190000,
    desc: 'Widens the sweet-spot tea pouring target zone (±12% instead of ±7%).',
  },
  {
    id: 'neonSign',
    name: 'Neon Sign',
    tier: 2,
    price: 260000,
    desc: 'Lights up a glowing café neon sign and adds +20% coins per order.',
  },
];

// 4-Tier Shop Progression & Unlock Requirements
export const SHOP_TIERS = {
  1: {
    id: 1,
    title: 'Tier 1 · Starter Decor',
    shortTitle: 'Starter Decor',
    priceRange: '65k – 95k',
    minDay: 1,
    minOrders: 0,
    minSelfLearning: 0,
    requirementText: 'Unlocked from Day 1',
  },
  2: {
    id: 2,
    title: 'Tier 2 · Cozy Upgrades',
    shortTitle: 'Cozy Upgrades',
    priceRange: '180k – 280k',
    minDay: 3,
    minOrders: 8,
    minSelfLearning: 0,
    requirementText: 'Requires Day 3 · 8 Orders',
  },
  3: {
    id: 3,
    title: 'Tier 3 · Seating Expansion',
    shortTitle: 'Seating Expansion',
    priceRange: '450k – 650k',
    minDay: 5,
    minOrders: 0,
    minSelfLearning: 1,
    requirementText: 'Requires Day 5 · 1 Self-Learning Test',
  },
  4: {
    id: 4,
    title: 'Tier 4 · Master Café Prestige',
    shortTitle: 'Master Prestige',
    priceRange: '950k – 1.5M',
    minDay: 8,
    minOrders: 0,
    minSelfLearning: 3,
    requirementText: 'Requires Day 8 · 3 Self-Learning Tests',
  },
};

export function evaluateShopTierUnlock(tierId, progress = {}) {
  const tier = SHOP_TIERS[tierId] || SHOP_TIERS[1];
  const currentDay = Number(progress?.currentDay) || 1;
  const totalServed = Number(progress?.totalServed) || 0;
  const selfLearningDone = Number(progress?.selfLearningSessionsCompleted) || 0;

  const dayMet = currentDay >= tier.minDay;
  const ordersMet = totalServed >= tier.minOrders;
  const selfLearningMet = selfLearningDone >= tier.minSelfLearning;
  const isUnlocked = dayMet && ordersMet && selfLearningMet;

  const progressParts = [];
  if (tier.minDay > 1) {
    progressParts.push(`Day ${Math.min(currentDay, tier.minDay)}/${tier.minDay}`);
  }
  if (tier.minOrders > 0) {
    progressParts.push(`${Math.min(totalServed, tier.minOrders)}/${tier.minOrders} Orders`);
  }
  if (tier.minSelfLearning > 0) {
    progressParts.push(
      `${Math.min(selfLearningDone, tier.minSelfLearning)}/${tier.minSelfLearning} Self-Learning`
    );
  }

  return {
    tier,
    isUnlocked,
    requirementText: tier.requirementText,
    progressSummary: progressParts.join(' · '),
  };
}

// Tier 3 Seating Expansion prices (4-Seat Table & Long Table)
export const TABLE_UPGRADE_COSTS = {
  3: 450000,
  4: 650000,
};

// Re-export full seasonal decor catalog (Classic + Christmas) for backward compatibility
export const DECOR_CATALOG = DECOR_ITEMS;

/**
 * Helper to compute automatic sell price of a recipe before tips & multipliers
 */
export function calculateDrinkBaseSellPrice(recipe) {
  const cupPrice = CUP_BASE_PRICES[recipe.cupSize] || CUP_BASE_PRICES.M;
  const teaAddon = TEA_SELL_ADDONS[recipe.teaId] || 2000;
  const toppingsTotal = (recipe.toppings || []).reduce(
    (sum, tId) => sum + (TOPPING_SELL_ADDONS[tId] || 2000),
    0
  );
  return cupPrice + teaAddon + toppingsTotal;
}

/**
 * Format currency cleanly (compact 'k' / 'M' for badges, full comma-separated for invoices/P&L)
 */
export function formatCoins(amount, compact = false) {
  const rounded = Math.round(amount);
  if (compact) {
    if (Math.abs(rounded) >= 1000000) {
      const mVal = rounded / 1000000;
      return `${Number.isInteger(mVal) ? mVal : Number(mVal.toFixed(2))}M`;
    }
    if (Math.abs(rounded) >= 1000) {
      const kVal = rounded / 1000;
      return `${Number.isInteger(kVal) ? kVal : kVal.toFixed(1)}k`;
    }
    return String(rounded);
  }
  return rounded.toLocaleString('en-US');
}
