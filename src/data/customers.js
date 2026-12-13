/**
 * Canonical Customer Profiles mapped 1:1 by exact extracted integer ID from filenames in `public/customers/`.
 * Never uses array index to assign customer names — always binds via `CUSTOMER_DIRECTORY[numericId]`.
 */
import {
  CUSTOMER_SPRITES,
  extractNumericCustomerId,
  getCustomerSpriteById,
} from '../utils/customerSprites';

export const CUSTOMER_DIRECTORY = {
  1: 'Minh Anh',
  2: 'Hoàng Nam',
  3: 'Thanh Trúc',
  4: 'Bác sĩ Minh',
  5: 'Cô Lan',
  6: 'Đầu bếp Tuấn',
  7: 'Bé Bông',
  8: 'Bảo Ngọc',
  9: 'Chú Hùng',
  10: 'Bà Ngoại Tư',
  11: 'Shipper Tí',
  12: 'Thùy Linh',
  13: 'Cu Tèo',
  14: 'Khánh Vy',
  15: 'Chú Bảy',
  16: 'Cô Hai',
  17: 'Ông Ngoại Năm',
  18: 'Anh Khoa',
  19: 'Chị Mai',
  20: 'Bé Bin',
};

export function getCustomerDisplayName(numericId) {
  const num = extractNumericCustomerId(numericId);
  if (num !== null && CUSTOMER_DIRECTORY[num]) {
    return CUSTOMER_DIRECTORY[num];
  }
  if (num !== null) {
    return `Vị Khách #${num}`;
  }
  return 'Vị Khách';
}

function createCustomerProfile({
  id,
  name,
  gender,
  ageGroup,
  title,
  badge,
  coinMultiplier = 1,
  greetings,
  reactions,
  favoriteTeas = ['mint', 'pink'],
}) {
  const numericId = extractNumericCustomerId(id);
  const sprite = getCustomerSpriteById(numericId ?? id);
  const resolvedName = numericId !== null ? getCustomerDisplayName(numericId) : name;
  const standUrl = sprite.standUrl;
  const sitUrl = sprite.sitUrl;
  return {
    id,
    numericId,
    code: id,
    name: resolvedName,
    gender,
    ageGroup,
    title,
    badge,
    coinMultiplier,
    standUrl,
    sitUrl,
    orderImg: standUrl,
    standImg: standUrl,
    sitImg: sitUrl,
    avatar: standUrl,
    greetings,
    reactions,
    favoriteTeas,
  };
}

