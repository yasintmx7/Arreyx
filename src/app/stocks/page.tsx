import { StocksPage } from '@/components/stocks-page';
import { pageMetadata } from '@/lib/page-metadata';
export const metadata = { ...pageMetadata('Stock tokens', 'Verified issuer tokens on Base and Robinhood Chain, with real pool data and wallet-bound direct routes.', '/stocks'), robots: { index: false, follow: false } };
export default function Page() { return <StocksPage />; }
