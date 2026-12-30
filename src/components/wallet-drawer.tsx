'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Check, ChevronDown, Copy, Eye, EyeOff, RefreshCw, Search, Wallet, X } from 'lucide-react';
import { NetworkIcon, TokenIcon } from './token-icon';
import { WALLET_NETWORKS, SOLANA_ID, formatAssetAmount, loadWalletAssets, shortAddress, validEvm, walletMoney, type WalletAccounts, type WalletAssetResult } from '@/lib/wallet-assets';
import styles from './wallet-drawer.module.css';

const blank: WalletAssetResult = { assets: [], unavailable: [], readable: false };
const networkColors: Record<number, string> = { 1: '#8b9eee', 8453: '#5477ff', 42161: '#63b7ed', 10: '#f77d87', 100: '#54c8b5', [SOLANA_ID]: '#b997ef' };

export function WalletDrawer({ accounts, initialAccount, onClose, onManage }: { accounts: WalletAccounts; initialAccount: string; onClose: () => void; onManage?: () => boolean }) {
  const [account, setAccount] = useState(initialAccount);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [hidden, setHidden] = useState(false);
  const [showDust, setShowDust] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const [managementError, setManagementError] = useState(false);
  const [snapshot, setSnapshot] = useState<{ identity: string; result: WalletAssetResult; at: number } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const isEvm = validEvm(account);
  const networks = WALLET_NETWORKS.filter(net => isEvm ? net.id !== SOLANA_ID : net.id === SOLANA_ID);
  const identity = `${account}:${refresh}`;
  const loading = snapshot?.identity !== identity;
  const result = loading ? blank : snapshot.result;
  const chainTotals = networks.map(net => ({ ...net, value: result.assets.filter(asset => asset.chainId === net.id).reduce((sum, asset) => sum + (asset.usd ?? 0), 0) })).filter(net => net.value > 0).sort((a, b) => b.value - a.value);
  const total = chainTotals.reduce((sum, net) => sum + net.value, 0);
  const unpriced = result.assets.filter(asset => asset.usd === null).length;
  const priced = result.assets.filter(asset => asset.usd !== null).length;
  const canShowTotal = !loading && (priced > 0 || (result.readable && !result.unavailable.length && result.assets.length === 0));
  const search = query.trim().toLowerCase();
  const matching = result.assets.filter(asset => (filter === 'all' || String(asset.chainId) === filter) && (!search || `${asset.name} ${asset.symbol} ${asset.address ?? ''} ${networks.find(net => net.id === asset.chainId)?.name ?? ''}`.toLowerCase().includes(search)));
  const dust = matching.filter(asset => asset.usd !== null && asset.usd < 0.01).length;
  const visible = matching.filter(asset => showDust || asset.usd === null || asset.usd >= 0.01);
  const explorer = networks[0]?.explorer;
  const explorerUrl = explorer ? `${explorer}/address/${encodeURIComponent(account)}` : undefined;
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const old = document.body.style.overflow;
    if (!element.open) element.showModal();
    document.body.style.overflow = 'hidden';
    return () => { if (element.open) element.close(); document.body.style.overflow = old; clearTimeout(copyTimer.current); };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    void loadWalletAssets(account, controller.signal).then(data => { if (!controller.signal.aborted) setSnapshot({ identity, result: data, at: Date.now() }); }).catch(() => { if (!controller.signal.aborted) setSnapshot({ identity, result: { ...blank, unavailable: ['Balance provider'] }, at: Date.now() }); });
    return () => controller.abort();
  }, [account, identity]);
  async function copyAddress() {
    clearTimeout(copyTimer.current);
    try { await navigator.clipboard.writeText(account); setCopyStatus('copied'); }
    catch { setCopyStatus('error'); }
    copyTimer.current = setTimeout(() => setCopyStatus('idle'), 2200);
  }
  function switchAccount(value: string) { setAccount(value); setFilter('all'); setQuery(''); setCopyStatus('idle'); }
  const totalLabel = loading ? 'Loading…' : !canShowTotal ? 'Unavailable' : hidden ? '••••••' : walletMoney(total);
  return <dialog ref={dialog} className={styles.drawer} aria-labelledby="wallet-drawer-title" onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className={styles.inner}>
      <div className={styles.head}>
        <div><h2 id="wallet-drawer-title">Your wallet</h2><p><span className={styles.statusDot} /> Connected · read-only</p></div>
        <button className={`${styles.iconButton} ui-button ui-secondary ui-icon`} type="button" aria-label="Close wallet" onClick={onClose} autoFocus><X size={21} /></button>
      </div>
      <div className={styles.identity}>
        <span className={styles.walletMark}><Wallet size={21} /></span>
        <div className={styles.addressBlock}><span>{isEvm ? 'EVM wallet' : 'Solana wallet'}</span><strong title={account}>{shortAddress(account)}</strong></div>
        {accounts.evm && accounts.solana && <label className={styles.accountSelect}><span className="sr-only">Wallet account</span><select aria-label="Wallet account" value={account} onChange={event => switchAccount(event.target.value)}><option value={accounts.evm}>EVM</option><option value={accounts.solana}>Solana</option></select><ChevronDown size={13} /></label>}
        <button className={`${styles.iconButton} ui-button ui-secondary ui-icon`} type="button" aria-label="Copy wallet address" title="Copy wallet address" onClick={() => void copyAddress()}>{copyStatus === 'copied' ? <Check size={17} /> : <Copy size={17} />}</button>
        {explorerUrl && <a className={`${styles.iconButton} ui-button ui-secondary ui-icon`} href={explorerUrl} aria-label="View wallet on block explorer" title="View wallet on block explorer" target="_blank" rel="noopener noreferrer"><ArrowUpRight size={18} /></a>}
      </div>
      {copyStatus !== 'idle' && <p className={styles.copyMessage} role="status">{copyStatus === 'copied' ? 'Address copied' : 'Could not copy. Select the wallet address in your wallet app.'}</p>}
      <div className={styles.summary}>
        <div className={styles.summaryTop}><span>Known wallet value</span><div><button type="button" className={`${styles.summaryButton} ui-button ui-secondary ui-icon`} aria-label={hidden ? 'Show balances' : 'Hide balances'} onClick={() => setHidden(value => !value)}>{hidden ? <EyeOff size={17} /> : <Eye size={17} />}</button><button type="button" className={`${styles.summaryButton} ui-button ui-secondary ui-icon`} aria-label="Refresh wallet balances" disabled={loading} aria-busy={loading} onClick={() => setRefresh(value => value + 1)}><RefreshCw className={loading ? styles.spinning : undefined} size={17} /></button></div></div>
        <strong className={styles.total} aria-live="polite">{totalLabel}</strong>
        <p>{loading ? 'Reading balances from supported networks' : result.unavailable.length ? `Partial balance · some reads failed${unpriced ? ` · ${unpriced} unpriced` : ''}` : unpriced ? `${unpriced} unpriced asset${unpriced === 1 ? '' : 's'} excluded from USD value` : 'USD value across supported networks'}</p>
        {chainTotals.length > 0 && !hidden && <div className={styles.allocationBar} aria-label="Known value by network">{chainTotals.map(net => <span key={net.id} title={`${net.name}: ${walletMoney(net.value)}`} style={{ flex: net.value / total, background: networkColors[net.id] }} />)}</div>}
      </div>
      <div className={styles.assetHeading}><div><h3>Assets</h3><span>{loading ? 'Loading…' : `${visible.length} of ${result.assets.length} assets`}</span></div><label className={styles.networkSelect}><span className="sr-only">Filter by network</span><select aria-label="Filter by network" value={filter} onChange={event => setFilter(event.target.value)}><option value="all">All networks</option>{networks.map(net => <option key={net.id} value={net.id}>{net.name}</option>)}</select><ChevronDown size={14} /></label></div>
      <div className={styles.searchRow}><Search size={17} /><input aria-label="Search wallet assets" placeholder="Search token or network" value={query} onChange={event => setQuery(event.target.value)} />{query && <button type="button" className="ui-button ui-secondary ui-icon" aria-label="Clear asset search" onClick={() => setQuery('')}><X size={16}/></button>}</div>
      {chainTotals.length > 0 && <div className={styles.networkChips} aria-label="Networks by known balance"><button type="button" className="ui-button ui-secondary ui-choice" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>All<Check className="ui-choice-check" aria-hidden="true" size={13}/></button>{chainTotals.map(net => <button type="button" key={net.id} className="ui-button ui-secondary ui-choice" aria-pressed={filter === String(net.id)} onClick={() => setFilter(String(net.id))}><NetworkIcon id={net.id} name={net.name} size={19}/><span>{net.name}</span><Check className="ui-choice-check" aria-hidden="true" size={13}/></button>)}</div>}
      <div className={styles.assets} aria-busy={loading}>
        {loading ? <div className={styles.loadingList} role="status"><span className="sr-only">Loading wallet assets</span>{[1, 2, 3, 4].map(n => <div key={n}><span/><i/><b/></div>)}</div> : <>
          {result.unavailable.length > 0 && <div className={styles.notice} role="status"><strong>{result.readable ? 'Some balances are unavailable' : 'Could not load balances'}</strong><p>{result.unavailable.join(', ')}. {result.readable ? 'The available assets are shown below.' : 'Try refreshing your wallet.'}</p></div>}
          {visible.map(asset => { const net = networks.find(n => n.id === asset.chainId); return <div className={styles.assetRow} key={asset.key}>
            <TokenIcon chainId={asset.chainId} address={asset.address} native={!asset.address} name={asset.symbol} fallback={asset.icon} size={39}/>
            <div className={styles.assetName}><strong title={asset.name}>{asset.symbol}</strong><small>{asset.name} · {net?.name}</small></div>
            <div className={styles.assetValue}><strong>{hidden ? '••••' : asset.usd === null ? '—' : walletMoney(asset.usd)}</strong><small>{hidden ? '••••' : `${formatAssetAmount(asset.amount)} ${asset.symbol}`}</small>{asset.usd === null && <span className={styles.unpriced}>Unpriced</span>}</div>
          </div>; })}
          {!visible.length && result.readable && <div className={styles.empty}><Wallet size={27}/><strong>{query || filter !== 'all' || !showDust ? 'No matching assets' : 'No balances found'}</strong><p>{query || filter !== 'all' || !showDust ? 'Try clearing your search or filters.' : 'No positive token balances were returned on the covered networks.'}</p>{(query || filter !== 'all' || !showDust) && <button type="button" className="ui-button ui-secondary" onClick={() => {setQuery('');setFilter('all');setShowDust(true);}}>Reset filters</button>}</div>}
          {dust > 0 && <label className={styles.dust}><input type="checkbox" checked={!showDust} onChange={event => setShowDust(!event.target.checked)} /> Hide assets under $0.01 ({dust})</label>}
        </>}
      </div>
      <div className={styles.bottom}>
        <div><span>{isEvm ? '5 indexed EVM networks' : 'Solana native & SPL tokens'}</span><span>{!loading && snapshot ? `Updated ${new Date(snapshot.at).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}` : 'Read-only balances'}</span></div>
        {onManage && <button type="button" className={`${styles.manage} ui-button ui-primary`} onClick={() => { dialog.current?.close(); if (!onManage()) { dialog.current?.showModal(); setManagementError(true); } }}>Manage wallet <ArrowUpRight size={16}/></button>}
        {managementError && <p className={styles.copyMessage} role="status">Wallet controls are not available yet. Close this panel and use your wallet extension or trading widget.</p>}
      </div>
    </div>
  </dialog>;
}
