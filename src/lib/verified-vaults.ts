// Ethereum only. Verified against Sky's official Chainlog and Spark's sUSDS integration docs.
// https://chainlog.skyeco.com/api/mainnet/active.json
// https://docs.spark.finance/dev/savings/susds-token
export const firstVault = { chainId: 1, address: '0xa3931d71877C0E7a3148CB7Eb4463524FEc27fbD', asset: '0xdC035D45d973E3EC169d2276DDab16f1e407384F', name: 'Sky Savings USDS', symbol: 'sUSDS', protocol: 'Sky', source: 'https://docs.spark.finance/dev/savings/susds-token' } as const;
export function isVerifiedDeposit(chainId: number, address: string) { return chainId === firstVault.chainId && address.toLowerCase() === firstVault.address.toLowerCase(); }
