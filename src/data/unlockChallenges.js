import { drawFromDeck, fisherYatesShuffle } from '../utils/questionDeckManager';

/**
 * 5-Format English Challenge Bank for Unlocking 7 New Teas & 13 New Toppings across 3 Tiers!
 * Formats:
 *  1. 'choice'     (MCQ)
 *  2. 'type_word'  (Type missing word without word bank)
 *  3. 'letters'    (Unscramble letters to form English word)
 *  4. 'match'      (Match 3 English words with Vietnamese meanings)
 *  5. 'arrange'    (Arrange words into a correct sentence)
 */

const TIER_1_QUESTIONS = [
  {
    id: 't1-mcq',
    type: 'choice',
    prompt: 'My sister usually ______ the dishes after dinner.',
    options: ['washes', 'wash', 'is washing', 'washed'],
    answer: 'washes',
    explanationVi: 'Thói quen hàng ngày (usually) dùng Hiện tại đơn; chủ ngữ "My sister" (số ít) chia "washes".',
  },
  {
    id: 't1-type',
    type: 'type_word',
    prompt: 'Type the missing word: Sharing household c______ builds trust at home.',
    hint: '6 letters, starts with "c" (việc nhà)',
    answer: 'chores',
    explanationVi: '"household chores" = công việc nhà.',
  },
  {
    id: 't1-letters',
    type: 'letters',
    prompt: 'Unscramble the letters for "một vài / một ít (số lượng)":',
    letters: ['A', 'L', 'E', 'S', 'V', 'E', 'R'],
    answer: 'SEVERAL',
    explanationVi: '"several" = một vài, một số (từ chỉ lượng dùng với danh từ đếm được số nhiều).',
  },
  {
    id: 't1-match',
    type: 'match',
    prompt: 'Match each English café/Unit 1 word with its Vietnamese meaning:',
    pairs: [
      { en: 'breadwinner', vi: 'người trụ cột' },
      { en: 'recycle', vi: 'tái chế' },
      { en: 'fresh', vi: 'tươi mới' },
    ],
    explanationVi: 'breadwinner = người trụ cột; recycle = tái chế; fresh = tươi mới.',
  },
  {
    id: 't1-arrange',
    type: 'arrange',
    prompt: 'Arrange the words to make a polite café sentence:',
    words: ['like', 'I', 'some', 'would', 'pearls.'],
    answer: 'I would like some pearls.',
    explanationVi: 'Cấu trúc gọi món lịch sự: "I would like + danh từ".',
  },
];

const TIER_2_QUESTIONS = [
  {
    id: 't2-mcq',
    type: 'choice',
    prompt: 'While I ______ tea, the delivery robot arrived.',
    options: ['was brewing', 'brew', 'brewed', 'have brewed'],
    answer: 'was brewing',
    explanationVi: 'Hành động đang diễn ra trong quá khứ sau "While" dùng Quá khứ tiếp diễn (was brewing).',
  },
  {
    id: 't2-type',
    type: 'type_word',
    prompt: 'Type the missing word: This tea machine is used for b______ fresh leaves.',
    hint: '7 letters, starts with "b" (pha/ủ trà)',
    answer: 'brewing',
    explanationVi: 'Cấu trúc "be used for + V-ing": "brewing" = pha/ủ trà.',
  },
  {
    id: 't2-letters',
    type: 'letters',
    prompt: 'Unscramble the letters for "quyên góp / ủng hộ":',
    letters: ['T', 'E', 'D', 'O', 'N', 'A'],
    answer: 'DONATE',
    explanationVi: '"donate" = quyên góp, ủng hộ (Unit 4 - For a Better Community).',
  },
  {
    id: 't2-match',
    type: 'match',
    prompt: 'Match these Global Success vocabulary words:',
    pairs: [
      { en: 'volunteer', vi: 'tình nguyện viên' },
      { en: 'invent', vi: 'phát minh' },
      { en: 'ingredient', vi: 'nguyên liệu' },
    ],
    explanationVi: 'volunteer = tình nguyện viên; invent = phát minh; ingredient = nguyên liệu.',
  },
  {
    id: 't2-arrange',
    type: 'arrange',
    prompt: 'Arrange the words into a correct Present Perfect sentence:',
    words: ['have', 'We', 'a', 'new', 'unlocked', 'recipe.'],
    answer: 'We have unlocked a new recipe.',
    explanationVi: 'Hiện tại hoàn thành: S + have/has + V3/ed.',
  },
];

