import React from 'react';
import Svg, { Path } from 'react-native-svg';

const PATHS = {
  bill: 'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h6',
  rupee: 'M7 4h10 M7 9h10 M7 4c8 0 8 9 0 9l8 7',
  estimate: 'M5 3h10l4 4v14H5z M9 12h6 M9 16h6',
  truck: 'M2 6h12v10H2z M14 10h4l4 3v3h-8z M5 18a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M16 18a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  stock: 'M2 19c3 0 5-10 8-10s5 10 8 10z M19 3v8 M15 7h8',
  expense: 'M3 6h18v13H3z M3 10h18 M15 15h3',
  home: 'M4 11l8-7 8 7v9H4z M10 20v-6h4v6',
  book: 'M5 3h14v18H5z M9 3v18 M12 8h4',
  more: 'M5 7h14 M5 12h14 M5 17h14',
  call: 'M5 3h4l2 5-3 2c1 3 3 5 6 6l2-3 5 2v4c-9 2-18-7-16-16z',
  finger:
    'M6 17c1-2 1-4 1-6a5 5 0 0 1 10 0c0 3 0 5-1 8 M12 11c0 4 0 6-2 9 M4 13V11a8 8 0 0 1 14-5 M20 10c0 3 0 5-.5 7',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  check: 'M5 12l5 5 9-10',
  delete: 'M8 5h13v14H8l-6-7z M12 9l5 6 M17 9l-5 6',
  plus: 'M12 5v14 M5 12h14',
} as const;

export type IconName = keyof typeof PATHS;

interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  weight?: number;
}

export const Icon = ({ name, size = 22, color = '#07262F', weight = 1.8 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path
      d={PATHS[name]}
      fill="none"
      stroke={color}
      strokeWidth={weight}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);
