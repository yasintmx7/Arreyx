'use client';
import dynamic from 'next/dynamic';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Check, ExternalLink, Landmark, RefreshCw, X } from 'lucide-react';
import { createPublicClient, formatUnits, getAddress, http, isAddress, type Address } from 'viem';
import { base, mainnet } from 'viem/chains';
import { ToolShell } from './tool-shell';
import { useEvmWallet } from '@/hooks/use-evm-wallet';
import { NetworkIcon, TokenIcon } from './token-icon';
import { Skeleton } from './app-motion';
import { firstVault, isVerifiedDeposit } from '@/lib/verified-vaults';
import { nativeVaults, readVault, reviewVault, executeVault, vaultLimit, getMorphoApy, type VaultAction, type VaultReview, type VaultSnapshot } from '@/lib/native-vaults';
import { executionError, trackToolFlow } from '@/lib/protocol-transaction';
import { rpcUrlFor } from '@/lib/network-config';
import { TokenDetails, ToolAction } from './tool-controls';
const FundedDestination=dynamic(()=>import('./funded-destination'),{ssr:false,loading:()=> <Skeleton label="Loading funding route"/>});
type Vault = {address:string;chainId:number;name:string;protocol:string;apyPercent:number|null;tvlUsd:number|null;updatedAt?:string;isTransactional:boolean;flagged:boolean;lpTokens:{address:string}[]};
function depositAvailable(vault:Vault){return isVerifiedDeposit(vault.chainId,vault.address)&&vault.isTransactional&&!vault.flagged&&Array.isArray(vault.lpTokens)&&vault.lpTokens.some(token=>token.address.toLowerCase()===firstVault.address.toLowerCase());}
type Row={snapshot:VaultSnapshot|null;error?:string};
const vaultNetworks={1:{chain:mainnet,name:'Ethereum',explorer:'https://etherscan.io/tx/'},8453:{chain:base,name:'Base',explorer:'https://basescan.org/tx/'}} as const;
function shortNumber(raw:bigint,decimals:number){const value=formatUnits(raw,decimals);const n=Number(value);return Number.isFinite(n)&&n>=1_000_000?new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:2}).format(n):value.split('.')[0]+(value.includes('.')?'.'+value.split('.')[1].slice(0,6):'');}
export function EarnPage(){
 const wallet=useEvmWallet();const owner=wallet.account&&isAddress(wallet.account)?getAddress(wallet.account):undefined;
 const clients=useMemo(()=>({1:createPublicClient({chain:mainnet,transport:http(rpcUrlFor(1),{timeout:12000,retryCount:1}),batch:{multicall:true}}),8453:createPublicClient({chain:base,transport:http(rpcUrlFor(8453),{timeout:12000,retryCount:1}),batch:{multicall:true}})}),[]);
 const [selected,setSelected]=useState(0),[action,setAction]=useState<VaultAction>('deposit'),[amount,setAmount]=useState(''),[revision,setRevision]=useState(0);
 const [snapshots,setSnapshots]=useState<{key:string;rows:(Row|undefined)[]}|null>(null);
 const [networkFilter,setNetworkFilter]=useState('all'),[protocolFilter,setProtocolFilter]=useState('all');
 const [review,setReview]=useState<VaultReview|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[failed,setFailed]=useState(false),[hash,setHash]=useState<string|null>(null);
 const [directoryOpen,setDirectoryOpen]=useState(false);
 const lock=useRef(false),dialog=useRef<HTMLDialogElement>(null),workspace=useRef<HTMLDivElement>(null);
 const identity=`${owner??'guest'}:${revision}`;
 useEffect(()=>{
   let active=true;
   nativeVaults.forEach((v,index)=>{void readVault(clients[v.chainId],v,owner).then(async snapshot=>{
     const row={snapshot};if(active)setSnapshots(previous=>{const rows=previous?.key===identity?[...previous.rows]:[];rows[index]=row;return {key:identity,rows}});
     if(v.rateMethod==='morpho'){const apy=await getMorphoApy(v);if(active)setSnapshots(previous=>{if(previous?.key!==identity)return previous;const rows=[...previous.rows];rows[index]={snapshot:{...snapshot,apy}};return {key:identity,rows}})}
   }).catch(error=>{if(active)setSnapshots(previous=>{const rows=previous?.key===identity?[...previous.rows]:[];rows[index]={snapshot:null,error:executionError(error).message};return {key:identity,rows}})})});
   return()=>{active=false}
 },[clients,owner,identity]);
 useEffect(()=>{const d=dialog.current;if(review&&d&&!d.open)d.showModal();if(!review&&d?.open)d.close()},[review]);
 const rows=snapshots?.key===identity?snapshots.rows:null,vault=nativeVaults[selected],snapshot=rows?.[selected]?.snapshot,network=vaultNetworks[vault.chainId],client=clients[vault.chainId];
 const [preferencesReady, setPreferencesReady] = useState(false);
 useEffect(()=>{
   const frame=requestAnimationFrame(()=>{
     try{
       const saved=JSON.parse(localStorage.getItem('arreyx-earn-filters')??'{}');
       const network=['1','8453'].includes(saved.network)?saved.network:'all';
       const onNetwork=nativeVaults.filter(v=>network==='all'||String(v.chainId)===network);
       const protocol=onNetwork.some(v=>v.protocol===saved.protocol)?saved.protocol:'all';
       const first=nativeVaults.findIndex(v=>onNetwork.includes(v)&&(protocol==='all'||v.protocol===protocol));
       setNetworkFilter(network);setProtocolFilter(protocol);setSelected(first<0?0:first);
     }catch{}
     setPreferencesReady(true);
   });
   return()=>cancelAnimationFrame(frame);
 },[]);
 useEffect(()=>{
   if(!preferencesReady)return;
   try{localStorage.setItem('arreyx-earn-filters',JSON.stringify({network:networkFilter,protocol:protocolFilter}));}catch{}
 },[networkFilter,protocolFilter,preferencesReady]);
 const visibleVaults=nativeVaults.map((v,index)=>({v,index})).filter(({v})=>(networkFilter==='all'||String(v.chainId)===networkFilter)&&(protocolFilter==='all'||v.protocol===protocolFilter));
 const availableProtocols = [...new Set(nativeVaults.filter(v => networkFilter === 'all' || String(v.chainId) === networkFilter).map(v => v.protocol))];
 const refreshing = nativeVaults.some((_, index) => !rows?.[index]);
 function filterVaults(nextNetwork: string, nextProtocol: string) {
   const onNetwork = nativeVaults.filter(v => nextNetwork === 'all' || String(v.chainId) === nextNetwork);
   const protocol = onNetwork.some(v => v.protocol === nextProtocol) ? nextProtocol : 'all';
   const matches = (v: typeof vault) => (nextNetwork === 'all' || String(v.chainId) === nextNetwork) && (protocol === 'all' || v.protocol === protocol);
   setNetworkFilter(nextNetwork);
   setProtocolFilter(protocol);
   const first = nativeVaults.findIndex(matches);
   if (!matches(vault) && first !== -1) select(first);
 }
 const max=snapshot?vaultLimit(snapshot,action):0n,decimals=snapshot?(action==='redeem'?snapshot.shareDecimals:snapshot.assetDecimals):0;
 const unit=action==='redeem'?vault.symbol:vault.assetSymbol;
 function reset(){setAmount('');setReview(null);setMessage('');setHash(null);setFailed(false);}
 function select(index:number){setSelected(index);reset();}
 function setMode(next:VaultAction){setAction(next);reset();}
 async function begin(){if(lock.current)return;if(!owner){await wallet.connect();return}if(!snapshot){setFailed(true);setMessage('Vault reads must succeed before reviewing a transaction.');return}
 lock.current=true;setBusy(true);setFailed(false);setMessage('Reading the current vault preview…');setHash(null);
 try{setReview(await reviewVault(client,vault,owner,action,amount));setMessage('')}catch(e){setFailed(true);setMessage(executionError(e).message)}finally{lock.current=false;setBusy(false)}}
 async function submit(){if(lock.current||!review||!wallet.provider||!owner)return;const frozen=review;lock.current=true;setBusy(true);setReview(null);setFailed(false);setMessage('Verifying your wallet and network…');
 try{if(frozen.chainId!==vault.chainId||frozen.vault!==vault.address)throw Error('Selected vault changed. Review again.');if(wallet.chainId!==frozen.chainId)await wallet.switchChain(frozen.chainId);const tx=await trackToolFlow({client,provider:wallet.provider,owner,chainId:frozen.chainId,network:network.name,explorer:network.explorer,progress:setMessage},frozen.action==='deposit'?'Deposit into '+vault.name:'Withdraw from '+vault.name,ctx=>executeVault(ctx,frozen));setHash(tx);setMessage(frozen.action==='deposit'?'Deposit confirmed. Vault shares are in your wallet.':'Withdrawal confirmed. Underlying assets were sent to your wallet.');setAmount('');setRevision(n=>n+1)}catch(e){const error=executionError(e);setFailed(true);setMessage(error.message);setHash(error.hash??null);setRevision(n=>n+1)}finally{lock.current=false;setBusy(false)}}
 async function nextAction() {
   if(lock.current)return;
   if(owner&&wallet.chainId!==vault.chainId){
     lock.current=true;setBusy(true);
     try { await wallet.switchChain(vault.chainId);setFailed(false);setMessage(''); }
     catch(error){setFailed(true);setMessage(executionError(error).message);}
     finally{lock.current=false;setBusy(false);}
     return;
   }
   if(owner&&!snapshot&&rows?.[selected]?.error){setRevision(n=>n+1);return;}
   void begin();
 }
 return <ToolShell active="earn" title="Earn" subtitle="Compare onchain vaults across protocols and networks. Deposit, withdraw or redeem shares." account={wallet.account} onConnect={wallet.connect} wide hideContext>
 <div className="protocol-heading earn-list-heading"><div><h2>Available vaults</h2><p role="status">{visibleVaults.length} {visibleVaults.length === 1 ? 'vault' : 'vaults'}</p></div><button className="tool-secondary-button" disabled={busy || refreshing} aria-busy={refreshing} onClick={()=>setRevision(n=>n+1)}><RefreshCw size={16}/>{refreshing?'Reading vaults…':'Refresh vaults'}</button></div>
 <div className="earn-controls native-vault-filters"><label className="tool-field">Network<select aria-label="Filter vault network" value={networkFilter} disabled={busy} onChange={e=>filterVaults(e.target.value,protocolFilter)}><option value="all">All networks</option><option value="1">Ethereum</option><option value="8453">Base</option></select></label><label className="tool-field">Protocol<select aria-label="Filter vault protocol" value={protocolFilter} disabled={busy} onChange={e=>filterVaults(networkFilter,e.target.value)}><option value="all">All protocols</option>{availableProtocols.map(p=><option key={p}>{p}</option>)}</select></label></div>
 {!visibleVaults.length&&<p className="tool-alert" role="status">No vaults match these filters. Choose another network or protocol.</p>}
 <div className="earn-native-grid">{visibleVaults.map(({ v, index: i }) => {
   const row = rows?.[i];
   const snapshot = row?.snapshot;
   return <button key={v.chainId + ":" + v.address} type="button" className="tool-panel native-vault-card" aria-pressed={selected === i} disabled={busy} onClick={() => {
     select(i);
     requestAnimationFrame(() => {
       const panel = workspace.current;
       panel?.focus({ preventScroll: true });
       panel?.scrollIntoView({ block: 'nearest' });
     });
   }}>
     <div className="earn-vault-identity">
       <TokenIcon chainId={v.chainId} address={v.asset} name={v.assetSymbol} size={42}/>
       <div><h3>{v.name}</h3><span>{v.protocol} · {v.symbol}</span><span className="vault-network-label"><NetworkIcon id={v.chainId} name={vaultNetworks[v.chainId].name} size={16}/>{vaultNetworks[v.chainId].name}</span></div>
     </div>
     <div className="tool-key-figure">
       <span>Withdraw now</span>
       {snapshot?.wallet
         ? <strong>{shortNumber(snapshot.wallet.maxWithdraw,snapshot.assetDecimals)} {v.assetSymbol}</strong>
         : <span>{!wallet.account ? 'Connect wallet to check' : !row ? 'Reading vault…' : 'Unavailable'}</span>}
     </div>
     <div className="native-vault-metrics">
       <div><span>{v.rateMethod === 'morpho' ? '7-day realized APY' : 'Current annualized APY'}</span><strong>{snapshot?.apy == null ? (!row ? '—' : 'Unavailable') : `${snapshot.apy.toFixed(2)}%`}</strong></div>
       <div><span>Total assets</span><strong>{snapshot ? `${shortNumber(snapshot.totalAssets,snapshot.assetDecimals)} ${v.assetSymbol}` : '—'}</strong></div>
     </div>
     <div className="native-vault-position">
       <span>{selected === i ? <>Selected <Check size={14} aria-hidden="true"/></> : <>Manage <ArrowUpRight size={14} aria-hidden="true"/></>}</span>
     </div>
   </button>;
 })}</div>
 {visibleVaults.length>0&&<div ref={workspace} className="tool-grid earn-native-workspace" tabIndex={-1} role="region" aria-label={`Manage ${vault.name}`}>
 <section className="tool-panel"><div className="liquidity-panel-heading"><div><h2>{vault.name}</h2><p className="tool-section-copy">{vault.protocol} · {network.name} · {vault.assetSymbol} ↔ {vault.symbol}</p></div><TokenIcon chainId={vault.chainId} address={vault.address} name={vault.symbol} size={38}/></div>
 <TokenDetails address={vault.address} chainId={vault.chainId} symbol={vault.symbol}/>
 <div className="order-mode protocol-tab-group" role="group" aria-label="Vault action"><button aria-pressed={action==='deposit'} disabled={busy} onClick={()=>setMode('deposit')}><ArrowDownLeft size={16}/>Deposit</button><button aria-pressed={action==='withdraw'} disabled={busy} onClick={()=>setMode('withdraw')}><ArrowUpRight size={16}/>Withdraw</button><button aria-pressed={action==='redeem'} disabled={busy} onClick={()=>setMode('redeem')}>Redeem shares</button></div>
 <div className="liquidity-asset-card"><div><label htmlFor="vault-amount">{action==='deposit'?'Deposit amount':action==='withdraw'?'Withdraw assets':'Redeem shares'}</label><span className="liquidity-balance">{owner&&snapshot?.wallet?`Available: ${shortNumber(max,decimals)}`:owner?'Balance unavailable':'Connect to view available balance'}</span></div><div className="liquidity-asset-input"><input id="vault-amount" inputMode="decimal" value={amount} placeholder="0.0" disabled={busy} onChange={e=>setAmount(e.target.value)}/><span className="vault-token-label"><TokenIcon chainId={vault.chainId} address={action==='redeem'?vault.address:vault.asset} name={unit} size={28}/>{unit}</span></div><div className="liquidity-asset-bottom"><span>{action==='deposit'?'Receive vault shares':action==='withdraw'?'Receive exact underlying assets':'Receive underlying assets'}</span><button className="tool-secondary-button liquidity-max" disabled={busy||max===0n} onClick={()=>setAmount(formatUnits(max,decimals))}>MAX</button></div></div>
 {owner&&wallet.chainId!==vault.chainId&&<p className="tool-alert">Switch to {network.name} when continuing.</p>}{rows?.[selected]&& !snapshot&&<p className="tool-alert error" role="alert">Vault read unavailable. {rows?.[selected]?.error} <button type="button" className="tool-secondary-button" disabled={busy} onClick={()=>setRevision(n=>n+1)}>Retry vault read</button></p>}
 {owner&&snapshot?.wallet&&action!=='deposit'&&snapshot.wallet.maxRedeem<snapshot.wallet.shares&&<p className="tool-alert">Instant withdrawal liquidity is limited. Withdraw the available amount or use the official protocol for a liquidity request.</p>}
 {message&&<div className={`tool-alert ${failed?'error':hash&&!busy?'success':''}`} role="status">{message}{hash&&<a className="tx-link" href={network.explorer+hash} target="_blank" rel="noopener noreferrer">View transaction <ExternalLink size={13}/></a>}</div>}{wallet.error&&<p className="tool-alert error" role="alert">{wallet.error}</p>}
 <ToolAction hint={owner&&snapshot&&max===0n?(action==='deposit'?'No deposit capacity or spendable balance.':'No shares or assets are currently withdrawable.'):owner&&snapshot&&!amount.trim()?'Enter an amount to review.':undefined}>
 <button type="button" className="tool-primary" disabled={busy||(!!owner&&wallet.chainId===vault.chainId&&(snapshot?(max===0n||!amount.trim()):!rows?.[selected]?.error))} aria-busy={busy} onClick={()=>void nextAction()}>
 {busy?'Working…':!owner?'Connect wallet':wallet.chainId!==vault.chainId?'Switch to '+network.name:!snapshot?(rows?.[selected]?.error?'Retry vault read':'Reading vault…'):`Review ${action}`}
 </button></ToolAction>
 </section>
 <aside className="tool-panel"><h2 className="tool-section-title"><Landmark size={19}/>Your vault position</h2>{!rows?.[selected]?<Skeleton label="Reading vault"/>:<div className="position-preview"><span className="tool-section-copy">Underlying value</span><strong>{snapshot?.wallet?`${shortNumber(snapshot.wallet.position,snapshot.assetDecimals)} ${vault.assetSymbol}`:'—'}</strong><span>{snapshot?.wallet?`${shortNumber(snapshot.wallet.shares,snapshot.shareDecimals)} ${vault.symbol} shares`:owner?'Position data unavailable':'Connect your wallet to see holdings'}</span></div>}
 <dl className="review-list"><div><dt>{vault.rateMethod==='morpho'?'Realized APY · past 7 days':'Current APY'}</dt><dd>{snapshot?.apy==null?'Unavailable':`${snapshot.apy.toFixed(2)}% APY`}</dd></div><div><dt>Share conversion</dt><dd>{snapshot?`1 ${vault.symbol} ≈ ${shortNumber(snapshot.oneShare,snapshot.assetDecimals)} ${vault.assetSymbol}`:'Unavailable'}</dd></div><div><dt>Instant withdrawal limit</dt><dd>{snapshot?.wallet?`${shortNumber(snapshot.wallet.maxWithdraw,snapshot.assetDecimals)} ${vault.assetSymbol}`:'—'}</dd></div><div><dt>Approval</dt><dd>Exact deposit amount</dd></div></dl>
 <p>Variable yield, not guaranteed. Morpho rates are historical realized returns; curated lending vaults introduce collateral, curator and liquidity risk. Direct vault transactions use verified ERC-4626 methods; returned amounts can change until execution. Smart contract and asset risks apply.</p><a className="tool-secondary-button" href={vault.source} target="_blank" rel="noopener noreferrer">Official vault documentation <ExternalLink size={15}/></a></aside></div>}
 <section className="tool-panel protocol-secondary"><div className="protocol-heading"><div><h2>Vault discovery & funding</h2><p>Optional LI.FI directory and funding routes. Native vaults do not rely on this service.</p></div><button className="tool-secondary-button" aria-expanded={directoryOpen} aria-controls="earn-directory-content" onClick={()=>setDirectoryOpen(v=>!v)}>{directoryOpen?'Hide':'Explore'}</button></div><div id="earn-directory-content" hidden={!directoryOpen}>{directoryOpen&&<EarnDirectory owner={owner} onConnect={wallet.connect}/>}</div></section>
 <dialog ref={dialog} className="review-dialog" aria-labelledby="vault-review-title" onClose={()=>setReview(null)}><div className="review-dialog-head"><h2 id="vault-review-title">Review {review?.action??'vault action'}</h2><button aria-label="Close review" onClick={()=>setReview(null)}><X size={20}/></button></div>{review&&<><dl className="review-list"><div><dt>{review.action==='withdraw'?'Assets to receive':'Amount'}</dt><dd>{formatUnits(review.amount,review.action==='redeem'?review.shareDecimals:review.assetDecimals)} {review.action==='redeem'?vault.symbol:vault.assetSymbol}</dd></div><div><dt>{review.action==='withdraw'?'Estimated shares burned':'Estimated received'}</dt><dd>{formatUnits(review.output,review.action==='redeem'?review.assetDecimals:review.shareDecimals)} {review.action==='redeem'?vault.assetSymbol:vault.symbol}</dd></div>{review.sharesBefore!==undefined&&review.sharesAfter!==undefined&&<><div><dt>Shares before</dt><dd>{formatUnits(review.sharesBefore,review.shareDecimals)} {vault.symbol}</dd></div><div><dt>Estimated shares after</dt><dd>{formatUnits(review.sharesAfter,review.shareDecimals)} {vault.symbol}</dd></div></>}<div><dt>Receiver</dt><dd>{review.owner}</dd></div><div><dt>Network</dt><dd>{network.name}</dd></div><div><dt>Vault contract</dt><dd>{review.vault}</dd></div></dl><p className="tool-alert">The standard vault method has no on-chain minimum-output argument. We recheck the preview before signing; review the wallet transaction carefully.</p><div className="review-dialog-actions"><button className="tool-secondary-button" onClick={()=>setReview(null)}>Go back</button><button className="tool-primary" disabled={busy||owner!==review.owner} onClick={submit}>Continue to wallet</button></div></>}</dialog>
 </ToolShell>
}
function EarnDirectory({owner,onConnect}:{owner?:Address;onConnect:()=>unknown}){
 const [data,setData]=useState<Vault[]|null>(null),[error,setError]=useState(''),[query,setQuery]=useState(''),[protocol,setProtocol]=useState(''),[depositOnly,setDepositOnly]=useState(false),[selected,setSelected]=useState<Vault|null>(null),[revision,setRevision]=useState(0);
 useEffect(()=>{const controller=new AbortController();fetch('/api/earn?chainId=1',{signal:controller.signal}).then(async res=>{if(!res.ok)throw Error(res.status===401||res.status===403?'Provider authentication failed.':'Directory unavailable.');const body=await res.json();if(!Array.isArray(body.data))throw Error('Invalid directory data.');if(!controller.signal.aborted){setData(body.data.filter((v:Vault)=>v.chainId===1));setError('')}}).catch(e=>{if(!controller.signal.aborted)setError(executionError(e).message)});return()=>controller.abort()},[revision]);
 const visible=data?.filter(v=>(!protocol||v.protocol===protocol)&&(!depositOnly||depositAvailable(v))&&`${v.name} ${v.protocol} ${v.address}`.toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>Number(depositAvailable(b))-Number(depositAvailable(a))||(b.tvlUsd??-1)-(a.tvlUsd??-1));
 const money=(value:number|null)=>value==null||!Number.isFinite(value)?'Unavailable':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:'compact',maximumFractionDigits:2}).format(value);
 return <div className="earn-directory"><div className="earn-controls"><input type="search" aria-label="Search vaults" placeholder="Search vault or protocol" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="Vault protocol" value={protocol} onChange={e=>setProtocol(e.target.value)}><option value="">All protocols</option>{[...new Set(data?.map(v=>v.protocol)??[])].sort().map(name=><option key={name}>{name}</option>)}</select><button className="tool-secondary-button ui-choice" aria-pressed={depositOnly} onClick={()=>setDepositOnly(v=>!v)}>Deposit-ready</button><button className="tool-secondary-button" onClick={()=>{setData(null);setError('');setSelected(null);setRevision(n=>n+1)}}>Refresh directory</button></div>{error?<p className="tool-alert error">{error} The direct savings vaults above remain independent.</p>:!visible?<Skeleton label="Loading directory"/>:!visible.length?<div className="pool-status"><p>No matching vaults.</p><button className="tool-secondary-button" onClick={()=>{setQuery('');setProtocol('');setDepositOnly(false)}}>Clear filters</button></div>:<div className="earn-vault-list">{visible.map(v=><article className="tool-panel earn-vault-row" key={`${v.chainId}:${v.address}`}><div className="earn-vault-identity"><TokenIcon chainId={v.chainId} address={v.address} name={v.name}/><div><h3>{v.name}</h3><span>{v.protocol}</span></div></div><div className="earn-vault-metric"><span>APY</span><strong>{v.apyPercent==null?'—':`${v.apyPercent.toFixed(2)}%`}</strong></div><div className="earn-vault-metric"><span>TVL</span><strong>{money(v.tvlUsd)}</strong></div><span>{v.flagged?'Flagged':depositAvailable(v)?'Route eligible':'Discovery only'}</span><button className="tool-secondary-button" onClick={()=>setSelected(v)}>Review</button></article>)}</div>}{selected&&<div className="tool-panel vault-review"><h3>{selected.name}</h3><dl className="review-list"><div><dt>Contract</dt><dd>{selected.address}</dd></div><div><dt>Source updated</dt><dd>{selected.updatedAt?new Date(selected.updatedAt).toLocaleString():'Unavailable'}</dd></div></dl><p>{depositAvailable(selected)?'A provider route may be available. Review the exact recipient and quoted route.':'This record is flagged or is not eligible for the verified cross-chain deposit path.'}</p>{depositAvailable(selected)&&(owner?<FundedDestination key={owner} chainId={1} address={firstVault.address} recipient={owner}/>:<button className="tool-primary" onClick={onConnect}>Connect wallet to review route</button>)}</div>}</div>
}
