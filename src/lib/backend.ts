import { isSupabaseConfigured, supabase } from './supabase';
import type {
  GameRecord,
  HostSession,
  PlayerRecord,
  PlayerRoundResult,
  PlayerSession,
  QuestionStats,
} from '../types/quiz';

export interface QuizBackend {
  readonly mode: 'supabase' | 'demo';
  createGame(): Promise<HostSession>;
  joinGame(code: string, name: string): Promise<PlayerSession>;
  getGame(gameId: string): Promise<GameRecord | null>;
  getPlayers(gameId: string): Promise<PlayerRecord[]>;
  getAnswerCount(gameId: string, questionIndex: number): Promise<number>;
  getQuestionStats(gameId: string, questionIndex: number): Promise<QuestionStats>;
  getPlayerRoundResult(
    gameId: string,
    playerId: string,
    questionIndex: number
  ): Promise<PlayerRoundResult | null>;
  getPlayerExistingAnswer(
    gameId: string,
    playerId: string,
    questionIndex: number
  ): Promise<number | null>;
  hostStartQuestion(
    session: HostSession,
    questionIndex: number,
    durationSec: number,
    correctIndex: number
  ): Promise<GameRecord>;
  hostRevealQuestion(session: HostSession): Promise<QuestionStats>;
  hostSetStatus(
    session: HostSession,
    status: 'lobby' | 'leaderboard' | 'finished'
  ): Promise<GameRecord>;
  submitAnswer(
    session: PlayerSession,
    questionIndex: number,
    optionIndex: number
  ): Promise<{ accepted: boolean; option_index?: number; reason?: string }>;
  subscribeToGame(gameId: string, onUpdate: (game: GameRecord) => void): () => void;
  subscribeHostEvents(
    gameId: string,
    callbacks: {
      onPlayerChange: () => void;
      onAnswerInserted: (questionIndex: number) => void;
    }
  ): () => void;
}

/* ============================================================================
 * SUPABASE BACKEND (Production: supports 50-150+ simultaneous players)
 * ============================================================================ */

