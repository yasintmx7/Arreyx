'use client';

import Link from 'next/link';
import { BookOpen, Check, ChevronDown, Droplets, Landmark, ListFilter, ShieldCheck } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';

const links = [
  { href: '/swap', label: 'Swap', key: 'swap' },
  { href: '/activity', label: 'Activity', key: 'activity' },
];

const tools = [
  { href: '/orders', label: 'Orders', key: 'orders', icon: ListFilter, description: 'Limit and TWAP orders' },
  { href: '/liquidity', label: 'Liquidity', key: 'liquidity', icon: Droplets, description: 'Explore pools and manage positions' },
  { href: '/earn', label: 'Earn', key: 'earn', icon: Landmark, description: 'Compare and manage vaults' },
  { href: '/safety', label: 'Token safety', key: 'safety', icon: ShieldCheck, description: 'Scan contracts and inspect approvals' },
  { href: '/docs', label: 'Docs', key: 'docs', icon: BookOpen, description: 'Guides and references' },
];

export function AppNavigation({ active }: { active: string }) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !container.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', dismissOutside);
    return () => document.removeEventListener('pointerdown', dismissOutside);
  }, [open]);

  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' && open) {
      event.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const step = event.key === 'ArrowDown' ? 1 : -1;
    if (!open) setOpen(true);
    requestAnimationFrame(() => {
      const items = Array.from(panel.current?.querySelectorAll('a') ?? []);
      if (!items.length) return;
      const index = items.findIndex(item => item === document.activeElement);
      const next = index < 0 ? (step === 1 ? 0 : items.length - 1) : (index + step + items.length) % items.length;
      items[next]?.focus();
    });
  }

  return <nav className="app-navigation" aria-label="Main navigation">
    {links.map(item => {
      const selected = active === item.key || (item.key === 'swap' && active === 'bridge');
      return <Link key={item.key} href={item.href} className={selected ? 'active' : ''} aria-current={selected ? 'page' : undefined}>{item.label}</Link>;
    })}
    <div ref={container} className={tools.some(item => item.key === active) ? 'app-tools active' : 'app-tools'}
      onKeyDown={moveFocus} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
      <button ref={trigger} type="button" className="app-tools-trigger" aria-expanded={open} aria-controls={menuId} onClick={() => setOpen(value => !value)}>
        Tools <ChevronDown size={15} aria-hidden="true"/>
      </button>
      <div ref={panel} id={menuId} hidden={!open} className="app-more-menu">
        {tools.map(item => {
          const selected = item.key === active;
          return <Link key={item.key} href={item.href} className={selected ? 'active' : undefined} aria-current={selected ? 'page' : undefined} onClick={() => {
            if (selected) trigger.current?.focus();
            setOpen(false);
          }}>
            <span className="app-tool-icon"><item.icon size={17} aria-hidden="true"/></span>
            <span className="app-tool-label"><strong>{item.label}</strong><small>{item.description}</small></span>
            {selected && <Check size={16} aria-hidden="true"/>}
          </Link>;
        })}
      </div>
    </div>
  </nav>;
}
