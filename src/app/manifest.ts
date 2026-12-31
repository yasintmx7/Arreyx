import type { MetadataRoute } from 'next';
import { colors } from '@/lib/design-tokens';

export const dynamic = 'force-static';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'ArreyX',
    short_name: 'ArreyX',
    description: 'Swap, bridge, place orders, manage liquidity, and inspect on-chain assets.',
    start_url: '/',
    display: 'standalone',
    background_color: colors.bg,
    theme_color: colors.bg,
    icons: [{ src: '/favicon.svg?v=swap-first', sizes: 'any', type: 'image/svg+xml' }],
  };
}
