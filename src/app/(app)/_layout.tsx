import { Slot, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/SettingsContext';

/** Zona protegida: requiere sesión válida (lista blanca) o modo demostración. */
export default function AppLayout() {
  const { status } = useAuth();
  const router = useRouter();
  const theme = useTheme();

  useEffect(() => {
    if (status === 'signed-out') router.replace('/login');
  }, [status, router]);

  if (status !== 'signed-in') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.bg }}>
        <ActivityIndicator color={theme.primary} size="large" accessibilityLabel="Verificando sesión" />
      </View>
    );
  }

  return (
    <AppShell>
      <Slot />
    </AppShell>
  );
}
