'use client';
import { useEffect, useRef, useState, useMemo } from 'react';
import { ArrowDownUp, ArrowRight, ArrowUpRight, Check, ChevronDown, CircleCheck, ExternalLink, RefreshCw, Search, Star, X, ChartNoAxesCombined, Info } from 'lucide-react';
import { NetworkIcon,TokenIcon } from './token-icon';
import { Skeleton } from './app-motion';
import { featuredPools,isPoolChain,mayExecute,poolKey,poolNetworks,poolProtocols,type PoolChain,type PoolListing,type PoolProtocol } from '@/lib/pool-registry';
import { grossFeeRunRate,marketPools,marketSearch,mergePools,poolMarketDetails,poolOhlcv } from '@/lib/pool-market';
import { poolClient,verifyPool,type VerifiedPool } from '@/lib/pool-execution';
import { executionError } from '@/lib/protocol-transaction';
import { ShareToolView, ToolHelp } from './tool-controls';

const marketUsd=(n:number|null)=>n===null?'—':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:n>=10000?'compact':'standard',maximumFractionDigits:n>=10000?2:0}).format(n);
const pct=(v:number|null)=>v===null?'—':new Intl.NumberFormat('en-US',{maximumFractionDigits:3}).format(v)+'%';
export function ProtocolMark({protocol}:{protocol:PoolProtocol|null}){const p=protocol?poolProtocols[protocol]:null;return <span className="pool-protocol-mark" style={{color:p?.color}} aria-hidden="true">{p?.short??'DEX'}</span>}
export function PoolIdentityBlock({pool}:{pool:PoolListing}){return <div className="pool-identity"><div className="pool-token-stack">{pool.tokens.slice(0,3).map(token=><TokenIcon key={token.address} chainId={pool.chainId} address={token.address} name={token.symbol} fallback={token.logo} size={36}/>)}</div><div className="pool-identity-text"><strong>{pool.name}</strong><span><NetworkIcon id={pool.chainId} name={poolNetworks[pool.chainId].name} size={14}/>{poolNetworks[pool.chainId].name}<span aria-hidden="true">·</span>{pool.kind==='unknown'?'Pool':pool.kind[0].toUpperCase()+pool.kind.slice(1)}</span></div></div>}
export function PoolMetrics({ pool, compact = false }: { pool: PoolListing; compact?: boolean }) {
  const feeMetrics = <>
    <div><span>Swap fee</span><b>{pct(pool.fee)}</b></div>
    <div><span>Annualized gross fees / TVL</span><b>{pct(grossFeeRunRate(pool))}</b></div>
  </>;
  return <div className={compact ? "pool-metrics compact" : "pool-metrics"}>
    <div><span>TVL</span><b>{marketUsd(pool.tvl)}</b></div>
    <div><span>24h volume</span><b>{marketUsd(pool.volume)}</b></div>
    {compact ? <details className="pool-fees">
      <summary>Fee details <ChevronDown size={14} aria-hidden="true"/></summary>
      <div className="pool-metrics">{feeMetrics}</div>
    </details> : feeMetrics}
  </div>;
}
type Detail={pool:PoolListing;verified:VerifiedPool|null;checking:boolean;error:string;chart:{time:number;close:number}[]|null;marketError:string};
function PoolChart({points}:{points:Detail['chart']}){if(points===null)return <Skeleton label="Loading price chart"/>;if(points.length<2)return <p className="pool-empty-note">Historical price chart unavailable.</p>;const min=Math.min(...points.map(x=>x.close)),max=Math.max(...points.map(x=>x.close)),delta=max-min||max*.001||1;const coords=points.map((p,i)=>[10+i*380/(points.length-1),102-(p.close-min)/delta*86]);const line=coords.map(x=>x.join(',')).join(' ');return <div className="pool-chart"><div><span>30-day daily close · USD</span><strong>{new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumSignificantDigits:6}).format(points.at(-1)!.close)}</strong></div><svg viewBox="0 0 400 120" role="img" aria-label="Historical daily closing prices, in US dollars"><path d="M10 102H390 M10 60H390 M10 16H390" fill="none" stroke="var(--border)" strokeDasharray="4 6"/><polygon points={`10,102 ${line} 390,102`} fill="var(--accent)" opacity=".07"/><polyline points={line} stroke="var(--accent)" strokeWidth="2" fill="none" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke"/></svg><div><span>{new Date(points[0].time*1000).toLocaleDateString('en-US',{month:'short',day:'numeric'})}</span><span>{new Date(points.at(-1)!.time*1000).toLocaleDateString('en-US',{month:'short',day:'numeric'})}</span></div></div>}
const poolPreferencesKey='arreyx-pool-preferences';

