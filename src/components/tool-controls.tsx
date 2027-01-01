'use client';

import Link from 'next/link';
import { Copy, HelpCircle } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { poolNetworks, isPoolChain } from '@/lib/pool-registry';

export function CopyToolValue({ value, label }: { value: string; label: string }) {
  const [status, setStatus] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setStatus('Copied');
    } catch {
      setStatus('Copy unavailable. Select the text to copy it.');
    }
  }
  return <span className="tool-copy">
    <button type="button" className="tool-secondary-button" aria-label={label} onClick={() => void copy()}><Copy size={14} aria-hidden="true"/>{status === 'Copied' ? 'Copied' : label}</button>
    <span role="status" className={status === 'Copied' ? 'sr-only' : undefined}>{status}</span>
  </span>;
}

export function ShareToolView({ path, label }: { path: string; label: string }) {
  return <CopyToolValue key={path} value={typeof window === 'undefined' ? path : new URL(path, window.location.origin).href} label={label}/>;
}

export function TokenDetails({ address, chainId, symbol }: { address: string; chainId: number; symbol: string }) {
  return <details className="tool-token-details">
    <summary>{symbol} details</summary>
    <span>{isPoolChain(chainId) ? poolNetworks[chainId].name : `Chain ${chainId}`}</span>
    <code>{address}</code>
    <CopyToolValue value={address} label="Copy contract address"/>
  </details>;
}

export function ToolHelp({ href, children }: { href: string; children: ReactNode }) {
  return <Link className="tool-help" href={href}><HelpCircle size={15} aria-hidden="true"/>{children}</Link>;
}

export function ToolAction({ children, hint }: { children: ReactNode; hint?: string }) {
  return <div className="tool-action-bar">
    {hint && <p className="tool-action-hint">{hint}</p>}
    {children}
  </div>;
}
