import { formatSpokenOrderSentence, generateRecipeForCustomer } from './curriculum';
import { STARTER_TEA_IDS, STARTER_TOPPING_IDS } from '../types/game';
import {
  drawFromDeck,
  fisherYatesShuffle,
  shuffleQuestionOptions,
} from '../utils/questionDeckManager';

export const BOBAGO_SHIPPERS = {
  anhbao: {
    id: 'anhbao',
    name: 'Jayden',
    badge: 'BobaGo Rider (D1–D5)',
    greeting: 'Hey team! Jayden from BobaGo here—ready to pack before time runs out!',
    greetings: [
      { id: 'jayden-g1', text: 'Hey team! Jayden from BobaGo here—ready to pack before time runs out!' },
      { id: 'jayden-g2', text: 'BobaGo Express pickup! An online fan is waiting—let us brew this cup fresh!' },
      { id: 'jayden-g3', text: 'Ding-dong! Jayden rolled up on his mint scooter—ready for an online tea order?' },
      { id: 'jayden-g4', text: 'Rush delivery alert! Double-check the customer note so this BobaGo cup gets 5 stars!' },
      { id: 'jayden-g5', text: 'Hi baristas! I kept the thermal bag warm—seal and straw this order when ready!' },
      { id: 'jayden-g6', text: 'Another online BobaGo ping! Finish the quick English check and let us brew fast!' },
    ],
  },
  chiha: {
    id: 'chiha',
    name: 'Driver Ha',
    badge: 'BobaGo Express (D6+)',
    greeting: "Hi there! Driver Ha from BobaGo here! Let's pack this online order fast and neat!",
    greetings: [
      { id: 'ha-g1', text: "Hi there! Driver Ha from BobaGo here! Let's pack this online order fast and neat!" },
      { id: 'ha-g2', text: 'BobaGo Priority Express! Ready to craft and bag this custom online boba order?' },
      { id: 'ha-g3', text: 'Driver Ha checking in! Check the sugar and ice instructions carefully before pouring!' },
      { id: 'ha-g4', text: 'Express route queued! Answer the English prompt and pack it tight with a mint straw!' },
      { id: 'ha-g5', text: 'Hello MintMilk! Another online customer loves your shop—let us hit 5 stars!' },
      { id: 'ha-g6', text: 'Helmet on, thermal box ready! Pack this BobaGo drink with receipt for a quick handoff!' },
    ],
  },
};

const BOBAGO_NOTES = [
  {
    sugarLevel: '0%',
    forceIceLevel: 'less',
  },
  {
    sugarLevel: '50%',
    forceIceLevel: 'extra',
  },
  {
    sugarLevel: '0%',
    forceIceLevel: 'none',
  },
  {
    sugarLevel: '100%',
    forceIceLevel: 'normal',
  },
];

