'use client';

import Image from 'next/image';
import { useEffect, useRef, type CSSProperties } from 'react';

export const featuredNetworks = [
  { id: 1, name: 'Ethereum', logo: '/home/networks/ethereum.svg', x: 50, y: 10 },
  { id: 8453, name: 'Base', logo: '/home/networks/base.svg', x: 78, y: 24 },
  { id: 42161, name: 'Arbitrum', logo: '/home/networks/arbitrum.svg', x: 88, y: 58 },
  { id: 10, name: 'OP Mainnet', logo: '/home/networks/optimism.svg', x: 69, y: 85 },
  { id: 137, name: 'Polygon', logo: '/home/networks/polygon.svg', x: 31, y: 85 },
  { id: 56, name: 'BNB Chain', logo: '/home/networks/bsc.svg', x: 12, y: 58 },
  { id: 43114, name: 'Avalanche', logo: '/home/networks/avalanche.svg', x: 22, y: 24 },
] as const;

export function NetworkArt() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let onScreen = true;
    const update = () => element.dataset.motion = !document.hidden && onScreen && !reduced.matches ? 'running' : 'paused';
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; update(); }, { rootMargin: '80px' });
    observer?.observe(element);
    document.addEventListener('visibilitychange', update);
    reduced.addEventListener('change', update);
    update();
    return () => { observer?.disconnect(); document.removeEventListener('visibilitychange', update); reduced.removeEventListener('change', update); };
  }, []);
  return <div className="home-network-art" ref={root} data-motion="paused" aria-hidden="true">
    <div className="home-art-glow" />
    <div className="home-art-grid" />
    <div className="home-orbit home-orbit-outer" />
    <div className="home-orbit home-orbit-middle" />
    <div className="home-orbit home-orbit-inner" />
    <div className="home-orbit home-orbit-diagonal" />
    <div className="home-art-radar" />
    {featuredNetworks.map((network, index) => {
      const dx = network.x - 50, dy = network.y - 50;
      const ray = { '--ray-angle': `${Math.atan2(dy, dx) * 180 / Math.PI}deg`, '--ray-length': `${Math.hypot(dx, dy)}%`, '--delay': `${index * -0.59}s` } as CSSProperties;
      return <div key={network.id} className="home-art-ray" style={ray}><i><b/></i></div>;
    })}
    <div className="home-core">
      <div className="home-core-halo" />
      <div className="home-core-body"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M2 33 18 5h8L10 33zm20 0 6-11 11 11zM27 5h12L28 17z" fill="currentColor"/></svg><strong>Arrey<span>X</span></strong></div>
    </div>
    {featuredNetworks.map((network, index) => <div className="home-art-node" key={network.id} style={{ '--node-x': `${network.x}%`, '--node-y': `${network.y}%`, '--delay': `${index * -0.67}s` } as CSSProperties}>
      <div className="home-node-logo"><Image src={network.logo} alt="" width={48} height={48} unoptimized loading="eager" /></div>
      <span>{network.name}</span>
    </div>)}
    <span className="home-art-caption">Network ecosystem</span>
  </div>;
}
