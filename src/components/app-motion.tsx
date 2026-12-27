'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
export function AppMotion() {
    const pathname = usePathname();
    useEffect(() => {
        const root = document.querySelector('.live-shell, .info-shell, .docs-shell');
        if (!root)
            return;
        const media = matchMedia('(prefers-reduced-motion: reduce)');
        const update = () => root.setAttribute('data-motion', document.hidden || media.matches ? 'paused' : 'running');
        const observer = new IntersectionObserver(entries => entries.forEach(entry => entry.target.setAttribute('data-in-view', String(entry.isIntersecting))));
        root.querySelectorAll('.tool-panel,.market-chart,.live-pools,.route-status,.docs-article,.info-main').forEach(element => observer.observe(element));
        update();
        document.addEventListener('visibilitychange', update);
        media.addEventListener('change', update);
        return () => { observer.disconnect(); document.removeEventListener('visibilitychange', update); media.removeEventListener('change', update); };
    }, [pathname]);
    return null;
}
export function Skeleton({ label = 'Loading live data' }: {
    label?: string;
}) {
    const root = useRef<HTMLDivElement>(null);
    useEffect(() => { const element = root.current; if (!element || typeof IntersectionObserver === 'undefined')
        return; const observer = new IntersectionObserver(entries => entries.forEach(entry => element.setAttribute('data-in-view', String(entry.isIntersecting)))); observer.observe(element); return () => observer.disconnect(); }, []);
    return <div ref={root} className="app-skeleton" role="status" aria-label={label}><span /><span /><span /><span className="sr-only">{label}</span></div>;
}
export function ValueReveal({ children }: {
    children: ReactNode;
}) {
    return <span className="value-reveal" key={String(children)} aria-label={String(children)}>{typeof children === 'string' || typeof children === 'number' ? [...String(children)].map((char, index) => <span className="rolling-digit" aria-hidden="true" key={index} style={{ animationDelay: index * 12 + 'ms' }}>{char}</span>) : children}</span>;
}
