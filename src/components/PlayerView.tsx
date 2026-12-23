import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Crown,
  Flame,
  LogOut,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { EVENT_CONFIG, QUIZ_QUESTIONS } from '../data/questions';
import { backend } from '../lib/backend';
import { clearConfetti, fireCelebrationBurst, firePodiumFireworks } from '../lib/confetti';
import { sound } from '../lib/sound';
import { AnswerShape, OPTION_THEMES } from './AnswerShape';
import type { GameRecord, PlayerRoundResult, PlayerSession } from '../types/quiz';

interface PlayerViewProps {
  session: PlayerSession;
  onLeave: () => void;
}

export function PlayerView({ session, onLeave }: PlayerViewProps) {
  const [game, setGame] = useState<GameRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);
  const [roundResultState, setRoundResultState] = useState<{
    questionIndex: number;
    result: PlayerRoundResult;
  } | null>(null);
  const [remainingMs, setRemainingMs] = useState<number>(0);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(sound.enabled);

  const lastQuestionIdxRef = useRef<number>(-2);
  const celebratedKeyRef = useRef<string>('');

  const latestResult = roundResultState?.result ?? null;
  const currentRoundResult =
    game && roundResultState?.questionIndex === game.current_question_index
      ? roundResultState.result
      : null;
  const displayResult = currentRoundResult ?? latestResult;

  const currentQuestion = useMemo(() => {
    if (!game || game.current_question_index < 0) return null;
    return QUIZ_QUESTIONS[game.current_question_index] ?? null;
  }, [game]);

  const syncFromServer = useCallback(async () => {
    try {
      const latest = await backend.getGame(session.gameId);
      if (!latest) return;
      setGame(latest);

      if (latest.current_question_index >= 0) {
        if (latest.status === 'question') {
          const existing = await backend.getPlayerExistingAnswer(
            session.gameId,
            session.playerId,
            latest.current_question_index
          );
          if (existing !== null) {
            setSelectedOption(existing);
          }
        } else if (
          latest.status === 'reveal' ||
          latest.status === 'leaderboard' ||
          latest.status === 'finished'
        ) {
          const qIdx = latest.current_question_index;
          const res = await backend.getPlayerRoundResult(
            session.gameId,
            session.playerId,
            qIdx
          );
          if (res) {
            setRoundResultState((prev) =>
              prev && prev.questionIndex > qIdx ? prev : { questionIndex: qIdx, result: res }
            );
          }
        }
      }
    } catch {
      // keep existing UI state on momentary drop
    } finally {
      setLoading(false);
    }
  }, [session.gameId, session.playerId]);

  useEffect(() => {
    void syncFromServer();

    const unsub = backend.subscribeToGame(session.gameId, (updated) => {
      setGame(updated);
    });

    const onWake = () => {
      if (document.visibilityState === 'visible') {
        void syncFromServer();
      }
    };
    const onOnline = () => void syncFromServer();

    document.addEventListener('visibilitychange', onWake);
    window.addEventListener('online', onOnline);

    const safetyPoll = window.setInterval(() => {
      void syncFromServer();
    }, 6000);

    return () => {
      unsub();
      document.removeEventListener('visibilitychange', onWake);
      window.removeEventListener('online', onOnline);
      window.clearInterval(safetyPoll);
    };
  }, [session.gameId, syncFromServer]);

  useEffect(() => {
    if (!game) return;

    if (game.status === 'question' && game.current_question_index !== lastQuestionIdxRef.current) {
      lastQuestionIdxRef.current = game.current_question_index;
      setSelectedOption(null);
      setSubmitMessage(null);
      void backend
        .getPlayerExistingAnswer(session.gameId, session.playerId, game.current_question_index)
        .then((existing) => {
          if (existing !== null) setSelectedOption(existing);
        });
    }

    if (
      (game.status === 'reveal' || game.status === 'leaderboard' || game.status === 'finished') &&
      game.current_question_index >= 0
    ) {
      let cancelled = false;
      const qIdx = game.current_question_index;
      const jitter = Math.floor(Math.random() * 250);
      const t = window.setTimeout(() => {
        void backend
          .getPlayerRoundResult(session.gameId, session.playerId, qIdx)
          .then((res) => {
            if (!cancelled && res) {
              setRoundResultState({ questionIndex: qIdx, result: res });
            }
          });
      }, jitter);
      return () => {
        cancelled = true;
        window.clearTimeout(t);
      };
    }
  }, [game?.status, game?.current_question_index, session.gameId, session.playerId]);

  useEffect(() => {
    if (!game || !currentRoundResult) return;

    if (game.status === 'reveal') {
      const key = `reveal-${game.current_question_index}`;
      if (celebratedKeyRef.current !== key) {
        celebratedKeyRef.current = key;
        const isVisible = document.visibilityState === 'visible';
        if (currentRoundResult.is_correct) {
          fireCelebrationBurst();
          if (isVisible) sound.playCorrect();
        } else {
          clearConfetti();
          if (isVisible) sound.playWrong();
        }
      }
    } else if (game.status === 'finished' && currentRoundResult.rank <= 3) {
      const key = 'finished-podium';
      if (celebratedKeyRef.current !== key) {
        celebratedKeyRef.current = key;
        return firePodiumFireworks();
      }
    }
  }, [game?.status, game?.current_question_index, currentRoundResult]);

  useEffect(() => {
    if (!game || game.status !== 'question' || !game.question_started_at) {
      setRemainingMs(0);
      return;
    }
    const startedAt = new Date(game.question_started_at).getTime();
    const durationMs = game.question_duration_sec * 1000;

    const tick = () => {
      setRemainingMs(Math.max(0, startedAt + durationMs - Date.now()));
    };
    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, [game?.status, game?.question_started_at, game?.question_duration_sec]);

  const handleVote = async (optionIdx: number) => {
    if (!game || game.status !== 'question' || selectedOption !== null || submitting) return;
    sound.unlock();
    setSubmitting(true);
    setSubmitMessage(null);
    setSelectedOption(optionIdx);

    try {
      const res = await backend.submitAnswer(session, game.current_question_index, optionIdx);
      if (!res.accepted) {
        setSelectedOption(null);
        setSubmitMessage(res.reason ?? 'Voting has closed for this question.');
      } else if (typeof res.option_index === 'number') {
        setSelectedOption(res.option_index);
      }
    } catch (err) {
      setSelectedOption(null);
      setSubmitMessage(err instanceof Error ? err.message : 'Could not submit vote. Please tap again.');
    } finally {
      setSubmitting(false);
    }
  };

  const durationMs = (game?.question_duration_sec ?? EVENT_CONFIG.defaultQuestionDurationSec) * 1000;
  const progressPct = durationMs > 0 ? Math.max(0, Math.min(100, (remainingMs / durationMs) * 100)) : 0;
  const secondsLeft = Math.ceil(remainingMs / 1000);
  const totalQuestions = QUIZ_QUESTIONS.length;

  return (
    <div className="relative z-10 min-h-[100dvh] flex flex-col max-w-lg mx-auto px-4 py-4">
      <header className="flex items-center justify-between gap-2 pb-3 border-b border-[#d4af37]/20">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#f3dc92] font-semibold">
            Room {session.code}
          </p>
          <p className="font-display text-lg font-bold text-[#faf3e3] truncate">
            {session.playerName}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {latestResult && (
            <div className="rounded-xl bg-[#d4af37]/15 border border-[#d4af37]/35 px-3 py-1 text-right">
              <div className="font-mono text-sm font-extrabold text-[#f3dc92]">
                {latestResult.score.toLocaleString()}
              </div>
              <div className="text-[9px] uppercase tracking-wider text-[#efe2c4]/70">pts</div>
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              const next = !soundEnabled;
              setSoundEnabled(next);
              sound.enabled = next;
              if (next) sound.unlock();
            }}
            title={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            className="p-2 rounded-xl border border-[#d4af37]/25 bg-[#162542]/70 text-[#efe2c4]/80 hover:text-white cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 opacity-60" />}
          </button>
          <button
            type="button"
            onClick={() => {
              if (game?.status === 'finished' || window.confirm('Leave this trivia room?')) {
                onLeave();
              }
            }}
            title="Leave room"
            className="p-2 rounded-xl border border-[#d4af37]/25 bg-[#162542]/70 text-[#efe2c4]/80 hover:text-white cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="flex-1 flex flex-col justify-center py-5">
        {loading || !game ? (
          <div className="text-center py-12">
            <Sparkles className="w-9 h-9 text-[#e5c158] animate-pulse mx-auto mb-3" />
            <p className="font-display text-xl text-[#faf3e3]">Connecting to the party...</p>
          </div>
        ) : game.status === 'lobby' ? (
          <div className="glass-card rounded-3xl p-7 text-center animate-pop-in space-y-5">
            <div className="w-16 h-16 rounded-full bg-[#d4af37]/15 border-2 border-[#d4af37]/60 flex items-center justify-center mx-auto">
              <Sparkles className="w-8 h-8 text-[#e5c158]" />
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.22em] text-[#f3dc92] font-semibold">
                You&apos;re In!
              </p>
              <h1 className="font-display text-3xl font-bold text-[#faf3e3] mt-1">
                Welcome, {session.playerName}
              </h1>
              <p className="text-sm text-[#efe2c4]/75 mt-2">
                Look up at the big screen — see your name? The quiz will begin shortly!
              </p>
            </div>
            <div className="rounded-2xl bg-[#0b1324]/70 border border-[#d4af37]/25 p-4 text-xs text-[#efe2c4]/80">
              <strong className="text-[#f3dc92]">Pro Tip:</strong> Faster correct answers earn up to{' '}
              <strong className="text-white">1,000 points</strong> per question!
            </div>
          </div>
        ) : game.status === 'question' && currentQuestion ? (
          <div className="flex-1 flex flex-col justify-between gap-4 animate-pop-in">
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="uppercase tracking-[0.18em] text-[#f3dc92]">
                  Question {game.current_question_index + 1} / {totalQuestions}
                </span>
                <span
                  className={`inline-flex items-center gap-1 font-mono text-sm font-extrabold ${
                    secondsLeft <= 5 ? 'text-[#ff9aa6]' : 'text-[#f3dc92]'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  {secondsLeft}s
                </span>
              </div>

              <div className="h-2.5 w-full rounded-full bg-[#0a1120] border border-[#d4af37]/25 overflow-hidden">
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

              <div className="cream-card rounded-2xl p-4 sm:p-5 text-center">
                {currentQuestion.round && (
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8f6a14] mb-1.5">
                    {currentQuestion.round}
                  </p>
                )}
                <h2 className="font-display text-lg sm:text-xl font-bold text-[#0f1a2e] leading-snug">
                  {currentQuestion.prompt}
                </h2>
              </div>
            </div>

            {selectedOption !== null ? (
              <div className="glass-card rounded-3xl p-6 text-center space-y-4 my-auto animate-pop-in">
                <div className="w-14 h-14 rounded-2xl bg-[#d4af37]/20 border border-[#f3dc92]/60 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-8 h-8 text-[#f3dc92]" />
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-[#f3dc92] font-bold">
                    Answer Locked In
                  </p>
                  <p className="font-display text-xl font-bold text-[#faf3e3] mt-1">
                    {OPTION_THEMES[selectedOption].letter}. {currentQuestion.options[selectedOption]}
                  </p>
                </div>
                <p className="text-sm text-[#efe2c4]/70">
                  Sit tight — revealing the answer when the timer ends!
                </p>
              </div>
            ) : secondsLeft <= 0 ? (
              <div className="glass-card rounded-3xl p-6 text-center space-y-3 my-auto animate-pop-in">
                <Clock className="w-12 h-12 text-[#e5c158] mx-auto" />
                <h3 className="font-display text-2xl font-bold text-[#faf3e3]">Time&apos;s Up!</h3>
                <p className="text-sm text-[#efe2c4]/75">
                  Look up at the big screen for the reveal.
                </p>
              </div>
            ) : (
              <div className="flex-1 flex flex-col justify-center gap-3">
                {submitMessage && (
                  <div className="rounded-xl bg-[#a62d3d]/30 border border-[#e07b87]/50 px-3.5 py-2.5 text-xs text-center text-[#ffd6dc]">
                    {submitMessage}
                  </div>
                )}
                {currentQuestion.options.map((optText, idx) => {
                  const theme = OPTION_THEMES[idx];
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleVote(idx)}
                      className={`w-full text-left rounded-2xl border-2 p-4 flex items-center gap-3.5 shadow-lg active:scale-[0.98] transition-transform cursor-pointer ${theme.bg} ${theme.border}`}
                    >
                      <span
                        className={`shrink-0 w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-inner ${theme.badgeBg}`}
                      >
                        <AnswerShape index={idx} className="w-5 h-5" />
                      </span>
                      <span className="text-base sm:text-lg font-bold text-white leading-snug">
                        {optText}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ) : game.status === 'reveal' && currentQuestion ? (
          !currentRoundResult ? (
            <div className="glass-card rounded-3xl p-7 text-center space-y-4 animate-pop-in">
              <Sparkles className="w-9 h-9 text-[#e5c158] animate-pulse mx-auto" />
              <p className="font-display text-xl text-[#faf3e3]">Checking your answer...</p>
            </div>
          ) : currentRoundResult.is_correct ? (
            <div
              key={`reveal-correct-${game.current_question_index}`}
              className="glass-card rounded-3xl p-7 text-center space-y-5 animate-pop-in"
            >
              <div className="w-16 h-16 rounded-full bg-[#1e6e52]/30 border-2 border-[#6ed1ae] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-9 h-9 text-[#8ce8c4]" />
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.22em] text-[#8ce8c4] font-bold">
                  Spot On!
                </p>
                <h2 className="font-display text-4xl font-bold gold-text-gradient mt-1">
                  +{currentRoundResult.points_awarded.toLocaleString()} pts
                </h2>
                {currentRoundResult.streak >= 2 && (
                  <div className="inline-flex items-center gap-1.5 mt-3 rounded-full bg-[#c98320]/25 border border-[#f0c06c]/50 px-3.5 py-1 text-xs font-bold text-[#ffd78c]">
                    <Flame className="w-4 h-4 fill-[#f0a830] text-[#f0a830]" />
                    <span>{currentRoundResult.streak} in a row!</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="rounded-2xl bg-[#0b1324]/80 border border-[#d4af37]/25 p-3.5">
                  <div className="text-[11px] uppercase tracking-wider text-[#efe2c4]/65">
                    Total Score
                  </div>
                  <div className="font-mono text-2xl font-extrabold text-[#f3dc92] mt-0.5">
                    {currentRoundResult.score.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#0b1324]/80 border border-[#d4af37]/25 p-3.5">
                  <div className="text-[11px] uppercase tracking-wider text-[#efe2c4]/65">
                    Current Rank
                  </div>
                  <div className="font-mono text-2xl font-extrabold text-[#faf3e3] mt-0.5">
                    #{currentRoundResult.rank}
                    <span className="text-xs font-normal text-[#efe2c4]/55">
                      /{currentRoundResult.total_players}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div
              key={`reveal-miss-${game.current_question_index}`}
              className="glass-card relative overflow-hidden rounded-3xl p-7 text-center space-y-5 border-[#e07b87]/45 animate-miss-shake"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 -top-12 h-44 animate-miss-glow"
                style={{
                  background:
                    'radial-gradient(ellipse at top, rgba(192, 57, 75, 0.34) 0%, rgba(166, 45, 61, 0.1) 50%, transparent 78%)',
                }}
              />

              <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-full border-2 border-[#e07b87]/60 animate-miss-ripple"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-full border border-[#ff9aa6]/45 animate-miss-ripple"
                  style={{ animationDelay: '160ms' }}
                />
                <div className="relative w-16 h-16 rounded-full bg-[#a62d3d]/30 border-2 border-[#e07b87]/75 flex items-center justify-center shadow-[0_0_24px_rgba(192,57,75,0.35)] animate-miss-icon">
                  {currentRoundResult.answered ? (
                    <XCircle className="w-9 h-9 text-[#ff9aa6]" />
                  ) : (
                    <Clock className="w-9 h-9 text-[#ff9aa6]" />
                  )}
                </div>
              </div>

              <div className="relative">
                <p className="text-xs uppercase tracking-[0.22em] text-[#ff9aa6] font-bold">
                  {currentRoundResult.answered ? 'Not Quite!' : 'Out of Time'}
                </p>
                <h2 className="font-display text-2xl font-bold text-[#faf3e3] mt-1">
                  Correct Answer:
                </h2>
                <p className="mt-2 rounded-2xl bg-[#d4af37]/15 border border-[#d4af37]/45 px-4 py-3 text-base font-bold text-[#f3dc92]">
                  {currentQuestion.options[currentQuestion.correctIndex]}
                </p>
              </div>

              <div className="relative grid grid-cols-2 gap-3 pt-2">
                <div className="rounded-2xl bg-[#0b1324]/80 border border-[#d4af37]/25 p-3.5">
                  <div className="text-[11px] uppercase tracking-wider text-[#efe2c4]/65">
                    Total Score
                  </div>
                  <div className="font-mono text-2xl font-extrabold text-[#f3dc92] mt-0.5">
                    {currentRoundResult.score.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#0b1324]/80 border border-[#d4af37]/25 p-3.5">
                  <div className="text-[11px] uppercase tracking-wider text-[#efe2c4]/65">
                    Current Rank
                  </div>
                  <div className="font-mono text-2xl font-extrabold text-[#faf3e3] mt-0.5">
                    #{currentRoundResult.rank}
                    <span className="text-xs font-normal text-[#efe2c4]/55">
                      /{currentRoundResult.total_players}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )
        ) : game.status === 'leaderboard' ? (
          <div className="glass-card rounded-3xl p-7 text-center space-y-5 animate-pop-in">
            <Trophy className="w-12 h-12 text-[#e5c158] mx-auto" />
            <div>
              <p className="text-xs uppercase tracking-[0.22em] text-[#f3dc92] font-bold">
                Standings Update
              </p>
              <h2 className="font-display text-3xl font-bold text-[#faf3e3] mt-1">
                {displayResult ? `You're in #${displayResult.rank} Place!` : 'Check the Big Screen!'}
              </h2>
              {displayResult && (
                <p className="font-mono text-2xl font-extrabold gold-text-gradient mt-2">
                  {displayResult.score.toLocaleString()} points
                </p>
              )}
            </div>
            <p className="text-sm text-[#efe2c4]/70">
              Get ready — the next question is coming up!
            </p>
          </div>
        ) : (
          <div className="glass-card rounded-3xl p-7 text-center space-y-5 animate-pop-in">
            <div className="w-18 h-18 rounded-full bg-[#d4af37]/20 border-2 border-[#f3dc92] flex items-center justify-center mx-auto">
              {displayResult && displayResult.rank <= 3 ? (
                <Crown className="w-10 h-10 text-[#f3dc92] fill-[#d4af37]" />
              ) : (
                <Sparkles className="w-9 h-9 text-[#f3dc92]" />
              )}
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.22em] text-[#f3dc92] font-bold">
                Happy 50th Anniversary!
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold gold-text-gradient mt-1">
                {displayResult
                  ? displayResult.rank === 1
                    ? '1st Place Champion!'
                    : `Finished #${displayResult.rank} of ${displayResult.total_players}`
                  : 'Thanks for Playing!'}
              </h2>
              {displayResult && (
                <p className="font-mono text-3xl font-extrabold text-[#faf3e3] mt-3">
                  {displayResult.score.toLocaleString()} <span className="text-base text-[#f3dc92]">pts</span>
                </p>
              )}
            </div>
            <p className="text-sm text-[#efe2c4]/75">
              Thank you for celebrating 50 golden years with {EVENT_CONFIG.coupleNames}!
            </p>
            <button
              type="button"
              onClick={onLeave}
              className="w-full btn-gold rounded-2xl py-3.5 text-base cursor-pointer"
            >
              Join Another Round
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
