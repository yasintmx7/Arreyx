import { encodeFunctionData, erc20Abi, getAddress, isAddress, isHex, type Address, type Hex, type PublicClient } from 'viem';
import type { Eip1193Provider } from '../hooks/use-evm-wallet';
import { confirmTransaction, failTransaction, saveTransaction } from './transaction-log';
import { saveToolFlow } from './tool-flow-log';

export type ProtocolClient=Pick<PublicClient,"getChainId"|"readContract"|"call"|"waitForTransactionReceipt"|"getBytecode">;
export type ExecutionContext = { client: ProtocolClient; provider: Eip1193Provider; owner: Address; chainId: number; network: string; explorer: string; flowId?: string; progress: (message: string) => void };
export async function assertExecutionContext(ctx: ExecutionContext) {
  const [accounts,chain,rpc] = await Promise.all([
    ctx.provider.request<string[]>({method:'eth_accounts'}), ctx.provider.request<string>({method:'eth_chainId'}), ctx.client.getChainId(),
  ]);
  if (!Array.isArray(accounts) || !accounts[0] || !isAddress(accounts[0]) || getAddress(accounts[0]) !== ctx.owner) throw Error('Wallet account changed. Review the transaction again.');
  if (Number.parseInt(chain,16) !== ctx.chainId || rpc !== ctx.chainId) throw Error('Wallet or RPC network changed. Switch to the correct network and review again.');
}
export class PendingTransactionError extends Error {
  constructor(public readonly hash: Hex) { super('Transaction submitted; confirmation is not yet available. Check Activity or the explorer before trying again.'); }
}
export async function trackToolFlow<T>(
  ctx: ExecutionContext,
  title: string,
  run: (tracked: ExecutionContext) => Promise<T>,
  orderResult?: (result: T) => { uid: string; confirmed: boolean },
): Promise<T> {
  const id = globalThis.crypto.randomUUID();
  const entry = { id, title, network: ctx.network, createdAt: Date.now() };
  saveToolFlow({ ...entry, status: 'started' });
  try {
    const result = await run({ ...ctx, flowId: id });
    const order = orderResult?.(result);
    saveToolFlow({ ...entry, status: order ? order.confirmed ? 'posted' : 'unverified' : 'confirmed', orderUid: order?.uid });
    return result;
  } catch (error) {
    saveToolFlow({ ...entry, status: error instanceof PendingTransactionError ? 'pending' : 'stopped' });
    throw error;
  }
}

export async function sendConfirmed(ctx: ExecutionContext, request: {to: Address; data: Hex; value?: bigint}, title: string): Promise<Hex> {
  await assertExecutionContext(ctx);
  // Simulate from the exact sender against current chain state before asking for a signature.
  await ctx.client.call({ account:ctx.owner,to:request.to,data:request.data,value:request.value ?? 0n });
  await assertExecutionContext(ctx);
  ctx.progress(`Confirm ${title.toLowerCase()} in your wallet…`);
  const hash=await ctx.provider.request<Hex>({method:'eth_sendTransaction',params:[{from:ctx.owner,to:request.to,data:request.data,value:`0x${(request.value??0n).toString(16)}`}]});
  if(typeof hash!=='string'||!isHex(hash)||hash.length!==66) throw Error('Wallet returned an invalid transaction identifier. Check your wallet activity before retrying.');
  // Storage failures cannot change the outcome of an already-broadcast transaction.
  try { saveTransaction({hash,title,flowId:ctx.flowId,network:ctx.network,explorer:ctx.explorer,createdAt:Date.now(),status:'pending'}); } catch { /* optional local journal */ }
  ctx.progress('Transaction submitted. Waiting for confirmation…');
  let receipt;
  try { receipt=await ctx.client.waitForTransactionReceipt({hash,timeout:120_000}); }
  catch { throw new PendingTransactionError(hash); }
  if(receipt.status!=='success'){try{failTransaction(hash)}catch{} throw Error('Transaction reverted. No successful execution was confirmed.');}
  try{confirmTransaction(hash)}catch{}
  return hash;
}
export async function ensureExactAllowance(ctx: ExecutionContext, token:Address, spender:Address, amount:bigint, symbol:string) {
  if(amount===0n)return;
  await assertExecutionContext(ctx);
  const read=()=>ctx.client.readContract({address:token,abi:erc20Abi,functionName:'allowance',args:[ctx.owner,spender]});
  const balance=await ctx.client.readContract({address:token,abi:erc20Abi,functionName:'balanceOf',args:[ctx.owner]});
  if(balance<amount)throw Error(`Insufficient ${symbol} balance.`);
  const existing=await read();
  if(existing>=amount)return; // Never increase an already sufficient allowance.
  const approve=(value:bigint)=>sendConfirmed(ctx,{to:token,data:encodeFunctionData({abi:erc20Abi,functionName:'approve',args:[spender,value]})},value===0n?`Reset ${symbol} approval`:`Approve exact ${symbol} amount`);
  if(existing>0n){await approve(0n);if(await read()!==0n)throw Error('Allowance reset was not confirmed.');}
  await approve(amount);
  if(await read()<amount)throw Error('Required allowance was not confirmed. No protocol transaction was submitted.');
}
export function executionError(reason:unknown) {
  if(reason instanceof PendingTransactionError)return {message:reason.message,hash:reason.hash};
  const raw=reason instanceof Error?('shortMessage' in reason&&typeof reason.shortMessage==='string'?reason.shortMessage:reason.message):'The operation could not be completed.';
  return {message:raw.split('\n')[0].slice(0,350)};
}
