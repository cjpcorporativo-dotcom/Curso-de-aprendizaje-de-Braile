import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

/** true cuando hay credenciales; si no, la app ofrece el modo demostración local. */
export const isSupabaseConfigured = url.startsWith('http') && anonKey.length > 20;

const isServer = Platform.OS === 'web' && typeof window === 'undefined';

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured || isServer) return null;
  if (!client) {
    client = createClient(url, anonKey, {
      auth: {
        // En web se usa localStorage por defecto; en móvil, AsyncStorage.
        storage: Platform.OS === 'web' ? undefined : AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: Platform.OS === 'web',
      },
    });
  }
  return client;
}

export const STORAGE_BUCKET = 'braille-resources';
