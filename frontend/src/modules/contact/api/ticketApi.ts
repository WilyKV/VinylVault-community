import apiClient from '@/shared/api/client';
import type {
  Ticket,
  TicketReply,
  CreateTicketRequest,
  ReplyTicketRequest,
  TicketsListResponse,
} from '@/shared/types/ticket';

export const ticketApi = {
  /**
   * Create a new support ticket
   */
  async createTicket(request: CreateTicketRequest): Promise<Ticket> {
    const response = await apiClient.post<Ticket>('/api/tickets', request);
    return response.data;
  },

  /**
   * Get list of user's tickets
   */
  async getTickets(page: number = 1, limit: number = 20): Promise<TicketsListResponse> {
    const response = await apiClient.get<TicketsListResponse>('/api/tickets', {
      params: { page, limit },
    });
    return response.data;
  },

  /**
   * Get a specific ticket with all replies
   */
  async getTicket(id: number): Promise<Ticket> {
    const response = await apiClient.get<Ticket>(`/api/tickets/${id}`);
    return response.data;
  },

  /**
   * Reply to a ticket
   */
  async replyToTicket(id: number, message: string): Promise<TicketReply> {
    const request: ReplyTicketRequest = { message };
    const response = await apiClient.post<TicketReply>(`/api/tickets/${id}/reply`, request);
    return response.data;
  },
};
