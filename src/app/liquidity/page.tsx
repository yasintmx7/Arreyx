import { LiquidityWorkspace } from '@/components/liquidity-workspace';
import { pageMetadata } from '@/lib/page-metadata';

export const metadata = pageMetadata('Liquidity', 'Discover and compare multi-protocol pools, add liquidity and manage positions.', '/liquidity');

export default function LiquidityRoute() { return <LiquidityWorkspace />; }
