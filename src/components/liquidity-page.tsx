'use client';
import { NetworkIcon, TokenIcon } from './token-icon';
import { LiquidityTokenSelector } from './liquidity-token-selector';
import { getCatalogTokens, type CatalogToken } from '@/lib/lifi-catalog';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Droplets, ExternalLink, PlusCircle, X } from 'lucide-react';
import { CurrencyAmount, Percent, Token } from '@uniswap/sdk-core';
import { FeeAmount, NonfungiblePositionManager, Pool, Position, TickMath, encodeSqrtRatioX96 } from '@uniswap/v3-sdk';
import { createPublicClient, erc20Abi, formatUnits, getAddress, http, isAddress, zeroAddress } from 'viem';
import { ToolShell } from './tool-shell';
import { useEvmWallet } from '@/hooks/use-evm-wallet';
import { rpcUrlFor } from '@/lib/network-config';
import {parseTokenAmount} from '@/lib/token-amount';
import {assertExecutionContext,ensureExactAllowance,sendConfirmed,executionError,type ExecutionContext} from '@/lib/protocol-transaction';
import {displayedRange,parseLiquidityAmount,positionTicks} from '@/lib/liquidity-range';

import { liquidityDeployments as deployments, liquidityContracts, liquidityFees, isLiquidityChain, type LiquidityChain } from '@/lib/liquidity-deployments';

const factoryAbi = [{ type: 'function', name: 'getPool', stateMutability: 'view', inputs: [{ name: 'tokenA', type: 'address' }, { name: 'tokenB', type: 'address' }, { name: 'fee', type: 'uint24' }], outputs: [{ name: 'pool', type: 'address' }] }] as const;
const poolAbi = [
  { type: 'function', name: 'slot0', stateMutability: 'view', inputs: [], outputs: [{ name: 'sqrtPriceX96', type: 'uint160' }, { name: 'tick', type: 'int24' }, { name: 'observationIndex', type: 'uint16' }, { name: 'observationCardinality', type: 'uint16' }, { name: 'observationCardinalityNext', type: 'uint16' }, { name: 'feeProtocol', type: 'uint8' }, { name: 'unlocked', type: 'bool' }] },
  { type: 'function', name: 'liquidity', stateMutability: 'view', inputs: [], outputs: [{ name: 'liquidity', type: 'uint128' }] },
] as const;
const positionManagerAbi = [
  {type:'function',name:'ownerOf',stateMutability:'view',inputs:[{name:'tokenId',type:'uint256'}],outputs:[{name:'owner',type:'address'}]},
  { type: 'function', name: 'balanceOf', stateMutability: 'view', inputs: [{ name: 'owner', type: 'address' }], outputs: [{ name: 'balance', type: 'uint256' }] },
  { type: 'function', name: 'tokenOfOwnerByIndex', stateMutability: 'view', inputs: [{ name: 'owner', type: 'address' }, { name: 'index', type: 'uint256' }], outputs: [{ name: 'tokenId', type: 'uint256' }] },
  { type: 'function', name: 'positions', stateMutability: 'view', inputs: [{ name: 'tokenId', type: 'uint256' }], outputs: [{ name: 'nonce', type: 'uint96' }, { name: 'operator', type: 'address' }, { name: 'token0', type: 'address' }, { name: 'token1', type: 'address' }, { name: 'fee', type: 'uint24' }, { name: 'tickLower', type: 'int24' }, { name: 'tickUpper', type: 'int24' }, { name: 'liquidity', type: 'uint128' }, { name: 'feeGrowthInside0LastX128', type: 'uint256' }, { name: 'feeGrowthInside1LastX128', type: 'uint256' }, { name: 'tokensOwed0', type: 'uint128' }, { name: 'tokensOwed1', type: 'uint128' }] },
] as const;

