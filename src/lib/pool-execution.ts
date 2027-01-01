import { Token } from '@uniswap/sdk-core';
import { createPublicClient,encodeFunctionData,erc20Abi,fallback,getAddress,http,isAddress,parseAbi,zeroAddress,type Abi,type Address,type Hex } from 'viem';
import { poolDeployments,poolNetworks,poolProtocols,curve3pool,poolKey,type PoolIdentity,type PoolChain,type PoolDeployment,type PoolProtocol } from './pool-registry';
import { rpcUrlFor } from './network-config';
import { parseLiquidityAmount } from './liquidity-range';
import { assertExecutionContext,ensureExactAllowance,sendConfirmed,type ExecutionContext,type ProtocolClient } from './protocol-transaction';
import { clAmounts,clQuote,clTicks,clDisplayedRange,currentPrice,MAX128,slippageBps,withSlippage } from './pool-math';

const same=(a:string,b:string)=>a.toLowerCase()===b.toLowerCase();
const addr=(a:unknown):Address=>{if(typeof a!=='string'||!isAddress(a,{strict:false}))throw Error('Invalid contract address returned.');return getAddress(a.toLowerCase())};
const integer=(x:unknown):bigint=>{if(typeof x!=='bigint'||x<0n)throw Error('Invalid on-chain amount.');return x};
const read=<T>(client:ProtocolClient,address:Address,abi:Abi,fn:string,args:readonly unknown[]=[]):Promise<T>=>client.readContract({address,abi,functionName:fn,args}) as Promise<T>;
const enc=(abi:Abi,functionName:string,args:readonly unknown[]=[]):Hex=>encodeFunctionData({abi,functionName,args});
export function poolClient(chainId:PoolChain):ProtocolClient{return createPublicClient({chain:poolNetworks[chainId].chain,transport:fallback([http(rpcUrlFor(chainId),{timeout:12_000,retryCount:0}),http(({1:'https://ethereum-rpc.publicnode.com',8453:'https://base-rpc.publicnode.com',42161:'https://arbitrum-one-rpc.publicnode.com',10:'https://optimism-rpc.publicnode.com',137:'https://polygon-bor-rpc.publicnode.com',56:'https://bsc-rpc.publicnode.com'} satisfies Record<PoolChain,string>)[chainId],{timeout:12_000,retryCount:0})],{retryCount:1}),batch:{multicall:true}})}
const common=parseAbi(['function factory() view returns(address)','function token0() view returns(address)','function token1() view returns(address)','function stable() view returns(bool)','function tickSpacing() view returns(int24)','function fee() view returns(uint24)','function liquidity() view returns(uint128)','function gauge() view returns(address)','function getReserves() view returns(uint256,uint256,uint256)','function claimable0(address) view returns(uint256)','function claimable1(address) view returns(uint256)','function claimFees() returns(uint256,uint256)']);
const v3Factory=parseAbi(['function getPool(address,address,uint24) view returns(address)']);
const slipFactory=parseAbi(['function getPool(address,address,int24) view returns(address)']);
const classicFactory=parseAbi(['function getPool(address,address,bool) view returns(address)','function getFee(address,bool) view returns(uint256)']);
const classicRouter=parseAbi(['function defaultFactory() view returns(address)','function voter() view returns(address)','function quoteAddLiquidity(address,address,bool,address,uint256,uint256) view returns(uint256,uint256,uint256)','function quoteRemoveLiquidity(address,address,bool,address,uint256) view returns(uint256,uint256)','function addLiquidity(address,address,bool,uint256,uint256,uint256,uint256,address,uint256) returns(uint256,uint256,uint256)','function removeLiquidity(address,address,bool,uint256,uint256,uint256,address,uint256) returns(uint256,uint256)']);
const slotUni=parseAbi(['function slot0() view returns(uint160,int24,uint16,uint16,uint16,uint8,bool)']);
const slotCake=parseAbi(['function slot0() view returns(uint160,int24,uint16,uint16,uint16,uint32,bool)']);
const slotSlip=parseAbi(['function slot0() view returns(uint160,int24,uint16,uint16,uint16,bool)']);
const nft=parseAbi(['function balanceOf(address) view returns(uint256)','function tokenOfOwnerByIndex(address,uint256) view returns(uint256)','function ownerOf(uint256) view returns(address)','function getApproved(uint256) view returns(address)','function approve(address,uint256)','function safeTransferFrom(address,address,uint256)','function increaseLiquidity((uint256 tokenId,uint256 amount0Desired,uint256 amount1Desired,uint256 amount0Min,uint256 amount1Min,uint256 deadline)) payable returns(uint128,uint256,uint256)','function decreaseLiquidity((uint256 tokenId,uint128 liquidity,uint256 amount0Min,uint256 amount1Min,uint256 deadline)) payable returns(uint256,uint256)','function collect((uint256 tokenId,address recipient,uint128 amount0Max,uint128 amount1Max)) payable returns(uint256,uint256)','function multicall(bytes[]) payable returns(bytes[])']);
const v3Positions=parseAbi(['function positions(uint256) view returns(uint96,address,address,address,uint24,int24,int24,uint128,uint256,uint256,uint128,uint128)','function mint((address token0,address token1,uint24 fee,int24 tickLower,int24 tickUpper,uint256 amount0Desired,uint256 amount1Desired,uint256 amount0Min,uint256 amount1Min,address recipient,uint256 deadline)) payable returns(uint256,uint128,uint256,uint256)']);
const slipPositions=parseAbi(['function positions(uint256) view returns(uint96,address,address,address,int24,int24,int24,uint128,uint256,uint256,uint128,uint128)','function mint((address token0,address token1,int24 tickSpacing,int24 tickLower,int24 tickUpper,uint256 amount0Desired,uint256 amount1Desired,uint256 amount0Min,uint256 amount1Min,address recipient,uint256 deadline,uint160 sqrtPriceX96)) payable returns(uint256,uint128,uint256,uint256)']);
const voterAbi=parseAbi(['function gauges(address) view returns(address)','function poolForGauge(address) view returns(address)','function isAlive(address) view returns(bool)']);
const classicGauge=parseAbi(['function stakingToken() view returns(address)','function rewardToken() view returns(address)','function balanceOf(address) view returns(uint256)','function earned(address) view returns(uint256)','function deposit(uint256)','function withdraw(uint256)','function getReward(address)']);
const slipGauge=parseAbi(['function pool() view returns(address)','function nft() view returns(address)','function rewardToken() view returns(address)','function stakedLength(address) view returns(uint256)','function stakedByIndex(address,uint256) view returns(uint256)','function stakedContains(address,uint256) view returns(bool)','function earned(address,uint256) view returns(uint256)','function deposit(uint256)','function withdraw(uint256)','function getReward(uint256)']);
const curveAbi=parseAbi(['function coins(uint256) view returns(address)','function balances(uint256) view returns(uint256)','function fee() view returns(uint256)','function get_virtual_price() view returns(uint256)','function calc_token_amount(uint256[3],bool) view returns(uint256)','function add_liquidity(uint256[3],uint256)','function remove_liquidity(uint256,uint256[3])']);
const curveGauge=parseAbi(['function lp_token() view returns(address)','function balanceOf(address) view returns(uint256)','function deposit(uint256)','function withdraw(uint256)','function claimable_tokens(address) returns(uint256)','function is_killed() view returns(bool)']);
const minterAbi=parseAbi(['function mint(address)','function token() view returns(address)']);
const curveMinter=addr('0xd061D61a4d941c39E5453435B6345Dc261C2fcE0');
const chefAbi=parseAbi(['function nonfungiblePositionManager() view returns(address)','function v3PoolAddressPid(address) view returns(uint256)','function poolInfo(uint256) view returns(uint256,address,address,address,uint24,uint256,uint256)','function userPositionInfos(uint256) view returns(uint128,uint128,int24,int24,uint256,uint256,address,uint256,uint256)','function pendingCake(uint256) view returns(uint256)','function CAKE() view returns(address)','function harvest(uint256,address) returns(uint256)','function withdraw(uint256,address)','function emergency() view returns(bool)']);
const chefs:Partial<Record<PoolChain,Address>>={56:addr('0x556B9306565093C855AEA9AE92A594704c2Cd59e'),8453:addr('0xC6A2Db661D5a5690172d8eB0a7DEA2d3008665A3')};
export type VerifiedToken={address:Address;symbol:string;decimals:number;balance:bigint|null};
export type StakeTarget={kind:'classic'|'slipstream'|'curve'|'chef';address:Address;rewardSymbol:string;active:boolean;pid?:bigint};
export type VerifiedPool=PoolIdentity & {protocol:PoolProtocol;kind:'classic'|'cl'|'curve';deployment?:PoolDeployment;tokens:VerifiedToken[];manager:Address;lpToken?:Address;stable?:boolean;fee:number|null;spacing?:number;feePips?:number;sqrt?:bigint;tick?:number;liquidity:bigint;reserves:bigint[];stake?:StakeTarget};
async function tokenMetadata(client:ProtocolClient,address:Address,owner?:Address):Promise<VerifiedToken>{const [symbol,decimals,balance]=await Promise.all([read<string>(client,address,erc20Abi,'symbol'),read<number>(client,address,erc20Abi,'decimals'),owner?read<bigint>(client,address,erc20Abi,'balanceOf',[owner]):Promise.resolve(null)]);if(!symbol||typeof symbol!=='string'||!Number.isInteger(decimals)||decimals<0||decimals>36)throw Error('Token metadata could not be verified.');return {address,symbol:symbol.slice(0,32),decimals,balance}}
async function verifyGauge(client:ProtocolClient,pool:PoolIdentity,d:PoolDeployment):Promise<StakeTarget|undefined>{
  if(d.voter)try{
    const gauge=addr(await read(client,d.voter,voterAbi,'gauges',[pool.address]));if(gauge===zeroAddress)return;
    const [linked,active]=await Promise.all([read<Address>(client,d.voter,voterAbi,'poolForGauge',[gauge]),read<boolean>(client,d.voter,voterAbi,'isAlive',[gauge])]);if(!same(linked,pool.address))return;
    if(d.kind==='classic'){if(!same(await read<Address>(client,gauge,classicGauge,'stakingToken'),pool.address))return;const reward=await tokenMetadata(client,addr(await read(client,gauge,classicGauge,'rewardToken')));return {kind:'classic',address:gauge,active,rewardSymbol:reward.symbol}}
    const [linkedPool,manager]=await Promise.all([read<Address>(client,gauge,slipGauge,'pool'),read<Address>(client,gauge,slipGauge,'nft')]);if(!same(linkedPool,pool.address)||!same(manager,d.manager))return;const reward=await tokenMetadata(client,addr(await read(client,gauge,slipGauge,'rewardToken')));return {kind:'slipstream',address:gauge,active,rewardSymbol:reward.symbol};
  }catch{return undefined}
  if(d.protocol==='pancakeswap-v3'){const chef=chefs[pool.chainId];if(!chef)return;try{
    const [manager,pid,emergency]=await Promise.all([read<Address>(client,chef,chefAbi,'nonfungiblePositionManager'),read<bigint>(client,chef,chefAbi,'v3PoolAddressPid',[pool.address]),read<boolean>(client,chef,chefAbi,'emergency')]);if(!same(manager,d.manager)||pid===0n)return;
    const [allocation,target]=await read<readonly [bigint,Address,Address,Address,number,bigint,bigint]>(client,chef,chefAbi,'poolInfo',[pid]);if(!same(target,pool.address))return;
    const reward=await tokenMetadata(client,addr(await read(client,chef,chefAbi,'CAKE')));return {kind:'chef',address:chef,active:allocation>0n&&!emergency,pid,rewardSymbol:reward.symbol};
  }catch{return undefined}}
}
export async function verifyPool(client:ProtocolClient,identity:PoolIdentity,owner?:Address):Promise<VerifiedPool>{
  const address=addr(identity.address),chainId=identity.chainId,pool={address,chainId};
  if(await client.getChainId()!==chainId)throw Error('RPC network does not match the selected pool.');
  if(!(await client.getBytecode({address})))throw Error('Pool has no contract bytecode.');
  if(chainId===1&&same(address,curve3pool.address)){
    const coins=await Promise.all([0n,1n,2n].map(i=>read<Address>(client,address,curveAbi,'coins',[i])));
    if(coins.some((coin,i)=>!same(coin,curve3pool.tokens[i])))throw Error('Curve coin registry mismatch.');
    const [tokens,bals,supply,fee]=await Promise.all([Promise.all(coins.map(a=>tokenMetadata(client,addr(a),owner))),Promise.all([0n,1n,2n].map(i=>read<bigint>(client,address,curveAbi,'balances',[i]))),read<bigint>(client,curve3pool.lpToken,erc20Abi,'totalSupply'),read<bigint>(client,address,curveAbi,'fee')]);
    let stake:StakeTarget|undefined;try{if(same(await read<Address>(client,curve3pool.gauge,curveGauge,'lp_token'),curve3pool.lpToken))stake={kind:'curve',address:curve3pool.gauge,active:!await read<boolean>(client,curve3pool.gauge,curveGauge,'is_killed').catch(()=>true),rewardSymbol:'CRV'}}catch{/* pool liquidity execution remains independent of gauge */}
    return {...pool,protocol:'curve',kind:'curve',tokens,manager:address,lpToken:curve3pool.lpToken,fee:Number(fee)/1e8,liquidity:supply,reserves:bals,stake};
  }
  const factory=addr(await read(client,address,common,'factory'));
  const d=poolDeployments.find(entry=>entry.chainId===chainId&&same(entry.factory,factory));if(!d)throw Error('This pool factory is not in the verified execution registry.');
  const [managerFactory,t0,t1]=await Promise.all([read<Address>(client,d.manager,d.kind==='classic'?classicRouter:common,d.kind==='classic'?'defaultFactory':'factory'),read<Address>(client,address,common,'token0'),read<Address>(client,address,common,'token1')]);
  if(!same(managerFactory,factory)||same(t0,t1)||same(t0,zeroAddress)||same(t1,zeroAddress))throw Error('Pool or position manager identity mismatch.');
  const tokens=await Promise.all([t0,t1].map(t=>tokenMetadata(client,addr(t),owner)));
  if(d.kind==='classic'){
    const stable=await read<boolean>(client,address,common,'stable');
    const canonical=await read<Address>(client,factory,classicFactory,'getPool',[t0,t1,stable]);if(!same(canonical,address))throw Error('Pool not registered by the verified factory.');
    const [reserves,supply,fee,stake]=await Promise.all([read<readonly [bigint,bigint,bigint]>(client,address,common,'getReserves'),read<bigint>(client,address,erc20Abi,'totalSupply'),read<bigint>(client,factory,classicFactory,'getFee',[address,stable]).catch(()=>null),verifyGauge(client,pool,d)]);
    return {...pool,protocol:d.protocol,kind:'classic',deployment:d,tokens,manager:d.manager,lpToken:address,stable,liquidity:supply,reserves:[reserves[0],reserves[1]],fee:fee===null?null:Number(fee)/100,stake};
  }
  const [spacing,feePips]=await Promise.all([read<number>(client,address,common,'tickSpacing'),read<number>(client,address,common,'fee')]);
  if(!Number.isInteger(spacing)||spacing<=0||spacing>32767||!Number.isInteger(feePips)||feePips<0||feePips>=1e6)throw Error('Unsupported tick spacing or fee.');
  const canonical=await read<Address>(client,factory,d.kind==='slipstream'?slipFactory:v3Factory,'getPool',[t0,t1,d.kind==='slipstream'?spacing:feePips]);if(!same(canonical,address))throw Error('Pool not registered by the verified factory.');
  const [slot,liquidity,stake]=await Promise.all([read<readonly [bigint,number,...unknown[]]>(client,address,d.kind==='slipstream'?slotSlip:d.protocol==='pancakeswap-v3'?slotCake:slotUni,'slot0'),read<bigint>(client,address,common,'liquidity'),verifyGauge(client,pool,d)]);
  if(slot[0]<=0n||!Number.isInteger(slot[1]))throw Error('Pool is not initialized.');
  return {...pool,protocol:d.protocol,kind:'cl',deployment:d,tokens,manager:d.manager,spacing,feePips,fee:feePips/10000,sqrt:slot[0],tick:slot[1],liquidity,reserves:[],stake};
}
type NftPosition={id:bigint;lower:number;upper:number;liquidity:bigint;owed:readonly [bigint,bigint];staked:boolean;reward:bigint|null};
export type PoolPosition={lp:bigint;staked:bigint;lpDecimals:number;reward:bigint|null;claimable:readonly [bigint,bigint]|null;nfts:NftPosition[];truncated:boolean;farmManual:boolean};
const zeroPosition:PoolPosition={lp:0n,staked:0n,lpDecimals:18,reward:null,claimable:null,nfts:[],truncated:false,farmManual:false};
async function chefPosition(client:ProtocolClient,pool:VerifiedPool,owner:Address,id:bigint){
  if(pool.stake?.kind!=='chef')return false;
  const p=await read<readonly [bigint,bigint,number,number,bigint,bigint,Address,bigint,bigint]>(client,pool.stake.address,chefAbi,'userPositionInfos',[id]);return same(p[6],owner)&&p[7]===pool.stake.pid;
}
async function nftPosition(client:ProtocolClient,pool:VerifiedPool,owner:Address,id:bigint):Promise<NftPosition|null>{
  const [holder,p]=await Promise.all([read<Address>(client,pool.manager,nft,'ownerOf',[id]),read<readonly [bigint,Address,Address,Address,number,number,number,bigint,bigint,bigint,bigint,bigint]>(client,pool.manager,pool.deployment?.kind==='slipstream'?slipPositions:v3Positions,'positions',[id])]);
  if(!same(p[2],pool.tokens[0].address)||!same(p[3],pool.tokens[1].address)||p[4]!== (pool.deployment?.kind==='slipstream'?pool.spacing:pool.feePips))return null;
  let staked=false,reward:bigint|null=null;
  if(!same(holder,owner)){
    const s=pool.stake;if(!s||!same(holder,s.address))return null;
    if(s.kind==='slipstream'){staked=await read<boolean>(client,s.address,slipGauge,'stakedContains',[owner,id]);if(staked)reward=await read<bigint>(client,s.address,slipGauge,'earned',[owner,id]).catch(()=>null)}
    else if(s.kind==='chef'){staked=await chefPosition(client,pool,owner,id);if(staked)reward=await read<bigint>(client,s.address,chefAbi,'pendingCake',[id]).catch(()=>null)}
    if(!staked)return null;
  }
  return {id,lower:p[5],upper:p[6],liquidity:p[7],owed:[p[10],p[11]],staked,reward};
}
export async function readPoolPosition(client:ProtocolClient,pool:VerifiedPool,owner:Address,manualId?:bigint):Promise<PoolPosition>{
  if(await client.getChainId()!==pool.chainId)throw Error('RPC network changed.');
  const s=pool.stake;
  if(pool.lpToken){
    const [lp,lpDecimals]=await Promise.all([read<bigint>(client,pool.lpToken,erc20Abi,'balanceOf',[owner]),read<number>(client,pool.lpToken,erc20Abi,'decimals')]);
    const staked=s?await read<bigint>(client,s.address,s.kind==='curve'?curveGauge:classicGauge,'balanceOf',[owner]):0n;
    const reward=s?.kind==='classic'?await read<bigint>(client,s.address,classicGauge,'earned',[owner]).catch(()=>null):null;
    const claimable=pool.kind==='classic'?await Promise.all([read<bigint>(client,pool.address,common,'claimable0',[owner]),read<bigint>(client,pool.address,common,'claimable1',[owner])]).catch(()=>null):null;
    return {...zeroPosition,lp,lpDecimals,staked,reward,claimable:claimable?[claimable[0],claimable[1]]:null};
  }
  const count=await read<bigint>(client,pool.manager,nft,'balanceOf',[owner]),limit=30n;let truncated=count>limit;
  const ids=await Promise.all(Array.from({length:Number(count>limit?limit:count)},(_,i)=>read<bigint>(client,pool.manager,nft,'tokenOfOwnerByIndex',[owner,BigInt(i)])));
  if(s?.kind==='slipstream'){
    const stakedCount=await read<bigint>(client,s.address,slipGauge,'stakedLength',[owner]);truncated||=stakedCount>limit;
    ids.push(...await Promise.all(Array.from({length:Number(stakedCount>limit?limit:stakedCount)},(_,i)=>read<bigint>(client,s.address,slipGauge,'stakedByIndex',[owner,BigInt(i)]))));
  }
  if(manualId!==undefined)ids.push(manualId);
  const result=await Promise.all([...new Set(ids)].map(id=>nftPosition(client,pool,owner,id)));
  if(manualId!==undefined&&!result.some(p=>p?.id===manualId))throw Error('This position does not belong to this wallet and pool.');
  return {...zeroPosition,nfts:result.filter((item):item is NftPosition=>!!item),truncated,farmManual:s?.kind==='chef'};
}
export type PoolAction='deposit'|'increase'|'remove'|'collect'|'stake'|'unstake'|'claim';
export type PoolInput={action:PoolAction;amounts:string[];lpAmount?:string;percent?:number;tokenId?:bigint;range:'full'|'custom';lower:string;upper:string;slippage:string};
type Allowance={token:Address;spender:Address;amount:bigint;symbol:string};
export type PoolReview={remaining?:{before:bigint;after:bigint;decimals:number;unit:string};identity:PoolIdentity;protocol:PoolProtocol;owner:Address;input:PoolInput;title:string;tx:{to:Address;data:Hex};allowances:Allowance[];nftApproval?:{manager:Address;spender:Address;id:bigint};expected:bigint[];minimum:bigint[];labels:string[];range?:{lower:string;upper:string};deadline:number;createdAt:number;guard:string;note:string};
function assertAmount(value:bigint){if(value<=0n)throw Error('Enter a positive amount.');return value}
function amountPercent(total:bigint,percent?:number){if(!percent||!Number.isInteger(percent)||percent<1||percent>100)throw Error('Select a valid removal percentage.');return assertAmount(total*BigInt(percent)/100n)}
function sdkTokens(pool:VerifiedPool){return pool.tokens.map(t=>new Token(pool.chainId,t.address,t.decimals,t.symbol))}
export function verifiedPoolPrice(pool:VerifiedPool):string|null{if(pool.kind!=='cl'||!pool.sqrt)return null;const [a,b]=sdkTokens(pool);return currentPrice(a,b,pool.sqrt)}
function guard(pool:VerifiedPool){return [poolKey(pool),pool.protocol,pool.manager,pool.deployment?.factory,pool.lpToken,pool.stable,pool.spacing,pool.deployment?.kind==='slipstream'?null:pool.feePips,pool.tokens.map(t=>t.address).join(','),pool.stake?.address,pool.stake?.pid].join('|')}
export async function preparePoolReview(client:ProtocolClient,identity:PoolIdentity,owner:Address,input:PoolInput):Promise<PoolReview>{
  const pool=await verifyPool(client,identity,owner);const action=input.action,bps=slippageBps(input.slippage),deadline=Math.floor(Date.now()/1000)+600;
  const position=action==='deposit'?zeroPosition:await readPoolPosition(client,pool,owner,input.tokenId);
  const selected=input.tokenId===undefined?undefined:position.nfts.find(p=>p.id===input.tokenId);
  const terms:PoolReview={identity:{chainId:pool.chainId,address:pool.address},protocol:pool.protocol,owner,input:{...input,amounts:[...input.amounts]},title:'',tx:{to:pool.manager,data:'0x'},allowances:[],expected:[],minimum:[],labels:[],deadline,createdAt:Date.now(),guard:guard(pool),note:'Review the contract, amounts and network in your wallet. Market conditions may change.'};
  const set=(title:string,to:Address,abi:Abi,fn:string,args:readonly unknown[])=>{terms.title=title;terms.tx={to,data:enc(abi,fn,args)}};
  const show=(amounts:readonly bigint[],minimum:readonly bigint[],labels=pool.tokens.map(t=>t.symbol))=>{terms.expected=[...amounts];terms.minimum=[...minimum];terms.labels=[...labels]};
  const approve=(token:Address,spender:Address,amount:bigint,symbol:string)=>{if(amount>0n)terms.allowances.push({token,spender,amount,symbol})};
  if(action==='deposit'||action==='increase'){
    if(action==='increase'&&pool.kind==='cl'&&(!selected||selected.staked))throw Error('Select an owned, unstaked position.');
    const desired=pool.tokens.map((token,index)=>parseLiquidityAmount(input.amounts[index]??'',token.decimals));if(desired.every(a=>a===0n))throw Error('Enter token amounts.');
    for(const [i,token] of pool.tokens.entries()){if(token.balance===null||desired[i]>token.balance)throw Error('Insufficient '+token.symbol+' balance.')}
    if(pool.kind==='classic'){
      if(desired.some(a=>a===0n)||pool.liquidity===0n)throw Error('Existing classic pools require both tokens and nonzero reserves.');
      const [a,b,lp]=await read<readonly [bigint,bigint,bigint]>(client,pool.manager,classicRouter,'quoteAddLiquidity',[pool.tokens[0].address,pool.tokens[1].address,pool.stable,pool.deployment!.factory,desired[0],desired[1]]);
      if(a<=0n||b<=0n||lp<=0n||a>desired[0]||b>desired[1])throw Error('Router returned an invalid amount quote.');
      const mins=[withSlippage(a,bps),withSlippage(b,bps)];show([a,b],mins);terms.note='The router enforces minimum accepted token amounts. Estimated LP shares may vary.';
      set('Add liquidity',pool.manager,classicRouter,'addLiquidity',[pool.tokens[0].address,pool.tokens[1].address,pool.stable,desired[0],desired[1],...mins,owner,BigInt(deadline)]);
    }else if(pool.kind==='curve'){
      const mint=assertAmount(await read<bigint>(client,pool.address,curveAbi,'calc_token_amount',[desired,true]));const min=withSlippage(mint,bps);show([mint],[min],['3CRV LP shares']);terms.note='Curve estimates minted shares before fees. Execution enforces the minimum LP shares; an unfavorable quote can revert.';
      set('Deposit into Curve 3pool',pool.address,curveAbi,'add_liquidity',[desired,min]);
    }else{
      const [a,b]=sdkTokens(pool),range=selected?{lower:selected.lower,upper:selected.upper}:clTicks(a,b,pool.spacing!,input.range,input.lower,input.upper);
      const quote=clQuote(pool.sqrt!,range.lower,range.upper,desired[0],desired[1]),mins=quote.amounts.map(v=>withSlippage(v,bps));show(quote.amounts,mins);terms.range=clDisplayedRange(a,b,range.lower,range.upper);
      if(selected){set('Increase position '+selected.id,pool.manager,nft,'increaseLiquidity',[{tokenId:selected.id,amount0Desired:desired[0],amount1Desired:desired[1],amount0Min:mins[0],amount1Min:mins[1],deadline:BigInt(deadline)}])}
      else{const commonArgs={token0:pool.tokens[0].address,token1:pool.tokens[1].address,tickLower:range.lower,tickUpper:range.upper,amount0Desired:desired[0],amount1Desired:desired[1],amount0Min:mins[0],amount1Min:mins[1],recipient:owner,deadline:BigInt(deadline)};const slip=pool.deployment?.kind==='slipstream';set('Create concentrated position',pool.manager,slip?slipPositions:v3Positions,'mint',[slip?{...commonArgs,tickSpacing:pool.spacing,sqrtPriceX96:0n}:{...commonArgs,fee:pool.feePips}])}
    }
    desired.forEach((amount,i)=>approve(pool.tokens[i].address,pool.manager,amount,pool.tokens[i].symbol));
  }else if(action==='remove'){
    if(pool.lpToken){const lp=amountPercent(position.lp,input.percent);
      terms.remaining={before:position.lp,after:position.lp-lp,decimals:position.lpDecimals,unit:'LP shares'};
      let amounts:readonly bigint[];
      if(pool.kind==='classic'){amounts=await read<readonly [bigint,bigint]>(client,pool.manager,classicRouter,'quoteRemoveLiquidity',[pool.tokens[0].address,pool.tokens[1].address,pool.stable,pool.deployment!.factory,lp]);const mins=amounts.map(a=>withSlippage(a,bps));show(amounts,mins);set('Remove liquidity',pool.manager,classicRouter,'removeLiquidity',[pool.tokens[0].address,pool.tokens[1].address,pool.stable,lp,...mins,owner,BigInt(deadline)]);approve(pool.lpToken,pool.manager,lp,'LP')}
      else{if(pool.liquidity<=0n)throw Error('Curve LP supply is zero.');amounts=pool.reserves.map(a=>a*lp/pool.liquidity);const mins=amounts.map(a=>withSlippage(a,bps));show(amounts,mins);set('Remove Curve liquidity',pool.address,curveAbi,'remove_liquidity',[lp,mins]);/* 3pool burns shares directly; no approval required */}
    }else{if(!selected||selected.staked)throw Error('Unstake and select an owned position first.');
      const liquidity=amountPercent(selected.liquidity,input.percent);
      terms.remaining={before:selected.liquidity,after:selected.liquidity-liquidity,decimals:0,unit:'liquidity units'};
      const amounts=clAmounts(pool.sqrt!,selected.lower,selected.upper,liquidity),mins=amounts.map(a=>withSlippage(a,bps));show(amounts,mins);
      const remove=enc(nft,'decreaseLiquidity',[{tokenId:selected.id,liquidity,amount0Min:mins[0],amount1Min:mins[1],deadline:BigInt(deadline)}]);const collect=enc(nft,'collect',[{tokenId:selected.id,recipient:owner,amount0Max:MAX128,amount1Max:MAX128}]);set('Remove and collect position liquidity',pool.manager,nft,'multicall',[[remove,collect]]);
    }
    if(!terms.expected.some(x=>x>0n))throw Error('Withdrawal amount is too small.');
  }else if(action==='collect'){
    if(pool.kind==='classic'){set('Collect pool fees',pool.address,common,'claimFees',[]);show(position.claimable??[0n,0n],[]);terms.note='Pool fees accrue to wallet-held LP tokens; staking may redirect fee entitlement. The exact amount is determined on execution.'}
    else if(pool.kind==='cl'&&selected&&!selected.staked){set('Collect position fees',pool.manager,nft,'collect',[{tokenId:selected.id,recipient:owner,amount0Max:MAX128,amount1Max:MAX128}]);show(selected.owed,[]);terms.note='The displayed tokens owed are previously accrued amounts, not all pending fees.'}
    else throw Error('Fees are embedded in Curve LP shares or require unstaking the selected position.');
  }else{
    const s=pool.stake;if(!s)throw Error('No verified reward contract for this pool.');
    if(action==='stake'&&!s.active)throw Error('This reward program is inactive. Existing positions may be withdrawn.');
    if(pool.lpToken){
      if(action==='claim'){if(s.kind==='curve'){set('Claim CRV rewards',curveMinter,minterAbi,'mint',[s.address]);terms.note='Claim available CRV from the verified 3pool gauge; the amount is determined on-chain.'}else{set('Claim pool rewards',s.address,classicGauge,'getReward',[owner]);show([position.reward??0n],[],[s.rewardSymbol])}}
      else{const balance=action==='stake'?position.lp:position.staked,amount=assertAmount(parseLiquidityAmount(input.lpAmount??'',position.lpDecimals));if(amount>balance)throw Error('Insufficient LP balance.');set(action==='stake'?'Stake LP shares':'Unstake LP shares',s.address,s.kind==='curve'?curveGauge:classicGauge,action==='stake'?'deposit':'withdraw',[amount]);show([amount],[],['LP shares']);if(action==='stake')approve(pool.lpToken,s.address,amount,'LP');}
    }else{
      if(!selected)throw Error('Choose a position.');
      if(action==='stake'){
        if(selected.staked||selected.liquidity===0n)throw Error('Select an unstaked position with liquidity.');
        if(s.kind==='chef')set('Stake NFT in PancakeSwap farm',pool.manager,nft,'safeTransferFrom',[owner,s.address,selected.id]);
        else{set('Stake concentrated position',s.address,slipGauge,'deposit',[selected.id]);terms.nftApproval={manager:pool.manager,spender:s.address,id:selected.id};}
      }else{
        if(!selected.staked)throw Error('Position is not staked by this wallet.');
        if(action==='unstake')set('Unstake NFT position',s.address,s.kind==='chef'?chefAbi:slipGauge,'withdraw',s.kind==='chef'?[selected.id,owner]:[selected.id]);
        else{set('Claim position rewards',s.address,s.kind==='chef'?chefAbi:slipGauge,s.kind==='chef'?'harvest':'getReward',s.kind==='chef'?[selected.id,owner]:[selected.id]);show([selected.reward??0n],[],[s.rewardSymbol]);}
      }
      terms.note='The NFT remains owned by your wallet when unstaked. Staking transfers the position to the verified protocol reward contract.';
    }
  }
  if(terms.tx.data==='0x')throw Error('Unsupported pool operation.');
  return terms;
}
export async function executePoolReview(ctx:ExecutionContext,review:PoolReview){
  if(ctx.chainId!==review.identity.chainId||!same(ctx.owner,review.owner)||Date.now()-review.createdAt>180_000||Math.floor(Date.now()/1000)>=review.deadline-30)throw Error('Review expired or wallet/network changed. Review again.');
  await assertExecutionContext(ctx);
  const check=async()=>{
    const fresh=await preparePoolReview(ctx.client,review.identity,ctx.owner,review.input);
    if(fresh.guard!==review.guard||!same(fresh.tx.to,review.tx.to)||fresh.title!==review.title)throw Error('Verified pool or action changed. Review again.');
    if(fresh.allowances.length!==review.allowances.length||fresh.allowances.some((item,i)=>!same(item.token,review.allowances[i].token)||!same(item.spender,review.allowances[i].spender)||item.amount!==review.allowances[i].amount))throw Error('Reviewed approvals changed.');
    if(fresh.expected.length!==review.expected.length||review.minimum.some((min,i)=>integer(fresh.expected[i])<min))throw Error('Current quote is below the reviewed minimum. Review again.');
    if(review.nftApproval&&(!fresh.nftApproval||fresh.nftApproval.id!==review.nftApproval.id||!same(fresh.nftApproval.spender,review.nftApproval.spender)||!same(fresh.nftApproval.manager,review.nftApproval.manager)))throw Error('Staking target changed.');
    if(Math.floor(Date.now()/1000)>=review.deadline-30)throw Error('Reviewed deadline expired.');
  };
  await check();
  for(const approval of review.allowances)await ensureExactAllowance(ctx,approval.token,approval.spender,approval.amount,approval.symbol);
  if(review.nftApproval){const a=review.nftApproval,holder=await read<Address>(ctx.client,a.manager,nft,'ownerOf',[a.id]);if(!same(holder,ctx.owner))throw Error('NFT ownership changed.');if(!same(await read<Address>(ctx.client,a.manager,nft,'getApproved',[a.id]),a.spender))await sendConfirmed(ctx,{to:a.manager,data:enc(nft,'approve',[a.spender,a.id])},'Approve only position #'+a.id);}
  await check();
  return sendConfirmed(ctx,review.tx,review.title);
}
export function poolProtocolName(pool:VerifiedPool){return poolProtocols[pool.protocol].name}

