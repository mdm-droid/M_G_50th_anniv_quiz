import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Crown,
  Flame,
  Lock,
  RotateCcw,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { EVENT_CONFIG, QUIZ_QUESTIONS } from '../data/questions';
import { backend } from '../lib/backend';
import { firePodiumFireworks } from '../lib/confetti';
import { sound } from '../lib/sound';
import { AnswerShape, OPTION_THEMES } from './AnswerShape';
import type { GameRecord, HostSession, PlayerRecord, QuestionStats } from '../types/quiz';

const HOST_SESSION_KEY = 'golden50_host_session_v1';
const HOST_AUTH_KEY = 'golden50_host_authed_v1';
const REQUIRED_HOST_PIN = (import.meta.env.VITE_HOST_PIN?.trim() || '1977');

interface HostViewProps {
  onBackHome: () => void;
}

export function HostView({ onBackHome }: HostViewProps) {
  const [authed, setAuthed] = useState<boolean>(() => sessionStorage.getItem(HOST_AUTH_KEY) === '1');
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  const [session, setSession] = useState<HostSession | null>(() => {
    try {
      const raw = localStorage.getItem(HOST_SESSION_KEY);
      return raw ? (JSON.parse(raw) as HostSession) : null;
    } catch {
      return null;
    }
  });

  const [game, setGame] = useState<GameRecord | null>(null);
  const [players, setPlayers] = useState<PlayerRecord[]>([]);
  const [answerCount, setAnswerCount] = useState(0);
  const [stats, setStats] = useState<QuestionStats | null>(null);
  const [remainingMs, setRemainingMs] = useState<number>(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const autoRevealTriggeredRef = useRef<number>(-1);
  const lastTickSecRef = useRef<number>(-1);
  const prevPlayerCountRef = useRef<number>(0);
  const gameRef = useRef<GameRecord | null>(null);

  useEffect(() => {
    gameRef.current = game;
  }, [game]);

  const currentQuestion = useMemo(() => {
    if (!game || game.current_question_index < 0) return null;
    return QUIZ_QUESTIONS[game.current_question_index] ?? null;
  }, [game]);

  const nextQuestion = useMemo(() => {
    if (!game) return null;
    return QUIZ_QUESTIONS[game.current_question_index + 1] ?? null;
  }, [game]);

  const joinUrl = useMemo(() => {
    if (!session) return '';
    return `${window.location.origin}${window.location.pathname}#/play/${session.code}`;
  }, [session]);

  const displayJoinHost = useMemo(() => {
    return `${window.location.host}${window.location.pathname}`.replace(/\/$/, '');
  }, []);

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    sound.enabled = next;
  };

  const handlePinSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === REQUIRED_HOST_PIN) {
      sessionStorage.setItem(HOST_AUTH_KEY, '1');
      setAuthed(true);
      setPinError(null);
    } else {
      setPinError('Incorrect host PIN. Please try again.');
    }
  };

  const createFreshGame = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const newSession = await backend.createGame();
      localStorage.setItem(HOST_SESSION_KEY, JSON.stringify(newSession));
      setSession(newSession);
      const freshGame = await backend.getGame(newSession.gameId);
      setGame(freshGame);
      setPlayers([]);
      setAnswerCount(0);
      setStats(null);
      prevPlayerCountRef.current = 0;
      autoRevealTriggeredRef.current = -1;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create game room.');
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (!authed) return;
    let active = true;

    const init = async () => {
      if (session) {
        try {
          const existing = await backend.getGame(session.gameId);
          if (!active) return;
          if (existing) {
            setGame(existing);
            const list = await backend.getPlayers(session.gameId);
            if (!active) return;
            setPlayers(list);
            prevPlayerCountRef.current = list.length;
            if (existing.current_question_index >= 0) {
              const cnt = await backend.getAnswerCount(session.gameId, existing.current_question_index);
              if (active) setAnswerCount(cnt);
              if (existing.status === 'reveal') {
                const st = await backend.getQuestionStats(session.gameId, existing.current_question_index);
                if (active) setStats(st);
              }
            }
            return;
          }
        } catch {
          // fall through to creating a new game
        }
      }
      if (active) {
        await createFreshGame();
      }
    };

    void init();
    return () => {
      active = false;
    };
  }, [authed, session, createFreshGame]);

  useEffect(() => {
    if (!authed || !session) return;
    let active = true;

    const refreshPlayers = async () => {
      try {
        const list = await backend.getPlayers(session.gameId);
        if (!active) return;
        if (list.length > prevPlayerCountRef.current) {
          sound.playJoin();
        }
        prevPlayerCountRef.current = list.length;
        setPlayers(list);
      } catch {
        // ignore transient hiccup
      }
    };

    const unsubGame = backend.subscribeToGame(session.gameId, (updated) => {
      if (active) setGame(updated);
    });

    const unsubHost = backend.subscribeHostEvents(session.gameId, {
      onPlayerChange: () => {
        void refreshPlayers();
      },
      onAnswerInserted: (qIdx) => {
        if (qIdx >= 0) {
          void backend.getAnswerCount(session.gameId, qIdx).then((c) => {
            if (active) setAnswerCount(c);
          });
        }
      },
    });

    const poll = window.setInterval(() => {
      void refreshPlayers();
      const latestGame = gameRef.current;
      if (latestGame?.status === 'question' && latestGame.current_question_index >= 0) {
        void backend.getAnswerCount(session.gameId, latestGame.current_question_index).then((c) => {
          if (active) setAnswerCount(c);
        });
      }
    }, 3000);

    return () => {
      active = false;
      unsubGame();
      unsubHost();
      window.clearInterval(poll);
    };
  }, [authed, session]);

  const handleReveal = useCallback(async () => {
    if (!session || !game || game.status !== 'question') return;
    setBusy(true);
    setError(null);
    try {
      const resultStats = await backend.hostRevealQuestion(session);
      setStats(resultStats);
      const updatedGame = await backend.getGame(session.gameId);
      if (updatedGame) setGame(updatedGame);
      const updatedPlayers = await backend.getPlayers(session.gameId);
      setPlayers(updatedPlayers);
      if (document.visibilityState === 'visible') {
        if (resultStats.correct_count === 0) {
          sound.playWrong();
        } else {
          sound.playReveal();
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reveal answer.');
    } finally {
      setBusy(false);
    }
  }, [session, game]);

  useEffect(() => {
    if (!game || game.status !== 'question' || !game.question_started_at) {
      setRemainingMs(0);
      lastTickSecRef.current = -1;
      return;
    }

    const startedAt = new Date(game.question_started_at).getTime();
    const durationMs = game.question_duration_sec * 1000;
    const qIndex = game.current_question_index;

    const tick = () => {
      const left = Math.max(0, startedAt + durationMs - Date.now());
      setRemainingMs(left);

      const secLeft = Math.ceil(left / 1000);
      if (secLeft > 0 && secLeft <= 5 && secLeft !== lastTickSecRef.current) {
        lastTickSecRef.current = secLeft;
        sound.playCountdownTick(secLeft <= 3);
      }

      if (left <= 0 && autoRevealTriggeredRef.current !== qIndex) {
        autoRevealTriggeredRef.current = qIndex;
        void handleReveal();
      }
    };

    tick();
    const timer = window.setInterval(tick, 100);
    return () => window.clearInterval(timer);
  }, [game, handleReveal]);

  useEffect(() => {
    if (game?.status !== 'finished') return;
    sound.playFanfare();
    return firePodiumFireworks();
  }, [game?.status]);

  const handleStartQuestion = async (qIndex: number) => {
    if (!session) return;
    const q = QUIZ_QUESTIONS[qIndex];
    if (!q) return;

    setBusy(true);
    setError(null);
    setStats(null);
    setAnswerCount(0);
    autoRevealTriggeredRef.current = -1;

    try {
      const duration = q.durationSec ?? EVENT_CONFIG.defaultQuestionDurationSec;
      const updated = await backend.hostStartQuestion(session, qIndex, duration, q.correctIndex);
      setGame(updated);
      sound.playQuestionStart();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start question.');
    } finally {
      setBusy(false);
    }
  };

  const handleShowLeaderboard = async () => {
    if (!session) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await backend.hostSetStatus(session, 'leaderboard');
      setGame(updated);
      const list = await backend.getPlayers(session.gameId);
      setPlayers(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load leaderboard.');
    } finally {
      setBusy(false);
    }
  };

  const handleFinishGame = async () => {
    if (!session) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await backend.hostSetStatus(session, 'finished');
      setGame(updated);
      const list = await backend.getPlayers(session.gameId);
      setPlayers(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to finish game.');
    } finally {
      setBusy(false);
    }
  };

  const handleNewGameConfirm = () => {
    if (players.length > 0 && game?.status !== 'finished') {
      if (!window.confirm('Start a brand-new room code? Current guests will need to join the new code.')) {
        return;
      }
    }
    void createFreshGame();
  };

  if (!authed) {
    return (
      <main className="relative z-10 min-h-[100dvh] flex items-center justify-center p-4">
        <div className="glass-card rounded-3xl p-8 max-w-md w-full animate-pop-in">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-xs text-[#efe2c4]/70 hover:text-white mb-6 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Player Join</span>
          </button>

          <div className="w-12 h-12 rounded-2xl bg-[#d4af37]/15 border border-[#d4af37]/40 flex items-center justify-center mb-4">
            <Lock className="w-6 h-6 text-[#e5c158]" />
          </div>
          <h1 className="font-display text-3xl font-bold gold-text-gradient">Host Big Screen</h1>
          <p className="text-sm text-[#efe2c4]/75 mt-1.5">
            Enter the Host PIN to launch the TV display and control the game.
          </p>

          <form onSubmit={handlePinSubmit} className="mt-6 space-y-4">
            <input
              type="password"
              inputMode="numeric"
              placeholder="Enter Host PIN"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              autoFocus
              className="w-full rounded-2xl bg-[#0b1324]/90 border border-[#d4af37]/35 focus:border-[#e5c158] focus:ring-2 focus:ring-[#d4af37]/30 outline-none px-4 py-3.5 text-center text-xl tracking-[0.3em] text-[#faf3e3]"
            />
            {pinError && (
              <p className="text-sm text-[#ffd6dc] bg-[#a62d3d]/25 border border-[#e07b87]/40 rounded-xl px-3.5 py-2.5">
                {pinError}
              </p>
            )}
            <button type="submit" className="w-full btn-gold rounded-2xl py-3.5 text-base cursor-pointer">
              Unlock Host Controls
            </button>
          </form>

          <p className="mt-5 text-xs text-center text-[#efe2c4]/50">
            Default PIN is <code className="text-[#f3dc92]">1977</code> (configurable via <code>VITE_HOST_PIN</code>).
          </p>
        </div>
      </main>
    );
  }

  const totalQuestions = QUIZ_QUESTIONS.length;
  const isLastQuestion = (game?.current_question_index ?? -1) >= totalQuestions - 1;
  const durationMs = (game?.question_duration_sec ?? EVENT_CONFIG.defaultQuestionDurationSec) * 1000;
  const progressPct = durationMs > 0 ? Math.max(0, Math.min(100, (remainingMs / durationMs) * 100)) : 0;
  const secondsLeft = Math.ceil(remainingMs / 1000);
  const isNewRoundNext = Boolean(
    nextQuestion?.round && currentQuestion?.round && nextQuestion.round !== currentQuestion.round
  );

  return (
    <div className="relative z-10 min-h-[100dvh] flex flex-col px-4 sm:px-8 py-4 sm:py-6 max-w-7xl mx-auto">
      {/* Top Host Header Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#d4af37]/20">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackHome}
            title="Return to landing page"
            className="p-2 rounded-xl border border-[#d4af37]/25 bg-[#162542]/70 hover:bg-[#1e3257] text-[#efe2c4] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#f3dc92] font-semibold">
              {EVENT_CONFIG.milestoneTitle} • {EVENT_CONFIG.yearsSpan}
            </p>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#faf3e3] leading-tight">
              {EVENT_CONFIG.coupleNames} Trivia
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3">
          {backend.mode === 'demo' && (
            <span className="hidden md:inline-flex items-center rounded-full border border-[#d4af37]/40 bg-[#d4af37]/15 px-3 py-1 text-xs font-semibold text-[#f3dc92]">
              Local Demo Mode
            </span>
          )}
          {session && (
            <div className="flex items-center gap-2 rounded-xl border border-[#d4af37]/40 bg-[#0d1629]/80 px-3.5 py-1.5">
              <span className="text-[11px] uppercase tracking-wider text-[#efe2c4]/65">Code</span>
              <span className="font-mono text-lg font-extrabold tracking-[0.2em] text-[#f3dc92]">
                {session.code}
              </span>
            </div>
          )}
          <div className="flex items-center gap-1.5 rounded-xl border border-[#d4af37]/25 bg-[#162542]/80 px-3 py-1.5 text-sm font-semibold text-[#faf3e3]">
            <Users className="w-4 h-4 text-[#e5c158]" />
            <span>{players.length}</span>
          </div>
          <button
            type="button"
            onClick={toggleSound}
            title={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            className="p-2 rounded-xl border border-[#d4af37]/25 bg-[#162542]/80 hover:bg-[#1e3257] text-[#f3dc92] transition-colors cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 opacity-60" />}
          </button>
          <button
            type="button"
            onClick={handleNewGameConfirm}
            disabled={busy}
            title="Create a new room code"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#d4af37]/25 bg-[#162542]/80 hover:bg-[#1e3257] px-3 py-2 text-xs font-semibold text-[#efe2c4] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">New Game</span>
          </button>
        </div>
      </header>

      {error && (
        <div className="mt-4 rounded-2xl bg-[#a62d3d]/25 border border-[#e07b87]/45 px-4 py-3 text-sm text-[#ffd6dc]">
          {error}
        </div>
      )}

      <main className="flex-1 flex flex-col justify-center py-6">
        {!game || !session ? (
          <div className="text-center py-16">
            <Sparkles className="w-10 h-10 text-[#e5c158] animate-pulse mx-auto mb-3" />
            <p className="font-display text-2xl text-[#faf3e3]">Setting up your golden room...</p>
          </div>
        ) : game.status === 'lobby' ? (
          /* ============================ LOBBY ============================ */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch animate-pop-in">
            <div className="lg:col-span-5 glass-card rounded-3xl p-6 sm:p-8 flex flex-col items-center justify-between text-center">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#f3dc92]">
                  Scan to Play on Your Phone
                </p>
                <div className="mt-4 inline-block p-4 rounded-3xl bg-[#fdfaf3] shadow-2xl ring-4 ring-[#d4af37]/50">
                  <QRCodeSVG value={joinUrl} size={210} bgColor="#fdfaf3" fgColor="#0f1a2e" level="M" />
                </div>
              </div>

              <div className="mt-6 w-full">
                <p className="text-xs uppercase tracking-[0.2em] text-[#efe2c4]/70">
                  Or visit <span className="text-[#faf3e3] font-semibold">{displayJoinHost}</span> &amp; enter code
                </p>
                <div className="mt-2 rounded-2xl bg-[#0a1120]/90 border-2 border-[#d4af37]/60 py-3 px-6">
                  <span className="font-mono text-5xl sm:text-6xl font-extrabold tracking-[0.3em] gold-text-gradient pl-3">
                    {session.code}
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 glass-card rounded-3xl p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-4 mb-5">
                  <div>
                    <h2 className="font-display text-3xl font-bold text-[#faf3e3]">
                      Guests in the Room
                    </h2>
                    <p className="text-sm text-[#efe2c4]/70 mt-0.5">
                      {players.length === 0
                        ? 'Waiting for family & friends to scan the QR code...'
                        : `${players.length} ${players.length === 1 ? 'guest' : 'guests'} ready to celebrate!`}
                    </p>
                  </div>
                  <div className="px-4 py-2 rounded-2xl bg-[#d4af37]/15 border border-[#d4af37]/40 text-center">
                    <div className="font-display text-2xl font-bold text-[#f3dc92]">{players.length}</div>
                    <div className="text-[10px] uppercase tracking-wider text-[#efe2c4]/70">Joined</div>
                  </div>
                </div>

                {players.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#d4af37]/30 bg-[#0b1324]/45 py-16 px-6 text-center">
                    <Sparkles className="w-8 h-8 text-[#d4af37]/70 mx-auto mb-3" />
                    <p className="text-base text-[#efe2c4]/80">
                      Names will appear here live as guests join from their phones.
                    </p>
                    <p className="text-xs text-[#efe2c4]/55 mt-1.5">
                      Latecomers can still join even after the quiz starts!
                    </p>
                  </div>
                ) : (
                  <div className="max-h-[320px] overflow-y-auto pr-1 flex flex-wrap gap-2.5 content-start">
                    {players.map((p) => (
                      <span
                        key={p.id}
                        className="animate-pop-in inline-flex items-center gap-2 rounded-full bg-[#1a2c4e] border border-[#d4af37]/35 px-4 py-2 text-sm sm:text-base font-semibold text-[#faf3e3] shadow-sm"
                      >
                        <span className="w-2 h-2 rounded-full bg-[#e5c158]" />
                        {p.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-6 pt-5 border-t border-[#d4af37]/20 flex flex-col sm:flex-row items-center justify-between gap-4">
                <p className="text-xs sm:text-sm text-[#efe2c4]/70">
                  4 rounds • {totalQuestions} questions • Kahoot-style speed scoring
                </p>
                <button
                  type="button"
                  disabled={busy || totalQuestions === 0}
                  onClick={() => void handleStartQuestion(0)}
                  className="w-full sm:w-auto btn-gold rounded-2xl px-8 py-4 text-lg flex items-center justify-center gap-2.5 cursor-pointer"
                >
                  <span>Start Trivia</span>
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
        ) : (game.status === 'question' || game.status === 'reveal') && currentQuestion ? (
          /* ==================== QUESTION & REVEAL ==================== */
          <div className="space-y-6 animate-pop-in">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                {currentQuestion.round && (
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-[#d4af37]/50 bg-[#d4af37]/20 px-4 py-1.5 text-sm font-bold text-[#faf3e3]">
                    <Sparkles className="w-3.5 h-3.5 text-[#f3dc92]" />
                    <span>{currentQuestion.round}</span>
                  </div>
                )}
                <div className="inline-flex items-center gap-2 rounded-full border border-[#d4af37]/35 bg-[#0b1324]/80 px-4 py-1.5 text-sm font-semibold text-[#f3dc92]">
                  <span>
                    Question {game.current_question_index + 1} of {totalQuestions}
                  </span>
                </div>
              </div>

              {game.status === 'question' ? (
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 rounded-full bg-[#162542] border border-[#d4af37]/35 px-4 py-1.5 text-sm font-semibold text-[#faf3e3]">
                    <Users className="w-4 h-4 text-[#e5c158]" />
                    <span>
                      {answerCount} / {players.length} answered
                    </span>
                  </div>
                  <div
                    className={`min-w-[82px] text-center rounded-2xl px-4 py-1.5 font-mono text-2xl font-extrabold border ${
                      secondsLeft <= 5
                        ? 'bg-[#a62d3d]/40 border-[#e07b87] text-white animate-pulse'
                        : 'bg-[#0b1324] border-[#d4af37]/50 text-[#f3dc92]'
                    }`}
                  >
                    {secondsLeft}s
                  </div>
                </div>
              ) : (
                <div className="inline-flex items-center gap-2 rounded-full bg-[#1e6e52]/35 border border-[#6ed1ae]/50 px-4 py-1.5 text-sm font-semibold text-[#c9f7e5]">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {stats?.correct_count ?? 0} of {stats?.total_answers ?? 0} answered correctly
                  </span>
                </div>
              )}
            </div>

            {game.status === 'question' && (
              <div className="h-3 w-full rounded-full bg-[#0a1120] border border-[#d4af37]/25 overflow-hidden">
                <div
                  className="h-full rounded-full transition-[width] duration-100 ease-linear"
                  style={{
                    width: `${progressPct}%`,
                    background:
                      secondsLeft <= 5
                        ? 'linear-gradient(90deg, #c0394b, #f07b87)'
                        : 'linear-gradient(90deg, #b88e22, #e5c158, #f5e09b)',
                  }}
                />
              </div>
            )}

            <div className="cream-card rounded-3xl px-6 sm:px-10 py-8 sm:py-10 text-center">
              <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-[#0f1a2e] leading-snug">
                {currentQuestion.prompt}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {currentQuestion.options.map((optText, idx) => {
                const theme = OPTION_THEMES[idx];
                const isCorrect = idx === currentQuestion.correctIndex;
                const count = stats?.option_counts[idx] ?? 0;
                const total = Math.max(1, stats?.total_answers ?? 0);
                const pct = stats && stats.total_answers > 0 ? Math.round((count / total) * 100) : 0;
                const isReveal = game.status === 'reveal';

                return (
                  <div
                    key={idx}
                    className={`relative overflow-hidden rounded-2xl border-2 p-5 sm:p-6 transition-all duration-500 ${
                      isReveal
                        ? isCorrect
                          ? 'bg-[#192c4d] border-[#f3dc92] shadow-[0_0_35px_rgba(212,175,55,0.35)] scale-[1.01]'
                          : 'bg-[#111c33]/65 border-[#d4af37]/15 opacity-55'
                        : `${theme.bg} ${theme.border} shadow-xl`
                    }`}
                  >
                    {isReveal && (
                      <div
                        className={`absolute inset-y-0 left-0 transition-all duration-700 ease-out ${
                          isCorrect ? 'bg-[#d4af37]/25' : 'bg-white/6'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    )}

                    <div className="relative z-10 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-4 min-w-0">
                        <div
                          className={`shrink-0 w-12 h-12 rounded-xl flex items-center justify-center text-white shadow-inner ${
                            isReveal && isCorrect ? 'bg-[#d4af37] text-[#0f1a2e]' : theme.badgeBg
                          }`}
                        >
                          {isReveal && isCorrect ? (
                            <CheckCircle2 className="w-7 h-7" />
                          ) : (
                            <AnswerShape index={idx} className="w-6 h-6" />
                          )}
                        </div>
                        <span className="text-lg sm:text-2xl font-bold text-white leading-snug">
                          {optText}
                        </span>
                      </div>

                      {isReveal && (
                        <div className="shrink-0 text-right">
                          <div className="font-mono text-2xl font-extrabold text-[#faf3e3]">
                            {count}
                          </div>
                          <div className="text-xs font-semibold text-[#f3dc92]">{pct}%</div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {game.status === 'reveal' && currentQuestion.funFact && (
              <div className="glass-card rounded-2xl px-6 py-4 border-[#d4af37]/45 flex items-start gap-3 animate-pop-in">
                <Sparkles className="w-5 h-5 text-[#e5c158] shrink-0 mt-0.5" />
                <div>
                  <span className="text-xs uppercase tracking-[0.18em] text-[#f3dc92] font-bold">
                    Golden Memory
                  </span>
                  <p className="text-base sm:text-lg text-[#faf3e3] mt-0.5">
                    {currentQuestion.funFact}
                  </p>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              {game.status === 'question' ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleReveal()}
                  className="btn-gold rounded-2xl px-7 py-3.5 text-base sm:text-lg flex items-center gap-2 cursor-pointer"
                >
                  <span>Lock &amp; Reveal Answer</span>
                  <ArrowRight className="w-5 h-5" />
                </button>
              ) : isLastQuestion ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleFinishGame()}
                  className="btn-gold rounded-2xl px-8 py-4 text-lg flex items-center gap-2 cursor-pointer"
                >
                  <Trophy className="w-5 h-5" />
                  <span>Reveal Golden Podium!</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleShowLeaderboard()}
                  className="btn-gold rounded-2xl px-8 py-4 text-lg flex items-center gap-2 cursor-pointer"
                >
                  <span>Show Leaderboard</span>
                  <ArrowRight className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>
        ) : game.status === 'leaderboard' ? (
          /* ======================== LEADERBOARD ======================== */
          <div className="max-w-4xl w-full mx-auto space-y-6 animate-pop-in">
            <div className="text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#f3dc92]">
                After Question {game.current_question_index + 1} of {totalQuestions}
              </p>
              <h2 className="font-display text-4xl sm:text-5xl font-bold gold-text-gradient mt-1">
                Top Standings
              </h2>
              {isNewRoundNext && nextQuestion?.round && (
                <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-[#d4af37]/50 bg-[#d4af37]/15 px-4 py-1 text-xs font-bold uppercase tracking-wider text-[#f3dc92]">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Up Next: {nextQuestion.round}</span>
                </div>
              )}
            </div>

            <div className="glass-card rounded-3xl p-5 sm:p-7 space-y-2.5">
              {players.slice(0, 10).map((player, idx) => {
                const medalStyles =
                  idx === 0
                    ? 'bg-gradient-to-r from-[#d4af37]/30 via-[#d4af37]/15 to-transparent border-[#f3dc92]/60'
                    : idx === 1
                      ? 'bg-white/8 border-slate-300/35'
                      : idx === 2
                        ? 'bg-[#b57419]/20 border-[#e2a65b]/40'
                        : 'bg-[#0c1528]/65 border-[#d4af37]/15';

                return (
                  <div
                    key={player.id}
                    className={`flex items-center justify-between gap-4 rounded-2xl border px-4 sm:px-5 py-3.5 ${medalStyles}`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center font-display font-bold text-lg shrink-0 ${
                          idx === 0
                            ? 'bg-[#d4af37] text-[#0f1a2e]'
                            : idx === 1
                              ? 'bg-slate-200 text-[#0f1a2e]'
                              : idx === 2
                                ? 'bg-[#cd853f] text-[#0f1a2e]'
                                : 'bg-[#1a2c4e] text-[#f3dc92]'
                        }`}
                      >
                        {idx + 1}
                      </div>
                      <span className="text-lg sm:text-xl font-bold text-[#faf3e3] truncate">
                        {player.name}
                      </span>
                      {player.streak >= 2 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#c98320]/25 border border-[#f0c06c]/40 px-2.5 py-0.5 text-xs font-bold text-[#ffd78c]">
                          <Flame className="w-3.5 h-3.5 fill-[#f0a830] text-[#f0a830]" />
                          {player.streak}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {player.last_points > 0 && (
                        <span className="text-xs sm:text-sm font-bold text-[#8ce8c4] bg-[#1e6e52]/30 border border-[#6ed1ae]/30 rounded-full px-2.5 py-0.5">
                          +{player.last_points.toLocaleString()}
                        </span>
                      )}
                      <span className="font-mono text-xl sm:text-2xl font-extrabold text-[#f3dc92] min-w-[78px] text-right">
                        {player.score.toLocaleString()}
                      </span>
                    </div>
                  </div>
                );
              })}

              {players.length === 0 && (
                <p className="text-center py-8 text-[#efe2c4]/70">No scores recorded yet.</p>
              )}
            </div>

            <div className="flex justify-end">
              {isLastQuestion ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleFinishGame()}
                  className="btn-gold rounded-2xl px-8 py-4 text-lg flex items-center gap-2 cursor-pointer"
                >
                  <Trophy className="w-5 h-5" />
                  <span>Reveal Final Winners</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleStartQuestion(game.current_question_index + 1)}
                  className="btn-gold rounded-2xl px-8 py-4 text-lg flex items-center gap-2 cursor-pointer"
                >
                  <span>
                    {isNewRoundNext
                      ? `Start ${nextQuestion?.round?.split(':')[0] ?? 'Next Round'} (Q${game.current_question_index + 2}/${totalQuestions})`
                      : `Next Question (${game.current_question_index + 2} of ${totalQuestions})`}
                  </span>
                  <ArrowRight className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>
        ) : (
          /* ======================== FINAL PODIUM ======================== */
          <div className="max-w-5xl w-full mx-auto space-y-8 text-center animate-pop-in">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#d4af37]/50 bg-[#d4af37]/15 px-4 py-1.5 text-xs font-bold uppercase tracking-[0.22em] text-[#f3dc92]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Cheers to 50 Golden Years!</span>
                <Sparkles className="w-3.5 h-3.5" />
              </div>
              <h2 className="font-display text-4xl sm:text-6xl font-bold gold-text-gradient mt-2">
                Trivia Champions
              </h2>
            </div>

            <div className="grid grid-cols-3 gap-3 sm:gap-6 items-end pt-6 max-w-3xl mx-auto">
              <div className="flex flex-col items-center animate-podium-rise" style={{ animationDelay: '0.2s' }}>
                {players[1] ? (
                  <>
                    <div className="font-display text-lg sm:text-2xl font-bold text-[#faf3e3] truncate max-w-full px-2">
                      {players[1].name}
                    </div>
                    <div className="font-mono text-sm sm:text-base font-bold text-slate-300 mb-3">
                      {players[1].score.toLocaleString()} pts
                    </div>
                  </>
                ) : (
                  <div className="text-sm text-[#efe2c4]/40 mb-3">—</div>
                )}
                <div className="w-full h-36 sm:h-44 rounded-t-3xl bg-gradient-to-b from-slate-200/30 to-slate-400/10 border-t-4 border-x border-slate-200/60 flex flex-col items-center justify-center shadow-xl">
                  <span className="font-display text-4xl sm:text-5xl font-extrabold text-slate-200">2</span>
                  <span className="text-xs uppercase tracking-widest text-slate-300 mt-1">Silver</span>
                </div>
              </div>

              <div className="flex flex-col items-center animate-podium-rise" style={{ animationDelay: '0.45s' }}>
                <Crown className="w-10 h-10 sm:w-12 sm:h-12 text-[#f3dc92] fill-[#d4af37] drop-shadow-[0_0_16px_rgba(212,175,55,0.8)] mb-2" />
                {players[0] ? (
                  <>
                    <div className="font-display text-xl sm:text-3xl font-bold gold-text-gradient truncate max-w-full px-2">
                      {players[0].name}
                    </div>
                    <div className="font-mono text-base sm:text-lg font-extrabold text-[#f3dc92] mb-3">
                      {players[0].score.toLocaleString()} pts
                    </div>
                  </>
                ) : (
                  <div className="text-sm text-[#efe2c4]/40 mb-3">—</div>
                )}
                <div className="w-full h-48 sm:h-60 rounded-t-3xl bg-gradient-to-b from-[#e5c158]/40 via-[#d4af37]/20 to-[#d4af37]/5 border-t-4 border-x border-[#f3dc92] flex flex-col items-center justify-center shadow-[0_0_50px_rgba(212,175,55,0.28)]">
                  <span className="font-display text-5xl sm:text-6xl font-extrabold gold-text-gradient">1</span>
                  <span className="text-xs uppercase tracking-widest text-[#f3dc92] mt-1 font-bold">Golden Champion</span>
                </div>
              </div>

              <div className="flex flex-col items-center animate-podium-rise" style={{ animationDelay: '0.05s' }}>
                {players[2] ? (
                  <>
                    <div className="font-display text-lg sm:text-2xl font-bold text-[#faf3e3] truncate max-w-full px-2">
                      {players[2].name}
                    </div>
                    <div className="font-mono text-sm sm:text-base font-bold text-[#e2a65b] mb-3">
                      {players[2].score.toLocaleString()} pts
                    </div>
                  </>
                ) : (
                  <div className="text-sm text-[#efe2c4]/40 mb-3">—</div>
                )}
                <div className="w-full h-28 sm:h-36 rounded-t-3xl bg-gradient-to-b from-[#cd853f]/35 to-[#8a521d]/10 border-t-4 border-x border-[#e2a65b]/60 flex flex-col items-center justify-center shadow-xl">
                  <span className="font-display text-4xl sm:text-5xl font-extrabold text-[#e2a65b]">3</span>
                  <span className="text-xs uppercase tracking-widest text-[#e2a65b] mt-1">Bronze</span>
                </div>
              </div>
            </div>

            {players.length > 3 && (
              <div className="glass-card rounded-3xl p-5 max-w-2xl mx-auto">
                <p className="text-xs uppercase tracking-[0.2em] text-[#f3dc92] font-semibold mb-3">
                  Honorable Mentions
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-left">
                  {players.slice(3, 13).map((p, idx) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-xl bg-[#0c1528]/70 border border-[#d4af37]/15 px-3.5 py-2 text-sm"
                    >
                      <span className="truncate text-[#faf3e3]">
                        <strong className="text-[#f3dc92] mr-2">#{idx + 4}</strong>
                        {p.name}
                      </span>
                      <span className="font-mono font-bold text-[#efe2c4] ml-2">
                        {p.score.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void createFreshGame()}
                className="btn-gold rounded-2xl px-8 py-4 text-base sm:text-lg inline-flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-5 h-5" />
                <span>Host Another Round</span>
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
