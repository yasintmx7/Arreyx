'use client';
import { NetworkIcon, TokenIcon } from './token-icon';
import { LiquidityTokenSelector } from './liquidity-token-selector';
import { getCatalogTokens, type CatalogToken } from '@/lib/lifi-catalog';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Droplets, ExternalLink, PlusCircle, X } from 'lucide-react';
import { CurrencyAmount, NONFUNGIBLE_POSITION_MANAGER_ADDRESSES, Percent, Token, V3_CORE_FACTORY_ADDRESSES } from '@uniswap/sdk-core';
import { FeeAmount, nearestUsableTick, NonfungiblePositionManager, Pool, Position, TickMath, TICK_SPACINGS, encodeSqrtRatioX96 } from '@uniswap/v3-sdk';
import { base, mainnet } from 'viem/chains';
import { createPublicClient, encodeFunctionData, erc20Abi, formatUnits, getAddress, http, isAddress, zeroAddress } from 'viem';
import { ToolShell } from './tool-shell';
import { useEvmWallet } from '@/hooks/use-evm-wallet';
import { rpcUrlFor } from '@/lib/network-config';
import {parseTokenAmount} from '@/lib/token-amount';
import { confirmTransaction, failTransaction, saveTransaction } from '@/lib/transaction-log';

const deployments = {
  1: { chain: mainnet, name: 'Ethereum', explorer: 'https://etherscan.io/tx/', defaults: ['0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2', '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'] },
  8453: { chain: base, name: 'Base', explorer: 'https://basescan.org/tx/', defaults: ['0x4200000000000000000000000000000000000006', '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'] },
} as const;

const factoryAbi = [{ type: 'function', name: 'getPool', stateMutability: 'view', inputs: [{ name: 'tokenA', type: 'address' }, { name: 'tokenB', type: 'address' }, { name: 'fee', type: 'uint24' }], outputs: [{ name: 'pool', type: 'address' }] }] as const;
const poolAbi = [
  { type: 'function', name: 'slot0', stateMutability: 'view', inputs: [], outputs: [{ name: 'sqrtPriceX96', type: 'uint160' }, { name: 'tick', type: 'int24' }, { name: 'observationIndex', type: 'uint16' }, { name: 'observationCardinality', type: 'uint16' }, { name: 'observationCardinalityNext', type: 'uint16' }, { name: 'feeProtocol', type: 'uint8' }, { name: 'unlocked', type: 'bool' }] },
  { type: 'function', name: 'liquidity', stateMutability: 'view', inputs: [], outputs: [{ name: 'liquidity', type: 'uint128' }] },
] as const;
const positionManagerAbi = [
  { type: 'function', name: 'balanceOf', stateMutability: 'view', inputs: [{ name: 'owner', type: 'address' }], outputs: [{ name: 'balance', type: 'uint256' }] },
  { type: 'function', name: 'tokenOfOwnerByIndex', stateMutability: 'view', inputs: [{ name: 'owner', type: 'address' }, { name: 'index', type: 'uint256' }], outputs: [{ name: 'tokenId', type: 'uint256' }] },
  { type: 'function', name: 'positions', stateMutability: 'view', inputs: [{ name: 'tokenId', type: 'uint256' }], outputs: [{ name: 'nonce', type: 'uint96' }, { name: 'operator', type: 'address' }, { name: 'token0', type: 'address' }, { name: 'token1', type: 'address' }, { name: 'fee', type: 'uint24' }, { name: 'tickLower', type: 'int24' }, { name: 'tickUpper', type: 'int24' }, { name: 'liquidity', type: 'uint128' }, { name: 'feeGrowthInside0LastX128', type: 'uint256' }, { name: 'feeGrowthInside1LastX128', type: 'uint256' }, { name: 'tokensOwed0', type: 'uint128' }, { name: 'tokensOwed1', type: 'uint128' }] },
] as const;

