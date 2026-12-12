/// <reference types="jest" />
import {
  brailleToText,
  cellFromDotSet,
  describeChar,
  describeDots,
  dotsToUnicode,
  fromBRF,
  LETTERS,
  sameBraille,
  textToBraille,
  textToCells,
  toBRF,
  unicodeToDots,
} from './brailleEngine';

describe('celdas y Unicode', () => {
  it('convierte puntos a Unicode y viceversa', () => {
    expect(dotsToUnicode([1])).toBe('⠁');
    expect(dotsToUnicode([1, 2])).toBe('⠃');
    expect(dotsToUnicode([3, 4, 5, 6])).toBe('⠼');
    expect(dotsToUnicode([1, 2, 3, 4, 5, 6])).toBe('⠿');
    expect(unicodeToDots('⠼')).toEqual([3, 4, 5, 6]);
    expect(unicodeToDots('a')).toEqual([]);
  });

  it('rechaza puntos fuera de rango', () => {
    expect(() => dotsToUnicode([7])).toThrow(RangeError);
  });

  it('crea celdas desde un conjunto de teclas Perkins sin importar el orden', () => {
    expect(cellFromDotSet([4, 1, 5])).toBe('⠙');
    expect(cellFromDotSet(new Set([2, 1]))).toBe('⠃');
  });
});

describe('alfabeto español (ONCE)', () => {
  const expected: Record<string, string> = {
    a: '⠁', b: '⠃', c: '⠉', d: '⠙', e: '⠑', f: '⠋', g: '⠛', h: '⠓', i: '⠊', j: '⠚',
    k: '⠅', l: '⠇', m: '⠍', n: '⠝', o: '⠕', p: '⠏', q: '⠟', r: '⠗', s: '⠎', t: '⠞',
    u: '⠥', v: '⠧', w: '⠺', x: '⠭', y: '⠽', z: '⠵',
    ñ: '⠻', á: '⠷', é: '⠮', í: '⠌', ó: '⠬', ú: '⠾', ü: '⠳',
  };
  it.each(Object.entries(expected))('%s → %s', (letter, cell) => {
    expect(textToBraille(letter)).toBe(cell);
    expect(brailleToText(cell)).toBe(letter);
  });

  it('todas las letras tienen celdas distintas', () => {
    const cells = Object.values(LETTERS).map(dotsToUnicode);
    expect(new Set(cells).size).toBe(cells.length);
  });

  it('las letras en espejo son simétricas', () => {
    expect(LETTERS.e).toEqual([1, 5]);
    expect(LETTERS.i).toEqual([2, 4]);
    expect(LETTERS.d).toEqual([1, 4, 5]);
    expect(LETTERS.f).toEqual([1, 2, 4]);
    expect(LETTERS.h).toEqual([1, 2, 5]);
    expect(LETTERS.j).toEqual([2, 4, 5]);
  });
});

describe('mayúsculas', () => {
  it('antepone el signo ⠨ a una letra mayúscula', () => {
    expect(textToBraille('Lima')).toBe('⠨⠇⠊⠍⠁');
    expect(brailleToText('⠨⠇⠊⠍⠁')).toBe('Lima');
  });
  it('usa doble signo para palabras completas en mayúsculas', () => {
    expect(textToBraille('PERÚ')).toBe('⠨⠨⠏⠑⠗⠾');
    expect(brailleToText('⠨⠨⠏⠑⠗⠾')).toBe('PERÚ');
  });
  it('una sola letra mayúscula lleva signo simple', () => {
    expect(textToBraille('A')).toBe('⠨⠁');
  });
  it('mayúsculas intercaladas', () => {
    expect(brailleToText(textToBraille('McDonald'))).toBe('McDonald');
  });
});

