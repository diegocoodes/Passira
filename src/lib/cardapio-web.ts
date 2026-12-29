export type CardapioWebStatus = {
  status: string; environment: string; configured: boolean; available: boolean;
  storeId: string | null; storeName: string | null; connectedAt: string | null;
  lastCheckedAt: string | null; lastSuccessfulConnectionAt: string | null;
  scopes: string[]; error: string | null; canDisconnect: boolean;
  history: { id: string; summary: string; createdAt: string; code: string | null }[];
};
export const cardapioWebStatusLabels: Record<string, string> = {
  NOT_CONFIGURED: 'Não configurado', DISABLED: 'Integração desativada', DISCONNECTED: 'Desconectado',
  CONNECTING: 'Aguardando autorização', CONNECTED: 'Conectado', ERROR: 'Erro de comunicação', REAUTH_REQUIRED: 'Reautenticação necessária',
  REFRESHING: 'Renovando autorização',
};