const BOBAGO_REVIEWS = [
  {
    id: 'rev-fast',
    goodText: 'Super fast BobaGo delivery and exact sugar note! 5 stars!',
    lateText: 'The drink was tasty, though delivery arrived a little late.',
    replies: [
      {
        text: 'Thank you so much for supporting MintMilk Boba Lab! We look forward to serving you again!',
        isPolite: true,
        repDelta: 4,
        coinsBonus: 10000,
        feedbackVi: 'Polite, professional replies ("Thank you so much... look forward to...") build strong café reputation!',
      },
      {
        text: 'Of course it is good, why only write one short sentence?',
        isPolite: false,
        repDelta: -5,
        coinsBonus: 0,
        feedbackVi: 'Complaining back at a customer lowers your café rating on BobaGo.',
      },
      {
        text: 'Okay whatever, just remember to tip the rider next time.',
        isPolite: false,
        repDelta: -4,
        coinsBonus: 0,
        feedbackVi: 'A dismissive reply ("Okay whatever") is unprofessional in customer service.',
      },
    ],
  },
  {
    id: 'rev-note',
    goodText: 'Loved that you followed my English note carefully! Super refreshing!',
    lateText: 'Slightly delayed by traffic, but the Poke seal kept it spill-free.',
    replies: [
      {
        text: "We're thrilled you enjoyed it! Thank you for noting your preferences—have a wonderful day!",
        isPolite: true,
        repDelta: 4,
        coinsBonus: 10000,
        feedbackVi: 'Awesome! A warm thank-you and wishing the customer a great day keeps your 5-star reputation.',
      },
      {
        text: 'Do not blame our café if traffic is slow!',
        isPolite: false,
        repDelta: -5,
        coinsBonus: 0,
        feedbackVi: 'Blaming customers harshly creates a bad impression on public reviews.',
      },
      {
        text: 'Next time come buy it in person instead of ordering online.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Telling online customers to visit in person drives away delivery orders.',
      },
    ],
  },
  {
    id: 'rev-seal',
    goodText: 'Love the cute Poke seal and sturdy paper bag—nothing spilled!',
    lateText: 'Took a few extra minutes, though the packaging stayed neat.',
    replies: [
      {
        text: 'Thank you for noticing our packaging care! We are thrilled everything arrived fresh and spill-free!',
        isPolite: true,
        repDelta: 4,
        coinsBonus: 10000,
        feedbackVi: 'Warm and appreciative! Thanking customers for noticing quality keeps loyalty high.',
      },
      {
        text: 'Of course it did not spill, anyone can seal a cup!',
        isPolite: false,
        repDelta: -4,
        coinsBonus: 0,
        feedbackVi: 'Sounding dismissive of a compliment misses a chance to connect politely.',
      },
      {
        text: 'Write a longer 5-star review next time so we get more clicks.',
        isPolite: false,
        repDelta: -5,
        coinsBonus: 0,
        feedbackVi: 'Demanding longer reviews feels pushy to online customers.',
      },
    ],
  },
  {
    id: 'rev-rider',
    goodText: 'The delivery rider was super polite and the pearls were still chewy!',
    lateText: 'The pearls were tasty even though traffic slowed the rider down.',
    replies: [
      {
        text: 'We are so happy you enjoyed the fresh pearls! We will pass your kind praise to our rider!',
        isPolite: true,
        repDelta: 4,
        coinsBonus: 10000,
        feedbackVi: 'Thoughtful response! Sharing positive feedback with your rider builds team spirit.',
      },
      {
        text: 'Why did you not give our rider extra tip money at the door?',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Asking customers about tips in a public review is unprofessional.',
      },
      {
        text: 'Okay, next order make sure you open the gate faster.',
        isPolite: false,
        repDelta: -4,
        coinsBonus: 0,
        feedbackVi: 'Critiquing a happy customer feels cold.',
      },
    ],
  },
  {
    id: 'rev-ice',
    goodText: 'Exact ice level and creamy milk tea balance—my study break savior!',
    lateText: 'Good flavor balance, though I waited a bit longer than 60s.',
    replies: [
      {
        text: 'Wishing you a productive study session! Thank you for choosing MintMilk Boba Lab!',
        isPolite: true,
        repDelta: 4,
        coinsBonus: 10000,
        feedbackVi: 'Personalized and uplifting! Mentioning their study break makes the reply memorable.',
      },
      {
        text: 'Stop ordering tea if you are supposed to be studying right now.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Teasing harshly in a public review can offend customers.',
      },
      {
        text: 'Cool, click five stars on all our other drinks too.',
        isPolite: false,
        repDelta: -4,
        coinsBonus: 0,
        feedbackVi: 'Pushy replies weaken sincere hospitality.',
      },
    ],
  },
  {
    id: 'rev-straw',
    goodText: 'Everything was packed neatly with the mint-striped straw and receipt!',
    lateText: 'Complete items inside the bag, just arrived a tad late.',
    replies: [
      {
        text: 'Thank you so much for your kind review! We look forward to crafting your next cup!',
        isPolite: true,
        repDelta: 4,
        coinsBonus: 10000,
        feedbackVi: 'Warm, clear, and polite ("Thank you so much... look forward to...") keeps 5-star trust.',
      },
      {
        text: 'Do not lose the receipt next time because we will not reprint it.',
        isPolite: false,
        repDelta: -5,
        coinsBonus: 0,
        feedbackVi: 'Unnecessary warnings sound unfriendly on a positive review.',
      },
      {
        text: 'You are lucky we remembered to include the straw today.',
        isPolite: false,
        repDelta: -5,
        coinsBonus: 0,
        feedbackVi: 'Sounding careless about packing hurts professionalism.',
      },
    ],
  },
  {
    id: 'rev-sweet',
    goodText: 'Spot-on sweetness level and super fragrant tea base! Will reorder!',
    lateText: 'Delicious sweetness, though delivery arrived right near the buzzer.',
    replies: [
      {
        text: 'We are delighted the flavor hit the spot! Thank you and see you again soon!',
        isPolite: true,
        repDelta: 4,
        coinsBonus: 10000,
        feedbackVi: 'Enthusiastic and appreciative! Encouraging repeat orders naturally builds sales.',
      },
      {
        text: 'Yes, we already know our recipe is the best in town.',
        isPolite: false,
        repDelta: -4,
        coinsBonus: 0,
        feedbackVi: 'Boasting instead of thanking the guest sounds arrogant.',
      },
      {
        text: 'Then do not forget to order twice tomorrow morning.',
        isPolite: false,
        repDelta: -4,
        coinsBonus: 0,
        feedbackVi: 'Pressuring customers feels uncomfortable.',
      },
    ],
  },
  {
    id: 'rev-study',
    goodText: 'Ordered for my English study group—everyone loved the mint aroma!',
    lateText: 'My friends liked the taste even with the minor delivery delay.',
    replies: [
      {
        text: 'Thanks for sharing MintMilk with your study group! Good luck with your English practice!',
        isPolite: true,
        repDelta: 4,
        coinsBonus: 10000,
        feedbackVi: 'Warm community vibe! Wishing their study group luck fits our café spirit.',
      },
      {
        text: 'Do not study in noisy groups, it wastes time.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Judging customers’ study habits is rude.',
      },
      {
        text: 'Why did your group only order one cup instead of five?',
        isPolite: false,
        repDelta: -5,
        coinsBonus: 0,
        feedbackVi: 'Complaining about order size lowers shop ratings.',
      },
    ],
  },
];