/** Discover wallet-owned NFTs beyond the featured registry. The factory, not an indexer, resolves each position. */
export async function discoverOwnedPools(client:ProtocolClient,chainId:PoolChain,owner:Address):Promise<{identities:PoolIdentity[];partial:boolean}>{
  if(await client.getChainId()!==chainId)throw Error('RPC network mismatch.');
  const entries=poolDeployments.filter(d=>d.chainId===chainId&&d.kind!=='classic');let partial=false;
  const identities:PoolIdentity[]=[];
  for(const entry of entries){try{
    const count=await read<bigint>(client,entry.manager,nft,'balanceOf',[owner]);if(count>30n)partial=true;
    const ids=await Promise.all(Array.from({length:Number(count>30n?30n:count)},(_,i)=>read<bigint>(client,entry.manager,nft,'tokenOfOwnerByIndex',[owner,BigInt(i)])));
    const positions=await Promise.allSettled(ids.map(async id=>{const p=await read<readonly [bigint,Address,Address,Address,number,number,number,bigint,bigint,bigint,bigint,bigint]>(client,entry.manager,entry.kind==='slipstream'?slipPositions:v3Positions,'positions',[id]);const pool=await read<Address>(client,entry.factory,entry.kind==='slipstream'?slipFactory:v3Factory,'getPool',[p[2],p[3],p[4]]);if(pool===zeroAddress)throw Error('Unknown NFT pool.');return {chainId,address:addr(pool)}}));
    for(const result of positions)if(result.status==='fulfilled')identities.push(result.value);else partial=true;
  }catch{partial=true}}
  return {identities:[...new Map(identities.map(p=>[poolKey(p),p])).values()],partial};
}
