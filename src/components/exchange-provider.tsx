'use client';
import { useEffect,useState } from 'react';
import Link from 'next/link';
import { LiveExchange } from './live-exchange';
import { StockDetail,type Stock } from './stocks-page';
import { ToolShell } from './tool-shell';
import { useEvmWallet } from '@/hooks/use-evm-wallet';
import { useChainCatalog } from '@/hooks/use-chain-catalog';
import { stocksEnabled } from '@/lib/feature-flags';
function StockExchange({query}:{query:string}) {
 const wallet=useEvmWallet(),catalog=useChainCatalog();
 const [result,setResult]=useState<{asset:Stock;chainId:number;address:string;executionEnabled:boolean}|null>(null);
 const [error,setError]=useState('');
 useEffect(()=>{const controller=new AbortController();const p=new URLSearchParams(query);const chainId=Number(p.get('chainId')),address=p.get('address')??'';
 if(!stocksEnabled||!/^0x[a-fA-F0-9]{40}$/.test(address)||!Number.isSafeInteger(chainId)){setError('Invalid or disabled stock selection.');return;}
 fetch('/api/stocks?resource=assets',{signal:controller.signal}).then(async r=>{if(!r.ok)throw Error('Stock registry unavailable.');const body=await r.json();const asset=(body.assets as Stock[]).find(a=>a.id===p.get('stock')&&a.deployments.some(d=>d.chainId===chainId&&d.contractAddress.toLowerCase()===address.toLowerCase()));if(!asset)throw Error('Stock deployment is no longer verified.');if(!controller.signal.aborted)setResult({asset,chainId,address,executionEnabled:body.executionEnabled===true});}).catch(e=>{if(!controller.signal.aborted)setError(String(e.message));});return()=>controller.abort();},[query]);
 const supported=result&&catalog.chains.some(c=>c.id===result.chainId&&c.chainType==='EVM'&&c.mainnet!==false);
 return <ToolShell active="swap" title="Swap & Bridge" subtitle="Crypto and tokenized stocks" account={wallet.account} onConnect={()=>{wallet.connect();}} wide><div className="stock-trade-nav"><Link href="/stocks">← All stocks</Link><Link href="/swap">Crypto swap</Link></div>{wallet.error&&<p role="alert">{wallet.error}</p>}{error?<p role="alert">{error}</p>:result&&supported?<StockDetail {...result} account={wallet.account}/>:<p role="status">Checking verified stock deployment and network availability…</p>}</ToolShell>;
}
export function ExchangePage({ view }: { view: 'swap' | 'bridge' }) {
 const [query,setQuery]=useState<string|null>(null);
 useEffect(()=>{const p=new URLSearchParams(window.location.search);setQuery(p.has('stock')?p.toString():'');},[]);
 if(query===null)return null;
 return view==='swap'&&query?<StockExchange query={query}/>:<LiveExchange initialView={view}/>;
}
