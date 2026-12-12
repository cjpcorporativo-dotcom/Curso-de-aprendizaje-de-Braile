import { useRouter } from 'expo-router';
import { ShieldCheck } from 'lucide-react-native';
import { Platform } from 'react-native';

import { BrailleCell } from '@/components/BrailleCell';
import { AppText, Button, Card, Screen, Segmented, ToggleRow } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useSettings, type Settings } from '@/context/SettingsContext';

export default function SettingsScreen() {
  const { settings, update, theme } = useSettings();
  const { profile } = useAuth();
  const router = useRouter();
  const isWeb = Platform.OS === 'web';

  return (
    <Screen title="Ajustes" maxWidth={760}>
      <AppText variant="title">Ajustes de accesibilidad</AppText>

      <Card>
        <Segmented<Settings['themeMode']>
          label="Modo de alto contraste"
          value={settings.themeMode}
          onChange={(v) => update({ themeMode: v })}
          options={[
            { value: 'light', label: 'Claro' },
            { value: 'dark', label: 'Oscuro' },
            { value: 'system', label: 'Según el sistema' },
          ]}
        />
        <Segmented<Settings['cellSize']>
          label="Tamaño de la celda braille"
          value={settings.cellSize}
          onChange={(v) => update({ cellSize: v })}
          options={[
            { value: 'normal', label: 'Normal' },
            { value: 'large', label: 'Grande' },
          ]}
        />
        <BrailleCell dots={[1, 4, 5]} label="Vista previa: letra D" />
      </Card>

      <Card>
        <ToggleRow
          label="Lectura de voz automática"
          description="Lee en voz alta los ejercicios y resultados."
          value={settings.autoSpeak}
          onChange={(v) => update({ autoSpeak: v })}
          testID="toggle-voice"
        />
        <ToggleRow
          label="Vibración háptica"
          description={isWeb ? 'Solo disponible en teléfonos y tabletas.' : 'Vibra al tocar puntos y al responder.'}
          value={settings.haptics}
          onChange={(v) => update({ haptics: v })}
        />
        <ToggleRow
          label="Modo teclado Perkins (F D S J K L)"
          description="En computadora, escribe celdas pulsando a la vez F=1, D=2, S=3, J=4, K=5, L=6."
          value={settings.perkins}
          onChange={(v) => update({ perkins: v })}
          testID="toggle-perkins"
        />
        <ToggleRow
          label="Modo regleta (espejo)"
          description="Invierte las columnas del cajetín, como al escribir con regleta y punzón."
          value={settings.mirror}
          onChange={(v) => update({ mirror: v })}
        />
      </Card>

      {profile?.role === 'admin' ? (
        <Button
          label="Abrir panel de administración"
          icon={<ShieldCheck color={theme.onPrimary} size={20} />}
          onPress={() => router.navigate('/admin')}
          testID="btn-admin"
        />
      ) : null}
      <Button label="Políticas de privacidad y términos" variant="ghost" onPress={() => router.push('/privacidad')} />
    </Screen>
  );
}
