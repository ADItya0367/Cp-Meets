import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type User = { id: number; name: string; email: string; level: string; goals: string[]; face?: string; lang?: string };
type S = { token: string | null; user: User | null; mood: string; themeMode: 'dark' | 'light' | 'system'; setThemeMode: (m: 'dark' | 'light' | 'system') => void; reminderHour: number | null; setReminderHour: (h: number | null) => void; setSession: (t: string, u: User) => void; logout: () => void; setMood: (m: string) => void };

export const useStore = create<S>()(persist((set) => ({
  token: null, user: null, mood: 'Chill', themeMode: 'dark', setThemeMode: (themeMode) => set({ themeMode }), reminderHour: null,
  setReminderHour: (reminderHour) => set({ reminderHour }),
  setSession: (token, user) => set({ token, user }),
  logout: () => set({ token: null, user: null }),
  setMood: (mood) => set({ mood }),
}), { name: 'cp-talks-v2', storage: createJSONStorage(() => AsyncStorage) }));
