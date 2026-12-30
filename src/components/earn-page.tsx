'use client';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { ToolShell } from './tool-shell';
import { useEvmWallet } from '@/hooks/use-evm-wallet';
import { useChainCatalog } from '@/hooks/use-chain-catalog';
import { ChainSelector } from './chain-selector';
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
    lpTokens: {
        address: string;
    }[];
};
export function EarnPage() {
    const wallet = useEvmWallet();
    const catalog = useChainCatalog();
    const [chain, setChain] = useState(1);
    const [protocol, setProtocol] = useState('');
    const [query, setQuery] = useState('');
    const [vaults, setVaults] = useState<Vault[]>([]);
    const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
    const [error, setError] = useState('');
    const [refresh, setRefresh] = useState(0);
    const [selected, setSelected] = useState<Vault | null>(null);
    useEffect(() => { const controller = new AbortController(); const frame = requestAnimationFrame(() => { setStatus('loading'); setVaults([]); setSelected(null); fetch(`/api/earn?chainId=${chain}`, { signal: controller.signal }).then(async (response) => { const body = await response.json().catch(() => { throw Error("Provider data is unavailable. Please try again later."); }); if (!response.ok)
        throw Error(body.message ?? 'Earn data is unavailable.'); if (!Array.isArray(body.data))
        throw Error('Vault data is unavailable.'); if (!controller.signal.aborted) {
        setVaults(body.data);
        setStatus('ready');
    } }).catch(reason => { if (!controller.signal.aborted) {
        setError(reason instanceof Error ? reason.message : 'Earn data is unavailable.');
        setStatus('error');
    } }); }); return () => { cancelAnimationFrame(frame); controller.abort(); }; }, [chain, refresh]);
    const visible = vaults.filter(v => (!protocol || v.protocol === protocol) && `${v.name} ${v.address}`.toLowerCase().includes(query.toLowerCase()));
    const verified = selected && isVerifiedDeposit(selected.chainId, selected.address) && selected.isTransactional && !selected.flagged && selected.lpTokens.some(token => token.address.toLowerCase() === firstVault.address.toLowerCase());
    return <ToolShell active="earn" title="Earn" subtitle="Discover real vault data. Review the protocol, asset and withdrawal terms before depositing." account={wallet.account} onConnect={wallet.connect} wide>
 <section className="tool-panel earn-intro"><h2>Start with one verified integration</h2><p>Deposit support begins with Ethereum sUSDS, the Sky savings vault documented by Spark. Other vaults are discovery-only until their contracts and execution paths are verified. Yield changes and is not guaranteed.</p><a href={firstVault.source} target="_blank" rel="noopener noreferrer">Read the official vault documentation ↗</a></section>
 <div className="earn-controls"><ChainSelector value={chain} chains={catalog.chains.filter(c => c.id === firstVault.chainId && c.chainType === 'EVM').map(c => ({ id: c.id, name: c.name }))} onChange={id => { setChain(id); setProtocol(''); }}/><input type="search" aria-label="Search vaults" placeholder="Search vault name or address" value={query} onChange={e => setQuery(e.target.value)}/><select aria-label="Vault protocol" value={protocol} onChange={e => setProtocol(e.target.value)}><option value="">All protocols</option>{[...new Set(vaults.map(v => v.protocol))].map(name => <option key={name}>{name}</option>)}</select></div>
 {status === 'loading' && <Skeleton label="Loading live vault data"/>}{status === 'error' && <section className="tool-panel" role="status"><h2>Earn data is unavailable</h2><p>{error}</p><button className="tool-secondary-button" onClick={() => setRefresh(value => value + 1)}>Try again</button></section>}{status === 'ready' && !visible.length && <p className="pool-status">No indexed vaults match these filters.</p>}
 <div className="vault-grid">{visible.map(v => <article className="tool-panel vault-card" data-selected={selected?.address === v.address && selected?.chainId === v.chainId} key={`${v.chainId}:${v.address}`}><span>{v.protocol} · chain {v.chainId}</span><h2>{v.name}</h2><code>{v.address}</code><dl><div><dt>Reported APY</dt><dd>{v.apyPercent == null ? 'Unavailable' : `${v.apyPercent.toFixed(2)}%`}</dd></div><div><dt>Vault TVL</dt><dd>{v.tvlUsd == null ? 'Unavailable' : new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact' }).format(v.tvlUsd)}</dd></div></dl><p>{v.updatedAt ? `Source updated ${new Date(v.updatedAt).toLocaleString()}` : 'Update time unavailable'}</p>{v.flagged && <p className="tool-alert error">Provider flagged this vault. Deposits are unavailable.</p>}<button className="tool-secondary-button ui-choice" aria-pressed={selected?.address === v.address && selected?.chainId === v.chainId} onClick={() => setSelected(v)}>{selected?.address === v.address && selected?.chainId === v.chainId ? 'Selected vault' : 'Review vault'}</button></article>)}</div>
 {selected && <section className="tool-panel vault-review"><h2>{selected.name}</h2><p>Contract {selected.address} · chain {selected.chainId}</p>{verified ? <><p>Composer can quote funding from another supported chain. Review the returned route, fees, minimum vault tokens, spender and exact approval in the interface below. Your connected address is the recipient.</p>{wallet.account ? <FundedDestination key={`${selected.chainId}:${selected.address}:${wallet.account}`} chainId={selected.chainId} address={firstVault.address} recipient={wallet.account}/> : <button className="tool-primary" onClick={() => wallet.connect()}>Connect wallet to request a deposit route</button>}</> : <p>Deposits are not enabled for this vault. Contract verification and an executable provider route are required.</p>}</section>}
 </ToolShell>;
}
