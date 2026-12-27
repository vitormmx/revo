export type TTeam = {
  id: string;
  name: string;
  short: string;
  color: string;
  logo: string;
};

export type TMatch = {
  a: string;
  b: string;
  sa?: number;
  sb?: number;
  live?: boolean;
};

export type TSwissStage = {
  id: 'stage1' | 'stage2' | 'stage3';
  label: string;
  type: 'swiss';
  status: 'completed' | 'live' | 'upcoming';
  locked: boolean;
  teams: string[];
  rounds: Record<string, TMatch[]>;
  results: {
    threeZero: string[];
    advancing: string[];
    twoThree: string[];
    oneThree: string[];
    zeroThree: string[];
  };
};

export type TPlayoffsStage = {
  id: 'playoffs';
  label: string;
  type: 'bracket';
  status: 'completed' | 'live' | 'upcoming';
  locked: boolean;
  teams: string[];
  results: {
    qf: (string | null)[];
    sf: (string | null)[];
    champion: string | null;
  };
};

export type TStage = TSwissStage | TPlayoffsStage;

export type TUserStagePick = {
  threeZero?: string[];
  advancing?: string[];
  zeroThree?: string[];
  qf?: (string | null)[];
  sf?: (string | null)[];
  champion?: string | null;
};

export type TUserPickRecord = {
  userId: string;
  userName: string;
  avatarUrl?: string | null;
  stages: Record<string, TUserStagePick>;
  updatedAt: number;
};

export type TLeaderboardRow = {
  userId: string;
  userName: string;
  avatarUrl?: string | null;
  points: number;
  hits30: number;
  hitsAdv: number;
  hits03: number;
  challenges: number;
  coin: string;
  updatedAt: number;
};

export type TPickemStateV2 = {
  ok: boolean;
  tournament: {
    id: string;
    eventId: number;
    name: string;
    subtitle: string;
    hltvUrl: string;
  };
  teams: Record<string, TTeam>;
  stages: Record<string, TStage>;
  picks: Record<string, TUserPickRecord>;
  leaderboard: TLeaderboardRow[];
  lastSyncAt: number;
};

export type TSlotKey = 'threeZero' | 'advancing' | 'zeroThree';

export const SLOT_LIMITS: Record<TSlotKey, number> = {
  threeZero: 2,
  advancing: 6,
  zeroThree: 2
};

export const CHALLENGES = [
  'Ative sua moeda antes do fim do torneio',
  'Faça todos os palpites da 1ª Fase',
  'Acerte cinco palpites da 1ª Fase',
  'Faça todos os palpites da 2ª Fase',
  'Acerte cinco palpites da 2ª Fase',
  'Faça todos os palpites da 3ª Fase',
  'Acerte cinco palpites da 3ª Fase',
  'Faça todos os palpites do Mata-Mata',
  'Acerte dois palpites das Quartas',
  'Acerte um palpite da Semifinal',
  'Acerte o Campeão da Grande Final'
];

// Fantasy (Cartola CS2) Types
export type TFantasyRole = 'AWPer' | 'Rifler' | 'IGL' | 'Entry' | 'Lurker';

export type TFantasyPlayer = {
  id: string;
  photoUrl?: string;
  nick: string;
  teamId: string;
  role: TFantasyRole | string;
  price: number;
  points: number;
  scoreStatus?: 'awaiting_stats' | 'awaiting_score' | 'scored';
  demoStats?: { maps: number; kills: number; deaths: number; assists: number };
  rating?: number;
};

export type TFantasyConfig = {
  budget: number;
  rosterSize: number;
  maxPerTeam: number;
  captainMultiplier: number;
  locked: boolean;
};

export type TFantasyLineup = {
  userId: string;
  userName: string;
  avatarUrl?: string | null;
  playerIds: string[];
  captainId: string;
  totalCost?: number;
  updatedAt: number;
};

export type TFantasyLeaderboardRow = {
  userId: string;
  userName: string;
  avatarUrl?: string | null;
  points: number;
  playerIds: string[];
  captainId: string;
  totalCost?: number;
  updatedAt?: number;
};

export type TFantasyState = {
  ok: boolean;
  config?: TFantasyConfig;
  players: TFantasyPlayer[];
  teams?: Record<string, TTeam>;
  lineups: Record<string, TFantasyLineup>;
  leaderboard: TFantasyLeaderboardRow[];
  updatedAt?: number;
};

export const DEFAULT_FANTASY_BUDGET = 1_000_000;
export const DEFAULT_FANTASY_MAX_PLAYERS = 5;
export const DEFAULT_FANTASY_MAX_PER_TEAM = 2;

export const FANTASY_ROLES: TFantasyRole[] = [
  'AWPer',
  'Rifler',
  'IGL',
  'Entry',
  'Lurker'
];
