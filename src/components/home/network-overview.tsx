'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowUpRight, Globe2, Pause, Play, RefreshCw, Search, X } from 'lucide-react';
import { getCatalogChains, type CatalogChain } from '@/lib/lifi-catalog';
import { featuredNetworks } from './network-art';
import { NetworkIcon } from '../token-icon';

type CatalogState = { status: 'loading' | 'ready' | 'error'; networks: CatalogChain[] };
export function eligibleHomeNetworks(chains: CatalogChain[]) {
  const unique = new Map<number, CatalogChain>();
  for (const chain of chains) if (chain.mainnet !== false && (chain.chainType === 'EVM' || chain.chainType === 'SVM') && Number.isSafeInteger(chain.id) && chain.id > 0 && chain.name && chain.nativeToken?.symbol) unique.set(chain.id, chain);
  return [...unique.values()];
}
export function catalogPrice(value: string | undefined) {
  if (typeof value !== 'string' || !/^\d+(?:\.\d+)?$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? new Intl.NumberFormat('en-US', { style:'currency', currency:'USD', minimumFractionDigits: 2, maximumFractionDigits: parsed >= 1 ? 2 : Math.min(12, Math.max(2, 2 - Math.floor(Math.log10(parsed)))) }).format(parsed) : null;
}
const nativeMarketIds = [1, 56, 137, 43114, 1151111081099710];

export function HomeNetworkOverview({ children }: { children: ReactNode }) {
  const [state, setState] = useState<CatalogState>({ status: 'loading', networks: [] });
  const [revision, setRevision] = useState(0);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(24);
  const [paused, setPaused] = useState(false);
  const rail = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const browse = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    let active = true;
    getCatalogChains().then(chains => { if (active) setState({ status: 'ready', networks: eligibleHomeNetworks(chains) }); }).catch(() => { if (active) setState({ status: 'error', networks: [] }); });
    return () => { active = false; };
  }, [revision]);
  const {status, networks} = state;
  const visibleFeatured = status === 'ready' ? featuredNetworks.filter(item => networks.some(chain => chain.id === item.id)) : featuredNetworks;
  const shouldLoop = visibleFeatured.length >= 6;
  useEffect(() => {
    const element = rail.current;
    if (!element) return;
    let onScreen = true;
    const update = () => { element.dataset.visible = String(onScreen && !document.hidden); };
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; update(); }, { rootMargin:'60px' });
    observer?.observe(element);
    document.addEventListener('visibilitychange', update);
    update();
    return () => { observer?.disconnect(); document.removeEventListener('visibilitychange', update); };
  }, [shouldLoop, visibleFeatured.length]);
  const markets = nativeMarketIds.flatMap(id => {
    const chain = networks.find(item => item.id === id);
    return chain ? [chain] : [];
  });
  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    return networks.filter(c => `${c.name} ${c.key} ${c.id} ${c.nativeToken?.symbol}`.toLowerCase().includes(search)).sort((a, b) => a.name.localeCompare(b.name));
  }, [networks, query]);
  function retry() { setState({ status:'loading', networks:[] }); setRevision(value => value + 1); }
  function open() { setQuery(''); setLimit(24); dialog.current?.showModal(); }
  const marketRows = status === 'ready' ? markets : [];
  return <>
    <section className="home-network-section" id="networks" aria-labelledby="home-networks-title">
      <div className="home-container home-network-wrap">
        <div className="home-network-card">
          <div className="home-network-heading">
            <div><h2 id="home-networks-title">Explore the network ecosystem</h2><p aria-live="polite">{status === 'ready' ? `${networks.length} mainnet networks in the trading catalog` : status === 'loading' ? 'Checking current network coverage…' : 'Network examples · live catalog unavailable'}</p></div>
            <div className="home-network-actions">
              {shouldLoop && <button className="home-network-motion" type="button" onClick={() => setPaused(value => !value)} aria-pressed={paused} aria-label={paused ? 'Resume network animation' : 'Pause network animation'} title={paused ? 'Resume animation' : 'Pause animation'}>{paused ? <Play size={17}/> : <Pause size={17}/>}</button>}
              <button className="home-secondary home-network-button" ref={browse} type="button" aria-haspopup="dialog" onClick={open}> <Globe2 size={17}/> View networks <ArrowUpRight size={16}/></button>
            </div>
          </div>
          {visibleFeatured.length > 0 && <div className="home-network-rail" ref={rail} data-loop={shouldLoop} data-paused={paused} data-visible="false" aria-label={status === 'ready' ? 'Featured supported networks' : 'Featured network examples'}>
            <div className="home-network-track">
              {[false, ...(shouldLoop ? [true] : [])].map(duplicate => <ul className="home-network-group" key={String(duplicate)} aria-hidden={duplicate || undefined}>
                {visibleFeatured.map(network => <li className="home-network-logo" key={network.id}><Image src={network.logo} alt="" width={38} height={38} unoptimized/><span>{network.name}</span></li>)}
              </ul>)}
            </div>
          </div>}
          {status === 'ready' && !networks.length && <p className="home-data-message">No eligible networks were returned by the catalog.</p>}
        </div>
      </div>
    </section>
    {children}
    <section className="home-market-section home-container" id="markets" aria-labelledby="home-market-title">
      <div className="home-market-layout">
        <div className="home-market-intro"><div className="home-section-eyebrow">Markets</div><h2 id="home-market-title">Follow native assets.</h2><p>Indicative USD prices from the same network catalog used by the exchange. Actual execution depends on the route you review.</p><Link className="home-text-link" href="/swap">Open trading app <ArrowUpRight size={17}/></Link></div>
        <div className="home-market-data" aria-live="polite" aria-busy={status === 'loading'}>
          <div className="home-price-heading"><span>Asset / network</span><span>USD price</span></div>
          {status === 'loading' && <div className="home-market-loading"><span className="home-market-spinner" aria-hidden="true"/>Loading market data…</div>}
          {status === 'error' && <div className="home-market-empty"><strong>Market data unavailable</strong><p>Live prices could not be loaded. No price estimates are displayed.</p><button className="home-secondary" type="button" onClick={retry}><RefreshCw size={15}/> Retry</button></div>}
          {status === 'ready' && marketRows.length === 0 && <div className="home-market-empty">No featured native assets are in the current catalog.</div>}
          {marketRows.map(chain => <div className="home-price-row" key={chain.id}><div className="home-price-asset"><NetworkIcon id={chain.id} name={chain.nativeToken.symbol} size={37}/><div><strong>{chain.nativeToken.symbol}</strong><span>{chain.name}</span></div></div><strong className="home-price-value">{catalogPrice(chain.nativeToken.priceUSD) ?? 'Unavailable'}</strong></div>)}
          <div className="home-price-source"><span>Source: LI.FI network catalog</span><span>Not a trade quote</span></div>
        </div>
      </div>
    </section>
    <dialog ref={dialog} className="chain-dialog home-network-dialog" aria-labelledby="network-directory-title" onClose={() => browse.current?.focus()} onClick={event => { if(event.target === event.currentTarget) dialog.current?.close(); }}>
      <div className="home-dialog-heading"><div><h2 id="network-directory-title">Supported networks</h2><p>{status === 'ready' ? `${networks.length} mainnet networks` : 'LI.FI trading catalog'}</p></div><button className="tool-secondary-button ui-icon" aria-label="Close networks" type="button" onClick={() => dialog.current?.close()}><X size={19}/></button></div>
      <label className="home-network-search"><Search size={18}/><input type="search" aria-label="Search networks" placeholder="Search by name, chain ID or gas token" value={query} onChange={event => { setQuery(event.target.value); setLimit(24); }} autoFocus/></label>
      {status === 'loading' && <p className="home-data-message" role="status">Loading the current catalog…</p>}
      {status === 'error' && <div className="home-market-empty"><p>The network catalog is unavailable. Check the exchange for supported routes.</p><button className="home-secondary" type="button" onClick={retry}><RefreshCw size={15}/> Retry</button></div>}
      {status === 'ready' && !filtered.length && <p className="home-data-message">No matching networks.</p>}
      <ul className="home-network-list">
        {filtered.slice(0,limit).map(chain => <li key={chain.id}><NetworkIcon id={chain.id} name={chain.name} size={36}/><div><strong>{chain.name}</strong><span>{chain.chainType === 'SVM' ? 'Solana VM' : 'EVM'} · Chain {chain.id}</span></div><span className="home-network-gas">{chain.nativeToken.symbol}<small>Gas token</small></span></li>)}
      </ul>
      {limit < filtered.length && <button className="home-secondary home-network-more" type="button" onClick={() => setLimit(value => value + 24)}>Show more networks</button>}
      <p className="home-data-message">Network listing does not guarantee support for every token or route.</p>
      <Link href="/swap" className="home-primary home-network-more" onClick={() => dialog.current?.close()}>Open swap <ArrowUpRight size={17}/></Link>
    </dialog>
  </>;
}
