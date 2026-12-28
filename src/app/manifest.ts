import type { MetadataRoute } from 'next';

export const dynamic = 'force-static';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'ArreyX',
    short_name: 'ArreyX',
    description: 'Swap, bridge, place orders, manage liquidity, and inspect on-chain assets.',
    start_url: '/swap',
    display: 'standalone',
    background_color: '#090e18',
    theme_color: '#090e18',
    icons: [{ src: '/favicon.svg?v=purple', sizes: 'any', type: 'image/svg+xml' }],
  };
}
