'use client';

import Link from 'next/link';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import localFont from 'next/font/local';
import { useEffect, useRef, useState } from 'react';
import { Activity, Check, ArrowDown, ArrowDownUp, ArrowRight, ArrowUpRight, ChevronDown, Droplets, GitBranch, ListFilter, Menu, ShieldCheck, X } from 'lucide-react';
import styles from './home/home.module.css';
import { WalletHeaderControl } from './wallet-header-control';

const displayFont = localFont({ src: '../../public/home/fonts/space-grotesk-latin.woff2', weight: '400 700', variable: '--home-display', display: 'swap' });
const bodyFont = localFont({ src: '../../public/home/fonts/manrope-latin.woff2', weight: '400 800', variable: '--home-body', display: 'swap' });
const MarketChart = dynamic(() => import('./home/market-chart'), { ssr: false, loading: () => <ChartPlaceholder /> });
const nativeToken = '0x0000000000000000000000000000000000000000';
const networks = [
  { name: 'Ethereum', file: 'ethereum' }, { name: 'Arbitrum', file: 'arbitrum' },
  { name: 'Base', file: 'base' }, { name: 'OP Mainnet', file: 'optimism' },
  { name: 'Polygon', file: 'polygon' }, { name: 'Avalanche', file: 'avalanche' },
  { name: 'Solana', file: 'solana' }, { name: 'BNB Chain', file: 'bsc' },
];
const destinations = [
  { name: 'Arbitrum', file: 'arbitrum', chainId: 42161, label: 'ARB' },
  { name: 'Base', file: 'base', chainId: 8453, label: 'Base' },
  { name: 'OP Mainnet', file: 'optimism', chainId: 10, label: 'OP' },
];
const features = [
  { title: 'Swap & bridge', icon: ArrowDownUp, href: '/swap', copy: 'Find available routes for assets on supported networks.', detail: 'LI.FI' },
  { title: 'Limit & TWAP orders', icon: ListFilter, href: '/orders', copy: 'Set a target price or spread an order over time.', detail: 'CoW Protocol' },
  { title: 'Provide liquidity', icon: Droplets, href: '/liquidity', copy: 'Create and manage full-range positions on Ethereum and Base.', detail: 'Uniswap V3' },
  { title: 'Token safety', icon: ShieldCheck, href: '/safety', copy: 'Inspect token risk data and check or revoke an exact token allowance.', detail: 'GoPlus & RPC' },
];
const faqs = [
  { question: 'Does ArreyX hold my assets?', answer: 'No. ArreyX is a self-custodial interface. Your wallet holds your assets and requests approvals and signatures. The protocols and contracts you interact with still carry risk.' },
  { question: 'Where do routes and market data come from?', answer: 'LI.FI supplies swap and bridge routes, CoW Protocol powers orders, Uniswap V3 powers liquidity positions, and GeckoTerminal supplies historical price and volume data.' },
  { question: 'Which networks can I use?', answer: 'The exchange supports EVM networks and Solana. The current LI.FI catalog determines which assets and routes are available. Other features have their own provider coverage.' },
  { question: 'Why can the final output change?', answer: 'Prices, liquidity, network fees and provider availability change. Review the minimum received, fees, approvals, recipient and final wallet request before signing. A quote is an estimate, not a guarantee.' },
  { question: 'What should I check before approving a token?', answer: 'Check the network, exact token contract, spender and approved amount. An allowance lets that spender transfer tokens up to the approved amount. Never share your recovery phrase or private key.' },
];

