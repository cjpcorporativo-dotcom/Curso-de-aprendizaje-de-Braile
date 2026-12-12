import { Play, Timer } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BrailleText } from '@/components/BrailleCell';
import { BrailleWriter } from '@/components/BrailleWriter';
import { QuotaMeter } from '@/components/QuotaMeter';
import { AppText, Banner, Button, Card, Screen, Segmented } from '@/components/ui';
import { MEDALS, useProgress } from '@/context/ProgressContext';
import { useQuota } from '@/context/QuotaContext';
import { useSettings } from '@/context/SettingsContext';
import { spokenName } from '@/data/curriculum';
import { usePerkins } from '@/hooks/usePerkins';
import { announce, speak, vibrate } from '@/lib/feedback';
import { describeBraille, sameBraille, textToBraille } from '@/utils/brailleEngine';

const POOL = 'abcdefghijklmnopqrstuvwxyzñáéíóú'.split('').concat('1234567890'.split(''));
const DURATION = 60;
type Mode = 'read' | 'write';

function pick<T>(arr: T[]) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function makeQuestion() {
  const target = pick(POOL);
  const opts = new Set([target]);
  while (opts.size < 4) opts.add(pick(POOL));
  return { target, braille: textToBraille(target), options: [...opts].sort(() => Math.random() - 0.5) };
}

/** Reto contrarreloj de 60 segundos (estilo Brailliac). */
export default function Challenge() {
  const { settings, theme } = useSettings();
  const { consume } = useQuota();
  const { progress, recordChallenge } = useProgress();
  const [mode, setMode] = useState<Mode>('read');
  const [running, setRunning] = useState(false);
  const [timeLeft, setTimeLeft] = useState(DURATION);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [q, setQ] = useState(makeQuestion);
  const [flash, setFlash] = useState<'ok' | 'bad' | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<string | null>(null);
  const scoreRef = useRef({ score: 0, maxStreak: 0 });

  const say = useCallback((t: string) => (settings.autoSpeak ? speak(t) : announce(t)), [settings.autoSpeak]);

  const ask = useCallback(
    (nq: ReturnType<typeof makeQuestion>, m: Mode) => {
      say(m === 'read' ? describeBraille(nq.braille) : `Escribe ${spokenName(nq.target)}`);
    },
    [say],
  );

  const start = async () => {
    const res = await consume('challenge');
    if (!res.allowed) {
      setBlocked(res.error ?? 'Llegaste a tu límite diario de retos.');
      return;
    }
    setBlocked(null);
    setSummary(null);
    setScore(0);
    setStreak(0);
    scoreRef.current = { score: 0, maxStreak: 0 };
    setTimeLeft(DURATION);
    const nq = makeQuestion();
    setQ(nq);
    setRunning(true);
    ask(nq, mode);
  };

  const finish = useCallback(() => {
    setRunning(false);
    const { score: s, maxStreak: ms } = scoreRef.current;
    const medals = recordChallenge(s, ms);
    const text = `¡Tiempo! Puntuación: ${s}. Mejor racha: ${ms}.${medals.map((m) => ` Nueva medalla: ${MEDALS[m].title}.`).join('')}`;
    setSummary(text);
    say(text);
  }, [recordChallenge, say]);

  useEffect(() => {
    if (!running) return;
    const end = Date.now() + DURATION * 1000;
    let announced = false;
    const id = setInterval(() => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setTimeLeft(left);
      if (left <= 10 && !announced) {
        announced = true;
        announce('Quedan 10 segundos');
      }
      if (left === 0) {
        clearInterval(id);
        finish();
      }
    }, 250);
    return () => clearInterval(id);
  }, [running, finish]);

  const answer = (ok: boolean) => {
    if (!running) return;
    vibrate(ok ? 'success' : 'error', settings.haptics);
    setFlash(ok ? 'ok' : 'bad');
    setTimeout(() => setFlash(null), 300);
    if (ok) {
      const ns = streak + 1;
      setScore((s) => s + 1 + Math.floor(ns / 5));
      setStreak(ns);
      scoreRef.current.score += 1 + Math.floor(ns / 5);
      scoreRef.current.maxStreak = Math.max(scoreRef.current.maxStreak, ns);
    } else {
      setStreak(0);
      announce(`Era ${spokenName(q.target)}`);
    }
    const nq = makeQuestion();
    setQ(nq);
    ask(nq, mode);
  };

  usePerkins(running && mode === 'read', {
    onDigit: (n) => q.options[n - 1] && answer(q.options[n - 1] === q.target),
  });

  return (
    <Screen title="Reto contrarreloj" maxWidth={760}>
      <AppText variant="title">Reto contrarreloj</AppText>
      <AppText muted>
        60 segundos para acertar todas las que puedas. Cada 5 aciertos seguidos ganas puntos extra. Récord: {progress.bestChallenge} puntos.
      </AppText>
      {!running ? (
        <Card>
          <Segmented<Mode>
            label="Tipo de reto"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'read', label: 'Lectura' },
              { value: 'write', label: 'Escritura' },
            ]}
          />
          <QuotaMeter actions={['challenge']} compact />
          <Button label="Empezar reto" icon={<Play color={theme.onPrimary} size={20} />} onPress={start} testID="btn-start-challenge" />
          {blocked ? <Banner tone="warning">{blocked}</Banner> : null}
          {summary ? <Banner tone="success">{summary}</Banner> : null}
        </Card>
      ) : (
        <Card style={flash ? { borderColor: flash === 'ok' ? theme.success : theme.danger, borderWidth: 4 } : undefined}>
          <View style={styles.stats}>
            <View style={styles.stat} accessible accessibilityLabel={`Tiempo restante: ${timeLeft} segundos`}>
              <Timer color={timeLeft <= 10 ? theme.danger : theme.text} size={22} />
              <AppText variant="h2" style={{ color: timeLeft <= 10 ? theme.danger : theme.text }}>
                {timeLeft}s
              </AppText>
            </View>
            <AppText variant="h2" accessibilityLabel={`Puntos: ${score}`}>
              {score} pts
            </AppText>
            <AppText variant="h3" accessibilityLabel={`Racha: ${streak}`}>
              Racha {streak}
            </AppText>
          </View>
          {mode === 'read' ? (
            <>
              <View style={styles.center}>
                <BrailleText braille={q.braille} size={settings.cellSize === 'large' ? 32 : 24} label={describeBraille(q.braille)} />
              </View>
              <View style={styles.options}>
                {q.options.map((o, i) => (
                  <Button key={`${q.target}-${o}`} label={`${i + 1}. ${o.toUpperCase()}`} variant="secondary" onPress={() => answer(o === q.target)} style={styles.option} />
                ))}
              </View>
            </>
          ) : (
            <>
              <AppText variant="h2">Escribe: {q.target.toUpperCase()}</AppText>
              <BrailleWriter key={`${q.target}-${score}-${streak}`} onSubmit={(b) => answer(sameBraille(b, q.braille))} />
            </>
          )}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  center: { alignItems: 'center', paddingVertical: 10 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  option: { flexGrow: 1, flexBasis: '45%' },
});