const BASE_CUSTOMER_PROFILES = [
  // 01: Female high school student, curly brown hair + pink flower clip + pink pinafore + white crossbody bag
  createCustomerProfile({
    id: '01',
    name: 'Minh Anh',
    gender: 'female',
    ageGroup: 'student',
    title: 'High School Student',
    badge: 'Grade 10',
    greetings: [
      'Hi there! Could I get a refreshing boba before English club starts?',
      'Good morning! Pink and sweet vibes make studying so much nicer!',
    ],
    reactions: {
      3: 'Yay!! This tastes heavenly—thank you so much!',
      2: 'Really tasty! Just the pick-me-up I needed today.',
      1: "Hmm, it's okay, a bit off, but thanks anyway!",
      0: "Oh no, that's not what I ordered! Sorry, I have to go.",
    },
    favoriteTeas: ['pink', 'mint', 'jasmine'],
  }),

  // 02: Male student, curly short brown hair + white/green sports uniform + backpack, thumbs up
  createCustomerProfile({
    id: '02',
    name: 'Gia Huy',
    gender: 'male',
    ageGroup: 'student',
    title: 'Varsity Runner',
    badge: 'Athlete',
    greetings: [
      'Hey buddy! Just wrapped up track practice—need boba fuel fast!',
      'Yo! Load up a cool cup for me after gym class, please!',
    ],
    reactions: {
      3: 'Boom! Best post-workout milk tea in town!',
      2: 'Awesome! Hits the spot right away.',
      1: 'Drinkable, though I think you skipped one detail!',
      0: 'Whoa, no way! This cup is totally off. Catch you later!',
    },
    favoriteTeas: ['mango', 'mint', 'brownsugar'],
  }),

  // 03: Female student, round glasses + white uniform shirt/tie + grey pleated skirt + holding yellow books
  createCustomerProfile({
    id: '03',
    name: 'Khanh Linh',
    gender: 'female',
    ageGroup: 'student',
    title: 'Honor Student',
    badge: 'Class Monitor',
    greetings: [
      'Hello! I brought my vocabulary notebooks—could I order a neat cup to study?',
      'Hi! Nothing helps me focus on mock tests better than fresh tea!',
    ],
    reactions: {
      3: '10 out of 10! So clean, balanced, and refreshing!',
      2: 'Lovely flavor! Thank you for making it so carefully.',
      1: 'Pretty good, though the sweetness level feels a bit off.',
      0: 'Oh dear, the recipe is wrong. Maybe next time!',
    },
    favoriteTeas: ['matcha', 'mint', 'taro'],
  }),

  // 04: Male student, round glasses + white uniform shirt/tie + grey trousers + navy backpack
  createCustomerProfile({
    id: '04',
    name: 'Minh Khoi',
    gender: 'male',
    ageGroup: 'student',
    title: 'Science Club Lead',
    badge: 'Grade 11',
    greetings: [
      'Greetings! Precise ratios make both chemistry and boba taste amazing.',
      'Hi! Let me order something balanced after science lab!',
    ],
    reactions: {
      3: 'Exact proportions! That fill line and seal are spot on!',
      2: 'Nice work! Clean taste and solid texture.',
      1: 'Close enough, though one measurement drifted slightly.',
      0: 'Experiment failed! I cannot drink this mixture.',
    },
    favoriteTeas: ['mint', 'hojicha', 'matcha'],
  }),

  // 05: Young woman in pastel mint lotus Ao Dai and Vietnamese conical hat (Non La)
  createCustomerProfile({
    id: '05',
    name: 'Bao Chau',
    gender: 'female',
    ageGroup: 'youth',
    title: 'Culture Guide',
    badge: 'Ao Dai Guest',
    greetings: [
      'Xin chao! Your mint café tiles match my ao dai today!',
      'Hello! Could you craft a gentle floral tea to cool down after my tour?',
    ],
    reactions: {
      3: 'Wonderful aroma! Gentle, fragrant, and beautifully balanced!',
      2: 'Such a soothing cup—thank you kindly!',
      1: 'A little uneven in flavor, yet still appreciated.',
      0: "I'm sorry, this cup isn't quite right for me today.",
    },
    favoriteTeas: ['jasmine', 'mint', 'rosetea'],
  }),

  // 06: Teenage boy in dark brown tee + light-blue jeans + navy backpack, thumbs up
  createCustomerProfile({
    id: '06',
    name: 'Duc Anh',
    gender: 'male',
    ageGroup: 'student',
    title: 'Guitar Club Member',
    badge: 'Chill Regular',
    greetings: [
      'Hey! Heading to band rehearsal—can you hook me up with a sweet cup?',
      'What’s up! Need something tasty before after-school practice!',
    ],
    reactions: {
      3: 'Epic cup!! Smooth tea and chewy toppings—top tier!',
      2: 'Solid drink! Thanks a bunch!',
      1: 'Not bad, just missing a bit of that kick.',
      0: 'Ouch, totally wrong cup! Gotta bounce.',
    },
    favoriteTeas: ['caramel', 'brownsugar', 'mango'],
  }),

  // 07: Young woman with high ponytail, sunglasses on head, white button shirt, wide jeans, peace sign
  createCustomerProfile({
    id: '07',
    name: 'Thao Vy',
    gender: 'female',
    ageGroup: 'youth',
    title: 'Lifestyle Creator',
    badge: 'Trendsetter',
    greetings: [
      'Heyy! This counter is super aesthetic—let me get something photo-ready!',
      'Hi! I love trendy flavors and colorful toppings today!',
    ],
    reactions: {
      3: 'Obsessed!! Aesthetic layers and amazing taste!',
      2: 'Super cute and delicious! Worth a five-star tag!',
      1: 'Pretty decent, though the mix could pop a bit more.',
      0: 'Uh oh, I cannot post this spilled mix! Bye!',
    },
    favoriteTeas: ['strawmatcha', 'taro', 'pink'],
  }),

  // 08: Male delivery courier wearing green delivery helmet & green jacket, thumbs up
  createCustomerProfile({
    id: '08',
    name: 'Mr. Bao',
    gender: 'male',
    ageGroup: 'adult',
    title: 'Express Courier',
    badge: 'Rider Pro',
    greetings: [
      'Hello! Off-shift break right now—finally getting a cup for myself!',
      'Hi team! Delivered all morning, now it is my turn for a cold tea!',
    ],
    reactions: {
      3: 'Turbo-charged flavor! Best break drink on my route!',
      2: 'Refreshing and fast! Thank you!',
      1: 'Okay for a quick sip, though a bit off recipe.',
      0: 'Ah, wrong cup! Have to get back on the road.',
    },
    favoriteTeas: ['mango', 'mint', 'brownsugar'],
  }),

  // 09: Elderly grandma with curly silver hair, round glasses, purple floral blouse, woven basket
  createCustomerProfile({
    id: '09',
    name: 'Grandma Cuc',
    gender: 'female',
    ageGroup: 'senior',
    title: 'Kind Neighbor',
    badge: 'Neighborhood',
    greetings: [
      'Good morning, dear! Just finished market shopping—may I try a mild tea?',
      'Hello, sweetie! Surprise grandma with a gentle, cozy cup today.',
    ],
    reactions: {
      3: 'Oh my, how lovely and comforting! You are such a skilled barista!',
      2: 'Very nice and soothing, thank you, dear!',
      1: 'A tiny bit strong for me, but very sweet of you.',
      0: 'Oh dear, this is too mixed up for grandma today.',
    },
    favoriteTeas: ['jasmine', 'caramel', 'taro'],
  }),

  // 10: Little girl with twin pigtails + yellow flower hairpins + yellow floral dress + yellow shoes
  createCustomerProfile({
    id: '10',
    name: 'Ha My',
    gender: 'female',
    ageGroup: 'kid',
    title: 'Sunshine Guest',
    badge: 'Little Star',
    greetings: [
      'Hiii!! Can I have a super yummy cup with chewy pearls, please?',
      'Yay! Boba time! Make it super cute and sweet for me!',
    ],
    reactions: {
      3: 'YAY!! So yummy!! Look at the cute Poke cat lid!',
      2: 'Hehe, delicious! Thank you!!',
      1: 'Hmm, tastes a little funny, but okay!',
      0: 'Waaah, that is not my drink!',
    },
    favoriteTeas: ['pink', 'mango', 'taro'],
  }),

  // 11: Middle-aged man with mustache, white MintMilk shirt, grey trousers, thumbs up
  createCustomerProfile({
    id: '11',
    name: 'Mr. Hung',
    gender: 'male',
    ageGroup: 'adult',
    title: 'English Mentor',
    badge: 'Teacher',
    greetings: [
      "Hello, young barista! Let's test both your English and your pouring precision.",
      'Good day! Surprise me with a neatly measured cup, please.',
    ],
    reactions: {
      3: 'Magnificent! Both your English grammar and boba craft earn an A+!',
      2: 'Well done! A solid, well-balanced cup of tea.',
      1: 'Not bad, though check the measurements closely next time.',
      0: "Dear me, this drink isn't right. Let's review and try again tomorrow.",
    },
    favoriteTeas: ['caramel', 'matcha', 'hojicha'],
  }),

  // 12: Stylish adult woman with sunglasses on wavy hair, black shirt, cream wide trousers, black handbag
  createCustomerProfile({
    id: '12',
    name: 'Ms. Lan',
    gender: 'female',
    ageGroup: 'adult',
    title: 'VIP Food Critic',
    badge: '2x COINS',
    coinMultiplier: 2,
    greetings: [
      'Good afternoon! I am Ms. Lan, culinary critic. Impress me for double Mint Coins!',
      'Hello! Every detail counts today—accuracy, balance, and a spotless seal!',
    ],
    reactions: {
      3: 'FIVE-STAR PERFECTION! Double rewards and my highest compliment!',
      2: 'Quite refined and pleasant! Your café earns double coins today.',
      1: 'Passable, though a critic expects sharper precision.',
      0: 'Unacceptable! I must leave without paying this time.',
    },
    favoriteTeas: ['rosetea', 'oolongpeach', 'matcha'],
  }),

  // 13: Young man in brown traditional Ao Dai + conical hat + brown sandals, crossed arms
  createCustomerProfile({
    id: '13',
    name: 'Tuan Kiet',
    gender: 'male',
    ageGroup: 'youth',
    title: 'History Enthusiast',
    badge: 'Heritage',
    greetings: [
      'Greetings! Walking around Old Town—could you brew an aromatic tea for me?',
      'Hello! Traditional flavors mixed with modern boba sound fantastic!',
    ],
    reactions: {
      3: 'Superb craftsmanship! Rich aroma and spotless presentation!',
      2: 'Very enjoyable! Great hospitality here.',
      1: 'Acceptable, though the tea balance dipped slightly.',
      0: 'Unfortunately, this flavor is ruined. Farewell!',
    },
    favoriteTeas: ['hojicha', 'oolongpeach', 'jasmine'],
  }),

  // 14: Adult businesswoman in cream blazer over black dress with black handbag
  createCustomerProfile({
    id: '14',
    name: 'Ms. Huong',
    gender: 'female',
    ageGroup: 'adult',
    title: 'Marketing Manager',
    badge: 'Office Pro',
    greetings: [
      'Hi there! Quick coffee-alternative stop before my afternoon client call!',
      'Good afternoon! Could I order a smooth, classy milk tea to go?',
    ],
    reactions: {
      3: 'Pitch-perfect! Smooth, energizing, and packaged cleanly!',
      2: 'Lovely cup! Keeps me powered through meetings.',
      1: 'Just okay—not quite what my order specified.',
      0: 'Oh no, I have a meeting in five minutes and cannot take this!',
    },
    favoriteTeas: ['caramel', 'oolongpeach', 'mint'],
  }),

  // 15: Little boy in bright yellow tee with green dinosaur + blue shorts + blue sneakers
  createCustomerProfile({
    id: '15',
    name: 'Quoc Bao',
    gender: 'male',
    ageGroup: 'kid',
    title: 'Dino Explorer',
    badge: 'Junior',
    greetings: [
      'Roar!! Can a dinosaur fan get a super cool boba cup today?',
      'Hi!! I want yummy pearls and sweet milk tea, please!',
    ],
    reactions: {
      3: 'ROAR!! Best boba ever!! Look at all those pearls!',
      2: 'Yum!! Thanks so much!',
      1: 'Whoa, this tastes a bit weird, hehe.',
      0: 'Aww man, that is not what I asked for!',
    },
    favoriteTeas: ['brownsugar', 'mango', 'caramel'],
  }),

  // 16: Young male lecturer with black glasses, light-blue shirt, grey trousers, holding MintMilk cup
  createCustomerProfile({
    id: '16',
    name: 'Mr. Nam',
    gender: 'male',
    ageGroup: 'adult',
    title: 'Campus Lecturer',
    badge: 'Tutor',
    greetings: [
      'Good afternoon! Reviewing essays next door—a fresh cup of tea would be great.',
      'Hello! Let’s see your signature MintMilk craft in action today.',
    ],
    reactions: {
      3: 'Exemplary pour! Clean sweetness and crisp finish!',
      2: 'Well crafted! Thank you very much.',
      1: 'Fair enough, though slightly off my note.',
      0: 'Ah, I see a mistake here—I will skip this round.',
    },
    favoriteTeas: ['mint', 'butterflypea', 'matcha'],
  }),

  // 17: Girl student wearing pink helmet, pink-and-white jacket, light-blue jeans, holding boba
  createCustomerProfile({
    id: '17',
    name: 'Ngoc Han',
    gender: 'female',
    ageGroup: 'student',
    title: 'Scooter Student',
    badge: 'Pink Helmet',
    greetings: [
      'Hi!! Just parked my bike outside—craving a delicious boba cup right now!',
      'Hello! Matcha or sweet milk tea would brighten up my ride home!',
    ],
    reactions: {
      3: 'So good!! Worth riding all the way across town for!',
      2: 'Yummy and refreshing! Thanks a ton!',
      1: 'Hmm, tastes a bit different from what I ordered.',
      0: 'Aw, this cup spilled its flavor! Gotta head home.',
    },
    favoriteTeas: ['pink', 'mint', 'strawmatcha'],
  }),

  // 18: Vietnamese youth regular visiting MintMilk Boba Lab
  createCustomerProfile({
    id: '18',
    name: 'Hoang Nam',
    gender: 'male',
    ageGroup: 'student',
    title: 'Music Club Member',
    badge: 'Acoustic',
    greetings: [
      'Hey there! Just finished guitar practice—could I get a cool boba cup?',
      'Hi! A sweet milk tea always helps me unwind after rehearsal!',
    ],
    reactions: {
      3: 'Spot on!! Smooth, sweet, and totally refreshing!',
      2: 'Nice cup! Really hit the spot today.',
      1: 'Not bad, though one topping felt a bit different.',
      0: 'Oops, wrong order! Catch you next time.',
    },
    favoriteTeas: ['brownsugar', 'caramel', 'mint'],
  }),

  // 19: Female clinic nurse in white lab coat over light-blue scrubs with stethoscope & clipboard
  createCustomerProfile({
    id: '19',
    name: 'Nurse Mai',
    gender: 'female',
    ageGroup: 'adult',
    title: 'Clinic Nurse',
    badge: 'Healthcare',
    greetings: [
      'Hello! Just finished a busy clinic shift—looking forward to a clean, tasty tea.',
      'Hi there! Hygiene and exact sweetness really matter to me today!',
    ],
    reactions: {
      3: 'Clean, hygienic, and delicious! Pure comfort in a cup!',
      2: 'Very refreshing after clinic hours—thank you!',
      1: 'Okay, though check the sugar ratio carefully next time.',
      0: 'Sorry, I must decline this cup today.',
    },
    favoriteTeas: ['jasmine', 'mint', 'butterflypea'],
  }),

  // 20: Elderly grandpa with curly silver hair, black glasses, beige cardigan, holding a blue book
  createCustomerProfile({
    id: '20',
    name: 'Mr. Minh',
    gender: 'male',
    ageGroup: 'senior',
    title: 'Retired Professor',
    badge: 'Bookworm',
    greetings: [
      'Good day! Looking for a quiet corner to read my novel with a warm tea.',
      'Hello, young friend! Could you prepare a refined cup for reading time?',
    ],
    reactions: {
      3: 'Delightful! A truly peaceful cup to accompany my book!',
      2: 'Quite pleasant—much obliged!',
      1: 'Slightly off balance, though still drinkable.',
      0: 'Oh dear, this will not pair with reading at all.',
    },
    favoriteTeas: ['hojicha', 'jasmine', 'caramel'],
  }),
];

