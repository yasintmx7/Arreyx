'use client';

import Link from 'next/link';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import localFont from 'next/font/local';
import { useEffect, useRef, useState } from 'react';
import { Activity, ChartNoAxesCombined, ArrowRight, ArrowUpRight, Check, ChevronDown, Droplets, Eye, GitBranch, ListFilter, Menu, PieChart, ShieldCheck, Wallet, X } from 'lucide-react';
import styles from './home/home.module.css';
import { LiquidityCore, CoreStocks, useCoreStocks, StockLogo, type Asset } from './home/liquidity-core';
import { useHomeMotion } from './home/use-home-motion';

const displayFont = localFont({ src: '../../public/home/fonts/space-grotesk-latin.woff2', weight: '400 700', variable: '--home-display', display: 'swap' });
const bodyFont = localFont({ src: '../../public/home/fonts/manrope-latin.woff2', weight: '400 800', variable: '--home-body', display: 'swap' });
const MarketChart = dynamic(() => import('./home/market-chart'), { ssr: false, loading: () => <ChartPlaceholder /> });

const networks = [
  { name: 'Ethereum', file: 'ethereum' }, { name: 'Arbitrum', file: 'arbitrum' },
  { name: 'Base', file: 'base' }, { name: 'OP Mainnet', file: 'optimism' },
  { name: 'Polygon', file: 'polygon' }, { name: 'Avalanche', file: 'avalanche' },
  { name: 'Solana', file: 'solana' }, { name: 'BNB Chain', file: 'bsc' },
];

const features = [
  { key: 'swap', title: 'Swap & Bridge', icon: ArrowRight, href: '/swap', copy: 'Find a route between the assets you want. Compare output and fees before you move.' },
  { key: 'stocks', title: 'Stock Markets', icon: ChartNoAxesCombined, href: '/stocks', copy: 'Discover verified tokenized equities, review issuer prices and explore eligible trading routes.' },
  { key: 'portfolio', title: 'Portfolio', icon: PieChart, href: '/portfolio', copy: 'See indexed balances and available prices across supported networks.' },
  { key: 'orders', title: 'Orders', icon: ListFilter, href: '/orders', copy: 'Set a limit or spread execution over time with CoW Protocol.' },
  { key: 'liquidity', title: 'Liquidity', icon: Droplets, href: '/liquidity', copy: 'Create and manage full-range Uniswap V3 positions on Ethereum and Base.' },
];

const faqs = [
  { question: 'Does ArreyX hold my assets?', answer: 'No. ArreyX is a self-custodial interface. Your wallet holds your assets and asks you to approve signatures and transactions. The protocols and contracts you interact with still carry risk.' },
  { question: 'Where do routes and market data come from?', answer: 'LI.FI supplies swap and bridge routes. CoW Protocol powers the Orders interface. Liquidity uses Uniswap V3, and pool market data comes from GeckoTerminal. Portfolio balances are indexed by Blockscout.' },
  { question: 'Which networks can I use?', answer: 'The exchange exposes supported EVM networks and Solana. Available assets and routes depend on LI.FI’s live catalog. Portfolio, Orders, and Liquidity each show the networks supported by their provider.' },
  { question: 'Why can the final output change?', answer: 'Prices, liquidity, network fees, and provider availability change. Review the minimum received, fees, approvals, recipient, and final wallet request before signing. A quote is an estimate, not a guarantee.' },
  { question: 'What should I check before approving a token?', answer: 'Check the network, exact token contract, spender contract, and approved amount. An allowance lets that spender transfer tokens up to the approved amount. Never share your recovery phrase or private key.' },
];

function Brand() {
  return <Link prefetch={false} className={styles.brand} href="/" aria-label="ArreyX home"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M2 33 18 5h8L10 33zm20 0 6-11 11 11zM27 5h12L28 17z" fill="currentColor" /></svg><span>Arrey<span className={styles.brandX}>X</span></span></Link>;
}

function NetworkLogo({ file, name, size = 28 }: { file: string; name: string; size?: number }) {
  return <Image src={`/home/networks/${file}.svg`} alt={name} width={size} height={size} unoptimized />;
}