function Brand() {
  return <Link prefetch={false} className={styles.brand} href="/" aria-label="ArreyX home"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M2 33 18 5h8L10 33zm20 0 6-11 11 11zM27 5h12L28 17z" fill="currentColor" /></svg><span>ArreyX</span></Link>;
}
function NetworkLogo({ file, size = 28 }: { file: string; size?: number }) {
  return <Image src={`/home/networks/${file}.svg`} alt="" width={size} height={size} unoptimized />;
}
function ChartPlaceholder() {
  return <div className={styles.chartLoading} role="status"><Activity size={24} /><strong>Loading market data</strong><span>Price and volume from GeckoTerminal.</span></div>;
}
function RouteCard() {
  const [destination, setDestination] = useState(destinations[0]);
  const [reversed, setReversed] = useState(false);
  const ethereum = { name: 'Ethereum', file: 'ethereum', chainId: 1 };
  const from = reversed ? destination : ethereum;
  const to = reversed ? ethereum : destination;
  const href = `/swap?fromChain=${from.chainId}&toChain=${to.chainId}&fromToken=${nativeToken}&toToken=${nativeToken}`;
  return <article className={`${styles.routeCard} ui-card`} aria-label="Explore a cross-chain route">
    <div className={styles.routeCardTop}><span><GitBranch size={18} /> Route explorer</span><small>Illustrative route</small></div>
    <div className={styles.routeEndpoints}>
      <div className={styles.routeEndpoint}><div><small>Send from</small><strong>{from.name}</strong><span>ETH · Native asset</span></div><NetworkLogo file={from.file} size={43} /></div>
      <div className={styles.routeConnector}><span className={styles.routeLine}/><button className="ui-button ui-secondary ui-icon" type="button" onClick={() => setReversed(value => !value)} aria-label="Reverse route"><ArrowDownUp size={19}/></button><span className={styles.routeLine}/></div>
      <div className={styles.routeEndpoint}><div><small>Receive on</small><strong>{to.name}</strong><span>ETH · Native asset</span></div><NetworkLogo file={to.file} size={43} /></div>
    </div>
    <div className={styles.routeCardBottom}>
      <p>{reversed ? 'Choose source network' : 'Choose destination network'}</p>
      <div className={styles.destinationList} role="group" aria-label={reversed ? 'Choose source network' : 'Choose destination network'}>{destinations.map(item => <button key={item.chainId} className="ui-button ui-secondary ui-choice" type="button" aria-pressed={destination.chainId === item.chainId} onClick={() => setDestination(item)}><NetworkLogo file={item.file} size={20} /><span>{item.label}</span><Check className="ui-choice-check" aria-hidden="true" size={14}/></button>)}</div>
      <Link href={href} prefetch={false} className={`${styles.routeLink} ui-button ui-primary`}>Explore route <ArrowUpRight size={19} /></Link>
      <p className={styles.routeNote}>No live quote yet. Check current fees and output in the app.</p>
    </div>
  </article>;
}

