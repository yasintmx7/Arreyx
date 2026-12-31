import {Price,Token} from '@uniswap/sdk-core';
import {FeeAmount,nearestUsableTick,priceToClosestTick,TickMath,TICK_SPACINGS,tickToPrice} from '@uniswap/v3-sdk';
import {parseTokenAmount} from './token-amount';
export function parseLiquidityAmount(value:string,decimals:number){return !value.trim()||/^0+(?:\.0+)?$/.test(value.trim())?0n:parseTokenAmount(value,decimals);}
export function humanPrice(base:Token,quote:Token,value:string){
 const trimmed=value.trim();if(!/^\d+(?:\.\d+)?$/.test(trimmed)||trimmed.length>90)throw Error('Enter a positive ordinary decimal price.');
 const [integer,fraction='']=trimmed.split('.'),digits=BigInt(integer+fraction);
 if(digits<=0n)throw Error('Price must be positive.');
 return new Price(base,quote,(10n**BigInt(base.decimals+fraction.length)).toString(),(digits*10n**BigInt(quote.decimals)).toString());
}
export function positionTicks(base:Token,quote:Token,fee:FeeAmount,range:'full'|'custom',lower:string,upper:string){
 const spacing=TICK_SPACINGS[fee];if(!spacing)throw Error('Unsupported fee tier.');
 const min=nearestUsableTick(TickMath.MIN_TICK,spacing),max=nearestUsableTick(TickMath.MAX_TICK,spacing);
 if(range==='full')return {tickLower:min,tickUpper:max};
 const low=humanPrice(base,quote,lower),high=humanPrice(base,quote,upper);
 if(!low.lessThan(high))throw Error('Minimum price must be lower than maximum price.');
 const lowTick=priceToClosestTick(low),highTick=priceToClosestTick(high);
 const tickLower=Math.max(min,Math.floor(Math.min(lowTick,highTick)/spacing)*spacing);
 const tickUpper=Math.min(max,Math.ceil(Math.max(lowTick,highTick)/spacing)*spacing);
 if(tickLower>=tickUpper)throw Error('Price range is outside the supported ticks or too narrow for this fee tier.');
 return {tickLower,tickUpper};
}
export function displayedRange(base:Token,quote:Token,tickLower:number,tickUpper:number){
 const ascending=base.sortsBefore(quote);
 return {lower:tickToPrice(base,quote,ascending?tickLower:tickUpper).toSignificant(8),upper:tickToPrice(base,quote,ascending?tickUpper:tickLower).toSignificant(8)};
}
