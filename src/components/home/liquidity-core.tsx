'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowUpRight } from 'lucide-react';
import styles from './home.module.css';
import snapshot from './stock-registry-snapshot.json';

export type Asset = { id: string; name: string; symbol: string; deployments: { chainId: number; contractAddress: string }[] };
type Price = { bid: number; ask: number; halted: boolean; at: string };
export function StockLogo({asset}:{asset:Asset}) {
  const [failed, setFailed] = useState(false);
  const record = snapshot.assets.find(item => item.id === asset.id && item.deployments.some(d =>
    asset.deployments.some(a => a.chainId === d.chainId && a.contractAddress.toLowerCase() === d.contractAddress.toLowerCase())));
  return record?.logoUrl && !failed
    ? <Image src={record.logoUrl} alt="" width={24} height={24} unoptimized onError={() => setFailed(true)}/>
    : <b aria-hidden="true">{asset.symbol.slice(0,2)}</b>;
}
const featuredSymbols=['NVDA','AAPL','MSFT','GOOGL','GOOG','TSLA','AMZN','META'];
const stockRank=(symbol:string)=>{const i=featuredSymbols.indexOf(symbol.toUpperCase());return i<0?999:i;};
const chains = ['ethereum','arbitrum','base','optimism','polygon','avalanche'];

export function useCoreStocks() {
  const [assets,setAssets] = useState<Asset[]>(snapshot.assets);
  const [status,setStatus] = useState('loading');
  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      controller.abort();
      setStatus('snapshot');
    }, 12000);
    fetch('/api/stocks?resource=assets',{signal:controller.signal}).then(async r => {
      if (!r.ok) throw new Error('Registry unavailable');
      const body = await r.json();
      if (controller.signal.aborted) return;
      if (!Array.isArray(body.assets)) throw new Error('Invalid registry');
      setAssets(body.assets.filter((a: Asset) => a.id && a.symbol && a.deployments?.length).sort((a:Asset,b:Asset)=>stockRank(a.symbol)-stockRank(b.symbol)).slice(0,8));
      setStatus('ready');
    }).catch(() => { if (!controller.signal.aborted) setStatus('snapshot'); })
      .finally(() => window.clearTimeout(timeout));
    return () => { window.clearTimeout(timeout); controller.abort(); };
  },[]);
  return {assets,status};
}

