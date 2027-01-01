'use client';

import { useRef, useState } from 'react';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { formatUnits, getAddress, isAddress, type Address } from 'viem';
import { featuredPools, poolKey, poolNetworks, poolProtocols, type PoolChain, type PoolListing } from '@/lib/pool-registry';
import { discoverOwnedPools, poolClient, readPoolPosition, verifyPool, type PoolPosition, type VerifiedPool } from '@/lib/pool-execution';
import { clAmounts } from '@/lib/pool-math';
import { PoolIdentityBlock } from './pool-explorer';

export type PositionIntent = 'view' | 'add' | 'remove' | 'claim';

type Holding = { listing: PoolListing; pool: VerifiedPool; position: PoolPosition };
type Scan = { key: string; holdings: Holding[]; scanned: number; partial: boolean };

export function poolPlaceholder(chainId: PoolChain, address: Address): PoolListing {
  return { chainId, address, name: 'Pool ' + address.slice(0, 8) + '…', protocol: null, dexName: 'On-chain pool', tokens: [], kind: 'unknown', fee: null, volume: null, tvl: null, updatedAt: null };
}

function displayUnits(value: bigint, decimals: number) {
  const exact = formatUnits(value, decimals);
  const [whole, fraction = ''] = exact.split('.');
  return fraction.length > 8 ? (whole === '0' && !Number(fraction.slice(0, 8)) ? '<0.00000001' : `${whole}.${fraction.slice(0, 8)}…`) : exact;
}

function tokenValues(pool: VerifiedPool, values: readonly bigint[] | null) {
  return values?.map((value, index) => pool.tokens[index] ? `${displayUnits(value, pool.tokens[index].decimals)} ${pool.tokens[index].symbol}` : '').join(' + ') || 'Unavailable';
}

function HoldingCard({ holding, onOpen, readOnly }: {
  holding: Holding; onOpen: (intent: PositionIntent, tokenId?: bigint) => void; readOnly: boolean;
}) {
  const { listing, pool, position } = holding;
  const lp = position.lp + position.staked;
  const backing = pool.lpToken && pool.liquidity > 0n ? pool.reserves.map(value => value * lp / pool.liquidity) : null;

  return <article className="pool-holding">
    <PoolIdentityBlock pool={listing}/>
    {pool.lpToken && <div className="pool-holding-position">
      <dl className="review-list">
        <div><dt>Wallet LP shares</dt><dd>{displayUnits(position.lp, position.lpDecimals)}</dd></div>
        <div><dt>Staked LP shares</dt><dd>{displayUnits(position.staked, position.lpDecimals)}</dd></div>
        <div><dt>Estimated underlying</dt><dd>{tokenValues(pool, backing)}</dd></div>
        <div><dt>Unclaimed pool fees</dt><dd>{pool.kind === 'curve' ? 'Included in LP shares' : tokenValues(pool, position.claimable)}</dd></div>
        {pool.stake && <div><dt>{pool.stake.rewardSymbol} rewards</dt><dd>{position.reward === null ? 'Amount unavailable' : displayUnits(position.reward, 18)}</dd></div>}
      </dl>
      <div className="pool-position-actions">
        {readOnly ? <button type="button" className="tool-secondary-button" onClick={() => onOpen('view')}>View position <ArrowRight size={15}/></button> : <>
          <button type="button" className="tool-secondary-button" onClick={() => onOpen('add')}>Add liquidity</button>
          {position.lp > 0n && <button type="button" className="tool-secondary-button" onClick={() => onOpen('remove')}>Remove liquidity</button>}
          {(pool.stake || pool.kind === 'classic') && <button type="button" className="tool-secondary-button" onClick={() => onOpen('claim')}>{pool.stake ? 'Claim rewards' : 'Collect fees'}</button>}
        </>}
      </div>
      {!pool.stake && <p className="pool-empty-note">No verified staking rewards for this pool.</p>}
    </div>}
    {position.nfts.map(nft => {
      const inRange = pool.tick !== undefined && pool.tick >= nft.lower && pool.tick < nft.upper;
      const backing = pool.sqrt ? clAmounts(pool.sqrt, nft.lower, nft.upper, nft.liquidity) : null;
      return <div className="pool-holding-position" key={String(nft.id)}>
        <div className="positions-heading"><strong>Position #{String(nft.id)}</strong><span className={inRange ? 'positive' : 'muted'}>{nft.staked ? 'Staked · ' : ''}{nft.liquidity === 0n ? 'No liquidity' : pool.tick === undefined ? 'Range unavailable' : inRange ? 'In range' : 'Out of range'}</span></div>
        <dl className="review-list"><div><dt>Estimated underlying</dt><dd>{tokenValues(pool, backing)}</dd></div><div><dt>Recorded fees owed</dt><dd>{tokenValues(pool, nft.owed)}</dd></div>{nft.staked && <div><dt>Staking rewards</dt><dd>{nft.reward === null ? 'Amount unavailable' : displayUnits(nft.reward, 18) + ' ' + (pool.stake?.rewardSymbol ?? '')}</dd></div>}</dl>
        <div className="pool-position-actions">
          {readOnly ? <button type="button" className="tool-secondary-button" onClick={() => onOpen('view', nft.id)}>View position <ArrowRight size={15}/></button> : <>
            {!nft.staked && <button type="button" className="tool-secondary-button" onClick={() => onOpen('add', nft.id)}>Add liquidity</button>}
            {!nft.staked && nft.liquidity > 0n && <button type="button" className="tool-secondary-button" onClick={() => onOpen('remove', nft.id)}>Remove liquidity</button>}
            <button type="button" className="tool-secondary-button" onClick={() => onOpen('claim', nft.id)}>{nft.staked ? 'Claim rewards' : 'Collect fees'}</button>
          </>}
        </div>
        {nft.staked && <p className="pool-empty-note">Unstake this NFT before adding or removing liquidity.</p>}
      </div>;
    })}
  </article>;
}

