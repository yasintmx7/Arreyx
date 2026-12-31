'use client';
import { NetworkIcon } from './token-icon';
import dynamic from 'next/dynamic';
import {Clock3,ExternalLink,ListFilter,RefreshCw} from 'lucide-react';
import {useCallback,useEffect,useMemo,useState} from 'react';
import type {CowSwapWidgetParams,CowSwapWidgetPalette,TradeType} from '@cowprotocol/widget-react';
import {CowWidgetEvents,type CowWidgetEventListeners} from '@cowprotocol/events';
import {NativeOrderPanel} from './native-order-panel';
import {useEvmWallet} from '@/hooks/use-evm-wallet';
import {ToolShell} from './tool-shell';
import {Skeleton} from './app-motion';
import { colors, radius } from '@/lib/design-tokens';
const CowSwapWidget=dynamic(()=>import('@cowprotocol/widget-react').then(module=>module.CowSwapWidget),{ssr:false,loading:()=> <Skeleton label="Loading order interface"/>});
type OrderStatus={id:string;chain:number;status:'posted'|'fulfilled'|'cancelled'|'expired'};
export function OrdersPage(){
 const wallet=useEvmWallet();
 const[mode,setMode]=useState<'limit'|'advanced'>('limit');const[load,setLoad]=useState<'loading'|'ready'|'error'|'slow'>('loading');const[retry,setRetry]=useState(0);const[orders,setOrders]=useState<OrderStatus[]>([]);
 useEffect(()=>{const timer=setTimeout(()=>setLoad(previous=>previous==='loading'?'slow':previous),20_000);return()=>clearTimeout(timer);},[retry,mode]);
 const ready=useCallback(()=>{document.querySelector('.cow-widget-panel iframe')?.setAttribute('title','CoW Protocol order interface');setLoad('ready');},[]);const error=useCallback(()=>setLoad('error'),[]);
 const listeners=useMemo<CowWidgetEventListeners>(()=>{const record=(next:OrderStatus)=>setOrders(previous=>[next,...previous.filter(order=>order.id!==next.id)].slice(0,20));return[
 {event:CowWidgetEvents.ON_POSTED_ORDER,handler:payload=>record({id:payload.orderUid,chain:payload.chainId,status:'posted'})},
 {event:CowWidgetEvents.ON_FULFILLED_ORDER,handler:payload=>record({id:payload.order.uid,chain:payload.chainId,status:'fulfilled'})},
 {event:CowWidgetEvents.ON_CANCELLED_ORDER,handler:payload=>record({id:payload.order.uid,chain:payload.chainId,status:'cancelled'})},
 {event:CowWidgetEvents.ON_EXPIRED_ORDER,handler:payload=>record({id:payload.order.uid,chain:payload.chainId,status:'expired'})}];},[]);
 const palette=useMemo<CowSwapWidgetPalette>(()=>({baseTheme:'dark',primary:colors.accent,background:colors.bg,paper:colors.surface,text:colors.text,danger:colors.danger,warning:colors.warning,alert:colors.warning,info:colors.muted,success:colors.positive}),[]);
 const params=useMemo<CowSwapWidgetParams>(()=>({appCode:'ArreyX',tradeType:mode as TradeType,enabledTradeTypes:['limit','advanced'] as TradeType[],chainId:1,theme:palette,standaloneMode:true,disableCrossChainSwap:true,disableInfiniteApprove:true,disableTrade:{whenPriceImpactIsUnknown:true,whenPriceImpactIsHigherThan:10},hideLogo:true,rootStyle:{width:'100%',height:'max(760px, 82dvh)',borderRadius:`${radius.card}px`,overflow:'hidden'},cardStyle:{boxShadow:'none'},sounds:{postOrder:null,orderExecuted:null,orderError:null}}),[mode,palette]);
 return <ToolShell active="orders" title="Orders" subtitle="Limit and time-weighted orders through CoW Protocol." account={wallet.account} onConnect={wallet.connect} wide>
 <div className="orders-top"><div className="order-mode" role="group" aria-label="Order type"><button className={mode==='limit'?'active':''} aria-pressed={mode==='limit'} onClick={()=>{if(mode!=='limit'){setMode('limit');setLoad('loading');}}}><ListFilter size={16}/>Limit</button><button className={mode==='advanced'?'active':''} aria-pressed={mode==='advanced'} onClick={()=>{if(mode!=='advanced'){setMode('advanced');setLoad('loading');}}}><Clock3 size={16}/>TWAP</button></div>{mode==='advanced'&&<div className="order-network"><NetworkIcon id={1} name="Ethereum" size={22}/> Ethereum starting network</div>}</div>
 {mode==='limit'?<NativeOrderPanel wallet={wallet}/>:<>
 <div className="orders-context"><div><strong>Spread an order over time</strong><p>Choose the token pair, duration and number of parts in the provider form. Orders are signed with your wallet in CoW Swap.</p></div><a className="tool-secondary-button" href="https://swap.cow.fi/" target="_blank" rel="noopener noreferrer">Open CoW Swap <ExternalLink size={15}/></a></div>
 {(load==='error'||load==='slow')&&<section className="tool-alert orders-provider-error" role="status"><div><strong>{load==='error'?'Order interface unavailable':'Order interface taking longer than expected'}</strong><p>Retry the embedded interface or open the official CoW Swap app. Check the provider’s order history before retrying a submitted order.</p></div><button className="tool-secondary-button" onClick={()=>{setLoad('loading');setRetry(value=>value+1);}}><RefreshCw size={15}/>Retry</button></section>}
 <section className="cow-widget-panel" aria-label="TWAP order interface" aria-busy={load==='loading'}><div className="order-widget-status" role="status"><span className={`order-status-dot ${load==='ready'?'ready':''}`}/>{load==='ready'?'CoW Protocol · Connected interface':load==='loading'?'Loading CoW Protocol…':load==='slow'?'Waiting for provider':'Provider unavailable'}</div>{load==='loading'&&<Skeleton label="Connecting to CoW Protocol"/>}<CowSwapWidget key={`${mode}-${retry}`} params={params} listeners={listeners} onReady={ready} onLoadingError={error}/></section>
 <section className="tool-panel order-history"><h2>Order timeline</h2><p>Events reported by CoW Protocol during this session. Open the widget’s orders view for earlier orders.</p>{!orders.length?<p>No order events received yet.</p>:<ol>{orders.map(order=><li key={order.id}><strong>{order.status==='posted'?'Signed & posted':order.status==='fulfilled'?'Filled':order.status==='cancelled'?'Cancelled':'Expired'}</strong><span>Chain {order.chain}</span><code>{order.id.slice(0,12)}…{order.id.slice(-6)}</code></li>)}</ol>}</section>
 </>}
 </ToolShell>;
}
