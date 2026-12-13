import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { KEYS, kv } from '@/lib/kv';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';

export type Role = 'admin' | 'student' | 'teacher';

export interface AuthorizedUser {
  id: string;
  email: string;
  full_name: string | null;
  role: Role;
  is_active: boolean;
  daily_limit: number;
  created_at: string;
}

type Status = 'loading' | 'signed-out' | 'signed-in';

interface AuthCtx {
  status: Status;
  /** true en modo demostración local (sin Supabase configurado). */
  isDemo: boolean;
  session: Session | null;
  profile: AuthorizedUser | null;
  /** Mensaje del último bloqueo de acceso (lista blanca). */
  blockedMessage: string | null;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string, fullName: string) => Promise<string | null>;
  sendMagicLink: (email: string) => Promise<string | null>;
  enterDemo: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

export const NOT_AUTHORIZED_MSG =
  'Acceso no autorizado: tu correo no está en la lista de usuarios permitidos o está desactivado. ' +
  'Pide al administrador que te habilite.';

const AuthContext = createContext<AuthCtx | null>(null);

const DEMO_PROFILE: AuthorizedUser = {
  id: 'demo',
  email: 'demo@local',
  full_name: 'Invitado (modo demostración)',
  role: 'student',
  is_active: true,
  daily_limit: 15,
  created_at: new Date(0).toISOString(),
};

function translateAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login')) return 'Correo o contraseña incorrectos.';
  if (m.includes('email not confirmed')) return 'Confirma tu correo desde el enlace que te enviamos.';
  if (m.includes('no está autorizado') || m.includes('database error saving new user'))
    return NOT_AUTHORIZED_MSG;
  if (m.includes('password')) return 'La contraseña debe tener al menos 6 caracteres.';
  if (m.includes('rate limit')) return 'Demasiados intentos. Espera un momento e inténtalo de nuevo.';
  const wait = /after (\d+) seconds?/.exec(m);
  if (m.includes('security purposes') && wait)
    return `Por seguridad, espera ${wait[1]} segundos antes de pedir otro enlace. Revisa tu correo: el primero ya fue enviado.`;
  if (m.includes('otp_expired') || m.includes('expired') || m.includes('invalid'))
    return 'El enlace de acceso caducó o ya se usó. Pide uno nuevo y abre solo el correo más reciente.';
  if (m.includes('access_denied')) return 'No se pudo completar el acceso con ese enlace. Pide uno nuevo.';
  return message;
}

/** Lee un error devuelto por Supabase en la URL (#error=... o ?error=...) tras abrir un enlace del correo. */
function readUrlAuthError(): string | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const query = new URLSearchParams(window.location.search);
  const code = params.get('error_code') ?? query.get('error_code') ?? params.get('error') ?? query.get('error');
  if (!code) return null;
  const desc = params.get('error_description') ?? query.get('error_description') ?? '';
  return translateAuthError(`${code} ${desc}`);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [isDemo, setIsDemo] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<AuthorizedUser | null>(null);
  const [blockedMessage, setBlocked] = useState<string | null>(null);

  /** Valida la sesión contra authorized_users; si no está activo, cierra la sesión. */
  const validate = useCallback(async (s: Session | null) => {
    const sb = getSupabase();
    if (!sb || !s) {
      setSession(null);
      setProfile(null);
      setStatus('signed-out');
      return;
    }
    const { data, error } = await sb
      .from('authorized_users')
      .select('*')
      .eq('email', (s.user.email ?? '').toLowerCase())
      .maybeSingle();
    if (error || !data || !data.is_active) {
      await sb.auth.signOut();
      setBlocked(
        error
          ? `No se pudo verificar tu autorización (${error.message}). Pide a la persona administradora que revise la base de datos.`
          : NOT_AUTHORIZED_MSG,
      );
      setSession(null);
      setProfile(null);
      setStatus('signed-out');
      return;
    }
    setBlocked(null);
    setSession(s);
    setProfile(data as AuthorizedUser);
    setStatus('signed-in');
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof window === 'undefined') return; // render estático
    let unsub: (() => void) | undefined;
    (async () => {
      const urlError = readUrlAuthError();
      const demo = await kv.get<boolean>(KEYS.demoSession, false);
      const sb = getSupabase();
      if (!sb) {
        setIsDemo(demo);
        setProfile(demo ? DEMO_PROFILE : null);
        setStatus(demo ? 'signed-in' : 'signed-out');
        return;
      }
      const { data } = await sb.auth.getSession();
      await validate(data.session);
      if (urlError && !data.session) setBlocked(urlError);
      const { data: sub } = sb.auth.onAuthStateChange((event, s) => {
        if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
          // diferido: no llamar a Supabase dentro del callback de auth
          setTimeout(() => validate(s), 0);
        } else if (event === 'TOKEN_REFRESHED') {
          setSession(s);
        }
      });
      unsub = () => sub.subscription.unsubscribe();
    })();
    return () => unsub?.();
  }, [validate]);

  const preCheck = useCallback(async (email: string): Promise<string | null> => {
    const sb = getSupabase();
    if (!sb) return 'Supabase no está configurado.';
    const { data, error } = await sb.rpc('is_email_authorized', { p_email: email.trim().toLowerCase() });
    if (error) return 'No se pudo verificar la autorización. Revisa tu conexión.';
    if (!data) {
      setBlocked(NOT_AUTHORIZED_MSG);
      return NOT_AUTHORIZED_MSG;
    }
    return null;
  }, []);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const blocked = await preCheck(email);
      if (blocked) return blocked;
      const { error } = await getSupabase()!.auth.signInWithPassword({ email: email.trim(), password });
      return error ? translateAuthError(error.message) : null;
    },
    [preCheck],
  );

  const signUp = useCallback(
    async (email: string, password: string, fullName: string) => {
      const blocked = await preCheck(email);
      if (blocked) return blocked;
      const { error } = await getSupabase()!.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { full_name: fullName } },
      });
      return error ? translateAuthError(error.message) : null;
    },
    [preCheck],
  );

  const sendMagicLink = useCallback(
    async (email: string) => {
      const blocked = await preCheck(email);
      if (blocked) return blocked;
      const redirect = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : undefined;
      const { error } = await getSupabase()!.auth.signInWithOtp({
        email: email.trim(),
        options: { shouldCreateUser: true, emailRedirectTo: redirect },
      });
      return error ? translateAuthError(error.message) : null;
    },
    [preCheck],
  );

  const enterDemo = useCallback(async () => {
    await kv.set(KEYS.demoSession, true);
    setIsDemo(true);
    setProfile(DEMO_PROFILE);
    setStatus('signed-in');
  }, []);

  const signOut = useCallback(async () => {
    await kv.remove(KEYS.demoSession);
    setIsDemo(false);
    await getSupabase()?.auth.signOut();
    setSession(null);
    setProfile(null);
    setStatus('signed-out');
  }, []);

  const refreshProfile = useCallback(async () => {
    if (session) await validate(session);
  }, [session, validate]);

  const value = useMemo(
    () => ({
      status, isDemo, session, profile, blockedMessage,
      signIn, signUp, sendMagicLink, enterDemo, signOut, refreshProfile,
    }),
    [status, isDemo, session, profile, blockedMessage, signIn, signUp, sendMagicLink, enterDemo, signOut, refreshProfile],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}

export { isSupabaseConfigured };
