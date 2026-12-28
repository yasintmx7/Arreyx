'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import styles from './home.module.css';

type Asset = { id: string; name: string; symbol: string; deployments: { chainId: number; contractAddress: string }[] };
type Price = { bid: number; ask: number; halted: boolean; at: string };
const chains = ['ethereum','arbitrum','base','optimism','polygon','avalanche','solana','bsc'];

export function useCoreStocks() {
  const [assets,setAssets] = useState<Asset[]>([]);
  const [status,setStatus] = useState('loading');
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/stocks?resource=assets',{signal:controller.signal}).then(async r => {
      if (!r.ok) throw new Error('Registry unavailable');
      const body = await r.json();
      if (!Array.isArray(body.assets)) throw new Error('Invalid registry');
      setAssets(body.assets.filter((a: Asset) => a.id && a.symbol && a.deployments?.length).slice(0,8));
      setStatus('ready');
    }).catch(() => { if (!controller.signal.aborted) setStatus('error'); });
    return () => controller.abort();
  },[]);
  return {assets,status};
}

export function LiquidityCore({assets}:{assets:Asset[]}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0, visible = true;
    const draw = (time:number) => {
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(devicePixelRatio,1.5);
      if (el.width !== Math.round(w*dpr) || el.height !== Math.round(h*dpr)) { el.width=Math.round(w*dpr); el.height=Math.round(h*dpr); }
      ctx.setTransform(dpr,0,0,dpr,0,0);
      ctx.clearRect(0,0,w,h);
      const t = reduced.matches ? 0 : time/1000;
      const n = w<600?240:1000;
      const radius = Math.min(w,h)*.36;
      const route = Math.floor(t/3);
      for(let i=0;i<n;i++){
        const p = (i/n+t*.22)%1;
        const a = route*Math.PI/4;
        const b = a+Math.PI*.75;
        const x = p<.5 ? Math.cos(a)*radius*(1-p*2) : Math.cos(b)*radius*(p*2-1);
        const y = p<.5 ? Math.sin(a)*radius*(1-p*2) : Math.sin(b)*radius*(p*2-1);
        const swirl = Math.sin(i*2.399+t*2)*Math.sin(p*Math.PI)*radius*.18;
        ctx.fillStyle = i%3===0?'#ef72dc':i%3===1?'#63edff':'#a68aff';
        ctx.globalAlpha=.25+(i%7)/10;
        ctx.fillRect(w/2+x+swirl,h/2+y+Math.cos(i*2.399+t)*radius*.09, i%11===0?2:1, i%11===0?2:1);
      }
      ctx.globalAlpha=1;
    };
    const loop=(t:number)=>{draw(t);frame=requestAnimationFrame(loop);};
    const sync=()=>{cancelAnimationFrame(frame);if(visible&&!document.hidden&&!reduced.matches)frame=requestAnimationFrame(loop);else draw(0);};
    const observer=new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting??true;sync();});
    observer.observe(el); reduced.addEventListener('change',sync); document.addEventListener('visibilitychange',sync); sync();
    return ()=>{cancelAnimationFrame(frame);observer.disconnect();reduced.removeEventListener('change',sync);document.removeEventListener('visibilitychange',sync);};
  },[]);
  return <div className={styles.coreScene} aria-hidden="true"><div className={styles.coreOrb}/><canvas ref={canvas} className={styles.coreCanvas}/><div className={styles.coreRing}>{chains.map((chain,i)=><span key={chain} style={{left:50+46*Math.cos(i*Math.PI/4)+'%',top:50+46*Math.sin(i*Math.PI/4)+'%'}}><img src={'/home/networks/'+chain+'.svg'} alt="" width="28" height="28"/></span>)}</div>{assets.length>0&&<div className={styles.stockRing}>{assets.map((asset,i)=><span key={asset.id} style={{left:50+48*Math.cos(i*2*Math.PI/assets.length)+'%',top:50+48*Math.sin(i*2*Math.PI/assets.length)+'%'}}>{asset.symbol}</span>)}</div>}</div>;
}

function StockCard({asset}:{asset:Asset}) {
  const [prices,setPrices]=useState<Price[]>([]);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    const d=asset.deployments[0];
    const load=async()=>{try{
      const q=new URLSearchParams({resource:'price',id:asset.id,chainId:String(d.chainId),address:d.contractAddress});
      const r=await fetch('/api/stocks?'+q,{signal:controller.signal});
      if(!r.ok)throw new Error('Price unavailable');
      const p:Price=await r.json();
      if(!Number.isFinite(p.bid)||!Number.isFinite(p.ask)||p.bid<=0||p.ask<=0)throw new Error('Invalid price');
      if(!controller.signal.aborted){setPrices(old=>[...old.filter(x=>x.at!==p.at),p].slice(-20));setFailed(false);}
    }catch{if(!controller.signal.aborted)setFailed(true);}};
    void load();const timer=setInterval(()=>{if(!document.hidden)void load();},60000);
    return()=>{controller.abort();clearInterval(timer);};
  },[asset]);
  const p=prices.at(-1);
  const values=prices.map(x=>(x.bid+x.ask)/2);
  const min=Math.min(...values),max=Math.max(...values);
  return <article className={styles.stockCard}><small>{asset.symbol}</small><h3>{asset.name}</h3><strong>{p&&!failed?new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(p.bid):'—'}</strong><small>{failed?'Price unavailable':p?.halted?'Trading halted':p?'Issuer bid · '+p.at:'Loading issuer price'}</small>{values.length>1&&!failed?<svg viewBox="0 0 160 40" role="img" aria-label="Observed issuer midpoint prices"><polyline points={values.map((v,i)=>i*160/(values.length-1)+','+(35-(v-min)/Math.max(max-min,.000001)*30)).join(' ')} fill="none" stroke="#62e8f5" strokeWidth="2"/></svg>:<small>Awaiting price history</small>}<Link href="/stocks">View trade availability ↗</Link></article>;
}
export function CoreStocks({assets,status}:{assets:Asset[];status:string}) {
  return <div className={styles.stockSection}><div className={styles.stockGrid}>{assets.slice(0,4).map(asset=><StockCard key={asset.id} asset={asset}/>)}</div>{!assets.length&&<p role="status">{status==='loading'?'Loading verified stock tokens…':status==='error'?'Stock registry unavailable.':'No active stock tokens returned.'}</p>}<p>Stock tokens provide economic exposure, not direct ownership of shares or shareholder voting rights. Issuer, market, liquidity and smart contract risks apply. Trading depends on regional restrictions, wallet eligibility and provider availability. <Link href="/risk">Read risk disclosure.</Link></p></div>;
}