function ChartPlaceholder() {
  return <div className={styles.chartLoading} role="status"><Activity size={25} /><strong>Loading live market data</strong><span>Price and volume come directly from GeckoTerminal.</span></div>;
}

function NetworkBackground() {
  return <div className={styles.networkBackground} data-network-background data-motion aria-hidden="true"><svg className={styles.networkDrift} viewBox="0 0 1200 700" fill="none">
    <path d="M20 115 180 75 310 180 460 100 660 170 850 60 1030 140 1190 80M-30 380 150 300 310 180 420 360 660 170 760 350 1030 140 1140 390M20 610 210 510 420 360 570 570 760 350 930 530 1140 390 1230 590M180 75 150 300 210 510M460 100 420 360M850 60 760 350M1030 140 930 530" />
    {[[180,75],[310,180],[460,100],[660,170],[850,60],[1030,140],[150,300],[420,360],[760,350],[1140,390],[210,510],[570,570],[930,530]].map(([cx,cy]) => <g key={cx}><circle cx={cx} cy={cy} r="9" /><circle cx={cx} cy={cy} r="2.5" /></g>)}
  </svg></div>;
}

function RouteCard({ stock }: { stock?: Asset }) {
  const [phase, setPhase] = useState(0);
  useEffect(() => { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; const timer = setInterval(() => { if (!document.hidden) setPhase(p => (p + 1) % 6); }, 3000); return () => clearInterval(timer); }, []);
  const stockExample = Boolean(stock && phase >= 3);
  return <div className={styles.heroVisual} data-motion>
    <svg className={styles.heroRoutes} viewBox="0 0 620 540" fill="none" aria-hidden="true">
      <path className={styles.routeTrack} d="M-20 90H140Q170 90 170 120V156Q170 186 200 186H590" />
      <path className={styles.routeTrack} d="M-10 400H92Q130 400 130 362V346Q130 308 168 308H448Q486 308 486 346V454Q486 484 516 484H640" />
      <path className={styles.routeTrack} d="M294-20V58Q294 90 326 90H544Q576 90 576 122V255Q576 287 608 287H660" />
      <path className={styles.routeFlow} d="M-20 90H140Q170 90 170 120V156Q170 186 200 186H590" />
      <path className={styles.routeFlowSecondary} d="M-10 400H92Q130 400 130 362V346Q130 308 168 308H448Q486 308 486 346V454Q486 484 516 484H640" />
      <circle cx="70" cy="90" r="5" /><circle cx="576" cy="225" r="5" /><circle cx="518" cy="484" r="5" />
    </svg>
    <span className={`${styles.floatingNode} ${styles.floatingNodeOne}`} aria-hidden="true"><NetworkLogo file="base" name="" size={25} /></span>
    <span className={`${styles.floatingNode} ${styles.floatingNodeTwo}`} aria-hidden="true"><NetworkLogo file="optimism" name="" size={24} /></span>
    <article className={styles.routeCard} aria-label="Illustrative route preview">
      <div className={styles.routeCardTop}><span><GitBranch size={14} /> ROUTE PREVIEW</span><span className={styles.exampleTag}>Example</span></div>
      <div className={styles.routeEndpoints}>
        <svg className={styles.endpointRoute} viewBox="0 0 320 150" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M58 51 C110 12 210 12 262 51" /><g className={styles.routeParticle}><circle r="10" fill="#a397ff" opacity=".12" /><circle r="6" fill="#a397ff" opacity=".22" /><circle r="2.8" fill="#e7e2ff" /></g></svg>
        <div><span className={styles.networkEmblem}>{stockExample ? <span>$</span> : <NetworkLogo file="ethereum" name="" size={30} />}</span><small>FROM</small><strong>{stockExample ? 'Crypto' : 'Ethereum'}</strong></div>
        <div className={styles.endpointConnector} aria-hidden="true"><span /><ArrowRight size={17} /><span /></div>
        <div><span className={`${styles.networkEmblem} ${styles.destinationEmblem}`}>{stockExample && stock ? <StockLogo asset={stock}/> : <NetworkLogo file="arbitrum" name="" size={30} />}</span><small>TO</small><strong>{stockExample ? stock?.symbol : 'Arbitrum'}</strong></div>
      </div>
      <div className={styles.routeProgress} aria-hidden="true"><span key={phase} style={{width: ((phase % 3 + 1)/3*100)+'%'}} /></div><div className={styles.routeSteps} data-phase={phase % 3}>
        <div className={styles.routeStep}><span className={styles.routeStepNumber}>01</span><div><strong>Compare routes</strong><small>See the available paths</small></div><GitBranch size={16} /></div>
        <div className={styles.routeStep}><span className={styles.routeStepNumber}>02</span><div><strong>Review the details</strong><small>Output, fees, and approvals</small></div><Eye size={16} /></div>
        <div className={styles.routeStep}><span className={styles.routeStepNumber}>03</span><div><strong>Confirm in your wallet</strong><small>You decide what gets signed</small></div><Wallet size={16} /></div>
      </div>
      <p className={styles.routeDisclaimer}>Example, not a live quote</p>
    </article>
    <div className={styles.visualCaption}><span /><span>Different networks. One clear route.</span></div>
  </div>;
}

