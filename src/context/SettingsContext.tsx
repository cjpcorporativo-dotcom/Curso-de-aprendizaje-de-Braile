import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { KEYS, kv } from '@/lib/kv';
import { themes, type Theme } from '@/theme/theme';

export interface Settings {
  themeMode: 'system' | 'light' | 'dark';
  cellSize: 'normal' | 'large';
  autoSpeak: boolean;
  haptics: boolean;
  perkins: boolean;
  /** Modo regleta/espejo: la celda se muestra invertida como al escribir con punzón. */
  mirror: boolean;
  profile: 'self' | 'teacher' | 'low-vision' | null;
  inputDevice: 'touch' | 'keyboard' | null;
}

export const defaultSettings: Settings = {
  themeMode: 'system',
  cellSize: 'normal',
  autoSpeak: true,
  haptics: true,
  perkins: true,
  mirror: false,
  profile: null,
  inputDevice: null,
};

interface Ctx {
  settings: Settings;
  ready: boolean;
  theme: Theme;
  update: (patch: Partial<Settings>) => void;
}

const SettingsContext = createContext<Ctx | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const scheme = useColorScheme();
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    kv.get<Partial<Settings>>(KEYS.settings, {}).then((stored) => {
      setSettings({ ...defaultSettings, ...stored });
      setReady(true);
    });
  }, []);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      kv.set(KEYS.settings, next);
      return next;
    });
  }, []);

  const themeName =
    settings.themeMode === 'system' ? (scheme === 'dark' ? 'dark' : 'light') : settings.themeMode;

  const value = useMemo(
    () => ({ settings, ready, theme: themes[themeName], update }),
    [settings, ready, themeName, update],
  );
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings debe usarse dentro de SettingsProvider');
  return ctx;
}

export const useTheme = () => useSettings().theme;