// 16 Late-Delivery Apology Prompts (3 equal-length options of 10–13 words each, shuffled per order)
export const LATE_APOLOGY_PROMPTS = [
  {
    id: 'apology_01',
    customerMessage: 'My milk tea arrived way past the estimated delivery time today!',
    replies: [
      {
        text: 'We sincerely apologize for the rush-hour delay and thank you for waiting.',
        isPolite: true,
        repDelta: 2,
        coinsBonus: 5000,
        feedbackVi: 'Polite and sincere! Acknowledging the delay and thanking the customer restores trust.',
      },
      {
        text: 'You should not order boba during lunch rush if you dislike waiting.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Blaming the customer for ordering during rush hour sounds rude and unprofessional.',
      },
      {
        text: 'Traffic was terrible outside so please stop complaining about a few minutes.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Telling a customer to stop complaining damages your café reputation.',
      },
    ],
  },
  {
    id: 'apology_02',
    customerMessage: 'I waited so long for Jayden to deliver my boba order!',
    replies: [
      {
        text: 'So sorry for keeping you waiting, here is a discount voucher next time.',
        isPolite: true,
        repDelta: 2,
        coinsBonus: 5000,
        feedbackVi: 'Great service recovery! Apologizing warmly and offering a voucher delights guests.',
      },
      {
        text: 'Wait patiently like everyone else because our kitchen was already super busy.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Commanding customers to wait patiently sounds dismissive.',
      },
      {
        text: 'Next time walk to the shop yourself instead of blaming our delivery rider.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Telling online buyers to walk in person drives away delivery customers.',
      },
    ],
  },
  {
    id: 'apology_03',
    customerMessage: 'The ice slightly melted because the delivery took longer than expected.',
    replies: [
      {
        text: 'We truly apologize for the delay and will include extra care next order.',
        isPolite: true,
        repDelta: 2,
        coinsBonus: 5000,
        feedbackVi: 'Warm and accountable! Promising extra care shows professionalism.',
      },
      {
        text: 'Ice always melts in hot weather so that is definitely not our fault.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Making defensive excuses instead of apologizing hurts customer satisfaction.',
      },
      {
        text: 'You chose normal ice yourself so please do not leave a bad review.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Blaming the customer’s ice choice sounds defensive and impolite.',
      },
    ],
  },
  {
    id: 'apology_04',
    customerMessage: 'My break is almost over and my tea just arrived late.',
    replies: [
      {
        text: 'Please accept our deepest apologies for the delay during your short break.',
        isPolite: true,
        repDelta: 2,
        coinsBonus: 5000,
        feedbackVi: 'Empathetic and respectful! Showing care for the customer’s schedule earns goodwill.',
      },
      {
        text: 'You should place your boba order much earlier before your break even begins.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Lecturing the customer on when to order feels harsh and unhelpful.',
      },
      {
        text: 'We cannot control every traffic light just to match your school break time.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Sarcastic excuses make late deliveries feel much worse.',
      },
    ],
  },
  {
    id: 'apology_05',
    customerMessage: 'Why did my BobaGo order take so long during peak hours?',
    replies: [
      {
        text: 'Sorry for the heavy traffic delay and thank you for your kind patience.',
        isPolite: true,
        repDelta: 2,
        coinsBonus: 5000,
        feedbackVi: 'Clear, gracious, and appreciative of the customer’s patience.',
      },
      {
        text: 'Peak hours are always crowded so you should already expect a late cup.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Telling guests to expect poor service lowers trust in your shop.',
      },
      {
        text: 'Our barista only has two hands so please stop asking about the time.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Snapping at a customer’s question hurts your café’s rating.',
      },
    ],
  },
  {
    id: 'apology_06',
    customerMessage: 'Jayden apologized at the door, but the order was still quite late.',
    replies: [
      {
        text: 'We apologize for the late delivery and have sent you a free coupon.',
        isPolite: true,
        repDelta: 2,
        coinsBonus: 5000,
        feedbackVi: 'Excellent recovery! Taking ownership and sending a coupon wins repeat orders.',
      },
      {
        text: 'Jayden already said sorry at your door so there is nothing else left.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Brushing off a customer’s feedback feels cold and uncaring.',
      },
      {
        text: 'At least your drink arrived safely without spilling so please be grateful today.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Telling a paying guest to be grateful is very impolite.',
      },
    ],
  },
  {
    id: 'apology_07',
    customerMessage: 'This delivery was slower than usual from MintMilk Boba Lab.',
    replies: [
      {
        text: 'We are very sorry for being slower today and promise faster service soon.',
        isPolite: true,
        repDelta: 2,
        coinsBonus: 5000,
        feedbackVi: 'Sincere and reassuring! Promising faster service keeps loyal customers coming back.',
      },
      {
        text: 'Other boba shops are even slower so you really cannot complain to us.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Comparing yourself to worse shops never excuses a late order.',
      },
      {
        text: 'Maybe your address is just too far away from our main boba counter.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Blaming the customer’s address sounds unprofessional.',
      },
    ],
  },
  {
    id: 'apology_08',
    customerMessage: 'I was hoping to enjoy my milk tea before my study group started.',
    replies: [
      {
        text: 'So sorry we missed your start time, please enjoy twenty percent off next.',
        isPolite: true,
        repDelta: 2,
        coinsBonus: 5000,
        feedbackVi: 'Thoughtful apology plus a discount shows genuine customer care.',
      },
      {
        text: 'Your study group can easily wait five minutes while you drink your tea.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Dismissing the customer’s schedule comes across as rude.',
      },
      {
        text: 'We never promised exact minute delivery so please read the app rules carefully.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Arguing over app rules instead of apologizing creates a negative review.',
      },
    ],
  },
  {
    id: 'apology_09',
    customerMessage: 'The countdown finished before my boba cup even reached my street!',
    replies: [
      {
        text: 'We sincerely apologize for missing the timer and appreciate your patience with us.',
        isPolite: true,
        repDelta: 2,
        coinsBonus: 5000,
        feedbackVi: 'Humble and polite! Owning the missed timer protects your reputation.',
      },
      {
        text: 'That countdown timer is only a rough guess so do not take seriously.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Minimizing the delivery promise makes the café seem unreliable.',
      },
      {
        text: 'You live on a very busy street so Jayden could not ride faster.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Blaming the customer’s street instead of apologizing is unhelpful.',
      },
    ],
  },
  {
    id: 'apology_10',
    customerMessage: 'My friends finished their drinks before my late delivery finally got here.',
    replies: [
      {
        text: 'We are truly sorry for the wait and added a free topping voucher.',
        isPolite: true,
        repDelta: 2,
        coinsBonus: 5000,
        feedbackVi: 'Sweet gesture! A sincere apology with a free topping voucher cheers customers up.',
      },
      {
        text: 'Your friends simply drank too quickly so that is hardly our café problem.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Joking at the customer’s expense feels disrespectful.',
      },
      {
        text: 'Next time tell your friends to order from another store instead of ours.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Telling customers to shop elsewhere loses loyal fans.',
      },
    ],
  },
  {
    id: 'apology_11',
    customerMessage: 'It started raining and my order arrived later than the promised time.',
    replies: [
      {
        text: 'Thank you so much for waiting patiently during the sudden rainstorm delay today.',
        isPolite: true,
        repDelta: 2,
        coinsBonus: 5000,
        feedbackVi: 'Warm gratitude! Thanking guests for patience during bad weather works wonders.',
      },
      {
        text: 'Do not order delivery in the rain if you expect instant service here.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Scolding customers for ordering in the rain sounds hostile.',
      },
      {
        text: 'We cannot stop the rain clouds so please lower your expectations next time.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Telling guests to lower their expectations hurts your brand.',
      },
    ],
  },
  {
    id: 'apology_12',
    customerMessage: 'I almost cancelled my BobaGo order because it took so many minutes.',
    replies: [
      {
        text: 'Thank you for not cancelling, we sincerely apologize and value your kind support.',
        isPolite: true,
        repDelta: 2,
        coinsBonus: 5000,
        feedbackVi: 'Appreciative and respectful! Thanking the guest for sticking with you builds loyalty.',
      },
      {
        text: 'You could have cancelled earlier if you did not want to wait longer.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Telling a guest they should have cancelled sounds cold and rude.',
      },
      {
        text: 'Cancelling would only waste fresh milk tea so please be more understanding next.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Guilt-tripping a customer over a late order is unprofessional.',
      },
    ],
  },
  {
    id: 'apology_13',
    customerMessage: 'The drink tastes lovely, though the delivery time was definitely behind schedule.',
    replies: [
      {
        text: 'We appreciate your kind words and sincerely apologize for the late delivery today.',
        isPolite: true,
        repDelta: 2,
        coinsBonus: 5000,
        feedbackVi: 'Balanced and gracious! Thanking them for the compliment while owning the delay.',
      },
      {
        text: 'If the drink already tastes lovely then being slightly late does not matter.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Brushing off punctuality makes customers feel unheard.',
      },
      {
        text: 'Good milk tea takes time so please stop worrying about the delivery clock.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Telling a customer to stop worrying about time sounds dismissive.',
      },
    ],
  },
  {
    id: 'apology_14',
    customerMessage: 'I had to wait outside my gate for quite a while for Jayden.',
    replies: [
      {
        text: 'So sorry you waited outside, we will reward your next order with discounts.',
        isPolite: true,
        repDelta: 2,
        coinsBonus: 5000,
        feedbackVi: 'Empathetic and generous! Offering a discount makes up for the inconvenience.',
      },
      {
        text: 'Nobody forced you to stand outside early before the rider even called you.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Blaming the customer for waiting outside sounds harsh.',
      },
      {
        text: 'Waiting a few minutes in fresh air is actually good for your health.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Making flippant jokes about a late order upsets customers.',
      },
    ],
  },
  {
    id: 'apology_15',
    customerMessage: 'This is the first time MintMilk delivered my boba order after time expired.',
    replies: [
      {
        text: 'We deeply apologize for letting you down and will improve our speed immediately.',
        isPolite: true,
        repDelta: 2,
        coinsBonus: 5000,
        feedbackVi: 'Accountable and proactive! Promising immediate improvement keeps loyal guests.',
      },
      {
        text: 'Since it is only the first time you really should not complain loudly.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Dismissing a loyal customer’s first complaint damages trust.',
      },
      {
        text: 'Everyone makes mistakes sometimes so please forgive us without leaving a low score.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Pressuring customers about their review score is inappropriate.',
      },
    ],
  },
  {
    id: 'apology_16',
    customerMessage: 'Hope next time my afternoon boba arrives right on time without any delay.',
    replies: [
      {
        text: 'We promise faster delivery next time and sincerely thank you for your patience.',
        isPolite: true,
        repDelta: 2,
        coinsBonus: 5000,
        feedbackVi: 'Polite, positive, and forward-looking! Leaves a warm final impression.',
      },
      {
        text: 'Afternoon traffic is never predictable so we cannot promise you anything at all.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Refusing to commit to better service sounds defeatist and cold.',
      },
      {
        text: 'Try ordering in the morning instead if afternoon traffic bothers you so much.',
        isPolite: false,
        repDelta: -6,
        coinsBonus: 0,
        feedbackVi: 'Telling the customer when they are allowed to order feels rude.',
      },
    ],
  },
];

