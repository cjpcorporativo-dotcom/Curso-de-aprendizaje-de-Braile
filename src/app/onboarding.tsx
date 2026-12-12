import { useRouter } from 'expo-router';
import { Hand, Keyboard, Monitor, Smartphone } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { BrailleCell } from '@/components/BrailleCell';
import { AppText, Button, Card, Focusable, Screen } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useSettings, type Settings } from '@/context/SettingsContext';
import { speak } from '@/lib/feedback';
import { KEYS, kv } from '@/lib/kv';

const STEP_SPEECH = [
  'Paso 1 de 3. Bienvenida. La celda braille tiene seis puntos. Los puntos 1, 2 y 3 están a la izquierda, de arriba abajo. Los puntos 4, 5 y 6 están a la derecha.',
  'Paso 2 de 3. Elige tu perfil y cómo usarás la aplicación.',
  'Paso 3 de 3. Permisos del dispositivo. Usaremos vibración, voz y almacenamiento local. Pulsa Entendido y continuar.',
];

function detectKeyboard(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  return !window.matchMedia?.('(pointer: coarse)').matches;
}

export default function Onboarding() {
  const router = useRouter();
  const { settings, update, theme } = useSettings();
  const { status } = useAuth();
  const [step, setStep] = useState(0);
  const [demoDot, setDemoDot] = useState(0);

  useEffect(() => {
    if (settings.inputDevice === null) update({ inputDevice: detectKeyboard() ? 'keyboard' : 'touch' });
  }, [settings.inputDevice, update]);

  useEffect(() => {
    if (settings.autoSpeak) speak(STEP_SPEECH[step]);
  }, [step, settings.autoSpeak]);

  useEffect(() => {
    if (step !== 0) return;
    const id = setInterval(() => setDemoDot((d) => (d % 6) + 1), 900);
    return () => clearInterval(id);
  }, [step]);

  const finish = async () => {
    await kv.set(KEYS.onboarding, true);
    router.replace(status === 'signed-in' ? '/learn' : '/login');
  };

  const profiles: { value: NonNullable<Settings['profile']>; label: string; desc: string }[] = [
    { value: 'self', label: 'Aprendo por mi cuenta', desc: 'Ruta guiada de mundos y niveles.' },
    { value: 'teacher', label: 'Soy docente o familia', desc: 'Para enseñar y acompañar a otras personas.' },
    { value: 'low-vision', label: 'Persona con discapacidad visual o baja visión', desc: 'Activa celda grande y lectura de voz.' },
  ];

  return (
    <Screen title="Introducción" maxWidth={720}>
      <View style={styles.header}>
        <AppText variant="small" muted accessibilityLabel={`Paso ${step + 1} de 3`}>
          Paso {step + 1} de 3
        </AppText>
        <Button label="Omitir" variant="ghost" onPress={finish} compact testID="btn-skip" hint="Salta la introducción" />
      </View>

      {step === 0 && (
        <Card>
          <AppText variant="title">Bienvenida</AppText>
          <AppText>
            El braille se lee con los dedos. Cada carácter es una celda de 6 puntos en dos columnas: puntos 1, 2 y 3 a
            la izquierda (de arriba abajo) y puntos 4, 5 y 6 a la derecha.
          </AppText>
          <BrailleCell dots={demoDot ? [demoDot] : []} size={40} label="Celda de ejemplo con los puntos numerados" />
          <AppText style={{ textAlign: 'center', fontWeight: '700' }} accessibilityLiveRegion="polite" accessibilityLabel={demoDot ? `Punto ${demoDot}` : ''}>
            {demoDot ? `Punto ${demoDot}` : ' '}
          </AppText>
          <AppText muted>
            Aprenderás en 5 mundos: primeras letras, alfabeto completo, números y signos, palabras y frases.
          </AppText>
        </Card>
      )}

      {step === 1 && (
        <Card>
          <AppText variant="title">Tu perfil</AppText>
          <View accessibilityRole="radiogroup" accessibilityLabel="Perfil" style={styles.list}>
            {profiles.map((p) => {
              const selected = settings.profile === p.value;
              return (
                <Focusable
                  key={p.value}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  {...(Platform.OS === 'web' ? ({ 'aria-checked': selected } as object) : {})}
                  accessibilityLabel={`${p.label}. ${p.desc}`}
                  onPress={() =>
                    update(p.value === 'low-vision' ? { profile: p.value, cellSize: 'large', autoSpeak: true } : { profile: p.value })
                  }
                  style={[styles.option, { borderColor: selected ? theme.primary : theme.border, backgroundColor: selected ? theme.surfaceAlt : theme.surface, borderWidth: selected ? 3 : 1.5 }]}>
                  <AppText style={{ fontWeight: '800' }}>{p.label}</AppText>
                  <AppText variant="small" muted>
                    {p.desc}
                  </AppText>
                </Focusable>
              );
            })}
          </View>

          <AppText variant="h2">Tu dispositivo</AppText>
          <View style={styles.deviceRow}>
            <Button
              label="Pantalla táctil"
              icon={<Smartphone color={settings.inputDevice === 'touch' ? theme.onPrimary : theme.text} size={20} />}
              variant={settings.inputDevice === 'touch' ? 'primary' : 'secondary'}
              onPress={() => update({ inputDevice: 'touch' })}
              accessibilityLabel={`Pantalla táctil${settings.inputDevice === 'touch' ? ', seleccionado' : ''}`}
            />
            <Button
              label="Teclado de PC"
              icon={<Monitor color={settings.inputDevice === 'keyboard' ? theme.onPrimary : theme.text} size={20} />}
              variant={settings.inputDevice === 'keyboard' ? 'primary' : 'secondary'}
              onPress={() => update({ inputDevice: 'keyboard', perkins: true })}
              accessibilityLabel={`Teclado de PC${settings.inputDevice === 'keyboard' ? ', seleccionado' : ''}`}
            />
          </View>
          {settings.inputDevice === 'keyboard' ? (
            <Card style={{ backgroundColor: theme.surfaceAlt }}>
              <View style={styles.inline}>
                <Keyboard color={theme.text} size={22} />
                <AppText variant="h3">Tutorial rápido: teclado Perkins</AppText>
              </View>
              <AppText>Mano izquierda: F = punto 1, D = punto 2, S = punto 3.</AppText>
              <AppText>Mano derecha: J = punto 4, K = punto 5, L = punto 6.</AppText>
              <AppText>Pulsa las teclas a la vez y suéltalas: se escribe una celda. Por ejemplo, F + D es la letra B.</AppText>
              <AppText>Espacio separa palabras y Enter comprueba tu respuesta.</AppText>
            </Card>
          ) : (
            <View style={styles.inline}>
              <Hand color={theme.text} size={22} />
              <AppText style={styles.flex}>Toca los puntos del cajetín en pantalla para activarlos o desactivarlos.</AppText>
            </View>
          )}
        </Card>
      )}

      {step === 2 && (
        <Card>
          <AppText variant="title">Permisos del dispositivo</AppText>
          <AppText>Para enseñarte mejor, la aplicación usa:</AppText>
          <AppText>• Vibración (solo móvil): confirma cada punto y te avisa si aciertas o fallas.</AppText>
          <AppText>• Síntesis de voz: lee en voz alta letras, palabras y resultados. Puedes desactivarla en Ajustes.</AppText>
          <AppText>• Almacenamiento local: guarda tu progreso y la práctica para usarla sin internet.</AppText>
          <AppText muted>
            Ninguno de estos permisos accede a tus contactos, fotos, micrófono ni ubicación. Tus datos no se venden.
          </AppText>
        </Card>
      )}

      <View style={styles.nav}>
        {step > 0 ? <Button label="Atrás" variant="secondary" onPress={() => setStep(step - 1)} /> : <View />}
        {step < 2 ? (
          <Button label="Siguiente" onPress={() => setStep(step + 1)} testID="btn-next" />
        ) : (
          <Button label="Entendido y continuar" onPress={finish} testID="btn-finish-onboarding" />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  list: { gap: 10 },
  option: { borderRadius: 14, padding: 14, gap: 4 },
  deviceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  nav: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
});