export function LiquidityCore({assets}:{assets:Asset[]}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = canvas.current, stage = scene.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx || !stage) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0, visible = true, w = 0, h = 0, dpr = 1;
    const resize = () => {
      w = el.clientWidth; h = el.clientHeight; dpr = Math.min(devicePixelRatio,2);
      el.width = Math.round(w*dpr); el.height = Math.round(h*dpr);
    };
    const nodes=stage.querySelectorAll<HTMLElement>('[data-orbit]');
    const draw = (time:number) => {
      if (!w || !h) return;
      ctx.setTransform(dpr,0,0,dpr,0,0); ctx.clearRect(0,0,w,h);
      const t = reduced.matches ? 0 : time/1000;
      nodes.forEach(node=>{const stock=node.dataset.orbit==='stock';const i=Number(node.dataset.index);const count=Number(node.dataset.count);const angle=t*(stock?-.16:.22)+i*2*Math.PI/count;const rx=stock?Math.min(w/2-26,174):Math.min(w*.29,115);const ry=stock?Math.min(h*.41,176):Math.min(h*.27,110);const depth=.5+.5*Math.sin(angle);node.style.zIndex=String(Math.round(10+depth*10));node.style.transform='translate(-50%,-50%) translate('+Math.cos(angle)*rx+'px,'+Math.sin(angle)*ry+'px) scale('+(0.86+depth*.22)+')';});
      const radius = Math.min(w*.42,175), cycle = Math.floor(t/2), phase = (t%2)/2;
      const a = cycle*Math.PI/3, b = a+Math.PI*2/3;
      const point = (p:number) => {
        const q = p<.5 ? 1-p*2 : p*2-1, angle = p<.5?a:b;
        return [w/2+Math.cos(angle)*radius*q,h/2+Math.sin(angle)*radius*.65*q];
      };
      for(let i=0;i<65;i++){
        const x=((i*73.73)%997)/997*w, y=((i*131.37)%991)/991*h;
        ctx.fillStyle='#b6d9ff';ctx.globalAlpha=.12+.22*(.5+.5*Math.sin(t+i));ctx.fillRect(x,y,i%8===0?2:1,i%8===0?2:1);
      }
      const n=w<600?150:280;
      for(let i=0;i<n;i++){
        const p=phase-i/n*.32;
        if(p<0||p>1)continue;
        const [x,y]=point(p);
        const spread=Math.sin(i*2.399)*Math.sin(p*Math.PI)*5;
        ctx.fillStyle=i%3===0?'#f58fe8':i%3===1?'#79f5ff':'#b9a4ff';
        ctx.globalAlpha=(1-i/n)*.85;
        ctx.beginPath();ctx.arc(x+spread,y+Math.cos(i*2.399)*5,i%9===0?2:1,0,Math.PI*2);ctx.fill();
      }
      if(!reduced.matches){const [hx,hy]=point(phase);const glow=ctx.createRadialGradient(hx,hy,0,hx,hy,15);glow.addColorStop(0,'#eaffff');glow.addColorStop(.25,'#8cefffaa');glow.addColorStop(1,'transparent');ctx.globalAlpha=.9;ctx.fillStyle=glow;ctx.fillRect(hx-15,hy-15,30,30);}
      const burst=Math.max(0,1-Math.abs(phase-.5)*12);
      if(burst>0){ctx.globalAlpha=burst*.65;const g=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,110);g.addColorStop(0,'#d8ffff');g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.fillRect(w/2-110,h/2-110,220,220);}
      if(phase>.83){const [x,y]=point(1);ctx.globalAlpha=(1-phase)*3;ctx.strokeStyle='#a7faff';ctx.beginPath();ctx.arc(x,y,5+(phase-.83)*140,0,Math.PI*2);ctx.stroke();}
      ctx.globalAlpha=1;
    };
    const loop=(t:number)=>{draw(t);frame=requestAnimationFrame(loop);};
    const sync=()=>{cancelAnimationFrame(frame);const active=visible&&!document.hidden&&!reduced.matches;stage.dataset.running=String(active);if(active)frame=requestAnimationFrame(loop);else draw(0);};
    const observer=new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting??true;sync();});
    const sizeObserver=new ResizeObserver(()=>{resize();draw(0);});
    observer.observe(stage);sizeObserver.observe(el);resize();reduced.addEventListener('change',sync);document.addEventListener('visibilitychange',sync);sync();
    return ()=>{cancelAnimationFrame(frame);observer.disconnect();sizeObserver.disconnect();reduced.removeEventListener('change',sync);document.removeEventListener('visibilitychange',sync);};
  },[assets]);
  const stocks=assets.slice(0,4);
  return <div ref={scene} className={styles.coreScene} aria-hidden="true" onPointerMove={e=>{if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;const r=e.currentTarget.getBoundingClientRect();e.currentTarget.style.setProperty('--tilt-x',((e.clientY-r.top)/r.height-.5)*-12+'deg');e.currentTarget.style.setProperty('--tilt-y',((e.clientX-r.left)/r.width-.5)*12+'deg');}} onPointerLeave={e=>{e.currentTarget.style.setProperty('--tilt-x','0deg');e.currentTarget.style.setProperty('--tilt-y','0deg');}} onPointerUp={e=>{e.currentTarget.style.setProperty('--tilt-x','0deg');e.currentTarget.style.setProperty('--tilt-y','0deg');}}>
    <div className={styles.coreDepth}><div className={styles.coreHalo}/><div className={styles.coreOrb}/><div className={styles.coreRingThree}/><div className={styles.coreRing}>{chains.map((chain,i)=><span key={chain} data-orbit="chain" data-index={i} data-count={chains.length} style={{left:50+29*Math.cos(i*2*Math.PI/chains.length)+'%',top:50+26*Math.sin(i*2*Math.PI/chains.length)+'%'}}><Image src={'/home/networks/'+chain+'.svg'} alt="" width={28} height={28} unoptimized/></span>)}</div><div className={styles.stockRing}>{stocks.map((asset,i)=><span key={asset.id} data-orbit="stock" data-index={i} data-count={stocks.length} style={{left:50+41*Math.cos(i*2*Math.PI/stocks.length)+'%',top:50+42*Math.sin(i*2*Math.PI/stocks.length)+'%'}}><StockLogo asset={asset}/></span>)}</div><canvas ref={canvas} className={styles.coreCanvas}/></div>
  </div>;
}

