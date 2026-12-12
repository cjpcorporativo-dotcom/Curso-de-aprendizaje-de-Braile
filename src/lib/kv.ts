import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

/**
 * Almacenamiento clave-valor offline: AsyncStorage en móvil, localStorage en web/PC.
 * Seguro durante el renderizado estático (no hay `window` en Node).
 */
const isServer = Platform.OS === 'web' && typeof window === 'undefined';

export const kv = {
  async get<T>(key: string, fallback: T): Promise<T> {
    if (isServer) return fallback;
    try {
      const raw = await AsyncStorage.getItem(key);
      return raw == null ? fallback : (JSON.parse(raw) as T);
    } catch {
      return fallback;
    }
  },
  async set<T>(key: string, value: T): Promise<void> {
    if (isServer) return;
    try {
      await AsyncStorage.setItem(key, JSON.stringify(value));
    } catch {
      // almacenamiento lleno o no disponible: la app sigue funcionando en memoria
    }
  },
  async remove(key: string): Promise<void> {
    if (isServer) return;
    await AsyncStorage.removeItem(key).catch(() => undefined);
  },
};

export const KEYS = {
  settings: 'braille.settings.v1',
  onboarding: 'braille.onboarding.v1',
  progress: 'braille.progress.v1',
  demoQuota: 'braille.demoQuota.v1',
  demoSession: 'braille.demoSession.v1',
  practice: 'braille.practice.v1',
} as const;
