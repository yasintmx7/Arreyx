'use client';

import Link from 'next/link';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import localFont from 'next/font/local';
import { useEffect, useRef, useState } from 'react';
import { Activity, Check, ArrowDown, ArrowDownUp, ArrowRight, ArrowUpRight, ChevronDown, Droplets, GitBranch, History, ListFilter, Menu, Search, ShieldCheck, Wallet, X, Landmark, Layers3, ScanLine } from 'lucide-react';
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
  { name: 'Arbitrum', file: 'arbitrum', chainId: 42161, label: 'Arbitrum' },
  { name: 'Base', file: 'base', chainId: 8453, label: 'Base' },
  { name: 'OP Mainnet', file: 'optimism', chainId: 10, label: 'Optimism' },
];
const features = [
  { title: 'Swap & bridge', icon: ArrowDownUp, href: '/swap', copy: 'Exchange tokens on one network or move assets across supported chains.', detail: 'LI.FI', scope: 'EVM & Solana', tone: 'blue', action: 'Explore routes', capabilities: ['Compare available routes and fees', 'Review minimum received before signing'] },
  { title: 'Limit & TWAP orders', icon: ListFilter, href: '/orders', copy: 'Set your desired price or distribute execution over time.', detail: 'CoW Protocol', scope: 'Ethereum', tone: 'slate', action: 'Open orders', capabilities: ['Limit and time-weighted order modes', 'Execution depends on market conditions'] },
  { title: 'Provide liquidity', icon: Droplets, href: '/liquidity', copy: 'Manage full-range liquidity positions on Uniswap V3.', detail: 'Uniswap V3', scope: 'Ethereum & Base', tone: 'teal', action: 'Manage liquidity', capabilities: ['Create positions and collect fees', 'Review or remove existing liquidity'] },
  { title: 'Earn', icon: Landmark, href: '/earn', copy: 'Explore indexed vaults and review their available deposit terms.', detail: 'Vault discovery', scope: 'Ethereum', tone: 'teal', action: 'Explore vaults', capabilities: ['Review reported APY and vault TVL', 'Deposits limited to verified support'] },
  { title: 'Token safety', icon: ShieldCheck, href: '/safety', copy: 'Inspect token risk signals and manage exact token allowances.', detail: 'GoPlus & RPC', scope: 'Supported EVM chains', tone: 'amber', action: 'Check token safety', capabilities: ['Review contract security fields', 'Inspect or revoke a token/spender pair'] },
  { title: 'Activity', icon: History, href: '/activity', copy: 'Follow your routes and review the transactions you initiated.', detail: 'Route history', scope: 'Connected wallet', tone: 'slate', action: 'View activity', capabilities: ['Track swap and bridge progress', 'Open available transaction receipts'] },
];
const executionSteps = [
  { icon: Wallet, title: 'Connect & select', copy: 'Choose your wallet, the source network, the asset and the amount.' },
  { icon: ScanLine, title: 'Review the route', copy: 'Compare expected output, network fees, slippage and minimum received.' },
  { icon: ShieldCheck, title: 'Approve & track', copy: 'Check the wallet request before signing and follow the result in Activity.' },
];
const providers = [
  { name: 'LI.FI', href: 'https://docs.li.fi/', description: 'Swap and bridge routing' },
  { name: 'CoW Protocol', href: 'https://docs.cow.fi/', description: 'Limit and TWAP orders' },
  { name: 'Uniswap V3', href: 'https://docs.uniswap.org/', description: 'Liquidity position management' },
  { name: 'GeckoTerminal', href: 'https://www.geckoterminal.com/', description: 'Historical price and volume' },
  { name: 'GoPlus', href: 'https://gopluslabs.io/', description: 'Token risk signals' },
];
const faqs = [
  { question: 'Does ArreyX hold my assets?', answer: 'No. ArreyX is a self-custodial interface. Your wallet holds your assets and requests approvals and signatures. The protocols and contracts you interact with still carry risk.' },
  { question: 'Where do routes and market data come from?', answer: 'LI.FI supplies swap and bridge routes, CoW Protocol powers orders, Uniswap V3 powers liquidity positions, and GeckoTerminal supplies historical price and volume data.' },
  { question: 'Which networks can I use?', answer: 'The exchange supports EVM networks and Solana. The current LI.FI catalog determines which assets and routes are available. Other features have their own provider coverage.' },
  { question: 'Why can the final output change?', answer: 'Prices, liquidity, network fees and provider availability change. Review the minimum received, fees, approvals, recipient and final wallet request before signing. A quote is an estimate, not a guarantee.' },
  { question: 'Where can I view my token balances?', answer: 'After connecting a compatible wallet, select the wallet control in the header to open the read-only balance drawer. You can filter assets by network and search by token. Available balances depend on the supported providers; incomplete network results are identified in the drawer.' },
  { question: 'Can I track a transaction after signing?', answer: 'Open Activity with the wallet that initiated the route. Check the provider status and available explorer receipts; a source-chain confirmation does not always mean that a cross-chain transfer has completed.' },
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
    <div className={styles.routeCardTop}><span><GitBranch size={18} /> Route explorer</span><small>Route preview</small></div>
    <div className={styles.routeEndpoints}>
      <div className={styles.routeEndpoint}><div><small>Send from</small><strong>{from.name}</strong><span>ETH · Native asset</span></div><NetworkLogo file={from.file} size={43} /></div>
      <div className={styles.routeConnector}><span className={styles.routeLine}/><button className="ui-button ui-secondary ui-icon" type="button" onClick={() => setReversed(value => !value)} aria-label="Reverse route"><ArrowDownUp size={19}/></button><span className={styles.routeLine}/></div>
      <div className={styles.routeEndpoint}><div><small>Receive on</small><strong>{to.name}</strong><span>ETH · Native asset</span></div><NetworkLogo file={to.file} size={43} /></div>
    </div>
    <div className={styles.routeCardBottom}>
      <p>{reversed ? 'Choose source network' : 'Choose destination network'}</p>
      <div className={styles.destinationList} role="group" aria-label={reversed ? 'Choose source network' : 'Choose destination network'}>{destinations.map(item => <button key={item.chainId} className="ui-button ui-secondary ui-choice" type="button" aria-pressed={destination.chainId === item.chainId} onClick={() => setDestination(item)}><NetworkLogo file={item.file} size={20} /><span>{item.label}</span><Check className="ui-choice-check" aria-hidden="true" size={14}/></button>)}</div>
      <Link href={href} prefetch={false} className={`${styles.routeLink} ui-button ui-primary`}>Explore route <ArrowUpRight size={19} /></Link>
      <div className={styles.routeFacts}><span><small>Route type</small><strong>Cross-chain</strong></span><span><small>Quote &amp; fees</small><strong>Available in app</strong></span></div><p className={styles.routeNote}>Illustrative route. Live availability depends on your selected assets.</p>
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
        <div className={styles.heroCopy}><div className={styles.heroLabel}><span/> SELF-CUSTODIAL TRADING</div><h1 id="home-title">Move across<br/> chains.<br/><em>Keep control.</em></h1><p className={styles.heroDescription}>Swap tokens, move across networks, place advanced orders and manage liquidity from one self-custodial workspace.</p><div className={styles.heroActions}><Link prefetch={false} className={`${styles.primaryButton} ui-button ui-primary`} href="/swap">Start trading <ArrowUpRight size={22}/></Link><Link prefetch={false} className={`${styles.heroDocs} ui-button ui-secondary`} href="/docs">Read the docs <ArrowRight size={18}/></Link></div><div className={styles.heroNote}><ShieldCheck size={18}/> No custody. Every transaction needs your approval.</div></div>
        <div className={styles.heroStage}><div className={styles.stageTop}><span><span/> CROSS-CHAIN</span><span>ETHEREUM & L2</span></div><RouteCard/><div className={styles.stageFooter}><span>Route provider: LI.FI</span><ArrowDownUp size={17}/></div></div>
      </section>
      <section id="networks" className={`${styles.container} ${styles.networkSection}`} aria-labelledby="network-title">
        <div className={styles.networkHeading}>
          <div><h2 id="network-title">Explore supported networks</h2><p>Examples from the exchange catalog. Routes and assets depend on live provider availability.</p></div>
          <Link prefetch={false} href="/docs/networks" className={`${styles.networkLink} ui-button ui-secondary`}>Network coverage <ArrowUpRight size={15} /></Link>
        </div>
        <div className={styles.networkGrid}>{networks.map(network => <div className={styles.networkItem} key={network.name}><NetworkLogo file={network.file} size={28}/><span>{network.name}</span></div>)}</div>
      </section>
      <section id="features" className={`${styles.container} ${styles.section} ${styles.featureSection}`} aria-labelledby="features-title">
        <div className={styles.sectionHeading}><h2 id="features-title">Your onchain<br/> trading toolkit.</h2><p>Compare routes, manage liquidity, review vaults and track transactions using purpose-built tools.</p></div>
        <div className={styles.featureGrid}>
          {features.map(feature => (
            <Link prefetch={false} className={`${styles.featureCard} ui-card`} data-card-tone={feature.tone} key={feature.title} href={feature.href}>
              <div className={styles.featureTop}><span><feature.icon size={25} strokeWidth={1.7}/></span><small>{feature.scope}</small></div>
              <div className={styles.featureDescription}><h3>{feature.title}</h3><p>{feature.copy}</p></div>
              <ul className={styles.featureCapabilities}>{feature.capabilities.map(capability => <li key={capability}><Check size={16} strokeWidth={2} aria-hidden="true"/><span>{capability}</span></li>)}</ul>
              <div className={styles.featureBottom}><span><small>{feature.detail}</small><strong>{feature.action}</strong></span><ArrowUpRight size={21} /></div>
            </Link>
          ))}
        </div>
      </section>
      <section className={`${styles.container} ${styles.section} ${styles.workflowSection}`} aria-labelledby="workflow-title">
        <div className={styles.sectionHeading}><h2 id="workflow-title">From route to receipt.</h2><Link prefetch={false} className={`${styles.textLink} ui-button ui-secondary`} href="/docs/quickstart">Read the quickstart <ArrowRight size={17}/></Link></div>
        <ol className={styles.workflowGrid}>{executionSteps.map((step, index) => <li key={step.title}><div className={styles.workflowTop}><span><step.icon size={24} strokeWidth={1.7}/></span><span className={styles.stepNumber}>Step {index + 1}</span></div><h3>{step.title}</h3><p>{step.copy}</p></li>)}</ol>
      </section>
      <section id="market" ref={marketSection} className={`${styles.container} ${styles.section} ${styles.marketSection}`} aria-labelledby="market-title">
        <div className={styles.marketIntro}><span className={styles.marketIcon}><Activity size={27}/></span><h2 id="market-title">Read the market.<br/>Then act.</h2><p>Explore WETH price movement and trading volume before choosing your next trade.</p><Link prefetch={false} className={`${styles.textLink} ui-button ui-secondary`} href="/swap">Open trading <ArrowUpRight size={18}/></Link></div>
        <div className={`${styles.marketPanel} ui-card`}>{chartVisible ? <MarketChart/> : <ChartPlaceholder/>}</div>
      </section>
      <section className={`${styles.container} ${styles.section} ${styles.securitySection}`} aria-labelledby="security-title">
        <div className={styles.securityCopy}><ShieldCheck size={34} strokeWidth={1.5}/><h2 id="security-title">Your wallet.<br/>Your final say.</h2><p>Your assets stay in your wallet. ArreyX prepares requests, but you review each approval and signature. We never ask for your private key or recovery phrase.</p><Link prefetch={false} className={`${styles.heroDocs} ui-button ui-secondary`} href="/risk">Understand the risks <ArrowRight size={17}/></Link></div>
        <div className={styles.walletPanel}>
          <div className={styles.walletPanelHeader}><Wallet size={24}/><div><h3>Wallet balance drawer</h3><p>Available from the header after connecting</p></div></div>
          <div className={styles.walletFeature}><Layers3 size={21}/><div><strong>Assets across supported networks</strong><p>View known token balances, amounts and available USD values.</p></div></div>
          <div className={styles.walletFeature}><Search size={21}/><div><strong>Find an asset quickly</strong><p>Search by token or network and filter the asset list.</p></div></div>
          <div className={styles.walletFeature}><ShieldCheck size={21}/><div><strong>Read-only by design</strong><p>Refresh or hide balances without requesting a transaction signature.</p></div></div>
          <p className={styles.walletPanelNote}>Coverage varies by network and balance provider.</p>
        </div>
      </section>
      <section className={`${styles.container} ${styles.section} ${styles.providerSection}`} aria-labelledby="providers-title">
        <div className={styles.sectionHeading}><h2 id="providers-title">Protocols behind the tools.</h2><p>ArreyX integrates established providers. Availability and execution remain subject to their networks, contracts and services.</p></div>
        <div className={styles.providerGrid}>{providers.map(provider => <a key={provider.name} href={provider.href} target="_blank" rel="noopener noreferrer"><strong>{provider.name}<ArrowUpRight size={16}/></strong><span>{provider.description}</span></a>)}</div>
        <Link prefetch={false} className={`${styles.providerLink} ui-button ui-secondary`} href="/docs/status">View service status <ArrowRight size={17}/></Link>
      </section>
      <section id="faq" className={`${styles.container} ${styles.section} ${styles.faqSection}`} aria-labelledby="faq-title"><div><h2 id="faq-title">Good to know.</h2><p>Find technical details in the <Link prefetch={false} href="/docs">documentation</Link>.</p></div><div className={styles.faqList}>{faqs.map(faq=><details key={faq.question}><summary>{faq.question}<ChevronDown size={20}/></summary><p>{faq.answer}</p></details>)}</div></section>
      <section className={`${styles.container} ${styles.finalCta}`} aria-labelledby="cta-title"><div><h2 id="cta-title">Ready to explore a route?</h2><p>Choose your assets, compare available quotes and review the details in your wallet.</p></div><Link prefetch={false} className={`${styles.primaryButton} ui-button ui-primary`} href="/swap">Launch ArreyX <ArrowUpRight size={20}/></Link></section>
    </main>
    <footer className={styles.footer}><div className={`${styles.container} ${styles.footerMain}`}><div className={styles.footerBrand}><Brand/><p>Self-custodial trading across networks.</p><a href="https://github.com/yasintmx7/Arreyx" target="_blank" rel="noopener noreferrer">GitHub <ArrowUpRight size={15}/></a></div><nav aria-label="Product links"><h2>Products</h2>{features.map(feature=><Link prefetch={false} key={feature.title} href={feature.href}>{feature.title}</Link>)}</nav><nav aria-label="Resources"><h2>Resources</h2><Link prefetch={false} href="/docs">Documentation</Link><Link prefetch={false} href="/support">Support</Link><a href="#faq">FAQ</a><Link prefetch={false} href="/docs/status">Service status</Link></nav><nav aria-label="Legal links"><h2>Legal</h2><Link prefetch={false} href="/risk">Risk disclosure</Link><Link prefetch={false} href="/privacy">Privacy</Link><Link prefetch={false} href="/terms">Terms</Link></nav></div><div className={`${styles.container} ${styles.footerBottom}`}><span>© {new Date().getFullYear()} ArreyX</span><p>Onchain activity involves risk. Review every wallet request.</p></div></footer>
  </div>;
}