describe('números', () => {
  it('cifras 0-9 con signo de número', () => {
    expect(textToBraille('1')).toBe('⠼⠁');
    expect(textToBraille('0')).toBe('⠼⠚');
    expect(textToBraille('2026')).toBe('⠼⠃⠚⠃⠋');
    expect(brailleToText('⠼⠃⠚⠃⠋')).toBe('2026');
  });
  it('decimales y millares mantienen el modo numérico', () => {
    expect(textToBraille('3,5')).toBe('⠼⠉⠂⠑');
    expect(brailleToText('⠼⠉⠂⠑')).toBe('3,5');
    expect(brailleToText(textToBraille('1.500'))).toBe('1.500');
  });
  it('el espacio termina el número', () => {
    expect(textToBraille('10 am')).toBe('⠼⠁⠚ ⠁⠍');
    expect(brailleToText('⠼⠁⠚ ⠁⠍')).toBe('10 am');
  });
  it('usa interruptor para letra a-j tras una cifra', () => {
    expect(textToBraille('2a')).toBe('⠼⠃⠐⠁');
    expect(brailleToText('⠼⠃⠐⠁')).toBe('2a');
    expect(brailleToText(textToBraille('3x'))).toBe('3x');
  });
});

describe('puntuación', () => {
  it('codifica signos básicos', () => {
    expect(textToBraille('.')).toBe('⠄');
    expect(textToBraille(',')).toBe('⠂');
    expect(textToBraille('¿')).toBe('⠢');
    expect(textToBraille('?')).toBe('⠢');
    expect(textToBraille('¡')).toBe('⠖');
  });
  it('recupera signos de apertura y cierre', () => {
    expect(brailleToText(textToBraille('¿Cómo estás?'))).toBe('¿Cómo estás?');
    expect(brailleToText(textToBraille('¡Hola, Ana!'))).toBe('¡Hola, Ana!');
  });
});

describe('frases del Mundo 5 (ida y vuelta)', () => {
  it.each(['Tengo 2 manos.', 'Son las 10 am.', 'Calle 5, Lima.', 'El niño come pan.', 'Año 2026; día 12.'])(
    '%s',
    (phrase) => {
      expect(brailleToText(textToBraille(phrase))).toBe(phrase);
    },
  );
  it('codifica exactamente "Tengo 2 manos."', () => {
    expect(textToBraille('Tengo 2 manos.')).toBe('⠨⠞⠑⠝⠛⠕ ⠼⠃ ⠍⠁⠝⠕⠎⠄');
  });
  it('conserva saltos de línea y caracteres desconocidos', () => {
    expect(brailleToText(textToBraille('sol\nluna @'))).toBe('sol\nluna @');
  });
});

describe('textToCells', () => {
  it('etiqueta el origen de cada celda', () => {
    const cells = textToCells('B5');
    expect(cells.map((c) => c.kind)).toEqual(['capital', 'letter', 'number', 'digit']);
    expect(cells[1].dots).toEqual([1, 2]);
  });
});

describe('descripciones accesibles', () => {
  it('describe puntos', () => {
    expect(describeDots([2, 1])).toBe('puntos 1 y 2');
    expect(describeDots([1])).toBe('punto 1');
    expect(describeDots([])).toBe('ningún punto');
  });
  it('describe caracteres', () => {
    expect(describeChar('b')).toBe('Letra B: puntos 1 y 2');
    expect(describeChar('é')).toBe('Vocal con tilde É: puntos 2, 3, 4 y 6');
    expect(describeChar('3')).toContain('Número 3');
    expect(describeChar('?')).toBe('Signo de interrogación: puntos 2 y 6');
  });
});

describe('BRF', () => {
  it('usa Braille ASCII estándar', () => {
    expect(toBRF('⠁⠃⠉')).toBe('ABC');
    expect(toBRF('⠼⠁')).toBe('#A');
    expect(toBRF('⠨⠇')).toBe('.L');
  });
  it('ajusta líneas a 40 celdas sin cortar palabras', () => {
    const word = textToBraille('braille');
    const brf = toBRF(Array(10).fill(word).join(' '));
    const lines = brf.split('\r\n');
    expect(lines.every((l) => l.length <= 40)).toBe(true);
    expect(lines.length).toBeGreaterThan(1);
  });
  it('pagina cada 25 líneas con salto de página', () => {
    const text = Array(30).fill('⠁').join('\n');
    expect(toBRF(text).split('\f')).toHaveLength(2);
  });
  it('ida y vuelta BRF', () => {
    const braille = textToBraille('Calle 5, Lima.');
    expect(fromBRF(toBRF(braille))).toBe(braille);
  });
  it('sameBraille ignora espacios extra', () => {
    expect(sameBraille('⠁  ⠃ ', '⠁ ⠃')).toBe(true);
  });
});
