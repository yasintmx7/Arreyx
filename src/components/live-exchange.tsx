'use client';
import { AppMotion, Skeleton } from './app-motion';
import {RouteStatus} from './route-status';
import {useChainCatalog} from '@/hooks/use-chain-catalog';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { LiFiWidget, WidgetEvent, widgetEvents, type WidgetConfig, type FormFieldChanged } from '@lifi/widget';
import { EthereumProvider } from '@lifi/widget-provider-ethereum';
import { SolanaProvider } from '@lifi/widget-provider-solana';
import { WalletManagementEvent, walletManagementEvents } from '@lifi/wallet-management';
import { Activity, Moon, ShieldCheck, Sun, Wallet } from 'lucide-react';
import Link from 'next/link';
import { WalletBalances } from './wallet-balances';
import { WalletHeaderControl } from './wallet-header-control';
import { AppNavigation } from './app-navigation';
import { configuredRpcUrls, walletConnectProjectId } from '@/lib/network-config';
import { DirectActivity } from './direct-activity';
import { ProductContext } from './product-context';

type View = 'swap' | 'bridge' | 'activity';
type Theme = 'dark' | 'light';
type TokenSelection = { fromChain: number; fromToken: string; toChain: number; toToken: string };

function subscribe() { return () => {}; }
function useHydrated() { return useSyncExternalStore(subscribe, () => true, () => false); }

