export interface AiTrainingPair {
  id: string;
  userQuery: string;
  idealReply: string;
  category: 'order_status' | 'shipping' | 'sizing' | 'returns' | 'discounts' | 'products' | 'general';
  keywords: string[];
  isActive: boolean;
  source: 'admin_studio' | 'in_chat_learning' | 'system_default';
  createdAt: string;
  updatedAt: string;
}

export interface AiTrainingRule {
  id: string;
  title: string;
  rule: string;
  isActive: boolean;
  category?: string;
}

export interface AiCustomerOrderSummary {
  id: string;
  date?: string;
  status: string;
  total: number;
  itemCount: number;
  itemsSummary: string;
  trackingNumber?: string;
  carrier?: string;
}

export interface AiCustomerContext {
  isAuthenticated: boolean;
  email?: string;
  displayName?: string;
  recentOrders?: AiCustomerOrderSummary[];
}

export interface AiTrainingConfig {
  systemPersona: string;
  toneGuidance: string;
  orderStatusGuidance: string;
  rules: AiTrainingRule[];
  pairs: AiTrainingPair[];
  allowInChatLearning: boolean;
  lastTrainedAt: string;
}
