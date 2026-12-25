import { useColorScheme } from 'react-native';
import { useStore } from './store';

// "Ink and signal": warm near-black with bone-white type, one coral accent used sparingly. Light mode is warm paper.
const DARK = { bg: '#0c0c0f', card: '#15151a', soft: '#1d1d24', ink: '#f2efe9', mute: '#8c8a94', line: '#26262e', brand: '#ff6b4a', brand2: '#ffb067', bsoft: '#2a1812', ok: '#4ade80', bad: '#f87171', isDark: true };
const LIGHT = { bg: '#f5f1ea', card: '#fffdf9', soft: '#ece6db', ink: '#1a1714', mute: '#7a7268', line: '#e4dccd', brand: '#e8502f', brand2: '#f08a3c', bsoft: '#ffe6de', ok: '#2f9e5f', bad: '#d6453d', isDark: false };
export type Theme = typeof DARK;
export const useTheme = (): Theme => {
  const mode = useStore((s) => s.themeMode), sys = useColorScheme();
  return (mode === 'system' ? sys !== 'light' : mode === 'dark') ? DARK : LIGHT;
};
export const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
export const GOALS = ['Interviews', 'Exams', 'College', 'Travel', 'Confidence'];
export const GOAL_TYPES = ['IELTS speaking', 'Job interview', 'College', 'Travel', 'Confidence'];
export const MOODS = [
  { key: 'Chill', icon: 'coffee' }, { key: 'Debate', icon: 'zap' },
  { key: 'Story', icon: 'book-open' }, { key: 'Interview', icon: 'briefcase' },
] as const;
export const LANGS = ['English', 'Hindi', 'Spanish', 'Arabic', 'Portuguese', 'Bengali', 'French', 'Indonesian'];
export const LANG_NAMES: Record<string, string> = { English: 'English', Hindi: 'हिन्दी', Spanish: 'Español', Arabic: 'العربية', Portuguese: 'Português', Bengali: 'বাংলা', French: 'Français', Indonesian: 'Bahasa Indonesia' };
export const cardShadow = { shadowColor: '#000', shadowOpacity: 0.22, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 2 } as const;
