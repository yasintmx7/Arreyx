'use client';
import { useMemo } from 'react';
import { LiFiWidget, type WidgetConfig, ChainType } from '@lifi/widget';
import { EthereumProvider } from '@lifi/widget-provider-ethereum';
import { SolanaProvider } from '@lifi/widget-provider-solana';
import { configuredRpcUrls, walletConnectProjectId } from '@/lib/network-config';
export default function FundedDestination({ chainId, address, recipient, sell = false, privateApi = false }: {
    chainId: number;
    address: string;
    recipient: string;
    sell?: boolean;
    privateApi?: boolean;
}) {
    const config = useMemo<WidgetConfig>(() => ({ integrator: 'ArreyX', ...(privateApi ? { chains: { types: { allow: [ChainType.EVM] } } } : {}), appearance: 'dark', variant: 'wide', fromChain: sell ? chainId : 1, toChain: sell ? 1 : chainId, fromToken: sell ? address : '0x0000000000000000000000000000000000000000', toToken: sell ? '0x0000000000000000000000000000000000000000' : address, toAddress: { address: recipient, chainType: ChainType.EVM }, disabledUI: { toAddress: true, ...(sell ? { fromToken: true } : { toToken: true }) }, requiredUI: { toAddress: true }, providers: [EthereumProvider({ walletConnect: walletConnectProjectId ? { projectId: walletConnectProjectId } : false }), SolanaProvider()], sdkConfig: { rpcUrls: configuredRpcUrls, ...(privateApi ? { apiUrl: typeof window === 'undefined' ? 'https://arreyx.vercel.app/api/lifi' : `${window.location.origin}/api/lifi` } : {}) }, theme: { container: { minWidth: 0, boxSizing: 'border-box', border: '1px solid var(--border)', borderRadius: '20px', maxWidth: '100%' } } }), [chainId, address, recipient, sell, privateApi]);
    return <div className="widget-wrap"><LiFiWidget integrator="ArreyX" config={config}/></div>;
}
