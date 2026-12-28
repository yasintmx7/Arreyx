'use client';
import Link from 'next/link';
const links = [
  { href: '/swap', label: 'Swap & Bridge', key: 'swap' },
  { href: '/stocks', label: 'Stocks', key: 'stocks' },
  { href: '/portfolio', label: 'Portfolio', key: 'portfolio' },
  { href: '/activity', label: 'Activity', key: 'activity' },
  { href: '/docs', label: 'Docs', key: 'docs' },
];
export function AppNavigation({ active }: { active: string }) {
  return <nav className="app-navigation" aria-label="Main navigation">{links.map(item => {
    const selected = active === item.key || (item.key === 'swap' && active === 'bridge');
    return <Link key={item.key} href={item.href} className={selected ? 'active' : ''} aria-current={selected ? 'page' : undefined}>{item.label}</Link>;
  })}</nav>;
}
