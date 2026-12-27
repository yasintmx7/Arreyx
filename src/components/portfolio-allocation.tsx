'use client';
import { useState } from 'react';
type AllocationAsset = {
    key: string;
    symbol: string;
    networkName: string;
    usd: number | null;
};
export function PortfolioAllocation({ assets, hidden }: {
    assets: AllocationAsset[];
    hidden: boolean;
}) {
    const [mode, setMode] = useState<'chain' | 'token'>('chain');
    const grouped = new Map<string, number>();
    for (const asset of assets) {
        if (asset.usd != null && Number.isFinite(asset.usd) && asset.usd > 0) {
            const key = mode === 'chain' ? asset.networkName : `${asset.symbol} · ${asset.networkName} · ${asset.key.split(':').at(-1)}`;
            grouped.set(key, (grouped.get(key) ?? 0) + asset.usd);
        }
    }
    const sorted = [...grouped.entries()].sort((a, b) => b[1] - a[1]);
    const entries = sorted.slice(0, 6);
    if (sorted.length > 6)
        entries.push(['Other priced assets', sorted.slice(6).reduce((sum, item) => sum + item[1], 0)]);
    const total = entries.reduce((sum, item) => sum + item[1], 0);
    return <section className="tool-panel allocation-panel" aria-label="Priced asset allocation"><div className="allocation-heading"><div><h2>Where your value sits</h2><p>Priced balances only. Unpriced assets are excluded.</p></div><div className="order-mode" role="group" aria-label="Allocation grouping"><button aria-pressed={mode === 'chain'} className={mode === 'chain' ? 'active' : ''} onClick={() => setMode('chain')}>By chain</button><button aria-pressed={mode === 'token'} className={mode === 'token' ? 'active' : ''} onClick={() => setMode('token')}>By token</button></div></div>{!total ? <p className="pool-status">No priced balances available for allocation.</p> : hidden ? <div className="allocation-hidden">Allocation hidden</div> : <div className="allocation-content"><svg viewBox="0 0 120 120" role="img" aria-label={`Allocation across ${entries.length} groups`}><circle cx="60" cy="60" r="43" fill="none" stroke="var(--raised)" strokeWidth="12"/>{entries.map(([key, value], index) => { const length = value / total * 270.177; const position = entries.slice(0, index).reduce((sum, item) => sum + item[1] / total * 270.177, 0); return <circle key={key} cx="60" cy="60" r="43" fill="none" stroke={index % 2 ? 'var(--positive)' : 'var(--accent)'} strokeOpacity={1 - Math.floor(index / 2) * .2} strokeWidth="12" strokeDasharray={`${length} ${270.177 - length}`} strokeDashoffset={-position} transform="rotate(-90 60 60)"/>; })}<text x="60" y="58" textAnchor="middle">{mode === 'chain' ? 'CHAINS' : 'ASSETS'}</text><text className="allocation-count" x="60" y="74" textAnchor="middle">{sorted.length}</text></svg><ul>{entries.map(([key, value], index) => <li key={key}><i style={{ background: index % 2 ? 'var(--positive)' : 'var(--accent)', opacity: 1 - Math.floor(index / 2) * .2 }}/><span>{key}</span><strong>{(value / total * 100).toFixed(1)}%</strong></li>)}</ul></div>}</section>;
}
