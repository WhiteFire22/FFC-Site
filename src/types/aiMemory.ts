export interface ConversationSnippet {
  id: string;
  timestamp: string;
  userQuery: string;
  assistantSummary: string;
  topic?: 'order_status' | 'sizing' | 'shipping' | 'product_inquiry' | 'return_guarantee' | 'bundle_kit' | 'general';
  keyEntities?: string[];
}

export interface UserAiPreferences {
  topSize?: string;
  hoodieSize?: string;
  fitPreference?: string; // e.g. 'oversized', 'regular'
  favoriteCategories?: string[];
  customNotes?: string[];
}

export interface OrderStatusContext {
  lastOrderNumber?: string;
  lastOrderStatus?: string;
  lastOrderDate?: string;
  lastOrderItems?: string;
  carrier?: string;
  lastUpdated?: string;
}

export interface AiChatMemory {
  id: string; // 'user_${uid}' or 'session_${sessionId}'
  userId?: string | null;
  sessionId: string;
  userEmail?: string | null;
  preferences: UserAiPreferences;
  orderStatusContext?: OrderStatusContext;
  conversationSnippets: ConversationSnippet[];
  updatedAt: string;
  createdAt: string;
}

export interface AiMemoryPayload {
  previousSnippets?: ConversationSnippet[];
  userPreferences?: UserAiPreferences;
  orderStatusContext?: OrderStatusContext;
}
