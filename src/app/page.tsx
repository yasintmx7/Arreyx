import { ExchangePage } from '@/components/exchange-provider';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: { absolute: 'ArreyX — Swap & Bridge' },
  description: 'Swap and bridge crypto across supported networks. Compare live routes and review every transaction in your wallet.',
  alternates: { canonical: '/' },
};

export default function Page() { return <ExchangePage view="swap" />; }