const BASE_PROFILE_BY_NUMERIC_ID = new Map(
  BASE_CUSTOMER_PROFILES.filter((p) => p.numericId !== null).map((p) => [p.numericId, p])
);

// Auto-include any newly dropped customer files (e.g. #21, #22...) with fallback name "Vị Khách #21"
const EXTRA_DISCOVERED_PROFILES = CUSTOMER_SPRITES.filter(
  (sprite) => sprite.numericId !== null && !BASE_PROFILE_BY_NUMERIC_ID.has(sprite.numericId)
).map((sprite) =>
  createCustomerProfile({
    id: sprite.code,
    name: getCustomerDisplayName(sprite.numericId),
    gender: 'neutral',
    ageGroup: 'guest',
    title: 'Café Guest',
    badge: `Guest #${sprite.numericId}`,
    greetings: [
      'Hello! Could I order a fresh cup of boba milk tea today?',
      'Hi there! Everything smells so sweet and cozy in here!',
    ],
    reactions: {
      3: 'Delicious!! Best milk tea in town—thank you!',
      2: 'Really tasty and refreshing—thanks!',
      1: 'Pretty good, though slightly different from my order.',
      0: 'Oh no, that is not quite what I ordered!',
    },
    favoriteTeas: ['mint', 'pink', 'caramel'],
  })
);

