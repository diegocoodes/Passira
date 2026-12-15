export const permissionLabels = {
  'dashboard.view': 'Consultar indicadores operacionais',
  'finance.view': 'Consultar valores e relatórios financeiros',
  'orders.view': 'Consultar pedidos para atendimento',
  'orders.create': 'Cadastrar pedidos manuais',
  'orders.accept': 'Aceitar pedidos',
  'orders.prepare': 'Iniciar preparação',
  'orders.ready': 'Marcar pedido pronto',
  'orders.dispatch': 'Despachar pedidos',
  'orders.complete': 'Finalizar pedidos',
  'orders.cancel': 'Cancelar pedidos',
  'orders.payment': 'Registrar recebimento de pagamento',
  'orders.print': 'Imprimir via autorizada',
  'orders.reprint': 'Solicitar reimpressão',
  'kitchen.view': 'Consultar fila da cozinha',
  'customers.view': 'Consultar clientes para atendimento',
  'customers.write': 'Cadastrar clientes e endereços',
  'catalog.view': 'Consultar catálogo operacional',
  'catalog.manage': 'Gerenciar cardápio e disponibilidade',
  'delivery.manage': 'Gerenciar regiões e taxas',
  'hours.manage': 'Gerenciar horários',
  'automation.manage': 'Gerenciar automações',
  'store.pause': 'Pausar e retomar pedidos',
  'printers.manage': 'Gerenciar impressoras e agentes',
  'printing.view': 'Consultar fila de impressão',
  'employees.manage': 'Gerenciar funcionários',
  'settings.manage': 'Gerenciar estabelecimento',
  'content.manage': 'Gerenciar conteúdo da loja',
  'logs.view': 'Consultar registros administrativos',
  'expenses.manage': 'Gerenciar despesas existentes',
  'profile.password': 'Alterar a própria senha',
} as const;

export type PermissionKey = keyof typeof permissionLabels;
export const roleSlugs = ['ADMIN', 'MANAGER', 'ATTENDANT', 'KITCHEN'] as const;
export type RoleSlug = typeof roleSlugs[number];
export const roleLabels: Record<RoleSlug, string> = { ADMIN: 'Administrador', MANAGER: 'Gerente', ATTENDANT: 'Atendente', KITCHEN: 'Cozinha' };
const operation: PermissionKey[] = ['orders.view', 'orders.create', 'orders.accept', 'orders.prepare', 'orders.ready', 'orders.dispatch', 'orders.complete', 'orders.cancel', 'orders.payment', 'orders.print', 'orders.reprint', 'customers.view', 'customers.write', 'catalog.view', 'profile.password'];
export const rolePermissions: Record<RoleSlug, readonly PermissionKey[]> = {
  ADMIN: Object.keys(permissionLabels) as PermissionKey[],
  MANAGER: [...operation, 'dashboard.view', 'catalog.manage', 'delivery.manage', 'hours.manage', 'automation.manage', 'store.pause', 'printers.manage', 'printing.view', 'logs.view'],
  ATTENDANT: ['orders.view', 'orders.create', 'orders.accept', 'orders.dispatch', 'orders.complete', 'orders.print', 'orders.reprint', 'customers.view', 'customers.write', 'catalog.view', 'profile.password'],
  KITCHEN: ['kitchen.view', 'orders.prepare', 'orders.ready', 'orders.print', 'profile.password'],
};
export const systemRoleId = (slug: RoleSlug) => `role-${slug.toLowerCase()}`;
export const systemPermissionId = (key: PermissionKey) => `permission-${key}`;
