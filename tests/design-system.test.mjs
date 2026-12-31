import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const read = path => readFileSync(path, 'utf8');
const files = ['src/app/globals.css','src/app/docs/docs.css','src/components/wallet-drawer.module.css','src/components/live-exchange.tsx','src/lib/design-tokens.ts','src/lib/widget-theme.ts'];
for (const file of files) assert.doesNotMatch(read(file), /#(?:a397ff|b0a0fa|6654c0|28223c|b8a7ff|5946c4|6651d2|6553c0)\b/i, file+' contains a retired brand colour');
assert.match(read('src/app/page.tsx'), /<HomePage\s*\/>/);
assert.match(read('src/app/swap/page.tsx'), /<ExchangePage view="swap"\s*\/>/);
assert.equal(existsSync('src/components/home-page.tsx'), true);
assert.doesNotMatch(read('src/components/home-page.tsx'), /ExchangePage|LiFiWidget|preview-card/);
assert.match(read('src/components/home-page.tsx'), /href="\/swap"/);
assert.match(read('src/components/app-navigation.tsx'), /aria-expanded=\{open\}/);
assert.match(read('src/components/app-navigation.tsx'), /href: '\/swap', label: 'Swap'/);
for (const route of ['orders','liquidity','earn','safety','docs']) {
  assert.ok(existsSync(`src/app/${route}/page.tsx`));
  assert.ok(read('src/components/app-navigation.tsx').includes(`href: '/${route}'`));
}
assert.match(read('src/app/layout.tsx'), /designVariables/);
assert.match(read('src/app/manifest.ts'), /favicon.svg\?v=swap-first/);
assert.match(read('src/components/live-exchange.tsx'), /theme: swapWidgetTheme/);
assert.match(read('src/components/funded-destination.tsx'), /theme: swapWidgetTheme/);
assert.match(read('src/components/live-exchange.tsx'), /providers: \[EthereumProvider/);
assert.equal(existsSync('src/components/home/liquidity-core.tsx'), false);
console.log('Dedicated homepage, preserved real swap route, shared token system and real tool navigation guards passed.');
