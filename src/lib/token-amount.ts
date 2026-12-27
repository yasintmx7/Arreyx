import { parseUnits } from 'viem';
export function parseTokenAmount(value: string, decimals: number): bigint {
    const input = value.trim();
    if (!Number.isInteger(decimals) || decimals < 0 || decimals > 255)
        throw new Error('Token decimals are unavailable.');
    if (!/^\d+(?:\.\d+)?$/.test(input))
        throw new Error('Enter an ordinary positive decimal amount.');
    if ((input.split('.')[1]?.length ?? 0) > decimals)
        throw new Error(`This token supports at most ${decimals} decimal places. The amount has not been rounded.`);
    const amount = parseUnits(input, decimals);
    if (amount <= 0n)
        throw new Error('Token amount must be greater than zero.');
    return amount;
}
