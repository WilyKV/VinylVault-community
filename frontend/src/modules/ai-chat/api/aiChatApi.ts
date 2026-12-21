import apiClient from '@/shared/api/client';

export interface AiSuggestion {
  artist: string;
  title: string;
  year: number | null;
  reason: string;
}

export interface AiPreferences {
  count: number;
  decade: string | null;
  region: 'france' | 'europe' | 'international' | null;
}

export interface AiBudgetInfo {
  usedCents: number;
  budgetCents: number | null;
  percentage: number;
  remaining: number | null;
  creditsTotal: number | null;
  creditsUsed: number;
}

export interface AiChoice {
  label: string;
  value: string;
}

export interface AiChatResponse {
  message: string;
  suggestions: AiSuggestion[];
  preferences?: AiPreferences;
  choices?: AiChoice[];
  budgetInfo?: AiBudgetInfo;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export const aiChatApi = {
  async sendMessage(message: string, conversationHistory: ChatMessage[]): Promise<AiChatResponse> {
    const response = await apiClient.post<AiChatResponse>('/api/ai-chat/message', {
      message,
      conversationHistory,
    });
    return response.data;
  },

  async getUsage(): Promise<AiBudgetInfo> {
    const response = await apiClient.get<AiBudgetInfo>('/api/ai-chat/usage');
    return response.data;
  },
};
