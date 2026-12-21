import { VinylRecord } from './vinyl';

export type BlindTestStatus = 'created' | 'in_progress' | 'finished';
export type BlindTestGameMode = 'solo' | 'shared' | 'freestyle';

export interface BlindTestRound {
  id: number;
  roundNumber: number;
  audioUrl: string | null;
  isRevealed: boolean;
  vinyl: VinylRecord | null;
  externalTitle: string | null;
  externalArtist: string | null;
  externalCoverUrl: string | null;
  deezerTrackId: number | null;
  trackTitle: string | null;
  trackArtist: string | null;
}

export interface BlindTestPlayer {
  name: string;
  joinedViaQr: boolean;
}

export interface BlindTestTeamSettings {
  maxPlayers?: number | null;
  locked?: boolean;
}

export interface BlindTestPlayerGuess {
  foundTitle: boolean;
  foundArtist: boolean;
}

export interface BlindTestReaction {
  playerName: string;
  teamName: string;
  emoji: string;
  timestamp: number;
}

export interface BlindTest {
  id: number;
  name: string;
  status: BlindTestStatus;
  gameMode: BlindTestGameMode;
  timerSeconds: number | null;
  teams: string[];
  scores: Record<string, number>;
  players: Record<string, BlindTestPlayer[]>;
  shareToken: string | null;
  revealDurationSeconds: number | null;
  currentRound: number;
  totalRounds: number;
  rounds: BlindTestRound[];
  createdAt: string;
  finishedAt: string | null;
  teamSettings: Record<string, BlindTestTeamSettings>;
  playerGuesses: Record<string, Record<string, BlindTestPlayerGuess>>;
  reactions: BlindTestReaction[];
  autoReveal: boolean;
  autoAdvance: boolean;
  autoAdvanceSeconds: number | null;
  isPaused: boolean;
  pausedAt: string | null;
}

export interface CreateBlindTestRequest {
  name: string;
  teams: string[];
  vinylIds: number[];
  gameMode?: BlindTestGameMode;
  timerSeconds?: number | null;
  playlistId?: number | null;
  players?: Record<string, string[]>;
  revealDurationSeconds?: number | null;
}

export interface UpdateBlindTestRequest {
  name?: string;
  timerSeconds?: number | null;
}

export interface AddTeamRequest {
  teamName: string;
}

export interface AddPlayerRequest {
  playerName: string;
}

export interface BlindTestScoreRequest {
  teamName: string;
  points: number;
}

export interface BlindTestPlaylist {
  id: number;
  name: string;
  description: string | null;
  coverUrl: string | null;
  trackCount: number;
}
