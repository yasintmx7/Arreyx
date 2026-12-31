'use client';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import { getCatalogChains, getCatalogTokens, tokenIdentity, type CatalogChain, type CatalogToken } from '@/lib/lifi-catalog';
const networkLogos: Record<number, string> = { 1: '/home/networks/ethereum.svg', 8453: '/home/networks/base.svg', 42161: '/home/networks/arbitrum.svg', 10: '/home/networks/optimism.svg', 137: '/home/networks/polygon.svg', 56: '/home/networks/bsc.svg', 43114: '/home/networks/avalanche.svg', 1151111081099710: '/home/networks/solana.svg' };


// Bundled verified stablecoin assets preserve identity even during catalog/RPC outages.
const stablecoinLogos: Record<string, string> = {
  '1:0xdc035d45d973e3ec169d2276ddab16f1e407384f': '/home/tokens/usds.webp',
  '1:0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48': '/home/tokens/usdc.png',
  '1:0xdac17f958d2ee523a2206206994597c13d831ec7': '/home/tokens/usdt.png',
  '8453:0x833589fcd6edb6e08f4c7c32d4f71b54bda02913': '/home/tokens/usdc.png',
  '42161:0xaf88d065e77c8cc2239327c5edb3a432268e5831': '/home/tokens/usdc.png',
  '10:0x0b2c639c533813f4aa9d7837caf62653d097ff85': '/home/tokens/usdc.png',
  '137:0x3c499c542cef5e3811e1192ce70d8cc03d5c3359': '/home/tokens/usdc.png',
};

function safeLogo(value?: string | null) {
  if (value && (Object.values(networkLogos).includes(value) || Object.values(stablecoinLogos).includes(value))) return value;
  try { const url = new URL(value ?? ''); return url.protocol === 'https:' ? url.href : undefined; } catch { return undefined; }
}
function Badge({ name, src, backup, size }: { name: string; src?: string | null; backup?: string | null; size: number }) {
  const [failed, setFailed] = useState<string[]>([]), [loaded, setLoaded] = useState<string[]>([]);
  const url = [safeLogo(src), safeLogo(backup)].find(candidate => candidate && !failed.includes(candidate));
  return <span className="logo-badge" style={{ width: size, height: size, fontSize: Math.max(8, size * .34) }}>
    {(!url || !loaded.includes(url)) && <span className="logo-badge-placeholder" role="img" aria-label={name}>{name.trim().slice(0, 2).toUpperCase() || '?'}</span>}{url && <Image unoptimized referrerPolicy="no-referrer" src={url} alt={loaded.includes(url)?name:''} width={size} height={size} loading="lazy" style={{opacity:loaded.includes(url)?1:0}} onLoad={() => setLoaded(previous=>previous.includes(url)?previous:[...previous,url])} onError={() => setFailed(previous => [...previous, url])} />}
  </span>;
}
export function NetworkIcon({ id, name, size = 28 }: { id: number; name?: string; size?: number }) {
  const [chain, setChain] = useState<CatalogChain>();
  useEffect(() => { let active = true; getCatalogChains().then(rows => { if (active) setChain(rows.find(c => c.id === id)); }).catch(() => {}); return () => { active = false; }; }, [id]);
  return <Badge name={name || (chain?.id === id ? chain.name : String(id))} src={networkLogos[id] ?? (chain?.id === id ? chain.logoURI : undefined)} size={size}/>;
}
export function TokenIcon({ chainId, address, name, native = false, fallback, size = 36 }: { chainId: number; address?: string | null; name: string; native?: boolean; fallback?: string | null; size?: number }) {
  const identity = `${chainId}:${native ? 'native' : address ? tokenIdentity(chainId, address) : ''}`;
  const [resolved, setResolved] = useState<{ identity: string; token?: CatalogToken; chain?: CatalogChain }>();
  useEffect(() => {
    let active = true;
    getCatalogChains().then(async chains => {
      const chain = chains.find(c => c.id === chainId);
      const token = native ? chain?.nativeToken : address ? await getCatalogTokens(chainId).then(tokens => tokens.find(t => tokenIdentity(t.chainId, t.address) === tokenIdentity(chainId, address))).catch(() => undefined) : undefined;
      if (active) setResolved({ identity, token, chain });
    }).catch(() => {});
    return () => { active = false; };
  }, [chainId, address, native, identity]);
  const token = resolved?.identity === identity ? resolved.token : undefined;
  const badge = Math.round(size * .43);
  const local = !native && address ? stablecoinLogos[tokenIdentity(chainId,address)] : undefined;
  return <span className="token-icon" style={{ width: size, height: size }}>
    <Badge name={name} src={local ?? token?.logoURI} backup={local ? token?.logoURI ?? fallback : fallback} size={size}/>
    <span className="token-network-badge"><NetworkIcon id={chainId} size={badge}/></span>
  </span>;
}
