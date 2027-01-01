// One source of truth for the application and the embedded providers.
export const colors = {
  bg: '#0D1117',
  surface: '#151C26',
  raised: '#202D3B',
  input: '#1D2734',
  review: '#1B2532',
  border: '#2E3B4B',
  'control-border': '#617791',
  text: '#F2F6FA',
  muted: '#A8B5C7',
  accent: '#63E3C3',
  'accent-soft': '#18352F',
  'cta-ink': '#0B231D',
  'primary-hover': '#83EBD0',
  'primary-active': '#50CFAE',
  'secondary-hover': '#293849',
  'disabled-bg': '#273443',
  'disabled-text': '#A8B5C7',
  positive: '#62D89D',
  warning: '#F4C36A',
  danger: '#FF858F',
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
