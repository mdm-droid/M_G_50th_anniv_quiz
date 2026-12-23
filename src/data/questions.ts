import type { QuizQuestion } from '../types/quiz';

/**
 * Customize your parents' anniversary details here!
 */
export const EVENT_CONFIG = {
  coupleNames: 'Mom & Dad',
  milestoneTitle: '50th Golden Anniversary',
  yearsSpan: '1976 – 2026',
  subtitle: 'How well do you know fifty years of love, laughter & memories?',
  /**
   * Drop your landing page photo into the `public/` folder as `anniversary-photo.jpg`
   * (or change this filename to match your image).
   */
  heroImagePath: './anniversary-photo.jpg',
  defaultQuestionDurationSec: 20,
};

/**
 * Placeholder questions — replace these with your real questions and answers!
 *
 * Each question supports:
 * - id: unique string
 * - prompt: the question text shown on both TV and phones
 * - options: exactly 4 multiple-choice answers [A, B, C, D]
 * - correctIndex: 0 for A, 1 for B, 2 for C, 3 for D
 * - durationSec (optional): override the default 20-second countdown
 * - funFact (optional): a short memory or story shown on the big screen during Answer Reveal
 */
export const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 'q1',
    prompt: 'Where did the happy couple first meet?',
    options: [
      'At a college campus library',
      'Set up on a blind date by friends',
      'At a summer lakeside picnic',
      'Working at the same neighborhood shop',
    ],
    correctIndex: 1,
    durationSec: 20,
    funFact: 'Replace this with the real story of how they met—guests love seeing the backstory on the big screen!',
  },
  {
    id: 'q2',
    prompt: 'What song was playing for their first dance at the wedding reception?',
    options: [
      '"Unchained Melody" – The Righteous Brothers',
      '"Can\'t Help Falling in Love" – Elvis Presley',
      '"Your Song" – Elton John',
      '"At Last" – Etta James',
    ],
    correctIndex: 2,
    durationSec: 20,
    funFact: 'Placeholder fun fact — swap in their real wedding song or a funny memory from the dance floor.',
  },
  {
    id: 'q3',
    prompt: 'Where did they travel for their honeymoon in 1976?',
    options: [
      'Niagara Falls',
      'A road trip up the Pacific Coast',
      'The Smoky Mountains',
      'Maui, Hawaii',
    ],
    correctIndex: 0,
    durationSec: 20,
    funFact: 'Swap in their actual honeymoon destination and any memorable misadventure along the way.',
  },
  {
    id: 'q4',
    prompt: 'Which family vacation is still talked about at every holiday dinner?',
    options: [
      'The Great Tent Rainstorm of \'89',
      'The Cross-Country Station Wagon Adventure',
      'The Beach House Crab Boil',
      'The Cabin Snowed-In Weekend',
    ],
    correctIndex: 1,
    durationSec: 20,
  },
  {
    id: 'q5',
    prompt: 'After 50 wonderful years together, what is their #1 secret to a happy marriage?',
    options: [
      'Never going to bed without a laugh',
      'Plenty of coffee and patience',
      'Always taking the scenic route',
      'All of the above (and lots of love)',
    ],
    correctIndex: 3,
    durationSec: 20,
    funFact: 'Here is to 50 golden years — and many more to come!',
  },
];
