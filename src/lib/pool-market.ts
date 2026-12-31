import { getAddress,isAddress,type Address } from 'viem';
import { featuredPools, poolNetworks, poolKey, poolProtocols, protocolFromDex, type PoolChain,type PoolListing,type PoolToken } from './pool-registry';
type RecordValue=Record<string,unknown>;
const object=(value:unknown):RecordValue=>value&&typeof value==='object'&&!Array.isArray(value)?value as RecordValue:{};
const str=(value:unknown)=>typeof value==='string'?value.trim().slice(0,160):'';
export function nonnegative(value:unknown):number|null{if((typeof value!=='number'&&typeof value!=='string')||value===''||typeof value==='string'&&!/^\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(value.trim()))return null;const n=Number(value);return Number.isFinite(n)&&n>=0?n:null}
function address(value:unknown):Address|null{return typeof value==='string'&&isAddress(value,{strict:false})?getAddress(value.toLowerCase()):null}
function relation(p:RecordValue,key:string){return str(object(object(object(p.relationships)[key]).data).id)}
export function normalizePools(body:unknown,chainId:PoolChain,now=Date.now()):PoolListing[]{
  const raw=object(body);if(!Array.isArray(raw.data))throw Error('Pool provider returned invalid data.');
  const included=new Map<string,RecordValue>();for(const row of Array.isArray(raw.included)?raw.included:[]){const r=object(row);included.set(str(r.id),r)}
  const found=new Map<string,PoolListing>();
  for(const value of raw.data){
    const p=object(value),a=object(p.attributes),contract=address(a.address);
    if(!contract||!str(a.name)||str(p.id).toLowerCase()!==poolNetworks[chainId].slug+'_'+contract.toLowerCase())continue;
    const dex=relation(p,'dex'),protocol=protocolFromDex(dex,chainId,contract);
    const known=featuredPools.find(item=>item.chainId===chainId&&item.address.toLowerCase()===contract.toLowerCase());
    const tokens:PoolToken[]=[];
    for(const key of ['base_token','quote_token']){
      const tokenId=relation(p,key),r=object(included.get(tokenId)?.attributes),a=address(r.address);if(!a||tokenId.toLowerCase()!==poolNetworks[chainId].slug+'_'+a.toLowerCase()||!str(r.symbol)||tokens.some(t=>t.address===a))continue;
      tokens.push({address:a,symbol:str(r.symbol),name:str(r.name),logo:str(r.image_url)||undefined});
    }
    if(tokens.length!==2&&!known)continue;
    const m=str(a.name).match(/\s(\d+(?:\.\d+)?)%$/);
    const fee=m?nonnegative(m[1]):null;
    const actualProtocol=known?.protocol??protocol;
    const kind=known?.kind??(actualProtocol?.includes('slipstream')||actualProtocol?.includes('-v3')?'concentrated':'unknown');
    const pool:PoolListing={chainId,address:contract,name:known?.name??tokens.map(t=>t.symbol).join(' / '),protocol:actualProtocol,dexName:actualProtocol?poolProtocols[actualProtocol].name:str(object(included.get(dex)?.attributes).name)||dex||'Other DEX',tokens:known?.tokens??tokens,tvl:nonnegative(a.reserve_in_usd),volume:nonnegative(object(a.volume_usd).h24),fee:fee??known?.fee??null,updatedAt:now,kind,featured:known?.featured};
    found.set(poolKey(pool),pool);
  }
  return [...found.values()];
}
export function grossFeeRunRate(pool:Pick<PoolListing,'volume'|'tvl'|'fee'>):number|null{
  if(pool.volume===null||pool.tvl===null||pool.tvl<=0||pool.fee===null||pool.fee<0||pool.fee>10)return null;
  const result=365*pool.volume*pool.fee/pool.tvl;
  return Number.isFinite(result)?result:null;
}
export function mergePools(...groups:ReadonlyArray<readonly PoolListing[]>):PoolListing[]{const map=new Map<string,PoolListing>();for(const group of groups)for(const p of group){const key=poolKey(p),old=map.get(key);map.set(key,old?{...old,...p,featured:old.featured||p.featured,tvl:p.tvl??old.tvl,volume:p.volume??old.volume,fee:p.fee??old.fee,updatedAt:p.updatedAt??old.updatedAt}:p)}return [...map.values()]}
const endpoint='https://api.geckoterminal.com/api/v2';
const cache=new Map<string,{at:number;value:unknown}>();
const pending=new Map<string,Promise<unknown>>();
async function marketRequest(path:string,refresh=false):Promise<unknown>{
  const old=cache.get(path);if(old&&!refresh&&Date.now()-old.at<65_000)return old.value;
  const inFlight=pending.get(path);if(inFlight)return inFlight;
  const request=(async()=>{const response=await fetch(endpoint+path,{headers:{Accept:'application/json;version=20230203'},signal:AbortSignal.timeout(12_000)});if(!response.ok)throw Error(response.status===429?'Market provider rate limit. Wait a minute and retry.':'Market data temporarily unavailable ('+response.status+').');const value:unknown=await response.json();cache.set(path,{at:Date.now(),value});return value})();
  pending.set(path,request);try{return await request}finally{pending.delete(path)}
}
export async function marketPools(chain:PoolChain,page=1,refresh=false){const path='/networks/'+poolNetworks[chain].slug+'/pools?include=base_token,quote_token,dex&page='+Math.max(1,Math.min(10,page));return normalizePools(await marketRequest(path,refresh),chain)}
export async function marketSearch(chain:PoolChain,query:string){const path='/search/pools?query='+encodeURIComponent(query.trim().slice(0,100))+'&network='+poolNetworks[chain].slug+'&include=base_token,quote_token,dex';return normalizePools(await marketRequest(path),chain)}
export async function poolOhlcv(pool:PoolListing){const slug=poolNetworks[pool.chainId].slug;const response=object(await marketRequest('/networks/'+slug+'/pools/'+pool.address+'/ohlcv/day?aggregate=1&limit=30&currency=usd'));const data=object(object(response.data).attributes).ohlcv_list;if(!Array.isArray(data))throw Error('Chart data unavailable.');return data.flatMap(row=>Array.isArray(row)&&row.length>=6&&typeof row[0]==='number'&&typeof row[4]==='number'&&Number.isFinite(row[4])&&row[4]>0?[{time:row[0],close:row[4]}]:[]).sort((a,b)=>a.time-b.time)}
export async function poolMarketDetails(pool:PoolListing){const response=object(await marketRequest('/networks/'+poolNetworks[pool.chainId].slug+'/pools/'+pool.address+'?include=base_token,quote_token,dex'));return normalizePools({...response,data:[response.data]},pool.chainId).find(p=>poolKey(p)===poolKey(pool))}
