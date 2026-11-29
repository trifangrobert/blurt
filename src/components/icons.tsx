import type { ReactNode } from 'react';
const Svg = ({ children, fill = false }: { children: ReactNode; fill?: boolean }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={fill ? 0 : 1.8} strokeLinecap="round" strokeLinejoin="round">{children}</svg>
);
export const PlayIcon = () => <Svg fill><path d="M8 5.3v13.4c0 .8.9 1.3 1.6.8l10-6.7a1 1 0 0 0 0-1.6l-10-6.7c-.7-.5-1.6 0-1.6.8z" /></Svg>;
export const PauseIcon = () => <Svg fill><rect x="6.5" y="5" width="4" height="14" rx="1.3" /><rect x="13.5" y="5" width="4" height="14" rx="1.3" /></Svg>;
const HEART = 'M12 20s-7.5-4.6-7.5-10.1A4.2 4.2 0 0 1 12 7.3a4.2 4.2 0 0 1 7.5 2.6C19.500 15.400 12 20 12 20z';
export const HeartIcon = ({ on }: { on: boolean }) => <Svg fill={on}><path d={HEART} /></Svg>;
export const SearchIcon = () => <Svg><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></Svg>;
export const LinkIcon = () => <Svg><path d="M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1" /></Svg>;
export const BackIcon = () => <Svg><path d="M19 12H5m6-6-6 6 6 6" /></Svg>;
export const UploadIcon = () => <Svg><path d="M12 15.500V4.500m-5 5 5-5 5 5M5 19.500h14" /></Svg>;
export const ShieldIcon = () => <Svg><path d="M12 3.500 5 6v5.500c0 4.300 2.900 7.600 7 9 4.100-1.400 7-4.700 7-9V6z" /><path d="m9 12 2.200 2.200L15.200 10" /></Svg>;
export const CloseIcon = () => <Svg><path d="m7 7 10 10M17 7 7 17" /></Svg>;
export const Mark = () => (
  <svg className="mark" viewBox="0 0 600 600" aria-hidden="true">
    {[[100, 240, 120], [188, 150, 300], [276, 90, 420], [364, 180, 240], [452, 240, 120]].map(([x, y, h]) => <rect key={x} x={x} y={y} width="56" height={h} rx="28" />)}
  </svg>
);
