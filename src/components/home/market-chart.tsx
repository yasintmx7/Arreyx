'use client';

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import Image from 'next/image';
import { AlertTriangle, ArrowUpRight, RefreshCw } from 'lucide-react';
import styles from './home.module.css';

type Range = '24H' | '7D' | '30D';
type Candle = [number, number, number, number, number, number];
type MarketState = { status: 'loading' | 'ready' | 'error'; candles: Candle[]; fetchedAt: number; error?: string };
const pool = '0x88e6a0c2ddd26feeb64f039a2c41296fcb3f5640';
const weth = '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2';
const sourceUrl = `https://www.geckoterminal.com/eth/pools/${pool}`;
const ranges: Record<Range, { timeframe: string; limit: number }> = { '24H': { timeframe: 'hour', limit: 24 }, '7D': { timeframe: 'hour', limit: 168 }, '30D': { timeframe: 'day', limit: 30 } };
const cache = new Map<Range, MarketState>();
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
const volume = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2 });

function validCandle(value: unknown): value is Candle {
  return Array.isArray(value) && value.length >= 6 && value.slice(0, 6).every(item => typeof item === 'number' && Number.isFinite(item)) && value[0] > 0 && value.slice(1, 5).every(item => item > 0) && value[5] >= 0;
}

export default function HomeMarketChart() {
  const [range, setRange] = useState<Range>('24H');
  const [refresh, setRefresh] = useState(0);
  const [market, setMarket] = useState<MarketState>({ status: 'loading', candles: [], fetchedAt: 0 });
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [plotWidth, setPlotWidth] = useState(1000);
  const plot = useRef<HTMLDivElement>(null);
  const focused = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    let timeout: number | undefined;
    const frame = requestAnimationFrame(() => {
      setActiveIndex(null);
      const cached = cache.get(range);
      if (cached && Date.now() - cached.fetchedAt < 90_000) { setMarket(cached); return; }
      setMarket({ status: 'loading', candles: [], fetchedAt: 0 });
      timeout = window.setTimeout(() => controller.abort(new Error('The market-data request timed out. Please try again.')), 12_000);
      const { timeframe, limit } = ranges[range];
      fetch(`https://api.geckoterminal.com/api/v2/networks/eth/pools/${pool}/ohlcv/${timeframe}?aggregate=1&limit=${limit}&currency=usd&token=${weth}`, { signal: controller.signal, headers: { accept: 'application/json;version=20230203' } })
        .then(async response => {
          if (!response.ok) throw new Error(response.status === 429 ? 'GeckoTerminal is rate-limiting requests. Please try again shortly.' : `GeckoTerminal returned HTTP ${response.status}. Please try again.`);
          const body: { data?: { attributes?: { ohlcv_list?: unknown[] } } } = await response.json();
          if (!Array.isArray(body.data?.attributes?.ohlcv_list)) throw new Error('No price or volume candles were returned for this pool.');
          const candles = [...new Map(body.data.attributes.ohlcv_list.filter(validCandle).map(candle => [candle[0], candle])).values()].sort((a, b) => a[0] - b[0]);
          if (candles.length < 2) throw new Error('There are not enough valid candles to draw this range.');
          if (!Number.isFinite(candles.reduce((sum, candle) => sum + candle[5], 0))) throw new Error('The provider returned invalid volume data.');
          const next: MarketState = { status: 'ready', candles, fetchedAt: Date.now() };
          if (!cancelled) { cache.set(range, next); setMarket(next); }
        })
        .catch((reason: unknown) => { if (!cancelled) setMarket({ status: 'error', candles: [], fetchedAt: 0, error: reason instanceof Error ? reason.message : 'Live market data could not be loaded. Please try again.' }); })
        .finally(() => window.clearTimeout(timeout));
    });
    const interval = window.setInterval(() => { if (document.visibilityState === 'visible') setRefresh(value => value + 1); }, 90_000);
    return () => { cancelled = true; cancelAnimationFrame(frame); window.clearTimeout(timeout); window.clearInterval(interval); controller.abort(); };
  }, [range, refresh]);

  useEffect(() => {
    const element = plot.current;
    if (!element) return;
    const measure = () => setPlotWidth(Math.max(260, Math.round(element.getBoundingClientRect().width)));
    const frame = requestAnimationFrame(measure);
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(element);
    return () => { cancelAnimationFrame(frame); observer?.disconnect(); };
  }, [market.status]);

  const chart = useMemo(() => {
    if (market.status !== 'ready' || market.candles.length < 2) return null;
    const candles = market.candles;
    const closes = candles.map(candle => candle[4]);
    const low = Math.min(...closes);
    const high = Math.max(...closes);
    const pad = Math.max((high - low) * .16, high * .001);
    const min = low - pad;
    const max = high + pad;
    const maxVolume = Math.max(...candles.map(candle => candle[5]));
    const height = plotWidth < 600 ? 180 : 240;
    const left = 44;
    const right = plotWidth - 12;
    const bottom = height - 32;
    const volumeBottom = height - 32;
    const x = (index: number) => left + index / (candles.length - 1) * (right - left);
    const y = (price: number) => 22 + (max - price) / (max - min) * (bottom - 22);
    const line = candles.map((candle, index) => `${index ? 'L' : 'M'}${x(index).toFixed(2)} ${y(candle[4]).toFixed(2)}`).join(' ');
    const area = `${line} L${right} ${bottom} L${left} ${bottom} Z`;
    const latest = candles.at(-1)![4];
    const change = (latest - candles[0][1]) / candles[0][1] * 100;
    return { candles, x, y, line, area, min, max, latest, change, maxVolume, height, left, right, bottom, volumeBottom, totalVolume: candles.reduce((sum, candle) => sum + candle[5], 0) };
  }, [market, plotWidth]);

  const index = chart && activeIndex !== null ? Math.min(activeIndex, chart.candles.length - 1) : null;
  const active = chart && index !== null ? chart.candles[index] : null;

  function inspect(event: PointerEvent<HTMLDivElement>) {
    if (!chart) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const plotX = (event.clientX - bounds.left) / bounds.width * plotWidth;
    setActiveIndex(Math.max(0, Math.min(chart.candles.length - 1, Math.round((plotX - chart.left) / (chart.right - chart.left) * (chart.candles.length - 1)))));
  }

  function keyInspect(event: KeyboardEvent<HTMLDivElement>) {
    if (!chart) return;
    const current = index ?? chart.candles.length - 1;
    let next = current;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = current - 1;
    else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = current + 1;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = chart.candles.length - 1;
    else return;
    event.preventDefault();
    setActiveIndex(Math.max(0, Math.min(chart.candles.length - 1, next)));
  }

  function retry() { cache.delete(range); setRefresh(value => value + 1); }

  return <div className={styles.chart} aria-busy={market.status === 'loading'}>
    <div className={styles.chartHeader}><div className={styles.chartPair}><span><Image src="/home/networks/ethereum.svg" width={24} height={24} alt="" unoptimized /></span><div><h3>WETH / USDC</h3><div className={styles.compactPrice}><strong>{chart ? money.format(active?.[4] ?? chart.latest) : '—'}</strong><small className={chart && chart.change < 0 ? styles.priceDown : styles.priceUp}>{chart ? `${chart.change >= 0 ? '+' : ''}${chart.change.toFixed(2)}%` : '—'}</small></div></div></div><div className={styles.chartControls}><div className={styles.rangeButtons} role="group" aria-label="Market chart range">{(['24H', '7D', '30D'] as Range[]).map(option => <button key={option} className="ui-button ui-secondary ui-choice" aria-pressed={range === option} onClick={() => setRange(option)}>{option}</button>)}</div><button className={`${styles.chartRefresh} ui-button ui-secondary ui-icon`} aria-label="Refresh market chart" disabled={market.status === 'loading'} aria-busy={market.status === 'loading'} onClick={retry}><RefreshCw size={14}/></button></div></div>
    <p className={styles.compactVolume}>Volume · {range} <strong>{chart ? volume.format(chart.totalVolume) : '—'}</strong></p>
    {chart ? <div ref={plot} className={styles.chartInteractive} role="slider" tabIndex={0} aria-label="Inspect WETH price and pool volume" aria-valuemin={0} aria-valuemax={chart.candles.length - 1} aria-valuenow={index ?? chart.candles.length - 1} aria-valuetext={`${new Date((active ?? chart.candles.at(-1)!)[0] * 1000).toLocaleString()}, price ${money.format(active?.[4] ?? chart.latest)}, candle volume ${volume.format((active ?? chart.candles.at(-1)!)[5])}`} aria-describedby="home-chart-help" onPointerDown={event => { if (event.pointerType !== 'mouse') event.currentTarget.setPointerCapture(event.pointerId); inspect(event); }} onPointerMove={event => { if (event.pointerType === 'mouse' || event.currentTarget.hasPointerCapture(event.pointerId)) inspect(event); }} onPointerLeave={() => { if (!focused.current) setActiveIndex(null); }} onFocus={() => { focused.current = true; setActiveIndex(chart.candles.length - 1); }} onBlur={() => { focused.current = false; setActiveIndex(null); }} onKeyDown={keyInspect}>
      <svg viewBox={`0 0 ${plotWidth} ${chart.height}`} role="img" aria-label={`${range} WETH USD price and pool volume, from GeckoTerminal`}>
        <defs><linearGradient id="home-market-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2458ad" stopOpacity=".16" /><stop offset="100%" stopColor="#2458ad" stopOpacity="0" /></linearGradient></defs>
        {[0, 1, 2].map(tick => <g key={tick}><line x1={chart.left} x2={chart.right} y1={22 + tick / 2 * (chart.bottom - 22)} y2={22 + tick / 2 * (chart.bottom - 22)} className={styles.chartGridLine} /><text x="2" y={27 + tick / 2 * (chart.bottom - 22)} className={styles.chartAxis}>{new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(chart.max - tick / 2 * (chart.max - chart.min))}</text></g>)}
        <path d={chart.area} fill="url(#home-market-area)" /><path d={chart.line} fill="none" stroke="#2458ad" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        
        {chart.candles.map((candle, candleIndex) => { const height = chart.maxVolume ? candle[5] / chart.maxVolume * 34 : 0; const width = Math.max(1, (chart.right - chart.left) / chart.candles.length * .62); return <rect key={candle[0]} x={chart.x(candleIndex) - width / 2} y={chart.volumeBottom - height} width={width} height={height} rx="1.5" fill={candleIndex === index ? '#2458ad' : '#8ea8d0'} opacity={candleIndex === index ? .8 : .22} />; })}
        <text x={chart.left} y={chart.height - 7} className={styles.chartAxis}>{new Date(chart.candles[0][0] * 1000).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</text><text x={chart.right} y={chart.height - 7} textAnchor="end" className={styles.chartAxis}>{new Date(chart.candles.at(-1)![0] * 1000).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</text>
        {active && index !== null && <g><line x1={chart.x(index)} x2={chart.x(index)} y1="12" y2={chart.volumeBottom + 2} className={styles.chartCrosshair} /><circle cx={chart.x(index)} cy={chart.y(active[4])} r="5" fill="#2458ad" stroke="#fff" strokeWidth="3" /></g>}
      </svg>
      {active && index !== null && <div className={styles.chartTooltip} style={{ left: `${Math.min(78, Math.max(22, chart.x(index) / plotWidth * 100))}%` }}><span>{new Date(active[0] * 1000).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span><strong>{money.format(active[4])}</strong><small>Volume {volume.format(active[5])}</small></div>}
    </div> : <div className={styles.chartEmpty} role="status">{market.status === 'error' ? <><AlertTriangle size={24} /><strong>Market data is unavailable</strong><p>{market.error}</p><button className="ui-button ui-secondary" onClick={retry}>Try again <RefreshCw size={14} /></button></> : <><span className={styles.chartLoadingLine} /><strong>Loading {range} price and volume</strong><p>Requesting live candles from GeckoTerminal.</p></>}</div>}
    <div className={styles.chartFooter}><p id="home-chart-help"><span className={styles.chartHelp}>{chart ? 'Hover or use the arrow keys to inspect candles.' : 'Values appear only when the provider returns valid data.'}</span><span>{market.status === 'ready' ? `Updated ${new Date(market.fetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · refreshes every 90s` : 'Price and volume from GeckoTerminal'}</span></p><a href={sourceUrl} target="_blank" rel="noopener noreferrer">GeckoTerminal <ArrowUpRight size={13} /></a></div>
  </div>;
}
