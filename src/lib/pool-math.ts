import { Price,Token } from '@uniswap/sdk-core';
import { TickMath,priceToClosestTick } from '@uniswap/v3-sdk';
import { humanPrice,displayedRange } from './liquidity-range';
export const Q96=1n<<96n;
export const MAX128=(1n<<128n)-1n;
const min=(a:bigint,b:bigint)=>a<b?a:b;
const max=(a:bigint,b:bigint)=>a>b?a:b;
export function slippageBps(value:string):number{
  if(!/^\d{1,2}(?:\.\d{1,2})?$/.test(value.trim()))throw Error('Enter slippage between 0.01% and 5%.');
  const [whole,decimal='']=value.trim().split('.');const result=Number(whole)*100+Number(decimal.padEnd(2,'0'));
  if(result<1||result>500)throw Error('Enter slippage between 0.01% and 5%.');return result;
}
export function withSlippage(value:bigint,bps:number){if(value<0n||!Number.isInteger(bps)||bps<1||bps>500)throw Error('Invalid slippage');return value===0n?0n:max(1n,value*BigInt(10000-bps)/10000n)}
export function clTicks(base:Token,quote:Token,spacing:number,mode:'full'|'custom',lower:string,upper:string){
  if(!Number.isInteger(spacing)||spacing<=0||spacing>32767)throw Error('Unsupported tick spacing.');
  const lo=Math.ceil(TickMath.MIN_TICK/spacing)*spacing,hi=Math.floor(TickMath.MAX_TICK/spacing)*spacing;
  if(mode==='full')return {lower:lo,upper:hi};
  const a=humanPrice(base,quote,lower),b=humanPrice(base,quote,upper);if(!a.lessThan(b))throw Error('Minimum price must be below maximum price.');
  const i=priceToClosestTick(a),j=priceToClosestTick(b);
  const l=Math.max(lo,Math.floor(Math.min(i,j)/spacing)*spacing),h=Math.min(hi,Math.ceil(Math.max(i,j)/spacing)*spacing);
  if(l>=h)throw Error('Range must cover at least one usable tick.');return {lower:l,upper:h};
}
export function sqrtAt(tick:number){return BigInt(TickMath.getSqrtRatioAtTick(tick).toString())}
const div=(a:bigint,b:bigint,up:boolean)=>{if(b<=0n)throw Error('Invalid price range');return up?(a+b-1n)/b:a/b};
export function clAmounts(sqrt:bigint,lower:number,upper:number,liquidity:bigint,roundUp=false){
  const a=sqrtAt(lower),b=sqrtAt(upper);
  if(a>=b||sqrt<=0n||liquidity<0n)throw Error('Invalid concentrated liquidity inputs.');
  const x=min(max(sqrt,a),b);
  return [x<b?div(liquidity*(b-x)*Q96,b*x,roundUp):0n,x>a?div(liquidity*(x-a),Q96,roundUp):0n] as const;
}
export function clQuote(sqrt:bigint,lower:number,upper:number,amount0:bigint,amount1:bigint){
  const a=sqrtAt(lower),b=sqrtAt(upper);
  if(a>=b||sqrt<=0n||amount0<0n||amount1<0n)throw Error('Invalid concentrated liquidity inputs.');
  const x=min(max(sqrt,a),b);
  const l0=x<b?amount0*(b*x/Q96)/(b-x):null,l1=x>a?amount1*Q96/(x-a):null;
  const liquidity=l0!==null&&l1!==null?min(l0,l1):l0??l1??0n;
  if(liquidity<=0n||liquidity>MAX128)throw Error('Amounts do not fund this price range. In-range positions require both tokens.');
  const amounts=clAmounts(sqrt,lower,upper,liquidity,true);
  if(amounts[0]>amount0||amounts[1]>amount1)throw Error('Quoted amount exceeds the desired maximum.');
  return {liquidity,amounts};
}
export function currentPrice(base:Token,quote:Token,sqrt:bigint){return new Price(base,quote,(Q96*Q96).toString(),(sqrt*sqrt).toString()).toSignificant(8)}
export function clDisplayedRange(base:Token,quote:Token,lower:number,upper:number){return displayedRange(base,quote,lower,upper)}
