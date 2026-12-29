import type { PermissionKey } from './permissions';
export type AdminNavItem = { href: string; title: string; group: string; permission: PermissionKey; icon: 'overview' | 'orders' | 'history' | 'products' | 'users' | 'settings' | 'delivery' | 'expenses' | 'content' | 'logs' | 'kitchen' };
// Only implemented modules belong here. Future modules are registered as they ship.
export const adminNavigation: AdminNavItem[] = [
  { href: '/admin/integracoes/cardapio-web', title: 'Integrações', group: 'CONFIGURAÇÕES', permission: 'settings.manage', icon: 'settings' },
  { href:'/admin/automacao/',title:'Regras de atendimento',group:'CONFIGURAÇÕES',permission:'automation.manage',icon:'settings'},
  { href:'/admin/pausas/',title:'Pausas',group:'OPERAÇÃO',permission:'store.pause',icon:'settings'},
  { href:'/admin/novo-pedido/',title:'Novo pedido',group:'OPERAÇÃO',permission:'orders.create',icon:'orders'},
  { href: '/admin/horarios/', title: 'Horários', group: 'CONFIGURAÇÕES', permission: 'hours.manage', icon: 'settings' },
  { href: '/admin/', title: 'Dashboard', group: 'VISÃO GERAL', permission: 'dashboard.view', icon: 'overview' },
  { href: '/admin/pedidos/', title: 'Central de pedidos', group: 'OPERAÇÃO', permission: 'orders.view', icon: 'orders' },
  { href: '/admin/cozinha/', title: 'Cozinha', group: 'OPERAÇÃO', permission: 'kitchen.view', icon: 'kitchen' },
  { href: '/admin/historico/', title: 'Histórico', group: 'OPERAÇÃO', permission: 'orders.view', icon: 'history' },
  { href: '/admin/produtos/', title: 'Produtos', group: 'CARDÁPIO', permission: 'catalog.manage', icon: 'products' },
  { href: '/admin/funcionarios/', title: 'Funcionários', group: 'GERENCIAMENTO', permission: 'employees.manage', icon: 'users' },
  { href: '/admin/despesas/', title: 'Despesas', group: 'GERENCIAMENTO', permission: 'expenses.manage', icon: 'expenses' },
  { href: '/admin/entrega/', title: 'Taxas de entrega', group: 'CONFIGURAÇÕES', permission: 'delivery.manage', icon: 'delivery' },
  { href: '/admin/custos/', title: 'Custos e relatórios', group: 'GERENCIAMENTO', permission: 'finance.view', icon: 'expenses' },
  { href: '/admin/conteudo/', title: 'Estabelecimento', group: 'CONFIGURAÇÕES', permission: 'content.manage', icon: 'content' },
  { href: '/admin/registros/', title: 'Registros', group: 'CONFIGURAÇÕES', permission: 'logs.view', icon: 'logs' },
];
