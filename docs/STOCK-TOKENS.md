# Direct stock-token integration

`/stocks` now lists verified issuer contracts on two networks:

| Issuer | Network | Raw units | Direct routes |
| --- | --- | --- | --- |
| Coinbase | Base (8453) | Registry decimals, verified onchain; currently 8 for TSLAc | Official Uniswap V3, three pinned Aerodrome Slipstream generations and Aerodrome Classic |
| Robinhood Assets (Jersey) | Robinhood Chain (4663) | Registry decimals, verified onchain; currently 18 | Official Uniswap V3 |

The network selector reflects implemented issuer and exchange support. It does not advertise every LI.FI chain as a stock-token deployment. Names and tickers are search labels only: identity is chain + full contract address. Coinbase B20 tokens remain native to Base; no stock-token bridge is offered. Funding uses the existing LI.FI widget to deliver the network's payment token to the connected address, followed by a separate stock quote/review.

## Data

The server-only `/api/base-stocks` endpoint accepts `chainId=8453|4663`. Despite the endpoint's retained filename, it covers both verified networks. It provides paginated issuer registries, exact-address pool discovery and actual OHLCV. The chart validates the selected pool and GeckoTerminal base/quote token relationship. Missing candles, prices or provider failures remain unavailable; no generated history is used. Coinbase NAV is reference data, not execution pricing. Multipliers never modify raw swap or approval units.

No trading API key is needed for these direct pool routes. Optional private `BASE_RPC_URL` and `ROBINHOOD_RPC_URL` can improve server read capacity. The previously implemented LI.FI RWA boundary remains disabled unless its existing approval flags are explicitly enabled; those flags are not changed by this integration.

## Transaction controls

- Quotes require the actual connected recipient and selected network. The API checks issuer identity, token precision, Robinhood trading capabilities and issuer halt status. Coinbase transfer-pause ordinal `0` blocks trading; a mint-only pause does not.
- Supported paths are discovered from pinned official factories and quoted onchain. The best raw output among the bounded paths checked is shown before gas; this is not a market-wide best-price guarantee. Base supports USDC/WETH and Robinhood supports USDG/WETH, with ETH needed for gas.
- The client validates chain, recipient, router, path, amount, exact minimum received, expiry and deadline, then constructs calldata locally. It rejects arbitrary server-supplied calldata and unsupported intermediate tokens.
- Existing insufficient approvals are reset to zero. New approvals are exact. Every approval requires a fresh quote/review before swapping. A changed allowance cannot silently change an approval action into a swap.
- Full transaction simulation and gas estimation must succeed before a wallet prompt. Account/network identity is rechecked immediately before submission. No fallback bypasses a policy revert. A successful approval alone does not establish eligibility.
- Success requires a successful receipt. Reverted receipts are failed; an unavailable receipt remains pending and blocks another local action until checked. No actual shares, guaranteed execution or guaranteed returns are represented.

## Eligibility

The UI links issuer terms and requires a fresh eligibility acknowledgement. Quotes fail closed when Vercel country verification is unavailable. Known issuer geographic exclusions are blocked (US for Coinbase; US, Canada, UK and Switzerland for Robinhood). This is a location check plus acknowledgement, not KYC or a comprehensive eligibility determination; issuer terms can impose additional restrictions. Onchain policies remain enforced by simulation/execution. The app does not onboard users or grant issuer permissions. The operator must keep jurisdictional policy aligned with the issuer before public operation.

## Validation and limits

Regression checks cover chain/address substitution, router allowlists, integer units, embedded recipient/minimum/deadline, exact approvals and resets, simulation failures, reverted/pending receipts, location handling and real candle gaps. Native Node ESM startup is checked for the new API. Read-only live verification found 247 Base and 216 Robinhood registry records, confirmed both payment decimal pairs (6/18), official deployed routers, a Robinhood TSLA/USDG Uniswap V3 quote and a Base TSLAc/USDC Aerodrome Slipstream V3 quote. Live values and liquidity can change.

Desktop/360px screenshots cover both networks. No funded-wallet approvals, buys/sells, bridge transfers, receipt recovery on a real pending transaction or physical-device performance were tested. V4/UniswapX and arbitrary third-party routers are not implemented; a token may be listed or charted while no supported direct route exists.

## Sources

- [Stockline routing reference](https://github.com/yasintmx7/stockline/blob/3cde31284efc730dc3e1befd59a6720e880d6e79/lib/routing.js)
- [Base tokenized-stock API](https://docs.base.org/sdks/tokenized-stocks/overview)
- [B20 compliance, raw balances and multipliers](https://docs.base.org/specifications/b20/tokenized-stocks)
- [Robinhood issuer stock tokens and restrictions](https://docs.robinhood.com/chain/stock-tokens/)
- [Robinhood WETH/USDG deployments](https://docs.robinhood.com/chain/contracts/)
- [Official Uniswap V3 Robinhood deployments](https://developers.uniswap.org/docs/protocols/v3/deployments/v3-robinhood-chain-deployments)
- [Official Uniswap V3 Base deployments](https://developers.uniswap.org/docs/protocols/v3/deployments/v3-base-deployments)
- [Aerodrome deployment references](https://github.com/aerodrome-finance/slipstream)
