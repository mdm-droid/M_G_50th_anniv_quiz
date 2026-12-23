import { useEffect, useState, type FormEvent } from 'react';
import { Crown, Heart, MonitorPlay, Sparkles, ArrowRight } from 'lucide-react';
import { EVENT_CONFIG } from '../data/questions';
import { backend } from '../lib/backend';
import { sound } from '../lib/sound';
import type { PlayerSession } from '../types/quiz';

interface LandingViewProps {
  initialCode?: string;
  existingSession: PlayerSession | null;
  onJoined: (session: PlayerSession) => void;
  onResumeExisting: () => void;
  onGoHost: () => void;
}

export function LandingView({
  initialCode = '',
  existingSession,
  onJoined,
  onResumeExisting,
  onGoHost,
}: LandingViewProps) {
  const [code, setCode] = useState(initialCode.toUpperCase().slice(0, 4));
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    if (initialCode) {
      setCode(initialCode.toUpperCase().slice(0, 4));
    }
  }, [initialCode]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanCode = code.trim().toUpperCase();
    const cleanName = name.trim();

    if (cleanCode.length !== 4) {
      setError('Please enter the 4-letter room code shown on the big screen.');
      return;
    }
    if (!cleanName) {
      setError('Please enter your name so we can show you on the leaderboard!');
      return;
    }

    setJoining(true);
    sound.unlock();
    try {
      const session = await backend.joinGame(cleanCode, cleanName);
      onJoined(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join game. Please try again.');
    } finally {
      setJoining(false);
    }
  };

  return (
    <main className="relative z-10 min-h-[100dvh] flex flex-col items-center justify-center px-4 py-8 sm:py-12">
      {backend.mode === 'demo' && (
        <div className="mb-5 max-w-xl w-full rounded-xl border border-[#d4af37]/40 bg-[#162542]/90 px-4 py-2.5 text-center text-xs sm:text-sm text-[#f3dc92]">
          <strong>Local Preview Mode:</strong> Supabase keys aren&apos;t set in <code>.env</code> yet. Open{' '}
          <button type="button" onClick={onGoHost} className="underline font-semibold hover:text-white">
            Host Big Screen
          </button>{' '}
          in another tab to test live!
        </div>
      )}

      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
        {/* Left Column: Golden 50th Anniversary Showcase + Hero Photo */}
        <section className="lg:col-span-6 flex flex-col items-center lg:items-start text-center lg:text-left animate-pop-in">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#d4af37]/45 bg-[#d4af37]/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#f3dc92] mb-4">
            <Sparkles className="w-3.5 h-3.5 text-[#e5c158]" />
            <span>{EVENT_CONFIG.yearsSpan}</span>
            <Sparkles className="w-3.5 h-3.5 text-[#e5c158]" />
          </div>

          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-[1.1] gold-text-gradient">
            {EVENT_CONFIG.coupleNames}
          </h1>
          <p className="font-display italic text-xl sm:text-2xl text-[#faf3e3] mt-1">
            {EVENT_CONFIG.milestoneTitle} Trivia
          </p>
          <p className="text-sm sm:text-base text-[#efe2c4]/80 mt-3 max-w-md">
            {EVENT_CONFIG.subtitle}
          </p>

          {/* Ornate Gold-Framed Landing Photo */}
          <div className="mt-6 w-full max-w-md">
            <div className="p-2 rounded-2xl bg-gradient-to-br from-[#f3dc92]/70 via-[#d4af37]/40 to-[#8c6918]/70 shadow-2xl">
              <div className="relative overflow-hidden rounded-xl bg-[#0e192d] aspect-[4/3] flex items-center justify-center">
                {!imgFailed ? (
                  <img
                    src={EVENT_CONFIG.heroImagePath}
                    alt={`${EVENT_CONFIG.coupleNames} — ${EVENT_CONFIG.milestoneTitle}`}
                    onError={() => setImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#162542] via-[#101c33] to-[#0a1120]">
                    <div className="w-20 h-20 rounded-full border-2 border-[#d4af37]/70 bg-[#d4af37]/12 flex items-center justify-center shadow-lg mb-3">
                      <span className="font-display text-3xl font-bold gold-text-gradient">50</span>
                    </div>
                    <p className="font-display text-lg text-[#faf3e3]">Golden Anniversary</p>
                    <p className="text-xs text-[#efe2c4]/60 mt-1 flex items-center gap-1.5">
                      <Heart className="w-3.5 h-3.5 text-[#d4af37] fill-[#d4af37]" />
                      Fifty Years of Love
                      <Heart className="w-3.5 h-3.5 text-[#d4af37] fill-[#d4af37]" />
                    </p>
                  </div>
                )}
                <div className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-inset ring-[#f3dc92]/30" />
              </div>
            </div>
          </div>
        </section>

        {/* Right Column: Join Game Card */}
        <section className="lg:col-span-6 w-full max-w-md mx-auto animate-pop-in">
          <div className="glass-card rounded-3xl p-6 sm:p-8">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#faf3e3]">
                  Join the Quiz
                </h2>
                <p className="text-sm text-[#efe2c4]/75 mt-1">
                  Enter the room code from the TV screen
                </p>
              </div>
              <div className="w-11 h-11 rounded-2xl bg-[#d4af37]/15 border border-[#d4af37]/35 flex items-center justify-center">
                <Crown className="w-5 h-5 text-[#e5c158]" />
              </div>
            </div>

            {existingSession && (!initialCode || initialCode.toUpperCase() === existingSession.code) && (
              <div className="mb-5 rounded-2xl border border-[#d4af37]/45 bg-[#d4af37]/12 p-4">
                <p className="text-xs uppercase tracking-wider text-[#f3dc92] font-semibold">
                  Active Game Found
                </p>
                <p className="text-sm text-[#faf3e3] mt-1">
                  Rejoin room <strong className="font-mono tracking-widest">{existingSession.code}</strong> as{' '}
                  <strong>{existingSession.playerName}</strong>?
                </p>
                <button
                  type="button"
                  onClick={onResumeExisting}
                  className="mt-3 w-full btn-gold rounded-xl py-2.5 px-4 text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Rejoin Game</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="room-code" className="block text-xs font-semibold uppercase tracking-wider text-[#f3dc92] mb-1.5">
                  Room Code
                </label>
                <input
                  id="room-code"
                  type="text"
                  inputMode="text"
                  autoCapitalize="characters"
                  autoComplete="off"
                  maxLength={4}
                  placeholder="ABCD"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4))}
                  className="w-full rounded-2xl bg-[#0b1324]/90 border border-[#d4af37]/35 focus:border-[#e5c158] focus:ring-2 focus:ring-[#d4af37]/30 outline-none px-4 py-3.5 text-center font-mono text-2xl font-bold tracking-[0.35em] text-[#faf3e3] placeholder:text-[#efe2c4]/25 uppercase"
                />
              </div>

              <div>
                <label htmlFor="player-name" className="block text-xs font-semibold uppercase tracking-wider text-[#f3dc92] mb-1.5">
                  Your Name
                </label>
                <input
                  id="player-name"
                  type="text"
                  autoComplete="name"
                  maxLength={24}
                  placeholder="e.g. Aunt Linda or Cousin Jake"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-2xl bg-[#0b1324]/90 border border-[#d4af37]/35 focus:border-[#e5c158] focus:ring-2 focus:ring-[#d4af37]/30 outline-none px-4 py-3.5 text-base font-medium text-[#faf3e3] placeholder:text-[#efe2c4]/35"
                />
              </div>

              {error && (
                <div className="rounded-xl bg-[#a62d3d]/25 border border-[#e07b87]/45 px-4 py-3 text-sm text-[#ffd6dc]">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={joining}
                className="w-full btn-gold rounded-2xl py-4 px-6 text-base sm:text-lg flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{joining ? 'Joining...' : 'Join the Celebration'}</span>
                {!joining && <ArrowRight className="w-5 h-5" />}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-[#d4af37]/20 flex items-center justify-between text-xs text-[#efe2c4]/65">
              <span>Faster correct answers earn more points!</span>
              <button
                type="button"
                onClick={onGoHost}
                className="inline-flex items-center gap-1.5 text-[#f3dc92] hover:text-white font-semibold transition-colors cursor-pointer"
              >
                <MonitorPlay className="w-3.5 h-3.5" />
                <span>Host Screen</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
