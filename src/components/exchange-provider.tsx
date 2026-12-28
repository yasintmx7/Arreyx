'use client';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { widgetEvents, WidgetEvent } from '@lifi/widget';
import { LiveExchange } from './live-exchange';
import { Skeleton } from './app-motion';
import './relay-exchange.css';
const RelayExchange = dynamic(() => import('./relay-exchange'), { ssr: false, loading: () => <Skeleton label="Loading Relay"/> });
export function ExchangePage({ view }: { view: 'swap' | 'bridge' }) {
  const [provider, setProvider] = useState<'lifi' | 'relay'>('lifi');
  const [busy, setBusy] = useState(false);
  useEffect(() => { const start = () => setBusy(true), finish = () => setBusy(false); widgetEvents.on(WidgetEvent.RouteExecutionStarted, start); widgetEvents.on(WidgetEvent.RouteExecutionCompleted, finish); widgetEvents.on(WidgetEvent.RouteExecutionFailed, finish); return () => { widgetEvents.off(WidgetEvent.RouteExecutionStarted, start); widgetEvents.off(WidgetEvent.RouteExecutionCompleted, finish); widgetEvents.off(WidgetEvent.RouteExecutionFailed, finish); }; }, []);
  const control = <div className="exchange-providers"><div role="group" aria-label="Choose route provider">{(['lifi', 'relay'] as const).map(p => <button key={p} type="button" disabled={busy} aria-pressed={provider === p} className={provider === p ? 'active' : ''} onClick={() => setProvider(p)}>{p === 'lifi' ? 'LI.FI' : 'Relay'}</button>)}</div></div>;
  return provider === 'lifi' ? <LiveExchange initialView={view} providerControl={control}/> : <RelayExchange key={view} view={view} providerControl={control} onBusy={setBusy}/>;
}
