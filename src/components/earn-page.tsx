'use client';
import dynamic from 'next/dynamic';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, CircleAlert, ExternalLink, RefreshCw, Search } from 'lucide-react';
import { ToolShell } from './tool-shell';
import { useEvmWallet } from '@/hooks/use-evm-wallet';
import { NetworkIcon, TokenIcon } from './token-icon';
import { Skeleton } from './app-motion';
import { firstVault, isVerifiedDeposit } from '@/lib/verified-vaults';
const FundedDestination = dynamic(() => import('./funded-destination'), { ssr: false, loading: () => <Skeleton label="Loading deposit interface"/> });
type Vault = {
    address: string;
    chainId: number;
    name: string;
    protocol: string;
    apyPercent: number | null;
    tvlUsd: number | null;
    updatedAt?: string;
    isTransactional: boolean;
    flagged: boolean;
    lpTokens: { address: string }[];
};
function depositAvailable(vault: Vault) {
    return isVerifiedDeposit(vault.chainId, vault.address) && vault.isTransactional && !vault.flagged && Array.isArray(vault.lpTokens) && vault.lpTokens.some(token => token.address.toLowerCase() === firstVault.address.toLowerCase());
}
function reason(vault: Vault) {
    if (vault.flagged) return 'Provider flagged this vault. Deposits are blocked.';
    if (!depositAvailable(vault)) return 'Discovery only. No verified executable deposit path.';
    return 'Verified vault · Deposit route required';
}
function money(value: number | null) {
    return value == null || !Number.isFinite(value) ? 'Unavailable' : new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2 }).format(value);
}
export function EarnPage() {
    const wallet = useEvmWallet();
    const [protocol, setProtocol] = useState('');
    const [query, setQuery] = useState('');
    const [depositOnly, setDepositOnly] = useState(false);
    const [vaults, setVaults] = useState<Vault[]>([]);
    const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
    const [error, setError] = useState('');
    const [refresh, setRefresh] = useState(0);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const review = useRef<HTMLElement>(null);
    useEffect(() => {
      const controller = new AbortController();
      const frame = requestAnimationFrame(() => {
        setStatus('loading'); setVaults([]); setSelectedId(null);
        fetch('/api/earn?chainId=1', { signal: controller.signal }).then(async response => {
          const body = await response.json().catch(() => { throw Error("Provider data is unavailable. Please try again later."); });
          if (!response.ok) throw Error(response.status === 401 || response.status === 403 ? 'Earn provider authentication failed. Live vault data cannot be verified.' : body.message ?? 'Earn data is unavailable.');
          if (!Array.isArray(body.data)) throw Error('Vault data is unavailable.');
          if (!controller.signal.aborted) {
            setVaults(body.data.filter((vault: Vault) => vault.chainId === firstVault.chainId));
            setStatus('ready');
          }
        }).catch(reason => { if (!controller.signal.aborted) { setError(reason instanceof Error ? reason.message : 'Earn data is unavailable.'); setStatus('error'); } });
      });
      return () => { cancelAnimationFrame(frame); controller.abort(); };
    }, [refresh]);
    const verified = vaults.find(vault => isVerifiedDeposit(vault.chainId, vault.address));
    const verifiedReady = status === 'ready' && !!verified && depositAvailable(verified);
    const selected = selectedId ? vaults.find(v => v.address.toLowerCase() === selectedId) : undefined;
    const visible = useMemo(() => vaults.filter(v => (!protocol || v.protocol === protocol) && (!depositOnly || depositAvailable(v)) && `${v.name} ${v.protocol} ${v.address}`.toLowerCase().includes(query.trim().toLowerCase())).sort((a,b) => Number(depositAvailable(b)) - Number(depositAvailable(a)) || (b.tvlUsd ?? -1) - (a.tvlUsd ?? -1)), [vaults, protocol, query, depositOnly]);
    function openReview(vault: Vault) {
      setSelectedId(vault.address.toLowerCase());
      requestAnimationFrame(() => review.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' }));
    }
    return <ToolShell active="earn" title="Earn" subtitle="Explore vaults, compare reported rates and review deposit availability." account={wallet.account} onConnect={wallet.connect} wide hideContext>
      <section className="tool-panel earn-feature"><div className="earn-feature-heading"><TokenIcon chainId={firstVault.chainId} address={firstVault.address} name={firstVault.symbol} size={48}/><div><p>Integrated vault</p><h2>{firstVault.name}</h2><span><NetworkIcon id={1} name="Ethereum" size={16}/> Ethereum · Sky / Spark</span></div></div>
        <div className="earn-metrics"><div><span>Reported APY</span><strong>{verified?.apyPercent == null ? '—' : `${verified.apyPercent.toFixed(2)}%`}</strong></div><div><span>Vault TVL</span><strong>{money(verified?.tvlUsd ?? null)}</strong></div><div><span>Deposit status</span><strong className={verifiedReady?'earn-ready':'earn-blocked'}>{status==='loading'?'Checking…':verifiedReady?'Route required':'Unavailable'}</strong></div></div>
        <p>{status==='loading'?'Checking the provider’s current vault status…':verifiedReady?reason(verified!):verified?reason(verified):'Live vault eligibility is unavailable. Deposits remain disabled until the provider verifies this vault.'} Yield is variable, not guaranteed.</p>
        <div className="earn-feature-actions">{verifiedReady&&verified?<button className="tool-primary" onClick={()=>openReview(verified)}>Review deposit <ArrowUpRight size={16}/></button>:<button className="tool-primary" disabled>Deposits unavailable</button>}<a className="tool-secondary-button" href={firstVault.source} target="_blank" rel="noopener noreferrer">Vault documentation <ExternalLink size={15}/></a></div>
      </section>
      {status==='error'&&<section className="tool-alert error earn-provider-error" role="status"><div><CircleAlert size={18}/><div><strong>Live vault data unavailable</strong><p>{error}</p></div></div><button className="tool-secondary-button" onClick={()=>setRefresh(value=>value+1)}><RefreshCw size={15}/>Retry</button></section>}
      <section className="earn-market"><div className="earn-market-heading"><div><h2>Explore vaults</h2><p>{status==='ready'?`${vaults.length} indexed · ${vaults.filter(depositAvailable).length} eligible for deposit`:'Live vault directory'}</p></div><span className="order-network"><NetworkIcon id={1} name="Ethereum" size={22}/> Ethereum</span></div>
      <div className="earn-controls"><label className="earn-search"><Search size={18}/><input type="search" aria-label="Search vaults" placeholder="Search vault, protocol or address" value={query} onChange={e=>setQuery(e.target.value)}/></label><select aria-label="Vault protocol" value={protocol} onChange={e=>setProtocol(e.target.value)}><option value="">All protocols</option>{[...new Set(vaults.map(v=>v.protocol))].sort().map(name=><option key={name}>{name}</option>)}</select><button className="tool-secondary-button ui-choice" aria-pressed={depositOnly} onClick={()=>setDepositOnly(value=>!value)}>Deposit-ready</button></div>
      {status==='loading'&&<Skeleton label="Loading live vault data"/>}
      {status==='ready'&&!visible.length&&<div className="pool-status"><strong>{depositOnly?'No eligible deposit vaults':'No matching vaults'}</strong><p>{depositOnly?'Provider eligibility checks must pass before deposits are enabled.':'Try another name or protocol.'}</p><button className="tool-secondary-button" onClick={()=>{setQuery('');setProtocol('');setDepositOnly(false);}}>Clear filters</button></div>}
      {status==='ready'&&<div className="earn-vault-list" aria-label="Vaults">{visible.map(v=>{const ready=depositAvailable(v);return <article key={`${v.chainId}:${v.address}`} className="tool-panel earn-vault-row" data-selected={selected?.address===v.address}><div className="earn-vault-identity"><TokenIcon chainId={v.chainId} address={v.address} name={v.name} size={36}/><div><h3>{v.name}</h3><span>{v.protocol} · Ethereum</span></div></div><div className="earn-vault-metric"><span>APY</span><strong>{v.apyPercent==null?'—':`${v.apyPercent.toFixed(2)}%`}</strong></div><div className="earn-vault-metric"><span>TVL</span><strong>{money(v.tvlUsd)}</strong></div><div className={`earn-vault-status ${ready?'earn-ready':'earn-blocked'}`}>{v.flagged?'Flagged':ready?'Route required':'Discovery only'}</div><button className="tool-secondary-button ui-choice" aria-pressed={selected?.address===v.address} onClick={()=>openReview(v)}>Review</button></article>;})}</div>}
      </section>
      {selected&&<section className="tool-panel vault-review" ref={review}><div className="earn-vault-identity"><TokenIcon chainId={selected.chainId} address={selected.address} name={selected.name} size={42}/><div><h2>{selected.name}</h2><span>{selected.protocol} · Ethereum</span></div></div><dl className="review-list"><div><dt>Contract</dt><dd className="vault-contract">{selected.address}</dd></div><div><dt>Source updated</dt><dd>{selected.updatedAt?new Date(selected.updatedAt).toLocaleString():'Unavailable'}</dd></div></dl><p>{reason(selected)}</p>{depositAvailable(selected)?<><p>Review the live route, fees, minimum vault tokens and exact approval before signing.</p>{wallet.account?<FundedDestination key={`${selected.chainId}:${selected.address}:${wallet.account}`} chainId={selected.chainId} address={firstVault.address} recipient={wallet.account}/>:<button className="tool-primary" onClick={()=>wallet.connect()}>Connect wallet to review route</button>}{wallet.error&&<p className="tool-alert error" role="alert">{wallet.error}</p>}</>:<p className="tool-alert">Deposits are not enabled for this vault. Provider eligibility and contract verification are required.</p>}</section>}
    </ToolShell>;
}
