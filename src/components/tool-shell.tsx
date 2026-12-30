'use client';
import { AppMotion } from './app-motion';

import type { ReactNode } from 'react';
import { AppHeader, AppFooter } from './app-header';
import { ProductContext } from './product-context';
import { WalletHeaderControl } from './wallet-header-control';

const sources: Record<string, string> = {
  portfolio: 'Balances by Blockscout',
  orders: 'Orders by CoW Protocol',
  liquidity: 'Liquidity on Uniswap V3',
  safety: 'Risk data by GoPlus and RPC',
};

export function ToolShell({ active, title, subtitle, account, onConnect, children, wide = false, hideContext = false }: { active: string; title: string; subtitle: string; account?: string | null; onConnect?: () => unknown; children: ReactNode; wide?: boolean; hideContext?: boolean }) {
  return <div className="app-shell live-shell tool-shell">
    <AppMotion /><a className="skip-link" href="#main-content">Skip to content</a>
    <AppHeader active={active} wallet={<WalletHeaderControl accounts={account !== undefined ? { evm: account, solana: null } : undefined} onConnect={onConnect} />} />
    <main id="main-content" className={`live-main tool-main${wide ? ' tool-main-wide' : ''}`}><div className="page-heading"><div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div></div>{!hideContext && <ProductContext source={sources[active] ?? 'Live on-chain data'} />}{children}</main>
    <AppFooter />
  </div>;
}
