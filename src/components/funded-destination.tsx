'use client';
import { useMemo } from 'react';
import { LiFiWidget, type WidgetConfig, ChainType } from '@lifi/widget';
import { EthereumProvider } from '@lifi/widget-provider-ethereum';
import { SolanaProvider } from '@lifi/widget-provider-solana';
import { configuredRpcUrls, walletConnectProjectId } from '@/lib/network-config';
export default function FundedDestination({ chainId, address, recipient }: {
    chainId: number;
    address: string;
    recipient: string;
}) {
    const config = useMemo<WidgetConfig>(() => ({ integrator: 'ArreyX', appearance: 'dark', variant: 'wide', fromChain: 1, toChain: chainId, fromToken: '0x0000000000000000000000000000000000000000', toToken: address, toAddress: { address: recipient, chainType: ChainType.EVM }, disabledUI: { toAddress: true, toToken: true }, requiredUI: { toAddress: true }, providers: [EthereumProvider({ walletConnect: walletConnectProjectId ? { projectId: walletConnectProjectId } : false }), SolanaProvider()], sdkConfig: { rpcUrls: configuredRpcUrls }, theme: { container: { border: '1px solid var(--border)', borderRadius: '20px', maxWidth: '100%' } } }), [chainId, address, recipient]);
    return <div className="widget-wrap"><LiFiWidget integrator="ArreyX" config={config}/></div>;
}
