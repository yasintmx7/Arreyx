import Link from 'next/link';
import type { ReactNode } from 'react';
import { AppNavigation } from './app-navigation';
import { WalletHeaderControl } from './wallet-header-control';

export function BrandLink() {
  return <Link className="brand" href="/" aria-label="ArreyX home">
      <span className="brand-mark"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M2 33 18 5h8L10 33zm20 0 6-11 11 11zM27 5h12L28 17z" fill="currentColor" /></svg></span>
      Arrey<span className="brand-x">X</span>
    </Link>;
}

export function AppHeader({ active, wallet }: { active: string; wallet?: ReactNode }) {
  return <header className="header">
    <BrandLink/>
    <AppNavigation active={active} />
    <div className="header-actions">{wallet ?? <WalletHeaderControl />}</div>
  </header>;
}

export function AppFooter() {
  return <footer className="app-footer"><span>© {new Date().getFullYear()} ArreyX</span><nav className="tool-footer-links" aria-label="Resources">
    <Link href="/terms">Terms</Link><Link href="/privacy">Privacy</Link><Link href="/risk">Risk</Link><Link href="/docs">Docs</Link><Link href="/support">Support</Link>
  </nav></footer>;
}
