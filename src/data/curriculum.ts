import { describeChar, textToBraille } from '@/utils/brailleEngine';

export type ExerciseMode = 'read' | 'write';

export interface Level {
  id: string;
  title: string;
  /** Explicación breve que se lee antes de empezar. */
  intro: string;
  /** Elementos que se practican (caracteres, palabras o frases). */
  items: string[];
  modes: ExerciseMode[];
  /** Elementos con los que se generan distractores en modo lectura. */
  distractors?: string[];
}

export interface World {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  levels: Level[];
}

const AJ = 'abcdefghij'.split('');
const KZ = 'klmnopqrstuvwxyz'.split('');

export const WORLDS: World[] = [
  {
    id: '1',
    number: 1,
    title: 'El cajetín y las primeras letras',
    subtitle: 'Letras A a J con los puntos 1, 2, 4 y 5',
    levels: [
      {
        id: '1-1',
        title: 'A, B y C',
        intro:
          'La celda braille tiene 6 puntos: 1, 2 y 3 a la izquierda, de arriba abajo; 4, 5 y 6 a la derecha. La A es solo el punto 1.',
        items: ['a', 'b', 'c'],
        modes: ['read', 'write'],
        distractors: AJ,
      },
      {
        id: '1-2',
        title: 'D y E',
        intro: 'La D usa los puntos 1, 4 y 5. La E usa los puntos 1 y 5.',
        items: ['d', 'e'],
        modes: ['read', 'write'],
        distractors: AJ,
      },
      {
        id: '1-3',
        title: 'F y G',
        intro: 'La F usa los puntos 1, 2 y 4. La G usa los puntos 1, 2, 4 y 5: la celda superior llena.',
        items: ['f', 'g'],
        modes: ['read', 'write'],
        distractors: AJ,
      },
      {
        id: '1-4',
        title: 'H, I y J',
        intro: 'La H es 1, 2 y 5. La I es 2 y 4. La J es 2, 4 y 5. Ninguna usa los puntos 3 ni 6.',
        items: ['h', 'i', 'j'],
        modes: ['read', 'write'],
        distractors: AJ,
      },
      {
        id: '1-5',
        title: 'Repaso A a J',
        intro: 'Repasa las diez primeras letras. Son la base de todo el alfabeto y de los números.',
        items: AJ,
        modes: ['read', 'write'],
      },
    ],
  },
  {
    id: '2',
    number: 2,
    title: 'El alfabeto completo',
    subtitle: 'K a Z, Ñ y vocales con tilde',
    levels: [
      {
        id: '2-1',
        title: 'K a O',
        intro: 'De la K a la T se repiten las letras A a J añadiendo el punto 3. K es A más el punto 3.',
        items: ['k', 'l', 'm', 'n', 'o'],
        modes: ['read', 'write'],
        distractors: KZ,
      },
      {
        id: '2-2',
        title: 'P a T',
        intro: 'P es F más el punto 3; Q es G más 3; R es H más 3; S es I más 3; T es J más 3.',
        items: ['p', 'q', 'r', 's', 't'],
        modes: ['read', 'write'],
        distractors: KZ,
      },
      {
        id: '2-3',
        title: 'U, V, X, Y, Z',
        intro: 'De la U a la Z se añaden los puntos 3 y 6 a la serie A a E. La U es A más 3 y 6.',
        items: ['u', 'v', 'x', 'y', 'z'],
        modes: ['read', 'write'],
        distractors: KZ,
      },
      {
        id: '2-4',
        title: 'W y Ñ',
        intro: 'La W es 2, 4, 5 y 6. La Ñ es 1, 2, 4, 5 y 6: la G más el punto 6.',
        items: ['w', 'ñ'],
        modes: ['read', 'write'],
        distractors: ['w', 'ñ', 'g', 'j', 'q', 'y'],
      },
      {
        id: '2-5',
        title: 'Vocales con tilde',
        intro: 'Á es 1-2-3-5-6, É es 2-3-4-6, Í es 3-4, Ó es 3-4-6, Ú es 2-3-4-5-6 y Ü es 1-2-5-6.',
        items: ['á', 'é', 'í', 'ó', 'ú', 'ü'],
        modes: ['read', 'write'],
      },
      {
        id: '2-6',
        title: 'Letras en espejo',
        intro:
          'Algunas letras son el reflejo de otras: E e I, D y F, H y J. Fíjate en qué lado está cada punto.',
        items: ['e', 'i', 'd', 'f', 'h', 'j'],
        modes: ['read', 'write'],
        distractors: ['e', 'i', 'd', 'f', 'h', 'j'],
      },
    ],
  },
  {
    id: '3',
    number: 3,
    title: 'Numeración y signos básicos',
    subtitle: 'Signo de número, cifras y puntuación',
    levels: [
      {
        id: '3-1',
        title: 'Números 1 a 5',
        intro: 'El signo de número son los puntos 3, 4, 5 y 6. Después, A es 1, B es 2, C es 3, D es 4 y E es 5.',
        items: ['1', '2', '3', '4', '5'],
        modes: ['read', 'write'],
        distractors: '1234567890'.split(''),
      },
      {
        id: '3-2',
        title: 'Números 6 a 0',
        intro: 'F es 6, G es 7, H es 8, I es 9 y J es 0, siempre tras el signo de número.',
        items: ['6', '7', '8', '9', '0'],
        modes: ['read', 'write'],
        distractors: '1234567890'.split(''),
      },
      {
        id: '3-3',
        title: 'Números de varias cifras',
        intro: 'El signo de número se escribe una sola vez al inicio: 25 es signo de número, B, E.',
        items: ['12', '25', '40', '100', '2026'],
        modes: ['read', 'write'],
        distractors: ['21', '52', '14', '10', '2062', '306'],
      },
      {
        id: '3-4',
        title: 'Puntuación',
        intro:
          'Punto: punto 3. Coma: punto 2. Interrogación: puntos 2 y 6. Exclamación: puntos 2, 3 y 5. Se usan igual al abrir y al cerrar.',
        items: ['.', ',', '?', '!', ';', ':'],
        modes: ['read', 'write'],
      },
      {
        id: '3-5',
        title: 'Mayúsculas',
        intro: 'El signo de mayúscula son los puntos 4 y 6, y va antes de la letra. Lima se escribe mayúscula, L, I, M, A.',
        items: ['A', 'Sol', 'Lima', 'Ana', 'Perú'],
        modes: ['read', 'write'],
        distractors: ['a', 'sol', 'lima', 'ana', 'perú'],
      },
    ],
  },
  {
    id: '4',
    number: 4,
    title: 'Palabras cotidianas',
    subtitle: 'Leer y escribir palabras completas',
    levels: [
      {
        id: '4-1',
        title: 'Sol, casa y agua',
        intro: 'Ahora escribirás palabras completas, celda por celda. Usa Espacio solo entre palabras.',
        items: ['sol', 'casa', 'agua'],
        modes: ['read', 'write'],
        distractors: ['sal', 'cosa', 'gua', 'sola', 'caja', 'agua'],
      },
      {
        id: '4-2',
        title: 'Libro, mesa y pan',
        intro: 'Escucha cada palabra y escríbela letra por letra.',
        items: ['libro', 'mesa', 'pan'],
        modes: ['read', 'write'],
        distractors: ['libre', 'masa', 'pon', 'misa', 'lobo', 'pena'],
      },
      {
        id: '4-3',
        title: 'Perú, niño y árbol',
        intro: 'Estas palabras tienen tilde, ñ o mayúscula. Recuerda el signo de mayúscula antes de la P.',
        items: ['Perú', 'niño', 'árbol'],
        modes: ['read', 'write'],
        distractors: ['pera', 'nido', 'arbol', 'Pero', 'niña', 'árbitro'],
      },
    ],
  },
  {
    id: '5',
    number: 5,
    title: 'Frases pequeñas alfanuméricas',
    subtitle: 'Mayúsculas, palabras, números y puntuación',
    levels: [
      {
        id: '5-1',
        title: 'Frases con números',
        intro: 'Combina todo lo aprendido. Lee cada frase con atención a los números y a los signos.',
        items: ['Tengo 2 manos.', 'Son las 10 am.', 'Calle 5, Lima.'],
        modes: ['read', 'write'],
        distractors: ['Tengo 3 manos.', 'Son las 11 am.', 'Calle 6, Lima.', 'Tengo 2 manzanas.'],
      },
      {
        id: '5-2',
        title: 'Preguntas y exclamaciones',
        intro: 'Las preguntas y exclamaciones usan el mismo signo al abrir y al cerrar.',
        items: ['¿Cómo estás?', '¡Hola, Ana!', 'Hoy es día 1.'],
        modes: ['read', 'write'],
        distractors: ['¿Dónde estás?', '¡Hola, Eva!', 'Hoy es día 7.', '¿Cómo está?'],
      },
    ],
  },
];

