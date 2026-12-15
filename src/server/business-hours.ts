import { db } from './db';
import type { Prisma } from '@/generated/prisma/client';
import { hoursSchema, type HoursConfig } from '@/lib/business-hours';
import { requirePermission, assertCurrentPermission } from './authorization';
import { operationalTransaction } from './transaction';
import { lockOperation } from './operation-lock';
import { recordLog } from './system-logs';
import { HttpError } from './auth';
export async function readHours(client: Prisma.TransactionClient = db()): Promise<HoursConfig> {
    const [settings, weekly, special] = await Promise.all([client.storeSettings.findUniqueOrThrow({ where: { id: 'store' } }), client.businessHours.findMany({ orderBy: [{ dayOfWeek: 'asc' }, { openingMinute: 'asc' }] }), client.specialBusinessHours.findMany({ orderBy: [{ date: 'asc' }, { openingMinute: 'asc' }] })]);
    const exceptions: HoursConfig['exceptions'] = [];
    for (const row of special) {
        let e = exceptions.find(e => e.date === row.date);
        if (!e) {
            e = { date: row.date, closed: row.closed, shifts: [] };
            exceptions.push(e);
        }
        if (!row.closed && row.openingMinute !== null && row.closingMinute !== null)
            e.shifts.push({ openingMinute: row.openingMinute, closingMinute: row.closingMinute, endsNextDay: row.endsNextDay });
    }
    return { enabled: settings.businessHoursEnabled, revision: settings.revision, weekly: weekly.map(s => ({ dayOfWeek: s.dayOfWeek, openingMinute: s.openingMinute, closingMinute: s.closingMinute, endsNextDay: s.endsNextDay, enabled: s.enabled })), exceptions };
}
export async function adminHours() { await requirePermission('hours.manage'); return readHours(); }
export async function saveHours(input: unknown) { const actor = await requirePermission('hours.manage'), data = hoursSchema.parse(input); if (data.enabled && !data.weekly.some(s => s.enabled))
    throw new HttpError(400, 'Cadastre pelo menos um turno semanal.'); return operationalTransaction(async (tx) => { await lockOperation(tx); await assertCurrentPermission(actor, 'hours.manage', tx); const result = await tx.storeSettings.updateMany({ where: { id: 'store', revision: data.revision }, data: { businessHoursEnabled: data.enabled, revision: { increment: 1 } } }); if (!result.count)
    throw new HttpError(409, 'Configuração alterada. Atualize antes de salvar.'); await tx.businessHours.deleteMany(); await tx.specialBusinessHours.deleteMany(); for (const s of data.weekly)
    await tx.businessHours.create({ data: s }); for (const e of data.exceptions) {
    if (e.closed)
        await tx.specialBusinessHours.create({ data: { date: e.date, closed: true } });
    else
        for (const s of e.shifts)
            await tx.specialBusinessHours.create({ data: { date: e.date, ...s } });
} await recordLog({ action: 'hours.saved', actor, details: { enabled: data.enabled } }, tx); return readHours(tx); }); }
