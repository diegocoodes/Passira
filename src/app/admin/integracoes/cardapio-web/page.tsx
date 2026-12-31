import { redirect } from 'next/navigation';
import { Plug } from 'lucide-react';
import { currentAdmin } from '@/server/auth';
import { hasPermission } from '@/server/authorization';
import { getCardapioWebRegistration } from '@/server/integrations/cardapio-web/config';
import { readIntegrationStatus } from '@/server/integrations/cardapio-web/connection-service';
import { CardapioWebPanel } from '@/components/admin/cardapio-web-panel';
import { CardapioWebOperations } from '@/components/admin/cardapio-web-operations';
import { CardapioWebHomologation } from '@/components/admin/cardapio-web-homologation';
import './registration.css';

export const metadata = { title: 'Cardápio Web | Passira', robots: { index: false, follow: false } };

export default async function Page() {
  const admin = await currentAdmin();
  if (!admin) redirect('/admin/entrar/');
  if (admin.role.slug !== 'ADMIN' || !hasPermission(admin, 'settings.manage')) redirect('/admin/');
  const registration = getCardapioWebRegistration();
  const status = await readIntegrationStatus();
  const rows = registration.urls && [
    ['Redirect URI', registration.urls.callback],
    ['URL de instalação', registration.urls.installation],
    ['URL de login existente', registration.urls.login],
    ['Webhook de pedidos', registration.urls.webhook],
  ];
  return <section className="admin-surface cw-registration" aria-labelledby="cw-title">
    <p className="eyebrow">INTEGRAÇÕES</p>
    <h2 id="cw-title"><Plug size={24} aria-hidden="true" />Cardápio Web</h2>
    <CardapioWebPanel initial={status} />
    <CardapioWebOperations />
    <CardapioWebHomologation />
    {registration.error && <p className="form-error" role="alert">{registration.error}</p>}
    {rows && <><h3>URLs para o CW Devs</h3>
      <p>Copie as URLs exatamente como exibidas, incluindo protocolo e barra final. O webhook permanece desativado até configuração segura no servidor.</p>
      <dl>{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd><code>{value}</code></dd></div>)}</dl>
    </>}
  </section>;
}
