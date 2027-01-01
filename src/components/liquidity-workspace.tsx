'use client';
import { useEffect,useState,useRef,useCallback } from 'react';
import { getAddress,isAddress } from 'viem';
import { ArrowRight,Compass,Droplets,Wallet,Plus,RefreshCw } from 'lucide-react';
import { useEvmWallet } from '@/hooks/use-evm-wallet';
import { featuredPools,isPoolChain,poolKey,poolNetworks,poolProtocols,type PoolChain,type PoolListing } from '@/lib/pool-registry';
import { discoverOwnedPools,poolClient,readPoolPosition,verifyPool } from '@/lib/pool-execution';
import { ToolShell } from './tool-shell';
import { PoolExplorer,PoolIdentityBlock } from './pool-explorer';
import { PoolManager } from './pool-manager';
import { UniswapLiquidityForm } from './liquidity-page';
import './pool-workspace.css';
type Tab='explore'|'add'|'positions';
function placeholder(chainId:PoolChain,address:string):PoolListing{return {chainId,address:getAddress(address.toLowerCase()),name:'Pool '+address.slice(0,8)+'…',protocol:null,dexName:'On-chain pool',tokens:[],kind:'unknown',fee:null,volume:null,tvl:null,updatedAt:null}}
function WalletPoolScan({wallet,onSelect}:{wallet:ReturnType<typeof useEvmWallet>;onSelect:(p:PoolListing)=>void}){
  const [chain,setChain]=useState<PoolChain>(8453),[scanning,setScanning]=useState(false),[result,setResult]=useState<{key:string;pools:PoolListing[];partial:boolean;scanned:number}|null>(null);
  const request=useRef(0);const key=chain+':'+wallet.account;const visible=result?.key===key?result:null;
  async function scan(){
    if(!wallet.account){await wallet.connect();return}const owner=getAddress(wallet.account.toLowerCase()),id=++request.current;setScanning(true);setResult(null);
    const client=poolClient(chain),found=new Map(featuredPools.filter(p=>p.chainId===chain).map(p=>[poolKey(p),p]));let partial=false,scanned=0;const items:PoolListing[]=[];
    try{const discovered=await discoverOwnedPools(client,chain,owner);partial=discovered.partial;for(const p of discovered.identities){if(!found.has(poolKey(p)))found.set(poolKey(p),placeholder(chain,p.address))}}catch{partial=true}
    const pools=[...found.values()];
    for(let i=0;i<pools.length&&request.current===id;i+=2){const group=await Promise.allSettled(pools.slice(i,i+2).map(async p=>{const verified=await verifyPool(client,p);const position=await readPoolPosition(client,verified,owner);return {p,verified,position}}));for(const status of group){if(status.status==='rejected'){partial=true;continue}scanned++;const {p,verified,position}=status.value;partial||=position.truncated;if(position.lp>0n||position.staked>0n||position.nfts.length||position.claimable?.some(x=>x>0n)){items.push({...p,name:verified.tokens.map(t=>t.symbol).join(' / '),tokens:verified.tokens,protocol:verified.protocol,dexName:poolProtocols[verified.protocol].name,kind:verified.kind==='cl'?'concentrated':verified.kind==='curve'||verified.stable?'stable':'volatile'})}}
      if(request.current===id)setResult({key,pools:[...items],partial,scanned});
    }
    if(request.current===id){setResult({key,pools:items,partial,scanned});setScanning(false)}
  }
  return <section className="pool-scan tool-panel"><div className="positions-heading"><div><h2>Wallet pool positions</h2><p>Scan wallet-owned NFTs and featured LP pools on one network.</p></div><button className="tool-secondary-button" disabled={scanning} onClick={()=>void scan()}>{scanning?'Scanning…':wallet.account?<><RefreshCw size={16}/> Scan positions</>:'Connect wallet'}</button></div><label className="tool-field">Scan network<select aria-label="Position scan network" value={chain} disabled={scanning} onChange={e=>{request.current++;setChain(Number(e.target.value) as PoolChain);setResult(null)}}>{Object.entries(poolNetworks).map(([id,n])=><option key={id} value={id}>{n.name}</option>)}</select></label>{visible&&<><p className="tool-section-copy" role="status">{visible.scanned} pool reads completed · {visible.pools.length} positions found{visible.partial?' · Some reads were incomplete':''}</p>{visible.pools.map(p=><article key={poolKey(p)}><PoolIdentityBlock pool={p}/><button className="tool-secondary-button" onClick={()=>onSelect(p)}>Manage <ArrowRight size={16}/></button></article>)}{!scanning&&!visible.pools.length&&<p className="pool-empty-note">No positions found in the completed reads.</p>}</>}<p className="pool-empty-note">Other LP holdings and farm-staked NFTs can be accessed by choosing the pool and entering the NFT ID. The scan is not a complete wallet inventory.</p></section>
}
export function LiquidityWorkspace(){
  const wallet=useEvmWallet();const [tab,setTab]=useState<Tab>('explore'),[selected,setSelected]=useState<PoolListing>(featuredPools.find(p=>p.chainId===8453&&p.protocol==='uniswap-v3')!),[busy,setBusy]=useState(false),[advanced,setAdvanced]=useState(false),[manualOpen,setManualOpen]=useState(false),[manualChain,setManualChain]=useState<PoolChain>(8453),[manualAddress,setManualAddress]=useState('');
  const onBusy=useCallback((value:boolean)=>setBusy(value),[]);
  useEffect(()=>{const f=requestAnimationFrame(()=>{const params=new URLSearchParams(window.location.search),network=Number(params.get('network')),address=params.get('pool'),requested=params.get('tab');
      if(isPoolChain(network)&&address&&isAddress(address,{strict:false})){const pool=featuredPools.find(p=>p.chainId===network&&p.address.toLowerCase()===address.toLowerCase())??placeholder(network,address);setSelected(pool);setTab(requested==='positions'?'positions':'add')}
      else if(params.get('tokenA')||params.get('tokenB')||params.get('fee')){setAdvanced(true);setTab('add')}
      else if(requested==='add'||requested==='positions')setTab(requested)
    });return()=>cancelAnimationFrame(f)},[]);
  function choose(p:PoolListing,mode:Tab='add'){setSelected(p);setAdvanced(false);setManualOpen(false);setTab(mode);window.history.replaceState(null,'','/liquidity?tab='+mode+'&network='+p.chainId+'&pool='+p.address);window.scrollTo({top:0,behavior:'instant'})}
  function changeTab(next:Tab){if(busy)return;setTab(next);setAdvanced(false);setManualOpen(false);if(next==='explore')window.history.replaceState(null,'','/liquidity');else window.history.replaceState(null,'','/liquidity?tab='+next+'&network='+selected.chainId+'&pool='+selected.address)}
  const options=[...featuredPools];if(!options.some(p=>poolKey(p)===poolKey(selected)))options.push(selected);
  return <ToolShell active="liquidity" title="Liquidity" subtitle="Discover, compare and manage liquidity across supported protocols." account={wallet.account} onConnect={wallet.connect} wide hideContext>
    <nav className="pool-workspace-tabs" aria-label="Liquidity workspace">{([{id:'explore',label:'Explore pools',icon:Compass},{id:'add',label:'Add liquidity',icon:Droplets},{id:'positions',label:'My positions',icon:Wallet}] as const).map(t=><button key={t.id} type="button" aria-pressed={tab===t.id} className={tab===t.id?'active':''} disabled={busy} onClick={()=>changeTab(t.id)}><t.icon size={17}/><span>{t.label}</span></button>)}</nav>
    {tab==='explore'?<PoolExplorer onManage={p=>choose(p)}/>:<><div className="pool-selection tool-panel"><label className="tool-field">Select pool<select aria-label="Manage pool" disabled={busy||advanced} value={poolKey(selected)} onChange={e=>{const p=options.find(p=>poolKey(p)===e.target.value);if(p)choose(p,tab)}}>{options.map(p=><option key={poolKey(p)} value={poolKey(p)}>{poolNetworks[p.chainId].name} · {p.dexName} · {p.name}{p.fee!==null?' · '+p.fee+'%':''}</option>)}</select></label><button className="tool-secondary-button" type="button" aria-controls="liquidity-manual-pool" aria-expanded={manualOpen} disabled={busy||advanced} onClick={()=>setManualOpen(v=>!v)}>Pool address</button><button className="tool-secondary-button" type="button" disabled={busy} onClick={()=>{setAdvanced(v=>!v);setManualOpen(false);setTab('add')}}>{advanced?'Back to existing pools':<><Plus size={16}/> Custom Uniswap pool</>}</button></div>
    {manualOpen&&!advanced&&<form id="liquidity-manual-pool" className="tool-panel pool-manual-address" onSubmit={event=>{event.preventDefault();if(!busy&&isAddress(manualAddress.trim(),{strict:false})){choose(placeholder(manualChain,manualAddress.trim()),tab);setManualOpen(false);setManualAddress('')}}}><label className="tool-field">Pool network<select value={manualChain} onChange={e=>setManualChain(Number(e.target.value) as PoolChain)} disabled={busy}>{Object.entries(poolNetworks).map(([id,n])=><option key={id} value={id}>{n.name}</option>)}</select></label><label className="tool-field">Pool contract address<input value={manualAddress} onChange={e=>setManualAddress(e.target.value)} placeholder="0x…" autoComplete="off" autoCapitalize="none" spellCheck={false} aria-describedby="liquidity-manual-hint" disabled={busy}/></label><button type="submit" className="tool-primary" disabled={busy||!isAddress(manualAddress.trim(),{strict:false})}>Verify pool</button><p id="liquidity-manual-hint" className="pool-empty-note">Enter the pool contract on the selected network.</p></form>}
    {tab==='positions'&&<WalletPoolScan wallet={wallet} onSelect={p=>choose(p,'positions')}/>}
    {advanced?<UniswapLiquidityForm wallet={wallet} onBusy={onBusy}/>:<PoolManager key={poolKey(selected)} listing={selected} wallet={wallet} mode={tab} onMode={mode=>{setTab(mode);window.history.replaceState(null,'','/liquidity?tab='+mode+'&network='+selected.chainId+'&pool='+selected.address)}} onBack={()=>changeTab('explore')} onBusy={onBusy}/>}</>}
  </ToolShell>
}
