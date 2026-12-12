/**
 * Motor Braille Universal — Estándar Braille Español (ONCE / CBE), usado también
 * por CONADIS (Perú) para el sistema braille de grado 1 (sin contracciones).
 *
 * Convenciones implementadas:
 *  - Celda de 6 puntos: 1-2-3 columna izquierda, 4-5-6 columna derecha.
 *  - Unicode Braille: U+2800 + bits (punto n => bit n-1).
 *  - Signo de mayúscula ⠨ (puntos 4-6). Palabra entera en mayúsculas: ⠨⠨.
 *  - Signo de número ⠼ (puntos 3-4-5-6) + letras a-j => 1-9, 0.
 *    El modo numérico se mantiene con coma decimal (⠂) y punto de millar (⠄)
 *    seguidos de cifra, y termina con espacio o cualquier otro signo.
 *  - Interruptor ⠐ (punto 5): separa una cifra de una letra minúscula a-j que la
 *    sigue directamente (p. ej. "2a"), para que no se lea como cifra.
 *  - ¿ y ? comparten signo (⠢, puntos 2-6); ¡ y ! comparten signo (⠖, 2-3-5).
 *    Al decodificar se usa la forma de apertura al inicio de palabra.
 */

export type Dots = number[];

/** Letras minúsculas del alfabeto español y sus puntos. */
export const LETTERS: Record<string, Dots> = {
  a: [1], b: [1, 2], c: [1, 4], d: [1, 4, 5], e: [1, 5],
  f: [1, 2, 4], g: [1, 2, 4, 5], h: [1, 2, 5], i: [2, 4], j: [2, 4, 5],
  k: [1, 3], l: [1, 2, 3], m: [1, 3, 4], n: [1, 3, 4, 5], o: [1, 3, 5],
  p: [1, 2, 3, 4], q: [1, 2, 3, 4, 5], r: [1, 2, 3, 5], s: [2, 3, 4], t: [2, 3, 4, 5],
  u: [1, 3, 6], v: [1, 2, 3, 6], w: [2, 4, 5, 6], x: [1, 3, 4, 6], y: [1, 3, 4, 5, 6],
  z: [1, 3, 5, 6],
  ñ: [1, 2, 4, 5, 6],
  á: [1, 2, 3, 5, 6], é: [2, 3, 4, 6], í: [3, 4], ó: [3, 4, 6], ú: [2, 3, 4, 5, 6],
  ü: [1, 2, 5, 6],
};

/** Cifras: se escriben con las letras a-j precedidas del signo de número. */
export const DIGIT_LETTER: Record<string, string> = {
  '1': 'a', '2': 'b', '3': 'c', '4': 'd', '5': 'e',
  '6': 'f', '7': 'g', '8': 'h', '9': 'i', '0': 'j',
};

/** Signos de puntuación básicos. */
export const PUNCTUATION: Record<string, Dots> = {
  '.': [3],
  ',': [2],
  ';': [2, 3],
  ':': [2, 5],
  '¿': [2, 6],
  '?': [2, 6],
  '¡': [2, 3, 5],
  '!': [2, 3, 5],
  '"': [2, 3, 6],
  '(': [1, 2, 6],
  ')': [3, 4, 5],
  '-': [3, 6],
};

export const CAPITAL_SIGN: Dots = [4, 6];
export const NUMBER_SIGN: Dots = [3, 4, 5, 6];
export const INTERRUPTOR_SIGN: Dots = [5];

const BRAILLE_BASE = 0x2800;
export const BLANK_CELL = '⠀';

/** Convierte una lista de puntos (1-6) en el carácter Unicode Braille. */
export function dotsToUnicode(dots: Dots): string {
  let bits = 0;
  for (const d of dots) {
    if (d < 1 || d > 6 || !Number.isInteger(d)) throw new RangeError(`Punto inválido: ${d}`);
    bits |= 1 << (d - 1);
  }
  return String.fromCharCode(BRAILLE_BASE + bits);
}

/** Devuelve los puntos activos (ordenados) de un carácter Unicode Braille. */
export function unicodeToDots(cell: string): Dots {
  const code = cell.charCodeAt(0) - BRAILLE_BASE;
  if (code < 0 || code > 0x3f) return [];
  const dots: Dots = [];
  for (let d = 1; d <= 6; d++) if (code & (1 << (d - 1))) dots.push(d);
  return dots;
}

