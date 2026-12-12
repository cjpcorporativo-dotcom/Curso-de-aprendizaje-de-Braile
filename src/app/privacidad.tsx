import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Card, Screen } from '@/components/ui';
import { useTheme } from '@/context/SettingsContext';

const RESPONSABLE = process.env.EXPO_PUBLIC_PRIVACY_OWNER ?? 'El responsable de la aplicación Braille Universal';
const CONTACTO = process.env.EXPO_PUBLIC_PRIVACY_EMAIL ?? 'el correo de contacto indicado por el administrador';
const UPDATED = '12 de diciembre de 2026';

const SECTIONS: { title: string; body: string[] }[] = [
  {
    title: '1. Quién es responsable de tus datos',
    body: [
      `${RESPONSABLE} es responsable del tratamiento de los datos personales de esta aplicación. Puedes escribir a ${CONTACTO} para cualquier consulta.`,
    ],
  },
  {
    title: '2. Qué datos tratamos',
    body: [
      'Correo electrónico y nombre: para darte acceso, porque la aplicación solo admite personas autorizadas por la administración.',
      'Rol y límite diario de uso: para aplicar los permisos (estudiante, docente o administración) y las cuotas diarias.',
      'Progreso de aprendizaje: niveles completados, estrellas, medallas y puntuaciones.',
      'Registro de uso diario: cuántas lecciones, traducciones, retos y archivos usas cada día, sin guardar el texto que traduces.',
      'Archivos que decides guardar: traducciones en formato .brf o .txt y, si la subes, tu foto de perfil.',
    ],
  },
  {
    title: '3. Para qué los usamos',
    body: [
      'Solo para que funcione la aplicación: identificarte, sincronizar tu progreso entre móvil, web y computadora, y respetar los límites de uso.',
      'No usamos tus datos para publicidad ni elaboramos perfiles comerciales.',
    ],
  },
  {
    title: '4. No vendemos tus datos',
    body: ['No vendemos, alquilamos ni cedemos tus datos personales a terceros.'],
  },
  {
    title: '5. Dónde se guardan y cómo se protegen',
    body: [
      'Los datos se guardan en Supabase (base de datos y almacenamiento de archivos) con conexión cifrada (HTTPS).',
      'Cada tabla tiene Seguridad a Nivel de Fila (RLS): cada persona solo puede ver y modificar sus propios datos. Solo la administración puede gestionar la lista de personas autorizadas.',
      'Tus archivos se guardan en una carpeta privada a la que solo tú y la administración pueden acceder.',
    ],
  },
  {
    title: '6. Datos en tu dispositivo',
    body: [
      'Tus ajustes de accesibilidad y una copia de tu progreso se guardan en el almacenamiento local del dispositivo para que puedas practicar sin internet.',
      'La voz y la vibración funcionan en tu dispositivo. La aplicación no usa el micrófono, la cámara, tus contactos ni tu ubicación.',
    ],
  },
  {
    title: '7. Cuánto tiempo los conservamos',
    body: [
      'Mientras tu acceso esté activo. Si la administración revoca tu acceso o pides la baja, eliminaremos tu cuenta, tu progreso y tus archivos en un plazo máximo de 30 días.',
    ],
  },
  {
    title: '8. Tus derechos',
    body: [
      'Puedes pedir acceso, corrección, eliminación u oposición al tratamiento de tus datos (derechos ARCO, Ley N.º 29733 de Protección de Datos Personales del Perú y normas equivalentes de tu país).',
      `Escribe a ${CONTACTO}. Responderemos en un plazo máximo de 20 días hábiles.`,
    ],
  },
  {
    title: '9. Términos de uso',
    body: [
      'La aplicación es una herramienta educativa gratuita. Úsala de forma respetuosa y no intentes acceder a datos de otras personas.',
      'Las traducciones siguen el braille español de grado 1 (sin contracciones). Revisa los documentos importantes con una persona experta antes de imprimirlos.',
    ],
  },
];

export default function Privacy() {
  const router = useRouter();
  const theme = useTheme();
  return (
    <Screen title="Privacidad y términos" maxWidth={820} label="Políticas de privacidad y términos">
      <View style={styles.top}>
        <Button
          label="Volver"
          variant="ghost"
          compact
          icon={<ArrowLeft color={theme.text} size={20} />}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
      </View>
      <AppText variant="title">Políticas de privacidad y términos de uso</AppText>
      <AppText muted>Última actualización: {UPDATED}</AppText>
      <AppText>
        Te explicamos de forma sencilla qué datos usa Braille Universal, para qué y cómo los protegemos.
      </AppText>
      {SECTIONS.map((s) => (
        <Card key={s.title}>
          <AppText variant="h2">{s.title}</AppText>
          {s.body.map((p, i) => (
            <AppText key={i}>{p}</AppText>
          ))}
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({ top: { flexDirection: 'row' } });