function FeatureVisual({ kind, assets }: { kind: string; assets: Asset[] }) {
  return <div className={`${styles.featureVisual} ${styles[`visual_${kind}`]}`} aria-hidden="true">
    {kind === 'swap' && <><span className={styles.miniToken}><NetworkLogo file="ethereum" name="" size={23} /> ETH</span><span className={styles.swapArrows}><ArrowRight size={22} /><ArrowRight size={22} /></span><span className={styles.miniToken}><span className={styles.dollarToken}>$</span> USDC</span></>}
    {kind === 'bridge' && <><span className={styles.miniNetwork}><NetworkLogo file="ethereum" name="" size={26} /></span><svg viewBox="0 0 170 55" fill="none"><path d="M0 28H42Q56 28 56 14Q56 3 70 3H104Q118 3 118 17Q118 28 132 28H170" /><path d="M0 28H42Q56 28 56 41Q56 52 70 52H104Q118 52 118 39Q118 28 132 28H170" /></svg><span className={styles.miniNetwork}><NetworkLogo file="arbitrum" name="" size={26} /></span></>}
    {kind === 'stocks' && <div className={styles.featureStocks}>{assets.slice(0,3).map(asset=><span key={asset.id}><StockLogo asset={asset}/><small>{asset.symbol}</small></span>)}{!assets.length && <span>Verified stock catalog</span>}</div>}
    {kind === 'portfolio' && <><svg className={styles.portfolioOrbit} viewBox="0 0 90 90"><circle cx="45" cy="45" r="30" /><circle cx="45" cy="45" r="30" /><circle cx="45" cy="45" r="30" /></svg><div className={styles.portfolioLines}><i /><i /><i /></div></>}
    {kind === 'orders' && <><div className={styles.orderLines}><i /><i /><i /><i /></div><span className={styles.orderMarker}><Check size={14} /></span><span className={styles.orderLabel}>Your price. Your pace.</span></>}
    {kind === 'liquidity' && <><span className={styles.liquidityOrbit} /><span className={styles.liquidityOrbit} /><span className={styles.liquidityCore}><Droplets size={25} /></span></>}
  </div>;
}

