import React from 'react';
import Svg, { Path, Circle } from 'react-native-svg';

export type TabName = 'talk' | 'rooms' | 'tutor' | 'vault' | 'me';
// A small custom icon set: 1.8 px strokes, rounded ends, and a soft tint inside when selected.
export function TabIcon({ name, color, focused, size = 24 }: { name: TabName; color: string; focused: boolean; size?: number }) {
  const fill = focused ? color + '33' : 'none', p = { stroke: color, strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {name === 'talk' && (<><Path d="M4 6.5C4 5.1 5.1 4 6.5 4h11C18.9 4 20 5.1 20 6.5v7c0 1.4-1.1 2.5-2.5 2.5H11l-3.6 3.2c-.5.4-1.4.1-1.4-.6V16h-.5C5.1 16 4 14.9 4 13.5z" fill={fill} {...p} /><Path d="M9 9.8v2.4M12 8.4v5.2M15 9.8v2.4" {...p} /></>)}
      {name === 'rooms' && (<><Circle cx="9" cy="8.5" r="3" fill={fill} {...p} /><Path d="M3.5 19c.4-3 2.6-4.8 5.5-4.8s5.1 1.8 5.5 4.8" {...p} /><Circle cx="17" cy="9.5" r="2.4" fill={fill} {...p} /><Path d="M16 14.4c2.6-.2 4.4 1.3 4.8 4" {...p} /></>)}
      {name === 'tutor' && (<><Path d="M11 3.5l1.9 5.1 5.1 1.9-5.1 1.9L11 17.5l-1.9-5.1L4 10.5l5.1-1.9z" fill={fill} {...p} /><Path d="M18.5 16l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" fill={color} stroke="none" /></>)}
      {name === 'vault' && <Path d="M7 4h10a1 1 0 0 1 1 1v15l-6-3.8L6 20V5a1 1 0 0 1 1-1z" fill={fill} {...p} />}
      {name === 'me' && (<><Circle cx="12" cy="8.5" r="3.6" fill={fill} {...p} /><Path d="M4.5 20c.6-4 3.8-6 7.5-6s6.9 2 7.5 6" {...p} /></>)}
    </Svg>);
}
export const Flame = ({ size = 18, color = '#ff6b4a' }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24"><Path d="M12 2.5c.6 3.2 4.3 5 4.3 9.3a4.3 4.3 0 0 1-8.6 0c0-1.9.9-3 1.9-4 .2 1.3.8 1.9 1.6 2.2C11.1 7.6 11.2 5 12 2.5z" fill={color} /></Svg>);
