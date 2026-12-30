import type { Metadata } from 'next';
import { connection } from 'next/server';
import { headers } from 'next/headers';
import { MenuProvider } from '@/components/menu-provider';
import { getCatalog } from '@/server/catalog';
import { currentCustomer } from '@/server/customer-auth';
import { AccountProvider } from '@/components/account-provider';
import { MetaPixel } from '@/components/meta-pixel';
import { SandboxNotice } from '@/components/sandbox-notice';
import { sandboxEnabled } from '@/server/sandbox';
import './sandbox.css';
import './globals.css';
import './brand.css';
import './storefront-sections.css';
import './product-page.css';
import './admin.css';
import './admin-logs.css';
import './order-tracking.css';
import './storefront-campaign.css';
import './experience.css';
import './menu-categories.css';
import './storefront-opening.css';
import './house-reviews.css';
import './customer-account.css';
import './staff.css';
import './admin-shell.css';
import './operational-reports.css';
export const metadata: Metadata = {
  title: 'Passira San Martin | Pizzaria e Restaurante',
  description: 'O cardápio da Passira San Martin: pizzas, pratos para compartilhar, petiscos e bebidas. Monte seu pedido para retirada ou entrega.',
  other: { 'facebook-domain-verification': '2sg0rfsbk66osjo4x86e91ist33itx' },
};
export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await connection();
  const requestHeaders = await headers();
  if (requestHeaders.get('x-passira-path')?.startsWith('/admin')) return <html lang="pt-BR"><body><SandboxNotice />{children}</body></html>;
  const catalog = await getCatalog();
  const user = await currentCustomer();
  const nonce = requestHeaders.get('x-nonce') || undefined;
  return <html lang="pt-BR" data-type="place" data-scroll-behavior="smooth"><body><SandboxNotice /><meta name="page-type" content="place" /><meta name="site-kind" content="other" /><meta name="page-kind" content="place" /><AccountProvider initialUser={user}><MenuProvider initial={catalog}>{children}</MenuProvider></AccountProvider>{!sandboxEnabled() && <MetaPixel nonce={nonce} />}</body></html>;
}
