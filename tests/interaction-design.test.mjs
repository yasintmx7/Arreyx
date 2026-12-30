import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(path, 'utf8');
const css = read('src/app/interaction-design.css');
assert.match(read('src/app/layout.tsx'), /import ['"]\.\/interaction-design\.css['"]/);
assert.match(css, /--tap-size:\s*44px/);
assert.match(css, /--motion-duration:\s*200ms/);
assert.match(css, /--motion-ease:\s*ease-out/);
for (const state of [':hover', ':active', ':focus-visible', ':disabled', '[aria-busy=true]', '[aria-pressed=true]']) {
  assert.ok(css.includes(state), 'Missing interaction state: ' + state);
}
assert.match(css, /prefers-reduced-motion:reduce/);
assert.match(css, /animation:none!important;\s*transition:none!important/);
const home = read('src/components/home-page.tsx');
// Every homepage product card points to an existing first-party tool, not a placeholder.
const productRoutes = [...home.slice(home.indexOf('const features = ['), home.indexOf('const executionSteps = [')).matchAll(/href: '([^']+)'/g)].map(match => match[1]);
assert.deepEqual(productRoutes, ['/swap', '/orders', '/liquidity', '/earn', '/safety', '/activity']);
assert.match(home, /Illustrative route\. Live availability/);
assert.match(home, /Deposits limited to verified support/);
assert.match(home, /Read-only by design/);
assert.match(home, /aria-pressed=\{destination.chainId === item.chainId\}/);
assert.match(home, /className="ui-choice-check"/);
assert.match(read('src/components/home/home.module.css'), /grid-auto-rows:\s*1fr/);
assert.match(read('src/components/wallet-drawer.tsx'), /aria-busy=\{loading\}/);

function luminance(hex) {
  const channels = hex.match(/.{2}/g).map(x => parseInt(x, 16) / 255)
    .map(x => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
for (const [fg, bg] of [['14223a','92baff'],['ffffff','2458ad'],['172333','ffffff'],['526174','ffffff'],['f3f6fb','191f29'],['b6c2d0','191f29'],['2458ad','e8f0fd'],['364760','e9edf3'],['21615c','e3f2f0'],['8a5311','fbf0db']]) {
  const [lighter, darker] = [luminance(fg), luminance(bg)].sort((a,b) => b-a);
  assert.ok((lighter+.05)/(darker+.05) >= 4.5, 'Insufficient contrast: '+fg+' on '+bg);
}
console.log('Interaction states, card layout, motion and colour contrast regression guards passed.');
