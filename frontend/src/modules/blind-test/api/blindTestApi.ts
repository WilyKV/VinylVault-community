import apiClient from '@/shared/api/client';
import type { BlindTest, BlindTestPlaylist, CreateBlindTestRequest, BlindTestScoreRequest, UpdateBlindTestRequest, AddTeamRequest, AddPlayerRequest } from '@/shared/types/blindTest';
import type { VinylRecord } from '@/shared/types/vinyl';

// Base URL for unauthenticated requests

export const blindTestApi = {
  /**
   * Get all blind tests for the current user
   */
  async list(): Promise<BlindTest[]> {
    const response = await apiClient.get('/api/blind-tests');
    return response.data;
  },

  /**
   * Get playable vinyls (with Deezer previews) for blind test creation
   */
  async getPlayableVinyls(): Promise<VinylRecord[]> {
    const response = await apiClient.get('/api/blind-tests/playable-vinyls');
    return response.data;
  },

  /**
   * Get excluded vinyls (without Deezer previews) with reasons
   */
  async getExcludedVinyls(): Promise<Array<{ vinyl: VinylRecord; reason: string }>> {
    const response = await apiClient.get('/api/blind-tests/excluded-vinyls');
    return response.data;
  },

  /**
   * Get available admin playlists for blind test creation
   */
  async getPlaylists(): Promise<BlindTestPlaylist[]> {
    const response = await apiClient.get('/api/blind-tests/playlists');
    return response.data;
  },

  /**
   * Create a new blind test
   */
  async create(request: CreateBlindTestRequest): Promise<BlindTest> {
    const response = await apiClient.post('/api/blind-tests', request);
    return response.data;
  },

  /**
   * Get blind test details
   */
  async get(id: number): Promise<BlindTest> {
    const response = await apiClient.get(`/api/blind-tests/${id}`);
    return response.data;
  },

  /**
   * Start the blind test (move to round 1 without revealing)
   */
  async start(id: number): Promise<BlindTest> {
    const response = await apiClient.patch(`/api/blind-tests/${id}/start`);
    return response.data;
  },

  /**
   * Reveal the current round
   */
  async reveal(id: number): Promise<BlindTest> {
    const response = await apiClient.patch(`/api/blind-tests/${id}/reveal`);
    return response.data;
  },

  /**
   * Score the current round for a team
   */
  async score(id: number, request: BlindTestScoreRequest): Promise<BlindTest> {
    const response = await apiClient.patch(`/api/blind-tests/${id}/score`, request);
    return response.data;
  },

  /**
   * Advance to the next round
   */
  async next(id: number): Promise<BlindTest> {
    const response = await apiClient.patch(`/api/blind-tests/${id}/next`);
    return response.data;
  },

  /**
   * Skip the current round without scoring
   */
  async skip(id: number): Promise<BlindTest> {
    const response = await apiClient.patch(`/api/blind-tests/${id}/skip`);
    return response.data;
  },

  /**
   * Update blind test settings (name, timer)
   */
  async updateSettings(id: number, request: UpdateBlindTestRequest): Promise<BlindTest> {
    const response = await apiClient.patch(`/api/blind-tests/${id}`, request);
    return response.data;
  },

  /**
   * Add a team to a blind test
   */
  async addTeam(id: number, request: AddTeamRequest): Promise<BlindTest> {
    const response = await apiClient.post(`/api/blind-tests/${id}/teams`, request);
    return response.data;
  },

  /**
   * Finish a blind test
   */
  async finish(id: number): Promise<BlindTest> {
    const response = await apiClient.patch(`/api/blind-tests/${id}/finish`);
    return response.data;
  },

  /**
   * Pause a blind test
   */
  async pause(id: number): Promise<BlindTest> {
    const response = await apiClient.patch(`/api/blind-tests/${id}/pause`);
    return response.data;
  },

  /**
   * Resume a paused blind test
   */
  async resume(id: number): Promise<BlindTest> {
    const response = await apiClient.patch(`/api/blind-tests/${id}/resume`);
    return response.data;
  },

  /**
   * Add a player to a team
   */
  async addPlayer(id: number, teamName: string, request: AddPlayerRequest): Promise<BlindTest> {
    const response = await apiClient.post(`/api/blind-tests/${id}/teams/${encodeURIComponent(teamName)}/players`, request);
    return response.data;
  },

  /**
   * Get public blind test view (no auth required)
   */
  async getPublic(token: string): Promise<BlindTest> {
    const response = await apiClient.get(`/api/blind-tests/public/${token}`);
    return response.data;
  },

  /**
   * Join a team in a public blind test (no auth required)
   */
  async joinTeamPublic(token: string, teamName: string, playerName: string): Promise<BlindTest> {
    const response = await apiClient.post(`/api/blind-tests/public/${token}/join`, {
      teamName,
      playerName,
    });
    return response.data;
  },

  /**
   * Edit a player's name
   */
  async editPlayer(id: number, teamName: string, playerName: string, newName: string): Promise<BlindTest> {
    const response = await apiClient.patch(`/api/blind-tests/${id}/teams/${encodeURIComponent(teamName)}/players/${encodeURIComponent(playerName)}`, { newName });
    return response.data;
  },

  /**
   * Delete a player from a team
   */
  async deletePlayer(id: number, teamName: string, playerName: string): Promise<BlindTest> {
    const response = await apiClient.delete(`/api/blind-tests/${id}/teams/${encodeURIComponent(teamName)}/players/${encodeURIComponent(playerName)}`);
    return response.data;
  },

  /**
   * Move a player to another team
   */
  async movePlayer(id: number, teamName: string, playerName: string, toTeam: string): Promise<BlindTest> {
    const response = await apiClient.patch(`/api/blind-tests/${id}/teams/${encodeURIComponent(teamName)}/players/${encodeURIComponent(playerName)}/move`, { toTeam });
    return response.data;
  },

  /**
   * Update team settings (maxPlayers, locked)
   */
  async updateTeamSettings(id: number, teamName: string, settings: { maxPlayers?: number | null; locked?: boolean }): Promise<BlindTest> {
    const response = await apiClient.patch(`/api/blind-tests/${id}/teams/${encodeURIComponent(teamName)}/settings`, settings);
    return response.data;
  },

  /**
   * Update auto-reveal/auto-advance settings
   */
  async updateAutoSettings(id: number, settings: { autoReveal?: boolean; autoAdvance?: boolean; autoAdvanceSeconds?: number }): Promise<BlindTest> {
    const response = await apiClient.patch(`/api/blind-tests/${id}/auto-settings`, settings);
    return response.data;
  },

  /**
   * Submit a guess as a QR player (no auth)
   */
  async submitGuessPublic(token: string, data: { teamName: string; playerName: string; foundTitle: boolean; foundArtist: boolean }): Promise<BlindTest> {
    const response = await apiClient.post(`/api/blind-tests/public/${token}/guess`, data);
    return response.data;
  },

  /**
   * Send a reaction as a QR player (no auth)
   */
  async sendReactionPublic(token: string, data: { teamName: string; playerName: string; emoji: string }): Promise<BlindTest> {
    const response = await apiClient.post(`/api/blind-tests/public/${token}/reaction`, data);
    return response.data;
  },

  /**
   * Rename a team
   */
  async renameTeam(id: number, teamName: string, newName: string): Promise<BlindTest> {
    const response = await apiClient.patch(`/api/blind-tests/${id}/teams/${encodeURIComponent(teamName)}`, { newName });
    return response.data;
  },

  /**
   * Delete a team
   */
  async deleteTeam(id: number, teamName: string): Promise<BlindTest> {
    const response = await apiClient.delete(`/api/blind-tests/${id}/teams/${encodeURIComponent(teamName)}`);
    return response.data;
  },

  /**
   * Set a team's absolute score
   */
  async setTeamScore(id: number, teamName: string, score: number): Promise<BlindTest> {
    const response = await apiClient.patch(`/api/blind-tests/${id}/teams/${encodeURIComponent(teamName)}/score`, { score });
    return response.data;
  },

  async autoRevealPublic(token: string): Promise<BlindTest> {
    const response = await apiClient.post(`/api/blind-tests/public/${token}/auto-reveal`);
    return response.data;
  },

  /**
   * Remove a round from the blind test
   */
  async removeRound(id: number, roundId: number): Promise<BlindTest> {
    const response = await apiClient.delete(`/api/blind-tests/${id}/rounds/${roundId}`);
    return response.data;
  },

  /**
   * Delete a blind test
   */
  async delete(id: number): Promise<void> {
    await apiClient.delete(`/api/blind-tests/${id}`);
  },
};
