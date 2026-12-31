import { HomePage } from '@/components/home-page';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: { absolute:'ArreyX — Trade across chains. Stay in control.' },
  description: 'One self-custodial DeFi workspace for cross-chain swaps, savings vaults, Uniswap liquidity and CoW Protocol orders.',
  alternates: { canonical: '/' },
  openGraph: { title:'ArreyX — Trade across chains. Stay in control.', description:'Swap, bridge, earn and manage onchain positions directly from your wallet.', url:'/', siteName:'ArreyX', type:'website' },
};

export default function Page() { return <HomePage/>; }
