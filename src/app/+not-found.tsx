import { useRouter } from 'expo-router';

import { AppText, Button, Screen } from '@/components/ui';

export default function NotFound() {
  const router = useRouter();
  return (
    <Screen title="Página no encontrada">
      <AppText variant="title">Página no encontrada</AppText>
      <AppText>La dirección que buscas no existe.</AppText>
      <Button label="Ir al inicio" onPress={() => router.replace('/')} />
    </Screen>
  );
}
