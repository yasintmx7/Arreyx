import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(path, 'utf8');
const css = read('src/app/globals.css');
const tokens = read('src/lib/design-tokens.ts');
assert.match(css, /--tap-size:\s*44px/);
assert.match(tokens, /duration: 200, ease: 'ease-out'/);
for (const state of [':hover', ':active', ':focus-visible', ':disabled', '[aria-busy=true]', '[aria-pressed=true]']) assert.ok(css.includes(state), 'Missing interaction state: '+state);
assert.match(css, /prefers-reduced-motion:reduce/);
assert.match(css, /animation:none!important;\s*transition:none!important/);
assert.match(css, /widget-reverse-tokens-button/);
assert.match(css, /animation: sheet-in/);
assert.match(read('src/components/wallet-drawer.tsx'), /aria-busy=\{loading\}/);
assert.match(read('src/components/wallet-drawer.module.css'), /drawer\[open\].*sheet-in/);
assert.match(read('src/components/route-status.tsx'), /state.status === 'success'/);
function luminance(hex) {
  const channels = hex.match(/.{2}/g).map(x => parseInt(x,16)/255)
    .map(x => x <= .04045 ? x/12.92 : ((x+.055)/1.055)**2.4);
  return channels[0]*.2126+channels[1]*.7152+channels[2]*.0722;
}
const color = key => {
  const match = tokens.match(new RegExp(`(?:^|\\n)\\s*['"]?${key}['"]?:\\s*'(#\\w{6})'`));
  assert.ok(match, key); return match[1].slice(1);
};
for (const [fg,bg] of [['cta-ink','accent'],['text','surface'],['muted','surface'],['muted','raised'],['text','input'],['muted','input'],['text','review'],['positive','review'],['warning','review'],['danger','review'],['accent','accent-soft'],['danger','surface'],['warning','surface'],['disabled-text','disabled-bg']]) {
  const [lighter,darker] = [luminance(color(fg)),luminance(color(bg))].sort((a,b)=>b-a);
  assert.ok((lighter+.05)/(darker+.05)>=4.5, 'Insufficient contrast: '+fg+' on '+bg);
}
assert.ok((luminance(color('control-border'))+.05)/(luminance(color('input'))+.05)>=3, 'Input border contrast');
console.log('Interaction states, motion, mobile dialogs and shared colour contrast guards passed.');
