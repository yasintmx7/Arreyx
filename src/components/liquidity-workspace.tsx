'use client';
import { useEffect,useState,useCallback } from 'react';
import { getAddress,isAddress,type Address } from 'viem';
import { Compass,Droplets,Wallet,Plus } from 'lucide-react';
import { useEvmWallet } from '@/hooks/use-evm-wallet';
import { featuredPools,isPoolChain,poolKey,poolNetworks,type PoolChain,type PoolListing } from '@/lib/pool-registry';
import { ToolShell } from './tool-shell';
import { PoolExplorer } from './pool-explorer';
import { PoolPositionsDashboard, poolPlaceholder, type PositionIntent } from './pool-positions-dashboard';
import { PoolManager } from './pool-manager';
import { UniswapLiquidityForm } from './liquidity-page';
import './pool-workspace.css';
type Tab='explore'|'add'|'positions';
export function LiquidityWorkspace(){
  const wallet=useEvmWallet();const [tab,setTab]=useState<Tab>('explore'),[selected,setSelected]=useState<PoolListing>(featuredPools.find(p=>p.chainId===8453&&p.protocol==='uniswap-v3')!),[busy,setBusy]=useState(false),[advanced,setAdvanced]=useState(false),[manualOpen,setManualOpen]=useState(false),[manualChain,setManualChain]=useState<PoolChain>(8453),[manualAddress,setManualAddress]=useState('');
  const [readAddress,setReadAddress]=useState<Address|null>(null);
  const [scanChain,setScanChain]=useState<PoolChain>(8453);
  const [positionPick,setPositionPick]=useState<{intent:PositionIntent;tokenId?:bigint;revision:number}|null>(null);
  const onBusy=useCallback((value:boolean)=>setBusy(value),[]);
  useEffect(()=>{const f=requestAnimationFrame(()=>{const params=new URLSearchParams(window.location.search),network=Number(params.get('network')),address=params.get('pool'),requested=params.get('tab');
      if(isPoolChain(network)&&address&&isAddress(address,{strict:false})){const pool=featuredPools.find(p=>p.chainId===network&&p.address.toLowerCase()===address.toLowerCase())??poolPlaceholder(network,getAddress(address.toLowerCase()));setSelected(pool);setTab(requested==='positions'?'positions':'add')}
      else if(params.get('tokenA')||params.get('tokenB')||params.get('fee')){setAdvanced(true);setTab('add')}
      else if(requested==='add'||requested==='positions')setTab(requested)
    });return()=>cancelAnimationFrame(f)},[]);
  function choose(p:PoolListing,mode:Tab='add'){setPositionPick(null);setSelected(p);setAdvanced(false);setManualOpen(false);setTab(mode);window.history.replaceState(null,'','/liquidity?tab='+mode+'&network='+p.chainId+'&pool='+p.address);window.scrollTo({top:0,behavior:'instant'})}
  function openHolding(pool:PoolListing,intent:PositionIntent,tokenId?:bigint){
    if(busy)return;
    choose(pool,intent==='add'?'add':'positions');
    setPositionPick({intent,tokenId,revision:Date.now()});
  }
  function changeTab(next:Tab){if(busy)return;setPositionPick(null);setTab(next);setAdvanced(false);setManualOpen(false);if(next==='explore')window.history.replaceState(null,'','/liquidity');else window.history.replaceState(null,'','/liquidity?tab='+next+'&network='+selected.chainId+'&pool='+selected.address)}
  const options=[...featuredPools];if(!options.some(p=>poolKey(p)===poolKey(selected)))options.push(selected);
  return <ToolShell active="liquidity" title="Liquidity" subtitle="Discover, compare and manage liquidity across supported protocols." account={wallet.account} onConnect={wallet.connect} wide hideContext>
    <nav className="pool-workspace-tabs" aria-label="Liquidity workspace">{([{id:'explore',label:'Explore pools',icon:Compass},{id:'add',label:'Add liquidity',icon:Droplets},{id:'positions',label:'My positions',icon:Wallet}] as const).map(t=><button key={t.id} type="button" aria-pressed={tab===t.id} className={tab===t.id?'active':''} disabled={busy} onClick={()=>changeTab(t.id)}><t.icon size={17}/><span>{t.label}</span></button>)}</nav>
    {tab==='explore'?<PoolExplorer onManage={p=>choose(p)}/>:<><div className="pool-selection tool-panel"><label className="tool-field">Select pool<select aria-label="Manage pool" disabled={busy||advanced} value={poolKey(selected)} onChange={e=>{const p=options.find(p=>poolKey(p)===e.target.value);if(p)choose(p,tab)}}>{options.map(p=><option key={poolKey(p)} value={poolKey(p)}>{poolNetworks[p.chainId].name} · {p.dexName} · {p.name}{p.fee!==null?' · '+p.fee+'%':''}</option>)}</select></label><button className="tool-secondary-button" type="button" aria-controls="liquidity-manual-pool" aria-expanded={manualOpen} disabled={busy||advanced} onClick={()=>setManualOpen(v=>!v)}>Pool address</button><button className="tool-secondary-button" type="button" disabled={busy} onClick={()=>{setAdvanced(v=>!v);setManualOpen(false);setTab('add')}}>{advanced?'Back to existing pools':<><Plus size={16}/> Custom Uniswap pool</>}</button></div>
    {manualOpen&&!advanced&&<form id="liquidity-manual-pool" className="tool-panel pool-manual-address" onSubmit={event=>{event.preventDefault();if(!busy&&isAddress(manualAddress.trim(),{strict:false})){choose(poolPlaceholder(manualChain,getAddress(manualAddress.trim().toLowerCase())),tab);setManualOpen(false);setManualAddress('')}}}><label className="tool-field">Pool network<select value={manualChain} onChange={e=>setManualChain(Number(e.target.value) as PoolChain)} disabled={busy}>{Object.entries(poolNetworks).map(([id,n])=><option key={id} value={id}>{n.name}</option>)}</select></label><label className="tool-field">Pool contract address<input value={manualAddress} onChange={e=>setManualAddress(e.target.value)} placeholder="0x…" autoComplete="off" autoCapitalize="none" spellCheck={false} aria-describedby="liquidity-manual-hint" disabled={busy}/></label><button type="submit" className="tool-primary" disabled={busy||!isAddress(manualAddress.trim(),{strict:false})}>Verify pool</button><p id="liquidity-manual-hint" className="pool-empty-note">Enter the pool contract on the selected network.</p></form>}
    {tab==='positions'&&<PoolPositionsDashboard account={wallet.account} chain={scanChain} setChain={setScanChain} readAddress={readAddress} setReadAddress={setReadAddress} onConnect={wallet.connect} onOpen={openHolding}/>}
    {advanced?<UniswapLiquidityForm wallet={wallet} onBusy={onBusy}/>:<PoolManager key={poolKey(selected)+':'+(positionPick?.revision??'default')} listing={selected} viewAddress={tab==='positions'?readAddress:null} positionPick={positionPick} wallet={wallet} mode={tab} onMode={mode=>{setTab(mode);window.history.replaceState(null,'','/liquidity?tab='+mode+'&network='+selected.chainId+'&pool='+selected.address)}} onBack={()=>changeTab('explore')} onBusy={onBusy}/>}</>}
  </ToolShell>
}
