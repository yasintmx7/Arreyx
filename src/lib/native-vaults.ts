import { encodeFunctionData, erc20Abi, getAddress, maxUint256, parseAbi, type Address } from 'viem';
import { parseTokenAmount } from './token-amount';
import { firstVault } from './verified-vaults';
import { assertExecutionContext, ensureExactAllowance, sendConfirmed, type ExecutionContext, type ProtocolClient } from './protocol-transaction';

export type VaultDefinition={chainId:1|8453;address:Address;asset:Address;name:string;symbol:string;assetSymbol:string;protocol:string;rateMethod:'ssr'|'vsr'|'morpho';source:string};
export const nativeVaults:readonly VaultDefinition[]=[
  {...firstVault,assetSymbol:'USDS',rateMethod:'ssr'},
  {chainId:1,address:'0x28B3a8fb53B741A8Fd78c0fb9A6B2393d896a43d',asset:'0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',name:'Spark USDC',symbol:'spUSDC',assetSymbol:'USDC',protocol:'Spark',rateMethod:'vsr',source:'https://docs.spark.finance/integrators/spark-vaults-v2'},
  {chainId:1,address:'0xe2e7a17dFf93280dec073C995595155283e3C372',asset:'0xdAC17F958D2ee523a2206206994597C13D831ec7',name:'Spark USDT',symbol:'spUSDT',assetSymbol:'USDT',protocol:'Spark',rateMethod:'vsr',source:'https://docs.spark.finance/integrators/spark-vaults-v2'},
  // Verified against the official Morpho Read API and vault page, including the underlying token.
  {chainId:1,address:'0xBEEF01735c132Ada46AA9aA4c54623cAA92A64CB',asset:'0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',name:'Steakhouse USDC',symbol:'steakUSDC',assetSymbol:'USDC',protocol:'Morpho',rateMethod:'morpho',source:'https://app.morpho.org/ethereum/vault/0xBEEF01735c132Ada46AA9aA4c54623cAA92A64CB/steakhouse-usdc'},
  {chainId:8453,address:'0xBEEFE94c8aD530842bfE7d8B397938fFc1cb83b2',asset:'0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',name:'Steakhouse Prime USDC',symbol:'steakUSDC',assetSymbol:'USDC',protocol:'Morpho',rateMethod:'morpho',source:'https://app.morpho.org/base/vault/0xBEEFE94c8aD530842bfE7d8B397938fFc1cb83b2/steakhouse-prime-usdc'},
];
export const vaultAbi=parseAbi(['function asset() view returns (address)','function totalAssets() view returns (uint256)','function totalSupply() view returns (uint256)','function decimals() view returns (uint8)','function balanceOf(address) view returns (uint256)','function convertToAssets(uint256) view returns (uint256)','function maxDeposit(address) view returns (uint256)','function maxWithdraw(address) view returns (uint256)','function maxRedeem(address) view returns (uint256)','function previewDeposit(uint256) view returns (uint256)','function previewWithdraw(uint256) view returns (uint256)','function previewRedeem(uint256) view returns (uint256)','function deposit(uint256,address) returns (uint256)','function withdraw(uint256,address,address) returns (uint256)','function redeem(uint256,address,address) returns (uint256)','function ssr() view returns (uint256)','function vsr() view returns (uint256)']);
export type VaultSnapshot={assetDecimals:number;shareDecimals:number;totalAssets:bigint;oneShare:bigint;apy:number|null;wallet: {assetBalance:bigint;shares:bigint;position:bigint;maxDeposit:bigint;maxWithdraw:bigint;maxRedeem:bigint;allowance:bigint}|null};
export type VaultAction='deposit'|'withdraw'|'redeem';
export type VaultReview={sharesBefore?:bigint;sharesAfter?:bigint;action:VaultAction;amount:bigint;output:bigint;owner:Address;chainId:VaultDefinition['chainId'];vault:Address;assetDecimals:number;shareDecimals:number};
export function nativeVault(address: string, chainId?:number):VaultDefinition {const vault=nativeVaults.find(v=>v.address.toLowerCase()===address.toLowerCase()&&(chainId===undefined||v.chainId===chainId));if(!vault)throw Error('This contract is not in the verified direct vault registry.');return vault}
export function annualizedRate(rate:bigint):number|null {
  // Rate is a per-second RAY multiplier (1e27). Avoid cancellation close to 1.
  const delta=Number(rate-10n**27n)/1e27;
  const result=Math.expm1(31_536_000*Math.log1p(delta))*100;
  return rate>0n&&Number.isFinite(result)&&result>=-100&&result<=100_000?result:null;
}
export async function readVault(client:ProtocolClient, definition:VaultDefinition, owner?:Address):Promise<VaultSnapshot>{
  const vault=nativeVault(definition.address,definition.chainId);
  if(await client.getChainId()!==vault.chainId)throw Error('Wrong RPC network for vault.');
  const read=async <T extends 'asset'|'totalAssets'|'decimals'|'ssr'|'vsr'>(functionName:T)=>client.readContract({address:vault.address,abi:vaultAbi,functionName});
  const [asset,assetDecimals,shareDecimals,totalAssets,rate]=await Promise.all([
    read('asset'),client.readContract({address:vault.asset,abi:erc20Abi,functionName:'decimals'}),read('decimals'),read('totalAssets'),vault.rateMethod==='morpho'?Promise.resolve(null):read(vault.rateMethod).catch(()=>null)
  ]);
  if(typeof asset!=='string'||getAddress(asset)!==getAddress(vault.asset))throw Error('Vault underlying asset does not match the verified registry.');
  if(typeof shareDecimals!=='number'||!Number.isInteger(assetDecimals)||!Number.isInteger(shareDecimals)||typeof totalAssets!=='bigint')throw Error('Vault metadata is invalid.');
  const oneShare=await client.readContract({address:vault.address,abi:vaultAbi,functionName:'convertToAssets',args:[10n**BigInt(shareDecimals)]});
  let wallet:VaultSnapshot['wallet']=null;
  if(owner){
    const [assetBalance,shares,maxDeposit,maxWithdraw,maxRedeem,allowance]=await Promise.all([
      client.readContract({address:vault.asset,abi:erc20Abi,functionName:'balanceOf',args:[owner]}),
      client.readContract({address:vault.address,abi:vaultAbi,functionName:'balanceOf',args:[owner]}),
      client.readContract({address:vault.address,abi:vaultAbi,functionName:'maxDeposit',args:[owner]}),
      client.readContract({address:vault.address,abi:vaultAbi,functionName:'maxWithdraw',args:[owner]}),
      client.readContract({address:vault.address,abi:vaultAbi,functionName:'maxRedeem',args:[owner]}),
      client.readContract({address:vault.asset,abi:erc20Abi,functionName:'allowance',args:[owner,vault.address]}),
    ]);
    const position=await client.readContract({address:vault.address,abi:vaultAbi,functionName:'convertToAssets',args:[shares]});
    wallet={assetBalance,shares,position,maxDeposit,maxWithdraw,maxRedeem,allowance};
  }
  return {assetDecimals,shareDecimals,totalAssets,oneShare,apy:typeof rate==='bigint'?annualizedRate(rate):null,wallet};
}
export function vaultLimit(snapshot:VaultSnapshot, action:VaultAction):bigint {
  if(!snapshot.wallet)return 0n;
  const w=snapshot.wallet;
  return action==='deposit'?(w.assetBalance<w.maxDeposit?w.assetBalance:w.maxDeposit):action==='withdraw'?(w.maxWithdraw<w.position?w.maxWithdraw:w.position):(w.shares<w.maxRedeem?w.shares:w.maxRedeem);
}
export async function reviewVault(client:ProtocolClient, definition:VaultDefinition, owner:Address, action:VaultAction, amountText:string):Promise<VaultReview>{
  const vault=nativeVault(definition.address,definition.chainId),snapshot=await readVault(client,vault,owner);
  const amount=parseTokenAmount(amountText,action==='redeem'?snapshot.shareDecimals:snapshot.assetDecimals);
  if(amount>vaultLimit(snapshot,action)||amount>maxUint256)throw Error(action==='deposit'?'Amount exceeds your balance or vault deposit capacity.':'Amount exceeds the presently withdrawable balance or idle liquidity.');
  const output=await client.readContract({address:vault.address,abi:vaultAbi,functionName:action==='deposit'?'previewDeposit':action==='withdraw'?'previewWithdraw':'previewRedeem',args:[amount]});
  if(output<=0n)throw Error('Vault preview returned zero. Choose another amount.');
  if(action==='withdraw'&&output>snapshot.wallet!.shares)throw Error('Insufficient shares for this withdrawal.');
  const sharesBefore = snapshot.wallet!.shares;
  const sharesAfter = action === 'deposit' ? sharesBefore + output : sharesBefore - (action === 'withdraw' ? output : amount);
  return {action,amount,output,sharesBefore,sharesAfter,owner,chainId:vault.chainId,vault:vault.address,assetDecimals:snapshot.assetDecimals,shareDecimals:snapshot.shareDecimals};
}
export async function executeVault(ctx:ExecutionContext, review:VaultReview) {
  const vault=nativeVault(review.vault,review.chainId);
  if(ctx.owner!==review.owner||ctx.chainId!==vault.chainId||ctx.chainId!==review.chainId)throw Error('Reviewed wallet or network changed.');
  await assertExecutionContext(ctx);
  const check=async()=>{const snapshot=await readVault(ctx.client,vault,ctx.owner);if(snapshot.assetDecimals!==review.assetDecimals||snapshot.shareDecimals!==review.shareDecimals||review.amount>vaultLimit(snapshot,review.action))throw Error('Vault capacity or wallet balance changed. Review again.');const output=await ctx.client.readContract({address:vault.address,abi:vaultAbi,functionName:review.action==='deposit'?'previewDeposit':review.action==='withdraw'?'previewWithdraw':'previewRedeem',args:[review.amount]});if(output<=0n)throw Error('Vault preview is unavailable.');if(review.action==='withdraw'&&output>snapshot.wallet!.shares)throw Error('Insufficient shares.');return output;};
  await check();
  if(review.action==='deposit')await ensureExactAllowance(ctx,vault.asset,vault.address,review.amount,vault.assetSymbol);
  const latest=await check();
  // The native ERC-4626 methods do not enforce min-shares/min-assets. Reject a material
  // deterioration observed before signing; the actual receipt is authoritative.
  if(review.action==='withdraw'?latest*10000n>review.output*10050n:latest*10000n<review.output*9950n)throw Error('Vault preview moved by more than 0.5%. Review the updated amount.');
  const data=review.action==='deposit'?encodeFunctionData({abi:vaultAbi,functionName:'deposit',args:[review.amount,ctx.owner]}):review.action==='withdraw'?encodeFunctionData({abi:vaultAbi,functionName:'withdraw',args:[review.amount,ctx.owner,ctx.owner]}):encodeFunctionData({abi:vaultAbi,functionName:'redeem',args:[review.amount,ctx.owner,ctx.owner]});
  return sendConfirmed(ctx,{to:vault.address,data},`${review.action==='deposit'?'Deposit into':'Withdraw from'} ${vault.symbol}`);
}

export function parseMorphoApy(body:unknown, vault:VaultDefinition):number|null {
  const data=(body as {data?:{chain_id?:unknown;vault_address?:unknown;lookback?:unknown;apy?:unknown}} | null)?.data;
  if(!data||data.chain_id!==vault.chainId||typeof data.vault_address!=='string'||data.vault_address.toLowerCase()!==vault.address.toLowerCase()||data.lookback!=='seven_days'||typeof data.apy!=='number'||!Number.isFinite(data.apy)||data.apy < -1||data.apy>1000) return null;
  return data.apy*100;
}
export async function getMorphoApy(vault:VaultDefinition,signal?:AbortSignal):Promise<number|null>{
  const checked=nativeVault(vault.address,vault.chainId);
  if(checked.rateMethod!=='morpho')return null;
  const url=`https://api.morpho.org/v0/vaults-v1/${checked.chainId}:${checked.address}/apy-averages?lookback=seven_days`;
  try{const res=await fetch(url,{signal:signal??AbortSignal.timeout(8000)});if(!res.ok)return null;return parseMorphoApy(await res.json(),checked)}catch{return null}
}
