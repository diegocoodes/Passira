'use client';
import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import type { Product } from '@/data/types';
import type { adminCatalog } from '@/server/admin-service';
import type { listProducts } from '@/server/admin-queries';
import type { AdminIdentity } from '@/lib/admin';
import { can } from '@/lib/admin';
import { brl } from '@/lib/format';
import { requestJson } from '@/lib/api-client';
import { getProductImage } from '@/data/illustrative-images';
import { AdminProductForm } from '../admin-product-form';
import { useAdminResource } from './use-admin-resource';
import { ConfirmationDialog, DataTable, EmptyState, LoadingState, Notification, PageHeader, Pagination, SearchInput } from './ui';
type CatalogData = Awaited<ReturnType<typeof adminCatalog>>;
export function ProductsPage({ user }: { user: AdminIdentity }) {
  const [query, setQuery] = useState(''), [category, setCategory] = useState(''), [page, setPage] = useState(1);
  const [editor, setEditor] = useState<Product | 'new' | null>(null), [catalog, setCatalog] = useState<CatalogData | null>(null), [target, setTarget] = useState<Product | null>(null), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const resource = useAdminResource<Awaited<ReturnType<typeof listProducts>>>(`/api/admin/products/?${new URLSearchParams({ q: query, category, page: String(page) })}`);
  const edit = async (product: Product | 'new') => { setBusy(true); setError(''); try { const result = await requestJson<CatalogData>('/api/admin/catalog/'); setCatalog(result); setEditor(product); } catch (error) { setError((error as Error).message); } finally { setBusy(false); } };
  if (editor && catalog) return <main><AdminProductForm product={editor === 'new' ? undefined : editor} catalog={catalog.catalog} costs={catalog.costs} canViewCosts={can(user, 'finance.view')} cancel={() => { setEditor(null); setCatalog(null); }} saved={() => { setEditor(null); setCatalog(null); resource.refresh(); }} /></main>;
  return <main><PageHeader title="Seu cardápio" description="Preços e disponibilidade atualizados na loja."><button className="button primary" disabled={busy} onClick={() => void edit('new')}><Plus size={18} />Novo produto</button></PageHeader><Notification error>{error || resource.error}</Notification>
    <section className="admin-surface"><div className="module-filters"><SearchInput label="Buscar produtos" value={query} onChange={value => { setQuery(value); setPage(1); }} /><label className="field"><span>Filtrar categoria</span><select value={category} onChange={event => { setCategory(event.target.value); setPage(1); }}><option value="">Todas as categorias</option>{resource.data?.categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label></div>
      {resource.loading && <LoadingState />}{resource.data && <><DataTable caption="Produtos do cardápio" rows={resource.data.entries} rowKey={row => row.id} columns={[
        { label: 'Produto', render: product => <div className="module-product-name"><img src={getProductImage(product).src} width={56} height={56} alt="" loading="lazy" /><strong>{product.name}</strong></div> },
        { label: 'Categoria', render: product => resource.data?.categories.find(category => category.id === product.categoryId)?.name },
        { label: 'Disponibilidade', render: product => !product.enabled ? 'Indisponível' : product.blocked ? 'Em conferência' : 'Disponível' },
        { label: 'A partir de', render: product => product.minCents === null ? 'Sem preço' : brl(product.minCents) },
        { label: 'Ações', render: product => <div className="staff-actions"><button className="button secondary" aria-label={`Editar ${product.name.trim()}`} disabled={busy} onClick={() => void edit(product)}><Pencil size={16} />Editar</button><button className="button secondary danger" aria-label={`Excluir ${product.name.trim()}`} onClick={() => setTarget(product)}><Trash2 size={16} />Excluir</button></div> },
      ]} />{!resource.data.entries.length && <EmptyState title="Nenhum produto encontrado" />}<Pagination {...resource.data} change={setPage} loading={resource.loading} /></>}
    </section>{target && <ConfirmationDialog title="Excluir produto" close={() => setTarget(null)} busy={busy} confirm={async () => { setBusy(true); try { await requestJson(`/api/admin/products/${target.id}/`, { method: 'DELETE' }); setTarget(null); resource.refresh(); } catch (error) { setError((error as Error).message); } finally { setBusy(false); } }}>Excluir {target.name}? Pedidos anteriores serão preservados.</ConfirmationDialog>}
  </main>;
}
