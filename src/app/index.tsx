import { useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { BrailleCell } from '@/components/BrailleCell';
import { AppText } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import { KEYS, kv } from '@/lib/kv';

/** Pantalla de carga: los 6 puntos se iluminan en secuencia mientras se verifica la sesión. */
export default function Splash() {
  const { theme, ready } = useSettings();
  const { status } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [minTimeDone, setMinTimeDone] = useState(false);
  const [onboarded, setOnboarded] = useState<boolean | null>(null);

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => undefined);
    kv.get<boolean>(KEYS.onboarding, false).then(setOnboarded);
    const id = setInterval(() => setStep((s) => (s + 1) % 7), 220);
    const t = setTimeout(() => setMinTimeDone(true), 1600);
    return () => {
      clearInterval(id);
      clearTimeout(t);
    };
  }, []);

  useEffect(() => {
    if (!ready || !minTimeDone || onboarded === null || status === 'loading') return;
    if (!onboarded) router.replace('/onboarding');
    else if (status === 'signed-in') router.replace('/learn');
    else router.replace('/login');
  }, [ready, minTimeDone, onboarded, status, router]);

  const lit = [1, 2, 3, 4, 5, 6].slice(0, step);
  return (
    <View
      style={[styles.wrap, { backgroundColor: theme.bg }]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Cargando aplicación de aprendizaje Braille"
      accessibilityLiveRegion="polite">
      <BrailleCell dots={lit} size={34} label="Logotipo: celda braille" />
      <AppText variant="title" style={styles.center}>
        Braille Universal
      </AppText>
      <AppText muted style={styles.center}>
        Aprende braille en español, paso a paso
      </AppText>
      <ActivityIndicator color={theme.primary} size="large" />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 24, padding: 24 },
  center: { textAlign: 'center' },
});
