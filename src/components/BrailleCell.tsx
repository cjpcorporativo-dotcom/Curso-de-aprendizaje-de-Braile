import { Platform, StyleSheet, Text, View } from 'react-native';

import { Focusable } from '@/components/ui';
import { useSettings } from '@/context/SettingsContext';
import { describeDots, unicodeToDots, type CellToken } from '@/utils/brailleEngine';

/** Orden visual: fila por fila (1-4, 2-5, 3-6). */
const ROWS: [number, number][] = [
  [1, 4],
  [2, 5],
  [3, 6],
];

interface CellProps {
  dots: number[];
  /** Si se pasa, la celda es interactiva (cajetín táctil). */
  onToggle?: (dot: number) => void;
  /** Tamaño del punto en px; por defecto según el ajuste del usuario. */
  size?: number;
  /** Puntos resaltados en vivo (acorde Perkins en curso). */
  pending?: number[];
  label?: string;
  testID?: string;
}

export function BrailleCell({ dots, onToggle, size, pending = [], label, testID }: CellProps) {
  const { theme, settings } = useSettings();
  const base = size ?? (onToggle ? (settings.cellSize === 'large' ? 76 : 60) : settings.cellSize === 'large' ? 22 : 16);
  const gap = Math.round(base * (onToggle ? 0.35 : 0.45));
  const active = new Set(dots);
  const live = new Set(pending);
  // Modo regleta/espejo: al escribir con punzón por el reverso las columnas se invierten.
  const rows = settings.mirror && onToggle ? ROWS.map(([l, r]) => [r, l] as [number, number]) : ROWS;

  if (!onToggle) {
    return (
      <View
        testID={testID}
        accessible
        accessibilityRole="image"
        accessibilityLabel={label ?? `Celda braille: ${describeDots(dots)}`}
        style={[styles.cell, { gap, padding: gap / 2 }]}>
        {rows.map(([l, r]) => (
          <View key={l} style={[styles.row, { gap }]}>
            {[l, r].map((d) => (
              <View
                key={d}
                style={{
                  width: base,
                  height: base,
                  borderRadius: base / 2,
                  borderWidth: 2,
                  borderColor: theme.dotBorder,
                  backgroundColor: active.has(d) ? theme.dotOn : theme.dotOff,
                  opacity: active.has(d) ? 1 : 0.55,
                }}
              />
            ))}
          </View>
        ))}
      </View>
    );
  }

  return (
    <View
      testID={testID}
      accessibilityRole={Platform.OS === 'web' ? ('group' as never) : undefined}
      accessibilityLabel={label ?? `Cajetín braille. Activos: ${describeDots(dots)}`}
      style={[styles.cell, styles.interactive, { gap, padding: gap, borderColor: theme.border, backgroundColor: theme.surface }]}>
      {rows.map(([l, r]) => (
        <View key={l} style={[styles.row, { gap: gap * 1.6 }]}>
          {[l, r].map((d) => {
            const on = active.has(d) || live.has(d);
            return (
              <Focusable
                key={d}
                testID={`dot-${d}`}
                accessibilityRole="checkbox"
                accessibilityLabel={`Punto ${d}`}
                accessibilityState={{ checked: active.has(d) }}
                {...(Platform.OS === 'web' ? ({ 'aria-checked': active.has(d) } as object) : {})}
                onPress={() => onToggle(d)}
                style={{
                  width: base,
                  height: base,
                  borderRadius: base / 2,
                  borderWidth: 3,
                  borderColor: theme.dotBorder,
                  backgroundColor: on ? theme.dotOn : theme.dotOff,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Text
                  style={{
                    color: on ? theme.dotOff : theme.text,
                    fontWeight: '800',
                    fontSize: base * 0.36,
                  }}
                  {...(Platform.OS === 'web' ? ({ 'aria-hidden': true } as object) : { importantForAccessibility: 'no' as const })}>
                  {d}
                </Text>
              </Focusable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** Muestra un texto braille como fila de celdas gráficas + Unicode. */
export function BrailleText({
  braille,
  tokens,
  showUnicode = true,
  label,
  size,
}: {
  braille: string;
  tokens?: CellToken[];
  showUnicode?: boolean;
  label?: string;
  size?: number;
}) {
  const { theme } = useSettings();
  const cells = Array.from(braille);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={styles.textWrap}>
      {cells.map((c, i) =>
        c === ' ' || c === '\n' ? (
          <View key={i} style={{ width: (size ?? 16) * 1.5 }} />
        ) : (
          <View key={i} style={[styles.textCell, { borderColor: theme.border }]}>
            <BrailleCell dots={unicodeToDots(c)} size={size} />
            {showUnicode ? (
              <Text style={{ color: theme.text, fontSize: 18, textAlign: 'center' }}>{c}</Text>
            ) : null}
            {tokens?.[i] ? (
              <Text style={{ color: theme.textMuted, fontSize: 13, textAlign: 'center' }} numberOfLines={1}>
                {tokens[i].kind === 'capital' ? 'MAY' : tokens[i].kind === 'number' ? 'NÚM' : tokens[i].kind === 'interruptor' ? 'INT' : tokens[i].source}
              </Text>
            ) : null}
          </View>
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  cell: { alignSelf: 'center', borderRadius: 12 },
  interactive: { borderWidth: 2, borderRadius: 24 },
  row: { flexDirection: 'row', justifyContent: 'center' },
  textWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'flex-start' },
  textCell: { alignItems: 'center', borderWidth: 1, borderRadius: 10, paddingHorizontal: 2, paddingVertical: 4, minWidth: 44 },
});
