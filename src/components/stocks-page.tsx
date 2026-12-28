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
const popular=['NVDA','AAPL','MSFT','GOOGL','GOOG','TSLA','AMZN','META','AMD'];
type MarketRow={asset:Stock;chainId:number;contractAddress:string};
function MarketPrice({row}:{row:MarketRow}){
 const [price,setPrice]=useState<Price|null>(null);
 useEffect(()=>{const controller=new AbortController();const load=async()=>{try{const q=new URLSearchParams({resource:'price',id:row.asset.id,chainId:String(row.chainId),address:row.contractAddress});const r=await fetch('/api/stocks?'+q,{signal:controller.signal});if(!r.ok)throw Error();const p=await r.json();if(!Number.isFinite(p.bid)||p.bid<=0)throw Error();if(!controller.signal.aborted)setPrice(p);}catch{if(!controller.signal.aborted)setPrice(null);}};void load();const timer=setInterval(()=>{if(!document.hidden)void load()},60000);return()=>{controller.abort();clearInterval(timer)}},[row.asset.id,row.chainId,row.contractAddress]);
 return <div className="market-price"><strong>{price?new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(price.bid):'—'}</strong><small>{price?.halted?'Halted':price?'Issuer bid':'Price unavailable'}</small></div>
}
function EnabledStocks(){
 const wallet=useEvmWallet(),catalog=useChainCatalog();
 const [assets,setAssets]=useState<Stock[]>([]),[query,setQuery]=useState(''),[error,setError]=useState(''),[loaded,setLoaded]=useState(false),[limit,setLimit]=useState(12),[sort,setSort]=useState('popular'),[onlySaved,setOnlySaved]=useState(false),[saved,setSaved]=useState<string[]>([]);
 useEffect(()=>{try{const s=JSON.parse(localStorage.getItem('arreyx-stock-watchlist')||'[]');if(Array.isArray(s))setSaved(s.filter(x=>typeof x==='string'))}catch{}const controller=new AbortController();fetch('/api/stocks?resource=assets',{signal:controller.signal}).then(async r=>{const b=await r.json();if(!r.ok||!Array.isArray(b.assets))throw Error('Stock registry unavailable');if(!controller.signal.aborted){setAssets(b.assets);setLoaded(true)}}).catch(()=>{if(!controller.signal.aborted){setError('Stock registry unavailable. Refresh to retry.');setLoaded(true)}});return()=>controller.abort()},[]);
 const rank=(s:string)=>{const i=popular.indexOf(s.toUpperCase());return i<0?999:i};
 const key=(r:MarketRow)=>r.chainId+':'+r.contractAddress.toLowerCase();
 const all=assets.flatMap(asset=>asset.deployments.filter(d=>catalog.chains.some(c=>c.id===d.chainId&&c.chainType==='EVM'&&c.mainnet!==false)).map(d=>({asset,...d})));
 const featured=all.filter(r=>rank(r.asset.symbol)<999).sort((a,b)=>rank(a.asset.symbol)-rank(b.asset.symbol)).filter((r,i,a)=>a.findIndex(x=>x.asset.symbol===r.asset.symbol)===i).slice(0,6);
 const rows=all.filter(r=>(!onlySaved||saved.includes(key(r)))&&[r.asset.name,r.asset.symbol,r.contractAddress].join(' ').toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>sort==='az'?a.asset.symbol.localeCompare(b.asset.symbol):rank(a.asset.symbol)-rank(b.asset.symbol)||a.asset.symbol.localeCompare(b.asset.symbol));
 const toggle=(r:MarketRow)=>{const k=key(r),next=saved.includes(k)?saved.filter(x=>x!==k):[...saved,k];setSaved(next);try{localStorage.setItem('arreyx-stock-watchlist',JSON.stringify(next))}catch{}};
 return <ToolShell active="stocks" title="Stock markets" subtitle="Discover verified tokenized equities." account={wallet.account} onConnect={()=>{wallet.connect()}} wide><div className="market-dashboard">
 <section className="market-intro"><span>ONCHAIN EQUITIES</span><h2>Explore the stock market.</h2><p>{all.length} verified network deployments</p></section>
 {featured.length>0&&<section><h2>Popular companies</h2><div className="market-featured">{featured.map(r=><Link key={key(r)} href={stockTradeHref(r.asset,r.chainId,r.contractAddress)}><StockLogo asset={r.asset}/><strong>{r.asset.symbol}</strong><small>{r.asset.name.split(' • ')[0]}</small><MarketPrice row={r}/></Link>)}</div></section>}
 <section><h2>All markets</h2><div className="market-filters"><input className="stock-search" type="search" placeholder="Search name, ticker or address" aria-label="Search stocks" value={query} onChange={e=>{setQuery(e.target.value);setLimit(12)}}/><button aria-pressed={onlySaved} onClick={()=>{setOnlySaved(!onlySaved);setLimit(12)}}>{onlySaved?'All stocks':'Watchlist'}</button><select aria-label="Sort stocks" value={sort} onChange={e=>setSort(e.target.value)}><option value="popular">Popular first</option><option value="az">Ticker A–Z</option></select></div>
 {error?<p role="alert">{error}</p>:!loaded?<Skeleton label="Loading markets"/>:!rows.length?<p>No matching verified deployments.</p>:<div className="market-table">{rows.slice(0,limit).map(r=><article key={key(r)} className="market-line"><button className="market-star" aria-label={saved.includes(key(r))?'Remove from watchlist':'Add to watchlist'} aria-pressed={saved.includes(key(r))} onClick={()=>toggle(r)}>{saved.includes(key(r))?'★':'☆'}</button><div className="market-identity"><StockLogo asset={r.asset}/><div><strong>{r.asset.symbol}</strong><small>{r.asset.name.split(' • ')[0]}</small></div></div><MarketPrice row={r}/><Link className="market-trade" href={stockTradeHref(r.asset,r.chainId,r.contractAddress)}>Trade <span aria-hidden="true">→</span></Link><small className="market-network">{catalog.chains.find(c=>c.id===r.chainId)?.name} · {r.contractAddress.slice(0,6)}…{r.contractAddress.slice(-4)}</small></article>)}</div>}
 {rows.length>limit&&<button className="market-more" onClick={()=>setLimit(n=>n+12)}>Load more · {rows.length-limit} remaining</button>}</section>
 <p className="tool-alert">Stock tokens provide economic exposure, not actual shares or shareholder rights. Availability depends on issuer terms, jurisdiction, wallet eligibility and LI.FI approval. <Link href="/risk">Risk disclosure</Link></p></div></ToolShell>
}
export function StocksPage() { return stocksEnabled ? <EnabledStocks /> : <ToolShell active="stocks" title="Stock tokens" subtitle="This feature is off until LI.FI approval is confirmed."><section className="tool-panel feature-gate"><h2>Not enabled</h2><p>No stock-token routes or quotes are requested while this feature is off. These would be tokens, not actual shares. Availability and eligibility must be confirmed with LI.FI before activation.</p></section></ToolShell>; }