export const ALL_LEVELS = WORLDS.flatMap((w) => w.levels.map((l) => ({ ...l, worldId: w.id })));

export const WORLD_LEVEL_IDS: Record<string, string[]> = Object.fromEntries(
  WORLDS.map((w) => [w.id, w.levels.map((l) => l.id)]),
);

export function findLevel(levelId: string) {
  return ALL_LEVELS.find((l) => l.id === levelId);
}

/** Un nivel se desbloquea al completar el anterior (el primero siempre está abierto). */
export function isUnlocked(levelId: string, completed: Record<string, number>): boolean {
  const idx = ALL_LEVELS.findIndex((l) => l.id === levelId);
  if (idx <= 0) return true;
  return (completed[ALL_LEVELS[idx - 1].id] ?? 0) > 0;
}

export interface Exercise {
  mode: ExerciseMode;
  target: string;
  braille: string;
  /** Para modo lectura: 4 opciones de texto. */
  options: string[];
  prompt: string;
}

function shuffle<T>(arr: T[], rnd = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Nombre hablado de un elemento: "la letra B", "el número 25", "la palabra sol". */
export function spokenName(item: string): string {
  if (item.length === 1) return describeChar(item).split(':')[0];
  if (/^\d+$/.test(item)) return `el número ${item}`;
  if (item.includes(' ')) return `la frase: ${item}`;
  return `la palabra ${item}`;
}

export function buildExercises(level: Level, count = 8, rnd = Math.random): Exercise[] {
  const pool = level.distractors ?? level.items;
  const out: Exercise[] = [];
  const items = shuffle(level.items, rnd);
  for (let i = 0; i < count; i++) {
    const target = items[i % items.length];
    const mode = level.modes[i % level.modes.length];
    const others = shuffle(
      [...new Set([...pool, ...level.items])].filter((x) => x !== target),
      rnd,
    ).slice(0, 3);
    out.push({
      mode,
      target,
      braille: textToBraille(target),
      options: shuffle([target, ...others], rnd),
      prompt:
        mode === 'read'
          ? '¿Qué dice esta celda braille?'
          : `Escribe ${spokenName(target)} en braille`,
    });
  }
  return shuffle(out, rnd);
}
