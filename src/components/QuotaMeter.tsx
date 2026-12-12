import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { useQuota } from '@/context/QuotaContext';
import { useTheme } from '@/context/SettingsContext';
import { QUOTA_ACTIONS, QUOTA_LABELS, type QuotaAction } from '@/lib/quota';

export function QuotaMeter({ actions = QUOTA_ACTIONS, compact }: { actions?: QuotaAction[]; compact?: boolean }) {
  const { quota } = useQuota();
  const theme = useTheme();
  if (!quota) {
    return <AppText variant="small" muted>Cargando cuota diaria…</AppText>;
  }
  return (
    <View style={[styles.wrap, compact && styles.compact]} testID="quota-meter">
      {actions.map((a) => {
        const q = quota[a];
        if (!q) return null;
        const pct = q.unlimited || !q.limit ? 0 : Math.min(1, q.used / q.limit);
        const text = q.unlimited ? `${QUOTA_LABELS[a]}: ilimitado` : `${QUOTA_LABELS[a]}: quedan ${q.remaining} de ${q.limit} hoy`;
        const low = !q.unlimited && (q.remaining ?? 0) <= 2;
        return (
          <View
            key={a}
            style={styles.item}
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={text}
            accessibilityValue={q.unlimited ? undefined : { min: 0, max: q.limit ?? 0, now: q.used }}>
            <AppText variant="small" style={{ fontWeight: '700', color: low ? theme.danger : theme.text }}>
              {text}
            </AppText>
            {!q.unlimited ? (
              <View style={[styles.track, { borderColor: theme.border, backgroundColor: theme.surfaceAlt }]}>
                <View style={[styles.fill, { width: `${pct * 100}%`, backgroundColor: low ? theme.danger : theme.primary }]} />
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  compact: { gap: 6 },
  item: { gap: 4 },
  track: { height: 10, borderRadius: 5, borderWidth: 1, overflow: 'hidden' },
  fill: { height: '100%' },
});
