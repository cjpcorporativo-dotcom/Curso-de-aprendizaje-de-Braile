import { ArrowLeftRight, CloudUpload, Copy, Download, Volume2 } from 'lucide-react-native';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { BrailleText } from '@/components/BrailleCell';
import { BrailleWriter } from '@/components/BrailleWriter';
import { QuotaMeter } from '@/components/QuotaMeter';
import { AppText, Banner, Button, Card, focusRing, Screen, Segmented } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useQuota } from '@/context/QuotaContext';
import { useSettings } from '@/context/SettingsContext';
import { announce, speak } from '@/lib/feedback';
import { exportTextFile, timestampedName, uploadTextFile } from '@/lib/files';
import { brailleToText, describeBraille, fromBRF, textToBraille, textToCells, toBRF } from '@/utils/brailleEngine';

type Dir = 'toBraille' | 'toText';

export default function Translator() {
  const { theme, settings } = useSettings();
  const { consume, quota } = useQuota();
  const { session, isDemo } = useAuth();
  const [dir, setDir] = useState<Dir>('toBraille');
  const [input, setInput] = useState('');
  const [focused, setFocused] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'success' | 'error' | 'warning'; text: string } | null>(null);
  const lastCounted = useRef('');

  // Admite braille Unicode o Braille ASCII (.brf) pegado.
  const brailleIn = useMemo(() => (/^[⠀-⠿\s]*$/.test(input) ? input : fromBRF(input)), [input]);
  const text = dir === 'toBraille' ? input : brailleToText(brailleIn);
  const braille = dir === 'toBraille' ? textToBraille(input) : brailleIn;
  const tokens = useMemo(() => (dir === 'toBraille' ? textToCells(input) : undefined), [dir, input]);
  const exhausted = !!quota && !quota.translator.unlimited && (quota.translator.remaining ?? 0) <= 0;

  // Cuenta 1 traducción cuando el texto deja de cambiar 1,5 s (no por cada tecla).
  useEffect(() => {
    const trimmed = input.trim();
    if (!trimmed || trimmed === lastCounted.current) return;
    const t = setTimeout(async () => {
      lastCounted.current = trimmed;
      const res = await consume('translator');
      if (!res.allowed) setMsg({ tone: 'warning', text: res.error ?? 'Llegaste al límite diario de traducciones.' });
    }, 1500);
    return () => clearTimeout(t);
  }, [input, consume]);

  const copy = async () => {
    await Clipboard.setStringAsync(dir === 'toBraille' ? braille : text);
    setMsg({ tone: 'success', text: 'Copiado al portapapeles.' });
    announce('Copiado al portapapeles');
  };

  const exportBrf = () => exportTextFile(timestampedName('braille', 'brf'), toBRF(braille), 'application/octet-stream');
  const exportTxt = () =>
    exportTextFile(timestampedName('braille', 'txt'), `${text}\n\n${braille}\n`, 'text/plain');

  const saveCloud = async () => {
    setMsg(null);
    if (isDemo || !session) {
      setMsg({ tone: 'warning', text: 'Guardar en la nube requiere iniciar sesión con una cuenta autorizada.' });
      return;
    }
    const res = await consume('storage_upload');
    if (!res.allowed) {
      setMsg({ tone: 'warning', text: res.error ?? 'Llegaste al límite diario de archivos guardados.' });
      return;
    }
    const err = await uploadTextFile(session.user.id, timestampedName('traduccion', 'brf'), toBRF(braille));
    setMsg(err ? { tone: 'error', text: err } : { tone: 'success', text: 'Archivo .brf guardado en tu carpeta de la nube.' });
  };

  const hasContent = input.trim().length > 0;

  return (
    <Screen title="Traductor">
      <AppText variant="title">Traductor braille</AppText>
      <QuotaMeter actions={['translator', 'storage_upload']} compact />

      <Segmented<Dir>
        label="Dirección"
        value={dir}
        onChange={(d) => {
          setDir(d);
          setInput('');
          setMsg(null);
        }}
        options={[
          { value: 'toBraille', label: 'Texto → Braille' },
          { value: 'toText', label: 'Braille → Texto' },
        ]}
      />

      <Card>
        <AppText variant="h3" nativeID="input-label">
          {dir === 'toBraille' ? 'Escribe texto en español' : 'Pega braille Unicode o .brf, o escríbelo con el cajetín'}
        </AppText>
        <TextInput
          testID="translator-input"
          accessibilityLabel={dir === 'toBraille' ? 'Texto en español para traducir' : 'Braille para traducir a texto'}
          value={input}
          onChangeText={setInput}
          multiline
          placeholder={dir === 'toBraille' ? 'Ejemplo: Tengo 2 manos.' : 'Ejemplo: ⠨⠞⠑⠝⠛⠕ ⠼⠃ ⠍⠁⠝⠕⠎⠄'}
          placeholderTextColor={theme.textMuted}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[
            styles.input,
            { color: theme.text, borderColor: theme.border, backgroundColor: theme.bg, fontSize: dir === 'toText' ? 26 : 19 },
            focusRing(theme, focused),
          ]}
        />
        {dir === 'toText' ? (
          <BrailleWriter submitLabel="Añadir al texto" onSubmit={(b) => setInput((cur) => cur + b)} showDecoded />
        ) : null}
        <View style={styles.row}>
          <Button
            label="Invertir"
            variant="ghost"
            compact
            icon={<ArrowLeftRight color={theme.text} size={18} />}
            onPress={() => {
              setDir(dir === 'toBraille' ? 'toText' : 'toBraille');
              setInput(dir === 'toBraille' ? braille : text);
            }}
            accessibilityLabel="Invertir dirección conservando el contenido"
          />
          <Button label="Limpiar" variant="ghost" compact onPress={() => setInput('')} disabled={!hasContent} />
        </View>
      </Card>

      {exhausted ? (
        <Banner tone="warning">
          Has usado todas tus traducciones de hoy. Puedes seguir practicando en el Diccionario o volver mañana.
        </Banner>
      ) : (
        <Card>
          <AppText variant="h3">Resultado</AppText>
          {hasContent ? (
            <>
              <AppText
                variant="braille"
                selectable
                testID="translator-braille"
                accessibilityLabel={`Braille: ${describeBraille(braille)}`}>
                {braille}
              </AppText>
              <AppText selectable testID="translator-text" style={{ fontSize: 20 }}>
                {text}
              </AppText>
              <BrailleText
                braille={braille}
                tokens={tokens}
                size={settings.cellSize === 'large' ? 14 : 10}
                label={`Vista de cajetines de: ${text}`}
              />
            </>
          ) : (
            <AppText muted>El resultado aparecerá aquí al instante.</AppText>
          )}
          <View style={styles.row}>
            <Button label="Escuchar" icon={<Volume2 color={theme.onPrimary} size={18} />} onPress={() => speak(text, { force: true })} disabled={!hasContent} compact />
            <Button label="Copiar" variant="secondary" icon={<Copy color={theme.text} size={18} />} onPress={copy} disabled={!hasContent} compact />
            <Button label="Exportar .brf" variant="secondary" icon={<Download color={theme.text} size={18} />} onPress={exportBrf} disabled={!hasContent} compact hint="Formato para impresoras braille" />
            <Button label="Exportar .txt" variant="secondary" icon={<Download color={theme.text} size={18} />} onPress={exportTxt} disabled={!hasContent} compact />
            <Button label="Guardar en la nube" variant="secondary" icon={<CloudUpload color={theme.text} size={18} />} onPress={saveCloud} disabled={!hasContent} compact hint="Consume 1 unidad de cuota de archivos" />
          </View>
        </Card>
      )}
      {msg ? <Banner tone={msg.tone}>{msg.text}</Banner> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 110, borderWidth: 2, borderRadius: 10, padding: 12, textAlignVertical: 'top' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
