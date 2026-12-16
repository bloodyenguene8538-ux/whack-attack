import { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, RotateCcw, Play, Pause, Trophy, Clock3, Zap, Home } from 'lucide-react';

const ROUND_SECONDS = 30;
const HOLES = 9;
const MAX_LEADERBOARD = 10;
const LEADERBOARD_KEY = 'whack-attack-leaderboard';
const PLAYER_NAME_KEY = 'whack-attack-player-name';

const DEFAULT_LEADERBOARD = [
  { id: 'default-1', name: 'MightyMole', score: 220, mode: 'hard', createdAt: 1 },
  { id: 'default-2', name: 'WhackWizard', score: 195, mode: 'hard', createdAt: 2 },
  { id: 'default-3', name: 'BombDodger', score: 170, mode: 'medium', createdAt: 3 },
  { id: 'default-4', name: 'HammerHero', score: 150, mode: 'medium', createdAt: 4 },
  { id: 'default-5', name: 'QuickPaws', score: 130, mode: 'medium', createdAt: 5 },
  { id: 'default-6', name: 'MeadowAce', score: 110, mode: 'hard', createdAt: 6 },
  { id: 'default-7', name: 'SunnyTap', score: 90, mode: 'easy', createdAt: 7 },
  { id: 'default-8', name: 'BurrowBoss', score: 75, mode: 'medium', createdAt: 8 },
  { id: 'default-9', name: 'CloverKid', score: 55, mode: 'easy', createdAt: 9 },
  { id: 'default-10', name: 'SleepyHamster', score: 40, mode: 'easy', createdAt: 10 }
];

function normalizeLeaderboard(entries) {
  return [...entries]
    .filter(entry => entry && typeof entry.name === 'string' && Number.isFinite(entry.score))
    .sort((a, b) => b.score - a.score || (a.createdAt || 0) - (b.createdAt || 0))
    .slice(0, MAX_LEADERBOARD);
}

function loadLeaderboard() {
  try {
    const raw = JSON.parse(localStorage.getItem(LEADERBOARD_KEY) || '[]');
    const saved = Array.isArray(raw) ? normalizeLeaderboard(raw) : [];
    if (saved.length >= MAX_LEADERBOARD) return saved;
    const savedIds = new Set(saved.map(entry => entry.id));
    const fillers = DEFAULT_LEADERBOARD.filter(entry => !savedIds.has(entry.id));
    return normalizeLeaderboard([...saved, ...fillers]);
  } catch {
    return DEFAULT_LEADERBOARD;
  }
}

const DIFFICULTY_MODES = {
  easy: {
    label: 'EASY',
    tagline: '🐢 Chill pace · Fewer bombs (−5 pts)',
    baseInterval: 820,
    intervalStep: 26,
    minInterval: 440,
    baseBomb: 0.10,
    bombStep: 0.012,
    maxBomb: 0.22,
    baseBurst: 0.0,
    burstStep: 0.02,
    maxBurst: 0.20,
    baseLife: 5,
    minLife: 3,
    bombPenalty: 5
  },
  medium: {
    label: 'MEDIUM',
    tagline: '⚡ Arcade pace · Watch for bombs (−10 pts)',
    baseInterval: 660,
    intervalStep: 30,
    minInterval: 320,
    baseBomb: 0.18,
    bombStep: 0.02,
    maxBomb: 0.36,
    baseBurst: 0.10,
    burstStep: 0.045,
    maxBurst: 0.48,
    baseLife: 4,
    minLife: 2,
    bombPenalty: 10
  },
  hard: {
    label: 'HARD',
    tagline: '🔥 Turbo speed · Bomb storm (−15 pts)',
    baseInterval: 540,
    intervalStep: 34,
    minInterval: 230,
    baseBomb: 0.26,
    bombStep: 0.028,
    maxBomb: 0.50,
    baseBurst: 0.22,
    burstStep: 0.055,
    maxBurst: 0.72,
    baseLife: 3,
    minLife: 2,
    bombPenalty: 15
  }
};

function DifficultyBar({ value, onChange }) {
  return (
    <div className="difficulty-bar" role="group" aria-label="Select difficulty">
      {Object.entries(DIFFICULTY_MODES).map(([key, cfg]) => (
        <button
          key={key}
          type="button"
          className={`difficulty-option ${key} ${value === key ? 'active' : ''}`}
          onClick={() => onChange(key)}
          aria-pressed={value === key}
        >
          {cfg.label}
        </button>
      ))}
    </div>
  );
}