export function isBrailleCell(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return code >= BRAILLE_BASE && code <= BRAILLE_BASE + 0x3f;
}

const CAP = dotsToUnicode(CAPITAL_SIGN);
const NUM = dotsToUnicode(NUMBER_SIGN);
const INT = dotsToUnicode(INTERRUPTOR_SIGN);

const LETTER_TO_CELL: Record<string, string> = Object.fromEntries(
  Object.entries(LETTERS).map(([k, v]) => [k, dotsToUnicode(v)]),
);
const CELL_TO_LETTER: Record<string, string> = Object.fromEntries(
  Object.entries(LETTER_TO_CELL).map(([k, v]) => [v, k]),
);
const PUNCT_TO_CELL: Record<string, string> = Object.fromEntries(
  Object.entries(PUNCTUATION).map(([k, v]) => [k, dotsToUnicode(v)]),
);
const CELL_TO_DIGIT: Record<string, string> = Object.fromEntries(
  Object.entries(DIGIT_LETTER).map(([digit, letter]) => [LETTER_TO_CELL[letter], digit]),
);
const DIGIT_CELLS = new Set(Object.keys(CELL_TO_DIGIT));

const isDigit = (c: string | undefined) => !!c && c >= '0' && c <= '9';
const isLetter = (c: string | undefined) => !!c && LETTERS[c.toLowerCase()] !== undefined;
const isUpper = (c: string) => c !== c.toLowerCase() && c === c.toUpperCase();

/** Una celda con su origen, útil para pintar el cajetín y para lectores de pantalla. */
export interface CellToken {
  /** Texto de origen que representa (p. ej. "B", "5", "mayúscula"). */
  source: string;
  /** Carácter Unicode Braille. */
  cell: string;
  dots: Dots;
  kind: 'letter' | 'digit' | 'punct' | 'capital' | 'number' | 'interruptor' | 'space' | 'unknown';
}

/** Codifica texto español a una secuencia de celdas. */
export function textToCells(text: string): CellToken[] {
  const out: CellToken[] = [];
  const chars = Array.from(text.normalize('NFC'));
  let inNumber = false;
  let capsWordActive = false;

  const push = (cell: string, source: string, kind: CellToken['kind']) =>
    out.push({ cell, source, kind, dots: isBrailleCell(cell) ? unicodeToDots(cell) : [] });

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const lower = ch.toLowerCase();

    if (isDigit(ch)) {
      capsWordActive = false;
      if (!inNumber) {
        push(NUM, 'signo de número', 'number');
        inNumber = true;
      }
      push(LETTER_TO_CELL[DIGIT_LETTER[ch]], ch, 'digit');
      continue;
    }

    if (inNumber && (ch === ',' || ch === '.') && isDigit(chars[i + 1])) {
      push(PUNCT_TO_CELL[ch], ch, 'punct');
      continue; // sigue en modo numérico
    }

    if (isLetter(ch)) {
      if (inNumber) {
        // Una minúscula a-j tras una cifra se confundiría con otra cifra.
        if (!isUpper(ch) && DIGIT_CELLS.has(LETTER_TO_CELL[lower])) {
          push(INT, 'interruptor', 'interruptor');
        }
        inNumber = false;
      }
      if (isUpper(ch)) {
        const prevIsLetter = isLetter(chars[i - 1]);
        if (!prevIsLetter) {
          // inicio de palabra: ¿toda la palabra en mayúsculas?
          let j = i;
          while (j < chars.length && isLetter(chars[j])) j++;
          const word = chars.slice(i, j);
          capsWordActive = word.length >= 2 && word.every(isUpper);
          if (capsWordActive) {
            push(CAP, 'mayúscula', 'capital');
            push(CAP, 'palabra en mayúsculas', 'capital');
          }
        }
        if (!capsWordActive) push(CAP, 'mayúscula', 'capital');
      } else {
        capsWordActive = false;
      }
      push(LETTER_TO_CELL[lower], ch, 'letter');
      continue;
    }

    inNumber = false;
    capsWordActive = false;

    if (ch === ' ' || ch === '\n' || ch === '\t' || ch === BLANK_CELL) {
      push(ch === '\n' ? '\n' : ' ', ch === '\n' ? 'salto de línea' : 'espacio', 'space');
      continue;
    }
    if (PUNCT_TO_CELL[ch]) {
      push(PUNCT_TO_CELL[ch], ch, 'punct');
      continue;
    }
    push(ch, ch, 'unknown');
  }
  return out;
}

