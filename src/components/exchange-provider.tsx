'use client';
import { LiveExchange } from './live-exchange';
export function ExchangePage({ view }: { view: 'swap' | 'bridge' }) {
  return <LiveExchange initialView={view}/>;
}
