'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Ban, CircleHelp, ExternalLink, Search, ShieldCheck, X } from 'lucide-react';
import { NONFUNGIBLE_POSITION_MANAGER_ADDRESSES } from '@uniswap/sdk-core';
import { arbitrum, base, bsc, mainnet, polygon } from 'viem/chains';
import { createPublicClient, encodeFunctionData, erc20Abi, formatUnits, getAddress, http, isAddress } from 'viem';
import { ToolShell } from './tool-shell';
import {useChainCatalog} from '@/hooks/use-chain-catalog';
import { useEvmWallet } from '@/hooks/use-evm-wallet';
import { rpcUrlFor } from '@/lib/network-config';
import { executionError, sendConfirmed, trackToolFlow } from '@/lib/protocol-transaction';
import { CopyToolValue, ToolHelp } from './tool-controls';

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

function scanFindings(result: SecurityResult) {
  const flags = securityFields.filter(([key]) => key === 'is_open_source' ? result[key] === '0' : key !== 'is_proxy' && result[key] === '1');
  const unknown: string[] = securityFields.filter(([key]) => flag(result[key]) === 'Unknown').map(([, label]) => label);
  const flagged: string[] = flags.map(([key, label]) => key === 'is_open_source' ? 'Source code unavailable' : label);
  for (const [key,label] of [['buy_tax','Buy tax'],['sell_tax','Sell tax']] as const) {
    const tax = numericField(result[key]);
    if (tax === null) unknown.push(label);
    else if (tax >= 0.05) flagged.push(label + ' ' + taxValue(result[key]));
  }
  return { flagged, unknown };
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
  const revokeDialog = useRef<HTMLDialogElement>(null);
  const revocationLock = useRef(false);
  const [reviewedAllowance, setReviewedAllowance] = useState<Allowance|null>(null);
  const [approvalStatus, setApprovalStatus] = useState('');
  const findings = security ? scanFindings(security) : null;
  const risk = security ? riskSummary(security) : null;
  const RiskIcon = risk?.tone === 'high' ? AlertTriangle : risk?.tone === 'medium' ? CircleHelp : ShieldCheck;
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

  useEffect(() => {
    const dialog = revokeDialog.current;
    if (reviewedAllowance && dialog && !dialog.open) dialog.showModal();
    if (!reviewedAllowance && dialog?.open) dialog.close();
  }, [reviewedAllowance]);

  function changeNetwork(next: NetworkId) {
    setNetworkId(next); setSecurity(null); setAllowance(null); setScanError(null); setError(null); setApprovalStatus('');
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
    setApprovalStatus('');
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
    const reviewed = reviewedAllowance;
    if (revocationLock.current || !reviewed || reviewed !== allowance || !allowanceMatches || !wallet.provider || !wallet.account) return;
    const owner = getAddress(wallet.account.toLowerCase());
    const address = getAddress(reviewed.token);
    const spender = getAddress(reviewed.spender);
    const title = 'Revoke '+reviewed.symbol+' allowance';
    revocationLock.current = true;
    setBusy('revoke');
    setReviewedAllowance(null);
    setError(null);
    setApprovalStatus('Checking the reviewed allowance…');
    try {
      if (wallet.chainId !== networkId) await wallet.switchChain(networkId);
      const client = createPublicClient({ chain: network.chain, transport: http(rpcUrlFor(networkId), { timeout: 12000, retryCount: 0 }) });
      const current = await client.readContract({ address, abi: erc20Abi, functionName: 'allowance', args: [owner,spender] });
      if (current !== reviewed.raw) throw new Error('Allowance changed. Inspect it again before revoking.');
      await trackToolFlow({client,provider:wallet.provider,owner,chainId:networkId,network:network.name,explorer:`${network.explorer}/tx/`,progress:setApprovalStatus},title,async ctx=>{
        await sendConfirmed(ctx,{to:address,data:encodeFunctionData({abi:erc20Abi,functionName:'approve',args:[spender,0n]})},title);
        const remaining = await client.readContract({ address, abi: erc20Abi, functionName: 'allowance', args: [owner,spender] });
        if (remaining !== 0n) throw new Error('Receipt confirmed, but the allowance is still active. Inspect the current allowance.');
      });
      setAllowance({ ...reviewed, raw: 0n, formatted: '0' });
      setApprovalStatus('Revocation confirmed.');
    } catch (reason) {
      setApprovalStatus('');
      setError(executionError(reason).message);
    } finally {
      setBusy(null);
      revocationLock.current = false;
    }
  }

  function changeSpender(value: string) {
    setSpender(value.trim());
    setAllowance(null);
    setError(null);
    setApprovalStatus('');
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
          onChange={event => { setToken(event.target.value.trim()); setSecurity(null); setAllowance(null); setScanError(null); setError(null); setApprovalStatus(''); }}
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
        {security && risk && findings && <div className="security-results" aria-live="polite">
          <div className="security-token">
            <div><strong>{security.token_symbol || 'Token'}</strong><span>{security.token_name || getAddress(tokenAddress)}</span></div>
            <a href={`${network.explorer}/token/${getAddress(tokenAddress)}`} target="_blank" rel="noopener noreferrer">Explorer <ExternalLink size={13}/></a>
          </div>
          <div className={`risk-summary ${risk.tone}`}><RiskIcon size={16} aria-hidden="true"/><div><strong>{risk.label}</strong><span>A scan cannot establish that a token is safe.</span></div></div>
          {findings.flagged.length>0&&<div className="safety-findings"><strong>Flagged signals</strong><ul>{findings.flagged.map(label=><li key={label}>{label}</li>)}</ul></div>}
          {findings.unknown.length>0&&<p className="tool-section-copy"><strong>Missing data</strong> {findings.unknown.join(', ')}.</p>}
          <details className="safety-scan-detail"><summary>Full scan details</summary><dl>
            {securityFields.map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{flag(security[key])}</dd></div>)}
            <div><dt>Buy tax</dt><dd>{taxValue(security.buy_tax)}</dd></div>
            <div><dt>Sell tax</dt><dd>{taxValue(security.sell_tax)}</dd></div>
            <div><dt>Holder count</dt><dd>{numericField(security.holder_count)?.toLocaleString('en-US') ?? 'Unknown'}</dd></div>
          </dl></details>
        </div>}
      </section>
      <section className="tool-panel">
        <h2 className="tool-section-title"><Ban size={19}/> Approval manager</h2>
        <p className="tool-section-copy">Read the connected wallet’s allowance for the selected token and one spender. Revoking sets that allowance to zero.</p>
        <ToolHelp href="/docs/safety#inspect-an-allowance">What a spender can do</ToolHelp>
        <form onSubmit={event => { event.preventDefault(); void inspectAllowance(); }}>
          <label className="tool-field">Spender contract<input disabled={busy !== null} value={spender} onChange={event => changeSpender(event.target.value)} placeholder="0x…" autoComplete="off" autoCapitalize="none" spellCheck={false}/></label>
          <div className="spender-shortcuts">
            {manager && <button type="button" disabled={busy !== null} onClick={() => changeSpender(manager)}>Uniswap V3 manager</button>}
            {lifiSpender && <button type="button" disabled={busy !== null} onClick={() => changeSpender(lifiSpender)}>LI.FI diamond</button>}
          </div>
          <button type="submit" className="tool-secondary-button" disabled={busy !== null} aria-busy={busy === 'allowance'}>{busy === 'allowance' ? 'Reading allowance…' : wallet.account ? 'Inspect allowance' : 'Connect & inspect'}</button>
        </form>
        {approvalStatus && <p className="tool-alert" role="status">{approvalStatus}</p>}
        {approvalError && <p className="tool-alert error" role="alert">{approvalError}</p>}
        {allowance && allowanceMatches && <div className="allowance-card" aria-live="polite">
          <span>Current allowance on {network.name}</span>
          <strong>{allowance.formatted} {allowance.symbol}</strong>
          <small>{allowance.raw === 0n ? 'No approval is active for this token and spender.' : 'This spender can transfer up to this amount.'}</small>
          {allowance.raw > 0n && <button className="revoke-button" disabled={busy !== null} aria-busy={busy === 'revoke'} onClick={()=>setReviewedAllowance(allowance)}><AlertTriangle size={16}/> {busy === 'revoke' ? 'Revocation in progress…' : 'Review revocation'}</button>}
        </div>}
      </section>
    </div>
    <dialog className="review-dialog" ref={revokeDialog} aria-labelledby="revoke-review-title" onClose={()=>setReviewedAllowance(null)}>
      {reviewedAllowance&&<>
        <div className="review-dialog-head"><h2 id="revoke-review-title">Review revocation</h2><button type="button" aria-label="Close review" onClick={()=>setReviewedAllowance(null)}><X size={18}/></button></div>
        <dl className="review-list">
          <div><dt>Network</dt><dd>{network.name}</dd></div>
          <div><dt>Token contract</dt><dd>{reviewedAllowance.token}</dd></div>
          <div><dt>Spender</dt><dd>{reviewedAllowance.spender}<div><CopyToolValue value={reviewedAllowance.spender} label="Copy spender address"/></div></dd></div>
          <div><dt>Current allowance</dt><dd>{reviewedAllowance.formatted} {reviewedAllowance.symbol}</dd></div>
          <div><dt>New allowance</dt><dd>0 {reviewedAllowance.symbol}</dd></div>
        </dl>
        <div className="review-dialog-actions"><button className="tool-secondary-button" type="button" onClick={()=>setReviewedAllowance(null)}>Back</button><button className="tool-primary" type="button" disabled={!allowanceMatches||!!busy} onClick={()=>void revoke()}>Revoke in wallet</button></div>
      </>}
    </dialog>
  </ToolShell>;
}