type TokenMeta = { address: `0x${string}`; symbol: string; decimals: number };
type TokenRead = { meta: TokenMeta; balance: bigint | null };
type PoolRead = { state: 'existing'; price: string; address: string } | { state: 'missing' | 'unavailable' };
type Preview = { identity: string; a: TokenRead | null; b: TokenRead | null; pool: PoolRead };
function useLiquidityPreview(networkId: 1 | 8453, tokenA: string, tokenB: string, fee: SupportedFee, account: string | null, refreshKey: string) {
  const identity = `${networkId}:${tokenA.toLowerCase()}:${tokenB.toLowerCase()}:${fee}:${account ?? ''}:${refreshKey}`;
  const [snapshot, setSnapshot] = useState<Preview | null>(null);
  const valid = isAddress(tokenA) && isAddress(tokenB) && tokenA.toLowerCase() !== tokenB.toLowerCase() && tokenA.toLowerCase() !== zeroAddress && tokenB.toLowerCase() !== zeroAddress;
  useEffect(() => {
    if (!valid) return;
    let active = true;
    const timer = setTimeout(async () => {
      const client = createPublicClient({ chain: deployments[networkId].chain, transport: http(rpcUrlFor(networkId), { timeout: 10_000, retryCount: 0 }) });
      const read = async (address: string): Promise<TokenRead | null> => {
        try {
          const checked = getAddress(address);
          const [symbol, decimals] = await Promise.all([client.readContract({ address: checked, abi: erc20Abi, functionName: 'symbol' }), client.readContract({ address: checked, abi: erc20Abi, functionName: 'decimals' })]);
          if (!symbol || !Number.isInteger(decimals)) return null;
          const balance = account && isAddress(account) ? await client.readContract({ address: checked, abi: erc20Abi, functionName: 'balanceOf', args: [getAddress(account)] }).catch(() => null) : null;
          return { meta: { address: checked, symbol, decimals }, balance };
        } catch { return null; }
      };
      const [a, b] = await Promise.all([read(tokenA), read(tokenB)]);
      let pool: PoolRead = { state: 'unavailable' };
      if (a && b) try {
        const sdkA = new Token(networkId, a.meta.address, a.meta.decimals, a.meta.symbol);
        const sdkB = new Token(networkId, b.meta.address, b.meta.decimals, b.meta.symbol);
        const factory = getAddress(V3_CORE_FACTORY_ADDRESSES[networkId]);
        const address = await client.readContract({ address: factory, abi: factoryAbi, functionName: 'getPool', args: [a.meta.address, b.meta.address, fee] });
        if (address === zeroAddress) pool = { state: 'missing' };
        else {
          const [slot0, liquidity] = await Promise.all([client.readContract({ address, abi: poolAbi, functionName: 'slot0' }), client.readContract({ address, abi: poolAbi, functionName: 'liquidity' })]);
          const current = new Pool(sdkA, sdkB, fee, slot0[0].toString(), liquidity.toString(), slot0[1]);
          pool = { state: 'existing', address, price: current.priceOf(sdkA).toSignificant(8) };
        }
      } catch { /* A failed read is not evidence that a pool is missing. */ }
      if (active) setSnapshot({ identity, a, b, pool });
    }, 180);
    return () => { active = false; clearTimeout(timer); };
  }, [identity, valid, networkId, tokenA, tokenB, fee, account]);
  return { preview: snapshot?.identity === identity && valid ? snapshot : null, loading: valid && snapshot?.identity !== identity };
}
function displayPoolPrice(value: string) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 && (number >= 1e9 || number < 1e-6) ? number.toExponential(6) : value;
}
function amountExceedsBalance(value: string, token: TokenRead | null | undefined) {
  if (!token || token.balance === null || !value) return false;
  try { return parseTokenAmount(value, token.meta.decimals) > token.balance; } catch { return false; }
}
type TxState = { kind: 'idle' | 'working' | 'success' | 'error'; message?: string; hash?: string };
type SupportedFee = FeeAmount.LOWEST | FeeAmount.LOW | FeeAmount.MEDIUM | FeeAmount.HIGH;
type PositionRecord = { tokenId: bigint; token0: TokenMeta; token1: TokenMeta; fee: SupportedFee; tickLower: number; tickUpper: number; liquidity: bigint; owed0: bigint; owed1: bigint };
function currentTime() { return Date.now(); }

