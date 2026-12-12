import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import { AccessibilityInfo, Platform } from 'react-native';

/**
 * Voz (expo-speech; en web usa la Web Speech API) y vibración háptica (solo móvil).
 * Si un lector de pantalla está activo, preferimos anunciar por él para no solapar voces.
 */
let screenReaderOn = false;
AccessibilityInfo.isScreenReaderEnabled?.()
  .then((v) => (screenReaderOn = v))
  .catch(() => undefined);
AccessibilityInfo.addEventListener?.('screenReaderChanged', (v: boolean) => (screenReaderOn = v));

export function speak(text: string, opts: { force?: boolean } = {}) {
  if (!text) return;
  if (Platform.OS === 'web') webAnnounce(text);
  if (screenReaderOn && !opts.force && Platform.OS !== 'web') {
    AccessibilityInfo.announceForAccessibility(text);
    return;
  }
  try {
    Speech.stop();
    Speech.speak(text, { language: 'es-ES', rate: 0.95 });
  } catch {
    // síntesis de voz no disponible en este navegador
  }
}

export function stopSpeaking() {
  try {
    Speech.stop();
  } catch {
    /* noop */
  }
}

let liveRegion: HTMLElement | null = null;

/** Región aria-live para NVDA/JAWS/VoiceOver en web y escritorio (Tauri). */
function webAnnounce(text: string) {
  if (typeof document === 'undefined') return;
  if (!liveRegion) {
    liveRegion = document.createElement('div');
    liveRegion.setAttribute('aria-live', 'polite');
    liveRegion.setAttribute('role', 'status');
    liveRegion.id = 'braille-live-region';
    Object.assign(liveRegion.style, {
      position: 'absolute', width: '1px', height: '1px', overflow: 'hidden',
      clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap',
    });
    document.body.appendChild(liveRegion);
  }
  // Vaciar y reescribir para que se repita el anuncio aunque el texto sea igual.
  liveRegion.textContent = '';
  setTimeout(() => {
    if (liveRegion) liveRegion.textContent = text;
  }, 50);
}

/** Anuncia un mensaje a lectores de pantalla (TalkBack, VoiceOver, NVDA, JAWS). */
export function announce(text: string) {
  if (Platform.OS === 'web') webAnnounce(text);
  else AccessibilityInfo.announceForAccessibility?.(text);
}

type HapticKind = 'tap' | 'success' | 'error';

export function vibrate(kind: HapticKind, enabled = true) {
  if (!enabled || Platform.OS === 'web') return;
  if (kind === 'tap') Haptics.selectionAsync().catch(() => undefined);
  else
    Haptics.notificationAsync(
      kind === 'success' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error,
    ).catch(() => undefined);
}
