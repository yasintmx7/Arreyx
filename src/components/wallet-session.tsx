'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Eip1193Provider } from '@/hooks/use-evm-wallet';
import type { WalletAccounts } from '@/lib/wallet-assets';

const validEvm = (value: unknown): value is string => typeof value === 'string' && /^0x[\da-fA-F]{40}$/.test(value) && !/^0x0{40}$/.test(value);
const provider = () => (window as Window & { ethereum?: Eip1193Provider }).ethereum;
const empty = { evm: null, solana: null } satisfies WalletAccounts;
const WalletSessionContext = createContext<{ accounts: WalletAccounts; injected: string | null; refresh: () => Promise<void>; connect: () => Promise<string | null> } | null>(null);

// Header balances are read-only. Actual execution still uses each tool's own wallet provider.
export function WalletSessionProvider({ children }: { children: ReactNode }) {
  const [injected, setInjected] = useState<string | null>(null);
  const [widget, setWidget] = useState<WalletAccounts>(empty);
  const previous = useRef<string | null>(null);
  const revision = useRef(0);
  const live = useRef(false);
  const sync = useCallback((value: unknown) => {
    const next = Array.isArray(value) && validEvm(value[0]) ? value[0] : null;
    const prior = previous.current;
    previous.current = next;
    setInjected(next);
    if (prior) setWidget(current => current.evm?.toLowerCase() === prior.toLowerCase() ? { ...current, evm: next } : current);
  }, []);
  const refresh = useCallback(async () => {
    const p = provider(); if (!p) return;
    const captured = revision.current;
    const accounts = await p.request({ method: 'eth_accounts' });
    if (live.current && captured === revision.current) sync(accounts);
  }, [sync]);
  const connect = useCallback(async () => {
    const p = provider(); if (!p) throw Error('No browser wallet detected. Connect through the swap interface.');
    const captured = revision.current;
    const accounts = await p.request({ method: 'eth_requestAccounts' });
    if (live.current && captured === revision.current) sync(accounts);
    return Array.isArray(accounts) && validEvm(accounts[0]) ? accounts[0] : null;
  }, [sync]);
  useEffect(() => {
    live.current = true;
    let disposed = false;
    const p = provider();
    const invalidate = () => { revision.current++; };
    const changed = (...args: unknown[]) => { invalidate(); sync(args[0]); };
    const disconnected = () => changed([]);
    p?.on?.('accountsChanged', changed);
    p?.on?.('disconnect', disconnected);
    void refresh().catch(() => {});
    let cleanupWidget: (() => void) | undefined;
    void import('@lifi/wallet-management').then(({ WalletManagementEvent, walletManagementEvents }) => {
      if (disposed) return;
      const connected = ({ address, chainType }: { address: string; chainType: string }) => {
        if (chainType === 'SVM' && address) setWidget(current => ({ ...current, solana: address }));
        else if (chainType === 'EVM' && validEvm(address)) setWidget(current => ({ ...current, evm: address }));
      };
      const disconnected = ({ chainType }: { chainType: string }) => {
        if (chainType === 'SVM') setWidget(current => ({ ...current, solana: null }));
        else if (chainType === 'EVM') setWidget(current => ({ ...current, evm: null }));
      };
      walletManagementEvents.on(WalletManagementEvent.WalletConnected, connected);
      walletManagementEvents.on(WalletManagementEvent.WalletDisconnected, disconnected);
      cleanupWidget = () => { walletManagementEvents.off(WalletManagementEvent.WalletConnected, connected); walletManagementEvents.off(WalletManagementEvent.WalletDisconnected, disconnected); };
    }).catch(() => {});
    return () => { disposed = true; live.current = false; invalidate(); p?.removeListener?.('accountsChanged', changed); p?.removeListener?.('disconnect', disconnected); cleanupWidget?.(); };
  }, [refresh, sync]);
  return <WalletSessionContext.Provider value={{ accounts: { evm: widget.evm ?? injected, solana: widget.solana }, injected, refresh, connect }}>{children}</WalletSessionContext.Provider>;
}
export function useWalletSession() { const session = useContext(WalletSessionContext); if (!session) throw Error('WalletSessionProvider is missing'); return session; }
