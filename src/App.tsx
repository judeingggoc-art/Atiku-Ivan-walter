import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Pause,
  Play,
  RotateCcw,
  ShoppingBag,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CoinIcon, HoverboardIcon, PowerUpIcon, RailRunnerLogo } from './components/GameIcons';
import { RailRunnerEngine } from './game/engine';
import { BOARD_STYLES, RUNNER_SKINS, type HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  score: 0,
  highScore: 0,
  isNewRecord: false,
  coins: 0,
  totalCoins: 0,
  distance: 0,
  speed: 22,
  multiplier: 1,
  hoverboards: 3,
  boardActive: false,
  boardRemaining: 0,
  boardDuration: 25,
  chaserDanger: 0,
  activePowerUps: [],
  deathReason: null,
  muted: false,
  selectedBoard: 'sunset',
  selectedSkin: 'cobalt',
  unlockedBoards: ['sunset'],
  unlockedSkins: ['cobalt'],
  webglError: false,
};

const POWERUP_LABELS: Record<'magnet' | 'jetpack' | 'sneakers' | 'multiplier', string> = {
  magnet: 'Magnet',
  jetpack: 'Jetpack',
  sneakers: 'Jump Boost',
  multiplier: '2x Score',
};

const POWERUP_COLORS: Record<'magnet' | 'jetpack' | 'sneakers' | 'multiplier', string> = {
  magnet: 'bg-rose-500',
  jetpack: 'bg-orange-500',
  sneakers: 'bg-emerald-500',
  multiplier: 'bg-sky-500',
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RailRunnerEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [shopOpen, setShopOpen] = useState(false);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    const engine = new RailRunnerEngine(mount, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = () => {
    setShopOpen(false);
    engineRef.current?.startGame();
  };

  const deathText =
    hud.deathReason === 'train'
      ? 'Hit an oncoming train'
      : hud.deathReason === 'caught'
        ? 'Caught by the inspector'
        : 'Clipped a track barrier';

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-sky-300 text-white">
      {/* Isolated WebGL canvas mount — React HUD state updates never recreate the scene */}
      <div ref={canvasMountRef} className="absolute inset-0 z-0" />

      {/* Fallback message only if WebGL context is lost */}
      {hud.webglError && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-900/95 p-6 text-center">
          <div>
            <h2 className="font-display text-3xl font-extrabold tracking-wide text-amber-400">
              Graphics context interrupted
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              Refresh the window to restore the 3D rail yard.
            </p>
          </div>
        </div>
      )}

      {/* TITLE SCREEN OVERLAY — Logo floats over calm upper sky while live 3D runner stays visible */}
      {hud.phase === 'title' && !shopOpen && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-5 sm:p-8">
          {/* Top-right compact audio toggle & wallet readout */}
          <div className="flex items-start justify-between">
            <div className="pointer-events-auto flex items-center gap-3 bg-slate-900/80 px-3.5 py-2 rounded-xl border border-white/15">
              <CoinIcon className="h-5 w-5" />
              <span className="font-display text-2xl font-extrabold tabular-nums leading-none text-amber-300">
                {hud.totalCoins.toLocaleString()}
              </span>
              {hud.highScore > 0 && (
                <>
                  <span aria-hidden="true" className="text-white/40">
                    ·
                  </span>
                  <span className="text-xs font-semibold text-sky-100 tabular-nums">
                    Best {hud.highScore.toLocaleString()}
                  </span>
                </>
              )}
            </div>

            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShopOpen(true)}
                className="flex h-11 items-center gap-2 rounded-xl border border-white/20 bg-slate-900/85 px-4 text-sm font-bold text-white transition-transform hover:bg-slate-800 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShoppingBag className="h-4 w-4 text-amber-300" />
                <span>Gear</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleMute()}
                aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-slate-900/85 text-white transition-transform hover:bg-slate-800 active:scale-95 cursor-pointer"
              >
                {hud.muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {/* Upper-center bespoke SVG title lockup */}
          <div className="flex flex-col items-center -mt-12 sm:-mt-20">
            <RailRunnerLogo className="w-[min(430px,86vw)] drop-shadow-md" />
          </div>

          {/* Bottom-center primary Play CTA + flat control hint */}
          <div className="flex flex-col items-center gap-4 pb-2 sm:pb-4">
            <button
              type="button"
              onClick={handleStart}
              className="pointer-events-auto title-btn-shadow font-display flex h-16 min-w-[220px] items-center justify-center gap-3 rounded-2xl border-[3px] border-slate-950 bg-orange-500 px-10 text-4xl font-extrabold italic tracking-wider text-white transition-colors hover:bg-orange-400 cursor-pointer"
            >
              <Play className="h-7 w-7 fill-current" />
              <span>PLAY</span>
            </button>

            <p className="hud-text-shadow text-center text-xs sm:text-sm font-bold tracking-wide text-white/95">
              A/D or ←/→ Move · W/↑ Jump · S/↓ Roll · Space Board · Esc Pause
            </p>
          </div>
        </div>
      )}

      {/* ACTIVE PLAYING HUD — Unobstructed center playfield */}
      {hud.phase === 'playing' && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-4 sm:p-6">
          {/* Top perimeter bar */}
          <div className="flex items-start justify-between gap-4">
            {/* Top-left Pause / Audio / Hoverboard controls */}
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                aria-label="Pause game"
                className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-slate-900 bg-slate-900/80 text-white transition-colors hover:bg-slate-800 cursor-pointer"
              >
                <Pause className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleMute()}
                aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
                className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-slate-900 bg-slate-900/80 text-white transition-colors hover:bg-slate-800 cursor-pointer"
              >
                {hud.muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.activateHoverboard()}
                disabled={hud.boardActive || hud.hoverboards <= 0}
                aria-label="Activate hoverboard"
                className={`flex h-11 items-center gap-1.5 rounded-xl border-2 px-3 font-display text-xl font-extrabold tabular-nums transition-colors cursor-pointer ${
                  hud.boardActive
                    ? 'border-amber-300 bg-amber-500 text-slate-950'
                    : hud.hoverboards > 0
                      ? 'border-slate-900 bg-slate-900/85 text-amber-300 hover:bg-slate-800'
                      : 'border-slate-800 bg-slate-900/50 text-slate-500 cursor-not-allowed'
                }`}
              >
                <HoverboardIcon className="h-5 w-5" />
                <span>{hud.hoverboards}</span>
              </button>
            </div>

            {/* Top-right Score & Coins */}
            <div className="flex flex-col items-end">
              <div className="flex items-baseline gap-2.5">
                {hud.multiplier > 1 && (
                  <span className="font-display text-2xl font-extrabold italic text-sky-300 hud-text-shadow">
                    2x
                  </span>
                )}
                <span className="font-display text-4xl sm:text-5xl font-extrabold italic tabular-nums leading-none text-white hud-text-shadow">
                  {hud.score.toLocaleString()}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-3 text-sm font-bold text-white hud-text-shadow tabular-nums">
                <span className="flex items-center gap-1.5 text-amber-300">
                  <CoinIcon className="h-4 w-4" />
                  {hud.coins}
                </span>
                <span aria-hidden="true" className="text-white/55">
                  ·
                </span>
                <span>{hud.distance} m</span>
              </div>
            </div>
          </div>

          {/* Bottom area: Active power-up timers + inspector warning + mobile touch buttons */}
          <div className="flex items-end justify-between gap-4">
            <div className="flex flex-col gap-2 w-44">
              {hud.boardActive && (
                <div className="rounded-lg bg-slate-900/85 px-2.5 py-1.5 border border-amber-400/50">
                  <div className="flex items-center justify-between text-[11px] font-bold text-amber-300">
                    <span className="flex items-center gap-1.5">
                      <HoverboardIcon className="h-4 w-4" />
                      Hoverboard
                    </span>
                    <span className="tabular-nums">{Math.ceil(hud.boardRemaining)}s</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-700">
                    <div
                      className="h-full bg-amber-400"
                      style={{ width: `${(hud.boardRemaining / hud.boardDuration) * 100}%` }}
                    />
                  </div>
                </div>
              )}

              {hud.activePowerUps.map((p) => (
                <div
                  key={p.type}
                  className="rounded-lg bg-slate-900/85 px-2.5 py-1.5 border border-white/15"
                >
                  <div className="flex items-center justify-between text-[11px] font-bold text-white">
                    <span className="flex items-center gap-1.5">
                      <PowerUpIcon type={p.type} className="h-4 w-4" />
                      {POWERUP_LABELS[p.type]}
                    </span>
                    <span className="tabular-nums">{Math.ceil(p.remaining)}s</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-700">
                    <div
                      className={`h-full ${POWERUP_COLORS[p.type]}`}
                      style={{ width: `${Math.min(100, (p.remaining / p.duration) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Compact mobile thumb controls (swipe also works everywhere) */}
            <div className="pointer-events-auto grid grid-cols-3 gap-1.5 sm:hidden">
              <div />
              <button
                type="button"
                aria-label="Jump"
                onClick={() => engineRef.current?.triggerJump()}
                className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/25 bg-slate-900/75 text-white active:bg-orange-500"
              >
                <ChevronUp className="h-6 w-6" />
              </button>
              <div />
              <button
                type="button"
                aria-label="Move left"
                onClick={() => engineRef.current?.moveLane(-1)}
                className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/25 bg-slate-900/75 text-white active:bg-orange-500"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button
                type="button"
                aria-label="Roll"
                onClick={() => engineRef.current?.triggerRoll()}
                className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/25 bg-slate-900/75 text-white active:bg-orange-500"
              >
                <ChevronDown className="h-6 w-6" />
              </button>
              <button
                type="button"
                aria-label="Move right"
                onClick={() => engineRef.current?.moveLane(1)}
                className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/25 bg-slate-900/75 text-white active:bg-orange-500"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            </div>

            {/* Subtle inspector chase alert on stumble */}
            {hud.chaserDanger > 0 && (
              <div className="hidden sm:block rounded-lg bg-red-600/90 border border-red-300/40 px-3 py-1.5 text-xs font-extrabold tracking-wide text-white">
                Inspector close behind
              </div>
            )}
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {hud.phase === 'paused' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/65 p-4">
          <div className="w-full max-w-xs rounded-2xl border-2 border-white/15 bg-slate-900 p-6 text-center shadow-2xl">
            <h2 className="font-display text-4xl font-extrabold italic tracking-wide text-white">
              PAUSED
            </h2>
            <p className="mt-1 text-sm font-semibold text-slate-300 tabular-nums">
              {hud.score.toLocaleString()} pts · {hud.coins} coins
            </p>
            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                className="title-btn-shadow flex h-12 items-center justify-center gap-2 rounded-xl border-2 border-slate-950 bg-orange-500 font-display text-2xl font-extrabold tracking-wide text-white hover:bg-orange-400 cursor-pointer"
              >
                <Play className="h-5 w-5 fill-current" />
                <span>Resume</span>
              </button>
              <button
                type="button"
                onClick={handleStart}
                className="secondary-btn-shadow flex h-11 items-center justify-center gap-2 rounded-xl border border-white/15 bg-slate-800 text-sm font-bold text-white hover:bg-slate-700 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Restart</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToTitle()}
                className="flex h-10 items-center justify-center rounded-xl text-sm font-semibold text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                Title Screen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER MODAL */}
      {hud.phase === 'gameover' && !shopOpen && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/65 p-4">
          <div className="w-full max-w-sm rounded-2xl border-2 border-white/15 bg-slate-900 p-6 text-center shadow-2xl">
            {hud.isNewRecord ? (
              <p className="text-xs font-extrabold uppercase tracking-widest text-amber-300">
                New High Score
              </p>
            ) : (
              <p className="text-xs font-bold text-rose-400">{deathText}</p>
            )}
            <h2 className="mt-1 font-display text-5xl font-extrabold italic leading-none text-white tabular-nums">
              {hud.score.toLocaleString()}
            </h2>

            <div className="mt-5 grid grid-cols-3 divide-x divide-white/10 rounded-xl bg-slate-800/80 py-3">
              <div>
                <div className="text-[11px] font-semibold text-slate-400">Distance</div>
                <div className="mt-0.5 font-display text-2xl font-extrabold text-white tabular-nums">
                  {hud.distance}m
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-slate-400">Coins</div>
                <div className="mt-0.5 flex items-center justify-center gap-1 font-display text-2xl font-extrabold text-amber-300 tabular-nums">
                  <CoinIcon className="h-4 w-4" />
                  {hud.coins}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-slate-400">Best</div>
                <div className="mt-0.5 font-display text-2xl font-extrabold text-sky-300 tabular-nums">
                  {hud.highScore.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                onClick={handleStart}
                className="title-btn-shadow flex h-13 items-center justify-center gap-2 rounded-xl border-2 border-slate-950 bg-orange-500 font-display text-3xl font-extrabold italic tracking-wide text-white hover:bg-orange-400 cursor-pointer"
              >
                <RotateCcw className="h-5 w-5" />
                <span>Play Again</span>
              </button>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setShopOpen(true)}
                  className="secondary-btn-shadow flex h-11 items-center justify-center gap-2 rounded-xl border border-white/15 bg-slate-800 text-sm font-bold text-amber-300 hover:bg-slate-700 cursor-pointer"
                >
                  <ShoppingBag className="h-4 w-4" />
                  <span>Gear</span>
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.returnToTitle()}
                  className="secondary-btn-shadow flex h-11 items-center justify-center rounded-xl border border-white/15 bg-slate-800 text-sm font-bold text-white hover:bg-slate-700 cursor-pointer"
                >
                  Menu
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* GEAR / SHOP DRAWER (boards, outfits, hoverboard refills using earned coins) */}
      {shopOpen && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/70 p-4">
          <div className="w-full max-w-md rounded-2xl border-2 border-white/15 bg-slate-900 p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-3xl font-extrabold italic tracking-wide text-white">
                GEAR &amp; BOARDS
              </h2>
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1.5 font-display text-2xl font-extrabold tabular-nums text-amber-300">
                  <CoinIcon className="h-5 w-5" />
                  {hud.totalCoins.toLocaleString()}
                </span>
                <button
                  type="button"
                  onClick={() => setShopOpen(false)}
                  aria-label="Close gear menu"
                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-white hover:bg-slate-700 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Hoverboard refill */}
            <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-800 p-3">
              <div className="flex items-center gap-3">
                <HoverboardIcon className="h-8 w-8" />
                <div>
                  <div className="text-sm font-bold text-white">Hoverboard</div>
                  <div className="text-xs text-slate-300 tabular-nums">
                    Owned: {hud.hoverboards} · Blocks one crash
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={hud.totalCoins < 30}
                onClick={() => engineRef.current?.buyHoverboards(1, 30)}
                className="flex h-9 items-center gap-1 rounded-lg bg-amber-400 px-3 text-xs font-extrabold text-slate-950 hover:bg-amber-300 disabled:opacity-40 cursor-pointer"
              >
                <CoinIcon className="h-3.5 w-3.5" />
                <span>30</span>
              </button>
            </div>

            {/* Runner Outfits */}
            <div className="mt-4">
              <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                Outfits
              </div>
              <div className="grid grid-cols-2 gap-2">
                {RUNNER_SKINS.map((skin) => {
                  const unlocked = hud.unlockedSkins.includes(skin.id);
                  const selected = hud.selectedSkin === skin.id;
                  return (
                    <button
                      key={skin.id}
                      type="button"
                      onClick={() => engineRef.current?.selectOrBuySkin(skin.id)}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-orange-400 bg-slate-800'
                          : 'border-white/10 bg-slate-800/60 hover:bg-slate-800'
                      }`}
                    >
                      <span className="flex items-center gap-2 text-sm font-bold text-white">
                        <span
                          className="h-4 w-4 rounded-sm border border-white/30"
                          style={{ backgroundColor: skin.cssSwatch }}
                        />
                        {skin.name}
                      </span>
                      <span className="text-xs font-bold tabular-nums text-amber-300">
                        {selected ? 'On' : unlocked ? 'Use' : skin.cost}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Hoverboard Designs */}
            <div className="mt-4">
              <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                Board Styles
              </div>
              <div className="grid grid-cols-2 gap-2">
                {BOARD_STYLES.map((board) => {
                  const unlocked = hud.unlockedBoards.includes(board.id);
                  const selected = hud.selectedBoard === board.id;
                  return (
                    <button
                      key={board.id}
                      type="button"
                      onClick={() => engineRef.current?.selectOrBuyBoard(board.id)}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-amber-400 bg-slate-800'
                          : 'border-white/10 bg-slate-800/60 hover:bg-slate-800'
                      }`}
                    >
                      <span className="flex items-center gap-2 text-sm font-bold text-white">
                        <span
                          className="h-4 w-4 rounded-sm border border-white/30"
                          style={{ backgroundColor: board.cssSwatch }}
                        />
                        {board.name}
                      </span>
                      <span className="text-xs font-bold tabular-nums text-amber-300">
                        {selected ? 'On' : unlocked ? 'Use' : board.cost}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
