import { RotateCcw, Volume2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BrailleCell, BrailleText } from '@/components/BrailleCell';
import { BrailleWriter } from '@/components/BrailleWriter';
import { AppText, Banner, Button, Card, Focusable, Screen, Segmented } from '@/components/ui';
import { useSettings } from '@/context/SettingsContext';
import { announce, speak, vibrate } from '@/lib/feedback';
import { KEYS, kv } from '@/lib/kv';
import { describeChar, sameBraille, textToBraille, unicodeToDots } from '@/utils/brailleEngine';

type Cat = 'letters' | 'accents' | 'numbers' | 'punct';

const CATEGORIES: Record<Cat, { label: string; chars: string[] }> = {
  letters: { label: 'Letras', chars: 'abcdefghijklmnopqrstuvwxyz'.split('') },
  accents: { label: 'Tildes y Ñ', chars: ['á', 'é', 'í', 'ó', 'ú', 'ü', 'ñ'] },
  numbers: { label: 'Números', chars: '1234567890'.split('') },
  punct: { label: 'Puntuación', chars: ['.', ',', ';', ':', '¿', '?', '¡', '!', '"', '(', ')', '-', 'mayúscula', 'número'] },
};

const SIGN_CELLS: Record<string, string> = { mayúscula: '⠨', número: '⠼' };

function cellsFor(ch: string) {
  return SIGN_CELLS[ch] ?? textToBraille(ch);
}

interface PracticeStats {
  correct: number;
  attempts: number;
}

/** Diccionario accesible + práctica rápida offline (sin cuota y sin internet). */
export default function Dictionary() {
  const { theme, settings } = useSettings();
  const [cat, setCat] = useState<Cat>('letters');
  const [selected, setSelected] = useState<string | null>(null);
  const [practice, setPractice] = useState<string | null>(null);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [stats, setStats] = useState<PracticeStats>({ correct: 0, attempts: 0 });

  useEffect(() => {
    kv.get<PracticeStats>(KEYS.practice, { correct: 0, attempts: 0 }).then(setStats);
  }, []);

  const choose = (ch: string) => {
    setSelected(ch);
    vibrate('tap', settings.haptics);
    speak(describeChar(ch), { force: true });
  };

  const newPractice = () => {
    const pool = CATEGORIES[cat].chars.filter((c) => !SIGN_CELLS[c]);
    const ch = pool[Math.floor(Math.random() * pool.length)];
    setPractice(ch);
    setResult(null);
    speak(`Escribe: ${describeChar(ch).split(':')[0]}`, { force: true });
  };

  const check = (b: string) => {
    if (!practice) return;
    const ok = sameBraille(b, cellsFor(practice));
    const text = ok ? `¡Correcto! ${describeChar(practice)}` : `No es correcto. ${describeChar(practice)}`;
    setResult({ ok, text });
    vibrate(ok ? 'success' : 'error', settings.haptics);
    if (settings.autoSpeak) speak(text);
    else announce(text);
    const next = { correct: stats.correct + (ok ? 1 : 0), attempts: stats.attempts + 1 };
    setStats(next);
    kv.set(KEYS.practice, next);
  };

  return (
    <Screen title="Diccionario">
      <AppText variant="title">Diccionario braille</AppText>
      <Segmented<Cat>
        label="Categoría"
        value={cat}
        onChange={(c) => {
          setCat(c);
          setSelected(null);
          setPractice(null);
        }}
        options={(Object.keys(CATEGORIES) as Cat[]).map((k) => ({ value: k, label: CATEGORIES[k].label }))}
      />

      {selected ? (
        <Card>
          <AppText variant="h2" accessibilityLiveRegion="polite">
            {describeChar(selected)}
          </AppText>
          <BrailleText braille={cellsFor(selected)} size={settings.cellSize === 'large' ? 30 : 22} label={describeChar(selected)} />
          <Button label="Escuchar de nuevo" variant="secondary" compact icon={<Volume2 color={theme.text} size={18} />} onPress={() => speak(describeChar(selected), { force: true })} />
        </Card>
      ) : null}

      <View style={styles.grid} accessibilityRole="list">
        {CATEGORIES[cat].chars.map((ch) => {
          const cells = cellsFor(ch);
          const isSel = selected === ch;
          return (
            <Focusable
              key={ch}
              testID={`dict-${ch}`}
              accessibilityRole="button"
              accessibilityLabel={describeChar(ch)}
              accessibilityState={{ selected: isSel }}
              onPress={() => choose(ch)}
              style={[styles.tile, { borderColor: isSel ? theme.primary : theme.border, borderWidth: isSel ? 3 : 1.5, backgroundColor: theme.surface }]}>
              <View style={styles.tileCells}>
                {Array.from(cells).map((c, i) => (
                  <BrailleCell key={i} dots={unicodeToDots(c)} size={settings.cellSize === 'large' ? 14 : 10} />
                ))}
              </View>
              <Text style={[styles.tileLabel, { color: theme.text }]}>{ch.length > 1 ? ch : ch.toUpperCase()}</Text>
            </Focusable>
          );
        })}
      </View>

      <Card>
        <AppText variant="h2">Práctica rápida (sin internet)</AppText>
        <AppText muted>
          Aciertos guardados en este dispositivo: {stats.correct} de {stats.attempts}. No consume tu cuota diaria.
        </AppText>
        {practice ? (
          <>
            <AppText variant="h3">Escribe: {practice.toUpperCase()}</AppText>
            {!result ? <BrailleWriter key={practice} onSubmit={check} /> : null}
            {result ? <Banner tone={result.ok ? 'success' : 'error'}>{result.text}</Banner> : null}
            {result ? <Button label="Otra" icon={<RotateCcw color={theme.onPrimary} size={18} />} onPress={newPractice} /> : null}
          </>
        ) : (
          <Button label={`Practicar ${CATEGORIES[cat].label.toLowerCase()}`} onPress={newPractice} testID="btn-practice" />
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: 92, minHeight: 104, borderRadius: 14, alignItems: 'center', justifyContent: 'center', padding: 8, gap: 6 },
  tileCells: { flexDirection: 'row', gap: 4 },
  tileLabel: { fontSize: 20, fontWeight: '800' },
});
