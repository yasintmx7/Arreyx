import type { Metadata } from 'next';
import './globals.css';
import './app-design.css';
import './forest-design.css';
import './interaction-design.css';
import { WalletSessionProvider } from '@/components/wallet-session';
export const metadata: Metadata = {
  metadataBase: new URL('https://arreyx.vercel.app'),
  applicationName: 'ArreyX',
  title: { default: 'ArreyX — Trade and manage onchain assets', template: '%s | ArreyX' },
  description: 'Swap, bridge, place orders, manage liquidity, inspect pools, and review wallet assets with live provider data.',
  alternates: { canonical: '/' },
  manifest: '/manifest.webmanifest',
  category: 'finance',
  icons: { icon: '/favicon.svg?v=forest' },
  openGraph: { title: 'ArreyX — Trade and manage onchain assets', description: 'A focused, self-custodial interface for live on-chain markets.', url: '/', siteName: 'ArreyX', type: 'website' },
  twitter: { card: 'summary', title: 'ArreyX — Trade and manage onchain assets', description: 'A focused, self-custodial interface for live on-chain markets.' },
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body><WalletSessionProvider>{children}</WalletSessionProvider></body></html>; }