function StockCard({asset, live}:{asset:Asset; live:boolean}) {
  const [prices,setPrices]=useState<Price[]>([]);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    if (!live) return;
    const controller=new AbortController();
    const d=asset.deployments[0];
    const load=async()=>{try{
      const q=new URLSearchParams({resource:'price',id:asset.id,chainId:String(d.chainId),address:d.contractAddress});
      const r=await fetch('/api/stocks?'+q,{signal:controller.signal});
      if(!r.ok)throw new Error('Price unavailable');
      const p:Price=await r.json();
      if(!Number.isFinite(p.bid)||!Number.isFinite(p.ask)||p.bid<=0||p.ask<=0||!Number.isFinite(Date.parse(p.at)))throw new Error('Invalid price');
      if(!controller.signal.aborted){setPrices(old=>[...old.filter(x=>x.at!==p.at),p].slice(-20));setFailed(false);}
    }catch{if(!controller.signal.aborted)setFailed(true);}};
    void load();const timer=setInterval(()=>{if(!document.hidden)void load();},60000);
    return()=>{controller.abort();clearInterval(timer);};
  },[asset, live]);
  const p=prices.at(-1);
  const values=prices.map(x=>(x.bid+x.ask)/2);
  const min=Math.min(...values),max=Math.max(...values);
  const name=asset.name.replace(/\s*[•·-]\s*Robinhood Token\s*$/i,'');
  const updated=p?new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit',timeZone:'UTC',hour12:false}).format(new Date(p.at)):null;
  return <article className={styles.stockCard}>
    <div className={styles.stockIdentity}><span className={styles.stockLogo}><StockLogo asset={asset}/></span><div><h3>{asset.symbol}</h3><small title={name}>{name}</small></div></div>
    <div className={styles.stockPrice}><strong>{live&&p&&!failed?new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(p.bid):'—'}</strong><small>{!live?'Live price unavailable':failed?'Unavailable':p?.halted?'Trading halted':p?'Issuer bid':'Loading price'}</small></div>
    {values.length>1&&!failed&&<svg viewBox="0 0 160 40" role="img" aria-label="Observed issuer midpoint prices"><polyline points={values.map((v,i)=>i*160/(values.length-1)+','+(35-(v-min)/Math.max(max-min,.000001)*30)).join(' ')} fill="none" stroke="#62e8f5" strokeWidth="2"/></svg>}
    <div className={styles.stockFooter}><small>{updated&&!failed?'Updated '+updated+' UTC':'Stock token'}</small><Link href={`/stocks?asset=${encodeURIComponent(asset.id)}&chain=${asset.deployments[0].chainId}&address=${encodeURIComponent(asset.deployments[0].contractAddress)}`} aria-label={'Explore stock tokens including '+asset.symbol}>Explore <ArrowUpRight size={14}/></Link></div>
  </article>;
}
export function CoreStocks({assets,status}:{assets:Asset[];status:string}) {
  return <div className={styles.stockSection}><div className={styles.stockGrid}>{assets.slice(0,4).map(asset=><StockCard key={asset.id} asset={asset} live={status==='ready'}/>)}</div>{status==='snapshot'&&<p role="status">Showing issuer registry records saved on {snapshot.retrievedAt.slice(0,10)}. Live prices are unavailable.</p>}{status==='loading'&&<p role="status">Checking the live issuer registry…</p>}{!assets.length&&<p role="status">{status==='loading'?'Loading verified stock tokens…':'No active stock tokens returned.'}</p>}<p>Stock tokens provide economic exposure, not direct ownership of shares or shareholder voting rights. Issuer, market, liquidity and smart contract risks apply. Trading depends on regional restrictions, wallet eligibility and provider availability. <Link href="/risk">Read risk disclosure.</Link></p></div>;
}
