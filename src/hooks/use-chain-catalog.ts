'use client';
import { useEffect, useState } from 'react';
import { getCatalogChains, type CatalogChain } from '@/lib/lifi-catalog';
export function useChainCatalog() { const [chains, setChains] = useState<CatalogChain[]>([]); const [error, setError] = useState<string | null>(null); const [refresh, setRefresh] = useState(0); useEffect(() => { let active = true; getCatalogChains().then(value => { if (active) {
    setChains(value);
    setError(null);
} }).catch(reason => { if (active)
    setError(reason instanceof Error ? reason.message : 'Chain catalog unavailable.'); }); return () => { active = false; }; }, [refresh]); return { chains, error, retry: () => setRefresh(value => value + 1) }; }