export function LiquidityPage() {
  const wallet = useEvmWallet();
  const [networkId, setNetworkId] = useState<1 | 8453>(1);
  const [tokenA, setTokenA] = useState<string>(deployments[1].defaults[0]);
  const [tokenB, setTokenB] = useState<string>(deployments[1].defaults[1]);
  const [amountA, setAmountA] = useState('');
  const [amountB, setAmountB] = useState('');
  const [initialPrice, setInitialPrice] = useState('');
  const [fee, setFee] = useState<SupportedFee>(FeeAmount.MEDIUM);
  const [slippage, setSlippage] = useState('0.5');
  const [tx, setTx] = useState<TxState>({ kind: 'idle' });
  const [positions, setPositions] = useState<PositionRecord[]>([]);
  const [positionsState, setPositionsState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [positionsError, setPositionsError] = useState<string | null>(null);
  const [positionsOwner, setPositionsOwner] = useState('');
  const positionsRequest = useRef(0);
  const [catalog, setCatalog] = useState<{ chain: number; tokens: CatalogToken[]; unavailable: boolean } | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const reviewDialog = useRef<HTMLDialogElement>(null);
  const deployment = deployments[networkId];
  const disabled = tx.kind === 'working';
  const { preview, loading: previewLoading } = useLiquidityPreview(networkId, tokenA, tokenB, fee, wallet.account, tx.hash ?? '');
  useEffect(() => {
    let active = true;
    getCatalogTokens(networkId).then(tokens => {
      if (active) setCatalog({ chain: networkId, tokens: tokens.filter(token => isAddress(token.address) && token.address.toLowerCase() !== zeroAddress), unavailable: false });
    }).catch(() => { if (active) setCatalog({ chain: networkId, tokens: [], unavailable: true }); });
    return () => { active = false; };
  }, [networkId]);
  const defaultTokens: CatalogToken[] = deployment.defaults.map((address,index)=>({address,chainId:networkId,symbol:index===0?'WETH':'USDC',name:index===0?'Wrapped Ether':'USD Coin',decimals:index===0?18:6}));
  const catalogTokens = catalog?.chain === networkId ? catalog.tokens : [];
  const tokens = [...defaultTokens.map(token=>catalogTokens.find(item=>item.address.toLowerCase()===token.address.toLowerCase())??token),...catalogTokens.filter(token=>!defaultTokens.some(item=>item.address.toLowerCase()===token.address.toLowerCase()))];
  const catalogKnown = (address: string) => tokens.find(token => token.address.toLowerCase() === address.toLowerCase());
  const symbol = (address: string, token?: TokenRead | null) => token?.meta.symbol || catalogKnown(address)?.symbol || (address.toLowerCase() === deployment.defaults[0].toLowerCase() ? 'WETH' : address.toLowerCase() === deployment.defaults[1].toLowerCase() ? 'USDC' : `${address.slice(0,6)}…${address.slice(-4)}`);
  const symbolA = symbol(tokenA, preview?.a), symbolB = symbol(tokenB, preview?.b);
  const balanceA = preview?.a?.balance, balanceB = preview?.b?.balance;
  const lowBalance = amountExceedsBalance(amountA, preview?.a) || amountExceedsBalance(amountB, preview?.b);
  const positionKey = `${networkId}:${wallet.account ?? ''}`;
  const positionsCurrent = positionsOwner === positionKey;
  const displayPositions = positionsCurrent ? positions : [];
  const poolRead = preview?.pool;
  function changeToken(which: 'a' | 'b', address: string) { if (which === 'a') { setTokenA(address); setAmountA(''); } else { setTokenB(address); setAmountB(''); } setInitialPrice(''); setTx({ kind: 'idle' }); }
  function balanceLabel(token: TokenRead | null | undefined) { return !wallet.account ? 'Connect to view balance' : previewLoading ? 'Loading balance…' : token?.balance != null ? `Balance: ${formatUnits(token.balance, token.meta.decimals)}` : 'Balance unavailable'; }

  const feeLabel = useMemo(() => ({ [FeeAmount.LOWEST]: '0.01%', [FeeAmount.LOW]: '0.05%', [FeeAmount.MEDIUM]: '0.30%', [FeeAmount.HIGH]: '1.00%' }[fee]), [fee]);
  function changeNetwork(next: 1 | 8453) { positionsRequest.current++; const defaults = deployments[next].defaults; setNetworkId(next); setTokenA(defaults[0]); setTokenB(defaults[1]); setAmountA(''); setAmountB(''); setInitialPrice(''); setPositionsOwner(''); setTx({ kind: 'idle' }); setPositions([]); setPositionsState('idle'); }
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const params = new URLSearchParams(window.location.search);
      const requestedNetwork = Number(params.get('network'));
      const requestedTokenA = params.get('tokenA');
      const requestedTokenB = params.get('tokenB');
      const requestedFee = Number(params.get('fee'));
      if (requestedNetwork !== 1 && requestedNetwork !== 8453) return;
      setNetworkId(requestedNetwork);
      if (requestedTokenA && isAddress(requestedTokenA)) setTokenA(getAddress(requestedTokenA));
      if (requestedTokenB && isAddress(requestedTokenB)) setTokenB(getAddress(requestedTokenB));
      if ([100, 500, 3000, 10000].includes(requestedFee)) setFee(requestedFee as SupportedFee);
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  useEffect(() => {
    const dialog = reviewDialog.current;
    if (!dialog) return;
    if (reviewing && !dialog.open) dialog.showModal();
    if (!reviewing && dialog.open) dialog.close();
  }, [reviewing]);

  async function beginReview() {
    const account = wallet.account ?? await wallet.connect();
    if (!account) return;
    if (!isAddress(tokenA) || !isAddress(tokenB)) { setTx({ kind: 'error', message: 'Enter two valid ERC-20 contract addresses.' }); return; }
    if (tokenA.toLowerCase() === tokenB.toLowerCase()) { setTx({ kind: 'error', message: 'Choose two different tokens.' }); return; }
    if (!amountA || !amountB || Number(amountA) <= 0 || Number(amountB) <= 0) { setTx({ kind: 'error', message: 'Enter valid amounts greater than zero for both tokens.' }); return; }
    const tolerance = Number(slippage);
    if (!Number.isFinite(tolerance) || tolerance <= 0 || tolerance > 5) { setTx({ kind: 'error', message: 'Slippage must be above 0% and no more than 5%.' }); return; }
    if (initialPrice && (!Number.isFinite(Number(initialPrice)) || Number(initialPrice) <= 0)) { setTx({ kind: 'error', message: 'Initial price must be greater than zero.' }); return; }
    setTx({ kind: 'idle' });
    setReviewing(true);
  }

  async function loadPositions() {
    const request = ++positionsRequest.current;
    try {
      if (!wallet.account) { await wallet.connect(); throw new Error('Connect your wallet, then load positions again.'); }
      setPositionsOwner(positionKey); setPositions([]); setPositionsState('loading'); setPositionsError(null);
      const client = createPublicClient({ chain: deployment.chain, transport: http(rpcUrlFor(networkId)) });
      const owner = getAddress(wallet.account);
      const manager = getAddress(NONFUNGIBLE_POSITION_MANAGER_ADDRESSES[networkId]);
      const balance = await client.readContract({ address: manager, abi: positionManagerAbi, functionName: 'balanceOf', args: [owner] });
      if (balance > 50n) throw new Error('This wallet has more than 50 positions. Use a dedicated position manager for bulk operations.');
      const tokenIds = await Promise.all(Array.from({ length: Number(balance) }, (_, index) => client.readContract({ address: manager, abi: positionManagerAbi, functionName: 'tokenOfOwnerByIndex', args: [owner, BigInt(index)] })));
      const rawPositions = await Promise.all(tokenIds.map(tokenId => client.readContract({ address: manager, abi: positionManagerAbi, functionName: 'positions', args: [tokenId] }).then(position => ({ tokenId, position }))));
      const tokenAddresses = Array.from(new Set(rawPositions.flatMap(item => [item.position[2], item.position[3]])));
      const metas = new Map<string, TokenMeta>();
      await Promise.all(tokenAddresses.map(async address => {
        const [symbol, decimals] = await Promise.all([client.readContract({ address, abi: erc20Abi, functionName: 'symbol' }), client.readContract({ address, abi: erc20Abi, functionName: 'decimals' })]);
        metas.set(address.toLowerCase(), { address, symbol, decimals });
      }));
      if(request !== positionsRequest.current) return;
      setPositions(rawPositions.map(({ tokenId, position }) => ({ tokenId, token0: metas.get(position[2].toLowerCase())!, token1: metas.get(position[3].toLowerCase())!, fee: position[4] as SupportedFee, tickLower: position[5], tickUpper: position[6], liquidity: position[7], owed0: position[10], owed1: position[11] })).filter(item => item.token0 && item.token1));
      setPositionsState('ready');
    } catch (reason) { if(request === positionsRequest.current){setPositionsError(reason instanceof Error ? reason.message : 'Positions could not be loaded.'); setPositionsState('error');} }
  }

  async function removePosition(item: PositionRecord, percentage: 25 | 50 | 100) {
    try {
      if (!wallet.account || !wallet.provider) throw new Error('Connect the position owner wallet first.');
      if (!window.confirm(`Remove ${percentage}% of position #${item.tokenId.toString()} and collect available tokens?`)) return;
      if (wallet.chainId !== networkId) await wallet.switchChain(networkId);
      setTx({ kind: 'working', message: `Preparing ${percentage}% liquidity removal…` });
      const client = createPublicClient({ chain: deployment.chain, transport: http(rpcUrlFor(networkId)) });
      const sdk0 = new Token(networkId, item.token0.address, item.token0.decimals, item.token0.symbol);
      const sdk1 = new Token(networkId, item.token1.address, item.token1.decimals, item.token1.symbol);
      const factory = getAddress(V3_CORE_FACTORY_ADDRESSES[networkId]);
      const manager = getAddress(NONFUNGIBLE_POSITION_MANAGER_ADDRESSES[networkId]);
      const poolAddress = await client.readContract({ address: factory, abi: factoryAbi, functionName: 'getPool', args: [item.token0.address, item.token1.address, item.fee] });
      if (poolAddress === zeroAddress) throw new Error('The position pool could not be found.');
      const [slot0, liquidity] = await Promise.all([client.readContract({ address: poolAddress, abi: poolAbi, functionName: 'slot0' }), client.readContract({ address: poolAddress, abi: poolAbi, functionName: 'liquidity' })]);
      const pool = new Pool(sdk0, sdk1, item.fee, slot0[0].toString(), liquidity.toString(), slot0[1]);
      const position = new Position({ pool, liquidity: item.liquidity.toString(), tickLower: item.tickLower, tickUpper: item.tickUpper });
      const now = currentTime();
      const method = NonfungiblePositionManager.removeCallParameters(position, { tokenId: item.tokenId.toString(), liquidityPercentage: new Percent(percentage, 100), slippageTolerance: new Percent(50, 10_000), deadline: Math.floor(now / 1000) + 1200, burnToken: percentage === 100, collectOptions: { recipient: getAddress(wallet.account), expectedCurrencyOwed0: CurrencyAmount.fromRawAmount(sdk0, item.owed0.toString()), expectedCurrencyOwed1: CurrencyAmount.fromRawAmount(sdk1, item.owed1.toString()) } });
      const hash = await wallet.provider.request<`0x${string}`>({ method: 'eth_sendTransaction', params: [{ from: wallet.account, to: manager, data: method.calldata, value: `0x${BigInt(method.value).toString(16)}` }] });
      saveTransaction({ hash, title: `Remove ${percentage}% Uniswap V3 liquidity`, network: deployment.name, explorer: deployment.explorer, createdAt: now, status: 'pending' });
      const receipt = await client.waitForTransactionReceipt({ hash }); if (receipt.status !== 'success') {failTransaction(hash);throw new Error('Transaction reverted. No successful position change was confirmed.');} confirmTransaction(hash);
      setTx({ kind: 'success', hash, message: `${percentage}% liquidity removed and available tokens collected.` });
      await loadPositions();
    } catch (reason) { setTx({ kind: 'error', message: reason instanceof Error ? reason.message : 'Liquidity removal failed.' }); }
  }

  async function submit() {
    try {
      if (!wallet.account || !wallet.provider) { await wallet.connect(); throw new Error('Connect your wallet, then review and submit again.'); }
      if (!amountA || !amountB) throw new Error('Enter both token amounts.');
      if (tokenA.toLowerCase() === tokenB.toLowerCase()) throw new Error('Choose two different tokens.');
      const tolerance = Number(slippage);
      if (!Number.isFinite(tolerance) || tolerance <= 0 || tolerance > 5) throw new Error('Slippage must be above 0% and no more than 5%.');
      if (wallet.chainId !== networkId) await wallet.switchChain(networkId);
      setTx({ kind: 'working', message: 'Reading tokens and the live Uniswap pool…' });
      const client = createPublicClient({ chain: deployment.chain, transport: http(rpcUrlFor(networkId)) });
      const readToken = async (address: string): Promise<TokenMeta> => {
        if (!isAddress(address)) throw new Error('Enter two valid ERC-20 contract addresses.');
        const checked = getAddress(address);
        const [symbol, decimals] = await Promise.all([
          client.readContract({ address: checked, abi: erc20Abi, functionName: 'symbol' }),
          client.readContract({ address: checked, abi: erc20Abi, functionName: 'decimals' }),
        ]);
        return { address: checked, symbol, decimals };
      };
      const sendAndWait = async (request: { to: `0x${string}`; data: `0x${string}`; value?: `0x${string}` }, title: string) => {
        if (!wallet.provider || !wallet.account) throw new Error('Connect an EVM wallet first.');
        const hash = await wallet.provider.request<`0x${string}`>({ method: 'eth_sendTransaction', params: [{ from: wallet.account, to: request.to, data: request.data, value: request.value ?? '0x0' }] });
        saveTransaction({ hash, title, network: deployment.name, explorer: deployment.explorer, createdAt: Date.now(), status: 'pending' });
        const receipt = await client.waitForTransactionReceipt({ hash });
        if (receipt.status !== 'success') {failTransaction(hash);throw new Error('Transaction reverted. Review the explorer receipt before retrying.');}
        confirmTransaction(hash);
        return hash;
      };
      const approveIfNeeded = async (token: TokenMeta, amount: bigint, spender: `0x${string}`) => {
        if (!wallet.account) throw new Error('Connect an EVM wallet first.');
        const owner = getAddress(wallet.account);
        const allowance = await client.readContract({ address: token.address, abi: erc20Abi, functionName: 'allowance', args: [owner, spender] });
        if (allowance >= amount) return;
        if (allowance > 0n) {
          setTx({ kind: 'working', message: `Resetting ${token.symbol} approval…` });
          await sendAndWait({ to: token.address, data: encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [spender, 0n] }) }, `Reset ${token.symbol} approval`);
        }
        setTx({ kind: 'working', message: `Approving exact ${token.symbol} amount…` });
        await sendAndWait({ to: token.address, data: encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [spender, amount] }) }, `Approve ${token.symbol} for liquidity`);
      };
      const [metaA, metaB] = await Promise.all([readToken(tokenA), readToken(tokenB)]);
      const sdkA = new Token(networkId, metaA.address, metaA.decimals, metaA.symbol);
      const sdkB = new Token(networkId, metaB.address, metaB.decimals, metaB.symbol);
      const sdk0 = sdkA.sortsBefore(sdkB) ? sdkA : sdkB;
      const sdk1 = sdkA.sortsBefore(sdkB) ? sdkB : sdkA;
      const rawA = parseTokenAmount(amountA, metaA.decimals);
      const rawB = parseTokenAmount(amountB, metaB.decimals);
      if (rawA <= 0n || rawB <= 0n) throw new Error('Token amounts must be greater than zero.');
      const amount0 = sdkA.equals(sdk0) ? rawA : rawB;
      const amount1 = sdkA.equals(sdk0) ? rawB : rawA;
      const factory = getAddress(V3_CORE_FACTORY_ADDRESSES[networkId]);
      const manager = getAddress(NONFUNGIBLE_POSITION_MANAGER_ADDRESSES[networkId]);
      const poolAddress = await client.readContract({ address: factory, abi: factoryAbi, functionName: 'getPool', args: [getAddress(sdk0.address), getAddress(sdk1.address), fee] });
      const poolExists = poolAddress !== zeroAddress;
      let pool: Pool;
      if (poolExists) {
        const [slot0, liquidity] = await Promise.all([
          client.readContract({ address: poolAddress, abi: poolAbi, functionName: 'slot0' }),
          client.readContract({ address: poolAddress, abi: poolAbi, functionName: 'liquidity' }),
        ]);
        pool = new Pool(sdk0, sdk1, fee, slot0[0].toString(), liquidity.toString(), slot0[1]);
      } else {
        if (!initialPrice || Number(initialPrice) <= 0) throw new Error(`This ${feeLabel} pool does not exist. Enter the initial price to create it.`);
        const oneA = 10n ** BigInt(metaA.decimals);
        const pricedB = parseTokenAmount(initialPrice, metaB.decimals);
        const sqrtPrice = sdkA.equals(sdk0) ? encodeSqrtRatioX96(pricedB.toString(), oneA.toString()) : encodeSqrtRatioX96(oneA.toString(), pricedB.toString());
        pool = new Pool(sdk0, sdk1, fee, sqrtPrice.toString(), '0', TickMath.getTickAtSqrtRatio(sqrtPrice));
      }
      const tickSpacing = TICK_SPACINGS[fee];
      const position = Position.fromAmounts({ pool, tickLower: nearestUsableTick(TickMath.MIN_TICK, tickSpacing), tickUpper: nearestUsableTick(TickMath.MAX_TICK, tickSpacing), amount0: amount0.toString(), amount1: amount1.toString(), useFullPrecision: true });
      await approveIfNeeded(sdkA.equals(sdk0) ? metaA : metaB, amount0, manager);
      await approveIfNeeded(sdkA.equals(sdk0) ? metaB : metaA, amount1, manager);
      setTx({ kind: 'working', message: poolExists ? 'Adding liquidity to the live pool…' : 'Creating the pool and adding initial liquidity…' });
      const method = NonfungiblePositionManager.addCallParameters(position, { recipient: getAddress(wallet.account), deadline: Math.floor(Date.now() / 1000) + 1200, slippageTolerance: new Percent(Math.round(tolerance * 100), 10_000), createPool: !poolExists });
      const hash = await sendAndWait({ to: manager, data: method.calldata as `0x${string}`, value: `0x${BigInt(method.value).toString(16)}` }, poolExists ? 'Add Uniswap V3 liquidity' : 'Create Uniswap V3 pool');
      setTx({ kind: 'success', hash, message: poolExists ? 'Liquidity position created.' : 'Pool and initial liquidity position created.' });
    } catch (reason) {
      setTx({ kind: 'error', message: reason instanceof Error ? reason.message : 'The liquidity transaction failed.' });
    }
  }

  return <ToolShell active="liquidity" title="Liquidity" subtitle="Create or add a real full-range Uniswap V3 position." account={wallet.account} onConnect={wallet.connect} wide>
    <div className="tool-grid liquidity-grid"><section className="tool-panel liquidity-form"><div className="liquidity-panel-heading"><div><h2 className="tool-section-title"><Droplets size={19} /> Add liquidity</h2><p className="tool-section-copy">Uniswap V3 · Full-range position</p></div><NetworkIcon id={networkId} name={deployment.name} size={30}/></div>
      <label className="tool-field">Network<select value={networkId} onChange={event => changeNetwork(Number(event.target.value) as 1 | 8453)} disabled={disabled}><option value={1}>Ethereum</option><option value={8453}>Base</option></select></label>
      {([{key:'a',address:tokenA,other:tokenB,symbol:symbolA,amount:amountA,setAmount:setAmountA,read:preview?.a,balance:balanceA},{key:'b',address:tokenB,other:tokenA,symbol:symbolB,amount:amountB,setAmount:setAmountB,read:preview?.b,balance:balanceB}] as const).map(item => <div key={item.key} className="liquidity-asset-card"><div><label htmlFor={`liquidity-amount-${item.key}`}>{item.key==='a'?'First token':'Second token'}</label><span className="liquidity-balance">{balanceLabel(item.read)}</span></div><div className="liquidity-asset-input"><input id={`liquidity-amount-${item.key}`} inputMode="decimal" placeholder="0.0" value={item.amount} onChange={event => item.setAmount(event.target.value)} disabled={disabled}/><LiquidityTokenSelector chainId={networkId} label={item.key==='a'?'first token':'second token'} address={item.address} symbol={item.symbol} tokens={tokens} loading={catalog?.chain!==networkId} unavailable={catalog?.chain===networkId&&catalog.unavailable} disabled={disabled} other={item.other} onChange={address => changeToken(item.key,address)}/></div><div className="liquidity-asset-bottom"><code title={item.address}>{item.address.slice(0,8)}…{item.address.slice(-6)}</code><button type="button" className="tool-secondary-button liquidity-max" disabled={disabled || item.balance == null || item.balance <= 0n || !item.read} onClick={() => { if(item.balance!=null && item.read)item.setAmount(formatUnits(item.balance,item.read.meta.decimals)); }}>MAX</button></div></div>)}
      <div className="liquidity-fees"><strong>Fee tier</strong><div role="group" aria-label="Fee tier">{([100,500,3000,10000] as SupportedFee[]).map(value=><button className="tool-secondary-button ui-choice" aria-pressed={value===fee} disabled={disabled} key={value} onClick={()=>{setFee(value);setInitialPrice('');}}>{(value/10000).toFixed(value===10000?0:2)}%</button>)}</div></div>
      <label className="tool-field">Slippage tolerance (%)<input inputMode="decimal" value={slippage} onChange={event => setSlippage(event.target.value)} disabled={disabled} /></label>
      {poolRead?.state !== 'existing' && <label className="tool-field">Initial price {poolRead?.state==='missing' ? '(required for new pool)' : '(only for a new pool)'}<span>{symbolB} per {symbolA}. Verify the price before initializing.</span><input inputMode="decimal" placeholder="Price per token" value={initialPrice} onChange={event => setInitialPrice(event.target.value)} disabled={disabled} /></label>}
      {(wallet.error || tx.message) && <div className={`tool-alert ${tx.kind === 'error' || wallet.error ? 'error' : tx.kind === 'success' ? 'success' : ''}`} role="status">{wallet.error ?? tx.message}{tx.hash && <a className="tx-link" href={`${deployment.explorer}${tx.hash}`} target="_blank" rel="noopener noreferrer">View transaction <ExternalLink size={13} /></a>}</div>}
      {lowBalance && <div className="tool-alert error" role="status">Insufficient token balance for the entered amount.</div>}
      {wallet.account && wallet.chainId !== null && wallet.chainId !== networkId && <div className="tool-alert" role="status">Switch your wallet to {deployment.name} when continuing.</div>}
      <button className="tool-primary" disabled={disabled || (!!wallet.account && lowBalance)} aria-busy={disabled} onClick={beginReview}><PlusCircle size={18}/> {disabled ? 'Waiting for wallet…' : !wallet.account ? 'Connect wallet' : lowBalance ? 'Insufficient balance' : 'Review position'}</button>
    </section>
    <aside className="tool-panel liquidity-summary"><div className="liquidity-pair"><div><TokenIcon chainId={networkId} address={tokenA} name={symbolA} size={38}/><TokenIcon chainId={networkId} address={tokenB} name={symbolB} size={38}/></div><h2>{symbolA} / {symbolB}</h2><span>{deployment.name} · {feeLabel}</span></div><div className="position-preview" aria-label="Pool price and position range"><span className="tool-section-copy">Pool price</span><strong>{previewLoading?'Loading…':poolRead?.state==='existing'?`${displayPoolPrice(poolRead.price)} ${symbolB}`:poolRead?.state==='missing'?'New pool':'Unavailable'}</strong><div><span>{poolRead?.state==='existing'?`per ${symbolA} · On-chain read`:poolRead?.state==='missing'?'No pool at this fee tier':previewLoading?'Reading Uniswap V3':'Price could not be verified'}</span></div><div className="range-line" aria-hidden="true"/><div><span>Minimum price</span><span>Maximum price</span></div><div><b>0</b><b>∞</b></div></div><h2 className="tool-section-title">Transaction details</h2><dl><div><dt>Protocol</dt><dd>Uniswap V3</dd></div><div><dt>Network</dt><dd>{deployment.name}</dd></div><div><dt>Position range</dt><dd>Full range</dd></div><div><dt>Fee tier</dt><dd>{feeLabel}</dd></div><div><dt>Approval policy</dt><dd>Exact amounts</dd></div><div><dt>Position type</dt><dd>Transferable NFT</dd></div></dl><p>Full-range positions stay active across all prices. Incorrect initial prices may expose new deposits to arbitrage. Only wrapped native tokens such as WETH are supported.</p></aside>
    </div>
    <section className="tool-panel positions-panel"><div className="positions-heading"><div><h2 className="tool-section-title">Your positions</h2><p className="tool-section-copy">Uniswap V3 positions on {deployment.name}.</p></div><button className="tool-secondary-button" disabled={disabled || (positionsCurrent && positionsState === 'loading')} aria-busy={positionsCurrent && positionsState === 'loading'} onClick={()=>wallet.account?void loadPositions():void wallet.connect()}>{!wallet.account?'Connect wallet':positionsCurrent&&positionsState==='loading'?'Loading…':positionsCurrent&&positionsState==='ready'?'Refresh positions':'Load positions'}</button></div>{positionsCurrent&&positionsError&&<div className="tool-alert error" role="alert">{positionsError}</div>}{!wallet.account&&<p className="positions-empty">Connect your wallet to view and manage liquidity.</p>}{wallet.account&&(!positionsCurrent||positionsState==='idle')&&<p className="positions-empty">Load positions to see your existing NFTs.</p>}{positionsCurrent&&positionsState==='ready'&&!displayPositions.length&&<p className="positions-empty">No positions found on {deployment.name}.</p>}{displayPositions.length>0&&<div className="positions-list">{displayPositions.map(item=><article key={item.tokenId.toString()}><div className="position-entry"><div><TokenIcon chainId={networkId} address={item.token0.address} name={item.token0.symbol} size={30}/><TokenIcon chainId={networkId} address={item.token1.address} name={item.token1.symbol} size={30}/></div><div><span>Position #{item.tokenId.toString()}</span><strong>{item.token0.symbol} / {item.token1.symbol}</strong><small>{Number(item.fee)/10000}% fee · liquidity {item.liquidity.toString()}</small><small>Owed: {formatUnits(item.owed0,item.token0.decimals)} {item.token0.symbol} · {formatUnits(item.owed1,item.token1.decimals)} {item.token1.symbol}</small></div></div><div><button disabled={disabled} onClick={()=>removePosition(item,25)}>Remove 25%</button><button disabled={disabled} onClick={()=>removePosition(item,50)}>Remove 50%</button><button className="danger" disabled={disabled} onClick={()=>removePosition(item,100)}>Remove all</button></div></article>)}</div>}</section>
    <dialog ref={reviewDialog} className="review-dialog" onClose={() => setReviewing(false)} aria-labelledby="liquidity-review-title"><div className="review-dialog-head"><div><span>TRANSACTION REVIEW</span><h2 id="liquidity-review-title">Confirm position details</h2></div><button aria-label="Close review" onClick={() => setReviewing(false)}><X size={18} /></button></div><div className="review-assets"><div><span>{symbolA}</span><strong>{amountA}</strong><small>{tokenA}</small></div><div><span>{symbolB}</span><strong>{amountB}</strong><small>{tokenB}</small></div></div><dl className="review-list"><div><dt>Network</dt><dd>{deployment.name}</dd></div><div><dt>Protocol</dt><dd>Uniswap V3</dd></div><div><dt>Fee tier</dt><dd>{feeLabel}</dd></div><div><dt>Range</dt><dd>Full range</dd></div><div><dt>Maximum slippage</dt><dd>{slippage}%</dd></div><div><dt>Approvals</dt><dd>Exact token amounts</dd></div></dl><div className="liquidity-warning"><AlertTriangle size={16} /><span>If this pool does not exist, the entered initial price can initialize it. Verify both contract addresses and amounts before continuing.</span></div><div className="review-dialog-actions"><button className="tool-secondary-button" onClick={() => setReviewing(false)}>Go back</button><button className="tool-primary" onClick={() => { setReviewing(false); submit(); }}>Continue to wallet</button></div></dialog>
  </ToolShell>;
}
