import { Linking, Platform } from 'react-native';

/** Abre una URL en el navegador del sistema (también desde la app de escritorio Tauri). */
export async function openExternal(url: string) {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
    const { openUrl } = await import('@tauri-apps/plugin-opener');
    await openUrl(url);
    return;
  }
  await Linking.openURL(url);
}
