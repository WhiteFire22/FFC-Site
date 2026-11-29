export interface DiscordNotificationConfig {
  webhookUrl: string;
  enabled: boolean;
  notifyOnPaidOrders: boolean;
  notifyOnTestOrders: boolean;
  includeCustomerEmail: boolean;
  includeCustomerAddress: boolean;
  includeItemsList: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export interface DiscordStatusResponse {
  success: boolean;
  configured: boolean;
  source: 'env' | 'database' | 'none';
  maskedWebhookUrl?: string | null;
  enabled?: boolean;
}

export interface DiscordTestResult {
  success: boolean;
  message: string;
  statusCode?: number;
  error?: string;
}