export function HomePage() {
  const marketSection = useRef<HTMLElement>(null);
  const menu = useRef<HTMLDialogElement>(null);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [chartVisible, setChartVisible] = useState(false);
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 801px)');
    const closeOnDesktop = () => { if (desktop.matches) menu.current?.close(); };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);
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

  return <div className={`${styles.landing} ui-light ${displayFont.variable} ${bodyFont.variable}`}>
    <a className={styles.skipLink} href="#home-content">Skip to content</a>
    <header className={styles.navbar}><div className={styles.navInner}>
      <Brand />
      <nav className={styles.desktopNav} aria-label="Homepage navigation"><Link prefetch={false} href="/swap">Trade</Link><a href="#features">Products</a><a href="#market">Markets</a><Link prefetch={false} href="/docs">Docs</Link></nav>
      <div className={styles.navActions}><WalletHeaderControl connectedOnly /><Link prefetch={false} className={`${styles.navCta} ui-button ui-primary`} href="/swap">Open app <ArrowUpRight size={16} /></Link><button ref={menuTrigger} className={`${styles.menuTrigger} ui-button ui-secondary ui-icon`} aria-label="Open navigation" aria-haspopup="dialog" aria-expanded={menuOpen} aria-controls="home-mobile-menu" onClick={openMenu}><Menu size={24} /></button></div>
    </div></header>
    <dialog id="home-mobile-menu" ref={menu} className={styles.mobileMenu} aria-label="Homepage navigation" onClose={() => { setMenuOpen(false); menuTrigger.current?.focus(); }} onClick={event => { if (event.target === event.currentTarget) closeMenu(); }}>
      <div className={styles.mobileMenuTop}><strong>Explore ArreyX</strong><button className="ui-button ui-secondary ui-icon" onClick={closeMenu} aria-label="Close navigation"><X size={22} /></button></div>
      <nav><Link prefetch={false} href="/swap" onClick={closeMenu}>Trade <ArrowUpRight size={17} /></Link><a href="#features" onClick={closeMenu}>Products <ArrowDown size={17} /></a><a href="#market" onClick={closeMenu}>Markets <ArrowDown size={17} /></a><Link prefetch={false} href="/docs" onClick={closeMenu}>Documentation <ArrowUpRight size={17} /></Link></nav>
    </dialog>
    <main id="home-content" className={styles.main}>
      <section className={`${styles.container} ${styles.hero}`} aria-labelledby="home-title">
        <div className={styles.heroCopy}><div className={styles.heroLabel}><span/> SELF-CUSTODIAL TRADING</div><h1 id="home-title">Move across<br/> chains.<br/><em>Keep control.</em></h1><p className={styles.heroDescription}>Swap, bridge and manage your onchain assets in one trading workspace. Your wallet, your decision.</p><div className={styles.heroActions}><Link prefetch={false} className={`${styles.primaryButton} ui-button ui-primary`} href="/swap">Start trading <ArrowUpRight size={22}/></Link><Link prefetch={false} className={`${styles.heroDocs} ui-button ui-secondary`} href="/docs">Read the docs <ArrowRight size={18}/></Link></div><div className={styles.heroNote}><ShieldCheck size={18}/> No custody. Every transaction needs your approval.</div></div>
        <div className={styles.heroStage}><div className={styles.stageTop}><span><span/> CROSS-CHAIN</span><span>ETHEREUM & L2</span></div><RouteCard/><div className={styles.stageFooter}><span>Routes are provided by LI.FI</span><ArrowDownUp size={17}/></div></div>
      </section>
      <section id="networks" className={`${styles.container} ${styles.networkSection}`} aria-labelledby="network-title"><div className={styles.networkHeading}><h2 id="network-title">Trade on supported networks</h2><Link prefetch={false} href="/docs/networks">Full coverage <ArrowUpRight size={15} /></Link></div><div className={styles.networkGrid}>{networks.map(network => <div className={styles.networkItem} key={network.name}><NetworkLogo file={network.file} size={27}/><span>{network.name}</span></div>)}</div></section>
      <section id="features" className={`${styles.container} ${styles.section} ${styles.featureSection}`} aria-labelledby="features-title">
        <div className={styles.sectionHeading}><h2 id="features-title">A toolkit for<br/> onchain trading.</h2><p>Choose how to trade, use your liquidity, or examine an asset before making a move.</p></div>
        <div className={styles.featureGrid}>{features.map(feature => <Link prefetch={false} className={`${styles.featureCard} ui-card`} data-card-tone={feature.detail === 'LI.FI' ? 'blue' : feature.detail === 'CoW Protocol' ? 'slate' : feature.detail === 'Uniswap V3' ? 'teal' : 'amber'} key={feature.title} href={feature.href}><div className={styles.featureTop}><span><feature.icon size={25} strokeWidth={1.65}/></span><ArrowUpRight size={22}/></div><div><h3>{feature.title}</h3><p>{feature.copy}</p></div><div className={styles.featureBottom}>{feature.detail}<ArrowRight size={17}/></div></Link>)}</div>
      </section>
      <section id="market" ref={marketSection} className={`${styles.container} ${styles.section} ${styles.marketSection}`} aria-labelledby="market-title">
        <div className={styles.marketIntro}><span className={styles.marketIcon}><Activity size={27}/></span><h2 id="market-title">Read the market.<br/>Then act.</h2><p>Explore WETH price movement and trading volume before choosing your next trade.</p><Link prefetch={false} className={`${styles.textLink} ui-button ui-secondary`} href="/swap">Open trading <ArrowUpRight size={18}/></Link></div>
        <div className={`${styles.marketPanel} ui-card`}>{chartVisible ? <MarketChart/> : <ChartPlaceholder/>}</div>
      </section>
      <section className={`${styles.container} ${styles.section} ${styles.securitySection}`} aria-labelledby="security-title"><div className={styles.securityCopy}><ShieldCheck size={34} strokeWidth={1.5}/><h2 id="security-title">Your keys.<br/>Your final say.</h2><p>Review the route, allowances and wallet request before you sign. ArreyX never asks for your private key or recovery phrase.</p><Link prefetch={false} className={`${styles.heroDocs} ui-button ui-secondary`} href="/risk">Understand the risks <ArrowRight size={17}/></Link></div><div className={styles.securitySteps}>{[{title:'Connect your wallet',copy:'Use a compatible wallet for your network.'},{title:'Compare available routes',copy:'Check fees, expected output and the minimum received.'},{title:'Review & confirm',copy:'Approve only what you intend to execute.'}].map(step=><div className={styles.securityStep} key={step.title}><span><ShieldCheck size={18}/></span><div><h3>{step.title}</h3><p>{step.copy}</p></div></div>)}</div></section>
      <section className={`${styles.container} ${styles.providerSection}`} aria-labelledby="providers-title"><h2 id="providers-title">Built on established infrastructure</h2><div className={styles.providerGrid}>{[{name:'LI.FI',href:'https://docs.li.fi/',description:'Swap & bridge routes'},{name:'CoW Protocol',href:'https://docs.cow.fi/',description:'Limit & TWAP orders'},{name:'Uniswap V3',href:'https://docs.uniswap.org/',description:'Liquidity positions'},{name:'GeckoTerminal',href:'https://www.geckoterminal.com/',description:'Market data'}].map(provider=><a key={provider.name} href={provider.href} target="_blank" rel="noopener noreferrer"><strong>{provider.name}<ArrowUpRight size={16}/></strong><span>{provider.description}</span></a>)}</div></section>
      <section id="faq" className={`${styles.container} ${styles.section} ${styles.faqSection}`} aria-labelledby="faq-title"><div><h2 id="faq-title">Good to know.</h2><p>Find technical details in the <Link prefetch={false} href="/docs">documentation</Link>.</p></div><div className={styles.faqList}>{faqs.map(faq=><details key={faq.question}><summary>{faq.question}<ChevronDown size={20}/></summary><p>{faq.answer}</p></details>)}</div></section>
      <section className={`${styles.container} ${styles.finalCta}`} aria-labelledby="cta-title"><div><h2 id="cta-title">Make your next move.</h2><p>Explore routes across supported chains.</p></div><Link prefetch={false} className={`${styles.primaryButton} ui-button ui-primary`} href="/swap">Launch ArreyX <ArrowUpRight size={20}/></Link></section>
    </main>
    <footer className={styles.footer}><div className={`${styles.container} ${styles.footerMain}`}><div className={styles.footerBrand}><Brand/><p>Self-custodial trading across networks.</p><a href="https://github.com/yasintmx7/Arreyx" target="_blank" rel="noopener noreferrer">GitHub <ArrowUpRight size={15}/></a></div><nav aria-label="Product links"><h2>Products</h2>{features.map(feature=><Link prefetch={false} key={feature.title} href={feature.href}>{feature.title}</Link>)}<Link prefetch={false} href="/activity">Activity</Link></nav><nav aria-label="Resources"><h2>Resources</h2><Link prefetch={false} href="/docs">Documentation</Link><Link prefetch={false} href="/support">Support</Link><a href="#faq">FAQ</a><Link prefetch={false} href="/docs/status">Service status</Link></nav><nav aria-label="Legal links"><h2>Legal</h2><Link prefetch={false} href="/risk">Risk disclosure</Link><Link prefetch={false} href="/privacy">Privacy</Link><Link prefetch={false} href="/terms">Terms</Link></nav></div><div className={`${styles.container} ${styles.footerBottom}`}><span>© {new Date().getFullYear()} ArreyX</span><p>Onchain activity involves risk. Review every wallet request.</p></div></footer>
  </div>;
}
