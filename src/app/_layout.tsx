import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import Stack from 'expo-router/stack';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';

import { AuthProvider } from '@/context/AuthContext';
import { ProgressProvider } from '@/context/ProgressContext';
import { QuotaProvider } from '@/context/QuotaContext';
import { SettingsProvider, useTheme } from '@/context/SettingsContext';
import { WORLD_LEVEL_IDS } from '@/data/curriculum';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

function Themed() {
  const theme = useTheme();
  const base = theme.name === 'dark' ? DarkTheme : DefaultTheme;
  return (
    <ThemeProvider
      value={{
        ...base,
        colors: { ...base.colors, background: theme.bg, card: theme.surface, text: theme.text, primary: theme.primary, border: theme.border },
      }}>
      <StatusBar style={theme.name === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg } }} />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <SettingsProvider>
      <AuthProvider>
        <QuotaProvider>
          <ProgressProvider worldLevelIds={WORLD_LEVEL_IDS}>
            <Themed />
          </ProgressProvider>
        </QuotaProvider>
      </AuthProvider>
    </SettingsProvider>
  );
}
