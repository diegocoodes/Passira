import { redirect } from 'next/navigation';
import { Plug } from 'lucide-react';
import { currentAdmin } from '@/server/auth';
import { hasPermission } from '@/server/authorization';
import { getCardapioWebRegistration } from '@/server/integrations/cardapio-web/config';
import './registration.css';

export const metadata = { title: 'Cardápio Web | Passira', robots: { index: false, follow: false } };

export default async function Page() {
  const admin = await currentAdmin();
  if (!admin) redirect('/admin/entrar/');
  if (admin.role.slug !== 'ADMIN' || !hasPermission(admin, 'settings.manage')) redirect('/admin/');
  const registration = getCardapioWebRegistration();
  const rows = registration.urls && [
    ['Redirect URI', registration.urls.callback],
    ['URL de instalação', registration.urls.installation],
    ['URL de login existente', registration.urls.login],
    ['Webhook reservado para CW-06', registration.urls.webhook],
  ];
  return <section className="admin-surface cw-registration" aria-labelledby="cw-title">
    <p className="eyebrow">INTEGRAÇÕES</p>
    <h2 id="cw-title"><Plug size={24} aria-hidden="true" />Cardápio Web</h2>
    <p><strong>Não configurado</strong></p>
    <p>O cadastro no CW Devs está em preparação. A conexão OAuth ainda não está disponível nesta etapa.</p>
    <p>Finalize o cadastro do aplicativo e configure as credenciais no servidor. A integração permanece desativada e nenhum pedido é enviado.</p>
    {registration.error && <p className="form-error" role="alert">{registration.error}</p>}
    {rows && <><h3>URLs para o CW Devs</h3>
      <p>Copie as URLs exatamente como exibidas, incluindo protocolo e barra final. O webhook será implementado na etapa CW-06.</p>
      <dl>{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd><code>{value}</code></dd></div>)}</dl>
    </>}
  </section>;
}
