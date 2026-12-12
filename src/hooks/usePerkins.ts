import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

/**
 * Teclado Perkins para PC (web y escritorio Tauri).
 * F=1, D=2, S=3, J=4, K=5, L=6. Las teclas se pulsan a la vez (acorde) y la celda
 * se emite al soltar todas. Espacio = espacio, Enter = validar, Retroceso = borrar.
 */
export const PERKINS_MAP: Record<string, number> = { f: 1, d: 2, s: 3, j: 4, k: 5, l: 6 };

export interface PerkinsHandlers {
  onCell?: (dots: number[]) => void;
  /** Se llama mientras se mantiene un acorde, para pintar la celda en vivo. */
  onChordChange?: (dots: number[]) => void;
  onSpace?: () => void;
  onEnter?: () => void;
  onBackspace?: () => void;
  /** Teclas 1-4 para elegir opción en modo lectura. */
  onDigit?: (n: number) => void;
}

function isTypingTarget(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

export function usePerkins(enabled: boolean, handlers: PerkinsHandlers) {
  const h = useRef(handlers);
  useEffect(() => {
    h.current = handlers;
  });

  useEffect(() => {
    if (!enabled || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const down = new Set<number>();
    const chord = new Set<number>();

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase();
      const dot = PERKINS_MAP[key];
      if (dot) {
        e.preventDefault();
        if (e.repeat) return;
        down.add(dot);
        chord.add(dot);
        h.current.onChordChange?.([...chord].sort());
        return;
      }
      if (e.repeat) return;
      if (key === ' ' && h.current.onSpace) {
        // Espacio sobre un botón enfocado debe seguir activándolo.
        if ((e.target as HTMLElement)?.getAttribute?.('role') === 'button') return;
        e.preventDefault();
        h.current.onSpace();
      } else if (key === 'enter' && h.current.onEnter) {
        if ((e.target as HTMLElement)?.getAttribute?.('role') === 'button') return;
        e.preventDefault();
        h.current.onEnter();
      } else if (key === 'backspace' && h.current.onBackspace) {
        e.preventDefault();
        h.current.onBackspace();
      } else if (/^[1-4]$/.test(key) && h.current.onDigit) {
        h.current.onDigit(Number(key));
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const dot = PERKINS_MAP[e.key.toLowerCase()];
      if (!dot || !down.has(dot)) return;
      down.delete(dot);
      if (down.size === 0 && chord.size > 0) {
        const dots = [...chord].sort();
        chord.clear();
        h.current.onCell?.(dots);
        h.current.onChordChange?.([]);
      }
    };

    // Si la ventana pierde el foco con teclas pulsadas, se descarta el acorde.
    const onBlur = () => {
      down.clear();
      chord.clear();
      h.current.onChordChange?.([]);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [enabled]);
}
