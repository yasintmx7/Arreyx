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

const securityFields = [
  ['is_honeypot', 'Honeypot'],
  ['is_open_source', 'Open source'],
  ['is_proxy', 'Proxy contract'],
  ['owner_change_balance', 'Owner can change balances'],
  ['hidden_owner', 'Hidden owner'],
  ['cannot_sell_all', 'Cannot sell all'],
  ['transfer_pausable', 'Transfer pausable'],
  ['is_blacklisted', 'Blacklist controls'],
  ['selfdestruct', 'Self-destruct capability'],
  ['external_call', 'External calls'],
] as const;

function flag(value: string | null | undefined) {
  return value === '1' ? 'Yes' : value === '0' ? 'No' : 'Unknown';
}

function numericField(value: unknown) {
  if (typeof value !== 'number' && (typeof value !== 'string' || value.trim() === '')) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

function riskSummary(result: SecurityResult) {
  const critical = ['is_honeypot', 'cannot_sell_all', 'hidden_owner', 'owner_change_balance'];
  const warnings = ['transfer_pausable', 'is_blacklisted', 'selfdestruct', 'external_call'];
  if (critical.some(key => result[key] === '1')) return { tone: 'high', label: 'Elevated token risk' };
  const taxes = [numericField(result.buy_tax), numericField(result.sell_tax)];
  if (warnings.some(key => result[key] === '1') || result.is_open_source === '0' || taxes.some(tax => tax !== null && tax >= 0.05)) {
    return { tone: 'medium', label: 'Caution signals found' };
  }
  if (securityFields.some(([key]) => flag(result[key]) === 'Unknown') || taxes.includes(null)) {
    return { tone: 'medium', label: 'Incomplete scan' };
  }
  return { tone: 'neutral', label: 'No flagged signals reported' };
}

function taxValue(value: string | null | undefined) {
  const ratio = numericField(value);
  return ratio === null ? 'Unknown' : new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 3 }).format(ratio);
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
  const [scanError, setScanError] = useState<string | null>(null);
  const [approvalError, setError] = useState<string | null>(null);
  const network = safetyNetworks[networkId];
  const tokenAddress = token.trim();
  const spenderAddress = spender.trim();
  const manager = NONFUNGIBLE_POSITION_MANAGER_ADDRESSES[networkId];
  const lifiSpender = catalog.chains.find(chain => chain.id === networkId)?.diamondAddress;
  const risk = security ? riskSummary(security) : null;
  const allowanceMatches=!!allowance&&allowance.owner.toLowerCase()===wallet.account?.toLowerCase()&&allowance.chain===networkId&&allowance.token.toLowerCase()===tokenAddress.toLowerCase()&&allowance.spender.toLowerCase()===spenderAddress.toLowerCase();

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
    setNetworkId(next); setSecurity(null); setAllowance(null); setScanError(null); setError(null);
    setSpender(NONFUNGIBLE_POSITION_MANAGER_ADDRESSES[next] ?? '');
  }

  async function scanToken() {
    if (busy) return;
    setScanError(null);
    setSecurity(null);
    if (!isAddress(tokenAddress)) {
      setScanError('Enter a valid token contract address.');
      return;
    }
    setBusy('scan');
    try {
      const address = getAddress(tokenAddress);
      const response = await fetch(`https://api.gopluslabs.io/api/v1/token_security/${networkId}?contract_addresses=${address}`, {
        signal: AbortSignal.timeout(12_000),
      });
      if (!response.ok) throw new Error(`Token-security service returned ${response.status}.`);
      const body: { code?: number; result?: Record<string, SecurityResult>; message?: string } = await response.json();
      const result = body.result?.[address.toLowerCase()];
      if (!result) throw new Error(body.message || 'No security record was returned for this token.');
      setSecurity(result);
    } catch (reason) {
      setScanError(reason instanceof Error ? reason.message : 'Token scan failed.');
    } finally {
      setBusy(null);
    }
  }

  async function inspectAllowance() {
    if (busy) return;
    setError(null);
    setAllowance(null);
    if (!isAddress(tokenAddress) || !isAddress(spenderAddress)) {
      setError('Enter valid token and spender contract addresses.');
      return;
    }
    try {
      setBusy('allowance');
      const account = wallet.account ?? await wallet.connect();
      if (!account) throw new Error(wallet.error ?? 'Connect an EVM wallet to inspect this allowance.');
      const client = createPublicClient({ chain: network.chain, transport: http(rpcUrlFor(networkId), { timeout: 12_000, retryCount: 0 }) });
      const contract = getAddress(tokenAddress);
      const [symbol, decimals, raw] = await Promise.all([
        client.readContract({ address: contract, abi: erc20Abi, functionName: 'symbol' }),
        client.readContract({ address: contract, abi: erc20Abi, functionName: 'decimals' }),
        client.readContract({ address: contract, abi: erc20Abi, functionName: 'allowance', args: [getAddress(account), getAddress(spenderAddress)] }),
      ]);
      setAllowance({ owner:account,token:contract,spender:getAddress(spenderAddress),chain:networkId,symbol, decimals, raw, formatted: formatUnits(raw, decimals) });
    } catch (reason) { setError(reason instanceof Error ? reason.message.split('\n')[0] : 'Allowance lookup failed.'); }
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

  function changeSpender(value: string) {
    setSpender(value.trim());
    setAllowance(null);
    setError(null);
  }

  return <ToolShell active="safety" title="Token safety" subtitle="Check a token for risk signals and review a wallet’s ERC-20 approval." account={wallet.account} onConnect={wallet.connect} wide hideContext>
    <section className="tool-panel safety-target" aria-label="Token to check">
      <label className="tool-field">Network
        <select disabled={busy !== null} value={networkId} onChange={event => changeNetwork(Number(event.target.value) as NetworkId)}>
          {Object.entries(safetyNetworks).map(([id, item]) => <option key={id} value={id}>{item.name}</option>)}
        </select>
      </label>
      <label className="tool-field">Token contract
        <input disabled={busy !== null} value={token} onKeyDown={event => { if (event.key === 'Enter') void scanToken(); }}
          onChange={event => { setToken(event.target.value.trim()); setSecurity(null); setAllowance(null); setScanError(null); setError(null); }}
          placeholder="0x…" autoComplete="off" autoCapitalize="none" spellCheck={false}/>
      </label>
    </section>
    <div className="tool-grid safety-grid">
      <section className="tool-panel">
        <h2 className="tool-section-title"><ShieldCheck size={19}/> Token scan</h2>
        <p className="tool-section-copy">GoPlus reports contract controls, trading restrictions and taxes. Some fields may be unavailable.</p>
        <button className="tool-primary" disabled={busy !== null} aria-busy={busy === 'scan'} onClick={scanToken}>
          <Search size={17}/> {busy === 'scan' ? 'Scanning…' : 'Scan token'}
        </button>
        {scanError && <p className="tool-alert error" role="alert">{scanError}</p>}
        {security && risk && <div className="security-results" aria-live="polite">
          <div className="security-token">
            <div><strong>{security.token_symbol || 'Token'}</strong><span>{security.token_name || getAddress(tokenAddress)}</span></div>
            <a href={`${network.explorer}/token/${getAddress(tokenAddress)}`} target="_blank" rel="noopener noreferrer">Explorer <ExternalLink size={13}/></a>
          </div>
          <div className={`risk-summary ${risk.tone}`}><ShieldCheck size={16}/><div><strong>{risk.label}</strong><span>A scan cannot establish that a token is safe.</span></div></div>
          <dl>
            {securityFields.map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{flag(security[key])}</dd></div>)}
            <div><dt>Buy tax</dt><dd>{taxValue(security.buy_tax)}</dd></div>
            <div><dt>Sell tax</dt><dd>{taxValue(security.sell_tax)}</dd></div>
            <div><dt>Holder count</dt><dd>{numericField(security.holder_count)?.toLocaleString('en-US') ?? 'Unknown'}</dd></div>
          </dl>
        </div>}
      </section>
      <section className="tool-panel">
        <h2 className="tool-section-title"><Ban size={19}/> Approval manager</h2>
        <p className="tool-section-copy">Read the connected wallet’s allowance for the selected token and one spender. Revoking sets that allowance to zero.</p>
        <form onSubmit={event => { event.preventDefault(); void inspectAllowance(); }}>
          <label className="tool-field">Spender contract<input disabled={busy !== null} value={spender} onChange={event => changeSpender(event.target.value)} placeholder="0x…" autoComplete="off" autoCapitalize="none" spellCheck={false}/></label>
          <div className="spender-shortcuts">
            {manager && <button type="button" disabled={busy !== null} onClick={() => changeSpender(manager)}>Uniswap V3 manager</button>}
            {lifiSpender && <button type="button" disabled={busy !== null} onClick={() => changeSpender(lifiSpender)}>LI.FI diamond</button>}
          </div>
          <button type="submit" className="tool-secondary-button" disabled={busy !== null} aria-busy={busy === 'allowance'}>{busy === 'allowance' ? 'Reading allowance…' : wallet.account ? 'Inspect allowance' : 'Connect & inspect'}</button>
        </form>
        {approvalError && <p className="tool-alert error" role="alert">{approvalError}</p>}
        {allowance && allowanceMatches && <div className="allowance-card" aria-live="polite">
          <span>Current allowance on {network.name}</span>
          <strong>{allowance.formatted} {allowance.symbol}</strong>
          <small>{allowance.raw === 0n ? 'No approval is active for this token and spender.' : 'This spender can transfer up to this amount.'}</small>
          {allowance.raw > 0n && <button className="revoke-button" disabled={busy !== null} aria-busy={busy === 'revoke'} onClick={revoke}><AlertTriangle size={16}/> {busy === 'revoke' ? 'Revocation in progress…' : 'Revoke allowance'}</button>}
        </div>}
      </section>
    </div>
  </ToolShell>;
}
