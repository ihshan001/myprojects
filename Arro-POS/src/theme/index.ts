/**
 * theme — a dense-but-calm retail palette with generous tap targets.
 * Deliberately different from Khazana: warm clay/ink rather than navy/indigo.
 */

import { useColorScheme, Platform } from 'react-native';

export const palette = {
  ink: '#14213D',
  inkSoft: '#41506B',
  inkMuted: '#7688A3',
  clay: '#C8553D',
  claySoft: '#F3E2DC',
  amber: '#E4A11B',
  amberSoft: '#FBF0D9',
  emerald: '#1E8E5A',
  emeraldSoft: '#DDF1E6',
  rose: '#C63C3C',
  roseSoft: '#FBE4E4',
  sky: '#2C6E9B',
  skySoft: '#DFEDF5',
  paper: '#FBFAF7',
  card: '#FFFFFF',
  line: '#E7E4DC',
  lineStrong: '#CFC9BD',
  sand: '#F2EFE8',
  night: '#0F1725',
  nightCard: '#182234',
  nightLine: '#2A3550',
  nightText: '#F3EFE7',
  white: '#FFFFFF',
};

export interface Theme {
  dark: boolean;
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  borderStrong: string;
  text: string;
  textSoft: string;
  textMuted: string;
  primary: string;
  primarySoft: string;
  primaryText: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  info: string;
  infoSoft: string;
  shadow: string;
}

export const lightTheme: Theme = {
  dark: false,
  bg: palette.paper,
  surface: palette.card,
  surfaceAlt: palette.sand,
  border: palette.line,
  borderStrong: palette.lineStrong,
  text: palette.ink,
  textSoft: palette.inkSoft,
  textMuted: palette.inkMuted,
  primary: palette.clay,
  primarySoft: palette.claySoft,
  primaryText: '#FFFFFF',
  success: palette.emerald,
  successSoft: palette.emeraldSoft,
  warning: '#A9760D',
  warningSoft: palette.amberSoft,
  danger: palette.rose,
  dangerSoft: palette.roseSoft,
  info: palette.sky,
  infoSoft: palette.skySoft,
  shadow: '#0E1B33',
};

export const darkTheme: Theme = {
  dark: true,
  bg: palette.night,
  surface: palette.nightCard,
  surfaceAlt: '#111B2B',
  border: palette.nightLine,
  borderStrong: '#3A4665',
  text: palette.nightText,
  textSoft: '#C8CFDD',
  textMuted: '#8894AC',
  primary: '#E5795F',
  primarySoft: '#3B2622',
  primaryText: '#FFFFFF',
  success: '#4EC98B',
  successSoft: '#15301F',
  warning: '#F0B440',
  warningSoft: '#33280F',
  danger: '#F17070',
  dangerSoft: '#3A1A1A',
  info: '#6BAAD6',
  infoSoft: '#12283A',
  shadow: '#000000',
};

export const radius = { sm: 8, md: 12, lg: 16, xl: 22, pill: 999 };
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const font = {
  regular: undefined as string | undefined,
  medium: undefined as string | undefined,
  bold: undefined as string | undefined,
};

export const type = {
  display: { fontSize: 30, fontWeight: '800' as const, letterSpacing: -0.5 },
  h1: { fontSize: 22, fontWeight: '700' as const, letterSpacing: -0.2 },
  h2: { fontSize: 18, fontWeight: '700' as const },
  h3: { fontSize: 15, fontWeight: '600' as const },
  body: { fontSize: 15, fontWeight: '400' as const },
  small: { fontSize: 13, fontWeight: '400' as const },
  tiny: { fontSize: 11, fontWeight: '600' as const, letterSpacing: 0.4 },
};

export const mono = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

export function useTheme(): Theme {
  const scheme = useColorScheme();
  return scheme === 'dark' ? darkTheme : lightTheme;
}
