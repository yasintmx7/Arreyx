import Link from 'next/link';
import { ArrowRight, ArrowUpRight, ArrowLeftRight, ChevronRight, Droplets, Landmark, ListFilter, ShieldCheck, Wallet, CheckCircle2, Route, BookOpen, Layers3, Plus, } from 'lucide-react';
import { AppHeader, AppFooter } from './app-header';
import { NetworkArt } from './home/network-art';
import { HomeNetworkOverview } from './home/network-overview';
import './home/home.css';

const products = [
  { id: 'trade', title: 'Swap & bridge', description: 'Compare available routes before trading. Exchange tokens on one network or move supported assets across chains.', label:'Start swapping', provider: 'LI.FI routing', href:'/swap', icon:ArrowLeftRight, points:['Route comparison', 'Cross-chain transfers'] },
  { id: 'earn', title: 'Earn', description: 'Access Ethereum savings vaults. Review available rates, deposit stablecoins, and manage your vault shares.', label:'Explore vaults', provider: 'Sky · Spark', href:'/earn', icon:Landmark, points:['USDS, USDC and USDT vaults', 'Ethereum'] },
  { id: 'liquidity', title: 'Liquidity', description: 'Create concentrated or full-range positions, adjust your liquidity and collect available trading fees.', label:'Manage positions', provider: 'Uniswap V3', href:'/liquidity', icon:Droplets, points:['Ethereum and Base', 'Custom price ranges'] },
  { id: 'orders', title: 'Orders', description: 'Set a minimum exchange price with limit orders or spread execution over time using TWAP.', label:'Place an order', provider: 'CoW Protocol', href:'/orders', icon:ListFilter, points:['Ethereum, Base and Arbitrum', 'Order history and cancellation'] },
] as const;

function ProductVisual({type}:{type: typeof products[number]['id']}) {
  if(type==='trade') return <div className="home-product-visual home-visual-trade" aria-hidden="true"><div className="home-trade-orb home-trade-orb-a"><ArrowRight size={25}/></div><div className="home-trade-orb home-trade-orb-b"><ArrowRight size={25}/></div><div className="home-visual-trade-line"/><div className="home-visual-trade-line home-visual-trade-line-2"/></div>;
  if(type==='earn') return <div className="home-product-visual home-visual-earn" aria-hidden="true"><div className="home-earn-platform"/><div className="home-earn-platform"/><div className="home-earn-platform"/><div className="home-earn-symbol"><Landmark size={34}/></div></div>;
  if(type==='liquidity') return <div className="home-product-visual home-visual-liquidity" aria-hidden="true"><div className="home-liquid-axis"/>{[25,42,64,90,72,45,27].map((height,i)=><i key={i} style={{height:`${height}%`}}/>)}<div className="home-liquid-zone"/></div>;
  return <div className="home-product-visual home-visual-orders" aria-hidden="true"><div className="home-order-line"/><div className="home-order-line"/><div className="home-order-line"/><div className="home-order-target"><div/></div></div>;
}

function Products() {
  return <section className="home-product-section home-container" id="products" aria-labelledby="home-products-title">
    <div className="home-section-heading"><div><h2 id="home-products-title">Your onchain toolkit.</h2></div><p>Trading, saving and liquidity tools, with the execution details you need before signing.</p></div>
    <div className="home-products-grid">
      {products.map(product=><Link href={product.href} className={`home-product-card home-product-${product.id}`} key={product.id} prefetch={false}>
        <div className="home-product-top"><span className="home-product-icon"><product.icon size={22} strokeWidth={1.8}/></span><span className="home-product-provider">{product.provider}</span></div>
        <div className="home-product-content"><div><h3>{product.title}</h3><p>{product.description}</p><ul>{product.points.map(point=><li key={point}><span/>{point}</li>)}</ul></div><ProductVisual type={product.id}/></div>
        <div className="home-product-link">{product.label}<ArrowUpRight size={19}/></div>
      </Link>)}
    </div>
  </section>;
}
export function HomePage() {
  return <div className="app-shell home-shell">
    <a className="skip-link" href="#home-main">Skip to content</a>
    <AppHeader active="home"/>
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
        <div className="home-hero-lower home-container"><a href="#products" className="home-discover"><span>Explore ArreyX</span><ChevronRight size={16}/></a><span className="home-hero-caption">Swap · Earn · Liquidity · Orders</span></div>
      </section>
      <HomeNetworkOverview><Products/></HomeNetworkOverview>
      <section className="home-protocol-section home-container" aria-labelledby="home-protocol-title">
        <div className="home-protocol-copy"><h2 id="home-protocol-title">Built on established protocols.</h2><p>Each feature uses its own integration. Review the relevant provider, network and transaction details before you sign.</p><Link href="/docs/how-it-works" className="home-text-link">How execution works <ArrowUpRight size={16}/></Link></div>
        <div className="home-protocol-list"><Link href="/docs/swap"><span className="home-protocol-symbol"><ArrowLeftRight size={22}/></span><div><strong>LI.FI</strong><span>Swap and bridge routing</span></div><ChevronRight size={17}/></Link><Link href="/docs/liquidity"><span className="home-protocol-symbol"><Droplets size={22}/></span><div><strong>Uniswap V3</strong><span>Liquidity positions</span></div><ChevronRight size={17}/></Link><Link href="/earn"><span className="home-protocol-symbol"><Landmark size={22}/></span><div><strong>Sky & Spark</strong><span>Savings vaults</span></div><ChevronRight size={17}/></Link><Link href="/docs/orders"><span className="home-protocol-symbol"><ListFilter size={22}/></span><div><strong>CoW Protocol</strong><span>Limit and TWAP orders</span></div><ChevronRight size={17}/></Link></div>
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
