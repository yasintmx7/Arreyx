import { StocksPage } from '@/components/stocks-page';
import { pageMetadata } from '@/lib/page-metadata';
export const metadata = { ...pageMetadata('Stock tokens', 'Verified tokenized market exposure. Availability requires approval.', '/stocks'), robots: { index: false, follow: false } };
export default function Page() { return <StocksPage />; }
