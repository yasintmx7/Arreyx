'use client';
import { useRef, useState } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import { getAddress, isAddress, zeroAddress } from 'viem';
import type { CatalogToken } from '@/lib/lifi-catalog';
import { TokenIcon } from './token-icon';

type Props = { chainId: number; label: string; address: string; symbol: string; tokens: CatalogToken[]; loading: boolean; unavailable: boolean; disabled: boolean; other: string; onChange: (address: string) => void };
export function LiquidityTokenSelector({ chainId, label, address, symbol, tokens, loading, unavailable, disabled, other, onChange }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [query, setQuery] = useState('');
  const normalized = query.trim().toLowerCase();
  const matches = tokens.filter(token => token.address.toLowerCase() !== other.toLowerCase() && (!normalized || `${token.symbol} ${token.name} ${token.address}`.toLowerCase().includes(normalized))).slice(0, 40);
  const custom = isAddress(query.trim()) && query.trim().toLowerCase() !== zeroAddress && query.trim().toLowerCase() !== other.toLowerCase() && !matches.some(token => token.address.toLowerCase() === normalized);
  function choose(value: string) { onChange(getAddress(value)); dialog.current?.close(); }
  return <>
    <button ref={trigger} className="liquidity-token-trigger tool-secondary-button" type="button" aria-label={`Select ${label}`} aria-haspopup="dialog" disabled={disabled} onClick={() => { setQuery(''); dialog.current?.showModal(); }}><TokenIcon chainId={chainId} address={address} name={symbol} size={28}/><span>{symbol}</span><ChevronDown size={15}/></button>
    <dialog ref={dialog} className="chain-dialog liquidity-token-dialog" aria-label={`Select ${label}`} onClose={() => trigger.current?.focus()} onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div><h2>Select {label}</h2><button className="tool-secondary-button ui-icon" type="button" aria-label="Close token selector" onClick={() => dialog.current?.close()}><X size={18}/></button></div>
      <label className="liquidity-token-search"><Search size={17}/><input type="search" aria-label="Search tokens" placeholder="Search symbol or contract address" value={query} onChange={event => setQuery(event.target.value)} autoFocus/></label>
      <p className="tool-section-copy">ERC-20 tokens only. Use WETH instead of native ETH.</p>
      {loading && <p role="status" className="pool-status">Loading token catalog…</p>}
      {unavailable && <p role="status" className="tool-alert">Token catalog unavailable. You can enter a verified ERC-20 contract address.</p>}
      <ul>{matches.map(token => <li key={token.address.toLowerCase()}><button type="button" aria-pressed={token.address.toLowerCase() === address.toLowerCase()} onClick={() => choose(token.address)}><TokenIcon chainId={chainId} address={token.address} name={token.symbol} size={30}/><span className="liquidity-token-name"><strong>{token.symbol}</strong><small>{token.name}</small></span><small>{token.address.slice(0,6)}…{token.address.slice(-4)}</small></button></li>)}</ul>
      {custom && <button type="button" className="tool-secondary-button custom-token" onClick={() => choose(query.trim())}>Use contract {query.trim().slice(0,6)}…{query.trim().slice(-4)}</button>}
      {!loading && !matches.length && !custom && <p className="pool-status">No matching tokens. Enter an ERC-20 contract address to use a custom token.</p>}
    </dialog>
  </>;
}
