import { drawFromDeck } from '../utils/questionDeckManager';

export const RANDOM_EVENTS = [
  {
    id: 'kol_freebie',
    title: 'Viral KOL Request',
    badge: 'Influencer',
    avatarId: '07',
    dialogue:
      "Hey! I have 50,000 followers online! Give me 3 free milk teas right now and I'll tag your shop!",
    options: [
      {
        text: 'Thank you for visiting! We appreciate reviews, and we can offer a 10% student creator discount today.',
        isBest: true,
        coinsDelta: 15000,
        repDelta: 5,
        expDelta: 20,
        feedbackVi:
          'Great job! Staying polite while protecting your shop margin with a fair creator discount boosts reputation and attracts real customers.',
      },
      {
        text: 'No way! Get out of my shop if you are not paying full price!',
        isBest: false,
        coinsDelta: 0,
        repDelta: -6,
        expDelta: 5,
        feedbackVi:
          'Refusing too harshly ("Get out of my shop") upsets customers. Decline tactfully using "We appreciate..." instead.',
      },
      {
        text: 'Oh sure! Take 5 free cups and anything you want for free!',
        isBest: false,
        coinsDelta: -15000,
        repDelta: 1,
        expDelta: 5,
        feedbackVi:
          'Giving away too many free drinks causes a loss! Negotiate politely instead of saying yes unconditionally.',
      },
    ],
  },
  {
    id: 'fake_stomachache',
    title: 'Mystery Tummy Ache',
    badge: 'Dispute',
    avatarId: '06',
    dialogue:
      "Ouch! My stomach suddenly hurts after one sip! Your tea must be spoiled—I shouldn't have to pay!",
    options: [
      {
        text: "I'm sorry you feel unwell! Let's check your cup together and review our fresh ingredient labels.",
        isBest: true,
        coinsDelta: 18000,
        repDelta: 6,
        expDelta: 20,
        feedbackVi:
          'Well handled! Expressing empathy ("I\'m sorry you feel unwell") while verifying your fresh ingredient labels protects your café reputation.',
      },
      {
        text: "You are lying just to skip paying! Pay right now or I'll call security!",
        isBest: false,
        coinsDelta: 0,
        repDelta: -8,
        expDelta: 5,
        feedbackVi:
          'Accusing a customer directly ("You are lying") escalates tension. Check the facts calmly first.',
      },
      {
        text: 'Fine, leave without paying anything at all, sorry!',
        isBest: false,
        coinsDelta: -10000,
        repDelta: -2,
        expDelta: 5,
        feedbackVi:
          'Waiving payment without checking invites dishonest claims in the future.',
      },
    ],
  },
  {
    id: 'couple_drama',
    title: 'Café Misunderstanding',
    badge: 'Heart-to-Heart',
    avatarId: '01',
    dialogue:
      "Wait... is that my boyfriend sitting over there with another girl?! Should I go yell at them right now?",
    options: [
      {
        text: 'Take a deep breath and have some calming mint tea first—why not ask calmly? Maybe she is his cousin!',
        isBest: true,
        coinsDelta: 16000,
        repDelta: 6,
        expDelta: 20,
        feedbackVi:
          'Very thoughtful! Encouraging a calm conversation avoids drama — turns out she was his cousin helping pick out a birthday gift!',
      },
      {
        text: 'Yes! Go shout as loud as possible so everyone in the café watches!',
        isBest: false,
        coinsDelta: 0,
        repDelta: -7,
        expDelta: 5,
        feedbackVi:
          'Encouraging shouting disrupts the peaceful café atmosphere and causes unnecessary misunderstandings.',
      },
      {
        text: "I don't care about your drama, just order your drink and leave.",
        isBest: false,
        coinsDelta: 0,
        repDelta: -4,
        expDelta: 5,
        feedbackVi:
          'A cold reply ("I don\'t care") hurts customers and lowers your shop friendliness score.',
      },
    ],
  },
  {
    id: 'tourist_guide',
    title: 'Friendly Tourist',
    badge: 'Visitor',
    avatarId: '13',
    dialogue:
      'Excuse me! This is my first trip to Vietnam. Could you recommend a signature drink and tell me how to reach the museum?',
    options: [
      {
        text: "Welcome! Try our Mint Milk Tea with pearls—it's refreshing! Go straight two blocks and turn left for the museum.",
        isBest: true,
        coinsDelta: 20000,
        repDelta: 7,
        expDelta: 25,
        feedbackVi:
          'Fantastic! Recommending a signature drink and giving clear directions in English ("Go straight... turn left") leaves a great impression.',
      },
      {
        text: 'Read the menu board yourself, I am too busy to give directions.',
        isBest: false,
        coinsDelta: 0,
        repDelta: -7,
        expDelta: 5,
        feedbackVi:
          'A blunt refusal gives visitors a poor impression of your hospitality.',
      },
      {
        text: 'Maybe drink plain water and just walk randomly outside.',
        isBest: false,
        coinsDelta: 0,
        repDelta: -4,
        expDelta: 5,
        feedbackVi:
          'That reply is unhelpful. Recommend a signature item and share clear directions.',
      },
    ],
  },
  {
    id: 'hygiene_inspector',
    title: 'Surprise Hygiene Check',
    badge: 'Inspection',
    avatarId: '19',
    dialogue:
      'Good afternoon! Surprise food-safety inspection. Please show me how you store your fresh toppings and cups.',
    options: [
      {
        text: 'Certainly, Inspector! All fresh toppings are labeled with 2-day expiry dates, and our cups are sealed cleanly.',
        isBest: true,
        coinsDelta: 22000,
        repDelta: 8,
        expDelta: 25,
        feedbackVi:
          'Excellent! Explaining your 2-day expiry labeling clearly earns top marks for food safety.',
      },
      {
        text: 'Why are you checking us? Go inspect the shop across the street instead!',
        isBest: false,
        coinsDelta: -10000,
        repDelta: -8,
        expDelta: 5,
        feedbackVi:
          'Avoiding an inspection leads to fines and a drop in café reputation!',
      },
      {
        text: 'Uh... we actually keep leftover toppings for two weeks until they run out.',
        isBest: false,
        coinsDelta: -12000,
        repDelta: -10,
        expDelta: 5,
        feedbackVi:
          'Fresh toppings only last 2 days! Keeping them for two weeks is a serious food-safety violation.',
      },
    ],
  },
];

export function pickRandomEvent() {
  const { drawn } = drawFromDeck('cafe_random_events', RANDOM_EVENTS, 1, {
    shuffleOptions: true,
  });
  return drawn[0] || RANDOM_EVENTS[0];
}
