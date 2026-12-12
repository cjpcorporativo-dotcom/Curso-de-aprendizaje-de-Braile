import { useRouter } from 'expo-router';
import Link from 'expo-router/link';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BrailleCell } from '@/components/BrailleCell';
import { AppText, Banner, Button, Card, Field, Screen, Segmented, type TextInputRef } from '@/components/ui';
import { isSupabaseConfigured, useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/SettingsContext';
import { announce } from '@/lib/feedback';

type Mode = 'login' | 'signup' | 'magic';

export default function Login() {
  const router = useRouter();
  const theme = useTheme();
  const { status, signIn, signUp, sendMagicLink, enterDemo, blockedMessage } = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const passRef = useRef<TextInputRef>(null);

  useEffect(() => {
    if (status === 'signed-in') router.replace('/learn');
  }, [status, router]);


  const submit = async () => {
    setError(null);
    setInfo(null);
    const mail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) {
      setError('Escribe un correo electrónico válido, por ejemplo nombre@dominio.com.');
      announce('Correo no válido');
      return;
    }
    if (mode !== 'magic' && password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    setBusy(true);
    let err: string | null = null;
    if (mode === 'login') err = await signIn(mail, password);
    else if (mode === 'signup') {
      err = await signUp(mail, password, name.trim());
      if (!err) setInfo('Cuenta creada. Si se te pide, confirma tu correo desde el enlace que te enviamos.');
    } else {
      err = await sendMagicLink(mail);
      if (!err) setInfo('Te enviamos un enlace de acceso. Ábrelo en este dispositivo.');
    }
    setBusy(false);
    if (err) {
      setError(err);
      announce(err);
    }
  };

  return (
    <Screen title="Iniciar sesión" maxWidth={560}>
      <View style={styles.brand}>
        <BrailleCell dots={[1, 2, 3, 4, 5, 6]} size={14} label="Logotipo" />
        <AppText variant="title">Braille Universal</AppText>
      </View>
      <AppText muted>Acceso solo para personas autorizadas por la persona administradora.</AppText>

      {!isSupabaseConfigured ? (
        <Card>
          <AppText variant="h2">Modo demostración</AppText>
          <AppText>
            Esta instalación aún no está conectada a Supabase. Puedes probar todos los módulos en modo local: el progreso y
            la cuota diaria se guardan solo en este dispositivo.
          </AppText>
          <Button label="Entrar en modo demostración" onPress={enterDemo} testID="btn-demo" />
        </Card>
      ) : (
        <Card>
          <Segmented<Mode>
            label="¿Cómo quieres entrar?"
            value={mode}
            onChange={(m) => {
              setMode(m);
              setError(null);
              setInfo(null);
            }}
            options={[
              { value: 'login', label: 'Iniciar sesión' },
              { value: 'signup', label: 'Crear cuenta' },
              { value: 'magic', label: 'Enlace mágico' },
            ]}
          />
          {mode === 'signup' ? (
            <Field label="Nombre completo" value={name} onChangeText={setName} autoComplete="name" textContentType="name" />
          ) : null}
          <Field
            label="Correo electrónico"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            returnKeyType={mode === 'magic' ? 'send' : 'next'}
            onSubmitEditing={() => (mode === 'magic' ? submit() : passRef.current?.focus())}
            testID="input-email"
          />
          {mode !== 'magic' ? (
            <Field
              ref={passRef}
              label="Contraseña"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              textContentType={mode === 'signup' ? 'newPassword' : 'password'}
              returnKeyType="go"
              onSubmitEditing={submit}
              testID="input-password"
            />
          ) : null}
          {error || blockedMessage ? <Banner tone="error">{error ?? blockedMessage}</Banner> : null}
          {info ? <Banner tone="success">{info}</Banner> : null}
          <Button
            label={busy ? 'Verificando…' : mode === 'login' ? 'Entrar' : mode === 'signup' ? 'Crear cuenta' : 'Enviar enlace'}
            onPress={submit}
            disabled={busy}
            testID="btn-login"
          />
        </Card>
      )}

      <Link href="/privacidad" style={[styles.link, { color: theme.primary }]} accessibilityRole="link">
        Políticas de privacidad y términos de uso
      </Link>
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 24 },
  link: { fontSize: 17, fontWeight: '700', textDecorationLine: 'underline', paddingVertical: 12 },
});