export const CUSTOMER_PROFILES = [
  ...BASE_CUSTOMER_PROFILES,
  ...EXTRA_DISCOVERED_PROFILES,
];

export const CUSTOMERS = Object.fromEntries(
  CUSTOMER_PROFILES.map((profile) => [profile.id, profile])
);

export const REGULAR_CUSTOMER_IDS = CUSTOMER_PROFILES.filter(
  (p) => (p.coinMultiplier || 1) === 1
).map((p) => p.id);

export const VIP_CUSTOMER_IDS = CUSTOMER_PROFILES.filter(
  (p) => (p.coinMultiplier || 1) > 1
).map((p) => p.id);

// Fixed Shop & Supply NPC Profiles
export const MS_KHANH_NPC = {
  id: 'mskhanh',
  name: 'Ms. Khanh',
  role: 'Ingredient Supplier',
  title: 'Ingredient Supplier',
  badge: 'Fresh Farm Supply',
  avatar: '/characters/ms_khanh.png',
  orderImg: '/characters/ms_khanh.png',
  greetings: [
    "Welcome back! Fresh ingredients from Ms. Khanh's farm are ready for your shop today.",
    'Good morning! Hand-picked tea leaves and chewy toppings just arrived for MintMilk!',
    'Great progress! Fresh new tea bases and toppings are ready to brighten your menu!',
  ],
};

export const NPCS = {
  mskhanh: MS_KHANH_NPC,
};
