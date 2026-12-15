import { z } from 'zod';
import { roleSlugs } from './permissions';

export const employeeSchema = z.object({ name: z.string().trim().min(2, 'Informe o nome.').max(100), email: z.string().trim().pipe(z.email('Informe um email válido.').max(191)).transform(value => value.toLowerCase()), roleSlug: z.enum(roleSlugs), enabled: z.boolean() });
export const employeePasswordSchema = z.string().min(12, 'Use pelo menos 12 caracteres.').max(128, 'Use até 128 caracteres.');
export const createEmployeeSchema = employeeSchema.extend({ password: employeePasswordSchema });
export const resetEmployeePasswordSchema = z.object({ password: employeePasswordSchema });
export type EmployeeRow = { id: string; name: string | null; email: string; enabled: boolean; lastLoginAt: string | null; role: { slug: string; name: string } | null };
export type EmployeePage = { entries: EmployeeRow[]; total: number; page: number; pageSize: number };
