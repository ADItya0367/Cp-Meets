import type { Feather } from '@expo/vector-icons';
type Icon = React.ComponentProps<typeof Feather>['name'];
// All rooms share ONE design (colors come from the app theme). A category only changes its name, icon and conversation starters.
export type RoomKind = { name: string; icon: Icon; tagline: string; prompts: string[] };
export const ROOM_KINDS: Record<string, RoomKind> = {
  cafe: { name: 'Café', icon: 'coffee', tagline: 'Easy, friendly chat',
    prompts: ['What’s your perfect lazy Sunday?', 'Describe the best meal you’ve ever had.', 'Who is your funniest friend, and why?', 'What would you cook for a guest?'] },
  arena: { name: 'Arena', icon: 'zap', tagline: 'Pick a side, stay polite',
    prompts: ['Should homework be banned?', 'Is social media good for students?', 'Should uniforms be compulsory?', 'Remote classes or campus classes?'] },
  campfire: { name: 'Campfire', icon: 'sun', tagline: 'Take turns telling stories',
    prompts: ['Tell us about a day that went wrong.', 'Describe a childhood memory.', 'Share a story about a surprise.', 'What is the bravest thing you have done?'] },
  studio: { name: 'Studio', icon: 'video', tagline: 'Mock interviews, real feedback',
    prompts: ['Tell me about yourself.', 'What is your biggest strength?', 'Describe a challenge you overcame.', 'Where do you see yourself in five years?'] },
};
export const kindOf = (k?: string) => ROOM_KINDS[k ?? ''] ?? ROOM_KINDS.cafe;
export const AVATARS = ['#ff6b4a', '#c9803a', '#2f8f6b', '#b4417a'];
