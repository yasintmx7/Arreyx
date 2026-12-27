'use client';

import { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';

export function DocsCopyButton({ text }: { text: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'error'>('idle');
  useEffect(() => {
    if (state === 'idle') return;
    const timer = window.setTimeout(() => setState('idle'), 2200);
    return () => window.clearTimeout(timer);
  }, [state]);

  async function copy() {
    try { await navigator.clipboard.writeText(text); setState('copied'); }
    catch { setState('error'); }
  }

  return <button className="docs-copy-button" onClick={copy} aria-live="polite">{state === 'copied' ? <Check size={14} /> : <Copy size={14} />}{state === 'copied' ? 'Copied' : state === 'error' ? 'Copy unavailable' : 'Copy page'}</button>;
}
