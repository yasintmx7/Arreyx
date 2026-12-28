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
    await test('Production API modules load with native Node ESM resolution', async () => {
        const directory = fs.mkdtempSync(path.join(tmpdir(), 'arreyx-api-runtime-'));
        try {
            const packageConfig = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8'));
            assert.equal(packageConfig.type, 'module', 'Vercel emits ESM: the deployed package must declare module type');
            fs.writeFileSync(path.join(directory, 'package.json'), JSON.stringify({ type: packageConfig.type }));
            for (const file of ['src/lib/server-upstream.ts', 'src/lib/stock-registry-server.ts', 'src/lib/relay-types.ts', 'src/lib/relay-server.ts', 'src/lib/relay-validation.ts', 'api/relay/[...path].ts', 'api/earn.ts', 'api/stocks.ts', 'api/lifi/[...path].ts']) {
                const destination = path.join(directory, file.replace(/\.ts$/, '.js'));
                fs.mkdirSync(path.dirname(destination), { recursive: true });
                const output = ts.transpileModule(fs.readFileSync(path.join(repo, file), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
                fs.writeFileSync(destination, output.replace(/from (['"])(viem|@relay-protocol\/settlement-sdk\/dist\/order\/index.js)\1/g, (_, quote, name) => `from ${quote}${import.meta.resolve(name)}${quote}`));
            }
            for (const file of ['api/earn.js', 'api/stocks.js', 'api/lifi/[...path].js', 'api/relay/[...path].js']) {
                const loaded = await import(pathToFileURL(path.join(directory, file)).href);
                assert.equal(typeof loaded.default, 'function');
            }
        } finally { fs.rmSync(directory, { recursive: true, force: true }); }
    });
    const a = '0x0000000000000000000000000000000000000001', b = '0x0000000000000000000000000000000000000002', hash = '0x' + 'a'.repeat(64);
    await test('Reverted liquidity approval stops execution without confirming', async () => { const confirmed = []; const send = evaluate(declaration('src/components/liquidity-page.tsx', 'sendAndWait'), 'sendAndWait', { wallet: { account: a, provider: { request: async () => hash } }, client: { waitForTransactionReceipt: async () => ({ status: 'reverted' }) }, deployment: { name: 'Ethereum', explorer: 'https://example.test/' }, failTransaction() { }, saveTransaction() { }, confirmTransaction: x => confirmed.push(x), Date }); await assert.rejects(send({ to: b, data: '0x' }, 'Test'), /reverted/); assert.equal(confirmed.length, 0); });
    await test('Reverted revocation retains the allowance and shows an error', async () => { let allowance = { symbol: 'TEST', raw: 100n, formatted: '100', decimals: 18 }, error = null; const confirmed = []; const revoke = evaluate(declaration('src/components/safety-page.tsx', 'revoke'), 'revoke', { wallet: { account: a, chainId: 1, provider: { request: async () => hash } }, allowance, allowanceMatches: true, spender: b, token: a, networkId: 1, network: { name: 'Ethereum', explorer: 'https://example.test', chain: {} }, window: { confirm: () => true }, createPublicClient: () => ({ waitForTransactionReceipt: async () => ({ status: 'reverted' }) }), http: () => ({}), rpcUrlFor: () => undefined, getAddress: viem.getAddress, encodeFunctionData: viem.encodeFunctionData, erc20Abi: viem.erc20Abi, setBusy() { }, setError: v => error = v, setAllowance: v => allowance = v, failTransaction() { }, saveTransaction() { }, confirmTransaction: v => confirmed.push(v), Date }); await revoke(); assert.match(error, /reverted/); assert.equal(allowance.raw, 100n); assert.equal(confirmed.length, 0); });
    await test('Liquidity approvals use exact parsed units, including six-decimal tokens', async () => { const calls = []; const amount = viem.parseUnits('1.234567', 6); const approve = evaluate(declaration('src/components/liquidity-page.tsx', 'approveIfNeeded'), 'approveIfNeeded', { wallet: { account: a }, getAddress: viem.getAddress, client: { readContract: async () => 1n }, erc20Abi: viem.erc20Abi, encodeFunctionData: viem.encodeFunctionData, setTx() { }, sendAndWait: async (request) => calls.push(request) }); await approve({ address: a, symbol: 'TEST', decimals: 6 }, amount, b); assert.equal(calls.length, 2); assert.equal(viem.decodeFunctionData({ abi: viem.erc20Abi, data: calls[0].data }).args[1], 0n); assert.equal(viem.decodeFunctionData({ abi: viem.erc20Abi, data: calls[1].data }).args[1], 1234567n); });
    await test('Arc gas balance uses native 18 decimals, not ERC-20 USDC six decimals', async () => { const slots = [], effects = []; let index = 0; const arc = { id: 5042, name: 'Arc', chainType: 'EVM', nativeToken: { address: '0x3600000000000000000000000000000000000000', decimals: 6, symbol: 'USDC' }, metamask: { rpcUrls: ['https://rpc.example.test'], nativeCurrency: { name: 'USDC', symbol: 'USDC', decimals: 18 } } }; const vmModule = { exports: {} }; const jsx = (type, props) => ({ type, props }); const code = ts.transpileModule(fs.readFileSync(path.join(repo, 'src/components/wallet-balances.tsx'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText; vm.runInNewContext(code, { module: vmModule, exports: vmModule.exports, require: id => id === 'react' ? { useState(initial) { const i = index++; slots[i] = initial; return [slots[i], value => slots[i] = typeof value === 'function' ? value(slots[i]) : value]; }, useMemo: fn => fn(), useEffect: fn => effects.push(fn) } : id === 'react/jsx-runtime' ? { jsx, jsxs: jsx } : id === 'viem' ? { ...viem, createPublicClient: ({ chain }) => { assert.equal(chain.nativeCurrency.decimals, 18); return { getBalance: async () => 10n ** 18n }; }, http: () => ({}) } : id === 'lucide-react' ? {} : id.includes('use-chain-catalog') ? { useChainCatalog: () => ({ chains: [arc] }) } : { rpcUrlFor: () => undefined, solanaRpcUrl: 'https://example.test' }, window: { setInterval: () => 0, clearInterval() { } }, console, Array, Set, Number, BigInt, Intl, Date }); vmModule.exports.WalletBalances({ accounts: { evm: a, solana: null }, selection: { fromChain: 5042, toChain: 5042, fromToken: arc.nativeToken.address, toToken: arc.nativeToken.address } }); effects.forEach(fn => fn()); await new Promise(r => setTimeout(r, 5)); assert.equal(slots[1].rows.length, 1); assert.equal(slots[1].rows[0].symbol, 'USDC'); assert.equal(slots[1].rows[0].amount, '1'); });
    await test('Token amounts reject excess precision instead of silently rounding', async () => { const { parseTokenAmount } = fromRepo(path.join(repo, 'src/lib/token-amount.ts')); assert.equal(parseTokenAmount('1.234567', 6), 1234567n); assert.equal(parseTokenAmount('1', 18), 10n ** 18n); assert.throws(() => parseTokenAmount('1.2345678', 6), /not been rounded/); for (const input of ['0', '-1', '1e3', 'Infinity', '1.'])
        assert.throws(() => parseTokenAmount(input, 6)); });
    await test('Pool network catalog is the intersection of real provider coverage', async () => { const file = 'src/hooks/use-pool-networks.ts'; const live = [{ id: 4663, name: 'Robinhood Chain', mainnet: true }, { id: 5042, name: 'Arc', mainnet: true }, { id: 57073, name: 'Ink', mainnet: true }, { id: 9999999, name: 'Unindexed fixture network', mainnet: true }, { id: 5042002, name: 'Arc Testnet', mainnet: false }]; const networks = [{ id: 'robinhood', attributes: { name: 'Robinhood' } }, { id: 'arc', attributes: { name: 'Arc' } }, { id: 'ink', attributes: { name: 'Ink' } }, { id: 'arct', attributes: { name: 'Arc Testnet' } }]; const load = evaluate(declaration(file, 'aliases') + '\n' + declaration(file, 'normalize') + '\n' + declaration(file, 'load'), 'load', { cached: null, pending: null, getCatalogChains: async () => live, fetch: async () => ({ ok: true, json: async () => ({ data: networks, links: { next: null } }) }), AbortSignal, Error }); const result = await load(); assert.equal(result.length, 3); for (const id of [4663, 5042, 57073])
        assert.ok(result.some(item => item.id === id)); assert.ok(!result.some(item => item.id === 9999999 || item.id === 5042002)); });
    await test('Official V3 factory matching rejects unrelated pools and unsupported deposit chains', async () => { let result = b; let reads = 0; const factory = fromRepo('@uniswap/sdk-core').V3_CORE_FACTORY_ADDRESSES; const verify = evaluate(declaration('src/lib/verify-v3-pool.ts', 'verifyV3Pool'), 'verifyV3Pool', { isAddress: viem.isAddress, getAddress: viem.getAddress, base: {}, mainnet: {}, createPublicClient: () => ({ readContract: async () => { reads++; return result; } }), http: () => ({}), rpcUrlFor: () => undefined, V3_CORE_FACTORY_ADDRESSES: factory, abi: [] }); assert.equal(await verify(1, b, a, b, 3000), true); result = a; assert.equal(await verify(1, b, a, b, 3000), false); const before = reads; assert.equal(await verify(5042, b, a, b, 3000), false); assert.equal(reads, before); });
    const originalFetch = global.fetch;
    const oldFlag = process.env.NEXT_PUBLIC_ENABLE_STOCKS, oldApproval = process.env.LIFI_RWA_APPROVED, oldKey = process.env.LIFI_API_KEY, oldCountries = process.env.STOCKS_ALLOWED_COUNTRIES;
    try {
        let calls = 0;
        global.fetch = async () => { calls++; throw Error('Unexpected upstream call'); };
        delete process.env.NEXT_PUBLIC_ENABLE_STOCKS;
        delete process.env.LIFI_RWA_APPROVED;
        delete process.env.LIFI_API_KEY;
        const stocks = fromRepo(path.join(repo, 'api/stocks.ts')).default, earn = fromRepo(path.join(repo, 'api/earn.ts')).default, proxy = fromRepo(path.join(repo, 'api/lifi/[...path].ts')).default;
        await test('Stock execution requires a configured provider key', async () => { assert.equal((await response(stocks, '/api/stocks?resource=trade')).status, 503); assert.equal((await response(proxy, '/api/lifi/quote')).status, 503); assert.equal(calls, 0); });
        await test('Earn missing private key returns an honest unavailable state', async () => { const r = await response(earn, '/api/earn?chainId=1'); assert.equal(r.status, 503); assert.match(r.body.message, /not configured/); assert.equal(calls, 0); });
        process.env.NEXT_PUBLIC_ENABLE_STOCKS = 'true';
        process.env.LIFI_RWA_APPROVED = 'true';
        process.env.LIFI_API_KEY = 'isolated-test-fixture';
        process.env.STOCKS_ALLOWED_COUNTRIES = 'XX';
        const stockAddress = '0x0000000000000000000000000000000000000003';
        await test('Private LI.FI proxy rejects unsupported operations and methods before contacting providers', async () => {
            const before = calls;
            assert.equal((await response(proxy, '/api/lifi/quote/contractCalls', 'POST', {})).status, 404);
            assert.equal((await response(proxy, '/api/lifi/relayer/relay', 'POST', {})).status, 404);
            assert.equal((await response(proxy, '/api/lifi/chains', 'POST', {})).status, 405);
            assert.equal((await response(proxy, '/api/lifi/advanced/stepTransaction', 'POST', { type: 'lifi', includedSteps: [{ type: 'custom' }] })).status, 400);
            assert.equal(calls, before);
        });
        await test('Stock transaction preparation enforces regional restrictions', async () => {
            const before = calls;
            process.env.STOCKS_ALLOWED_COUNTRIES = '';
            try { assert.equal((await response(proxy, '/api/lifi/advanced/stepTransaction', 'POST', { type: 'lifi', includedSteps: [{ type: 'swap' }] })).status, 403); }
            finally { process.env.STOCKS_ALLOWED_COUNTRIES = 'XX'; }
            assert.equal(calls, before);
        });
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
        global.fetch = async (url) => { calls++; const body = String(url).includes('/assets') ? { assets: [{ id: 'fixture-id', tokenSymbol: 'TEST', tokenName: 'Test token fixture', status: 'ASSET_STATUS_ACTIVE', currentMultiplier: '2', deployments: [{ chainId: 4663, contractAddress: stockAddress }] }] } : { quotes: [{ bid: '10', ask: '12', isTradingHalt: false, generatedAt: '2026-12-27T00:00:00Z', deployments: [{ chainId: 4663, contractAddress: stockAddress }] }] }; return { ok: true, status: 200, text: async () => JSON.stringify(body) }; };
        await test('Stock prices match verified chain/address identity and apply issuer multiplier', async () => { const r = await response(stocks, `/api/stocks?resource=price&id=fixture-id&chainId=4663&address=${stockAddress}`); assert.equal(r.status, 200); assert.equal(r.body.bid, 20); assert.equal(r.body.ask, 24); const wrong = await response(stocks, `/api/stocks?resource=price&id=fixture-id&chainId=1&address=${stockAddress}`); assert.equal(wrong.status, 400); });
        await test('Cloudflare Pages stock endpoint serves public data and rejects unverified identities', async () => {
            const { onRequest } = fromRepo(path.join(repo, 'functions/api/stocks.ts'));
            const listing = await onRequest({ request: new Request('https://example.pages.dev/api/stocks?resource=assets') });
            assert.equal(listing.status, 200);
            const body = await listing.json();
            assert.equal(body.executionEnabled, false);
            assert.equal(body.assets[0].id, 'fixture-id');
            const price = await onRequest({ request: new Request(`https://example.pages.dev/api/stocks?resource=price&id=fixture-id&chainId=4663&address=${stockAddress}`) });
            assert.equal((await price.json()).bid, 20);
            const invalid = await onRequest({ request: new Request(`https://example.pages.dev/api/stocks?resource=price&id=fixture-id&chainId=1&address=${stockAddress}`) });
            assert.equal(invalid.status, 400);
            assert.equal((await onRequest({ request: new Request('https://example.pages.dev/api/stocks', { method: 'POST' }) })).status, 405);
        });
        await test('Stocks quote boundary rejects placeholder wallets and unknown token contracts', async () => { const empty = await response(proxy, '/api/lifi/quote?fromAddress=0x0000000000000000000000000000000000000000'); assert.equal(empty.status, 400); const bad = await response(proxy, `/api/lifi/quote?fromAddress=${a}&toAddress=${a}&fromChain=1&toChain=4663&fromToken=${b}&toToken=${b}&fromAmount=1`); assert.equal(bad.status, 400); });
        await test('Stock quote proxy forwards actual addresses and forces the approved integrator and simulation', async () => { const saved = global.fetch; let forwarded; global.fetch = async (url, options) => { if (String(url).startsWith('https://li.quest/')) {
            forwarded = JSON.parse(options.body);
            return { ok: true, status: 200, text: async () => JSON.stringify({ id: 'isolated-quote-fixture' }) };
        } return saved(url, options); }; try {
            const r = await response(proxy, '/api/lifi/advanced/routes', 'POST', { fromChainId: 1, toChainId: 4663, fromAddress: a, toAddress: a, fromTokenAddress: b, toTokenAddress: stockAddress, fromAmount: '1234567', options: { integrator: 'untrusted-fixture', skipSimulation: true } });
            assert.equal(r.status, 200);
            assert.equal(forwarded.fromAddress, a);
            assert.equal(forwarded.toAddress, a);
            assert.equal(forwarded.fromAmount, '1234567');
            assert.equal(forwarded.options.integrator, 'ArreyX');
            assert.equal(forwarded.options.skipSimulation, false);
        }
        finally {
            global.fetch = saved;
        } });
        await test('LI.FI eligibility declines reach the caller without a workaround', async () => { const saved = global.fetch; global.fetch = async (url, options) => String(url).startsWith('https://li.quest/') ? { ok: false, status: 403, text: async () => JSON.stringify({ message: 'Isolated fixture: recipient is not eligible' }) } : saved(url, options); try {
            const r = await response(proxy, `/api/lifi/quote?fromAddress=${a}&toAddress=${a}&fromChain=1&toChain=4663&fromToken=${b}&toToken=${stockAddress}&fromAmount=1`);
            assert.equal(r.status, 403);
            assert.equal(r.body.message, 'Isolated fixture: recipient is not eligible');
        }
        finally {
            global.fetch = saved;
        } });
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
        for (const [key, value] of Object.entries({ NEXT_PUBLIC_ENABLE_STOCKS: oldFlag, LIFI_RWA_APPROVED: oldApproval, LIFI_API_KEY: oldKey, STOCKS_ALLOWED_COUNTRIES: oldCountries }))
            if (value === undefined)
                delete process.env[key];
            else
                process.env[key] = value;
    }
    if (process.env.ARREYX_TEST_REPORT_PATH)
        fs.writeFileSync(process.env.ARREYX_TEST_REPORT_PATH, JSON.stringify({ note: 'Isolated test fixtures only; no real wallet transactions or private credentials used.', checks: results }, null, 2));
    console.log(JSON.stringify(results, null, 2));
})().catch(error => { console.error(error); process.exitCode = 1; });
