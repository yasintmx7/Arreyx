'use client';
import { useEffect, useState } from 'react';
import type { StockCandle } from '@/lib/base-stock-types';
import { Skeleton } from './app-motion';
export default function BaseStockChart({ chainId, address, pool }: { chainId: number; address: string; pool: string }) {
  const [range, setRange] = useState('24H');
  const [data, setData] = useState<{ key: string; rows: StockCandle[]; error: string } | null>(null);
  const [point, setPoint] = useState<number | null>(null);
  const key = `${chainId}:${address}:${pool}:${range}`;
  useEffect(() => { const abort = new AbortController(); fetch(`/api/base-stocks?resource=candles&chainId=${chainId}&address=${address}&pool=${pool}&range=${range}`, { signal: abort.signal }).then(async r => { const body = await r.json(); if (!r.ok || !Array.isArray(body.candles)) throw Error(body.message ?? 'Historical pool chart is unavailable.'); if (!abort.signal.aborted) setData({ key, rows: body.candles, error: '' }); }).catch(reason => { if (!abort.signal.aborted) setData({ key, rows: [], error: reason instanceof Error ? reason.message : 'Historical pool chart is unavailable.' }); }); return () => abort.abort(); }, [chainId, address, pool, range, key]);
  const ready = data?.key === key ? data : null;
  const rows = ready?.rows ?? [];
  const low = Math.min(...rows.map(p => p.low)), high = Math.max(...rows.map(p => p.high));
  const pad = Math.max((high - low) * .1, high * .001);
  const x = (i: number) => 16 + i / Math.max(1, rows.length - 1) * 568;
  const y = (p: number) => 168 - (p - low + pad) / (high - low + pad * 2) * 150;
  const volumeMax = Math.max(...rows.map(p => p.volume), 1);
  const index = point === null ? rows.length - 1 : Math.min(point, rows.length - 1);
  const current = rows[index];
  const money = (n: number) => n.toLocaleString(undefined, { style: 'currency', currency: 'USD', maximumSignificantDigits: 7 });
  return <section className="base-stock-chart" aria-label="Historical stock-token pool chart"><div className="base-chart-heading"><h3>Pool price & volume</h3><div className="order-mode" role="group" aria-label="Chart time range">{['24H', '7D', '30D'].map(r => <button key={r} onClick={() => { setRange(r); setPoint(null); }} className={range === r ? 'active' : ''} aria-pressed={range === r}>{r}</button>)}</div></div>{!ready ? <Skeleton label="Loading actual pool candles"/> : ready.error ? <p role="status">{ready.error}</p> : rows.length < 2 ? <p role="status">Not enough real historical candles are available for this pool.</p> : <><div className="base-chart-readout" aria-live="polite">{current && <><strong>{money(current.close)}</strong><span>{new Date(current.time * 1000).toLocaleString()} · Volume {money(current.volume)}</span></>}</div><svg viewBox="0 0 600 230" role="img" aria-label={`Actual ${range} pool close prices and USD volume`} onPointerMove={e => { const box = e.currentTarget.getBoundingClientRect(); setPoint(Math.round(Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)) * (rows.length - 1))); }} onPointerLeave={() => setPoint(null)}>{rows.map((p, i) => <rect key={p.time} x={x(i) - 2} y={222 - p.volume / volumeMax * 33} width={Math.max(2, 550 / rows.length - 2)} height={p.volume / volumeMax * 33} fill="var(--positive)" opacity=".35"/>)}<path d={rows.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.close)}`).join(' ')} fill="none" stroke="var(--accent)" strokeWidth="2"/>{current && <circle cx={x(index)} cy={y(current.close)} r="4" fill="var(--positive)"/>}</svg><input type="range" min="0" max={rows.length - 1} value={Math.max(0, index)} onChange={e => setPoint(Number(e.target.value))} aria-label="Explore historical candle"/></>}<p className="base-stock-note">GeckoTerminal pool candles, in USD. Missing intervals are not filled. Pool prices can differ from issuer NAV and your execution quote.</p></section>;
}