export function LiveExchange({ initialView, providerControl }: { initialView?: View; providerControl?: ReactNode } = {}) {
  const hydrated = useHydrated();
  const chainCatalog = useChainCatalog();
  const [legacyView, setLegacyView] = useState<View>('swap');
  const view = initialView ?? legacyView;
  const [theme, setTheme] = useState<Theme>('dark');
  const [accounts, setAccounts] = useState<{ evm: string | null; solana: string | null }>({ evm: null, solana: null });
  const widgetRef = useRef<HTMLDivElement>(null);
  const [chartTokens, setChartTokens] = useState<TokenSelection>({ fromChain: 1, fromToken: '0x0000000000000000000000000000000000000000', toChain: initialView === 'bridge' ? 42161 : 1, toToken: initialView === 'bridge' ? '0x0000000000000000000000000000000000000000' : '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48' });
  const [widgetDefaults, setWidgetDefaults] = useState<TokenSelection>({ fromChain: 1, fromToken: '0x0000000000000000000000000000000000000000', toChain: initialView === 'bridge' ? 42161 : 1, toToken: initialView === 'bridge' ? '0x0000000000000000000000000000000000000000' : '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48' });
  useEffect(() => {
    const onConnected = ({ address, chainType }: { address: string; chainType: string }) => setAccounts(previous => ({ ...previous, [chainType === 'SVM' ? 'solana' : 'evm']: address }));
    const onDisconnected = ({ chainType }: { chainType: string }) => setAccounts(previous => ({ ...previous, [chainType === 'SVM' ? 'solana' : 'evm']: null }));
    walletManagementEvents.on(WalletManagementEvent.WalletConnected, onConnected);
    walletManagementEvents.on(WalletManagementEvent.WalletDisconnected, onDisconnected);
    const injected = (window as Window & { ethereum?: { request: (args: { method: string }) => Promise<unknown>; on?: (event: string, cb: (...args: unknown[]) => void) => void; removeListener?: (event: string, cb: (...args: unknown[]) => void) => void } }).ethereum;
    let active = true;
    let injectedAccount: string | null = null;
    let revision = 0;
    const accountsChanged = (...args: unknown[]) => {
      revision++;
      const next = Array.isArray(args[0]) && typeof args[0][0] === 'string' ? args[0][0] : null;
      const previous = injectedAccount;
      injectedAccount = next;
      if (!active) return;
      setAccounts(current => {
        if (current.evm && current.evm.toLowerCase() !== previous?.toLowerCase()) return current;
        return { ...current, evm: next };
      });
    };
    const disconnected = () => accountsChanged([]);
    injected?.on?.('accountsChanged', accountsChanged);
    injected?.on?.('disconnect', disconnected);
    const initialRevision = revision;
    injected?.request({ method: 'eth_accounts' }).then(value => {
      if (!active || revision !== initialRevision || !Array.isArray(value)) return;
      injectedAccount = typeof value[0] === 'string' ? value[0] : null;
      if (injectedAccount) setAccounts(current => ({ ...current, evm: current.evm ?? injectedAccount }));
    }).catch(() => {});
    return () => {
      active = false;
      injected?.removeListener?.('accountsChanged', accountsChanged);
      injected?.removeListener?.('disconnect', disconnected);
      walletManagementEvents.off(WalletManagementEvent.WalletConnected, onConnected);
      walletManagementEvents.off(WalletManagementEvent.WalletDisconnected, onDisconnected);
    }; 
  }, []);
  useEffect(() => {
    const onField = (data: FormFieldChanged) => {
      if (!data) return;
      const { fieldName, newValue } = data;
      if (newValue == null) return;
      if (fieldName === 'fromChain' || fieldName === 'toChain') setChartTokens(previous => ({ ...previous, [fieldName]: Number(newValue) }));
      if (fieldName === 'fromToken' || fieldName === 'toToken') setChartTokens(previous => ({ ...previous, [fieldName]: String(newValue) }));
    };
    const onSource = ({ chainId, tokenAddress }: { chainId: number; tokenAddress: string }) => setChartTokens(previous => ({ ...previous, fromChain: chainId, fromToken: tokenAddress }));
    const onDestination = ({ chainId, tokenAddress }: { chainId: number; tokenAddress: string }) => setChartTokens(previous => ({ ...previous, toChain: chainId, toToken: tokenAddress }));
    widgetEvents.on(WidgetEvent.FormFieldChanged, onField);
    widgetEvents.on(WidgetEvent.SourceChainTokenSelected, onSource);
    widgetEvents.on(WidgetEvent.DestinationChainTokenSelected, onDestination);
    return () => { widgetEvents.off(WidgetEvent.FormFieldChanged, onField); widgetEvents.off(WidgetEvent.SourceChainTokenSelected, onSource); widgetEvents.off(WidgetEvent.DestinationChainTokenSelected, onDestination); };
  }, []);
  useEffect(() => { if (initialView) return; const frame = requestAnimationFrame(() => { const requested = new URLSearchParams(window.location.search).get('view'); if (requested === 'bridge') setLegacyView(requested); }); return () => cancelAnimationFrame(frame); }, [initialView]);
  useEffect(() => {
    if (view !== 'swap') return;
    const frame = requestAnimationFrame(() => {
      const params = new URLSearchParams(window.location.search);
      const fromChain = Number(params.get('fromChain'));
      const toChain = Number(params.get('toChain'));
      const fromToken = params.get('fromToken');
      const toToken = params.get('toToken');
      if (!chainCatalog.chains.some(item => item.id === fromChain) || !chainCatalog.chains.some(item => item.id === toChain) || !fromToken || !toToken) return;
      const selection = { fromChain, fromToken, toChain, toToken };
      setWidgetDefaults(selection);
      setChartTokens(selection);
    });
    return () => cancelAnimationFrame(frame);
  }, [view, chainCatalog.chains]);
  useEffect(() => { const frame = requestAnimationFrame(() => { const saved = localStorage.getItem('arreyx-theme'); setTheme(saved === 'light' || saved === 'dark' ? saved : window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'); }); return () => cancelAnimationFrame(frame); }, []);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
    // The LI.FI MUI provider uses a class-based colour scheme and persists its own
    // mode. Keep it aligned with the app when appearance changes, without remounting
    // the widget (which would reset the current form or route).
    root.classList.toggle('dark', theme === 'dark');
    root.classList.toggle('light', theme === 'light');
    try { localStorage.setItem('li.fi-widget-mode', theme); } catch { /* theme remains usable */ }
  }, [theme]);
  const config = useMemo<WidgetConfig>(() => ({
    integrator: 'ArreyX', appearance: theme, variant: 'wide', mode: 'default',
    defaultUI: { layout: 'cards', transactionDetailsExpanded: true },
    hiddenUI: { chainSidebar: true, appearance: true },
    fromChain: widgetDefaults.fromChain, toChain: widgetDefaults.toChain,
    fromToken: widgetDefaults.fromToken,
    toToken: widgetDefaults.toToken,
    providers: [EthereumProvider({ walletConnect: walletConnectProjectId ? { projectId: walletConnectProjectId } : false }), SolanaProvider()],
    chains:chainCatalog.chains.length?{allow:chainCatalog.chains.filter(c=>c.mainnet!==false&&(c.chainType==='EVM'||c.chainType==='SVM')).map(c=>c.id)}:undefined,
    sdkConfig: { rpcUrls: configuredRpcUrls },
    theme: { container: { minWidth: 0, boxSizing: 'border-box', border: '1px solid var(--border)', borderRadius: '14px', boxShadow: '0 4px 16px #00000012' }, routesContainer: { borderRadius: '14px', boxShadow: '0 4px 16px #00000012' }, shape: { borderRadius: 10 }, components: { MuiButton: { styleOverrides: { root: { minHeight: '44px', borderRadius: '10px', transition: 'transform 200ms ease-out, opacity 200ms ease-out' } } }, MuiIconButton: { styleOverrides: { root: { minWidth: '44px', minHeight: '44px', transition: 'transform 200ms ease-out, opacity 200ms ease-out' } } } }, typography: { fontFamily: 'ArreyBody, Arial, sans-serif' }, colorSchemes: { dark: { palette: { primary: { main: '#92baff' }, secondary: { main: '#99aabd' }, background: { default: '#191f29', paper: '#232b37' }, text: { primary: '#f3f6fb', secondary: '#b6c2d0' } } }, light: { palette: { primary: { main: '#2458ad' }, secondary: { main: '#526174' }, background: { default: '#ffffff', paper: '#edf0f5' }, text: { primary: '#172333', secondary: '#526174' } } } } },
  }), [theme, widgetDefaults,chainCatalog.chains]);
  function toggleTheme() { const next = theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('arreyx-theme', next); setTheme(next); }
  function openWallet() {
    const button = Array.from(widgetRef.current?.querySelectorAll('button') ?? []).find(item => {
      const label = `${item.textContent ?? ''} ${item.getAttribute('aria-label') ?? ''}`;
      return !item.disabled && (/connect wallet|0x[a-f\d]{4}/i.test(label) || [accounts.evm, accounts.solana].some(address => address && label.includes(address.slice(0, 4)) && label.includes(address.slice(-4))));
    });
    if (!button) return false;
    button.click();
    return true;
  }
  useEffect(() => {
    if (!hydrated || new URLSearchParams(window.location.search).get('connect') !== '1') return;
    const tryConnect = () => {
      const button = Array.from(widgetRef.current?.querySelectorAll('button') ?? []).find(item => /connect wallet/i.test(item.textContent ?? ''));
      if (!button) return false;
      button.click();
      const url = new URL(window.location.href); url.searchParams.delete('connect'); window.history.replaceState({}, '', url.pathname + url.search + url.hash);
      return true;
    };
    if (tryConnect()) return;
    const observer = new MutationObserver(() => { if (tryConnect()) observer.disconnect(); });
    if (widgetRef.current) observer.observe(widgetRef.current, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [hydrated]);
  const connected = Boolean(accounts.evm || accounts.solana);
  useEffect(() => {
    if (view !== 'activity' || !hydrated || !connected) return;
    const openHistory = () => {
      const button = widgetRef.current?.querySelector('[data-testid="HistoryIcon"]')?.closest('button');
      if (!button) return false;
      button.click();
      return true;
    };
    if (openHistory()) return;
    const observer = new MutationObserver(() => { if (openHistory()) observer.disconnect(); });
    if (widgetRef.current) observer.observe(widgetRef.current, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [connected, hydrated, view]);
  const safetyNetworks = [1, 8453, 42161, 56, 137];
  const canScanSource = safetyNetworks.includes(chartTokens.fromChain) && chartTokens.fromToken !== '0x0000000000000000000000000000000000000000';
  const safetyHref = `/safety?network=${chartTokens.fromChain}&token=${encodeURIComponent(chartTokens.fromToken)}`;
  const title = view === 'activity' ? 'Activity' : 'Swap & Bridge';
  const subtitle = 'Review real transactions for your connected wallet.';
  const source = 'Local receipts and transaction history';
  const widget = hydrated ? <LiFiWidget key={`${view}-${widgetDefaults.fromChain}-${widgetDefaults.toChain}-${widgetDefaults.fromToken}-${widgetDefaults.toToken}`} integrator="ArreyX" config={config} /> : <Skeleton label="Loading live exchange" />;
  return <div className="app-shell live-shell"><AppMotion /><a className="skip-link" href="#main-content">Skip to content</a><header className="header"><Link className="brand" href="/" aria-label="ArreyX home"><span className="brand-mark"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M2 33 18 5h8L10 33zm20 0 6-11 11 11zM27 5h12L28 17z" fill="currentColor" /></svg></span>Arrey<span className="brand-x">X</span></Link><AppNavigation active={view} /><div className="header-actions"><WalletHeaderControl accounts={accounts} preferred={view !== 'activity' && chartTokens.fromChain === 1151111081099710 ? 'solana' : 'evm'} onConnect={openWallet} onManage={openWallet} /><button className="theme-toggle" aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`} onClick={toggleTheme}>{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button></div></header>
    <main id="main-content" className="live-main"><div className="page-heading"><div><h1>{title}</h1><p>{view === 'activity' ? subtitle : 'Choose your assets and compare available routes.'}</p></div></div>{view === 'activity' && <ProductContext source={source} />}{providerControl}{view === 'activity' ? <div className="activity-view"><DirectActivity />{!connected && <section className="activity-connect"><span className="activity-connect-icon"><Activity size={24} /></span><h2>Connect to view LI.FI activity</h2><p>Your completed and in-progress LI.FI transactions appear here after you connect the wallet that created them.</p><button className="home-primary" onClick={openWallet}><Wallet size={17} /> Connect wallet</button></section>}<div className={`widget-wrap activity-widget${connected ? '' : ' activity-widget-hidden'}`} aria-hidden={!connected} ref={widgetRef}>{widget}</div></div> : <><div className="swap-market-layout"><div className="widget-column"><div className="widget-wrap" ref={widgetRef}>{widget}</div><WalletBalances key={chartTokens.fromChain} accounts={accounts} selection={chartTokens} /><div className="trade-actions"><Link href="/activity"><Activity size={14} /> Transaction activity</Link>{canScanSource && <Link href={safetyHref}><ShieldCheck size={14} /> Scan source token</Link>}</div></div><RouteStatus bridge={view === 'bridge'} /></div></>}</main>
    <footer><span>© {new Date().getFullYear()} ArreyX</span><span className="tool-footer-links"><Link href="/terms">Terms</Link><Link href="/privacy">Privacy</Link><Link href="/risk">Risk</Link><Link href="/docs">Docs</Link><Link href="/support">Support</Link></span></footer></div>;
}
