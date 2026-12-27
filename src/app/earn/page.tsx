import { EarnPage } from '@/components/earn-page';
import { pageMetadata } from '@/lib/page-metadata';
export const metadata = pageMetadata('Earn', 'Explore indexed vaults and verified deposit routes.', '/earn');
export default function Page() { return <EarnPage />; }
