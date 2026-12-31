import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, ArrowUpRight, ArrowLeftRight, ChevronRight, Droplets, Landmark, ListFilter, ShieldCheck, Wallet, CheckCircle2, Route, BookOpen, Layers3, Plus, Clock3, Target, } from 'lucide-react';
import { BrandLink, AppFooter } from './app-header';
import { nativeVaults } from '@/lib/native-vaults';
import { NetworkArt } from './home/network-art';
import { HomeNetworkOverview } from './home/network-overview';
import './home/home.css';

const products = [
  { id: 'trade', title: 'Swap & bridge', description: 'Compare routes to exchange tokens on one network or move assets across chains.', label:'Start swapping', provider: 'LI.FI', href:'/swap', detail:'Same-chain and cross-chain routes' },
  { id: 'earn', title: 'Earn', description: 'Deposit stablecoins into savings and lending vaults across networks and manage your vault shares.', label:'Explore vaults', provider: 'Sky · Spark · Morpho', href:'/earn', detail:`${nativeVaults.length} vaults across Ethereum and Base` },
  { id: 'liquidity', title: 'Liquidity', description: 'Discover pools, add liquidity, manage positions and collect available rewards.', label:'Manage positions', provider: 'Multi-protocol pools', href:'/liquidity', detail:'Six supported networks' },
  { id: 'orders', title: 'Orders', description: 'Choose your minimum exchange price or spread a trade over time with TWAP.', label:'Place an order', provider: 'CoW Protocol', href:'/orders', detail:'Native limits on Ethereum, Base and Arbitrum' },
] as const;

function HomeHeader() {
  return <header className="home-header"><div className="home-container home-header-inner"><BrandLink/><Link href="/swap" className="home-secondary home-header-launch" prefetch={false}>Launch app <ArrowUpRight size={17}/></Link></div></header>;
}

function ChainLogo({name, file}:{name:string;file:string}) {
  return <span className="home-diagram-chain"><Image src={`/home/networks/${file}.svg`} width={40} height={40} alt="" unoptimized/><span>{name}</span></span>;
}

const vaultAssetLogos : Record<string, string> = {
  '0xdc035d45d973e3ec169d2276ddab16f1e407384f': '/home/tokens/usds.webp',
  '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48': '/home/tokens/usdc.png',
  '0xdac17f958d2ee523a2206206994597c13d831ec7': '/home/tokens/usdt.png',
};

function ProductVisual({type}:{type: typeof products[number]['id']}) {
  if(type==='trade') return <figure className="home-feature-visual home-feature-route" aria-label="Cross-chain routing illustration from Ethereum through a route to Base">
    <div className="home-diagram-route"><ChainLogo name="Ethereum" file="ethereum"/><div className="home-route-connector"><span/><i/><Route size={22}/><i/><span/></div><ChainLogo name="Base" file="base"/></div>
    <figcaption>Cross-chain route illustration</figcaption>
  </figure>;
  if(type==='earn') return <figure className="home-feature-visual home-feature-vaults" aria-label="USDS, USDC and USDT deposits receive sUSDS, spUSDC and spUSDT shares respectively">
    <div className="home-vault-visuals">{nativeVaults.slice(0,3).map(vault=><div key={vault.address} className="home-vault-visual"><span className="home-vault-asset">{vaultAssetLogos[vault.asset.toLowerCase()] ? <Image src={vaultAssetLogos[vault.asset.toLowerCase()]} width={34} height={34} alt="" unoptimized/> : <span className="home-vault-logo-fallback" aria-hidden="true">{vault.assetSymbol.slice(0,2)}</span>}<strong>{vault.assetSymbol}</strong></span><span className="home-vault-flow" aria-hidden="true">↓</span><span className="home-vault-share">{vault.symbol}</span></div>)}</div>
    <figcaption>Deposit assets · Receive vault shares</figcaption>
  </figure>;
  if(type==='liquidity') return <figure className="home-feature-visual home-feature-range" aria-label="Illustration of a concentrated liquidity position between a lower and upper price">
    <div className="home-range-bands" aria-hidden="true"><div className="home-range-selection"/>{[24,34,43,57,79,92,80,59,46,32,23].map((height,i)=><i key={i} data-in-range={i>=3&&i<=7} style={{height:`${height}%`}}/>)}<div className="home-range-baseline"/></div>
    <div className="home-range-labels"><span>Lower price</span><span>Selected range</span><span>Upper price</span></div><figcaption>Concentrated liquidity illustration</figcaption>
  </figure>;
  return <figure className="home-feature-visual home-feature-orders" aria-label="Limit orders specify a target price. TWAP executes in timed slices.">
    <div className="home-order-diagrams"><div className="home-order-diagram"><div className="home-order-label"><Target size={17}/><strong>Limit</strong></div><div className="home-limit-track"><i/><i/><i/><span/></div><span>Target price</span></div><div className="home-order-diagram"><div className="home-order-label"><Clock3 size={17}/><strong>TWAP</strong></div><div className="home-twap-track"><i/><i/><i/><i/></div><span>Timed slices</span></div></div>
    <figcaption>Two ways to plan execution</figcaption>
  </figure>;
}