function createSupabaseBackend(): QuizBackend {
  const client = supabase!;

  return {
    mode: 'supabase',

    async createGame(): Promise<HostSession> {
      const { data, error } = await client.rpc('create_game');
      if (error) throw new Error(error.message);
      const res = data as { game_id: string; code: string; host_token: string };
      return {
        gameId: res.game_id,
        code: res.code,
        hostToken: res.host_token,
      };
    },

    async joinGame(code: string, name: string): Promise<PlayerSession> {
      const { data, error } = await client.rpc('join_game', {
        p_code: code.trim().toUpperCase(),
        p_name: name.trim(),
      });
      if (error) throw new Error(error.message);
      const res = data as {
        game_id: string;
        code: string;
        player_id: string;
        player_name: string;
      };
      return {
        gameId: res.game_id,
        code: res.code,
        playerId: res.player_id,
        playerName: res.player_name,
      };
    },

    async getGame(gameId: string): Promise<GameRecord | null> {
      const { data, error } = await client
        .from('games')
        .select('*')
        .eq('id', gameId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return (data as GameRecord | null) ?? null;
    },

    async getPlayers(gameId: string): Promise<PlayerRecord[]> {
      const { data, error } = await client
        .from('players')
        .select('*')
        .eq('game_id', gameId)
        .order('score', { ascending: false })
        .order('joined_at', { ascending: true });
      if (error) throw new Error(error.message);
      return (data as PlayerRecord[]) ?? [];
    },

    async getAnswerCount(gameId: string, questionIndex: number): Promise<number> {
      const { count, error } = await client
        .from('answers')
        .select('*', { count: 'exact', head: true })
        .eq('game_id', gameId)
        .eq('question_index', questionIndex);
      if (error) throw new Error(error.message);
      return count ?? 0;
    },

    async getQuestionStats(gameId: string, questionIndex: number): Promise<QuestionStats> {
      const { data, error } = await client
        .from('answers')
        .select('option_index, is_correct')
        .eq('game_id', gameId)
        .eq('question_index', questionIndex);
      if (error) throw new Error(error.message);

      const counts: [number, number, number, number] = [0, 0, 0, 0];
      let correctCount = 0;
      const rows = (data as Array<{ option_index: number; is_correct: boolean }>) ?? [];
      for (const row of rows) {
        if (row.option_index >= 0 && row.option_index <= 3) {
          counts[row.option_index] += 1;
        }
        if (row.is_correct) correctCount += 1;
      }
      return {
        option_counts: counts,
        total_answers: rows.length,
        correct_count: correctCount,
      };
    },

    async getPlayerRoundResult(
      gameId: string,
      playerId: string,
      questionIndex: number
    ): Promise<PlayerRoundResult | null> {
      const { data, error } = await client.rpc('get_player_round_result', {
        p_game_id: gameId,
        p_player_id: playerId,
        p_question_index: questionIndex,
      });
      if (error) throw new Error(error.message);
      return (data as PlayerRoundResult | null) ?? null;
    },

    async getPlayerExistingAnswer(
      gameId: string,
      playerId: string,
      questionIndex: number
    ): Promise<number | null> {
      const { data, error } = await client
        .from('answers')
        .select('option_index')
        .eq('game_id', gameId)
        .eq('player_id', playerId)
        .eq('question_index', questionIndex)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data ? (data as { option_index: number }).option_index : null;
    },

    async hostStartQuestion(
      session: HostSession,
      questionIndex: number,
      durationSec: number,
      correctIndex: number
    ): Promise<GameRecord> {
      const { data, error } = await client.rpc('host_start_question', {
        p_game_id: session.gameId,
        p_host_token: session.hostToken,
        p_question_index: questionIndex,
        p_duration_sec: durationSec,
        p_correct_option_index: correctIndex,
      });
      if (error) throw new Error(error.message);
      return data as GameRecord;
    },

    async hostRevealQuestion(session: HostSession): Promise<QuestionStats> {
      const { data, error } = await client.rpc('host_reveal_question', {
        p_game_id: session.gameId,
        p_host_token: session.hostToken,
      });
      if (error) throw new Error(error.message);
      const res = data as {
        option_counts: number[];
        total_answers: number;
        correct_count: number;
      };
      return {
        option_counts: [
          res.option_counts[0] ?? 0,
          res.option_counts[1] ?? 0,
          res.option_counts[2] ?? 0,
          res.option_counts[3] ?? 0,
        ],
        total_answers: res.total_answers ?? 0,
        correct_count: res.correct_count ?? 0,
      };
    },

    async hostSetStatus(
      session: HostSession,
      status: 'lobby' | 'leaderboard' | 'finished'
    ): Promise<GameRecord> {
      const { data, error } = await client.rpc('host_set_status', {
        p_game_id: session.gameId,
        p_host_token: session.hostToken,
        p_status: status,
      });
      if (error) throw new Error(error.message);
      return data as GameRecord;
    },

    async submitAnswer(
      session: PlayerSession,
      questionIndex: number,
      optionIndex: number
    ): Promise<{ accepted: boolean; option_index?: number; reason?: string }> {
      const { data, error } = await client.rpc('submit_answer', {
        p_game_id: session.gameId,
        p_player_id: session.playerId,
        p_question_index: questionIndex,
        p_option_index: optionIndex,
      });
      if (error) throw new Error(error.message);
      return data as { accepted: boolean; option_index?: number; reason?: string };
    },

    subscribeToGame(gameId: string, onUpdate: (game: GameRecord) => void): () => void {
      const channel = client
        .channel(`game-state-${gameId}-${Math.random().toString(36).slice(2, 7)}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'games',
            filter: `id=eq.${gameId}`,
          },
          (payload) => {
            if (payload.new) {
              onUpdate(payload.new as GameRecord);
            }
          }
        )
        .subscribe();

      return () => {
        void client.removeChannel(channel);
      };
    },

    subscribeHostEvents(
      gameId: string,
      callbacks: {
        onPlayerChange: () => void;
        onAnswerInserted: (questionIndex: number) => void;
      }
    ): () => void {
      const channel = client
        .channel(`host-events-${gameId}-${Math.random().toString(36).slice(2, 7)}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'players',
            filter: `game_id=eq.${gameId}`,
          },
          () => {
            callbacks.onPlayerChange();
          }
        )
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'answers',
            filter: `game_id=eq.${gameId}`,
          },
          (payload) => {
            const row = payload.new as { question_index?: number } | undefined;
            if (typeof row?.question_index === 'number') {
              callbacks.onAnswerInserted(row.question_index);
            }
          }
        )
        .subscribe();

      return () => {
        void client.removeChannel(channel);
      };
    },
  };
}

