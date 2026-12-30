# App upgrade and integration gates

The existing Next.js/React/TypeScript application and provider widgets remain in use. Application pages share local Manrope/Space Grotesk fonts, dark navy surfaces, violet/mint accents, consistent controls, and reduced-motion behavior. The homepage keeps its own styles.

## Provider coverage

Swap and Bridge use LI.FI's live `/v1/chains` catalog and the widget's live token catalog. Mainnet EVM and Solana chains are exposed through the installed providers. Pools intersects that catalog with GeckoTerminal's network catalog; a LI.FI listing alone does not enable a Pools network. Direct liquidity remains Uniswap V3 on Ethereum and Base.

Verified live catalog entries on 2026-12-27:

| Chain | Chain ID | Gas asset | Coverage rule |
|---|---:|---|---|
| Robinhood Chain | 4663 | ETH | LI.FI catalog; GeckoTerminal `robinhood` |
| Arc | 5042 | USDC | LI.FI catalog; GeckoTerminal `arc` |
| Ink | 57073 | ETH | LI.FI catalog; GeckoTerminal `ink` |

Arc's native RPC gas balance uses the catalog's `metamask.nativeCurrency.decimals` (18), while its ERC-20 USDC token at `0x3600000000000000000000000000000000000000` uses 6 decimals. These are deliberately not interchanged. Testnets are excluded. Provider token warnings are not overridden.

## Transaction correctness

Liquidity and revocation require `receipt.status === 'success'`; reverted transactions are recorded as failed. Exact ERC-20 approval amounts are retained, with a reset to zero for an existing insufficient allowance. Direct liquidity rejects excess token precision rather than rounding it. A pool's deposit link requires an onchain match against the official Uniswap V3 factory on Ethereum or Base, not a DEX-name match alone. Old local receipt records are not retrospectively reverified.

## Earn proposal and first integration

The proposed flow was presented before implementation: live vault discovery, one verified protocol at a time, Composer funding from supported chains, explicit review of fees/minimum vault shares/approvals, and no invented APY or value history.

`/earn` implements discovery through a private server-side provider boundary. The first permitted deposit destination is Ethereum sUSDS, a Sky savings vault documented by Spark:

- sUSDS: `0xa3931d71877C0E7a3148CB7Eb4463524FEc27fbD`
- USDS underlying asset: `0xdC035D45d973E3EC169d2276DDab16f1e407384F`
- [Official Sky Chainlog](https://chainlog.skyeco.com/api/mainnet/active.json)
- [Official sUSDS integration documentation](https://docs.spark.finance/dev/savings/susds-token)

Deposits require that exact chain/address, matching LP-token metadata, a transactional and unflagged provider entry, and an executable LI.FI route. Other vaults remain discovery-only. No new direct protocol deposit implementation or unlimited approval policy was added. The existing LI.FI execution flow requests wallet confirmation.

The Earn endpoint returned `401 Missing x-lifi-api-key header` during live verification. Configure the private Vercel environment variable `LIFI_API_KEY`; never use a `NEXT_PUBLIC_` key. `api/earn.ts` is a Vercel Node function alongside the static Next export; serving the `out/` directory alone does not provide this API.

The published Earn OpenAPI and installed SDK disagree on APY units. APY stays unavailable by default. After confirming the authenticated response contract, set private `LIFI_EARN_APY_UNIT` to `fraction` or `percent` as appropriate. Do not guess or automatically infer a unit from the magnitude. See [Earn overview](https://docs.li.fi/earn/overview), [Composer overview](https://docs.li.fi/composer/overview), and [Earn OpenAPI](https://docs.li.fi/earn-openapi.yaml).

## Validation

Run `npm test`, `npm run lint`, `npm run typecheck`, and `npm run build`. Regression tests use clearly isolated fixtures, never real funds or private credentials. Browser checks cover mobile/desktop layouts, navigation, and reduced motion.

Not verified: real wallet signing/approvals, live deposits/removals, bridge settlement/recovery, real order placement, authenticated Earn responses/APY semantics, LI.FI-approved RWA execution, physical mobile-device performance, or legal adequacy. Operator/contact details in the legal documents require owner-supplied information; no identity was invented.
