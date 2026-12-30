// One source of truth for the application and the embedded providers.
export const colors = {
  bg: '#101114',
  surface: '#191B20',
  raised: '#22252B',
  border: '#30343B',
  text: '#F4F5F7',
  muted: '#ABB1BB',
  accent: '#5EE6C5',
  'accent-soft': '#203C36',
  'cta-ink': '#0C231D',
  'primary-hover': '#82EED4',
  'primary-active': '#49CFAF',
  'secondary-hover': '#2D3139',
  'disabled-bg': '#292D34',
  'disabled-text': '#ADB3BC',
  positive: '#5EE6C5',
  warning: '#F3C77D',
  danger: '#FFA5A5',
} as const;

export const radius = { card: 16, action: 10, panel: 24 } as const;
export const motion = { duration: 200, ease: 'ease-out' } as const;
export const fontFamily = 'ArreyBody, Arial, sans-serif';
export const shadow = '0 12px 40px #00000026';
export const designVariables = {
  ...Object.fromEntries(Object.entries(colors).map(([name, value]) => [`--${name}`, value])),
  '--radius-card': `${radius.card}px`,
  '--radius-action': `${radius.action}px`,
  '--radius-panel': `${radius.panel}px`,
  '--motion-duration': `${motion.duration}ms`,
  '--motion-ease': motion.ease,
  '--font-family': fontFamily,
  '--card-shadow': shadow,
};
