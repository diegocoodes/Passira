'use client';
import type { ReactNode } from 'react';
import { Search, Inbox, LoaderCircle } from 'lucide-react';
import { Dialog } from '../dialog';

export const Modal = Dialog;
export function Drawer(props: { title: string; close: () => void; children: ReactNode }) { return <Dialog {...props} drawer />; }
export function ConfirmationDialog({ title, children, confirm, close, busy = false }: { title: string; children: ReactNode; confirm: () => void; close: () => void; busy?: boolean }) {
  return <Modal title={title} close={close}><div className="staff-dialog-form"><div>{children}</div><div className="staff-dialog-actions"><button className="button secondary" disabled={busy} onClick={close}>Voltar</button><button className="button primary" disabled={busy} onClick={confirm}>Confirmar</button></div></div></Modal>;
}
export function EmptyState({ title, children }: { title: string; children?: ReactNode }) { return <div className="admin-empty"><Inbox size={30} aria-hidden="true" /><h3>{title}</h3>{children && <p>{children}</p>}</div>; }
export function LoadingState({ children = 'Carregando…' }: { children?: ReactNode }) { return <p className="module-loading" role="status"><LoaderCircle size={20} aria-hidden="true" />{children}</p>; }
export function Notification({ children, error = false }: { children?: ReactNode; error?: boolean }) { return children ? <p className={error ? 'admin-alert' : 'admin-success'} role={error ? 'alert' : 'status'}>{children}</p> : null; }
export function PageHeader({ title, description, children }: { title: string; description?: string; children?: ReactNode }) { return <div className="staff-page-heading"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>{children}</div>; }
export function SearchInput({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string }) { return <label className="field"><span>{label}</span><div className="staff-search"><Search size={18} aria-hidden="true" /><input type="search" value={value} placeholder={placeholder} onChange={event => onChange(event.target.value)} /></div></label>; }
export function StatusIndicator({ status, children }: { status: 'online' | 'offline' | 'checking'; children: ReactNode }) { return <span className={`connection-status ${status}`} role="status"><i aria-hidden="true" />{children}</span>; }
export function Pagination({ page, pageSize, total, change, loading = false }: { page: number; pageSize: number; total: number; change: (page: number) => void; loading?: boolean }) {
  return <nav className="staff-pagination" aria-label="Paginação"><span>{total} registro(s) · Página {page} de {Math.max(1, Math.ceil(total / pageSize))}</span><div><button className="button secondary" disabled={loading || page <= 1} onClick={() => change(page - 1)}>Anterior</button><button className="button secondary" disabled={loading || page * pageSize >= total} onClick={() => change(page + 1)}>Próxima</button></div></nav>;
}
export function DataTable<T>({ caption, rows, columns, rowKey }: { caption: string; rows: T[]; columns: { label: string; render: (row: T) => ReactNode }[]; rowKey: (row: T) => string }) {
  return <div className="staff-table-wrap"><table className="staff-table"><caption className="sr-only">{caption}</caption><thead><tr>{columns.map(column => <th scope="col" key={column.label}>{column.label}</th>)}</tr></thead><tbody>{rows.map(row => <tr key={rowKey(row)}>{columns.map(column => <td key={column.label} data-label={column.label}>{column.render(row)}</td>)}</tr>)}</tbody></table></div>;
}
