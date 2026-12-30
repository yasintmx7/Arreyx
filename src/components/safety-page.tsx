'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, Ban, ExternalLink, Search, ShieldCheck } from 'lucide-react';
import { NONFUNGIBLE_POSITION_MANAGER_ADDRESSES } from '@uniswap/sdk-core';
import { arbitrum, base, bsc, mainnet, polygon } from 'viem/chains';
import { createPublicClient, encodeFunctionData, erc20Abi, formatUnits, getAddress, http, isAddress } from 'viem';
import { ToolShell } from './tool-shell';
import {useChainCatalog} from '@/hooks/use-chain-catalog';
import { useEvmWallet } from '@/hooks/use-evm-wallet';
import { rpcUrlFor } from '@/lib/network-config';
import { confirmTransaction, failTransaction, saveTransaction } from '@/lib/transaction-log';

const safetyNetworks = {
  1: { name: 'Ethereum', chain: mainnet, explorer: 'https://etherscan.io' },
  8453: { name: 'Base', chain: base, explorer: 'https://basescan.org' },
  42161: { name: 'Arbitrum', chain: arbitrum, explorer: 'https://arbiscan.io' },
  56: { name: 'BNB Chain', chain: bsc, explorer: 'https://bscscan.com' },
  137: { name: 'Polygon', chain: polygon, explorer: 'https://polygonscan.com' },
} as const;

type NetworkId = keyof typeof safetyNetworks;
type SecurityResult = Record<string, string | null | undefined>;
type Allowance = { owner:string;token:string;spender:string;chain:number;symbol: string; decimals: number; raw: bigint; formatted: string };

function flag(value: string | null | undefined, inverse = false) {
  if (value == null) return 'Unknown';
  const active = value === '1';
  return (inverse ? !active : active) ? 'Yes' : 'No';
}

function riskSummary(result: SecurityResult) {
  const critical = ['is_honeypot', 'cannot_sell_all', 'hidden_owner', 'owner_change_balance'];
  const warnings = ['transfer_pausable', 'is_blacklisted', 'selfdestruct', 'external_call'];
  const criticalCount = critical.filter(key => result[key] === '1').length;
  const warningCount = warnings.filter(key => result[key] === '1').length;
  const buyTax = Number(result.buy_tax ?? 0);
  const sellTax = Number(result.sell_tax ?? 0);
  const highTax = Math.max(buyTax, sellTax) >= 0.05;
  const count = criticalCount + warningCount + (highTax ? 1 : 0);
  if (criticalCount) return { tone: 'high', label: `${count} elevated signal${count === 1 ? '' : 's'}` };
  if (count || result.is_open_source === '0') return { tone: 'medium', label: `${Math.max(count, 1)} caution signal${Math.max(count, 1) === 1 ? '' : 's'}` };
  return { tone: 'low', label: 'No flagged signals in this scan' };
}

