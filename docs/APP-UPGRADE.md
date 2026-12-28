# App upgrade and integration gates

The existing Next.js/React/TypeScript application and provider widgets remain in use. Application pages share local Manrope/Space Grotesk fonts, dark navy surfaces, violet/mint accents, consistent controls, and reduced-motion behavior. The homepage keeps its own styles.

## Provider coverage

Swap and Bridge use LI.FI's live `/v1/chains` catalog and the widget's live token catalog. Mainnet EVM and Solana chains are exposed through the installed providers. Pools intersects that catalog with GeckoTerminal's network catalog; a LI.FI listing alone does not enable a Pools network. Portfolio remains limited to the five configured Blockscout indexers. Direct liquidity remains Uniswap V3 on Ethereum and Base.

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

## LI.FI RWA Stocks: off until owner confirms LI.FI approval

The later direct issuer/pool integration is documented in [STOCK-TOKENS.md](./STOCK-TOKENS.md). `/stocks` now uses that independent Base/Robinhood integration. The flags and approval requirements below apply to the LI.FI RWA server boundary, not to verified direct pool routes.

No LI.FI RWA environment flags have been enabled. The LI.FI RWA API boundaries reject requests without approval. The separate direct stock-token page is now visible. Do not activate the LI.FI gates until the owner explicitly confirms integrator/asset/jurisdiction approval:

- `NEXT_PUBLIC_ENABLE_STOCKS=true` requires a new frontend build.
- Private `LIFI_RWA_APPROVED=true` enables the server boundary.
- Private `LIFI_API_KEY` is required for routed requests.

The gated implementation uses the issuer registry's chain and full contract address as identity, never ticker matching. Prices are matched to the same deployment and adjusted by the issuer multiplier. The chart contains actual price observations collected during the session; it does not invent historical candles. Buying/selling reuses the LI.FI widget through a restricted server proxy with the real connected recipient. Provider eligibility errors are passed through. A stock-token bridge must be returned as a real executable route; availability is not inferred from shared symbols or token names.

The proxy restricts upstream hosts/endpoints and uses a per-instance request limit. It does not perform KYC, create issuer permissions, or grant eligibility. Before enabling, verify real approved routes and hosting-level rate controls with LI.FI. Tokens do not grant actual shareholder rights.

- [LI.FI tokenized-asset eligibility and integrator policy](https://docs.li.fi/introduction/use-cases/tokenized-assets)
- [Issuer stock-token APIs and multiplier semantics](https://docs.robinhood.com/chain/stock-token-apis/)

## Validation

Run `npm test`, `npm run lint`, `npm run typecheck`, and `npm run build`. Regression tests use clearly isolated fixtures, never real funds or private credentials. The static app exports 33 routes, including the unavailable/gated pages. Browser checks covered mobile/desktop layouts, search, menus, portfolio privacy/filtering, and reduced motion.

Not verified: real wallet signing/approvals, live deposits/removals, bridge settlement/recovery, real order placement, authenticated Earn responses/APY semantics, LI.FI-approved RWA execution, physical mobile-device performance, or legal adequacy. Operator/contact details in the legal documents require owner-supplied information; no identity was invented.
