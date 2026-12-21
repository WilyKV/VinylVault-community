import apiClient from '@/shared/api/client';
import type { VotePoll, CreateVotePollRequest, CastVoteRequest } from '@/shared/types/votePoll';

export const votePollApi = {
  async list(): Promise<VotePoll[]> {
    const response = await apiClient.get('/api/vote-polls');
    return response.data;
  },

  async create(request: CreateVotePollRequest): Promise<VotePoll> {
    const response = await apiClient.post('/api/vote-polls', request);
    return response.data;
  },

  async get(id: number): Promise<VotePoll> {
    const response = await apiClient.get(`/api/vote-polls/${id}`);
    return response.data;
  },

  async update(id: number, data: { title?: string; description?: string | null }): Promise<VotePoll> {
    const response = await apiClient.patch(`/api/vote-polls/${id}`, data);
    return response.data;
  },

  async delete(id: number): Promise<void> {
    await apiClient.delete(`/api/vote-polls/${id}`);
  },

  async close(id: number): Promise<VotePoll> {
    const response = await apiClient.patch(`/api/vote-polls/${id}/close`);
    return response.data;
  },

  // Public endpoints (no auth)
  async getPublic(token: string): Promise<VotePoll> {
    const response = await apiClient.get(`/vote/${token}`);
    return response.data;
  },

  async castVote(token: string, request: CastVoteRequest): Promise<VotePoll> {
    const response = await apiClient.post(`/vote/${token}/cast`, request);
    return response.data;
  },

  async checkVoted(token: string, fingerprint: string): Promise<{ hasVoted: boolean }> {
    const response = await apiClient.post(`/vote/${token}/check`, { fingerprint });
    return response.data;
  },
};
