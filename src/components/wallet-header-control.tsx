'use client';
import dynamic from 'next/dynamic';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Wallet, ChevronDown } from 'lucide-react';
import { useWalletSession } from './wallet-session';
import type { WalletAccounts } from '@/lib/wallet-assets';
import styles from './wallet-drawer.module.css';

const WalletDrawer = dynamic(() => import('./wallet-drawer').then(module => module.WalletDrawer), { ssr: false });
export function WalletHeaderControl({ accounts, onConnect, onManage, preferred, connectedOnly = false }: { accounts?: WalletAccounts; onConnect?: () => unknown; onManage?: () => boolean; preferred?: 'evm' | 'solana'; connectedOnly?: boolean }) {
  const session = useWalletSession();
  const current = { evm: accounts?.evm ?? session.accounts.evm, solana: accounts?.solana ?? session.accounts.solana };
  const active = preferred === 'solana' ? current.solana ?? current.evm : current.evm ?? current.solana;
  if (connectedOnly && !active) return null;
  return <WalletHeaderButton key={`${current.evm ?? ''}:${current.solana ?? ''}`} current={current} active={active} onConnect={onConnect} onManage={onManage} />;
}
function WalletHeaderButton({ current, active, onConnect, onManage }: { current: WalletAccounts; active: string | null; onConnect?: () => unknown; onManage?: () => boolean }) {
  const session = useWalletSession();
  const router = useRouter();
  const [opened, setOpened] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState('');
  const button = useRef<HTMLButtonElement>(null);
  const visible = opened && Boolean(active);
  function close() { setOpened(false); requestAnimationFrame(() => button.current?.focus()); }
  async function handleClick() {
    if (active) { setError(''); setOpened(true); return; }
    if (connecting) return;
    setConnecting(true); setError('');
    try {
      const injected = (window as Window & { ethereum?: unknown }).ethereum;
      if (onConnect && (onManage || injected)) { const outcome = await onConnect(); if (outcome === false || outcome === null) throw Error('Wallet connection unavailable'); await session.refresh().catch(() => {}); }
      else if (injected) await session.connect();
      else router.push('/swap?connect=1');
    } catch { setError('Wallet connection was unavailable or cancelled. Try again.'); }
    finally { setConnecting(false); }
  }
  return <div className={styles.headerControl}>
    <button ref={button} type="button" className={`wallet-button ui-button ui-secondary ${styles.trigger}${active ? ' connected' : ''}`} data-arrey-wallet aria-label={active ? `Open wallet balances ${active.slice(0, 6)}…${active.slice(-4)}` : 'Connect wallet'} aria-haspopup={active ? 'dialog' : undefined} aria-expanded={active ? visible : undefined} disabled={connecting} aria-busy={connecting} onClick={() => void handleClick()}><Wallet size={16} /><span>{active ? `${active.slice(0, 6)}…${active.slice(-4)}` : connecting ? 'Connecting…' : 'Connect wallet'}</span>{active && <ChevronDown className={styles.triggerChevron} size={14} />}</button>
    {error && <div className={styles.connectError} role="alert">{error}<button aria-label="Dismiss connection message" onClick={() => setError('')}>×</button></div>}
    {visible && active && <WalletDrawer accounts={current} initialAccount={active} onClose={close} onManage={onManage ? () => { if (onManage()) { setOpened(false); return true; } return false; } : undefined} />}
  </div>;
}
