import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url), ts = require('typescript');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText, filename);
const { WALLET_NETWORKS, parseIndexedTokens, loadWalletAssets, knownUsd, formatAssetAmount, validEvm, validSolana, SOLANA_ID } = require(path.join(repo, 'src/lib/wallet-assets.ts'));
const account = '0x0000000000000000000000000000000000000123', token = '0x0000000000000000000000000000000000000456';
const row = (value, extra = {}) => ({ value, token: { type: 'ERC-20', address_hash: token, name: 'Fixture stablecoin', symbol: 'TEST', decimals: '6', exchange_rate: '1', icon_url: null, ...extra } });
const base = WALLET_NETWORKS.find(network => network.id === 8453);
const results = [];
async function test(name, fn){ await fn(); results.push({name, passed:true}); }
await test('Balances use exact raw units; missing prices do not become zero USD', () => {
  const [asset] = parseIndexedTokens(base, [row('1234567')]);
  assert.equal(asset.amount, '1.234567'); assert.equal(asset.usd, 1.234567); assert.equal(asset.key, `8453:${token}`);
  assert.equal(parseIndexedTokens(base, [row('10',{ exchange_rate: null })])[0].usd, null);
  assert.equal(knownUsd('12', ''), null); assert.equal(knownUsd('12', -1), null);
  assert.equal(knownUsd('12', '0'), 0); assert.equal(formatAssetAmount('0.00000001'), '<0.000001');
});
await test('Invalid, duplicate, NFT and zero-balance rows are ignored independently', () => {
  const assets = parseIndexedTokens(base, [null, row('0'), row('1',{type:'ERC-721'}), row('oops'), row('1',{ decimals: null }), row('1',{address_hash: 'bad'}), row('9'), row('9')]);
  assert.equal(assets.length, 1); assert.equal(assets[0].amount,'0.000009');
  assert.equal(validEvm('0x'+'0'.repeat(40)), false); assert.equal(validSolana('xyz'), false);
  assert.throws(() => parseIndexedTokens(base, {items:[]}));
});
const saved = global.fetch;
try {
 await test('Partial network and native failures preserve successful token balances', async () => {
    global.fetch = async url => { const value = String(url); if (value.includes('base.blockscout.com') && value.endsWith('/token-balances')) return Response.json([row('2000000')]); if (value.includes('base.blockscout.com') || value.includes('arbitrum.blockscout.com')) return new Response('', {status:503}); return Response.json(value.endsWith('/token-balances') ? [] : {coin_balance:'0',exchange_rate:'3000'}); };
    const result = await loadWalletAssets(account,new AbortController().signal);
    assert.equal(result.readable,true); assert.equal(result.assets.length,1); assert.equal(result.assets[0].amount,'2'); assert.ok(result.unavailable.includes('Base')); assert.ok(result.unavailable.includes('Arbitrum'));
 });
 await test('An empty wallet is distinguishable from all unavailable balance providers', async () => {
    global.fetch = async url => Response.json(String(url).endsWith('/token-balances') ? [] : {coin_balance:'0'});
    const zero = await loadWalletAssets(account,new AbortController().signal); assert.equal(zero.readable,true); assert.equal(zero.assets.length,0); assert.deepEqual(zero.unavailable,[]);
    global.fetch = async () => new Response('',{status:429});
    const unavailable = await loadWalletAssets(account,new AbortController().signal); assert.equal(unavailable.readable,false); assert.equal(unavailable.unavailable.length,5);
 });
 await test('Solana aggregates exact SPL account balances by mint and keeps native SOL separate', async () => {
    const mint = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
    const account = 'So11111111111111111111111111111111111111112'; assert.ok(validSolana(account)); assert.ok(validSolana(mint));
    global.fetch = async (url, opts) => {
       if(String(url).includes('/v1/chains')) return Response.json({chains:[{id:SOLANA_ID,name:'Solana',nativeToken:{decimals:9,priceUSD:'100'}}]});
       if(String(url).includes('/v1/tokens')) return Response.json({tokens:{[SOLANA_ID]:[{chainId:SOLANA_ID,address:mint,decimals:6,symbol:'USDC',name:'USD Coin',priceUSD:'1'}]}});
       const req = JSON.parse(opts.body);
       if(req.method==='getBalance') return Response.json({result:{value:1500000000}});
       const create = amount => ({account:{data:{parsed:{info:{mint,tokenAmount:{amount,decimals:6}}}}}});
       return Response.json({result:{value:req.params[1].programId.startsWith('Tokenkeg')?[create('1250000'),create('750000')]:[]}});
    };
    const result = await loadWalletAssets(account,new AbortController().signal);
    assert.equal(result.assets.length,2); assert.equal(result.assets.find(asset=>asset.address===null).amount,'1.5'); assert.equal(result.assets.find(asset=>asset.address===mint).amount,'2'); assert.deepEqual(result.unavailable,[]);
 });
} finally { global.fetch = saved; }
console.log(JSON.stringify(results,null,2));
