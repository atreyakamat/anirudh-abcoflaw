import { useColorScheme } from 'react-native';
import type { Tone } from '../lib/flow';

/** Authority navy and gold, from design-system/ab-&-co-legal/MASTER.md. */
const light = {
  dark: false,
  background: '#F8FAFC',
  card: '#FFFFFF',
  text: '#020617',
  muted: '#475569',
  border: '#E2E8F0',
  fill: '#EEF2F7',
  primary: '#0F172A',
  onPrimary: '#FFFFFF',
  gold: '#A16207',
  header: '#0F172A',
  onHeader: '#F8FAFC',
  headerGold: '#EAB308',
  danger: '#B91C1C',
  tones: {
    neutral: ['#EEF2F7', '#334155'],
    info: ['#E0EDFF', '#1E40AF'],
    good: ['#DCFCE7', '#166534'],
    warn: ['#FEF3C7', '#854D0E'],
    bad: ['#FEE2E2', '#991B1B'],
  } satisfies Record<Tone, [string, string]>,
};

const dark: typeof light = {
  dark: true,
  background: '#0A0F1C',
  card: '#131C31',
  text: '#F1F5F9',
  muted: '#A3B1C6',
  border: '#24304A',
  fill: '#1C2740',
  primary: '#EAB308',
  onPrimary: '#0F172A',
  gold: '#EAB308',
  header: '#0F172A',
  onHeader: '#F8FAFC',
  headerGold: '#EAB308',
  danger: '#F87171',
  tones: {
    neutral: ['#24304A', '#CBD5E1'],
    info: ['#1B2F57', '#BFDBFE'],
    good: ['#143726', '#BBF7D0'],
    warn: ['#40320C', '#FDE68A'],
    bad: ['#451A1F', '#FECACA'],
  },
};

export type Theme = typeof light;
export const useTheme = (): Theme => (useColorScheme() === 'dark' ? dark : light);

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };
export const radius = 12;
export const fonts = { body: 'Lato_400Regular', bold: 'Lato_700Bold', title: 'EBGaramond_600SemiBold' };
