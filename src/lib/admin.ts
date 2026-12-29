import type { PermissionKey, RoleSlug } from './permissions';

export type AdminIdentity = { id: string; name: string; email: string; roleSlug: RoleSlug; roleName: string; permissionKeys: PermissionKey[] };
export const can = (user: Pick<AdminIdentity, 'permissionKeys'>, permission: PermissionKey) => user.permissionKeys.includes(permission);

export type StaffOrder = {
  integration?:{status:string;lastSyncedAt:string|null};
  stageStartedAt?:string; number: number; status: string; version: number; fulfillment: string; source: string; createdAt: string;
  customer?: { name: string; phone: string; neighborhood: string; street: string; number: string; cep: string; complement: string; note: string };
  paymentTiming?:string;tenderedCents?:number|null;changeCents?:number|null; totalCents?: number; subtotalCents?: number; deliveryCents?: number; paymentStatus?: string; paymentMethod?: string;
  items: { id: string; title: string; quantity: number; details: string[]; note: string; unitCents?: number }[];
};