export function HomePage() {
  const { assets, status } = useCoreStocks();
  const root = useRef<HTMLDivElement>(null);
  const marketSection = useRef<HTMLElement>(null);
  const menu = useRef<HTMLDialogElement>(null);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [chartVisible, setChartVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    const desktop = window.matchMedia('(min-width: 801px)');
    const closeOnDesktop = () => { if (desktop.matches) menu.current?.close(); };
    desktop.addEventListener('change', closeOnDesktop);
    return () => { window.removeEventListener('scroll', onScroll); desktop.removeEventListener('change', closeOnDesktop); };
  }, []);

  useHomeMotion(root);

  useEffect(() => {
    const section = marketSection.current;
    if (!section) return;
    if (!('IntersectionObserver' in window)) { const frame = requestAnimationFrame(() => setChartVisible(true)); return () => cancelAnimationFrame(frame); }
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) { setChartVisible(true); observer.disconnect(); } }, { rootMargin: '350px' });
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  function openMenu() { menu.current?.showModal(); setMenuOpen(true); }
  function closeMenu() { menu.current?.close(); }

  return <div ref={root} className={`${styles.landing} ${displayFont.variable} ${bodyFont.variable}`}>
    <a className={styles.skipLink} href="#home-content">Skip to content</a>
    <header className={`${styles.navbar} ${scrolled ? styles.navbarScrolled : ''}`}><div className={styles.navInner}>
      <Brand />
      <nav className={styles.desktopNav} aria-label="Homepage navigation"><a href="#features">Explore</a><a href="#market">Markets</a><a href="#stocks">Stocks</a><a href="#how-it-works">How it works</a><Link prefetch={false} href="/docs">Docs</Link></nav>
      <div className={styles.navActions}><Link prefetch={false} className={styles.navCta} href="/swap">Open app <ArrowUpRight size={16} /></Link><button ref={menuTrigger} className={styles.menuTrigger} aria-label="Open navigation" aria-haspopup="dialog" aria-expanded={menuOpen} aria-controls="home-mobile-menu" onClick={openMenu}><Menu size={21} /></button></div>
    </div></header>

    <dialog id="home-mobile-menu" ref={menu} className={styles.mobileMenu} aria-label="Homepage navigation" onClose={() => { setMenuOpen(false); menuTrigger.current?.focus(); }}>
      <div className={styles.mobileMenuTop}><span>Explore ArreyX</span><button onClick={closeMenu} aria-label="Close navigation"><X size={21} /></button></div>
      <nav><a href="#features" onClick={closeMenu}>Explore the app <ArrowUpRight size={17} /></a><a href="#stocks" onClick={closeMenu}>Stocks <ArrowUpRight size={17} /></a><a href="#market" onClick={closeMenu}>Live markets <ArrowUpRight size={17} /></a><a href="#how-it-works" onClick={closeMenu}>How it works <ArrowUpRight size={17} /></a><Link prefetch={false} href="/docs" onClick={closeMenu}>Documentation <ArrowUpRight size={17} /></Link><Link prefetch={false} href="/swap" onClick={closeMenu}>Open app <ArrowRight size={17} /></Link></nav>
    </dialog>

    <main id="home-content" className={styles.main}>
      <section className={`${styles.container} ${styles.hero}`} aria-labelledby="home-title" data-parallax-region>
        <NetworkBackground />
        <div className={styles.heroCopy} data-motion><h1 id="home-title" aria-label="Find your flow. Keep control."><span className={styles.headlineLine} aria-hidden="true">{['Find', 'your', 'flow.'].map((word, index) => <span className={styles.headlineWord} key={word} style={{ animationDelay: index * 90 + 'ms' }}>{word}{index < 2 ? '\u00a0' : ''}</span>)}</span><span className={`${styles.headlineLine} ${styles.headlineAccent}`} aria-hidden="true">{['Keep', 'control.'].map((word, index) => <span className={styles.headlineWord} key={word} style={{ animationDelay: (index + 3) * 90 + 'ms' }}>{word}{index === 0 ? '\u00a0' : ''}</span>)}</span></h1><p className={styles.heroDescription}>Crypto and tokenized stocks. Every move approved in your wallet.</p><div className={styles.heroActions}><Link prefetch={false} className={styles.primaryButton} href="/swap">Open ArreyX <ArrowUpRight size={18} /></Link></div></div>
        <LiquidityCore assets={assets} />
        <RouteCard stock={assets[0]} />
      </section>

      <section id="networks" className={styles.networkSection} aria-label="Supported networks" data-motion><div className={`${styles.container} ${styles.networkHeading}`}><p>Across the networks you use</p><Link prefetch={false} href="/docs/networks">Explore coverage <ArrowUpRight size={14} /></Link></div><div className={styles.marquee}><div className={styles.marqueeTrack}>{[0, 1].map(copy => <div className={styles.marqueeGroup} key={copy} aria-hidden={copy === 1 ? true : undefined}>{networks.map(network => <span className={styles.networkItem} key={network.name}><NetworkLogo file={network.file} name="" size={25} /><span>{network.name}</span></span>)}</div>)}</div></div></section>

      <section id="market" ref={marketSection} className={`${styles.container} ${styles.section}`} aria-labelledby="market-title" data-reveal>
        <div className={styles.sectionHeading}><div><p className={styles.eyebrow}>01 / LIVE MARKETS</p><h2 id="market-title">A pulse on liquidity.</h2><p>Real price and volume. A clearer view of the market.</p></div><Link prefetch={false} className={styles.textLink} href="/swap">Open trading <ArrowUpRight size={17} /></Link></div>
        <div className={styles.marketPanel}>{chartVisible ? <MarketChart /> : <ChartPlaceholder />}</div>
      </section>

      <section id="stocks" className={`${styles.container} ${styles.section}`} aria-labelledby="stocks-title" data-reveal><div className={styles.sectionHeading}><div><p className={styles.eyebrow}>02 / TOKENIZED MARKETS</p><h2 id="stocks-title">Stocks, onchain.</h2><p>Explore verified issuer deployments.</p></div><Link href="/stocks" className={styles.textLink}>Explore stocks <ArrowUpRight size={17}/></Link></div><CoreStocks assets={assets} status={status}/></section>

      <section id="features" className={`${styles.container} ${styles.section}`} aria-labelledby="features-title" data-reveal>
        <div className={styles.sectionHeading}><div><p className={styles.eyebrow}>03 / YOUR ONCHAIN TOOLKIT</p><h2 id="features-title">One interface.<br />Room for your next move.</h2></div><p className={styles.headingAside}>From a simple swap to a new liquidity position. Find the right tool, then make the call.</p></div>
        <div className={styles.featureGrid}>{features.map(feature => <Link prefetch={false} className={`${styles.featureCard} ${styles[`feature_${feature.key}`]}`} key={feature.key} href={feature.href} aria-label={`Open ${feature.title}`} data-motion data-spotlight><span className={styles.featureSpotlight} aria-hidden="true" /><div className={styles.featureTop}><feature.icon size={21} /><ArrowUpRight size={17} /></div><h3>{feature.title}</h3><p>{feature.copy}</p><FeatureVisual kind={feature.key} assets={assets} /><span className={styles.featureAction}>Open {feature.title.toLowerCase()} <ArrowRight size={14} /></span></Link>)}</div>
      </section>

      <section id="how-it-works" className={`${styles.container} ${styles.section} ${styles.howSection}`} aria-labelledby="how-title" data-reveal data-motion data-how-motion>
        <div className={styles.sectionHeading}><div><p className={styles.eyebrow}>04 / THE WAY THROUGH</p><h2 id="how-title">A clear path.<br />From quote to confirmation.</h2></div></div>
        <div className={styles.stepsGrid} data-step-track><div className={styles.stepsLine} aria-hidden="true"><span /></div>{[
          { number: '01', icon: Wallet, title: 'Connect your wallet', text: 'Choose a compatible wallet. Your assets stay with you.' },
          { number: '02', icon: GitBranch, title: 'Find your route', text: 'Choose your assets and compare the available output, fees, and route details.' },
          { number: '03', icon: ShieldCheck, title: 'Review. Then confirm.', text: 'Read the approval and transaction request. Sign only when you are ready.' },
        ].map(step => <div className={styles.step} key={step.number} data-how-step data-active="false"><span className={styles.stepIcon}><step.icon size={23} /></span><small>{step.number}</small><h3>{step.title}</h3><p>{step.text}</p></div>)}</div>
      </section>

      <section className={`${styles.container} ${styles.section} ${styles.custodySection}`} aria-labelledby="custody-title" data-reveal>
        <div className={styles.custodyIntro}><p className={styles.eyebrow}>05 / BUILT AROUND YOUR WALLET</p><h2 id="custody-title">Your wallet.<br />Your final word.</h2><p>ArreyX prepares the route. You decide what gets signed. No recovery phrases. No private keys. No transfer of control to the interface.</p><Link prefetch={false} className={styles.textLink} href="/risk">Understand the risks <ArrowUpRight size={16} /></Link></div>
        <div className={styles.signingList}><div><span><Wallet size={20} /></span><div><h3>Token approvals</h3><p>Review the token, spender, and amount. An allowance gives that contract permission to move tokens.</p></div></div><div><span><Eye size={20} /></span><div><h3>Transaction details</h3><p>Check the network, recipient, fees, slippage, and minimum received before you confirm.</p></div></div><div><span><ShieldCheck size={20} /></span><div><h3>Signatures and orders</h3><p>Read the terms, expiry, and wallet request. Self-custody still comes with protocol and token risks.</p></div></div></div>
        <div className={styles.providerSection}><p>THE INFRASTRUCTURE BEHIND THE INTERFACE</p><div className={styles.providerGrid}><a href="https://docs.li.fi/" target="_blank" rel="noopener noreferrer"><strong>LI.FI <ArrowUpRight size={13} /></strong><span>Swap & bridge routes</span></a><a href="https://docs.cow.fi/" target="_blank" rel="noopener noreferrer"><strong>CoW Protocol <ArrowUpRight size={13} /></strong><span>Limit & TWAP orders</span></a><a href="https://docs.uniswap.org/" target="_blank" rel="noopener noreferrer"><strong>Uniswap V3 <ArrowUpRight size={13} /></strong><span>Liquidity positions</span></a><a href="https://www.geckoterminal.com/" target="_blank" rel="noopener noreferrer"><strong>GeckoTerminal <ArrowUpRight size={13} /></strong><span>Pool market data</span></a></div></div>
      </section>

      <section id="faq" className={`${styles.container} ${styles.section} ${styles.faqSection}`} aria-labelledby="faq-title" data-reveal>
        <div><p className={styles.eyebrow}>06 / A LITTLE CLARITY</p><h2 id="faq-title">Before you<br />make a move.</h2><p className={styles.faqIntro}>A few things worth understanding.<br />More detail is in the <Link prefetch={false} href="/docs">docs</Link>.</p></div><div className={styles.faqList}>{faqs.map(faq => <details key={faq.question}><summary>{faq.question}<ChevronDown size={18} /></summary><p>{faq.answer}</p></details>)}</div>
      </section>

      <section className={`${styles.container} ${styles.finalCta}`} aria-labelledby="cta-title" data-reveal data-motion><svg className={styles.ctaRoutes} viewBox="0 0 1200 220" preserveAspectRatio="none" fill="none" aria-hidden="true">
        <path d="M-30 18H180Q230 18 230 65V85Q230 130 280 130H600" /><path d="M-30 205H300Q345 205 345 165Q345 130 390 130H600" /><path d="M1230 18H1020Q970 18 970 65V85Q970 130 920 130H600" /><path d="M1230 205H900Q855 205 855 165Q855 130 810 130H600" />
        <path className={styles.ctaFlow} d="M-30 18H180Q230 18 230 65V85Q230 130 280 130H600" /><path className={styles.ctaFlowSecondary} d="M1230 205H900Q855 205 855 165Q855 130 810 130H600" />
      </svg><p className={styles.eyebrow}>YOUR NEXT MOVE STARTS HERE</p><h2 id="cta-title">Take the route<br />that feels like yours.</h2><p>Explore the markets. Review the details. Keep control.</p><Link prefetch={false} className={styles.primaryButton} href="/swap">Open ArreyX <ArrowUpRight size={18} /></Link></section>
    </main>

    <footer className={styles.footer}><div className={`${styles.container} ${styles.footerMain}`}><div className={styles.footerBrand}><Brand /><p>Routes of liquidity.<br />Built around your wallet.</p><a href="https://github.com/yasintmx7/Arreyx" target="_blank" rel="noopener noreferrer">GitHub <ArrowUpRight size={14} /></a></div><nav aria-label="Product links"><h2>Explore</h2>{features.map(feature => <Link prefetch={false} key={feature.key} href={feature.href}>{feature.title}</Link>)}</nav><nav aria-label="Resources"><h2>Resources</h2><Link prefetch={false} href="/docs">Documentation</Link><Link prefetch={false} href="/risk">Risk disclosure</Link><Link prefetch={false} href="/support">Support</Link><a href="#faq">FAQ</a><Link prefetch={false} href="/docs/status">Service status</Link></nav></div><div className={`${styles.container} ${styles.footerBottom}`}><span>© {new Date().getFullYear()} ArreyX</span><span><Link prefetch={false} href="/privacy">Privacy</Link><Link prefetch={false} href="/terms">Terms</Link></span><p>Onchain activity involves risk. Review every wallet request.</p></div></footer>
  </div>;
}