/** Texto español → Braille Unicode (los espacios se mantienen como espacio normal). */
export function textToBraille(text: string): string {
  return textToCells(text)
    .map((t) => t.cell)
    .join('');
}

const OPENERS = new Set(['', ' ', '\n', '(', '"', '¿', '¡']);

/** Braille Unicode → texto español. */
export function brailleToText(braille: string): string {
  const cells = Array.from(braille);
  let out = '';
  let inNumber = false;
  let capNext = false;
  let capWord = false;

  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    const next = cells[i + 1];

    if (c === ' ' || c === BLANK_CELL || c === '\n' || c === '\t') {
      out += c === BLANK_CELL ? ' ' : c;
      inNumber = capNext = capWord = false;
      continue;
    }
    if (c === NUM) {
      inNumber = true;
      continue;
    }
    if (c === CAP) {
      if (next === CAP) {
        capWord = true;
        i++;
      } else {
        capNext = true;
      }
      inNumber = false;
      continue;
    }
    if (c === INT) {
      inNumber = false;
      continue;
    }
    if (inNumber) {
      if (CELL_TO_DIGIT[c]) {
        out += CELL_TO_DIGIT[c];
        continue;
      }
      if ((c === PUNCT_TO_CELL[','] || c === PUNCT_TO_CELL['.']) && next && CELL_TO_DIGIT[next]) {
        out += c === PUNCT_TO_CELL[','] ? ',' : '.';
        continue;
      }
      inNumber = false;
    }
    const letter = CELL_TO_LETTER[c];
    if (letter) {
      out += capNext || capWord ? letter.toUpperCase() : letter;
      capNext = false;
      continue;
    }
    capWord = false;
    capNext = false;
    const prev = out.length ? out[out.length - 1] : '';
    switch (c) {
      case PUNCT_TO_CELL['?']:
        out += OPENERS.has(prev) ? '¿' : '?';
        break;
      case PUNCT_TO_CELL['!']:
        out += OPENERS.has(prev) ? '¡' : '!';
        break;
      case PUNCT_TO_CELL['.']:
        out += '.';
        break;
      case PUNCT_TO_CELL[',']:
        out += ',';
        break;
      case PUNCT_TO_CELL[';']:
        out += ';';
        break;
      case PUNCT_TO_CELL[':']:
        out += ':';
        break;
      case PUNCT_TO_CELL['"']:
        out += '"';
        break;
      case PUNCT_TO_CELL['(']:
        out += '(';
        break;
      case PUNCT_TO_CELL[')']:
        out += ')';
        break;
      case PUNCT_TO_CELL['-']:
        out += '-';
        break;
      default:
        out += isBrailleCell(c) ? '?' : c;
    }
  }
  return out;
}

/** "puntos 1, 2 y 4" / "punto 1" / "ningún punto". */
export function describeDots(dots: Dots): string {
  const sorted = [...dots].sort((a, b) => a - b);
  if (sorted.length === 0) return 'ningún punto';
  if (sorted.length === 1) return `punto ${sorted[0]}`;
  return `puntos ${sorted.slice(0, -1).join(', ')} y ${sorted[sorted.length - 1]}`;
}

const PUNCT_NAMES: Record<string, string> = {
  '.': 'Punto', ',': 'Coma', ';': 'Punto y coma', ':': 'Dos puntos',
  '¿': 'Signo de interrogación', '?': 'Signo de interrogación',
  '¡': 'Signo de exclamación', '!': 'Signo de exclamación',
  '"': 'Comillas', '(': 'Abre paréntesis', ')': 'Cierra paréntesis', '-': 'Guion',
};

