import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { KEYS, kv } from '@/lib/kv';
import { limitFor, QUOTA_ACTIONS, todayLima, type QuotaAction, type QuotaEntry, type QuotaStatus } from '@/lib/quota';
import { getSupabase } from '@/lib/supabase';

interface Ctx {
  quota: QuotaStatus | null;
  refresh: () => Promise<void>;
  /** Consume 1 unidad. Devuelve false (y no ejecuta) si la cuota diaria se agotó. */
  consume: (action: QuotaAction) => Promise<{ allowed: boolean; entry: QuotaEntry | null; error?: string }>;
}

const QuotaContext = createContext<Ctx | null>(null);

type DemoStore = { date: string; used: Partial<Record<QuotaAction, number>> };

export function QuotaProvider({ children }: { children: ReactNode }) {
  const { status, isDemo, profile } = useAuth();
  const [quota, setQuota] = useState<QuotaStatus | null>(null);

  const buildLocal = useCallback(
    (store: DemoStore): QuotaStatus => {
      const dl = profile?.daily_limit ?? 15;
      const admin = profile?.role === 'admin';
      return Object.fromEntries(
        QUOTA_ACTIONS.map((a) => {
          const used = store.used[a] ?? 0;
          const limit = limitFor(dl, a, admin);
          return [a, { used, limit, remaining: limit == null ? null : Math.max(0, limit - used), unlimited: limit == null }];
        }),
      ) as QuotaStatus;
    },
    [profile],
  );

  const readDemo = useCallback(async (): Promise<DemoStore> => {
    const s = await kv.get<DemoStore>(KEYS.demoQuota, { date: todayLima(), used: {} });
    return s.date === todayLima() ? s : { date: todayLima(), used: {} };
  }, []);

  const refresh = useCallback(async () => {
    if (status !== 'signed-in') return;
    if (isDemo) {
      setQuota(buildLocal(await readDemo()));
      return;
    }
    const sb = getSupabase();
    if (!sb) return;
    const { data, error } = await sb.rpc('get_quota_status');
    if (!error && data) setQuota(data as QuotaStatus);
  }, [status, isDemo, buildLocal, readDemo]);

  useEffect(() => {
    if (status !== 'signed-in') return;
    const first = setTimeout(refresh, 0);
    // sincroniza el contador entre móvil, web y PC
    const id = setInterval(refresh, 60_000);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => {
      clearTimeout(first);
      clearInterval(id);
      sub.remove();
    };
  }, [refresh, status]);

  const consume = useCallback<Ctx['consume']>(
    async (action) => {
      if (isDemo) {
        const store = await readDemo();
        const current = buildLocal(store)[action];
        if (!current.unlimited && (current.remaining ?? 0) <= 0) return { allowed: false, entry: current };
        store.used[action] = (store.used[action] ?? 0) + 1;
        await kv.set(KEYS.demoQuota, store);
        const next = buildLocal(store);
        setQuota(next);
        return { allowed: true, entry: next[action] };
      }
      const sb = getSupabase();
      if (!sb) return { allowed: false, entry: null, error: 'Sin conexión con el servidor.' };
      const { data, error } = await sb.rpc('consume_quota', { p_action: action, p_amount: 1 });
      if (error) return { allowed: false, entry: null, error: 'No se pudo registrar el uso. Revisa tu conexión.' };
      const res = data as QuotaEntry & { allowed: boolean };
      setQuota((q) => (q ? { ...q, [action]: { used: res.used, limit: res.limit, remaining: res.remaining, unlimited: res.unlimited } } : q));
      return { allowed: res.allowed, entry: res };
    },
    [isDemo, readDemo, buildLocal],
  );

  const visible = status === 'signed-in' ? quota : null;
  const value = useMemo(() => ({ quota: visible, refresh, consume }), [visible, refresh, consume]);
  return <QuotaContext.Provider value={value}>{children}</QuotaContext.Provider>;
}

export function useQuota() {
  const ctx = useContext(QuotaContext);
  if (!ctx) throw new Error('useQuota debe usarse dentro de QuotaProvider');
  return ctx;
}
