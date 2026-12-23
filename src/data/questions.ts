import type { QuizQuestion } from '../types/quiz';

/**
 * Mark & Grace's 50th Golden Anniversary Trivia configuration
 */
export const EVENT_CONFIG = {
  coupleNames: 'Mark & Grace',
  milestoneTitle: '50th Golden Anniversary',
  yearsSpan: '1977 – 2027',
  subtitle: 'How well do you know fifty years of love, adventure & family memories?',
  /**
   * Drop your landing page photo into the `public/` folder as `anniversary-photo.jpg`
   * (or change this filename to match your image).
   */
  heroImagePath: './anniversary-photo.jpg',
  defaultQuestionDurationSec: 20,
};

const R1 = 'Round 1: The Early Days';
const R2 = 'Round 2: The Wedding & Honeymoon';
const R3 = 'Round 3: Life Together & Milestones';
const R4 = 'Round 4: After 50 Years, Who Is More Likely To...';

/**
 * 35 questions across 4 rounds celebrating Mark & Grace.
 *
 * Each question supports:
 * - id: unique string
 * - round: round label displayed on TV & phones
 * - prompt: question text
 * - options: 4 multiple-choice answers [A, B, C, D]
 * - correctIndex: 0 for A, 1 for B, 2 for C, 3 for D
 * - durationSec (optional): override the default 20-second countdown
 * - funFact (optional): story/memory shown on the TV during Answer Reveal
 */
