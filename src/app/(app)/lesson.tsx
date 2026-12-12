import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, Star, Volume2 } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BrailleText } from '@/components/BrailleCell';
import { BrailleWriter } from '@/components/BrailleWriter';
import { AppText, Banner, Button, Card, Screen } from '@/components/ui';
import { useProgress, MEDALS } from '@/context/ProgressContext';
import { useQuota } from '@/context/QuotaContext';
import { useSettings } from '@/context/SettingsContext';
import { buildExercises, findLevel, spokenName, type Exercise } from '@/data/curriculum';
import { usePerkins } from '@/hooks/usePerkins';
import { announce, speak, vibrate } from '@/lib/feedback';
import { describeBraille, sameBraille, textToBraille } from '@/utils/brailleEngine';

type Phase = 'intro' | 'play' | 'done' | 'blocked';

export default function Lesson() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const level = findLevel(String(id ?? ''));
  const router = useRouter();
  const { settings, theme } = useSettings();
  const { consume } = useQuota();
  const { completeLevel } = useProgress();

  const [phase, setPhase] = useState<Phase>('intro');
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [index, setIndex] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [result, setResult] = useState<{ stars: number; medals: string[] } | null>(null);
  const [blockedMsg, setBlockedMsg] = useState('');

  const ex = exercises[index];
  const tokensLabel = useMemo(() => (ex ? describeBraille(ex.braille) : ''), [ex]);

  const say = useCallback((t: string) => (settings.autoSpeak ? speak(t) : announce(t)), [settings.autoSpeak]);

  const start = async () => {
    if (!level) return;
    const res = await consume('lesson');
    if (!res.allowed) {
      setBlockedMsg(
        res.error ?? 'Has alcanzado tu límite diario de lecciones. Vuelve mañana o pide a la administración que lo amplíe.',
      );
      setPhase('blocked');
      return;
    }
    const list = buildExercises(level, level.items.length > 4 ? 10 : 8);
    setExercises(list);
    setIndex(0);
    setCorrect(0);
    setFeedback(null);
    setPhase('play');
    say(list[0].mode === 'read' ? `${list[0].prompt} ${describeBraille(list[0].braille)}` : list[0].prompt);
  };

  const answer = (ok: boolean) => {
    if (!ex || feedback) return;
    if (ok) setCorrect((c) => c + 1);
    const detail = `${spokenName(ex.target)} se escribe: ${describeBraille(ex.braille)}.`;
    const text = ok ? `¡Correcto! ${detail}` : `Incorrecto. ${detail}`;
    setFeedback({ ok, text });
    vibrate(ok ? 'success' : 'error', settings.haptics);
    say(text);
  };

  const next = () => {
    if (!feedback || !level) return;
    setFeedback(null);
    if (index + 1 < exercises.length) {
      const n = exercises[index + 1];
      setIndex(index + 1);
      say(n.mode === 'read' ? `${n.prompt} ${describeBraille(n.braille)}` : n.prompt);
      return;
    }
    const total = exercises.length;
    const finalCorrect = correct;
    const ratio = finalCorrect / total;
    const stars = ratio >= 0.9 ? 3 : ratio >= 0.7 ? 2 : ratio >= 0.5 ? 1 : 0;
    const medals = stars > 0 ? completeLevel(level.id, stars, finalCorrect * 10) : [];
    setResult({ stars, medals });
    setPhase('done');
    say(
      stars > 0
        ? `Lección completada con ${stars} estrellas. ${finalCorrect} de ${total} aciertos.`
        : `Necesitas al menos la mitad de aciertos. Obtuviste ${finalCorrect} de ${total}. Inténtalo otra vez.`,
    );
  };

  // Teclas 1-4 para responder en modo lectura y Enter para continuar.
  usePerkins(phase === 'play' && (ex?.mode === 'read' || !!feedback), {
    onDigit: (n) => {
      if (ex?.mode === 'read' && !feedback && ex.options[n - 1]) answer(ex.options[n - 1] === ex.target);
    },
    onEnter: () => feedback && next(),
  });

  if (!level) {
    return (
      <Screen title="Lección no encontrada">
        <Banner tone="error">No encontramos esa lección.</Banner>
        <Button label="Volver a la ruta" onPress={() => router.replace('/learn')} />
      </Screen>
    );
  }

  return (
    <Screen maxWidth={760} title={`Lección: ${level.title}`}>
      <View style={styles.top}>
        <Button label="Ruta" variant="ghost" compact icon={<ArrowLeft color={theme.text} size={20} />} onPress={() => router.navigate('/learn')} />
        {phase === 'play' ? (
          <AppText accessibilityLabel={`Ejercicio ${index + 1} de ${exercises.length}`} style={{ fontWeight: '700' }}>
            {index + 1} / {exercises.length}
          </AppText>
        ) : null}
      </View>
      <AppText variant="title">{level.title}</AppText>

      {phase === 'intro' && (
        <Card>
          <AppText>{level.intro}</AppText>
          <AppText variant="h3">Practicarás:</AppText>
          <BrailleText braille={textToBraille(level.items.join(' '))} label={`Elementos: ${level.items.join(', ')}`} />
          <AppText muted>{level.items.join('  ·  ')}</AppText>
          <View style={styles.row}>
            <Button label="Escuchar explicación" variant="secondary" icon={<Volume2 color={theme.text} size={20} />} onPress={() => speak(level.intro, { force: true })} />
            <Button label="Empezar lección" onPress={start} testID="btn-start-lesson" hint="Consume 1 lección de tu cuota diaria" />
          </View>
        </Card>
      )}

      {phase === 'blocked' && <Banner tone="warning">{blockedMsg}</Banner>}

      {phase === 'play' && ex && (
        <Card>
          <AppText variant="h2" accessibilityLiveRegion="polite">
            {ex.prompt}
          </AppText>
          {ex.mode === 'read' ? (
            <>
              <View style={styles.center}>
                <BrailleText braille={ex.braille} size={settings.cellSize === 'large' ? 30 : 22} label={`Braille: ${tokensLabel}`} />
              </View>
              <View style={styles.options} accessibilityRole="radiogroup" accessibilityLabel="Opciones de respuesta">
                {ex.options.map((opt, i) => {
                  const show = !!feedback;
                  const isRight = opt === ex.target;
                  return (
                    <Button
                      key={opt}
                      testID={`option-${i + 1}`}
                      label={`${i + 1}. ${opt}`}
                      accessibilityLabel={`Opción ${i + 1}: ${opt}`}
                      variant={show && isRight ? 'primary' : 'secondary'}
                      disabled={show}
                      onPress={() => answer(isRight)}
                      style={styles.option}
                    />
                  );
                })}
              </View>
              <AppText variant="small" muted>
                Con teclado: pulsa 1, 2, 3 o 4 para responder.
              </AppText>
            </>
          ) : (
            <>
              <Button
                label="Escuchar qué escribir"
                variant="ghost"
                compact
                icon={<Volume2 color={theme.text} size={20} />}
                onPress={() => speak(ex.prompt, { force: true })}
              />
              {!feedback ? <BrailleWriter key={index} onSubmit={(b) => answer(sameBraille(b, ex.braille))} /> : null}
            </>
          )}

          {feedback ? (
            <>
              <Banner tone={feedback.ok ? 'success' : 'error'}>{feedback.text}</Banner>
              <BrailleText braille={ex.braille} tokens={undefined} label={`Respuesta correcta: ${tokensLabel}`} />
              <Button label={index + 1 < exercises.length ? 'Siguiente (Enter)' : 'Ver resultado (Enter)'} onPress={next} testID="btn-next-exercise" />
            </>
          ) : null}
        </Card>
      )}

      {phase === 'done' && result && (
        <Card>
          <AppText variant="h2">{result.stars > 0 ? '¡Lección completada!' : 'Casi lo logras'}</AppText>
          <View style={styles.row} accessible accessibilityLabel={`${result.stars} de 3 estrellas`}>
            {[1, 2, 3].map((n) => (
              <Star key={n} size={40} color={theme.primary} fill={n <= result.stars ? theme.primary : 'transparent'} />
            ))}
          </View>
          <AppText>
            {correct} de {exercises.length} aciertos.
          </AppText>
          {result.medals.map((m) => (
            <Banner key={m} tone="success">
              Nueva medalla: {MEDALS[m]?.title}. {MEDALS[m]?.description}
            </Banner>
          ))}
          <View style={styles.row}>
            <Button label="Repetir" variant="secondary" onPress={start} />
            <Button label="Volver a la ruta" onPress={() => router.navigate('/learn')} testID="btn-back-route" />
          </View>
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
  center: { alignItems: 'center', paddingVertical: 8 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  option: { flexGrow: 1, flexBasis: '45%' },
});
