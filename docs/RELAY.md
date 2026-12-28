# Relay provider

The unified Swap & Bridge page shows the existing LI.FI trading form without a provider-selector card. The owner requested that the LI.FI / Relay card be removed. Relay server endpoints and the reviewed EVM component remain available in source, but Relay is not selectable in the visible interface. There is no automatic comparison or fallback between providers.

## Configuration

Set private `RELAY_API_KEY` in the Vercel Production environment and redeploy. No `NEXT_PUBLIC_` key is used. `/api/relay/*` is a restricted Vercel Node boundary: chain/token lookups, quotes, status and indexing of already-submitted transactions only. It cannot mint access tokens, sponsor fees, fast-fill, claim funds or proxy arbitrary URLs. Request headers are not forwarded from the browser. The key is injected only into requests to `https://api.relay.link`.

The official Relay SDK is used with the existing injected EVM-wallet hook; the Relay UI kit was not added because its wagmi 2 peer requirement conflicts with this app's wagmi 3 stack. The settlement SDK's order verifier runs only on the server.

## Supported execution

This integration offers Relay-supported EVM networks with canonical v2 deposit metadata. Token lookup comes from Relay; native gas decimals come from the same chain metadata. Arc native USDC uses 18 decimals, separately from ERC-20 USDC. Only exact-input solver routes with a verifiable protocol-v2 v1 order, one canonical source deposit, optional exact approvals/resets and no destination calls are accepted. Signature/permit, deposit-address, multi-VM, custom-call and other unverifiable flows are unavailable. Unsupported routes return a clear error rather than silently falling back.

The server forces `explicitDeposit`, `includeProtocolData`, `forceSolverExecution`, a fixed source, no permit and no deposit address. It compares payer/recipient, chain/currency identities, integer amounts, minimum output, slippage and expiry against the request; recomputes the order ID with the official library; and verifies the deposit's target, commitment, depositor and exact value/token amount against independently fetched chain metadata. Refund recipients must match the payer. Positive approval amounts are tightened to the exact input; no unlimited approval is sent.

The client rechecks wallet account/network before each prompt and simulates each transaction. Its guarded SDK adapter rejects transactions outside the reviewed plan, stale quotes, arbitrary signing and unrequested network changes. Fees are shown in the provider's denomination, with source gas additional. Estimated receive is never labeled as confirmed output.

## Delivery and recovery

SDK progress reflects actual provider steps. The app separately queries Relay status after submission; an origin receipt does not establish destination completion. Only `success` and `refund` are final. `failure` remains a recoverable/nonfinal delivery state, with manual status checking. The latest request is stored locally per wallet for return visits. Unknown receipt/status errors do not report a successful destination receipt or automatically resubmit funds.

Stocks/RWA tokens are filtered and rejected independently of the Relay dashboard setting. No Stocks feature flag, PR #7 state or LI.FI RWA approval flag is changed. Uniswap Trading API is not part of this change.

## Validation and limits

Regression checks include native Node ESM startup, canonical commitment/payment validation, exact approval conversion, malformed terms, RWA/custom-call rejection, signing guards, missing-key behavior, endpoint restrictions and private-key isolation. No real wallet signing, token approvals, deposits, bridge settlements or refunds are performed by the assistant. Live authenticated quotes require the user's connected wallet and remain an end-to-end manual verification item. Per-instance request limits are best effort, not distributed abuse protection. Returning-chain metadata and the private key's configured state do not prove that every currency pair is routable.

## Official references

- https://docs.relay.link/references/api/api-keys
- https://docs.relay.link/references/api/api_core_concepts/input-validation
- https://docs.relay.link/references/relay-kit/sdk/actions/execute
- https://docs.relay.link/references/api/get-intents-status-v3

## Unified trading interface

Swap and bridge share `/swap`; the widget uses its default unrestricted flow so its internal network selectors remain available. `/bridge` and the retired `/pools` page redirect to `/swap`. Pool market data used by charts and liquidity remains available. The app header now links directly to Docs; other tools retain their URLs. Stocks remains disabled.
