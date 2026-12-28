'use client';
import {useEffect,useState,useRef} from 'react';
import {formatUnits,getAddress} from 'viem';
import {X,Copy,RefreshCw,Eye,EyeOff,Wallet} from 'lucide-react';
import Link from 'next/link';
import {TokenIcon,NetworkIcon} from './token-icon';
import styles from './wallet-drawer.module.css';
const portfolioNetworks = {
  1: { name: 'Ethereum', api: 'https://eth.blockscout.com', explorer: 'https://eth.blockscout.com', symbol: 'ETH' },
  8453: { name: 'Base', api: 'https://base.blockscout.com', explorer: 'https://base.blockscout.com', symbol: 'ETH' },
  42161: { name: 'Arbitrum', api: 'https://arbitrum.blockscout.com', explorer: 'https://arbitrum.blockscout.com', symbol: 'ETH' },
  10: { name: 'OP Mainnet', api: 'https://optimism.blockscout.com', explorer: 'https://optimism.blockscout.com', symbol: 'ETH' },
  100: { name: 'Gnosis', api: 'https://gnosis.blockscout.com', explorer: 'https://gnosis.blockscout.com', symbol: 'xDAI' },
} as const;

type NetworkId = keyof typeof portfolioNetworks;
type NetworkFilter = NetworkId | 'all';
type ApiToken = { value: string; token: { address: string; name: string | null; symbol: string | null; decimals: string | null; exchange_rate: string | null; icon_url: string | null; type: string } };
type ApiAddress = { coin_balance: string | null; exchange_rate: string | null };
type Asset = { key: string; address: string | null; name: string; symbol: string; amount: string; amountNumber: number; usd: number | null; icon: string | null; type: string; networkId: NetworkId; networkName: string; explorer: string };

function compactAmount(value: number) {
  if (!Number.isFinite(value)) return 'Unavailable';
  if (value > 0 && value < 0.000001) return '<0.000001';
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: value >= 1 ? 5 : 8, notation: value >= 1_000_000 ? 'compact' : 'standard' }).format(value);
}


