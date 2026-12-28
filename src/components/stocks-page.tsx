'use client';
import Link from 'next/link';
import { StockLogo } from './home/liquidity-core';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { stocksEnabled } from '@/lib/feature-flags';
import { useChainCatalog } from '@/hooks/use-chain-catalog';
import { useEvmWallet } from '@/hooks/use-evm-wallet';
import { ToolShell } from './tool-shell';
import { Skeleton } from './app-motion';
import { StockProviderQuotes } from './stock-provider-quotes';
const FundedDestination = dynamic(() => import('./funded-destination'), { ssr: false, loading: () => <Skeleton label="Loading eligible route interface"/> });
export type Stock = {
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
export function StockDetail({ asset, chainId, address, account, executionEnabled }: {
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
        return; fetch(`/api/stocks?resource=price&id=${encodeURIComponent(asset.id)}&chainId=${chainId}&address=${address}`, { signal: controller.signal }).then(async (response) => { const body = await response.json(); if (!response.ok)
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
    return <section className="tool-panel stock-detail"><div className="stock-detail-heading"><div><span>TOKENIZED EXPOSURE · NOT ACTUAL SHARES</span><h2>{asset.name}</h2></div><div><small>Issuer token bid / ask</small><strong>{price ? `${money(price.bid)} / ${money(price.ask)}` : 'Unavailable'}</strong></div></div><p>Verified issuer deployment · chain {chainId}</p>{price && <p>Price source updated {new Date(price.at).toLocaleString()}</p>}<code>{address}</code>{account && <StockProviderQuotes key={`${chainId}:${address}:${account}`} chainId={chainId} token={address} wallet={account}/>}{error && <p role="status">{error}</p>}{price?.halted && <div className="tool-alert error">The issuer reports a trading halt. Buying and selling are unavailable.</div>}
 <div className="stock-chart">{points.length >= 2 ? <svg viewBox="0 0 600 160" role="img" aria-label="Real token price observations during this session"><path d={line} fill="none" stroke="var(--accent)" strokeWidth="2"/></svg> : <p>Waiting for two real price observations to draw the chart.</p>}<p>Issuer bid/ask midpoint, adjusted by the issuer’s token multiplier. Observed during this session; no historical prices are invented. Updates every 30 seconds.</p></div>
 <div className="order-mode" role="group" aria-label="Stock token action"><button className={side === 'buy' ? 'active' : ''} aria-pressed={side === 'buy'} onClick={() => setSide('buy')}>Buy token</button><button className={side === 'sell' ? 'active' : ''} aria-pressed={side === 'sell'} onClick={() => setSide('sell')}>Sell token</button></div>
 <p>Fund from supported EVM networks. Bridging a stock token is available only when LI.FI returns an executable route. Eligibility messages come from LI.FI and the issuer; restrictions cannot be bypassed.</p>{!executionEnabled ? <p role="status">LI.FI trading is unavailable until its API key is configured.</p> : !account ? <p>Connect your real EVM wallet to check eligibility and request routes.</p> : price?.halted ? <p>Execution is unavailable while trading is halted.</p> : <FundedDestination key={`${side}:${account}`} chainId={chainId} address={address} recipient={account} sell={side === 'sell'} privateApi/>}
 </section>;
}
export function stockTradeHref(asset: Stock, chainId: number, address: string) { return '/swap?'+new URLSearchParams({stock:asset.id,chainId:String(chainId),address}).toString(); }
function EnabledStocks() {
    const [executionEnabled, setExecutionEnabled] = useState(false);
    const [limit,setLimit]=useState(30);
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
    useEffect(() => { const controller = new AbortController(); fetch('/api/stocks?resource=assets', { signal: controller.signal }).then(async (response) => { const body = await response.json(); if (!response.ok)
        throw Error(body.message ?? 'Verified stock tokens are unavailable.'); if (!Array.isArray(body.assets))
        throw Error('Verified stock tokens are unavailable.'); if (!controller.signal.aborted)
        { setAssets(body.assets); setExecutionEnabled(body.executionEnabled === true); } }).catch(reason => { if (!controller.signal.aborted)
        setError(reason instanceof Error ? reason.message : 'Verified stock tokens are unavailable.'); }); return () => controller.abort(); }, []);
    const rows = assets.flatMap(asset => asset.deployments.filter(d => catalog.chains.some(c => c.id === d.chainId && c.chainType === 'EVM' && c.mainnet !== false)).map(deployment => ({ asset, ...deployment }))).filter(item => `${item.asset.name} ${item.asset.symbol} ${item.contractAddress}`.toLowerCase().includes(query.toLowerCase()));
    return <ToolShell active="stocks" title="Stocks" subtitle="Tokenized market exposure. These are tokens, not actual shares, and do not grant shareholder rights." account={wallet.account} onConnect={() => { wallet.connect(); }} wide><div className="tool-alert">Availability depends on issuer terms, jurisdiction, wallet eligibility and LI.FI approval. Every asset is identified by its verified chain and contract address.</div>{wallet.error && <p role="alert">{wallet.error}</p>}<section className="stock-market-featured"><h2>Featured stocks</h2><div className="stock-market-grid">{assets.filter(a=>a.deployments.some(d=>catalog.chains.some(c=>c.id===d.chainId&&c.chainType==='EVM'&&c.mainnet!==false))).slice(0,4).map(a=>{const d=a.deployments.find(d=>catalog.chains.some(c=>c.id===d.chainId&&c.chainType==='EVM'&&c.mainnet!==false))!;return <Link key={a.id} href={stockTradeHref(a,d.chainId,d.contractAddress)}><StockLogo asset={a}/><strong>{a.symbol}</strong><small>{a.name.split(' • ')[0]}</small><span>Trade ↗</span></Link>})}</div></section><h2>All stocks</h2><input className="stock-search" type="search" aria-label="Search verified stock tokens" placeholder="Search issuer token name or contract address" value={query} onChange={event => {setQuery(event.target.value);setLimit(30);}}/>{error ? <p role="status">{error}</p> : !assets.length ? <Skeleton label="Loading verified stock-token registry"/> : !rows.length ? <p className="pool-status">No verified token deployment matches the supported networks and search.</p> : <div className="stock-list">{rows.slice(0, limit).map(item => <div className="stock-row stock-market-row" key={`${item.asset.id}:${item.chainId}:${item.contractAddress}`} ><div className="stock-market-identity"><StockLogo asset={item.asset}/><div><strong>{item.asset.symbol}</strong><span>{item.asset.name.split(' • ')[0]}</span></div></div><span>{catalog.chains.find(c => c.id === item.chainId)?.name}</span><code>{item.contractAddress.slice(0, 8)}…{item.contractAddress.slice(-6)}</code><button onClick={() => setSelected({asset:item.asset,chainId:item.chainId,address:item.contractAddress})}>Details</button><Link className="stock-market-trade" href={stockTradeHref(item.asset,item.chainId,item.contractAddress)}>Trade ↗</Link></div>)}</div>}{rows.length > limit && <button className="stock-market-trade" onClick={()=>setLimit(n=>n+30)}>Load more ({rows.length-limit} remaining)</button>}{selected && <StockDetail key={`${selected.asset.id}:${selected.chainId}:${selected.address}`} {...selected} account={wallet.account} executionEnabled={executionEnabled}/>}</ToolShell>;
}
export function StocksPage() { return stocksEnabled ? <EnabledStocks /> : <ToolShell active="stocks" title="Stock tokens" subtitle="This feature is off until LI.FI approval is confirmed."><section className="tool-panel feature-gate"><h2>Not enabled</h2><p>No stock-token routes or quotes are requested while this feature is off. These would be tokens, not actual shares. Availability and eligibility must be confirmed with LI.FI before activation.</p></section></ToolShell>; }
