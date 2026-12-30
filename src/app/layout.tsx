import type { Metadata, Viewport } from 'next';
import type { CSSProperties } from 'react';
import { colors, designVariables } from '@/lib/design-tokens';
import './globals.css';
import { WalletSessionProvider } from '@/components/wallet-session';
export const metadata: Metadata = {
  metadataBase: new URL('https://arreyx.vercel.app'),
  applicationName: 'ArreyX',
  title: { default: 'ArreyX — Trade and manage onchain assets', template: '%s | ArreyX' },
  description: 'Swap, bridge, place orders, manage liquidity, inspect pools, and review wallet assets with live provider data.',
  alternates: { canonical: '/' },
  manifest: '/manifest.webmanifest',
  category: 'finance',
  icons: { icon: '/favicon.svg?v=swap-first' },
  openGraph: { title: 'ArreyX — Trade and manage onchain assets', description: 'A focused, self-custodial interface for live on-chain markets.', url: '/', siteName: 'ArreyX', type: 'website' },
  twitter: { card: 'summary', title: 'ArreyX — Trade and manage onchain assets', description: 'A focused, self-custodial interface for live on-chain markets.' },
};
export const viewport: Viewport = { themeColor: colors.bg, colorScheme: 'dark' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en" data-theme="dark" className="dark" style={designVariables as CSSProperties}><body><WalletSessionProvider>{children}</WalletSessionProvider></body></html>; }
