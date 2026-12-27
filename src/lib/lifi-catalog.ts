export type CatalogToken = {
    address: string;
    chainId: number;
    symbol: string;
    name: string;
    decimals: number;
    priceUSD?: string;
    logoURI?: string;
    verificationStatus?: string;
    tags?: string[];
};
export type CatalogChain = {
    id: number;
    key: string;
    name: string;
    chainType?: string;
    mainnet?: boolean;
    diamondAddress?: string;
    logoURI?: string;
    nativeToken: CatalogToken;
    metamask?: {
        rpcUrls: string[];
        blockExplorerUrls?: string[];
        nativeCurrency: {
            name: string;
            symbol: string;
            decimals: number;
        };
    };
};
let cached: {
    chains: CatalogChain[];
    at: number;
} | null = null;
let pending: Promise<CatalogChain[]> | null = null;
export async function getCatalogChains(): Promise<CatalogChain[]> {
    if (cached && Date.now() - cached.at < 300000)
        return cached.chains;
    if (pending)
        return pending;
    pending = fetch('https://li.quest/v1/chains', { signal: AbortSignal.timeout(12000) }).then(async (response) => { if (!response.ok)
        throw new Error(`LI.FI chain catalog returned ${response.status}.`); const body = await response.json(); if (!Array.isArray(body.chains))
        throw new Error('LI.FI returned an invalid chain catalog.'); const chains = body.chains.filter((c: CatalogChain) => Number.isSafeInteger(c.id) && c.id > 0 && c.name && c.nativeToken && Number.isInteger(c.nativeToken.decimals)); cached = { chains, at: Date.now() }; return chains; }).finally(() => { pending = null; });
    return pending;
}
export async function getCatalogTokens(chainId: number, signal?: AbortSignal): Promise<CatalogToken[]> {
    const response = await fetch(`https://li.quest/v1/tokens?chains=${chainId}`, { signal: signal ?? AbortSignal.timeout(12000) });
    if (!response.ok)
        throw new Error(`LI.FI token catalog returned ${response.status}.`);
    const body = await response.json();
    if (!Array.isArray(body.tokens?.[chainId]))
        throw new Error('Token catalog unavailable for this network.');
    return body.tokens[chainId].filter((t: CatalogToken) => t.chainId === chainId && t.address && Number.isInteger(t.decimals));
}
