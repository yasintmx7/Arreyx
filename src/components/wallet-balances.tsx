'use client';

import { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Wallet } from 'lucide-react';
import { createPublicClient, defineChain, formatUnits, http } from 'viem';
import { rpcUrlFor, solanaRpcUrl } from '@/lib/network-config';
import {useChainCatalog} from '@/hooks/use-chain-catalog';

type Selection = { fromChain: number; fromToken: string; toChain: number; toToken: string };
type BalanceRow = { key: string; symbol: string; amount: string; status: 'ready' | 'error' };
type BalanceState = { status: 'loading' | 'ready'; rows: BalanceRow[]; updatedAt?: number };

const solanaId = 1151111081099710;
const solanaNative = '11111111111111111111111111111111';
const zeroAddress = '0x0000000000000000000000000000000000000000';
const erc20 = [
  { type: 'function', name: 'balanceOf', stateMutability: 'view', inputs: [{ name: 'account', type: 'address' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'decimals', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint8' }] },
  { type: 'function', name: 'symbol', stateMutability: 'view', inputs: [], outputs: [{ type: 'string' }] },
] as const;

function formatBalance(value: bigint, decimals: number) {
  const amount = Number(formatUnits(value, decimals));
  if (!Number.isFinite(amount)) return formatUnits(value, decimals);
  if (amount === 0) return '0';
  if (amount < 0.000001) return '<0.000001';
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 6 }).format(amount);
}
async function solanaRpc<T>(method: string, params: unknown[]): Promise<T> {
  const response = await fetch(solanaRpcUrl, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  if (!response.ok) throw new Error(`Solana RPC returned ${response.status}`);
  const body: { result?: T; error?: { message?: string } } = await response.json();
  if (body.error || body.result == null) throw new Error(body.error?.message ?? 'Solana RPC returned no result');
  return body.result;
}

export function WalletBalances({ accounts, selection }: { accounts: { evm: string | null; solana: string | null }; selection: Selection }) {
  const networkId = selection.fromChain;
  const [refresh, setRefresh] = useState(0);
  const [balance, setBalance] = useState<BalanceState>({ status: 'loading', rows: [] });
  const catalog=useChainCatalog();
  const metadata=catalog.chains.find(item=>item.id===networkId);
  const chain=useMemo(()=>metadata?.chainType==='EVM'&&metadata.metamask?.rpcUrls.length?defineChain({id:metadata.id,name:metadata.name,nativeCurrency:metadata.metamask.nativeCurrency,rpcUrls:{default:{http:metadata.metamask.rpcUrls}}}):undefined,[metadata]);
  const account = networkId === solanaId ? accounts.solana : accounts.evm;
  const tokens = useMemo(() => Array.from(new Set([
    selection.fromChain === networkId ? selection.fromToken : null,
    selection.toChain === networkId ? selection.toToken : null,
  ].filter((address): address is string => Boolean(address && address !== zeroAddress && address !== solanaNative && address.toLowerCase() !== metadata?.nativeToken.address.toLowerCase())).map(address => networkId === solanaId ? address : address.toLowerCase()))), [networkId, selection.fromChain, selection.fromToken, selection.toChain, selection.toToken, metadata]);

  useEffect(() => {
    if (!account || !chain && networkId !== solanaId) return;
    let cancelled = false;
    async function load() {
      setBalance({ status: 'loading', rows: [] });
      if (networkId === solanaId) {
        const reads = await Promise.allSettled([
          solanaRpc<{ value: number }>('getBalance', [account, { commitment: 'confirmed' }]).then(result => ({ key: 'native', symbol: 'SOL', amount: formatBalance(BigInt(result.value), 9), status: 'ready' as const })),
          ...tokens.map(async mint => {
            const result = await solanaRpc<{ value: { account: { data: { parsed: { info: { tokenAmount: { amount: string; decimals: number } } } } } }[] }>('getTokenAccountsByOwner', [account, { mint }, { encoding: 'jsonParsed', commitment: 'confirmed' }]);
            const amounts = result.value.map(item => item.account.data.parsed.info.tokenAmount);
            const total = amounts.reduce((sum, item) => sum + BigInt(item.amount), 0n);
            return { key: mint, symbol: `${mint.slice(0, 5)}…${mint.slice(-4)}`, amount: amounts.length ? formatBalance(total, amounts[0].decimals) : '0', status: 'ready' as const };
          }),
        ]);
        if (!cancelled) setBalance({ status: 'ready', rows: reads.map((result, index) => result.status === 'fulfilled' ? result.value : { key: index === 0 ? 'native' : tokens[index - 1], symbol: index === 0 ? 'SOL' : `${tokens[index - 1].slice(0, 5)}…${tokens[index - 1].slice(-4)}`, amount: 'Unavailable', status: 'error' }), updatedAt: Date.now() });
        return;
      }
      if (!chain) return;
      const client = createPublicClient({ chain, transport: http(rpcUrlFor(networkId)) });
      const address = account as `0x${string}`;
      const results = await Promise.allSettled([
        client.getBalance({ address }).then(value => ({ key: 'native', symbol: chain.nativeCurrency.symbol, amount: formatBalance(value, chain.nativeCurrency.decimals), status: 'ready' as const })),
        ...tokens.map(async token => {
          const tokenAddress = token as `0x${string}`;
          const [symbol, decimals, value] = await Promise.all([
            client.readContract({ address: tokenAddress, abi: erc20, functionName: 'symbol' }),
            client.readContract({ address: tokenAddress, abi: erc20, functionName: 'decimals' }),
            client.readContract({ address: tokenAddress, abi: erc20, functionName: 'balanceOf', args: [address] }),
          ]);
          return { key: token, symbol, amount: formatBalance(value, decimals), status: 'ready' as const };
        }),
      ]);
      if (!cancelled) setBalance({ status: 'ready', rows: results.map((result, index) => result.status === 'fulfilled' ? result.value : { key: index === 0 ? 'native' : tokens[index - 1], symbol: index === 0 ? chain.nativeCurrency.symbol : `${tokens[index - 1].slice(0, 6)}…${tokens[index - 1].slice(-4)}`, amount: 'Unavailable', status: 'error' }), updatedAt: Date.now() });
    }
    load();
    const interval = window.setInterval(() => setRefresh(value => value + 1), 60_000);
    return () => { cancelled = true; window.clearInterval(interval); };
  }, [account, chain, networkId, tokens, refresh]);

  return <section className="balances-strip" aria-label="Connected wallet balances">
    <span className="balances-strip-label"><Wallet size={14} /> {metadata?.name ?? (networkId===solanaId?'Solana':'Network')} balance</span>
    {!account ? <span className="balances-strip-empty">—</span> : balance.status === 'loading' ? <span className="balances-strip-empty" role="status">Loading…</span> : <div className="balances-strip-list">{balance.rows.map(row => <span key={row.key} title={row.key}><strong className={row.status === 'error' ? 'balance-error' : ''}>{row.amount}</strong> {row.symbol}</span>)}</div>}
    <button aria-label="Refresh balances" title="Refresh balances" disabled={!account} onClick={() => setRefresh(value => value + 1)}><RefreshCw size={15} /></button>
  </section>;
}
