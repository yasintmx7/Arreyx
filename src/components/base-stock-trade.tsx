'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPublicClient, fallback, http, erc20Abi, encodeFunctionData, formatUnits, isAddress, toHex, type Address, type Hex } from 'viem';
import { stockChain, stockNetwork } from '@/lib/stock-networks';
import type { useEvmWallet } from '@/hooks/use-evm-wallet';
import { paymentsFor, validateStockQuote, stockSwapData } from '@/lib/base-stock-router';
import { parseTokenAmount } from '@/lib/token-amount';
import { saveTransaction, confirmTransaction, failTransaction } from '@/lib/transaction-log';
import type { BaseStock, StockQuote } from '@/lib/base-stock-types';

type Wallet = ReturnType<typeof useEvmWallet>;
async function json(url: string, options?: RequestInit) { const r = await fetch(url, options); const body = await r.json(); if (!r.ok) throw Error(body.message ?? 'Stock-token request unavailable.'); return body; }
export default function BaseStockTrade({ token, wallet, onBusy }: { token: BaseStock; wallet: Wallet; onBusy: (busy: boolean) => void }) {
  const network = stockNetwork(token.chainId);
  const stockPayments = paymentsFor(token.chainId);
  const client = useMemo(() => { const chain = stockChain(token.chainId); return createPublicClient({ chain, transport: fallback(chain.rpcUrls.default.http.map(url => http(url, { timeout: 12000, retryCount: 0 }))) }); }, [token.chainId]);
  const api = (resource: string) => `/api/base-stocks?chainId=${token.chainId}&resource=${resource}`;
  const [side, setSide] = useState<'buy' | 'sell'>('buy');
  const [paymentIndex, setPaymentIndex] = useState(0);
  const [amount, setAmount] = useState('');
  const [slippage, setSlippage] = useState('0.5');
  const [acknowledged, setAcknowledged] = useState(false);
  const [location, setLocation] = useState<{ locationAllowed: boolean; message: string } | null>(null);
  const [quote, setQuote] = useState<StockQuote | null>(null);
  const [allowance, setAllowance] = useState<bigint | null>(null);
  const [balance, setBalance] = useState<bigint | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [hash, setHash] = useState<Hex | null>(null);
  const [now, setNow] = useState(0);
  const alive = useRef(true), locked = useRef(false);
  const payment = stockPayments[paymentIndex];
  const input = side === 'buy' ? payment : token;
  const output = side === 'buy' ? token : payment;
  useEffect(() => { alive.current = true; return () => { alive.current = false; onBusy(false); }; }, [onBusy]);
  useEffect(() => { onBusy(busy || pending); }, [busy, pending, onBusy]);
  useEffect(() => { const controller = new AbortController(); json(`/api/base-stocks?chainId=${token.chainId}&resource=eligibility`, { signal: controller.signal }).then(body => { if (!controller.signal.aborted) setLocation(body); }).catch(() => { if (!controller.signal.aborted) setLocation({ locationAllowed: false, message: 'Location verification is unavailable. Trading cannot be enabled.' }); }); return () => controller.abort(); }, [token.chainId]);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  const expired = !!quote && now - quote.createdAt >= 20000;
  const raw = () => parseTokenAmount(amount, input.decimals);
  const expected = () => ({ chainId: token.chainId, stock: token.address, tokenIn: input.address, tokenOut: output.address, recipient: wallet.account ?? '', amountIn: raw(), slippageBps: Math.round(Number(slippage) * 100) });
  const needsApproval = !!quote && allowance !== null && allowance < BigInt(quote.amountIn);
  const insufficient = !!quote && balance !== null && balance < BigInt(quote.amountIn);
  function invalidate() { setQuote(null); setAllowance(null); setBalance(null); setError(''); setMessage(''); setHash(null); }
  async function checkWallet() {
    if (!alive.current || !wallet.provider || !wallet.account) throw Error('Connect your EVM wallet first.');
    const accounts = await wallet.provider.request<string[]>({ method: 'eth_accounts' });
    const chain = await wallet.provider.request<string>({ method: 'eth_chainId' });
    if (!alive.current || accounts[0]?.toLowerCase() !== wallet.account.toLowerCase() || Number.parseInt(chain, 16) !== token.chainId) throw Error(`Wallet account or network changed. Reconnect on ${network.name} and review again.`);
    if (!isAddress(wallet.account)) throw Error('Invalid connected wallet.');
    return wallet.account as Address;
  }
  async function checkEligibility() {
    if (!acknowledged) throw Error('Confirm that you meet issuer eligibility requirements.');
    const location = await json(api('eligibility'));
    if (!location.locationAllowed) throw Error(location.message);
    const registry = await json(api('assets'));
    const current = (registry.assets as BaseStock[]).find(t => t.chainId === token.chainId && t.address.toLowerCase() === token.address.toLowerCase());
    if (!current || current.decimals !== token.decimals) throw Error('Registry identity changed. Reload this asset.');
    if (current.paused) throw Error('The issuer has paused transfers for this stock token.');
  }
  async function run(operation: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true; setBusy(true); setError(''); setMessage('');
    try { await operation(); } catch (reason) { if (alive.current) { setError(reason instanceof Error ? reason.message : 'The operation could not complete.'); setQuote(null); } }
    finally { locked.current = false; if (alive.current) setBusy(false); }
  }
  async function review() {
    await run(async () => {
      setQuote(null); setHash(null); const account = await checkWallet(); await checkEligibility();
      const units = raw(), bps = Math.round(Number(slippage) * 100);
      if (!Number.isFinite(Number(slippage)) || !Number.isInteger(Number(slippage) * 100) || bps < 1 || bps > 300) throw Error('Slippage must be 0.01%–3%, in steps of 0.01%.');
      setMessage('Comparing actual Uniswap and Aerodrome pool quotes…');
      const next: StockQuote = await json(api('quote'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ stock: token.address, payment: payment.address, side, amount: String(units), recipient: account, slippageBps: bps, eligibilityAcknowledged: true }) });
      validateStockQuote(next, expected());
      const [approved, available, decimals] = await Promise.all([client.readContract({ address: input.address, abi: erc20Abi, functionName: 'allowance', args: [account, next.router] }), client.readContract({ address: input.address, abi: erc20Abi, functionName: 'balanceOf', args: [account] }), client.readContract({ address: input.address, abi: erc20Abi, functionName: 'decimals' })]);
      if (decimals !== input.decimals) throw Error('Onchain token precision does not match this asset.');
      await checkWallet(); validateStockQuote(next, expected());
      if (!alive.current) return;
      setAllowance(approved); setBalance(available); setQuote(next); setNow(Date.now()); setMessage('Review token units, minimum received, router and recipient before signing.');
    });
  }
  async function submit() {
    const reviewed = quote;
    if (!reviewed) return;
    await run(async () => {
      const account = await checkWallet(); validateStockQuote(reviewed, expected()); await checkEligibility();
      const [approved, available] = await Promise.all([client.readContract({ address: input.address, abi: erc20Abi, functionName: 'allowance', args: [account, reviewed.router] }), client.readContract({ address: input.address, abi: erc20Abi, functionName: 'balanceOf', args: [account] })]);
      const units = raw(); if (available < units) throw Error(`Insufficient sell-token balance on ${network.name}.`);
      if (allowance === null || approved !== allowance) throw Error('Allowance changed since review. Request a new quote before choosing an action.');
      const approval = approved < units;
      // Reset an existing insufficient allowance before an exact new approval. Never approve unlimited.
      const approvedUnits = approved > 0n ? 0n : units;
      const to = approval ? input.address : reviewed.router;
      const data = approval ? encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [reviewed.router, approvedUnits] }) : stockSwapData(reviewed);
      setMessage(approval ? 'Simulating the exact token approval…' : 'Simulating the complete swap, including token transfer policies…');
      await client.call({ account, to, data, value: 0n });
      await client.estimateGas({ account, to, data, value: 0n });
      await checkWallet(); validateStockQuote(reviewed, expected());
      if (!alive.current) return;
      setMessage('Confirm the transaction in your wallet.');
      const sent = await wallet.provider!.request<Hex>({ method: 'eth_sendTransaction', params: [{ from: account, to, data, value: '0x0', chainId: toHex(token.chainId) }] });
      if (!/^0x[\da-fA-F]{64}$/.test(sent)) throw Error('Wallet did not return a valid transaction hash.');
      setHash(sent); setPending(true); setQuote(null); const title = approval ? approvedUnits === 0n ? `Reset ${input.symbol} stock-route approval` : `Approve exact ${input.symbol} stock-route amount` : `${side === 'buy' ? 'Buy' : 'Sell'} ${token.symbol}`;
      try { saveTransaction({ hash: sent, title, network: network.name, explorer: `${stockChain(token.chainId).blockExplorers.default.url}/tx/${sent}`, createdAt: Date.now(), status: 'pending' }); } catch { /* Receipt tracking continues if browser storage is unavailable. */ }
      if (alive.current) setMessage(`Submitted. Waiting for the ${network.name} receipt; do not submit again.`);
      const receipt = await client.waitForTransactionReceipt({ hash: sent });
      if (alive.current) setPending(false);
      if (receipt.status !== 'success') { try { failTransaction(sent); } catch { /* Local storage is optional; the chain receipt remains authoritative. */ } throw Error('The transaction reverted. No successful trade is reported.'); }
      try { confirmTransaction(sent); } catch { /* Local storage is optional; the chain receipt remains authoritative. */ }
      if (alive.current) setMessage(approval ? 'Approval confirmed. Request a fresh quote and review again before swapping.' : `Swap confirmed on ${network.name}. Open the receipt to verify exact received tokens.`);
    });
  }
  async function checkReceipt() {
    if (!hash) return;
    await run(async () => { const receipt = await client.getTransactionReceipt({ hash }); if (receipt.status === 'success') { try { confirmTransaction(hash); } catch { /* Receipt remains authoritative. */ } setPending(false); setMessage('Confirmed onchain. Review a fresh quote before another action.'); } else { try { failTransaction(hash); } catch { /* Receipt remains authoritative. */ } setPending(false); throw Error('The transaction reverted.'); } });
  }
  return <section className="base-stock-trade tool-panel"><h3>Trade on {network.name}</h3><div className="order-mode" role="group" aria-label="Stock action">{(['buy', 'sell'] as const).map(s => <button key={s} disabled={busy || pending} aria-pressed={side === s} className={side === s ? 'active' : ''} onClick={() => { invalidate(); setSide(s); setAmount(''); }}>{s === 'buy' ? 'Buy token' : 'Sell token'}</button>)}</div><label className="tool-field">{side === 'buy' ? 'Pay with' : 'Receive'}<select disabled={busy || pending} value={paymentIndex} onChange={e => { invalidate(); setPaymentIndex(Number(e.target.value)); setAmount(''); }}>{stockPayments.map((p, i) => <option value={i} key={p.address}>{p.symbol}</option>)}</select></label><label className="tool-field">Sell amount ({input.symbol} raw token units)<input inputMode="decimal" autoComplete="off" placeholder="0.00" disabled={busy || pending} value={amount} onChange={e => { invalidate(); setAmount(e.target.value); }}/></label><label className="tool-field">Slippage (%)<input inputMode="decimal" disabled={busy || pending} value={slippage} onChange={e => { invalidate(); setSlippage(e.target.value); }}/></label><p className="base-stock-note">Token units are not share counts. ETH on {network.name} is required for gas. WETH is wrapped ETH.</p><a href={token.chainId === 8453 ? `https://api.coinbase.com/v1/tokenized-stocks/prospectus/${encodeURIComponent(token.symbol)}` : 'https://docs.robinhood.com/rhj'} target="_blank" rel="noreferrer">Issuer prospectus ↗</a><label className="base-stock-ack"><input type="checkbox" checked={acknowledged} disabled={busy || pending} onChange={e => { invalidate(); setAcknowledged(e.target.checked); }}/><span>I am not a US person and meet the issuer’s jurisdiction and eligibility requirements.</span></label>{location && <p className="base-stock-note" role="status">{location.message}</p>}{token.paused && <p role="alert">The issuer reports paused transfers. Trading is unavailable.</p>}{quote && <div className="base-stock-review"><h4>Review quote</h4><dl><div><dt>Sell</dt><dd>{amount} {input.symbol}</dd></div><div><dt>Estimated receive</dt><dd>{formatUnits(BigInt(quote.amountOut), output.decimals)} {output.symbol}</dd></div><div><dt>Minimum receive</dt><dd>{formatUnits(BigInt(quote.minAmountOut), output.decimals)} {output.symbol}</dd></div><div><dt>Route</dt><dd>{quote.protocol}</dd></div><div><dt>Input balance</dt><dd>{balance !== null ? formatUnits(balance, input.decimals) : 'Unavailable'} {input.symbol}</dd></div></dl><small>Recipient</small><code>{quote.recipient}</code><small>Router / approval spender</small><code>{quote.router}</code><p>{expired ? 'Quote expired. Refresh before signing.' : `Quote expires in ${Math.max(0, Math.ceil((20000 - (now - quote.createdAt)) / 1000))}s.`}</p><p className="base-stock-note">Highest output among the supported direct routes checked, before gas. No guarantee of the best market price. Approval does not establish transfer eligibility.</p>{insufficient && <p role="alert">Insufficient {input.symbol} balance.</p>}</div>}{error && <p className="tool-alert error" role="alert">{error}</p>}{message && <p role="status">{message}</p>}{pending && <button disabled={busy} onClick={checkReceipt}>Check pending receipt</button>}{hash && <a href={`${stockChain(token.chainId).blockExplorers.default.url}/tx/${hash}`} target="_blank" rel="noreferrer">View transaction receipt ↗</a>}{!wallet.account ? <button className="home-primary" onClick={() => wallet.connect()}>Connect wallet</button> : wallet.chainId !== token.chainId ? <button className="home-primary" onClick={() => { wallet.switchChain(token.chainId).catch(e => setError(e.message)); }}>Switch wallet to {network.name}</button> : quote && !expired ? <button className="home-primary" disabled={busy || pending || insufficient || !acknowledged || !location?.locationAllowed || token.paused} onClick={submit}>{busy ? 'Working…' : needsApproval ? allowance! > 0n ? 'Reset existing approval' : `Approve exact ${input.symbol} amount` : 'Confirm swap in wallet'}</button> : <button className="home-primary" disabled={busy || pending || !amount || !acknowledged || !location?.locationAllowed || token.paused} onClick={review}>{busy ? 'Comparing routes…' : 'Get quote & review'}</button>}<p className="base-stock-note">Need funds on {network.name}? <Link href="/bridge">Open Bridge</Link> and choose {network.name} as the destination. Stock-token bridging is not offered here.</p></section>;
}
