import { ExchangePage } from '@/components/exchange-provider';
import { pageMetadata } from '@/lib/page-metadata';

export const metadata = pageMetadata('Swap & Bridge', 'Exchange assets on the same network or bridge across supported chains.', '/swap');

export default function SwapPage() { return <ExchangePage view="swap" />; }
