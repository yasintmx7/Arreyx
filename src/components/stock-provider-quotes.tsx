'use client';
import { useState } from 'react';

export function StockProviderQuotes({ chainId, token, wallet }: { chainId: number; token: string; wallet: string }) {
  const [provider,setProvider] = useState<'uniswap'|'relay'>('uniswap');
  const [side,setSide] = useState<'buy'|'sell'>('buy');
  const [amount,setAmount] = useState('');
  const [status,setStatus] = useState('');
  const [loading,setLoading] = useState(false);
  async function quote() {
    setLoading(true); setStatus('');
    try {
      const response = await fetch('/api/stock-quotes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({provider,side,amount,chainId,token,wallet})});
      const result = await response.json();
      if (!response.ok) throw Error(result.message ?? 'Quote unavailable.');
      setStatus(result.amountOut ? `Estimated output in token base units ${result.amountOut}${result.minimumAmount ? ` · minimum ${result.minimumAmount}` : ''}` : 'Route found. Output amount unavailable.');
    } catch(error) { setStatus(error instanceof Error ? error.message : 'Quote unavailable.'); }
    finally { setLoading(false); }
  }
  return <section className="tool-panel stock-detail"><h3>Compare provider quotes</h3>
    <div className="order-mode">{(['uniswap','relay'] as const).map(p=><button key={p} disabled={loading} aria-pressed={provider===p} className={provider===p?'active':''} onClick={()=>{setProvider(p);setStatus('');}}>{p==='uniswap'?'Uniswap':'Relay'}</button>)}</div>
    <label className="tool-field">Direction<select value={side} disabled={loading} onChange={e=>{setSide(e.target.value as 'buy'|'sell');setStatus('');}}><option value="buy">Buy with native coin</option><option value="sell">Sell for native coin</option></select></label>
    <label className="tool-field">Input amount in smallest token units<input inputMode="numeric" value={amount} disabled={loading} onChange={e=>{setAmount(e.target.value);setStatus('');}} placeholder="Integer base units"/></label>
    <button className="tool-secondary-button" disabled={loading || !/^[1-9]\d*$/.test(amount)} onClick={quote}>{loading?'Requesting…':'Get quote'}</button>
    {status && <p role="status">{status}</p>}
    <p>Quotes are estimates. Provider execution is available through the LI.FI trading form when an eligible route exists.</p>
  </section>;
}
