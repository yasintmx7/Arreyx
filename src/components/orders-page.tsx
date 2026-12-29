'use client';
import { NetworkIcon } from './token-icon';
import dynamic from 'next/dynamic';
import {Clock3,ListFilter} from 'lucide-react';
import {useCallback,useEffect,useMemo,useState} from 'react';
import type {CowSwapWidgetParams,CowSwapTheme,TradeType} from '@cowprotocol/widget-react';
import {CowWidgetEvents,type CowWidgetEventListeners} from '@cowprotocol/events';
import {ToolShell} from './tool-shell';
import {Skeleton} from './app-motion';
const CowSwapWidget=dynamic(()=>import('@cowprotocol/widget-react').then(module=>module.CowSwapWidget),{ssr:false,loading:()=> <Skeleton label="Loading order interface"/>});
type OrderStatus={id:string;chain:number;status:'posted'|'fulfilled'|'cancelled'|'expired'};
export function OrdersPage(){
 const[mode,setMode]=useState<'limit'|'advanced'>('limit');const[theme,setTheme]=useState<CowSwapTheme>('dark');const[load,setLoad]=useState<'loading'|'ready'|'error'|'slow'>('loading');const[retry,setRetry]=useState(0);const[orders,setOrders]=useState<OrderStatus[]>([]);
 useEffect(()=>{const sync=()=>setTheme(document.documentElement.dataset.theme==='light'?'light':'dark');sync();const observer=new MutationObserver(sync);observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});return()=>observer.disconnect();},[]);
 useEffect(()=>{const timer=setTimeout(()=>setLoad(previous=>previous==='loading'?'slow':previous),20_000);return()=>clearTimeout(timer);},[retry,mode]);
 const ready=useCallback(()=>{document.querySelector('.cow-widget-panel iframe')?.setAttribute('title','CoW Protocol order interface');setLoad('ready');},[]);const error=useCallback(()=>setLoad('error'),[]);
 const listeners=useMemo<CowWidgetEventListeners>(()=>{const record=(next:OrderStatus)=>setOrders(previous=>[next,...previous.filter(order=>order.id!==next.id)].slice(0,20));return[
 {event:CowWidgetEvents.ON_POSTED_ORDER,handler:payload=>record({id:payload.orderUid,chain:payload.chainId,status:'posted'})},
 {event:CowWidgetEvents.ON_FULFILLED_ORDER,handler:payload=>record({id:payload.order.uid,chain:payload.chainId,status:'fulfilled'})},
 {event:CowWidgetEvents.ON_CANCELLED_ORDER,handler:payload=>record({id:payload.order.uid,chain:payload.chainId,status:'cancelled'})},
 {event:CowWidgetEvents.ON_EXPIRED_ORDER,handler:payload=>record({id:payload.order.uid,chain:payload.chainId,status:'expired'})}];},[]);
 const params=useMemo<CowSwapWidgetParams>(()=>({appCode:'ArreyX',tradeType:mode as TradeType,enabledTradeTypes:['limit','advanced'] as TradeType[],chainId:1,theme,standaloneMode:true,disableCrossChainSwap:true,disableInfiniteApprove:true,disableTrade:{whenPriceImpactIsUnknown:true,whenPriceImpactIsHigherThan:10},hideLogo:true,rootStyle:{width:'100%',minHeight:'760px',borderRadius:'20px',overflow:'hidden'},cardStyle:{boxShadow:'none'},sounds:{postOrder:null,orderExecuted:null,orderError:null}}),[mode,theme]);
 return <ToolShell active="orders" title="Orders" subtitle="Your price. Your pace. Limit and time-weighted execution through CoW Protocol." wide>
 <div className="order-network"><NetworkIcon id={1} name="Ethereum"/> Ethereum</div><div className="order-mode" role="group" aria-label="Order type"><button className={mode==='limit'?'active':''} aria-pressed={mode==='limit'} onClick={()=>{if(mode!=='limit'){setMode('limit');setLoad('loading');}}}><ListFilter size={16}/>Limit order</button><button className={mode==='advanced'?'active':''} aria-pressed={mode==='advanced'} onClick={()=>{if(mode!=='advanced'){setMode('advanced');setLoad('loading');}}}><Clock3 size={16}/>TWAP order</button></div>
 <div className="tool-alert">Orders are signed by your wallet and submitted to CoW Protocol’s live orderbook. Exact approvals are enabled. Review the price, expiry and wallet request before signing.</div>
 {(load==='error'||load==='slow')&&<div className="tool-alert" role="status">{load==='error'?'The order interface could not load.':'The order interface is taking longer than expected.'}<button className="tool-secondary-button" onClick={()=>{setLoad('loading');setRetry(value=>value+1);}}>Retry interface</button></div>}
 <section className="cow-widget-panel" aria-label={mode==='limit'?'Limit order interface':'TWAP order interface'}>{load==='loading'&&<Skeleton label="Connecting to CoW Protocol"/>}<CowSwapWidget key={`${mode}-${retry}`} params={params} listeners={listeners} onReady={ready} onLoadingError={error}/></section>
 <section className="tool-panel order-history"><h2>Order timeline</h2><p>Events reported by CoW Protocol during this session. Open the widget’s orders view for earlier orders.</p>{!orders.length?<p>No order events received yet.</p>:<ol>{orders.map(order=><li key={order.id}><strong>{order.status==='posted'?'Signed & posted':order.status==='fulfilled'?'Filled':order.status==='cancelled'?'Cancelled':'Expired'}</strong><span>Chain {order.chain}</span><code>{order.id.slice(0,12)}…{order.id.slice(-6)}</code></li>)}</ol>}</section>
 </ToolShell>;
}