type TokenMeta = { address: `0x${string}`; symbol: string; decimals: number };
type TokenRead = { meta: TokenMeta; balance: bigint | null };
type PoolRead = { state: 'existing'; price: string; address: string } | { state: 'missing' | 'unavailable' };
type Preview = { identity: string; a: TokenRead | null; b: TokenRead | null; pools: Record<SupportedFee,PoolRead> };
function useLiquidityPreview(networkId: LiquidityChain, tokenA: string, tokenB: string, fee: SupportedFee, account: string | null, refreshKey: string) {
  const identity = `${networkId}:${tokenA.toLowerCase()}:${tokenB.toLowerCase()}:${account ?? ''}:${refreshKey}`;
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
      const correctNetwork=await client.getChainId().then(id=>id===networkId).catch(()=>false);
      const pools = Object.fromEntries(await Promise.all(liquidityFees.map(async tier=>{
        let result:PoolRead={state:'unavailable'};
        if(a&&b&&correctNetwork)try{
          const sdkA=new Token(networkId,a.meta.address,a.meta.decimals,a.meta.symbol),sdkB=new Token(networkId,b.meta.address,b.meta.decimals,b.meta.symbol);
          const address=await client.readContract({address:liquidityContracts(networkId).factory,abi:factoryAbi,functionName:'getPool',args:[a.meta.address,b.meta.address,tier]});
          if(address===zeroAddress)result={state:'missing'};
          else{
            const [slot0,liquidity]=await Promise.all([client.readContract({address,abi:poolAbi,functionName:'slot0'}),client.readContract({address,abi:poolAbi,functionName:'liquidity'})]);
            const current=new Pool(sdkA,sdkB,tier,slot0[0].toString(),liquidity.toString(),slot0[1]);
            result={state:'existing',address,price:current.priceOf(sdkA).toSignificant(8)};
          }
        }catch{/* failed chain reads must not be interpreted as absent pools */}
        return [tier,result] as const;
      }))) as Record<SupportedFee,PoolRead>;
      if(active)setSnapshot({identity,a,b,pools});
    }, 180);
    return () => { active = false; clearTimeout(timer); };
  }, [identity, valid, networkId, tokenA, tokenB, account]);
  return { preview: snapshot?.identity === identity && valid ? {...snapshot,pool:snapshot.pools[fee]} : null, loading: valid && snapshot?.identity !== identity };
}
function displayPoolPrice(value: string) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 && (number >= 1e9 || number < 1e-6) ? number.toExponential(6) : value;
}
function amountExceedsBalance(value: string, token: TokenRead | null | undefined) {
  if (!token || token.balance === null || !value) return false;
  try { return parseTokenAmount(value, token.meta.decimals) > token.balance; } catch { return false; }
}
type LiquidityQuote={owner:string;chainId:number;manager:`0x${string}`;token0:TokenMeta;token1:TokenMeta;amount0:bigint;amount1:bigint;min0:bigint;min1:bigint;lower:string;upper:string;calldata:`0x${string}`;value:bigint;deadline:number;title:string;poolExists:boolean;increase:boolean;initialPrice:string|null};
type TxState = { kind: 'idle' | 'working' | 'success' | 'error'; message?: string; hash?: string };
type SupportedFee = FeeAmount.LOWEST | FeeAmount.LOW | FeeAmount.MEDIUM | FeeAmount.HIGH;
type PositionRecord = { tokenId: bigint; token0: TokenMeta; token1: TokenMeta; fee: SupportedFee; tickLower: number; tickUpper: number; liquidity: bigint; owed0: bigint; owed1: bigint };