const TIER_3_QUESTIONS = [
  {
    id: 't3-mcq',
    type: 'choice',
    prompt: 'Organic ingredients must ______ carefully to protect customers.',
    options: ['be selected', 'select', 'selecting', 'have select'],
    answer: 'be selected',
    explanationVi: 'Bị động với động từ khuyết thiếu: must + be + V3/ed (be selected).',
  },
  {
    id: 't3-type',
    type: 'type_word',
    prompt: 'Type the missing word: Ms. Star is the critic w______ reviews boost our sales.',
    hint: '5 letters, relative pronoun showing possession',
    answer: 'whose',
    explanationVi: '"whose + danh từ" (whose reviews = những bài đánh giá của cô ấy).',
  },
  {
    id: 't3-letters',
    type: 'letters',
    prompt: 'Unscramble the letters for "du lịch sinh thái":',
    letters: ['O', 'E', 'C', 'T', 'O', 'U', 'R', 'I', 'S', 'M'],
    answer: 'ECOTOURISM',
    explanationVi: '"ecotourism" = du lịch sinh thái (Unit 10 Global Success 10).',
  },
  {
    id: 't3-match',
    type: 'match',
    prompt: 'Match each advanced term with its Vietnamese meaning:',
    pairs: [
      { en: 'sustainable', vi: 'bền vững' },
      { en: 'revenue', vi: 'doanh thu' },
      { en: 'profit', vi: 'lợi nhuận' },
    ],
    explanationVi: 'sustainable = bền vững; revenue = doanh thu; profit = lợi nhuận.',
  },
  {
    id: 't3-arrange',
    type: 'arrange',
    prompt: 'Arrange this Conditional Type 2 sentence:',
    words: ['would', 'I', 'If', 'free,', 'I', 'were', 'bake.'],
    answer: 'If I were free, I would bake.',
    explanationVi: 'Câu điều kiện loại 2: If + S + were/V2, S + would + V.',
  },
];

export function buildUnlockChallenge(tier = 1) {
  const pool =
    tier === 3 ? TIER_3_QUESTIONS : tier === 2 ? TIER_2_QUESTIONS : TIER_1_QUESTIONS;
  // Deep clone so local shuffle/interactions never mutate source
  return pool.map((q) => ({
    ...q,
    letters: q.letters ? [...q.letters] : undefined,
    words: q.words ? [...q.words] : undefined,
    options: q.options ? [...q.options] : undefined,
    pairs: q.pairs ? q.pairs.map((p) => ({ ...p })) : undefined,
  }));
}