/** Descripción hablada de un carácter: "Letra B: puntos 1 y 2". */
export function describeChar(ch: string): string {
  const lower = ch.toLowerCase();
  if (LETTERS[lower]) {
    const accent = 'áéíóúü'.includes(lower) ? 'Vocal con tilde' : 'Letra';
    const label = lower === 'ü' ? 'Letra U con diéresis' : `${accent} ${ch.toUpperCase()}`;
    return `${label}: ${describeDots(LETTERS[lower])}`;
  }
  if (isDigit(ch)) {
    return `Número ${ch}: signo de número, ${describeDots(NUMBER_SIGN)}, más ${describeDots(
      LETTERS[DIGIT_LETTER[ch]],
    )}`;
  }
  if (PUNCTUATION[ch]) return `${PUNCT_NAMES[ch]}: ${describeDots(PUNCTUATION[ch])}`;
  if (ch === 'mayúscula') return `Signo de mayúscula: ${describeDots(CAPITAL_SIGN)}`;
  if (ch === 'número') return `Signo de número: ${describeDots(NUMBER_SIGN)}`;
  return ch;
}

/** Texto descriptivo de una secuencia braille para lectores de pantalla. */
export function describeBraille(braille: string): string {
  return Array.from(braille)
    .map((c) => (c === ' ' || c === BLANK_CELL ? 'espacio' : describeDots(unicodeToDots(c))))
    .join('; ');
}

/* ------------------------------------------------------------------ */
/* Exportación BRF (Braille Ready Format, Braille ASCII norteamericano) */
/* ------------------------------------------------------------------ */

/** Tabla Braille ASCII indexada por el patrón de bits (0-63) de la celda. */
const BRAILLE_ASCII = " A1B'K2L@CIF/MSP\"E3H9O6R^DJG>NTQ,*5<-U8V.%[$+X!&;:4\\0Z7(_?W]#Y)=";

export interface BrfOptions {
  /** Celdas por línea (40 es el estándar de las impresoras braille). */
  cellsPerLine?: number;
  /** Líneas por página (25 es el estándar). */
  linesPerPage?: number;
}

export function cellToBrfChar(cell: string): string {
  if (cell === ' ' || cell === BLANK_CELL) return ' ';
  if (!isBrailleCell(cell)) return '';
  return BRAILLE_ASCII[cell.charCodeAt(0) - BRAILLE_BASE];
}

export function brfCharToCell(ch: string): string {
  const idx = BRAILLE_ASCII.indexOf(ch.toUpperCase());
  return idx < 0 ? ch : String.fromCharCode(BRAILLE_BASE + idx);
}

/** Convierte braille Unicode a contenido .brf con ajuste de línea por palabras y salto de página. */
export function toBRF(braille: string, opts: BrfOptions = {}): string {
  const width = opts.cellsPerLine ?? 40;
  const pageLines = opts.linesPerPage ?? 25;
  const lines: string[] = [];

  for (const paragraph of braille.split('\n')) {
    const words = paragraph
      .split(/[ ⠀]+/)
      .filter(Boolean)
      .map((w) => Array.from(w).map(cellToBrfChar).join(''));
    let line = '';
    for (let word of words) {
      while (word.length > width) {
        if (line) {
          lines.push(line);
          line = '';
        }
        lines.push(word.slice(0, width));
        word = word.slice(width);
      }
      if (!line) line = word;
      else if (line.length + 1 + word.length <= width) line += ' ' + word;
      else {
        lines.push(line);
        line = word;
      }
    }
    lines.push(line);
  }

  const pages: string[] = [];
  for (let i = 0; i < lines.length; i += pageLines) {
    pages.push(lines.slice(i, i + pageLines).join('\r\n'));
  }
  return pages.join('\r\n\f');
}

/** Convierte contenido .brf de vuelta a braille Unicode. */
export function fromBRF(brf: string): string {
  return brf
    .replace(/\f/g, '')
    .split(/\r?\n/)
    .map((line) => Array.from(line).map((ch) => (ch === ' ' ? ' ' : brfCharToCell(ch))).join(''))
    .join('\n');
}

/** Conjunto de puntos → celda; útil para el teclado Perkins y el cajetín táctil. */
export function cellFromDotSet(dots: Iterable<number>): string {
  return dotsToUnicode([...new Set(dots)].sort((a, b) => a - b));
}

/** Compara la escritura de un alumno con la respuesta esperada (ignora espacios dobles). */
export function sameBraille(a: string, b: string): boolean {
  const norm = (s: string) => s.replace(/⠀/g, ' ').replace(/\s+/g, ' ').trim();
  return norm(a) === norm(b);
}
