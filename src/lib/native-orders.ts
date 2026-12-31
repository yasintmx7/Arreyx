import { concatHex, encodeFunctionData, erc20Abi, getAddress, encodeAbiParameters, hashTypedData, isAddress, keccak256, maxUint256, parseAbi, recoverTypedDataAddress, stringToHex, toHex, zeroAddress, type Address, type Hex } from 'viem';
import { mainnet, base, arbitrum } from 'viem/chains';
import { assertExecutionContext, ensureExactAllowance, sendConfirmed, type ExecutionContext, type ProtocolClient } from './protocol-transaction';
import { parseTokenAmount } from './token-amount';

export const orderNetworks={
  1:{chain:mainnet,name:'Ethereum',api:'https://api.cow.fi/mainnet/api/v1',explorer:'https://etherscan.io/tx/',tokens:['0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2','0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48']},
  8453:{chain:base,name:'Base',api:'https://api.cow.fi/base/api/v1',explorer:'https://basescan.org/tx/',tokens:['0x4200000000000000000000000000000000000006','0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913']},
  42161:{chain:arbitrum,name:'Arbitrum',api:'https://api.cow.fi/arbitrum_one/api/v1',explorer:'https://arbiscan.io/tx/',tokens:['0x82aF49447D8a07e3bd95BD0d56f35241523fBab1','0xaf88d065e77c8cC2239327C5EDb3A432268e5831']},
} as const;
export type OrderChain=keyof typeof orderNetworks;
export const settlement=getAddress('0x9008D19f58AAbD9eD0D60971565AA8510560ab41');
export const relayer=getAddress('0xC92E8bdf79f0507f65a392b0ab4667716BFE0110');
const settlementAbi=parseAbi(['function vaultRelayer() view returns (address)','function domainSeparator() view returns (bytes32)','function invalidateOrder(bytes orderUid)']);
export const orderTypes={Order:[
  {name:'sellToken',type:'address'},{name:'buyToken',type:'address'},{name:'receiver',type:'address'},
  {name:'sellAmount',type:'uint256'},{name:'buyAmount',type:'uint256'},{name:'validTo',type:'uint32'},
  {name:'appData',type:'bytes32'},{name:'feeAmount',type:'uint256'},{name:'kind',type:'string'},
  {name:'partiallyFillable',type:'bool'},{name:'sellTokenBalance',type:'string'},{name:'buyTokenBalance',type:'string'}
]} as const;
const domainFields=[{name:'name',type:'string'},{name:'version',type:'string'},{name:'chainId',type:'uint256'},{name:'verifyingContract',type:'address'}] as const;
export const orderDomain=(chainId:OrderChain)=>({name:'Gnosis Protocol',version:'v2',chainId,verifyingContract:settlement});
export const appData=JSON.stringify({version:'1.3.0',appCode:'ArreyX',metadata:{orderClass:{orderClass:'limit'}}});
export type OrderToken={address:Address;symbol:string;decimals:number;balance:bigint|null};
export type OrderReview={chainId:OrderChain;owner:Address;sell:OrderToken;buy:OrderToken;sellAmount:bigint;buyAmount:bigint;validTo:number;partiallyFillable:boolean};
export function orderMessage(review:OrderReview){return {sellToken:review.sell.address,buyToken:review.buy.address,receiver:review.owner,sellAmount:review.sellAmount,buyAmount:review.buyAmount,validTo:review.validTo,appData:keccak256(stringToHex(appData)),feeAmount:0n,kind:'sell',partiallyFillable:review.partiallyFillable,sellTokenBalance:'erc20',buyTokenBalance:'erc20'} as const}
export function orderTypedData(review:OrderReview){return {domain:orderDomain(review.chainId),types:orderTypes,primaryType:'Order' as const,message:orderMessage(review)}}
export function orderUid(review:OrderReview):Hex{return concatHex([hashTypedData(orderTypedData(review)),review.owner,toHex(review.validTo,{size:4})]).toLowerCase() as Hex}
export function ownsOrder(uid:string,owner:Address){return /^0x[0-9a-f]{112}$/i.test(uid)&&uid.slice(66,106).toLowerCase()===owner.slice(2).toLowerCase()}
export async function readOrderToken(client:ProtocolClient,address:string,owner?:Address):Promise<OrderToken>{
  if(!isAddress(address)||address.toLowerCase()===zeroAddress)throw Error('Choose a valid ERC-20 token (wrapped native tokens only).');
  const token=getAddress(address);
  const [symbol,decimals,balance]=await Promise.all([client.readContract({address:token,abi:erc20Abi,functionName:'symbol'}),client.readContract({address:token,abi:erc20Abi,functionName:'decimals'}),owner?client.readContract({address:token,abi:erc20Abi,functionName:'balanceOf',args:[owner]}):null]);
  return {address:token,symbol,decimals,balance};
}
export async function buildOrder(client:ProtocolClient,chainId:OrderChain,owner:Address,sellAddress:string,buyAddress:string,sellText:string,buyText:string,seconds:number,partial:boolean):Promise<OrderReview>{
  if(await client.getChainId()!==chainId)throw Error('RPC network mismatch.');
  if(sellAddress.toLowerCase()===buyAddress.toLowerCase())throw Error('Choose different tokens.');
  if(![3600,86400,604800,2592000].includes(seconds))throw Error('Choose a supported expiry.');
  const [sell,buy]=await Promise.all([readOrderToken(client,sellAddress,owner),readOrderToken(client,buyAddress)]);
  const sellAmount=parseTokenAmount(sellText,sell.decimals),buyAmount=parseTokenAmount(buyText,buy.decimals);
  if(sellAmount>maxUint256||buyAmount>maxUint256)throw Error('Amount is too large.');
  if(sell.balance===null||sellAmount>sell.balance)throw Error('Insufficient sell token balance.');
  return {chainId,owner,sell,buy,sellAmount,buyAmount,validTo:Math.floor(Date.now()/1000)+seconds,partiallyFillable:partial};
}
export async function verifyOrderContracts(ctx:ExecutionContext,chainId:OrderChain){
  if(ctx.chainId!==chainId)throw Error('Order chain mismatch.');
  await assertExecutionContext(ctx);
  const [code,relayerCode,actualRelayer,domain]=await Promise.all([ctx.client.getBytecode({address:settlement}),ctx.client.getBytecode({address:relayer}),ctx.client.readContract({address:settlement,abi:settlementAbi,functionName:'vaultRelayer'}),ctx.client.readContract({address:settlement,abi:settlementAbi,functionName:'domainSeparator'})]);
  if(!code||code==='0x'||!relayerCode||relayerCode==='0x'||getAddress(actualRelayer)!==relayer||domain.toLowerCase()!==keccak256(encodeAbiParameters([{type:'bytes32'},{type:'bytes32'},{type:'bytes32'},{type:'uint256'},{type:'address'}],[keccak256(stringToHex('EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)')),keccak256(stringToHex('Gnosis Protocol')),keccak256(stringToHex('v2')),BigInt(chainId),settlement])).toLowerCase())throw Error('CoW settlement deployment could not be verified.');
}
type ApiOrder={uid:string;owner:string;sellToken:string;buyToken:string;sellAmount:string;buyAmount:string;validTo:number;kind:string;status:string;executedSellAmount?:string;executedBuyAmount?:string;class?:string;creationDate?:string};
export type TrackedOrder=ApiOrder & {local?:boolean};
type JournalItem={uid:Hex;chainId:OrderChain;owner:Address;sellToken:Address;buyToken:Address;sellAmount:string;buyAmount:string;validTo:number};
const journalKey='arreyx-native-orders-v1';
export function readJournal():JournalItem[]{try{const raw:unknown=JSON.parse(localStorage.getItem(journalKey)||'[]');return Array.isArray(raw)?raw.filter((x):x is JournalItem=>!!x&&typeof x.uid==='string'&&typeof x.owner==='string'&&isAddress(x.owner)&&ownsOrder(x.uid,x.owner)&&Object.hasOwn(orderNetworks,x.chainId)&&typeof x.validTo==='number'):[]}catch{return []}}
function addJournal(item:JournalItem){const existing=readJournal();if(existing.some(x=>x.uid===item.uid))throw Error('This order was already attempted. Check your order history before creating another.');localStorage.setItem(journalKey,JSON.stringify([item,...existing]));}
async function api(chainId:OrderChain,path:string,init?:RequestInit):Promise<unknown>{
  const response=await fetch(orderNetworks[chainId].api+path,{...init,signal:AbortSignal.timeout(15000),redirect:'error',headers:{Accept:'application/json',...(init?.body?{'Content-Type':'application/json'}:{})}});
  if(!response.ok){let detail='';try{const body=await response.json();if(typeof body.description==='string')detail=body.description.slice(0,180);else if(typeof body.errorType==='string')detail=body.errorType.slice(0,80);}catch{}throw Error(`CoW API returned ${response.status}${detail?': '+detail:''}.`);}
  return response.json();
}
function validOrder(raw:unknown,owner:Address):raw is ApiOrder{if(!raw||typeof raw!=='object')return false;const x=raw as ApiOrder;return typeof x.uid==='string'&&ownsOrder(x.uid,owner)&&typeof x.owner==='string'&&x.owner.toLowerCase()===owner.toLowerCase()&&isAddress(x.sellToken)&&isAddress(x.buyToken)&&/^\d+$/.test(x.sellAmount)&&/^\d+$/.test(x.buyAmount)&&Number.isInteger(x.validTo)&&typeof x.status==='string'&&typeof x.kind==='string';}
export async function fetchOrder(chainId:OrderChain,uid:Hex,owner:Address){if(!ownsOrder(uid,owner))throw Error('Order owner mismatch.');const result=await api(chainId,'/orders/'+uid);if(!validOrder(result,owner)||result.uid.toLowerCase()!==uid.toLowerCase())throw Error('Invalid orderbook response.');return result;}
export async function listOrders(chainId:OrderChain,owner:Address,offset=0):Promise<TrackedOrder[]>{
  const result=await api(chainId,`/account/${owner}/orders?offset=${offset}&limit=50`);
  if(!Array.isArray(result))throw Error('Invalid orderbook response.');
  const orders=result.filter(x=>validOrder(x,owner));
  if(offset)return orders;
  const missed=readJournal().filter(x=>x.chainId===chainId&&x.owner.toLowerCase()===owner.toLowerCase()&&!orders.some(o=>o.uid.toLowerCase()===x.uid.toLowerCase()));
  const resolved=await Promise.all(missed.slice(0,50).map(async x=>{try{return await fetchOrder(chainId,x.uid,owner)}catch{return {...x,status:'submission unverified',kind:'sell',local:true} as TrackedOrder}}));
  return [...resolved,...orders];
}
export async function postOrder(ctx:ExecutionContext,review:OrderReview):Promise<{uid:Hex;confirmed:boolean}>{
  if(ctx.owner!==review.owner)throw Error('Reviewed wallet changed.');
  if(review.validTo-Math.floor(Date.now()/1000)<60)throw Error('Order expiry is too close. Review again.');
  await verifyOrderContracts(ctx,review.chainId);
  const code=await ctx.client.getBytecode({address:ctx.owner});if(code&&code!=='0x')throw Error('Native orders support standard EOA wallets only. Use the official CoW interface for smart accounts.');
  const uid=orderUid(review);
  if(readJournal().some(x=>x.uid===uid))throw Error('This order was already attempted. Refresh history.');
  await ensureExactAllowance(ctx,review.sell.address,relayer,review.sellAmount,review.sell.symbol);
  await assertExecutionContext(ctx);
  const [balance,allowance]=await Promise.all([ctx.client.readContract({address:review.sell.address,abi:erc20Abi,functionName:'balanceOf',args:[ctx.owner]}),ctx.client.readContract({address:review.sell.address,abi:erc20Abi,functionName:'allowance',args:[ctx.owner,relayer]})]);
  if(balance<review.sellAmount||allowance<review.sellAmount)throw Error('Sell balance or allowance changed before signing.');
  if(review.validTo-Math.floor(Date.now()/1000)<60)throw Error('Order expiry is too close. Review again.');
  ctx.progress('Review and sign the limit order in your wallet…');
  const data=orderTypedData(review);
  const serialize=(value:unknown)=>JSON.stringify(value,(_key,v)=>typeof v==='bigint'?v.toString():v);
  const signature=await ctx.provider.request<Hex>({method:'eth_signTypedData_v4',params:[ctx.owner,serialize({...data,types:{EIP712Domain:domainFields,...orderTypes}})]});
  if(typeof signature!=='string'||!/^0x[0-9a-f]{130}$/i.test(signature)||getAddress(await recoverTypedDataAddress({...data,signature}))!==ctx.owner)throw Error('Wallet signature did not match the reviewed owner.');
  await assertExecutionContext(ctx);
  const item={uid,chainId:review.chainId,owner:ctx.owner,sellToken:review.sell.address,buyToken:review.buy.address,sellAmount:review.sellAmount.toString(),buyAmount:review.buyAmount.toString(),validTo:review.validTo};
  addJournal(item); // Persist the deterministic UID BEFORE sending a signed order. No duplicate POST.
  ctx.progress('Publishing signed order to CoW Protocol…');
  try{
    const result=await api(review.chainId,'/orders',{method:'POST',body:serialize({...data.message,appData,appDataHash:data.message.appData,from:ctx.owner,signature,signingScheme:'eip712',fullBalanceCheck:true})});
    if(typeof result==='string'&&result.toLowerCase()===uid.toLowerCase())return {uid,confirmed:true};
  }catch{/* A timeout or duplicate response may still have accepted the order. Reconcile, never resubmit. */}
  try{await fetchOrder(review.chainId,uid,ctx.owner);return {uid,confirmed:true}}catch{return {uid,confirmed:false}}
}
export async function cancelOrder(ctx:ExecutionContext,chainId:OrderChain,uid:Hex){
  await verifyOrderContracts(ctx,chainId);
  const order=await fetchOrder(chainId,uid,ctx.owner);
  if(!['open','presignaturePending'].includes(order.status))throw Error('This order is no longer open.');
  return sendConfirmed(ctx,{to:settlement,data:encodeFunctionData({abi:settlementAbi,functionName:'invalidateOrder',args:[uid]})},'Cancel CoW order');
}
