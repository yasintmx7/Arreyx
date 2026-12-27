'use client';
import { useChainCatalog } from '@/hooks/use-chain-catalog';
import { ChainSelector } from './chain-selector';
export function ExchangeNetworks({ from, to, onChange }: {
    from: number;
    to: number;
    onChange: (from: number, to: number) => void;
}) { const { chains, error, retry } = useChainCatalog(); const available = chains.filter(c => c.mainnet !== false && (c.chainType === 'EVM' || c.chainType === 'SVM')); const source = available.find(c => c.id === from); return <section className="exchange-networks" aria-label="Route networks"><div><span>From network</span><ChainSelector value={from} chains={available} onChange={id => onChange(id, to)}/></div><span aria-hidden="true">→</span><div><span>To network</span><ChainSelector value={to} chains={available} onChange={id => onChange(from, id)}/></div><p>{error ? <><span role="alert">{error}</span> <button onClick={retry}>Retry catalog</button></> : source ? <>Gas on {source.name}: <strong>{source.nativeToken.symbol}</strong> · available routes depend on provider quotes</> : 'Loading LI.FI-supported networks…'}</p></section>; }
