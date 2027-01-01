import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), fromRepo = createRequire(path.join(repo, 'package.json')), ts = fromRepo('typescript'), viem = fromRepo('viem');
fromRepo.extensions['.ts'] = (loadedModule, file) => loadedModule._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText.replace(/require\("(\.[^"]+)\.js"\)/g, 'require("$1.ts")'), file);
function declaration(file, name) { const source = ts.createSourceFile(file, fs.readFileSync(path.join(repo, file), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX); let result; function walk(node) { if (ts.isFunctionDeclaration(node) && node.name?.text === name)
    result = node.getText(source); if (ts.isVariableDeclaration(node) && node.name.getText(source) === name)
    result = `const ${node.getText(source)};`; ts.forEachChild(node, walk); } walk(source); assert.ok(result); return result; }
function evaluate(code, name, context) { const js = ts.transpileModule(code, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText; return vm.runInNewContext(`${js}\n${name}`, { exports: {}, ...context }); }
const results = [];
async function test(name, fn) { await fn(); results.push({ name, passed: true }); }
async function response(handler, url, method = 'GET', body) { let raw = ''; const res = { statusCode: 200, setHeader() { }, end(value) { raw = value; } }; const req = { url, method, body, headers: { host: 'localhost', 'x-vercel-ip-country': 'XX' }, socket: { remoteAddress: 'test' } }; await handler(req, res); return { status: res.statusCode, body: JSON.parse(raw) }; }
(async () => {
    await test('Homepage lists only eligible unique mainnets and formats only valid provider prices', async () => {
        const source = 'src/components/home/network-overview.tsx';
        const eligible = evaluate(declaration(source, 'eligibleHomeNetworks'), 'eligibleHomeNetworks', { Map, Number });
        const price = evaluate(declaration(source, 'catalogPrice'), 'catalogPrice', { Intl, Number });
        const chain = (id, chainType, mainnet = true) => ({ id, name: 'Chain ' + id, chainType, mainnet, nativeToken: { symbol: 'ETH' } });
        const result = eligible([chain(1,'EVM'),chain(8453,'EVM'),chain(1,'EVM'),chain(9,'EVM',false),chain(8,'UTXO'),chain(-1,'EVM')]);
        assert.deepEqual(Array.from(result, c => c.id), [1,8453]);
        assert.equal(price('1650.20'), '$1,650.20');
        assert.equal(price('0.00123456'), '$0.00123');
        for (const value of [undefined,'','0','-1','NaN','1e3','Infinity','1,000',42]) assert.equal(price(value),null);
    });
    await test('Production API modules load with native Node ESM resolution', async () => {
        const directory = fs.mkdtempSync(path.join(tmpdir(), 'arreyx-api-runtime-'));
        try {
            const packageConfig = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8'));
            assert.equal(packageConfig.type, 'module', 'Vercel emits ESM: the deployed package must declare module type');
            fs.writeFileSync(path.join(directory, 'package.json'), JSON.stringify({ type: packageConfig.type }));
            for (const file of ['src/lib/server-upstream.ts', 'src/lib/relay-types.ts', 'src/lib/relay-server.ts', 'src/lib/relay-validation.ts', 'api/relay/[...path].ts', 'api/earn.ts']) {
                const destination = path.join(directory, file.replace(/\.ts$/, '.js'));
                fs.mkdirSync(path.dirname(destination), { recursive: true });
                const output = ts.transpileModule(fs.readFileSync(path.join(repo, file), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
                fs.writeFileSync(destination, output.replace(/from (['"])(viem|@relay-protocol\/settlement-sdk\/dist\/order\/index.js)\1/g, (_, quote, name) => `from ${quote}${import.meta.resolve(name)}${quote}`));
            }
            for (const file of ['api/earn.js', 'api/relay/[...path].js']) {
                const loaded = await import(pathToFileURL(path.join(directory, file)).href);
                assert.equal(typeof loaded.default, 'function');
            }
        } finally { fs.rmSync(directory, { recursive: true, force: true }); }
    });
    const a = '0x0000000000000000000000000000000000000001', b = '0x0000000000000000000000000000000000000002', hash = '0x' + 'a'.repeat(64);
    await test('Earn deposit eligibility never bypasses an upstream flag or missing LP token', async () => {
        const {firstVault,isVerifiedDeposit}=fromRepo(path.join(repo,'src/lib/verified-vaults.ts'));
        const eligible = evaluate(declaration('src/components/earn-page.tsx','depositAvailable'),'depositAvailable',{firstVault,isVerifiedDeposit,Array});
        const candidate={chainId:firstVault.chainId,address:firstVault.address,isTransactional:true,flagged:false,lpTokens:[{address:firstVault.address}]};
        assert.equal(eligible(candidate),true);
        for(const invalid of [{flagged:true},{isTransactional:false},{lpTokens:[]},{lpTokens:null},{chainId:8453},{address:a}])assert.equal(eligible({...candidate,...invalid}),false);
    });
    await test('Liquidity balance checks compare exact token units without fabricating unavailable balances', async () => {
        const {parseTokenAmount}=fromRepo(path.join(repo,'src/lib/token-amount.ts'));
        const tooLow=evaluate(declaration('src/components/liquidity-page.tsx','amountExceedsBalance'),'amountExceedsBalance',{parseTokenAmount});
        const token={meta:{decimals:6},balance:1234567n};
        assert.equal(tooLow('1.234567',token),false);assert.equal(tooLow('1.234568',token),true);
        assert.equal(tooLow('1.234568',{...token,balance:null}),false);assert.equal(tooLow('1.234567',null),false);
    });
    const protocol=fromRepo(path.join(repo,'src/lib/protocol-transaction.ts'));
    const orderLib=fromRepo(path.join(repo,'src/lib/native-orders.ts'));
    const vaultLib=fromRepo(path.join(repo,'src/lib/native-vaults.ts'));
    const memory=new Map(); global.localStorage={getItem:key=>memory.get(key)??null,setItem:(key,value)=>memory.set(key,value),removeItem:key=>memory.delete(key)};global.window={dispatchEvent(){}};
    function makeContext({owner=a,chain=1,receipt='success',allowance=0n,balance=100000000000000000000n,simulationError=false,sign,reads}={}){
      const calls=[],broadcasts=[],progress=[];let liveAllowance=allowance;
      const client={getChainId:async()=>chain,getBytecode:async({address})=>address.toLowerCase()===owner.toLowerCase()?'0x':'0x1234',readContract:async(request)=>{
        if(reads){const result=await reads(request);if(result!==undefined)return result;}
        if(request.functionName==='allowance')return liveAllowance;
        if(request.functionName==='balanceOf')return balance;
        if(request.functionName==='vaultRelayer')return orderLib.relayer;
        if(request.functionName==='domainSeparator')return viem.hashDomain({domain:orderLib.orderDomain(chain),types:{EIP712Domain:[{name:'name',type:'string'},{name:'version',type:'string'},{name:'chainId',type:'uint256'},{name:'verifyingContract',type:'address'}]}});
        throw Error('Unexpected read '+request.functionName);
      },call:async(request)=>{calls.push(request);if(simulationError)throw Error('Simulation reverted');return {data:'0x'};},waitForTransactionReceipt:async()=>{if(receipt==='timeout')throw Error('timeout');return {status:receipt}}};
      const provider={request:async({method,params})=>{if(method==='eth_accounts')return [owner];if(method==='eth_chainId')return '0x'+chain.toString(16);if(method==='eth_signTypedData_v4')return sign(params);if(method==='eth_sendTransaction'){broadcasts.push(params[0]);try{const decoded=viem.decodeFunctionData({abi:viem.erc20Abi,data:params[0].data});if(decoded.functionName==='approve'&&receipt==='success')liveAllowance=decoded.args[1];}catch{}return hash;}throw Error('Unexpected wallet call '+method)}};
      return {ctx:{client,provider,owner,chainId:chain,network:'Fixture',explorer:'https://example.test/',progress:m=>progress.push(m)},calls,broadcasts,progress};
    }
    await test('Reverted liquidity approval stops execution without confirming',async()=>{const fixture=makeContext({receipt:'reverted'});await assert.rejects(protocol.sendConfirmed(fixture.ctx,{to:b,data:'0x'},'Test'),/reverted/);assert.equal(fixture.broadcasts.length,1);assert.equal(fromRepo(path.join(repo,'src/lib/transaction-log.ts')).getTransactions()[0].status,'failed');});
    await test('Simulation failure and wrong wallet/network prevent any signature',async()=>{const fixture=makeContext({simulationError:true});await assert.rejects(protocol.sendConfirmed(fixture.ctx,{to:b,data:'0x'},'Test'),/Simulation reverted/);assert.equal(fixture.broadcasts.length,0);const wrong=makeContext();wrong.ctx.chainId=8453;await assert.rejects(protocol.sendConfirmed(wrong.ctx,{to:b,data:'0x'},'Test'),/network changed/);assert.equal(wrong.broadcasts.length,0);const changed=makeContext();changed.ctx.owner=b;await assert.rejects(protocol.sendConfirmed(changed.ctx,{to:b,data:'0x'},'Test'),/account changed/);assert.equal(changed.broadcasts.length,0);});
    await test('Receipt timeout leaves a pending transaction hash rather than confirming',async()=>{const fixture=makeContext({receipt:'timeout'});await assert.rejects(protocol.sendConfirmed(fixture.ctx,{to:b,data:'0x'},'Test'),e=>e instanceof protocol.PendingTransactionError&&e.hash===hash);assert.equal(fromRepo(path.join(repo,'src/lib/transaction-log.ts')).getTransactions()[0].status,'pending');assert.equal(fixture.broadcasts.length,1);});
    await test('Reviewed revocation retains the allowance on revert and rejects changed allowance', async () => {
      let allowance = { owner: a, token: a, spender: b, chain: 1, symbol: 'TEST', raw: 100n, formatted: '100', decimals: 18 };
      let error = null;
      const fixture = makeContext({ receipt: 'reverted', allowance: 100n });
      const journal = fromRepo(path.join(repo,'src/lib/tool-flow-log.ts'));
      const revoke = evaluate(declaration('src/components/safety-page.tsx', 'revoke'), 'revoke', {
        wallet: { account: a, chainId: 1, provider: fixture.ctx.provider }, reviewedAllowance: allowance, allowance, allowanceMatches: true,
        revocationLock: {current:false}, networkId: 1, network: { name: 'Ethereum', explorer: 'https://example.test', chain: {} },
        createPublicClient: () => fixture.ctx.client, http: () => ({}), rpcUrlFor: () => undefined,
        getAddress: viem.getAddress, encodeFunctionData: viem.encodeFunctionData, erc20Abi: viem.erc20Abi,
        trackToolFlow:protocol.trackToolFlow, sendConfirmed:protocol.sendConfirmed, executionError:protocol.executionError,
        Error, setBusy() {}, setReviewedAllowance() {}, setApprovalStatus() {}, setError: v => error = v, setAllowance: v => allowance = v,
      });
      await revoke();
      assert.match(error, /reverted/);
      assert.equal(allowance.raw, 100n);
      assert.equal(journal.getToolFlows()[0].status, 'stopped');
      assert.equal(viem.decodeFunctionData({abi:viem.erc20Abi,data:fixture.broadcasts[0].data}).args[1],0n);
      fixture.ctx.client.readContract = async () => 101n;
      await revoke();
      assert.match(error, /Allowance changed/);
      assert.equal(fixture.broadcasts.length,1);
    });
    await test('A completed approval stays visible when the next step stops', async () => {
      const fixture=makeContext();
      const receipts=fromRepo(path.join(repo,'src/lib/transaction-log.ts'));
      const journal=fromRepo(path.join(repo,'src/lib/tool-flow-log.ts'));
      await assert.rejects(protocol.trackToolFlow(fixture.ctx,'Test multi-step action',async context=>{
        await protocol.ensureExactAllowance(context,a,b,200n,'TEST');
        throw Error('Wallet rejected the next step');
      }),/Wallet rejected/);
      const flow=journal.getToolFlows()[0], receipt=receipts.getTransactions()[0];
      assert.equal(flow.status,'stopped');
      assert.equal(receipt.flowId,flow.id);
      assert.equal(receipt.status,'confirmed');
    });
    await test('Liquidity approvals use exact parsed units, including six-decimal tokens',async()=>{const fixture=makeContext({allowance:1n});const amount=viem.parseUnits('1.234567',6);await protocol.ensureExactAllowance(fixture.ctx,a,b,amount,'TEST');assert.equal(fixture.broadcasts.length,2);assert.equal(viem.decodeFunctionData({abi:viem.erc20Abi,data:fixture.broadcasts[0].data}).args[1],0n);assert.equal(viem.decodeFunctionData({abi:viem.erc20Abi,data:fixture.broadcasts[1].data}).args[1],1234567n);const failure=makeContext({receipt:'reverted',allowance:1n});await assert.rejects(protocol.ensureExactAllowance(failure.ctx,a,b,amount,'TEST'),/reverted/);assert.equal(failure.broadcasts.length,1);});
    await test('Verified vault deposit, withdraw and redeem use exact ERC-4626 calldata and current limits',async()=>{
      const vault=vaultLib.nativeVaults[1];let max=5000000n;
      const fixture=makeContext({reads:async({address,functionName,args})=>{if(functionName==='asset')return vault.asset;if(functionName==='decimals')return 6;if(functionName==='totalAssets')return 1000000000n;if(functionName==='vsr')return 1000000001182641576793209935n;if(functionName==='convertToAssets')return args[0]*2n;if(functionName==='maxDeposit'||functionName==='maxWithdraw'||functionName==='maxRedeem')return max;if(functionName==='balanceOf'&&address===vault.address)return 5000000n;if(functionName==='previewDeposit')return args[0]/2n;if(functionName==='previewWithdraw')return args[0]/2n;if(functionName==='previewRedeem')return args[0]*2n;}});
      const snapshot=await vaultLib.readVault(fixture.ctx.client,vault,a);assert.ok(snapshot.apy>3&&snapshot.apy<5);assert.equal(vaultLib.vaultLimit(snapshot,'withdraw'),5000000n);
      for(const [action,method] of [['deposit','deposit'],['withdraw','withdraw'],['redeem','redeem']]){const review=await vaultLib.reviewVault(fixture.ctx.client,vault,a,action,'1');assert.equal(review.sharesBefore,5000000n);assert.equal(review.sharesAfter,action==='deposit'?5500000n:action==='withdraw'?4500000n:4000000n);await vaultLib.executeVault(fixture.ctx,review);const last=fixture.broadcasts.at(-1);assert.equal(last.to,vault.address);const decoded=viem.decodeFunctionData({abi:vaultLib.vaultAbi,data:last.data});assert.equal(decoded.functionName,method);assert.equal(decoded.args[0],1000000n);assert.equal(decoded.args[1],a);}
      await assert.rejects(vaultLib.reviewVault(fixture.ctx.client,vault,a,'withdraw','6'),/exceeds/);const review=await vaultLib.reviewVault(fixture.ctx.client,vault,a,'withdraw','1');max=0n;const before=fixture.broadcasts.length;await assert.rejects(vaultLib.executeVault(fixture.ctx,review),/capacity/);assert.equal(fixture.broadcasts.length,before);
      assert.throws(()=>vaultLib.nativeVault(b),/not in the verified/);
    });
    await test('Morpho vault registry validates network, underlying asset, APY identity, and submits on the reviewed chain only',async()=>{
      const morpho=vaultLib.nativeVaults.filter(v=>v.protocol==='Morpho');assert.deepEqual(morpho.map(v=>v.chainId),[1,8453]);
      const v=morpho[1];assert.throws(()=>vaultLib.nativeVault(v.address,1),/not in the verified/);
      assert.equal(vaultLib.parseMorphoApy({data:{chain_id:8453,vault_address:v.address,lookback:'seven_days',apy:0.04}},v),4);
      for(const data of [{chain_id:1,vault_address:v.address,lookback:'seven_days',apy:0.04},{chain_id:8453,vault_address:a,lookback:'seven_days',apy:0.04},{chain_id:8453,vault_address:v.address,lookback:'six_hours',apy:0.04},{chain_id:8453,vault_address:v.address,lookback:'seven_days',apy:'0.04'}]) assert.equal(vaultLib.parseMorphoApy({data},v),null);
      const fixture=makeContext({reads:async({address,functionName,args})=>{if(functionName==='asset')return v.asset;if(functionName==='decimals')return address===v.address?18:6;if(functionName==='totalAssets')return 1000000000n;if(functionName==='convertToAssets')return args[0]/1000000000000n;if(functionName==='maxDeposit'||functionName==='maxWithdraw')return 5000000n;if(functionName==='maxRedeem')return 5000000000000000000n;if(functionName==='balanceOf'&&address===v.address)return 5000000000000000000n;if(functionName==='previewDeposit')return args[0]*1000000000000n;}});
      await assert.rejects(vaultLib.readVault(fixture.ctx.client,v,a),/Wrong RPC network/);
      fixture.ctx.client.getChainId=async()=>8453;
      const read=await vaultLib.readVault(fixture.ctx.client,v,a);assert.equal(read.apy,null);assert.equal(read.assetDecimals,6);assert.equal(read.shareDecimals,18);
      const review=await vaultLib.reviewVault(fixture.ctx.client,v,a,'deposit','1');assert.equal(review.chainId,8453);assert.equal(review.output,1000000000000000000n);
      await assert.rejects(vaultLib.executeVault(fixture.ctx,review),/wallet or network changed/i);assert.equal(fixture.broadcasts.length,0);
      fixture.ctx.chainId=8453;const request=fixture.ctx.provider.request;fixture.ctx.provider.request=async input=>input.method==='eth_chainId'?'0x2105':request(input);
      assert.equal(review.sharesBefore,5000000000000000000n);assert.equal(review.sharesAfter,6000000000000000000n);await vaultLib.executeVault(fixture.ctx,review);const last=fixture.broadcasts.at(-1);assert.equal(last.to,v.address);assert.equal(viem.decodeFunctionData({abi:vaultLib.vaultAbi,data:last.data}).functionName,'deposit');
    });
    await test('Five verified Uniswap V3 network routes use their respective manager and factory',()=>{
      const config=fromRepo(path.join(repo,'src/lib/liquidity-deployments.ts'));
      const ids=Object.keys(config.liquidityDeployments).map(Number).sort((a,b)=>a-b);assert.deepEqual(ids,[1,10,137,8453,42161]);assert.equal(config.isLiquidityChain(56),false);assert.throws(()=>config.liquidityContracts(56),/Unsupported/);
      for(const id of ids){const {factory,manager}=config.liquidityContracts(id);assert(viem.isAddress(factory)&&viem.isAddress(manager));assert(config.liquidityDeployments[id].defaults.every(viem.isAddress));}
      assert.equal(config.liquidityContracts(42161).manager,'0xC36442b4a4522E871399CD717aBDD847Ab11FE88');assert.equal(config.liquidityContracts(8453).manager,'0x03a520b32C04BF3bEEf7BEb72E919cf822Ed34f1');assert.deepEqual(config.liquidityFees,[100,500,3000,10000]);
    });
    await test('Uniswap V3 ranges honor token ordering, decimals and usable ticks; one-sided positions are valid',async()=>{
      const {Token}=fromRepo('@uniswap/sdk-core');const {Pool,Position,TickMath,encodeSqrtRatioX96,NonfungiblePositionManager}=fromRepo('@uniswap/v3-sdk');const range=fromRepo(path.join(repo,'src/lib/liquidity-range.ts'));
      const token0=new Token(1,a,6,'USDC'),token1=new Token(1,b,18,'WETH');
      const forward=range.positionTicks(token1,token0,3000,'custom','1000','3000');const reverse=range.positionTicks(token0,token1,3000,'custom','0.000333333333333333','0.001');assert.equal(forward.tickLower,reverse.tickLower);assert.equal(forward.tickUpper,reverse.tickUpper);assert.equal(forward.tickLower%60,0);assert.equal(forward.tickUpper%60,0);
      const shown=range.displayedRange(token1,token0,forward.tickLower,forward.tickUpper);assert.ok(Number(shown.lower)<Number(shown.upper));assert.throws(()=>range.positionTicks(token1,token0,3000,'custom','3000','1000'),/lower/);assert.equal(range.parseLiquidityAmount('0',18),0n);
      const sqrt=encodeSqrtRatioX96('1000000000000000000','2000000000');const pool=new Pool(token0,token1,3000,sqrt.toString(),'1000000000000',TickMath.getTickAtSqrtRatio(sqrt));const full=range.positionTicks(token1,token0,3000,'full','','');const position=Position.fromAmounts({pool,...full,amount0:'1000000000',amount1:'500000000000000000',useFullPrecision:true});assert.ok(BigInt(position.liquidity.toString())>0n);
      const out=range.positionTicks(token1,token0,3000,'custom','3000','4000');const single=Position.fromAmounts({pool,...out,amount0:'1000000000',amount1:'1000000000000000000',useFullPrecision:true});assert.ok(BigInt(single.mintAmounts.amount0.toString())===0n||BigInt(single.mintAmounts.amount1.toString())===0n);
      const method=NonfungiblePositionManager.addCallParameters(position,{tokenId:'42',slippageTolerance:new (fromRepo('@uniswap/sdk-core').Percent)(50,10000),deadline:9999999999});assert.equal(method.calldata.slice(0,10),'0x219f5d17');
    });
    await test('CoW typed-data signatures, exact approval, UID matching, cancellation and duplicate prevention',async()=>{
      const {privateKeyToAccount}=fromRepo('viem/accounts');const signer=privateKeyToAccount('0x'+'11'.repeat(32));const owner=signer.address;let review,posts=0,fetches=0,stored=null;const original=global.fetch;
      const fixture=makeContext({owner,reads:async({functionName,address})=>functionName==='symbol'?(address===a?'AAA':'BBB'):functionName==='decimals'?6:undefined,sign:async params=>{assert.equal(params[0],owner);return signer.signTypedData(orderLib.orderTypedData(review));}});
      review=await orderLib.buildOrder(fixture.ctx.client,1,owner,a,b,'1.234567','2.5',86400,true);
      const signature=await signer.signTypedData(orderLib.orderTypedData(review));assert.equal(await viem.recoverTypedDataAddress({...orderLib.orderTypedData(review),signature}),owner);const uid=orderLib.orderUid(review);assert.equal(uid.length,114);assert.equal(orderLib.ownsOrder(uid,owner),true);assert.equal(orderLib.ownsOrder(uid,a),false);
      try{global.fetch=async(url,options)=>{fetches++;if(options.method==='POST'){posts++;const payload=JSON.parse(options.body);assert.equal(payload.sellAmount,'1234567');assert.equal(payload.buyAmount,'2500000');assert.equal(payload.feeAmount,'0');assert.equal(payload.appDataHash,viem.keccak256(viem.stringToHex(payload.appData)));assert.equal(payload.receiver,owner);assert.ok(orderLib.readJournal().some(o=>o.uid===uid));stored={uid,owner,sellToken:a,buyToken:b,sellAmount:payload.sellAmount,buyAmount:payload.buyAmount,validTo:review.validTo,kind:'sell',status:'open'};return {ok:true,json:async()=>uid};}return {ok:true,json:async()=>url.includes('/account/')?[stored]:stored};};
        const result=await orderLib.postOrder(fixture.ctx,review);assert.equal(result.confirmed,true);assert.equal(posts,1);await assert.rejects(orderLib.postOrder(fixture.ctx,review),/already attempted/);assert.equal(posts,1);assert.equal((await orderLib.listOrders(1,owner))[0].uid,uid);await orderLib.cancelOrder(fixture.ctx,1,uid);assert.equal(fixture.broadcasts.at(-1).to,orderLib.settlement);assert.equal(viem.decodeFunctionData({abi:viem.parseAbi(['function invalidateOrder(bytes orderUid)']),data:fixture.broadcasts.at(-1).data}).args[0],uid);
        const before=fetches;await assert.rejects(orderLib.fetchOrder(1,uid,a),/owner mismatch/);assert.equal(fetches,before);
        review={...review,validTo:review.validTo+60};global.fetch=async()=>{throw Error('isolated timeout')};const uncertain=await orderLib.postOrder(fixture.ctx,review);assert.equal(uncertain.confirmed,false);assert.ok(orderLib.readJournal().some(o=>o.uid===uncertain.uid));await assert.rejects(orderLib.postOrder(fixture.ctx,review),/already attempted/);
      }finally{global.fetch=original;}
    });
    await test('Arc gas balance uses native 18 decimals, not ERC-20 USDC six decimals', async () => { const slots = [], effects = []; let index = 0; const arc = { id: 5042, name: 'Arc', chainType: 'EVM', nativeToken: { address: '0x3600000000000000000000000000000000000000', decimals: 6, symbol: 'USDC' }, metamask: { rpcUrls: ['https://rpc.example.test'], nativeCurrency: { name: 'USDC', symbol: 'USDC', decimals: 18 } } }; const vmModule = { exports: {} }; const jsx = (type, props) => ({ type, props }); const code = ts.transpileModule(fs.readFileSync(path.join(repo, 'src/components/wallet-balances.tsx'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText; vm.runInNewContext(code, { module: vmModule, exports: vmModule.exports, require: id => id === 'react' ? { useState(initial) { const i = index++; slots[i] = initial; return [slots[i], value => slots[i] = typeof value === 'function' ? value(slots[i]) : value]; }, useMemo: fn => fn(), useEffect: fn => effects.push(fn) } : id === 'react/jsx-runtime' ? { jsx, jsxs: jsx } : id === 'viem' ? { ...viem, createPublicClient: ({ chain }) => { assert.equal(chain.nativeCurrency.decimals, 18); return { getBalance: async () => 10n ** 18n }; }, http: () => ({}) } : id === 'lucide-react' ? {} : id.includes('use-chain-catalog') ? { useChainCatalog: () => ({ chains: [arc] }) } : { rpcUrlFor: () => undefined, solanaRpcUrl: 'https://example.test' }, window: { setInterval: () => 0, clearInterval() { } }, console, Array, Set, Number, BigInt, Intl, Date }); vmModule.exports.WalletBalances({ accounts: { evm: a, solana: null }, selection: { fromChain: 5042, toChain: 5042, fromToken: arc.nativeToken.address, toToken: arc.nativeToken.address } }); effects.forEach(fn => fn()); await new Promise(r => setTimeout(r, 5)); assert.equal(slots[1].rows.length, 1); assert.equal(slots[1].rows[0].symbol, 'USDC'); assert.equal(slots[1].rows[0].amount, '1'); });
    await test('Token amounts reject excess precision instead of silently rounding', async () => { const { parseTokenAmount } = fromRepo(path.join(repo, 'src/lib/token-amount.ts')); assert.equal(parseTokenAmount('1.234567', 6), 1234567n); assert.equal(parseTokenAmount('1', 18), 10n ** 18n); assert.throws(() => parseTokenAmount('1.2345678', 6), /not been rounded/); for (const input of ['0', '-1', '1e3', 'Infinity', '1.'])
        assert.throws(() => parseTokenAmount(input, 6)); });
    await test('Pool network catalog is the intersection of real provider coverage', async () => { const file = 'src/hooks/use-pool-networks.ts'; const live = [{ id: 4663, name: 'Robinhood Chain', mainnet: true }, { id: 5042, name: 'Arc', mainnet: true }, { id: 57073, name: 'Ink', mainnet: true }, { id: 9999999, name: 'Unindexed fixture network', mainnet: true }, { id: 5042002, name: 'Arc Testnet', mainnet: false }]; const networks = [{ id: 'robinhood', attributes: { name: 'Robinhood' } }, { id: 'arc', attributes: { name: 'Arc' } }, { id: 'ink', attributes: { name: 'Ink' } }, { id: 'arct', attributes: { name: 'Arc Testnet' } }]; const load = evaluate(declaration(file, 'aliases') + '\n' + declaration(file, 'normalize') + '\n' + declaration(file, 'load'), 'load', { cached: null, pending: null, getCatalogChains: async () => live, fetch: async () => ({ ok: true, json: async () => ({ data: networks, links: { next: null } }) }), AbortSignal, Error }); const result = await load(); assert.equal(result.length, 3); for (const id of [4663, 5042, 57073])
        assert.ok(result.some(item => item.id === id)); assert.ok(!result.some(item => item.id === 9999999 || item.id === 5042002)); });
    await test('Official V3 factory matching rejects unrelated pools and unsupported deposit chains', async () => { let result = b; let reads = 0; const factory = fromRepo('@uniswap/sdk-core').V3_CORE_FACTORY_ADDRESSES; const verify = evaluate(declaration('src/lib/verify-v3-pool.ts', 'verifyV3Pool'), 'verifyV3Pool', { isAddress: viem.isAddress, getAddress: viem.getAddress, base: {}, mainnet: {}, createPublicClient: () => ({ readContract: async () => { reads++; return result; } }), http: () => ({}), rpcUrlFor: () => undefined, V3_CORE_FACTORY_ADDRESSES: factory, abi: [] }); assert.equal(await verify(1, b, a, b, 3000), true); result = a; assert.equal(await verify(1, b, a, b, 3000), false); const before = reads; assert.equal(await verify(5042, b, a, b, 3000), false); assert.equal(reads, before); });
    const originalFetch = global.fetch;
    const oldKey = process.env.LIFI_API_KEY;
    try {
        let calls = 0;
        global.fetch = async () => { calls++; throw Error('Unexpected upstream call'); };
        delete process.env.LIFI_API_KEY;
        const earn = fromRepo(path.join(repo, 'api/earn.ts')).default;
        await test('Removed stock pages and private quote endpoints stay absent', async () => { for (const file of ['src/app/stocks/page.tsx', 'src/lib/stock-registry-server.ts', 'api/stocks.ts', 'api/stock-quotes.ts', 'api/lifi/[...path].ts', 'api/base-stocks.ts', 'functions/api/stocks.ts', 'src/lib/base-stock-router.ts', 'src/components/base-stocks-page.tsx']) assert.equal(fs.existsSync(path.join(repo, file)), false, file); });
        await test('Earn missing private key returns an honest unavailable state', async () => { const r = await response(earn, '/api/earn?chainId=1'); assert.equal(r.status, 503); assert.match(r.body.message, /not configured/); assert.equal(calls, 0); });
        process.env.LIFI_API_KEY = 'isolated-test-fixture';
        await test('JSON bodies reject null, arrays and oversized payloads consistently', async () => {
            const { jsonBody } = fromRepo(path.join(repo, 'src/lib/server-upstream.ts'));
            for (const body of ['null', '[]', null, [], 'x']) await assert.rejects(jsonBody({ body }), e => e.status === 400);
            for (const body of ['x'.repeat(40001), { value: 'x'.repeat(40001) }]) await assert.rejects(jsonBody({ body }), e => e.status === 413);
        });
        await test('Provider failures redact credentials and refuse redirects', async () => {
            const { upstream } = fromRepo(path.join(repo, 'src/lib/server-upstream.ts'));
            const saved = global.fetch;
            global.fetch = async (_url, options) => {
                assert.equal(options.redirect, 'error');
                return { ok: false, status: 403, text: async () => JSON.stringify({ message: 'Invalid secret-fixture' }) };
            };
            try { await assert.rejects(upstream('https://example.test', { headers: { 'x-api-key': 'secret-fixture' } }), e => e.status === 403 && !e.message.includes('secret-fixture')); }
            finally { global.fetch = saved; }
        });
        await test('Earn APY stays unavailable without explicit units; conversion is deterministic when configured', async () => { const saved = global.fetch, unit = process.env.LIFI_EARN_APY_UNIT; global.fetch = async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ data: [{ address: b, chainId: 1, name: 'Isolated vault fixture', protocol: { name: 'Fixture' }, analytics: { apy: { total: .0534 }, tvl: { usd: 10 } } }] }) }); try {
            delete process.env.LIFI_EARN_APY_UNIT;
            assert.equal((await response(earn, '/api/earn?chainId=1')).body.data[0].apyPercent, null);
            process.env.LIFI_EARN_APY_UNIT = 'fraction';
            assert.equal((await response(earn, '/api/earn?chainId=1')).body.data[0].apyPercent, 5.34);
        }
        finally {
            global.fetch = saved;
            if (unit === undefined)
                delete process.env.LIFI_EARN_APY_UNIT;
            else
                process.env.LIFI_EARN_APY_UNIT = unit;
        } });
    }
    finally {
        global.fetch = originalFetch;
        for (const [key, value] of Object.entries({ LIFI_API_KEY: oldKey }))
            if (value === undefined)
                delete process.env[key];
            else
                process.env[key] = value;
    }
    if (process.env.ARREYX_TEST_REPORT_PATH)
        fs.writeFileSync(process.env.ARREYX_TEST_REPORT_PATH, JSON.stringify({ note: 'Isolated test fixtures only; no real wallet transactions or private credentials used.', checks: results }, null, 2));
    console.log(JSON.stringify(results, null, 2));
})().catch(error => { console.error(error); process.exitCode = 1; });