export function WalletDrawer({account,onClose,onManage}:{account:string;onClose:()=>void;onManage:()=>void}){
 const [networkId,setNetworkId]=useState<NetworkFilter>('all');
 const [refresh,setRefresh]=useState(0);
 const [state,setState]=useState<{status:'idle'|'loading'|'ready'|'error';assets:Asset[];error?:string;unavailable?:string[]}>({status:'idle',assets:[]});
 const [dataIdentity,setDataIdentity]=useState('');
 const [query,setQuery]=useState('');
 const [hidden,setHidden]=useState(false);
 const [small,setSmall]=useState(false);
 const [unpriced,setUnpriced]=useState(true);
 const [tab,setTab]=useState('assets');
 const [copied,setCopied]=useState(false);
 const dialog=useRef<HTMLDialogElement>(null);
 const identity=account+':'+networkId;
 useEffect(()=>{const d=dialog.current;d?.showModal();const old=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{d?.close();document.body.style.overflow=old;};},[]);
  useEffect(() => {
    if (!/^0x[a-fA-F0-9]{40}$/.test(account)) return;
    const controller = new AbortController();
    const frame = requestAnimationFrame(() => {
      setState({ status: 'loading', assets: [] });
      setDataIdentity(`${account??''}:${networkId}`);
      const address = getAddress(account!);
      const selectedNetworks = (Object.entries(portfolioNetworks) as [string, (typeof portfolioNetworks)[NetworkId]][])
        .filter(([id]) => networkId === 'all' || Number(id) === networkId)
        .map(([id, network]) => ({ id: Number(id) as NetworkId, network }));
      Promise.allSettled(selectedNetworks.map(async ({ id, network }) => {
        const [accountData, tokens] = await Promise.all([
          fetch(`${network.api}/api/v2/addresses/${address}`, { signal: controller.signal }).then(response => { if (!response.ok) throw new Error(`Address service returned ${response.status}.`); return response.json() as Promise<ApiAddress>; }),
          fetch(`${network.api}/api/v2/addresses/${address}/token-balances`, { signal: controller.signal }).then(response => { if (!response.ok) throw new Error(`Token service returned ${response.status}.`); return response.json() as Promise<ApiToken[]>; }),
        ]);
        const nativeAmount = accountData.coin_balance==null?NaN:Number(formatUnits(BigInt(accountData.coin_balance),18));
        const nativeRate = Number(accountData.exchange_rate);
        const native: Asset = { key: `${id}:native`, address: null, name: `${network.name} native asset`, symbol: network.symbol, amount: accountData.coin_balance ?? '0', amountNumber: nativeAmount, usd: accountData.exchange_rate != null && Number.isFinite(nativeRate) && Number.isFinite(nativeAmount) ? nativeAmount * nativeRate : null, icon: null, type: 'NATIVE', networkId: id, networkName: network.name, explorer: network.explorer };
        const assets = tokens.map<Asset>(item => {
          const decimals = item.token.decimals==null?NaN:Number(item.token.decimals);
          const amountNumber = Number.isInteger(decimals)&&decimals>=0&&decimals<=255?Number(formatUnits(BigInt(item.value),decimals)):NaN;
          const rate = Number(item.token.exchange_rate);
          return { key: `${id}:${item.token.address}`, address: item.token.address, name: item.token.name || 'Unknown token', symbol: item.token.symbol || `${item.token.address.slice(0, 6)}…`, amount: item.value, amountNumber, usd: Number.isFinite(rate) && Number.isFinite(amountNumber) && item.token.exchange_rate != null ? amountNumber * rate : null, icon: item.token.icon_url, type: item.token.type, networkId: id, networkName: network.name, explorer: network.explorer };
        }).filter(asset => BigInt(asset.amount)>0n);
        return [native, ...assets];
      })).then(results => {
        if (controller.signal.aborted) return;
        const assets = results.flatMap(result => result.status === 'fulfilled' ? result.value : []).sort((a, b) => (b.usd ?? -1) - (a.usd ?? -1));
        const unavailable = results.flatMap((result, index) => result.status === 'rejected' ? [selectedNetworks[index].network.name] : []);
        if (!assets.length && unavailable.length) setState({ status: 'error', assets: [], error: `Portfolio data is unavailable for ${unavailable.join(', ')}.` });
        else setState({ status: 'ready', assets, unavailable });
      });
    });
    return () => { cancelAnimationFrame(frame); controller.abort(); };
  }, [networkId, refresh, account]);


 const assets=dataIdentity===identity?state.assets.filter(a=>a.amountNumber>0):[];
 const chainTotals=Object.entries(portfolioNetworks).map(([id,n])=>({id:Number(id),name:n.name,value:assets.filter(a=>a.networkId===Number(id)).reduce((sum,a)=>sum+(a.usd??0),0)})).filter(n=>n.value>0).sort((a,b)=>b.value-a.value);
 const total=assets.reduce((sum,a)=>sum+(a.usd??0),0);
 const matching=assets.filter(a=>(a.symbol+' '+a.name+' '+a.networkName+' '+(a.address??'')).toLowerCase().includes(query.toLowerCase()));
 const dust=matching.filter(a=>a.usd!==null&&a.usd<.01);
 const visible=matching.filter(a=>a.usd===null?unpriced:small||a.usd>=.01);
 const unpricedCount=matching.filter(a=>a.usd===null).length;
 const money=(n:number)=>n>0&&n<.01?'< $0.01':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n);
 return <dialog ref={dialog} className={styles.drawer} aria-label="Wallet assets" onCancel={onClose} onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
 <div className={styles.inner}><header className={styles.header}><button onClick={()=>{navigator.clipboard.writeText(account).then(()=>setCopied(true)).catch(()=>setCopied(false));}} aria-label="Copy wallet address"><Wallet size={16}/>{copied?'Copied':account.slice(0,6)+'…'+account.slice(-4)}<Copy size={14}/></button><button onClick={onClose} aria-label="Close wallet"><X size={20}/></button></header>
 <div className={styles.summary}><small>Known USD balance</small><div><strong>{hidden?'••••••':!/^0x[a-fA-F0-9]{40}$/.test(account)?'Unavailable':state.status==='error'?'Unavailable':dataIdentity!==identity||state.status==='loading'?'Loading…':money(total)}</strong><button aria-label={hidden?'Show balances':'Hide balances'} onClick={()=>setHidden(v=>!v)}>{hidden?<EyeOff size={17}/>:<Eye size={17}/>}</button><button aria-label="Refresh balances" onClick={()=>setRefresh(v=>v+1)}><RefreshCw size={17}/></button></div></div>
 <div className={styles.tabs}>{['assets','activity'].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t==='assets'?'Assets':'Activity'}</button>)}</div>
 {tab==='assets'?<><div className={styles.chainSummary}>{chainTotals.map(n=><button key={n.id} onClick={()=>setNetworkId(n.id as NetworkId)}><NetworkIcon id={n.id} name={n.name} size={18}/><span>{n.name}</span><strong>{hidden?'••':money(n.value)}</strong></button>)}</div><div className={styles.filters}><input aria-label="Search assets" placeholder="Search assets" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="Network" value={networkId} onChange={e=>setNetworkId(e.target.value==='all'?'all':Number(e.target.value) as NetworkId)}><option value="all">All networks</option>{Object.entries(portfolioNetworks).map(([id,n])=><option key={id} value={id}>{n.name}</option>)}</select></div><div className={styles.list}>
 {!/^0x[a-fA-F0-9]{40}$/.test(account)?<p>Balances for this wallet network are not supported yet.</p>:state.status==='error'?<p role="alert">{state.error}</p>:dataIdentity!==identity||state.status==='loading'?<p role="status">Loading balances…</p>:null}
 {state.unavailable?.length?<p className={styles.notice}>Partial balances · {state.unavailable.join(', ')} unavailable</p>:null}
 {visible.map(a=><div className={styles.row} key={a.key}><TokenIcon chainId={a.networkId} address={a.address} native={!a.address} name={a.symbol} fallback={a.icon} size={40}/><div><strong>{a.symbol}</strong><small>{a.networkName} · {hidden?'••••':compactAmount(a.amountNumber)}</small></div><div className={styles.value}><strong>{hidden?'••••':a.usd===null?'Unpriced':money(a.usd)}</strong><small>{hidden?'••••':a.usd!==null&&a.amountNumber>0?money(a.usd/a.amountNumber)+' / token':a.symbol}</small></div></div>)}
 {state.status==='ready'&&dataIdentity===identity&&!matching.length&&<p>No matching balances.</p>}
 {unpricedCount>0&&<button className={styles.dust} onClick={()=>setUnpriced(v=>!v)}>{unpriced?'Hide':'Show'} unpriced assets ({unpricedCount})</button>}
 {dust.length>0&&<button className={styles.dust} onClick={()=>setSmall(v=>!v)}>{small?'Hide':'Show'} small balances ({dust.length})</button>}</div></>:<div className={styles.list}><p>View transaction history in Activity.</p><Link href="/activity" onClick={onClose}>Open Activity</Link></div>}
 <footer className={styles.footer}><button onClick={()=>{onClose();onManage();}}>Manage wallet</button></footer></div></dialog>;
}
