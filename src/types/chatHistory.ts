export interface ChatHistoryDoc {
  id?: string;
  userId: string;
  role: 'user' | 'assistant';
  text: string;
  userMessage?: string;
  assistantReply?: string;
  replyToId?: string | null;
  createdAt?: any;
  timestamp?: string;
}

export interface RestoredChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: Date;
  isOrderLookup?: boolean;
}
