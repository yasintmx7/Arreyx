import { createPublicClient, getAddress, http, isAddress } from 'viem';
import { base, mainnet } from 'viem/chains';
import { V3_CORE_FACTORY_ADDRESSES } from '@uniswap/sdk-core';
import { rpcUrlFor } from './network-config';
const abi = [{ type: 'function', name: 'getPool', stateMutability: 'view', inputs: [{ name: 'tokenA', type: 'address' }, { name: 'tokenB', type: 'address' }, { name: 'fee', type: 'uint24' }], outputs: [{ name: 'pool', type: 'address' }] }] as const;
export async function verifyV3Pool(chainId: number, pool: string, tokenA: string, tokenB: string, fee: number) {
    if (![1, 8453].includes(chainId) || ![100, 500, 3000, 10000].includes(fee) || ![pool, tokenA, tokenB].every(value => isAddress(value)))
        return false;
    const chain = chainId === 1 ? mainnet : base;
    const client = createPublicClient({ chain, transport: http(rpcUrlFor(chainId), { timeout: 10000, retryCount: 0 }) });
    const address = await client.readContract({ address: getAddress(V3_CORE_FACTORY_ADDRESSES[chainId]), abi, functionName: 'getPool', args: [getAddress(tokenA), getAddress(tokenB), fee] });
    return address.toLowerCase() === pool.toLowerCase();
}