export function LiquidityPage() {
  const wallet = useEvmWallet();
  const [networkId, setNetworkId] = useState<LiquidityChain>(1);
  const [tokenA, setTokenA] = useState<string>(deployments[1].defaults[0]);
  const [tokenB, setTokenB] = useState<string>(deployments[1].defaults[1]);
  const [amountA, setAmountA] = useState('');
  const [amountB, setAmountB] = useState('');
  const [initialPrice, setInitialPrice] = useState('');
  const [fee, setFee] = useState<SupportedFee>(FeeAmount.MEDIUM);
  const [slippage, setSlippage] = useState('0.5');
  const [range,setRange]=useState<'full'|'custom'>('full');
  const [minimumPrice,setMinimumPrice]=useState(''),[maximumPrice,setMaximumPrice]=useState('');
  const [increase,setIncrease]=useState<PositionRecord|null>(null);
  const [quote,setQuote]=useState<LiquidityQuote|null>(null);
  const lock=useRef(false);
  const [tx, setTx] = useState<TxState>({ kind: 'idle' });
  const [positions, setPositions] = useState<PositionRecord[]>([]);
  const [positionsState, setPositionsState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [positionsError, setPositionsError] = useState<string | null>(null);
  const [positionsOwner, setPositionsOwner] = useState('');
  const [previewRevision,setPreviewRevision]=useState(0);
  const positionsRequest = useRef(0);
  const [catalog, setCatalog] = useState<{ chain: number; tokens: CatalogToken[]; unavailable: boolean } | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const reviewDialog = useRef<HTMLDialogElement>(null);
  const deployment = deployments[networkId];
  const disabled = tx.kind === 'working';
  const { preview, loading: previewLoading } = useLiquidityPreview(networkId, tokenA, tokenB, fee, wallet.account, (tx.hash ?? '')+':'+previewRevision);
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
  function changeToken(which: 'a' | 'b', address: string) { if (which === 'a') { setTokenA(address); setAmountA(''); } else { setTokenB(address); setAmountB(''); } setInitialPrice(''); setMinimumPrice('');setMaximumPrice('');setIncrease(null); setTx({ kind: 'idle' }); }
  function balanceLabel(token: TokenRead | null | undefined) { return !wallet.account ? 'Connect to view balance' : previewLoading ? 'Loading balance…' : token?.balance != null ? `Balance: ${formatUnits(token.balance, token.meta.decimals)}` : 'Balance unavailable'; }

  const feeLabel = useMemo(() => ({ [FeeAmount.LOWEST]: '0.01%', [FeeAmount.LOW]: '0.05%', [FeeAmount.MEDIUM]: '0.30%', [FeeAmount.HIGH]: '1.00%' }[fee]), [fee]);
  function changeNetwork(next: LiquidityChain) { if(!isLiquidityChain(next))return; positionsRequest.current++; setQuote(null); setReviewing(false); const defaults = deployments[next].defaults; setNetworkId(next); setTokenA(defaults[0]); setTokenB(defaults[1]); setAmountA(''); setAmountB(''); setInitialPrice('');setMinimumPrice('');setMaximumPrice('');setIncrease(null); setPositionsOwner(''); setTx({ kind: 'idle' }); setPositions([]); setPositionsState('idle'); }
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const params = new URLSearchParams(window.location.search);
      const requestedNetwork = Number(params.get('network'));
      const requestedTokenA = params.get('tokenA');
      const requestedTokenB = params.get('tokenB');
      const requestedFee = Number(params.get('fee'));
      if (!isLiquidityChain(requestedNetwork)) return;
      setNetworkId(requestedNetwork);setTokenA(deployments[requestedNetwork].defaults[0]);setTokenB(deployments[requestedNetwork].defaults[1]);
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
    if(lock.current)return;
    const account = wallet.account;
    if(!account){await wallet.connect();return;}
    if (!isAddress(tokenA) || !isAddress(tokenB)) { setTx({ kind: 'error', message: 'Enter two valid ERC-20 contract addresses.' }); return; }
    if (tokenA.toLowerCase() === tokenB.toLowerCase()) { setTx({ kind: 'error', message: 'Choose two different tokens.' }); return; }
    if(!preview?.a||!preview.b||!poolRead||poolRead.state==='unavailable'){setTx({kind:'error',message:'Token and pool data must be verified before continuing.'});return;}
    try{const a=parseLiquidityAmount(amountA,preview.a.meta.decimals),b=parseLiquidityAmount(amountB,preview.b.meta.decimals);if(a===0n&&b===0n)throw Error('Enter at least one positive token amount.');if(!increase)positionTicks(new Token(networkId,preview.a.meta.address,preview.a.meta.decimals),new Token(networkId,preview.b.meta.address,preview.b.meta.decimals),fee,range,minimumPrice,maximumPrice);if(poolRead.state==='missing'&&(!initialPrice||Number(initialPrice)<=0))throw Error('Enter an initial price for the new pool.');}catch(reason){setTx({kind:'error',message:executionError(reason).message});return;}
    const tolerance = Number(slippage);
    if (!Number.isFinite(tolerance) || tolerance <= 0 || tolerance > 5) { setTx({ kind: 'error', message: 'Slippage must be above 0% and no more than 5%.' }); return; }
    if (initialPrice && (!Number.isFinite(Number(initialPrice)) || Number(initialPrice) <= 0)) { setTx({ kind: 'error', message: 'Initial price must be greater than zero.' }); return; }
    lock.current=true;setTx({kind:'working',message:'Calculating exact amounts and price bounds…'});
    try{const next=await prepareQuote(account);setQuote(next);setTx({kind:'idle'});setReviewing(true);}catch(reason){setTx({kind:'error',...executionError(reason)});}finally{lock.current=false;}

  }

  async function loadPositions() {
    const request = ++positionsRequest.current;
    try {
      if (!wallet.account) { await wallet.connect(); throw new Error('Connect your wallet, then load positions again.'); }
      setPositionsOwner(positionKey); setPositions([]); setPositionsState('loading'); setPositionsError(null);
      const client = createPublicClient({ chain: deployment.chain, transport: http(rpcUrlFor(networkId)) });
      if(await client.getChainId()!==networkId)throw Error('RPC network mismatch.');
      const owner = getAddress(wallet.account);
      const manager = liquidityContracts(networkId).manager;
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

  function executionContext(client:ExecutionContext['client'],owner:string):ExecutionContext{
    if(!wallet.provider)throw Error('Connect an EVM wallet.');
    return {client,provider:wallet.provider,owner:getAddress(owner),chainId:networkId,network:deployment.name,explorer:deployment.explorer,progress:message=>setTx({kind:'working',message})};
  }
  async function managePosition(item:PositionRecord,action:'collect'|25|50|100){
    if(lock.current||!wallet.account||!wallet.provider)return;
    if(!window.confirm(action==='collect'?`Collect available fees from position #${item.tokenId}?`:`Remove ${action}% of position #${item.tokenId} and collect tokens?`))return;
    lock.current=true;setTx({kind:'working',message:'Reading the current position…'});
    try{
      if(wallet.chainId!==networkId)await wallet.switchChain(networkId);
      const client=createPublicClient({chain:deployment.chain,transport:http(rpcUrlFor(networkId))});
      const ctx=executionContext(client,wallet.account);await assertExecutionContext(ctx);
      const manager=liquidityContracts(networkId).manager;
      const [owner,raw]=await Promise.all([client.readContract({address:manager,abi:positionManagerAbi,functionName:'ownerOf',args:[item.tokenId]}),client.readContract({address:manager,abi:positionManagerAbi,functionName:'positions',args:[item.tokenId]})]);
      if(getAddress(owner)!==ctx.owner||getAddress(raw[2])!==item.token0.address||getAddress(raw[3])!==item.token1.address)throw Error('Position ownership or token data changed.');
      const sdk0=new Token(networkId,item.token0.address,item.token0.decimals,item.token0.symbol),sdk1=new Token(networkId,item.token1.address,item.token1.decimals,item.token1.symbol);
      const collectOptions={tokenId:item.tokenId.toString(),recipient:ctx.owner,expectedCurrencyOwed0:CurrencyAmount.fromRawAmount(sdk0,raw[10].toString()),expectedCurrencyOwed1:CurrencyAmount.fromRawAmount(sdk1,raw[11].toString())};
      let method;
      if(action==='collect')method=NonfungiblePositionManager.collectCallParameters(collectOptions);
      else{
        if(raw[7]===0n)throw Error('This position has no liquidity to remove.');
        const factory=liquidityContracts(networkId).factory;
        const address=await client.readContract({address:factory,abi:factoryAbi,functionName:'getPool',args:[raw[2],raw[3],raw[4]]});
        if(address===zeroAddress)throw Error('Position pool could not be verified.');
        const [slot0,liquidity]=await Promise.all([client.readContract({address,abi:poolAbi,functionName:'slot0'}),client.readContract({address,abi:poolAbi,functionName:'liquidity'})]);
        const pool=new Pool(sdk0,sdk1,raw[4],slot0[0].toString(),liquidity.toString(),slot0[1]);
        const position=new Position({pool,liquidity:raw[7].toString(),tickLower:raw[5],tickUpper:raw[6]});
        method=NonfungiblePositionManager.removeCallParameters(position,{tokenId:item.tokenId.toString(),liquidityPercentage:new Percent(action,100),slippageTolerance:new Percent(50,10000),deadline:Math.floor(Date.now()/1000)+1200,burnToken:false,collectOptions});
      }
      const hash=await sendConfirmed(ctx,{to:manager,data:method.calldata as `0x${string}`,value:BigInt(method.value)},action==='collect'?'Collect Uniswap V3 fees':`Remove ${action}% Uniswap V3 liquidity`);
      setTx({kind:'success',hash,message:action==='collect'?'Fee collection confirmed.':`${action}% liquidity removed and available tokens collected.`});await loadPositions();
    }catch(reason){const failure=executionError(reason);setTx({kind:'error',...failure});}finally{lock.current=false;}
  }
  function increasePosition(item:PositionRecord){
    setIncrease(item);setTokenA(item.token0.address);setTokenB(item.token1.address);setFee(item.fee);setAmountA('');setAmountB('');setInitialPrice('');setTx({kind:'idle'});window.scrollTo({top:0,behavior:'instant'});
  }

  async function prepareQuote(owner:string):Promise<LiquidityQuote>{
      const tolerance=Number(slippage);
      if(!Number.isFinite(tolerance)||tolerance<=0||tolerance>5)throw Error('Slippage must be above 0% and no more than 5%.');
      const client=createPublicClient({chain:deployment.chain,transport:http(rpcUrlFor(networkId))});
      if(await client.getChainId()!==networkId)throw Error('RPC network mismatch.');
      const checkedOwner=getAddress(owner);
      const readToken = async (address: string): Promise<TokenMeta> => {
        if (!isAddress(address)) throw new Error('Enter two valid ERC-20 contract addresses.');
        const checked = getAddress(address);
        const [symbol, decimals] = await Promise.all([
          client.readContract({ address: checked, abi: erc20Abi, functionName: 'symbol' }),
          client.readContract({ address: checked, abi: erc20Abi, functionName: 'decimals' }),
        ]);
        return { address: checked, symbol, decimals };
      };
      const [metaA, metaB] = await Promise.all([readToken(tokenA), readToken(tokenB)]);
      const sdkA = new Token(networkId, metaA.address, metaA.decimals, metaA.symbol);
      const sdkB = new Token(networkId, metaB.address, metaB.decimals, metaB.symbol);
      const sdk0 = sdkA.sortsBefore(sdkB) ? sdkA : sdkB;
      const sdk1 = sdkA.sortsBefore(sdkB) ? sdkB : sdkA;
      const rawA = parseLiquidityAmount(amountA, metaA.decimals);
      const rawB = parseLiquidityAmount(amountB, metaB.decimals);
      if (rawA===0n&&rawB===0n) throw new Error('Enter at least one positive amount.');
      const amount0 = sdkA.equals(sdk0) ? rawA : rawB;
      const amount1 = sdkA.equals(sdk0) ? rawB : rawA;
      const factory = liquidityContracts(networkId).factory;
      const manager = liquidityContracts(networkId).manager;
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
      let ticks=positionTicks(sdkA,sdkB,fee,increase?'full':range,minimumPrice,maximumPrice);
      if(increase){
        const [owner,actual]=await Promise.all([client.readContract({address:manager,abi:positionManagerAbi,functionName:'ownerOf',args:[increase.tokenId]}),client.readContract({address:manager,abi:positionManagerAbi,functionName:'positions',args:[increase.tokenId]})]);
        if(getAddress(owner)!==checkedOwner||getAddress(actual[2])!==getAddress(sdk0.address)||getAddress(actual[3])!==getAddress(sdk1.address)||actual[4]!==fee||!poolExists)throw Error('Position changed. Reload before increasing liquidity.');
        ticks={tickLower:actual[5],tickUpper:actual[6]};
      }
      const position=Position.fromAmounts({pool,...ticks,amount0:amount0.toString(),amount1:amount1.toString(),useFullPrecision:true});
      if(BigInt(position.liquidity.toString())<=0n)throw Error('These amounts cannot produce liquidity in the selected price range.');
      const mint=position.mintAmounts;
      if(BigInt(mint.amount0.toString())>amount0||BigInt(mint.amount1.toString())>amount1)throw Error('Calculated deposit exceeds your entered maximum.');
      const deadline=Math.floor(Date.now()/1000)+1200;
      const slippageTolerance=new Percent(Math.round(tolerance*100),10000);
      const method=NonfungiblePositionManager.addCallParameters(position,increase?{deadline,slippageTolerance,tokenId:increase.tokenId.toString()}:{deadline,slippageTolerance,recipient:checkedOwner,createPool:!poolExists});
      const min=position.mintAmountsWithSlippage(slippageTolerance);
      const bounds=displayedRange(sdkA,sdkB,ticks.tickLower,ticks.tickUpper);
      const token0=sdkA.equals(sdk0)?metaA:metaB,token1=sdkA.equals(sdk0)?metaB:metaA;
      const exact0=BigInt(mint.amount0.toString()),exact1=BigInt(mint.amount1.toString());
      const [balance0,balance1]=await Promise.all([client.readContract({address:token0.address,abi:erc20Abi,functionName:'balanceOf',args:[checkedOwner]}),client.readContract({address:token1.address,abi:erc20Abi,functionName:'balanceOf',args:[checkedOwner]})]);
      if(balance0<exact0||balance1<exact1)throw Error('Insufficient token balance for the calculated position.');
      return {owner:checkedOwner,chainId:networkId,manager,token0,token1,amount0:exact0,amount1:exact1,min0:BigInt(min.amount0.toString()),min1:BigInt(min.amount1.toString()),...bounds,calldata:method.calldata as `0x${string}`,value:BigInt(method.value),deadline,title:increase?'Increase Uniswap V3 liquidity':poolExists?'Add Uniswap V3 liquidity':'Create Uniswap V3 pool',poolExists,increase:!!increase,initialPrice:poolExists?null:initialPrice};
  }
  async function submit(){
    if(lock.current||!quote)return;lock.current=true;
    try{
      if(!wallet.account||!wallet.provider||getAddress(wallet.account)!==quote.owner||quote.chainId!==networkId)throw Error('Reviewed wallet or network changed. Review again.');
      if(quote.deadline<Math.floor(Date.now()/1000)+60)throw Error('Liquidity quote expired. Review again.');
      setTx({kind:'working',message:'Checking reviewed liquidity position…'});
      if(wallet.chainId!==networkId)await wallet.switchChain(networkId);
      const client=createPublicClient({chain:deployment.chain,transport:http(rpcUrlFor(networkId))});
      const ctx=executionContext(client,quote.owner);await assertExecutionContext(ctx);
      await ensureExactAllowance(ctx,quote.token0.address,quote.manager,quote.amount0,quote.token0.symbol);
      await ensureExactAllowance(ctx,quote.token1.address,quote.manager,quote.amount1,quote.token1.symbol);
      if(quote.deadline<Math.floor(Date.now()/1000)+30)throw Error('Liquidity quote expired during approval. Review again.');
      const hash=await sendConfirmed(ctx,{to:quote.manager,data:quote.calldata,value:quote.value},quote.title);
      setTx({kind:'success',hash,message:quote.increase?'Liquidity increased.':quote.poolExists?'Liquidity position created.':'Pool and initial liquidity position created.'});setAmountA('');setAmountB('');setIncrease(null);await loadPositions();
    }catch(reason){setTx({kind:'error',...executionError(reason)});}finally{lock.current=false;setQuote(null);}
  }


  return <ToolShell active="liquidity" title="Liquidity" subtitle="Compare onchain pools across five networks and manage Uniswap V3 positions." account={wallet.account} onConnect={wallet.connect} wide>
    <div className="tool-grid liquidity-grid"><section className="tool-panel liquidity-form"><div className="liquidity-panel-heading"><div><h2 className="tool-section-title"><Droplets size={19} /> {increase?`Increase #${increase.tokenId}`:'Add liquidity'}</h2><p className="tool-section-copy">Uniswap V3 · {increase?'Existing position':range==='full'?'Full range':'Custom range'}</p></div><NetworkIcon id={networkId} name={deployment.name} size={30}/></div>
      {increase&&<button className="tool-secondary-button" disabled={disabled} onClick={()=>setIncrease(null)}>Create a new position instead</button>}
      <label className="tool-field">Network<select value={networkId} onChange={event => changeNetwork(Number(event.target.value) as LiquidityChain)} disabled={disabled}>{Object.entries(deployments).map(([id,n])=><option key={id} value={id}>{n.name}</option>)}</select></label>
      {([{key:'a',address:tokenA,other:tokenB,symbol:symbolA,amount:amountA,setAmount:setAmountA,read:preview?.a,balance:balanceA},{key:'b',address:tokenB,other:tokenA,symbol:symbolB,amount:amountB,setAmount:setAmountB,read:preview?.b,balance:balanceB}] as const).map(item => <div key={item.key} className="liquidity-asset-card"><div><label htmlFor={`liquidity-amount-${item.key}`}>{item.key==='a'?'First token':'Second token'}</label><span className="liquidity-balance">{balanceLabel(item.read)}</span></div><div className="liquidity-asset-input"><input id={`liquidity-amount-${item.key}`} inputMode="decimal" placeholder="0.0" value={item.amount} onChange={event => item.setAmount(event.target.value)} disabled={disabled}/><LiquidityTokenSelector chainId={networkId} label={item.key==='a'?'first token':'second token'} address={item.address} symbol={item.symbol} tokens={tokens} loading={catalog?.chain!==networkId} unavailable={catalog?.chain===networkId&&catalog.unavailable} disabled={disabled||!!increase} other={item.other} onChange={address => changeToken(item.key,address)}/></div><div className="liquidity-asset-bottom"><code title={item.address}>{item.address.slice(0,8)}…{item.address.slice(-6)}</code><button type="button" className="tool-secondary-button liquidity-max" disabled={disabled || item.balance == null || item.balance <= 0n || !item.read} onClick={() => { if(item.balance!=null && item.read)item.setAmount(formatUnits(item.balance,item.read.meta.decimals)); }}>MAX</button></div></div>)}
      <div className="liquidity-fees"><strong>Available pool fee tiers</strong><div className="liquidity-route-choices" role="group" aria-label="Fee tier">{liquidityFees.map(value=>{const route=preview?.pools[value];return <button className="tool-secondary-button ui-choice liquidity-route-choice" aria-pressed={value===fee} disabled={disabled||!!increase} key={value} onClick={()=>{setFee(value);setInitialPrice('');}}><strong>{(value/10000).toFixed(value===10000?0:2)}%</strong><span className={route?.state==='existing'?'route-live':''}>{previewLoading?'Checking…':route?.state==='existing'?'Pool exists':route?.state==='missing'?'New pool':'Unavailable'}</span>{route?.state==='existing'&&<small title={route.address}>{displayPoolPrice(route.price)} {symbolB}/{symbolA}</small>}</button>})}</div><p className="tool-section-copy">Live factory and price checks, not projected returns. New pools require a verified initial price.</p></div>
      {!increase&&<><div className="liquidity-fees"><strong>Price range</strong><div role="group" aria-label="Price range"><button className="tool-secondary-button ui-choice" aria-pressed={range==='full'} disabled={disabled} onClick={()=>setRange('full')}>Full range</button><button className="tool-secondary-button ui-choice" aria-pressed={range==='custom'} disabled={disabled} onClick={()=>setRange('custom')}>Custom range</button></div></div>{range==='custom'&&<div className="price-range-inputs"><label className="tool-field">Minimum ({symbolB}/{symbolA})<input inputMode="decimal" value={minimumPrice} onChange={e=>setMinimumPrice(e.target.value)} disabled={disabled} placeholder="0.0"/></label><label className="tool-field">Maximum ({symbolB}/{symbolA})<input inputMode="decimal" value={maximumPrice} onChange={e=>setMaximumPrice(e.target.value)} disabled={disabled} placeholder="0.0"/></label></div>}</>}
      <label className="tool-field">Slippage tolerance (%)<input inputMode="decimal" value={slippage} onChange={event => setSlippage(event.target.value)} disabled={disabled} /></label>
      {poolRead?.state !== 'existing' && <label className="tool-field">Initial price {poolRead?.state==='missing' ? '(required for new pool)' : '(only for a new pool)'}<span>{symbolB} per {symbolA}. Verify the price before initializing.</span><input inputMode="decimal" placeholder="Price per token" value={initialPrice} onChange={event => setInitialPrice(event.target.value)} disabled={disabled} /></label>}
      {(wallet.error || tx.message) && <div className={`tool-alert ${tx.kind === 'error' || wallet.error ? 'error' : tx.kind === 'success' ? 'success' : ''}`} role="status">{wallet.error ?? tx.message}{tx.hash && <a className="tx-link" href={`${deployment.explorer}${tx.hash}`} target="_blank" rel="noopener noreferrer">View transaction <ExternalLink size={13} /></a>}</div>}
      {wallet.account&&!previewLoading&&(!preview?.a||!preview.b||poolRead?.state==='unavailable')&&<div className="tool-alert error" role="status">Pool or token data could not be verified. <button className="tool-secondary-button" disabled={disabled} onClick={()=>setPreviewRevision(n=>n+1)}>Retry pool read</button></div>}
      {lowBalance && <div className="tool-alert error" role="status">Insufficient token balance for the entered amount.</div>}
      {wallet.account && wallet.chainId !== null && wallet.chainId !== networkId && <div className="tool-alert" role="status">Switch your wallet to {deployment.name} when continuing.</div>}
      <button className="tool-primary" disabled={disabled || (!!wallet.account && (lowBalance||previewLoading||!preview?.a||!preview.b||!poolRead||poolRead.state==='unavailable'))} aria-busy={disabled||previewLoading} onClick={beginReview}><PlusCircle size={18}/> {disabled ? 'Waiting for wallet…' : !wallet.account ? 'Connect wallet' : lowBalance ? 'Insufficient balance' : previewLoading?'Reading pool…':!preview?.a||!preview.b||poolRead?.state==='unavailable'?'Pool data unavailable':'Review position'}</button>
    </section>
    <aside className="tool-panel liquidity-summary"><div className="liquidity-pair"><div><TokenIcon chainId={networkId} address={tokenA} name={symbolA} size={38}/><TokenIcon chainId={networkId} address={tokenB} name={symbolB} size={38}/></div><h2>{symbolA} / {symbolB}</h2><span>{deployment.name} · {feeLabel}</span></div><div className="position-preview" aria-label="Pool price and position range"><span className="tool-section-copy">Pool price</span><strong>{previewLoading?'Loading…':poolRead?.state==='existing'?`${displayPoolPrice(poolRead.price)} ${symbolB}`:poolRead?.state==='missing'?'New pool':'Unavailable'}</strong><div><span>{poolRead?.state==='existing'?`per ${symbolA} · On-chain read`:poolRead?.state==='missing'?'No pool at this fee tier':previewLoading?'Reading Uniswap V3':'Price could not be verified'}</span></div><div className="range-line" aria-hidden="true"/><div><span>Minimum price</span><span>Maximum price</span></div><div><b>{range==='full'?'0':minimumPrice||'—'}</b><b>{range==='full'?'∞':maximumPrice||'—'}</b></div></div><h2 className="tool-section-title">Transaction details</h2><dl><div><dt>Protocol</dt><dd>Uniswap V3</dd></div><div><dt>Network</dt><dd>{deployment.name}</dd></div><div><dt>Position range</dt><dd>{increase?'Existing range':range==='full'?'Full range':'Custom range'}</dd></div><div><dt>Fee tier</dt><dd>{feeLabel}</dd></div><div><dt>Approval policy</dt><dd>Exact amounts</dd></div><div><dt>Position type</dt><dd>Transferable NFT</dd></div></dl><p>Custom ranges earn fees only while in range and may be single-sided outside the range. Full-range positions cover all usable prices. Incorrect initial prices may expose new deposits to arbitrage. Use ERC-20 tokens; native gas assets must be wrapped first.</p></aside>
    </div>
    <section className="tool-panel positions-panel"><div className="positions-heading"><div><h2 className="tool-section-title">Your positions</h2><p className="tool-section-copy">Uniswap V3 positions on {deployment.name}.</p></div><button className="tool-secondary-button" disabled={disabled || (positionsCurrent && positionsState === 'loading')} aria-busy={positionsCurrent && positionsState === 'loading'} onClick={()=>wallet.account?void loadPositions():void wallet.connect()}>{!wallet.account?'Connect wallet':positionsCurrent&&positionsState==='loading'?'Loading…':positionsCurrent&&positionsState==='ready'?'Refresh positions':'Load positions'}</button></div>{positionsCurrent&&positionsError&&<div className="tool-alert error" role="alert">{positionsError}</div>}{!wallet.account&&<p className="positions-empty">Connect your wallet to view and manage liquidity.</p>}{wallet.account&&(!positionsCurrent||positionsState==='idle')&&<p className="positions-empty">Load positions to see your existing NFTs.</p>}{positionsCurrent&&positionsState==='ready'&&!displayPositions.length&&<p className="positions-empty">No positions found on {deployment.name}.</p>}{displayPositions.length>0&&<div className="positions-list">{displayPositions.map(item=><article key={item.tokenId.toString()}><div className="position-entry"><div><TokenIcon chainId={networkId} address={item.token0.address} name={item.token0.symbol} size={30}/><TokenIcon chainId={networkId} address={item.token1.address} name={item.token1.symbol} size={30}/></div><div><span>Position #{item.tokenId.toString()}</span><strong>{item.token0.symbol} / {item.token1.symbol}</strong><small>{Number(item.fee)/10000}% fee · liquidity {item.liquidity.toString()}</small><small>Range: {displayedRange(new Token(networkId,item.token0.address,item.token0.decimals),new Token(networkId,item.token1.address,item.token1.decimals),item.tickLower,item.tickUpper).lower} – {displayedRange(new Token(networkId,item.token0.address,item.token0.decimals),new Token(networkId,item.token1.address,item.token1.decimals),item.tickLower,item.tickUpper).upper} {item.token1.symbol}/{item.token0.symbol}</small><small>Previously accrued: {formatUnits(item.owed0,item.token0.decimals)} {item.token0.symbol} · {formatUnits(item.owed1,item.token1.decimals)} {item.token1.symbol}</small></div></div><div><button disabled={disabled} onClick={()=>increasePosition(item)}>Increase</button><button disabled={disabled} onClick={()=>managePosition(item,'collect')}>Collect fees</button><button disabled={disabled||item.liquidity===0n} onClick={()=>managePosition(item,25)}>Remove 25%</button><button disabled={disabled||item.liquidity===0n} onClick={()=>managePosition(item,50)}>Remove 50%</button><button className="danger" disabled={disabled||item.liquidity===0n} onClick={()=>managePosition(item,100)}>Remove all</button></div></article>)}</div>}</section>
    <dialog ref={reviewDialog} className="review-dialog" onClose={() => setReviewing(false)} aria-labelledby="liquidity-review-title"><div className="review-dialog-head"><div><span>TRANSACTION REVIEW</span><h2 id="liquidity-review-title">Confirm position details</h2></div><button aria-label="Close review" onClick={() => setReviewing(false)}><X size={18} /></button></div><div className="review-assets">{quote&&[quote.token0,quote.token1].map((token,i)=><div key={token.address}><span>{token.symbol} · maximum</span><strong>{formatUnits(i?quote.amount1:quote.amount0,token.decimals)}</strong><small title={token.address}>{token.address}</small></div>)}</div><dl className="review-list"><div><dt>Network</dt><dd>{deployment.name}</dd></div><div><dt>Protocol</dt><dd>Uniswap V3</dd></div><div><dt>Fee tier</dt><dd>{feeLabel}</dd></div><div><dt>Actual tick-aligned range</dt><dd>{quote?`${quote.lower} – ${quote.upper} ${symbolB}/${symbolA}`:'—'}</dd></div>{quote&&<><div><dt>Minimum {quote.token0.symbol}</dt><dd>{formatUnits(quote.min0,quote.token0.decimals)}</dd></div><div><dt>Minimum {quote.token1.symbol}</dt><dd>{formatUnits(quote.min1,quote.token1.decimals)}</dd></div>{quote.initialPrice&&<div><dt>Initial price</dt><dd>{quote.initialPrice} {symbolB}/{symbolA}</dd></div>}</>}<div><dt>Maximum slippage</dt><dd>{slippage}%</dd></div><div><dt>Approvals</dt><dd>Exact token amounts</dd></div></dl><div className="liquidity-warning"><AlertTriangle size={16} /><span>{quote&&!quote.poolExists?'This transaction may initialize a new pool. Incorrect initial prices can expose your deposit to arbitrage.':'The reviewed amounts and tick range are enforced by the Uniswap position manager. Market movements can cause the transaction to revert.'}</span></div><div className="review-dialog-actions"><button className="tool-secondary-button" onClick={() => setReviewing(false)}>Go back</button><button className="tool-primary" disabled={!quote||wallet.account?.toLowerCase()!==quote.owner.toLowerCase()} onClick={() => { setReviewing(false); submit(); }}>Continue to wallet</button></div></dialog>
  </ToolShell>;
}
