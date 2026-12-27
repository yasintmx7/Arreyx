import { HomePage } from '@/components/home-page';
import type { Metadata } from 'next';

const title = 'ArreyX — Find your flow. Keep control.';
const description = 'Swap, bridge, explore pools, and manage onchain assets across networks. Compare live routes and approve every move in your wallet.';

export const metadata: Metadata = {
  metadataBase: new URL('https://arreyx.vercel.app'),
  title: { absolute: title },
  description,
  alternates: { canonical: 'https://arreyx.vercel.app' },
  openGraph: {
    title, description, url: 'https://arreyx.vercel.app', siteName: 'ArreyX', type: 'website',
    images: [{ url: 'https://arreyx.vercel.app/home/og.png', width: 1200, height: 630, alt: 'ArreyX — Find your flow. Keep control. Routes of liquidity across networks.' }],
  },
  twitter: { card: 'summary_large_image', title, description, images: ['https://arreyx.vercel.app/home/og.png'] },
};

export default function Page() { return <HomePage />; }
