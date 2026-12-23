import { useEffect, useState } from 'react';
import { GoldSparkles } from './components/GoldSparkles';
import { HostView } from './components/HostView';
import { LandingView } from './components/LandingView';
import { PlayerView } from './components/PlayerView';
import type { PlayerSession } from './types/quiz';

const PLAYER_SESSION_KEY = 'golden50_player_session_v1';

type RouteState =
  | { view: 'landing'; prefillCode: string }
  | { view: 'host' }
  | { view: 'play' };

function parseHash(): RouteState {
  const hash = window.location.hash.replace(/^#/, '');
  if (hash === '/host' || hash.startsWith('/host/')) {
    return { view: 'host' };
  }
  const playMatch = hash.match(/^\/play(?:\/([A-Za-z0-9]{1,6}))?/i);
  if (playMatch) {
    return { view: 'landing', prefillCode: (playMatch[1] ?? '').toUpperCase() };
  }
  return { view: 'landing', prefillCode: '' };
}

function loadSavedPlayerSession(): PlayerSession | null {
  try {
    const raw = localStorage.getItem(PLAYER_SESSION_KEY);
    return raw ? (JSON.parse(raw) as PlayerSession) : null;
  } catch {
    return null;
  }
}

export function App() {
  const [route, setRoute] = useState<RouteState>(() => parseHash());
  const [savedSession, setSavedSession] = useState<PlayerSession | null>(() => loadSavedPlayerSession());
  const [activePlayer, setActivePlayer] = useState<PlayerSession | null>(() => {
    const initial = parseHash();
    const saved = loadSavedPlayerSession();
    // Auto-resume seamlessly if the player refreshes mid-game on their active room URL
    if (saved && initial.view === 'landing' && initial.prefillCode === saved.code) {
      return saved;
    }
    return null;
  });

  useEffect(() => {
    const onHashChange = () => {
      const next = parseHash();
      setRoute(next);
      if (next.view === 'host') {
        setActivePlayer(null);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateHash = (hash: string) => {
    if (window.location.hash !== hash) {
      window.location.hash = hash;
    } else {
      setRoute(parseHash());
    }
  };

  const handleJoined = (session: PlayerSession) => {
    localStorage.setItem(PLAYER_SESSION_KEY, JSON.stringify(session));
    setSavedSession(session);
    setActivePlayer(session);
    window.location.hash = `#/play/${session.code}`;
    setRoute({ view: 'play' });
  };

  const handleLeavePlayer = () => {
    localStorage.removeItem(PLAYER_SESSION_KEY);
    setSavedSession(null);
    setActivePlayer(null);
    navigateHash('#/');
  };

  return (
    <div className="relative min-h-[100dvh] overflow-x-hidden">
      <GoldSparkles />

      {route.view === 'host' ? (
        <HostView onBackHome={() => navigateHash('#/')} />
      ) : activePlayer ? (
        <PlayerView session={activePlayer} onLeave={handleLeavePlayer} />
      ) : (
        <LandingView
          initialCode={route.view === 'landing' ? route.prefillCode : ''}
          existingSession={savedSession}
          onJoined={handleJoined}
          onResumeExisting={() => {
            if (savedSession) {
              setActivePlayer(savedSession);
              setRoute({ view: 'play' });
            }
          }}
          onGoHost={() => navigateHash('#/host')}
        />
      )}
    </div>
  );
}

export default App;
