'use client';
import dynamic from 'next/dynamic';
import { Clock3, ExternalLink, ListFilter, RefreshCw, ShieldCheck, Wallet, ArrowRight } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CowSwapWidgetParams, CowSwapWidgetPalette, TradeType, EthereumProvider } from '@cowprotocol/widget-react';
import { CowWidgetEvents, type CowWidgetEventListeners } from '@cowprotocol/events';
import { NativeOrderPanel } from './native-order-panel';
import { NetworkIcon } from './token-icon';
import { useEvmWallet } from '@/hooks/use-evm-wallet';
import { ToolShell } from './tool-shell';
import { Skeleton } from './app-motion';
import { colors, radius } from '@/lib/design-tokens';
import { orderNetworks, type OrderChain } from '@/lib/native-orders';

const CowSwapWidget = dynamic(() => import('@cowprotocol/widget-react').then(module => module.CowSwapWidget), { ssr: false, loading: () => <Skeleton label="Loading order interface"/> });
type OrderStatus = { id:string; chain:number; status:'posted'|'fulfilled'|'cancelled'|'expired' };
type WalletState = ReturnType<typeof useEvmWallet>;
const twapTradeType = 'advanced' as TradeType;
const palette:CowSwapWidgetPalette = {baseTheme:'dark',primary:colors.accent,background:colors.bg,paper:colors.surface,text:colors.text,danger:colors.danger,warning:colors.warning,alert:colors.warning,info:colors.muted,success:colors.positive};

// Open the provider's actual advanced-order form (not its default swap page).
export function twapProviderLink(chain:OrderChain) {return `https://swap.cow.fi/#/${chain}/advanced/${orderNetworks[chain].tokens[0]}/${orderNetworks[chain].tokens[1]}?theme=dark`;}

function TwapFrame({chainId,provider,listeners,onRetry}:{chainId:OrderChain;provider?:EthereumProvider;listeners:CowWidgetEventListeners;onRetry:()=>void}){
 const [load,setLoad]=useState<'loading'|'ready'|'error'|'slow'>('loading');
 const root=useRef<HTMLElement>(null);
 useEffect(()=>{const timer=setTimeout(()=>setLoad(previous=>previous==='loading'?'slow':previous),18000);return()=>clearTimeout(timer)},[]);
 const ready=useCallback(()=>{setLoad('ready');root.current?.querySelector('iframe')?.setAttribute('title','CoW Protocol TWAP order interface')},[]);
 const error=useCallback(()=>setLoad('error'),[]);
 useEffect(()=>{const target=root.current;if(!target)return;const observe=new MutationObserver(()=>target.querySelector('iframe')?.setAttribute('title','CoW Protocol TWAP order interface'));observe.observe(target,{childList:true,subtree:true});return()=>observe.disconnect()},[]);
 const params=useMemo<CowSwapWidgetParams>(()=>({
   appCode:'ArreyX',baseUrl:'https://swap.cow.fi',tradeType:twapTradeType,enabledTradeTypes:[twapTradeType],chainId,
   sell:{asset:orderNetworks[chainId].tokens[0]},buy:{asset:orderNetworks[chainId].tokens[1]},theme:palette,
   standaloneMode:!provider,disableCrossChainSwap:true,disableInfiniteApprove:true,hideLogo:true,
   disableTrade:{whenPriceImpactIsUnknown:true,whenPriceImpactIsHigherThan:10},
   rootStyle:{width:'100%',height:'var(--twap-frame-height, 740px)',borderRadius:`${radius.card}px`,overflow:'hidden'},
   cardStyle:{boxShadow:'none'},sounds:{postOrder:null,orderExecuted:null,orderError:null}
 }),[chainId,provider]);
 return <section ref={root} className="cow-widget-panel twap-frame" data-state={load} aria-label="TWAP order interface" aria-busy={load==='loading'}>
   <div className="order-widget-status" role="status"><span className={`order-status-dot ${load==='ready'?'ready':''}`}/>{load==='ready'?'CoW Protocol · Interface ready':load==='loading'?'Connecting to CoW Protocol…':load==='slow'?'Waiting for provider':'Embedded interface unavailable'}</div>
   {(load==='error'||load==='slow')&&<div className="twap-recovery"><strong>{load==='error'?'Unable to load the embedded order form':'The provider is taking longer than expected'}</strong><p>Retry the embedded form or open the same TWAP market on CoW Swap. If you already submitted a schedule, inspect its status before retrying.</p><div><button type="button" className="tool-secondary-button" onClick={onRetry}><RefreshCw size={15}/> Retry</button><a href={twapProviderLink(chainId)} target="_blank" rel="noopener noreferrer" className="tool-secondary-button">Open TWAP <ExternalLink size={15}/></a></div></div>}
   {load==='loading'&&<Skeleton label="Connecting to CoW Protocol"/>}
   {load!=='error'&&<div className="twap-provider-frame" aria-hidden={load!=='ready'}><CowSwapWidget params={params} provider={provider} listeners={listeners} onReady={ready} onLoadingError={error} enableSafeSdkBridge={false}/></div>}
 </section>
}

