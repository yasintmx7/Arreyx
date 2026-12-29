const targets = (process.env.ARREYX_CHECK_URLS || 'https://arreyx.vercel.app,https://arreyx.pages.dev').split(',').map(x=>x.trim().replace(/\/$/,'')).filter(Boolean);
const failures = [];
async function check(base,path,validate) {
  try {
    const r = await fetch(base+path,{signal:AbortSignal.timeout(25000)});
    if (!r.ok) throw Error('HTTP '+r.status);
    await validate(r);
    console.log('PASS',base+path);
  } catch(e) { failures.push(base+path+' '+e.message); console.error('FAIL',failures.at(-1)); }
}
for (const base of targets) {
  for (const path of ['/', '/swap', '/stocks', '/earn', '/docs/status']) {
    await check(base,path,async r=>{if (!(r.headers.get('content-type')||'').includes('text/html')) throw Error('Expected HTML');});
  }
  await check(base,'/api/stocks?resource=assets',async r=>{const body=await r.json();if(!Array.isArray(body.assets)||!body.assets.length)throw Error('Empty stock registry');});
  await check(base,'/api/earn?chainId=1',async r=>{const body=await r.json();if(!Array.isArray(body.data))throw Error('Invalid vault response');});
}
if(failures.length) process.exitCode=1;
