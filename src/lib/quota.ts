export type QuotaAction = 'lesson' | 'translator' | 'challenge' | 'storage_upload';

export interface QuotaEntry {
  used: number;
  limit: number | null;
  remaining: number | null;
  unlimited: boolean;
}

export type QuotaStatus = Record<QuotaAction, QuotaEntry>;

export const QUOTA_ACTIONS: QuotaAction[] = ['lesson', 'translator', 'challenge', 'storage_upload'];

/** Debe coincidir con la tabla quota_rules de supabase/schema.sql. */
export const QUOTA_RATIOS: Record<QuotaAction, number> = {
  translator: 1,
  lesson: 0.67,
  challenge: 0.67,
  storage_upload: 0.34,
};

export const QUOTA_LABELS: Record<QuotaAction, string> = {
  lesson: 'Lecciones',
  translator: 'Traducciones',
  challenge: 'Retos',
  storage_upload: 'Archivos guardados',
};

export function limitFor(dailyLimit: number, action: QuotaAction, isAdmin: boolean): number | null {
  if (isAdmin) return null;
  return Math.max(1, Math.round(dailyLimit * QUOTA_RATIOS[action]));
}

/** Fecha local de Lima (UTC-5), igual que el servidor. */
export function todayLima(): string {
  const d = new Date(Date.now() - 5 * 3600 * 1000);
  return d.toISOString().slice(0, 10);
}
