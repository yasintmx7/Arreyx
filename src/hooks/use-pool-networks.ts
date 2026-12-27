'use client';
import { useEffect, useState } from 'react';
import { getCatalogChains } from '@/lib/lifi-catalog';
export type PoolNetwork = {
    id: number;
    name: string;
    gecko: string;
};
type GeckoNetwork = {
    id: string;
    attributes: {
        name: string;
        coingecko_asset_platform_id?: string;
    };
};
let pending: Promise<PoolNetwork[]> | null = null;
let cached: PoolNetwork[] | null = null;
const aliases: Record<number, string> = { 1: 'eth', 56: 'bsc', 137: 'polygon_pos', 43114: 'avax', 100: 'xdai', 10: 'optimism', 324: 'zksync', 4663: 'robinhood' };
const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/mainnet$/, '');
async function load() { if (cached)
    return cached; if (pending)
    return pending; pending = (async () => { const chains = await getCatalogChains(); const networks: GeckoNetwork[] = []; for (let page = 1; page <= 5; page++) {
    const response = await fetch(`https://api.geckoterminal.com/api/v2/networks?page=${page}`, { signal: AbortSignal.timeout(12000) });
    if (!response.ok)
        throw Error(`Pool network catalog returned ${response.status}.`);
    const body = await response.json();
    if (!Array.isArray(body.data))
        throw Error('Pool network catalog is unavailable.');
    networks.push(...body.data);
    if (!body.links?.next)
        break;
} cached = chains.filter(c => c.mainnet !== false).flatMap(chain => { const match = networks.find(item => item.id === aliases[chain.id] || normalize(item.attributes.name) === normalize(chain.name)); return match ? [{ id: chain.id, name: chain.name, gecko: match.id }] : []; }); return cached; })().finally(() => pending = null); return pending; }
export function usePoolNetworks() { const [networks, setNetworks] = useState<PoolNetwork[]>([]); const [error, setError] = useState<string | null>(null); useEffect(() => { let active = true; load().then(value => { if (active)
    setNetworks(value); }).catch(reason => { if (active)
    setError(reason instanceof Error ? reason.message : 'Pool networks unavailable.'); }); return () => { active = false; }; }, []); return { networks, error }; }
