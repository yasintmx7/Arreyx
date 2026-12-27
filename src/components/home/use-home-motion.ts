'use client';

import { useEffect, type RefObject } from 'react';
import styles from './home.module.css';

const clamp = (value: number) => Math.max(0, Math.min(1, value));

export function useHomeMotion(root: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const page = root.current;
    if (!page) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const desktopPointer = window.matchMedia('(min-width: 801px) and (hover: hover) and (pointer: fine)');
    const motion = [...page.querySelectorAll<HTMLElement>('[data-motion]')];
    const reveals = [...page.querySelectorAll<HTMLElement>('[data-reveal]')];
    const visible = new Set<HTMLElement>();
    const steps = page.querySelector<HTMLElement>('[data-how-motion]');
    const track = steps?.querySelector<HTMLElement>('[data-step-track]');
    const cards = [...(steps?.querySelectorAll<HTMLElement>('[data-how-step]') ?? [])];
    const hero = page.querySelector<HTMLElement>('[data-parallax-region]');
    const background = page.querySelector<HTMLElement>('[data-network-background]');
    let scrollFrame = 0;
    let pointerFrame = 0;
    let latestPointer: { x: number; y: number; card: HTMLElement | null; inHero: boolean } | null = null;

    function syncPlayback() {
      page!.setAttribute('data-page-visibility', document.hidden ? 'hidden' : 'visible');
      motion.forEach(element => {
        element.dataset.motion = !document.hidden && !reduced.matches && visible.has(element) ? 'running' : 'paused';
      });
    }

    function updateSteps() {
      scrollFrame = 0;
      if (!track || !steps || !visible.has(steps) || document.hidden) return;
      const narrow = window.innerWidth <= 600;
      const first = cards[0];
      const last = cards.at(-1);
      if (!first || !last) return;
      const length = narrow ? last.offsetTop - first.offsetTop : last.offsetLeft - first.offsetLeft;
      const bounds = track.getBoundingClientRect();
      const progress = reduced.matches ? 1 : narrow
        ? clamp((window.innerHeight * .72 - bounds.top - 26) / Math.max(length, 1))
        : clamp((window.innerHeight * .82 - bounds.top) / (window.innerHeight * .4));
      track.style.setProperty('--step-line-length', `${length}px`);
      track.style.setProperty('--steps-progress', progress.toFixed(4));
      cards.forEach((card, index) => { card.dataset.active = String(progress > .01 && progress >= index / Math.max(cards.length - 1, 1) - .025); });
    }

    function queueSteps() {
      if (!scrollFrame && !document.hidden && steps && visible.has(steps)) scrollFrame = requestAnimationFrame(updateSteps);
    }

    function resetPointer() {
      if (pointerFrame) cancelAnimationFrame(pointerFrame);
      pointerFrame = 0;
      latestPointer = null;
      background?.style.setProperty('--drift-x', '0px');
      background?.style.setProperty('--drift-y', '0px');
    }

    function onPointerMove(event: PointerEvent) {
      if (reduced.matches || !desktopPointer.matches || document.hidden) return;
      const target = event.target instanceof Element ? event.target : null;
      const card = target?.closest<HTMLElement>('[data-spotlight]') ?? null;
      const inHero = Boolean(hero && background && visible.has(background) && target && hero.contains(target));
      if (!card && !inHero) { if (latestPointer?.inHero) resetPointer(); return; }
      latestPointer = { x: event.clientX, y: event.clientY, card, inHero };
      if (pointerFrame) return;
      pointerFrame = requestAnimationFrame(() => {
        pointerFrame = 0;
        if (!latestPointer || document.hidden || reduced.matches || !desktopPointer.matches) return;
        const { x, y, card: activeCard, inHero: overHero } = latestPointer;
        const cardBounds = activeCard?.getBoundingClientRect();
        const heroBounds = overHero ? hero?.getBoundingClientRect() : null;
        if (activeCard && cardBounds) {
          activeCard.style.setProperty('--spot-x', `${(x - cardBounds.left).toFixed(1)}px`);
          activeCard.style.setProperty('--spot-y', `${(y - cardBounds.top).toFixed(1)}px`);
        }
        if (background && heroBounds) {
          background.style.setProperty('--drift-x', `${((x - heroBounds.left) / heroBounds.width * 2 - 1) * 9}px`);
          background.style.setProperty('--drift-y', `${((y - heroBounds.top) / heroBounds.height * 2 - 1) * 6}px`);
        }
      });
    }

    function syncPointer() {
      page!.removeEventListener('pointermove', onPointerMove);
      if (!reduced.matches && desktopPointer.matches) page!.addEventListener('pointermove', onPointerMove, { passive: true });
      else resetPointer();
    }

    function onPreferenceChange() {
      if (reduced.matches) reveals.forEach(element => element.classList.add(styles.revealed));
      syncPointer();
      syncPlayback();
      queueSteps();
    }

    function onVisibilityChange() {
      if (document.hidden) {
        cancelAnimationFrame(scrollFrame);
        scrollFrame = 0;
        resetPointer();
      }
      syncPlayback();
      queueSteps();
    }

    const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
      entries.forEach(entry => {
        const element = entry.target as HTMLElement;
        if (entry.isIntersecting) {
          visible.add(element);
          if (element.hasAttribute('data-reveal')) element.classList.add(styles.revealed);
        } else visible.delete(element);
      });
      syncPlayback();
      queueSteps();
    }, { threshold: 0 }) : null;

    if (observer) {
      page.setAttribute('data-enhanced', 'true');
      new Set([...motion, ...reveals]).forEach(element => observer.observe(element));
    } else {
      motion.forEach(element => visible.add(element));
      reveals.forEach(element => element.classList.add(styles.revealed));
    }
    const resize = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(queueSteps) : null;
    if (track) resize?.observe(track);
    onPreferenceChange();
    page.addEventListener('pointerleave', resetPointer);
    window.addEventListener('scroll', queueSteps, { passive: true });
    window.addEventListener('resize', queueSteps, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);
    reduced.addEventListener('change', onPreferenceChange);
    desktopPointer.addEventListener('change', syncPointer);
    return () => {
      observer?.disconnect();
      resize?.disconnect();
      cancelAnimationFrame(scrollFrame);
      resetPointer();
      page.removeEventListener('pointermove', onPointerMove);
      page.removeEventListener('pointerleave', resetPointer);
      window.removeEventListener('scroll', queueSteps);
      window.removeEventListener('resize', queueSteps);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      reduced.removeEventListener('change', onPreferenceChange);
      desktopPointer.removeEventListener('change', syncPointer);
    };
  }, [root]);
}
