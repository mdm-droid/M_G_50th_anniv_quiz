export type GameStatus = 'lobby' | 'question' | 'reveal' | 'leaderboard' | 'finished';

export interface QuizQuestion {
  id: string;
  /** Optional round heading shown on the TV & phone screens */
  round?: string;
  prompt: string;
  options: [string, string, string, string];
  /** 0 = A, 1 = B, 2 = C, 3 = D */
  correctIndex: 0 | 1 | 2 | 3;
  /** Optional fun fact or story displayed on the TV when the answer is revealed */
  funFact?: string;
  /** Countdown seconds for this question (defaults to DEFAULT_QUESTION_DURATION_SEC) */
  durationSec?: number;
}

export interface GameRecord {
  id: string;
  code: string;
  status: GameStatus;
  current_question_index: number;
  question_started_at: string | null;
  question_duration_sec: number;
  created_at: string;
}

export interface PlayerRecord {
  id: string;
  game_id: string;
  name: string;
  score: number;
  streak: number;
  last_points: number;
  joined_at: string;
}

export interface QuestionStats {
  option_counts: [number, number, number, number];
  total_answers: number;
  correct_count: number;
}

export interface PlayerRoundResult {
  score: number;
  streak: number;
  last_points: number;
  rank: number;
  total_players: number;
  answered: boolean;
  option_index: number | null;
  is_correct: boolean;
  points_awarded: number;
}

export interface HostSession {
  gameId: string;
  code: string;
  hostToken: string;
}

export interface PlayerSession {
  gameId: string;
  code: string;
  playerId: string;
  playerName: string;
}