export function pickShuffledApologyPrompt() {
  const { drawn } = drawFromDeck('bobago_apologies', LATE_APOLOGY_PROMPTS, 1, {
    shuffleOptions: true,
  });
  const chosen = drawn[0] || LATE_APOLOGY_PROMPTS[0];
  return {
    ...chosen,
    replies: fisherYatesShuffle(chosen.replies),
  };
}

export function pickShuffledReviewPrompt() {
  const { drawn } = drawFromDeck('bobago_reviews', BOBAGO_REVIEWS, 1, {
    shuffleOptions: true,
  });
  const chosen = drawn[0] || BOBAGO_REVIEWS[0];
  return {
    ...chosen,
    replies: fisherYatesShuffle(chosen.replies),
  };
}

export function pickShipperGreeting(shipperId = 'anhbao') {
  const shipper = BOBAGO_SHIPPERS[shipperId] || BOBAGO_SHIPPERS.anhbao;
  const list = shipper.greetings || [{ id: `${shipperId}-0`, text: shipper.greeting }];
  const { drawn } = drawFromDeck(`bobago_shipper_greetings_${shipperId}`, list, 1, {
    shuffleOptions: false,
  });
  return drawn[0]?.text || shipper.greeting;
}

export function generateBobaGoOrder(
  dayNumber = 1,
  unlockedTeas = STARTER_TEA_IDS,
  unlockedToppings = STARTER_TOPPING_IDS,
  drawnQuestion = null
) {
  const customerNames = ['Linh (Online)', 'Minh (Online)', 'Jenny (Online)', 'Khoa (Online)'];
  const customerLabel = customerNames[Math.floor(Math.random() * customerNames.length)];
  const noteObj = BOBAGO_NOTES[Math.floor(Math.random() * BOBAGO_NOTES.length)];
  const recipe = generateRecipeForCustomer('01', dayNumber, unlockedTeas, unlockedToppings);
  if (noteObj.forceIceLevel) {
    recipe.iceLevel = noteObj.forceIceLevel;
  }
  recipe.sugarLevel = noteObj.sugarLevel;
  recipe.spokenOrderEn = formatSpokenOrderSentence(recipe, true);

  // Shipper rule: Jayden from Day 1..5, Driver Ha from Day 6+ (Unit 6)
  const shipperId = dayNumber >= 6 ? 'chiha' : 'anhbao';
  const review = pickShuffledReviewPrompt();
  const lateApology = pickShuffledApologyPrompt();
  const shipperGreeting = pickShipperGreeting(shipperId);
  const shuffledQ = drawnQuestion ? shuffleQuestionOptions(drawnQuestion) : null;

  return {
    orderId: `bobago-${Date.now()}`,
    status: 'pending',
    isBobaGo: true,
    orderType: 'delivery',
    isTakeaway: true,
    day: dayNumber,
    customerId: '01',
    onlineCustomerName: customerLabel,
    shipperId,
    shipperGreeting,
    countdownSeconds: 65,
    graceSeconds: 15,
    noteEn: recipe.spokenOrderEn,
    question: shuffledQ,
    recipe,
    review,
    lateApology,
  };
}
