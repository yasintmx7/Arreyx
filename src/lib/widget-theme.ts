import type { WidgetTheme } from '@lifi/widget';
import { colors, radius, fontFamily, shadow, motion } from './design-tokens';

const palette = {
  primary: { main: colors.accent, contrastText: colors['cta-ink'] },
  secondary: { main: colors.accent, contrastText: colors['cta-ink'] },
  background: { default: colors.surface, paper: colors.raised },
  text: { primary: colors.text, secondary: colors.muted },
  divider: colors.border,
  error: { main: colors.danger },
  warning: { main: colors.warning },
  success: { main: colors.positive },
};
const transition = `transform ${motion.duration}ms ${motion.ease}, opacity ${motion.duration}ms ${motion.ease}`;
const action = {
  minHeight: 44,
  transition,
  '&:active:not(:disabled)': { transform: 'scale(.98)' },
  '&.Mui-focusVisible': { outline: `2px solid ${colors.accent}`, outlineOffset: 2 },
};

export const swapWidgetTheme: WidgetTheme = {
  container: {
    width: '100%',
    minWidth: 0,
    maxWidth: '100%',
    boxSizing: 'border-box',
    border: `1px solid ${colors.border}`,
    borderRadius: radius.panel,
    boxShadow: shadow,
  },
  routesContainer: { borderRadius: radius.card, boxShadow: shadow },
  shape: { borderRadius: radius.action, borderRadiusSecondary: radius.card, borderRadiusTertiary: radius.action },
  typography: { fontFamily, fontSize: 14 },
  colorSchemes: { dark: { palette }, light: { palette } },
  components: {
    MuiCard: { styleOverrides: { root: { borderRadius: radius.card, boxShadow: 'none', borderColor: colors.border } } },
    MuiInputCard: {
      styleOverrides: {
        root: {
          borderRadius: radius.card,
          border: `1px solid ${colors.border}`,
          backgroundColor: colors.input,
          backgroundImage: 'none',
          '&:focus-within': { borderColor: colors.accent },
        },
      },
    },
    MuiButton: { styleOverrides: { root: { ...action, borderRadius: radius.action, fontWeight: 750, '&.MuiButton-containedPrimary': { color: colors['cta-ink'], backgroundColor: colors.accent, '&:hover': { backgroundColor: colors['primary-hover'] }, '&.Mui-disabled': { color: colors['disabled-text'], backgroundColor: colors['disabled-bg'] } } } } },
    MuiIconButton: { styleOverrides: { root: { ...action, minWidth: 44, borderRadius: radius.action } } },
    MuiDrawer: { styleOverrides: { paper: { borderRadius: `${radius.panel}px ${radius.panel}px 0 0`, backgroundColor: colors.surface } } },
    MuiAppBar: { styleOverrides: { root: { boxShadow: 'none', backgroundImage: 'none' } } },
  },
};