function Products() {
  return <section className="home-product-section home-container" id="products" aria-labelledby="home-products-title">
    <div className="home-section-heading"><div><h2 id="home-products-title">Your onchain toolkit.</h2></div><p>Trading, saving and liquidity tools, with the execution details you need before signing.</p></div>
    <div className="home-products-grid">
      {products.map(product=><Link href={product.href} className={`home-product-card home-product-${product.id}`} key={product.id} prefetch={false}>
        <div className="home-product-top"><h3>{product.title}</h3><span className="home-product-provider">{product.provider}</span></div>
        <ProductVisual type={product.id}/>
        <div className="home-product-copy"><p>{product.description}</p><span className="home-product-detail"><CheckCircle2 size={14}/>{product.detail}</span></div>
        <div className="home-product-link">{product.label}<ArrowUpRight size={19}/></div>
      </Link>)}
    </div>
  </section>;
}
export function HomePage() {
  return <div className="app-shell home-shell">
    <a className="skip-link" href="#home-main">Skip to content</a>
    <HomeHeader/>
    <main id="home-main">
      <section className="home-hero" aria-labelledby="home-title">
        <div className="home-container home-hero-inner">
          <div className="home-hero-copy">
            <div className="home-hero-kicker"><span/> Multichain exchange</div>
            <h1 id="home-title">Trade across chains.<br/><span>Stay in control.</span></h1>
            <p className="home-hero-description">Swap, bridge, earn and manage your onchain positions. Access DeFi across networks, directly from your wallet.</p>
            <Link href="/swap" className="home-primary home-launch">Start trading <ArrowUpRight size={21}/></Link>
            <div className="home-hero-assurances"><span><ShieldCheck size={17}/> Self-custodial</span><span><Route size={17}/> Live routes</span><span><Wallet size={17}/> Wallet-approved</span></div>
          </div>
          <div className="home-hero-visual"><NetworkArt/></div>
        </div>
        <div className="home-hero-lower home-container"><a href="#products" className="home-discover"><span>Explore products</span><ChevronRight size={16}/></a><span className="home-hero-caption">Swap · Earn · Liquidity · Orders</span></div>
      </section>
      <HomeNetworkOverview><Products/></HomeNetworkOverview>
      <section className="home-protocol-section home-container" aria-labelledby="home-protocol-title">
        <div className="home-protocol-copy"><h2 id="home-protocol-title">Built on established protocols.</h2><p>Each feature uses its own integration. Review the relevant provider, network and transaction details before you sign.</p><Link href="/docs/how-it-works" className="home-text-link">How execution works <ArrowUpRight size={16}/></Link></div>
        <div className="home-protocol-list"><Link href="/docs/swap"><span className="home-protocol-symbol"><ArrowLeftRight size={22}/></span><div><strong>LI.FI</strong><span>Swap and bridge routing</span></div><ChevronRight size={17}/></Link><Link href="/docs/liquidity"><span className="home-protocol-symbol"><Droplets size={22}/></span><div><strong>Multi-protocol liquidity</strong><span>Uniswap, Aerodrome, PancakeSwap, Curve & Velodrome</span></div><ChevronRight size={17}/></Link><Link href="/earn"><span className="home-protocol-symbol"><Landmark size={22}/></span><div><strong>Sky, Spark & Morpho</strong><span>Savings vaults</span></div><ChevronRight size={17}/></Link><Link href="/docs/orders"><span className="home-protocol-symbol"><ListFilter size={22}/></span><div><strong>CoW Protocol</strong><span>Limit and TWAP orders</span></div><ChevronRight size={17}/></Link></div>
      </section>
      <section className="home-process-section home-container" aria-labelledby="home-how-title">
        <div className="home-section-heading"><div><h2 id="home-how-title">From wallet to transaction.</h2></div><Link href="/docs/quickstart" className="home-text-link"><BookOpen size={17}/> Read the guide <ArrowUpRight size={17}/></Link></div>
        <div className="home-process-grid">
          <article><span className="home-process-icon"><Wallet size={26} strokeWidth={1.7}/></span><h3>Connect your wallet</h3><p>Use a compatible wallet and pick your assets and network. ArreyX does not hold your funds.</p></article>
          <article><span className="home-process-icon"><Layers3 size={26} strokeWidth={1.7}/></span><h3>Review the details</h3><p>Compare available routes, costs and minimum output, or review the terms of your selected action.</p></article>
          <article><span className="home-process-icon"><CheckCircle2 size={26} strokeWidth={1.7}/></span><h3>Approve and follow</h3><p>Sign only the transaction you approve, then track available receipts and order status in Activity.</p></article>
        </div>
        <div className="home-final-actions"><Link href="/activity" className="home-secondary">View activity <ArrowRight size={17}/></Link><Link href="/risk" className="home-risk-link"><ShieldCheck size={16}/> Understand the risks</Link></div>
      </section>
      <section className="home-faq-section home-container" aria-labelledby="home-faq-title">
        <div><h2 id="home-faq-title">Before you trade.</h2><p>Get the essentials, or explore the full documentation.</p><Link className="home-text-link" href="/docs">Read documentation <ArrowUpRight size={17}/></Link></div>
        <div className="home-faq-list">
          <details><summary>Do I need to create an account?<Plus size={19}/></summary><p>No ArreyX account is required. Connect a compatible wallet to use trading tools. Never share your seed phrase or private key.</p></details>
          <details><summary>Which networks are supported?<Plus size={19}/></summary><p>The network directory above reflects the live trading catalog. Orders, liquidity and savings have separate protocol-specific coverage. See the <Link href="/docs/networks">network guide</Link> before selecting a chain.</p></details>
          <details><summary>What fees will I pay?<Plus size={19}/></summary><p>Review available quote details, network gas, provider fees and estimated output before approving. Actual costs vary by token, network and route.</p></details>
          <details><summary>Can I earn or provide liquidity without risk?<Plus size={19}/></summary><p>No. Smart-contract, market, stablecoin and impermanent-loss risks may apply. Review each position and <Link href="/risk">the risk disclosure</Link>; returns are not guaranteed.</p></details>
          <details><summary>Where can I see my wallet balances and transactions?<Plus size={19}/></summary><p>Connect your wallet in the app and use the wallet control to open balances. Open <Link href="/activity">Activity</Link> for available transaction records and order status.</p></details>
        </div>
      </section>
      <section className="home-close-section">
        <div className="home-container home-close-inner"><div><h2>Ready to make your next move?</h2><p>Open the exchange. Review your route. Trade on your terms.</p></div><Link href="/swap" className="home-primary">Start trading <ArrowUpRight size={20}/></Link></div>
      </section>
    </main>
    <AppFooter/>
  </div>;
}