function TwapWorkspace({wallet}:{wallet:WalletState}){
 const [chainId,setChainId]=useState<OrderChain>(1);
 const [retry,setRetry]=useState(0);
 const [standalone,setStandalone]=useState(false);
 const [orders,setOrders]=useState<OrderStatus[]>([]);
 // A wallet connected by the host can be passed directly to the official provider bridge.
 // Only use providers with subscription cleanup; otherwise CoW connects in standalone mode.
 const injected=wallet.account&&wallet.provider?.on&&wallet.provider.removeListener?wallet.provider:undefined;
 const provider=standalone?undefined:injected as EthereumProvider|undefined;
 const frameKey=`${chainId}:${provider?wallet.account?.toLowerCase():'standalone'}:${retry}`;
 const listeners=useMemo<CowWidgetEventListeners>(()=>{const record=(next:OrderStatus)=>setOrders(previous=>[next,...previous.filter(order=>order.id!==next.id||order.chain!==next.chain)].slice(0,20));return[
  {event:CowWidgetEvents.ON_POSTED_ORDER,handler:payload=>record({id:payload.orderUid,chain:payload.chainId,status:'posted'})},
  {event:CowWidgetEvents.ON_FULFILLED_ORDER,handler:payload=>record({id:payload.order.uid,chain:payload.chainId,status:'fulfilled'})},
  {event:CowWidgetEvents.ON_CANCELLED_ORDER,handler:payload=>record({id:payload.order.uid,chain:payload.chainId,status:'cancelled'})},
  {event:CowWidgetEvents.ON_EXPIRED_ORDER,handler:payload=>record({id:payload.order.uid,chain:payload.chainId,status:'expired'})}];},[]);
 return <>
  <div className="tool-panel twap-toolbar">
   <div className="twap-toolbar-info"><span className="twap-icon"><Clock3 size={24}/></span><div><h2>Time-weighted orders</h2><p>One wallet-authorized schedule, multiple eligible execution windows.</p></div></div>
   <div className="twap-toolbar-controls"><label className="tool-field">Starting network<select aria-label="TWAP network" value={chainId} onChange={e=>{const requested=Number(e.target.value);if(Object.hasOwn(orderNetworks,requested))setChainId(requested as OrderChain)}}>{Object.entries(orderNetworks).map(([id,network])=><option key={id} value={id}>{network.name}</option>)}</select></label><a className="tool-secondary-button" href={twapProviderLink(chainId)} target="_blank" rel="noopener noreferrer">Open in CoW Swap <ExternalLink size={15}/></a></div>
  </div>
  <div className="twap-workspace">
   <div className="twap-form-column">
    <div className="tool-panel twap-wallet"><div><Wallet size={19}/><div><strong>{provider?'Using connected wallet':'Provider wallet connection'}</strong><p>{provider?`Connected · ${wallet.account?.slice(0,6)}…${wallet.account?.slice(-4)}`:'Connect inside CoW Swap or use your injected wallet here.'}</p></div></div>{injected?<button className="tool-secondary-button" onClick={()=>setStandalone(v=>!v)}>{provider?'Use provider wallet':'Use connected wallet'}</button>:<button className="tool-secondary-button" onClick={()=>void wallet.connect()}>Use app wallet</button>}</div>
    {wallet.error&&<p className="tool-alert error" role="status">{wallet.error} You can still use the provider’s own wallet connection.</p>}
    {provider&&wallet.chainId!==chainId&&<p className="tool-alert">The widget may request a switch to {orderNetworks[chainId].name}. Confirm the network in your wallet.</p>}
    <TwapFrame key={frameKey} chainId={chainId} provider={provider} listeners={listeners} onRetry={()=>setRetry(v=>v+1)}/>
   </div>
   <aside className="tool-panel twap-guide">
    <div className="protocol-heading"><h2>Execution schedule</h2><NetworkIcon id={chainId} name={orderNetworks[chainId].name} size={30}/></div>
    <div className="twap-schedule-illustration"><div className="twap-schedule-caps"><span>Start</span><span>End</span></div><div className="twap-slices" aria-hidden="true">{[1,2,3,4].map(n=><span key={n}><i/>{n}</span>)}</div><p>Example · four equal execution windows</p></div>
    <ol className="twap-steps"><li><span>1</span><div><strong>Choose a market</strong><p>Select your ERC-20 pair and amount using the provider form.</p></div></li><li><span>2</span><div><strong>Set the schedule</strong><p>Choose duration, parts and minimum received. Check the provider’s network availability and minimum part size.</p></div></li><li><span>3</span><div><strong>Review and authorize</strong><p>Review any approval and setup transaction in your wallet. A configured schedule is not an immediate fill.</p></div></li></ol>
    <div className="tool-alert"><ShieldCheck size={18}/> Scheduled parts can expire unfilled. Funds and required allowance must remain available; use the provider’s order history to track or cancel the parent schedule.</div>
    <a className="tool-secondary-button" href="https://docs.cow.fi/cow-protocol/tutorials/cow-swap/twap" target="_blank" rel="noopener noreferrer">TWAP documentation <ArrowRight size={16}/></a>
   </aside>
  </div>
  <section className="tool-panel order-history"><div className="positions-heading"><div><h2>Order events</h2><p>Events delivered by the embedded provider in this session, not a complete schedule history.</p></div><a className="tool-secondary-button" href={twapProviderLink(chainId)} target="_blank" rel="noopener noreferrer">Manage schedules <ExternalLink size={15}/></a></div>{!orders.length?<p className="positions-empty">No provider order events received yet. Earlier and externally submitted schedules are available in CoW Swap.</p>:<ol>{orders.map(order=><li key={order.chain+':'+order.id}><strong>{order.status==='posted'?'Posted':order.status==='fulfilled'?'Filled':order.status==='cancelled'?'Cancelled':'Expired'}</strong><span>Chain {order.chain}</span><code>{order.id.slice(0,12)}…{order.id.slice(-6)}</code></li>)}</ol>}</section>
 </>
}

export function OrdersPage(){
 const wallet=useEvmWallet();
 const [mode,setMode]=useState<'limit'|'advanced'>('limit');
 return <ToolShell active="orders" title="Orders" subtitle="Limit and time-weighted orders through CoW Protocol." account={wallet.account} onConnect={wallet.connect} wide hideContext>
  <div className="orders-top"><div className="order-mode" role="group" aria-label="Order type"><button className={mode==='limit'?'active':''} aria-pressed={mode==='limit'} onClick={()=>setMode('limit')}><ListFilter size={16}/>Limit</button><button className={mode==='advanced'?'active':''} aria-pressed={mode==='advanced'} onClick={()=>setMode('advanced')}><Clock3 size={16}/>TWAP</button></div></div>
  {mode==='limit'?<NativeOrderPanel wallet={wallet}/>:<TwapWorkspace wallet={wallet}/>}
 </ToolShell>
}
