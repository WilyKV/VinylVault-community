import { VinylRecord } from './vinyl';

export type VotePollStatus = 'active' | 'closed';

export interface VotePollVinyl {
  id: number;
  vinyl: VinylRecord;
  sortOrder: number;
  voteCount: number;
}

export interface VotePoll {
  id: number;
  token: string;
  title: string;
  description: string | null;
  status: VotePollStatus;
  vinyls: VotePollVinyl[];
  voteCounts: Record<number, number>;
  totalVotes: number;
  publicUrl: string;
  createdAt: string;
  closedAt: string | null;
}

export interface CreateVotePollRequest {
  title: string;
  description?: string;
  vinylIds: number[];
}

export interface CastVoteRequest {
  vinylId: number;
  fingerprint: string;
}
