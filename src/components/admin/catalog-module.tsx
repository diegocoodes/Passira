'use client';
import { useState } from 'react';
import type { adminCatalog } from '@/server/admin-service';
import { AdminContent } from '../admin-content';
import { AdminSettings } from '../admin-settings';
import { useAdminResource } from './use-admin-resource';
import { LoadingState, Notification } from './ui';
export function CatalogModule({ module }: { module: 'content' | 'delivery' | 'costs' }) {
  const resource = useAdminResource<Awaited<ReturnType<typeof adminCatalog>>>('/api/admin/catalog/');
  const [error, setError] = useState(''), [notice, setNotice] = useState('');
  const run = async (action: () => Promise<void>) => { setError(''); try { await action(); setNotice('Alterações salvas.'); } catch (error) { setError((error as Error).message); } };
  return <main><Notification error>{resource.error || error}</Notification><Notification>{notice}</Notification>{resource.loading && <LoadingState />}{resource.data && (module === 'content' ? <AdminContent catalog={resource.data.catalog} /> : <AdminSettings key={module} section={module === 'delivery' ? 'delivery' : 'costs'} catalog={resource.data.catalog} additionCosts={resource.data.additionCosts} run={run} reload={async () => { resource.refresh(); }} />)}</main>;
}
