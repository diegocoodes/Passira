export const logCategories = { access: 'Acessos', orders: 'Pedidos', products: 'Produtos', expenses: 'Despesas', settings: 'Configurações', system: 'Sistema' } as const;
export const logLevels = { info: 'Informação', warning: 'Atenção', error: 'Erro' } as const;
export const logActions = {
  'integration.oauth_started': ['settings', 'Autorização Cardápio Web iniciada'],
  'integration.connected': ['settings', 'Cardápio Web conectado'],
  'integration.failed': ['settings', 'Falha na integração Cardápio Web'],
  'integration.refreshed': ['settings', 'Credenciais Cardápio Web renovadas'],
  'integration.disconnected': ['settings', 'Cardápio Web desconectado'],
  'integration.checked': ['settings', 'Conexão Cardápio Web verificada'],
  'orders.payment_confirmed':['orders','Recebimento confirmado pela equipe'],
  'automation.saved': ['settings', 'Regras de atendimento atualizadas'],
  'store.paused': ['settings', 'Atendimento pausado'],
  'store.resumed': ['settings', 'Atendimento retomado'],
  'orders.auto_accepted': ['orders', 'Pedido aceito automaticamente'],
  'customers.created': ['orders', 'Cliente operacional cadastrado'],
  'customers.address_saved': ['orders', 'Endereço operacional cadastrado'],
  'hours.saved': ['settings','Horários atualizados'],
  'delivery.zone_saved': ['settings','Bairro salvo'],
  'delivery.mode_changed': ['settings','Atendimento por bairros alterado'],
  'delivery.csv_imported': ['settings','Bairros importados'],
  'delivery.legacy_imported': ['settings','Regi?es anteriores importadas'],
  'access.login': ['access', 'Entrada no painel'],
  'access.login_failed': ['access', 'Tentativa de acesso recusada'],
  'access.logout': ['access', 'Saída do painel'],
  'access.password_changed': ['access', 'Senha administrativa alterada'],
  'access.password_rejected': ['access', 'Alteração de senha recusada'],
  'employees.created': ['access', 'Funcionário cadastrado'],
  'employees.updated': ['access', 'Dados e acesso de funcionário alterados'],
  'employees.password_reset': ['access', 'Senha de funcionário redefinida'],
  'employees.sessions_revoked': ['access', 'Sessões de funcionário encerradas'],
  'orders.created': ['orders', 'Pedido recebido'],
  'orders.status_changed': ['orders', 'Etapa do pedido alterada'],
  'printing.manual_requested': ['orders', 'Comanda manual solicitada'],
  'products.created': ['products', 'Produto criado'],
  'products.updated': ['products', 'Produto atualizado'],
  'products.deleted': ['products', 'Produto excluído'],
  'expenses.created': ['expenses', 'Despesa cadastrada'],
  'expenses.deleted': ['expenses', 'Despesa excluída'],
  'settings.delivery_updated': ['settings', 'Taxas de entrega e custos atualizados'],
  'settings.content_updated': ['settings', 'Conteúdo da loja atualizado'],
  'system.request_failed': ['system', 'Falha em uma solicitação'],
  'system.request_blocked': ['system', 'Solicitação bloqueada'],
  'system.logs_exported': ['system', 'Registros exportados'],
} as const;
export type LogAction = keyof typeof logActions;
export type LogCategory = keyof typeof logCategories;
export type LogLevel = keyof typeof logLevels;
export type LogEntry = { id: string; createdAt: string; level: LogLevel; category: LogCategory; action: LogAction; summary: string; actorEmail: string | null; entityId: string | null; requestId: string | null; details: Record<string, unknown> };
export type LogsPage = { entries: LogEntry[]; total: number; nextCursor: string | null };
