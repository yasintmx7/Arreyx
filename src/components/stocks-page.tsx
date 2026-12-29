'use client';
import dynamic from 'next/dynamic';
const DirectStocks = dynamic(() => import('./base-stocks-page').then(m => m.BaseStocksPage), { ssr: false, loading: () => <Skeleton label="Loading direct markets"/> });
import { useEffect, useState, useRef } from 'react';
import { stocksEnabled } from '@/lib/feature-flags';
import { useChainCatalog } from '@/hooks/use-chain-catalog';
import { useEvmWallet } from '@/hooks/use-evm-wallet';
import { ToolShell } from './tool-shell';
import { Skeleton } from './app-motion';
import { StockProviderQuotes } from './stock-provider-quotes';
const FundedDestination = dynamic(() => import('./funded-destination'), { ssr: false, loading: () => <Skeleton label="Loading eligible route interface"/> });
type Stock = {
    id: string;
    name: string;
    symbol: string;
    deployments: {
        chainId: number;
        contractAddress: string;
    }[];
};
type Price = {
    bid: number;
    ask: number;
    halted: boolean;
    at: string;
};
function StockDetail({ asset, chainId, address, account, executionEnabled }: {
    asset: Stock;
    chainId: number;
    address: string;
    account: string | null;
    executionEnabled: boolean;
}) {
    const [price, setPrice] = useState<Price | null>(null);
    const [points, setPoints] = useState<{
        at: string;
        price: number;
    }[]>([]);
    const [error, setError] = useState('');
    const [side, setSide] = useState<'buy' | 'sell'>('buy');
    useEffect(() => { const controller = new AbortController(); const load = () => { if (document.hidden)
        return; fetch(`/api/stocks?resource=price&id=${encodeURIComponent(asset.id)}&chainId=${chainId}&address=${address}`, { signal: controller.signal }).then(async (response) => { const body = await response.json().catch(() => { throw Error("Provider data is unavailable. Please try again later."); }); if (!response.ok)
        throw Error(body.message ?? 'Price unavailable.'); if (!Number.isFinite(body.bid) || !Number.isFinite(body.ask) || body.bid <= 0 || body.ask <= 0 || !Number.isFinite(Date.parse(body.at)))
        throw Error('A valid price is unavailable.'); if (!controller.signal.aborted) {
        setPrice(body);
        setError('');
        setPoints(previous => previous.at(-1)?.at === body.at ? previous : [...previous, { at: body.at, price: (body.bid + body.ask) / 2 }].slice(-60));
    } }).catch(reason => { if (!controller.signal.aborted) {
        setError(reason instanceof Error ? reason.message : 'Price unavailable.');
        setPrice(null);
    } }); }; load(); const timer = setInterval(load, 30000); return () => { controller.abort(); clearInterval(timer); }; }, [asset.id, chainId, address]);
    const money = (value: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 4 }).format(value);
    const prices = points.map(p => p.price);
    const low = Math.min(...prices), high = Math.max(...prices);
    const padding = Math.max((high - low) * .1, high * .001);
    const line = points.map((p, i) => `${i ? 'L' : 'M'}${20 + i / Math.max(1, points.length - 1) * 560} ${130 - (p.price - low + padding) / (high - low + padding * 2) * 100}`).join(' ');
    return <section className="tool-panel stock-detail"><div className="stock-detail-heading"><div><span>TOKENIZED EXPOSURE · NOT ACTUAL SHARES</span><h2>{asset.name}</h2></div><div><small>Issuer token bid / ask</small><strong>{price ? `${money(price.bid)} / ${money(price.ask)}` : 'Unavailable'}</strong></div></div><p>Verified issuer deployment · chain {chainId}</p>{price && <p>Price source updated {new Date(price.at).toLocaleString()}</p>}<code>{address}</code>{executionEnabled && account && !price?.halted && <StockProviderQuotes key={`${chainId}:${address}:${account}`} chainId={chainId} token={address} wallet={account}/>}{error && <p role="status">{error}</p>}{price?.halted && <div className="tool-alert error">The issuer reports a trading halt. Buying and selling are unavailable.</div>}
 <div className="stock-chart">{points.length >= 2 ? <svg viewBox="0 0 600 160" role="img" aria-label="Real token price observations during this session"><path d={line} fill="none" stroke="var(--accent)" strokeWidth="2"/></svg> : <p>Waiting for two real price observations to draw the chart.</p>}<p>Issuer bid/ask midpoint, adjusted by the issuer’s token multiplier. Observed during this session; no historical prices are invented. Updates every 30 seconds.</p></div>
 {executionEnabled && <div className="order-mode" role="group" aria-label="Stock token action"><button className={side === 'buy' ? 'active' : ''} aria-pressed={side === 'buy'} onClick={() => setSide('buy')}>Buy token</button><button className={side === 'sell' ? 'active' : ''} aria-pressed={side === 'sell'} onClick={() => setSide('sell')}>Sell token</button></div>}
 <p>Fund from supported EVM networks. Bridging a stock token is available only when LI.FI returns an executable route. Eligibility messages come from LI.FI and the issuer; restrictions cannot be bypassed.</p>{!executionEnabled ? <p role="status">Trading is unavailable on this deployment. You can browse verified tokens and live prices.</p> : !account ? <p>Connect your real EVM wallet to check eligibility and request routes.</p> : price?.halted ? <p>Execution is unavailable while trading is halted.</p> : <FundedDestination key={`${side}:${account}`} chainId={chainId} address={address} recipient={account} sell={side === 'sell'} privateApi/>}
 </section>;
}
function EnabledStocks({ onDirect }: { onDirect?: () => void }) {
    const detail = useRef<HTMLDivElement>(null);
    const [loading, setLoading] = useState(true);
    const [executionEnabled, setExecutionEnabled] = useState(false);
    const wallet = useEvmWallet();
    const catalog = useChainCatalog();
    const [assets, setAssets] = useState<Stock[]>([]);
    const [query, setQuery] = useState('');
    const [error, setError] = useState('');
    const [selected, setSelected] = useState<{
        asset: Stock;
        chainId: number;
        address: string;
    } | null>(null);
    useEffect(() => { const controller = new AbortController(); fetch('/api/stocks?resource=assets', { signal: controller.signal }).then(async (response) => { const body = await response.json().catch(() => { throw Error("Provider data is unavailable. Please try again later."); }); if (!response.ok)
        throw Error(body.message ?? 'Verified stock tokens are unavailable.'); if (!Array.isArray(body.assets))
        throw Error('Verified stock tokens are unavailable.'); if (!controller.signal.aborted)
        { const params = new URLSearchParams(window.location.search);
const asset = (body.assets as Stock[]).find(a => a.id === params.get('asset'));
const d = asset?.deployments.find(d => d.chainId === Number(params.get('chain')) && d.contractAddress.toLowerCase() === params.get('address')?.toLowerCase());
if(asset && d){setQuery(d.contractAddress);setSelected({asset,chainId:d.chainId,address:d.contractAddress});}
setAssets(body.assets); setExecutionEnabled(body.executionEnabled === true); } }).catch(reason => { if (!controller.signal.aborted)
        setError(reason instanceof Error ? reason.message : 'Verified stock tokens are unavailable.'); }).finally(() => { if (!controller.signal.aborted) setLoading(false); }); return () => controller.abort(); }, []);
useEffect(()=>{if(selected){detail.current?.scrollIntoView({block:'start'});detail.current?.focus({preventScroll:true});}},[selected]);
    const rows = assets.flatMap(asset => asset.deployments.filter(d => catalog.chains.some(c => c.id === d.chainId && c.chainType === 'EVM' && c.mainnet !== false)).map(deployment => ({ asset, ...deployment }))).filter(item => `${item.asset.name} ${item.asset.symbol} ${item.contractAddress}`.toLowerCase().includes(query.toLowerCase()));
    return <ToolShell active="stocks" title="Stock tokens" subtitle="Tokenized market exposure. These are tokens, not actual shares, and do not grant shareholder rights." account={wallet.account} onConnect={() => { wallet.connect(); }} wide>{onDirect && <button className="base-funding-toggle" onClick={onDirect}>Explore direct DEX markets</button>}<div className="tool-alert">Availability depends on issuer terms, jurisdiction, wallet eligibility and LI.FI approval. Every asset is identified by its verified chain and contract address.</div>{wallet.error && <p role="alert">{wallet.error}</p>}<input className="stock-search" type="search" aria-label="Search verified stock tokens" placeholder="Search issuer token name or contract address" value={query} onChange={event => {setQuery(event.target.value);setSelected(null);}}/>{error ? <p role="status">{error}</p> : loading ? <Skeleton label="Loading verified stock-token registry"/> : catalog.error ? <p role="alert">Networks could not load. <button onClick={catalog.retry}>Retry networks</button></p> : !rows.length ? <p className="pool-status">No verified token deployment matches the supported networks and search.</p> : <div className="stock-list">{rows.slice(0, 100).map(item => <button className="stock-row" key={`${item.asset.id}:${item.chainId}:${item.contractAddress}`} onClick={() => setSelected({ asset: item.asset, chainId: item.chainId, address: item.contractAddress })}><div><strong>{item.asset.symbol}</strong><span>{item.asset.name}</span></div><span>{catalog.chains.find(c => c.id === item.chainId)?.name}</span><code>{item.contractAddress.slice(0, 8)}…{item.contractAddress.slice(-6)}</code></button>)}</div>}{rows.length > 100 && <p>Showing the first 100 matches. Refine your search.</p>}{selected && <div ref={detail} tabIndex={-1} style={{scrollMarginTop:100}}><StockDetail key={`${selected.asset.id}:${selected.chainId}:${selected.address}`} {...selected} account={wallet.account} executionEnabled={executionEnabled}/></div>}</ToolShell>;
}
export function StocksPage() { const [direct, setDirect] = useState(false); const allowDirect = process.env.NEXT_PUBLIC_ENABLE_DIRECT_STOCKS === 'true'; if (stocksEnabled && allowDirect && direct) return <DirectStocks onBack={() => setDirect(false)}/>; return stocksEnabled ? <EnabledStocks onDirect={allowDirect ? () => setDirect(true) : undefined} /> : <ToolShell active="stocks" title="Stock tokens" subtitle="This feature is off until LI.FI approval is confirmed."><section className="tool-panel feature-gate"><h2>Not enabled</h2><p>No stock-token routes or quotes are requested while this feature is off. These would be tokens, not actual shares. Availability and eligibility must be confirmed with LI.FI before activation.</p></section></ToolShell>; }
