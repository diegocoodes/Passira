import type { Prisma } from '@/generated/prisma/client';
import { db } from './db';
import { permissionLabels, roleSlugs, roleLabels, rolePermissions, systemRoleId, systemPermissionId, type PermissionKey } from '@/lib/permissions';

// This is an explicit setup procedure, never a side effect of a page or API read.
export async function bootstrapOperationalData(client: Prisma.TransactionClient = db()) {
  for (const slug of roleSlugs) {
    const id = systemRoleId(slug);
    await client.role.upsert({ where: { slug }, create: { id, slug, name: roleLabels[slug], isSystem: true }, update: {} });
  }
  for (const [key, name] of Object.entries(permissionLabels) as [PermissionKey, string][]) {
    await client.permission.upsert({ where: { key }, create: { id: systemPermissionId(key), key, name }, update: {} });
  }
  // Resolve by unique domain codes: existing installations may have other IDs.
  const roles = await client.role.findMany({ where: { slug: { in: [...roleSlugs] } } });
  const permissions = await client.permission.findMany();
  for (const slug of roleSlugs) for (const key of rolePermissions[slug]) {
    const roleId = roles.find(role => role.slug === slug)!.id;
    const permissionId = permissions.find(permission => permission.key === key)!.id;
    await client.rolePermission.upsert({ where: { roleId_permissionId: { roleId, permissionId } }, create: { roleId, permissionId }, update: {} });
  }
  await client.storeSettings.upsert({ where: { id: 'store' }, create: { id: 'store' }, update: {} });
  await client.automationSettings.upsert({ where: { id: 'store' }, create: { id: 'store' }, update: {} });
  // Never classify an unassigned account here. Only the one-time migration
  // classifies administrators that existed before the employee model.
}