function Leaderboard({ entries, highlightId }) {
  const rankBadge = index => {
    if (index === 0) return '🥇';
    if (index === 1) return '🥈';
    if (index === 2) return '🥉';
    return `#${index + 1}`;
  };

  return (
    <div className="leaderboard-card">
      <div className="leaderboard-header">
        <span><Trophy size={15} fill="currentColor" /> TOP 10 LEADERBOARD</span>
        <span>SCORE</span>
      </div>
      {entries.length === 0 ? (
        <p className="leaderboard-empty">No scores yet. Finish a round and add your name!</p>
      ) : (
        <ol className="leaderboard-list">
          {entries.map((entry, index) => (
            <li key={entry.id} className={`leaderboard-row ${entry.id === highlightId ? 'highlight' : ''}`}>
              <span className="lb-rank">{rankBadge(index)}</span>
              <span className="lb-name">{entry.name}</span>
              <span className={`lb-mode ${entry.mode || 'medium'}`}>
                {DIFFICULTY_MODES[entry.mode]?.label || 'MEDIUM'}
              </span>
              <b className="lb-score">{entry.score}</b>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function randomInt(max) {
  return Math.floor(Math.random() * max);
}

function App() {
  const [screen, setScreen] = useState('home');
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(() => Number(localStorage.getItem('whack-attack-best') || 0));
  const [combo, setCombo] = useState(0);
  const [soundOn, setSoundOn] = useState(true);
  const [targets, setTargets] = useState([]);
  const [lastHit, setLastHit] = useState(null);
  const [boardShake, setBoardShake] = useState(false);
  const [difficulty, setDifficulty] = useState(1);
  const [mode, setMode] = useState('medium');
  const [countdown, setCountdown] = useState(3);
  const [leaderboard, setLeaderboard] = useState(loadLeaderboard);
  const [playerName, setPlayerName] = useState(() => localStorage.getItem(PLAYER_NAME_KEY) || '');
  const [scoreSaved, setScoreSaved] = useState(false);
  const [savedEntryId, setSavedEntryId] = useState(null);
  const modeConfig = DIFFICULTY_MODES[mode];
  const [pausedFrom, setPausedFrom] = useState('playing');
  const audioRef = useRef(null);
  const spawnRef = useRef(null);
  const timerRef = useRef(null);
  const countdownRef = useRef(null);
  const hitClearRef = useRef(null);
  const shakeClearRef = useRef(null);
  const roundToken = useRef(0);
  const scoreRef = useRef(0);

  useEffect(() => { scoreRef.current = score; }, [score]);

  const playTone = useCallback((frequency = 440, duration = 0.08, type = 'sine') => {
    if (!soundOn) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      if (!audioRef.current) audioRef.current = new AudioContext();
      const ctx = audioRef.current;
      if (ctx.state === 'suspended') ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(frequency, ctx.currentTime);
      gain.gain.setValueAtTime(0.11, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {
      // Audio is optional; gameplay works without it.
    }
  }, [soundOn]);

  const clearGameTimers = useCallback(() => {
    window.clearInterval(spawnRef.current);
    window.clearInterval(timerRef.current);
    window.clearInterval(countdownRef.current);
    window.clearTimeout(hitClearRef.current);
    window.clearTimeout(shakeClearRef.current);
  }, []);

  const finishGame = useCallback(() => {
    clearGameTimers();
    setTargets([]);
    setScoreSaved(false);
    setSavedEntryId(null);
    setScreen('over');
    setBest(previous => {
      const next = Math.max(previous, scoreRef.current);
      localStorage.setItem('whack-attack-best', String(next));
      return next;
    });
    playTone(220, 0.28, 'triangle');
  }, [clearGameTimers, playTone]);

  const spawnTarget = useCallback(() => {
    setTargets(current => {
      const aged = current
        .map(t => ({ ...t, life: t.life - 1 }))
        .filter(t => t.life > 0);
      const available = Array.from({ length: HOLES }, (_, i) => i)
        .filter(i => !aged.some(t => t.hole === i));
      if (!available.length) return aged;

      const burstChance = Math.min(modeConfig.maxBurst, modeConfig.baseBurst + difficulty * modeConfig.burstStep);
      const spawnCount = available.length >= 2 && Math.random() < burstChance ? 2 : 1;
      const bombChance = Math.min(modeConfig.maxBomb, modeConfig.baseBomb + difficulty * modeConfig.bombStep);
      const life = Math.max(modeConfig.minLife, modeConfig.baseLife - Math.floor(difficulty / 3));
      const pool = [...available];
      const nextTargets = [];

      for (let i = 0; i < spawnCount && pool.length > 0; i += 1) {
        const pickIndex = randomInt(pool.length);
        const [hole] = pool.splice(pickIndex, 1);
        const type = Math.random() < bombChance ? 'bomb' : 'mole';
        nextTargets.push({ id: `${Date.now()}-${i}-${Math.random()}`, hole, type, life });
      }

      return [...aged, ...nextTargets];
    });
  }, [difficulty, modeConfig]);

  const startRound = useCallback(() => {
    clearGameTimers();
    roundToken.current += 1;
    setScore(0);
    setCombo(0);
    setTimeLeft(ROUND_SECONDS);
    setDifficulty(1);
    setTargets([]);
    setLastHit(null);
    setScoreSaved(false);
    setSavedEntryId(null);
    setCountdown(3);
    setScreen('countdown');
    playTone(520, 0.08);
    countdownRef.current = window.setInterval(() => {
      setCountdown(value => {
        if (value <= 1) {
          window.clearInterval(countdownRef.current);
          setScreen('playing');
          playTone(760, 0.12);
          return 0;
        }
        playTone(520, 0.07);
        return value - 1;
      });
    }, 700);
  }, [clearGameTimers, playTone]);

  useEffect(() => {
    if (screen !== 'playing') return undefined;
    timerRef.current = window.setInterval(() => {
      setTimeLeft(value => {
        if (value <= 1) {
          window.clearInterval(timerRef.current);
          setTimeout(() => finishGame(), 0);
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    spawnRef.current = window.setInterval(
      spawnTarget,
      Math.max(modeConfig.minInterval, modeConfig.baseInterval - difficulty * modeConfig.intervalStep)
    );
    return () => {
      window.clearInterval(timerRef.current);
      window.clearInterval(spawnRef.current);
    };
  }, [screen, difficulty, modeConfig, finishGame, spawnTarget]);

  useEffect(() => {
    if (screen === 'playing') setDifficulty(1 + Math.floor((ROUND_SECONDS - timeLeft) / 3));
  }, [timeLeft, screen]);

  useEffect(() => () => clearGameTimers(), [clearGameTimers]);

  const hitTarget = (target) => {
    if (screen !== 'playing') return;
    setTargets(current => current.filter(t => t.id !== target.id));
    window.clearTimeout(hitClearRef.current);

    if (target.type === 'bomb') {
      setScore(value => Math.max(0, value - modeConfig.bombPenalty));
      setCombo(0);
      setLastHit({ hole: target.hole, type: 'bomb', label: `BOOM! −${modeConfig.bombPenalty}`, key: Date.now() });
      setBoardShake(true);
      window.clearTimeout(shakeClearRef.current);
      shakeClearRef.current = window.setTimeout(() => setBoardShake(false), 360);
      playTone(110, 0.2, 'sawtooth');
    } else {
      const gained = 10 + (combo >= 2 ? 5 : 0);
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      setScore(value => value + gained);
      setLastHit({
        hole: target.hole,
        type: 'mole',
        label: nextCombo >= 3 ? `+${gained} ⚡` : `BONK! +${gained}`,
        key: Date.now()
      });
      playTone(620 + Math.min(combo, 8) * 45, 0.07, 'triangle');
    }

    hitClearRef.current = window.setTimeout(() => setLastHit(null), 460);
  };

  const pauseGame = () => {
    if (screen === 'playing') {
      setPausedFrom('playing');
      setScreen('paused');
      clearGameTimers();
    }
  };

  const resumeGame = () => {
    setScreen('playing');
  };

  const goHome = () => {
    clearGameTimers();
    setTargets([]);
    setScreen('home');
  };

  const saveScoreToLeaderboard = (event) => {
    event.preventDefault();
    const trimmed = playerName.trim();
    if (!trimmed || scoreSaved) return;

    const newEntry = {
      id: `${Date.now()}-${Math.random()}`,
      name: trimmed.slice(0, 20),
      score,
      mode,
      createdAt: Date.now()
    };

    localStorage.setItem(PLAYER_NAME_KEY, newEntry.name);
    setPlayerName(newEntry.name);
    setLeaderboard(current => {
      const updated = normalizeLeaderboard([...current, newEntry]);
      localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(updated));
      return updated;
    });
    setScoreSaved(true);
    setSavedEntryId(newEntry.id);
    playTone(760, 0.12, 'triangle');
  };

  const currentTargets = targets.reduce((acc, target) => {
    acc[target.hole] = target;
    return acc;
  }, {});

  return (
    <main className="page-shell">
      <div className="ambient ambient-one" /><div className="ambient ambient-two" />
      <header className="topbar">
        <button className="brand" onClick={goHome} aria-label="Go to home">
          <span className="brand-icon">🔨</span><span>WHACK<span className="brand-accent">ATTACK!</span></span>
        </button>
        <div className="top-actions">
          <button type="button" className="best-pill best-button" onClick={() => { clearGameTimers(); setTargets([]); setScreen('leaderboard'); }}>
            <Trophy size={17} fill="currentColor" /> TOP 10 · BEST <b>{best}</b>
          </button>
          <button className="icon-button" onClick={() => setSoundOn(v => !v)} aria-label={soundOn ? 'Mute sound' : 'Enable sound'}>
            {soundOn ? <Volume2 size={20} /> : <VolumeX size={20} />}
          </button>
        </div>
      </header>

      {screen === 'home' && (
        <section className="home-screen panel">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-dot" /> QUICK ARCADE FUN</div>
            <h1>READY, SET,<br /><span>WHACK!</span></h1>
            <p className="lead">Those cheeky moles are popping up everywhere. Can you catch them all?</p>
            <div className="howto">
              <div className="howto-item"><span className="howto-emoji">👆</span><span><b>Tap the moles</b><small>+10 points per hit</small></span></div>
              <div className="howto-item"><span className="howto-emoji">💣</span><span><b>Avoid the bombs</b><small>−{modeConfig.bombPenalty} points if you hit one</small></span></div>
              <div className="howto-item"><span className="howto-emoji">⚡</span><span><b>Build your combo</b><small>Bonus points for streaks</small></span></div>
            </div>
            <div className="difficulty-wrap">
              <span className="difficulty-label">CHOOSE YOUR SPEED</span>
              <DifficultyBar value={mode} onChange={setMode} />
              <p className="difficulty-tagline">{modeConfig.tagline}</p>
            </div>
            <div className="home-cta-row">
              <button className="primary-button" onClick={startRound}><Play size={21} fill="currentColor" /> PLAY NOW</button>
              <button type="button" className="secondary-button" onClick={() => setScreen('leaderboard')}><Trophy size={18} /> TOP 10</button>
            </div>
            <p className="tiny-note"><Clock3 size={14} /> 30 seconds · 3 × 3 board · Progressive difficulty</p>
          </div>
          <div className="hero-art">
            <div className="sunburst" />
            <div className="floating-star star-a">✦</div><div className="floating-star star-b">✧</div>
            <div className="hero-mole">🐹</div>
            <div className="speech-bubble">Catch me<br />if you can!</div>
            <div className="hero-ground"><span>🌱</span><span>🌼</span><span>🌱</span></div>
          </div>
        </section>
      )}

      {(screen === 'countdown' || screen === 'playing' || screen === 'paused') && (
        <section className="game-screen">
          <div className="game-heading">
            <div><div className="eyebrow">ARCADE MODE</div><h2>{screen === 'paused' ? 'TAKE A BREATHER' : 'WHACK THOSE MOLES!'}</h2></div>
            <button className="small-ghost" onClick={goHome}><Home size={16} /> EXIT</button>
          </div>
          <div className="hud">
            <div className="hud-card score-card"><span>SCORE</span><b>{score}</b></div>
            <div className={`hud-card timer-card ${timeLeft <= 10 ? 'urgent' : ''}`}><span>TIME LEFT</span><b><Clock3 size={20} /> 00:{String(timeLeft).padStart(2, '0')}</b></div>
            <div className={`hud-card combo-card ${combo >= 3 ? 'hot' : ''}`}><span>{combo >= 3 ? 'STREAK +5 BONUS!' : 'COMBO'}</span><b><Zap size={20} fill="currentColor" /> x{combo}</b></div>
          </div>
          <div className={`board-wrap ${boardShake ? 'shake' : ''}`}>
            <div className="board-label"><span>🌿 MOLE MEADOW</span><span>{modeConfig.label} · LEVEL {Math.ceil(difficulty / 2)}</span></div>
            <div className="time-bar" aria-hidden="true">
              <div
                className={`time-bar-fill ${timeLeft <= 10 ? 'urgent' : ''}`}
                style={{ width: `${(timeLeft / ROUND_SECONDS) * 100}%` }}
              />
            </div>
            <div className="game-board">
              {Array.from({ length: HOLES }, (_, hole) => {
                const target = currentTargets[hole];
                const hit = lastHit?.hole === hole;
                return (
                  <button key={hole} className={`hole ${target ? 'occupied' : ''} ${hit ? 'just-hit' : ''}`} onClick={() => target && hitTarget(target)} aria-label={target ? (target.type === 'bomb' ? 'Hit bomb' : 'Whack mole') : 'Empty hole'}>
                    <span className="hole-shadow" />
                    <span className="hole-rim" />
                    {target && <span className={`character ${target.type === 'bomb' ? 'bomb' : 'mole'}`}>{target.type === 'bomb' ? '💣' : <><span className="mole-ears">●　●</span><span className="mole-face">🐹</span></>}</span>}
                    {hit && <span key={lastHit.key} className={`hit-pop ${lastHit.type}`}>{lastHit.label}</span>}
                  </button>
                );
              })}
            </div>
            <div className="board-grass"><span>🌱</span><span>🍄</span><span>🌱</span><span>🌼</span><span>🌱</span></div>
          </div>
          <div className="game-footer">
            <span>👀 Keep your eyes peeled!</span>
            <button className="pause-button" onClick={pauseGame}><Pause size={17} fill="currentColor" /> PAUSE</button>
          </div>
          {screen === 'countdown' && <div className="overlay"><div className="countdown-number">{countdown || 'GO!'}</div><p>GET READY!</p></div>}
          {screen === 'paused' && <div className="overlay"><div className="modal-card"><div className="modal-emoji">⏸️</div><h2>PAUSED</h2><p>Take your time. The moles can wait.</p><button className="primary-button" onClick={resumeGame}><Play size={18} fill="currentColor" /> RESUME</button><button className="text-button" onClick={startRound}><RotateCcw size={15} /> RESTART ROUND</button></div></div>}
        </section>
      )}

      {screen === 'over' && (
        <section className="result-screen panel">
          <div className="result-confetti">✦　✧　✦　✧　✦</div>
          <div className="result-emoji">{score >= best && score > 0 ? '🏆' : '🐹'}</div>
          <div className="eyebrow">TIME'S UP!</div>
          <h1>{score >= best && score > 0 ? 'NEW HIGH SCORE!' : 'NICE WHACKING!'}</h1>
          <p className="lead">The moles are heading back underground...</p>
          <div className="result-stats">
            <div><span>YOUR SCORE</span><b>{score}</b></div>
            <div><span>BEST SCORE</span><b>{best}</b></div>
            <div><span>FINAL COMBO</span><b>{combo}×</b></div>
          </div>
          {!scoreSaved ? (
            <form className="name-form" onSubmit={saveScoreToLeaderboard}>
              <label htmlFor="player-name-input" className="name-form-label">ENTER YOUR NAME FOR THE LEADERBOARD</label>
              <div className="name-form-row">
                <input
                  id="player-name-input"
                  type="text"
                  maxLength={20}
                  value={playerName}
                  onChange={e => setPlayerName(e.target.value)}
                  placeholder="Your name..."
                  autoFocus
                />
                <button type="submit" className="save-score-button" disabled={!playerName.trim()}>SAVE SCORE</button>
              </div>
            </form>
          ) : (
            <p className="saved-banner">
              {leaderboard.some(entry => entry.id === savedEntryId)
                ? `Added ${playerName} to the Top 10!`
                : `Saved ${playerName}'s score (outside the Top 10 this round).`}
            </p>
          )}
          <Leaderboard entries={leaderboard} highlightId={savedEntryId} />
          <div className="difficulty-wrap result-difficulty">
            <DifficultyBar value={mode} onChange={setMode} />
          </div>
          <button className="primary-button" onClick={startRound}><RotateCcw size={19} /> PLAY AGAIN</button>
          <button className="text-button" onClick={goHome}><Home size={16} /> BACK TO HOME</button>
        </section>
      )}

      {screen === 'leaderboard' && (
        <section className="result-screen panel">
          <div className="result-emoji">🏆</div>
          <div className="eyebrow">HALL OF FAME</div>
          <h1>TOP 10 PLAYERS</h1>
          <p className="lead">Fastest hands in Mole Meadow.</p>
          <Leaderboard entries={leaderboard} highlightId={savedEntryId} />
          <button className="primary-button" onClick={startRound}><Play size={19} fill="currentColor" /> PLAY NOW</button>
          <button className="text-button" onClick={goHome}><Home size={16} /> BACK TO HOME</button>
        </section>
      )}
      <footer className="footer"><span>MADE FOR FUN</span><span>WHACK ATTACK! <b>© 2026</b></span><span>STAY QUICK ⚡</span></footer>
    </main>
  );
}

export default App;