export function SafetyPage() {
  const wallet = useEvmWallet();
  const catalog=useChainCatalog();
  const [networkId, setNetworkId] = useState<NetworkId>(1);
  const [token, setToken] = useState('0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48');
  const [spender, setSpender] = useState(NONFUNGIBLE_POSITION_MANAGER_ADDRESSES[1]);
  const [security, setSecurity] = useState<SecurityResult | null>(null);
  const [allowance, setAllowance] = useState<Allowance | null>(null);
  const [busy, setBusy] = useState<'scan' | 'allowance' | 'revoke' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const network = safetyNetworks[networkId];
  const allowanceMatches=!!allowance&&allowance.owner.toLowerCase()===wallet.account?.toLowerCase()&&allowance.chain===networkId&&allowance.token.toLowerCase()===token.toLowerCase()&&allowance.spender.toLowerCase()===spender.toLowerCase();

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const params = new URLSearchParams(window.location.search);
      const requestedNetwork = Number(params.get('network')) as NetworkId;
      const requestedToken = params.get('token');
      if (requestedNetwork in safetyNetworks) {
        setNetworkId(requestedNetwork);
        setSpender(NONFUNGIBLE_POSITION_MANAGER_ADDRESSES[requestedNetwork] ?? '');
      }
      if (requestedToken && isAddress(requestedToken)) setToken(getAddress(requestedToken));
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  function changeNetwork(next: NetworkId) {
    setNetworkId(next); setSecurity(null); setAllowance(null); setError(null);
    setSpender(NONFUNGIBLE_POSITION_MANAGER_ADDRESSES[next] ?? '');
  }

  async function scanToken() {
    try {
      if (!isAddress(token)) throw new Error('Enter a valid token contract address.');
      setBusy('scan'); setError(null); setSecurity(null);
      const response = await fetch(`https://api.gopluslabs.io/api/v1/token_security/${networkId}?contract_addresses=${getAddress(token)}`,{signal:AbortSignal.timeout(12_000)});
      if (!response.ok) throw new Error(`Token-security service returned ${response.status}.`);
      const body: { code?: number; result?: Record<string, SecurityResult>; message?: string } = await response.json();
      const result = body.result?.[token.toLowerCase()] ?? body.result?.[getAddress(token).toLowerCase()];
      if (!result) throw new Error(body.message || 'No security record was returned for this token.');
      setSecurity(result);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Token scan failed.'); }
    finally { setBusy(null); }
  }

  async function inspectAllowance() {
    try {
      setBusy('allowance');
      const account = wallet.account ?? await wallet.connect();
      if (!account) throw new Error(wallet.error ?? 'Connect an EVM wallet to inspect this allowance.');
      if (!isAddress(token) || !isAddress(spender)) throw new Error('Enter valid token and spender contract addresses.');
      setBusy('allowance'); setError(null); setAllowance(null);
      const client = createPublicClient({ chain: network.chain, transport: http(rpcUrlFor(networkId)) });
      const tokenAddress = getAddress(token);
      const [symbol, decimals, raw] = await Promise.all([
        client.readContract({ address: tokenAddress, abi: erc20Abi, functionName: 'symbol' }),
        client.readContract({ address: tokenAddress, abi: erc20Abi, functionName: 'decimals' }),
        client.readContract({ address: tokenAddress, abi: erc20Abi, functionName: 'allowance', args: [getAddress(account), getAddress(spender)] }),
      ]);
      setAllowance({ owner:account,token:tokenAddress,spender:getAddress(spender),chain:networkId,symbol, decimals, raw, formatted: formatUnits(raw, decimals) });
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Allowance lookup failed.'); }
    finally { setBusy(null); }
  }

  async function revoke() {
    try {
      if (!wallet.account || !wallet.provider || !allowance || !allowanceMatches) throw new Error('Inspect a connected-wallet allowance first.');
      if (!window.confirm(`Revoke the full ${allowance.symbol} allowance for ${spender}? Your wallet will request an on-chain transaction.`)) return;
      if (wallet.chainId !== networkId) await wallet.switchChain(networkId);
      setBusy('revoke'); setError(null);
      const client = createPublicClient({ chain: network.chain, transport: http(rpcUrlFor(networkId)) });
      const hash = await wallet.provider.request<`0x${string}`>({ method: 'eth_sendTransaction', params: [{ from: wallet.account, to: getAddress(token), data: encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [getAddress(spender), 0n] }), value: '0x0' }] });
      saveTransaction({ hash, title: `Revoke ${allowance.symbol} allowance`, network: network.name, explorer: `${network.explorer}/tx/`, createdAt: Date.now(), status: 'pending' });
      const receipt=await client.waitForTransactionReceipt({hash});
      if(receipt.status!=='success'){failTransaction(hash);throw Error('The revocation reverted. The allowance was not confirmed as revoked.');}
      confirmTransaction(hash);
      setAllowance({ ...allowance, raw: 0n, formatted: '0' });
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Approval revocation failed.'); }
    finally { setBusy(null); }
  }

  return <ToolShell active="safety" title="Safety center" subtitle="Inspect token risk signals and revoke real ERC-20 allowances." account={wallet.account} onConnect={wallet.connect} wide>
    {error && <div className="tool-alert error">{error}</div>}
    <div className="tool-grid safety-grid"><section className="tool-panel"><h2 className="tool-section-title"><ShieldCheck size={19} /> Token scanner</h2><p className="tool-section-copy">Security fields are requested live from GoPlus. Unknown fields stay unknown rather than being treated as safe.</p>
      <label className="tool-field">Network<select disabled={busy!==null} value={networkId} onChange={event => changeNetwork(Number(event.target.value) as NetworkId)}>{Object.entries(safetyNetworks).map(([id, item]) => <option key={id} value={id}>{item.name}</option>)}</select></label>
      <label className="tool-field">Token contract<input disabled={busy!==null} value={token} onChange={event => { setToken(event.target.value); setSecurity(null); setAllowance(null); }} spellCheck={false} /></label>
      <button className="tool-primary" disabled={busy !== null} aria-busy={busy === 'scan'} onClick={scanToken}><Search size={17} /> {busy === 'scan' ? 'Scanning…' : 'Scan token'}</button>
      {security && <div className="security-results"><div className="security-token"><div><strong>{security.token_symbol || 'Token'}</strong><span>{security.token_name || getAddress(token)}</span></div><a href={`${network.explorer}/token/${getAddress(token)}`} target="_blank" rel="noopener noreferrer">Explorer <ExternalLink size={13} /></a></div><div className={`risk-summary ${riskSummary(security).tone}`}><ShieldCheck size={16} /><div><strong>{riskSummary(security).label}</strong><span>Review every field below. A scan cannot guarantee a token is safe.</span></div></div><dl><div><dt>Honeypot</dt><dd>{flag(security.is_honeypot)}</dd></div><div><dt>Open source</dt><dd>{flag(security.is_open_source)}</dd></div><div><dt>Proxy contract</dt><dd>{flag(security.is_proxy)}</dd></div><div><dt>Owner can change balances</dt><dd>{flag(security.owner_change_balance)}</dd></div><div><dt>Hidden owner</dt><dd>{flag(security.hidden_owner)}</dd></div><div><dt>Cannot sell all</dt><dd>{flag(security.cannot_sell_all)}</dd></div><div><dt>Buy tax</dt><dd>{security.buy_tax == null ? 'Unknown' : `${Number(security.buy_tax) * 100}%`}</dd></div><div><dt>Sell tax</dt><dd>{security.sell_tax == null ? 'Unknown' : `${Number(security.sell_tax) * 100}%`}</dd></div><div><dt>Holder count</dt><dd>{security.holder_count ? Number(security.holder_count).toLocaleString() : 'Unknown'}</dd></div><div><dt>Transfer pausable</dt><dd>{flag(security.transfer_pausable)}</dd></div></dl></div>}
    </section>
    <section className="tool-panel"><h2 className="tool-section-title"><Ban size={19} /> Approval manager</h2><p className="tool-section-copy">Inspect one exact token/spender pair directly on-chain, then set its allowance to zero from your wallet.</p>
      <label className="tool-field">Spender contract<input disabled={busy!==null} value={spender} onChange={event => { setSpender(event.target.value); setAllowance(null); }} placeholder="Protocol spender address" spellCheck={false} /></label>
      <div className="spender-shortcuts"><button disabled={busy!==null} onClick={() => {setSpender(NONFUNGIBLE_POSITION_MANAGER_ADDRESSES[networkId] ?? '');setAllowance(null);}}>Uniswap V3 manager</button><button disabled={busy!==null||!catalog.chains.find(c=>c.id===networkId)?.diamondAddress} onClick={() => {setSpender(catalog.chains.find(c=>c.id===networkId)?.diamondAddress??'');setAllowance(null);}}>LI.FI diamond</button></div>
      <button className="tool-secondary-button" disabled={busy !== null} aria-busy={busy === 'allowance'} onClick={inspectAllowance}>{busy === 'allowance' ? 'Reading allowance…' : 'Inspect allowance'}</button>
      {allowance && allowanceMatches && <div className="allowance-card"><span>Current allowance</span><strong>{allowance.formatted} {allowance.symbol}</strong><small>{allowance.raw === 0n ? 'No approval is active for this pair.' : 'This spender can transfer up to this amount.'}</small>{allowance.raw > 0n && <button className="revoke-button" disabled={busy !== null} aria-busy={busy === 'revoke'} onClick={revoke}><AlertTriangle size={16} /> {busy === 'revoke' ? 'Waiting for wallet…' : 'Revoke allowance'}</button>}</div>}
      <p className="safety-note">Approval discovery requires a token and spender address. This tool reads and revokes the exact pair you enter; it does not claim to enumerate every historical approval.</p>
    </section></div>
  </ToolShell>;
}
