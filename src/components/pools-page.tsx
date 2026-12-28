'use client';
import { useEffect, useState } from 'react';
import { ToolShell } from './tool-shell';
import { ChainSelector } from './chain-selector';
import { TokenIcon } from './token-icon';
import './pools-logos.css';

const networks = [{id:1,name:'Ethereum',slug:'eth'},{id:8453,name:'Base',slug:'base'},{id:42161,name:'Arbitrum',slug:'arbitrum'}];
type Included = { id: string; attributes: { address: string; symbol: string; name: string; image_url?: string } };
type Pool = { id: string; attributes: { name: string; reserve_in_usd: string | null; volume_usd: { h24?: string } }; relationships: { base_token: { data: { id: string } }; quote_token: { data: { id: string } } } };
function usd(value?: string | null) { return value && Number.isFinite(Number(value)) ? new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(Number(value)) : 'Unavailable'; }
export function PoolsPage() {
  const [id,setId] = useState(1), [data,setData] = useState<{ pools: Pool[]; tokens: Included[] }>(), [error,setError] = useState(''), [retry,setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const slug = networks.find(n => n.id === id)!.slug;
    fetch(`https://api.geckoterminal.com/api/v2/networks/${slug}/pools?include=base_token,quote_token`, {signal:controller.signal})
      .then(async r => { if (!r.ok) throw Error(`Pool data unavailable (${r.status}).`); return r.json(); })
      .then(body => { if (!Array.isArray(body.data)) throw Error('Invalid pool data.'); if (!controller.signal.aborted) { setData({pools:body.data,tokens:body.included ?? []}); setError(''); } })
      .catch(e => { if (!controller.signal.aborted) setError(e.message); });
    return () => controller.abort();
  }, [id,retry]);
  return <ToolShell active="pools" title="Pools" subtitle="Explore live pool liquidity and volume." wide>
    <div className="portfolio-controls"><ChainSelector value={id} chains={networks} onChange={next=>{setData(undefined);setError('');setId(next);}}/><button className="tool-secondary-button" onClick={()=>{setError('');setData(undefined);setRetry(n=>n+1);}}>Refresh</button></div>
    {error ? <p role="alert">{error}</p> : !data ? <p role="status">Loading pools…</p> : <section className="tool-panel">{data.pools.map(pool=><article className="pool-logo-row" key={pool.id}>
      <div>{[pool.relationships.base_token.data.id,pool.relationships.quote_token.data.id].map(key=>{const token=data.tokens.find(t=>t.id===key);return token ? <TokenIcon key={key} chainId={id} address={token.attributes.address} name={token.attributes.symbol || token.attributes.name} fallback={token.attributes.image_url}/> : <span key={key}>Unknown token</span>;})}</div>
      <strong>{pool.attributes.name}</strong><span>Liquidity {usd(pool.attributes.reserve_in_usd)}</span><span>24h volume {usd(pool.attributes.volume_usd?.h24)}</span>
    </article>)}</section>}
  </ToolShell>;
}