export const QUIZ_QUESTIONS: QuizQuestion[] = [
  /* ===================== ROUND 1: THE EARLY DAYS ===================== */
  {
    id: 'r1-q1',
    round: R1,
    prompt: 'Where did Mark & Grace go on their very first date?',
    options: [
      'A drive-in movie theater in College Station',
      "Wyatt's Cafeteria in Bryan, Texas",
      'A lakeside picnic at Lake Bryan',
      'A cozy Italian restaurant in Austin',
    ],
    correctIndex: 1,
  },
  {
    id: 'r1-q2',
    round: R1,
    prompt: 'Who said "I love you" first?',
    options: [
      'Mark — right after their third date',
      'Grace — during a late-night study break',
      'Neither of them can remember!',
      'They both blurted it out at the exact same moment',
    ],
    correctIndex: 2,
  },
  {
    id: 'r1-q3',
    round: R1,
    prompt: "What was the biggest pop culture trend the year they met ('75)?",
    options: [
      'Bell bottoms, Earth Shoes & Monty Python',
      'Neon leg warmers, Walkmans & Pac-Man',
      'Tie-dye shirts, lava lamps & Woodstock',
      'Flannel shirts, Tamagotchis & grunge rock',
    ],
    correctIndex: 0,
  },
  {
    id: 'r1-q4',
    round: R1,
    prompt: "What was the #1 song the year they met ('75)?",
    options: [
      '"Bohemian Rhapsody"',
      '"Dancing Queen"',
      '"Hotel California"',
      '"Love Will Keep Us Together"',
    ],
    correctIndex: 3,
  },
  {
    id: 'r1-q5',
    round: R1,
    prompt: 'What was the first gift they ever gave each other?',
    options: [
      'Matching gold watches',
      'Their Round Rock house',
      'A weekend getaway to San Antonio',
      'A stack of vintage vinyl records',
    ],
    correctIndex: 1,
    funFact:
      'Grace won Green Stamps in Austin in 1978 from a grocery store contest — which got them their very first washer and dryer!',
  },
  {
    id: 'r1-q6',
    round: R1,
    prompt: 'Which one made the first move?',
    options: [
      'Grace — she dropped her books right in front of Mark in the hallway',
      'Mark — he asked Grace to dance at a campus mixer',
      'Mark — on the 3rd floor of the Texas A&M library, offering Grace chocolate!',
      'Grace — she invited Mark over for a home-cooked meal',
    ],
    correctIndex: 2,
  },

  /* ================= ROUND 2: THE WEDDING & HONEYMOON ================= */
  {
    id: 'r2-q1',
    round: R2,
    prompt: 'What song did they dance to for their first dance?',
    options: [
      '"Unchained Melody"',
      '"At Last"',
      '"Your Song"',
      "They don't remember!",
    ],
    correctIndex: 3,
  },
  {
    id: 'r2-q2',
    round: R2,
    prompt: 'Where did they go on their honeymoon?',
    options: [
      'New Orleans',
      'Galveston Island',
      'Niagara Falls',
      'San Antonio River Walk',
    ],
    correctIndex: 0,
  },
  {
    id: 'r2-q3',
    round: R2,
    prompt: 'What was one unexpected thing or funny mishap on their wedding day?',
    options: [
      'Mark accidentally locked the keys in the getaway car',
      'The wedding song started off key',
      'A sudden Texas thunderstorm knocked out the lights',
      'The wedding cake nearly slid off the table',
    ],
    correctIndex: 1,
  },
  {
    id: 'r2-q4',
    round: R2,
    prompt: 'Who cried more during the wedding ceremony?',
    options: [
      'Mark — before Grace even reached the aisle',
      'Grace — the moment the vows began',
      'Nobody!',
      'Both of them equally',
    ],
    correctIndex: 2,
  },
  {
    id: 'r2-q5',
    round: R2,
    prompt: 'What flavor was their wedding cake?',
    options: [
      'Almond',
      'Classic Vanilla Bean',
      'Red Velvet',
      'Lemon Raspberry',
    ],
    correctIndex: 0,
  },

  /* ================ ROUND 3: LIFE TOGETHER & MILESTONES ================ */
  {
    id: 'r3-q1',
    round: R3,
    prompt: 'What was the make, model, and color of their very first car together?',
    options: [
      'Yellow Volkswagen Beetle',
      'Red Ford Mustang',
      'Green Chevrolet Nova',
      'Blue Mazda RX-2',
    ],
    correctIndex: 3,
    funFact: 'Mark taught Grace how to drive a 4-speed stick shift in that Mazda!',
  },
  {
    id: 'r3-q2',
    round: R3,
    prompt: 'What street did they live on in their first home or apartment?',
    options: [
      'University Drive, College Station (Apt 2B)',
      '1st Street, College Station (Apt D)',
      'Main Street, Bryan (Apt 4)',
      'Oak Ridge Lane, Round Rock',
    ],
    correctIndex: 1,
    funFact:
      "Mark's bike — which he had owned since he was 12 — was stolen one day right at the bottom of the stairs there.",
  },
  {
    id: 'r3-q3',
    round: R3,
    prompt: 'What is the most memorable vacation they have taken together?',
    options: [
      'A cruise through the Panama Canal',
      'A road trip through the Canadian Rockies',
      'A trip to Cajamarca, Peru',
      'A beach getaway in Costa Rica',
    ],
    correctIndex: 2,
  },
  {
    id: 'r3-q4',
    round: R3,
    prompt: 'Which hobbies or activities do they love doing together most?',
    options: [
      'Gardening & camping',
      'Ballroom dancing & bowling',
      'Sailing & deep-sea fishing',
      'Golfing & antiquing',
    ],
    correctIndex: 0,
  },
  {
    id: 'r3-q5',
    round: R3,
    prompt: "What is the most adventurous thing they've ever done as a pair?",
    options: [
      'Hiking the Appalachian Trail in one summer',
      'Sailing across the Caribbean on a catamaran',
      'Moving to Alaska to build a log cabin',
      'Pioneering to South America with a 3-year-old and a 1-month-old',
    ],
    correctIndex: 3,
  },
  {
    id: 'r3-q6',
    round: R3,
    prompt: 'What were their most exotic pets?',
    options: [
      'A toucan in Brazil & a tortoise in Colombia',
      'A capuchin monkey in Peru & a big parrot in Venezuela',
      'A pygmy goat & a pair of peacocks',
      'A kinkajou & a tree frog in Mexico',
    ],
    correctIndex: 1,
  },
  {
    id: 'r3-q7',
    round: R3,
    prompt: 'What is their most memorable pet activity?',
    options: [
      'Their parrot mimicking the doorbell for hours',
      'Their dog sneaking onto the Thanksgiving table',
      'Their cocker spaniel chasing iguanas',
      "Their monkey hiding Mark's car keys in a tree",
    ],
    correctIndex: 2,
  },
  {
    id: 'r3-q8',
    round: R3,
    prompt: 'How many different homes have they lived in over the last 50 years?',
    options: ['12 homes', '5 homes', '8 homes', '17 homes'],
    correctIndex: 0,
    funFact: 'Those 12 homes were spread across 9 different cities!',
  },
  {
    id: 'r3-q9',
    round: R3,
    prompt: 'What was their favorite Friday night date-night activity in the early years?',
    options: [
      'Two-stepping at a local dance hall',
      'Bowling night with college friends',
      'Late-night diner milkshakes & board games',
      'Movies their parents made them go to',
    ],
    correctIndex: 3,
  },
  {
    id: 'r3-q10',
    round: R3,
    prompt: 'Which family tradition did they start that is still going strong today?',
    options: [
      'Annual Fourth of July chili cook-off',
      'Thanksgiving Day with family and friends',
      'Sunday afternoon family talent shows',
      'Matching pajamas every Christmas Eve',
    ],
    correctIndex: 1,
    funFact: "A newer tradition they started and love is New Year's Eve camping with family!",
  },
  {
    id: 'r3-q11',
    round: R3,
    prompt: 'Did they ever experience a natural disaster together?',
    options: [
      'Yes — a hurricane on the Texas coast',
      'Yes — a massive blizzard in Colorado',
      'Yes — an earthquake in Peru',
      "No — they've managed to dodge them all!",
    ],
    correctIndex: 2,
  },
  {
    id: 'r3-q12',
    round: R3,
    prompt: 'Did they ever experience a terrorist attack?',
    options: [
      'Yes — at a train stop in Tel Aviv when the Iron Dome took out a missile',
      'Yes — an airport evacuation in Europe',
      'Yes — a citywide blackout while traveling',
      'No — thankfully never!',
    ],
    correctIndex: 0,
  },
  {
    id: 'r3-q13',
    round: R3,
    prompt: 'What was the most memorable thing about pioneering in South America?',
    options: [
      'Learning to cook local dishes from scratch',
      'Navigating mountain roads in an old bus',
      'Picking up three new languages',
      'Meeting incredible people',
    ],
    correctIndex: 3,
    funFact: 'They formed and were members of the first Assemblies in Ciudad Ojeda, Venezuela and Talara, Peru.  (Also, first LSA of Round Rock)',
  },
  {
    id: 'r3-q14',
    round: R3,
    prompt: 'How long did it take to return to normalcy after moving back to the United States?',
    options: ['2 weeks', '2 years', '6 months', '5 years'],
    correctIndex: 1,
    funFact: 'The biggest adjustment was the "culture shock" after being gone for 8 years.',
  },
  {
    id: 'r3-q15',
    round: R3,
    prompt: 'What memory really stood out when returning to the U.S.?',
    options: [
      'Getting lost on a 6-lane Texas highway',
      'Being amazed by a giant American grocery store',
      'Matthew screaming "McDonald\'s!" when he saw the Golden Arches',
      'Immediately stopping for Tex-Mex tacos',
    ],
    correctIndex: 2,
  },

  /* ========== ROUND 4: AFTER 50 YEARS, WHO IS MORE LIKELY TO... ========== */
  {
    id: 'r4-q1',
    round: R4,
    prompt: 'Who is more likely to lose their keys or phone?',
    options: [
      'Both of them!',
      'Mark — almost every single day',
      'Grace — right before walking out the door',
      "Neither — they're both super organized",
    ],
    correctIndex: 0,
    funFact: 'Mark usually loses his keys, while Grace often loses her phone!',
  },
  {
    id: 'r4-q2',
    round: R4,
    prompt: 'Who takes longer to get ready for a night out?',
    options: [
      'Mark',
      "It's a dead heat every time",
      "Whoever can't find their shoes first",
      'Grace',
    ],
    correctIndex: 3,
  },
  {
    id: 'r4-q3',
    round: R4,
    prompt: 'Who always wins an argument (or thinks they do)?',
    options: [
      'Grace — every single time',
      'Always a truce',
      'Mark — at least he thinks he does',
      'Whoever cooks dinner that night',
    ],
    correctIndex: 1,
    funFact: 'The audience would love to know the secret to "never winning"!',
  },
  {
    id: 'r4-q4',
    round: R4,
    prompt: 'Who is the bigger spender vs. the bigger saver?',
    options: [
      'Grace is the big spender',
      'Both love to splurge equally',
      'Mark is the big spender',
      'Both are extreme penny-pinchers',
    ],
    correctIndex: 2,
  },
  {
    id: 'r4-q5',
    round: R4,
    prompt: 'Who still remembers where they put the keys, glasses, or remote?',
    options: [
      'No one!',
      'Grace — she has a sixth sense for it',
      'Mark — everything has a designated spot',
      'Both — they never misplace a thing',
    ],
    correctIndex: 0,
  },
  {
    id: 'r4-q6',
    round: R4,
    prompt: 'Who is the better cook?',
    options: [
      'Mark',
      "They're an unstoppable tie in the kitchen",
      'Neither — they prefer takeout',
      'Grace',
    ],
    correctIndex: 3,
    funFact: 'Grace takes the crown overall — though Mark is the master chef at breakfast in the morning!',
  },
  {
    id: 'r4-q7',
    round: R4,
    prompt: 'Who falls asleep first during a movie?',
    options: [
      'Mark',
      'Grace',
      'Both are out before the opening credits finish',
      'Neither — they stay awake to the very end',
    ],
    correctIndex: 1,
  },
  {
    id: 'r4-q8',
    round: R4,
    prompt: 'Who is the bigger storyteller (and tends to exaggerate the details)?',
    options: [
      'Grace',
      'Both stretch the truth equally',
      'Mark',
      'Neither — strictly the facts!',
    ],
    correctIndex: 2,
  },
  {
    id: 'r4-q9',
    round: R4,
    prompt: 'After 50 years, who is actually the boss?',
    options: ['The grandkids!', 'Grace', 'Mark', 'The family dog'],
    correctIndex: 0,
  },
];
