export enum TicketStatus {
  OPEN = 'open',
  IN_PROGRESS = 'in_progress',
  RESOLVED = 'resolved',
  CLOSED = 'closed',
}

export enum TicketCategory {
  BUG = 'bug',
  QUESTION = 'question',
  SUBSCRIPTION = 'subscription',
  OTHER = 'other',
}

export interface TicketReply {
  id: number;
  authorId: number | null;
  authorEmail: string | null;
  authorDisplayName: string | null;
  message: string;
  isAdminReply: boolean;
  createdAt: string;
}

export interface Ticket {
  id: number;
  userId: number;
  userEmail: string;
  subject: string;
  message: string;
  status: TicketStatus;
  category: TicketCategory;
  replies: TicketReply[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateTicketRequest {
  subject: string;
  message: string;
  category: TicketCategory;
}

export interface ReplyTicketRequest {
  message: string;
}

export interface TicketsListResponse {
  tickets: Ticket[];
  total: number;
  page: number;
  limit: number;
}
