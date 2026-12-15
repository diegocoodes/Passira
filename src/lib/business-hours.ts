import { z } from 'zod';
export const shiftSchema = z.object({ openingMinute: z.number().int().min(0).max(1439), closingMinute: z.number().int().min(0).max(1439), endsNextDay: z.boolean().default(false) }).refine(s => s.endsNextDay ? s.closingMinute < s.openingMinute : s.closingMinute > s.openingMinute, 'Confira a ordem dos horários.');
export const hoursSchema = z.object({ enabled: z.boolean(), revision: z.number().int().positive(), weekly: z.array(shiftSchema.safeExtend({ dayOfWeek: z.number().int().min(1).max(7), enabled: z.boolean().default(true) })).max(56), exceptions: z.array(z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s => !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s, 'Data inválida.'), closed: z.boolean(), shifts: z.array(shiftSchema).max(8) }).refine(e => e.closed ? e.shifts.length === 0 : e.shifts.length > 0, 'Informe turnos ou marque fechado.')).max(120) }).superRefine((v, ctx) => { if (new Set(v.exceptions.map(e => e.date)).size !== v.exceptions.length)
    ctx.addIssue({ code: 'custom', message: 'Data duplicada.' }); const intervals = v.weekly.filter(s => s.enabled).map(s => ({ start: (s.dayOfWeek - 1) * 1440 + s.openingMinute, end: (s.dayOfWeek - 1) * 1440 + s.closingMinute + (s.endsNextDay ? 1440 : 0) })); const overlaps = (a: {
    start: number;
    end: number;
}, b: {
    start: number;
    end: number;
}) => a.start < b.end && b.start < a.end; if (intervals.some((a, i) => intervals.some((b, j) => i !== j && (overlaps(a, b) || overlaps(a, { start: b.start + 10080, end: b.end + 10080 })))) || v.exceptions.some(e => e.shifts.some((a, i) => e.shifts.some((b, j) => i !== j && overlaps({ start: a.openingMinute, end: a.closingMinute + (a.endsNextDay ? 1440 : 0) }, { start: b.openingMinute, end: b.closingMinute + (b.endsNextDay ? 1440 : 0) })))))
    ctx.addIssue({ code: 'custom', message: 'Há turnos sobrepostos.' }); });
export type HoursConfig = z.infer<typeof hoursSchema>;
export function hoursOpen(config: HoursConfig, date = new Date()) {
    const local = new Date(date.getTime() - 10800000), key = local.toISOString().slice(0, 10), day = local.getUTCDay() || 7, minute = local.getUTCHours() * 60 + local.getUTCMinutes(), previous = new Date(local.getTime() - 86400000).toISOString().slice(0, 10);
    const shifts = (d: string, weekday: number) => { const e = config.exceptions.find(e => e.date === d); return e ? e.closed ? [] : e.shifts : config.weekly.filter(s => s.enabled && s.dayOfWeek === weekday); };
    const exception = config.exceptions.find(e => e.date === key);
    if (exception?.closed)
        return false;
    return shifts(key, day).some(s => minute >= s.openingMinute && (s.endsNextDay || minute < s.closingMinute)) || (!exception && shifts(previous, day === 1 ? 7 : day - 1).some(s => s.endsNextDay && minute < s.closingMinute));
}
