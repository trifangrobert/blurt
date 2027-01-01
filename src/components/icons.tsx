import type { ReactNode } from 'react';
const Svg = ({ children, fill = false }: { children: ReactNode; fill?: boolean }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={fill ? 0 : 1.8} strokeLinecap="round" strokeLinejoin="round">{children}</svg>
);
export const PlayIcon = () => <Svg fill><path d="M8 5.3v13.4c0 .8.9 1.3 1.6.8l10-6.7a1 1 0 0 0 0-1.6l-10-6.7c-.7-.5-1.6 0-1.6.8z" /></Svg>;
export const PauseIcon = () => <Svg fill><rect x="6.5" y="5" width="4" height="14" rx="1.3" /><rect x="13.5" y="5" width="4" height="14" rx="1.3" /></Svg>;
const HEART = 'M12 20s-7.5-4.6-7.5-10.1A4.2 4.2 0 0 1 12 7.3a4.2 4.2 0 0 1 7.5 2.6C19.500 15.400 12 20 12 20z';
export const HeartIcon = ({ on }: { on: boolean }) => <Svg fill={on}><path d={HEART} /></Svg>;
export const ShareIcon = () => <Svg><path d="M7 17 17 7M8.500 7H17v8.500" /></Svg>;
export const PencilIcon = () => <Svg><path d="M4.500 19.500l1-4L16 5l3 3L8.500 18.500zM13.500 7.500l3 3" /></Svg>;
export const GearIcon = () => <Svg><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" /><circle cx="12" cy="12" r="3" /></Svg>;
export const BinIcon = () => <Svg><path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l.8 12.500h9.400L17.500 7M10.300 10.500v5.500M13.700 10.500v5.500" /></Svg>;
export const SearchIcon = () => <Svg><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></Svg>;
export const LinkIcon = () => <Svg><path d="M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1" /></Svg>;
export const CheckIcon = () => <Svg><path d="m5 12.500 4.500 4.500L19 7.500" /></Svg>;
export const ChevronIcon = () => <Svg><path d="m6.500 9.500 5.500 5.500 5.500-5.500" /></Svg>;
export const BackIcon = () => <Svg><path d="M19 12H5m6-6-6 6 6 6" /></Svg>;
export const UploadIcon = () => <Svg><path d="M12 15.500V4.500m-5 5 5-5 5 5M5 19.500h14" /></Svg>;
export const SlidersIcon = () => <Svg><path d="M3 8h9M18 8h3M3 16h3M12 16h9" /><circle cx="15" cy="8" r="3" /><circle cx="9" cy="16" r="3" /></Svg>;
export const MicIcon = () => <Svg><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3" /></Svg>;
export const RecordIcon = () => <Svg fill><circle cx="12" cy="12" r="6" /></Svg>;
export const StopIcon = () => <Svg fill><rect x="6.5" y="6.5" width="11" height="11" rx="2" /></Svg>;
export const PadsIcon = () => <Svg><rect x="4" y="4" width="6.500" height="6.500" rx="1.800" /><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.800" /><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.800" /><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.800" /></Svg>;
export const ScissorsIcon = () => <Svg><circle cx="6" cy="6.500" r="2.500" /><circle cx="6" cy="17.500" r="2.500" /><path d="M8.200 7.900 20 17M8.200 16.100 20 7" /></Svg>;
export const CloseIcon = () => <Svg><path d="m7 7 10 10M17 7 7 17" /></Svg>;
export const Mark = () => (
  <svg className="mark" viewBox="0 0 600 600" aria-hidden="true">
    {[[100, 240, 120], [188, 150, 300], [276, 90, 420], [364, 180, 240], [452, 240, 120]].map(([x, y, h]) => <rect key={x} x={x} y={y} width="56" height={h} rx="28" />)}
  </svg>
);
