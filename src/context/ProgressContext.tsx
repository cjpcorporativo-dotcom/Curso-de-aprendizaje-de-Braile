import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { useAuth } from '@/context/AuthContext';
import { KEYS, kv } from '@/lib/kv';
import { getSupabase } from '@/lib/supabase';

export interface Progress {
  /** levelId → estrellas (1-3) */
  levels: Record<string, number>;
  xp: number;
  bestChallenge: number;
  bestStreak: number;
  medals: string[];
  updatedAt: number;
}

const EMPTY: Progress = { levels: {}, xp: 0, bestChallenge: 0, bestStreak: 0, medals: [], updatedAt: 0 };

interface Ctx {
  progress: Progress;
  completeLevel: (levelId: string, stars: number, xp: number) => string[];
  recordChallenge: (score: number, streak: number) => string[];
  syncing: boolean;
}

const ProgressContext = createContext<Ctx | null>(null);

export const MEDALS: Record<string, { title: string; description: string }> = {
  first_step: { title: 'Primer paso', description: 'Completaste tu primera lección.' },
  world_1: { title: 'Maestro del cajetín', description: 'Terminaste el Mundo 1 (A-J).' },
  world_2: { title: 'Alfabeto completo', description: 'Terminaste el Mundo 2.' },
  world_3: { title: 'Números y signos', description: 'Terminaste el Mundo 3.' },
  world_4: { title: 'Lector de palabras', description: 'Terminaste el Mundo 4.' },
  world_5: { title: 'Escritor de frases', description: 'Terminaste el Mundo 5.' },
  perfect: { title: 'Perfección', description: 'Obtuviste 3 estrellas en una lección.' },
  speed_20: { title: 'Rayo braille', description: '20 puntos o más en el reto contrarreloj.' },
  streak_10: { title: 'Racha de 10', description: '10 aciertos seguidos en el reto.' },
};

/** Fusión para sincronizar entre dispositivos: nunca se pierde progreso. */
function merge(a: Progress, b: Progress): Progress {
  const levels = { ...a.levels };
  for (const [k, v] of Object.entries(b.levels)) levels[k] = Math.max(levels[k] ?? 0, v);
  return {
    levels,
    xp: Math.max(a.xp, b.xp),
    bestChallenge: Math.max(a.bestChallenge, b.bestChallenge),
    bestStreak: Math.max(a.bestStreak, b.bestStreak),
    medals: [...new Set([...a.medals, ...b.medals])],
    updatedAt: Math.max(a.updatedAt, b.updatedAt),
  };
}

export function ProgressProvider({ children, worldLevelIds }: { children: ReactNode; worldLevelIds: Record<string, string[]> }) {
  const { status, isDemo, session } = useAuth();
  const [progress, setProgress] = useState<Progress>(EMPTY);
  const [syncedUser, setSyncedUser] = useState<string | null>(null);
  const syncing = status === 'signed-in' && !isDemo && !!session && syncedUser !== session.user.id;
  const pushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    kv.get<Progress>(KEYS.progress, EMPTY).then((p) => setProgress((cur) => merge(cur, { ...EMPTY, ...p })));
  }, []);

  // Descarga y fusiona el progreso remoto al iniciar sesión.
  useEffect(() => {
    if (status !== 'signed-in' || isDemo || !session) return;
    const sb = getSupabase();
    if (!sb) return;
    const uid = session.user.id;
    sb.from('user_progress')
      .select('data')
      .eq('user_id', session.user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data?.data) setProgress((cur) => merge(cur, { ...EMPTY, ...(data.data as Progress) }));
      })
      .then(
        () => setSyncedUser(uid),
        () => setSyncedUser(uid),
      );
  }, [status, isDemo, session]);

  const persist = useCallback(
    (next: Progress) => {
      kv.set(KEYS.progress, next);
      const sb = getSupabase();
      if (!sb || isDemo || !session) return;
      if (pushTimer.current) clearTimeout(pushTimer.current);
      pushTimer.current = setTimeout(() => {
        sb.from('user_progress')
          .upsert({ user_id: session.user.id, data: next, updated_at: new Date().toISOString() })
          .then(() => undefined);
      }, 800);
    },
    [isDemo, session],
  );

  const ref = useRef(progress);
  useEffect(() => {
    ref.current = progress;
  }, [progress]);

  const commit = useCallback(
    (next: Progress) => {
      ref.current = next;
      setProgress(next);
      persist(next);
    },
    [persist],
  );

  const completeLevel = useCallback(
    (levelId: string, stars: number, xp: number) => {
      const cur = ref.current;
      const earned: string[] = [];
      const levels = { ...cur.levels, [levelId]: Math.max(cur.levels[levelId] ?? 0, stars) };
      const medals = new Set(cur.medals);
      const add = (m: string) => {
        if (!medals.has(m)) {
          medals.add(m);
          earned.push(m);
        }
      };
      add('first_step');
      if (stars === 3) add('perfect');
      for (const [world, ids] of Object.entries(worldLevelIds)) {
        if (ids.every((id) => (levels[id] ?? 0) > 0)) add(`world_${world}`);
      }
      commit({ ...cur, levels, xp: cur.xp + xp, medals: [...medals], updatedAt: Date.now() });
      return earned;
    },
    [commit, worldLevelIds],
  );

  const recordChallenge = useCallback(
    (score: number, streak: number) => {
      const cur = ref.current;
      const medals = new Set(cur.medals);
      const earned: string[] = [];
      if (score >= 20 && !medals.has('speed_20')) earned.push('speed_20');
      if (streak >= 10 && !medals.has('streak_10')) earned.push('streak_10');
      earned.forEach((m) => medals.add(m));
      commit({
        ...cur,
        xp: cur.xp + score,
        bestChallenge: Math.max(cur.bestChallenge, score),
        bestStreak: Math.max(cur.bestStreak, streak),
        medals: [...medals],
        updatedAt: Date.now(),
      });
      return earned;
    },
    [commit],
  );

  const value = useMemo(() => ({ progress, completeLevel, recordChallenge, syncing }), [progress, completeLevel, recordChallenge, syncing]);
  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress() {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress debe usarse dentro de ProgressProvider');
  return ctx;
}
