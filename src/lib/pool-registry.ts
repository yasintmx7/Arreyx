import { arbitrum, base, bsc, mainnet, optimism, polygon } from 'viem/chains';
import { getAddress, type Address } from 'viem';
import { liquidityContracts, liquidityDeployments, type LiquidityChain } from './liquidity-deployments';

export const poolNetworks = {
  1: {chain: mainnet, name:'Ethereum', slug:'eth', explorer:'https://etherscan.io/'},
  8453: {chain: base, name:'Base', slug:'base', explorer:'https://basescan.org/'},
  42161: {chain: arbitrum, name:'Arbitrum', slug:'arbitrum', explorer:'https://arbiscan.io/'},
  10: {chain: optimism, name:'Optimism', slug:'optimism', explorer:'https://optimistic.etherscan.io/'},
  137: {chain: polygon, name:'Polygon', slug:'polygon_pos', explorer:'https://polygonscan.com/'},
  56: {chain: bsc, name:'BNB Chain', slug:'bsc', explorer:'https://bscscan.com/'},
} as const;
export type PoolChain = keyof typeof poolNetworks;
export function isPoolChain(chain:number): chain is PoolChain {return Object.hasOwn(poolNetworks,chain)}
export type PoolProtocol = 'uniswap-v3'|'aerodrome-classic'|'aerodrome-slipstream'|'pancakeswap-v3'|'curve'|'velodrome-classic'|'velodrome-slipstream';
export const poolProtocols: Record<PoolProtocol,{name:string;short:string;color:string;site:string}> = {
  'uniswap-v3':{name:'Uniswap V3',short:'UNI',color:'#fa77ba',site:'https://app.uniswap.org/positions'},
  'aerodrome-classic':{name:'Aerodrome Classic',short:'AERO',color:'#4797ff',site:'https://aerodrome.finance/liquidity'},
  'aerodrome-slipstream':{name:'Aerodrome Slipstream',short:'AERO',color:'#4797ff',site:'https://aerodrome.finance/liquidity'},
  'pancakeswap-v3':{name:'PancakeSwap V3',short:'CAKE',color:'#61ddec',site:'https://pancakeswap.finance/liquidity'},
  'curve':{name:'Curve',short:'CRV',color:'#ffcb76',site:'https://curve.finance/'},
  'velodrome-classic':{name:'Velodrome Classic',short:'VELO',color:'#ff7178',site:'https://velodrome.finance/liquidity'},
  'velodrome-slipstream':{name:'Velodrome Slipstream',short:'VELO',color:'#ff7178',site:'https://velodrome.finance/liquidity'},
};
export type PoolDeployment = {id:string;chainId:PoolChain;protocol:PoolProtocol;kind:'v3'|'slipstream'|'classic';factory:Address;manager:Address;voter?:Address};
const addr=(value:string)=>getAddress(value.toLowerCase());
const deployment=(id:string,chainId:PoolChain,protocol:PoolProtocol,kind:PoolDeployment['kind'],factory:string,manager:string,voter?:string):PoolDeployment=>({id,chainId,protocol,kind,factory:addr(factory),manager:addr(manager),...(voter?{voter:addr(voter)}:{})});
// Published deployments, verified by reading manager.factory() or router.defaultFactory() on the indicated chain.
// https://github.com/aerodrome-finance/contracts/blob/main/README.md
// https://github.com/aerodrome-finance/slipstream/blob/main/README.md
// https://github.com/velodrome-finance/contracts/blob/main/README.md
// https://github.com/velodrome-finance/slipstream/blob/main/README.md
// https://developer.pancakeswap.finance/contracts/v3/addresses
export const poolDeployments: readonly PoolDeployment[] = [
  ...Object.keys(liquidityDeployments).map(key=>{const chainId=Number(key) as LiquidityChain;const {factory,manager}=liquidityContracts(chainId);return deployment('uni-'+chainId,chainId,'uniswap-v3','v3',factory,manager)}),
  deployment('aero-classic',8453,'aerodrome-classic','classic','0x420DD381b31aEf6683db6B902084cB0FFECe40Da','0xcF77a3Ba9A5CA399B7c97c74d54e5b1Beb874E43','0x16613524e02ad97eDfeF371bC883F2F5d6C480A5'),
  deployment('aero-cl1',8453,'aerodrome-slipstream','slipstream','0x5e7BB104d84c7CB9B682AaC2F3d509f5F406809A','0x827922686190790b37229fd06084350E74485b72','0x16613524e02ad97eDfeF371bC883F2F5d6C480A5'),
  deployment('aero-cl2',8453,'aerodrome-slipstream','slipstream','0xaDe65c38CD4849aDBA595a4323a8C7DdfE89716a','0xa990C6a764b73BF43cee5Bb40339c3322FB9D55F','0x16613524e02ad97eDfeF371bC883F2F5d6C480A5'),
  deployment('aero-cl3',8453,'aerodrome-slipstream','slipstream','0xf8f2eB4940CFE7d13603DDDD87f123820Fc061Ef','0xe1f8cd9AC4e4A65F54f38a5CdAfCA44f6dD68b53','0x16613524e02ad97eDfeF371bC883F2F5d6C480A5'),
  deployment('velo-classic',10,'velodrome-classic','classic','0xF1046053aa5682b4F9a81b5481394DA16BE5FF5a','0xa062aE8A9c5e11aaA026fc2670B0D65cCc8B2858','0x41C914ee0c7E1A5edCD0295623e6dC557B5aBf3C'),
  deployment('velo-cl1',10,'velodrome-slipstream','slipstream','0xCc0bDDB707055e04e497aB22a59c2aF4391cd12F','0x416b433906b1B72FA758e166e239c43d68dC6F29','0x41C914ee0c7E1A5edCD0295623e6dC557B5aBf3C'),
  deployment('velo-cl2',10,'velodrome-slipstream','slipstream','0xe13Dd1fbA721Aa81a1826D9523AC9BC7d260c879','0xf7f8ccce99Ca2896eC75D3A399D152dB96808399','0x41C914ee0c7E1A5edCD0295623e6dC557B5aBf3C'),
  ...([8453,56] as const).map(id=>deployment('cake-'+id,id,'pancakeswap-v3','v3','0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865','0x46A15B0b27311cedF172AB29E4f4766fbE7F4364')),
];
export const curve3pool = {
  chainId:1 as const, address:addr('0xbEbc44782C7dB0a1A60Cb6fe97d0b483032FF1C7'),
  lpToken:addr('0x6c3F90f043a72FA612cbac8115EE7e52BDe6E490'), gauge:addr('0xbfcf63294ad7105dea65aa58f8ae5be2d9d0952a'),
  tokens:[addr('0x6B175474E89094C44Da98b954EedeAC495271d0F'),addr('0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'),addr('0xdAC17F958D2ee523a2206206994597C13D831ec7')] as const,
};
export type PoolToken = {address:Address;symbol:string;name?:string;logo?:string};
export type PoolIdentity = {chainId:PoolChain;address:Address};
export type PoolListing = PoolIdentity & {name:string;protocol:PoolProtocol|null;dexName:string;tokens:PoolToken[];tvl:number|null;volume:number|null;fee:number|null;updatedAt:number|null;featured?:boolean;kind:'concentrated'|'stable'|'volatile'|'unknown'};
export const poolKey=(pool:PoolIdentity)=>pool.chainId+':'+pool.address.toLowerCase();
const t=(address:string,symbol:string):PoolToken=>({address:addr(address),symbol});
const weth=t('0x4200000000000000000000000000000000000006','WETH');
const usdcBase=t('0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913','USDC');
const usdcOp=t('0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85','USDC');
function featured(chainId:PoolChain,address:string,protocol:PoolProtocol,tokens:PoolToken[],kind:PoolListing['kind'],fee:number|null=null):PoolListing{return {chainId,address:addr(address),protocol,dexName:poolProtocols[protocol].name,name:tokens.map(x=>x.symbol).join(' / '),tokens,kind,fee,tvl:null,volume:null,updatedAt:null,featured:true}}
const uniPools:Record<LiquidityChain,string>={1:'0x8ad599c3A0ff1De082011EFDDc58f1908eb6e6D8',8453:'0x6c561B446416E1A00E8E93E221854d6eA4171372',42161:'0xc473e2aEE3441BF9240Be85eb122aBB059A3B57c',10:'0xc1738D90E2E26C35784A0d3E3d8A9f795074bcA4',137:'0x19C5505638383337D2972Ce68B493aD78E315147'};
export const featuredPools:readonly PoolListing[]=[
  ...Object.entries(uniPools).map(([chain,pool])=>{const id=Number(chain) as LiquidityChain;return featured(id,pool,'uniswap-v3',liquidityDeployments[id].defaults.map((a,i)=>t(a,i===0?'WETH':'USDC')),'concentrated',.3)}),
  featured(8453,'0xcDAC0d6c6C59727a65F871236188350531885C43','aerodrome-classic',[weth,usdcBase],'volatile'),
  featured(8453,'0x27a8Afa3Bd49406e48a074350fB7b2020c43B2bD','aerodrome-classic',[usdcBase,t('0xd9aAEc86B65D86f6A7B5B1b0c42FFA531710b6CA','USDbC')],'stable'),
  featured(8453,'0xb2cc224c1c9feE385f8ad6a55b4d94E92359DC59','aerodrome-slipstream',[weth,usdcBase],'concentrated'),
  featured(8453,'0x3FE04A59Ebd38cF06080a6F60a98D124eb59392A','aerodrome-slipstream',[weth,usdcBase],'concentrated'),
  featured(8453,'0x72AB388E2E2F6FaceF59E3C3FA2C4E29011c2D38','pancakeswap-v3',[weth,usdcBase],'concentrated',.01),
  featured(56,'0x172fcD41E0913e95784454622d1c3724f546f849','pancakeswap-v3',[t('0x55d398326f99059fF775485246999027B3197955','USDT'),t('0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c','WBNB')],'concentrated',.01),
  featured(10,'0xF4F2657AE744354bAcA871E56775e5083F7276Ab','velodrome-classic',[usdcOp,weth],'volatile'),
  featured(10,'0x36E3c209B373b861c185ecdBb8b2EbDD98587BDb','velodrome-classic',[usdcOp,t('0x7F5c764cBc14f9669B88837ca1490cCa17c31607','USDC.e')],'stable'),
  featured(10,'0x478946bcd4a5a22b316470f5486fafb928c0ba25','velodrome-slipstream',[usdcOp,weth],'concentrated'),
  featured(1,curve3pool.address,'curve',curve3pool.tokens.map((x,i)=>t(x,['DAI','USDC','USDT'][i])),'stable'),
];
export function protocolFromDex(dex:string,chainId:PoolChain,address:Address):PoolProtocol|null{
  if(chainId===1&&address.toLowerCase()===curve3pool.address.toLowerCase())return 'curve';
  const key=dex.toLowerCase().replaceAll('_','-');
  if(key.startsWith('uniswap-v3')&&chainId!==56)return 'uniswap-v3';
  if(key.startsWith('pancakeswap-v3')&&(chainId===56||chainId===8453))return 'pancakeswap-v3';
  if(chainId===8453&&(/^(aero|aerodrome)-slipstream/.test(key)))return 'aerodrome-slipstream';
  if(chainId===8453&&(/^(aerodrome|aero)(-|$)/.test(key))&&!key.includes('slipstream'))return 'aerodrome-classic';
  if(chainId===10&&(/^(velo|velodrome)(-|$)/.test(key)&&key.includes('slipstream')))return 'velodrome-slipstream';
  if(chainId===10&&(/^(velodrome|velo)(-|$)/.test(key))&&!key.includes('slipstream'))return 'velodrome-classic';
  if(key.startsWith('curve'))return 'curve';
  return null;
}
export function mayExecute(pool:PoolListing){return pool.protocol==='curve'?pool.chainId===1&&pool.address.toLowerCase()===curve3pool.address.toLowerCase():poolDeployments.some(d=>d.chainId===pool.chainId&&d.protocol===pool.protocol)}
