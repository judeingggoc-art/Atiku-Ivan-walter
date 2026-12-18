export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type PowerUpType = 'magnet' | 'jetpack' | 'sneakers' | 'multiplier' | 'hoverboard';

export interface ActivePowerUp {
  type: Exclude<PowerUpType, 'hoverboard'>;
  remaining: number;
  duration: number;
}

export interface BoardStyle {
  id: string;
  name: string;
  primaryColor: number;
  accentColor: number;
  cssSwatch: string;
  cost: number;
}

export interface RunnerSkin {
  id: string;
  name: string;
  hoodieColor: number;
  capColor: number;
  shoeColor: number;
  cssSwatch: string;
  cost: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  highScore: number;
  isNewRecord: boolean;
  coins: number;
  totalCoins: number;
  distance: number;
  speed: number;
  multiplier: number;
  hoverboards: number;
  boardActive: boolean;
  boardRemaining: number;
  boardDuration: number;
  chaserDanger: number; // 0..1 proximity of inspector
  activePowerUps: ActivePowerUp[];
  deathReason: 'train' | 'barrier' | 'caught' | null;
  muted: boolean;
  selectedBoard: string;
  selectedSkin: string;
  unlockedBoards: string[];
  unlockedSkins: string[];
  webglError: boolean;
}

export const BOARD_STYLES: BoardStyle[] = [
  { id: 'sunset', name: 'Sunset Flame', primaryColor: 0xff5a1f, accentColor: 0xffd166, cssSwatch: '#ff5a1f', cost: 0 },
  { id: 'aqua', name: 'Harbor Surge', primaryColor: 0x06b6d4, accentColor: 0x0f172a, cssSwatch: '#06b6d4', cost: 120 },
  { id: 'volt', name: 'Street Volt', primaryColor: 0x84cc16, accentColor: 0x1e293b, cssSwatch: '#84cc16', cost: 250 },
  { id: 'chrome', name: 'Metro Chrome', primaryColor: 0xe2e8f0, accentColor: 0xef4444, cssSwatch: '#cbd5e1', cost: 400 },
];

export const RUNNER_SKINS: RunnerSkin[] = [
  { id: 'cobalt', name: 'Classic Crew', hoodieColor: 0x2563eb, capColor: 0xef4444, shoeColor: 0xfacc15, cssSwatch: '#2563eb', cost: 0 },
  { id: 'coral', name: 'Coral Dash', hoodieColor: 0xf43f5e, capColor: 0x1e293b, shoeColor: 0xf8fafc, cssSwatch: '#f43f5e', cost: 150 },
  { id: 'mint', name: 'Parkway Mint', hoodieColor: 0x10b981, capColor: 0xf59e0b, shoeColor: 0x0f172a, cssSwatch: '#10b981', cost: 300 },
  { id: 'gold', name: 'Golden Tag', hoodieColor: 0xf59e0b, capColor: 0x1e293b, shoeColor: 0xef4444, cssSwatch: '#f59e0b', cost: 500 },
];

export const TRACK = {
  LANE_WIDTH: 3.1,
  LANES: [-3.1, 0, 3.1] as const,
  TRAIN_WIDTH: 2.55,
  TRAIN_HEIGHT: 3.35,
  TRAIN_LENGTH: 13.5,
  RAMP_LENGTH: 7.5,
  BARRIER_LOW_HEIGHT: 1.15,
  BARRIER_HIGH_CLEARANCE: 1.38,
  BARRIER_HIGH_TOP: 3.45,
  BARRIER_FULL_HEIGHT: 2.6,
  JETPACK_HEIGHT: 7.2,
  GRAVITY: 46,
  JUMP_VELOCITY: 16.4,
  SUPER_JUMP_VELOCITY: 22.8,
  BASE_SPEED: 22,
  MAX_SPEED: 46,
  HOVERBOARD_DURATION: 25,
  POWERUP_DURATION: 11,
};

export interface SaveData {
  highScore: number;
  totalCoins: number;
  hoverboards: number;
  selectedBoard: string;
  selectedSkin: string;
  unlockedBoards: string[];
  unlockedSkins: string[];
  muted: boolean;
}

const SAVE_KEY = 'rail-runner-save-v1';

const DEFAULT_SAVE: SaveData = {
  highScore: 0,
  totalCoins: 0,
  hoverboards: 3,
  selectedBoard: 'sunset',
  selectedSkin: 'cobalt',
  unlockedBoards: ['sunset'],
  unlockedSkins: ['cobalt'],
  muted: false,
};

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return { ...DEFAULT_SAVE };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      highScore: typeof parsed.highScore === 'number' && Number.isFinite(parsed.highScore) ? Math.max(0, Math.floor(parsed.highScore)) : 0,
      totalCoins: typeof parsed.totalCoins === 'number' && Number.isFinite(parsed.totalCoins) ? Math.max(0, Math.floor(parsed.totalCoins)) : 0,
      hoverboards: typeof parsed.hoverboards === 'number' && Number.isFinite(parsed.hoverboards) ? Math.max(0, Math.floor(parsed.hoverboards)) : 3,
      selectedBoard: typeof parsed.selectedBoard === 'string' ? parsed.selectedBoard : 'sunset',
      selectedSkin: typeof parsed.selectedSkin === 'string' ? parsed.selectedSkin : 'cobalt',
      unlockedBoards: Array.isArray(parsed.unlockedBoards) && parsed.unlockedBoards.length > 0 ? parsed.unlockedBoards : ['sunset'],
      unlockedSkins: Array.isArray(parsed.unlockedSkins) && parsed.unlockedSkins.length > 0 ? parsed.unlockedSkins : ['cobalt'],
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { ...DEFAULT_SAVE };
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or sandbox errors
  }
}