/* ============================================================================
 * LOCAL MULTI-TAB DEMO BACKEND (Used automatically until Supabase .env is set)
 * Lets you test Host + Players across browser tabs on your computer right away!
 * ============================================================================ */

interface DemoAnswer {
  game_id: string;
  player_id: string;
  question_index: number;
  option_index: number;
  is_correct: boolean;
  points_awarded: number;
  response_time_ms: number;
}

interface DemoDb {
  games: Record<string, GameRecord>;
  hostTokens: Record<string, string>;
  questionKeys: Record<string, number>; // `${gameId}:${qIndex}` -> correctIndex
  players: Record<string, PlayerRecord>;
  answers: Record<string, DemoAnswer>; // `${gameId}:${playerId}:${qIndex}`
}

const DEMO_STORAGE_KEY = 'golden50_demo_db_v1';
const DEMO_CHANNEL_NAME = 'golden50_demo_sync_v1';

function readDemoDb(): DemoDb {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as DemoDb;
  } catch {
    // ignore corrupted storage
  }
  return { games: {}, hostTokens: {}, questionKeys: {}, players: {}, answers: {} };
}

function writeDemoDb(db: DemoDb, eventType: string, gameId: string, extra?: Record<string, unknown>) {
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(db));
  if (typeof BroadcastChannel !== 'undefined') {
    const ch = new BroadcastChannel(DEMO_CHANNEL_NAME);
    ch.postMessage({ eventType, gameId, extra });
    ch.close();
  }
}

function randomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 4; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function randomId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function createDemoBackend(): QuizBackend {
  return {
    mode: 'demo',

    async createGame(): Promise<HostSession> {
      const db = readDemoDb();
      let code = randomCode();
      while (Object.values(db.games).some((g) => g.code === code)) {
        code = randomCode();
      }
      const gameId = randomId();
      const hostToken = randomId();
      db.games[gameId] = {
        id: gameId,
        code,
        status: 'lobby',
        current_question_index: -1,
        question_started_at: null,
        question_duration_sec: 20,
        created_at: new Date().toISOString(),
      };
      db.hostTokens[gameId] = hostToken;
      writeDemoDb(db, 'game_update', gameId);
      return { gameId, code, hostToken };
    },

    async joinGame(code: string, name: string): Promise<PlayerSession> {
      const cleanCode = code.trim().toUpperCase();
      const cleanName = name.trim().replace(/\s+/g, ' ');
      if (cleanName.length < 1 || cleanName.length > 24) {
        throw new Error('Please enter a name between 1 and 24 characters.');
      }
      const db = readDemoDb();
      const game = Object.values(db.games).find((g) => g.code === cleanCode);
      if (!game) {
        throw new Error(`Room code "${cleanCode}" not found. Open the Host screen in another tab first!`);
      }
      if (game.status === 'finished') {
        throw new Error('This trivia game has already finished.');
      }
      const playerId = randomId();
      db.players[playerId] = {
        id: playerId,
        game_id: game.id,
        name: cleanName,
        score: 0,
        streak: 0,
        last_points: 0,
        joined_at: new Date().toISOString(),
      };
      writeDemoDb(db, 'player_change', game.id);
      return { gameId: game.id, code: game.code, playerId, playerName: cleanName };
    },

    async getGame(gameId: string): Promise<GameRecord | null> {
      const db = readDemoDb();
      return db.games[gameId] ?? null;
    },

    async getPlayers(gameId: string): Promise<PlayerRecord[]> {
      const db = readDemoDb();
      return Object.values(db.players)
        .filter((p) => p.game_id === gameId)
        .sort((a, b) => b.score - a.score || a.joined_at.localeCompare(b.joined_at));
    },

    async getAnswerCount(gameId: string, questionIndex: number): Promise<number> {
      const db = readDemoDb();
      return Object.values(db.answers).filter(
        (a) => a.game_id === gameId && a.question_index === questionIndex
      ).length;
    },

    async getQuestionStats(gameId: string, questionIndex: number): Promise<QuestionStats> {
      const db = readDemoDb();
      const counts: [number, number, number, number] = [0, 0, 0, 0];
      let correct = 0;
      const rows = Object.values(db.answers).filter(
        (a) => a.game_id === gameId && a.question_index === questionIndex
      );
      for (const a of rows) {
        if (a.option_index >= 0 && a.option_index <= 3) counts[a.option_index] += 1;
        if (a.is_correct) correct += 1;
      }
      return { option_counts: counts, total_answers: rows.length, correct_count: correct };
    },

    async getPlayerRoundResult(
      gameId: string,
      playerId: string,
      questionIndex: number
    ): Promise<PlayerRoundResult | null> {
      const db = readDemoDb();
      const player = db.players[playerId];
      if (!player || player.game_id !== gameId) return null;
      const players = Object.values(db.players)
        .filter((p) => p.game_id === gameId)
        .sort((a, b) => b.score - a.score || a.joined_at.localeCompare(b.joined_at));
      const rank = Math.max(1, players.findIndex((p) => p.id === playerId) + 1);
      const ans = db.answers[`${gameId}:${playerId}:${questionIndex}`];
      return {
        score: player.score,
        streak: player.streak,
        last_points: player.last_points,
        rank,
        total_players: players.length,
        answered: Boolean(ans),
        option_index: ans ? ans.option_index : null,
        is_correct: ans ? ans.is_correct : false,
        points_awarded: ans ? ans.points_awarded : 0,
      };
    },

    async getPlayerExistingAnswer(
      gameId: string,
      playerId: string,
      questionIndex: number
    ): Promise<number | null> {
      const db = readDemoDb();
      const ans = db.answers[`${gameId}:${playerId}:${questionIndex}`];
      return ans ? ans.option_index : null;
    },

    async hostStartQuestion(
      session: HostSession,
      questionIndex: number,
      durationSec: number,
      correctIndex: number
    ): Promise<GameRecord> {
      const db = readDemoDb();
      const game = db.games[session.gameId];
      if (!game || db.hostTokens[session.gameId] !== session.hostToken) {
        throw new Error('Unauthorized host session');
      }
      db.questionKeys[`${session.gameId}:${questionIndex}`] = correctIndex;
      game.status = 'question';
      game.current_question_index = questionIndex;
      game.question_started_at = new Date().toISOString();
      game.question_duration_sec = durationSec;
      writeDemoDb(db, 'game_update', session.gameId);
      return game;
    },

    async hostRevealQuestion(session: HostSession): Promise<QuestionStats> {
      const db = readDemoDb();
      const game = db.games[session.gameId];
      if (!game || db.hostTokens[session.gameId] !== session.hostToken) {
        throw new Error('Unauthorized host session');
      }
      if (game.status === 'question') {
        const qIdx = game.current_question_index;
        for (const player of Object.values(db.players)) {
          if (player.game_id !== session.gameId) continue;
          const ans = db.answers[`${session.gameId}:${player.id}:${qIdx}`];
          const pts = ans?.points_awarded ?? 0;
          player.score += pts;
          player.last_points = pts;
          player.streak = ans?.is_correct ? player.streak + 1 : 0;
        }
        game.status = 'reveal';
        writeDemoDb(db, 'game_update', session.gameId);
      }
      return this.getQuestionStats(session.gameId, game.current_question_index);
    },

    async hostSetStatus(
      session: HostSession,
      status: 'lobby' | 'leaderboard' | 'finished'
    ): Promise<GameRecord> {
      const db = readDemoDb();
      const game = db.games[session.gameId];
      if (!game || db.hostTokens[session.gameId] !== session.hostToken) {
        throw new Error('Unauthorized host session');
      }
      game.status = status;
      writeDemoDb(db, 'game_update', session.gameId);
      return game;
    },

    async submitAnswer(
      session: PlayerSession,
      questionIndex: number,
      optionIndex: number
    ): Promise<{ accepted: boolean; option_index?: number; reason?: string }> {
      const db = readDemoDb();
      const game = db.games[session.gameId];
      if (!game || game.status !== 'question' || game.current_question_index !== questionIndex) {
        return { accepted: false, reason: 'Voting is closed for this question.' };
      }
      const key = `${session.gameId}:${session.playerId}:${questionIndex}`;
      if (db.answers[key]) {
        return { accepted: true, option_index: db.answers[key].option_index };
      }
      const durationMs = Math.max(1000, game.question_duration_sec * 1000);
      const startedMs = game.question_started_at ? new Date(game.question_started_at).getTime() : Date.now();
      const elapsedMs = Math.max(0, Date.now() - startedMs);
      if (elapsedMs > durationMs + 2000) {
        return { accepted: false, reason: 'Time is up!' };
      }
      const correctIdx = db.questionKeys[`${session.gameId}:${questionIndex}`];
      const isCorrect = optionIndex === correctIdx;
      const ratio = Math.min(1, Math.max(0, elapsedMs / durationMs));
      const points = isCorrect ? Math.round(1000 * (1 - ratio / 2)) : 0;
      db.answers[key] = {
        game_id: session.gameId,
        player_id: session.playerId,
        question_index: questionIndex,
        option_index: optionIndex,
        is_correct: isCorrect,
        points_awarded: points,
        response_time_ms: elapsedMs,
      };
      writeDemoDb(db, 'answer_inserted', session.gameId, { questionIndex });
      return { accepted: true, option_index: optionIndex };
    },

    subscribeToGame(gameId: string, onUpdate: (game: GameRecord) => void): () => void {
      const handleSync = () => {
        const game = readDemoDb().games[gameId];
        if (game) onUpdate(game);
      };

      const ch = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(DEMO_CHANNEL_NAME) : null;
      if (ch) {
        ch.onmessage = (ev) => {
          if (ev.data?.gameId === gameId && ev.data?.eventType === 'game_update') {
            handleSync();
          }
        };
      }
      const onStorage = (ev: StorageEvent) => {
        if (ev.key === DEMO_STORAGE_KEY) handleSync();
      };
      window.addEventListener('storage', onStorage);

      return () => {
        ch?.close();
        window.removeEventListener('storage', onStorage);
      };
    },

    subscribeHostEvents(
      gameId: string,
      callbacks: {
        onPlayerChange: () => void;
        onAnswerInserted: (questionIndex: number) => void;
      }
    ): () => void {
      const ch = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(DEMO_CHANNEL_NAME) : null;
      if (ch) {
        ch.onmessage = (ev) => {
          if (ev.data?.gameId !== gameId) return;
          if (ev.data?.eventType === 'player_change') callbacks.onPlayerChange();
          if (ev.data?.eventType === 'answer_inserted') {
            callbacks.onAnswerInserted(ev.data.extra?.questionIndex ?? -1);
          }
        };
      }
      const onStorage = (ev: StorageEvent) => {
        if (ev.key === DEMO_STORAGE_KEY) {
          callbacks.onPlayerChange();
        }
      };
      window.addEventListener('storage', onStorage);

      return () => {
        ch?.close();
        window.removeEventListener('storage', onStorage);
      };
    },
  };
}

export const backend: QuizBackend = isSupabaseConfigured
  ? createSupabaseBackend()
  : createDemoBackend();
