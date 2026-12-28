'use client';
import { useEffect, useState } from 'react';
import { getCatalogChains, getCatalogTokens, tokenIdentity, type CatalogChain, type CatalogToken } from '@/lib/lifi-catalog';

function safeLogo(value?: string | null) {
  try { const url = new URL(value ?? ''); return url.protocol === 'https:' ? url.href : undefined; } catch { return undefined; }
}
function Badge({ name, src, backup, size }: { name: string; src?: string | null; backup?: string | null; size: number }) {
  const [failed, setFailed] = useState<string[]>([]);
  const url = [safeLogo(src), safeLogo(backup)].find(candidate => candidate && !failed.includes(candidate));
  return <span className="logo-badge" style={{ width: size, height: size, fontSize: Math.max(8, size * .34) }}>
    {url ? <img src={url} alt={name} width={size} height={size} loading="lazy" onError={() => setFailed(previous => [...previous, url])} /> : <span role="img" aria-label={name}>{name.trim().slice(0, 2).toUpperCase() || '?'}</span>}
  </span>;
}
export function NetworkIcon({ id, name, size = 28 }: { id: number; name?: string; size?: number }) {
  const [chain, setChain] = useState<CatalogChain>();
  useEffect(() => { let active = true; getCatalogChains().then(rows => { if (active) setChain(rows.find(c => c.id === id)); }).catch(() => {}); return () => { active = false; }; }, [id]);
  return <Badge name={name || (chain?.id === id ? chain.name : String(id))} src={chain?.id === id ? chain.logoURI : undefined} size={size}/>;
}
export function TokenIcon({ chainId, address, name, native = false, fallback, size = 36 }: { chainId: number; address?: string | null; name: string; native?: boolean; fallback?: string | null; size?: number }) {
  const identity = `${chainId}:${native ? 'native' : address?.toLowerCase() ?? ''}`;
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
  return <span className="token-icon" style={{ width: size, height: size }}>
    <Badge name={name} src={token?.logoURI} backup={fallback} size={size}/>
    <span className="token-network-badge"><NetworkIcon id={chainId} size={badge}/></span>
  </span>;
}
