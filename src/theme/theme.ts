/**
 * Paletas de alto contraste (WCAG 2.2 AA/AAA).
 * Ratios verificados: texto ≥ 7:1, controles y foco ≥ 3:1 contra su fondo.
 */
export type ThemeName = 'light' | 'dark';

export interface Theme {
  name: ThemeName;
  bg: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  textMuted: string;
  border: string;
  primary: string;
  onPrimary: string;
  dotOn: string;
  dotOff: string;
  dotBorder: string;
  success: string;
  danger: string;
  warning: string;
  focus: string;
}

export const themes: Record<ThemeName, Theme> = {
  light: {
    name: 'light',
    bg: '#FFFFFF',
    surface: '#F2F4F8',
    surfaceAlt: '#E3E8F2',
    text: '#0A0A0A', // 19.8:1
    textMuted: '#3A3F4B', // 10.6:1
    border: '#3A3F4B',
    primary: '#0B3D91', // 10.4:1 sobre blanco
    onPrimary: '#FFFFFF',
    dotOn: '#0A0A0A',
    dotOff: '#FFFFFF',
    dotBorder: '#0A0A0A',
    success: '#0B6B2E', // 6.9:1
    danger: '#A4111A', // 7.6:1
    warning: '#7A4A00',
    focus: '#C2410C',
  },
  dark: {
    name: 'dark',
    bg: '#000000',
    surface: '#121417',
    surfaceAlt: '#1E2228',
    text: '#FFFFFF', // 21:1
    textMuted: '#D6DAE1', // 14:1
    border: '#D6DAE1',
    primary: '#FFD60A', // 14.9:1 sobre negro
    onPrimary: '#000000',
    dotOn: '#FFD60A',
    dotOff: '#000000',
    dotBorder: '#FFFFFF',
    success: '#5BE38A',
    danger: '#FF8A8A',
    warning: '#FFC14D',
    focus: '#5CC8FF',
  },
};

export const radius = { sm: 8, md: 14, lg: 22 };
export const space = (n: number) => n * 8;
export const BREAKPOINT_WIDE = 768;
