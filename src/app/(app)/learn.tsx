import { useRouter } from 'expo-router';
import { Lock, Star } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { QuotaMeter } from '@/components/QuotaMeter';
import { AppText, Card, Focusable, Screen } from '@/components/ui';
import { useProgress } from '@/context/ProgressContext';
import { useTheme } from '@/context/SettingsContext';
import { isUnlocked, WORLDS } from '@/data/curriculum';
import { useResponsive } from '@/hooks/useResponsive';

export default function Learn() {
  const theme = useTheme();
  const router = useRouter();
  const { progress } = useProgress();
  const { isWide } = useResponsive();
  const total = WORLDS.reduce((n, w) => n + w.levels.length, 0);
  const done = Object.values(progress.levels).filter((s) => s > 0).length;

  return (
    <Screen title="Ruta de aprendizaje">
      <AppText variant="title">Ruta de aprendizaje</AppText>
      <AppText muted>
        {done} de {total} niveles completados · {progress.xp} puntos de experiencia
      </AppText>
      {!isWide ? <QuotaMeter actions={['lesson']} /> : null}

      {WORLDS.map((world) => {
        const worldDone = world.levels.filter((l) => (progress.levels[l.id] ?? 0) > 0).length;
        return (
          <Card key={world.id}>
            <AppText variant="h2">
              Mundo {world.number}: {world.title}
            </AppText>
            <AppText muted>
              {world.subtitle} · {worldDone}/{world.levels.length} niveles
            </AppText>
            <View style={styles.grid}>
              {world.levels.map((level, idx) => {
                const unlocked = isUnlocked(level.id, progress.levels);
                const stars = progress.levels[level.id] ?? 0;
                const a11y = `Nivel ${idx + 1}: ${level.title}. ${
                  unlocked ? (stars ? `${stars} de 3 estrellas` : 'Sin completar') : 'Bloqueado: completa el nivel anterior'
                }`;
                return (
                  <Focusable
                    key={level.id}
                    testID={`level-${level.id}`}
                    accessibilityRole="button"
                    accessibilityLabel={a11y}
                    accessibilityState={{ disabled: !unlocked }}
                    disabled={!unlocked}
                    onPress={() => router.push({ pathname: '/lesson', params: { id: level.id } })}
                    style={[
                      styles.level,
                      { width: isWide ? 200 : '47%', borderColor: theme.border, backgroundColor: unlocked ? theme.bg : theme.surfaceAlt, opacity: unlocked ? 1 : 0.7 },
                    ]}>
                    <Text style={[styles.levelNum, { color: theme.textMuted }]}>Nivel {idx + 1}</Text>
                    <Text style={[styles.levelTitle, { color: theme.text }]}>{level.title}</Text>
                    <View style={styles.stars}>
                      {unlocked ? (
                        [1, 2, 3].map((n) => (
                          <Star key={n} size={20} color={theme.primary} fill={n <= stars ? theme.primary : 'transparent'} />
                        ))
                      ) : (
                        <Lock size={20} color={theme.textMuted} />
                      )}
                    </View>
                  </Focusable>
                );
              })}
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  level: { borderWidth: 2, borderRadius: 14, padding: 12, gap: 4, minHeight: 110 },
  levelNum: { fontSize: 14, fontWeight: '700' },
  levelTitle: { fontSize: 17, fontWeight: '800' },
  stars: { flexDirection: 'row', gap: 4, marginTop: 'auto' },
});
