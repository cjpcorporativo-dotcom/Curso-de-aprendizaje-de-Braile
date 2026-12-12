import { Check, Delete, Plus, Space } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { BrailleCell, BrailleText } from '@/components/BrailleCell';
import { AppText, Button } from '@/components/ui';
import { useSettings } from '@/context/SettingsContext';
import { announce, speak, vibrate } from '@/lib/feedback';
import { usePerkins } from '@/hooks/usePerkins';
import { brailleToText, cellFromDotSet, describeDots } from '@/utils/brailleEngine';

/**
 * Escritura braille: cajetín táctil de 6 puntos + teclado Perkins (F D S J K L).
 * Acumula celdas y las entrega con onSubmit (botón Comprobar o tecla Enter).
 */
export function BrailleWriter({
  onSubmit,
  submitLabel = 'Comprobar',
  disabled,
  showDecoded = false,
}: {
  onSubmit: (braille: string) => void;
  submitLabel?: string;
  disabled?: boolean;
  showDecoded?: boolean;
}) {
  const { settings, theme } = useSettings();
  const [dots, setDots] = useState<number[]>([]);
  const [pending, setPending] = useState<number[]>([]);
  const [written, setWritten] = useState('');
  const isWeb = Platform.OS === 'web';

  const appendCell = useCallback(
    (cellDots: number[]) => {
      if (cellDots.length === 0) return;
      const cell = cellFromDotSet(cellDots);
      setWritten((w) => w + cell);
      setDots([]);
      vibrate('tap', settings.haptics);
      const msg = `Celda añadida: ${describeDots(cellDots)}`;
      if (settings.autoSpeak) speak(msg);
      else announce(msg);
    },
    [settings.haptics, settings.autoSpeak],
  );

  const toggle = (d: number) => {
    setDots((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]));
    vibrate('tap', settings.haptics);
  };

  const addSpace = useCallback(() => {
    setWritten((w) => w + ' ');
    announce('Espacio');
  }, []);

  const backspace = useCallback(() => {
    if (dots.length) {
      setDots([]);
      announce('Celda en edición borrada');
      return;
    }
    setWritten((w) => w.slice(0, -1));
    announce('Última celda borrada');
  }, [dots.length]);

  const submit = useCallback(() => {
    const final = dots.length ? written + cellFromDotSet(dots) : written;
    if (!final.trim()) {
      announce('Escribe al menos una celda antes de comprobar');
      return;
    }
    onSubmit(final);
    setWritten('');
    setDots([]);
  }, [dots, written, onSubmit]);

  usePerkins(!disabled && settings.perkins, {
    onCell: appendCell,
    onChordChange: setPending,
    onSpace: addSpace,
    onEnter: submit,
    onBackspace: backspace,
  });

  return (
    <View style={styles.wrap}>
      <BrailleCell dots={dots} pending={pending} onToggle={disabled ? undefined : toggle} testID="cajetin" />

      <View
        style={[styles.output, { borderColor: theme.border, backgroundColor: theme.surface }]}
        accessibilityLiveRegion="polite"
        testID="writer-output">
        <AppText variant="small" muted>
          Escrito ({Array.from(written.replace(/ /g, '')).length} celdas):
        </AppText>
        {written ? (
          <BrailleText braille={written} size={10} label={`Has escrito: ${written}`} />
        ) : (
          <AppText muted>Aún no has escrito nada.</AppText>
        )}
        {showDecoded && written ? <AppText>Se lee: {brailleToText(written)}</AppText> : null}
      </View>

      <View style={styles.actions}>
        <Button
          label="Añadir celda"
          icon={<Plus color={theme.text} size={20} />}
          variant="secondary"
          onPress={() => appendCell(dots)}
          disabled={disabled || dots.length === 0}
          testID="btn-add-cell"
          compact
        />
        <Button label="Espacio" icon={<Space color={theme.text} size={20} />} variant="secondary" onPress={addSpace} disabled={disabled} compact />
        <Button label="Borrar" icon={<Delete color={theme.text} size={20} />} variant="secondary" onPress={backspace} disabled={disabled} compact />
        <Button
          label={submitLabel}
          icon={<Check color={theme.onPrimary} size={20} />}
          onPress={submit}
          disabled={disabled}
          testID="btn-submit"
          compact
        />
      </View>

      {isWeb && settings.perkins ? (
        <AppText variant="small" muted>
          Teclado Perkins activo: pulsa a la vez F (1), D (2), S (3), J (4), K (5), L (6) y suelta para añadir la
          celda. Espacio separa palabras, Retroceso borra y Enter comprueba.
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 16, alignItems: 'stretch' },
  output: { borderWidth: 1.5, borderRadius: 12, padding: 12, gap: 8, minHeight: 80 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
});