function PoolComparison({ pools, onRemove }: { pools: PoolListing[]; onRemove: (pool: PoolListing) => void }) {
  if (!pools.length) return null;
  return <section className="tool-panel pool-comparison" aria-label="Compare pools">
    <h2>Compare pools <small>{pools.length}/2</small></h2>
    {pools.length === 1 && <p className="tool-section-copy">Pin one more pool to compare.</p>}
    <table className="pool-comparison-table" aria-label="Pinned pool metrics">
      <thead><tr>
        <th scope="col">Pool</th>
        {pools.map(pool => <th key={poolKey(pool)} scope="col">
          <PoolIdentityBlock pool={pool}/>
        </th>)}
      </tr></thead>
      <tbody>
        {[
          { label: 'Protocol', values: pools.map(pool => pool.dexName) },
          { label: 'Position type', values: pools.map(pool => pool.kind === 'concentrated' ? 'Concentrated NFT' : pool.kind === 'unknown' ? 'Unavailable' : pool.kind + ' LP') },
          { label: 'TVL', values: pools.map(pool => marketUsd(pool.tvl)) },
          { label: '24h volume', values: pools.map(pool => marketUsd(pool.volume)) },
          { label: 'Swap fee', values: pools.map(pool => pct(pool.fee)) },
          { label: 'Market snapshot', values: pools.map(pool => pool.updatedAt ? new Date(pool.updatedAt).toLocaleString() : 'Unavailable') },
        ].map(({ label, values }) => <tr key={label}>
          <th scope="row">{label}</th>
          {pools.map((pool, index) => <td key={poolKey(pool)}>{values[index]}</td>)}
        </tr>)}
      </tbody>
      <tfoot><tr>
        <td/>
        {pools.map(pool => <td key={poolKey(pool)}><button className="tool-secondary-button" type="button" onClick={() => onRemove(pool)} aria-label={`Unpin ${pool.name} on ${poolNetworks[pool.chainId].name}`}>Unpin</button></td>)}
      </tr></tfoot>
    </table>
    <ToolHelp href="/docs/liquidity#explore-pools">How pool fees and metrics work</ToolHelp>
  </section>;
}

