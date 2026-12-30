'use client';
import { useEffect, useRef } from 'react';
import Image from 'next/image';
import styles from './home.module.css';

const chains = ['ethereum','arbitrum','base','optimism','polygon','avalanche','solana','bsc'];

export function LiquidityCore() {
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
      nodes.forEach(node=>{const i=Number(node.dataset.index);const count=Number(node.dataset.count);const angle=t*.22+i*2*Math.PI/count;const rx=Math.min(w*.36,145);const ry=Math.min(h*.33,140);const depth=.5+.5*Math.sin(angle);node.style.zIndex=String(Math.round(10+depth*10));node.style.transform='translate(-50%,-50%) translate('+Math.cos(angle)*rx+'px,'+Math.sin(angle)*ry+'px) scale('+(0.86+depth*.22)+')';});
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
  },[]);
  return <div ref={scene} className={styles.coreScene} aria-hidden="true" onPointerMove={e=>{if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;const r=e.currentTarget.getBoundingClientRect();e.currentTarget.style.setProperty('--tilt-x',((e.clientY-r.top)/r.height-.5)*-12+'deg');e.currentTarget.style.setProperty('--tilt-y',((e.clientX-r.left)/r.width-.5)*12+'deg');}} onPointerLeave={e=>{e.currentTarget.style.setProperty('--tilt-x','0deg');e.currentTarget.style.setProperty('--tilt-y','0deg');}} onPointerUp={e=>{e.currentTarget.style.setProperty('--tilt-x','0deg');e.currentTarget.style.setProperty('--tilt-y','0deg');}}>
    <div className={styles.coreDepth}><div className={styles.coreHalo}/><div className={styles.coreOrb}/><div className={styles.coreRingThree}/><div className={styles.coreRing}>{chains.map((chain,i)=><span key={chain} data-orbit="chain" data-index={i} data-count={chains.length} style={{left:50+29*Math.cos(i*2*Math.PI/chains.length)+'%',top:50+26*Math.sin(i*2*Math.PI/chains.length)+'%'}}><Image src={'/home/networks/'+chain+'.svg'} alt="" width={28} height={28} unoptimized/></span>)}</div><canvas ref={canvas} className={styles.coreCanvas}/></div>
  </div>;
}