export const MS_KHANH_DIALOGUES = [
  {
    id: 'khanh-bargain-1',
    prompt: 'Choose the most polite English sentence to ask Ms. Khanh for a 10% student discount:',
    options: [
      {
        text: 'Could you possibly give us a 10% student discount today, Ms. Khanh?',
        isPolite: true,
        feedbackVi: 'Excellent! Using "Could you possibly...?" is polite and natural in English -> 10% discount unlocked!',
      },
      {
        text: 'Give me 10% off right now because I have no money!',
        isPolite: false,
        feedbackVi: 'Saying "Give me... right now" sounds too demanding when bargaining. Try "Could you..." politely instead!',
      },
      {
        text: 'Your prices are too expensive, cut them down!',
        isPolite: false,
        feedbackVi: 'That phrasing sounds impolite for business. Use a softer request next time!',
      },
    ],
  },
  {
    id: 'khanh-fresh-2',
    prompt: 'How should you politely ask Ms. Khanh whether today’s boba pearls and jelly are freshly made?',
    options: [
      {
        text: 'Excuse me, Ms. Khanh, could you tell me when these fresh toppings were delivered today?',
        isPolite: true,
        feedbackVi: 'Wonderful! "Could you tell me..." is polite and respectful when checking ingredient quality -> 10% discount unlocked!',
      },
      {
        text: 'Are these leftovers from last week? They look super old!',
        isPolite: false,
        feedbackVi: 'Accusing a supplier directly sounds rude. Ask politely about the delivery time instead.',
      },
      {
        text: 'Just toss the cheapest bag in, I do not care if it is fresh.',
        isPolite: false,
        feedbackVi: 'Good café owners care about ingredient freshness and speak courteously.',
      },
    ],
  },
  {
    id: 'khanh-bundle-3',
    prompt: 'You want a small bulk discount for buying cups, tea leaves, and syrup together. What do you say?',
    options: [
      {
        text: 'Since we are ordering several supplies together, would you consider a 10% bundle discount?',
        isPolite: true,
        feedbackVi: 'Great business English! "Would you consider..." is persuasive and polite -> 10% discount unlocked!',
      },
      {
        text: 'You must lower the bill because I bought a lot from your stand.',
        isPolite: false,
        feedbackVi: 'Using "You must" sounds forceful rather than negotiating politely.',
      },
      {
        text: 'Drop the price or I will never shop at your farm market again!',
        isPolite: false,
        feedbackVi: 'Threatening a supplier breaks good business relationships.',
      },
    ],
  },
  {
    id: 'khanh-origin-4',
    prompt: 'How do you politely ask Ms. Khanh about the origin of her green tea leaves?',
    options: [
      {
        text: 'May I ask which farm region these fragrant jasmine tea leaves come from, Ms. Khanh?',
        isPolite: true,
        feedbackVi: 'Polite and thoughtful! "May I ask..." shows genuine respect for farm craft -> 10% discount unlocked!',
      },
      {
        text: 'Tell me where you got this tea right now, it smells weird.',
        isPolite: false,
        feedbackVi: 'Criticizing the aroma bluntly is impolite. Start with "May I ask...".',
      },
      {
        text: 'Hurry up and pack the leaves without explaining anything.',
        isPolite: false,
        feedbackVi: 'Rushing someone rudely misses the chance to build supplier trust.',
      },
    ],
  },
  {
    id: 'khanh-schedule-5',
    prompt: 'How do you courteously confirm tomorrow’s morning restock delivery with Ms. Khanh?',
    options: [
      {
        text: 'Would it be convenient if we restock fresh supplies at 7:00 AM tomorrow morning?',
        isPolite: true,
        feedbackVi: 'Polite and clear! "Would it be convenient if..." is ideal for scheduling -> 10% discount unlocked!',
      },
      {
        text: 'Be at our café before seven sharp or do not bother coming!',
        isPolite: false,
        feedbackVi: 'Ordering people around damages partnerships.',
      },
      {
        text: 'Come whenever you feel like it, maybe afternoon or midnight.',
        isPolite: false,
        feedbackVi: 'Vague timing hurts daily inventory planning.',
      },
    ],
  },
  {
    id: 'khanh-eco-6',
    prompt: 'Ms. Khanh uses eco-friendly paper sacks for her ingredients. How do you compliment her politely?',
    options: [
      {
        text: 'We truly appreciate your eco-friendly packaging! May we also request a small student discount?',
        isPolite: true,
        feedbackVi: 'Warm compliment + polite request ("May we also request...") works wonders -> 10% discount unlocked!',
      },
      {
        text: 'Paper sacks rip easily, why do you not use thick plastic bags?',
        isPolite: false,
        feedbackVi: 'Complaining about eco-friendly packaging is counterproductive and impolite.',
      },
      {
        text: 'Just give me free paper bags since I am a student.',
        isPolite: false,
        feedbackVi: 'Asking for freebies bluntly sounds entitled.',
      },
    ],
  },
  {
    id: 'khanh-gratitude-7',
    prompt: 'How do you thank Ms. Khanh warmly while asking if any seasonal fruit syrup is on sale?',
    options: [
      {
        text: 'Thank you for preparing our order! By any chance, are any fruit syrups on special offer today?',
        isPolite: true,
        feedbackVi: 'Friendly and natural! "By any chance..." is a gentle, polite inquiry -> 10% discount unlocked!',
      },
      {
        text: 'Give me your cheapest syrup—I am not paying full price today.',
        isPolite: false,
        feedbackVi: 'Blunt demands make negotiation uncomfortable.',
      },
      {
        text: 'Why are your syrups not discounted like the supermarket down the street?',
        isPolite: false,
        feedbackVi: 'Comparing prices harshly undermines rapport.',
      },
    ],
  },
  {
    id: 'khanh-loyal-8',
    prompt: 'You buy supplies from Ms. Khanh every day. How do you ask for a regular-customer discount?',
    options: [
      {
        text: 'We love partnering with your farm every day—could we apply a 10% regular-shop discount today?',
        isPolite: true,
        feedbackVi: 'Lovely phrasing! Appreciating the partnership before asking politely wins the 10% discount!',
      },
      {
        text: 'I come here daily so you owe me a discount automatically.',
        isPolite: false,
        feedbackVi: 'Saying someone "owes" you sounds confrontational.',
      },
      {
        text: 'Skip the invoice math and just charge me half of everything.',
        isPolite: false,
        feedbackVi: 'Unreasonable demands are ineffective in polite English.',
      },
    ],
  },
];

export const BARGAIN_POLITE_CHALLENGE = MS_KHANH_DIALOGUES[0];

export function pickMsKhanhDialogue() {
  const { drawn } = drawFromDeck('ms_khanh_dialogues', MS_KHANH_DIALOGUES, 1, {
    shuffleOptions: false,
  });
  const picked = drawn[0] || MS_KHANH_DIALOGUES[0];
  return {
    ...picked,
    options: fisherYatesShuffle(picked.options),
  };
}