export function PoolPositionsDashboard({ account, chain, setChain, readAddress, setReadAddress, onConnect, onOpen }: {
  account: string | null; chain: PoolChain; setChain: (chain: PoolChain) => void;
  readAddress: Address | null; setReadAddress: (address: Address | null) => void; onConnect: () => unknown;
  onOpen: (pool: PoolListing, intent: PositionIntent, tokenId?: bigint) => void;
}) {
  const [draft, setDraft] = useState(readAddress ?? '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Scan | null>(null);
  const request = useRef(0);
  const readOwner = readAddress ?? (account && isAddress(account, { strict: false }) ? getAddress(account.toLowerCase()) : null);
  const visible = result?.key === chain + ':' + readOwner ? result : null;

  async function scan(owner: Address) {
    const id = ++request.current;
    const key = chain + ':' + owner;
    setLoading(true);
    setResult(null);
    const holdings: Holding[] = [];
    let scanned = 0;
    let partial = false;
    try {
      const client = poolClient(chain);
      const candidates = new Map(featuredPools.filter(pool => pool.chainId === chain).map(pool => [poolKey(pool), pool]));
      try {
        const discoveries = await discoverOwnedPools(client, chain, owner);
        partial = discoveries.partial;
        for (const identity of discoveries.identities) {
          if (!candidates.has(poolKey(identity))) candidates.set(poolKey(identity), poolPlaceholder(chain, identity.address));
        }
      } catch { partial = true; }
      const pools = [...candidates.values()];
      for (let i = 0; i < pools.length && request.current === id; i += 2) {
        const group = await Promise.allSettled(pools.slice(i, i + 2).map(async listing => {
          const pool = await verifyPool(client, listing);
          return { listing, pool, position: await readPoolPosition(client, pool, owner) };
        }));
        for (const item of group) {
          if (item.status === 'rejected') { partial = true; continue; }
          scanned++;
          const { listing, pool, position } = item.value;
          partial ||= position.truncated;
          if (position.lp > 0n || position.staked > 0n || position.nfts.length || position.claimable?.some(value => value > 0n) || (position.reward ?? 0n) > 0n) {
            holdings.push({ pool, position, listing: { ...listing, tokens: pool.tokens, name: pool.tokens.map(token => token.symbol).join(' / '), protocol: pool.protocol, dexName: poolProtocols[pool.protocol].name, kind: pool.kind === 'cl' ? 'concentrated' : pool.kind === 'curve' || pool.stable ? 'stable' : 'volatile' } });
          }
        }
      }
    } catch { partial = true; }
    finally {
      if (request.current === id) {
        setResult({ key, holdings, scanned, partial });
        setLoading(false);
      }
    }
  }

  return <section className="pool-scan tool-panel">
    <div className="positions-heading"><div><h2>{readAddress ? 'Read-only positions' : 'Wallet pool positions'}</h2><p>Scan supported position managers and featured LP pools on one network.</p></div>
      <button type="button" className="tool-secondary-button" disabled={loading} onClick={() => readOwner ? void scan(readOwner) : void onConnect()}><RefreshCw size={15}/>{loading ? 'Scanning…' : readOwner ? 'Scan positions' : 'Connect wallet'}</button>
    </div>
    <label className="tool-field">Scan network<select aria-label="Position scan network" value={chain} disabled={loading} onChange={event => setChain(Number(event.target.value) as PoolChain)}>{Object.entries(poolNetworks).map(([id, network]) => <option key={id} value={id}>{network.name}</option>)}</select></label>
    <form className="position-address-search" onSubmit={event => {
      event.preventDefault();
      if (loading) return;
      if (!isAddress(draft.trim(), { strict: false })) { setError('Enter a valid public EVM address.'); return; }
      const owner = getAddress(draft.trim().toLowerCase());
      setError('');
      setReadAddress(owner);
      void scan(owner);
    }}>
      <label className="tool-field">Public wallet address<input value={draft} placeholder="0x…" autoComplete="off" spellCheck={false} disabled={loading} onChange={event => { setDraft(event.target.value); setError(''); }}/></label>
      <button className="tool-secondary-button" disabled={loading} type="submit">Look up address</button>
    </form>
    {error && <p className="tool-alert error" role="alert">{error}</p>}
    {readAddress && <div className="tool-alert"><code>{readAddress}</code><p>Read-only mode. Connect the owning wallet to transact.</p><button className="tool-secondary-button" type="button" disabled={loading} onClick={() => { setReadAddress(null); setDraft(''); setResult(null); }}>Use connected wallet</button></div>}
    {visible && <>
      <p className="tool-section-copy" role="status">{visible.holdings.length} pools with holdings · {visible.scanned} pools checked{visible.partial ? ' · Some reads unavailable' : ''}</p>
      {visible.holdings.map(holding => <HoldingCard key={poolKey(holding.pool)} holding={holding} readOnly={!!readAddress} onOpen={(intent, tokenId) => onOpen(holding.listing, intent, tokenId)}/>)}
      {!visible.holdings.length && <p className="pool-empty-note">{visible.scanned ? 'No holdings found in the pools checked.' : 'No pool reads completed. Try scanning again.'}</p>}
    </>}
    <p className="pool-empty-note">For other pools or farm-staked NFTs, open the exact pool and enter the NFT ID. Underlying amounts are estimates at the current pool price.</p>
  </section>;
}