export function PoolExplorer({onManage}:{onManage:(pool:PoolListing)=>void}){
  const [chain,setChain]=useState<PoolChain|0>(8453),[protocol,setProtocol]=useState<PoolProtocol|'all'>('all'),[kind,setKind]=useState('all'),[query,setQuery]=useState(''),[sort,setSort]=useState('volume'),[onlyFavourites,setOnlyFavourites]=useState(false),[onlySupported,setOnlySupported]=useState(false);
  const [favourites,setFavourites]=useState<string[]>([]),[rows,setRows]=useState<PoolListing[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[page,setPage]=useState(1),[revision,setRevision]=useState(0),[searchRequested,setSearchRequested]=useState<{query:string;chain:PoolChain}|null>(null);
  const [searchResult, setSearchResult] = useState<{request:NonNullable<typeof searchRequested>;rows:PoolListing[];error:string}|null>(null);
  const [saved,setSaved]=useState(false);
  const [pins,setPins]=useState<PoolListing[]>([]);
  const [detail,setDetail]=useState<Detail|null>(null);const dialog=useRef<HTMLDialogElement>(null),detailRequest=useRef(0),detailTrigger=useRef<HTMLElement|null>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const raw = JSON.parse(localStorage.getItem(poolPreferencesKey) || '{}');
        if (raw && typeof raw === 'object') {
          if (raw.chain === 0 || (typeof raw.chain === 'number' && isPoolChain(raw.chain))) setChain(raw.chain);
          if (raw.protocol === 'all' || (typeof raw.protocol === 'string' && Object.hasOwn(poolProtocols, raw.protocol))) setProtocol(raw.protocol);
          if (['all','concentrated','stable','volatile'].includes(raw.kind)) setKind(raw.kind);
          if (['volume','tvl','fee'].includes(raw.sort)) setSort(raw.sort);
          if (typeof raw.query === 'string') setQuery(raw.query.slice(0,100));
          if (typeof raw.onlyFavourites === 'boolean') setOnlyFavourites(raw.onlyFavourites);
          if (typeof raw.onlySupported === 'boolean') setOnlySupported(raw.onlySupported);
        }
        const stored: unknown = JSON.parse(localStorage.getItem('arreyx-pool-favourites') || '[]');
        if(Array.isArray(stored)) setFavourites(stored.filter((x):x is string=>typeof x==='string').slice(0,150));
      } catch {}
      setSaved(true);
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  useEffect(() => {
    if (!saved) return;
    try { localStorage.setItem(poolPreferencesKey, JSON.stringify({chain,protocol,kind,sort,query,onlyFavourites,onlySupported})); } catch {}
  }, [chain,protocol,kind,sort,query,onlyFavourites,onlySupported,saved]);
  useEffect(()=>{
    if (!saved) return;
    let active=true;
    const timer=setTimeout(()=>{setLoading(true);setError('');setRows([]);const selected=chain? [chain]:[8453,1,42161,10,137,56] as PoolChain[];
      void (async()=>{const results:PoolListing[]=[];let failures=0;
        // Two networks at a time; the public API has a shared, limited rate budget.
        for(let i=0;i<selected.length&&active;i+=2){
          const group=await Promise.allSettled(selected.slice(i,i+2).map(id=>marketPools(id,page,revision>0||page===1)));
          for(const r of group)if(r.status==='fulfilled')results.push(...r.value);else failures++;
          if(active)setRows([...results]);
        }
        if(active){setLoading(false);if(failures)setError(failures===selected.length?'Live market data is temporarily unavailable. Verified featured pools remain selectable.':'Some networks are unavailable. Showing the successful results and featured pools.')}
      })();
    },0);return()=>{active=false;clearTimeout(timer)}
  },[chain,page,revision,saved]);
  useEffect(() => {
    if (!searchRequested) return;
    let active = true;
    void marketSearch(searchRequested.chain, searchRequested.query)
      .then(rows => { if (active) setSearchResult({ request: searchRequested, rows, error: '' }); })
      .catch(() => { if (active) setSearchResult({ request: searchRequested, rows: [], error: 'Pool search is unavailable. Try again.' }); });
    return () => { active = false; };
  }, [searchRequested]);
  const providerSearch = searchResult?.request === searchRequested ? searchResult : null;
  const searching = searchRequested !== null && providerSearch === null;
  const searchRows = providerSearch?.rows;
  const list=useMemo(()=>mergePools(featuredPools.filter(p=>!chain||p.chainId===chain),rows,searchRows ?? []).filter(pool=>{
    const hay=[pool.name,pool.address,pool.dexName,...pool.tokens.flatMap(t=>[t.symbol,t.address,t.name??''])].join(' ').toLowerCase();
    return (!chain||pool.chainId===chain)&&(protocol==='all'||pool.protocol===protocol)&&(kind==='all'||pool.kind===kind)&&(!query.trim()||hay.includes(query.trim().toLowerCase()))&&(!onlyFavourites||favourites.includes(poolKey(pool)))&&(!onlySupported||mayExecute(pool))
  }).sort((a,b)=>{const field=(p:PoolListing)=>sort==='tvl'?p.tvl:sort==='fee'?grossFeeRunRate(p):p.volume;return (field(b)??-1)-(field(a)??-1)||Number(!!b.featured)-Number(!!a.featured)||a.name.localeCompare(b.name)}),[chain,protocol,kind,rows,searchRows,query,onlyFavourites,onlySupported,favourites,sort]);
  useEffect(() => {
    const panel = dialog.current;
    if (detail && panel && !panel.open) panel.showModal();
  }, [detail]);

  function favourite(pool:PoolListing){const key=poolKey(pool),next=favourites.includes(key)?favourites.filter(item=>item!==key):[key,...favourites].slice(0,150);setFavourites(next);try{localStorage.setItem('arreyx-pool-favourites',JSON.stringify(next))}catch{}}
  function closeDetail(){detailRequest.current++;setDetail(null);dialog.current?.close();detailTrigger.current?.focus()}
  function open(pool:PoolListing,trigger:HTMLElement){detailTrigger.current=trigger;const request=++detailRequest.current;setDetail({pool,verified:null,checking:mayExecute(pool),error:mayExecute(pool)?'':'Discovery only — this pool does not have an approved native adapter.',chart:null,marketError:''});
    const patch=(value:Partial<Detail>)=>{if(request===detailRequest.current)setDetail(old=>old?{...old,...value}:old)};
    if(mayExecute(pool))void verifyPool(poolClient(pool.chainId),pool).then(verified=>patch({verified,checking:false,error:''})).catch(e=>patch({checking:false,error:executionError(e).message}));
    // Market failures never change the identity or eligibility of an execution target.
    void poolMarketDetails(pool).then(result=>{if(result)patch({pool:mergePools([pool],[result])[0]})}).catch(()=>patch({marketError:'Market snapshot unavailable.'}));
    void poolOhlcv(pool).then(chart=>patch({chart})).catch(()=>patch({chart:[]}));
  }
  function clear(){setProtocol('all');setKind('all');setQuery('');setOnlyFavourites(false);setOnlySupported(false);setSort('volume');setPage(1);setSearchRequested(null)}
  function togglePin(pool:PoolListing){
    setPins(old=>old.some(item=>poolKey(item)===poolKey(pool))?old.filter(item=>poolKey(item)!==poolKey(pool)):old.length<2?[...old,pool]:old);
  }
  const compared = pins.map(pin=>rows.find(row=>poolKey(row)===poolKey(pin))??pin);
  const lastUpdate=Math.max(...rows.map(p=>p.updatedAt??0),0);
  return <div className="pool-discovery">
    <section className="pool-filter-panel tool-panel">
      <div className="pool-filter-main"><label className="pool-search"><Search size={18}/><input type="search" aria-label="Search pools" placeholder="Token, DEX or address" value={query} onChange={e=>{setQuery(e.target.value);setSearchRequested(null)}}/></label><button className="tool-secondary-button" type="button" disabled={loading} onClick={()=>{setRevision(i=>i+1);setPage(1)}}><RefreshCw size={16}/> Refresh</button></div>
      <div className="pool-filter-controls"><label className="tool-field">Network<select aria-label="Pool network" value={chain} onChange={e=>{setChain(Number(e.target.value) as PoolChain|0);setPage(1);setRevision(0);setSearchRequested(null)}}><option value={0}>All networks</option>{Object.entries(poolNetworks).map(([id,n])=><option key={id} value={id}>{n.name}</option>)}</select></label>
        <details className="pool-extra-filters">
          <summary>More filters <ChevronDown size={16} aria-hidden="true"/>{(protocol !== 'all' || kind !== 'all' || sort !== 'volume' || onlyFavourites || onlySupported) && <span className="pool-filter-active">Active</span>}</summary>
          <div className="pool-filters"><label className="tool-field">Protocol<select aria-label="Pool protocol" value={protocol} onChange={e=>setProtocol(e.target.value as PoolProtocol|'all')}><option value="all">All protocols</option>{Object.entries(poolProtocols).map(([id,p])=><option key={id} value={id}>{p.name}</option>)}</select></label><label className="tool-field">Pool type<select aria-label="Pool type" value={kind} onChange={e=>setKind(e.target.value)}><option value="all">All types</option><option value="concentrated">Concentrated</option><option value="stable">Stable</option><option value="volatile">Volatile</option></select></label><label className="tool-field"><span><ArrowDownUp size={12}/> Sort by</span><select aria-label="Sort pools" value={sort} onChange={e=>setSort(e.target.value)}><option value="volume">24h volume</option><option value="tvl">TVL</option><option value="fee">Annualized gross fees / TVL</option></select></label></div>
          <div className="pool-filter-bottom"><div><button type="button" className="tool-secondary-button ui-choice" aria-pressed={onlyFavourites} onClick={()=>setOnlyFavourites(v=>!v)}><Star size={16}/> Favourites</button><button type="button" className="tool-secondary-button ui-choice" aria-pressed={onlySupported} onClick={()=>setOnlySupported(v=>!v)}><CircleCheck size={16}/> Supported protocols only</button></div><button className="pool-text-button" type="button" onClick={clear}>Clear filters</button></div>
        </details>
      </div>
    </section>
    <PoolComparison pools={compared} onRemove={togglePin}/>
    <div className="pool-result-heading"><div><h2>Explore pools <span>{list.length}</span></h2><p>{loading?'Loading market snapshots…':lastUpdate?'Market data fetched '+new Date(lastUpdate).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}):'Showing registry pools · live metrics unavailable'}</p></div><span className="pool-market-source"><span className={lastUpdate?'pool-live-dot':''}/> {lastUpdate?'GeckoTerminal':'On-chain registry'}</span></div>
    {error&&<p className="tool-alert error" role="status">{error}</p>}
    <div className="pool-results">{list.map(pool => {
      const key = poolKey(pool);
      const isFavourite = favourites.includes(key);
      const pinned = pins.some(pin => poolKey(pin) === key);
      return <article className="pool-row tool-panel" data-pinned={pinned} key={key}>
        <div className="pool-row-heading">
          <PoolIdentityBlock pool={pool}/>
          <button type="button" className="pool-favourite" aria-label={(isFavourite ? 'Remove favourite ' : 'Favourite ') + pool.name} aria-pressed={isFavourite} onClick={() => favourite(pool)}><Star size={19} fill={isFavourite ? 'currentColor' : 'none'}/></button>
        </div>
        <PoolMetrics pool={pool} compact/>
        <div className="pool-row-protocol">
          <ProtocolMark protocol={pool.protocol}/>
          <div><strong>{pool.dexName}</strong><span>{mayExecute(pool) ? 'Verify for execution' : 'Discovery only'}</span></div>
        </div>
        <div className="pool-row-actions">
          <button type="button" className="tool-secondary-button pool-review-button" onClick={e => open(pool, e.currentTarget)}>View pool <ArrowUpRight size={16}/></button>
          <button type="button" className="tool-secondary-button ui-choice" aria-label={`Compare ${pool.name} on ${poolNetworks[pool.chainId].name}`} aria-pressed={pinned} disabled={pins.length >= 2 && !pinned} onClick={() => togglePin(pool)}>{pinned && <Check size={14} aria-hidden="true"/>}{pinned ? 'Pinned' : 'Compare'}</button>
        </div>
      </article>;
    })}</div>
    {chain!==0&&query.trim().length>=2&&<div className="pool-search-more">
      <button type="button" className="tool-secondary-button" disabled={searching} onClick={()=>setSearchRequested({chain,query:query.trim()})}>{searching?'Searching…':'Search more pools on '+poolNetworks[chain].name}</button>
      {providerSearch?.error&&<p role="alert" className="tool-alert error">{providerSearch.error}</p>}
    </div>}
    {!list.length&&!loading&&!searching&&<div className="tool-panel pool-empty"><Search size={25}/><h3>No matching pools</h3><p>Try another token, network or protocol.</p><button type="button" className="pool-text-button" onClick={clear}>Clear filters</button></div>}
    {loading&&<Skeleton label="Loading more pools"/>}
    <div className="pool-paging"><button className="tool-secondary-button" disabled={page===1||loading} onClick={()=>{setPage(p=>p-1);setRevision(0)}}>Previous</button><span>Market page {page}</span><button className="tool-secondary-button" disabled={page===10||loading} onClick={()=>{setPage(p=>p+1);setRevision(0)}}>Next <ArrowRight size={15}/></button></div>
    <details className="pool-protocols tool-panel"><summary>Supported protocols</summary><div className="pool-intro-protocols">{(Object.keys(poolProtocols) as PoolProtocol[]).map(p=><span key={p}><ProtocolMark protocol={p}/>{poolProtocols[p].name}</span>)}</div></details>
    <p className="pool-market-note"><Info size={16}/> Gross fee/TVL is an annualized estimate from indexed 24h volume and displayed swap fee, not LP APR. Protocol shares, reward emissions, range, losses and taxes are not included. Indexed figures can lag the chain.</p>
    <dialog ref={dialog} className="review-dialog pool-detail-dialog" aria-labelledby="pool-detail-title" onCancel={event=>{event.preventDefault();closeDetail()}} onClose={()=>{detailRequest.current++;setDetail(null);detailTrigger.current?.focus()}}>
      {detail&&<><div className="review-dialog-head"><div><span>POOL OVERVIEW</span><h2 id="pool-detail-title">{detail.pool.name}</h2></div><button type="button" onClick={closeDetail} aria-label="Close pool details"><X size={22}/></button></div><div className="pool-detail-identity"><PoolIdentityBlock pool={detail.pool}/><div className="pool-row-protocol"><ProtocolMark protocol={detail.pool.protocol}/>{detail.pool.dexName}</div></div><PoolMetrics pool={detail.pool}/><div className="pool-detail-chart"><ChartNoAxesCombined size={18}/><PoolChart points={detail.chart}/></div>{detail.marketError&&<p className="pool-empty-note">{detail.marketError}</p>}<dl className="review-list"><div><dt>Pool contract</dt><dd><a href={poolNetworks[detail.pool.chainId].explorer+'address/'+detail.pool.address} target="_blank" rel="noopener noreferrer">{detail.pool.address.slice(0,10)}…{detail.pool.address.slice(-8)} <ExternalLink size={12}/></a></dd></div><div><dt>Execution</dt><dd>{detail.verified?'Verified on-chain':detail.checking?'Verifying contracts…':'Not enabled'}</dd></div>{detail.verified&&<><div><dt>Protocol</dt><dd>{poolProtocols[detail.verified.protocol].name}</dd></div><div><dt>On-chain fee</dt><dd>{pct(detail.verified.fee)}</dd></div><div><dt>Position type</dt><dd>{detail.verified.kind==='cl'?'NFT position':'LP shares'}</dd></div></>}</dl>{detail.error&&<p className="tool-alert" role="status">{detail.error}</p>}<div className="pool-view-share"><ShareToolView path={`/liquidity?tab=add&network=${detail.pool.chainId}&pool=${detail.pool.address}`} label="Copy pool link"/></div><div className="review-dialog-actions">{detail.verified?<button className="tool-primary" onClick={()=>{const pool=detail.pool;closeDetail();onManage(pool)}}>Manage liquidity <ArrowRight size={17}/></button>:detail.checking?<button className="tool-primary" disabled aria-busy="true">Verifying pool…</button>:<a className="tool-secondary-button" href={poolNetworks[detail.pool.chainId].explorer+'address/'+detail.pool.address} target="_blank" rel="noopener noreferrer">View on explorer <ExternalLink size={15}/></a>}</div></>}
    </dialog>
  </div>
}
