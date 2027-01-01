import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const req=createRequire(import.meta.url),ts=req('typescript');
req.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(readFileSync(f,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText,f);
const {poolDeployments,curve3pool,mayExecute,protocolFromDex}=req('../src/lib/pool-registry.ts');
const {normalizePools,grossFeeRunRate,nonnegative}=req('../src/lib/pool-market.ts');
const {clQuote,clAmounts,clTicks,sqrtAt,slippageBps,withSlippage}=req('../src/lib/pool-math.ts');
const {verifyPool,preparePoolReview,executePoolReview}=req('../src/lib/pool-execution.ts');
const {getAddress,zeroAddress,decodeFunctionData,erc20Abi}=req('viem');
const {Token}=req('@uniswap/sdk-core'),{Pool,Position}=req('@uniswap/v3-sdk');
const owner=getAddress('0x000000000000000000000000000000000000aaaa'),other=getAddress('0x000000000000000000000000000000000000bbbb'),gauge=getAddress('0x000000000000000000000000000000000000cccc'),reward=getAddress('0x000000000000000000000000000000000000dddd');
const a=getAddress('0x0000000000000000000000000000000000000001'),b=getAddress('0x0000000000000000000000000000000000000002'),poolAddress=getAddress('0x0000000000000000000000000000000000000003'),hash='0x'+'ef'.repeat(32);
const tokenId=9n,liq=1000000000000000000n;
const same=(x,y)=>x.toLowerCase()===y.toLowerCase();
let count=0;
async function test(name,fn){await fn();console.log('PASS',name);count++}
const input=(action,extra={})=>({action,amounts:['1','1','1'],percent:50,lpAmount:'0.1',range:'full',lower:'',upper:'',slippage:'0.5',...extra});
function fixture(d, {wrongFactory=false,wrongPool=false,wrongNetwork=false,staked=false,simulationError=false,inactive=false,curve=false}={}){
 const identity={chainId:curve?1:d.chainId,address:curve?curve3pool.address:poolAddress}; const manager=curve?curve3pool.address:d.manager;
 const tokens=curve?curve3pool.tokens:[a,b],kind=curve?'curve':d.kind,lp=curve?curve3pool.lpToken:identity.address;
 const allowed=new Map(),calls=[],broadcasts=[];
 const readContract=async({address,functionName:fn,args=[]})=>{
  if(fn==='factory'||fn==='defaultFactory')return wrongFactory?other:d.factory;
  if(fn==='getPool')return wrongPool?other:identity.address;
  if(fn==='token0')return a;if(fn==='token1')return b;
  if(fn==='coins')return tokens[Number(args[0])];if(fn==='balances')return liq*100n;
  if(fn==='symbol')return same(address,reward)?'RWD':tokens.indexOf(address)===0?'AAA':tokens.indexOf(address)===1?'BBB':'CCC';
  if(fn==='decimals')return 18;
  if(fn==='balanceOf'){if(same(address,manager)&&kind!=='classic'&&kind!=='curve')return staked?0n:1n;if(same(address,gauge)||curve&&same(address,curve3pool.gauge))return staked?liq:0n;return liq*10n}
  if(fn==='totalSupply')return liq*100n;if(fn==='fee')return curve?4000000n:3000;if(fn==='getFee')return 30n;
  if(fn==='stable')return false;if(fn==='tickSpacing')return 60;if(fn==='slot0')return [sqrtAt(0),0,0,0,0,false];if(fn==='liquidity')return liq;
  if(fn==='getReserves')return [liq*100n,liq*100n,0n];
  if(fn==='gauges')return gauge;if(fn==='poolForGauge'||fn==='stakingToken'||fn==='pool')return identity.address;if(fn==='isAlive')return !inactive;
  if(fn==='nft'||fn==='nonfungiblePositionManager')return manager;if(fn==='rewardToken'||fn==='CAKE')return reward;
  if(fn==='v3PoolAddressPid')return 1n;if(fn==='poolInfo')return [1n,identity.address,a,b,3000,0n,0n];if(fn==='emergency')return inactive;
  if(fn==='lp_token')return lp;if(fn==='is_killed')return inactive;
  if(fn==='quoteAddLiquidity')return [liq,liq,liq];if(fn==='quoteRemoveLiquidity')return [liq,liq];if(fn==='calc_token_amount')return liq*2n;
  if(fn==='claimable0'||fn==='claimable1'||fn==='earned'||fn==='pendingCake')return 1n;
  if(fn==='tokenOfOwnerByIndex'||fn==='stakedByIndex')return tokenId;
  if(fn==='stakedLength')return staked?1n:0n;if(fn==='stakedContains')return staked;
  if(fn==='ownerOf')return staked?(d.protocol==='pancakeswap-v3'?addressChef:d.voter?gauge:other):owner;
  if(fn==='positions')return [0n,zeroAddress,a,b,d.kind==='slipstream'?60:3000,-120,120,liq,0n,0n,1n,2n];
  if(fn==='userPositionInfos')return [0n,0n,0,0,0n,0n,staked?owner:other,1n,0n];
  if(fn==='getApproved')return zeroAddress;
  if(fn==='allowance')return allowed.get(address+':'+args[1])??0n;
  throw Error('Unhandled mock '+fn+' '+address);
 };
 const addressChef=d.chainId===56?getAddress('0x556b9306565093c855aea9ae92a594704c2cd59e'):getAddress('0xc6a2db661d5a5690172d8eb0a7dea2d3008665a3');
 const client={getChainId:async()=>wrongNetwork?999:identity.chainId,getBytecode:async()=> '0x1234',readContract,call:async(tx)=>{calls.push(tx);if(simulationError)throw Error('Simulation reverted');return {data:'0x'}},waitForTransactionReceipt:async()=>({status:'success'})};
 const provider={request:async({method,params})=>{if(method==='eth_accounts')return [owner];if(method==='eth_chainId')return '0x'+identity.chainId.toString(16);if(method==='eth_sendTransaction'){const tx=params[0];broadcasts.push(tx);try{const dec=decodeFunctionData({abi:erc20Abi,data:tx.data});if(dec.functionName==='approve')allowed.set(tx.to+':'+dec.args[0],dec.args[1]);}catch{}return hash;}throw Error(method)}};
 return {client,identity,manager,broadcasts,calls,ctx:{client,provider,owner,chainId:identity.chainId,network:'Fixture',explorer:'https://example.test/',progress(){}}};
}
await test('Reject wrong-chain market rows and invalid amounts; never fabricate APR',()=>{
 const slug='base',id=slug+'_'+poolAddress.toLowerCase(),ta=slug+'_'+a.toLowerCase(),tb=slug+'_'+b.toLowerCase();
 const body={data:[{id,attributes:{address:poolAddress,name:'AAA / BBB 0.3%',reserve_in_usd:'100',volume_usd:{h24:'10'}},relationships:{dex:{data:{id:'uniswap-v3-base'}},base_token:{data:{id:ta}},quote_token:{data:{id:tb}}}}],included:[{id:ta,attributes:{address:a,symbol:'AAA'}},{id:tb,attributes:{address:b,symbol:'BBB'}}]};
 const rows=normalizePools(body,8453);assert.equal(rows.length,1);assert.equal(grossFeeRunRate(rows[0]),10.95);assert.equal(normalizePools(body,1).length,0);
 assert.equal(grossFeeRunRate({...rows[0],tvl:null}),null);for(const x of [null,'NaN',-4,Infinity,'',{},false])assert.equal(nonnegative(x),null);
 assert.equal(mayExecute({...rows[0],protocol:'curve'}),false);assert.equal(protocolFromDex('uniswap-v3-base',8453,poolAddress),'uniswap-v3');
});
await test('Concentrated-liquidity amounts match Uniswap SDK and tick-spacing constraints',()=>{
 const t0=new Token(8453,a,18),t1=new Token(8453,b,18);const p=new Pool(t0,t1,3000,sqrtAt(0).toString(),liq.toString(),0);
 const expected=Position.fromAmounts({pool:p,tickLower:-120,tickUpper:120,amount0:liq.toString(),amount1:liq.toString(),useFullPrecision:false});
 const actual=clQuote(sqrtAt(0),-120,120,liq,liq);
 assert.equal(actual.liquidity.toString(),expected.liquidity.toString());assert.deepEqual(actual.amounts.map(String),[expected.mintAmounts.amount0.toString(),expected.mintAmounts.amount1.toString()]);
 assert.deepEqual(clAmounts(sqrtAt(-180),-120,120,liq).map(x=>x===0n),[false,true]);
 const full=clTicks(t0,t1,2000,'full','','');assert.equal(Math.abs(full.lower%2000),0);assert.equal(full.upper%2000,0);
 assert.equal(withSlippage(1n,50),1n);assert.equal(withSlippage(10000n,50),9950n);assert.equal(slippageBps('0.05'),5);for(const x of ['0','5.01','NaN','1e-2'])assert.throws(()=>slippageBps(x));
});
for(const protocol of [...new Set(poolDeployments.map(d=>d.protocol))]){
 const d=poolDeployments.find(x=>x.protocol===protocol);const f=fixture(d);
 await test(protocol+' registry, deposit and remove; exact approvals',async()=>{
  const p=await verifyPool(f.client,f.identity,owner);assert.equal(p.protocol,protocol);
  const deposit=await preparePoolReview(f.client,f.identity,owner,input('deposit'));assert.equal(deposit.tx.to,f.manager);assert.equal(deposit.allowances.length,2);assert.ok(deposit.minimum.every((x,i)=>x<=deposit.expected[i]));assert.ok(deposit.allowances.every(x=>x.amount===liq));
  const removal=await preparePoolReview(f.client,f.identity,owner,input('remove',d.kind==='classic'?{}:{tokenId}));assert.ok(removal.minimum.some(x=>x>0n));assert.equal(removal.tx.to,f.manager);assert.equal(removal.remaining.after,removal.remaining.before/2n);
  const collect=await preparePoolReview(f.client,f.identity,owner,input('collect',d.kind==='classic'?{}:{tokenId}));assert.ok(collect.tx.data.length>2);
  if(d.kind!=='classic'){const increase=await preparePoolReview(f.client,f.identity,owner,input('increase',{tokenId}));assert.equal(increase.tx.to,f.manager)}
  await executePoolReview(f.ctx,deposit);assert.equal(f.broadcasts.length,3);assert.equal(f.calls.length,3);for(const tx of f.broadcasts.slice(0,2)){const args=decodeFunctionData({abi:erc20Abi,data:tx.data}).args;assert.equal(args[0],f.manager);assert.equal(args[1],liq)}
 });
 if(d.voter||protocol==='pancakeswap-v3')await test(protocol+' stake, withdraw, claim, inactive protection',async()=>{
  const stake=await preparePoolReview(f.client,f.identity,owner,input('stake',d.kind==='classic'?{}:{tokenId}));assert.ok(stake.tx.data.length>2);
  if(d.kind==='slipstream')assert.equal(stake.nftApproval.id,tokenId);
  const st=fixture(d,{staked:true});
  for(const action of ['unstake','claim'])assert.ok((await preparePoolReview(st.client,st.identity,owner,input(action,d.kind==='classic'?{}:{tokenId}))).tx.data.length>2);
  const disabled=fixture(d,{inactive:true});await assert.rejects(preparePoolReview(disabled.client,disabled.identity,owner,input('stake',d.kind==='classic'?{}:{tokenId})),/inactive/);
 });
}
await test('Curve 3pool deposit, withdrawal, stake, unstake, CRV claim',async()=>{
 const d=poolDeployments[0],f=fixture(d,{curve:true}),st=fixture(d,{curve:true,staked:true});
 for(const action of ['deposit','remove','stake','claim'])assert.ok((await preparePoolReview(f.client,f.identity,owner,input(action))).tx.data.length>2);
 const removal=await preparePoolReview(f.client,f.identity,owner,input('remove'));assert.equal(removal.allowances.length,0);assert.equal(removal.remaining.after,removal.remaining.before/2n);
 assert.ok((await preparePoolReview(st.client,st.identity,owner,input('unstake'))).tx.data.length>2);
});
await test('Factory mismatch, network mismatch and simulated revert prevent submission',async()=>{
 const d=poolDeployments[0];
 for(const opts of [{wrongFactory:true},{wrongPool:true},{wrongNetwork:true}]){const f=fixture(d,opts);await assert.rejects(verifyPool(f.client,f.identity,owner));assert.equal(f.broadcasts.length,0)}
 const f=fixture(d,{simulationError:true}),review=await preparePoolReview(f.client,f.identity,owner,input('deposit'));
 await assert.rejects(executePoolReview(f.ctx,review),/Simulation reverted/);assert.equal(f.broadcasts.length,0);
 await assert.rejects(executePoolReview({...f.ctx,owner:other},review),/wallet\/network changed/);
 await assert.rejects(executePoolReview(f.ctx,{...review,createdAt:Date.now()-181000}),/expired/);
});
console.log(count+' pool workspace test groups passed.');
