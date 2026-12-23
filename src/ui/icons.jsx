// Line icons drawn on a 24-unit grid.
const P = {
  home: <path d="M4 10.8 12 4l8 6.8V19a1.5 1.5 0 0 1-1.5 1.5H14.5V15h-5v5.5h-4A1.5 1.5 0 0 1 4 19z" />,
  guide: <><rect x="3.5" y="5" width="6" height="4" rx="1" /><rect x="12.5" y="5" width="8" height="4" rx="1" /><rect x="3.5" y="12" width="10" height="4" rx="1" /><rect x="16.5" y="12" width="4" height="4" rx="1" /><path d="M3.5 19.5h17" /></>,
  shows: <><rect x="3" y="9" width="18" height="11" rx="2" /><path d="M5.5 6h13M8 3.2h8" /><path d="m10.5 12.2 4 2.3-4 2.3z" fill="currentColor" stroke-linejoin="round" /></>,
  channels: <><rect x="4" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" /></>,
  star: <path d="m12 3.6 2.6 5.3 5.8.85-4.2 4.1 1 5.8L12 16.9l-5.2 2.75 1-5.8-4.2-4.1 5.8-.85z" />,
  search: <><circle cx="10.8" cy="10.8" r="6.3" /><path d="m15.5 15.5 5 5" /></>,
  settings: <><path d="M4 7.5h9M18.5 7.5H20M4 16.5h1.5M11 16.5h9" /><circle cx="15.7" cy="7.5" r="2.5" /><circle cx="8.3" cy="16.5" r="2.5" /></>,
  play: <path d="M7.5 4.9v14.2a.6.6 0 0 0 .92.5l11-7.1a.6.6 0 0 0 0-1l-11-7.1a.6.6 0 0 0-.92.5z" fill="currentColor" />,
  pause: <path d="M8.3 5v14M15.7 5v14" stroke-width="3.4" />,
  back10: <><path d="M4.5 5v4.5H9" /><path d="M4.9 9.3A8 8 0 1 1 4 13" /><text x="12.2" y="16.2" font-size="7.8" font-weight="700" text-anchor="middle" fill="currentColor" stroke="none">10</text></>,
  sound: <><path d="M4 9.5v5h3.3l4.7 4V5.5l-4.7 4z" /><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" /></>,
  low: <><path d="M4 9.5v5h3.3l4.7 4V5.5l-4.7 4z" /><path d="M15.5 9a4.2 4.2 0 0 1 0 6" /></>,
  mute: <><path d="M4 9.5v5h3.3l4.7 4V5.5l-4.7 4z" /><path d="m16 9.5 5 5M21 9.5l-5 5" /></>,
  cc: <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M10.2 10.3a2.3 2.3 0 1 0 0 3.4M17 10.3a2.3 2.3 0 1 0 0 3.4" /></>,
  pip: <><path d="M20.5 11V6.5A1.5 1.5 0 0 0 19 5H5a1.5 1.5 0 0 0-1.5 1.5v11A1.5 1.5 0 0 0 5 19h5" /><rect x="13" y="13.5" width="8" height="5.5" rx="1" fill="currentColor" /></>,
  split: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M12 5v14" /></>,
  full: <path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15" />,
  unfull: <path d="M9 4v3.5A1.5 1.5 0 0 1 7.5 9H4M20 9h-3.5A1.5 1.5 0 0 1 15 7.5V4M15 20v-3.5a1.5 1.5 0 0 1 1.5-1.5H20M4 15h3.5A1.5 1.5 0 0 1 9 16.5V20" />,
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="m5 12.5 4.7 4.7L19 7.5" />,
  bell: <><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z" /><path d="M10 20.5h4" /></>,
  left: <path d="m14.5 5.5-6.5 6.5 6.5 6.5" />, right: <path d="m9.5 5.5 6.5 6.5-6.5 6.5" />, up: <path d="m5.5 14.5 6.5-6.5 6.5 6.5" />, down: <path d="m5.5 9.5 6.5 6.5 6.5-6.5" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  more: <><circle cx="5.5" cy="12" r="1.4" fill="currentColor" /><circle cx="12" cy="12" r="1.4" fill="currentColor" /><circle cx="18.5" cy="12" r="1.4" fill="currentColor" /></>,
  flip: <><path d="M4 8h12.5a3.5 3.5 0 0 1 3.5 3.5v.5M8 4 4 8l4 4" /><path d="M20 16H9" /></>,
  dice: <><rect x="4" y="4" width="16" height="16" rx="3.5" /><circle cx="8.7" cy="8.7" r="1.2" fill="currentColor" /><circle cx="15.3" cy="15.3" r="1.2" fill="currentColor" /><circle cx="15.3" cy="8.7" r="1.2" fill="currentColor" /><circle cx="8.7" cy="15.3" r="1.2" fill="currentColor" /></>,
  moon: <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" />,
  hide: <><path d="M4 4l16 16" /><path d="M9.5 6.2A9.6 9.6 0 0 1 12 5.9c5.2 0 8.5 6.1 8.5 6.1a15 15 0 0 1-2.7 3.3M6.5 7.8A15 15 0 0 0 3.5 12s3.3 6.1 8.5 6.1a8.9 8.9 0 0 0 3.5-.7" /><path d="M10.2 10.3a2.5 2.5 0 0 0 3.5 3.5" /></>,
  eye: <><path d="M3.5 12S6.8 5.9 12 5.9 20.5 12 20.5 12 17.2 18.1 12 18.1 3.5 12 3.5 12z" /><circle cx="12" cy="12" r="2.6" /></>,
  window: <><rect x="3.5" y="7.5" width="13" height="11" rx="1.5" /><path d="M8 4.5h11A1.5 1.5 0 0 1 20.5 6v9" /></>,
  expand: <path d="M13.5 4.5h6v6M19.5 4.5l-7 7M10.5 19.5h-6v-6M4.5 19.5l7-7" />,
  note: <><path d="M5 4.5h14A1.5 1.5 0 0 1 20.5 6v9.5A1.5 1.5 0 0 1 19 17h-6.5L8 20.5V17H5a1.5 1.5 0 0 1-1.5-1.5V6A1.5 1.5 0 0 1 5 4.5z" /><path d="M8 9h8M8 12.5h5" /></>,
  list: <path d="M8.5 6.5H20M8.5 12H20M8.5 17.5H20M4 6.5h.5M4 12h.5M4 17.5h.5" />,
  phone: <><rect x="7" y="3.5" width="10" height="17" rx="2" /><path d="M11 17.5h2" /></>,
  world: <><circle cx="12" cy="12" r="8.2" /><path d="M3.8 12h16.4M12 3.8c2.4 2.3 3.5 5 3.5 8.2s-1.1 5.9-3.5 8.2c-2.4-2.3-3.5-5-3.5-8.2s1.1-5.9 3.5-8.2z" /></>,
  pin: <><path d="M12 20.5s6.5-5.7 6.5-10.5a6.5 6.5 0 1 0-13 0c0 4.8 6.5 10.5 6.5 10.5z" /><circle cx="12" cy="10" r="2.3" /></>,
  clock: <><circle cx="12" cy="12" r="8.2" /><path d="M12 7.5V12l3.2 2" /></>,
  keys: <><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M7 10h.1M10.5 10h.1M14 10h.1M17 10h.1M8 14.2h8" /></>,
};
export const Icon = ({ n, ...rest }) => <svg class="icon" viewBox="0 0 24 24" aria-hidden="true" {...rest}>{P[n]}</svg>;

/** The Rabbit Ears mark: a set with its aerial up. */
export const Mark = () => (
  <svg class="mark" viewBox="0 0 40 40" aria-hidden="true">
    <path d="M20 14 10.5 3.5M20 14 29.5 3.5" class="mark-ears" />
    <circle cx="10.2" cy="3.3" r="2.3" class="mark-dot" /><circle cx="29.8" cy="3.3" r="2.3" class="mark-dot" />
    <rect x="3" y="13" width="34" height="24" rx="6" class="mark-set" /><rect x="7.5" y="17.5" width="19" height="15" rx="3.5" class="mark-glass" />
    <circle cx="31.7" cy="21" r="1.7" class="mark-glass" /><circle cx="31.7" cy="27" r="1.7" class="mark-glass" />
  </svg>
);
