import { useRouter } from 'expo-router';
import { Download, LogOut, Medal, Monitor, Settings } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { QuotaMeter } from '@/components/QuotaMeter';
import { AppText, Banner, Button, Card, Screen } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { MEDALS, useProgress } from '@/context/ProgressContext';
import { useQuota } from '@/context/QuotaContext';
import { useTheme } from '@/context/SettingsContext';
import { ALL_LEVELS } from '@/data/curriculum';
import { openExternal } from '@/lib/openExternal';

const DESKTOP_URL = process.env.EXPO_PUBLIC_DESKTOP_DOWNLOAD_URL ?? '';

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const ROLE_LABEL = { admin: 'Administración', teacher: 'Docente', student: 'Estudiante' } as const;

export default function Profile() {
  const theme = useTheme();
  const router = useRouter();
  const { profile, isDemo, signOut } = useAuth();
  const { progress, syncing } = useProgress();
  const { refresh } = useQuota();
  const [installEvt, setInstallEvt] = useState<InstallPrompt | null>(null);
  const [installed] = useState(
    () =>
      Platform.OS === 'web' &&
      typeof window !== 'undefined' &&
      (!!window.matchMedia?.('(display-mode: standalone)').matches || '__TAURI_INTERNALS__' in window),
  );

  useEffect(() => {
    refresh();
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as InstallPrompt);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, [refresh]);

  const done = ALL_LEVELS.filter((l) => (progress.levels[l.id] ?? 0) > 0).length;
  const stars = Object.values(progress.levels).reduce((a, b) => a + b, 0);

  return (
    <Screen title="Perfil">
      <AppText variant="title">Perfil</AppText>
      <Card>
        <AppText variant="h2">{profile?.full_name || profile?.email}</AppText>
        <AppText muted>
          {profile?.email} · {profile ? ROLE_LABEL[profile.role] : ''}
        </AppText>
        {isDemo ? (
          <Banner tone="info">Modo demostración: tu progreso se guarda solo en este dispositivo.</Banner>
        ) : (
          <AppText variant="small" muted>
            {syncing ? 'Sincronizando progreso…' : 'Progreso sincronizado entre tus dispositivos.'}
          </AppText>
        )}
      </Card>

      <Card>
        <AppText variant="h2">Progreso</AppText>
        <View style={styles.stats}>
          <Stat label="Niveles" value={`${done}/${ALL_LEVELS.length}`} />
          <Stat label="Estrellas" value={String(stars)} />
          <Stat label="Experiencia" value={String(progress.xp)} />
          <Stat label="Récord del reto" value={String(progress.bestChallenge)} />
        </View>
      </Card>

      <Card>
        <AppText variant="h2">Medallas</AppText>
        <View style={styles.medals}>
          {Object.entries(MEDALS).map(([key, m]) => {
            const has = progress.medals.includes(key);
            return (
              <View
                key={key}
                accessible
                accessibilityLabel={`${m.title}: ${has ? 'obtenida' : 'pendiente'}. ${m.description}`}
                style={[styles.medal, { borderColor: has ? theme.primary : theme.border, opacity: has ? 1 : 0.55 }]}>
                <Medal color={has ? theme.primary : theme.textMuted} size={28} />
                <AppText style={{ fontWeight: '800', textAlign: 'center' }}>{m.title}</AppText>
                <AppText variant="small" muted style={{ textAlign: 'center' }}>
                  {m.description}
                </AppText>
              </View>
            );
          })}
        </View>
      </Card>

      <Card>
        <AppText variant="h2">Límite de uso diario</AppText>
        <QuotaMeter />
      </Card>

      <Card>
        <AppText variant="h2">Instalar la aplicación</AppText>
        {Platform.OS === 'web' ? (
          installed ? (
            <AppText>Ya estás usando la aplicación instalada.</AppText>
          ) : (
            <Button
              label={installEvt ? 'Instalar como app (PWA)' : 'Instalar desde el menú del navegador'}
              icon={<Download color={theme.onPrimary} size={20} />}
              disabled={!installEvt}
              onPress={async () => {
                await installEvt?.prompt();
                setInstallEvt(null);
              }}
              hint="Instala la versión web para usarla sin conexión"
            />
          )
        ) : null}
        <Button
          label="Descargar para Windows, macOS o Linux"
          variant="secondary"
          icon={<Monitor color={theme.text} size={20} />}
          disabled={!DESKTOP_URL}
          onPress={() => openExternal(DESKTOP_URL)}
        />
        {!DESKTOP_URL ? (
          <AppText variant="small" muted>
            El enlace de descarga se activa al configurar EXPO_PUBLIC_DESKTOP_DOWNLOAD_URL.
          </AppText>
        ) : null}
      </Card>

      <View style={styles.row}>
        <Button label="Ajustes" variant="secondary" icon={<Settings color={theme.text} size={20} />} onPress={() => router.navigate('/settings')} testID="btn-settings" />
        <Button label="Privacidad" variant="ghost" onPress={() => router.push('/privacidad')} />
        <Button label="Cerrar sesión" variant="danger" icon={<LogOut color={theme.bg} size={20} />} onPress={signOut} />
      </View>
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.stat, { borderColor: theme.border }]} accessible accessibilityLabel={`${label}: ${value}`}>
      <AppText variant="h2">{value}</AppText>
      <AppText variant="small" muted>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stat: { borderWidth: 1.5, borderRadius: 12, padding: 12, minWidth: 130, flexGrow: 1 },
  medals: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  medal: { width: 160, borderWidth: 2, borderRadius: 14, padding: 10, alignItems: 'center', gap: 4 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
});
