import { arbitrum, base, mainnet, optimism, polygon } from 'viem/chains';
import { V3_CORE_FACTORY_ADDRESSES, NONFUNGIBLE_POSITION_MANAGER_ADDRESSES } from '@uniswap/sdk-core';
import { getAddress, type Address } from 'viem';

// Mainnet deployment addresses come from @uniswap/sdk-core and agree with
// https://developers.uniswap.org/docs/protocols/v3/deployments/v3-arbitrum-deployments
// https://developers.uniswap.org/docs/protocols/v3/deployments/v3-optimism-deployments
// https://developers.uniswap.org/docs/protocols/v3/deployments/v3-polygon-deployments
// Default pairs are ERC-20 WETH / native USDC, not native gas tokens.
export const liquidityDeployments = {
  1: { chain: mainnet, name: 'Ethereum', explorer: 'https://etherscan.io/tx/', defaults: ['0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2','0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'] },
  8453: { chain: base, name: 'Base', explorer: 'https://basescan.org/tx/', defaults: ['0x4200000000000000000000000000000000000006','0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'] },
  42161: { chain: arbitrum, name:'Arbitrum', explorer:'https://arbiscan.io/tx/', defaults:['0x82aF49447D8a07e3bd95BD0d56f35241523fBab1','0xaf88d065e77c8cC2239327C5EDb3A432268e5831'] },
  10: { chain: optimism, name:'Optimism', explorer:'https://optimistic.etherscan.io/tx/', defaults:['0x4200000000000000000000000000000000000006','0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85'] },
  137: { chain: polygon, name:'Polygon', explorer:'https://polygonscan.com/tx/', defaults:['0x7ceB23fD6bC0adD59E62ac25578270cFf1b9f619','0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359'] },
} as const;
export type LiquidityChain = keyof typeof liquidityDeployments;
export function isLiquidityChain(id:number):id is LiquidityChain {return Object.hasOwn(liquidityDeployments,id);}
export function liquidityContracts(networkId:LiquidityChain):{factory:Address;manager:Address} {
  if(!isLiquidityChain(networkId)) throw Error('Unsupported liquidity network.');
  return {factory:getAddress(V3_CORE_FACTORY_ADDRESSES[networkId]),manager:getAddress(NONFUNGIBLE_POSITION_MANAGER_ADDRESSES[networkId])};
}
export const liquidityFees = [100,500,3000,10000] as const;
export type LiquidityFee = typeof liquidityFees[number];
