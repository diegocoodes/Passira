'use client';
import Link from 'next/link';
import { PauseControl } from './pause-control';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { LayoutDashboard, ClipboardList, History, Package, Users, Settings2, Truck, Wallet, PanelsTopLeft, ScrollText, ChefHat, PanelLeftClose, PanelLeftOpen, Menu, LogOut, Volume2, VolumeX } from 'lucide-react';
import { BrandLogo } from '../brand-logo';
import { can, type AdminIdentity } from '@/lib/admin';
import { adminNavigation } from '@/lib/admin-navigation';
import { requestJson } from '@/lib/api-client';
import { Drawer, Notification, StatusIndicator } from './ui';
import { useAdminResource } from './use-admin-resource';
import { useOrderAlerts } from '../use-order-alerts';

const icons = { overview: LayoutDashboard, orders: ClipboardList, history: History, products: Package, users: Users, settings: Settings2, delivery: Truck, expenses: Wallet, content: PanelsTopLeft, logs: ScrollText, kitchen: ChefHat };
function OrderNotifications() {
  const signals = useAdminResource<{ orders: { id: string; number: number; status: string }[] }>('/api/admin/order-signals/', 15000);
  const alerts = useOrderAlerts(signals.data?.orders);
  return <div className="module-order-notifications"><button className="button secondary" aria-pressed={alerts.enabled} disabled={alerts.changing} onClick={alerts.toggle}>{alerts.enabled ? <Volume2 size={18} /> : <VolumeX size={18} />}{alerts.enabled ? 'Desativar avisos sonoros' : 'Ativar avisos sonoros'}</button><Notification error>{alerts.message}</Notification><Notification error>{alerts.soundError}</Notification></div>;
}
export function AdminShell({ user, children }: { user: AdminIdentity; children: ReactNode }) {
  const pathname = usePathname(), [collapsed, setCollapsed] = useState(false), [mobile, setMobile] = useState(false), [error, setError] = useState('');
  const connection = useAdminResource<{ user: AdminIdentity }>('/api/admin/session/', 30000);
  const currentUser = connection.data?.user || user;
  const items = adminNavigation.filter(item => can(currentUser, item.permission));
  const title = pathname.includes('/conta') ? 'Minha conta' : items.find(item => pathname.replace(/\/$/, '') === item.href.replace(/\/$/, ''))?.title || 'Painel';
  useEffect(() => { try { setCollapsed(localStorage.getItem('passira.admin.sidebar') === 'collapsed'); } catch {} }, []);
  useEffect(() => { setMobile(false); }, [pathname]);
  const navigation = <><Link className="module-brand" href="/admin/" aria-label="Painel Passira"><BrandLogo /><span>PASSIRA<br /><small>SAN MARTIN</small></span></Link><nav aria-label="Painel administrativo">{items.map((item, index) => {
    const Icon = icons[item.icon], active = pathname.replace(/\/$/, '') === item.href.replace(/\/$/, '');
    return <div key={item.href}>{(index === 0 || items[index - 1].group !== item.group) && <p className="module-nav-group">{item.group}</p>}<Link href={item.href} prefetch={false} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined} title={collapsed ? item.title : undefined} onClick={() => setMobile(false)}><Icon size={20} /><span>{item.title}</span></Link></div>;
  })}</nav><Link className="module-public-link" href="/" target="_blank">Abrir loja</Link></>;
  return <div className={`module-shell ${collapsed ? 'collapsed' : ''}`}>
    <a href="#admin-module-content" className="module-skip">Ir para o conteúdo</a>
    <aside className="module-sidebar">{navigation}<button className="button secondary module-collapse" aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'} onClick={() => { setCollapsed(value => { try { localStorage.setItem('passira.admin.sidebar', !value ? 'collapsed' : 'expanded'); } catch {} return !value; }); }}>{collapsed ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}<span>Recolher menu</span></button></aside>
    {mobile && <Drawer title="Menu administrativo" close={() => setMobile(false)}><div className="module-mobile-nav">{navigation}</div></Drawer>}
    <div className="module-main"><header className="module-header"><button className="icon-button module-menu-toggle" aria-label="Abrir menu" onClick={() => setMobile(true)}><Menu size={24} /></button><span className="module-header-logo"><BrandLogo /></span><div className="staff-heading"><p className="eyebrow">PASSIRA SAN MARTIN</p><h1>{title}</h1></div><div className="staff-account module-account"><StatusIndicator status={connection.error ? 'offline' : connection.loading ? 'checking' : 'online'}>{connection.error ? 'Sem comunicação com o servidor' : connection.loading ? 'Verificando conexão' : 'Servidor conectado'}</StatusIndicator><details><summary><strong>{currentUser.name}</strong><small>{currentUser.roleName}</small></summary><nav aria-label="Conta administrativa"><Link className="button secondary" href="/admin/conta/">Minha conta</Link><button className="button secondary" onClick={async () => { try { await requestJson('/api/admin/logout/', { method: 'POST' }); window.location.assign('/admin/entrar/'); } catch { setError('Não foi possível sair. Tente novamente.'); } }}><LogOut size={18} />Sair</button></nav></details></div></header>
      <div className="module-content" id="admin-module-content" tabIndex={-1}><Notification error>{error}</Notification>{can(currentUser, 'orders.view') && <OrderNotifications />}{can(currentUser,'store.pause')&&<PauseControl/>}{children}</div>
      <footer className="module-footer">Passira San Martin <span>Horários em America/Recife</span></footer>
    </div>
  </div>;
}
